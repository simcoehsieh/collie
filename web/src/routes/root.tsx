import { useEffect, useRef, useState } from "react";
import { rememberPanePictures } from "@/lib/project-picture";
import { reportPushPictureTrace } from "@/lib/push-picture-trace";
import {
  isRouteErrorResponse,
  Outlet,
  useLoaderData,
  useLocation,
  useMatches,
  useNavigation,
  useNavigationType,
  useParams,
  useRouteError,
  useRevalidator,
  useRouteLoaderData,
} from "react-router";

import { TriangleAlert } from "lucide-react";

import { useNavTrail } from "@/hooks/use-nav";
import { useSlotMemory } from "@/hooks/use-slot-memory";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { ActionsPaletteDoor } from "@/components/actions-palette";
import { AsksAnswerDoor } from "@/components/asks-answer-door";
import { readAgentLaunch } from "@/lib/agent-startup";
import { usePolling } from "@/hooks/use-polling";
import { usePollBusy } from "@/hooks/use-poll-busy";
import { useBusyWhile } from "@/lib/busy";
import { useAgentTransitions } from "@/hooks/use-transitions";
import { useNotificationSweep } from "@/hooks/use-notification-sweep";
import { usePushSetup } from "@/hooks/use-push";
import { useConnectionLost } from "@/hooks/use-connection-lost";
import { useHotkeys } from "@/hooks/use-hotkeys";
import { HotkeysSheet } from "@/components/hotkeys-sheet";
import { UpdateRibbon } from "@/components/update-ribbon";
import { UpdateRunStrip } from "@/components/update-run-strip";
import { useOptionalUpdateScreen } from "@/components/update-screen-provider";
import { ConnectionBanner } from "@/components/connection-banner";
import { AppHeaderHost } from "@/components/app-header";
import { StripHost } from "@/components/ui/strip-host";
import { ReportDoor } from "@/components/report-door";
import { FORK_REPORT_ON } from "@/lib/fork-shape";
import { NewOverHost } from "@/components/new-over";
import { CrewProvider } from "@/components/crew-provider";
import { MeowMark } from "@/components/meow-mark";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { TourHost } from "@/components/tour-sheet";
import { KeyboardHintCard } from "@/components/keyboard-hint-card";
import { ShortcutBarHost } from "@/components/shortcut-bar-host";
import { ShortcutHintLayer } from "@/components/shortcut-hint-layer";
import { ShortcutHelpDoor } from "@/components/shortcut-help-door";
import { TrickFloatLayer } from "@/components/trick-float-layer";
import { describeThrownError } from "@/lib/api-error-message";
import { findPane, isMultiHost, leadHost, paneRowKey, sessionsOnHost } from "@/lib/hosts";
import { homePath } from "@/lib/nav";
import { scopeFromUrl } from "@/lib/session";
import { noteLeadName, noteSnapshotCrew, noteSnapshotRun } from "@/lib/update-run-store";
import { PANE_ROUTE_ID, type HomeData, type PaneData } from "@/lib/loaders";
import { countAlerting, worstTriage, type TriageKey } from "@/lib/triage";
import { showBadge } from "@/lib/app-badge";
import { useNotifyPrefs } from "@/hooks/use-notify-prefs";
import type { MarkState } from "@/components/meow-mark";
import type { AgentView } from "@/lib/types";
import { t } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";

const NO_TRICK_SESSIONS: readonly AgentView[] = [];

/**
 * The "last seen" stamp the ONE connection surface should show — the stamp of the data actually on
 * screen, which is not always the snapshot's.
 *
 * A cold boot straight into a pane re-renders that pane's mirror from the write-through cache, and
 * the two stamps can be hours apart: the operator last opened the pane at 12:05 and left the
 * dashboard polling until 14:32. Dating that 12:05 terminal text "last seen 14:32" is the same
 * dishonesty this whole change removes, one level down — so while a stale mirror is the thing being
 * read, the mirror's own stamp wins, undated included (an undatable mirror says nothing rather than
 * borrowing a number that isn't about it).
 *
 * A stale pane with NO text is not a case: nothing old is on screen, so the herd's stamp is the
 * honest one. Live pane data likewise falls through — the pane is current, and the banner is then
 * describing whatever the snapshot is doing.
 */
export function shownLastSeenAt(home: HomeData, pane: PaneData | undefined): number | undefined {
  if (pane?.error && pane.text) return pane.lastSeenAt;
  return home.lastSeenAt;
}

/** Which direction a route arrives from — the value of `data-route-enter`, drawn by skin.css. */
export type RouteEnter = "push" | "pop" | "modal";

/**
 * FORK: THE KIND OF NAVIGATION, NOT JUST THE FACT OF ONE.
 *
 * Every route entrance used to be the same 6px rise, so pushing into a pane, popping back to the
 * dashboard and opening Settings looked identical. On a phone, direction is how you know where you
 * are; its absence is the loudest "this is a website" tell an app has.
 *
 * Three answers and no fourth:
 *   • `modal` — Settings and the Overview. Both are places you look at and come back from rather
 *     than places you go, and neither has a sibling at its own level, so a sideways slide would be
 *     claiming a hierarchy that isn't there. They rise.
 *   • `pop` — the browser's own Back (navigation type POP: the swipe gesture, the hardware key, the
 *     header's home button through `navigate(-1)`), or any move to a SHALLOWER path. Comes from the
 *     left, which is where the thing you are returning to went.
 *   • `push` — everything else, including equal depth. Equal depth matters more than it looks: a
 *     pane→pane hop must resolve to the SAME value as the navigation that opened the first pane, or
 *     the attribute changes under a wrapper React deliberately does not remount and the entrance
 *     replays on a hop that moved nothing (routes/root.tsx keys by route KIND for exactly that
 *     reason).
 *
 * Pure, and exported, because the whole of this decision is four comparisons and the wrong answer
 * is invisible in a screenshot — it only shows up as the screen sliding the wrong way.
 */
export function routeEnter(
  routeKind: string,
  navigationType: string,
  depth: number,
  previousDepth: number,
): RouteEnter {
  if (routeKind === "settings" || routeKind === "overview") return "modal";
  if (navigationType === "POP") return "pop";
  return depth < previousDepth ? "pop" : "push";
}

/**
 * Whether what the connection surface describes is the SAVED COPY (M46 spec 10), by the same rule as
 * {@link shownLastSeenAt}: the stale pane's own flag while its mirror is what is read, else the herd's.
 */
export function shownStale(home: HomeData, pane: PaneData | undefined): boolean {
  if (pane?.error && pane.text) return pane.stale === true;
  return home.stale === true;
}

// The data root: owns the snapshot loader, drives polling, and fans the herd out to the child
// routes (home + pane detail) via the router's loader data. Mounted only while unlocked (the
// idle-lock in App swaps the whole RouterProvider out), so polling pauses when the app is locked.
// FORK: triage bucket -> what the mark shows. The two vocabularies are deliberately not the same
// size: `recent` is ORDERING, not urgency, so it lands on the rest drawing, and the
// three buckets that mean something is happening each get their own. Written as a Record so a new
// bucket in lib/triage.ts fails this file at compile time rather than silently falling through to
// idle — a herd state the mark quietly stops reporting is the worst failure this feature has.
const HERD_MARK = {
  needs: "blocked",
  ready: "done",
  working: "working",
  recent: "idle",
} satisfies Record<TriageKey, MarkState>;

export function RootLayout() {
  // SAFETY: this component IS the root route's element, and `rootLoader` — the loader `router.tsx`
  // pairs with it — returns `HomeData`. React Router types `useLoaderData()` as `unknown` in data
  // mode; the element does not mount until its own loader has resolved.
  const data = useLoaderData() as HomeData;
  // The update reading, owned above the router (`components/update-screen-provider.tsx`). Read here
  // rather than inside the strip so the band's children stay a plain list of facts.
  const updateScreen = useOptionalUpdateScreen();
  // useParams accumulates params from matched child routes, so `paneId` is set when the
  // `/pane/:paneId` child is active. useAgentTransitions uses it to suppress a notification for the
  // pane you're already looking at.
  const { paneId } = useParams();
  const pathname = useLocation().pathname;
  const routeKind = pathname.split("/")[1] ?? "";
  // FORK: which way the next entrance slides. The depth of the path the operator is LEAVING is the
  // only thing this needs that the router does not already hand over, so it is one ref updated in an
  // effect — read during render (the value from the last committed route), written after paint.
  const depth = pathname.split("/").filter(Boolean).length;
  const previousDepth = useRef(depth);
  const enter = routeEnter(routeKind, useNavigationType(), depth, previousDepth.current);
  useEffect(() => {
    previousDepth.current = depth;
  }, [depth]);
  // The active pane's loader data, or undefined when a pane isn't the active route — the router
  // already carries both stamps, so dating the bar by what's on screen needs no store of its own.
  // SAFETY: PANE_ROUTE_ID names the route whose `loader` is paneLoader (router.tsx pairs the two),
  // so the only value that can appear under that id is the PaneData that loader returned.
  const pane = useRouteLoaderData(PANE_ROUTE_ID) as PaneData | undefined;
  // FORK: a loader that answered from cache on a navigation (`pending`) is owed its real read at
  // once — not on the next poll tick, which can be 6s away on an idle herd. One effect for every
  // loader on the poll loop, because the flag means the same thing on each of them and revalidate()
  // re-runs every active loader. Read off the matches rather than by route id, so a loader that
  // gains the flag (settings, crew) is covered without this file naming it. History is NOT here on
  // purpose: it opts out of revalidation, and its own view re-reads on the flag.
  const matches = useMatches();
  // SAFETY: a match's `data` is whatever its loader returned, typed `unknown` by React Router; every
  // loader in router.tsx returns one of the lib/loaders.ts shapes, and each of those declares
  // `pending?: boolean` with the same meaning — so reading that one optional field is the contract
  // those loaders share, and a loader without it simply answers undefined.
  const pendingRead = matches.some((m) => (m.data as { pending?: boolean } | undefined)?.pending === true);
  const { revalidate } = useRevalidator();
  useEffect(() => {
    if (pendingRead) void revalidate();
  }, [pendingRead, revalidate]);

  // The scope rides along so a "look now" on foreground lands on the machine and session the page is
  // actually showing — a refresh aimed at the lead would leave a peer's herd exactly as stale.
  const location = useLocation();
  const launch = paneId === undefined ? undefined : readAgentLaunch(location.state, paneId, data.scope);
  const pollMs = usePolling(data, paneId, data.scope, undefined, launch?.id);
  // Surface the busy bar when a navigation or a poll runs slow, each against its own threshold —
  // routine fast polls/navigations stay invisible. Mounted here so the whole app shares one
  // detector inside the router context.
  usePollBusy();
  // The Collie mark's orbit turns for the whole of a route navigation — a tap the operator is
  // waiting on a loader for. NO THRESHOLD here, unlike the bar above: the bar is a strip that
  // appears, so it waits 500ms rather than flash on every fast tap, while the orbit is already on
  // screen and only changes speed and chroma. The mark carries its phase across that change
  // (lib/busy.ts states it at `useBusyWhile`), so a 120ms navigation reads as a short
  // accelerate/decelerate rather than a flicker, and delaying it would only make the fast case —
  // the common one — say nothing at all.
  useBusyWhile(useNavigation().state !== "idle");
  // The history the tab has walked, for the Files breadcrumb's pop (lib/nav-trail.ts).
  useNavTrail();
  // The desktop keyboard shortcuts (M108): one listener for the whole app, on the machine and session in view.
  useShortcuts(pane?.scope ?? data.scope);
  // Which pane this tab reopens on, when it came through `/slot/<n>` (lib/slots.ts).
  useSlotMemory();
  // The open pane as a ROW, so a peer's pane that shares its id is not silenced along with it.
  const openPane =
    paneId === undefined
      ? undefined
      : findPane(data.agents, paneId, pane?.scope ?? data.scope, data.servers, data.sessions);
  useAgentTransitions(data.agents, openPane ? paneRowKey(openPane) : null);
  // THE APP ICON'S COUNT, CORRECTED FROM EVERY SCREEN. FORK (1.25 merge): upstream's worker sums every
  // slot on each push and its open dashboard writes the count (routes/home.tsx, same rule as here). This
  // install's only push target is an iPhone, and the bridge sends Apple no retraction (bridge/push.ts
  // `isApplePushEndpoint`), so the count a read lowers reaches the icon only from an open page; the
  // fork's own corrector ran here for that reason, and keeps doing it on upstream's terms: the alerts
  // the bridge has out (`countAlerting` by the notification kinds), written only when this page holds
  // the whole herd, so it never undercuts the worker's sum across sessions and machines.
  const { prefs: notifyKinds } = useNotifyPrefs();
  const alerting = notifyKinds === null ? null : countAlerting(data.agents, notifyKinds);
  const wholeHerd =
    data.viewAll ||
    (!isMultiHost(data.servers) && sessionsOnHost(data.sessions ?? [], data.scope, data.servers).length <= 1);
  useEffect(() => {
    if (alerting !== null && wholeHerd) void showBadge(navigator, alerting);
  }, [alerting, wholeHerd]);
  // FORK: desktop shortcuts (hooks/use-hotkeys.ts), OFF since the 1.30.1 merge: upstream 1.30's keyboard
  // (`useShortcuts` above, Herdr's keys, configurable) answers the same keys (j/k, the palette's chord), and
  // two listeners would move twice per press. The hook stays mounted for its help sheet's state.
  const hotkeys = useHotkeys(data, false);
  // FORK: the herd in one word, for the mark in the header of every screen (components/meow-mark.tsx
  // says what the drawing does with it). `worstTriage` is the app's existing "what is the most urgent
  // thing in this set" — the same function the tab and space chips advertise themselves with — so the
  // mark can never disagree with the dots under it. Derived HERE because this is where the snapshot
  // is, and passed down as a prop; the header deriving it again would be a second answer.
  // `null` is an empty herd, which has nothing to report: idle, the rest drawing.
  const herd: MarkState = HERD_MARK[worstTriage(data.agents) ?? "recent"];
  // A notification whose clear the bridge skipped (its daily budget, bridge/push.ts rule 4) closes here
  // instead, once a live snapshot says nothing waits on it any more.
  useNotificationSweep(data);
  // Which picture each pane shows (ADR 0160), for the next cold open and for a push's icon.
  // The lead's id goes with it: a push from the lead's own session names no host, so the worker's map does not either.
  const agents = data.agents;
  const lead = leadHost(data.servers);
  useEffect(() => {
    rememberPanePictures(agents, lead);
  }, [agents, lead]);
  // The worker's last push picture verdict goes to the bridge's log once per page life (lib/push-picture-trace.ts).
  useEffect(() => {
    void reportPushPictureTrace();
  }, []);
  // THE PUSH RACE. `usePushSetup` can raise the browser's permission prompt on its own, behind the
  // tour's backdrop, so it waits until the tour has decided it is not showing. "pending" is what
  // makes this correct rather than racy: a child's effect runs before the parent's, but the state it
  // sets is not visible to the parent's effect in the same commit, so a `paused` that started false
  // would fire the prompt before `TourHost` had decided anything.
  const [tourDecision, setTourDecision] = useState<"pending" | "open" | "closed">("pending");
  usePushSetup(tourDecision !== "closed");

  // TWO FACTS PUBLISHED OUT OF THIS ROUTER, and nothing mounted (M28/01). The update screen lives in
  // `App.tsx`, beside the wrapper it makes inert, so it has no loader data and no `CrewProvider` — and
  // it needs the snapshot's run record and this machine's own name. Both go into
  // `lib/update-run-store.ts`, which is the one place the run is reconciled. A component rendered here
  // would be a descendant of the node the sheet makes inert, which is the arrangement the sheet exists
  // to avoid.
  const leadName = data.servers?.find((server) => server.isLead)?.name ?? null;
  useEffect(() => {
    noteLeadName(leadName);
  }, [leadName]);
  const snapshotRun = data.update?.run;
  useEffect(() => {
    noteSnapshotRun(snapshotRun);
  }, [snapshotRun]);
  // And a THIRD, since M32: the legs that ride the status. A peers-only run writes no record, so the
  // run above says nothing about it, and the screen learns of it from these. The store stamps each
  // one on receipt and tells its readers only when what the crew says has changed.
  const snapshotUpdate = data.update;
  useEffect(() => {
    noteSnapshotCrew(snapshotUpdate);
  }, [snapshotUpdate]);

  // A viewport-height flex column: the header bar, then the ribbon band's zero-height anchor, and
  // the active route fills the rest (each route root is `min-h-0 flex-1`). The band hangs from the
  // anchor as an overlay (`ui/strip-host.tsx`): it covers the top of the route while a strip shows
  // and reserves no space, so an outage moves nothing.
  return (
    // The crew roster is published here, at the data root, so every surface below — including sheets
    // portalled out to document.body — can answer "which machine?" without a prop chain. With no crew
    // the provider publishes the solo value and nothing downstream renders any host chrome.
    //
    // `ts` and the poll cadence ride along for tier-2 (lead↔peer) health: §10.2 presents a member
    // stale once the lead's last receipt from it is older than `3 × pollMs` (capped at 15s), and
    // the number is the one `usePolling` above RETURNS — the gap it is actually running on, not a
    // second derivation of it, so the tolerance can never be computed against a cadence we aren't
    // using. That mattered more once the cadence gained inputs beyond the snapshot (#156).
    <CrewProvider servers={data.servers} sessions={data.sessions} ts={data.ts} pollMs={pollMs}>
      {/* The first-launch tour, and the one component on this shelf that usually renders nothing. It
          is the GATE as well as the sheet: it reads the per-device store, opens once on the first
          real snapshot, marks itself seen before the first slide paints, and reports what it decided
          so the push setup above can hold its prompt back. It sits beside the band rather than
          inside it because it is not a strip: it covers the screen, it does not share the top of
          it. */}
      <TourHost home={data} onDecision={setTourDecision} />
      {/* Report a problem (ADR 0123): the one sheet the composer's card, the pane menu and Settings open
          through lib/report/store.ts. Renders nothing until the first open, and loads the sheet then.
          FORK: not mounted while FORK_REPORT_ON is off (lib/fork-shape.ts). */}
      {FORK_REPORT_ON && <ReportDoor />}
      {/* New over the screen it was called from, on a large screen (components/new-over.tsx). */}
      <NewOverHost />
      {/* `relative` makes this column the containing block of last resort, so its `overflow-hidden`
          also clips an absolute element no closer box contains (an `sr-only` word deep in a list).
          Without it such an element grew the DOCUMENT, and the page scrolled under the header
          (1.27.1). Its box is the viewport's, so nothing that was placed against the page moves.
          FORK: `.app-viewport` (index.css) is the column — the 100dvh the skin measures, not a utility. */}
      <div className="app-viewport relative flex flex-col overflow-hidden">
        {/* THE ONE HEADER, and the first thing on the screen in every state. It survives a
            navigation because it is rendered HERE rather than inside `<Outlet/>`: all six routes used
            to mount their own copy, and a header inside the outlet unmounts and remounts on every
            route change. That restarted the Collie mark's 37 CSS animations at zero each time, the
            operator's report, and rebuilt every gradient, filter and mask id in the drawing with it.
            It is one shell now, mounted once for the life of the app, and each route portals its own
            items into it via `<RouteHeader/>`.

            It WRAPS everything below it rather than sitting beside it, which is the structural half
            of the fix: there is no arrangement of this app in which a route mounts without a header
            above it, and `<RouteHeader/>` throws outside the host rather than quietly rendering
            nothing. `bridge`, `error` and the saved-copy stamp are read here, once, off the root
            snapshot, and they are the same three the ConnectionBanner below is given, so the dog and
            the ribbon cannot disagree. The header owns the safe-area inset unconditionally, because
            nothing ever paints above it. */}
        <AppHeaderHost bridge={data.bridge} error={data.error} herd={herd} lastSeenAt={shownLastSeenAt(data, pane)}>
          {/* THE BAND, an overlay hung from the header's bottom edge, and the rule that there is
              only ever one strip in it. Four facts can be true at once: the auth refusal, a lost
              connection, a degraded one, an update on offer. None of them excludes another, so the
              host arbitrates. Which fact beats which is `lib/strip-priority.ts`, a fact about this
              app, deliberately not about `ui/`.

              Its home moved twice on 2026-10-07. Above the header, it made the whole page, bar
              included, jump down when an outage appeared. In flow under the bar, it still shoved the
              pane strip and the dashboard's filter row down. Now the host renders a zero-height
              anchor right after the header, and the band is absolutely positioned from it at
              `z-30`: it COVERS whatever sits under the bar while a strip shows, and nothing moves.
              Neither the bar nor the anchor scrolls: this column is `overflow-hidden` at the
              viewport's height and every route scrolls inside its own region, so route content
              passes under the band.

              The three features below register into it and render nothing where they sit. The band's
              anchor comes first, then the host's other child, the route. */}
          <StripHost>
            {/* THE update band, and the only one: a release on offer, a confirm just tapped, a run
                in flight, a new bridge this bundle is behind, and peers following, one row that says
                whichever of those is true. Mounted unconditionally so the bundle self-updater's
                controller runs (and can auto-update) for the app's lifetime; it registers no slot
                when it has nothing to say. */}
            <UpdateRibbon />
            {/* A RUN THIS DEVICE DID NOT ASK FOR, as one line. The sheet that takes the screen is
                mounted in `App.tsx`, outside the router; only its collapsed form belongs in the
                band, and `useOptionalUpdateScreen` is how the one reading reaches across that
                boundary. It was a bar pinned to the bottom of the viewport until 2026-09-20, which on
                a pane screen is where the composer's input row is. `null` here is a tree with no App
                above it, a unit test or the playground, and that renders no strip, which is
                correct. */}
            {updateScreen !== null && <UpdateRunStrip screen={updateScreen} />}
            {/* The app's ONE connection surface: a thin bar that stays hidden while healthy, appears
                amber "reconnecting…" only after ≥4s of sustained trouble (the flicker fix), escalates
                to a red "not connected" cause + Retry/Reload at ≥15s, and flashes green on recovery.
                Reads the same shared-clock signals as the header dog, so the two always agree. */}
            <ConnectionBanner
              bridge={data.bridge}
              muxFault={data.muxFault}
              host={data.scope.host}
              error={data.error}
              authError={data.authError}
              lastSeenAt={shownLastSeenAt(data, pane)}
              stale={shownStale(data, pane)}
            />
            {/* FORK: the route's entrance, kept over upstream's `ScreenTransition` (which only knew
                pane-in / pane-out; the fork deleted it). Keyed by the KIND of route (dashboard / space /
                pane / settings / crew), so a dashboard→pane tap replays the entrance in skin.css while a
                pane→pane hop — which must keep DetailRoute mounted (routes/detail.tsx) — does not
                remount anything. The attribute's VALUE says which way (see `routeEnter` above): push
                slides in from the right, pop from the left, modal rises. */}
            <div key={routeKind} data-route-enter={enter} className="flex min-h-0 flex-1 flex-col">
              <Outlet />
            </div>
          </StripHost>
        </AppHeaderHost>
        <HotkeysSheet open={hotkeys.helpOpen} onClose={() => hotkeys.setHelpOpen(false)} />
      </div>
      {/* The floating pictures of the tricks (the `float` place): one layer over the page, under the toast and the
          sheets, tap-through. It draws on the Dashboard and a session only, and stays out of the way of every card. */}
      <TrickFloatLayer pane={openPane} trickSessions={data.trickSessions ?? NO_TRICK_SESSIONS} />
      {/* The desktop shortcuts' two surfaces (M108): the mode bar along the foot of the window while the
          prefix or a sticky mode is active, and the shortcut list's sheet, which the `help` action and the
          Settings row open. Both read the keymap that `useShortcuts` above publishes. */}
      <ShortcutBarHost />
      {/* Each control an action key would press wears that key while the prefix waits (components/shortcut-hint-layer.tsx). */}
      <ShortcutHintLayer />
      <ShortcutHelpDoor />
      {/* The Actions palette (ADR 0165): one searchable list of this screen's commands and the panes to go
          to, opened by the Belt's Actions button, the header buttons and `prefix+g`. */}
      <ActionsPaletteDoor scope={pane?.scope ?? data.scope} openPane={openPane} />
      {/* The action "Answer the next ask" (components/asks-answer-door.tsx): offered on every screen while an ask is open. */}
      <AsksAnswerDoor />
      {/* The one-time hint for a device that has shown a hardware key press: a card at the top right,
          below the header (components/keyboard-hint-card.tsx). */}
      <KeyboardHintCard />
    </CrewProvider>
  );
}

// Shown once, on the very first load, while the snapshot loader resolves (SPA hydration). This is the
// router's HydrateFallback, so it stays mounted until the FIRST loader run settles — and over a dead
// tailnet that initial fetch can hang well past its timeout (or forever on a WebView without
// AbortSignal.timeout). Left as-is, a PWA reopened while the host is unreachable would bloom the mark
// on "Connecting…" indefinitely, with no way to retry. So once we've been stuck here for
// CONNECTION_LOST_MS (the same wall-clock threshold as the in-app prompt — `connecting` is trivially
// true the whole time we're mounted), the splash escalates to an honest, actionable "Not connected"
// state: the mark stills, the copy says we can't reach Collie, and a Retry
// re-runs the loaders from scratch (a full reload clears most transient failures). Below the
// threshold it's unchanged.
export function BootSplash() {
  useLocale();
  const stuck = useConnectionLost(true);
  if (!stuck) {
    return (
      <div className="app-viewport flex flex-col items-center justify-center gap-3 text-muted-foreground">
        {/* The bloom: the same mark as the rest state below, but turning and at full chroma. It is
            a COLOUR as well as motion, which is the half a reduced-motion reader still gets —
            `prefers-reduced-motion` stops the orbit and cannot stop the accents. `paper` is this
            screen's ground, `bg-background`, the knockout that puts a near-side bead in front of
            the head. The "Connecting…" copy below carries the accessible meaning, so
            the mark is decorative.
            FORK: `text-foreground`, and it is a fix rather than a flourish. This screen's own colour
            is --muted-foreground (the caption's), the mark drew in `currentColor`, and so the first
            thing the app ever shows was painted in the token reserved for text you are not meant to
            read. The CURSOR stays --primary — `loading` sets --cm-a1 — which keeps the one moving
            stroke as the one accented stroke, exactly as index.html's first-paint splash now does.
            `data-slot` is for the caption's own fade in skin.css; this element takes no animation
            of its own, because the hand-off is played by the ARRIVING header mark (see there). */}
        <MeowMark size={64} weight="header" loading paper="var(--background)" className="text-foreground" />
        <span data-slot="boot-caption" className="text-sm">{t("error.boot.connecting")}</span>
      </div>
    );
  }
  return (
    <div className="app-viewport flex flex-col items-center justify-center gap-3 p-6 text-center">
      {/* Rest = the Collie mark still, muted (grayscale + dimmed) to read asleep
          — never the gallop's own rest frame, whose full-stretch mid-stride pose looks frozen
          mid-run. No `loading`: we have stopped trying, and a blooming mark would say otherwise.
          `paper` is this screen's ground, `bg-background`, which is the knockout colour that puts a
          near-side bead in front of the head. The "Not connected" copy below carries the accessible
          meaning, so the mark is decorative. */}
      <MeowMark size={64} weight="header" paper="var(--background)" className="opacity-40 grayscale" />
      <p className="font-medium text-foreground">{t("error.boot.title")}</p>
      <p className="max-w-xs text-sm text-muted-foreground">{t("error.boot.body")}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="text-sm underline underline-offset-4"
      >
        {t("error.boot.retry")}
      </button>
    </div>
  );
}

// Last-resort recovery screen for a render-phase error or a loader throw — a full reload re-runs the
// loaders from scratch, which clears most transient failures.
//
// FORK — AND IT IS THE NOT-FOUND SCREEN TOO. There is no splat route in router.tsx and there should
// not be one: an address that matches nothing already arrives here as a 404 ErrorResponse, so a
// `path: "*"` would only be a second door onto the same room. What it needs is to stop calling that
// "Something went wrong / Unknown error" — a mistyped URL is not a crash, and "Unknown error" is the
// app admitting it did not look. `isRouteErrorResponse` is that look.
//
// The screen itself was a red line, a muted line and "Reload" as a BARE UNDERLINED LINK — the only
// underlined link in an app where every other action is a button. It is now the house empty state
// with a solid-primary action: a screen with nothing else on it is the one place in the app where
// the accent is unambiguous.
// Reload home, but stay on the machine and in the session you were in (read from the LIVE URL, since
// the router context may be the throwing one). Lead + primary → "/". Module scope because it closes
// over nothing — the throwing render is the last place to allocate a fresh closure per paint.
function goHome(): void {
  window.location.assign(homePath(scopeFromUrl(window.location.href)));
}

export function RootError() {
  useLocale();
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  // An ApiError knows the bridge's code and can therefore say the refusal in the operator's
  // language; anything else (a render-phase throw, a router error) keeps its own message.
  const message = error instanceof Error ? describeThrownError(error) : t("error.root.unknown");
  return (
    <div className="app-viewport flex flex-col items-center justify-center">
      {notFound ? (
        <EmptyState
          heading={t("error.notFound.title")}
          body={t("error.notFound.body")}
          action={
            <Button size="lg" onClick={goHome}>
              {t("empty.goToDashboard")}
            </Button>
          }
        />
      ) : (
        <EmptyState
          mark={<TriangleAlert className="size-7 text-destructive" />}
          heading={t("error.root.title")}
          body={t("error.root.body")}
          // The machine's own words, as a QUOTE rather than as prose the app wrote — the previous
          // screen set them in the same muted body type as its own sentence, so "Unknown error"
          // read as something Collie had decided rather than something it had been handed.
          detail={message}
          action={
            <Button size="lg" onClick={goHome}>
              {t("error.root.reload")}
            </Button>
          }
        />
      )}
    </div>
  );
}
