// A company's own connector address (migration 0058): what an admin copies
// into Claude, and where the mcp function answers. An app names it when it
// asks to connect, and an approval counts for the company at that address.
//
// No imports, so the edge functions can carry a byte-identical copy in
// supabase/functions/_shared/connectorAddress.ts (connectorAddress.test.ts
// compares the two).

/** `code` is the company's connector_code. The migration's
 * connected_app_request_company puts the same address together. */
export const connectorAddress = (projectUrl: string, code: string): string =>
  `${projectUrl.replace(/\/+$/, "")}/functions/v1/mcp/${code}`;

/** The company's code in the address a request came in on, or null. Supabase
 * takes /functions/v1 off before the function sees it, and the connector
 * describes itself at /oauth-protected-resource under its address. */
export const connectorCode = (url: string): string | null =>
  /\/mcp\/([0-9a-f]{32})(?:\/oauth-protected-resource)?\/?$/.exec(new URL(url).pathname)?.[1] ??
  null;
