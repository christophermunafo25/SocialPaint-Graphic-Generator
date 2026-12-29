// The MCP server a company's people add to Claude. Every company has an address
// of its own (_shared/connectorAddress.ts), and this reads the company at the
// address it was called on.
//
// verify_jwt is off for this function (supabase/config.toml) because the
// first request of every connection carries no token, and answering it with a
// 401 that names the sign-in server is how Claude finds out where to sign in.
// withSupabase then checks every token itself.
//
// There is no service-role client here, on purpose. Every read runs as the
// signed-in person, and migration 0057 holds a connected app to the one
// company they approved, for as long as that company allows it. So a company's
// address alone reads nothing.

import { createMcpHandler, McpServer } from "npm:@modelcontextprotocol/server@^2.6.0";
import { pipeline } from "npm:@supabase/middleware@^1.0.0";
import { withOAuthProtectedResource, withSupabase } from "npm:@supabase/server@^1.10.0";
import {
  type BrandRows,
  describeBrand,
  describeTemplates,
  type TemplateRows,
} from "../_shared/connectorBrand.ts";
import { connectorAddress, connectorCode } from "../_shared/connectorAddress.ts";

const PROJECT_URL = Deno.env.get("SUPABASE_PUBLIC_URL") ?? Deno.env.get("SUPABASE_URL") ?? "";

const NO_COMPANY =
  "This isn't a company's address. A company admin can copy it in SocialPaint, under Settings, " +
  "Integrations.";

const NOT_ALLOWED =
  "SocialPaint isn't connected to a company. Either the company has Claude turned off, or this " +
  "person is no longer in it. A company admin can turn it on in SocialPaint, under Settings, " +
  "Integrations. If it's already on, disconnect SocialPaint in Claude and connect it again.";

const asText = (value: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(value) }],
});
const asProblem = (text: string) => ({
  content: [{ type: "text" as const, text }],
  isError: true,
});

/** The rows, or a logged error and a message that gives nothing away. */
function rowsOf<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) {
    console.error("[mcp]", res.error.message);
    throw new Error("SocialPaint couldn't read that right now. Try again in a minute.");
  }
  return res.data as T;
}

const connector = pipeline(
  [
    withOAuthProtectedResource({
      resourceServer: (req) => connectorAddress(PROJECT_URL, connectorCode(req.url) ?? ""),
    }),
    withSupabase({ auth: "user" }),
  ],
  async (req, { supabase }) => {
    const company = async () =>
      rowsOf<BrandRows["company"] | null>(
        await supabase
          .from("companies")
          .select("id, name, website")
          .eq("connector_code", connectorCode(req.url))
          .maybeSingle(),
      );

    const handler = createMcpHandler(
      () => {
        const server = new McpServer({ name: "SocialPaint", version: "1.0.0" });

        server.registerTool(
          "get_brand",
          {
            title: "Read the brand",
            description:
              "The signed-in person's company and its brand in SocialPaint: colors, type styles, " +
              "written rules, logos and photos. Call it before you design or write anything for " +
              "the company. `missing` lists what the company hasn't added yet.",
            annotations: { readOnlyHint: true, openWorldHint: false },
          },
          async () => {
            const c = await company();
            if (!c) return asProblem(NOT_ALLOWED);
            const [kit, assets] = await Promise.all([
              supabase
                .from("brand_kits")
                .select(
                  "colors, type_styles, guidelines, primary_logo_asset_id, " +
                    "primary_logo_dark_asset_id, primary_logo_light_asset_id",
                )
                .eq("company_id", c.id)
                .eq("is_active", true)
                .limit(1),
              // Logos before photos (the enum's order), so a big photo library
              // can't crowd one out.
              supabase
                .from("brand_assets")
                .select("id, kind, name")
                .eq("company_id", c.id)
                .neq("kind", "font")
                .order("kind", { ascending: true })
                .order("created_at", { ascending: true })
                .limit(200),
            ]);
            return asText(
              describeBrand({
                company: c,
                kit: rowsOf<NonNullable<BrandRows["kit"]>[]>(kit)[0] ?? null,
                assets: rowsOf<BrandRows["assets"]>(assets),
              }),
            );
          },
        );

        server.registerTool(
          "list_templates",
          {
            title: "List templates",
            description:
              "The company's published SocialPaint templates, newest first: size, what a person " +
              "fills in, and a link that opens each one. Templates marked as SocialPaint " +
              "starters came with the account, so don't read the company's style from them.",
            annotations: { readOnlyHint: true, openWorldHint: false },
          },
          async () => {
            const c = await company();
            if (!c) return asProblem(NOT_ALLOWED);
            // Fields come nested, and only the ones people fill in. Supabase
            // stops at 1,000 rows without saying so, and nested rows count
            // per template, not across all 60.
            const templates = rowsOf<TemplateRows["templates"]>(
              await supabase
                .from("templates")
                .select(
                  "id, name, category, canvas_width, canvas_height, autobuild_meta, " +
                    "template_fields(label, is_static, sort_order)",
                )
                .eq("company_id", c.id)
                .eq("status", "published")
                .not("template_fields.is_static", "is", true)
                .order("updated_at", { ascending: false })
                .limit(60),
            );
            const appUrl = Deno.env.get("APP_URL") ?? "";
            return asText({
              company: c.name,
              templates: describeTemplates({ templates, appUrl }),
            });
          },
        );

        return server;
      },
      { onerror: (e) => console.error("[mcp]", e) },
    );
    return handler.fetch(req);
  },
);

export default {
  fetch: (req: Request) =>
    connectorCode(req.url) ? connector(req) : new Response(NO_COMPANY, { status: 404 }),
};
