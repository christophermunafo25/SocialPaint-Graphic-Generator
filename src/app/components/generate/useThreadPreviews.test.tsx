import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { GenerateThreadSummary, TemplateSchema } from "@/lib/types";

const T0 = "2026-11-25T10:00:00.000Z";
const PUBLISHED: TemplateSchema = {
  id: "tpl-live",
  companyId: "co-1",
  name: "Stat highlight",
  description: "",
  category: "",
  tags: [],
  status: "published",
  canvasWidth: 1080,
  canvasHeight: 1350,
  backgroundUrl: "",
  fields: [],
  captionTemplate: "",
  createdAt: T0,
  updatedAt: T0,
};
const get = vi.hoisted(() => vi.fn());
vi.mock("@/lib/stores", () => ({ stores: { templates: { get } } }));

const { useThreadPreviews } = await import("./useThreadPreviews");

const chat = (id: string, templateId: string | null): GenerateThreadSummary => ({
  id,
  title: id,
  platforms: [],
  preview: templateId ? { templateId, values: {}, canvas: { width: 1080, height: 1350 } } : null,
  templateId: null,
  createdAt: T0,
  updatedAt: T0,
});

describe("useThreadPreviews", () => {
  it("holds a draft's shape while its template loads, then paints it, or gives a gone one nothing to paint (D19 e)", async () => {
    // Every template answers once the gate opens: one published, one gone.
    let open!: () => void;
    const gate = new Promise<void>((resolve) => (open = resolve));
    get.mockImplementation(async (id: string) => {
      await gate;
      return id === "tpl-live" ? PUBLISHED : null;
    });
    const chats = [chat("live", "tpl-live"), chat("gone", "tpl-gone"), chat("empty", null)];
    const { result } = renderHook(() => useThreadPreviews("co-1", chats));

    // Loading: the box holds the draft's shape, for both.
    expect(result.current(chats[0])).toEqual({ preview: null, aspect: 0.8 });
    expect(result.current(chats[1])).toEqual({ preview: null, aspect: 0.8 });
    // A chat that made no draft has nothing to paint from the start.
    expect(result.current(chats[2])).toEqual({ preview: null });

    await act(async () => open());
    await waitFor(() => expect(result.current(chats[0]).preview).not.toBeNull());
    expect(result.current(chats[0]).aspect).toBe(0.8);
    // Gone: nothing will paint, as for a chat with no draft, so History
    // shows Generate's icon there.
    expect(result.current(chats[1])).toEqual({ preview: null });
  });
});
