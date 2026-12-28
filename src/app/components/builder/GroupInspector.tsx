import React, { useState } from "react";
import {
  ChevronDownIcon,
  ColumnsIcon,
  GapHorizontalIcon,
  GapVerticalIcon,
  GroupIcon,
  PaddingBottomIcon,
  PaddingHorizontalIcon,
  PaddingLeftIcon,
  PaddingRightIcon,
  PaddingSidesIcon,
  PaddingTopIcon,
  PaddingVerticalIcon,
  RowsIcon,
  TrashIcon,
  UngroupIcon,
  WrapIcon,
  type IconComponent,
} from "@/app/components/icons";
import type { GroupPadding, LayoutGroup } from "@/lib/types";
import { isFreeGroup } from "@/lib/types";
import { fixedMainOf, lineGapOf, type GroupRect } from "@/lib/render/layout";
import {
  alignmentCellOf,
  alignmentPatch,
  canFill,
  flowOf,
  frameOf,
  NO_PADDING,
  paddingPatch,
  setSizing,
  sizingOf,
  wrapPatch,
  type Axis,
  type Flow,
  type Sizing,
} from "@/lib/templates/stackSizing";
import { IconButton, Menu, MenuItem } from "../primitives";
import { AlignmentGrid } from "./AlignmentGrid";
import { InspectorHeader } from "./InspectorHeader";
import {
  InspectorSection,
  NumericField,
  PropertyRow,
  SegmentedIconGroup,
  SwitchRow,
} from "./InspectorControls";

interface GroupInspectorProps {
  group: LayoutGroup;
  /** Every group's frame as the layout drew it. A change holds the frame
   * where it was drawn, so nothing moves at the moment of choosing. */
  rects: ReadonlyMap<string, GroupRect>;
  /** The stack this group sits in, if any: it places this one, and Fill
   * fills it. */
  parent?: LayoutGroup;
  onChange(patch: Partial<LayoutGroup>, stream?: boolean): void;
  /** A change that reaches other groups too, as one step: Fill writes the
   * parent. `key` joins a scrub's changes into one. */
  onGroupsChange(update: (groups: LayoutGroup[]) => LayoutGroup[], key?: string): void;
  /** Freeform, Vertical or Horizontal. The builder turns a plain group into
   * a stack (asking first when that would move something) and back. */
  onFlowChange(flow: Flow): void;
  onUngroup(): void;
  onDelete(): void;
}

const glyph = (Icon: IconComponent) => <Icon size={16} strokeWidth={1.5} aria-hidden />;

/** Inspector panel for a selected group, with Figma's auto layout controls
 * (docs/design/auto-layout/PANEL.md).
 *
 * A PLAIN group (Freeform) is a bounding box over children that keep their
 * own positions: its panel is the name, where it sits, and the Flow that
 * turns it into a stack.
 *
 * A STACK sizes each side Fixed, Hug or Fill, lines its children up from the
 * alignment grid's cell, and takes a gap, padding, Wrap and Clip content. Its
 * X and Y are the frame's top left corner, as in Figma. The cell is also the
 * point that holds still as content grows, which keeps a centred stack in
 * the middle of the canvas. */
export function GroupInspector({
  group,
  rects,
  parent,
  onChange,
  onGroupsChange,
  onFlowChange,
  onUngroup,
  onDelete,
}: GroupInspectorProps) {
  const free = isFreeGroup(group);
  const vertical = group.direction === "vertical";
  const drawn = rects.get(group.id);
  const frame = free ? drawn : frameOf(group, rects);
  const padding = group.padding ?? NO_PADDING;
  const [eachSide, setEachSide] = useState(
    padding.left !== padding.right || padding.top !== padding.bottom,
  );
  const setPadding = (sides: Partial<GroupPadding>) =>
    onChange(paddingPatch({ ...padding, ...sides }));
  const cell = alignmentCellOf(group);

  return (
    <div className="sp-insp">
      <InspectorHeader
        key={group.id}
        icon={free ? GroupIcon : vertical ? RowsIcon : ColumnsIcon}
        name={group.name}
        kind={free ? "Group" : vertical ? "Stack, top to bottom" : "Stack, side by side"}
        onRename={(name) => onChange({ name: name.trim() || "Group" })}
        actions={[
          { items: [{ label: "Ungroup", icon: UngroupIcon, onSelect: onUngroup }] },
          {
            items: [
              { label: "Delete group", icon: TrashIcon, destructive: true, onSelect: onDelete },
            ],
          },
        ]}
      />
      <div className="sp-insp-panel">
        <InspectorSection id="group-position" title="Position">
          {free ? (
            <p className="t-body-s sp-insp-note">
              {drawn
                ? `X ${Math.round(drawn.x)}, Y ${Math.round(drawn.y)}, ${Math.round(
                    drawn.width,
                  )} × ${Math.round(drawn.height)}, from what it holds.`
                : "From what it holds."}
            </p>
          ) : (
            <PropertyRow>
              {(["x", "y"] as const).map((k) => (
                <NumericField
                  key={k}
                  label={k.toUpperCase()}
                  ariaLabel={`${k.toUpperCase()} position`}
                  value={frame ? Math.round(frame[k]) : undefined}
                  // A stack inside a stack goes where its parent puts it.
                  disabled={parent !== undefined || !frame}
                  onCommit={(v) => {
                    if (v !== undefined && frame) onChange({ [k]: group[k] + (v - frame[k]) });
                  }}
                />
              ))}
            </PropertyRow>
          )}
        </InspectorSection>

        <InspectorSection id="group-auto-layout" title="Auto layout">
          <PropertyRow label="Flow">
            <SegmentedIconGroup
              ariaLabel="Flow"
              value={flowOf(group)}
              options={[
                // A stack inside a stack stays a stack: its parent places it,
                // and a plain group has no place in a stack.
                {
                  key: "free",
                  Icon: GroupIcon,
                  title: "Freeform",
                  disabled: !free && parent !== undefined && !isFreeGroup(parent),
                },
                { key: "vertical", Icon: RowsIcon, title: "Vertical" },
                { key: "horizontal", Icon: ColumnsIcon, title: "Horizontal" },
              ]}
              onSelect={(next) => {
                if (next !== flowOf(group)) onFlowChange(next);
              }}
            />
            {!free && (
              <IconButton
                variant="ghost"
                size="compact"
                icon={WrapIcon}
                label="Wrap"
                title="Wrap"
                aria-pressed={Boolean(group.wrap)}
                selected={Boolean(group.wrap)}
                onClick={() => onChange(wrapPatch(group, !group.wrap, rects))}
              />
            )}
          </PropertyRow>

          {!free && (
            <>
              <PropertyRow label="Resizing">
                {(["width", "height"] as const).map((axis) => (
                  <SizeControl
                    key={axis}
                    axis={axis}
                    group={group}
                    parent={parent}
                    frame={frame}
                    onChoose={(to) =>
                      onGroupsChange(
                        (groups) => setSizing(groups, group.id, axis, to, rects),
                        `size:${group.id}:${axis}`,
                      )
                    }
                  />
                ))}
              </PropertyRow>

              <div className="sp-insp-pair">
                <PropertyRow label="Alignment">
                  <AlignmentGrid
                    row={cell.row}
                    col={cell.col}
                    direction={group.direction}
                    onSelect={(row, col) => onChange(alignmentPatch(group, row, col, rects))}
                  />
                </PropertyRow>
                <PropertyRow label="Gap">
                  <div className="sp-insp-fields">
                    <NumericField
                      icon={glyph(vertical ? GapVerticalIcon : GapHorizontalIcon)}
                      ariaLabel="Gap between items"
                      value={group.gap}
                      onCommit={(v) => onChange({ gap: v ?? group.gap })}
                    />
                    {group.wrap && (
                      <NumericField
                        icon={glyph(vertical ? GapHorizontalIcon : GapVerticalIcon)}
                        ariaLabel="Gap between lines"
                        value={lineGapOf(group)}
                        onCommit={(v) => onChange({ lineGap: v })}
                      />
                    )}
                  </div>
                </PropertyRow>
              </div>

              <PropertyRow label="Padding">
                <div className="sp-insp-padding">
                  {eachSide ? (
                    <>
                      <SideField
                        icon={PaddingLeftIcon}
                        name="Left padding"
                        value={padding.left}
                        onCommit={(v) => setPadding({ left: v })}
                      />
                      <SideField
                        icon={PaddingRightIcon}
                        name="Right padding"
                        value={padding.right}
                        onCommit={(v) => setPadding({ right: v })}
                      />
                    </>
                  ) : (
                    <>
                      <NumericField
                        icon={glyph(PaddingHorizontalIcon)}
                        ariaLabel="Horizontal padding"
                        min={0}
                        value={padding.left}
                        mixed={padding.left !== padding.right}
                        onCommit={(v) => setPadding({ left: v ?? 0, right: v ?? 0 })}
                      />
                      <NumericField
                        icon={glyph(PaddingVerticalIcon)}
                        ariaLabel="Vertical padding"
                        min={0}
                        value={padding.top}
                        mixed={padding.top !== padding.bottom}
                        onCommit={(v) => setPadding({ top: v ?? 0, bottom: v ?? 0 })}
                      />
                    </>
                  )}
                  <IconButton
                    variant="ghost"
                    size="compact"
                    icon={PaddingSidesIcon}
                    label="Padding on each side"
                    title="Padding on each side"
                    aria-pressed={eachSide}
                    selected={eachSide}
                    onClick={() => setEachSide((on) => !on)}
                  />
                  {eachSide && (
                    <>
                      <SideField
                        icon={PaddingTopIcon}
                        name="Top padding"
                        value={padding.top}
                        onCommit={(v) => setPadding({ top: v })}
                      />
                      <SideField
                        icon={PaddingBottomIcon}
                        name="Bottom padding"
                        value={padding.bottom}
                        onCommit={(v) => setPadding({ bottom: v })}
                      />
                    </>
                  )}
                </div>
              </PropertyRow>

              <SwitchRow
                label="Clip content"
                checked={Boolean(group.clip)}
                onChange={(next) => onChange({ clip: next || undefined })}
              />
            </>
          )}
        </InspectorSection>

        {((!free && !group.wrap) || drawn?.overflows) && (
          <InspectorSection id="group-overflow" title="Overflow">
            {!free && !group.wrap && (
              <SwitchRow
                label={
                  fixedMainOf(group) === undefined
                    ? "Shrink text to fit the canvas"
                    : "Shrink text to fit the frame"
                }
                checked={Boolean(group.shrinkToFit)}
                onChange={(next) => onChange({ shrinkToFit: next || undefined })}
              />
            )}
            {drawn?.overflows && (
              <p className="t-body-s sp-insp-note">
                This {free ? "group" : "stack"} runs past the canvas.
              </p>
            )}
          </InspectorSection>
        )}
      </div>
    </div>
  );
}

/** One side's padding, when each side has its own. */
function SideField({
  icon,
  name,
  value,
  onCommit,
}: {
  icon: IconComponent;
  name: string;
  value: number;
  onCommit(next: number): void;
}) {
  return (
    <NumericField
      icon={glyph(icon)}
      ariaLabel={name}
      min={0}
      value={value}
      onCommit={(v) => onCommit(v ?? 0)}
    />
  );
}

/** W or H: the frame's length as drawn, with Hug or Fill inside the field
 * when the side is set that way and nothing when it is Fixed, and a menu
 * of the three. Typing a length fixes the side at it, as in Figma. Fill is
 * offered only across the stack this one sits in. */
function SizeControl({
  axis,
  group,
  parent,
  frame,
  onChoose,
}: {
  axis: Axis;
  group: LayoutGroup;
  parent?: LayoutGroup;
  frame?: { width: number; height: number };
  onChoose(to: Sizing | number): void;
}) {
  const sizing = sizingOf(group, axis, parent);
  const width = axis === "width";
  const menuName = width ? "Horizontal resizing" : "Vertical resizing";
  const length = frame ? (width ? frame.width : frame.height) : undefined;
  return (
    <div className="sp-insp-size">
      <NumericField
        label={width ? "W" : "H"}
        ariaLabel={width ? "Width" : "Height"}
        min={1}
        value={length === undefined ? undefined : Math.round(length)}
        suffix={sizing === "hug" ? "Hug" : sizing === "fill" ? "Fill" : undefined}
        onCommit={(v) => {
          if (v !== undefined) onChoose(v);
        }}
      />
      <Menu
        aria-label={menuName}
        align="end"
        trigger={<IconButton variant="ghost" size="xs" icon={ChevronDownIcon} label={menuName} />}
      >
        <MenuItem selected={sizing === "fixed"} onSelect={() => onChoose("fixed")}>
          {width ? "Fixed width" : "Fixed height"}
        </MenuItem>
        <MenuItem selected={sizing === "hug"} onSelect={() => onChoose("hug")}>
          Hug contents
        </MenuItem>
        {canFill(axis, parent) && (
          <MenuItem selected={sizing === "fill"} onSelect={() => onChoose("fill")}>
            Fill container
          </MenuItem>
        )}
      </Menu>
    </div>
  );
}
