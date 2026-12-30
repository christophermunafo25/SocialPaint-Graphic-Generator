// Answering a Figma import as it runs. A caller that asks for progress gets
// a stream of its steps and then the result; any other gets the one JSON
// response it always did. Whatever is refused before the import starts (the
// role, a missing key) is still a plain response with its own status.

import {
  encodeImportMessage,
  type ImportMessage,
  type ImportProgressEvent,
} from "./importEvents.ts";
import { GENERIC_ERROR, HttpError, corsHeadersFor, logError } from "./http.ts";

export type ReportProgress = (event: ImportProgressEvent) => void;

export function importStream(
  req: Request,
  fn: string,
  run: (report: ReportProgress) => Promise<unknown>,
): Response {
  const encoder = new TextEncoder();
  let open = true;
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      // Once the caller has gone (Cancel, a closed tab) nothing more is sent.
      const send = (message: ImportMessage) => {
        if (open) controller.enqueue(encoder.encode(encodeImportMessage(message)));
      };
      try {
        const data = await run((event) => send({ event: "progress", data: event }));
        send({ event: "result", data });
      } catch (e) {
        if (e instanceof HttpError) {
          send({ event: "error", data: { status: e.status, error: e.message } });
        } else {
          logError(fn, e);
          send({ event: "error", data: { status: 500, error: GENERIC_ERROR } });
        }
      }
      if (open) controller.close();
      open = false;
    },
    cancel() {
      open = false;
    },
  });
  return new Response(body, {
    headers: {
      ...corsHeadersFor(req),
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
    },
  });
}
