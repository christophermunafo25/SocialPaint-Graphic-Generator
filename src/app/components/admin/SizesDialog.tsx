import React, { useEffect, useMemo, useState } from "react";
import { PlusIcon } from "@/app/components/icons";
import type { TemplateSchema } from "@/lib/types";
import { stores } from "@/lib/stores";
import { familySizeLabels, memberFieldDiff, sameSize } from "@/lib/templates/families";
import { useRouter } from "../../router";
import { Badge, Button, Modal, Select } from "../primitives";

/** The size family of a template, oldest first: the template alone when it
 * has none. Read from the admin list, which already holds every status. */
export function familyOf(
  template: TemplateSchema,
  templates: readonly TemplateSchema[],
): TemplateSchema[] {
  if (!template.familyId) return [template];
  return templates
    .filter((t) => t.familyId === template.familyId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** What a member filling `from` would find different in `to`, one line each. */
export function diffLines(from: TemplateSchema, to: TemplateSchema): string[] {
  const diff = memberFieldDiff(from, to);
  return [
    ...diff.onlyInA.map((f) => `No ${f.label} field`),
    ...diff.onlyInB.map((f) => `${f.label} is only in this size`),
    ...diff.changed.map((c) =>
      c.reason === "type"
        ? `${c.field.label} is a different type`
        : `${c.field.label} has different options`,
    ),
  ];
}

/** A size the family already has. */
export const SIZE_TAKEN =
  "This family already has a template at this size. Pick another size, or remove that one from the family first.";

function familyErrorMessage(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e);
  return raw.includes("templates_family_size_key")
    ? SIZE_TAKEN
    : "Couldn't change this template's sizes. Try again.";
}

/** Sizes (size families, Phase 2): one dialog for a template's family. Each
 * size opens in the builder or leaves the family (never deleted); a new
 * size goes through Choose a size (Make another size); a template of a missing size that
 * belongs to no family can be linked in. */
export function SizesDialog({
  template,
  templates,
  onClose,
  onChanged,
  onMakeSize,
  returnFocus,
}: {
  /** The template the dialog opened from. */
  template: TemplateSchema;
  /** The workspace's templates, every status. */
  templates: readonly TemplateSchema[];
  onClose(): void;
  /** A link or a removal landed: reload the list. */
  onChanged(): void;
  /** Make another size of `template`: hands over to Choose a size. */
  onMakeSize(): void;
  returnFocus?: React.RefObject<HTMLElement | null>;
}) {
  const { navigate } = useRouter();
  const [writing, setWriting] = useState(false);
  /** The list a change was made against. The dialog stays busy until a
   * newer list arrives, so nothing is chosen from a stale family. */
  const [staleList, setStaleList] = useState<readonly TemplateSchema[] | null>(null);
  useEffect(() => {
    if (staleList && templates !== staleList) setStaleList(null);
  }, [templates, staleList]);
  const busy = writing || staleList !== null;
  const [error, setError] = useState<string | null>(null);

  const members = useMemo(() => familyOf(template, templates), [template, templates]);
  const labels = useMemo(() => familySizeLabels(members), [members]);
  const linkable = useMemo(
    () =>
      templates.filter(
        (t) => !t.familyId && t.id !== template.id && !members.some((m) => sameSize(m, t)),
      ),
    [templates, template.id, members],
  );
  const linkableLabels = useMemo(() => familySizeLabels(linkable), [linkable]);

  const change = async (write: () => Promise<void>) => {
    setWriting(true);
    setError(null);
    try {
      await write();
      setStaleList(templates);
      onChanged();
    } catch (e) {
      console.error("Changing sizes failed", e);
      setError(familyErrorMessage(e));
    } finally {
      setWriting(false);
    }
  };

  const link = (id: string) =>
    change(() =>
      template.familyId
        ? stores.templates.setFamily([id], template.familyId)
        : stores.templates.setFamily([template.id, id], crypto.randomUUID()),
    );
  const remove = (id: string) => change(() => stores.templates.setFamily([id], null));

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Sizes"
      titleStyle="card"
      className="sp-sizes"
      returnFocus={returnFocus}
    >
      <ul className="sp-sizes__rows">
        {members.map((m, i) => {
          const lines = m.id === template.id ? [] : diffLines(template, m);
          return (
            <li key={m.id} className="sp-sizes__row">
              <div className="sp-sizes__rowhead">
                <span className="sp-sizes__rowname">
                  <span className="t-label-m">{labels[i]}</span>
                  <Badge tone={m.status === "published" ? "positive" : "neutral"}>
                    {m.status === "published" ? "Published" : "Draft"}
                  </Badge>
                </span>
                <span className="sp-sizes__rowactions">
                  <Button
                    size="sm"
                    aria-label={`Open ${labels[i]}`}
                    onClick={() => navigate({ name: "builder", templateId: m.id })}
                  >
                    Open
                  </Button>
                  {/* Not on the row the dialog opened from: removing it would
                      leave this dialog showing that template alone, with
                      the rest of its family out of reach. */}
                  {members.length > 1 && m.id !== template.id && (
                    <Button
                      size="sm"
                      disabled={busy}
                      aria-label={`Remove ${labels[i]} from this template's sizes`}
                      onClick={() => void remove(m.id)}
                    >
                      Remove
                    </Button>
                  )}
                </span>
              </div>
              <span className="t-body-s sp-sizes__name">{m.name}</span>
              {lines.length > 0 && (
                <ul className="sp-sizes__diff">
                  {lines.map((line) => (
                    <li key={line} className="t-body-s">
                      {line}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      {error && (
        <p role="alert" className="t-caption-s sp-sizes__error">
          {error}
        </p>
      )}

      {linkable.length > 0 && (
        <section className="sp-sizes__section" aria-labelledby="sp-sizes-link">
          <h3 id="sp-sizes-link" className="t-label-m">
            Link a template
          </h3>
          <Select
            ariaLabel="Link a template"
            value={undefined}
            placeholder="Choose a template"
            disabled={busy}
            options={linkable.map((t, i) => ({
              value: t.id,
              label: `${t.name} · ${linkableLabels[i]}`,
            }))}
            onSelect={(id) => void link(id)}
          />
        </section>
      )}

      <Button kind="neutral" icon={PlusIcon} disabled={busy} onClick={onMakeSize}>
        Make another size
      </Button>
    </Modal>
  );
}
