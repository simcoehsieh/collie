import { useCallback, useState } from "react";
import { applePlatform } from "@/lib/env";
import type { CSSProperties } from "react";
import { asJsonBoolean, asJsonNumber, asJsonObject, asJsonString, parseJsonObject } from "@/lib/json";
import type { JsonValue } from "@/lib/json";
import { dropChatTails, isKeepChat, KEEP_CHAT_DEFAULT, type KeepChat } from "@/lib/chat-tail";

// Terminal mirror display preferences, persisted in localStorage.
// Safe to call in SSR contexts (localStorage guarded throughout).

export interface DisplayPrefs {
  /** Whether the mirror wraps long lines (default: true). The mirror is mostly agent prose, and a
   *  phone shows ~45-50 columns against panes herdr spawns at desktop width (190 in one reporter's
   *  session), so panning was the common case, not the exception. A table pans in its own scroller
   *  INSIDE the wrap (lib/table-run.ts), so no-wrap is now only for output whose columns matter
   *  everywhere, such as a full-screen TUI. */
  wrap: boolean;
  /** Font size in px for the mirror pre (default: 11, range: 9–24).
   *
   *  FORK: 11, not upstream's 10, and the extra pixel is paid for out of a loss that was already
   *  happening. At 10px a 390px phone is ~62 columns against the 80-100 an agent emits, so nearly
   *  every line wrapped anyway — the columns were not being preserved, they were being broken
   *  silently. 11px costs ~6 of those columns and buys a size that can be read at arm's length,
   *  and skin.css's hanging indent makes the wraps that remain legible AS wraps. A device that has
   *  ever touched the stepper keeps its own number; this is only what a fresh install gets. */
  fontSize: number;
  /**
   * Font size in px for the COMPOSER's draft field (default: 14, range: 13–16).
   *
   * Its own number, and not the mirror's: the two surfaces are read differently. The mirror is a
   * wall of agent output you scan, so it wants to be small and dense; the draft is a line or two you
   * are writing and re-reading, so it wants to be comfortable. One knob would make every choice a
   * compromise between the two.
   *
   * The default drops from the fixed 16 the field used to wear. 16 is not a design choice — it is
   * the primitive's size, kept because a sub-16px focused input makes iOS Safari zoom the whole page
   * (see {@link applyDraftFontSize}, which is where that fact is now handled honestly). At 16 the
   * field runs out of width sooner than the sentence does, and a wrapped two-line draft costs the
   * mirror above it a row. 14 reads the same on a phone and buys back roughly an eighth of the line.
   *
   * The RANGE is narrower than the mirror's at both ends and that is deliberate. Below 13 a field
   * you type into stops being comfortable on a phone at arm's length, and above 16 the draft would
   * out-shout the terminal text it is a reply to. Nothing here can produce an iOS zoom either: 13 is
   * a stored preference, and the clamp at the call site is what the browser sees.
   */
  draftFontSize: number;
  /**
   * Font size in px for the CHAT stream's prose (default: 14, range: 12-20).
   *
   * A third number and not the mirror's, for the same reason the draft has its own: the mirror is a
   * grid of monospace cells you scan, and 10px is right for it; the stream is a page of prose you
   * READ, and 10px prose is not text, it is a rumour. Sharing one knob would make every choice a
   * compromise between a terminal and a paragraph.
   *
   * 14 is `text-sm`, exactly what the stream rendered before this setting existed, so an install
   * that never opens it sees no change. The range runs UP further than the mirror's, because the
   * reason to touch this one is eyesight rather than density.
   */
  chatFontSize: number;
  /** Terminal mirror font family, as a key into FONT_STACKS (default: "system" — the app's own
   *  `--font-mono`, i.e. exactly what every install rendered before this setting existed). */
  fontFamily: FontFamily;
  /**
   * Raw-terminal escape hatch (default: false). When on, the mirror renders the PLAIN terminal —
   * every Claude grammar (chrome stripping, native prompt-select buttons, the status strip) is
   * bypassed, so a misdetected/mis-rendered dialog can always be driven manually with the keys pad.
   * The universal fallback, made user-controllable.
   */
  rawTerminal: boolean;
  /**
   * Whether a tap on the terminal mirror focuses the composer (default: true).
   *
   * On, it is the fastest path from reading to replying — the whole mirror is one big "start typing"
   * target. Off, the mirror is a document: taps land on the text, so you can put a caret in it, and
   * the keyboard only appears when you tap the composer itself. Reported from the outside as the
   * mirror "absorbing the click", by someone expecting to interact with a line rather than reply to
   * it — which Collie cannot offer (herdr's `pane.read` strips the OSC 8 hyperlinks a terminal like
   * Termux makes tappable, so the link target never reaches us). Getting out of the way is the part
   * that IS ours to give.
   */
  tapToFocus: boolean;
  /**
   * Whether a reply whose opening has scrolled off the mirror is re-shown in full above it, read from
   * the agent's own session log (default: true).
   *
   * An agent's TUI runs on the alternate screen, so the mirror is the viewport and nothing more — a
   * long answer loses its start, and reading it used to mean leaving the pane for the history route.
   * On, the pane puts it back in place; off, the pane behaves exactly as it did before this existed.
   * The cost of "on" is one journal read per finished message (see hooks/use-latest-reply.ts), which
   * is why it is a pref at all rather than unconditional.
   */
  expandClippedReply: boolean;
  /**
   * Whether the composer's Controls row — Keys / Type / Quick / Agent / ⚙ — stands open
   * (default: true, i.e. exactly what every install rendered before this setting existed).
   *
   * Closed, the row and its margins leave through `Collapse` and the terminal mirror above grows by
   * their height; the status band below them becomes the way back, and grows itself to a real tap
   * target while it is the only one. This is a DISPLAY preference and not composer state for the
   * same reason wrap and font size are: it is a standing choice about how much of the screen the
   * mirror gets, so it has to survive a pane switch, a navigation and the app being closed.
   */
  // FORK field: optional so a literal written for upstream's shape (tests, the playground) still types.
  controlsOpen?: boolean;
  /**
   * FORK — WHICH VIEW EACH PANE OPENS IN: its conversation, or its terminal mirror.
   *
   * PER PANE **and** per device, which is why it is a map and not a boolean. The two questions are
   * genuinely different: a Claude pane is a conversation you read (chat mode is its default), while
   * a pane running a TUI installer is a screen you watch — and the same operator wants opposite
   * answers for the two on the same phone. A single switch would make every pane pay for the one
   * you last looked at.
   *
   * Keyed by the pane's ADDRESS (`paneScopeKey`), never the bare id: the same pane id on another
   * host or another herdr session is a different pane, and a shared key would let one machine's
   * choice decide another's.
   *
   * With no entry, the pane follows the device's transcriptFirst setting once it can read its
   * journal. An explicit terminal entry keeps the mirror even when that setting is on.
   */
  // FORK field: optional for the same reason; absent reads as no pane chosen.
  paneView?: Record<string, PaneView>;
  /**
   * Whether agent replies draw cc-stretch `{{short|long}}` stretches as tappable phrases (default:
   * false). Off, the markup reads as written, exactly as every surface drew it before this existed.
   */
  stretchText: boolean;
  /**
   * How long this phone keeps the Chat tail of each pane, to read with the bridge out of reach:
   * `off`, `1d` (the default) or `7d` (M46 spec 09, lib/chat-tail.ts). Read at each write, so a change
   * applies from the next write on. Choosing `off` also deletes every tail already kept.
   *
   * Optional in the TYPE only, so the many literal prefs in the component tests stay valid: every
   * read goes through {@link keepChatOf}, and `loadPrefs` always fills it.
   */
  keepChat?: KeepChat;
  /**
   * Which thumb the pane screen is laid out for: `right` (the default) or `left`. Read by the pane
   * (components/agent-chat.tsx), which hands it to the composer; `left` turns the belt round, with
   * the Switch at its left end above Send, and puts Send and Attach left of the reply field
   * (components/actions-row.tsx, composer.tsx).
   *
   * Optional, and absent until the operator picks one: every read goes through {@link handOf}, which
   * answers `right` for an absent value, so the literal prefs in the component tests stay valid and
   * a payload written before the setting existed reads the right hand.
   */
  hand?: Hand;
  /**
   * Whether a shell pane offers lines from Sent above its box while the box has focus (M61). On by
   * default. Optional in the TYPE only, for the same reason as {@link hand}: every read goes through
   * {@link sentSuggestionsOf}, which answers on for an absent value, so a stored payload from before
   * the setting and the literal prefs in the component tests stay valid. Per device, in this one key.
   */
  sentSuggestions?: boolean;
  /**
   * Whether Chat draws the agent's suggested next prompts as chips above the box (ADR 0200). On by default.
   * Optional in the TYPE only, for the reason {@link sentSuggestions} is: every read goes through
   * {@link suggestedPromptsOf}, which answers on for an absent value, so a stored payload from before the
   * setting and the literal prefs in the component tests stay valid. Per device, in this one key. Off draws
   * no chip row; the bridge still sends the list, which costs nothing to read.
   */
  suggestedPrompts?: boolean;
  /**
   * How the pane screen moves between panes and spaces by gesture (M70 spec 03, ADR 0121): `twoFingers`
   * (the default: hold one finger on the reading area, swipe with a second), `joystick` (hold the
   * handle above the belt, then steer) or `off`. Optional in the TYPE only, for the same reason as
   * {@link hand}: every read goes through {@link paneNavOf}. Read by the pane when it mounts
   * (components/agent-chat.tsx), so a change shows the next time a pane opens. Per device.
   */
  paneNav?: PaneNav;
  /**
   * Whether a pane offers a problem report after three failed sends in a row (ADR 0123). On by default,
   * because the offer collects nothing and sends nothing. Optional in the TYPE only, for the same reason
   * as {@link hand}: every read goes through {@link reportOfferOf}. Per device.
   */
  reportOffer?: boolean;
}

/** FORK: which of the pane's two representations is on screen. */
export type PaneView = "transcript" | "terminal";

/**
 * How many panes' choices are remembered. Panes come and go (a multiplexer restart renumbers them),
 * so an unbounded map is a localStorage entry that only ever grows; 80 is far more than any herd
 * anyone has, and the oldest entry is the one nobody is looking at.
 */
export const PANE_VIEW_MAX = 80;

/**
 * The explicitly chosen view for this pane. Without a choice, return the terminal while the
 * caller decides whether a journal is ready for the device's automatic transcript view.
 *
 * `isAgent` is the caller's answer, not a guess made here — the pane view already knows whether it
 * is looking at an agent or a bare shell, and a shell has no transcript to show, so a stored
 * "transcript" for one is ignored rather than honoured.
 */
export function paneViewFor(
  prefs: DisplayPrefs,
  paneKey: string,
  isAgent: boolean,
): PaneView {
  const views = prefs.paneView ?? {};
  const chosen = Object.hasOwn(views, paneKey) ? views[paneKey] : undefined;
  if (chosen === "transcript") return isAgent ? "transcript" : "terminal";
  return "terminal";
}

/**
 * FORK: write ONE pane's view into the stored prefs from outside the hook.
 *
 * For a surface that mounts a pane with no live bridge behind it — the states playground, whose
 * whole subject is captured TERMINAL screens and whose own docstring promises "no fetch anywhere".
 * Chat mode would otherwise make every card there open on a transcript it would have to go and
 * fetch, which is both the wrong picture and a broken promise.
 *
 * Written through the real store rather than pushed in as a prop, on the same argument
 * `playground/harness.tsx` already makes for seeding a composer draft: the app restores this on
 * mount, so writing the store IS how a choice arrives. Call it BEFORE the pane mounts.
 */
export function seedPaneView(paneKey: string, view: PaneView): void {
  try {
    if (typeof localStorage === "undefined") return;
    const current = loadPrefs();
    savePrefs({ ...current, paneView: { ...current.paneView, [paneKey]: view } });
  } catch {
    // Ignore quota / SSR write errors — the pane simply opens on its default view.
  }
}

/** The two hands the pane screen can be laid out for. */
export const HANDS = ["right", "left"] as const;
export type Hand = (typeof HANDS)[number];
export const HAND_DEFAULT: Hand = "right";

/** Narrow a string of unknown provenance (a stored pref, a segmented value) to a Hand. */
export function isHand(value: string | undefined): value is Hand {
  return HANDS.some((hand) => hand === value);
}

/** The three ways the pane screen can take a navigation gesture (ADR 0121). */
export const PANE_NAVS = ["twoFingers", "joystick", "off"] as const;
export type PaneNav = (typeof PANE_NAVS)[number];
export const PANE_NAV_DEFAULT: PaneNav = "twoFingers";

/** Narrow a string of unknown provenance to a PaneNav. */
export function isPaneNav(value: string | undefined): value is PaneNav {
  return PANE_NAVS.some((nav) => nav === value);
}

/** The pane navigation of a prefs value, with the default where a literal left it out. */
export function paneNavOf(prefs: DisplayPrefs): PaneNav {
  return prefs.paneNav ?? PANE_NAV_DEFAULT;
}

/** Whether the report offer is on, with the default (on) where a literal left it out. */
export function reportOfferOf(prefs: DisplayPrefs): boolean {
  return prefs.reportOffer ?? true;
}

/** Whether the suggestion strip is on, with the default (on) where a literal left it out. */
export function sentSuggestionsOf(prefs: DisplayPrefs): boolean {
  return prefs.sentSuggestions ?? true;
}

/** Whether the suggested-prompt chips are on, with the default (on) where a literal left it out. */
export function suggestedPromptsOf(prefs: DisplayPrefs): boolean {
  return prefs.suggestedPrompts ?? true;
}

/** The hand of a prefs value, with the default where a literal left it out. */
export function handOf(prefs: DisplayPrefs): Hand {
  return prefs.hand ?? HAND_DEFAULT;
}

/** The terminal font families offered in Settings. A closed list, not a free-text box: an
 *  unvalidatable font name typed on a phone is a footgun, and every entry here has to satisfy two
 *  invariants that a typed name cannot. */
export const FONT_FAMILIES = [
  "system",
  "jetbrains",
  "cascadia",
  "menlo",
  "roboto",
  "dejavu",
  "courier",
] as const;

export type FontFamily = (typeof FONT_FAMILIES)[number];

/** Narrow a string of unknown provenance (a stored pref, a <select> value) to a FontFamily. */
export function isFontFamily(value: string): value is FontFamily {
  return FONT_FAMILIES.some((family) => family === value);
}

// The two invariants every stack below keeps, and why:
//
//   1. `"Nerd Font Symbols"` LEADS, always. It is the bundled webfont, and it is safe in first
//      position only because its `@font-face` blocks carry a private-use `unicode-range` — see the
//      long comment above them in index.css. It can never be consulted for a letter, a digit or a
//      box-drawing character, so the real monospace face still sets the metrics. Drop it from a
//      stack and every Powerline separator and devicon in that agent's output becomes tofu.
//   2. Each stack ENDS in the generic `monospace`, via the same tail the app's own `--font-mono`
//      ends in. A stack that fell through to a proportional face would destroy the mirror's column
//      alignment, which is the one thing the mirror exists to preserve. So an absent family
//      degrades to the platform's monospace — visually, to exactly what "System default" gives.
//
// TAIL is the non-Nerd remainder of `--font-mono` (index.css). Kept in sync by hand, deliberately:
// "system" below resolves to `undefined` and writes nothing, so the DEFAULT path reads the CSS and
// this constant can never drift the untouched case.
const NERD = '"Nerd Font Symbols"';
const TAIL =
  'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';

/** family key → `font-family` value, or undefined for "system" (leave the stylesheet alone). */
export const FONT_STACKS = {
  system: undefined,
  // Bundled with many editors and shipped by several Linux distributions; already first in the
  // app's own stack, so this is "prefer it, and say so".
  jetbrains: `${NERD}, "JetBrains Mono", ${TAIL}`,
  // Windows 11 / Windows Terminal.
  cascadia: `${NERD}, "Cascadia Mono", "Cascadia Code", ${TAIL}`,
  // Apple: present on every macOS and iOS device. SF Mono where the browser exposes it.
  menlo: `${NERD}, Menlo, "SF Mono", ui-monospace, ${TAIL}`,
  // Android and Chrome OS; also common on Linux.
  roboto: `${NERD}, "Roboto Mono", "Droid Sans Mono", ${TAIL}`,
  // The Linux desktop pair — one of the two is on essentially every distribution.
  dejavu: `${NERD}, "DejaVu Sans Mono", "Liberation Mono", ${TAIL}`,
  // The universal fallback face, and the only genuinely different silhouette on offer: thin,
  // wide-spaced, serifed. Present on Windows, macOS and iOS; Linux resolves it via fontconfig.
  courier: `${NERD}, "Courier New", Courier, ${TAIL}`,
} satisfies Record<FontFamily, string | undefined>;

/** A family's `font-family` value, or undefined for "system" — where the app default already
 *  applies and nothing should be written at all. */
export function fontStack(family: FontFamily): string | undefined {
  return FONT_STACKS[family];
}

/** What a mirror surface needs in order to render in the chosen family: a class and a style, both
 *  empty/undefined for the default family so that surface is left exactly as it was. */
export interface MirrorFont {
  /** Goes on the surface, alongside its existing classes. */
  className: string;
  /** Goes on the same element's `style`. */
  style: CSSProperties | undefined;
}

const MIRROR_FONT_NONE: MirrorFont = { className: "", style: undefined };

// WHY THIS IS A CLASS PLUS AN INLINE STYLE, AND NOT A CUSTOM PROPERTY.
//
// The obvious move is to re-point `--font-mono` on the mirror's root and let every `font-mono`
// descendant follow. It does not work here, and the reason is worth writing down so nobody spends
// the afternoon on it twice: `index.css` declares the token inside `@theme inline`, and `inline` is
// exactly the instruction to SUBSTITUTE the value rather than emit `var()`. Tailwind therefore
// compiles `.font-mono` to the literal font stack. Overriding the property at runtime changes
// nothing, and only editing that stylesheet could change that.
//
// So the family is applied as `font-family` on the mirror surface itself — an inline style, which
// outranks the `.font-mono` class — plus one arbitrary variant that makes the surface's own
// `font-mono` DESCENDANTS inherit it instead of re-asserting the literal. The dialog blocks
// AnsiOutput renders as siblings of the <pre> are reached that way without a prop threaded into
// each of them, so no mirror surface can be forgotten and drift into a second face.
//
// `.mirror-font .font-mono` is specificity (0,2,0) against `.font-mono`'s (0,1,0), so it wins, and
// both sit in the same `utilities` layer.
const MIRROR_FONT_CLASS = "[&_.font-mono]:[font-family:inherit]";

/** The class+style pair that renders a mirror surface in the chosen family. The default family
 *  yields an empty class and no style at all, so an install that never opened the setting renders
 *  from the stylesheet alone, byte for byte as before. */
export function mirrorFont(family: FontFamily): MirrorFont {
  const stack = fontStack(family);
  if (stack === undefined) return MIRROR_FONT_NONE;
  return { className: MIRROR_FONT_CLASS, style: { fontFamily: stack } };
}

// NOT bumped for `tapToFocus`: loadPrefs defaults each field independently, so a v4 payload written
// before it existed simply reads the default. Bumping would silently reset everyone's wrap, size and
// raw-terminal choice to buy nothing.
const STORAGE_KEY = "collie:display-prefs:v4";
// FORK: set the first time the operator TOGGLES the Controls row on this device. The whole prefs
// object is written back on every change, so a device carries `controlsOpen: true` whether the
// operator chose it or merely changed the font once while the old default was `true`. Without this
// marker the fork's new default (closed) would never reach an existing install; with it, the stored
// value is honoured only once it is known to be a choice.
const CONTROLS_CHOSEN_KEY = "collie:display-prefs:controls-chosen";
export const FONT_MIN = 9;
// 24, not 16, and the extra eight are for the DESKTOP. 16 was a phone's ceiling — on a 393pt screen
// nothing above it fits a useful number of columns — and it silently became the ceiling everywhere.
// MEASURED on the operator's 1908px browser window: the pane view's content column is 1400px, the
// reply field 1320px, and the mirror <pre> is full-bleed at 1384px — but a herdr pane is 84 columns
// (read off the pane's own visible screen), so at the default 10px the terminal draws 504px of that
// and the rest is empty. The mirror is not narrow; the terminal is. The only lever that fills the
// width without touching the source pane is the glyph, and 84 columns reach the field's width at
// about 26px. 24 gets to ~1210px, which is where the stepper stops.
//
// A wider herdr pane would fill it at 10px and is the other half of the same trade — and it is the
// worse one HERE: this app's primary client is a phone, where 200-column lines wrap three ways.
export const FONT_MAX = 24;
/** The draft field's own range — see `draftFontSize` on {@link DisplayPrefs} for why it is narrower
 *  than the mirror's at both ends. */
export const DRAFT_FONT_MIN = 13;
export const DRAFT_FONT_MAX = 16;
/** The chat stream's own range — see `chatFontSize` on {@link DisplayPrefs} for why it is its own. */
export const CHAT_FONT_MIN = 12;
export const CHAT_FONT_MAX = 20;
const DEFAULTS: DisplayPrefs = {
  wrap: true,
  fontSize: 11,
  draftFontSize: 14,
  chatFontSize: 14,
  fontFamily: "system",
  rawTerminal: false,
  tapToFocus: true,
  expandClippedReply: true,
  // FORK: closed by default — the phone keeps its rows; the status band opens it in one tap.
  controlsOpen: false,
  // FORK: empty is "nobody has chosen for any pane yet" — see `paneViewFor` for what that resolves to.
  paneView: {},
  stretchText: false,
  keepChat: KEEP_CHAT_DEFAULT,
};

/** A stored view word, or undefined — the one place the two spellings are checked. */
function asPaneView(value: JsonValue | undefined): PaneView | undefined {
  return value === "transcript" || value === "terminal" ? value : undefined;
}

/**
 * One stored map off a parsed document: unknown views dropped, the whole thing capped.
 *
 * Takes a {@link JsonValue} rather than `unknown` for the reason lib/json.ts states — everything
 * reachable inside a parsed payload IS one, so this can narrow without re-asserting per field.
 * Insertion order is preserved for string keys, which is what makes the cap drop the OLDEST entry.
 */
function readPaneView(raw: JsonValue | undefined): DisplayPrefs["paneView"] {
  const stored = asJsonObject(raw);
  if (stored === undefined) return {};
  const out: DisplayPrefs["paneView"] = {};
  const entries: [string, PaneView][] = [];
  for (const [key, value] of Object.entries(stored)) {
    const view = asPaneView(value);
    if (view !== undefined) entries.push([key, view]);
  }
  for (const [key, view] of entries.slice(-PANE_VIEW_MAX)) out[key] = view;
  return out;
}

function readFontFamily(value: string | undefined): FontFamily {
  return value !== undefined && isFontFamily(value) ? value : DEFAULTS.fontFamily;
}

function readHand(value: string | undefined): Hand | undefined {
  return isHand(value) ? value : undefined;
}

function readPaneNav(value: string | undefined): PaneNav | undefined {
  return isPaneNav(value) ? value : undefined;
}

function readKeepChat(value: string | undefined): KeepChat {
  return isKeepChat(value) ? value : KEEP_CHAT_DEFAULT;
}

/** The Chat tail setting of a prefs value, with the default where a literal left it out. */
export function keepChatOf(prefs: DisplayPrefs): KeepChat {
  return prefs.keepChat ?? KEEP_CHAT_DEFAULT;
}

function clampChatFont(n: number): number {
  return Math.max(CHAT_FONT_MIN, Math.min(CHAT_FONT_MAX, Math.round(n)));
}

function clampFont(n: number): number {
  return Math.max(FONT_MIN, Math.min(FONT_MAX, Math.round(n)));
}

function clampDraftFont(n: number): number {
  return Math.max(DRAFT_FONT_MIN, Math.min(DRAFT_FONT_MAX, Math.round(n)));
}

/**
 * The smallest `font-size` a focused text field may carry on iOS without the page zooming.
 *
 * Mobile Safari zooms the viewport to the focused field whenever that field's computed font-size is
 * under 16px, and it does NOT zoom back out when the field blurs — so one tap on the composer
 * leaves the operator's whole screen magnified, with the mirror above it cropped, and the way back
 * is a manual pinch. It is not a preference, a setting or a bug we can file: it is what the engine
 * does, and every engine on iOS is that engine.
 */
export const IOS_NO_ZOOM_FONT_PX = 16;

/**
 * Whether this browser zooms the page when a small field takes focus — i.e. whether it is WebKit on
 * an Apple touch device.
 *
 * DELIBERATELY CONSERVATIVE, in the direction that costs the least. A false positive costs an iPhone
 * user 2px of draft text they asked to give up; a false negative costs an iOS user a zoomed, cropped
 * screen they cannot get out of without pinching. So the predicate demands BOTH halves — an Apple
 * platform AND a touch digitiser — rather than either alone:
 *
 *   • `maxTouchPoints > 0` alone matches a Windows laptop with a touchscreen, which does not zoom.
 *   • An Apple platform alone matches a desktop Mac, which has no viewport zoom to trigger.
 *   • iPadOS reports its platform as "MacIntel" and is indistinguishable from a desktop Mac by
 *     platform string. The touch half is exactly what separates them, which is the other reason the
 *     two are ANDed rather than ORed.
 *
 * `navigator.platform` is deprecated and still the only string here that is not routinely spoofed by
 * a "request desktop site" toggle, so the user-agent is consulted as well and either may carry the
 * Apple half. Absent both (SSR, a stub in tests) the answer is false and the operator's own number
 * applies untouched.
 */
export function inputFocusZoomsPage(): boolean {
  if (typeof navigator === "undefined") return false;
  const touch = navigator.maxTouchPoints > 0;
  const apple = applePlatform();
  return touch && apple;
}

/**
 * The px the draft field actually renders at: the operator's preference, raised to
 * {@link IOS_NO_ZOOM_FONT_PX} where a smaller one would zoom the page.
 *
 * Pure, with the browser fact passed IN rather than probed here, so both branches are testable in
 * jsdom — which reports no touch points and would otherwise only ever exercise one of them. The
 * clamp is a floor and never a ceiling: it can only ever make the text bigger, so an operator on iOS
 * who wants 16 gets exactly what they asked for and one who asked for 13 gets a readable field
 * instead of a magnified screen. The setting's own description says so, because a stepper whose
 * lower half silently does nothing is worse than one that explains itself.
 */
export function applyDraftFontSize(pref: number, zoomsOnSmallInput: boolean): number {
  const size = clampDraftFont(pref);
  return zoomsOnSmallInput ? Math.max(size, IOS_NO_ZOOM_FONT_PX) : size;
}

/**
 * The stored display preferences, read now. For a module that needs one value at the moment it acts
 * rather than a subscription: the Chat tail's write-through (hooks/use-chat-window.ts) reads
 * `keepChat` here on each write, so a change made in Settings applies to the very next write.
 */
export function loadDisplayPrefs(): DisplayPrefs {
  return loadPrefs();
}

function loadPrefs(): DisplayPrefs {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (!raw) return DEFAULTS;
    const p = parseJsonObject(raw);
    if (!p) return DEFAULTS;
    const fontSize = asJsonNumber(p.fontSize);
    const draftFontSize = asJsonNumber(p.draftFontSize);
    const chatFontSize = asJsonNumber(p.chatFontSize);
    return {
      wrap: asJsonBoolean(p.wrap) ?? DEFAULTS.wrap,
      fontSize: fontSize === undefined ? DEFAULTS.fontSize : clampFont(fontSize),
      // Same independent-default rule as every field around it: a payload written before the draft
      // had its own size reads 14, which is the change this shipped. Nobody's mirror size moves.
      draftFontSize:
        draftFontSize === undefined ? DEFAULTS.draftFontSize : clampDraftFont(draftFontSize),
      // And the same rule again: a payload written before Chat existed reads 14, which is the size
      // the stream already had.
      chatFontSize: chatFontSize === undefined ? DEFAULTS.chatFontSize : clampChatFont(chatFontSize),
      // Same independent-default rule as the fields above it, so a payload written before the
      // family existed reads "system" — an existing install sees no change at all.
      fontFamily: readFontFamily(asJsonString(p.fontFamily)),
      rawTerminal: asJsonBoolean(p.rawTerminal) ?? DEFAULTS.rawTerminal,
      tapToFocus: asJsonBoolean(p.tapToFocus) ?? DEFAULTS.tapToFocus,
      expandClippedReply: asJsonBoolean(p.expandClippedReply) ?? DEFAULTS.expandClippedReply,
      // Same independent-default rule again: a payload written before the Controls row could be put
      // away reads `true`, so nobody's composer changes shape on the upgrade.
      controlsOpen: controlsChosen()
        ? (asJsonBoolean(p.controlsOpen) ?? DEFAULTS.controlsOpen)
        : DEFAULTS.controlsOpen,
      // FORK: same independent-default rule as every field above — a payload written before chat
      // mode existed carries no map, which reads as "no pane has been chosen for" and lets
      // `paneViewFor` answer per kind.
      paneView: readPaneView(p.paneView),
      stretchText: asJsonBoolean(p.stretchText) ?? DEFAULTS.stretchText,
      // The same independent default: a payload written before the setting existed reads 1 day.
      keepChat: readKeepChat(asJsonString(p.keepChat)),
      // Absent until the operator picks one, so a payload written before the setting existed (and
      // one that picked the default) reads the right hand through {@link handOf}.
      hand: readHand(asJsonString(p.hand)),
      // Absent until the operator chooses, and read as on through {@link sentSuggestionsOf}.
      sentSuggestions: asJsonBoolean(p.sentSuggestions),
      // Absent until the operator chooses, and read as on through {@link suggestedPromptsOf}.
      suggestedPrompts: asJsonBoolean(p.suggestedPrompts),
      // Absent until the operator chooses, and read as Two fingers through {@link paneNavOf}.
      paneNav: readPaneNav(asJsonString(p.paneNav)),
      // Absent until the operator chooses, and read as on through {@link reportOfferOf}.
      reportOffer: asJsonBoolean(p.reportOffer),
    };
  } catch {
    return DEFAULTS;
  }
}

function controlsChosen(): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(CONTROLS_CHOSEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markControlsChosen(): void {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(CONTROLS_CHOSEN_KEY, "1");
  } catch {
    // Ignore quota / SSR write errors.
  }
}

function savePrefs(prefs: DisplayPrefs): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    }
  } catch {
    // Ignore quota / SSR write errors.
  }
}

export interface UseDisplayPrefsReturn {
  prefs: DisplayPrefs;
  /** Toggle or explicitly set line-wrap. */
  setWrap: (wrap: boolean) => void;
  /** Set font size, clamped to 9–16. */
  setFontSize: (size: number) => void;
  /** Set the mirror font family. */
  setFontFamily: (family: FontFamily) => void;
  /** Step font size by delta (positive = larger), clamped to 9–16. */
  stepFontSize: (delta: number) => void;
  /** Step the draft field's size by delta (positive = larger), clamped to 13–16. */
  stepDraftFontSize: (delta: number) => void;
  /** Step the chat stream's size by delta (positive = larger), clamped to 12–20. */
  stepChatFontSize: (delta: number) => void;
  /** Toggle or explicitly set the raw-terminal escape hatch. */
  setRawTerminal: (raw: boolean) => void;
  /** Toggle or explicitly set whether a mirror tap focuses the composer. */
  setTapToFocus: (tapToFocus: boolean) => void;
  /** Toggle or explicitly set whether a clipped reply is re-shown in full above the mirror. */
  setExpandClippedReply: (expandClippedReply: boolean) => void;
  /** Open or put away the composer's Controls row. */
  setControlsOpen: (controlsOpen: boolean) => void;
  /** FORK: remember which view ONE pane opens in. `paneKey` is `paneScopeKey(scope, paneId)`. */
  setPaneView: (paneKey: string, view: PaneView) => void;
  /** Toggle or explicitly set whether agent replies draw their stretches as tappable phrases. */
  setStretchText: (stretchText: boolean) => void;
  /** How long this phone keeps the Chat tail. `off` also deletes every tail already kept. */
  setKeepChat: (keepChat: KeepChat) => void;
  /** Which thumb the pane screen is laid out for. */
  setHand: (hand: Hand) => void;
  /** Whether a shell pane offers lines from Sent above its box. */
  setSentSuggestions: (on: boolean) => void;
  /** Whether Chat draws the agent's suggested next prompts as chips above the box. */
  setSuggestedPrompts: (on: boolean) => void;
  /** How the pane screen takes a navigation gesture. */
  setPaneNav: (paneNav: PaneNav) => void;
  /** Whether a pane offers a problem report after failed sends. */
  setReportOffer: (on: boolean) => void;
}

export function useDisplayPrefs(): UseDisplayPrefsReturn {
  const [prefs, setPrefs] = useState<DisplayPrefs>(loadPrefs);

  const setWrap = useCallback((wrap: boolean) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, wrap };
      savePrefs(next);
      return next;
    });
  }, []);

  const setFontSize = useCallback((size: number) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, fontSize: clampFont(size) };
      savePrefs(next);
      return next;
    });
  }, []);

  const setFontFamily = useCallback((fontFamily: FontFamily) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, fontFamily };
      savePrefs(next);
      return next;
    });
  }, []);

  const stepFontSize = useCallback((delta: number) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, fontSize: clampFont(p.fontSize + delta) };
      savePrefs(next);
      return next;
    });
  }, []);

  const stepDraftFontSize = useCallback((delta: number) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, draftFontSize: clampDraftFont(p.draftFontSize + delta) };
      savePrefs(next);
      return next;
    });
  }, []);

  const stepChatFontSize = useCallback((delta: number) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, chatFontSize: clampChatFont(p.chatFontSize + delta) };
      savePrefs(next);
      return next;
    });
  }, []);

  const setRawTerminal = useCallback((rawTerminal: boolean) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, rawTerminal };
      savePrefs(next);
      return next;
    });
  }, []);

  const setTapToFocus = useCallback((tapToFocus: boolean) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, tapToFocus };
      savePrefs(next);
      return next;
    });
  }, []);

  const setExpandClippedReply = useCallback((expandClippedReply: boolean) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, expandClippedReply };
      savePrefs(next);
      return next;
    });
  }, []);

  const setControlsOpen = useCallback((controlsOpen: boolean) => {
    markControlsChosen();
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, controlsOpen };
      savePrefs(next);
      return next;
    });
  }, []);

  const setPaneView = useCallback((paneKey: string, view: PaneView) => {
    setPrefs((p) => {
      // Re-inserted at the END even when it is already there, so "most recently chosen" is the
      // order the cap trims from — the same touch-on-hit rule the bridge's journal cache uses.
      const { [paneKey]: _dropped, ...rest } = p.paneView ?? {};
      const merged = { ...rest, [paneKey]: view };
      const entries = Object.entries(merged);
      const paneView: DisplayPrefs["paneView"] =
        entries.length <= PANE_VIEW_MAX
          ? merged
          : Object.fromEntries(entries.slice(entries.length - PANE_VIEW_MAX));
      const next: DisplayPrefs = { ...p, paneView };
      savePrefs(next);
      return next;
    });
  }, []);

  const setStretchText = useCallback((stretchText: boolean) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, stretchText };
      savePrefs(next);
      return next;
    });
  }, []);

  const setKeepChat = useCallback((keepChat: KeepChat) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, keepChat };
      savePrefs(next);
      return next;
    });
    // Outside the updater, which React may run twice: the delete is a side effect, and "off" means
    // nothing is kept from this moment, not from the next write.
    if (keepChat === "off") void dropChatTails();
  }, []);

  const setHand = useCallback((hand: Hand) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, hand };
      savePrefs(next);
      return next;
    });
  }, []);

  const setSentSuggestions = useCallback((sentSuggestions: boolean) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, sentSuggestions };
      savePrefs(next);
      return next;
    });
  }, []);

  const setSuggestedPrompts = useCallback((suggestedPrompts: boolean) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, suggestedPrompts };
      savePrefs(next);
      return next;
    });
  }, []);

  const setPaneNav = useCallback((paneNav: PaneNav) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, paneNav };
      savePrefs(next);
      return next;
    });
  }, []);

  const setReportOffer = useCallback((reportOffer: boolean) => {
    setPrefs((p) => {
      const next: DisplayPrefs = { ...p, reportOffer };
      savePrefs(next);
      return next;
    });
  }, []);

  return {
    prefs,
    setPaneView,
    setWrap,
    setFontSize,
    setFontFamily,
    stepFontSize,
    stepDraftFontSize,
    stepChatFontSize,
    setRawTerminal,
    setTapToFocus,
    setExpandClippedReply,
    setControlsOpen,
    setStretchText,
    setKeepChat,
    setHand,
    setSentSuggestions,
    setSuggestedPrompts,
    setPaneNav,
    setReportOffer,
  };
}
