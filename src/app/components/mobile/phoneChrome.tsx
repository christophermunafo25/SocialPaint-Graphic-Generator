import React, {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Route } from "../../router";
import { SETTINGS_SECTION_LABEL } from "../admin/settings/settingsSections";

/** How the Phone header draws a route below 1024 (Phone shell 2127:3301). */
export interface PhoneChromeSpec {
  /** Root on a destination the menu drawer lists (Library, Generate, Create
   * templates, Brand Studio, Insights, Settings), Pushed on a screen opened
   * from one. */
  kind: "root" | "pushed";
  title: string;
  /** Where Back goes on a Pushed screen. */
  back?: Route;
}

const BRAND_CATEGORY_LABEL: Record<string, string> = {
  colors: "Colors",
  typography: "Fonts",
  logos: "Logos",
  images: "Images",
  "type-styles": "Type styles",
  import: "Import",
};

/** The Phone header for a route, as the member or admin sees it. `screen`
 * is the screen the route shows (screenFor): a member on an admin route
 * sees the Library. */
export function phoneChromeFor(route: Route, screen: Route["name"]): PhoneChromeSpec | null {
  if (screen === "portal") return { kind: "root", title: "Library" };
  switch (route.name) {
    case "generate":
      return route.threadId
        ? { kind: "pushed", title: "Chat", back: { name: "generate" } }
        : { kind: "root", title: "Generate" };
    case "generateHistory":
      return { kind: "pushed", title: "History", back: { name: "generate" } };
    case "template":
      return { kind: "pushed", title: "Template", back: { name: "portal" } };
    case "bulk":
      return {
        kind: "pushed",
        title: "Bulk fill",
        back: { name: "template", templateId: route.templateId },
      };
    case "templateChat":
      return {
        kind: "pushed",
        title: "Chat",
        back: { name: "template", templateId: route.templateId },
      };
    case "adminTemplates":
      return { kind: "root", title: "Create templates" };
    case "newTemplate":
      return { kind: "pushed", title: "New template", back: { name: "adminTemplates" } };
    case "templateHub":
      return { kind: "pushed", title: "Template", back: { name: "adminTemplates" } };
    case "templateLink":
      return {
        kind: "pushed",
        title: "Public link",
        back: { name: "templateHub", templateId: route.templateId },
      };
    case "builder":
      return {
        kind: "pushed",
        title: "Quick edit",
        back: route.templateId
          ? { name: "templateHub", templateId: route.templateId }
          : { name: "adminTemplates" },
      };
    case "brandStudio":
      return route.category
        ? {
            kind: "pushed",
            title: BRAND_CATEGORY_LABEL[route.category] ?? "Brand Studio",
            back: { name: "brandStudio" },
          }
        : { kind: "root", title: "Brand Studio" };
    case "dashboard":
      return { kind: "root", title: "Insights" };
    case "settings":
      return route.section
        ? {
            kind: "pushed",
            title: SETTINGS_SECTION_LABEL[route.section],
            back: { name: "settings" },
          }
        : { kind: "root", title: "Settings" };
    default:
      return null;
  }
}

/** What the top bar calls a page that draws no header of its own (J81):
 * the same name as the Phone header, under the screen its Back opens. */
export interface BarName {
  title: string;
  parent?: { title: string; route: Route };
}

export function barNameFor(route: Route, screen: Route["name"]): BarName | null {
  // The editor's own bar names the template. This is for the moment before
  // it is up, and for a template that could not be opened.
  if (screen === "builder") return { title: "Create templates" };
  const spec = phoneChromeFor(route, screen);
  if (!spec) return null;
  const parent = spec.back && phoneChromeFor(spec.back, spec.back.name);
  return {
    title: spec.title,
    parent: spec.back && parent ? { title: parent.title, route: spec.back } : undefined,
  };
}

const BarNameCtx = createContext<BarName | null>(null);

/** Hands the top bar the current route's name (AppShell). */
export const BarNameProvider = BarNameCtx.Provider;

/** The current route's name, or null outside the shell. */
export const useBarName = (): BarName | null => useContext(BarNameCtx);

/** What a page tells the Phone header about itself: its own title (a
 * template's name), up to two Icon buttons, a Back that asks first, or a
 * mark before the title. Anything left out keeps the route's default. */
export interface PhoneHeaderOverride {
  title?: string;
  actions?: React.ReactNode;
  onBack?(): void;
  lead?: React.ReactNode;
}

interface PhoneChromeState {
  override: PhoneHeaderOverride | null;
  setOverride(next: PhoneHeaderOverride | null): void;
}

const Ctx = createContext<PhoneChromeState | null>(null);
const SetCtx = createContext<((next: PhoneHeaderOverride | null) => void) | null>(null);

export function PhoneChromeProvider({ children }: { children: React.ReactNode }) {
  const [override, setOverride] = useState<PhoneHeaderOverride | null>(null);
  const value = useMemo(() => ({ override, setOverride }), [override]);
  return (
    <SetCtx.Provider value={setOverride}>
      <Ctx.Provider value={value}>{children}</Ctx.Provider>
    </SetCtx.Provider>
  );
}

/** The page's override, for the shell's Phone header. */
export function usePhoneHeaderOverride(): PhoneHeaderOverride | null {
  return useContext(Ctx)?.override ?? null;
}

/** A page names itself in the Phone header while it is mounted. Outside
 * the app shell (a test, the public page) it does nothing. Runs after
 * every render of the page, so the header follows the page's own state;
 * the setter is stable, so the header's update never renders the page. */
export function usePhoneHeader(override: PhoneHeaderOverride): void {
  const set = useContext(SetCtx);
  const latest = useRef(override);
  latest.current = override;
  useLayoutEffect(() => {
    set?.(latest.current);
  });
  useLayoutEffect(() => () => set?.(null), [set]);
}
