import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ImagesIcon } from "@/app/components/icons";
import { ErrorState } from "../ErrorState";
import { Alert } from "./Alert";
import { OptionTile } from "./OptionTile";
import { SaveStatus } from "./SaveStatus";
import { SearchField } from "./SearchField";
import { SectionHeading } from "./SectionHeading";

describe("SectionHeading", () => {
  it("reads its count in words and shows the number", () => {
    render(<SectionHeading id="g" title="Stories" count={3} countLabel="3 templates" />);
    expect(screen.getByRole("heading", { name: "Stories" }).id).toBe("g");
    expect(screen.getByText("3").getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByText("3 templates").className).toContain("sr-only");
  });

  it("hides its meta line when the heading's label already says it", () => {
    render(<SectionHeading title="Square" aria-label="Square: Instagram" meta="Instagram" />);
    expect(screen.getByRole("heading", { name: "Square: Instagram" })).toBeTruthy();
    expect(screen.getByText("Instagram").getAttribute("aria-hidden")).toBe("true");
  });
});

describe("SaveStatus", () => {
  it("keeps its action outside the live region", () => {
    render(<SaveStatus state="failed" message="Not saved" action={<button>Retry</button>} />);
    const live = screen.getByRole("status");
    expect(live.textContent).toBe("Not saved");
    expect(live.contains(screen.getByRole("button", { name: "Retry" }))).toBe(false);
  });
});

describe("ErrorState", () => {
  it("is an alert, and its Inline layout takes a Small Try again", () => {
    const retry = vi.fn();
    render(<ErrorState layout="inline" title="We couldn't load your team." onRetry={retry} />);
    const alert = screen.getByRole("alert");
    expect(alert.getAttribute("data-layout")).toBe("inline");
    const button = screen.getByRole("button", { name: "Try again" });
    expect(button.getAttribute("data-size")).toBe("sm");
    fireEvent.click(button);
    expect(retry).toHaveBeenCalledOnce();
  });
});

describe("Alert", () => {
  it("draws the Positive tone with its icon", () => {
    const { container } = render(<Alert tone="positive" title="Published" />);
    expect(container.querySelector(".ui-alert")?.getAttribute("data-tone")).toBe("positive");
    expect(container.querySelector(".ui-alert__icon")).toBeTruthy();
  });
});

describe("OptionTile", () => {
  it("stacks its icon over the text when asked", () => {
    render(<OptionTile label="Brand images" icon={ImagesIcon} selected={false} stacked />);
    const tile = screen.getByRole("button", { name: /Brand images/ });
    expect(tile.hasAttribute("data-stacked")).toBe(true);
  });
});

describe("SearchField shortcut", () => {
  function Field({ onOpenChange }: { onOpenChange(open: boolean): void }) {
    return (
      <SearchField
        label="Search templates"
        value=""
        onChange={() => {}}
        onClear={() => {}}
        open={false}
        onOpenChange={onOpenChange}
        shortcut
      />
    );
  }

  it("opens on the shortcut", () => {
    const open = vi.fn();
    render(<Field onOpenChange={open} />);
    fireEvent.keyDown(window, { key: "k", metaKey: true, ctrlKey: true });
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(open).toHaveBeenCalledWith(true);
  });

  it("leaves the key to a dialog that has focus", () => {
    const open = vi.fn();
    render(
      <>
        <Field onOpenChange={open} />
        <div role="dialog">
          <input aria-label="Inside" />
        </div>
      </>,
    );
    screen.getByRole("textbox", { name: "Inside" }).focus();
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(open).not.toHaveBeenCalled();
  });
});
