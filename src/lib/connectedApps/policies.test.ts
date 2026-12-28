import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const DIR = "supabase/migrations";
const GUARDS = /current_company_ids|is_company_admin|is_connected_app|connected_app_company/;

/** Every `create policy` in a migration, as [name, full statement]. */
const policiesIn = (sql: string): Array<[string, string]> =>
  [...sql.replace(/--.*$/gm, "").matchAll(/create policy\s+"?([\w ]+?)"?\s+on\s[^;]*;/gi)].map(
    (m) => [m[1], m[0]],
  );

describe("policies from 0057 on", () => {
  it("all go through a function that knows about connected apps", () => {
    const open = readdirSync(DIR)
      .filter((f) => f.endsWith(".sql") && Number(f.slice(0, 4)) >= 57)
      .flatMap((f) =>
        policiesIn(readFileSync(`${DIR}/${f}`, "utf8"))
          .filter(([, statement]) => !GUARDS.test(statement))
          .map(([name]) => `${f}: ${name}`),
      );
    expect(open).toEqual([]);
  });

  it("catches one that doesn't", () => {
    const [[name, statement]] = policiesIn(
      "create policy self_read on notes for select using (user_id = auth.uid());",
    );
    expect(name).toBe("self_read");
    expect(GUARDS.test(statement)).toBe(false);
  });
});
