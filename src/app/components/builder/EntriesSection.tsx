import React, { useEffect, useState } from "react";
import { MinusIcon, PlusIcon } from "@/app/components/icons";
import type { TemplateField } from "@/lib/types";
import { DEFAULT_JOINER, joinedEntries } from "@/lib/templates/joinedLine";
import { Button, IconButton, Input, Select } from "../primitives";
import { InspectorSection, PropertyGrid, PropertyRow, SwitchRow } from "./InspectorControls";
import {
  addEntriesPatch,
  addEntryPatch,
  removeEntriesPatch,
  removeEntryPatch,
  renameEntryPatch,
  setEntryPatch,
} from "./fieldOps";

/** What can join a line's entries. A joiner saved outside this list (an
 * import, a later option) shows as Custom and stays until another is
 * chosen. */
const JOINERS: Array<{ value: string; label: string }> = [
  { value: ", ", label: "Comma" },
  { value: " · ", label: "Middle dot" },
  { value: " | ", label: "Bar" },
  { value: " / ", label: "Slash" },
  { value: " ", label: "Space" },
];

/** The Form tab's Entries (joined lines, CJ 2026-12-16): a text field the
 * member fills as several entries, painted as one line. Add turns the
 * field into its first entry and adds a second; each entry has a name
 * (its form label, from which its merge tag follows), a placeholder and,
 * while the field is required, a Required of its own. Fewer than two
 * entries makes the field one value again. */
export function EntriesSection({
  field,
  allFields,
  onChange,
}: {
  field: TemplateField;
  allFields: TemplateField[];
  onChange(patch: Partial<TemplateField>, stream?: boolean): void;
}) {
  const entries = joinedEntries(field);
  const joiner = field.joiner ?? DEFAULT_JOINER;
  const joinerOptions = JOINERS.some((j) => j.value === joiner)
    ? JOINERS
    : [...JOINERS, { value: joiner, label: "Custom" }];

  return (
    <InspectorSection
      id="entries"
      title="Entries"
      headerExtra={
        entries ? (
          <IconButton
            variant="ghost"
            size="sm"
            icon={MinusIcon}
            label="Remove entries"
            onClick={() => onChange(removeEntriesPatch(field))}
          />
        ) : (
          <IconButton
            variant="ghost"
            size="sm"
            icon={PlusIcon}
            label="Add entries"
            onClick={() => onChange(addEntriesPatch(field, allFields))}
          />
        )
      }
    >
      {entries && (
        <>
          {entries.map((entry, i) => (
            <div key={i} className="sp-insp-entry" role="group" aria-label={`Entry ${i + 1}`}>
              <PropertyGrid columns="minmax(0, 1fr) minmax(0, 1fr) auto">
                <EntryNameRow
                  index={i}
                  name={entry.label}
                  onRename={(label) => onChange(renameEntryPatch(field, allFields, i, label))}
                />
                <PropertyRow label="Placeholder">
                  <Input
                    aria-label={`Entry ${i + 1} placeholder`}
                    value={entry.placeholder ?? ""}
                    onChange={(e) =>
                      onChange(setEntryPatch(field, i, { placeholder: e.target.value }), true)
                    }
                  />
                </PropertyRow>
                <IconButton
                  variant="ghost"
                  size="sm"
                  icon={MinusIcon}
                  label={`Remove ${entry.label}`}
                  onClick={() => onChange(removeEntryPatch(field, i))}
                />
              </PropertyGrid>
              {!field.optional && (
                <SwitchRow
                  label="Required"
                  checked={!entry.optional}
                  onChange={(next) => onChange(setEntryPatch(field, i, { optional: !next }))}
                />
              )}
            </div>
          ))}
          <Button
            kind="neutral"
            size="sm"
            icon={PlusIcon}
            onClick={() => onChange(addEntryPatch(field, allFields))}
          >
            Add entry
          </Button>
          <PropertyRow label="Joined with">
            <Select
              ariaLabel="Joined with"
              value={joiner}
              options={joinerOptions}
              onSelect={(v) => onChange({ joiner: v === DEFAULT_JOINER ? undefined : v })}
            />
          </PropertyRow>
        </>
      )}
    </InspectorSection>
  );
}

/** An entry's name, committed on Enter or when the field loses focus, as
 * the field's own name is: its merge tag follows the name, and a tag that
 * changed with every keystroke would retag the caption on each one. */
function EntryNameRow({
  index,
  name,
  onRename,
}: {
  index: number;
  name: string;
  onRename(next: string): void;
}) {
  const [text, setText] = useState(name);
  useEffect(() => setText(name), [name]);
  const keep = () => {
    const next = text.trim();
    if (next && next !== name) onRename(next);
    else setText(name);
  };
  return (
    <PropertyRow label={`Entry ${index + 1}`}>
      <Input
        aria-label={`Entry ${index + 1} name`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={keep}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") {
            e.preventDefault();
            keep();
          } else if (e.key === "Escape") {
            e.preventDefault();
            setText(name);
          }
        }}
      />
    </PropertyRow>
  );
}
