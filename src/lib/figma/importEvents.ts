// What a Figma import says while it runs. The Edge Functions send these as
// server-sent events when the caller asks for them (`progress: true`), so
// the loader shows the step the import is really on.
//
// No imports, so the edge functions can carry a byte-identical copy in
// supabase/functions/_shared/importEvents.ts. Change both or neither
// (importEvents.test.ts checks).

/** The steps in the order the import takes them. */
export const IMPORT_STEP_IDS = ["frame", "images", "background", "fields"] as const;
export type ImportStepId = (typeof IMPORT_STEP_IDS)[number];

export interface ImportProgressEvent {
  step: ImportStepId;
  /** The frame's name in Figma, once it has been read. */
  frameName?: string;
  /** How many of the step's pieces have landed, where it has pieces. */
  done?: number;
  total?: number;
}

/** One message of the stream: a step, then either the import or why it
 * failed, with the status a plain response would have carried. */
export type ImportMessage =
  | { event: "progress"; data: ImportProgressEvent }
  | { event: "result"; data: unknown }
  | { event: "error"; data: { status: number; error: string } };

/** JSON has no raw line breaks, so a message is always one data line. */
export function encodeImportMessage(message: ImportMessage): string {
  return `event: ${message.event}\ndata: ${JSON.stringify(message.data)}\n\n`;
}

function decodeBlock(block: string): ImportMessage | null {
  let event = "";
  let data = "";
  for (const line of block.split("\n")) {
    if (line.startsWith("event: ")) event = line.slice(7);
    else if (line.startsWith("data: ")) data += line.slice(6);
  }
  if (event !== "progress" && event !== "result" && event !== "error") return null;
  return { event, data: JSON.parse(data) } as ImportMessage;
}

/** Read a stream to its end, handing over each message as it completes.
 * Messages arrive split or joined however the network cut them. */
export async function readImportMessages(
  body: ReadableStream<Uint8Array>,
  onMessage: (message: ImportMessage) => void,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    const blocks = (rest + decoder.decode(value, { stream: true })).split("\n\n");
    rest = blocks.pop() ?? "";
    for (const block of blocks) {
      const message = decodeBlock(block);
      if (message) onMessage(message);
    }
  }
}
