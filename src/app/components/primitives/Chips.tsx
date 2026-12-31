import React from "react";
import { CloseIcon, GridIcon } from "@/app/components/icons";
import { platformById, type PlatformId } from "@/lib/templates/platforms";
import { cx, type DemoStateAttr, type IconComponent } from "./cx";

type ButtonAttrs = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  "data-demo-state"?: DemoStateAttr;
};

export interface ChipProps extends ButtonAttrs {
  /** Chosen: state/selected under text/primary. Pass it, true or false, on a chip that
   * toggles, and it sets aria-pressed. Leave it off a chip that only acts
   * (a suggestion). */
  selected?: boolean;
  /** A leading icon, drawn at 16. */
  icon?: IconComponent;
  /** How many things the option holds, after the label in Label/Eyebrow on
   * text/secondary. */
  count?: React.ReactNode;
}

/** Chip (Figma 7:265): a 28 chip at radius/chip on action/neutral with a
 * border/strong hairline, the label in Label/M, for a suggestion or one
 * option in a set of choices. Selected takes state/selected (CJ,
 * 2026-11-25). The file's chip with a remove button is DetailTag, which
 * holds two controls and so cannot be one button. */
export const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(function Chip(
  { selected, icon: Icon, count, className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={selected}
      className={cx("ui-reset ui-fill ui-ring ui-chip", className)}
      data-selected={selected || undefined}
      {...rest}
    >
      {Icon && <Icon size={16} className="ui-icon" aria-hidden />}
      <span className="t-label-m">{children}</span>
      {count !== undefined && <span className="t-label-eyebrow ui-chip__count">{count}</span>}
    </button>
  );
});

/** Platform logo (Figma 53:73): the platform's mark at 20 in currentColor;
 * All is the layout grid. The marks are the code's own (platformIcons). */
export function PlatformLogo({
  platform,
  size = 20,
  className,
}: {
  platform: PlatformId | "all";
  size?: number;
  className?: string;
}) {
  if (platform === "all") {
    return <GridIcon size={size} className={cx("ui-icon", className)} aria-hidden />;
  }
  const { Icon } = platformById(platform);
  return <Icon width={size} height={size} className={cx("ui-icon", className)} aria-hidden />;
}

export interface PlatformChipProps extends ButtonAttrs {
  platform: PlatformId | "all";
  /** Selected takes state/selected under text/primary (CJ, 2026-11-25). */
  selected?: boolean;
}

/** Platform chip (Figma 53:96): 32 tall at radius/sm, hugging its label,
 * on action/neutral with its hairline edge (it keeps its container, CJ,
 * 2026-11-26), with the platform's mark at 16 and no tile (CJ, 2026-11-25).
 * No chevron: a chip opens no menu (CJ, 2026-11-26). The caller gives it
 * its role (radio in a filter group) and its aria state. */
export const PlatformChip = React.forwardRef<HTMLButtonElement, PlatformChipProps>(
  function PlatformChip(
    { platform, selected = false, className, children, type = "button", ...rest },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        className={cx("ui-reset ui-fill ui-ring ui-platform-chip", className)}
        data-selected={selected || undefined}
        {...rest}
      >
        <PlatformLogo platform={platform} size={16} />
        <span className="t-label-s">{children}</span>
      </button>
    );
  },
);

export type TagKind = "default" | "overlay" | "outline";

export interface TagProps extends ButtonAttrs {
  /** Default labels a thing (a logo's surface, a type style's role).
   * Overlay sits on a colour or an image. Outline is the quiet one. */
  kind?: TagKind;
  /** A leading icon, drawn at 16. */
  icon?: IconComponent;
}

/** Tag (Figma 16:174): a 24 pill in Label/XS caps. A tag is text, not a
 * control. With onClick it is a button (a field the template still needs,
 * in Outline with a plus), which hovers and takes the ring. */
export const Tag = React.forwardRef<HTMLButtonElement, TagProps>(function Tag(
  { kind = "default", icon: Icon, className, children, type = "button", ...rest },
  ref,
) {
  const content = (
    <>
      {Icon && <Icon size={16} className="ui-icon" aria-hidden />}
      <span className="t-label-xs-caps">{children}</span>
    </>
  );
  if (!rest.onClick) {
    // A text tag is a span: it keeps what describes it, not a button's props.
    return (
      <span
        className={cx("ui-tag", className)}
        data-kind={kind}
        id={rest.id}
        title={rest.title}
        style={rest.style}
        role={rest.role}
        aria-hidden={rest["aria-hidden"]}
        aria-label={rest["aria-label"]}
      >
        {content}
      </span>
    );
  }
  return (
    <button
      ref={ref}
      type={type}
      className={cx("ui-reset ui-fill ui-ring ui-tag", className)}
      data-kind={kind}
      {...rest}
    >
      {content}
    </button>
  );
});

export interface DetailTagProps {
  /** Editable is in the composer, with its remove button; Sent is how it
   * reads inside a sent message. */
  state?: "editable" | "sent";
  children: React.ReactNode;
  /** A leading icon, drawn at 16. */
  icon?: IconComponent;
  onRemove?(): void;
  /** The remove button's name, e.g. "Remove socialpaint.ai/careers". */
  removeLabel?: string;
  /** Editable only: the value becomes a button that edits the detail
   * (Generate, PHASE-5 section 9 D4). */
  onEdit?(event: React.MouseEvent<HTMLButtonElement>): void;
  /** The value button's name, e.g. "Edit Link: socialpaint.ai/careers". */
  editLabel?: string;
  className?: string;
  "data-demo-state"?: DemoStateAttr;
}

/** A detail on a message. Editable, in the composer, it is the file's Chip
 * with its remove button (2212:187): the chip's look around two controls,
 * the value (a button when it can be edited) and the remove button, whose
 * 16 glyph has a 24 hit area. Sent, inside a message, it is a Default Tag
 * (2212:143). */
export function DetailTag({
  state = "editable",
  children,
  icon: Icon,
  onRemove,
  removeLabel = "Remove",
  onEdit,
  editLabel,
  className,
  "data-demo-state": demoState,
}: DetailTagProps) {
  if (state === "sent") {
    return (
      <span className={cx("ui-tag ui-detail-tag", className)} data-kind="default" data-state="sent">
        {Icon && <Icon size={16} className="ui-icon" aria-hidden />}
        <span className="t-label-s">{children}</span>
      </span>
    );
  }
  return (
    <span
      className={cx("ui-fill ui-chip ui-detail-tag", className)}
      data-state="editable"
      data-demo-state={demoState}
    >
      {Icon && <Icon size={16} className="ui-icon" aria-hidden />}
      {onEdit ? (
        <button
          type="button"
          aria-label={editLabel}
          onClick={onEdit}
          className="ui-reset ui-ring ui-detail-tag__value t-label-s"
        >
          {children}
        </button>
      ) : (
        <span className="ui-detail-tag__value t-label-s">{children}</span>
      )}
      <button
        type="button"
        aria-label={removeLabel}
        onClick={onRemove}
        className="ui-reset ui-ring ui-detail-tag__remove"
      >
        <CloseIcon size={16} className="ui-icon" aria-hidden />
      </button>
    </span>
  );
}

export type BadgeTone =
  | "positive"
  | "active"
  | "neutral"
  | "error"
  | "warning"
  | "outline"
  | "blue"
  | "purple"
  | "pink"
  | "warm";

export interface BadgeProps {
  /** Positive for connected integrations, Active for live links, Neutral
   * for everything else that names a state, Error (the file's Danger) and
   * Warning for a problem, Outline for a quiet one. The file's Inverse
   * stays Figma only. Blue, Purple, Pink and Warm stand for a chart series. */
  tone: BadgeTone;
  /** A leading icon, drawn at 16. */
  icon?: IconComponent;
  children: React.ReactNode;
  className?: string;
}

/** Badge (Figma 7:280): a 20 pill in Label/XS caps naming a state. Text, not
 * a control. */
export function Badge({ tone, icon: Icon, children, className }: BadgeProps) {
  return (
    <span className={cx("ui-badge", className)} data-tone={tone}>
      {Icon && <Icon size={16} className="ui-icon" aria-hidden />}
      <span className="t-label-xs-caps">{children}</span>
    </span>
  );
}

export interface ColorDotProps {
  /** The colour shown: content, so a CSS colour rather than a token. */
  color: string;
  /** 12 in a row of colours, 24 where it is the thing chosen. */
  size?: 12 | 24;
  /** Chosen: a text/primary ring outside the dot. */
  selected?: boolean;
  /** The colour's name, for assistive tech. Without one the dot is hidden
   * from it, as a mark beside text that names the colour. */
  label?: string;
  className?: string;
}

/** Color dot (Figma 16:196): a circle of a content colour with a 1px
 * border/control ring inside, so a dark and a light colour both show on
 * every surface in both themes. Text, not a control: a picker wraps it in
 * its own button. */
export function ColorDot({ color, size = 12, selected, label, className }: ColorDotProps) {
  return (
    <span
      className={cx("ui-color-dot", className)}
      data-size={size}
      data-selected={selected || undefined}
      style={{ "--_dot": color } as React.CSSProperties}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
