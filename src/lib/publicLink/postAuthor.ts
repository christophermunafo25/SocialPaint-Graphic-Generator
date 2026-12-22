import type { FieldValues, TemplateField } from "@/lib/types";
import { joinedEntries, joinedPlaceholder, memberValue } from "@/lib/templates/joinedLine";

/** Who the post preview on a public link's page says posted it: the
 * visitor's own name, title and photo, read from the fields that ask for
 * them. A field is found by its label or key, so a template that asks for
 * no name shows the preview's placeholders instead. */
export interface PostAuthor {
  name: string | null;
  title: string | null;
  /** The placeholder the title line shows while it is empty, or null when
   * the template asks for no title. */
  titlePlaceholder: string | null;
  photo: string | null;
}

/** What a field is called, its entries' names included: a joined line
 * "Credit" of Title and Organization is a title line. */
const words = (f: TemplateField) =>
  [f.label, f.fieldKey, ...(joinedEntries(f) ?? []).flatMap((e) => [e.label, e.key])]
    .join(" ")
    .toLowerCase();

const NAME_RE = /\bname\b|\bfull[\s_-]?name\b|first[\s_-]?and[\s_-]?last/;
const NOT_A_PERSON_RE = /company|event|business|organi[sz]ation|brand|product|team|venue|file/;
const TITLE_RE = /\btitle\b|\brole\b|position|\bjob\b|company|organi[sz]ation/;
const NOT_A_JOB_RE = /\bevent\b|headline|session|talk|post|\bname\b/;
const PHOTO_RE = /head[\s_-]?shot|portrait|avatar|profile|\bphoto\b|\bpicture\b|\bheadshot\b/;
/** A photo of a thing, not the person posting: "Event photo", "Product
 * picture", a logo or a backdrop never becomes the poster's face. */
const NOT_A_FACE_RE =
  /company|event|business|organi[sz]ation|brand|product|team|venue|file|logo|background|backdrop|cover|hero|banner|place|location|food|screenshot/;

const isText = (f: TemplateField) => f.type === "text" || f.type === "multiline";

/** The member fields that say who the visitor is, as the preview reads
 * them. Pass the template's fields, not the form's: a joined line counts
 * once, as the whole line it paints. */
export function authorFields(fields: TemplateField[]): {
  name: TemplateField | null;
  title: TemplateField | null;
  photo: TemplateField | null;
} {
  const member = fields.filter((f) => !f.static);
  const name =
    member.find((f) => isText(f) && NAME_RE.test(words(f)) && !NOT_A_PERSON_RE.test(words(f))) ??
    null;
  const title =
    member.find(
      (f) => f !== name && isText(f) && TITLE_RE.test(words(f)) && !NOT_A_JOB_RE.test(words(f)),
    ) ?? null;
  const photo =
    member.find(
      (f) => f.type === "image" && PHOTO_RE.test(words(f)) && !NOT_A_FACE_RE.test(words(f)),
    ) ?? null;
  return { name, title, photo };
}

export function postAuthor(fields: TemplateField[], values: FieldValues): PostAuthor {
  const found = authorFields(fields);
  const value = (f: TemplateField | null) => (f ? memberValue(f, values)?.trim() || null : null);
  return {
    name: value(found.name),
    title: value(found.title),
    titlePlaceholder: found.title
      ? joinedPlaceholder(found.title) || found.title.placeholder || found.title.label
      : null,
    photo: value(found.photo),
  };
}
