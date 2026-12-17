import React, { useEffect, useRef, useState } from "react";
import type { TemplateField } from "@/lib/types";
import { joinedEntries } from "@/lib/templates/joinedLine";
import { lineName, withEntryFields } from "@/lib/templates/entryFields";
import { CONFIRM_MS, Chip, Field, TextArea } from "../primitives";

interface CaptionEditorProps {
  value: string;
  fields: TemplateField[];
  onChange(value: string): void;
}

/** The caption your team gets beside the finished graphic (Publish,
 * 326:1233): the text, then a chip for each field your team fills in,
 * which puts that field's tag where the cursor is. Fixed elements and
 * images have no value to merge, so they get no chip. */
export function CaptionEditor({ value, fields, onChange }: CaptionEditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const insertTag = (fieldKey: string) => {
    const el = ref.current;
    const tag = `{${fieldKey}}`;
    if (!el) {
      onChange(value + tag);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + tag + value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + tag.length, start + tag.length);
    });
  };

  // A joined line offers its whole line and then each entry on its own.
  const taggable = fields
    .filter((f) => f.type !== "image" && !f.static)
    .flatMap((f) => (joinedEntries(f) ? [f, ...withEntryFields([f])] : [f]));

  // The caption's copy button (Publish template, 6072:3977): the check holds
  // for CONFIRM_MS, and a denied write claims nothing.
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return;
    }
    setCopied(true);
    window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(false), CONFIRM_MS);
  };

  return (
    <div className="sp-caption-editor">
      <Field label="Caption">
        <TextArea
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Join us in congratulating {name}"
          copy={
            value.trim() ? { label: "Copy caption", onCopy: () => void copy(), copied } : undefined
          }
        />
      </Field>
      {taggable.length > 0 && (
        <div className="sp-caption-editor__tags" role="group" aria-label="Insert a field">
          {taggable.map((f) => (
            <Chip
              key={f.id}
              aria-label={`Insert ${lineName(f)}`}
              onClick={() => insertTag(f.fieldKey)}
            >
              {lineName(f)}
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
}
