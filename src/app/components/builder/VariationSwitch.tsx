import React from "react";
import { PlusIcon, StarIcon, TrashIcon } from "@/app/components/icons";
import type { TemplateVariant } from "@/lib/types";
import { Button, ColorDot, IconButton, RowMenu } from "../primitives";
import { useRovingSelect } from "../primitives/roving";

/** Variation switcher (23:482), top center of the stage: a Variation item
 * for each variation, numbered and never named (D27), each with its Color
 * dot, then Add. The selected variation's menu holds Make default and
 * Delete. A template with one variation shows Add a variation alone. */
export function VariationSwitch({
  variants,
  selectedId,
  colorOf,
  onSelect,
  onAdd,
  onRemove,
  onSetDefault,
}: {
  variants: TemplateVariant[];
  selectedId: string | undefined;
  /** The variation's canvas colour, for its dot. */
  colorOf(variant: TemplateVariant): string;
  onSelect(id: string): void;
  onAdd(): void;
  onRemove(id: string): void;
  onSetDefault(id: string): void;
}) {
  const selectedIndex = Math.max(
    0,
    variants.findIndex((v) => v.id === selectedId),
  );
  const { itemProps } = useRovingSelect(variants, selectedIndex, (v) => onSelect(v.id));

  if (variants.length < 2) {
    return (
      <div className="sp-stage-bar sp-stage-looks">
        <Button kind="ghost" size="sm" icon={PlusIcon} onClick={onAdd}>
          Add a variation
        </Button>
      </div>
    );
  }

  const selected = variants[selectedIndex];
  const number = selectedIndex + 1;

  return (
    <div className="sp-stage-bar sp-stage-looks">
      <div role="radiogroup" aria-label="Variation" className="sp-stage-bar__items">
        {variants.map((v, i) => (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={i === selectedIndex}
            className="ui-reset ui-ring sp-stage-item"
            data-selected={i === selectedIndex || undefined}
            onClick={() => onSelect(v.id)}
            {...itemProps(i)}
          >
            <ColorDot color={colorOf(v)} size={12} />
            <span className="t-body-m sp-stage-item__name">Variation {i + 1}</span>
          </button>
        ))}
      </div>
      <IconButton
        variant="ghost"
        size="compact"
        icon={PlusIcon}
        label="Add a variation"
        onClick={onAdd}
      />
      <RowMenu
        label={`More actions for Variation ${number}`}
        groups={[
          {
            items: [
              {
                label: "Make default",
                icon: StarIcon,
                disabled: Boolean(selected.isDefault),
                onSelect: () => onSetDefault(selected.id),
              },
            ],
          },
          {
            items: [
              {
                label: "Delete",
                icon: TrashIcon,
                destructive: true,
                onSelect: () => onRemove(selected.id),
              },
            ],
          },
        ]}
      />
    </div>
  );
}
