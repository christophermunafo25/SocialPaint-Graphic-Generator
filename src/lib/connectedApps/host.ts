// Who is asking to connect. Any app can register with Supabase under any
// name, so its name says nothing. The address the browser goes back to does:
// an answer sent there reaches whoever holds that host.

export type AskingApp =
  | { kind: "claude" }
  /** An app on this computer, which is how Claude Code connects. */
  | { kind: "local" }
  /** `host` is empty when the address has none (`cursor:callback`). */
  | { kind: "refused"; host: string };

const CLAUDE_HOSTS: readonly string[] = ["claude.ai", "claude.com"];
const LOCAL_NAMES: readonly string[] = ["localhost", "127.0.0.1"];

/** Reads the host as the browser will: `new URL` lowercases it, and takes
 * `https://claude.ai@example.com` to be example.com. The whole host has to
 * match, so claude.ai.example.com is refused, and so is claude.ai on another
 * port. An app on this computer picks its own port. */
export function askingApp(address: string): AskingApp {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return { kind: "refused", host: "" };
  }
  if (url.protocol === "https:" && CLAUDE_HOSTS.includes(url.host)) return { kind: "claude" };
  if (url.protocol === "http:" && LOCAL_NAMES.includes(url.hostname)) return { kind: "local" };
  return { kind: "refused", host: url.host };
}
