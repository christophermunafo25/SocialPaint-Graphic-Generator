import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { HexColorPicker } from "react-colorful";
import type { BrandColor, BrandKit, FieldValues, TemplateSchema } from "@/lib/types";
import type { PublicPage } from "@/lib/publicLink/client";
import { hasDraftableFields } from "@/lib/publicLink/draft";
import { cssColorToHex } from "@/lib/publicLink/pageLook";
import {
  PAGE_HEADING_MAX,
  PAGE_MESSAGE_MAX,
  readPageText,
  type PageColorKey,
  type PageStyle,
  type PageTextField,
} from "@/lib/publicLink/pageStyle";
import { PublicFrame } from "../../public/PublicFrame";
import { SavedStatus } from "../../public/SavedStatus";
import { SignedImg } from "../SignedImg";
import { TemplateFill } from "../TemplateFill";
import { Button, Input, Menu, MenuItem } from "../primitives";
import {
  headerFor,
  logoOptions,
  pageChanges,
  plateSurfaces,
  servedTemplate,
  withStyle,
  withoutGoneLogo,
  type LinkPage,
  type LogoChoice,
  type PageContext,
} from "./linkPage";

interface EditorProps {
  page: LinkPage;
  context: PageContext;
  /** The variation the link is pinned to, which its page opens on. */
  variantId?: string | null;
  /** Whether the link takes photo uploads, which decides whether the form
   * asks for its image fields. */
  allowUploads?: boolean;
  confirmLabel: string;
  onCancel(): void;
  /** Keeps the page. A rejection's message shows in the editor, which
   * stays open. */
  onConfirm(page: LinkPage): void | Promise<void>;
}

/** Customize page (CJ, 2026-12-09): the link's page itself, full screen,
 * edited where it stands rather than through a form beside a picture of
 * it. The heading and the message are typed on the page; the logo opens
 * its choices; the page, the stage behind the graphic and the primary
 * button each open their color. The form is the one visitors fill, shown
 * as they first see it and not filled here.
 *
 * Escape leaves only while nothing has changed, so a stray press never
 * throws away an edit; Cancel always leaves. */
export function LinkPageEditor({ open, onCancel, ...editor }: EditorProps & { open: boolean }) {
  // Radix returns focus only to a Dialog.Trigger. The editor opens from
  // Public links, so it hands focus back to whatever had it, as Modal does.
  const returnTo = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (open) returnTo.current = document.activeElement as HTMLElement | null;
  }, [open]);
  const contentRef = useRef<HTMLDivElement>(null);
  const dirty = useRef(false);
  const onDirtyChange = useCallback((next: boolean) => {
    dirty.current = next;
  }, []);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onCancel()}>
      <Dialog.Portal>
        <Dialog.Content
          ref={contentRef}
          className="sp-pageedit"
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            contentRef.current?.focus();
          }}
          onEscapeKeyDown={(e) => {
            if (dirty.current) e.preventDefault();
          }}
          onCloseAutoFocus={(e) => {
            const target = returnTo.current;
            if (!target?.isConnected) return;
            e.preventDefault();
            target.focus();
          }}
        >
          <PageEditorSurface
            {...editor}
            onCancel={onCancel}
            onDirtyChange={onDirtyChange}
            title={
              <Dialog.Title className="t-title-group sp-pageedit__title">
                Customize page
              </Dialog.Title>
            }
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const COLOR_LABEL: Record<PageColorKey, string> = {
  pageColor: "Page color",
  stageColor: "Color behind the graphic",
  buttonColor: "Button color",
};

/** Where a color's editor opens, in the page's own coordinates so it
 * scrolls with the page: at the pointer, or around the part it colors. */
interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The color being chosen: which, where its editor opens, the color the
 * page showed when it opened (its starting point when none is set), the
 * value Escape puts back, and the control focus returns to. */
interface Picking {
  key: PageColorKey;
  anchor: Box;
  shown?: string;
  openedOn?: string;
  opener: HTMLElement;
}

/** Opened from the keyboard, a color's editor sits this far inside the
 * corner of the part that is in view. */
const KEYBOARD_INSET = 16;

/** Customize page's top bar and the page under it, exported for a static
 * picture in /dev/ui. */
export function PageEditorSurface({
  title,
  page,
  context,
  variantId,
  allowUploads = true,
  confirmLabel,
  onCancel,
  onConfirm,
  onDirtyChange,
}: EditorProps & {
  /** The bar's title: the dialog's own, or plain text in a picture. */
  title: React.ReactNode;
  onDirtyChange?(dirty: boolean): void;
}) {
  const [heading, setHeading] = useState(page.heading ?? "");
  const [message, setMessage] = useState(page.message ?? "");
  const [style, setStyle] = useState<PageStyle>(page.pageStyle ?? {});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState<Picking | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  // A press that starts while a color's editor is open only closes it, by
  // mouse or by touch. The page's own control lies under everything, so
  // the press that closes an editor would otherwise open one at once.
  const pressedOpen = useRef(false);

  /** The page as a save would send it: the words as the page shows them,
   * and the look without a logo that has left the workspace. */
  const draft = useMemo<LinkPage>(() => {
    const kept = withoutGoneLogo(style, context);
    return {
      heading: readPageText(heading, "heading"),
      message: readPageText(message, "message"),
      pageStyle: Object.keys(kept).length > 0 ? kept : null,
    };
  }, [heading, message, style, context]);
  // Changed means changed from the page as it opened here, where a logo
  // that has left already shows as the primary. A save still drops it.
  const opened = useMemo<LinkPage>(() => {
    const kept = withoutGoneLogo(page.pageStyle ?? {}, context);
    return { ...page, pageStyle: Object.keys(kept).length > 0 ? kept : null };
  }, [page, context]);
  const dirty = Object.keys(pageChanges(opened, draft)).length > 0;
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  const look = useMemo<PublicPage>(
    () => ({
      heading: null,
      message: null,
      pageColor: style.pageColor ?? null,
      stageColor: style.stageColor ?? null,
      buttonColor: style.buttonColor ?? null,
    }),
    [style.pageColor, style.stageColor, style.buttonColor],
  );

  const options = logoOptions(context);
  const logoValue = options.some((o) => o.value === style.logo) ? style.logo! : "primary";
  const template = useMemo(
    () => context.template && servedTemplate(context.template, variantId),
    [context.template, variantId],
  );

  const setColor = (key: PageColorKey, hex: string | undefined) =>
    setStyle((s) => withStyle(s, key, hex));

  /** Opens a color's editor from the control that was pressed: at the
   * pointer, or around the control itself for the button, so the editor
   * never covers the color it changes. `swatch` shows the color the page
   * has there now. */
  const openColor = (
    key: PageColorKey,
    event: React.MouseEvent<HTMLElement>,
    swatch: Element | null,
    anchorTo: "point" | "part",
  ) => {
    const closing = event.detail > 0 && pressedOpen.current;
    pressedOpen.current = false;
    if (closing) return;
    const opener = event.currentTarget;
    const root = opener.closest(".sp-public");
    if (!root) return;
    const base = root.getBoundingClientRect();
    const own = opener.getBoundingClientRect();
    let anchor: Box;
    if (anchorTo === "part") {
      anchor = {
        left: own.left - base.left,
        top: own.top - base.top,
        width: own.width,
        height: own.height,
      };
    } else if (event.detail > 0) {
      anchor = {
        left: event.clientX - base.left,
        top: event.clientY - base.top,
        width: 0,
        height: 0,
      };
    } else {
      const view = canvasRef.current?.getBoundingClientRect() ?? own;
      anchor = {
        left: Math.max(own.left, view.left) - base.left + KEYBOARD_INSET,
        top: Math.max(own.top, view.top) - base.top + KEYBOARD_INSET,
        width: 0,
        height: 0,
      };
    }
    const shown = swatch ? cssColorToHex(getComputedStyle(swatch).backgroundColor) : null;
    setPicking({ key, anchor, opener, openedOn: style[key], shown: shown ?? undefined });
  };

  const confirm = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await onConfirm(draft);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const pageActive = picking?.key === "pageColor";

  return (
    <>
      <div className="sp-pageedit__bar">
        {title}
        {error && (
          <p role="alert" className="t-caption-m sp-pageedit__error">
            {error}
          </p>
        )}
        <Button kind="neutral" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          kind="primary"
          onClick={() => void confirm()}
          aria-disabled={saving || undefined}
          aria-busy={saving || undefined}
        >
          {confirmLabel}
        </Button>
      </div>
      <Popover.Root open={picking !== null} onOpenChange={(next) => !next && setPicking(null)}>
        <div
          ref={canvasRef}
          className="sp-pageedit__canvas"
          onPointerDownCapture={() => {
            pressedOpen.current = picking !== null;
          }}
        >
          <PublicFrame
            page={look}
            edit={{
              head: (
                <LogoSlot
                  options={options}
                  value={logoValue}
                  header={headerFor(style.logo, context)}
                  onPick={(next) =>
                    setStyle((s) => withStyle(s, "logo", next === "primary" ? undefined : next))
                  }
                />
              ),
              intro: (
                <>
                  <TextSlot field="heading" value={heading} onChange={setHeading} />
                  <TextSlot field="message" value={message} onChange={setMessage} />
                </>
              ),
              ground: (
                <>
                  <button
                    type="button"
                    className="ui-reset sp-pageedit__ground"
                    aria-label={COLOR_LABEL.pageColor}
                    aria-haspopup="dialog"
                    aria-expanded={pageActive}
                    data-active={pageActive || undefined}
                    onClick={(e) =>
                      openColor("pageColor", e, e.currentTarget.parentElement, "point")
                    }
                  />
                  {picking && (
                    <Popover.Anchor asChild>
                      <span className="sp-pageedit__anchor" style={boxStyle(picking.anchor)} />
                    </Popover.Anchor>
                  )}
                </>
              ),
            }}
          >
            {template && (
              <FillSlot
                template={template}
                brandKit={context.brandKit ?? null}
                allowUploads={allowUploads}
                active={picking?.key ?? null}
                onPick={(key, event, swatch) =>
                  openColor(key, event, swatch, key === "buttonColor" ? "part" : "point")
                }
              />
            )}
          </PublicFrame>
        </div>
        {picking && (
          <ColorEditor
            picking={picking}
            value={style[picking.key]}
            palette={context.brandKit?.colors ?? []}
            onChange={(hex) => setColor(picking.key, hex)}
            onClose={() => setPicking(null)}
          />
        )}
      </Popover.Root>
    </>
  );
}

const boxStyle = ({ left, top, width, height }: Box): React.CSSProperties => ({
  left,
  top,
  width,
  height,
});

/** What heads the page, as the page draws it, and the way to change it: a
 * menu of the logo choices. With nothing chosen, the empty place is drawn
 * so it can still be chosen. */
function LogoSlot({
  options,
  value,
  header,
  onPick,
}: {
  options: LogoChoice[];
  value: string;
  header: ReturnType<typeof headerFor>;
  onPick(next: string): void;
}) {
  const current = options.find((o) => o.value === value) ?? options[0];
  return (
    <Menu
      aria-label="Logo"
      trigger={
        <button
          type="button"
          className="ui-reset sp-pageedit__logo"
          data-empty={header ? undefined : ""}
          aria-label={`Logo: ${current.label}`}
        >
          {!header ? (
            <span className="t-label-m sp-pageedit__placeholder">{current.label}</span>
          ) : "logo" in header ? (
            <span className="sp-public__plate" data-surfaces={plateSurfaces(header.logo.surfaces)}>
              <SignedImg src={header.logo.url} alt="" />
            </span>
          ) : (
            <span className="t-label-m sp-public__name">{header.name || current.label}</span>
          )}
        </button>
      }
    >
      {options.map((o) => (
        <MenuItem key={o.value} selected={o.value === value} onSelect={() => onPick(o.value)}>
          {o.label}
        </MenuItem>
      ))}
    </Menu>
  );
}

const TEXT: Record<
  PageTextField,
  { label: string; placeholder: string; max: number; className: string }
> = {
  heading: {
    label: "Heading",
    placeholder: "Add a heading",
    max: PAGE_HEADING_MAX,
    className: "t-title-page sp-public__heading",
  },
  message: {
    label: "Message",
    placeholder: "Add a message",
    max: PAGE_MESSAGE_MAX,
    className: "t-body-l sp-public__message",
  },
};

/** The heading or the message, typed where the page shows it, in its own
 * text style. The box grows with the words: an unseen copy of them beside
 * the field sets its height. The heading keeps to one paragraph; the
 * message keeps the line breaks it is given. */
function TextSlot({
  field,
  value,
  onChange,
}: {
  field: PageTextField;
  value: string;
  onChange(next: string): void;
}) {
  const { label, placeholder, max, className } = TEXT[field];
  const oneLine = field === "heading";
  const ref = useRef<HTMLDivElement>(null);
  useTextTrim(ref, className);
  return (
    <div
      ref={ref}
      className={`sp-pageedit__text ${className}`}
      data-empty={value ? undefined : ""}
      data-value={value}
    >
      <textarea
        className="sp-pageedit__input"
        rows={1}
        value={value}
        maxLength={max}
        placeholder={placeholder}
        aria-label={label}
        onChange={(e) =>
          onChange(oneLine ? e.target.value.replace(/[\r\n]+/g, " ") : e.target.value)
        }
        onKeyDown={(e) => {
          if (oneLine && e.key === "Enter") e.preventDefault();
        }}
      />
    </div>
  );
}

/** The page's text styles trim the first and last lines of their words to
 * the cap height and the baseline, and a field can't take that trim. So a
 * slot measures it from the page's own classes, a trimmed line beside an
 * untrimmed one on a shared baseline, and gives it back as negative
 * margins (--_trim-top and --_trim-bottom). The words then sit where the
 * page sets them, and the slot takes the page's room.
 *
 * At the page's spacing the slots' full lines overlap, so their outlines
 * go around the words' ink instead: from the ascenders' tops above the
 * cap height (--_ink-over) to the descenders' feet under the baseline
 * (--_ink-under), measured in the slot's own font. Measured again as fonts
 * land and as the slot's width changes. */
function useTextTrim(ref: React.RefObject<HTMLElement | null>, className: string) {
  useLayoutEffect(() => {
    const slot = ref.current;
    const host = slot?.parentElement;
    if (!slot || !host) return;
    let live = true;
    const pen = document.createElement("canvas").getContext("2d");
    const measure = () => {
      if (!live) return;
      const row = document.createElement("div");
      row.style.cssText = "position:absolute;visibility:hidden;display:flex;align-items:baseline";
      const trimmed = document.createElement("div");
      trimmed.className = className;
      trimmed.textContent = "H";
      const untrimmed = trimmed.cloneNode(true) as HTMLElement;
      untrimmed.style.setProperty("text-box", "normal");
      row.append(trimmed, untrimmed);
      host.append(row);
      const t = trimmed.getBoundingClientRect();
      const u = untrimmed.getBoundingClientRect();
      row.remove();
      slot.style.setProperty("--_trim-top", `${Math.max(0, t.top - u.top)}px`);
      slot.style.setProperty("--_trim-bottom", `${Math.max(0, u.bottom - t.bottom)}px`);
      if (!pen) return;
      const font = getComputedStyle(slot);
      pen.font = `${font.fontStyle} ${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
      const cap = pen.measureText("H").actualBoundingBoxAscent || 0;
      const over = (pen.measureText("bdfhklt").actualBoundingBoxAscent || 0) - cap;
      const under = pen.measureText("gjpqy").actualBoundingBoxDescent || 0;
      slot.style.setProperty("--_ink-over", `${Math.max(0, over)}px`);
      slot.style.setProperty("--_ink-under", `${Math.max(0, under)}px`);
    };
    measure();
    const fonts = document.fonts;
    if (fonts) {
      void fonts.ready.then(measure);
      fonts.addEventListener?.("loadingdone", measure);
    }
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(slot);
    return () => {
      live = false;
      fonts?.removeEventListener?.("loadingdone", measure);
      observer?.disconnect();
    };
  }, [ref, className]);
}

const NO_VALUES: FieldValues = {};
const keepValues = () => {};

/** The parts of the form a color lands on, found by the classes
 * TemplateFill draws them with: the stage, the Details panel and its
 * primary action. */
const PART_SELECTOR = {
  stage: ".sp-fill__stage",
  panel: ".sp-fill__details",
  action: ".sp-fill__details .sp-details__grow",
} as const;
type PartName = keyof typeof PART_SELECTOR;
type FillParts = Partial<Record<PartName, { el: HTMLElement; box: Box }>>;

/** The form visitors fill, as they first see it, under controls for the
 * two colors it carries: a press on the stage opens the color behind the
 * graphic, one on Download PNG the button's color, and one anywhere else
 * on the panel does nothing. The form itself is inert: nothing in it can
 * be reached or filled here. */
function FillSlot({
  template,
  brandKit,
  allowUploads,
  active,
  onPick,
}: {
  template: TemplateSchema;
  brandKit: BrandKit | null;
  allowUploads: boolean;
  active: PageColorKey | null;
  onPick(key: PageColorKey, event: React.MouseEvent<HTMLElement>, swatch: Element | null): void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  // React 18 drops a boolean `inert`, so it's set on the element directly.
  useLayoutEffect(() => {
    formRef.current?.setAttribute("inert", "");
  }, []);
  // The graphic only changes with the template, so typing and dragging a
  // color never redraw it.
  const form = useMemo(
    () => (
      <TemplateFill
        template={template}
        brandKit={brandKit}
        values={NO_VALUES}
        onValuesChange={keepValues}
        instrument={false}
        allowUploads={allowUploads}
        variant="public"
        footer={hasDraftableFields(template.fields) ? <SavedStatus saved={false} /> : undefined}
      />
    ),
    [template, brandKit, allowUploads],
  );
  const parts = useFillParts(boxRef, form);
  const { stage, panel, action } = parts;
  return (
    <div ref={boxRef} className="sp-pageedit__fill">
      <div ref={formRef}>{form}</div>
      {panel && <div className="sp-pageedit__shield" style={boxStyle(panel.box)} />}
      {stage && (
        <button
          type="button"
          className="ui-reset sp-pageedit__target"
          data-part="stage"
          aria-label={COLOR_LABEL.stageColor}
          aria-haspopup="dialog"
          aria-expanded={active === "stageColor"}
          data-active={active === "stageColor" || undefined}
          style={boxStyle(stage.box)}
          onClick={(e) => onPick("stageColor", e, stage.el)}
        />
      )}
      {action && (
        <button
          type="button"
          className="ui-reset sp-pageedit__target"
          data-part="action"
          aria-label={COLOR_LABEL.buttonColor}
          aria-haspopup="dialog"
          aria-expanded={active === "buttonColor"}
          data-active={active === "buttonColor" || undefined}
          style={boxStyle(action.box)}
          onClick={(e) => onPick("buttonColor", e, action.el)}
        />
      )}
    </div>
  );
}

const sameBox = (a: Box | undefined, b: Box | undefined): boolean =>
  a === b ||
  (a !== undefined &&
    b !== undefined &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height);

/** Where the form's parts sit in the slot, kept current as anything in it
 * changes size (the window, the stage, the panel and its button) and as
 * the page scrolls. Measured again whenever the form is drawn anew. */
function useFillParts(
  boxRef: React.RefObject<HTMLDivElement | null>,
  form: React.ReactNode,
): FillParts {
  const [parts, setParts] = useState<FillParts>({});
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const names = Object.keys(PART_SELECTOR) as PartName[];
    const els = Object.fromEntries(
      names.map((name) => [name, box.querySelector<HTMLElement>(PART_SELECTOR[name])]),
    ) as Record<PartName, HTMLElement | null>;
    const measure = () => {
      const base = box.getBoundingClientRect();
      const next: FillParts = {};
      for (const name of names) {
        const el = els[name];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        next[name] = {
          el,
          box: {
            left: r.left - base.left,
            top: r.top - base.top,
            width: r.width,
            height: r.height,
          },
        };
      }
      setParts((prev) =>
        names.every((n) => prev[n]?.el === next[n]?.el && sameBox(prev[n]?.box, next[n]?.box))
          ? prev
          : next,
      );
    };
    measure();
    // Below 1024 Download PNG sticks to the foot of the view, so its place
    // in the slot moves as the page scrolls.
    const options = { capture: true, passive: true } as const;
    document.addEventListener("scroll", measure, options);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(box);
    for (const el of Object.values(els)) if (el) observer?.observe(el);
    return () => {
      document.removeEventListener("scroll", measure, options);
      observer?.disconnect();
    };
  }, [boxRef, form]);
  return parts;
}

const HEX_RE = /^#?([0-9a-fA-F]{6})$/;

/** A color's editor, as the app's color control draws it: the picker, the
 * value as hex, and the brand's colors, with Clear to go back to the
 * page's own. It opens on the color the page shows. Enter keeps the color
 * and closes; Escape puts back the one it opened on. */
function ColorEditor({
  picking,
  value,
  palette,
  onChange,
  onClose,
}: {
  picking: Picking;
  value: string | undefined;
  palette: BrandColor[];
  onChange(hex: string | undefined): void;
  onClose(): void;
}) {
  const label = COLOR_LABEL[picking.key];
  const [draft, setDraft] = useState(value ?? "");
  useEffect(() => setDraft(value ?? ""), [value]);
  // A press outside moves focus where it lands; a key hands it back to the
  // part the editor opened from.
  const leftByPointer = useRef(false);
  const hexRef = useRef<HTMLInputElement>(null);
  const commit = () => {
    const match = HEX_RE.exec(draft.trim());
    if (match) onChange(`#${match[1].toUpperCase()}`);
    else setDraft(value ?? "");
  };
  const shown = value ?? picking.shown;
  return (
    <Popover.Portal>
      <Popover.Content
        className="sp-color-pop sp-pageedit__pop"
        side="bottom"
        align="start"
        sideOffset={8}
        collisionPadding={16}
        aria-label={label}
        onEscapeKeyDown={() => onChange(picking.openedOn)}
        onPointerDownOutside={() => {
          // The press closes the editor before the hex field's blur can
          // keep what was typed there, so it is kept here.
          commit();
          leftByPointer.current = true;
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          // The part was in view when it was pressed, and the page's own
          // control is the whole page: scrolling to show it would move the
          // page away from the color just chosen.
          if (!leftByPointer.current && picking.opener.isConnected) {
            picking.opener.focus({ preventScroll: true });
          }
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.target instanceof HTMLButtonElement) return;
          e.preventDefault();
          commit();
          onClose();
        }}
      >
        <div className="sp-pageedit__pophead">
          <span className="t-label-s">{label}</span>
          {value && (
            <Button
              kind="ghost"
              size="sm"
              onClick={() => {
                onChange(undefined);
                // Clear goes once pressed, so focus stays in the editor.
                hexRef.current?.focus();
              }}
              aria-label={`Clear ${label.charAt(0).toLowerCase()}${label.slice(1)}`}
            >
              Clear
            </Button>
          )}
        </div>
        <HexColorPicker color={shown} onChange={(hex) => onChange(hex.toUpperCase())} />
        <div className="sp-color-pop__row">
          <span className="sp-color-pop__chip" aria-hidden style={{ background: shown }} />
          <Input
            ref={hexRef}
            size="sm"
            value={draft}
            placeholder={picking.shown ?? "#RRGGBB"}
            spellCheck={false}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            className="t-caption-m tabular-nums sp-pageedit__hex"
            aria-label={`${label} hex value`}
          />
        </div>
        {palette.length > 0 && (
          <div className="sp-pageedit__brand" role="group" aria-label="Brand colors">
            {palette.map((c) => {
              const selected = (value ?? "").toUpperCase() === c.hex.toUpperCase();
              return (
                <button
                  key={c.key}
                  type="button"
                  className="sp-swatch"
                  aria-label={`Use brand color ${c.name}`}
                  aria-pressed={selected}
                  data-selected={selected ? "true" : undefined}
                  style={{ background: c.hex }}
                  onClick={() => onChange(c.hex.toUpperCase())}
                />
              );
            })}
          </div>
        )}
      </Popover.Content>
    </Popover.Portal>
  );
}
