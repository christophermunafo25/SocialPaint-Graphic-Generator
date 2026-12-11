// Colors the builder offers as template content when the brand kit has none
// for the slot. They are saved into the template as baked hex, so they are
// content: they never read a chrome token, and a token change never moves
// what a template exports.

/** A new gradient's end stop when the kit has fewer than two colors: the
 * near-black the builder read from the older `--ink` name until Studio S7
 * removed it, kept so a new gradient saves what it saved before. */
export const GRADIENT_END_FALLBACK = "#272727";
