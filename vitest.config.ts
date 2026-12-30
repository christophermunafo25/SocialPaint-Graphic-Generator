import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/** Two projects. `unit` runs the pure tests (`*.test.ts`) in node, as every
 *  test ran before the new look. `dom` runs component tests (`*.test.tsx`)
 *  in happy-dom, for the primitives in src/app/components/primitives. The
 *  `@` alias mirrors tsconfig so test files import exactly as app code
 *  does, and the `npm:` one lets a test run an Edge Function's own file, which
 *  names its packages as Deno does; both projects inherit them. */
export default defineConfig({
  resolve: {
    alias: [
      { find: "@", replacement: fileURLToPath(new URL("./src", import.meta.url)) },
      { find: /^npm:(@?[^@]+)@.*$/, replacement: "$1" },
    ],
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts", "supabase/functions/_shared/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "dom",
          environment: "happy-dom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["src/test/setupDom.ts"],
          // Vitest's own 5 seconds fails sound component tests on a busy
          // computer, where one has taken 28. The pure tests never come near
          // it, so theirs stays.
          testTimeout: 60_000,
        },
      },
    ],
  },
});
