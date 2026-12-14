import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GlobeIcon, PlusIcon } from "@/app/components/icons";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { Badge, Chip, ColorDot, DetailTag, PlatformChip, Tag } from "./Chips";

describe("chips", () => {
  it("Chip is a button", async () => {
    const onClick = vi.fn();
    render(<Chip onClick={onClick}>Add a location</Chip>);
    await userEvent.click(screen.getByRole("button", { name: "Add a location" }));
    expect(onClick).toHaveBeenCalled();
  });

  it("a chip that toggles reflects its choice in aria-pressed; one that acts has none", () => {
    render(
      <>
        <Chip selected>Primary</Chip>
        <Chip selected={false}>Secondary</Chip>
        <Chip>Add a location</Chip>
      </>,
    );
    const primary = screen.getByRole("button", { name: "Primary" });
    expect(primary.getAttribute("aria-pressed")).toBe("true");
    expect(primary.dataset.selected).toBe("true");
    expect(screen.getByRole("button", { name: "Secondary" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
    expect(
      screen.getByRole("button", { name: "Add a location" }).hasAttribute("aria-pressed"),
    ).toBe(false);
  });

  it("Chip draws a leading icon hidden from assistive tech", () => {
    const { container } = render(<Chip icon={GlobeIcon}>Website</Chip>);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("width")).toBe("16");
  });

  it("PlatformChip takes the role and state its group gives it", () => {
    render(
      <PlatformChip platform="instagram" selected role="radio" aria-checked>
        Instagram
      </PlatformChip>,
    );
    const chip = screen.getByRole("radio", { name: "Instagram" });
    expect(chip.getAttribute("aria-checked")).toBe("true");
    expect(chip.dataset.selected).toBe("true");
  });

  it("PlatformChip draws only its mark, selected or not: no chevron, since it opens no menu", () => {
    render(
      <>
        <PlatformChip platform="linkedin" selected>
          LinkedIn
        </PlatformChip>
        <PlatformChip platform="instagram">Instagram</PlatformChip>
      </>,
    );
    for (const name of ["LinkedIn", "Instagram"]) {
      expect(screen.getByRole("button", { name }).querySelectorAll("svg")).toHaveLength(1);
    }
  });

  it("PlatformChip draws its mark at 16 with no tile", () => {
    render(<PlatformChip platform="linkedin">LinkedIn</PlatformChip>);
    const chip = screen.getByRole("button", { name: "LinkedIn" });
    expect(chip.querySelector(".ui-platform-chip__tile")).toBeNull();
    const mark = chip.querySelector("svg.ui-icon");
    expect(mark?.getAttribute("width")).toBe("16");
    expect(mark?.getAttribute("height")).toBe("16");
  });
});

describe("tags", () => {
  it("a tag is text; given something to do it is a button", async () => {
    const onClick = vi.fn();
    render(
      <>
        <Tag>Primary</Tag>
        <Tag kind="overlay">On media</Tag>
        <Tag kind="outline">Draft</Tag>
        <Tag kind="outline" icon={PlusIcon} onClick={onClick}>
          Location
        </Tag>
      </>,
    );
    expect(screen.queryByRole("button", { name: "Primary" })).toBeNull();
    expect(screen.queryByRole("button", { name: "On media" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Draft" })).toBeNull();
    const add = screen.getByRole("button", { name: "Location" });
    expect(add.dataset.kind).toBe("outline");
    await userEvent.click(add);
    expect(onClick).toHaveBeenCalled();
  });

  it("a text tag keeps what describes it", () => {
    const { container } = render(
      <Tag kind="overlay" className="mine" aria-hidden>
        Moss
      </Tag>,
    );
    const tag = container.querySelector(".ui-tag") as HTMLElement;
    expect(tag.tagName).toBe("SPAN");
    expect(tag.classList.contains("mine")).toBe(true);
    expect(tag.getAttribute("aria-hidden")).toBe("true");
  });

  it("DetailTag's remove button is named and removes; Sent has none", async () => {
    const onRemove = vi.fn();
    render(
      <>
        <DetailTag icon={GlobeIcon} onRemove={onRemove} removeLabel="Remove socialpaint.ai/careers">
          socialpaint.ai/careers
        </DetailTag>
        <DetailTag state="sent">Remote</DetailTag>
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Remove socialpaint.ai/careers" }));
    expect(onRemove).toHaveBeenCalled();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("DetailTag's value is a button only when it can be edited", async () => {
    const onEdit = vi.fn();
    const { rerender } = render(<DetailTag removeLabel="Remove Remote">Remote</DetailTag>);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    rerender(
      <DetailTag removeLabel="Remove Remote" editLabel="Edit Location: Remote" onEdit={onEdit}>
        Remote
      </DetailTag>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Edit Location: Remote" }));
    expect(onEdit).toHaveBeenCalled();
  });

  it("Badge is text, in any of its tones", () => {
    const { container } = render(
      <>
        <Badge tone="positive">Connected</Badge>
        <Badge tone="error" icon={GlobeIcon}>
          Failed
        </Badge>
      </>,
    );
    expect(screen.getByText("Connected")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector('[data-tone="error"] svg')?.getAttribute("aria-hidden")).toBe(
      "true",
    );
  });
});

describe("Chip count", () => {
  it("follows the label and stays in the button's name", () => {
    render(<Chip count={12}>Logos</Chip>);
    const chip = screen.getByRole("button", { name: "Logos 12" });
    expect(chip.querySelector(".ui-chip__count")?.textContent).toBe("12");
  });
});

describe("Badge tones", () => {
  it("takes the Outline and Inverse styles", () => {
    const { container } = render(
      <>
        <Badge tone="outline">Draft</Badge>
        <Badge tone="inverse">New</Badge>
      </>,
    );
    const tones = [...container.querySelectorAll(".ui-badge")].map(
      (b) => (b as HTMLElement).dataset.tone,
    );
    expect(tones).toEqual(["outline", "inverse"]);
  });
});

describe("ColorDot", () => {
  it("is hidden from assistive tech unless it is named", () => {
    const { container } = render(
      <>
        <ColorDot color="rgb(0, 128, 0)" />
        <ColorDot color="rgb(0, 0, 255)" size={24} selected label="Blue" />
      </>,
    );
    const [plain, named] = [...container.querySelectorAll(".ui-color-dot")] as HTMLElement[];
    expect(plain.getAttribute("aria-hidden")).toBe("true");
    expect(plain.dataset.size).toBe("12");
    expect(screen.getByRole("img", { name: "Blue" })).toBe(named);
    expect(named.dataset.size).toBe("24");
    expect(named.dataset.selected).toBe("true");
  });
});
