// The steps a public link's page lists under How it works (D48): what this
// visitor does on this link, in order. They come from the template, so the
// page never lists a photo nobody asks for or a caption it does not have.

import { addPhotoPlaceholder } from "../templates/fieldCopy";
import type { TemplateField } from "../types";

export type HowStepId = "photo" | "details" | "download" | "post" | "tag" | "attach";

export interface HowStep {
  id: HowStepId;
  title: string;
  detail: string;
}

export function howItWorks({
  fields,
  workspaceName,
  hasCaption,
}: {
  /** The form's fields, as the visitor is asked for them. */
  fields: TemplateField[];
  /** Whose page it is, where the link says. */
  workspaceName: string | null;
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
      title: "Fill in your details",
      detail: "The preview updates as you type.",
    });
  }
  steps.push(
    {
      id: "download",
      title: "Download your graphic",
      detail: "You get a PNG, ready to post.",
    },
    {
      id: "post",
      title: "Post to LinkedIn",
      detail: hasCaption
        ? "LinkedIn opens and your caption is copied."
        : "LinkedIn opens in a new tab.",
    },
  );
  const name = workspaceName?.trim();
  if (name) {
    steps.push({
      id: "tag",
      title: `Tag ${name}`,
      detail: `Type @${name} in your post so they can reshare it.`,
    });
  }
  // LinkedIn takes no picture from a link (lib/share/linkedin), so the
  // visitor adds the file they downloaded.
  steps.push({
    id: "attach",
    title: "Attach your graphic",
    detail: "Add the file you downloaded, then post it.",
  });
  return steps;
}
