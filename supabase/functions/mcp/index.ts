// The MCP server a company's people add to Claude. One URL for every
// company: who is asking decides which one they reach.
//
// verify_jwt is off for this function (supabase/config.toml) because the
// first request of every connection carries no token, and answering it with a
// 401 that names the sign-in server is how Claude finds out where to sign in.
// withSupabase then checks every token itself.
//
// There is no service-role client here, on purpose. Every read runs as the
// signed-in person, and migration 0057 holds a connected app to the one
// company they approved, for as long as that company allows it.

import { createMcpHandler, McpServer } from "npm:@modelcontextprotocol/server@^2.6.0";
import { pipeline } from "npm:@supabase/middleware@^1.0.0";
import { withOAuthProtectedResource, withSupabase } from "npm:@supabase/server@^1.10.0";
import {
  type BrandRows,
  describeBrand,
  describeTemplates,
  type TemplateRows,
} from "../_shared/connectorBrand.ts";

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

export default {
  fetch: pipeline(
    [withOAuthProtectedResource(), withSupabase({ auth: "user" })],
    async (req, { supabase }) => {
      const company = async () => {
        const rows = rowsOf<BrandRows["company"][]>(
          await supabase.from("companies").select("id, name, website").limit(2),
        );
        // Exactly one, or none. Two would mean 0057 isn't in force.
        return rows.length === 1 ? rows[0] : null;
      };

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
                supabase
                  .from("brand_assets")
                  .select("id, kind, name")
                  .eq("company_id", c.id)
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
              const templates = rowsOf<TemplateRows["templates"]>(
                await supabase
                  .from("templates")
                  .select("id, name, category, canvas_width, canvas_height, autobuild_meta")
                  .eq("company_id", c.id)
                  .eq("status", "published")
                  .order("updated_at", { ascending: false })
                  .limit(60),
              );
              const fields = templates.length
                ? rowsOf<TemplateRows["fields"]>(
                    await supabase
                      .from("template_fields")
                      .select("template_id, label, type, is_static, sort_order")
                      .in(
                        "template_id",
                        templates.map((t) => t.id),
                      ),
                  )
                : [];
              const appUrl = Deno.env.get("APP_URL") ?? "";
              return asText({
                company: c.name,
                templates: describeTemplates({ templates, fields, appUrl }),
              });
            },
          );

          return server;
        },
        { onerror: (e) => console.error("[mcp]", e) },
      );
      return handler.fetch(req);
    },
  ),
};
