import type { Route } from "../../router";

type LibraryRoute = Extract<Route, { name: "adminTemplates" }>;

/** The library as it was last shown, its filters and search included. */
let last: LibraryRoute = { name: "adminTemplates" };

/** Records the library's address each time it changes, so the ways back
 * to it (a hub's and New template's crumbs, the editor's back arrow on a
 * template with no hub yet, Delete on a hub) land on the list as it was
 * left rather than on the bare library. */
export function rememberLibrary(route: LibraryRoute): void {
  last = route;
}

/** Where a way back to the library goes. */
export function libraryRoute(): LibraryRoute {
  return last;
}
