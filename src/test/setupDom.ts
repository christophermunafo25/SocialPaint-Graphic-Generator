import { cleanup, configure } from "@testing-library/react";
import { afterEach } from "vitest";

// testing-library unmounts between tests on its own only when Vitest runs
// with globals; this project does not, so it unmounts here.
afterEach(cleanup);

// How long findBy and waitFor keep looking: a second by default, which is too
// short on a busy computer. Keep it well under testTimeout in vitest.config.ts,
// or a test that finds nothing says it timed out, not what it looked for.
configure({ asyncUtilTimeout: 5_000 });
