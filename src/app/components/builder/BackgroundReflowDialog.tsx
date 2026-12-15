import React, { useRef, useState } from "react";
import { SignedImg } from "../SignedImg";
import { useSignedUrl } from "@/lib/render/useSignedUrl";
import { dominantEdgeColor } from "@/lib/templates/edgeColor";
import { Button, Modal, ModalActions, OptionRadioGroup } from "../primitives";

/** One crop preview: the background image inside a box of the given canvas
 * aspect, cover-cropped exactly as the renderer will crop it. */
function CropPreview({
  url,
  size,
  label,
}: {
  url: string;
  size: { width: number; height: number };
  label: string;
}) {
  return (
    <figure className="sp-reflow__crop">
      <div className="sp-reflow__well">
        <SignedImg
          src={url}
          alt={`${label} background crop`}
          className="sp-reflow__img"
          style={{ aspectRatio: `${size.width} / ${size.height}` }}
        />
      </div>
      <figcaption className="t-caption-m sp-reflow__caption">{label}</figcaption>
    </figure>
  );
}

type Choice = "keep" | "solid" | "remove";

/** Background reflow dialog (2169:2429): an uploaded background image
 * cannot be adapted to a new aspect ratio, so the admin, never the code,
 * picks what happens to it. The crops show what `cover` will do at the new
 * shape; Keep is preselected, and Cancel keeps it too. */
export function BackgroundReflowDialog({
  backgroundUrl,
  source,
  target,
  hasFigmaProvenance,
  onKeep,
  onRemove,
  onSolid,
}: {
  backgroundUrl: string;
  source: { width: number; height: number };
  target: { width: number; height: number };
  /** Fields carry Figma sourceNodeId provenance: the pixel-exact route is a
   * re-import of the frame at the new size, and the dialog says so. */
  hasFigmaProvenance: boolean;
  /** Keep the image and accept the new crop (also the dismiss default). */
  onKeep(): void;
  /** Drop the image; the admin uploads a replacement in the builder. */
  onRemove(): void;
  /** Swap to a solid sampled from the image's dominant edge, null when the
   * image couldn't be read, so the caller can say so instead of guessing. */
  onSolid(hex: string | null): void;
}) {
  const image = useSignedUrl(backgroundUrl);
  const [choice, setChoice] = useState<Choice>("keep");
  const [sampling, setSampling] = useState(false);
  // One decision per dialog: closing while the colour is sampled keeps the
  // image, and the late sample must not decide a second time.
  const decided = useRef(false);
  const decide = (fn: () => void) => {
    if (decided.current) return;
    decided.current = true;
    fn();
  };
  const keep = () => decide(onKeep);

  const apply = async () => {
    if (choice === "keep") return keep();
    if (choice === "remove") return decide(onRemove);
    if (!image.url || sampling) return;
    setSampling(true);
    const hex = await dominantEdgeColor(image.url);
    decide(() => onSolid(hex));
  };

  return (
    <Modal
      open
      onOpenChange={(next) => !next && keep()}
      title="The background image can't change shape"
      titleStyle="card"
      className="sp-reflow-dialog"
    >
      <div className="sp-reflow">
        <div className="sp-reflow__crops">
          <CropPreview
            url={backgroundUrl}
            size={source}
            label={`Now: ${source.width}×${source.height}`}
          />
          <CropPreview
            url={backgroundUrl}
            size={target}
            label={`New crop: ${target.width}×${target.height}`}
          />
        </div>
        {hasFigmaProvenance && (
          <p className="t-body-s sp-reflow__note">
            This template came from Figma. For a pixel-exact background, resize the source frame
            there and import it again from the canvas footer.
          </p>
        )}
        <OptionRadioGroup<Choice>
          aria-label="What happens to the image"
          layout="full"
          value={choice}
          onChange={setChoice}
          options={[
            { value: "keep", label: "Keep the image and accept the crop" },
            {
              value: "solid",
              label: "Swap to a solid color from the image's edges",
            },
            { value: "remove", label: "Remove it and upload a replacement" },
          ]}
        />
      </div>
      <ModalActions>
        <Button kind="neutral" onClick={keep}>
          Cancel
        </Button>
        <Button
          kind="primary"
          busy={sampling}
          disabled={choice === "solid" && !image.url}
          onClick={() => void apply()}
        >
          Apply
        </Button>
      </ModalActions>
    </Modal>
  );
}
