import {
  CircleIcon,
  ImageIcon,
  ListIcon,
  MinusIcon,
  ParagraphIcon,
  PillIcon,
  RectIcon,
  SmileIcon,
  StarIcon,
  StickerIcon,
  TextIcon,
  TriangleIcon,
} from "@/app/components/icons";
import type { IconComponent } from "@/app/components/icons";
import type { TemplateField } from "@/lib/types";

/** A rectangle this thin is a rule: the palette's Line lands 8 tall. */
const RULE_MAX_PX = 8;

/** The glyph an element wears in the Layers list and the inspector's header,
 * from the file's Layer Row icons (322:186): a T for text, lines for a
 * paragraph, a badge for a logo, a capsule for a plated pill, and a shape's
 * own outline. */
export function elementIcon(field: TemplateField, isLogo = false): IconComponent {
  switch (field.type) {
    case "text":
      return field.plateColor ? PillIcon : TextIcon;
    case "multiline":
      return ParagraphIcon;
    case "select":
      return ListIcon;
    case "image":
      return isLogo ? StickerIcon : ImageIcon;
    case "icon":
      return SmileIcon;
    case "shape":
      switch (field.shape) {
        case "ellipse":
          return CircleIcon;
        case "triangle":
          return TriangleIcon;
        case "star":
          return StarIcon;
        default:
          return Math.min(field.width, field.height) <= RULE_MAX_PX ? MinusIcon : RectIcon;
      }
  }
}

/** What an element is, in a word, under its name in the inspector's header
 * (Studio 04 `13:1260`): the palette's own names. */
export function elementKind(field: TemplateField, isLogo = false): string {
  switch (field.type) {
    case "text":
      return field.plateColor ? "Pill" : "Text";
    case "multiline":
      return "Paragraph";
    case "select":
      return "Dropdown";
    case "image":
      return isLogo ? "Logo" : "Image";
    case "icon":
      return "Icon";
    case "shape":
      switch (field.shape) {
        case "ellipse":
          return "Ellipse";
        case "triangle":
          return "Triangle";
        case "star":
          return "Star";
        default:
          return Math.min(field.width, field.height) <= RULE_MAX_PX ? "Line" : "Rectangle";
      }
  }
}
