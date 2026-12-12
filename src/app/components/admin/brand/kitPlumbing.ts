// Shared plumbing for Brand Studio: the autosaving working copy of the kit
// (with the undo stack that makes autosave safe) and the binding usage maps
// that power the usage labels and the "this restyles N fields" notes.

import { useCallback, useEffect, useRef, useState } from "react";
import type { BrandKit, TemplateSchema } from "@/lib/types";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { useBrand } from "@/lib/brand/BrandContext";
import { DEFAULT_PALETTE } from "@/lib/theme";
import { typeStylesWithRoles } from "@/lib/brand/fontRoles";
import { dedupeColorKeys } from "./kitOps";

export type KitShape = Omit<BrandKit, "id" | "companyId">;

/** The kit as the studio treats it — saved values, with the defaults that
 * stand in for anything a tenant hasn't set. Colors heal duplicate keys on
 * adoption (see dedupeColorKeys) — a kit saved while newCustomColor could
 * reuse a removed number would otherwise open two cards for one edit. */
export function kitShape(kit: BrandKit | null): KitShape {
  return {
    colors: dedupeColorKeys(kit?.colors ?? DEFAULT_PALETTE),
    // With font roles in place (PHASE-6 §9 D3); the defaults stand in for a
    // kit with no styles, taking its faces.
    typeStyles: typeStylesWithRoles(kit),
    // Guidelines have no surface anymore but the data is preserved — every
    // save carries them through untouched.
    guidelines: kit?.guidelines ?? [],
    headingFont: kit?.headingFont ?? { source: "google", family: "Montserrat" },
    bodyFont: kit?.bodyFont ?? { source: "google", family: "Inter" },
    primaryLogoAssetId: kit?.primaryLogoAssetId,
    // Per-surface primaries (D12) ride every save so autosave never drops
    // them; a kit saved before they existed reads both from the one
    // primary it had.
    primaryLogoDarkAssetId: kit?.primaryLogoDarkAssetId ?? kit?.primaryLogoAssetId,
    primaryLogoLightAssetId: kit?.primaryLogoLightAssetId ?? kit?.primaryLogoAssetId,
    // Enforcement lives in Settings, not the studio — but the studio's saves
    // write the whole kit, so dropping these here would silently reset them.
    allowStyleOverride: kit?.allowStyleOverride ?? false,
    allowOffPalette: kit?.allowOffPalette ?? true,
    // The design system rides every save too: dropping it here would reset
    // the admin's role corrections on the next autosave.
    ...(kit?.system ? { system: kit.system } : {}),
  };
}

/** A commit that can be taken back: the snapshot to restore, and the line
 * the toast shows while the offer stands. */
export interface UndoOffer {
  message: string;
  snapshot: KitShape;
}

export interface CommitOptions {
  /** Toast line. Omit for edits too small to announce (a hex nudge). */
  message?: string;
  /** Consecutive commits under the same key collapse into one undo step, so
   * dragging a color picker doesn't bury the stack under 60 entries. */
  coalesceKey?: string;
}

/** Input types with no caret, so no native undo to defer to. */
const NON_TEXT_INPUTS = new Set([
  "checkbox",
  "radio",
  "color",
  "range",
  "file",
  "button",
  "submit",
]);

function isTextEntry(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  if (el.isContentEditable || el.tagName === "TEXTAREA") return true;
  if (el.tagName !== "INPUT") return false;
  return !NON_TEXT_INPUTS.has((el as HTMLInputElement).type);
}

/** How long a run of same-key commits stays one undo step. */
const COALESCE_MS = 900;
/** Writes trail the keystroke by this much — the screen never waits on the
 * network, and a burst of edits costs one round trip. */
const AUTOSAVE_MS = 600;
const HISTORY_CAP = 40;
/** How long the undo toast shows. The Toast owns the timer and waits while
 * the pointer or focus is on it (ElevenLabs PROMPT.md section 7.2). */
export const TOAST_MS = 5000;

/** Brand Studio's working copy of the kit. Every edit lands locally at once,
 * persists a beat later, and pushes an undo step — there is no Save button
 * and no dirty state to lose. Undo is the safety net that replaces the old
 * per-category confirmation: a change that propagates says so in its toast,
 * with the way back one click away. */
export function useBrandDraft() {
  const { company } = useAuth();
  const { kit, kitFor, assets, refresh } = useBrand();

  const [draft, setDraft] = useState<KitShape>(() => kitShape(kit));
  const [history, setHistory] = useState<KitShape[]>([]);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [undoOffer, setUndoOffer] = useState<UndoOffer | null>(null);

  const draftRef = useRef(draft);
  draftRef.current = draft;
  /** The workspace whose kit the draft holds, null until a load says. A
   * switch moves `company` at once, and the draft follows only when the new
   * load lands. */
  const draftInRef = useRef(
    kit ? kit.companyId : company && kitFor === company.id ? company.id : null,
  );

  const saveTimer = useRef<number | undefined>(undefined);
  const lastCommit = useRef<{ key: string; at: number; start: KitShape } | null>(null);

  const pendingRef = useRef(false);
  /** The workspace whose last write failed, while that write stands. */
  const failedInRef = useRef<string | null>(null);

  // Adopt a kit only when a DIFFERENT one arrives (first load, company
  // switch). Our own saves refresh the context, and re-adopting there would
  // fight whatever the user typed while the write was in flight.
  const adoptedKitIdRef = useRef<string | null>(null);
  useEffect(() => {
    let adopted: KitShape;
    let workspace: string;
    if (kit) {
      if (adoptedKitIdRef.current === kit.id) return;
      // The draft already holds this workspace: the kit it started from, or
      // the defaults whose first save made this kit. Taking it again would
      // drop Undo and anything typed since.
      const holds = adoptedKitIdRef.current === null && draftInRef.current === kit.companyId;
      adoptedKitIdRef.current = kit.id;
      if (holds) return;
      adopted = kitShape(kit);
      workspace = kit.companyId;
    } else {
      // A workspace with no kit, once its own load says so, starts from the
      // defaults, as opening Brand Studio there does.
      if (!company || kitFor !== company.id || draftInRef.current === company.id) return;
      adoptedKitIdRef.current = null;
      adopted = kitShape(null);
      workspace = company.id;
    }
    if (workspace !== draftInRef.current) {
      // Everything said about the old workspace's edits stays with it: its
      // waiting write, its save status, and the Undo its toast offers, which
      // would put its kit back in this one.
      window.clearTimeout(saveTimer.current);
      pendingRef.current = false;
      setPending(false);
      failedInRef.current = null;
      setSaveFailed(false);
      setSavedAt(null);
      setError(null);
    }
    setDraft(adopted);
    // At once, not at the next render, so no write can pair the new
    // workspace with the old draft.
    draftRef.current = adopted;
    draftInRef.current = workspace;
    setHistory([]);
    lastCommit.current = null;
    setUndoOffer(null);
  }, [kit, kitFor, company]);

  const flush = useCallback(async () => {
    window.clearTimeout(saveTimer.current);
    if (!company) return;
    pendingRef.current = false;
    setPending(false);
    // Never into a workspace whose kit the draft doesn't hold: right after a
    // switch, or from a timer set before the draft took the new kit. The
    // change that write carried went with the old draft.
    const target = company.id;
    if (draftInRef.current !== target) return;
    // A write that resolves after the draft took another workspace's kit
    // says nothing there.
    const stillHere = () => draftInRef.current === target;
    setSaving(true);
    setError(null);
    let stored = false;
    try {
      await stores.brandKits.upsert(target, draftRef.current);
      stored = true;
      if (stillHere()) setSavedAt(Date.now());
      await refresh(); // re-theme the app + reload fonts immediately
    } catch (e) {
      if (stillHere()) {
        setError(e instanceof Error ? e.message : "Couldn't save. Your last change isn't stored.");
      }
    } finally {
      // Only a write that didn't land leaves a change unsaved, not a refresh
      // failing after one. Every write carries the whole draft, so the next
      // write to land takes the failed change with it.
      if (stillHere()) {
        failedInRef.current = stored ? null : target;
        setSaveFailed(!stored);
      }
      setSaving(false);
    }
  }, [company, refresh]);

  const schedule = useCallback(() => {
    pendingRef.current = true;
    setPending(true);
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void flush(), AUTOSAVE_MS);
  }, [flush]);

  // Leaving the studio inside the debounce window must not cost the last
  // edit — in-app navigation just unmounts us, with no unload to warn on.
  const flushRef = useRef(flush);
  flushRef.current = flush;

  const showUndo = useCallback((offer: UndoOffer | null) => {
    setUndoOffer(offer);
  }, []);

  const commit = useCallback(
    (patch: Partial<KitShape>, options: CommitOptions = {}) => {
      const before = draftRef.current;
      const now = Date.now();
      const coalesced =
        !!options.coalesceKey &&
        lastCommit.current?.key === options.coalesceKey &&
        now - lastCommit.current.at < COALESCE_MS;
      lastCommit.current = options.coalesceKey
        ? {
            key: options.coalesceKey,
            at: now,
            start: coalesced ? lastCommit.current!.start : before,
          }
        : null;
      // A coalesced run keeps pointing at where it began, so undo after a
      // picker drag returns to the color you started from, not the last frame.
      const step = coalesced ? lastCommit.current!.start : before;

      setDraft({ ...before, ...patch });
      draftRef.current = { ...before, ...patch };
      if (!coalesced) setHistory((h) => [...h.slice(-(HISTORY_CAP - 1)), before]);
      if (options.message) showUndo({ message: options.message, snapshot: step });
      schedule();
    },
    [schedule, showUndo],
  );

  const undo = useCallback(
    (snapshot?: KitShape) => {
      const target = snapshot ?? (history.length ? history[history.length - 1] : undefined);
      if (!target) return;
      if (!snapshot) setHistory((h) => h.slice(0, -1));
      else setHistory((h) => h.filter((s) => s !== target));
      setDraft(target);
      draftRef.current = target;
      lastCommit.current = null;
      showUndo(null);
      void flush();
    },
    [history, flush, showUndo],
  );

  /** Escape on an in-place edit (PHASE-6 §9 D7 to D9): back to where the
   * edit began, and the undo steps it recorded go with it, so Undo can't
   * reapply part of a cancelled edit. `depth` is the stack's length when the
   * edit began. */
  const cancelTo = useCallback(
    (snapshot: KitShape, depth: number) => {
      setHistory((h) => h.slice(0, depth));
      setDraft(snapshot);
      draftRef.current = snapshot;
      lastCommit.current = null;
      showUndo(null);
      void flush();
    },
    [flush, showUndo],
  );

  /** A logo file is gone (PHASE-6 §9 D6): apply the primary handoff without
   * an undo step, and point every step that named the deleted file as a
   * primary at the handoff's result instead, so no Undo can restore a
   * primary pointing at a file that no longer exists. */
  const forgetAsset = useCallback(
    (assetId: string, patch: Partial<KitShape>) => {
      const next = { ...draftRef.current, ...patch };
      const scrub = (k: KitShape): KitShape => {
        const out = { ...k };
        for (const key of [
          "primaryLogoAssetId",
          "primaryLogoDarkAssetId",
          "primaryLogoLightAssetId",
        ] as const) {
          if (out[key] === assetId) out[key] = next[key];
        }
        return out;
      };
      setDraft(next);
      draftRef.current = next;
      setHistory((h) => h.map(scrub));
      setUndoOffer((o) => (o ? { ...o, snapshot: scrub(o.snapshot) } : o));
      lastCommit.current = null;
      if (Object.keys(patch).length) schedule();
    },
    [schedule],
  );

  // ⌘Z anywhere on the page, except where the browser's own text undo is
  // what the user means. A focused checkbox or swatch has no text undo to
  // defer to, so the shortcut still reaches the kit from there.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.key.toLowerCase() !== "z") return;
      if (isTextEntry(e.target)) return;
      e.preventDefault();
      undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo]);

  // A write that failed goes out once more on the way out too, since the
  // page that says "Not saved" is going away, while the draft still holds
  // the kit of the workspace it failed in.
  useEffect(
    () => () => {
      window.clearTimeout(saveTimer.current);
      const failedIn = failedInRef.current;
      const retry = failedIn !== null && failedIn === draftInRef.current;
      if (pendingRef.current || retry) void flushRef.current();
    },
    [],
  );

  return {
    company,
    kit,
    assets,
    refresh,
    draft,
    commit,
    undo,
    cancelTo,
    forgetAsset,
    /** The undo stack's length, which an in-place edit records on start. */
    historyDepth: history.length,
    canUndo: history.length > 0,
    undoOffer,
    dismissUndo: () => showUndo(null),
    savedAt,
    saving,
    /** The last write of the kit failed, so the draft holds a change the
     * kit doesn't. `error` can't say this: uploads, renames and the
     * clipboard report there too. */
    saveFailed,
    /** An edit is made but not yet written — the unload guard reads this. */
    pending,
    error,
    setError,
    /** Write now (used when leaving the page can't wait for the debounce). */
    flush,
  };
}

export type BrandDraft = ReturnType<typeof useBrandDraft>;

/** Fields/templates bound to one style or color key. */
export interface BindingUsage {
  fields: number;
  templateNames: string[];
}

export const usageLabel = (u: BindingUsage | undefined): string =>
  !u || u.fields === 0
    ? "Not used yet"
    : `Used by ${u.fields} field${u.fields === 1 ? "" : "s"} in ${u.templateNames.length} template${u.templateNames.length === 1 ? "" : "s"}`;

/** The blast radius: which fields across which templates bind to each type
 * style. Fields carry no palette binding of their own — a palette color
 * reaches templates only THROUGH a type style that names it, so color usage
 * derives from style usage. If loading is slow or fails, callers simply
 * render without counts. */
export function useBrandBindings(kit: BrandKit | null) {
  const { company } = useAuth();
  const templatesState = useAsync<TemplateSchema[]>(
    () => (company ? stores.templates.listAll(company.id) : Promise.resolve([])),
    [company],
  );
  const templates = templatesState.status === "ready" ? templatesState.data : null;

  const styleUse = new Map<string, BindingUsage>();
  const colorUse = new Map<string, BindingUsage>();
  const add = (map: Map<string, BindingUsage>, key: string, templateName: string) => {
    const u = map.get(key) ?? { fields: 0, templateNames: [] };
    u.fields += 1;
    if (!u.templateNames.includes(templateName)) u.templateNames.push(templateName);
    map.set(key, u);
  };
  const styleColor = new Map(
    (kit?.typeStyles ?? []).filter((s) => s.colorKey).map((s) => [s.key, s.colorKey!]),
  );
  for (const t of templates ?? []) {
    for (const f of t.fields) {
      if (!f.typeStyleKey) continue;
      add(styleUse, f.typeStyleKey, t.name);
      const ck = styleColor.get(f.typeStyleKey);
      if (ck) add(colorUse, ck, t.name);
    }
  }
  return { templates, styleUse, colorUse };
}

/** What an edit to a bound style or color reaches, phrased for the undo
 * toast. Autosave replaced the old blocking confirmation, so the blast
 * radius has to travel WITH the change rather than gate it — the sentence
 * says what just happened and the toast's Undo puts it back. Returns null
 * when nothing downstream moves (or usage is still unknown), and the caller
 * falls back to its plain message. */
export function propagationNote(affected: (BindingUsage | undefined)[]): string | null {
  const real = affected.filter((u): u is BindingUsage => !!u && u.fields > 0);
  if (!real.length) return null;
  const fields = real.reduce((n, u) => n + u.fields, 0);
  const templates = new Set(real.flatMap((u) => u.templateNames)).size;
  return `Restyled ${fields} field${fields === 1 ? "" : "s"} in ${templates} template${templates === 1 ? "" : "s"}`;
}
