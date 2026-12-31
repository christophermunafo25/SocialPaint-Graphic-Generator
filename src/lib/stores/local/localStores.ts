import { SIZE_CATALOG, type CanvasSize, type PlatformId } from "../../templates/platforms";
import type {
  BrandAsset,
  BrandKit,
  Company,
  CompanyPatch,
  CompanyTemplateLink,
  DesignImportResult,
  GenerateInput,
  GenerateRepairInput,
  GenerateRepairResult,
  GenerateResult,
  GenerateThreadInput,
  GenerateThreadRecord,
  GenerateThreadSummary,
  MonthlyUsage,
  NewTemplateInput,
  PublicLinkUsageRow,
  TemplateSchema,
  TemplateStatus,
  UsageAction,
  UsageActor,
  UsageSummary,
  UsageSummaryRow,
} from "../../types";
import type {
  AccountProfile,
  AccountStore,
  BrandAssetStore,
  BrandKitStore,
  CompanyStore,
  ConnectedAppStore,
  DesignImportProvider,
  GenerateCallOptions,
  GenerateProvider,
  GenerateThreadStore,
  InviteDelivery,
  Member,
  MemberHintState,
  MemberHintStore,
  PublicLinkStore,
  TemplateStore,
  UsageStore,
} from "../interfaces";
import { browserTimeZone } from "../../companySettings";
import { assertNoDataUrls } from "../../generate/dataUrls";
import { bucketDailyActivity } from "../dailyActivity";
import {
  comesAfter,
  compareThreadKeys,
  decodeThreadCursor,
  normalizeThreadInput,
  pageLimit,
  pageOf,
  platformsInOrder,
  titleMatches,
} from "../generateThreads";
import { joinCompanyLinks } from "../linkInventory";
import { monthStartIso, summarizeMonthlyUsage } from "../monthlyUsage";
import { joinLinkUsage } from "../publicLinkUsage";
import { fileToDataUrl, mutate, newId, readDb } from "./db";
import { withFontRoles } from "../../brand/fontRoles";

interface UsageEventRec {
  id: string;
  companyId: string;
  templateId: string;
  action: UsageAction;
  userId: string | null;
  /** Mirrors the Supabase column so the Insights page exercises the same
   * branches on either backend. This store only ever WRITES "member" — it
   * has no Edge Functions and so no public links — but it reads whatever is
   * there rather than hardcoding zeroes, which would make the public half of
   * the dashboard unreachable in development. */
  actor?: UsageActor;
  /** The variation rendered (null on a single-variant template). */
  variantId?: string | null;
  /** Which public link produced the event, when one did. */
  linkId?: string | null;
  createdAt: string;
}

interface TemplateLinkRec {
  id: string;
  name: string;
  templateId: string;
  revokedAt?: string | null;
  createdAt: string;
  /** Plaintext token (0033) — only ever present on seeded dev data, since
   * this backend cannot mint a link. */
  token?: string | null;
}

/** Companies saved before the settings columns existed lack them — fill the
 * same defaults the migration would have. */
const normalizeCompany = (c: Partial<Company> & Company): Company => ({
  ...c,
  timezone: c.timezone ?? browserTimeZone(),
  linkDefaults: c.linkDefaults ?? { allowUploads: true, expiryDays: null, useCap: null },
  connectedAppsEnabled: c.connectedAppsEnabled ?? false,
});

interface CompanyPresetRec {
  companyId: string;
  presetId: string;
  enabled: boolean;
}

export class LocalCompanyStore implements CompanyStore {
  async list(): Promise<Company[]> {
    return (readDb().companies as Company[])
      .map(normalizeCompany)
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  async get(id: string): Promise<Company | null> {
    const found = (readDb().companies as Company[]).find((c) => c.id === id);
    return found ? normalizeCompany(found) : null;
  }
  async create(input: { name: string; slug: string }): Promise<Company> {
    const company: Company = {
      id: newId(),
      ...input,
      createdAt: new Date().toISOString(),
      timezone: browserTimeZone(),
      linkDefaults: { allowUploads: true, expiryDays: null, useCap: null },
    };
    mutate((db) => db.companies.push(company));
    return company;
  }
  async update(id: string, patch: CompanyPatch): Promise<Company> {
    return mutate((db) => {
      const companies = db.companies as Company[];
      const i = companies.findIndex((c) => c.id === id);
      if (i < 0) throw new Error(`Company ${id} not found`);
      companies[i] = { ...normalizeCompany(companies[i]), ...patch };
      return companies[i];
    });
  }
  /** Mirrors the schema's cascades: every collection scoped to the company
   * goes with it, so a dev-mode deletion behaves like the real one. */
  async delete(id: string): Promise<void> {
    mutate((db) => {
      const templateIds = new Set(
        (db.templates as TemplateSchema[]).filter((t) => t.companyId === id).map((t) => t.id),
      );
      db.companies = (db.companies as Company[]).filter((c) => c.id !== id);
      db.templates = (db.templates as TemplateSchema[]).filter((t) => t.companyId !== id);
      db.brandKits = (db.brandKits as BrandKit[]).filter((k) => k.companyId !== id);
      db.brandAssets = (db.brandAssets as BrandAsset[]).filter((a) => a.companyId !== id);
      db.usageEvents = (db.usageEvents as UsageEventRec[]).filter((e) => e.companyId !== id);
      db.templateLinks = (db.templateLinks as TemplateLinkRec[]).filter(
        (l) => !templateIds.has(l.templateId),
      );
      db.companyCanvasPresets = (db.companyCanvasPresets as CompanyPresetRec[]).filter(
        (p) => p.companyId !== id,
      );
      db.generateThreads = (db.generateThreads as GenerateThreadRec[]).filter(
        (t) => t.companyId !== id,
      );
    });
  }
  async isSlugAvailable(slug: string, excludeCompanyId: string): Promise<boolean> {
    return !(readDb().companies as Company[]).some(
      (c) => c.slug === slug && c.id !== excludeCompanyId,
    );
  }
  async hasAnyCompany(): Promise<boolean> {
    return readDb().companies.length > 0;
  }
  // Every workspace offers the whole catalogue (new look, Phase 3); the
  // stored companyCanvasPresets rows are no longer read.
  async listCanvasSizes(_companyId?: string): Promise<CanvasSize[]> {
    return SIZE_CATALOG;
  }
}

/** The local twin of the templates_family_size_key index (migration 0051):
 * one member per size in a family. The message carries the index name, as
 * the Postgres error does, so saveErrorMessage reads both the same way. */
function assertFamilySizeFree(templates: TemplateSchema[], t: TemplateSchema): void {
  if (!t.familyId) return;
  const clash = templates.some(
    (o) =>
      o.id !== t.id &&
      o.companyId === t.companyId &&
      o.familyId === t.familyId &&
      o.canvasWidth === t.canvasWidth &&
      o.canvasHeight === t.canvasHeight,
  );
  if (clash) {
    throw new Error('duplicate key value violates unique constraint "templates_family_size_key"');
  }
}

/** A family of one is no family: clear the last member's id, in place. */
function dissolveIfAlone(templates: TemplateSchema[], from: TemplateSchema): void {
  const members = templates.filter(
    (t) => t.companyId === from.companyId && t.familyId === from.familyId,
  );
  if (members.length !== 1) return;
  delete members[0].familyId;
}

export class LocalTemplateStore implements TemplateStore {
  async listPublished(companyId: string): Promise<TemplateSchema[]> {
    return (await this.listAll(companyId)).filter((t) => t.status === "published");
  }
  async listAll(companyId: string): Promise<TemplateSchema[]> {
    return (readDb().templates as TemplateSchema[])
      .filter((t) => t.companyId === companyId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  async get(id: string): Promise<TemplateSchema | null> {
    return (readDb().templates as TemplateSchema[]).find((t) => t.id === id) ?? null;
  }
  async create(input: NewTemplateInput): Promise<TemplateSchema> {
    const now = new Date().toISOString();
    // familyId is written only through setFamily, as in the Supabase store.
    const { familyId: _f, ...rest } = input;
    const template: TemplateSchema = { ...rest, id: newId(), createdAt: now, updatedAt: now };
    mutate((db) => db.templates.push(template));
    return template;
  }
  async update(id: string, patch: Partial<NewTemplateInput>): Promise<TemplateSchema> {
    return mutate((db) => {
      const templates = db.templates as TemplateSchema[];
      const i = templates.findIndex((t) => t.id === id);
      if (i < 0) throw new Error(`Template ${id} not found`);
      // familyId is written only through setFamily, as in the Supabase store.
      const { familyId: _f, ...rest } = patch;
      const next = { ...templates[i], ...rest, updatedAt: new Date().toISOString() };
      assertFamilySizeFree(templates, next);
      templates[i] = next;
      return templates[i];
    });
  }
  async setStatus(id: string, status: TemplateStatus): Promise<void> {
    await this.update(id, { status });
  }
  async duplicate(id: string, name: string): Promise<TemplateSchema> {
    const source = await this.get(id);
    if (!source) throw new Error(`Template ${id} not found`);
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = source;
    return this.create({
      ...rest,
      name,
      status: "draft",
      // New field ids; fieldKeys stay EXACTLY as-is so caption merge tags,
      // layout groups, and variation overrides keep working. backgroundUrl
      // is copied by reference, not re-uploaded. `rest` carries `variants`
      // across untouched — variation ids are client-minted, never row ids.
      fields: source.fields.map((f) => ({ ...f, id: newId() })),
    });
  }
  async delete(id: string): Promise<void> {
    mutate((db) => {
      const gone = (db.templates as TemplateSchema[]).find((t) => t.id === id);
      db.templates = (db.templates as TemplateSchema[]).filter((t) => t.id !== id);
      if (gone?.familyId) dissolveIfAlone(db.templates as TemplateSchema[], gone);
    });
  }
  async listFamily(companyId: string, familyId: string): Promise<TemplateSchema[]> {
    return (readDb().templates as TemplateSchema[])
      .filter((t) => t.companyId === companyId && t.familyId === familyId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  async setFamily(templateIds: string[], familyId: string | null): Promise<void> {
    if (!templateIds.length) return;
    mutate((db) => {
      const templates = db.templates as TemplateSchema[];
      const ids = new Set(templateIds);
      const left = templates.filter((t) => ids.has(t.id) && t.familyId);
      // Checked as a whole before anything is written, as the one Supabase
      // statement is: every row joins or none does.
      const next = templates.map((t) => {
        if (!ids.has(t.id)) return t;
        const { familyId: _f, ...rest } = t;
        return familyId ? { ...rest, familyId } : rest;
      });
      for (const t of next) if (ids.has(t.id)) assertFamilySizeFree(next, t);
      db.templates = next;
      // Every family a row left behind, by an unlink or by joining another.
      for (const t of left) if (t.familyId !== familyId) dissolveIfAlone(next, t);
    });
  }
  async uploadBackground(_companyId: string, file: Blob): Promise<string> {
    return fileToDataUrl(file); // data URLs stand in for Storage URLs in dev
  }
}

export class LocalBrandKitStore implements BrandKitStore {
  async getActive(companyId: string): Promise<BrandKit | null> {
    const kit = (readDb().brandKits as Array<Partial<BrandKit> & BrandKit>).find(
      (k) => k.companyId === companyId,
    );
    if (!kit) return null;
    // Kits saved before the rules engine existed lack the new arrays; kits
    // saved before font roles get them as they load (PHASE-6 §9 D3).
    return withFontRoles({
      ...kit,
      typeStyles: kit.typeStyles ?? [],
      guidelines: kit.guidelines ?? [],
    });
  }
  async upsert(companyId: string, kit: Omit<BrandKit, "id" | "companyId">): Promise<BrandKit> {
    return mutate((db) => {
      const kits = db.brandKits as BrandKit[];
      const i = kits.findIndex((k) => k.companyId === companyId);
      const next: BrandKit = { ...kit, id: i >= 0 ? kits[i].id : newId(), companyId };
      if (i >= 0) kits[i] = next;
      else kits.push(next);
      return next;
    });
  }
}

export class LocalBrandAssetStore implements BrandAssetStore {
  async list(companyId: string, kind?: BrandAsset["kind"]): Promise<BrandAsset[]> {
    return (readDb().brandAssets as BrandAsset[]).filter(
      (a) => a.companyId === companyId && (!kind || a.kind === kind),
    );
  }
  async upload(
    companyId: string,
    kind: BrandAsset["kind"],
    file: File,
    metadata: BrandAsset["metadata"] = {},
  ): Promise<BrandAsset> {
    const asset: BrandAsset = {
      id: newId(),
      companyId,
      kind,
      name: file.name,
      url: await fileToDataUrl(file),
      metadata,
      createdAt: new Date().toISOString(),
    };
    mutate((db) => db.brandAssets.push(asset));
    return asset;
  }
  async update(
    id: string,
    patch: { name?: string; metadata?: BrandAsset["metadata"] },
  ): Promise<BrandAsset> {
    return mutate((db) => {
      const assets = db.brandAssets as BrandAsset[];
      const i = assets.findIndex((a) => a.id === id);
      if (i < 0) throw new Error("Asset not found.");
      const next: BrandAsset = {
        ...assets[i],
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        // Merge like the Supabase store — see the interface note.
        ...(patch.metadata !== undefined
          ? { metadata: { ...assets[i].metadata, ...patch.metadata } }
          : {}),
      };
      assets[i] = next;
      return next;
    });
  }
  async replace(
    id: string,
    file: File,
    metadata: BrandAsset["metadata"] = {},
  ): Promise<BrandAsset> {
    const url = await fileToDataUrl(file);
    return mutate((db) => {
      const assets = db.brandAssets as BrandAsset[];
      const i = assets.findIndex((a) => a.id === id);
      if (i < 0) throw new Error("Asset not found.");
      const next: BrandAsset = {
        ...assets[i],
        name: file.name,
        url,
        metadata: { ...assets[i].metadata, ...metadata },
      };
      assets[i] = next;
      return next;
    });
  }
  async remove(id: string): Promise<void> {
    mutate((db) => {
      db.brandAssets = (db.brandAssets as BrandAsset[]).filter((a) => a.id !== id);
    });
  }
}

export class LocalUsageStore implements UsageStore {
  /** No model calls happen on the localStorage backend, so there is no AI
   * usage to show and Settings leaves the card out. */
  async getAiUsage(): Promise<null> {
    return null;
  }

  async record(
    companyId: string,
    templateId: string,
    action: UsageAction,
    userId?: string,
    variantId?: string | null,
  ): Promise<void> {
    const event: UsageEventRec = {
      id: newId(),
      companyId,
      templateId,
      action,
      // As the Supabase trigger does (0044, PHASE-8 §9 D2): a member event
      // with no user is the signed-in member's, here the one dev user.
      userId: userId ?? LOCAL_DEV_USER_ID,
      variantId: variantId ?? null,
      actor: "member",
      createdAt: new Date().toISOString(),
    };
    mutate((db) => db.usageEvents.push(event));
  }
  async recordBulk(
    companyId: string,
    templateId: string,
    count: number,
    userId?: string,
    variantId?: string | null,
  ): Promise<void> {
    if (count <= 0) return;
    const createdAt = new Date().toISOString();
    const events: UsageEventRec[] = Array.from({ length: count }, () => ({
      id: newId(),
      companyId,
      templateId,
      action: "bulk_export",
      userId: userId ?? null,
      variantId: variantId ?? null,
      actor: "member",
      createdAt,
    }));
    mutate((db) => db.usageEvents.push(...events));
  }
  async getUsageSummary(companyId: string): Promise<UsageSummary> {
    const db = readDb();
    const templates = db.templates as TemplateSchema[];
    const byTemplate = new Map<string, UsageSummaryRow>();
    for (const e of (db.usageEvents as UsageEventRec[]).filter((e) => e.companyId === companyId)) {
      const row = byTemplate.get(e.templateId) ?? {
        templateId: e.templateId,
        templateName: templates.find((t) => t.id === e.templateId)?.name ?? "(deleted template)",
        opens: 0,
        downloads: 0,
        shares: 0,
        bulkExports: 0,
        publicOpens: 0,
        publicDownloads: 0,
        lastUsedAt: null,
      };
      const viaLink = e.actor === "public";
      // Named explicitly — see the note in 0027_share_events.sql.
      if (e.action === "open") {
        row.opens += 1;
        if (viaLink) row.publicOpens += 1;
      } else if (e.action === "download") {
        row.downloads += 1;
        if (viaLink) row.publicDownloads += 1;
      } else if (e.action === "share") {
        row.shares += 1;
      } else if (e.action === "bulk_export") {
        row.bulkExports += 1;
      }
      if (!row.lastUsedAt || e.createdAt > row.lastUsedAt) row.lastUsedAt = e.createdAt;
      byTemplate.set(e.templateId, row);
    }
    const rows = [...byTemplate.values()].sort(
      (a, b) => b.downloads - a.downloads || b.opens - a.opens,
    );
    return { rows, totalDownloads: rows.reduce((n, r) => n + r.downloads, 0) };
  }
  async getDailyActivity(companyId: string, days: number, timeZone?: string) {
    const db = readDb();
    return bucketDailyActivity(
      (db.usageEvents as UsageEventRec[]).filter((e) => e.companyId === companyId),
      days,
      timeZone,
    );
  }
  async getMonthlyUsage(companyId: string, timeZone = "UTC"): Promise<MonthlyUsage> {
    const since = monthStartIso(timeZone);
    return summarizeMonthlyUsage(
      (readDb().usageEvents as UsageEventRec[]).filter(
        (e) => e.companyId === companyId && e.createdAt >= since,
      ),
      timeZone,
    );
  }
  async getInsightEvents(companyId: string, sinceIso: string) {
    return (readDb().usageEvents as UsageEventRec[])
      .filter((e) => e.companyId === companyId && e.createdAt >= sinceIso)
      .map((e) => ({
        templateId: e.templateId,
        action: e.action,
        // See UsageEventRec.actor: absent means member (pre-column rows).
        actor: e.actor ?? ("member" as UsageActor),
        userId: e.userId,
        linkId: e.linkId ?? null,
        variantId: e.variantId ?? null,
        createdAt: e.createdAt,
      }));
  }
  async listEvents(companyId: string) {
    return (readDb().usageEvents as UsageEventRec[])
      .filter((e) => e.companyId === companyId)
      .map((e) => ({
        templateId: e.templateId,
        action: e.action,
        actor: e.actor ?? ("member" as UsageActor),
        userId: e.userId,
        createdAt: e.createdAt,
      }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  /** Joined exactly as the Supabase store joins it, over whatever links the
   * local document store holds. Normally none — this backend cannot issue
   * one — in which case the Insights card simply does not appear. */
  async getPublicLinkUsage(companyId: string): Promise<PublicLinkUsageRow[]> {
    const db = readDb();
    const templates = db.templates as TemplateSchema[];
    const links = (db.templateLinks as TemplateLinkRec[])
      .map((l) => ({
        id: l.id,
        name: l.name,
        token: l.token ?? null,
        templateId: l.templateId,
        templateName: templates.find((t) => t.id === l.templateId)?.name ?? "(deleted template)",
        revokedAt: l.revokedAt ?? null,
        createdAt: l.createdAt,
      }))
      .filter((l) => templates.some((t) => t.id === l.templateId && t.companyId === companyId));
    const events = (db.usageEvents as UsageEventRec[])
      .filter((e) => e.companyId === companyId && e.actor === "public" && e.linkId)
      .map((e) => ({ linkId: e.linkId!, action: e.action, createdAt: e.createdAt }));
    return joinLinkUsage(links, events);
  }
}

/** The one identity the dev backend has. It has no accounts (DevAuthProvider
 * signs nobody in), so every chat saved here belongs to this id; the store
 * still scopes by it, so it reads the way generate_threads does under RLS. */
export const LOCAL_DEV_USER_ID = "local-dev-user";

interface GenerateThreadRec extends GenerateThreadRecord {
  companyId: string;
  userId: string;
}

const toThreadSummary = (r: GenerateThreadRec): GenerateThreadSummary => ({
  id: r.id,
  title: r.title,
  platforms: platformsInOrder(r.platforms),
  preview: r.preview ?? null,
  templateId: r.templateId ?? null,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

/** Saved Generate chats, with the Supabase store's semantics: the dev
 * user's own chats in one company, newest first on (updatedAt, id), the
 * same cursor, the same title match and platform order, and the same
 * refusal of any data: value. localStorage is small, so a write that runs
 * out of room throws like any failed save and the chat stays in memory. */
export class LocalGenerateThreadStore implements GenerateThreadStore {
  private own(companyId: string): GenerateThreadRec[] {
    return (readDb().generateThreads as GenerateThreadRec[]).filter(
      (t) => t.companyId === companyId && t.userId === LOCAL_DEV_USER_ID,
    );
  }
  async list(
    companyId: string,
    opts: { limit: number; before?: string; platform?: PlatformId; q?: string },
  ): Promise<{ items: GenerateThreadSummary[]; nextBefore: string | null }> {
    const limit = pageLimit(opts.limit);
    const cursor = opts.before ? decodeThreadCursor(opts.before) : null;
    const rows = this.own(companyId)
      .filter((t) => !opts.platform || t.platforms.includes(opts.platform))
      .filter((t) => titleMatches(t.title, opts.q))
      .sort(compareThreadKeys)
      .filter((t) => !cursor || comesAfter(t, cursor))
      .slice(0, limit + 1);
    return pageOf(rows.map(toThreadSummary), limit);
  }
  async platformsInUse(companyId: string): Promise<PlatformId[]> {
    return platformsInOrder(this.own(companyId).flatMap((t) => t.platforms));
  }
  async get(companyId: string, id: string): Promise<GenerateThreadRecord | null> {
    const found = this.own(companyId).find((t) => t.id === id);
    return found ? { ...toThreadSummary(found), turns: found.turns ?? [] } : null;
  }
  async create(companyId: string, input: GenerateThreadInput): Promise<GenerateThreadRecord> {
    assertNoDataUrls(input);
    const now = new Date().toISOString();
    const rec: GenerateThreadRec = {
      ...normalizeThreadInput(input),
      id: newId(),
      companyId,
      userId: LOCAL_DEV_USER_ID,
      createdAt: now,
      updatedAt: now,
    };
    mutate((db) => db.generateThreads.push(rec));
    // A copy, as a row read back would be: the caller's turns are not
    // aliased by what the store returns.
    const saved = JSON.parse(JSON.stringify(rec)) as GenerateThreadRec;
    return { ...toThreadSummary(saved), turns: saved.turns };
  }
  async update(companyId: string, id: string, input: GenerateThreadInput): Promise<void> {
    assertNoDataUrls(input);
    mutate((db) => {
      const rows = db.generateThreads as GenerateThreadRec[];
      const i = rows.findIndex(
        (t) => t.id === id && t.companyId === companyId && t.userId === LOCAL_DEV_USER_ID,
      );
      // As the Supabase store: a chat that is gone is not silently saved.
      if (i < 0) throw new Error(`Chat ${id} not found`);
      rows[i] = { ...rows[i], ...normalizeThreadInput(input), updatedAt: new Date().toISOString() };
    });
  }
  async remove(companyId: string, id: string): Promise<void> {
    mutate((db) => {
      db.generateThreads = (db.generateThreads as GenerateThreadRec[]).filter(
        (t) => !(t.id === id && t.companyId === companyId && t.userId === LOCAL_DEV_USER_ID),
      );
    });
  }
}

interface ProfileRec extends AccountProfile {
  userId: string;
}

/** Dev mode has one dev user and no real accounts. Its profile (name, role,
 * photo) lives in the dev database so Settings, Account and the sidebar can
 * be seen and edited; email, password and notification preferences need
 * real accounts, so isAvailable() says false and the section explains. */
export class LocalAccountStore implements AccountStore {
  private static readonly REASON =
    "Account settings need the Supabase backend with auth enabled — this dev backend has no real accounts.";
  isAvailable(): boolean {
    return false;
  }
  async getProfile(userId: string): Promise<AccountProfile> {
    const rec = (readDb().profiles as ProfileRec[]).find((p) => p.userId === userId);
    return { name: rec?.name ?? null, jobRole: rec?.jobRole ?? null, avatar: rec?.avatar ?? null };
  }
  private patch(userId: string, patch: Partial<AccountProfile>): void {
    mutate((db) => {
      const list = db.profiles as ProfileRec[];
      const rec = list.find((p) => p.userId === userId);
      if (rec) Object.assign(rec, patch);
      else list.push({ userId, name: null, jobRole: null, avatar: null, ...patch });
    });
  }
  async setDisplayName(userId: string, name: string): Promise<void> {
    this.patch(userId, { name: name.trim() || null });
  }
  async setJobRole(userId: string, role: string): Promise<void> {
    this.patch(userId, { jobRole: role });
  }
  async setAvatar(userId: string, image: Blob): Promise<string> {
    const avatar = await fileToDataUrl(image);
    this.patch(userId, { avatar });
    return avatar;
  }
  async removeAvatar(userId: string): Promise<void> {
    this.patch(userId, { avatar: null });
  }
  async changeEmail(): Promise<never> {
    throw new Error(LocalAccountStore.REASON);
  }
  async changePassword(): Promise<never> {
    throw new Error(LocalAccountStore.REASON);
  }
  async getNotificationPrefs() {
    return { inviteAccepted: true, weeklyDigest: true, linkExpiring: true };
  }
  async setNotificationPrefs(): Promise<never> {
    throw new Error(LocalAccountStore.REASON);
  }
}

/** Dev mode has no real users: People management needs the Supabase
 * backend. A seeded workspace may list members (read-only), so Insights'
 * member filter has names in development and in the screenshots. */
export class LocalPeopleStore {
  async list(companyId: string): Promise<Member[]> {
    return (readDb().members as Array<Member & { companyId: string }>)
      .filter((m) => m.companyId === companyId)
      .map(({ userId, email, name, role }) => ({ userId, email, name, role }));
  }
  async invite(): Promise<InviteDelivery> {
    throw new Error("Inviting people requires the Supabase backend with auth enabled.");
  }
  async setRole(): Promise<void> {
    throw new Error("Requires the Supabase backend.");
  }
  async remove(): Promise<void> {
    throw new Error("Requires the Supabase backend.");
  }
}

/** Dev mode has no Edge Functions, so Figma import is unavailable — the
 * Creator detects this and shows only the manual PNG path. */
/** Public links need a server: a token has to be minted and hashed where the
 * browser cannot reach, and the read path has to bypass RLS under the
 * service role. Neither exists on the localStorage backend, so this says so
 * rather than pretending. The admin UI checks isAvailable() and explains
 * instead of offering a button that cannot work. */
export class LocalPublicLinkStore implements PublicLinkStore {
  private static readonly REASON = "Public links require the Supabase backend (see .env.example).";
  isAvailable(): boolean {
    return false;
  }
  async list(): Promise<never[]> {
    return [];
  }
  /** READ-ONLY, like Insights' per-link card: this backend cannot issue a
   * link, but a seeded collection still renders in the Sharing inventory so
   * the surface is demoable. The join is the shared, tested predicate. */
  async listAll(companyId: string): Promise<CompanyTemplateLink[]> {
    const db = readDb();
    const templates = (db.templates as TemplateSchema[]).map((t) => ({
      id: t.id,
      name: t.name,
      companyId: t.companyId,
    }));
    const links = (db.templateLinks as TemplateLinkRec[]).map((l) => ({
      id: l.id,
      name: l.name,
      templateId: l.templateId,
      // The dev collection stores only the fields Insights needs; the rest
      // take the column defaults from 0026.
      allowUploads: true,
      pinnedVariantId: null,
      expiresAt: null,
      useCap: null,
      useCount: 0,
      revokedAt: l.revokedAt ?? null,
      createdAt: l.createdAt,
      lastUsedAt: null,
    }));
    return joinCompanyLinks(links, templates, companyId);
  }
  async create(): Promise<never> {
    throw new Error(LocalPublicLinkStore.REASON);
  }
  async update(): Promise<never> {
    throw new Error(LocalPublicLinkStore.REASON);
  }
  async revoke(): Promise<never> {
    throw new Error(LocalPublicLinkStore.REASON);
  }
  async regenerate(): Promise<never> {
    throw new Error(LocalPublicLinkStore.REASON);
  }
}

/** Generate and the template chat need Edge Functions and a model key,
 * neither of which the dev backend has. In a development build a stand-in
 * answers both chats from the workspace's own templates
 * (templateChatStandIn.ts), so they run end to end locally. The import
 * sits behind import.meta.env.DEV, so a production bundle has none of it:
 * it says it is not configured and refuses everything, and the surfaces
 * explain rather than offering a button that cannot work. */
export class LocalGenerateProvider implements GenerateProvider {
  isConfigured(): boolean {
    return import.meta.env.DEV;
  }
  async generate(
    companyId: string,
    input: GenerateInput,
    opts?: GenerateCallOptions,
  ): Promise<GenerateResult> {
    if (import.meta.env.DEV) {
      const { standInGenerate } = await import("./templateChatStandIn");
      const store = new LocalTemplateStore();
      return standInGenerate(
        companyId,
        input,
        { get: (id) => store.get(id), listPublished: (id) => store.listPublished(id) },
        opts?.signal,
      );
    }
    throw new Error(
      "Generate requires the Supabase backend and an Anthropic API key (see .env.example).",
    );
  }
  async repair(_companyId: string, input: GenerateRepairInput): Promise<GenerateRepairResult> {
    if (import.meta.env.DEV) {
      const { standInRepair } = await import("./templateChatStandIn");
      return standInRepair(input);
    }
    throw new Error(
      "Generate requires the Supabase backend and an Anthropic API key (see .env.example).",
    );
  }
}

/** The screenshot run's stand-in for a workspace with Figma and Canva
 * connected (new brand, Phase 6a): sessionStorage "sp-dev-design-import"
 * set to "connected" makes the dev backend say so, so New template and the
 * import dialogs draw what their frames show. The imports themselves still
 * need the Supabase backend; a dev stall holds one in progress. */
function devImportConnected(): boolean {
  if (!import.meta.env.DEV) return false;
  try {
    return sessionStorage.getItem("sp-dev-design-import") === "connected";
  } catch {
    return false;
  }
}

export class LocalDesignImportProvider implements DesignImportProvider {
  readonly providers: import("../../types").DesignSourceKind[] = [];
  isConfigured(): boolean {
    return devImportConnected();
  }
  async isConnected(): Promise<boolean> {
    return devImportConnected();
  }
  async connect(): Promise<void> {
    throw new Error("Figma integration requires the Supabase backend (see .env.example).");
  }
  async importFromUrl(): Promise<DesignImportResult> {
    throw new Error("Figma integration requires the Supabase backend (see .env.example).");
  }
  async importElementsFromUrl(): Promise<never> {
    throw new Error("Figma integration requires the Supabase backend (see .env.example).");
  }
  async importStylesFromUrl(): Promise<never> {
    throw new Error("Figma integration requires the Supabase backend (see .env.example).");
  }
  async renderLayers(): Promise<never> {
    throw new Error("Figma integration requires the Supabase backend (see .env.example).");
  }
  async canvaStatus(): Promise<{ enabled: boolean; connected: boolean }> {
    const connected = devImportConnected();
    return { enabled: connected, connected };
  }
  /** Nothing to report: the Integrations section checks isConfigured() first
   * and explains the dev backend instead of rendering these rows. */
  async connectionInfo(): Promise<never[]> {
    return [];
  }
  async disconnect(): Promise<never> {
    throw new Error("Integrations require the Supabase backend (see .env.example).");
  }
  async canvaConnectStart(): Promise<never> {
    throw new Error("Canva integration requires the Supabase backend.");
  }
  async canvaConnectCallback(): Promise<never> {
    throw new Error("Canva integration requires the Supabase backend.");
  }
  /** Deterministic demo stub — never calls Anthropic. Two plausible fields so
   * the builder's auto-build path is demoable with no Supabase and no key. */
  async autoBuild(
    _companyId: string,
    source: import("../../types").DesignSource,
    _hint?: string,
  ): Promise<import("../../types").AutoBuildResult> {
    if (source.kind !== "image") {
      throw new Error(
        "Auto-build from a link requires the Supabase backend; upload an image instead.",
      );
    }
    const w = source.canvasWidth;
    const h = source.canvasHeight;
    const fields: import("../../types").TemplateField[] = [
      {
        id: newId(),
        label: "Headline",
        fieldKey: "headline",
        type: "text",
        x: Math.round(w * 0.08),
        y: Math.round(h * 0.12),
        width: Math.round(w * 0.84),
        height: Math.round(h * 0.12),
        placeholder: "Big announcement",
        required: true,
        maxLength: 60,
        textSizing: "shrink",
      },
      {
        id: newId(),
        label: "Photo",
        fieldKey: "photo",
        type: "image",
        x: Math.round(w * 0.3),
        y: Math.round(h * 0.35),
        width: Math.round(w * 0.4),
        height: Math.round(h * 0.4),
        objectFit: "cover",
      },
    ];
    return {
      sourceKind: "image",
      backgroundUrl: source.backgroundUrl,
      canvasWidth: w,
      canvasHeight: h,
      fields,
      template: {
        name: "Auto-built template",
        description: "Demo proposal from the local stub.",
        category: "General",
        tags: ["demo"],
        captionTemplate: "{headline} — see the photo!",
      },
      rationale: [
        { fieldKey: "headline", why: "The main line changes on every post." },
        { fieldKey: "photo", why: "A photo slot members fill per post." },
      ],
      warnings: ["Local demo stub — no model was called."],
      meta: {
        model: "local-stub",
        sourceKind: "image",
        generatedAt: new Date(0).toISOString(),
        elementCount: 2,
        editableCount: 2,
      },
    };
  }
}

/** First-run hints on the localStorage backend: one key, a map by user id,
 * with the Supabase store's semantics. Storage that throws (a private
 * window, a full quota) reads as no hints yet and drops the write. */
const MEMBER_HINTS_KEY = "sp:member-hints:v1";

function readHints(): Record<string, MemberHintState> {
  try {
    const raw = localStorage.getItem(MEMBER_HINTS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Record<string, MemberHintState>) : {};
  } catch {
    return {};
  }
}

function writeHints(all: Record<string, MemberHintState>): void {
  try {
    localStorage.setItem(MEMBER_HINTS_KEY, JSON.stringify(all));
  } catch {
    // A hint is a nicety; losing one never breaks the chat.
  }
}

export class LocalMemberHintStore implements MemberHintStore {
  async get(userId: string): Promise<MemberHintState> {
    const row = readHints()[userId];
    return {
      plusOpened: row?.plusOpened === true,
      templateChatsStarted:
        typeof row?.templateChatsStarted === "number" ? Math.max(0, row.templateChatsStarted) : 0,
    };
  }

  async markPlusOpened(userId: string): Promise<void> {
    const all = readHints();
    all[userId] = { ...(await this.get(userId)), plusOpened: true };
    writeHints(all);
  }

  async noteTemplateChatStarted(userId: string): Promise<number> {
    const all = readHints();
    const current = await this.get(userId);
    const next = current.templateChatsStarted + 1;
    all[userId] = { ...current, templateChatsStarted: next };
    writeHints(all);
    return next;
  }
}

/** Connecting an app needs an OAuth server, which this backend has none of. */
export class LocalConnectedAppStore implements ConnectedAppStore {
  private static readonly REASON = "Connecting Claude needs the Supabase backend.";
  async request(): Promise<never> {
    throw new Error(LocalConnectedAppStore.REASON);
  }
  async approve(): Promise<never> {
    throw new Error(LocalConnectedAppStore.REASON);
  }
  async decline(): Promise<never> {
    throw new Error(LocalConnectedAppStore.REASON);
  }
}
