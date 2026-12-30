// The steps a public link's page lists under How it works (D48): what this
// visitor does on this link, in order. They come from the template, so the
// page never lists a photo nobody asks for or a caption it does not have.
//
// They read the same whatever the graphic is for (D50): a speaker's
// announcement, a product launch, a job, a quote. No step says who is
// filling it in, what it announces or which network it goes to. What is
// particular to a link comes from its template, as the photo's name does.

import { addPhotoPlaceholder } from "../templates/fieldCopy";
import type { TemplateField } from "../types";

export type HowStepId = "photo" | "details" | "download" | "caption" | "share";

export interface HowStep {
  id: HowStepId;
  title: string;
  detail: string;
}

export function howItWorks({
  fields,
  hasCaption,
}: {
  /** The form's fields, as the visitor is asked for them. */
  fields: TemplateField[];
  /** The template writes a caption for the post. */
  hasCaption: boolean;
}): HowStep[] {
  const photos = fields.filter((f) => f.type === "image");
  const steps: HowStep[] = [];
  if (photos.length === 1) {
    steps.push({
      id: "photo",
      // The photo field's own prompt, so the step and the field say the same.
      title: addPhotoPlaceholder(photos[0].label),
      detail: "Choose a file from your device and crop it to fit.",
    });
  } else if (photos.length > 1) {
    steps.push({
      id: "photo",
      title: "Add your images",
      detail: "Choose each file from your device and crop it to fit.",
    });
  }
  if (fields.length > photos.length) {
    steps.push({
      id: "details",
      title: "Fill in the details",
      detail: "The preview updates as you go.",
    });
  }
  steps.push({
    id: "download",
    title: "Download your graphic",
    detail: "You get a full-size PNG.",
  });
  if (hasCaption) {
    steps.push({
      id: "caption",
      title: "Copy the caption",
      detail: "Change anything you like, then paste it into your post.",
    });
  }
  // No network takes a picture from a link (lib/share/linkedin), so the
  // visitor adds the file they downloaded.
  steps.push({
    id: "share",
    title: "Share your graphic",
    detail: "Attach the file to a post, a message or an email.",
  });
  return steps;
}
