import { SIZE_CATALOG, type CanvasSize } from "../../templates/platforms";
import type { Company, CompanyPatch } from "../../types";
import type { CompanyStore } from "../interfaces";
import { supabase } from "./client";
import { COMPANY_COLUMNS, toCompany, type CompanyRow } from "./rows";
import { readFunctionError } from "./functionError";

export class SupabaseCompanyStore implements CompanyStore {
  async list(): Promise<Company[]> {
    const { data, error } = await supabase()
      .from("companies")
      .select(COMPANY_COLUMNS)
      .order("name");
    if (error) throw error;
    return (data as unknown as CompanyRow[]).map(toCompany);
  }

  async get(id: string): Promise<Company | null> {
    const { data, error } = await supabase()
      .from("companies")
      .select(COMPANY_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? toCompany(data as unknown as CompanyRow) : null;
  }

  async create(input: { name: string; slug: string }): Promise<Company> {
    // Under real RLS, companies are only creatable via this security-definer
    // RPC, which also makes the caller an admin member atomically.
    const { data, error } = await supabase().rpc("create_company_with_admin", {
      p_name: input.name,
      p_slug: input.slug,
    });
    if (error) throw error;
    return toCompany(data as unknown as CompanyRow);
  }

  /** Admin-verified server-side: the admin_update_companies RLS policy (0006)
   * is the check — a non-admin's update matches zero rows and surfaces here
   * as "not found or not permitted" rather than silently succeeding. */
  async update(id: string, patch: CompanyPatch): Promise<Company> {
    const row: Record<string, unknown> = {};
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.slug !== undefined) row.slug = patch.slug;
    if (patch.timezone !== undefined) row.timezone = patch.timezone;
    if (patch.linkDefaults !== undefined) {
      row.link_default_allow_uploads = patch.linkDefaults.allowUploads;
      row.link_default_expiry_days = patch.linkDefaults.expiryDays;
      row.link_default_use_cap = patch.linkDefaults.useCap;
    }
    // Empty string clears the column back to null.
    if (patch.website !== undefined) row.website = patch.website || null;
    if (patch.profile !== undefined) {
      const p = patch.profile;
      row.profile = {
        setup_for: p.setupFor,
        heard_from: p.heardFrom,
        team_size: p.teamSize,
        makers: p.makers,
        first_up: p.firstUp,
        platforms: p.platforms,
      };
    }
    if (patch.connectedAppsEnabled !== undefined) {
      row.connected_apps_enabled = patch.connectedAppsEnabled;
    }
    const { data, error } = await supabase()
      .from("companies")
      .update(row)
      .eq("id", id)
      .select(COMPANY_COLUMNS)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("Could not update the workspace — admin access is required.");
    return toCompany(data as unknown as CompanyRow);
  }

  /** The delete-company Edge Function verifies admin role and deletes under
   * the service role; the schema's cascades remove every dependent row. */
  async delete(id: string): Promise<void> {
    const { data, error } = await supabase().functions.invoke("delete-company", {
      body: { companyId: id },
    });
    if (error) {
      // A refusal (a plan that still renews, PHASE-7B Q5) carries its reason.
      throw new Error(
        (await readFunctionError(error)) ?? `Workspace deletion failed: ${error.message}`,
      );
    }
    const body = data as { error?: string };
    if (body?.error) throw new Error(body.error);
  }

  async isSlugAvailable(slug: string, excludeCompanyId: string): Promise<boolean> {
    const { data, error } = await supabase().rpc("slug_available", {
      p_slug: slug,
      p_company_id: excludeCompanyId,
    });
    if (error) throw error;
    return data === true;
  }

  async hasAnyCompany(): Promise<boolean> {
    const { count, error } = await supabase()
      .from("companies")
      .select("id", { count: "exact", head: true });
    if (error) throw error;
    return (count ?? 0) > 0;
  }

  // Every workspace offers the whole catalogue (new look, Phase 3).
  // company_canvas_presets is no longer read; Phase 9 drops it.
  async listCanvasSizes(_companyId?: string): Promise<CanvasSize[]> {
    return SIZE_CATALOG;
  }
}
