import { FORK_UPDATE_POLICY } from "../../../fork/update-policy";

// Like the fork's other shape gates, upstream tests keep exercising the upstream flow. Fork
// behavior tests explicitly enable this gate; the CLI classification reads the policy itself.
export const MAINTAINER_MANAGED_UPDATES: boolean =
  FORK_UPDATE_POLICY.maintainerManaged && import.meta.env.MODE !== "test";

export function upstreamReleaseUrl(version: string): string {
  return `https://github.com/AltanS/collie/releases/tag/v${encodeURIComponent(version.replace(/^v/, ""))}`;
}

// FORK: THE PANE HEADER IS ONE TAP (2026-10-08, at the 1.17 merge). Upstream 1.17.0 split the header's
// identity block into two buttons — the name line opens Pane settings, the place line opens the space.
// This install keeps the block as one target that opens the space, as it was: the split is a restyle
// of a screen the operator already uses by feel, and Pane settings stays on the ⋮ menu. Off here,
// components/agent-chat.tsx routes the name line's tap to the space too. Tests run with the split.
export const FORK_HEADER_NAME_TAP_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO LOST BADGE ON THE HEADER MARK (2026-10-11, at the 1.19 merge). Upstream 1.18.0 made the
// connection strip dismissable and put a badge on the mark so the state survives the dismissal. This
// install keeps the fork's four-cause banner, which is not dismissable, and the mark already dims and
// greys while lost, so the badge would be a second signal for a state already on screen. Off here,
// components/collie-home.tsx draws no badge. Tests run with it.
export const FORK_MARK_LOST_BADGE_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO BRANCH ON THE DASHBOARD ROW OR THE PANE HEADER (2026-10-11, at the 1.19 merge). Upstream
// 1.18.0 leads every dashboard row's second line with the pane's git branch, and adds it after the
// workspace in the pane header. The row's standing shape is one line per pane (FORK.md), and the
// header's second line is the workspace and the model (the operator's call, 2026-09-17). Off here,
// components/agent-card.tsx and agent-chat.tsx draw no branch; the Files header still names it.
// Tests run with it.
export const FORK_BRANCH_LABEL_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO MODEL TAG IN THE PANE'S CORNER (2026-10-11, at the 1.19 merge). Upstream 1.19.0 labels the
// mirror's bottom-right corner with the agent's model. This install already shows the model and its
// effort on the header's second line (lib/model-label.ts), so the corner would say it twice. Off here,
// components/agent-chat.tsx draws no ModelTag. Tests run with it.
export const FORK_MODEL_TAG_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO NEW PAGE (operator, 2026-10-11, at the 1.19 merge: 「New 頁：不要」). Upstream 1.19.0 starts
// agents, commands and worktrees from one page at /new, reached from the SPACES header's folder button,
// a pane's "New agent on a branch" and the empty dashboard's "Start your first agent" (it also folded
// away the old new-space sheet those doors used to open). Off here: routes/home.tsx and
// components/agent-chat.tsx pass none of the three doors, and space-overview.tsx draws no folder button
// without one. The route itself stays in the router, unreachable from the app. Tabs still open from
// the tab strip's "+" (a launcher on its hold). Tests run with the page.
export const FORK_NEW_PAGE_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO TASKS PILL ON THE BELT (2026-10-22, at the 1.23 merge). Upstream 1.23.0 adds a "Tasks
// done/total" pill to the actions belt that opens the pane's task list. The belt keeps its own set of
// verbs (lib/belt-pins.ts says why the operator wants nothing extra there), and the terminal-first pane
// already shows the agent's own task list on screen. Off here, components/actions-row.tsx draws no
// Tasks pill; the bridge still serves the list. Tests run with it.
export const FORK_BELT_TASKS_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO SCREEN PILL ON THE BELT (2026-10-22, at the 1.23 merge). Upstream 1.22.0 adds a Screen pill
// that shows the terminal's raw rows without cards. The pane here opens on the terminal already
// (lib/pane-view.ts), so the pill would be a second door to the view the pane is in. Off here, the belt
// draws no Screen pill; a contested read's notice still names the terminal view. Tests run with it.
export const FORK_BELT_SCREEN_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO THEME PICKER (2026-10-22, at the 1.23 merge). Upstream 1.22.0 ships four themes (Collie,
// Nightwatch, Daylight, Harbour) with import and export, picked from Settings. This install's look is
// the fork's redesign (FORK.md, "The redesign": skin.css and lib/design.ts), which the new themes do
// not know and would draw over. Off here, Settings shows no Theme select, import or export, and the
// app stays on the default theme under the fork's skin. Tests run with the picker.
export const FORK_THEMES_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO VIEWPORT LINE UNDER THE BUILD STAMP (2026-10-22, at the 1.23 merge). Upstream 1.20.0 shows
// `vp inner/visual/screen` under the stamp on every dev build. This install's live build is always a
// `-dev` build, so the line would stay on the phone. Off here, components/build-stamp.tsx draws none.
export const FORK_VIEWPORT_STAMP_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO REPORT A PROBLEM (2026-11-02, at the 1.25 merge). Upstream 1.24.1 adds a sheet that files a
// GitHub issue on AltanS/collie from the phone, a card that offers it after three failed sends, a door
// in the pane menu and in Settings, and a Report button on the unreadable-dialog card. This install runs
// a fork build, so an issue filed from it would land upstream describing code upstream does not ship.
// Off here, none of the doors, the card or the button are drawn; the bridge still answers
// `/api/report/context`. Tests run with it.
export const FORK_REPORT_ON: boolean = import.meta.env.MODE === "test";

// FORK: THE LARGE-SCREEN LAYOUT IS ON (2026-11-02, at the 1.25 merge). Upstream 1.24.0 turns the pane
// screen into a sidebar beside a row of panes on any window at least 600px wide and 480px tall, which
// here means every desktop browser that opens Meow. The sync report recommended it off, since upstream
// had not checked it on a real tablet; the operator chose upstream's layout. The gate stays so it can
// be switched off in one place: false makes the layout mode read "off" whatever the device stored and
// hides the Settings row (components/wide-layout.fork.test.tsx pins that shape).
export const FORK_WIDE_LAYOUT_ON: boolean = true;

// FORK: NO TWO-FINGER PANE NAVIGATION (2026-11-02, at the 1.25 merge). Upstream 1.24.0 moves between
// panes and spaces with a two-finger swipe (or a Joystick handle above the belt), on by default, and
// says the current build ran only in desktop Chromium with simulated touch, never on a phone. Off here,
// the method reads "off", no first-use hint shows above the belt and Settings shows no Pane navigation
// row. The switcher stays the way between panes. Tests run with it.
export const FORK_PANE_NAV_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO NEW DEFAULT LOOK (2026-11-08, at the 1.27 merge). Upstream 1.27.0 redraws its default theme:
// warmer greys, square corners, a crossed grain behind the page, the open tab as a folder tab
// (surface word `tabs = folder`), the composer that opens like a chat box (`composer = box`) and
// Atkinson Hyperlegible as the default typeface. This install's look is the fork's redesign (skin.css,
// lib/design.ts), and the new look would draw over it. Off here, the tabs, the composer, the typeface
// and the page behind them render as they did at 1.25.5. Tests run with upstream's look.
export const FORK_NEW_LOOK_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO ZOOM PILL CHOICE IN SETTINGS (2026-11-08, at the 1.27 merge). Upstream 1.27.0 adds an
// Appearance row, "Zoom pill: Screen view / Off". The pill sits in the belt's pinned block, which is
// off here (lib/belt-pins.ts), and Zoom opens from the pane menu instead, so the row would switch
// nothing. Off here, Settings draws no Zoom pill row. Tests run with it.
export const FORK_ZOOM_PILL_CHOICE_ON: boolean = import.meta.env.MODE === "test";


// FORK: NO 44PX PHONE ROWS (2026-11-27, at the 1.30.1 merge). Upstream 1.30 (ADR 0171) draws the pane's tab
// row and pane row at the 44px tap floor on a phone and moves the space's door out of the header into the
// tab row's first cell. That restyles the pane header and tab row, whose fork shapes are standing (FORK.md:
// the one-tap pane header, the tab row's dashed "+"). Off here, the phone keeps the 30px rows and the
// header's second line. Tests run with upstream's rows.
export const FORK_PHONE_ROWS_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO MACHINE NAME ON A DASHBOARD ROW (2026-12-02). Since 2026-11-30 every pane this install shows
// lives on one crew member, so every row ended in the same "⊟ peiyudemac-mini…" and the operator asked for
// it gone. Off here, the dashboard row draws no host chip; the cache reading keeps its place. The pane
// header, the action sheets and the write surfaces still name the machine. Tests run with upstream's row.
export const FORK_ROW_HOST_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO MACHINE NAME IN A PANE HEADER EITHER (2026-12-16). The same "⊟ peiyudemac-mini…" sat beside every
// pane's name on the phone header and in the large screen's title, saying nothing a one-member install needs.
// The operator asked for it gone. Off here, `agent-chat.tsx` passes `hostInHeading` to `PaneMeta` and
// `wide-layout.tsx` gives `SpaceTitle` no machine; the cache reading keeps its place. The action sheets and
// the write surfaces still name their target. Tests run with upstream's header.
export const FORK_HEADER_HOST_ON: boolean = import.meta.env.MODE === "test";

// FORK: NO "ADD A PANE" COLUMN AT THE END OF THE WIDE STRIP (2026-12-15). The large-screen layout ends its
// strip of pane columns with a dashed "Add a pane" column, so a sideways scroll past the last pane opened a
// column of empty space; the operator opens panes from the sidebar and asked for it gone. Off here, the strip
// ends at its last pane. Tests run with upstream's strip.
export const FORK_WIDE_ADD_COLUMN_ON: boolean = import.meta.env.MODE === "test";
