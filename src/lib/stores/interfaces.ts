// Data-layer contracts. Components import ONLY these interfaces (via the
// factory in ./index.ts) — nothing outside src/lib touches a backend client.

import type { CanvasSize, PlatformId } from "../templates/platforms";
import type {
  BrandAsset,
  BrandKit,
  Company,
  CompanyPatch,
  CompanyTemplateLink,
  DailyActivityPoint,
  DesignImportResult,
  GenerateInput,
  GenerateRepairInput,
  GenerateRepairResult,
  GenerateResult,
  GenerateThreadInput,
  GenerateThreadRecord,
  GenerateThreadSummary,
  InsightEvent,
  IntegrationConnectionInfo,
  MonthlyUsage,
  NewTemplateInput,
  NotificationPrefs,
  PublicLinkUsageRow,
  TemplateLink,
  TemplateLinkPatch,
  TemplateLinkWithToken,
  TemplateSchema,
  TemplateStatus,
  UsageAction,
  UsageSummary,
} from "../types";

export interface CompanyStore {
  list(): Promise<Company[]>; // dev switcher needs the full list
  get(id: string): Promise<Company | null>;
  create(input: { name: string; slug: string }): Promise<Company>;
  /** Settings → Workspace. Admin-only server-side (RLS admin_update_companies
   * under real auth), same shape of check invite-member makes. */
  update(id: string, patch: CompanyPatch): Promise<Company>;
  /** Settings → Advanced. Removes every row for the company (the schema's
   * cascades do the walking) via the delete-company Edge Function under real
   * auth. The caller signs the actor out afterwards. */
  delete(id: string): Promise<void>;
  /** Live availability for the slug editor. RLS hides other tenants'
   * companies, so this goes through the slug_available RPC rather than a
   * select. `excludeCompanyId` is the company being renamed — its own
   * current slug is always available to itself. */
  isSlugAvailable(slug: string, excludeCompanyId: string): Promise<boolean>;
  hasAnyCompany(): Promise<boolean>; // first-run / onboarding routing
  /** The canvas sizes a workspace offers: the whole SIZE_CATALOG (new look,
   * Phase 3 removed the per-workspace toggles; company_canvas_presets is no
   * longer read and Phase 9 drops it). companyId stays in the signature so
   * the callers need not change. */
  listCanvasSizes(companyId?: string): Promise<CanvasSize[]>;
}

export interface TemplateStore {
  listPublished(companyId: string): Promise<TemplateSchema[]>; // member portal
  listAll(companyId: string): Promise<TemplateSchema[]>; // admin (drafts too)
  get(id: string): Promise<TemplateSchema | null>;
  create(input: NewTemplateInput): Promise<TemplateSchema>;
  /** Fields are replaced wholesale (delete + insert) on each builder save. */
  update(id: string, patch: Partial<NewTemplateInput>): Promise<TemplateSchema>;
  setStatus(id: string, status: TemplateStatus): Promise<void>;
  /** Deep copy: new template row, new field rows, same fieldKeys so the
   *  captionTemplate stays valid. Always lands as a draft. */
  duplicate(id: string, name: string): Promise<TemplateSchema>;
  /** Deletes the template; a size family it leaves with one member
   *  dissolves. */
  delete(id: string): Promise<void>;
  /** Every member of a size family in this workspace, any status, oldest first. */
  listFamily(companyId: string, familyId: string): Promise<TemplateSchema[]>;
  /** Join these templates to a family, or unlink them with null, in one
   *  write. A family left with one member dissolves. Leaves updatedAt alone,
   *  so linking doesn't reorder the library. The only writer of familyId:
   *  create, update and duplicate never set it. */
  setFamily(templateIds: string[], familyId: string | null): Promise<void>;
  uploadBackground(companyId: string, file: Blob, name: string): Promise<string>; // → storage reference (storageRef.ts) or data URL in local mode
}

/** Public share links for a published template.
 *
 * Every method here goes through the template-links Edge Function rather
 * than a table write: tokens are minted server-side (stored with their hash,
 * and since migration 0033 in plaintext for Copy), and
 * every action lands in the link audit trail. A client that could write this
 * table directly would be a client that decides what a token is. */
export interface PublicLinkStore {
  /** True when this backend can issue links at all. The localStorage dev
   * backend has no Edge Functions and no hashing, so it says false and the
   * admin UI explains rather than offering a button that cannot work. */
  isAvailable(): boolean;
  list(companyId: string, templateId: string): Promise<TemplateLink[]>;
  /** Returns the plaintext token; since migration 0033 listAll returns it
   * too, so the link can be copied again later. */
  create(
    companyId: string,
    templateId: string,
    input: TemplateLinkPatch,
  ): Promise<TemplateLinkWithToken>;
  update(companyId: string, linkId: string, patch: TemplateLinkPatch): Promise<TemplateLink>;
  /** Immediate: the next request through this link fails. */
  revoke(companyId: string, linkId: string): Promise<TemplateLink>;
  /** New token, old token dead, in one action. */
  regenerate(companyId: string, linkId: string): Promise<TemplateLinkWithToken>;
  /** Every link across the company's templates, newest first — the Sharing
   * inventory. Includes revoked and expired links; the UI filters. */
  listAll(companyId: string): Promise<CompanyTemplateLink[]>;
}

export interface BrandKitStore {
  getActive(companyId: string): Promise<BrandKit | null>; // null → neutral default theme
  upsert(companyId: string, kit: Omit<BrandKit, "id" | "companyId">): Promise<BrandKit>;
}

export interface BrandAssetStore {
  list(companyId: string, kind?: BrandAsset["kind"]): Promise<BrandAsset[]>;
  upload(
    companyId: string,
    kind: BrandAsset["kind"],
    file: File,
    metadata?: BrandAsset["metadata"],
  ): Promise<BrandAsset>;
  /** Rename and metadata edits (logo surfaces, image dimensions). The
   * metadata patch MERGES into what is stored — a surfaces write must not
   * drop a font's family or an image's recorded size. */
  update(
    id: string,
    patch: { name?: string; metadata?: BrandAsset["metadata"] },
  ): Promise<BrandAsset>;
  /** Swap an asset's file and keep its id, so everything pointing at the
   * asset follows (Brand Studio's Replace file, PHASE-6 §9 D6). The name
   * becomes the new file's; the metadata patch merges as `update` does. */
  replace(id: string, file: File, metadata?: BrandAsset["metadata"]): Promise<BrandAsset>;
  remove(id: string): Promise<void>;
}

export interface Member {
  userId: string;
  email: string;
  name?: string;
  role: import("../types").Role;
  /** Their profile photo (users.avatar_path, 0056): a storage reference the
   * Avatar signs, or a data URL on the dev backend. Absent is initials. */
  avatar?: string;
}

/** What an invite did (the invite-member function's `delivery`):
 * - invited: a new person was sent the invite email
 * - added: they had an account; they were added and emailed
 * - member: they were already in the workspace, so nothing was sent
 * - unsent: they are in the workspace, but no email went */
export type InviteDelivery = "invited" | "added" | "member" | "unsent";

/** Team management under real auth (invites go through the invite-member
 * Edge Function so the service role never reaches the client). */
export interface PeopleStore {
  list(companyId: string): Promise<Member[]>;
  invite(companyId: string, email: string, role: import("../types").Role): Promise<InviteDelivery>;
  setRole(companyId: string, userId: string, role: import("../types").Role): Promise<void>;
  remove(companyId: string, userId: string): Promise<void>;
}

export interface UsageStore {
  /** Fire-and-forget from SchemaRenderer; failures must never break the UI.
   * `variantId` names the look that was rendered (migration 0031) so
   * Insights can say which colourways get used; absent on a single-variant
   * template. */
  record(
    companyId: string,
    templateId: string,
    action: UsageAction,
    userId?: string,
    variantId?: string | null,
  ): Promise<void>;
  /** N graphics from one bulk run. One insert, not N — a 200-row run should
   * not be 200 round trips. Fire-and-forget like `record`: instrumentation
   * never breaks the flow. `variantId` names the look these N rendered in;
   * a run across several looks calls this once per look. */
  recordBulk(
    companyId: string,
    templateId: string,
    count: number,
    userId?: string,
    variantId?: string | null,
  ): Promise<void>;
  getUsageSummary(companyId: string): Promise<UsageSummary>;
  /** Zero-filled day buckets for the Insights trend chart. `timeZone` is the
   * workspace's IANA zone — day boundaries follow it, so every admin reads
   * the same chart (defaults to UTC, matching companies.timezone). */
  getDailyActivity(
    companyId: string,
    days: number,
    timeZone?: string,
  ): Promise<DailyActivityPoint[]>;
  /** Current-calendar-month totals for Settings → Usage & plan. The month
   * boundary follows `timeZone` too. */
  getMonthlyUsage(companyId: string, timeZone?: string): Promise<MonthlyUsage>;
  /** Model requests and tokens since `sinceIso` (migration 0040's
   * ai_usage_summary; template-chat PROMPT §14). Admin-only under RLS: a
   * member's call reads zeros. Null where no model calls can happen (the
   * localStorage backend), so the card is not shown. */
  getAiUsage(
    companyId: string,
    sinceIso: string,
  ): Promise<{ requests: number; inputTokens: number; outputTokens: number } | null>;
  /** Raw events since `sinceIso` for the Insights page — every column the
   * aggregation needs (buildInsights does all the counting client-side,
   * like every other Insights number). The filter only has to be generous;
   * exact window boundaries follow the workspace timezone inside the
   * aggregator. */
  getInsightEvents(companyId: string, sinceIso: string): Promise<InsightEvent[]>;
  /** Per-link traffic, for an admin running several links to one template.
   * Links with no traffic are included — an untouched link is a finding. */
  getPublicLinkUsage(companyId: string): Promise<PublicLinkUsageRow[]>;
  /** Every raw event, for the workspace data export (admin-read under RLS). */
  listEvents(companyId: string): Promise<
    Array<{
      templateId: string;
      action: UsageAction;
      actor: import("../types").UsageActor;
      userId: string | null;
      createdAt: string;
    }>
  >;
}

export interface DesignImportProvider {
  /** Source kinds this provider can import from. */
  readonly providers: import("../types").DesignSourceKind[];
  isConfigured(): boolean; // backend reachable at all (Edge Functions deployed)
  isConnected(companyId: string): Promise<boolean>;
  connect(
    companyId: string,
    credential: { kind: "oauth-code" | "pat"; value: string },
  ): Promise<void>;
  importFromUrl(companyId: string, url: string): Promise<DesignImportResult>;
  /** A single Figma layer (pasted as a link) as live elements — no
   * background replacement, no canvas change. */
  importElementsFromUrl(
    companyId: string,
    url: string,
  ): Promise<import("../types").ElementImportResult>;
  /** Design-system import: pull the color + text styles of a Figma FILE into
   * palette entries + brand type styles (Feature 4 → design-system import). */
  importStylesFromUrl(companyId: string, url: string): Promise<StyleImportResult>;
  /** Re-render a frame's layers EXCLUDING the given node ids so the client
   * can recompose a background with the field elements lifted off. `tree`
   * is the (pruned) node tree the import already fetched — supplying it
   * keeps both walks on one consistent snapshot and skips a Figma fetch. */
  renderLayers(
    companyId: string,
    url: string,
    excludeNodeIds: string[],
    tree?: unknown,
  ): Promise<import("../types").LayerRenderResult>;
  /** Auto-build: Claude turns a design into a complete template proposal —
   * fields with Fixed marks, labels, guardrails, brand bindings, metadata,
   * and a caption. The client applies it to the draft; nothing is written
   * server-side. A Figma source answers with the import itself, model pass
   * included: the same result importFromUrl gives. */
  autoBuild(
    companyId: string,
    source: import("../types").DesignSource,
    hint?: string,
  ): Promise<import("../types").AutoBuildResult | DesignImportResult>;
  /** Canva connection lifecycle (flagged server-side; enabled=false hides the
   * tab). The PKCE state and verifier never reach the browser — start returns
   * only the authorize URL, and the callback echoes code+state back. */
  canvaStatus(companyId: string): Promise<{ enabled: boolean; connected: boolean }>;
  canvaConnectStart(companyId: string, redirectUri: string): Promise<{ authorizeUrl: string }>;
  canvaConnectCallback(
    companyId: string,
    code: string,
    state: string,
    redirectUri: string,
  ): Promise<void>;
  /** Settings → Integrations: connection state and provenance for every
   * provider. Never the token — status rows show who connected and when. */
  connectionInfo(companyId: string): Promise<IntegrationConnectionInfo[]>;
  /** Severs a provider connection (admin-verified server-side). Imports and
   * auto-build stop working until someone reconnects. */
  disconnect(companyId: string, provider: "figma" | "canva"): Promise<void>;
}

/** Generate: a member's brief in, proposals out, through the
 * template-generate Edge Function. A library proposal fills a published
 * template (values only); a freestyle proposal carries a new design built
 * from the brand kit. The function reads the company's library (and, for
 * freestyle, its kit) and writes nothing but its rate-limit counters. The
 * chat (useChatController, runChat) measures each proposal in the browser,
 * sends a library one that overflows through `repair` once, and shows what
 * fits as drafts it edits and exports in place.
 *
 * A follow-up in a chat sends `followUp`, and a result may carry `reply`
 * and `title`: all optional and validated server-side, and the chat falls
 * back when a deployment returns neither. The member's photo never crosses
 * this interface: `hasImage` and `imageAspect` are all a request says of
 * it. */
export interface GenerateProvider {
  /** Both chats can run: on Supabase, and on the local backend in a
   * development build, where a stand-in answers (new look, Phase 5). A
   * production build on the local backend says false, and the surfaces
   * explain rather than offering a button that cannot work. */
  isConfigured(): boolean;
  /** `opts.signal` aborts the request when the member presses Stop. An
   * aborted call can still finish on the server and count toward the rate
   * limit; the caller ignores whatever it resolves to either way. */
  generate(
    companyId: string,
    input: GenerateInput,
    opts?: GenerateCallOptions,
  ): Promise<GenerateResult>;
  /** One repair round for one proposal: the measurement pass names the
   * overflowing fields and their measured character budgets; the server
   * rewrites only those values. */
  repair(
    companyId: string,
    input: GenerateRepairInput,
    opts?: GenerateCallOptions,
  ): Promise<GenerateRepairResult>;
}

/** Per-call options for the GenerateProvider. */
export interface GenerateCallOptions {
  /** Aborts the request (the chat's Stop). Implementations that cannot
   * abort ignore it. */
  signal?: AbortSignal;
}

/** Saved Generate chats (generate_threads, migration 0038): Recent on the
 * start state, the History page, and reopening a chat at /generate/c/<id>.
 * The chat page writes through ThreadSaver (src/lib/generate/threadSaver.ts)
 * in the shape toStoredThread makes: finished exchanges only, each draft's
 * proposal, canvas and values, the title, platforms and preview.
 *
 * Strictly the signed-in member's own chats in the given company. Under
 * Supabase that is RLS (every policy is user_id = auth.uid()), so not even a
 * company admin reads another member's chats; the local dev backend scopes
 * to its one fixed dev user the same way.
 *
 * Every write refuses input that carries a data: value anywhere
 * (assertNoDataUrls): the member's photo never reaches a stored row. There
 * is no updated_at trigger: the store stamps updated_at on create and on
 * every update, and list pages on it. */
export interface GenerateThreadStore {
  /** Newest first by updated_at, ties broken by id, both descending.
   * `before` is the `nextBefore` of the previous page: an opaque cursor
   * naming that page's last chat, so paging never skips or repeats a chat
   * that shares its timestamp with another. `platform` keeps chats whose
   * platforms include it; `q` is a case-insensitive substring of the title.
   * `nextBefore` is null on the last page. Summaries carry no turns. */
  list(
    companyId: string,
    opts: { limit: number; before?: string; platform?: PlatformId; q?: string },
  ): Promise<{ items: GenerateThreadSummary[]; nextBefore: string | null }>;
  /** The distinct platforms across the member's chats, in PLATFORMS order:
   * History's filter chips. */
  platformsInUse(companyId: string): Promise<PlatformId[]>;
  /** Null when there is no such chat, it belongs to someone else, or the id
   * is not one this backend could have issued. */
  get(companyId: string, id: string): Promise<GenerateThreadRecord | null>;
  /** The author is the signed-in member (the column defaults to auth.uid()). */
  create(companyId: string, input: GenerateThreadInput): Promise<GenerateThreadRecord>;
  /** Replaces the chat wholesale and stamps updated_at. Throws when the chat
   * no longer exists, so a caller never mistakes a lost write for a save. */
  update(companyId: string, id: string, input: GenerateThreadInput): Promise<void>;
  /** Deletes the member's own chat; one that is gone or not theirs is left
   * alone, without an error. Nothing in the app calls it yet: deleting
   * chats from History is a later change. */
  remove(companyId: string, id: string): Promise<void>;
}

export interface StyleImportResult {
  colors: import("../types").BrandColor[];
  typeStyles: import("../types").BrandTypeStyle[];
}

/** Swappable hook for the Creator's "Suggest fields" button.
 * v1 ships a stub; a vision-model implementation can drop in later. */
export type DetectFields = (imageUrl: string) => Promise<import("../types").TemplateField[]>;

/** First-run hints (Template chat PROMPT §8.4, §12.10), per user and never
 * per company: whether they have opened the chat box's plus, and how many
 * template chats they have started. Self-scoped (migration 0040). */
export interface MemberHintState {
  plusOpened: boolean;
  templateChatsStarted: number;
}

export interface MemberHintStore {
  /** An absent row resolves to { plusOpened: false, templateChatsStarted: 0 }. */
  get(userId: string): Promise<MemberHintState>;
  /** Opening the plus once turns its hint off for good, on every device. */
  markPlusOpened(userId: string): Promise<void>;
  /** A template chat's first send. Resolves to the new count. */
  noteTemplateChatStarted(userId: string): Promise<number>;
}

/** What a person sets about themselves in Settings, Account. */
export interface AccountProfile {
  /** users.name; null or empty means the app names them from their email. */
  name: string | null;
  /** Onboarding's role (users.job_role, 0045): a JobRole id. */
  jobRole: string | null;
  /** The photo (users.avatar_path, 0056): a storage reference, or a data URL
   * on the dev backend. Null is initials. */
  avatar: string | null;
}

/** The signed-in user's own profile and preferences (Settings → Account).
 * The profile (name, role, photo) works on both backends: the dev backend
 * keeps one for its single dev user in browser storage. Sign-in details and
 * notification preferences need real accounts, which isAvailable() reports;
 * the dev backend says false and the Account section explains instead. */
export interface AccountStore {
  /** Real accounts: email, password and notification preferences. */
  isAvailable(): boolean;
  getProfile(userId: string): Promise<AccountProfile>;
  /** An empty or blank name is stored as none, so the app names the
   * person from their email. */
  setDisplayName(userId: string, name: string): Promise<void>;
  /** Onboarding's "What is your role?" and Settings' Role. */
  setJobRole(userId: string, role: string): Promise<void>;
  /** Stores a cropped photo and resolves to its new avatar value. The
   * previous photo is deleted once the new one is saved. */
  setAvatar(userId: string, image: Blob): Promise<string>;
  removeAvatar(userId: string): Promise<void>;
  /** Starts an email change. Nothing changes until the person follows the
   * confirmation link Supabase sends. */
  changeEmail(email: string): Promise<void>;
  /** Checks the current password by signing in with it, then sets the new
   * one. Rejects with the Supabase auth error, which accountErrors words. */
  changePassword(email: string, current: string, next: string): Promise<void>;
  /** Absent row resolves to all-on defaults — flipping delivery on later
   * honors what people chose rather than starting everyone silent. */
  getNotificationPrefs(userId: string): Promise<NotificationPrefs>;
  setNotificationPrefs(userId: string, prefs: NotificationPrefs): Promise<void>;
}

/** An outside app's request to connect, as Supabase's OAuth server holds it.
 * The app's own name is left out: any app can register under any name. */
export interface ConnectedAppRequest {
  /** Where the browser goes with the answer. Its host says who is asking
   * (connectedApps/host.ts). */
  redirectUri: string;
  /** The company at the address the app asked with, one of this person's. */
  companyId: string;
}

/** The approval page's side of Supabase's OAuth server (migrations 0057 and
 * 0058). `approve` and `decline` resolve to the address that takes the answer
 * back to the app; the page follows it. */
export interface ConnectedAppStore {
  /** Null when the request names no company of this person's, and only a
   * `redirectUrl` when they already approved this app. */
  request(authorizationId: string): Promise<ConnectedAppRequest | { redirectUrl: string } | null>;
  /** For the company the request names, and no other. */
  approve(authorizationId: string): Promise<string>;
  decline(authorizationId: string): Promise<string>;
}

export interface Stores {
  companies: CompanyStore;
  account: AccountStore;
  templates: TemplateStore;
  brandKits: BrandKitStore;
  brandAssets: BrandAssetStore;
  usage: UsageStore;
  people: PeopleStore;
  publicLinks: PublicLinkStore;
  designImport: DesignImportProvider;
  generate: GenerateProvider;
  generateThreads: GenerateThreadStore;
  memberHints: MemberHintStore;
  connectedApps: ConnectedAppStore;
  /** "supabase" or "local" — surfaced in the dev switcher so it's obvious
   * which backend is active. */
  backend: "supabase" | "local";
}
