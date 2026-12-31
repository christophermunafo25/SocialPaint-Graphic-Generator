import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftIcon,
  BringToFrontIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CircleIcon,
  CopyIcon,
  CursorIcon,
  DuplicateIcon,
  EyeIcon,
  FrameIcon,
  GroupIcon,
  ImageIcon,
  MinusIcon,
  MonitorIcon,
  PenIcon,
  RectIcon,
  RedoIcon,
  SelectionIcon,
  SendToBackIcon,
  TextIcon,
  TrashIcon,
  UndoIcon,
} from "@/app/components/icons";
import type {
  AutoBuildMeta,
  AutoBuildResult,
  DesignImportResult,
  FieldEffect,
  FieldValues,
  ImportedLayoutGroup,
  ImportIntentReport,
  ImportIssue,
  LayoutGroup,
  NewTemplateInput,
  TemplateField,
  TemplateLink,
  TemplateSchema,
} from "@/lib/types";
import { groupChildRef, isFreeGroup } from "@/lib/types";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useHistory } from "@/lib/useHistory";
import { useAuth } from "@/lib/auth/AuthContext";
import { useBrand } from "@/lib/brand/BrandContext";
import { ErrorBoundary } from "../ErrorBoundary";
import { ErrorState } from "../ErrorState";
import { newId } from "@/lib/stores/local/db";
import { keyTaken, mergeCaption, retagCaption, suggestFieldKey } from "@/lib/caption";
import { resolveFieldStyle } from "@/lib/brand/resolveStyle";
import { DetailsPanel } from "../details/DetailsPanel";
import { useSignedUrl } from "@/lib/render/useSignedUrl";
import { useUnsavedChangesWarning } from "@/lib/useUnsavedChangesWarning";
import { useRouter } from "../../router";
import { useChrome, useFullViewport } from "../layout/ChromeContext";
import { SchemaRenderer, schemaBackgroundCss } from "../SchemaRenderer";
import { GradientEditor } from "./GradientEditor";
import { EffectsEditor } from "./EffectsEditor";
import { cutOffAtCanvas } from "@/lib/render/effects";
import { normalizeEffects } from "./effectOps";
import { FieldOverlayEditor, type CanvasViewApi } from "./FieldOverlayEditor";
import { FieldInspector } from "./FieldInspector";
import { VariationSwitch } from "./VariationSwitch";
import { StageChecks } from "./StageChecks";
import {
  applyVariant,
  cloneVariant,
  ensureOneDefault,
  getVariant,
  hasVariants,
  nextVariantName,
  pruneVariants,
  removeVariant,
  resolveVariantBackground,
  retagVariants,
  variationColor,
} from "@/lib/templates/variants";
import { variantContrastWarnings } from "@/lib/templates/variantContrast";
import { FigmaImportDialog } from "./FigmaImportDialog";
import { AutoBuildDialog } from "./AutoBuildDialog";
import { ElementPalette } from "./ElementPalette";
import { FieldListPanel, inForm } from "./FieldListPanel";
import { LayersPanel } from "./LayersPanel";
import { FieldContextMenu, type MenuAction } from "./FieldContextMenu";
import { inspectorGestureActive } from "./InspectorControls";
import { canvasGestureActive } from "./canvasGesture";
import {
  LOGO_PALETTE_PREFIX,
  PALETTE_ITEMS,
  TOOL_KEYS,
  TOOL_LETTER,
  TOOL_PALETTE_ID,
  type BuilderTool,
  applyClipboardStyle,
  cascadePoint,
  clipboardHasFields,
  clipboardHasStyle,
  copyStyle,
  copyToClipboard,
  duplicateFields,
  fieldFromPalette,
  ICON_SIZE,
  iconFieldFromVector,
  fixedPatch,
  isSvgSource,
  isControlTarget,
  isTypingTarget,
  logoFieldFromAsset,
  imageFieldFromUpload,
  pasteFromClipboard,
  applyPaintOrder,
  setLayerOrder,
  svgIntrinsicSize,
  textFieldFromPaste,
  worstCaseFieldValues,
  renamedEntryKeys,
} from "./fieldOps";
import { composeFigmaBackground } from "@/lib/figma/composeLayers";
import { assembleElementFields, mergeOverlayFields, pasteOrigin } from "@/lib/figma/overlayFields";
import { keptStacksNote, offsetImportedGroups, rekeyGroups } from "@/lib/figma/importGroups";
import {
  FIELD_KEY_RE,
  inFormOrder,
  landOnTop,
  landedCaption,
  stackImported,
} from "@/lib/figma/importLanding";
import {
  asSentence,
  createFaceMeasurer,
  importSummary,
  prepareImport,
  templateNameFromFrame,
} from "@/lib/figma/importPrepare";
import { isFigmaNodeUrl } from "@/lib/figma/figmaUrl";
import {
  familyLoadedNow,
  fieldsFontUsage,
  fontUsageLoaded,
  loadGoogleFonts,
  verifyMissingFamilies,
} from "@/lib/render/fonts";
import { lockedProperties } from "@/lib/brand/resolveStyle";
import { celebrate } from "@/lib/celebrate";
import { createCanvasMeasurer } from "@/lib/render/autoFit";
import { useFontMeasurer } from "@/lib/render/useFontMeasurer";
import { computeLayout, outermostGroupOf, parentGroupOf } from "@/lib/render/layout";
import {
  asksBeforeStacking,
  conversionShift,
  deriveFreeGroup,
  deriveGroup,
  fieldIdsInGroups,
  groupIdsWithin,
  groupMoveTargets,
  newStackShift,
  renameKeyInGroups,
  selectedFieldIds,
  selectedGroupIds,
  stripFieldsFromGroups,
  toFreeGroup,
  toStackGroup,
  ungroup,
} from "./groupOps";
import { ConfirmDialog } from "../ConfirmDialog";
import { linkState, TemplateLinksDialog } from "../admin/TemplateLinksDialog";
import type { CanvasSize } from "@/lib/templates/platforms";
import {
  keepLinesOnEdges,
  movedPlace,
  rescaleTemplate,
  sameAspect,
  savedBox,
  type RescaleWarning,
} from "@/lib/templates/rescale";
import { reflowTemplate, versionName } from "@/lib/templates/reflow";
import { joinPlanFor } from "@/lib/templates/families";
import { CanvasSizePicker } from "./CanvasSizePicker";
import {
  clearFormMode,
  clearStart,
  peekFormMode,
  peekStart,
  type BuilderStart,
} from "./startHandoff";
import { BUILDER_MIN_VIEWPORT_PX, useViewportAtLeast } from "./useViewportAtLeast";
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  IconButton,
  SegmentedControl,
  Skeleton,
  Toast,
  Upload,
  UiContextProvider,
} from "../primitives";
import { InspectorHeader } from "./InspectorHeader";
import { HexRow, InspectorSection, PropertyRow } from "./InspectorControls";
import { FillPicker, fillSwatchCss } from "./FillPicker";
import { aspectRatioOf, classifySize } from "@/lib/templates/platforms";
import { CrumbRename } from "./CrumbRename";
import { PublishDialog, PublishedDialog } from "./PublishDialog";
import { limitOverflows } from "@/lib/templates/publishChecks";
import { lineLimitErrors, withEntryFields } from "@/lib/templates/entryFields";
import {
  limitsRaisedByStack,
  raisedLimitsNotice,
  withRaisedLimits,
} from "@/lib/templates/stackLimits";
import { BackgroundReflowDialog } from "./BackgroundReflowDialog";
import { ShortcutsPanel } from "./ShortcutsPanel";
import { AlignControls } from "./AlignControls";
import { SelectionToolbar } from "./SelectionToolbar";
import {
  alignDeltas,
  boundsOf,
  distributeDeltas,
  type AlignBox,
  type AlignEdge,
  type Axis,
} from "./alignOps";
import { GroupInspector } from "./GroupInspector";
import { childrenOf, parentsOf } from "./selectDepth";
import {
  flipPatch,
  parentStackOf,
  syncFills,
  withPatch,
  type Flow,
} from "@/lib/templates/stackSizing";
import { GRADIENT_END_FALLBACK } from "./contentDefaults";
import { roleFace } from "@/lib/brand/fontRoles";

/** The tool strip, in the order every design tool puts it. Each one is
 * backed by an element the palette already offers. */
const TOOL_ORDER: Array<{
  key: BuilderTool;
  label: string;
  Icon: typeof CursorIcon;
}> = [
  { key: "move", label: "Move and select", Icon: CursorIcon },
  { key: "text", label: "Text", Icon: TextIcon },
  { key: "rect", label: "Rectangle", Icon: RectIcon },
  { key: "ellipse", label: "Ellipse", Icon: CircleIcon },
  { key: "line", label: "Line", Icon: MinusIcon },
  { key: "image", label: "Image", Icon: ImageIcon },
];

/** Room around the artboard at fit, clear of what floats over the stage:
 * the variations above (16 + 44 + 16), the tools on the left (16 + 40 + 16)
 * and the selects below (16 + 28 + 16). */
const STAGE_FIT_INSETS = { top: 76, right: 72, bottom: 60, left: 72 };

/** A limit is only measured in a face that is here to measure. */
const faceLoadedNow = (style: { fontFamily?: string }): boolean =>
  familyLoadedNow(style.fontFamily);

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

/** Turn a save failure into something an admin can act on. The raw text is
 * kept — it is the only clue when the cause is novel — but the common
 * classes get a sentence that says what to DO about it. A rejected column
 * value in particular means the app is ahead of the database, which is a
 * deploy problem, not something to retry forever. */
export function saveErrorMessage(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e);
  const lower = raw.toLowerCase();
  // The size family index (migration 0051): a save or a join that would put
  // two members of one family at the same size.
  if (lower.includes("templates_family_size_key")) {
    return "This family already has a template at this size. Pick another size, or remove that one from the family first.";
  }
  if (lower.includes("check constraint") || lower.includes("invalid input value for enum")) {
    return `The database rejected part of this template. It may be running behind the app (a migration is probably pending). Nothing was saved. Details: ${raw}`;
  }
  if (lower.includes("row-level security") || lower.includes("permission denied")) {
    return `You don't have permission to save this template. Details: ${raw}`;
  }
  if (lower.includes("failed to fetch") || lower.includes("networkerror")) {
    return "Couldn't reach the server. Check your connection; your work is still here and will save when the connection returns.";
  }
  return `Couldn't save this template. Details: ${raw}`;
}

/** "Saved just now" → "Saved N minutes ago". nowTick only forces re-renders. */
function savedAgo(savedAt: number, _nowTick: number): string {
  const mins = Math.floor((Date.now() - savedAt) / 60_000);
  if (mins < 1) return "Saved just now";
  if (mins === 1) return "Saved 1 minute ago";
  if (mins < 60) return `Saved ${mins} minutes ago`;
  return "Saved over an hour ago";
}

/** A gradient stop persists as #RRGGBB (TextGradient), so a platform
 * primitive used as a default stop has to be read out of the live theme at
 * the moment it is written — the same read celebrate.ts makes — rather than
 * bound as a var() the schema could not carry. */
/** The size popover's width. */
const SIZE_MENU_WIDTH = 328;

/** A background image's file name, from its URL. */
const backgroundFileName = (url: string | undefined): string | undefined => {
  if (!url) return undefined;
  const last = url.split("?")[0].split("/").pop();
  try {
    return last ? decodeURIComponent(last) : "Background image";
  } catch {
    return last || "Background image";
  }
};

const platformPrimitive = (token: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(token).trim();

/** The Creator editor. Pick the source (blank canvas, Figma import, or
 * auto-build), then the editor (element palette + canvas + field list +
 * inspector) is the home state, with three side panels opening over the
 * inspector: Caption (optional), Tags & details (optional), and Name, which
 * carries Publish. The top bar's primary button is the way forward — it
 * publishes, or first routes through naming, because publishing needs a real
 * name and the default "Untitled template" is refused. Naming last means the
 * admin names something they can see. Save draft is available throughout;
 * completed panels stay jumpable from the panel control in the bar. */
export function TemplateBuilder({
  templateId,
  reflowParam = null,
  familyParam = null,
}: {
  templateId: string | null;
  /** Create-a-version handoff from the route ("1080x1920"): reflow the
   * loaded template to this size as an unsaved change for review. */
  reflowParam?: string | null;
  /** Create-a-version handoff: the source template's id. This template joins
   * the source's size family on its first save at a new size. */
  familyParam?: string | null;
}) {
  const { company } = useAuth();
  const { kit, assets: brandAssets, loading: brandLoading } = useBrand();
  const { navigate } = useRouter();
  const viewportOk = useViewportAtLeast(BUILDER_MIN_VIEWPORT_PX);

  // Scoped to the company: sizes the workspace turned off in Settings do
  // not appear in the picker.
  const sizesState = useAsync<CanvasSize[]>(
    () => stores.companies.listCanvasSizes(company?.id),
    [company],
  );
  const sizes = sizesState.status === "ready" ? sizesState.data : [];
  const templateState = useAsync<TemplateSchema | null>(
    () => (templateId ? stores.templates.get(templateId) : Promise.resolve(null)),
    [templateId],
  );
  const [savedId, setSavedId] = useState<string | null>(templateId);
  // Draft state lives inside the history hook so EVERY mutation path —
  // setFields, patchField, deletes, background, name/caption/details — is
  // undoable. setDraft keeps the setState signature; the optional second
  // argument is a coalesce key for keystroke-stream sources.
  const {
    state: draft,
    set: setDraft,
    undo,
    redo,
    canUndo,
    canRedo,
    reset: resetHistory,
  } = useHistory<NewTemplateInput>(() => ({
    companyId: company?.id ?? "",
    // Marketers name things last — the default lets them reach the canvas
    // immediately; publish demands a real name.
    name: "Untitled template",
    description: "",
    category: "",
    tags: [],
    status: "draft",
    canvasWidth: 1440, // replaced by the selected preset on load — never trusted as a constant
    canvasHeight: 1440,
    backgroundUrl: "",
    fields: [],
    captionTemplate: "",
  }));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  /** Undo/redo restore SELECTION along with geometry: after a history jump,
   * the fields the jump changed (or brought back) become the selection —
   * the same way a design tool re-selects what an undo affected. Set before
   * calling undo/redo; consumed by the diff effect below. */
  const histNavRef = useRef(false);
  const prevFieldsRef = useRef<TemplateField[]>([]);
  useEffect(() => {
    const prev = prevFieldsRef.current;
    prevFieldsRef.current = draft.fields;
    if (!histNavRef.current) return;
    histNavRef.current = false;
    if (prev === draft.fields) return;
    const prevById = new Map(prev.map((f) => [f.id, f]));
    const changed = draft.fields
      .filter((f) => {
        const p = prevById.get(f.id);
        return !p || (p !== f && JSON.stringify(p) !== JSON.stringify(f));
      })
      .map((f) => f.id);
    if (changed.length) setSelectedIds(changed);
    // A pure deletion-undo target: nothing changed among survivors — just
    // drop selection entries that no longer exist.
    else setSelectedIds((sel) => sel.filter((id) => draft.fields.some((f) => f.id === id)));
  }, [draft]);
  const doUndo = useCallback(() => {
    histNavRef.current = true;
    undo();
  }, [undo]);
  const doRedo = useCallback(() => {
    histNavRef.current = true;
    redo();
  }, [redo]);
  /** How a new template starts, chosen on the New template page and handed over
   * (startHandoff): read once as the builder opens, taken in the effect
   * after applyAutoBuild below. */
  const [handedStart] = useState<BuilderStart | null>(() => (templateId ? null : peekStart()));
  /** True once a creation path was chosen — "Start blank" needs no
   * background, so backgroundUrl alone can't gate the wizard anymore. */
  const [started, setStarted] = useState<boolean>(Boolean(templateId));
  /** Publish template, then Template published, then a public link
   * (326:1233, 326:1742). The name, caption and details live in Publish. */
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishedOpen, setPublishedOpen] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  /** The variation frame the admin is working in. View state, never in the
   * schema and never in history: undo restores colours, not which frame is
   * focused. A stale id (the frame was deleted, or undone away) resolves to
   * the default through getVariant. */
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  /** The active canvas tool. Move marquee-selects; every other tool draws
   * its element. A plain letter arms a tool for ONE draw and then returns to
   * Move; SHIFT + the same letter locks it for repeated draws. One
   * convention, and the shortcuts panel states it. */
  const [tool, setTool] = useState<BuilderTool>("move");
  const [toolLocked, setToolLocked] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  /** Which list the left rail is showing. Two orderings, two tabs — the whole
   * point is that an admin can tell which one they are editing. */
  const [railTab, setRailTab] = useState<"layers" | "form">(() =>
    peekFormMode(templateId) ? "form" : "layers",
  );
  // The template page's Edit form is taken once.
  useEffect(() => clearFormMode(), []);
  /** The layers panel's Add: the element palette, open under its header. */
  const [addOpen, setAddOpen] = useState(false);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  /** Every add closes the palette. Text-like elements hand focus to their
   * name in the inspector; anything else (a shape, an icon) would leave it
   * on a tile that is gone, so it goes back to Add. */
  /** A blank template opens with Add open, as the palette always showed. */
  const addOpenedForEmpty = useRef(false);
  const closeAddAfterAdding = useCallback(() => {
    setAddOpen(false);
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (!active || active === document.body) addButtonRef.current?.focus();
    });
  }, []);
  /** Lock and hide are EDITING AIDS, held for this session only. They never
   * reach the schema, the export, or the member form — so a template that
   * leaves this browser carries no trace of them. Persisting them would mean
   * new TemplateField properties, which is a schema decision, not this
   * work's to make. */
  const [lockedIds, setLockedIds] = useState<Set<string>>(new Set());
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const toggleIn = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };
  const toggleLocked = useCallback((id: string) => setLockedIds((prev) => toggleIn(prev, id)), []);
  const toggleHidden = useCallback((id: string) => setHiddenIds((prev) => toggleIn(prev, id)), []);
  // Chrome the admin owns, remembered per browser and never in the schema.

  /** The canvas owns its own zoom and pan; the top bar only reads the scale
   * and calls the commands. Keeping the view state in the editor is what
   * lets the shortcuts and the menu run the same code. */
  const canvasViewRef = useRef<CanvasViewApi | null>(null);
  const [canvasScale, setCanvasScale] = useState(1);
  const onCanvasScale = useCallback((s: number) => setCanvasScale(s), []);
  /** Anchor for the zoom menu; separate from the canvas context menu, which
   * carries a field and a canvas point. */
  const [viewMenuAt, setViewMenuAt] = useState<{ x: number; y: number } | null>(null);

  // The builder owns the viewport: no document scroll, and the app rail out
  // of the way. Both are borrowed, and both are handed back on unmount.
  // Once the top bar is up the Sidebar steps out entirely (shell.css); the
  // collapsed rail is what the opening and error states keep.
  useFullViewport(viewportOk);
  const { overrideSidebarCollapsed } = useChrome();
  useEffect(() => {
    if (!viewportOk) return;
    overrideSidebarCollapsed(true);
    return () => overrideSidebarCollapsed(false);
  }, [viewportOk, overrideSidebarCollapsed]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  /** The editor's own imports: more fields from a Figma frame, and an auto
   * build over the open template. A new template starts from New template. */
  const [figmaOpen, setFigmaOpen] = useState(false);
  const [autoBuildOpen, setAutoBuildOpen] = useState(false);
  /** Snapshot of the last loaded/saved draft — anything else is unsaved. */
  const savedSnapshotRef = useRef<string>("");
  const [recomposing, setRecomposing] = useState(false);
  /** One-line import summary ("12 elements imported — all editable") so the
   * admin knows what they're looking at when the canvas opens full. */
  /** Transient confirmation toast (imports, grouping) — proof it worked. */
  // The Toast owns its time (PROMPT.md section 7.2): each notice keeps its
  // own length, none while an import runs, and n restarts it for a repeat.
  const [notice, setNoticeState] = useState<{ message: string; ms?: number; n: number } | null>(
    null,
  );
  const showNotice = useCallback((message: string, ms?: number) => {
    setNoticeState((prev) => ({ message, ms, n: (prev?.n ?? 0) + 1 }));
  }, []);
  /** A just-created group, highlighted briefly so the admin sees it. */
  const [flashGroupId, setFlashGroupId] = useState<string | null>(null);
  const flashTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(flashTimer.current), []);
  const [publishState, setPublishState] = useState<"idle" | "publishing" | "success">("idle");
  const [error, setError] = useState<string | null>(null);
  /** Field whose label should open for naming (a just-added element);
   * cleared as soon as the selection moves elsewhere. */
  const [focusLabelFieldId, setFocusLabelFieldId] = useState<string | null>(null);
  /** Enter on a selected fixed text asks the canvas to edit it in place. */
  const [editRequest, setEditRequest] = useState<{ id: string; at: number } | null>(null);
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    fieldId: string | null;
    canvasPoint: { x: number; y: number };
  } | null>(null);
  /** Anchor for the canvas-size popover (the footer's size eyebrow). */
  /** Where the size popover opens: above the stage's trigger, or below the
   * inspector's (`below`). */
  const [sizeMenuAt, setSizeMenuAt] = useState<{ x: number; y: number; below?: boolean } | null>(
    null,
  );
  /** A resize waiting on the live-link confirmation: a published template
   * with active share links never changes size silently. */
  const [pendingResize, setPendingResize] = useState<{
    next: { width: number; height: number };
    liveLinks: TemplateLink[];
  } | null>(null);
  /** The create-a-version reflow target, captured ONCE at mount (the builder
   * is keyed per template, so a mount is a load) and consumed by the load
   * effect below. A ref, not a dep: re-running the load effect after the
   * param is stripped from the URL would wipe the reflowed draft. */
  const pendingReflowRef = useRef<{ width: number; height: number } | null>(
    (() => {
      const m = /^(\d+)x(\d+)$/.exec(reflowParam ?? "");
      return m ? { width: Number(m[1]), height: Number(m[2]) } : null;
    })(),
  );
  /** The version's source, captured ONCE at mount like the reflow target
   * (the param is stripped with it). Cleared once this template has joined
   * the source's family. */
  const familySourceRef = useRef<string | null>(familyParam);
  const familyJoinInFlight = useRef(false);
  /** Post-reflow review: every warning the reflow raised, each selectable so
   * the admin can jump to the field. Automatic reflow is a starting point,
   * not a finished layout — this panel is how the UI says that. */
  const [reflowWarnings, setReflowWarnings] = useState<RescaleWarning[] | null>(null);
  /** The 3.2 background decision, pending the admin's explicit choice. */
  const [bgReflow, setBgReflow] = useState<{
    backgroundUrl: string;
    source: { width: number; height: number };
    target: { width: number; height: number };
  } | null>(null);

  /** A blank start's size, from Choose a size. A new template always
   * starts from the list with its size (Choose a size, or the imported
   * frame's), so nothing sets a default here. It is a baseline, not an
   * edit: establishing the canvas can't be undone. Dimensions always flow
   * size, then schema, then renderer and export. */
  const pickCreationSize = useCallback(
    (next: { width: number; height: number }) =>
      resetHistory((d) => ({ ...d, canvasWidth: next.width, canvasHeight: next.height })),
    [resetHistory],
  );

  /** Rescale the open template in place — one history entry, so a single
   * undo restores the previous canvas. */
  const applyResize = (next: { width: number; height: number }) => {
    setSizeMenuAt(null);
    if (next.width === draft.canvasWidth && next.height === draft.canvasHeight) return;
    const { draft: rescaled, warnings } = rescaleTemplate(draft, next);
    setDraft(() => rescaled);
    showNotice(
      `Canvas resized to ${next.width}×${next.height}.` +
        (warnings.length ? ` ${warnings.map((w) => w.message).join(" ")}` : ""),
      warnings.length ? 15000 : 8000,
    );
  };

  /** Resize entry point. A published template served through live share
   * links gets a confirmation naming them first — resizing changes what
   * every holder of those links receives, with no notice to them. */
  const requestResize = (next: { width: number; height: number }) => {
    if (next.width === draft.canvasWidth && next.height === draft.canvasHeight) {
      setSizeMenuAt(null);
      return;
    }
    if (draft.status === "published" && savedId && company && stores.publicLinks.isAvailable()) {
      void stores.publicLinks
        .list(company.id, savedId)
        .then((links) => {
          const live = links.filter((l) => linkState(l).live);
          if (live.length > 0) {
            setSizeMenuAt(null);
            setPendingResize({ next, liveLinks: live });
          } else {
            applyResize(next);
          }
        })
        .catch(() => {
          // Fail closed: without knowing who holds a live link, the resize
          // does not happen.
          setSizeMenuAt(null);
          setError("We couldn't check this template's share links, so the size wasn't changed.");
        });
      return;
    }
    applyResize(next);
  };

  useEffect(() => {
    if (templateState.status !== "ready" || !templateState.data) return;
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = templateState.data;
    resetHistory(rest); // loading installs a fresh baseline — no undo across it
    savedSnapshotRef.current = JSON.stringify(rest);

    // Create-a-version handoff: the loaded template is a fresh duplicate and
    // this session reflows it to the target size as an UNSAVED change over
    // the baseline — one undo shows the copy before the reflow.
    const target = pendingReflowRef.current;
    if (!target) return;
    pendingReflowRef.current = null;
    // Strip the param so a refresh after saving can't reflow the
    // already-reflowed copy a second time.
    navigate({ name: "builder", templateId }, { replace: true });
    if (rest.canvasWidth === target.width && rest.canvasHeight === target.height) return;
    const aspectChanged = !sameAspect(
      { width: rest.canvasWidth, height: rest.canvasHeight },
      target,
    );
    const { draft: reflowed, warnings } = reflowTemplate(rest, target);
    setDraft(() => reflowed);
    setReflowWarnings(warnings);
    // An uploaded background image cannot follow an aspect change — the
    // admin picks what happens to it, never the code (3.2). Computed fills
    // (color, gradient) follow perfectly and need no decision.
    if (rest.backgroundUrl && aspectChanged) {
      setBgReflow({
        backgroundUrl: rest.backgroundUrl,
        source: { width: rest.canvasWidth, height: rest.canvasHeight },
        target,
      });
    }
    showNotice(
      `Version created at ${target.width}×${target.height} with automatic reflow applied. Review the layout, then publish.`,
      10000,
    );
    // pendingReflowRef is consumed here exactly once; navigate/setDraft are
    // stable for the life of this keyed mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateState, resetHistory]);

  const sourceChosen = started || Boolean(draft.backgroundUrl);
  useEffect(() => {
    if (!sourceChosen || addOpenedForEmpty.current) return;
    addOpenedForEmpty.current = true;
    if (draft.fields.length === 0) setAddOpen(true);
  }, [sourceChosen, draft.fields.length]);
  /** Publishing needs a REAL name, not the placeholder default. */
  const hasRealName = Boolean(draft.name.trim()) && draft.name.trim() !== "Untitled template";
  const fieldsComplete = draft.fields.length > 0;

  // -------------------------------------------------------------------------
  // Field operations
  // -------------------------------------------------------------------------

  const setFields = useCallback(
    (fields: TemplateField[]) => setDraft((d) => ({ ...d, fields })),
    [setDraft],
  );

  const selectedFields = draft.fields.filter((f) => selectedIds.includes(f.id));
  const singleSelected = selectedFields.length === 1 ? selectedFields[0] : null;

  // -------------------------------------------------------------------------
  // Layout groups (plain groups and auto-layout stacks)
  // -------------------------------------------------------------------------

  // Builder-side layout pass over the draft (placeholder values, same as the
  // edit canvas paints): drives the overlay's group frames and computed child
  // rects, the inspector's computed geometry, and the overflow warnings. It
  // measures again as the template's faces land, by the renderer's own rule.
  const { measurer } = useFontMeasurer(draft, kit, brandLoading);

  // Worst-case preview: the inspector can fill ONE field with its longest
  // possible entry so the admin sees the sizing mode's consequence live —
  // the whole layout pass (rects, font sizes, warnings) runs on it.
  const [worstCaseFieldId, setWorstCaseFieldId] = useState<string | null>(null);
  const worstCaseValues = useMemo<FieldValues>(() => {
    const f = draft.fields.find((x) => x.id === worstCaseFieldId);
    return f && !f.static ? worstCaseFieldValues(f) : {};
  }, [worstCaseFieldId, draft.fields]);
  useEffect(() => setWorstCaseFieldId(null), [selectedIds]);

  const builderLayout = useMemo(
    () => computeLayout(draft, worstCaseValues, kit, measurer),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      draft.fields,
      draft.layoutGroups,
      draft.canvasWidth,
      draft.canvasHeight,
      worstCaseValues,
      kit,
      measurer,
    ],
  );

  const groups = useMemo(() => draft.layoutGroups ?? [], [draft.layoutGroups]);

  // -------------------------------------------------------------------------
  // Variations — one field array, N appearance layers. The selected frame
  // is what the editable canvas paints; every frame in the filmstrip paints
  // the same draft, so a structural edit is visible everywhere at once.
  // -------------------------------------------------------------------------
  const multiLook = hasVariants(draft);
  /** Preview (326:924): what your team types in the Details panel, and the
   * caption once it is typed over. Held for this session; the template
   * never keeps them. */
  const [previewValues, setPreviewValues] = useState<FieldValues>({});
  const [previewCaption, setPreviewCaption] = useState<string | null>(null);
  // As the fill page asks for them: a joined line as its entries.
  const previewFields = useMemo(
    () =>
      withEntryFields(
        draft.fields.filter((f) => !f.static && f.type !== "shape" && f.type !== "icon"),
      ),
    [draft.fields],
  );
  /** The artboard's scale in Preview, for the zoom readout. */
  const previewBoxRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState<number | null>(null);
  useEffect(() => {
    if (mode !== "preview") return;
    const el = previewBoxRef.current;
    if (!el) return;
    const measure = () => setPreviewScale(el.clientWidth / draft.canvasWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode, draft.canvasWidth]);
  const selectedVariant = useMemo(
    () => getVariant(draft, selectedVariantId),
    [draft, selectedVariantId],
  );
  const variantBackground = useMemo(
    () => resolveVariantBackground(draft, selectedVariant),
    [draft, selectedVariant],
  );
  /** Paint-time merge for the editable frame. Geometry writes never see it. */
  const appearanceOf = useMemo(
    () => (selectedVariant ? (f: TemplateField) => applyVariant(f, selectedVariant) : undefined),
    [selectedVariant],
  );
  /** Elements hidden in the selected variation join the session-hidden
   * set for painting and marquee purposes; the Layers panel keeps showing
   * the session toggle alone, since that is the one it controls. */
  const paintHiddenIds = useMemo(() => {
    if (!selectedVariant) return hiddenIds;
    const out = new Set(hiddenIds);
    for (const f of draft.fields) {
      if (selectedVariant.overrides?.[f.fieldKey]?.hidden) out.add(f.id);
    }
    return out;
  }, [hiddenIds, selectedVariant, draft.fields]);
  const contrastWarnings = useMemo(() => variantContrastWarnings(draft, kit), [draft, kit]);

  /** Add a variation: a copy of the selected look in a new frame. From a
   * single-variant template this creates the set — "Variation 1" is the
   * template's current look (an empty override layer over the base) and
   * the new frame is what the admin recolours. */
  const addVariation = useCallback(() => {
    const id = newId();
    setDraft((d) => {
      const existing = d.variants ?? [];
      if (existing.length === 0) {
        const first = { ...cloneVariant(undefined, newId(), "Variation 1"), isDefault: true };
        return { ...d, variants: [first, cloneVariant(first, id, "Variation 2")] };
      }
      const source = getVariant(d, selectedVariantId);
      return {
        ...d,
        variants: [...existing, cloneVariant(source, id, nextVariantName(existing))],
      };
    });
    setSelectedVariantId(id);
  }, [setDraft, selectedVariantId]);

  /** Delete a variation. Deleting the last returns the template to
   * single-variant: the column goes back to null. */
  const deleteVariation = useCallback(
    (id: string) => setDraft((d) => ({ ...d, variants: removeVariant(d.variants, id) })),
    [setDraft],
  );

  const setDefaultVariation = useCallback(
    (id: string) =>
      setDraft((d) => ({
        ...d,
        variants: ensureOneDefault(
          (d.variants ?? []).map((v) => ({ ...v, isDefault: v.id === id ? true : undefined })),
        ),
      })),
    [setDraft],
  );

  /** Write one field's override entry in the SELECTED variation. A key set
   * to undefined leaves the entry (reverting that property to the base);
   * null drops the entry. Colour edits are keystroke/gesture streams like
   * any other inspector write, so they coalesce the same way. */
  const setVariantOverride = useCallback(
    (fieldKey: string, patch: import("@/lib/types").VariantFieldOverride | null) => {
      const target = selectedVariant?.id;
      if (!target) return;
      const gesture = inspectorGestureActive();
      setDraft(
        (d) => ({
          ...d,
          variants: (d.variants ?? []).map((v) => {
            if (v.id !== target) return v;
            const overrides = { ...v.overrides };
            if (patch === null) {
              delete overrides[fieldKey];
            } else {
              const entry = { ...overrides[fieldKey] } as Record<string, unknown>;
              for (const [k, val] of Object.entries(patch)) {
                if (val === undefined) delete entry[k];
                else entry[k] = val;
              }
              if (Object.keys(entry).length) overrides[fieldKey] = entry;
              else delete overrides[fieldKey];
            }
            return { ...v, overrides };
          }),
        }),
        gesture ? `variant:${target}:${fieldKey}` : undefined,
        gesture,
      );
    },
    [setDraft, selectedVariant?.id],
  );

  /** The selected variation's canvas background. */
  const setVariantBackground = useCallback(
    (
      patch: Partial<
        Pick<
          import("@/lib/types").TemplateVariant,
          "backgroundColor" | "backgroundGradient" | "backgroundUrl" | "canvasEffects"
        >
      >,
      coalesce?: string,
    ) => {
      const target = selectedVariant?.id;
      if (!target) return;
      setDraft(
        (d) => ({
          ...d,
          variants: (d.variants ?? []).map((v) => (v.id === target ? { ...v, ...patch } : v)),
        }),
        coalesce,
      );
    },
    [setDraft, selectedVariant?.id],
  );
  /** Which background the Canvas inspector edits when there is a choice. */
  const [bgScope, setBgScope] = useState<"all" | "this">("this");
  /** Authoring-time overflow visibility: the admin sees the worst case, not
   * the member. Overflow never clips or blocks — it warns. */
  const overflowGroupIds = useMemo(
    () => groups.filter((g) => builderLayout.groupRects.get(g.id)?.overflows).map((g) => g.id),
    [groups, builderLayout],
  );
  const layoutWarnings = useMemo(() => {
    const out = [...builderLayout.warnings];
    for (const g of groups) {
      if (builderLayout.groupRects.get(g.id)?.overflows) {
        out.push(
          `"${g.name}" extends beyond the canvas, so its content can crop on export. Shorten the content, tighten the gap, or turn on "Shrink text to fit the canvas".`,
        );
      }
    }
    // Per-variation contrast, non-blocking: the check runs on the same
    // merged field the renderer paints, so a warning here is a real failure
    // on export, not a guess.
    for (const w of contrastWarnings) out.push(w.message);
    // A shadow, glow, blur or outside stroke the canvas edge crops, judged
    // as each look paints the element; one warning per element.
    const looks = draft.variants?.length ? draft.variants : [undefined];
    for (const f of draft.fields) {
      const rect = builderLayout.fieldRects.get(f.id) ?? {
        x: f.anchor === "center" ? f.x - f.width / 2 : f.x,
        y: f.anchor === "center" ? f.y - f.height / 2 : f.y,
        width: f.width,
        height: f.height,
      };
      for (const look of looks) {
        if (look?.overrides[f.fieldKey]?.hidden) continue;
        const spill = cutOffAtCanvas(look ? applyVariant(f, look) : f, rect, {
          width: draft.canvasWidth,
          height: draft.canvasHeight,
        });
        if (spill) {
          out.push(`${f.label}'s ${spill} is cut off at the canvas edge.`);
          break;
        }
      }
    }
    return out;
  }, [
    builderLayout,
    groups,
    contrastWarnings,
    draft.fields,
    draft.variants,
    draft.canvasWidth,
    draft.canvasHeight,
  ]);
  const selGroupIds = selectedGroupIds(selectedIds);
  const selectedGroup =
    selGroupIds.length === 1 && selectedFields.length === 0
      ? (groups.find((g) => g.id === selGroupIds[0]) ?? null)
      : null;

  const patchGroup = useCallback(
    (id: string, patch: Partial<LayoutGroup>, stream = false) => {
      const gesture = inspectorGestureActive();
      setDraft(
        (d) => ({
          ...d,
          // Fill children follow a stack's new size and padding.
          layoutGroups: syncFills(
            (d.layoutGroups ?? []).map((g) => (g.id === id ? withPatch(g, patch) : g)),
          ),
        }),
        stream || gesture ? `patchGroup:${id}:${Object.keys(patch).sort().join(",")}` : undefined,
        gesture,
      );
    },
    [setDraft],
  );

  /** A change that reaches several groups as one step (the Auto layout
   * panel's sizing, where Fill writes the parent too). A scrub's changes
   * join under `key`. */
  const updateGroups = useCallback(
    (update: (groups: LayoutGroup[]) => LayoutGroup[], key?: string) => {
      const gesture = inspectorGestureActive();
      setDraft(
        (d) => ({ ...d, layoutGroups: syncFills(update(d.layoutGroups ?? [])) }),
        gesture && key ? `groups:${key}` : undefined,
        gesture,
      );
    },
    [setDraft],
  );

  /** Three confirmations, because grouping is otherwise invisible: the
   * frame flashes on the canvas, the group is selected (so the inspector
   * shows it), and a toast names what just happened. */
  const announceGroup = useCallback(
    (g: LayoutGroup, also = "") => {
      setSelectedIds([groupChildRef(g.id)]);
      setFlashGroupId(g.id);
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlashGroupId(null), 1600);
      const grouped = `Grouped ${g.children.length} elements as “${g.name}”`;
      showNotice(also ? `${grouped}. ${also}` : grouped, 5000);
    },
    [showNotice],
  );

  /** ⌘G: one history entry. Creates a PLAIN group — pure membership, nothing
   * moves — with auto layout available as a toggle in the inspector.
   * Selecting a group + fields nests the group as a child. */
  const groupSelection = useCallback(() => {
    const g = deriveFreeGroup({
      fields: draft.fields,
      groups,
      fieldIds: selectedFieldIds(selectedIds),
      groupIds: selGroupIds,
      layout: builderLayout,
      kit,
      measure: measurer,
    });
    if (!g) {
      // Silence is the worst answer to ⌘G. Say why nothing happened.
      const alreadyGrouped =
        draft.fields.some(
          (f) => selectedIds.includes(f.id) && outermostGroupOf(f.fieldKey, groups),
        ) || selGroupIds.some((id) => parentGroupOf(id, groups));
      showNotice(
        alreadyGrouped
          ? "Those elements are already in a group. Ungroup them first."
          : "Select at least two elements to group them.",
        5000,
      );
      return;
    }
    setDraft((d) => ({ ...d, layoutGroups: [...(d.layoutGroups ?? []), g] }));
    announceGroup(g);
  }, [
    draft.fields,
    groups,
    selectedIds,
    selGroupIds,
    builderLayout,
    kit,
    measurer,
    setDraft,
    showNotice,
    announceGroup,
  ]);

  /** Commit a whole-group drag. A stack owns its children's positions, so
   * one anchor patch moves everything; a plain group's children own theirs,
   * so the delta writes through to everything that self-places — direct
   * fields of free groups get authored x/y deltas, nested stacks get their
   * anchors shifted (free frames sync their origin too). One setDraft — one
   * undo entry. */
  /** Commit a selection move: loose fields land at their new geometry and
   * every selected group is translated, in ONE draft write — a mixed
   * selection is a single undo entry, not one per element. A stack moves by
   * its anchor; a plain group moves by translating everything that
   * self-places inside it. */
  const moveSelection = useCallback(
    (
      move: {
        fields: Array<{ id: string } & Partial<TemplateField>>;
        groupIds: string[];
        dx: number;
        dy: number;
      },
      /** History key: successive nudges with the same key collapse into one
       * undo entry, the way a drag is one entry. */
      coalesceKey?: string,
    ) => {
      const { dx, dy } = move;
      setDraft((d) => {
        const all = d.layoutGroups ?? [];
        const shifted = (x: LayoutGroup) => ({
          ...x,
          x: Math.round(x.x + dx),
          y: Math.round(x.y + dy),
        });
        // Groups: the frames to translate and, for plain groups, the authored
        // fields that travel with them. Shared with alignment, so a group
        // moves the same way however it was asked to move.
        const { frameIds: subtree, fieldKeys: freeFieldKeys } = groupMoveTargets(
          move.groupIds,
          all,
        );
        const patches = new Map(move.fields.map((p) => [p.id, p]));
        const fields = d.fields.map((f) => {
          const patch = patches.get(f.id);
          if (patch) {
            const merged = { ...f, ...patch };
            return { ...merged, ...savedBox(f, merged) };
          }
          return freeFieldKeys.has(f.fieldKey) ? { ...f, ...movedPlace(f, dx, dy) } : f;
        });
        return {
          ...d,
          fields: keepLinesOnEdges(d.fields, fields),
          layoutGroups: subtree.size ? all.map((x) => (subtree.has(x.id) ? shifted(x) : x)) : all,
        };
      }, coalesceKey);
    },
    [setDraft],
  );

  /** Commit a multi-selection transform. Field geometry and any stack
   * anchors that travelled are written in ONE setDraft, so however mixed the
   * selection was the whole gesture is a single undo entry. Geometry rounds
   * here and only here (savedBox), exactly as commitOverrides does for a
   * single element — and fontSizePx is never in the patch, because a resize
   * changes the box and only the box. */
  const transformSelection = useCallback(
    (next: {
      fields: Array<{ id: string } & Partial<TemplateField>>;
      groups: Array<{ id: string } & Partial<LayoutGroup>>;
      /** Where each field was to go, when they don't all move alike. */
      now?: Map<string, TemplateField>;
    }) => {
      const fieldPatches = new Map(next.fields.map((p) => [p.id, p]));
      const groupPatches = new Map(next.groups.map((p) => [p.id, p]));
      if (!fieldPatches.size && !groupPatches.size) return;
      setDraft((d) => {
        const fields = d.fields.map((f) => {
          const patch = fieldPatches.get(f.id);
          if (!patch) return f;
          const merged: TemplateField = { ...f, ...patch };
          Object.assign(merged, savedBox(f, merged));
          if (merged.rotation !== undefined) {
            const deg = Math.round(merged.rotation) % 360;
            merged.rotation = deg === 0 ? undefined : deg;
          }
          return merged;
        });
        const now = next.now && d.fields.map((f) => next.now?.get(f.id) ?? f);
        return {
          ...d,
          fields: keepLinesOnEdges(d.fields, fields, now),
          layoutGroups: (d.layoutGroups ?? []).map((g) => {
            const patch = groupPatches.get(g.id);
            return patch
              ? { ...g, ...patch, x: Math.round(patch.x ?? g.x), y: Math.round(patch.y ?? g.y) }
              : g;
          }),
        };
      });
    },
    [setDraft],
  );

  // -------------------------------------------------------------------------
  // Align and distribute
  // -------------------------------------------------------------------------

  /** What the current selection aligns AS. A loose field is one entry at its
   * display rect; a selected group a stack doesn't place is one entry at its
   * frame, and moving it writes through to exactly what a drag would move.
   * Stack children never appear — a stack owns their positions, so aligning
   * one would write a coordinate the layout pass then ignores. */
  const alignEntries = useMemo(() => {
    const entries: Array<{ box: AlignBox; fieldIds: string[]; groupIds: string[] }> = [];
    let droppedStackChildren = 0;
    for (const id of selectedFieldIds(selectedIds)) {
      const f = draft.fields.find((x) => x.id === id);
      if (!f) continue;
      const owner = groups.find((g) => g.children.includes(f.fieldKey));
      if (owner && !isFreeGroup(owner)) {
        droppedStackChildren += 1;
        continue;
      }
      const r = builderLayout.fieldRects.get(f.id);
      entries.push({
        box: {
          key: f.id,
          x: r?.x ?? f.x,
          y: r?.y ?? f.y,
          width: r?.width ?? f.width,
          height: r?.height ?? f.height,
        },
        fieldIds: [f.id],
        groupIds: [],
      });
    }
    const pickedGroups = new Set(selectedGroupIds(selectedIds));
    /** A selected group above it carries it along. */
    const carried = (gid: string): boolean => {
      for (let p = parentGroupOf(gid, groups); p; p = parentGroupOf(p.id, groups)) {
        if (pickedGroups.has(p.id)) return true;
      }
      return false;
    };
    for (const gid of pickedGroups) {
      const g = groups.find((x) => x.id === gid);
      if (!g || carried(g.id)) continue;
      // A group a stack places goes where the stack puts it, as a stack
      // child does. One inside a plain group moves on its own, as a nudge
      // or a drag moves it.
      const parent = parentGroupOf(g.id, groups);
      if (parent && !isFreeGroup(parent)) {
        droppedStackChildren += 1;
        continue;
      }
      const rect = builderLayout.groupRects.get(g.id);
      if (!rect) continue;
      const { frameIds, fieldKeys } = groupMoveTargets([g.id], groups);
      entries.push({
        box: { key: groupChildRef(g.id), ...rect },
        fieldIds: draft.fields.filter((f) => fieldKeys.has(f.fieldKey)).map((f) => f.id),
        groupIds: [...frameIds],
      });
    }
    return { entries, droppedStackChildren };
  }, [selectedIds, draft.fields, groups, builderLayout]);

  /** Turn per-entry deltas into ONE draft write. It takes a pass per axis so
   * "centre on the canvas" — which moves on both — is still a single undo
   * entry. Real x/y values, through the same patch shape a move commits. */
  const applyAlignPasses = useCallback(
    (passes: Array<{ deltas: Map<string, number>; axis: Axis }>) => {
      const fieldPatch = new Map<string, { id: string } & Partial<TemplateField>>();
      const groupPatch = new Map<string, { id: string } & Partial<LayoutGroup>>();
      const now = new Map<string, TemplateField>();
      for (const { deltas, axis } of passes) {
        if (!deltas.size) continue;
        const along = (at: { x: number; y: number }) => (axis === "h" ? { x: at.x } : { y: at.y });
        for (const entry of alignEntries.entries) {
          const d = deltas.get(entry.box.key);
          if (d === undefined || d === 0) continue;
          for (const id of entry.fieldIds) {
            const f = draft.fields.find((x) => x.id === id);
            if (!f) continue;
            const prev = fieldPatch.get(id) ?? { id };
            const from = now.get(id) ?? f;
            const to = { x: from.x + d, y: from.y + d };
            now.set(id, { ...from, ...along(to) });
            // What travels in a group goes the way a drag takes it.
            fieldPatch.set(id, {
              ...prev,
              ...along(entry.groupIds.length ? movedPlace({ ...f, ...prev }, d, d) : to),
            });
          }
          for (const gid of entry.groupIds) {
            const g = groups.find((x) => x.id === gid);
            if (!g) continue;
            const prev = groupPatch.get(gid) ?? { id: gid };
            groupPatch.set(gid, {
              ...prev,
              ...(axis === "h" ? { x: (prev.x ?? g.x) + d } : { y: (prev.y ?? g.y) + d }),
            });
          }
        }
      }
      if (!fieldPatch.size && !groupPatch.size) return;
      transformSelection({
        fields: [...fieldPatch.values()],
        groups: [...groupPatch.values()],
        now,
      });
    },
    [alignEntries, draft.fields, groups, transformSelection],
  );

  /** Multi-selection: line up on the selection's own bounds. */
  const alignSelection = useCallback(
    (axis: Axis, edge: AlignEdge) => {
      const boxes = alignEntries.entries.map((e) => e.box);
      const bounds = boundsOf(boxes);
      if (!bounds || boxes.length < 2) return;
      applyAlignPasses([{ deltas: alignDeltas(boxes, axis, edge, bounds), axis }]);
    },
    [alignEntries, applyAlignPasses],
  );

  /** Line the selection up on the CANVAS instead — what the inspector's own
   * Align row does for one element, reachable from the context menu for any
   * selection. Both axes at once is ONE commit, not two. */
  const alignToCanvas = useCallback(
    (edges: Array<{ axis: Axis; edge: AlignEdge }>) => {
      const boxes = alignEntries.entries.map((e) => e.box);
      if (!boxes.length) return;
      const canvas = { x: 0, y: 0, width: draft.canvasWidth, height: draft.canvasHeight };
      applyAlignPasses(
        edges.map(({ axis, edge }) => ({ deltas: alignDeltas(boxes, axis, edge, canvas), axis })),
      );
    },
    [alignEntries, applyAlignPasses, draft.canvasWidth, draft.canvasHeight],
  );

  const distributeSelection = useCallback(
    (axis: Axis) => {
      const boxes = alignEntries.entries.map((e) => e.box);
      if (boxes.length < 3) return;
      applyAlignPasses([{ deltas: distributeDeltas(boxes, axis), axis }]);
    },
    [alignEntries, applyAlignPasses],
  );

  /** Everything on the canvas, as the marquee would pick it: top-level
   * entries only, so a grouped element selects its group. */
  const selectAll = useCallback(() => {
    const ids: string[] = [];
    const seen = new Set<string>();
    for (const f of draft.fields) {
      if (lockedIds.has(f.id) || paintHiddenIds.has(f.id)) continue;
      const outer = outermostGroupOf(f.fieldKey, groups);
      const key = outer ? groupChildRef(outer.id) : f.id;
      if (seen.has(key)) continue;
      seen.add(key);
      ids.push(key);
    }
    setSelectedIds(ids);
  }, [draft.fields, groups, lockedIds, paintHiddenIds]);

  /** Why the controls are off, in the admin's terms. A greyed control that
   * explains nothing is worse than no control at all. */
  const alignDisabledReason = useMemo(() => {
    const n = alignEntries.entries.length;
    if (n >= 2) return undefined;
    if (alignEntries.droppedStackChildren > 0) {
      return "Elements inside an auto-layout stack are placed by the stack. Move the stack, or turn auto layout off.";
    }
    return "Select at least two elements to align them to each other.";
  }, [alignEntries]);

  /** Aligning to the CANVAS needs only one thing to align — the ≥2 rule
   * belongs to aligning things to each other, not to the artboard. */
  const canvasAlignDisabledReason = useMemo(() => {
    if (alignEntries.entries.length >= 1) return undefined;
    if (alignEntries.droppedStackChildren > 0) {
      return "Elements inside an auto-layout stack are placed by the stack. Move the stack, or turn auto layout off.";
    }
    return "Select an element to align it to the canvas.";
  }, [alignEntries]);

  const distributeDisabledReason = useMemo(() => {
    if (alignEntries.entries.length >= 3) return undefined;
    if (alignEntries.droppedStackChildren > 0 && alignEntries.entries.length < 3) {
      return "Elements inside an auto-layout stack are spaced by the stack's gap. Change the gap to space them.";
    }
    return "Select at least three elements to space them evenly.";
  }, [alignEntries]);

  /** The inspector's Auto layout toggle. Stack → plain always applies (the
   * freeze is lossless); plain → stack simulates the conversion first and
   * asks before applying one that would visibly rearrange the composition. */
  const [pendingStack, setPendingStack] = useState<{ name: string; next: LayoutGroup } | null>(
    null,
  );
  /** By field id, the `max` a layer was keyed with where this session's
   * import had to lower it to fit. Once landed such a limit reads like a
   * measured one, so this is what keeps a stack from raising it past its
   * key. Nothing on a template records it, so a reload forgets it. */
  const keyedMaxRef = useRef(new Map<string, number>());
  const applyStackConversion = useCallback(
    (next: LayoutGroup) => {
      const swapIn = (all: LayoutGroup[] | undefined) =>
        (all ?? []).map((g) => (g.id === next.id ? next : g));
      // A pill's measured limit follows it into the stack, in the same
      // history entry.
      const raised = limitsRaisedByStack(
        draft,
        { ...draft, layoutGroups: swapIn(draft.layoutGroups) },
        next,
        kit,
        // A fresh measurer, as the import takes for limits: faceLoadedNow
        // says yes the moment a face is in, and the shared one is replaced
        // just after that.
        createCanvasMeasurer(),
        { canMeasure: faceLoadedNow, ceilings: keyedMaxRef.current },
      );
      setDraft((d) => ({
        ...d,
        fields: withRaisedLimits(d.fields, raised),
        layoutGroups: swapIn(d.layoutGroups),
      }));
      if (raised.length) showNotice(raisedLimitsNotice(raised), 5000);
    },
    [draft, kit, setDraft, showNotice],
  );
  const setGroupMode = useCallback(
    (id: string, nextMode: "free" | "stack", direction?: LayoutGroup["direction"]) => {
      const g = groups.find((x) => x.id === id);
      if (!g || isFreeGroup(g) === (nextMode === "free")) return;
      if (nextMode === "free") {
        const res = toFreeGroup(g, draft.fields, groups, builderLayout);
        setDraft((d) => ({ ...d, fields: res.fields, layoutGroups: syncFills(res.groups) }));
        return;
      }
      const next = toStackGroup(g, draft.fields, groups, builderLayout, kit, measurer, direction);
      const after = computeLayout(
        { ...draft, layoutGroups: groups.map((x) => (x.id === id ? next : x)) },
        {},
        kit,
        measurer,
      );
      // Exact simulation, not a heuristic: a roughly-stacked arrangement
      // converts within rounding; anything that would jump asks first.
      if (
        asksBeforeStacking(conversionShift(next, draft.fields, builderLayout, after, kit, measurer))
      ) {
        setPendingStack({ name: g.name, next });
      } else {
        applyStackConversion(next);
      }
    },
    [groups, draft, builderLayout, kit, measurer, setDraft, applyStackConversion],
  );

  /** Flow in the Auto layout panel: Freeform makes a plain group, and
   * Vertical or Horizontal makes a stack that way (asking first when that
   * would move something) or turns a stack, its frame holding its corner. */
  const setGroupFlow = useCallback(
    (id: string, flow: Flow) => {
      const g = groups.find((x) => x.id === id);
      if (!g) return;
      if (flow === "free") setGroupMode(id, "free");
      else if (isFreeGroup(g)) setGroupMode(id, "stack", flow);
      else patchGroup(id, flipPatch(g, flow, builderLayout.groupRects));
    },
    [groups, setGroupMode, patchGroup, builderLayout],
  );

  /** A stack made from a selection joins the template in one history entry,
   * selected, flashed and named in a toast like any new group. */
  const [pendingNewStack, setPendingNewStack] = useState<LayoutGroup | null>(null);
  const addStack = useCallback(
    (g: LayoutGroup) => {
      const raised = limitsRaisedByStack(
        draft,
        { ...draft, layoutGroups: [...(draft.layoutGroups ?? []), g] },
        g,
        kit,
        createCanvasMeasurer(),
        { canMeasure: faceLoadedNow, ceilings: keyedMaxRef.current },
      );
      setDraft((d) => ({
        ...d,
        fields: withRaisedLimits(d.fields, raised),
        layoutGroups: [...(d.layoutGroups ?? []), g],
      }));
      announceGroup(g, raisedLimitsNotice(raised));
    },
    [draft, kit, setDraft, announceGroup],
  );

  /** ⇧A: auto layout in one step. One plain group alone turns its auto
   * layout on; anything else becomes a stack derived from where it sits. A
   * row or a column that is already even converts with nothing moving. A
   * selection auto layout would rearrange asks first, as the switch does,
   * and a group that already has it says so. */
  const addAutoLayout = useCallback(() => {
    const onlyGroup =
      selectedIds.length === 1 && selGroupIds.length === 1
        ? groups.find((g) => g.id === selGroupIds[0])
        : undefined;
    if (onlyGroup) {
      if (isFreeGroup(onlyGroup)) setGroupMode(onlyGroup.id, "stack");
      else showNotice("This group already has auto layout.", 5000);
      return;
    }
    const g = deriveGroup({
      fields: draft.fields,
      groups,
      fieldIds: selectedFieldIds(selectedIds),
      groupIds: selGroupIds,
      layout: builderLayout,
      kit,
      measure: measurer,
    });
    if (!g) {
      const alreadyGrouped =
        draft.fields.some(
          (f) => selectedIds.includes(f.id) && outermostGroupOf(f.fieldKey, groups),
        ) || selGroupIds.some((id) => parentGroupOf(id, groups));
      const plainGroup = groups.some((x) => selGroupIds.includes(x.id) && isFreeGroup(x));
      showNotice(
        alreadyGrouped
          ? "Those elements are already in a group. Ungroup them first."
          : plainGroup
            ? "A plain group can't sit inside an auto layout. Ungroup it first."
            : "Select at least two elements to add auto layout.",
        5000,
      );
      return;
    }
    if (asksBeforeStacking(newStackShift(g, draft, builderLayout, kit, measurer))) {
      setPendingNewStack(g);
      return;
    }
    addStack(g);
  }, [
    draft,
    groups,
    selectedIds,
    selGroupIds,
    builderLayout,
    kit,
    measurer,
    setGroupMode,
    showNotice,
    addStack,
  ]);

  /** ⇧⌘G: children freeze at their computed rects — also lossless. */
  const ungroupSelection = useCallback(() => {
    const targets = selGroupIds
      .map((id) => groups.find((g) => g.id === id))
      .filter((g): g is LayoutGroup => Boolean(g));
    if (!targets.length) return;
    let fields = draft.fields;
    let nextGroups = groups;
    for (const g of targets) {
      // An earlier ungroup may have handed this group more children.
      const cur = nextGroups.find((x) => x.id === g.id);
      if (!cur) continue;
      const res = ungroup(cur, fields, nextGroups, builderLayout);
      fields = res.fields;
      nextGroups = res.groups;
    }
    // Fields and groups change together — exactly one undo entry.
    setDraft((d) => ({
      ...d,
      fields,
      layoutGroups: nextGroups.length ? nextGroups : undefined,
    }));
    const freedKeys = new Set(targets.flatMap((g) => g.children));
    setSelectedIds(draft.fields.filter((f) => freedKeys.has(f.fieldKey)).map((f) => f.id));
  }, [selGroupIds, groups, draft.fields, builderLayout, setDraft]);

  /** Patch one field; when the patch re-derives the merge tag, rewrite the
   * caption template so existing {old_key} references follow the rename.
   *
   * Coalescing is opt-in, not ambient: a keystroke STREAM (label input,
   * textarea — `stream` true) collapses by the time window, and a pointer
   * gesture (scrub, slider — gesture hold active) collapses for its whole
   * duration. A discrete commit — a numeric field's Enter/blur, a toggle —
   * passes no key and is exactly one undo entry, even two in quick
   * succession. */
  const patchField = useCallback(
    (id: string, patch: Partial<TemplateField>, stream = false) => {
      const gesture = inspectorGestureActive();
      setDraft(
        (d) => {
          const prev = d.fields.find((f) => f.id === id);
          const fields = d.fields.map((f) => (f.id === id ? { ...f, ...patch } : f));
          const renamed = prev && patch.fieldKey && patch.fieldKey !== prev.fieldKey;
          let captionTemplate = renamed
            ? retagCaption(d.captionTemplate, prev.fieldKey, patch.fieldKey!)
            : d.captionTemplate;
          // A joined line's entries are tags too: a renamed entry's follow.
          for (const [from, to] of prev ? renamedEntryKeys(prev, patch) : []) {
            captionTemplate = retagCaption(captionTemplate, from, to);
          }
          // Group children reference fields by fieldKey — a rename follows
          // through them exactly as it does through the caption tags.
          const layoutGroups = renamed
            ? renameKeyInGroups(d.layoutGroups, prev.fieldKey, patch.fieldKey!)
            : d.layoutGroups;
          // Variation overrides are keyed by fieldKey too. A rename that
          // updated the caption but not these would silently drop every
          // colourway's styling for the field.
          const variants = renamed
            ? retagVariants(d.variants, prev.fieldKey, patch.fieldKey!)
            : d.variants;
          return { ...d, fields, captionTemplate, layoutGroups, variants };
        },
        stream || gesture ? `patch:${id}:${Object.keys(patch).sort().join(",")}` : undefined,
        gesture,
      );
    },
    [setDraft],
  );

  const maxZ = (fields: TemplateField[]) => fields.reduce((m, f) => Math.max(m, f.zIndex ?? 0), 0);

  /** A drawn box becomes the ACTIVE TOOL's element. Text keeps the original
   * raw-box path; every other tool routes through the same palette factory
   * the palette itself uses and then takes the drawn rect — a tool is only
   * ever a way to place an element that already exists. */
  const addDrawnField = (
    rect: { x: number; y: number; width: number; height: number },
    drawTool: BuilderTool,
    fromClick: boolean,
  ) => {
    if (!toolLocked) setTool("move");
    if (drawTool !== "text" && drawTool !== "move") {
      const paletteId = TOOL_PALETTE_ID[drawTool];
      // A click places the element at its own size on the point; a drag
      // sizes it to the box that was drawn.
      if (fromClick) {
        addPaletteField(paletteId, { x: rect.x, y: rect.y });
        return;
      }
      const item = PALETTE_ITEMS.find((p) => p.id === paletteId);
      if (!item) return;
      const canvas = { width: draft.canvasWidth, height: draft.canvasHeight };
      const base = fieldFromPalette(
        item,
        { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
        draft.fields,
        kit,
        canvas,
      );
      const field: TemplateField = { ...base, ...rect };
      setFields([...draft.fields, field]);
      setSelectedIds([field.id]);
      if (item.type !== "shape") setFocusLabelFieldId(field.id);
      return;
    }
    if (fromClick) {
      addPaletteField("text", { x: rect.x, y: rect.y });
      return;
    }
    const label = `Field ${draft.fields.length + 1}`;
    const field: TemplateField = {
      id: newId(),
      label,
      fieldKey: suggestFieldKey(label, draft.fields),
      type: "text",
      ...rect,
      zIndex: maxZ(draft.fields) + 1,
      // The face of the style used for Heading (PHASE-6 §9 D3).
      fontFamily: roleFace(kit, "heading").family,
      fontSizePx: Math.max(18, Math.min(90, Math.round(rect.height * 0.55))),
      colorHex: kit?.colors.find((c) => c.key === "text")?.hex ?? kit?.colors[0]?.hex,
      align: "left",
      textSizing: "shrink",
    };
    setFields([...draft.fields, field]);
    setSelectedIds([field.id]);
    setFocusLabelFieldId(field.id);
  };

  const logoAssets = useMemo(() => brandAssets.filter((a) => a.kind === "logo"), [brandAssets]);
  const logoUrls = useMemo(() => new Set(logoAssets.map((a) => a.url)), [logoAssets]);
  /** An image that is one of the brand's logos wears the logo glyph in Layers. */
  const isLogoField = useCallback(
    (f: TemplateField) => f.type === "image" && logoUrls.has(f.staticValue ?? ""),
    [logoUrls],
  );
  /** Natural pixel size per logo asset, warmed as soon as the logos are known
   * so a drop can size its box to the artwork synchronously. A drop that
   * beats the measurement lands in a square box and is re-fit the moment the
   * real dimensions arrive (below, in addPaletteField). */
  const logoDimsRef = useRef(new Map<string, { width: number; height: number }>());

  /** The artwork's true pixel size, or null when it can't be known. SVGs are
   * measured from their own markup — the browser reports the 300×150
   * replaced-element fallback for an SVG without width/height attributes,
   * which is not the artwork and must never size a box. Rasters measure via
   * Image, guarding the 0×0 error case. */
  const measureLogoAsset = useCallback(
    async (asset: {
      url: string;
      name: string;
    }): Promise<{ width: number; height: number } | null> => {
      try {
        if (isSvgSource(asset.name) || isSvgSource(asset.url)) {
          const text = await (await fetch(asset.url)).text();
          return svgIntrinsicSize(text);
        }
        return await new Promise((resolve) => {
          const img = new Image();
          img.onload = () =>
            resolve(
              img.naturalWidth > 0 && img.naturalHeight > 0
                ? { width: img.naturalWidth, height: img.naturalHeight }
                : null,
            );
          img.onerror = () => resolve(null);
          img.src = asset.url;
        });
      } catch {
        return null;
      }
    },
    [],
  );

  useEffect(() => {
    for (const asset of logoAssets) {
      if (logoDimsRef.current.has(asset.id)) continue;
      void measureLogoAsset(asset).then((dims) => {
        if (dims) logoDimsRef.current.set(asset.id, dims);
      });
    }
  }, [logoAssets, measureLogoAsset]);

  /** Primary path: a palette element dropped (or clicked) onto the canvas —
   * pre-sized, pre-typed; fields immediately open for naming (shapes don't
   * need a name — they're design-only, and neither do logos — the asset
   * name is already right). */
  const addPaletteField = (paletteId: string, at?: { x: number; y: number }) => {
    const canvas = { width: draft.canvasWidth, height: draft.canvasHeight };
    // A drop lands where it was released. A CLICK aims at the canvas center
    // every time, so it cascades off whatever is already sitting there.
    const item = PALETTE_ITEMS.find((p) => p.id === paletteId);
    const point = at
      ? at
      : cascadePoint(
          { x: canvas.width / 2, y: canvas.height / 2 },
          draft.fields,
          canvas,
          item ? { width: item.width, height: item.height } : undefined,
        );
    if (paletteId.startsWith(LOGO_PALETTE_PREFIX)) {
      const asset = logoAssets.find((a) => a.id === paletteId.slice(LOGO_PALETTE_PREFIX.length));
      if (!asset) return;
      const known = logoDimsRef.current.get(asset.id) ?? null;
      const field = logoFieldFromAsset(asset, known, point, draft.fields, canvas);
      setFields([...draft.fields, field]);
      setSelectedIds([field.id]);
      if (!known) {
        // The drop beat the measurement: the box landed square. Re-fit it to
        // the artwork when the true dimensions arrive — but only while the
        // admin hasn't touched its geometry; their own edit always wins.
        void measureLogoAsset(asset).then((dims) => {
          if (!dims) return;
          logoDimsRef.current.set(asset.id, dims);
          setDraft((d) => {
            const cur = d.fields.find((f) => f.id === field.id);
            if (
              !cur ||
              cur.x !== field.x ||
              cur.y !== field.y ||
              cur.width !== field.width ||
              cur.height !== field.height
            ) {
              return d;
            }
            const refit = logoFieldFromAsset(
              asset,
              dims,
              point,
              d.fields.filter((f) => f.id !== field.id),
              canvas,
            );
            return {
              ...d,
              fields: d.fields.map((f) =>
                f.id === field.id
                  ? {
                      ...cur,
                      x: refit.x,
                      y: refit.y,
                      width: refit.width,
                      height: refit.height,
                      aspectRatio: refit.aspectRatio,
                    }
                  : f,
              ),
            };
          });
        });
      }
      return;
    }
    if (!item) return;
    const field = fieldFromPalette(item, point, draft.fields, kit, canvas);
    setFields([...draft.fields, field]);
    setSelectedIds([field.id]);
    if (item.type !== "shape") setFocusLabelFieldId(field.id);
  };

  /** A Lucide icon picked from the palette: added at the canvas center,
   * cascading off whatever already sits there, and selected. */
  const addIconField = async (name: string) => {
    // A chunk that fails to load leaves the canvas as it was.
    const vector = await import("@/lib/icons/catalog")
      .then((c) => c.loadLucideVector(name))
      .catch(() => null);
    if (!vector) return;
    const canvas = { width: draft.canvasWidth, height: draft.canvasHeight };
    const point = cascadePoint(
      { x: canvas.width / 2, y: canvas.height / 2 },
      draft.fields,
      canvas,
      {
        width: ICON_SIZE,
        height: ICON_SIZE,
      },
    );
    const field = iconFieldFromVector(vector, point, draft.fields, kit, canvas);
    setFields([...draft.fields, field]);
    setSelectedIds([field.id]);
  };

  // -------------------------------------------------------------------------
  // Paste & drop onto the canvas: image files (paste or drag from disk),
  // Figma layer links (element-level import), and plain text. Everything
  // lands as a FIXED element — same philosophy as import.
  // -------------------------------------------------------------------------

  /** Fixed image elements from files: upload (Storage in prod, data URL in
   * dev), measure the natural size, land at the point — cascaded a little
   * when several arrive together. */
  const addImageFiles = async (files: File[], at: { x: number; y: number }) => {
    if (!company) return;
    const canvas = { width: draft.canvasWidth, height: draft.canvasHeight };
    const created: TemplateField[] = [];
    for (const [i, file] of files.entries()) {
      if (!file.type.startsWith("image/")) continue;
      try {
        const url = await stores.templates.uploadBackground(company.id, file, file.name);
        let natural: { width: number; height: number } | null = null;
        if (file.type === "image/svg+xml") {
          // createImageBitmap rejects SVG files in several browsers, and the
          // Image fallback reports 300×150 for dimensionless documents — the
          // markup itself is the only trustworthy source.
          try {
            natural = svgIntrinsicSize(await file.text());
          } catch {
            natural = null;
          }
        } else {
          try {
            const bmp = await createImageBitmap(file);
            natural = { width: bmp.width, height: bmp.height };
            bmp.close();
          } catch {
            natural = null;
          }
        }
        created.push(
          imageFieldFromUpload(
            url,
            file.name,
            natural,
            { x: at.x + i * 24, y: at.y + i * 24 },
            [...draft.fields, ...created],
            canvas,
          ),
        );
      } catch (e) {
        console.error("Image drop upload failed", e);
        setError("Couldn't add that image. Try again, or upload it from the inspector.");
      }
    }
    if (!created.length) return;
    // Append to whatever the draft is NOW, not to the array captured before
    // the upload: anything the admin moved or typed while it was in flight
    // would otherwise be silently reverted.
    setDraft((d) => ({ ...d, fields: [...d.fields, ...created] }));
    setSelectedIds(created.map((f) => f.id));
  };

  /** A pasted Figma layer link becomes live elements at the paste point —
   * text and images as fixed fields, everything else as rendered pieces,
   * in exact paint order. Needs the Supabase backend + Figma connection. */
  const importElementsAt = async (url: string, at: { x: number; y: number }) => {
    if (!company) return;
    if (!stores.designImport.isConfigured()) {
      setError("Pasting Figma layers needs the Supabase backend with Figma connected.");
      return;
    }
    showNotice("Importing that Figma layer…");
    try {
      const result = await stores.designImport.importElementsFromUrl(company.id, url);
      // The import can take a minute. The layer is placed and keyed against
      // the draft as it is now, and lands on whatever the draft holds by
      // then, so an edit made while it was in flight is kept.
      const current = draftRef.current;
      const canvasBox = { width: current.canvasWidth, height: current.canvasHeight };
      const assembled = assembleElementFields(result, at, current.fields, canvasBox);
      // The layer's stacks move with it.
      const origin = pasteOrigin(result, at, canvasBox);
      const proposed = offsetImportedGroups(result.groups, origin.x, origin.y);
      // Labels and member flags arrive with the elements; the browser adds
      // the measured limits before they land, so the paste is one change.
      const { fields, issues, missingFonts, groups } = await prepareImported(
        assembled,
        result.intent,
        { canvasWidth: current.canvasWidth, canvasHeight: current.canvasHeight },
        result.frameName ?? "Pasted layer",
        current.fields,
        proposed,
      );
      setDraft((d) => {
        const landed = landOnTop(fields, d.fields);
        const stacks = groups.length ? rekeyGroups(groups, fields, landed) : [];
        return {
          ...d,
          fields: [...d.fields, ...landed],
          ...(stacks.length ? { layoutGroups: [...(d.layoutGroups ?? []), ...stacks] } : {}),
        };
      });
      setSelectedIds(fields.map((f) => f.id));
      showNotice(
        importSummary(fields, "pasted") +
          keptStacksNote(groups) +
          unfilledNote(result.intent, fields) +
          (missingFonts.length
            ? ` Fonts not available here: ${missingFonts.join(", ")}. Upload them in Brand Studio.`
            : ""),
        8000,
      );
      const report = degradedReport([...(result.warningDetails ?? []), ...issues]);
      if (report) setError(report);
    } catch (e) {
      setNoticeState(null);
      setError(e instanceof Error ? e.message : "Couldn't import that Figma layer.");
    }
  };

  // System-clipboard paste. The internal field clipboard (copied canvas
  // elements) owns ⌘V when it has content — this handler covers what the
  // OS clipboard brings in from outside.
  useEffect(() => {
    if (!started || mode !== "edit") return;
    const onPaste = (e: ClipboardEvent) => {
      if (isTypingTarget(e as unknown as KeyboardEvent)) return;
      if (clipboardHasFields()) return;
      const dt = e.clipboardData;
      if (!dt) return;
      const center = { x: draft.canvasWidth / 2, y: draft.canvasHeight / 2 };
      const image = Array.from(dt.items)
        .find((i) => i.type.startsWith("image/"))
        ?.getAsFile();
      if (image) {
        e.preventDefault();
        void addImageFiles([image], center);
        return;
      }
      const text = dt.getData("text/plain").trim();
      if (!text) return;
      e.preventDefault();
      if (isFigmaNodeUrl(text)) {
        void importElementsAt(text, center);
        return;
      }
      const field = textFieldFromPaste(text, center, draft.fields, kit, {
        width: draft.canvasWidth,
        height: draft.canvasHeight,
      });
      setFields([...draft.fields, field]);
      setSelectedIds([field.id]);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });

  // The naming focus applies only while the just-added field stays the sole
  // selection; any other selection clears it.
  useEffect(() => {
    if (!focusLabelFieldId) return;
    if (selectedIds.length !== 1 || selectedIds[0] !== focusLabelFieldId) {
      setFocusLabelFieldId(null);
    }
  }, [selectedIds, focusLabelFieldId]);

  /** Arrow-key nudge: 1 canvas px, shift ×10. A rapid streak of presses
   * coalesces into one undo entry (the time window); spaced, deliberate
   * nudges stay separate steps. */
  /** Arrow-key nudge. Routed through the same translation as a drag, so a
   * plain group moves its children (its frame is their bounding box, not an
   * authored coordinate) and a stack child is skipped rather than having a
   * coordinate written that the layout pass will ignore. Coalesced into one
   * history entry per burst of key presses. */
  const nudgeFields = useCallback(
    (ids: string[], dx: number, dy: number) => {
      const movableFieldIds = selectedFieldIds(ids).filter((id) => {
        const f = draftRef.current.fields.find((x) => x.id === id);
        if (!f) return false;
        const g = (draftRef.current.layoutGroups ?? []).find((grp) =>
          grp.children.includes(f.fieldKey),
        );
        return !g || isFreeGroup(g); // a stack owns its children's positions
      });
      // A stack places the groups inside it: those have no position to nudge.
      const allGroups = draftRef.current.layoutGroups ?? [];
      const groupIds = selectedGroupIds(ids).filter((gid) => {
        const parent = parentGroupOf(gid, allGroups);
        return !parent || isFreeGroup(parent);
      });
      if (!movableFieldIds.length && !groupIds.length) return;
      const fields = movableFieldIds.map((id) => {
        const f = draftRef.current.fields.find((x) => x.id === id)!;
        return { id, x: f.x + dx, y: f.y + dy };
      });
      moveSelection({ fields, groupIds, dx, dy }, `nudge:${ids.join(",")}`);
    },
    [moveSelection],
  );

  const deleteFields = useCallback(
    (ids: string[]) => {
      if (!ids.length) return;
      // A selected GROUP deletes with everything in it (nested included) —
      // Figma semantics; a selected field also leaves any group it was in.
      const allGroups = draftRef.current.layoutGroups ?? [];
      const gids = groupIdsWithin(selectedGroupIds(ids), allGroups);
      const idSet = new Set([
        ...selectedFieldIds(ids),
        ...fieldIdsInGroups(gids, draftRef.current.fields, allGroups),
      ]);
      setDraft((d) => {
        const deletedKeys = d.fields.filter((f) => idSet.has(f.id)).map((f) => f.fieldKey);
        const fields = d.fields.filter((f) => !idSet.has(f.id));
        return {
          ...d,
          fields,
          layoutGroups: stripFieldsFromGroups(
            d.layoutGroups?.filter((g) => !gids.includes(g.id)),
            deletedKeys,
          ),
          // No orphan override keys survive a delete.
          variants: pruneVariants(
            d.variants,
            fields.map((f) => f.fieldKey),
          ),
        };
      });
      const gidRefs = new Set(gids.map(groupChildRef));
      setSelectedIds((sel) => sel.filter((id) => !idSet.has(id) && !gidRefs.has(id)));
    },
    [setDraft],
  );

  const copyFields = useCallback(
    (ids: string[]) => copyToClipboard(draft.fields.filter((f) => ids.includes(f.id))),
    [draft.fields],
  );

  const cutFields = useCallback(
    (ids: string[]) => {
      copyFields(ids);
      deleteFields(ids);
    },
    [copyFields, deleteFields],
  );

  const pasteFields = useCallback(
    (at?: { x: number; y: number }) => {
      const pasted = pasteFromClipboard(draft.fields, at);
      if (!pasted.length) return;
      setFields([...draft.fields, ...pasted]);
      setSelectedIds(pasted.map((f) => f.id));
    },
    [draft.fields, setFields],
  );

  /** Copy style lifts the LOOK of one element (the first selected — style is
   * singular); paste style dresses every selected element in it. */
  const copyStyleFrom = useCallback(
    (ids: string[]) => {
      const source = draft.fields.find((f) => ids.includes(f.id));
      if (source) copyStyle(source);
    },
    [draft.fields],
  );

  const pasteStyleTo = useCallback(
    (ids: string[]) => {
      if (!clipboardHasStyle()) return;
      setFields(draft.fields.map((f) => (ids.includes(f.id) ? applyClipboardStyle(f) : f)));
    },
    [draft.fields, setFields],
  );

  const duplicateSelected = useCallback(
    (ids: string[]) => {
      const targets = draft.fields.filter((f) => ids.includes(f.id));
      const dups = duplicateFields(targets, draft.fields);
      if (!dups.length) return;
      setFields([...draft.fields, ...dups]);
      setSelectedIds(dups.map((f) => f.id));
    },
    [draft.fields, setFields],
  );

  /** The Layers panel's drag. Writes zIndex and only zIndex — the fields
   * array (form order) and every group's children (stack order) are left
   * exactly as they were. */
  const setPaintOrder = useCallback(
    (backToFront: string[]) => setFields(applyPaintOrder(draft.fields, backToFront)),
    [draft.fields, setFields],
  );

  /** Rename from the Layers panel. `label` and nothing else: fieldKey is the
   * merge tag the caption template references, and renaming what an admin
   * calls something must never silently re-point a caption. */
  const renameField = useCallback(
    (id: string, label: string) => patchField(id, { label }),
    [patchField],
  );

  const reorderLayer = useCallback(
    (ids: string[], where: "front" | "back") => setFields(setLayerOrder(draft.fields, ids, where)),
    [draft.fields, setFields],
  );

  /** Bulk Fixed toggle over a selection — the recovery move after an import
   * lands twenty elements. Shapes are excluded (always fixed by definition)
   * and dropdowns too (they exist only as member inputs); both match what the
   * inspector's own checkbox allows. Both apply fixedPatch, so a bulk toggle
   * and a one-at-a-time toggle produce identical fields. */
  const setFixed = useCallback(
    (ids: string[], fixed: boolean) => {
      const idSet = new Set(ids);
      const eligible = (f: TemplateField) =>
        idSet.has(f.id) && f.type !== "shape" && f.type !== "icon" && f.type !== "select";
      setFields(draft.fields.map((f) => (eligible(f) ? { ...f, ...fixedPatch(f, fixed) } : f)));
    },
    [draft.fields, setFields],
  );

  // Keyboard shortcuts while editing: ⌘/Ctrl C, X, V, D, Delete, Escape.
  // Never fire while typing in an input, from inside a dialog (Publish, an
  // import) or a menu, whose keys are their own, or for a key a control has
  // already used (the arrows in Tabs and Segmented Controls).
  useEffect(() => {
    if (mode !== "edit") return;
    const handler = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (isTypingTarget(e)) return; // native text undo stays native
      if (e.target instanceof Element && e.target.closest("[role=dialog], [role=menu]")) return;
      // Mid-drag the canvas owns the pointer AND the keyboard: deleting or
      // undoing the element under an active gesture would strand it.
      // (Escape cancels the drag inside the gesture core and never lands here.)
      if (canvasGestureActive()) return;
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      if (mod && key === "z" && !e.shiftKey) {
        e.preventDefault();
        doUndo();
      } else if ((mod && key === "z" && e.shiftKey) || (mod && key === "y")) {
        e.preventDefault();
        doRedo();
      } else if (mod && e.altKey && e.code === "KeyC" && selectedIds.length) {
        // Style shortcuts match on e.code and run BEFORE plain copy/paste:
        // macOS ⌥C reports e.key "ç", and Windows Ctrl+Alt+C keeps e.key "c",
        // which would otherwise fall into the plain-copy branch.
        e.preventDefault();
        copyStyleFrom(selectedIds);
      } else if (
        mod &&
        e.altKey &&
        e.code === "KeyV" &&
        selectedIds.length &&
        clipboardHasStyle()
      ) {
        e.preventDefault();
        pasteStyleTo(selectedIds);
      } else if (mod && key === "c" && !e.altKey && selectedIds.length) {
        e.preventDefault();
        copyFields(selectedIds);
      } else if (mod && key === "x" && selectedIds.length) {
        e.preventDefault();
        cutFields(selectedIds);
      } else if (mod && key === "v" && !e.altKey && clipboardHasFields()) {
        e.preventDefault();
        pasteFields();
      } else if (mod && key === "a" && !e.altKey && draft.fields.length) {
        e.preventDefault();
        selectAll();
      } else if (mod && key === "d" && selectedIds.length) {
        e.preventDefault();
        duplicateSelected(selectedIds);
      } else if (mod && key === "g" && !e.shiftKey && selectedIds.length >= 2) {
        e.preventDefault();
        groupSelection();
      } else if (mod && key === "g" && e.shiftKey && selectedGroupIds(selectedIds).length) {
        e.preventDefault();
        ungroupSelection();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedIds.length) {
        e.preventDefault();
        deleteFields(selectedIds);
      } else if (!mod && e.key.startsWith("Arrow") && selectedIds.length) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        if (dx || dy) nudgeFields(selectedIds, dx, dy);
      } else if (
        e.key === "Enter" &&
        !mod &&
        !e.altKey &&
        selectedIds.length &&
        !isControlTarget(e)
      ) {
        // As in Figma: Enter goes one level in (a group's children, or on a
        // field what its double-click does) and Shift+Enter one level out.
        e.preventDefault();
        if (e.repeat) return;
        const { fields: all, layoutGroups } = draftRef.current;
        const allGroups = layoutGroups ?? [];
        const inside = e.shiftKey ? undefined : childrenOf(selectedIds, all, allGroups);
        if (e.shiftKey) setSelectedIds(parentsOf(selectedIds, all, allGroups));
        else if (inside) {
          if (inside.length) setSelectedIds(inside);
        } else if (selectedIds.length === 1) {
          const f = all.find((x) => x.id === selectedIds[0]);
          // Locked or hidden text keeps its content, as the canvas keeps
          // the pointer off it.
          const held = f !== undefined && (lockedIds.has(f.id) || paintHiddenIds.has(f.id));
          if (f?.static && (f.type === "text" || f.type === "multiline")) {
            if (!held) setEditRequest({ id: f.id, at: Date.now() });
          } else if (f) setFocusLabelFieldId(f.id);
        }
      } else if (e.key === "Escape") {
        // A live tool is the first thing Escape puts down; only once Move is
        // active again does Escape mean "deselect".
        if (tool !== "move") {
          setTool("move");
          setToolLocked(false);
        } else {
          setSelectedIds([]);
        }
      } else if (!mod && e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((open) => !open);
      } else if (!mod && !e.altKey && e.shiftKey && e.code === "KeyA" && selectedIds.length) {
        e.preventDefault();
        // A held key repeats, and the second run would land on the stack the
        // first one made.
        if (!e.repeat) addAutoLayout();
      } else if (!mod && !e.altKey && TOOL_KEYS[e.code]) {
        // Shift LOCKS the tool for repeated draws; plain is one draw and
        // back to Move. Every other modifier belongs to another shortcut.
        e.preventDefault();
        setTool(TOOL_KEYS[e.code]);
        setToolLocked(e.shiftKey && TOOL_KEYS[e.code] !== "move");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    mode,
    selectedIds,
    copyFields,
    cutFields,
    pasteFields,
    copyStyleFrom,
    pasteStyleTo,
    duplicateSelected,
    deleteFields,
    nudgeFields,
    doUndo,
    doRedo,
    groupSelection,
    addAutoLayout,
    ungroupSelection,
    selectAll,
    draft.fields.length,
    tool,
    lockedIds,
    paintHiddenIds,
  ]);

  // -------------------------------------------------------------------------
  // Source, save, publish
  // -------------------------------------------------------------------------

  const onDropBackground = useCallback(
    async (accepted: File[]) => {
      const file = accepted[0];
      if (!file || !company) return;
      setUploading(true);
      setError(null);
      try {
        const url = await stores.templates.uploadBackground(company.id, file, file.name);
        setDraft((d) => ({ ...d, backgroundUrl: url }));
      } catch (e) {
        console.error("Background upload failed", e);
        setError("Background upload failed. Check your storage configuration.");
      } finally {
        setUploading(false);
      }
    },
    [company, setDraft],
  );

  /** Both background-upload labels double as drag targets (never visible at
   * the same time, so one hook serves both). */
  /** The canvas inspector's background: the colour its row shows and sets
   * (this variation's in its scope), the picker over its swatch, and the
   * image row's file input and thumbnail. */
  const variantScoped = Boolean(multiLook && selectedVariant && bgScope === "this");
  const backgroundColor = (
    (variantScoped ? variantBackground.color : draft.backgroundColor) ?? "#FFFFFF"
  ).toUpperCase();
  const setBackgroundColor = (hex: string) =>
    variantScoped && selectedVariant
      ? setVariantBackground(
          { backgroundColor: hex, backgroundGradient: undefined },
          `vbg:color:${selectedVariant.id}`,
        )
      : setDraft((d) => ({ ...d, backgroundColor: hex }), "bg:color");
  const [bgPickerOpen, setBgPickerOpen] = useState(false);
  const bgSwatchRef = useRef<HTMLButtonElement>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);
  const signedBackground = useSignedUrl(draft.backgroundUrl || undefined);
  /** The fill picker edits a field, so the background gets a stand-in. */
  const backgroundProxy = useMemo(
    () =>
      ({
        id: "canvas-background",
        label: "Background",
        type: "shape",
        fieldKey: "canvas_background",
        x: 0,
        y: 0,
        width: draft.canvasWidth,
        height: draft.canvasHeight,
        colorHex: backgroundColor,
      }) as TemplateField,
    [draft.canvasWidth, draft.canvasHeight, backgroundColor],
  );
  const sizeLabel = `${classifySize(draft.canvasWidth, draft.canvasHeight).assetType} · ${draft.canvasWidth} × ${draft.canvasHeight}`;

  /** Latest draft, readable from timer closures without staleness. */
  const draftRef = useRef(draft);
  draftRef.current = draft;
  /** One save at a time — also the guard against a double CREATE racing on a
   * brand-new template. */
  const saveInFlight = useRef(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  // Keeps "Saved N minutes ago" honest without any other state changing.
  const [nowTick, setNowTick] = useState(0);
  useEffect(() => {
    if (lastSavedAt === null) return;
    const iv = window.setInterval(() => setNowTick((t) => t + 1), 30_000);
    return () => window.clearInterval(iv);
  }, [lastSavedAt]);

  const doSave = async (status: "draft" | "published" | undefined, quiet: boolean) => {
    if (!company || saveInFlight.current) return null;
    saveInFlight.current = true;
    setSaving(true);
    if (!quiet) setError(null);
    const snapshot = draftRef.current;
    try {
      const payload: NewTemplateInput = {
        ...snapshot,
        companyId: company.id,
        status: status ?? snapshot.status,
        name: snapshot.name.trim() || "Untitled template",
      };
      const saved = savedId
        ? await stores.templates.update(savedId, payload)
        : await stores.templates.create(payload);
      setSavedId(saved.id);
      void joinSourceFamily(saved);
      setLastSavedAt(Date.now());
      setSaveFailed(false);
      setError(null);
      if (quiet) {
        // Autosave: the store now matches what was sent; history stays —
        // undoing past an autosave is safe because the undone state simply
        // autosaves again (field rows are replaced wholesale on save).
        savedSnapshotRef.current = JSON.stringify({ ...snapshot, status: saved.status });
      } else {
        // A deliberate save/publish is a history boundary.
        resetHistory((d) => {
          const next = { ...d, status: saved.status };
          savedSnapshotRef.current = JSON.stringify(next);
          return next;
        });
      }
      return saved;
    } catch (e) {
      console.error("Save failed", e);
      // A silent autosave failure looks exactly like "the app isn't saving",
      // which is how the check-constraint bug hid. Say what happened, and
      // say it the same way whether the save was automatic or deliberate.
      setError(saveErrorMessage(e));
      if (quiet) setSaveFailed(true);
      return null;
    } finally {
      saveInFlight.current = false;
      setSaving(false);
    }
  };

  /** A version joins its source's size family once it is saved at a size the
   * family doesn't have yet (joinPlanFor). At the same size, or a size the
   * family already has, it stays standalone and a later save may still join.
   * The save itself has already landed, so a failed join costs no work. */
  const joinSourceFamily = async (saved: TemplateSchema) => {
    const sourceId = familySourceRef.current;
    if (!sourceId || !company || familyJoinInFlight.current) return;
    familyJoinInFlight.current = true;
    try {
      const source = await stores.templates.get(sourceId);
      if (!source) {
        familySourceRef.current = null;
        return;
      }
      const family = source.familyId
        ? await stores.templates.listFamily(company.id, source.familyId)
        : [];
      const plan = joinPlanFor(source, family, saved, () => crypto.randomUUID());
      if (!plan) return;
      await stores.templates.setFamily(plan.templateIds, plan.familyId);
      familySourceRef.current = null;
    } catch (e) {
      console.error("Joining the size family failed", e);
      setError(saveErrorMessage(e));
    } finally {
      familyJoinInFlight.current = false;
    }
  };

  const save = (status?: "draft" | "published") => doSave(status, false);

  /** Create a version for another platform: save (so the copy carries the
   * latest edits), duplicate — the original is never touched — and open the
   * copy with the reflow handoff in the route. The reflow itself happens on
   * load, as an unsaved change the admin reviews. */
  const requestVersion = async (next: { width: number; height: number }) => {
    setSizeMenuAt(null);
    const saved = await save();
    if (!saved) return; // save() already surfaced the error
    try {
      const copy = await stores.templates.duplicate(saved.id, versionName(saved.name, next));
      navigate({
        name: "builder",
        templateId: copy.id,
        reflow: `${next.width}x${next.height}`,
        family: saved.id,
      });
    } catch (e) {
      console.error("Version create failed", e);
      setError("We couldn't create the version. Try again.");
    }
  };

  // Warn on close/reload while the draft differs from what's saved. The
  // default name alone is not content — an untouched blank canvas should
  // neither warn nor autosave.
  const dirty =
    Boolean(draft.backgroundUrl || draft.fields.length || hasRealName) &&
    JSON.stringify(draft) !== savedSnapshotRef.current;
  useUnsavedChangesWarning(dirty);

  // Autosave drafts ~2s after the last change. Published templates NEVER
  // autosave — those keep the explicit save and the unsaved indicator.
  // Failures keep the work in state and retry on the next change.
  useEffect(() => {
    if (!sourceChosen || draft.status !== "draft" || !dirty) return;
    const timer = window.setTimeout(function fire() {
      if (saveInFlight.current) {
        // A save is mid-flight; try again shortly rather than dropping the
        // trailing edit.
        window.setTimeout(fire, 1000);
        return;
      }
      if (JSON.stringify(draftRef.current) === savedSnapshotRef.current) return;
      void doSave(undefined, true);
    }, 2000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, dirty, sourceChosen]);

  /** Publish from the Publish dialog, which has made sure of a real name:
   * save as published, then Template published, with the confetti. */
  const publish = async () => {
    if (!hasRealName) return;
    setPublishState("publishing");
    const saved = await save("published");
    if (!saved) {
      setPublishState("idle"); // save() already surfaced the error
      return;
    }
    setPublishState("idle");
    setPublishOpen(false);
    setPublishedOpen(true);
    // Publishing sends work to the world: the one moment loud enough for
    // confetti (brand primitives; motion from the BYQ gem, styling ours).
    celebrate(document.activeElement instanceof Element ? document.activeElement : null);
  };

  const previewSchema: TemplateSchema = useMemo(
    () => ({
      ...draft,
      id: savedId ?? "preview",
      createdAt: "",
      updatedAt: "",
    }),
    [draft, savedId],
  );

  /** Fields whose own limit runs past their box, for Publish (326:1233). */
  const publishOverflows = useMemo(
    () => (publishOpen ? limitOverflows(previewSchema, worstCaseValues, kit, measurer) : []),
    [publishOpen, previewSchema, worstCaseValues, kit, measurer],
  );

  // -------------------------------------------------------------------------
  // Figma import
  // -------------------------------------------------------------------------

  const faces = useMemo(() => createFaceMeasurer(), []);

  /** The browser's share of an import, once its fonts are in: cap-trimmed
   * text re-placed from the face's metrics, character limits measured from
   * real glyphs, and the colours the kit would repaint named. It never
   * fails an import: on any trouble the fields land as they arrived. */
  const prepareImported = async (
    fields: TemplateField[],
    intent: ImportIntentReport | undefined,
    canvas: { canvasWidth: number; canvasHeight: number },
    layer: string,
    /** Fields already on the canvas, for a pasted layer. */
    context: TemplateField[] = [],
    /** The stacks the import proposes. */
    groups?: ImportedLayoutGroup[],
  ): Promise<{
    fields: TemplateField[];
    issues: ImportIssue[];
    missingFonts: string[];
    groups: LayoutGroup[];
  }> => {
    try {
      const missingFonts = await verifyMissingFamilies(
        fields,
        brandAssets.filter((a) => a.kind === "font"),
      );
      const usage = fieldsFontUsage(fields, kit);
      loadGoogleFonts(usage);
      await fontUsageLoaded(usage);
      const prepared = prepareImport(fields, {
        intent,
        kit,
        // A fresh measurer: the shared one may hold widths from before
        // these faces arrived.
        measure: createCanvasMeasurer(),
        faces,
        ...canvas,
        layer,
        missingFonts,
        context,
        groups,
      });
      for (const declared of intent?.limits ?? []) {
        const landed = prepared.fields.find((f) => f.id === declared.fieldId);
        if (
          declared.max !== undefined &&
          landed?.maxLength !== undefined &&
          landed.maxLength < declared.max
        ) {
          keyedMaxRef.current.set(declared.fieldId, declared.max);
        }
      }
      return { ...prepared, missingFonts };
    } catch (e) {
      console.error("Import preparation failed", e);
      return { fields, issues: [], missingFonts: [], groups: [] };
    }
  };

  /** Said in the notice when an import landed without the model pass and
   * had something to label. */
  const unfilledNote = (intent: ImportIntentReport | undefined, landed: TemplateField[]): string =>
    intent?.filledBy === "keys" &&
    landed.some((f) => f.type === "text" || f.type === "multiline" || f.type === "image")
      ? " Labels come from the layer names."
      : "";

  /** The template's details from an import, filled without overwriting
   * what the admin already wrote, with caption tags re-pointed at any field
   * or joined line entry the landing had to re-key. */
  const templatePatch = (
    template: Partial<AutoBuildResult["template"]>,
    arrived: TemplateField[],
    imported: TemplateField[],
    meta: AutoBuildMeta | undefined,
  ): Partial<NewTemplateInput> => {
    const caption = landedCaption(template.captionTemplate ?? "", arrived, imported);
    // What the admin has written by the time the import lands, which can be
    // a minute after it started.
    const current = draftRef.current;
    const untitled = !current.name.trim() || current.name === "Untitled template";
    return {
      name: untitled && template.name?.trim() ? template.name : current.name,
      description: current.description.trim() ? current.description : (template.description ?? ""),
      category: current.category.trim() ? current.category : (template.category ?? ""),
      tags: current.tags.length ? current.tags : (template.tags ?? []),
      captionTemplate: current.captionTemplate.trim() ? current.captionTemplate : caption,
      ...(meta ? { autobuildMeta: meta } : {}),
    };
  };

  /** Shared landing for every import path: merge the incoming fields into the
   * draft with unique keys and stacked z-indexes, enter the wizard, announce
   * what happened, and lift the imported elements off the background.
   *
   * There is no pre-selection step: deciding what should be member-editable
   * before seeing the frame is a decision made with the least information
   * available. The proposal — human or model — lands as real fields and the
   * admin corrects in context. */
  const landImport = (opts: {
    backgroundUrl: string;
    canvasWidth: number;
    canvasHeight: number;
    sourceUrl?: string;
    /** The (pruned) node tree the import walked — forwarded to the layered
     * re-render so both passes decompose one consistent snapshot. */
    tree?: unknown;
    fields: TemplateField[];
    /** Stacks the import kept, their children as `fields`' keys. */
    groups?: LayoutGroup[];
    /** Member field ids as the form should read. Paint order is untouched. */
    formOrder?: string[];
    /** The frame's own effects, which become the canvas's. */
    canvasEffects?: FieldEffect[];
    /** How to key each incoming field against what already exists. */
    fieldKeyFor(field: TemplateField, existing: TemplateField[]): string;
    /** Extra draft patch, computed AFTER keys are final (caption tags need
     * the surviving keys). */
    patch?(imported: TemplateField[]): Partial<NewTemplateInput>;
    summary(imported: TemplateField[]): string;
  }): TemplateField[] => {
    // Keyed against the draft as it is now: an import can take a minute, and
    // the admin may have changed it meanwhile. Computed OUTSIDE the setDraft
    // updater: updaters run at render time (and twice under StrictMode), so
    // pushing into `imported` there would leave it empty for the
    // recomposition below and duplicate every field in dev.
    const current = draftRef.current;
    // Paint order, which the recompose relies on to put overlay layers back.
    const imported = stackImported(opts.fields, current.fields, opts.fieldKeyFor);
    // The form's order is only the draft's array.
    const inForm = inFormOrder(imported, opts.formOrder);
    const patch = opts.patch?.(imported) ?? {};
    // The stacks follow the keys the landing gave their fields, and land in
    // the same change, so the import is one undo.
    const groups = opts.groups?.length ? rekeyGroups(opts.groups, opts.fields, imported) : [];
    setDraft((d) => ({
      ...d,
      ...patch,
      backgroundUrl: opts.backgroundUrl,
      canvasWidth: opts.canvasWidth,
      canvasHeight: opts.canvasHeight,
      // The flat Figma render has the frame's own effects baked in, so the
      // canvas carries none of its own until the recomposed plate lands
      // (recomposeBackground); a re-import clears the last frame's.
      canvasEffects: undefined,
      fields: [...d.fields, ...inForm],
      ...(groups.length ? { layoutGroups: [...(d.layoutGroups ?? []), ...groups] } : {}),
    }));
    // A successful import IS a chosen source, even if the background render
    // came back empty — without this the wizard stays on the source screen
    // with the imported fields invisible behind it.
    setStarted(true);
    setMode("edit");

    // An import sizes the canvas from the frame, not from the picker — said
    // out loud rather than silently replacing the admin's choice.
    const sizeNote =
      opts.canvasWidth !== current.canvasWidth || opts.canvasHeight !== current.canvasHeight
        ? ` Canvas set to the frame's own size, ${opts.canvasWidth}×${opts.canvasHeight}.`
        : "";
    const stacksNote = keptStacksNote(groups);
    showNotice(opts.summary(inForm) + stacksNote + sizeNote, 8000);

    // A designed template that silently falls back to system faces reads as
    // a broken import — name the missing families and the fix. Text in a
    // missing family also stays BAKED in the background plate (see
    // recomposeBackground): pixel-exact Figma glyphs beat a reflow into a
    // fallback face, and the field on top becomes right once the font lands.
    // "Missing" is PROBED (any real Google family loads and counts as
    // available), so the recompose waits for the verdict — deciding from the
    // curated list alone used to glue headlines to the background.
    void (async () => {
      const missingFonts = await verifyMissingFamilies(
        imported,
        brandAssets.filter((a) => a.kind === "font"),
      );
      if (missingFonts.length) {
        showNotice(
          opts.summary(inForm) +
            stacksNote +
            sizeNote +
            ` Fonts not available here: ${missingFonts.join(", ")}. That text shows its Figma render until you upload them in Brand Studio.`,
          8000,
        );
      }
      recomposeBackground(opts.sourceUrl, imported, opts.tree, missingFonts, opts.canvasEffects);
    })();
    return imported;
  };

  /** The import report's degraded half: which layers survived only
   * approximately, named so the admin can fix them in Figma and re-import
   * instead of guessing. */
  const degradedReport = (details: ImportIssue[] | undefined): string | null => {
    const degraded = (details ?? []).filter((d) => d.severity === "degraded");
    if (!degraded.length) return null;
    if (degraded.length === 1) {
      return `"${degraded[0].layer}" couldn't import exactly: ${degraded[0].issue}`;
    }
    const names = [...new Set(degraded.map((d) => `"${d.layer}"`))];
    return `${degraded.length} things couldn't import exactly: ${names.slice(0, 6).join(", ")}${
      names.length > 6 ? ` and ${names.length - 6} more` : ""
    }. Fix them in Figma and re-import for an exact match.`;
  };

  /** The frame lands as its designer keyed it: what members fill in is
   * already set, with labels, measured limits and the template's details,
   * in one change to the draft. An unkeyed layer the model left alone stays
   * fixed, exactly as designed. Counts come from the data. */
  const applyImport = async (result: DesignImportResult) => {
    const prepared = await prepareImported(
      result.suggestedFields,
      result.intent,
      { canvasWidth: result.canvasWidth, canvasHeight: result.canvasHeight },
      result.frameName ?? "This frame",
      [],
      result.suggestedGroups,
    );
    landImport({
      backgroundUrl: result.backgroundUrl,
      canvasWidth: result.canvasWidth,
      canvasHeight: result.canvasHeight,
      sourceUrl: result.sourceUrl,
      tree: result.tree,
      fields: prepared.fields,
      groups: prepared.groups,
      formOrder: result.intent?.formOrder,
      canvasEffects: result.canvasEffects,
      // Keep the import's keys (the caption's merge tags reference them);
      // only a clash with the draft, or a key the form can't use, re-keys.
      fieldKeyFor: (f, existing) =>
        FIELD_KEY_RE.test(f.fieldKey) && !keyTaken(existing, f.fieldKey)
          ? f.fieldKey
          : suggestFieldKey(f.label, existing),
      patch: (imported) =>
        templatePatch(
          result.template ?? { name: templateNameFromFrame(result.frameName ?? "") },
          prepared.fields,
          imported,
          result.meta ? { ...result.meta, rationale: result.rationale } : undefined,
        ),
      summary: (imported) =>
        imported.length === 0
          ? "Nothing was detected, but the background imported. Draw fields on the canvas."
          : importSummary(imported, "imported") + unfilledNote(result.intent, imported),
    });
    // The import report: the dialog closes on success, so anything that
    // degraded must surface here or the admin never learns what to fix.
    const report = degradedReport([...(result.warningDetails ?? []), ...prepared.issues]);
    if (report) setError(report);
  };

  /** A flat design (Canva or an image) lands from Claude's proposal: fields
   * with label, type, Fixed marks and brand bindings already set, plus the
   * template metadata, pre-filling the wizard's later steps without
   * bypassing them. A Figma link is the import itself, so it lands as one. */
  const applyAutoBuild = async (result: AutoBuildResult | DesignImportResult) => {
    if ("suggestedFields" in result) {
      await applyImport(result);
      setAutoBuildOpen(false);
      return;
    }
    // The limits are measured here, on every route, from real glyphs.
    const prepared = await prepareImported(
      result.fields,
      undefined,
      { canvasWidth: result.canvasWidth, canvasHeight: result.canvasHeight },
      "This design",
    );
    setAutoBuildOpen(false);
    landImport({
      backgroundUrl: result.backgroundUrl,
      canvasWidth: result.canvasWidth,
      canvasHeight: result.canvasHeight,
      sourceUrl: result.sourceUrl,
      fields: prepared.fields,
      // Keep Claude's keys (the caption's merge tags reference them); only a
      // clash with fields already in the draft forces a re-key.
      fieldKeyFor: (f, existing) =>
        keyTaken(existing, f.fieldKey) ? suggestFieldKey(f.label, existing) : f.fieldKey,
      patch: (imported) =>
        templatePatch(result.template, prepared.fields, imported, {
          ...result.meta,
          rationale: result.rationale,
        }),
      summary: (imported) => importSummary(imported, "imported"),
    });
    // The function's warnings are sentences already; the browser's own
    // issues (colours the kit will repaint) join them.
    const notes = [...result.warnings, ...prepared.issues.map((i) => asSentence(i.issue))];
    if (notes.length) setError(notes.join(" "));
  };

  /** Take the start New template handed over, once, as the builder opens at a
   * width it works at: a blank canvas at the chosen size, or the import or
   * auto build's result, landed as the editor lands its own. Opened on
   * /template-builder/new with nothing handed over (a reload, an old
   * link), it goes to the New template page. */
  const startTaken = useRef(false);
  useEffect(() => {
    if (templateId || startTaken.current || !viewportOk) return;
    startTaken.current = true;
    clearStart();
    if (!handedStart) {
      navigate({ name: "newTemplate" }, { replace: true });
      return;
    }
    if (handedStart.kind === "blank") {
      pickCreationSize(handedStart.size);
      setStarted(true);
      return;
    }
    const landing =
      handedStart.kind === "import"
        ? applyImport(handedStart.result)
        : applyAutoBuild(handedStart.result);
    landing.catch((e) => {
      console.error("Landing the design failed", e);
      setError("That design didn't open. Try again from New template.");
      setStarted(true);
    });
    // Once, when the builder first opens wide enough: the handlers close
    // over this render's draft, which is the empty one a start lands on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewportOk]);

  /** Lift the imported elements OFF the background: re-render the frame
   * without them and swap in the recomposed PNG. On any failure the flat
   * render stays (fields overlay their baked twins).
   *
   * Runs for every import path, auto-build included: excludeIds derives from
   * every imported field, Fixed ones too — a Fixed element is a live object
   * on the canvas, so leaving it in the plate would render it twice. */
  const recomposeBackground = (
    sourceUrl: string | undefined,
    imported: TemplateField[],
    tree?: unknown,
    missingFonts: string[] = [],
    canvasEffects?: FieldEffect[],
  ) => {
    //
    // The invariant that matters: every id excluded from the background must
    // belong to a field in the draft. An id lifted off the background with no
    // field behind it makes the element VANISH — worse than the old failure
    // mode, where a failed lift merely showed a duplicate. `excludeIds` is
    // therefore derived from `imported`, the exact array merged into the
    // draft above, never from `result.suggestedFields` — the two differ the
    // moment a merge drops or rewrites an entry.
    //
    // Text in a font this workspace can't render is the one deliberate
    // exception: it stays BAKED in the plate (not excluded), because lifting
    // it would re-typeset the design into a fallback face. The field still
    // exists on top for editing; once the font is uploaded a re-import
    // lands it live.
    //
    // This runs ONCE per import. Toggling Fixed later never re-renders the
    // background: a Fixed element stays a live object on the canvas, so the
    // plate underneath it has no reason to change.
    const missing = new Set(missingFonts);
    const lifted = imported.filter(
      (f) => Boolean(f.sourceNodeId) && !(f.fontFamily && missing.has(f.fontFamily)),
    );
    const excludeIds = lifted.map((f) => f.sourceNodeId).filter((id): id is string => Boolean(id));
    if (company && sourceUrl && excludeIds.length) {
      setRecomposing(true);
      void (async () => {
        try {
          const layers = await stores.designImport.renderLayers(
            company.id,
            sourceUrl,
            excludeIds,
            tree,
          );
          const blob = await composeFigmaBackground(layers);
          const bgUrl = await stores.templates.uploadBackground(
            company.id,
            blob,
            "figma-composed.png",
          );
          setDraft((d) => {
            // Undo guard: recomposition takes seconds (Figma render + upload),
            // and ⌘Z during that window reverts the whole import — fields AND
            // flat background. Swapping in the stripped plate then would leave
            // a background missing elements no field represents. Individual
            // deletions are different: deleting a live element means "remove
            // it from the design", which the stripped plate already reflects.
            const importSurvives = d.fields.some((f) => imported.some((i) => i.id === f.id));
            if (!importSurvives) return d;
            // Layers that painted ABOVE a lifted element (a fade gradient
            // over the photo, a badge across a headline) can't live in the
            // background plate — it sits under every field. They land as
            // static fields z-placed exactly where they painted.
            return {
              ...d,
              backgroundUrl: bgUrl,
              // The stripped plate has none of the frame's effects, so they
              // move onto the canvas now, over the plate and the fields, as
              // Figma paints them.
              canvasEffects: normalizeEffects(canvasEffects, { kind: "canvas" }),
              // Anchors index into the EXCLUDED fields in paint order —
              // `lifted`, not `imported` (baked missing-font text never
              // reached the decomposer).
              fields: mergeOverlayFields(layers.units, lifted, d.fields),
            };
          });
          const report = degradedReport(layers.warningDetails);
          if (report) setError(report);
          else if (layers.warnings.length) setError(layers.warnings.join(" "));
        } catch (e) {
          console.error("Background recomposition failed", e);
          setError(
            "Couldn't lift the imported elements off the background. The flat Figma render is in use, so fields may overlap their original artwork. " +
              (e instanceof Error ? e.message : ""),
          );
        } finally {
          setRecomposing(false);
        }
      })();
    }
  };

  // -------------------------------------------------------------------------
  // Context menu actions
  // -------------------------------------------------------------------------

  const menuActions: MenuAction[] = useMemo(() => {
    if (!menu) return [];
    if (menu.fieldId === null) {
      return [
        {
          label: "Paste",
          shortcut: isMac ? "⌘V" : "Ctrl+V",
          disabled: !clipboardHasFields(),
          onSelect: () => pasteFields(),
        },
        {
          label: "Paste here",
          disabled: !clipboardHasFields(),
          onSelect: () => pasteFields(menu.canvasPoint),
        },
        {
          label: "Select all",
          shortcut: isMac ? "⌘A" : "Ctrl+A",
          disabled: draft.fields.length === 0,
          separated: true,
          onSelect: selectAll,
        },
        { label: "Zoom to fit", shortcut: "⇧1", onSelect: () => canvasViewRef.current?.fit() },
      ];
    }
    // Right-click on a group frame: the overlay passes the group ref.
    if (selectedGroupIds([menu.fieldId]).length) {
      const framed = groups.find((g) => g.id === selectedGroupIds([menu.fieldId!])[0]);
      return [
        ...(framed && isFreeGroup(framed)
          ? [
              {
                label: "Add auto layout",
                shortcut: "⇧A",
                // The frame right-clicked, whatever else is selected.
                onSelect: () => setGroupMode(framed.id, "stack"),
              },
            ]
          : []),
        { label: "Ungroup", shortcut: isMac ? "⇧⌘G" : "Ctrl+Shift+G", onSelect: ungroupSelection },
        {
          label: "Center on canvas",
          separated: true,
          onSelect: () =>
            alignToCanvas([
              { axis: "h", edge: "center" },
              { axis: "v", edge: "center" },
            ]),
        },
        {
          label: "Delete group",
          shortcut: "⌫",
          destructive: true,
          separated: true,
          onSelect: () => deleteFields([menu.fieldId!]),
        },
      ];
    }
    const ids = selectedIds.includes(menu.fieldId) ? selectedIds : [menu.fieldId];
    // Align and distribute, spelled out. The floating toolbar is the fast
    // path; this is the discoverable one, and disabled entries carry the
    // same reason the controls do.
    const alignOff = Boolean(alignDisabledReason);
    const canvasAlignOff = Boolean(canvasAlignDisabledReason);
    const distOff = Boolean(distributeDisabledReason);
    const centerOnCanvas = (edges: Array<{ axis: Axis; edge: AlignEdge }>) => () =>
      alignToCanvas(edges);
    const alignItems: MenuAction[] =
      ids.length >= 2
        ? [
            {
              label: "Align left",
              separated: true,
              disabled: alignOff,
              onSelect: () => alignSelection("h", "start"),
            },
            {
              label: "Align horizontal centers",
              disabled: alignOff,
              onSelect: () => alignSelection("h", "center"),
            },
            {
              label: "Align right",
              disabled: alignOff,
              onSelect: () => alignSelection("h", "end"),
            },
            {
              label: "Align top",
              disabled: alignOff,
              onSelect: () => alignSelection("v", "start"),
            },
            {
              label: "Align vertical centers",
              disabled: alignOff,
              onSelect: () => alignSelection("v", "center"),
            },
            {
              label: "Align bottom",
              disabled: alignOff,
              onSelect: () => alignSelection("v", "end"),
            },
            {
              label: "Distribute horizontally",
              disabled: distOff,
              onSelect: () => distributeSelection("h"),
            },
            {
              label: "Distribute vertically",
              disabled: distOff,
              onSelect: () => distributeSelection("v"),
            },
          ]
        : [
            {
              label: "Center on canvas",
              separated: true,
              disabled: canvasAlignOff,
              onSelect: centerOnCanvas([
                { axis: "h", edge: "center" },
                { axis: "v", edge: "center" },
              ]),
            },
            {
              label: "Center horizontally on canvas",
              disabled: canvasAlignOff,
              onSelect: centerOnCanvas([{ axis: "h", edge: "center" }]),
            },
            {
              label: "Center vertically on canvas",
              disabled: canvasAlignOff,
              onSelect: centerOnCanvas([{ axis: "v", edge: "center" }]),
            },
          ];
    const groupable =
      ids.length >= 2 &&
      draft.fields
        .filter((f) => ids.includes(f.id))
        .every((f) => !groups.some((g) => g.children.includes(f.fieldKey)));
    // The Fixed toggle drives toward ONE uniform end state: a mixed selection
    // becomes all fixed, and only an all-fixed selection offers the reverse —
    // so the label always says exactly what the action will do. Shapes and
    // dropdowns don't count (the inspector's checkbox excludes them too).
    const toggleable = draft.fields.filter(
      (f) => ids.includes(f.id) && f.type !== "shape" && f.type !== "icon" && f.type !== "select",
    );
    const allFixed = toggleable.length > 0 && toggleable.every((f) => f.static);
    return [
      { label: "Copy", shortcut: "⌘C", onSelect: () => copyFields(ids) },
      { label: "Cut", shortcut: "⌘X", onSelect: () => cutFields(ids) },
      {
        label: "Paste",
        shortcut: "⌘V",
        disabled: !clipboardHasFields(),
        onSelect: () => pasteFields(),
      },
      { label: "Duplicate", shortcut: "⌘D", onSelect: () => duplicateSelected(ids) },
      ...(groupable
        ? [
            {
              label: "Group selection",
              shortcut: isMac ? "⌘G" : "Ctrl+G",
              onSelect: groupSelection,
            },
            { label: "Add auto layout", shortcut: "⇧A", onSelect: addAutoLayout },
          ]
        : []),
      {
        label: "Copy style",
        shortcut: isMac ? "⌥⌘C" : "Ctrl+Alt+C",
        onSelect: () => copyStyleFrom(ids),
      },
      {
        label: "Paste style",
        shortcut: isMac ? "⌥⌘V" : "Ctrl+Alt+V",
        disabled: !clipboardHasStyle(),
        onSelect: () => pasteStyleTo(ids),
      },
      ...(toggleable.length > 0
        ? [
            allFixed
              ? {
                  label: toggleable.length > 1 ? "Make editable" : "Make field editable",
                  onSelect: () => setFixed(ids, false),
                }
              : {
                  label: toggleable.length > 1 ? "Mark as fixed" : "Mark field as fixed",
                  onSelect: () => setFixed(ids, true),
                },
          ]
        : []),
      ...alignItems,
      { label: "Bring to front", separated: true, onSelect: () => reorderLayer(ids, "front") },
      { label: "Send to back", onSelect: () => reorderLayer(ids, "back") },
      {
        label: "Delete",
        shortcut: "⌫",
        destructive: true,
        separated: true,
        onSelect: () => deleteFields(ids),
      },
    ];
  }, [
    menu,
    selectedIds,
    draft.fields,
    groups,
    copyFields,
    cutFields,
    pasteFields,
    copyStyleFrom,
    pasteStyleTo,
    duplicateSelected,
    setFixed,
    reorderLayer,
    deleteFields,
    groupSelection,
    addAutoLayout,
    setGroupMode,
    ungroupSelection,
    selectAll,
    alignSelection,
    alignToCanvas,
    distributeSelection,
    alignDisabledReason,
    canvasAlignDisabledReason,
    distributeDisabledReason,
  ]);

  /** Properties the lone selection's bound brand type style owns. The
   * floating toolbar greys those out for the same reason the inspector
   * does: the rules engine overrides them at render. */
  const singleLockedProps = useMemo(
    () =>
      lockedProperties(
        singleSelected?.typeStyleKey
          ? kit?.typeStyles?.find((t) => t.key === singleSelected.typeStyleKey)
          : undefined,
        kit,
      ),
    [singleSelected, kit],
  );

  /** The view commands, in one place, so the menu and the shortcut hints
   * can never disagree about what a key does. */
  const viewMenuActions: MenuAction[] = useMemo(
    () => [
      {
        label: "Zoom in",
        shortcut: isMac ? "⌘+" : "Ctrl++",
        onSelect: () => canvasViewRef.current?.zoomIn(),
      },
      {
        label: "Zoom out",
        shortcut: isMac ? "⌘−" : "Ctrl+−",
        onSelect: () => canvasViewRef.current?.zoomOut(),
      },
      {
        label: "Zoom to 100%",
        shortcut: isMac ? "⌘0" : "Ctrl+0",
        onSelect: () => canvasViewRef.current?.zoomActual(),
      },
      { label: "Zoom to fit", shortcut: "⇧1", onSelect: () => canvasViewRef.current?.fit() },
      {
        label: "Zoom to selection",
        shortcut: "⇧2",
        disabled: selectedIds.length === 0,
        onSelect: () => canvasViewRef.current?.zoomToSelection(),
      },
      {
        label: "Keyboard shortcuts",
        shortcut: "?",
        separated: true,
        onSelect: () => setShortcutsOpen(true),
      },
    ],
    [selectedIds.length],
  );

  if (!viewportOk) {
    return (
      <div className="sp-builder-gate">
        <EmptyState
          icon={MonitorIcon}
          title="The builder needs a bigger screen"
          action={
            <Button kind="primary" onClick={() => navigate({ name: "adminTemplates" })}>
              Back to Create templates
            </Button>
          }
        >
          Building a template takes the canvas, the layers and the inspector side by side. Your team
          can still fill in templates on this device.
        </EmptyState>
      </div>
    );
  }
  // Nothing handed over: the start effect is taking this back to the list.
  if (!templateId && !handedStart) return null;
  if (templateId && templateState.status === "loading") {
    // An artboard-shaped pulse where the canvas is about to be, so the
    // builder doesn't flash a bare void while the template loads.
    return (
      <div
        className="sp-builder-opening"
        role="status"
        aria-busy="true"
        aria-label="Loading this template"
      >
        <Skeleton shape="block" radius="md" />
      </div>
    );
  }
  if (templateId && templateState.status === "error") {
    return (
      <ErrorState
        title="We couldn't load this template."
        detail="Check your connection and try again."
        onRetry={templateState.retry}
      />
    );
  }

  return (
    <UiContextProvider value="editor">
      <div className="sp-builder" data-context="editor">
        {publishOpen && (
          <PublishDialog
            schema={previewSchema}
            details={{
              name: draft.name,
              captionTemplate: draft.captionTemplate,
              category: draft.category,
              tags: draft.tags,
              description: draft.description,
            }}
            fields={draft.fields}
            onDetails={(patch) =>
              setDraft((d) => ({ ...d, ...patch }), `text:${Object.keys(patch)[0] ?? "details"}`)
            }
            overflows={publishOverflows}
            onShowField={(fieldId) => {
              setPublishOpen(false);
              setMode("edit");
              setSelectedIds([fieldId]);
            }}
            busy={publishState === "publishing"}
            republish={draft.status === "published"}
            onPublish={() => void publish()}
            onClose={() => setPublishOpen(false)}
          />
        )}
        {publishedOpen && (
          <PublishedDialog
            name={draft.name.trim()}
            onPublicLink={() => {
              setPublishedOpen(false);
              setLinksOpen(true);
            }}
            onDone={() => setPublishedOpen(false)}
          />
        )}
        {linksOpen && savedId && (
          <TemplateLinksDialog template={previewSchema} onClose={() => setLinksOpen(false)} />
        )}

        {autoBuildOpen && (
          <AutoBuildDialog onClose={() => setAutoBuildOpen(false)} onBuilt={applyAutoBuild} />
        )}

        {figmaOpen && (
          <FigmaImportDialog
            onClose={() => setFigmaOpen(false)}
            onImported={async (result) => {
              // No pre-selection step: everything lands on the canvas, and the
              // admin changes what members fill in from the inspector.
              await applyImport(result);
              setFigmaOpen(false);
            }}
          />
        )}

        {menu && (
          <FieldContextMenu
            x={menu.x}
            y={menu.y}
            actions={menuActions}
            onClose={() => setMenu(null)}
          />
        )}

        {shortcutsOpen && <ShortcutsPanel isMac={isMac} onClose={() => setShortcutsOpen(false)} />}

        {viewMenuAt && (
          <FieldContextMenu
            x={viewMenuAt.x}
            y={viewMenuAt.y}
            actions={viewMenuActions}
            onClose={() => setViewMenuAt(null)}
          />
        )}

        {sizeMenuAt && (
          <>
            {/* Click-away backdrop; the popover itself sits above it. */}
            <div className="fixed inset-0 z-40" onClick={() => setSizeMenuAt(null)} />
            <div
              role="dialog"
              aria-label="Canvas size"
              className="sp-size-popover"
              style={{
                left: Math.max(8, Math.min(sizeMenuAt.x, window.innerWidth - SIZE_MENU_WIDTH - 8)),
                ...(sizeMenuAt.below
                  ? { top: sizeMenuAt.y + 6 }
                  : { bottom: Math.max(8, window.innerHeight - sizeMenuAt.y + 6) }),
                width: SIZE_MENU_WIDTH,
                maxHeight: Math.round(window.innerHeight * 0.7),
              }}
            >
              <CanvasSizePicker
                sizes={sizes}
                value={{ width: draft.canvasWidth, height: draft.canvasHeight }}
                onPick={requestResize}
                aspectLock={
                  draft.backgroundUrl
                    ? {
                        reason:
                          "This template has a background image, so only sizes with the same aspect ratio can apply in place. A different shape becomes a new version: a draft copy, reflowed for review. This template stays untouched.",
                      }
                    : undefined
                }
                onPickVersion={(next) => void requestVersion(next)}
              />
            </div>
          </>
        )}

        {bgReflow && (
          <BackgroundReflowDialog
            backgroundUrl={bgReflow.backgroundUrl}
            source={bgReflow.source}
            target={bgReflow.target}
            hasFigmaProvenance={draft.fields.some((f) => f.sourceNodeId)}
            onKeep={() => setBgReflow(null)}
            onRemove={() => {
              // The choice is an ordinary edit: undoable, and the canvas
              // inspector's background upload is right there for the retake.
              setDraft((d) => ({ ...d, backgroundUrl: "" }));
              setBgReflow(null);
            }}
            onSolid={(hex) => {
              if (hex) {
                setDraft((d) => ({ ...d, backgroundUrl: "", backgroundColor: hex }));
              } else {
                // Sampling failed (unreadable image) — keep the image and say
                // so instead of guessing a color.
                setError("We couldn't read the image's colors, so the background image was kept.");
              }
              setBgReflow(null);
            }}
          />
        )}

        <ConfirmDialog
          open={pendingResize !== null}
          title="Resize a live template?"
          description={
            pendingResize
              ? `This template is live through ${pendingResize.liveLinks.length} share link${
                  pendingResize.liveLinks.length === 1 ? "" : "s"
                } (${pendingResize.liveLinks
                  .map((l) => (l.name.trim() ? `"${l.name}"` : "unnamed"))
                  .join(", ")}). Everyone holding ${
                  pendingResize.liveLinks.length === 1 ? "it" : "them"
                } will start receiving the new ${pendingResize.next.width}×${
                  pendingResize.next.height
                } size.`
              : undefined
          }
          confirmLabel="Resize"
          tone="primary"
          onCancel={() => setPendingResize(null)}
          onConfirm={() => {
            if (pendingResize) applyResize(pendingResize.next);
            setPendingResize(null);
          }}
        />

        <ConfirmDialog
          open={pendingStack !== null}
          title="Turn on auto layout?"
          description={`The elements in "${pendingStack?.name ?? ""}" aren't arranged as a stack yet, so auto layout will move them into one. Undo brings the current arrangement back.`}
          confirmLabel="Turn on auto layout"
          tone="primary"
          onCancel={() => setPendingStack(null)}
          onConfirm={() => {
            if (pendingStack) applyStackConversion(pendingStack.next);
            setPendingStack(null);
          }}
        />

        <ConfirmDialog
          open={pendingNewStack !== null}
          title="Add auto layout?"
          description="The elements you selected aren't arranged as a stack yet, so auto layout will move them into one. Undo brings the current arrangement back."
          confirmLabel="Add auto layout"
          tone="primary"
          onCancel={() => setPendingNewStack(null)}
          onConfirm={() => {
            if (pendingNewStack) addStack(pendingNewStack);
            setPendingNewStack(null);
          }}
        />

        <div className="sp-builder__toast" aria-live="polite">
          <Toast
            open={notice !== null}
            message={notice?.message}
            messageKey={notice?.n}
            duration={notice?.ms}
            onTimeout={() => setNoticeState(null)}
          />
        </div>

        {/* ── The top bar (Studio 04 `13:970`): back, the name and its
          status, the Design and Form modes in the middle, then undo, redo,
          Preview and Publish. ─── */}
        <header className="sp-builder__bar">
          <span className="sp-builder__lead">
            <IconButton
              variant="ghost"
              size="sm"
              icon={ArrowLeftIcon}
              label={savedId ? "Back to the template" : "Back to Create templates"}
              onClick={() =>
                navigate(
                  savedId
                    ? { name: "templateHub", templateId: savedId }
                    : { name: "adminTemplates" },
                )
              }
            />
            <CrumbRename
              value={draft.name}
              placeholder="Untitled template"
              onSave={(name) => setDraft((d) => ({ ...d, name }), "text:name")}
            />
            {sourceChosen && (
              <>
                <Badge tone={draft.status === "published" ? "positive" : "neutral"}>
                  {draft.status === "published" ? "Published" : "Draft"}
                </Badge>
                <span
                  role="status"
                  className="t-caption-m sp-builder__save"
                  data-failed={saveFailed || undefined}
                  title={
                    lastSavedAt && !dirty && !saving && !saveFailed
                      ? savedAgo(lastSavedAt, nowTick)
                      : undefined
                  }
                >
                  {saving
                    ? "Saving…"
                    : saveFailed
                      ? "Not saved"
                      : dirty
                        ? "Unsaved changes"
                        : lastSavedAt
                          ? "Saved"
                          : null}
                </span>
                {saveFailed && !saving && (
                  <Button kind="ghost" size="sm" onClick={() => void doSave(undefined, true)}>
                    Try again
                  </Button>
                )}
              </>
            )}
          </span>
          {sourceChosen && (
            <SegmentedControl
              aria-label="Mode"
              options={[
                { id: "layers", label: "Design" },
                { id: "form", label: "Form" },
              ]}
              // In Preview neither mode shows, so neither is checked; either
              // one goes back to editing.
              selectedId={mode === "preview" ? "" : railTab}
              onSelect={(id) => {
                setRailTab(id as "layers" | "form");
                setMode("edit");
              }}
              className="sp-builder__modes"
            />
          )}
          <span className="sp-builder__end">
            {sourceChosen && (
              <>
                <IconButton
                  variant="ghost"
                  size="sm"
                  icon={UndoIcon}
                  label="Undo"
                  title={`Undo (${isMac ? "⌘" : "Ctrl+"}Z)`}
                  onClick={doUndo}
                  disabled={!canUndo || mode === "preview"}
                />
                <IconButton
                  variant="ghost"
                  size="sm"
                  icon={RedoIcon}
                  label="Redo"
                  title={`Redo (${isMac ? "⇧⌘" : "Ctrl+Shift+"}Z)`}
                  onClick={doRedo}
                  disabled={!canRedo || mode === "preview"}
                />
                <Button
                  kind="neutral"
                  icon={mode === "preview" ? PenIcon : EyeIcon}
                  onClick={() => setMode(mode === "preview" ? "edit" : "preview")}
                >
                  {mode === "preview" ? "Back to editing" : "Preview"}
                </Button>
                <Button
                  kind="primary"
                  onClick={() => setPublishOpen(true)}
                  disabled={!fieldsComplete || saving || publishState !== "idle"}
                >
                  {draft.status === "published" ? "Publish changes" : "Publish"}
                </Button>
              </>
            )}
          </span>
        </header>
        {error && (
          <Alert tone="error" title="Something went wrong" className="sp-builder__alert">
            {error}
          </Alert>
        )}

        <div className="sp-builder__workspace" data-mode={mode}>
          {!sourceChosen ? (
            /* A design handed over from the list is landing (its fonts load and
           its limits are measured). */
            <div className="sp-builder-opening" role="status" aria-busy="true">
              <span className="sp-live">Opening your design</span>
              <Skeleton shape="block" radius="md" />
            </div>
          ) : (
            <>
              {/* ── Layers panel (Studio 04 `13:1030`): 264 wide ──────────── */}
              {mode === "edit" && (
                <section
                  className="sp-builder__rail sp-builder__rail--left"
                  aria-label="Elements and fields"
                >
                  <div className="sp-builder__rail-body sp-rail">
                    {railTab === "layers" ? (
                      <>
                        {/* Add panel (39:2147): its header's chevron folds
                          the tiles away to give Layers room; it opens on
                          its own for an empty template. */}
                        <div className="sp-rail-head">
                          <h2 className="t-compact-section">Add</h2>
                          <IconButton
                            ref={addButtonRef}
                            variant="ghost"
                            size="xs"
                            icon={addOpen ? ChevronDownIcon : ChevronRightIcon}
                            label="Add"
                            aria-expanded={addOpen}
                            aria-controls={addOpen ? "sp-builder-add" : undefined}
                            onClick={() => setAddOpen((o) => !o)}
                          />
                        </div>
                        {addOpen && (
                          <div
                            id="sp-builder-add"
                            className="sp-builder__add"
                            role="group"
                            aria-label="Add an element"
                            onKeyDown={(e) => {
                              if (e.key !== "Escape" || e.defaultPrevented) return;
                              e.stopPropagation();
                              setAddOpen(false);
                              addButtonRef.current?.focus();
                            }}
                          >
                            <ElementPalette
                              onAdd={(id) => {
                                addPaletteField(id);
                                closeAddAfterAdding();
                              }}
                              onAddIcon={(name) => {
                                void addIconField(name);
                                closeAddAfterAdding();
                              }}
                              logos={logoAssets}
                              onOpenLogos={() =>
                                navigate({ name: "brandStudio", category: "logos" })
                              }
                              onImportFigma={
                                stores.designImport.isConfigured()
                                  ? () => setFigmaOpen(true)
                                  : undefined
                              }
                              onAutoBuild={
                                stores.designImport.isConfigured()
                                  ? () => setAutoBuildOpen(true)
                                  : undefined
                              }
                            />
                          </div>
                        )}
                        <div className="sp-rail-head">
                          <h2 className="t-compact-section">Layers</h2>
                        </div>
                        <LayersPanel
                          fields={draft.fields}
                          groups={groups}
                          selectedIds={selectedIds}
                          onSelect={setSelectedIds}
                          onPaintOrder={setPaintOrder}
                          onRename={renameField}
                          lockedIds={lockedIds}
                          hiddenIds={hiddenIds}
                          onToggleLocked={toggleLocked}
                          onToggleHidden={toggleHidden}
                          isLogo={isLogoField}
                          onContextMenu={(e, fieldId) => {
                            e.preventDefault();
                            if (!selectedIds.includes(fieldId)) setSelectedIds([fieldId]);
                            setMenu({
                              x: e.clientX,
                              y: e.clientY,
                              fieldId,
                              canvasPoint: { x: 0, y: 0 },
                            });
                          }}
                        />
                      </>
                    ) : (
                      <>
                        <div className="sp-rail-head">
                          <h2 className="t-compact-section">Form</h2>
                          <span className="t-compact-value sp-rail-head__count">
                            {((n) => (n === 1 ? "1 field" : `${n} fields`))(
                              draft.fields.filter(inForm).length,
                            )}
                          </span>
                        </div>
                        <FieldListPanel
                          fields={draft.fields}
                          groups={groups}
                          selectedIds={selectedIds}
                          onSelect={setSelectedIds}
                          onReorder={setFields}
                          onReorderChildren={(id, children) => patchGroup(id, { children })}
                          onContextMenu={(e, fieldId) => {
                            e.preventDefault();
                            if (!selectedIds.includes(fieldId)) setSelectedIds([fieldId]);
                            setMenu({
                              x: e.clientX,
                              y: e.clientY,
                              fieldId,
                              canvasPoint: { x: 0, y: 0 },
                            });
                          }}
                        />
                      </>
                    )}
                  </div>
                </section>
              )}

              {/* ── Canvas viewport ───────────────────────────────────────── */}
              <div className="sp-builder__canvas">
                {/* The tools (13:1200), floating on the stage's left edge: Ghost
                  Small buttons in a raised column. Same tools, same letters,
                  same shift-to-lock. Undo and Redo live in the top bar. */}
                {mode === "edit" && (
                  <div
                    className="sp-builder__tools"
                    role="toolbar"
                    aria-label="Canvas tools"
                    aria-orientation="vertical"
                  >
                    <div role="group" aria-label="Canvas tool" className="sp-builder__tool-group">
                      {TOOL_ORDER.map(({ key, label, Icon }) => (
                        <IconButton
                          key={key}
                          variant="ghost"
                          size="compact"
                          icon={Icon}
                          label={`${label} (${TOOL_LETTER[key]})`}
                          title={`${label} (${TOOL_LETTER[key]})`}
                          aria-pressed={tool === key}
                          selected={tool === key}
                          onClick={() => {
                            setTool(key);
                            setToolLocked(false);
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
                {/* The variations (322:403), over the top of the stage; the
                  selected one is what the canvas edits. */}
                {mode === "edit" && (
                  <VariationSwitch
                    variants={draft.variants ?? []}
                    selectedId={selectedVariant?.id}
                    onSelect={setSelectedVariantId}
                    onAdd={addVariation}
                    colorOf={(v) => variationColor(draft, v)}
                    onRemove={deleteVariation}
                    onSetDefault={setDefaultVariation}
                  />
                )}
                <div className="sp-stage__area" data-mode={mode}>
                  {/* Canvas boundary: a crash on the design surface leaves the
                  top bar, rails, and inspector standing; the draft is
                  autosaved up to the last change. Mode switches and edits
                  reset a crashed boundary. */}
                  <ErrorBoundary
                    level="canvas"
                    context={{ templateId: savedId ?? undefined }}
                    resetKeys={[mode, draft.fields]}
                    fallback={(retry) => (
                      <ErrorState
                        title="The canvas ran into a problem."
                        detail="Everything up to your last save is safe. Try again. If it keeps happening, undo your last change."
                        onRetry={retry}
                      />
                    )}
                  >
                    {mode === "edit" ? (
                      <FieldOverlayEditor
                        canvasWidth={draft.canvasWidth}
                        canvasHeight={draft.canvasHeight}
                        backgroundUrl={variantBackground.url}
                        backgroundCss={schemaBackgroundCss(
                          {
                            backgroundColor: variantBackground.color,
                            backgroundGradient: variantBackground.gradient,
                          },
                          kit,
                        )}
                        canvasEffects={selectedVariant?.canvasEffects ?? draft.canvasEffects}
                        appearanceOf={appearanceOf}
                        fields={draft.fields}
                        groups={groups}
                        layout={builderLayout}
                        values={worstCaseValues}
                        overflowGroupIds={overflowGroupIds}
                        selectedIds={selectedIds}
                        onSelect={setSelectedIds}
                        onChange={setFields}
                        onMoveSelection={moveSelection}
                        flashGroupId={flashGroupId}
                        onReorderChildren={(id, children) => patchGroup(id, { children })}
                        tool={tool}
                        lockedIds={lockedIds}
                        hiddenIds={paintHiddenIds}
                        onDraw={addDrawnField}
                        onTransformSelection={transformSelection}
                        onDropElement={(id, at) => {
                          addPaletteField(id, at);
                          closeAddAfterAdding();
                        }}
                        onDropFiles={(files, at) => void addImageFiles(files, at)}
                        onContextMenu={(pos, fieldId, canvasPoint) =>
                          setMenu({ x: pos.x, y: pos.y, fieldId, canvasPoint })
                        }
                        onRequestLabelFocus={setFocusLabelFieldId}
                        editRequest={editRequest}
                        selectionToolbar={
                          selectedIds.length > 0 ? (
                            <SelectionToolbar
                              count={selectedIds.length}
                              single={singleSelected}
                              isGroup={Boolean(selectedGroup)}
                              groupable={
                                selectedFields.length >= 2 &&
                                selectedFields.every(
                                  (f) => !groups.some((g) => g.children.includes(f.fieldKey)),
                                )
                              }
                              onAlign={alignSelection}
                              onDistribute={distributeSelection}
                              alignDisabledReason={alignDisabledReason}
                              distributeDisabledReason={distributeDisabledReason}
                              onGroup={groupSelection}
                              onUngroup={ungroupSelection}
                              onBringForward={() => reorderLayer(selectedIds, "front")}
                              onDelete={() => deleteFields(selectedIds)}
                              onPatchSingle={(patch) =>
                                singleSelected && patchField(singleSelected.id, patch)
                              }
                              singleLocked={singleLockedProps}
                            />
                          ) : null
                        }
                        apiRef={canvasViewRef}
                        onScaleChange={onCanvasScale}
                        viewKey={savedId ?? "new"}
                        fitInsets={STAGE_FIT_INSETS}
                      />
                    ) : (
                      /* Preview letterboxes inside the region, clear of the
                     stage's controls as the edit view's fit is: full
                     height, width from the canvas ratio, never wider. */
                      <div
                        ref={previewBoxRef}
                        className="sp-stage__letterbox"
                        style={{ aspectRatio: `${draft.canvasWidth} / ${draft.canvasHeight}` }}
                      >
                        <SchemaRenderer
                          schema={previewSchema}
                          values={previewValues}
                          brandKit={kit}
                          instrument={false}
                          variantId={selectedVariant?.id}
                        />
                      </div>
                    )}
                  </ErrorBoundary>
                </div>

                {/* Size switcher (23:503), bottom center: the template's
                  size as a Size item, its shape, name and ratio; it opens
                  the Canvas size pop-up for resizing in place. */}
                <div className="sp-stage-bar sp-stage__size">
                  <button
                    type="button"
                    className="ui-reset ui-ring sp-stage-item"
                    data-selected
                    aria-haspopup="dialog"
                    aria-label={`${classifySize(draft.canvasWidth, draft.canvasHeight).assetType} ${aspectRatioOf(draft.canvasWidth, draft.canvasHeight)}, canvas size ${draft.canvasWidth} × ${draft.canvasHeight}`}
                    title={sizeLabel}
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      setSizeMenuAt({ x: r.left, y: r.top });
                    }}
                  >
                    <SizeShape width={draft.canvasWidth} height={draft.canvasHeight} />
                    <span className="t-label-m sp-stage-item__name">
                      {classifySize(draft.canvasWidth, draft.canvasHeight).assetType}
                    </span>
                    <span className="t-caption-m sp-stage-item__ratio">
                      {aspectRatioOf(draft.canvasWidth, draft.canvasHeight)}
                    </span>
                  </button>
                </div>
                {mode === "preview" && previewScale !== null && (
                  <span className="t-body-s sp-stage__zoom sp-stage__readout">
                    {Math.round(previewScale * 100)}%
                  </span>
                )}
                {mode === "edit" && (
                  <>
                    <div className="sp-stage__notes">
                      {recomposing && (
                        <span className="t-caption-m sp-stage__status" role="status">
                          Lifting elements off the background…
                        </span>
                      )}
                      <StageChecks
                        checks={layoutWarnings}
                        review={reflowWarnings}
                        onShow={(fieldId) => setSelectedIds([fieldId])}
                        onDoneReviewing={() => setReflowWarnings(null)}
                      />
                    </div>
                    <button
                      type="button"
                      className="ui-reset ui-ring sp-stage-bar sp-stage__zoom"
                      aria-haspopup="menu"
                      aria-label={`Zoom ${Math.round(canvasScale * 100)} percent, view commands`}
                      onClick={(e) => {
                        const r = e.currentTarget.getBoundingClientRect();
                        setViewMenuAt({ x: r.left, y: r.top });
                      }}
                    >
                      <span className="t-label-m">{Math.round(canvasScale * 100)}%</span>
                      <ChevronDownIcon size={16} className="ui-icon" aria-hidden />
                    </button>
                  </>
                )}
              </div>

              {/* ── Preview (326:924): the fill page's Details, 380 wide ─────── */}
              {mode === "preview" ? (
                <DetailsPanel
                  title="Details"
                  className="sp-builder__details"
                  look={
                    multiLook
                      ? {
                          // Numbered, never named (D27), each shown by its dot.
                          options: (draft.variants ?? []).map((v, i) => ({
                            id: v.id,
                            label: `Variation ${i + 1}`,
                            color: variationColor(draft, v),
                          })),
                          selectedId: selectedVariant?.id ?? null,
                          onSelect: setSelectedVariantId,
                        }
                      : null
                  }
                  fields={previewFields}
                  values={previewValues}
                  onValueChange={(key, value) => setPreviewValues((v) => ({ ...v, [key]: value }))}
                  maxLengthFor={(field) => resolveFieldStyle(field, kit).maxLength}
                  // A joined line run past its limit says so, as on the
                  // fill page.
                  errors={lineLimitErrors(
                    draft.fields,
                    previewValues,
                    (f) => resolveFieldStyle(f, kit).maxLength,
                  )}
                  caption={
                    draft.captionTemplate
                      ? {
                          value: previewCaption ?? mergeCaption(previewSchema, previewValues),
                          onChange: setPreviewCaption,
                        }
                      : null
                  }
                  footer={null}
                />
              ) : (
                /* ── Right inspector (322:380): a card, 320 wide ─────────────── */
                <section
                  className="sp-builder__rail sp-builder__rail--right"
                  aria-label="Inspector"
                >
                  <div className="sp-builder__rail-body">
                    {selectedGroup ? (
                      <GroupInspector
                        key={selectedGroup.id}
                        group={selectedGroup}
                        rects={builderLayout.groupRects}
                        parent={parentStackOf(groups, selectedGroup.id)}
                        onChange={(patch, stream) => patchGroup(selectedGroup.id, patch, stream)}
                        onGroupsChange={updateGroups}
                        onFlowChange={(flow) => setGroupFlow(selectedGroup.id, flow)}
                        onUngroup={ungroupSelection}
                        onDelete={() => deleteFields([groupChildRef(selectedGroup.id)])}
                      />
                    ) : singleSelected ? (
                      <FieldInspector
                        field={singleSelected}
                        allFields={draft.fields}
                        canvasWidth={draft.canvasWidth}
                        canvasHeight={draft.canvasHeight}
                        focusLabelFieldId={focusLabelFieldId}
                        containingGroup={groups.find((g) =>
                          g.children.includes(singleSelected.fieldKey),
                        )}
                        computedRect={builderLayout.fieldRects.get(singleSelected.id)}
                        computedFontSize={builderLayout.fontSizes.get(singleSelected.id)}
                        worstCasePreview={worstCaseFieldId === singleSelected.id}
                        onWorstCasePreview={(on) =>
                          setWorstCaseFieldId(on ? singleSelected.id : null)
                        }
                        onChange={(patch, stream) => patchField(singleSelected.id, patch, stream)}
                        onDelete={() => deleteFields([singleSelected.id])}
                        onBringToFront={() => reorderLayer([singleSelected.id], "front")}
                        onSendToBack={() => reorderLayer([singleSelected.id], "back")}
                        variantMode={
                          multiLook && selectedVariant
                            ? {
                                variant: selectedVariant,
                                label: `Variation ${(draft.variants ?? []).indexOf(selectedVariant) + 1}`,
                                merged: applyVariant(singleSelected, selectedVariant),
                                onOverride: (patch) =>
                                  setVariantOverride(singleSelected.fieldKey, patch),
                              }
                            : undefined
                        }
                      />
                    ) : selectedFields.length > 1 ? (
                      <div className="sp-insp">
                        <InspectorHeader
                          icon={SelectionIcon}
                          name={`${selectedFields.length} selected`}
                          actions={[
                            {
                              items: [
                                {
                                  label: "Copy",
                                  icon: CopyIcon,
                                  onSelect: () => copyFields(selectedIds),
                                },
                                {
                                  label: "Duplicate",
                                  icon: DuplicateIcon,
                                  onSelect: () => duplicateSelected(selectedIds),
                                },
                                {
                                  label: "Bring to front",
                                  icon: BringToFrontIcon,
                                  onSelect: () => reorderLayer(selectedIds, "front"),
                                },
                                {
                                  label: "Send to back",
                                  icon: SendToBackIcon,
                                  onSelect: () => reorderLayer(selectedIds, "back"),
                                },
                              ],
                            },
                            {
                              items: [
                                {
                                  label: `Delete ${selectedFields.length} elements`,
                                  icon: TrashIcon,
                                  destructive: true,
                                  onSelect: () => deleteFields(selectedIds),
                                },
                              ],
                            },
                          ]}
                        />
                        <div className="sp-insp-panel">
                          <InspectorSection id="selection-align" title="Align">
                            <div className="sp-insp-row__control sp-insp-wrap">
                              <AlignControls
                                scope="selection"
                                onAlign={alignSelection}
                                onDistribute={distributeSelection}
                                alignDisabledReason={alignDisabledReason}
                                distributeDisabledReason={distributeDisabledReason}
                              />
                            </div>
                          </InspectorSection>
                          <Button kind="neutral" icon={GroupIcon} onClick={groupSelection}>
                            Group selection
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="sp-insp">
                        <InspectorHeader icon={FrameIcon} name="Canvas" />
                        <div className="sp-insp-panel">
                          {multiLook && selectedVariant && (
                            <SegmentedControl
                              aria-label="Background for"
                              options={[
                                { id: "all", label: "All variations" },
                                { id: "this", label: "This variation" },
                              ]}
                              selectedId={bgScope}
                              onSelect={(id) => setBgScope(id as "all" | "this")}
                              className="sp-builder__span-switch"
                            />
                          )}
                          <InspectorSection id="canvas-size" title="Size">
                            <PropertyRow>
                              <button
                                type="button"
                                className="ui-reset ui-fill ui-ring ui-select"
                                data-density="compact"
                                aria-haspopup="dialog"
                                onClick={(e) => {
                                  const r = e.currentTarget.getBoundingClientRect();
                                  setSizeMenuAt({
                                    x: r.right - SIZE_MENU_WIDTH,
                                    y: r.bottom,
                                    below: true,
                                  });
                                }}
                              >
                                <span className="ui-select__value t-compact-value">
                                  {sizeLabel}
                                </span>
                                <ChevronDownIcon
                                  size={16}
                                  className="ui-icon ui-select__chevron"
                                  aria-hidden
                                />
                              </button>
                            </PropertyRow>
                          </InspectorSection>
                          <InspectorSection id="canvas-background" title="Background">
                            <HexRow
                              ref={bgSwatchRef}
                              swatch={fillSwatchCss(backgroundColor)}
                              swatchLabel={
                                variantScoped
                                  ? `Background color of Variation ${(draft.variants ?? []).findIndex((v) => v.id === selectedVariant?.id) + 1}`
                                  : "Background color"
                              }
                              expanded={bgPickerOpen}
                              onSwatch={() => setBgPickerOpen((o) => !o)}
                              hex={backgroundColor}
                              hexLabel="Background hex value"
                              onHex={setBackgroundColor}
                            />
                            {variantScoped && selectedVariant ? (
                              <>
                                <GradientEditor
                                  gradient={variantBackground.gradient}
                                  defaultStops={[
                                    {
                                      position: 0,
                                      color:
                                        kit?.colors[0]?.hex ?? platformPrimitive("--accent-green"),
                                    },
                                    {
                                      position: 1,
                                      color: kit?.colors[1]?.hex ?? GRADIENT_END_FALLBACK,
                                    },
                                  ]}
                                  onChange={(backgroundGradient) =>
                                    setVariantBackground(
                                      {
                                        backgroundGradient,
                                        // Clearing the gradient here means "this
                                        // look wants the base pair again" unless a
                                        // colour was set for it too.
                                        ...(backgroundGradient === undefined &&
                                        selectedVariant.backgroundColor === undefined
                                          ? { backgroundColor: undefined }
                                          : {}),
                                      },
                                      `vbg:gradient:${selectedVariant.id}`,
                                    )
                                  }
                                />
                                {(selectedVariant.backgroundColor !== undefined ||
                                  selectedVariant.backgroundGradient !== undefined) && (
                                  <Button
                                    kind="neutral"
                                    size="sm"
                                    onClick={() =>
                                      setVariantBackground({
                                        backgroundColor: undefined,
                                        backgroundGradient: undefined,
                                      })
                                    }
                                  >
                                    Use the base background
                                  </Button>
                                )}
                              </>
                            ) : (
                              <GradientEditor
                                gradient={draft.backgroundGradient}
                                defaultStops={[
                                  {
                                    position: 0,
                                    color:
                                      kit?.colors[0]?.hex ?? platformPrimitive("--accent-green"),
                                  },
                                  {
                                    position: 1,
                                    color: kit?.colors[1]?.hex ?? GRADIENT_END_FALLBACK,
                                  },
                                ]}
                                onChange={(backgroundGradient) =>
                                  setDraft((d) => ({ ...d, backgroundGradient }), "bg:gradient")
                                }
                              />
                            )}
                            <PropertyRow label="Image">
                              <Upload
                                placeholder={uploading ? "Uploading…" : "Add an image"}
                                thumbnail={draft.backgroundUrl ? signedBackground.url : null}
                                fileName={
                                  uploading ? undefined : backgroundFileName(draft.backgroundUrl)
                                }
                                disabled={uploading}
                                busy={uploading}
                                onClick={() => bgFileRef.current?.click()}
                                onDropFile={(file) => void onDropBackground([file])}
                              />
                              {draft.backgroundUrl && (
                                <IconButton
                                  variant="ghost"
                                  size="sm"
                                  icon={MinusIcon}
                                  label="Remove the image"
                                  onClick={() => setDraft((d) => ({ ...d, backgroundUrl: "" }))}
                                />
                              )}
                              <input
                                ref={bgFileRef}
                                type="file"
                                accept="image/png,image/jpeg"
                                hidden
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = "";
                                  if (f) void onDropBackground([f]);
                                }}
                              />
                            </PropertyRow>
                          </InspectorSection>
                          {/* Canvas effects: grain over everything, an inner shadow
                          at the edge. Scoped like the background: a look can
                          replace them, the base is what every look starts
                          from. */}
                          {multiLook && selectedVariant && bgScope === "this" ? (
                            <EffectsEditor
                              id="canvas-effects"
                              effects={selectedVariant.canvasEffects ?? draft.canvasEffects}
                              target={{ kind: "canvas" }}
                              kit={kit}
                              companyId={company?.id}
                              onChange={(next) =>
                                setVariantBackground(
                                  {
                                    canvasEffects: normalizeEffects(next, { kind: "canvas" }) ?? [],
                                  },
                                  `vbg:effects:${selectedVariant.id}`,
                                )
                              }
                              onUseBase={
                                selectedVariant.canvasEffects !== undefined
                                  ? () => setVariantBackground({ canvasEffects: undefined })
                                  : undefined
                              }
                            />
                          ) : (
                            <EffectsEditor
                              id="canvas-effects"
                              effects={draft.canvasEffects}
                              target={{ kind: "canvas" }}
                              kit={kit}
                              companyId={company?.id}
                              onChange={(next) =>
                                setDraft(
                                  (d) => ({
                                    ...d,
                                    canvasEffects: normalizeEffects(next, { kind: "canvas" }),
                                  }),
                                  "bg:effects",
                                )
                              }
                            />
                          )}
                        </div>
                        {bgPickerOpen && (
                          <FillPicker
                            anchorRef={bgSwatchRef}
                            field={backgroundProxy}
                            kit={kit}
                            companyId={company?.id}
                            locked={false}
                            solidOnly
                            onChange={(patch) => {
                              if (patch.colorHex) setBackgroundColor(patch.colorHex);
                            }}
                            onClose={() => setBgPickerOpen(false)}
                          />
                        )}
                      </div>
                    )}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </UiContextProvider>
  );
}

/** A Size item's shape: the canvas's proportions drawn in a 16 box. */
function SizeShape({ width, height }: { width: number; height: number }) {
  const r = width / height;
  return (
    <span className="sp-size-shape" aria-hidden>
      <span
        className="sp-size-shape__box"
        style={{ aspectRatio: `${width} / ${height}`, [r >= 1 ? "width" : "height"]: "100%" }}
      />
    </span>
  );
}
