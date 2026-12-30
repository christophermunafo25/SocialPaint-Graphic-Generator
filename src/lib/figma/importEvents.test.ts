import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { importStream } from "../../../supabase/functions/_shared/importStream";
import { HttpError } from "../../../supabase/functions/_shared/http";
import { encodeImportMessage, readImportMessages, type ImportMessage } from "./importEvents";

describe("the two copies", () => {
  it("are byte-identical", () => {
    const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)));
    expect(
      read("./importEvents.ts").equals(read("../../../supabase/functions/_shared/importEvents.ts")),
    ).toBe(true);
  });
});

async function read(body: ReadableStream<Uint8Array>) {
  const messages: ImportMessage[] = [];
  await readImportMessages(body, (m) => messages.push(m));
  return messages;
}

describe("the import stream", () => {
  it("reads messages however the network cut them, even inside a character", async () => {
    const sent: ImportMessage[] = [
      { event: "progress", data: { step: "images", frameName: "Fête\n\ndata: été", done: 0 } },
      { event: "result", data: { ok: true } },
    ];
    const bytes = new TextEncoder().encode(sent.map(encodeImportMessage).join(""));
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        for (const byte of bytes) c.enqueue(new Uint8Array([byte]));
        c.close();
      },
    });
    expect(await read(body)).toEqual(sent);
  });

  const req = new Request("https://example.test", { method: "POST" });

  it("sends the steps, then the result", async () => {
    const res = importStream(req, "test", async (report) => {
      report({ step: "frame" });
      return { fields: 3 };
    });
    expect(res.headers.get("Content-Type")).toBe("text/event-stream");
    expect(await read(res.body!)).toEqual([
      { event: "progress", data: { step: "frame" } },
      { event: "result", data: { fields: 3 } },
    ]);
  });

  it("ends a refusal with its status and sentence", async () => {
    const res = importStream(req, "test", async () => {
      throw new HttpError(400, "That layer has nothing to draw.");
    });
    expect(await read(res.body!)).toEqual([
      { event: "error", data: { status: 400, error: "That layer has nothing to draw." } },
    ]);
  });

  it("keeps quiet once the caller has gone", async () => {
    let finish!: () => void;
    const res = importStream(req, "test", async (report) => {
      await new Promise<void>((r) => (finish = r));
      report({ step: "fields" });
      return {};
    });
    await res.body!.cancel();
    expect(() => finish()).not.toThrow();
  });
});
