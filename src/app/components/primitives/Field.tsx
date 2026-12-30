import React, { useId } from "react";
import { CheckIcon, CopyIcon } from "@/app/components/icons";
import { cx, type DemoStateAttr, type IconComponent } from "./cx";
import { IconButton } from "./IconButton";

/** Default is 40 in the app and 30 in the template editor (`size/control`,
 * J55); Compact is 30 in the editor rails; Touch is 44 on phones and
 * tablets, with the value at 16 so iOS never zooms. */
export type FieldDensity = "default" | "compact" | "touch";

/** The value's text style at each density, for a field's text outside an
 * input (a select's value): Body/M, Compact/Value or Touch/Value. */
export const fieldTextClass = (density: FieldDensity): string =>
  density === "compact" ? "t-compact-value" : density === "touch" ? "t-touch-value" : "t-body-m";

export interface InputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "size" | "prefix"
> {
  density?: FieldDensity;
  /** A leading icon, drawn at 16 on text/secondary. */
  icon?: IconComponent;
  /** Text before the value: a rail's axis letter (X, Y, W, H). */
  prefix?: string;
  /** Text after the value: its unit (px, %). */
  suffix?: string;
  "data-demo-state"?: DemoStateAttr;
}

/** Input (Figma 6:474): filled with field/fill and no border at rest,
 * field/fill-hover on hover, a 1px focus/ring edge while focused and a 1px
 * feedback/error edge while invalid. With an icon, a prefix or a suffix the
 * input sits in a box that carries those states; `className` and the demo
 * state go to the box, and everything else to the input.
 *
 * The input takes no text style class. The classes trim to cap height, and
 * Chromium applies the trim to an input's inner box and clips accents and
 * descenders. primitives.css sets the density's style from its variables
 * instead. */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    density = "default",
    icon: Icon,
    prefix,
    suffix,
    className,
    type = "text",
    "data-demo-state": demoState,
    ...rest
  },
  ref,
) {
  if (!Icon && !prefix && !suffix) {
    return (
      <input
        ref={ref}
        type={type}
        className={cx("ui-reset ui-fill ui-ring ui-input", className)}
        data-density={density}
        data-demo-state={demoState}
        {...rest}
      />
    );
  }
  // The box is a label, so a click on the icon, the affixes or the padding
  // lands in the input. The affixes are hidden from the input's name: the
  // Field's label names it.
  return (
    <label
      className={cx("ui-fill ui-ring ui-input ui-input--box", className)}
      data-density={density}
      data-demo-state={demoState}
    >
      {Icon && <Icon size={16} className="ui-icon ui-input__icon" aria-hidden />}
      {prefix && (
        <span className="ui-input__affix" aria-hidden>
          {prefix}
        </span>
      )}
      <input ref={ref} type={type} className="ui-reset ui-input__control" {...rest} />
      {suffix && (
        <span className="ui-input__affix" aria-hidden>
          {suffix}
        </span>
      )}
    </label>
  );
});

export interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  "data-demo-state"?: DemoStateAttr;
  /** A generated caption's copy button (judgement call 10): a Small Ghost
   * Icon Button 6 in from the box's bottom right, its glyph swapping to the
   * drawn check while `copied`. */
  copy?: { label: string; onCopy(): void; copied?: boolean };
}

/** Text area (Figma 6:526): 96 tall with 12 around the text, growing
 * with what is typed, and the Input's fill and states. Like the Input it takes no
 * text style class: a trim would move the value and leave the placeholder
 * where it was. primitives.css sets Body/M. */
export const TextArea = React.forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { className, copy, ...rest },
  ref,
) {
  const area = (
    <textarea
      ref={ref}
      className={cx("ui-reset ui-fill ui-ring ui-input", className)}
      data-size="multiline"
      data-copy={copy ? "" : undefined}
      {...rest}
    />
  );
  if (!copy) return area;
  return (
    <span className="ui-textarea-copy">
      {area}
      <IconButton
        variant="ghost"
        size="sm"
        icon={copy.copied ? CheckIcon : CopyIcon}
        label={copy.label}
        className="ui-textarea-copy__button"
        onClick={copy.onCopy}
      />
    </span>
  );
});

type ControlProps = {
  id?: string;
  "aria-invalid"?: React.AriaAttributes["aria-invalid"];
  "aria-describedby"?: string;
};

export interface FieldAction {
  /** The action's text ("Copy", then "Copied" for a moment). */
  label: string;
  onClick(): void;
}

export interface FieldProps {
  /** The visible label, tied to the control with htmlFor. */
  label: React.ReactNode;
  /** The message under the control while the value is invalid, too long or
   * a required value is missing. Fields have no hint or helper text
   * (RULES section 9): the component's help text property stays off. */
  error?: string | null;
  /** Edited: the value differs from when the panel opened (a dot on
   * editor/selection and the word, after the label). */
  edited?: boolean;
  /** Optional: right-aligned on the label row, on a field that can stay
   * empty. */
  optional?: boolean;
  /** A text action at the far right of the label row (Copy on a caption). */
  action?: FieldAction;
  /** One control: an Input, TextArea, Select or Upload. */
  children: React.ReactElement<ControlProps>;
  className?: string;
  /** Default: Label/S on text/primary. Compact (the editor's rails):
   *  Compact/Field label on text/field-label. Touch: Label/M (8:62). */
  density?: FieldDensity;
}

const FIELD_LABEL_CLASS: Record<FieldDensity, string> = {
  default: "t-label-s",
  compact: "t-compact-field-label",
  touch: "t-label-m",
};

/** Field (Figma 4015:628): a label row in Label/S (Compact/Field label in
 * the editor, Label/M on touch), 6 over one control, and
 * the error 6 under it when there is one. The label row carries markers,
 * never hint text: Edited after the label, Optional and an action at the
 * right. The control gets aria-invalid, which draws its error edge, and its
 * aria-describedby points at the message. */
export function Field({
  label,
  error,
  edited = false,
  optional = false,
  action,
  children,
  className,
  density = "default",
}: FieldProps) {
  const fallbackId = useId();
  const errorId = useId();
  const controlId = children.props.id ?? fallbackId;
  const describedBy =
    [children.props["aria-describedby"], error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;
  return (
    <div className={cx("ui-field", className)} data-density={density}>
      <div className="ui-field__row">
        <span className="ui-field__lead">
          <label htmlFor={controlId} className={cx(FIELD_LABEL_CLASS[density], "ui-field__label")}>
            {label}
          </label>
          {edited && (
            <span className="t-caption-m ui-field__marker ui-field__edited">
              <span className="ui-field__dot" aria-hidden />
              Edited
            </span>
          )}
        </span>
        {(optional || action) && (
          <span className="ui-field__end">
            {optional && <span className="t-caption-m ui-field__marker">Optional</span>}
            {action && (
              <button
                type="button"
                onClick={action.onClick}
                className="ui-reset ui-ring t-label-s ui-field__action"
              >
                {action.label}
              </button>
            )}
          </span>
        )}
      </div>
      {React.cloneElement(children, {
        id: controlId,
        "aria-invalid": error ? true : children.props["aria-invalid"],
        "aria-describedby": describedBy,
      })}
      {error && (
        <p id={errorId} className="t-caption-m ui-field__error">
          {error}
        </p>
      )}
    </div>
  );
}

/** On a submit that failed validation: moves focus to the first control in
 * the form marked aria-invalid, in document order, and brings its whole
 * field into view. Focus alone can stop short of the error under it: some
 * browsers follow only a text area's caret, and Firefox stays put while any
 * of the control shows. Returns whether there was one. */
export function focusFirstInvalid(form: HTMLFormElement): boolean {
  const first = form.querySelector<HTMLElement>('[aria-invalid="true"]');
  first?.focus();
  first?.closest(".ui-field")?.scrollIntoView({ block: "nearest" });
  return first !== null;
}
