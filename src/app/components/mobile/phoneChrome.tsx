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

/** The phone's tabs (Tab bar 2051:1964): members see Home, Generate and
 * Profile; admins also see Studio, before Profile. */
export type PhoneTab = "home" | "generate" | "studio" | "profile";

/** How the phone shell draws a route below 1024 (Phone shell 2127:3301). */
export interface PhoneChromeSpec {
  /** Root on a tab root, Pushed on a screen opened from one. */
  kind: "root" | "pushed";
  title: string;
  /** The tab that stays lit, or null on a focused flow (fill, a public
   * link, bulk fill, a Generate thread, quick edit), which hides the Tab
   * bar and puts its commit in the Action bar. */
  tab: PhoneTab | null;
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

/** The phone shell for a route, as the member or admin sees it. `screen`
 * is the screen the route shows (screenFor): a member on an admin route
 * sees Home. */
export function phoneChromeFor(route: Route, screen: Route["name"]): PhoneChromeSpec | null {
  if (screen === "portal") return { kind: "root", title: "Home", tab: "home" };
  switch (route.name) {
    case "generate":
      return route.threadId
        ? { kind: "pushed", title: "Chat", tab: null, back: { name: "generate" } }
        : { kind: "root", title: "Generate", tab: "generate" };
    case "generateHistory":
      return { kind: "pushed", title: "History", tab: "generate", back: { name: "generate" } };
    case "template":
      return { kind: "pushed", title: "Template", tab: null, back: { name: "portal" } };
    case "bulk":
      return {
        kind: "pushed",
        title: "Bulk fill",
        tab: null,
        back: { name: "template", templateId: route.templateId },
      };
    case "templateChat":
      return {
        kind: "pushed",
        title: "Chat",
        tab: null,
        back: { name: "template", templateId: route.templateId },
      };
    case "profile":
      return { kind: "root", title: "Profile", tab: "profile" };
    case "studio":
      return { kind: "root", title: "Studio", tab: "studio" };
    case "adminTemplates":
      return {
        kind: "pushed",
        title: "Create templates",
        tab: "studio",
        back: { name: "studio" },
      };
    case "newTemplate":
      return {
        kind: "pushed",
        title: "New template",
        tab: "studio",
        back: { name: "adminTemplates" },
      };
    case "templateHub":
      return {
        kind: "pushed",
        title: "Template",
        tab: "studio",
        back: { name: "adminTemplates" },
      };
    case "templateLink":
      return {
        kind: "pushed",
        title: "Public link",
        tab: null,
        back: { name: "templateHub", templateId: route.templateId },
      };
    case "builder":
      return {
        kind: "pushed",
        title: "Quick edit",
        tab: null,
        back: route.templateId
          ? { name: "templateHub", templateId: route.templateId }
          : { name: "adminTemplates" },
      };
    case "brandStudio":
      return route.category
        ? {
            kind: "pushed",
            title: BRAND_CATEGORY_LABEL[route.category] ?? "Brand Studio",
            tab: "studio",
            back: { name: "brandStudio" },
          }
        : { kind: "pushed", title: "Brand Studio", tab: "studio", back: { name: "studio" } };
    case "dashboard":
      return { kind: "pushed", title: "Insights", tab: "studio", back: { name: "studio" } };
    case "settings":
      return route.section
        ? {
            kind: "pushed",
            title: SETTINGS_SECTION_LABEL[route.section],
            tab: "profile",
            back: { name: "settings" },
          }
        : { kind: "pushed", title: "Settings", tab: "profile", back: { name: "profile" } };
    default:
      return null;
  }
}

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
