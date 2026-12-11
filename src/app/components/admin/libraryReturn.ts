import type { Route } from "../../router";

type LibraryRoute = Extract<Route, { name: "adminTemplates" }>;

/** The library as it was last shown, its filters and search included, and
 * the workspace it showed. */
let last: { companyId: string; route: LibraryRoute } | null = null;

/** Records the library's address each time it changes, so the ways back
 * to it (a hub's and New template's crumbs, the editor's back arrow on a
 * template with no hub yet, Delete on a hub) land on the list as it was
 * left rather than on the bare library. */
export function rememberLibrary(companyId: string, route: LibraryRoute): void {
  last = { companyId, route };
}

/** Where a way back to the library goes: the list as it was left in this
 * workspace, or the bare library after a switch to another one. */
export function libraryRoute(companyId: string | undefined): LibraryRoute {
  return last && last.companyId === companyId ? last.route : { name: "adminTemplates" };
}
