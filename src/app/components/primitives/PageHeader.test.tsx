import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { PRIVACY_URL, TERMS_URL } from "@/lib/legalLinks";
import { Breadcrumb, FooterLinks, PageHeader } from "./PageHeader";
import { SaveStatus } from "./SaveStatus";

describe("Breadcrumb", () => {
  it("links the earlier crumbs and makes the last one the page's heading", async () => {
    const onHome = vi.fn();
    render(
      <Breadcrumb
        currentId="page-title"
        crumbs={[{ label: "Brand Studio", onClick: onHome }, { label: "Colors" }]}
      />,
    );
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeTruthy();
    const heading = screen.getByRole("heading", { level: 1, name: "Colors" });
    expect(heading.id).toBe("page-title");
    expect(heading.getAttribute("aria-current")).toBe("page");
    await userEvent.click(screen.getByRole("button", { name: "Brand Studio" }));
    expect(onHome).toHaveBeenCalledTimes(1);
  });

  it("leaves the heading to the page when the last crumb is not it", () => {
    render(
      <Breadcrumb
        currentIsHeading={false}
        crumbs={[{ label: "Generate", onClick: () => {} }, { label: "History" }]}
      />,
    );
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByText("History").getAttribute("aria-current")).toBe("page");
  });

  it("a crumb with an address is a real link whose plain click stays in the app", async () => {
    const onClick = vi.fn();
    render(
      <Breadcrumb
        crumbs={[{ label: "Generate", href: "/generate", onClick }, { label: "Hiring post" }]}
      />,
    );
    const link = screen.getByRole("link", { name: "Generate" });
    expect(link.getAttribute("href")).toBe("/generate");
    await userEvent.click(link);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("PageHeader", () => {
  it("Title kind: the title is the heading, with the actions beside it", () => {
    render(<PageHeader title="Insights" actions={<button>Export CSV</button>} />);
    expect(screen.getByRole("heading", { level: 1, name: "Insights" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeTruthy();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("Breadcrumb kind: the last crumb is the name, and a save status sits before the actions", () => {
    render(
      <PageHeader
        crumbs={[{ label: "Brand Studio", onClick: () => {} }, { label: "Colors" }]}
        status={<SaveStatus state="saved" message="All changes saved" />}
        actions={<button>Import</button>}
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Colors" })).toBeTruthy();
    // The Save status reads its own words out as they change, once.
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("All changes saved");
    const action = screen.getByRole("button", { name: "Import" });
    expect(status.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("sets the name small, in Body/L, with no area icon before it (D55)", () => {
    const { container } = render(<PageHeader title="Insights" />);
    const heading = screen.getByRole("heading", { level: 1, name: "Insights" });
    expect(heading.classList.contains("t-body-l")).toBe(true);
    expect(container.querySelector("svg")).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("links one level up before the name, and both keep their full text", async () => {
    const onParent = vi.fn();
    render(
      <PageHeader
        crumbs={[
          { label: "Library", onClick: () => {} },
          { label: "Creator", onClick: onParent },
          { label: "Hiring post" },
        ]}
      />,
    );
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(nav.textContent).toBe("Creator");
    await userEvent.click(screen.getByRole("button", { name: "Creator" }));
    expect(onParent).toHaveBeenCalledTimes(1);
    const heading = screen.getByRole("heading", { level: 1, name: "Hiring post" });
    expect(nav.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Either can be cut short by a narrow bar.
    expect(screen.getByRole("button", { name: "Creator" }).getAttribute("title")).toBe("Creator");
    expect(heading.getAttribute("title")).toBe("Hiring post");
  });

  it("puts a badge after the name", () => {
    render(<PageHeader title="Hiring post" badge={<span>Draft</span>} />);
    const heading = screen.getByRole("heading", { level: 1, name: "Hiring post" });
    expect(heading.nextElementSibling?.textContent).toBe("Draft");
  });

  it("holds a name's place while it loads, with no word to swap (J81)", () => {
    render(
      <PageHeader
        crumbs={[
          { label: "Library", onClick: () => {} },
          { label: "Template", pending: true },
        ]}
      />,
    );
    expect(screen.getByRole("button", { name: "Library" })).toBeTruthy();
    expect(screen.queryByText("Template")).toBeNull();
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("keeps a parent's link, and its name for a screen reader, while its words load", async () => {
    const onClick = vi.fn();
    render(
      <PageHeader
        crumbs={[
          { label: "Template", href: "/templates/t1", pending: true, onClick },
          { label: "Bulk fill" },
        ]}
      />,
    );
    const link = screen.getByRole("link", { name: "Template" });
    expect(link.textContent).toBe("");
    await userEvent.click(link);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("heading", { level: 1, name: "Bulk fill" })).toBeTruthy();
  });

  it("leaves the heading to the page when the title is not it", () => {
    render(<PageHeader title="Generate" titleIsHeading={false} />);
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByText("Generate").tagName.toLowerCase()).toBe("p");
  });

  it("leaves the heading to the page when the trail's last crumb is not it", () => {
    render(
      <PageHeader
        currentIsHeading={false}
        crumbs={[{ label: "Generate", onClick: () => {} }, { label: "History" }]}
      />,
    );
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByText("History").tagName.toLowerCase()).toBe("p");
  });

  it("has no trailing group when there is nothing to put in it", () => {
    const { container } = render(<PageHeader title="Settings" />);
    expect(container.querySelector(".ui-page-header__end")).toBeNull();
  });
});

describe("FooterLinks", () => {
  it("opens the terms and the privacy policy in a new tab, with the opener cut", () => {
    render(<FooterLinks />);
    const terms = screen.getByRole("link", { name: "Terms of Service" });
    const privacy = screen.getByRole("link", { name: "Privacy Policy" });
    expect(terms.getAttribute("href")).toBe(TERMS_URL);
    expect(privacy.getAttribute("href")).toBe(PRIVACY_URL);
    for (const link of [terms, privacy]) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  it("are Body/S in the panel, and small where a page asks or below 1024", () => {
    const look = (ui: React.ReactElement) => {
      const { container, unmount } = render(ui);
      const row = container.querySelector(".ui-footer-links")!;
      const type = [...row.querySelectorAll("a")].map((a) => a.className.match(/\bt-[\w-]+/)?.[0]);
      const small = row.hasAttribute("data-small");
      unmount();
      return { small, type };
    };
    const small = { small: true, type: ["t-caption-m", "t-caption-m"] };
    expect(look(<FooterLinks />)).toEqual({ small: false, type: ["t-body-s", "t-body-s"] });
    expect(look(<FooterLinks small />)).toEqual(small);
    const wide = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes("max-width: 1023.98px"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    try {
      expect(look(<FooterLinks />)).toEqual(small);
    } finally {
      window.matchMedia = wide;
    }
  });
});
