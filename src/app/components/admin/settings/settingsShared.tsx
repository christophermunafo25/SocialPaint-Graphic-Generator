import React, { useId } from "react";
import { Switch } from "../../primitives";

/** Setting row (34:448): one setting, its label in Label/M on the left and
 * its control on the right, at least 60 tall with 12 above and below, over
 * a border/subtle hairline that the last row in its card drops. No
 * description under the label. The control gets the label's id, so a
 * control that takes aria-labelledby is named by the row. */
export function SettingRow({
  label,
  control,
}: {
  label: React.ReactNode;
  control: (labelId: string) => React.ReactNode;
}) {
  const labelId = useId();
  return (
    <div className="sp-st-setting">
      <span id={labelId} className="t-label-m sp-st-setting__label">
        {label}
      </span>
      <span className="sp-st-setting__control">{control(labelId)}</span>
    </div>
  );
}

/** A Setting row whose control is a Toggle: rules and preferences. */
export function SwitchRow({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange(next: boolean): void;
}) {
  return (
    <SettingRow
      label={label}
      control={() => (
        <Switch checked={checked} disabled={disabled} onChange={onChange} ariaLabel={label} />
      )}
    />
  );
}

/** The local backend's notice: a section that depends on the Supabase
 * backend says so, in one quiet line, instead of rendering a button that
 * fails (PHASE-7 §9 D11). */
export function DevBackendNotice({ children }: { children: React.ReactNode }) {
  return <p className="t-body-m sp-st-notice">{children}</p>;
}
