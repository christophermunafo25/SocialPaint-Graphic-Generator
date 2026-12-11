import React, { useEffect, useId, useRef, useState } from "react";
import { FigmaIcon, LinkIcon, PlusIcon, UploadIcon } from "@/app/components/icons";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { isFigmaNodeUrl } from "@/lib/figma/figmaUrl";
import type { CanvasSize } from "@/lib/templates/platforms";
import type { AutoBuildResult, DesignImportResult } from "@/lib/types";
import { routeToUrl, useRouter } from "../../router";
import { Page } from "../layout/Page";
import { AutoBuildDialog } from "../builder/AutoBuildDialog";
import { CanvaImportDialog } from "../builder/CanvaImportDialog";
import { FigmaImportDialog } from "../builder/FigmaImportDialog";
import { ChooseSizeDialog, type SizesState } from "../builder/SizeGallery";
import { handOffStart, type BuilderStart } from "../builder/startHandoff";
import { libraryRoute } from "./libraryReturn";
import { Button, IconButton, PageHeader, SendButton } from "../primitives";

/** Start blank's tiles (Studio 02, patterns.md section 8): the four sizes
 * the frame names, then Custom size, which opens Choose a size on its
 * Custom size pane. */
export const BLANK_SIZES: Array<{ name: string; width: number; height: number }> = [
  { name: "Portrait", width: 1080, height: 1350 },
  { name: "Square", width: 1080, height: 1080 },
  { name: "Story", width: 1080, height: 1920 },
  { name: "Landscape", width: 1200, height: 627 },
];

/** Which import dialog is open over the page. */
type Opened = "figma" | "upload" | "canva" | "size" | null;

/** New template (Studio 02 `11:254`, PLAN.md P2): a page under Creator in
 * place of the old dialog. The composer takes a Figma frame link and opens
 * Import from Figma with it; the sources row opens each import's own
 * dialog; Start blank's tiles open the editor on a blank canvas at their
 * size. Describing a template, Canva links in the composer and the
 * Starters section are Roadmap (R3, R4) and left out (P5).
 *
 * The imports need the Supabase backend, so the dev backend shows Start
 * blank alone, as the dialog did. Canva shows once the workspace's plan
 * has it. */
export function NewTemplatePage() {
  const { company } = useAuth();
  const { navigate } = useRouter();
  const importReady = stores.designImport.isConfigured();
  const [canvaEnabled, setCanvaEnabled] = useState(false);
  useEffect(() => {
    if (!company || !importReady) return;
    let cancelled = false;
    stores.designImport
      .canvaStatus(company.id)
      .then((s) => !cancelled && setCanvaEnabled(s.enabled))
      .catch(() => !cancelled && setCanvaEnabled(false));
    return () => {
      cancelled = true;
    };
  }, [company, importReady]);

  // The workspace's enabled sizes, for Custom size's gallery.
  const sizesState = useAsync<CanvasSize[]>(
    () => (company ? stores.companies.listCanvasSizes(company.id) : Promise.resolve([])),
    [company],
  );
  const sizes: SizesState =
    sizesState.status === "ready"
      ? { status: "ready", sizes: sizesState.data }
      : sizesState.status === "error"
        ? { status: "error", retry: sizesState.retry }
        : { status: "loading" };

  const [opened, setOpened] = useState<Opened>(null);
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  /** The link the composer hands to Import from Figma. */
  const [figmaUrl, setFigmaUrl] = useState("");
  /** Where a dialog hands focus back as it closes: what opened it. */
  const opener = useRef<HTMLElement | null>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const errorId = useId();

  const open = (next: Exclude<Opened, null>, from: HTMLElement | null, url = "") => {
    opener.current = from;
    setFigmaUrl(url);
    setOpened(next);
  };
  const close = () => setOpened(null);
  /** Hand the start to the editor and open it. */
  const startWith = (start: BuilderStart) => {
    handOffStart(start);
    navigate({ name: "builder", templateId: null });
  };

  const submitLink = () => {
    const text = link.trim();
    if (!text) return;
    if (!isFigmaNodeUrl(text)) {
      setLinkError("Paste a link to a Figma frame.");
      composer.current?.focus();
      return;
    }
    setLinkError(null);
    open("figma", composer.current, text);
  };

  const header = (
    <PageHeader
      crumbs={[
        {
          label: "Creator",
          href: routeToUrl(libraryRoute(company?.id)),
          onClick: () => navigate(libraryRoute(company?.id)),
        },
        { label: "New template" },
      ]}
    />
  );

  return (
    <Page header={header}>
      {importReady && (
        <section className="sp-new-start" aria-label="Import a design">
          <div className="sp-composer" data-invalid={linkError ? "" : undefined}>
            <textarea
              ref={composer}
              className="ui-reset t-body-l sp-composer__input"
              rows={1}
              value={link}
              placeholder="Paste a Figma frame link"
              aria-label="Figma frame link"
              aria-invalid={linkError ? true : undefined}
              aria-describedby={linkError ? errorId : undefined}
              onChange={(e) => {
                setLink(e.target.value);
                if (linkError) setLinkError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submitLink();
                }
              }}
            />
            <div className="sp-composer__bar">
              <IconButton
                icon={PlusIcon}
                label="Upload an image or PDF"
                variant="filled"
                size="sm"
                onClick={(e) => open("upload", e.currentTarget)}
              />
              <SendButton label="Import" disabled={!link.trim()} onClick={submitLink} />
            </div>
          </div>
          {linkError && (
            <p id={errorId} className="t-body-s sp-composer__error" role="alert">
              {linkError}
            </p>
          )}
          <div className="sp-new-sources">
            <Button
              kind="neutral"
              size="sm"
              icon={FigmaIcon}
              onClick={(e) => open("figma", e.currentTarget)}
            >
              Figma frame
            </Button>
            {canvaEnabled && (
              <Button
                kind="neutral"
                size="sm"
                icon={LinkIcon}
                onClick={(e) => open("canva", e.currentTarget)}
              >
                Canva design
              </Button>
            )}
            <Button
              kind="neutral"
              size="sm"
              icon={UploadIcon}
              onClick={(e) => open("upload", e.currentTarget)}
            >
              Upload an image or PDF
            </Button>
          </div>
        </section>
      )}

      <section className="sp-new-blank" aria-labelledby="sp-new-blank-title">
        <h2 id="sp-new-blank-title" className="t-label-l sp-new-blank__title">
          Start blank
        </h2>
        <div className="sp-size-tiles">
          {BLANK_SIZES.map((s) => (
            <button
              key={s.name}
              type="button"
              className="ui-reset ui-fill ui-ring sp-size-tile"
              onClick={() =>
                startWith({ kind: "blank", size: { width: s.width, height: s.height } })
              }
            >
              <span className="sp-size-tile__well" aria-hidden>
                <span
                  className="sp-size-tile__shape"
                  style={{ "--fit-ratio": s.width / s.height } as React.CSSProperties}
                />
              </span>
              <span className="sp-size-tile__text">
                <span className="t-label-m">{s.name}</span>
                <span className="t-caption-m sp-size-tile__detail">
                  {s.width} × {s.height}
                </span>
              </span>
            </button>
          ))}
          <button
            type="button"
            className="ui-reset ui-fill ui-ring sp-size-tile"
            onClick={(e) => open("size", e.currentTarget)}
          >
            <span className="sp-size-tile__well" aria-hidden>
              <PlusIcon size={20} className="ui-icon sp-size-tile__plus" />
            </span>
            <span className="sp-size-tile__text">
              <span className="t-label-m">Custom size</span>
              <span className="t-caption-m sp-size-tile__detail">Any width and height</span>
            </span>
          </button>
        </div>
      </section>

      <ChooseSizeDialog
        open={opened === "size"}
        onOpenChange={(next) => !next && close()}
        state={sizes}
        startOnCustom
        onPick={(size) => startWith({ kind: "blank", size })}
        returnFocus={opener}
      />
      {opened === "figma" && (
        <FigmaImportDialog
          initialUrl={figmaUrl}
          onClose={close}
          onImported={(result: DesignImportResult) => startWith({ kind: "import", result })}
          returnFocus={opener}
        />
      )}
      {opened === "upload" && (
        <AutoBuildDialog
          initialTab="image"
          onClose={close}
          onBuilt={(result: AutoBuildResult | DesignImportResult) =>
            startWith({ kind: "build", result })
          }
          returnFocus={opener}
        />
      )}
      {opened === "canva" && (
        <CanvaImportDialog
          onClose={close}
          onBuilt={(result) => startWith({ kind: "build", result })}
          returnFocus={opener}
        />
      )}
    </Page>
  );
}
