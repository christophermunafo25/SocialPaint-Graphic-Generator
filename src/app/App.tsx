import React, { useEffect, useState } from "react";
import { DevAuthProvider, useAuth } from "@/lib/auth/AuthContext";
import { SupabaseAuthProvider } from "@/lib/auth/SupabaseAuthProvider";
import { ProfileProvider } from "@/lib/account/ProfileContext";
import { stores } from "@/lib/stores";
import { AuthPage } from "./components/auth/AuthPage";
import { ConnectAppPage } from "./components/auth/ConnectAppPage";
import { useNeedsPassword, useRecovering } from "@/lib/auth/recovery";
import { BrandProvider, useBrand } from "@/lib/brand/BrandContext";
import { ColorSchemeProvider } from "@/lib/colorScheme";
import {
  RouterProvider,
  generatePageKey,
  screenFor,
  templateChatPageKey,
  useRouter,
} from "./router";
import { readCanvaReturn, takeCanvaConnectPending } from "@/lib/canvaReturn";
import { AppShell } from "./components/AppShell";
import { Page } from "./components/layout/Page";
import { DevBackendBanner } from "./components/DevBackendBanner";
import { ErrorState } from "./components/ErrorState";
import { LoadingPage } from "./components/LoadingPage";
import { Toast } from "./components/primitives";
import { Portal } from "./components/Portal";
import { TemplateUsePage } from "./components/TemplateUsePage";
import { BulkFillPage } from "./components/bulk/BulkFillPage";
import { GeneratePage } from "./components/generate/GeneratePage";
import { TemplateChatPage } from "./components/generate/TemplateChatPage";
import { GenerateHistoryPage } from "./components/generate/GenerateHistoryPage";
import { OnboardingFlow } from "./components/onboarding/OnboardingFlow";
import { useOnboardingServices } from "./components/onboarding/services";
import { AdminTemplates } from "./components/admin/AdminTemplates";
import { NewTemplatePage } from "./components/admin/NewTemplatePage";
import { TemplateHubPage } from "./components/admin/TemplateHubPage";
import { TemplateLinkPage } from "./components/admin/TemplateLinkPage";
import { TemplateBuilder } from "./components/builder/TemplateBuilder";
import { QuickEdit } from "./components/mobile/QuickEdit";
import { useNarrowViewport } from "@/lib/viewport";
import { BrandStudio } from "./components/admin/BrandStudio";
import { Dashboard } from "./components/admin/Dashboard";
import { SettingsAdmin } from "./components/admin/SettingsAdmin";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { setMonitoringContext } from "@/lib/monitoring";

/** The primitives sheet (/dev/ui). A production build replaces
 * import.meta.env.DEV with false, so neither the page nor its chunk ship. */
const DevUiPage = import.meta.env.DEV
  ? React.lazy(() => import("./dev/DevUiPage").then((m) => ({ default: m.DevUiPage })))
  : null;
/** Onboarding's steps on stand-in services (/dev/onboarding, PHASE-8B). */
const DevOnboardingPage = import.meta.env.DEV
  ? React.lazy(() =>
      import("./dev/DevOnboardingPage").then((m) => ({ default: m.DevOnboardingPage })),
    )
  : null;
/** The sign-in gate without Supabase (/dev/auth, PHASE-8B §9 D8). */
const DevAuthPage = import.meta.env.DEV
  ? React.lazy(() => import("./dev/DevAuthPage").then((m) => ({ default: m.DevAuthPage })))
  : null;
/** The approval page without Supabase (/dev/connect, migration 0057). */
const DevConnectPage = import.meta.env.DEV
  ? React.lazy(() => import("./dev/DevConnectPage").then((m) => ({ default: m.DevConnectPage })))
  : null;
/** One fidelity fixture on a bare page (/dev/render/:fixture, brand-system
 * PHASE-0). The fixtures load through this chunk alone, so a production
 * build ships none of them. */
const DevRenderPage = import.meta.env.DEV
  ? React.lazy(() => import("./dev/DevRenderPage").then((m) => ({ default: m.DevRenderPage })))
  : null;

/** Keeps the ambient error-report context current: route name, company id,
 * opaque user id, role. Ids and enums only — never email or name. */
function MonitoringBridge() {
  const { company, role, user } = useAuth();
  const { route } = useRouter();
  React.useEffect(() => {
    setMonitoringContext({
      route: route.name,
      companyId: company?.id,
      userId: user?.id,
      role: role ?? undefined,
    });
  }, [route.name, company?.id, user?.id, role]);
  return null;
}

/** Completes the Canva OAuth round-trip: the authorize redirect lands on
 * `/?canva_oauth=1&code=…&state=…`; this exchanges the pair server-side (the
 * PKCE verifier never left the Edge Function) and cleans the URL. */
function useCanvaOAuthReturn(companyId: string | undefined) {
  const [notice, setNotice] = React.useState<string | null>(null);
  // Read once, at first render. The router canonicalizes the URL in a mount
  // effect, which strips the code and state long before auth has produced a
  // company id, so reading the URL inside the effect below found nothing.
  // The raw query is parsed by readCanvaReturn because how Canva appends its
  // parameters to a redirect URL that already carries a query is not ours to
  // control (see src/lib/canvaReturn.ts).
  const [ret] = React.useState(() =>
    readCanvaReturn(window.location.search, takeCanvaConnectPending()),
  );
  const handled = React.useRef(false);
  React.useEffect(() => {
    if (!ret || !companyId || handled.current) return;
    handled.current = true; // the code is single-use; never exchange it twice
    window.history.replaceState({}, "", window.location.pathname);
    if (!ret.code || !ret.state) {
      setNotice("Canva connection was cancelled.");
      return;
    }
    stores.designImport
      .canvaConnectCallback(
        companyId,
        ret.code,
        ret.state,
        `${window.location.origin}/?canva_oauth=1`,
      )
      .then(() => setNotice("Canva connected. Open Auto-build to use it."))
      .catch((e) => setNotice(e instanceof Error ? e.message : "Canva connection failed."));
  }, [companyId, ret]);
  return { notice, dismiss: () => setNotice(null) };
}

/** Onboarding on the real services (PHASE-8B): first run with no
 * workspace, or the in-app Create company path. */
function Onboarding({ inApp }: { inApp: boolean }) {
  const services = useOnboardingServices();
  return <OnboardingFlow services={services} inApp={inApp} />;
}

/** The builder's route. Below 1024 a template opens in Quick edit (L13),
 * chosen when the route mounts, so a window that narrows never unmounts a
 * builder holding unsaved edits (the builder shows its own gate instead).
 * Quick edit hands over to the builder when the window widens, unless it
 * holds unpublished changes. */
function BuilderRoute({
  templateId,
  reflow,
  family,
}: {
  templateId: string | null;
  reflow: string | null;
  family: string | null;
}) {
  const narrow = useNarrowViewport();
  const [quick, setQuick] = useState(() => narrow && !!templateId);
  const [quickDirty, setQuickDirty] = useState(false);
  useEffect(() => {
    if (quick && !narrow && !quickDirty) setQuick(false);
  }, [quick, narrow, quickDirty]);
  if (quick && templateId) {
    return <QuickEdit templateId={templateId} onDirtyChange={setQuickDirty} />;
  }
  return (
    // The editor fills Main with its own bar and regions.
    <Page kind="bare">
      <TemplateBuilder templateId={templateId} reflowParam={reflow} familyParam={family} />
    </Page>
  );
}

/** /profile and /studio, the Profile and Studio tabs of the Tab bar that
 * L13 added and CJ took out (2026-12-15): links to them still land, on
 * Settings › Account and Create templates, without a history entry. */
function OldTabRedirect({ tab }: { tab: "profile" | "studio" }) {
  const { navigate } = useRouter();
  useEffect(() => {
    navigate(
      tab === "profile" ? { name: "settings", section: "account" } : { name: "adminTemplates" },
      { replace: true },
    );
  }, [tab, navigate]);
  return null;
}

function Screen() {
  const { loading, error, retry, company, role, user, backend } = useAuth();
  const brand = useBrand();
  const { route } = useRouter();
  const canvaReturn = useCanvaOAuthReturn(company?.id);
  const recovering = useRecovering();
  const needsPassword = useNeedsPassword(user?.id ?? null);

  // The dev sheet needs no account or workspace, so it renders before any
  // of the gates below.
  if (route.name === "devUi" && DevUiPage) {
    return (
      <React.Suspense fallback={null}>
        <DevUiPage />
      </React.Suspense>
    );
  }

  if (route.name === "devOnboarding" && DevOnboardingPage) {
    return (
      <React.Suspense fallback={null}>
        <DevOnboardingPage step={route.step} />
      </React.Suspense>
    );
  }

  if (route.name === "devAuth" && DevAuthPage) {
    return (
      <React.Suspense fallback={null}>
        <DevAuthPage view={route.view} error={route.error} />
      </React.Suspense>
    );
  }

  if (route.name === "devConnect" && DevConnectPage) {
    return (
      <React.Suspense fallback={null}>
        <DevConnectPage view={route.view} app={route.app} error={route.error} />
      </React.Suspense>
    );
  }

  if (route.name === "devRender" && DevRenderPage) {
    return (
      <React.Suspense fallback={null}>
        <DevRenderPage fixture={route.fixture} variant={route.variant} />
      </React.Suspense>
    );
  }

  if (loading) return <LoadingPage />;

  // A failed identity/membership load is an ERROR — never treat it as
  // "signed out" or "no company" (both would point the user at the wrong fix).
  if (error) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: "var(--surface-page)" }}
      >
        <ErrorState
          title="We couldn't load your account."
          detail="Check your connection and try again."
          onRetry={retry}
        />
      </div>
    );
  }

  // Real auth: no session → sign in / sign up. A password reset in progress
  // has a session (the link signs them in), so the gate stays on New
  // password until it's saved (recovery.ts, PHASE-8B §9 D5). An invite link
  // does the same for someone who has never had one.
  if (backend === "supabase" && (!user || recovering || needsPassword)) {
    const view = recovering ? "setPassword" : needsPassword ? "choosePassword" : "signin";
    return <AuthPage key={view} initialView={view} />;
  }

  // Same rule for the brand kit: don't render brand-aware screens against a
  // kit that failed to load.
  if (!brand.loading && brand.error) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: "var(--surface-page)" }}
      >
        <ErrorState
          title="We couldn't load your brand."
          detail="Check your connection and try again."
          onRetry={brand.retry}
        />
      </div>
    );
  }

  // No company for this identity (or "Create company") → onboarding.
  if (!company || route.name === "onboarding") {
    return <Onboarding inApp={!!company} />;
  }

  // An app asking to connect. After the gates, so a signed-out person signs
  // in at this same address and lands here, and outside the shell: it is one
  // question, not a page of the app.
  if (route.name === "connectApp") {
    return <ConnectAppPage key={route.authorizationId} authorizationId={route.authorizationId} />;
  }

  // A member on an admin-only route sees the gallery, with the address left
  // as it is (screenFor, router.tsx).
  const gated = screenFor(route, role) !== route.name;

  return (
    <AppShell>
      <div className="sp-shell-toast" aria-live="polite">
        <Toast
          open={canvaReturn.notice !== null}
          message={canvaReturn.notice ?? undefined}
          actionLabel="Dismiss"
          onAction={canvaReturn.dismiss}
        />
      </div>
      {/* The ROUTE boundary: a crash inside any screen leaves the shell and
          sidebar standing, so the user can retry or simply go somewhere
          else. Navigation resets a crashed boundary via resetKeys. */}
      <ErrorBoundary
        level="route"
        context={{ route: route.name }}
        resetKeys={[
          route.name,
          "templateId" in route ? route.templateId : null,
          "threadId" in route ? route.threadId : null,
        ]}
        fallback={(retry) => (
          <Page>
            <ErrorState
              title="This screen ran into a problem."
              detail="Everything up to your last save is safe. Try again, or head somewhere else from the sidebar."
              onRetry={retry}
            />
          </Page>
        )}
      >
        {(gated || route.name === "portal") && <Portal />}
        {route.name === "template" && <TemplateUsePage templateId={route.templateId} />}
        {!gated && route.name === "bulk" && <BulkFillPage templateId={route.templateId} />}
        {route.name === "generate" && (
          // Keyed per chat (PROMPT §11.1): opening another chat, or leaving
          // one for a new chat, starts from fresh state. Every new chat
          // shares the one key, so the template hint alone never remounts,
          // and neither does the page's own replace of /generate with
          // /generate/c/<id> once it has saved the chat (§9.8): the route
          // it navigates to is marked savedInPlace and keeps the new-chat
          // key, so the photo, the open editor and the caption picks stay
          // on screen. generatePageKey (router.tsx) says why in full.
          // Keyed per workspace too: a chat belongs to the company it was
          // started in, so switching workspace ends it (the unmount stops a
          // run in flight) and nothing written for one company is sent,
          // shown or saved under another.
          <GeneratePage key={`${company.id}:${generatePageKey(route)}`} threadId={route.threadId} />
        )}
        {route.name === "templateChat" && (
          // A template chat (template-chat PROMPT §12.1), keyed like the
          // Generate chat: per workspace, per template and per saved chat,
          // and not by the Edit details query.
          <TemplateChatPage
            key={`${company.id}:${templateChatPageKey(route)}`}
            templateId={route.templateId}
            threadId={route.threadId}
          />
        )}
        {route.name === "generateHistory" && <GenerateHistoryPage />}
        {!gated && route.name === "adminTemplates" && <AdminTemplates />}
        {!gated && route.name === "newTemplate" && <NewTemplatePage />}
        {!gated && route.name === "templateHub" && (
          <TemplateHubPage key={route.templateId} templateId={route.templateId} />
        )}
        {!gated && route.name === "templateLink" && (
          // A public link's focused page draws its own bar, like the editor.
          <Page kind="bare">
            <TemplateLinkPage
              key={`${route.templateId}:${route.linkId ?? "new"}`}
              templateId={route.templateId}
              linkId={route.linkId}
            />
          </Page>
        )}
        {!gated && route.name === "builder" && (
          // Keyed: the builder's saved-id and wizard state assume one
          // template per mount, and create-a-version navigates builder →
          // builder (the freshly duplicated copy).
          <BuilderRoute
            key={route.templateId ?? "new"}
            templateId={route.templateId}
            reflow={route.reflow ?? null}
            family={route.family ?? null}
          />
        )}
        {!gated && route.name === "brandStudio" && (
          <BrandStudio category={route.category} surface={route.surface} />
        )}
        {!gated && route.name === "dashboard" && (
          <Dashboard
            range={route.range}
            metric={route.metric}
            template={route.template}
            member={route.member}
            platform={route.platform}
          />
        )}
        {/* Not admin-only: members reach Account (and their workspaces).
            The page gates its own sections (settingsSections.ts). */}
        {route.name === "settings" && <SettingsAdmin section={route.section} />}
        {/* The Tab bar's old addresses (L13) move on to the pages that
            hold what they held. */}
        {(route.name === "profile" || (!gated && route.name === "studio")) && (
          <OldTabRedirect tab={route.name} />
        )}
      </ErrorBoundary>
    </AppShell>
  );
}

/** The local backend's warning bar, on every page but the fidelity render
 * page, which has to be the canvas alone. */
function DevBanner() {
  const { route } = useRouter();
  return route.name === "devRender" ? null : <DevBackendBanner />;
}

export default function App() {
  const AuthProvider = stores.backend === "supabase" ? SupabaseAuthProvider : DevAuthProvider;
  return (
    <ColorSchemeProvider>
      <AuthProvider>
        <ProfileProvider>
          <BrandProvider>
            <RouterProvider>
              <MonitoringBridge />
              <Screen />
              <DevBanner />
            </RouterProvider>
          </BrandProvider>
        </ProfileProvider>
      </AuthProvider>
    </ColorSchemeProvider>
  );
}
