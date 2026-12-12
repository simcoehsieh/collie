import { panePlace } from "./pane-name.ts";
import type { BinaryPromptPeek } from "./prompt-peek.ts";
import { pushName, stripControlChars } from "./push-name.ts";
import { pushTitle, type PushTitleCode, type PushTitleDetail } from "./push-titles.ts";
import { assemblePushMessage, type PushRoute, type PushWords } from "./push-parts.ts";
import { maskPushWords } from "./push-words-mask.ts";
import { paneTopic, YES_NO_ACTIONS, type PushMessage } from "./push.ts";
import { splitHeadline, type ReplyLine } from "./reply-peek.ts";
import type { AgentStatus, AgentView, AskPushText } from "./types.ts";

// A notification shouldn't be fire-and-forget. This coordinator gives every blocked/done alert a
// lifecycle and collapses the herd into a single, always-accurate notification:
//
//   • Debounce + cancel — an agent that blocks and unblocks within the window (you handled it at your
//     desk) never reaches your phone. Herdr exposes no "user present" signal (only a `focused` pane,
//     no activity timestamp), so we infer presence: a quickly-resolved transition is an at-desk one.
//   • Coalesce — instead of N stacked notifications, we keep ONE summary of everything currently
//     outstanding: the named agent when exactly one needs you, or "N agents need you" for several.
//     Each change re-renders that single summary; when the last one resolves, we clear it.
//   • Retract — clearing an agent at the PC (or its pane closing) updates or removes the summary, so
//     handled work never lingers on your lock screen.
//   • Individual — with the `individual` preference on, none of the coalescing happens: each alert is
//     its own notification, in a slot of its own, and a resolve closes that one slot. The debounce and
//     the retraction rules stay; only the shape of what is shown changes.
//
// Pure and clock-injected so `bun test` drives it without real timers: the bridge passes
// setTimeout/clearTimeout (see server.ts); tests pass a fake clock they fire on demand.

type NotifiableStatus = "blocked" | "done";

/** The timer primitive the coordinator schedules against — real setTimeout in the bridge, fake in tests. */
export interface NotifyClock<H> {
  schedule(fn: () => void, delayMs: number): H;
  cancel(handle: H): void;
}

/**
 * The current state of the herd's single notification, derived from everything outstanding. Its WORDS
 * (title, code, body) come from `titleOf` and `bodyOf` alone, its route from `routeOf` alone
 * (`push-parts.ts`): the agent's words can reach the first two and never the third.
 */
export interface HerdSummary extends PushWords, Pick<PushRoute, "paneId" | "renotify" | "badge"> {
  /** Headline: "claude needs you" for one, or "3 agents need you" for several. */
  title: string;
  /**
   * The catalogue code `title` was rendered from, so the phone can say it in its own language. Absent
   * when the title carries a program's own words (an ask's push title), which are not Collie's to translate.
   */
  titleCode?: PushTitleCode;
  /** The values `title` was filled with — the agent's name, or the digest's count. */
  titleDetail?: PushTitleDetail;
  /** Sub-line: the pane's PLACE ("collie › UI work") for one outstanding alert, or the panes' names
   *  for a digest — each one `name · place` where two of them read the same. */
  body: string;
  /**
   * FORK: the part of `body` that survives when the sink has something better for the rest.
   *
   * `body` is "<space> · <cwd>" for a single alert, and a `done` push can carry the agent's own
   * opening line instead of that path (see {@link ReplyPeek}) — but the SPACE still has to be there,
   * or two panes of the same agent produce two identical notifications. So the summary names the
   * half it wants kept rather than making the sink parse its own string back apart. Present exactly
   * when {@link paneId} is; a digest has no single space to name.
   */
  bodyLead?: string;
  /** Deep-link target when exactly one alert is outstanding; undefined for a multi-agent digest. */
  paneId?: string;
  /** The one outstanding pane's agent and status — present exactly when `paneId` is. The sink needs
   *  both to decide whether the notification earns Yes/No buttons (see {@link makeNotifySink}). */
  agent?: string;
  status?: NotifiableStatus;
  /** Re-alert (buzz) the device — true when a new alert arrived, false on a silent retraction update. */
  renotify: boolean;
  /** How many alerts are outstanding: this slot's share of the app icon's badge. */
  badge: number;
}

export interface NotifySink {
  /** Render (or replace) the herd's single notification. */
  render(summary: HerdSummary): void;
  /** Close the herd notification — nothing is outstanding any more. */
  clear(): void;
  /** Render (or replace) one pane's own notification: the "one notification per agent" shape. */
  renderPane(paneId: string, summary: HerdSummary): void;
  /** Close one pane's own notification. */
  clearPane(paneId: string): void;
}

/** Just the transport the sink needs — "deliver this message to the devices". */
export interface PushSender {
  send(msg: PushMessage): void;
}
/** Just the quiet-hours check the sink needs — "are we muted right now?". */
export interface MuteGate {
  isMuted(): boolean;
}

/**
 * Whether the pane's tail is a dialog a plain Yes or No answers — bridge/prompt-peek.ts over a fresh
 * read of the pane. The sink asks it ONLY for a single outstanding `blocked` alert, so a digest, a
 * done alert and a retraction never touch the multiplexer. A rejection or a throw reads as "no".
 */
export type PromptPeek = (paneId: string) => Promise<BinaryPromptPeek | null>;

/**
 * FORK: the opening line of the agent's newest message, for a `done` push — bridge/reply-peek.ts over
 * the pane's own session log.
 *
 * Asked ONLY for a single outstanding `done` alert, i.e. after the debounce has decided the alert is
 * real and after the notify prefs (bridge-wide switches AND the per-pane rule) have decided it may
 * fire at all — the coordinator owns that gate and this never second-guesses it. A digest, a blocked
 * alert and a retraction never touch the journal. A rejection or a throw reads as "no line".
 */
export type ReplyPeek = (paneId: string) => Promise<ReplyLine | null>;

/**
 * Who the alerts flowing through a sink belong to — the `(host, session)` half of the address triple
 * (CREW_PROTOCOL.md §4). **Both halves are omitted-not-null**, and for the same reason: a stamped
 * field that is absent for the default case keeps that payload byte-identical to the shape an
 * already-installed service worker was built against.
 */
export interface NotifyIdentity {
  /** Herdr session (registry name). Absent for the primary — §11's push-payload row. */
  readonly session?: string;
  /** Crew member owning the session. Absent for this collie, so a solo payload gains nothing (§11). */
  readonly host?: string;
}

/**
 * Build the {@link NotifySink} the coordinator drives. One session's whole herd shares one
 * notification slot (`herdTag`), so a render replaces rather than stacks; an active snooze mutes both
 * render and clear (nothing is shown, so there's nothing to close). {@link NotifyIdentity} is stamped
 * into the push payload so the service worker can deep-link to the right `(host, session)` — omit
 * either half for "here"/"primary", keeping that payload byte-identical to the case that predates the
 * dimension. Kept here, decoupled from `Push`/`Snooze`, so the gating + summary→message mapping is
 * unit-testable.
 *
 * A peer's summary also NAMES its host in the body. Per-host slots mean two machines' alerts never
 * overwrite each other, but they also mean the text is the only thing that says *which machine* —
 * and "claude needs you" is identical on every host in the crew.
 */
/** FORK: whether a member's push names its machine in the body. Off: one Mac, see makeNotifySink. */
export const FORK_PUSH_HOST_PREFIX_ON = false;

/** FORK: a `done` push with the agent's line shows only that line, as the title. See makeNotifySink. */
export const FORK_PUSH_LINE_AS_TITLE_ON = true;

export function makeNotifySink(
  push: PushSender,
  mute: MuteGate,
  herdTag: string,
  ident: NotifyIdentity = {},
  peek?: PromptPeek,
  replyPeek?: ReplyPeek,
): NotifySink {
  const { session: sessionName, host } = ident;
  /** One body, with the host prefix the crew case needs. The only place either is composed. */
  // FORK (2026-12-02): no host prefix. Every pane of this install is on one Mac, whose two Collie
  // instances (the lead and the herdr-core member) are an implementation detail; "peiyudemac-mini-hc ·"
  // in front of every line told the operator nothing. `msg.host` still rides the payload for the tap.
  const withHost = (body: string) => (host === undefined || !FORK_PUSH_HOST_PREFIX_ON ? body : `${host} · ${body}`);
  // FORK: the assistant turn each pane's last `done` push carried. A `done` that arrives with the
  // SAME turn is a status that flapped (`done` → `idle` → `done`, which Herdr's seen-tracking can
  // produce while the phone is looking at the pane), not a new completion — and the operator was
  // already told. One entry per pane, replaced by the next real turn; a pane that vanishes leaves a
  // string behind, which is nothing.
  const pushedTurn = new Map<string, string>();
  // The summary's words, with a member's name in front of the body: the words half (push-parts.ts).
  // FORK: the member's name only while FORK_PUSH_HOST_PREFIX_ON (withHost, above).
  const wordsOf = (s: HerdSummary): PushWords => {
    const words: PushWords = { title: s.title, body: withHost(s.body) };
    if (s.titleCode !== undefined) words.titleCode = s.titleCode;
    if (s.titleDetail !== undefined) words.titleDetail = s.titleDetail;
    return words;
  };
  // The slot, the machine and the session: the route half, built from no word of the summary.
  const routeFor = (s: HerdSummary, tag: string, topic?: string): PushRoute => {
    const route: PushRoute = { tag, paneId: s.paneId, renotify: s.renotify, badge: s.badge };
    if (sessionName !== undefined) route.session = sessionName;
    if (host !== undefined) route.host = host;
    if (topic !== undefined) route.topic = topic;
    return route;
  };
  const toMessage = (s: HerdSummary, tag: string, topic?: string): PushMessage => {
    const msg = assemblePushMessage(wordsOf(s), routeFor(s, tag, topic));
    // FORK: the agent rides in `data` for the service worker's Yes/No (web/src/sw.ts), beside `approve`.
    if (s.agent !== undefined) msg.agent = s.agent;
    return msg;
  };
  // FORK: one send path for both shapes — the herd summary of one pane and a pane's own notification
  // (one notification per agent, 1.27.0) carry the same Yes/No look and the same reply line. The mute
  // and the per-session / per-pane rules are decided BEFORE this (the coordinator's `isNotifiable`
  // never arms an alert for a muted pane), so neither shape can reach a muted session.
  const deliver = (s: HerdSummary, msg: PushMessage): void => {
    // A single blocked pane may earn Yes/No buttons — but only after a look at its tail, which is
    // a multiplexer round trip. Everything else sends on the spot, exactly as before: a caller
    // without a peek gets the synchronous path it always had.
    if (peek !== undefined && s.paneId !== undefined && s.status === "blocked") {
      const paneId = s.paneId;
      void (async () => {
        let approve: BinaryPromptPeek | null = null;
        try {
          approve = await peek(paneId);
        } catch {
          approve = null;
        }
        if (approve !== null) {
          msg.actions = YES_NO_ACTIONS;
          msg.approve = approve;
        }
        void push.send(msg);
      })();
      return;
    }
    // FORK: a single DONE pane says what it said. One journal read, on the same shape as the
    // blocked branch above — and on exactly the same terms: THE PUSH ALWAYS GOES OUT. A missing
    // line, a refused read or a throw leaves the body the address it already was, because "every
    // push must still show a notification" is a promise about the service worker having something
    // to show, and a body is not a reason to withhold one.
    if (replyPeek !== undefined && s.paneId !== undefined && s.status === "done") {
      const paneId = s.paneId;
      void (async () => {
        let peeked: ReplyLine | null = null;
        try {
          peeked = await replyPeek(paneId);
        } catch {
          peeked = null;
        }
        // FORK: the same turn is pushed once. Decided only when the journal named a turn — a pane
        // with no readable log keeps the old contract, every push goes out. Only a render that
        // buzzes is a new announcement: a silent re-render (a shrunk summary, or the summary moved to
        // one notification per agent and back, 1.27.0) re-draws what was already told and must land.
        if (peeked !== null && s.renotify) {
          if (pushedTurn.get(paneId) === peeked.turn) return;
          pushedTurn.set(paneId, peeked.turn);
        }
        // The agent's own words on a lock screen and through a third-party push service: every secret
        // shape masked first, as upstream masks what a blocked pane waits on (push-words-mask.ts, ADR 0186).
        const line = peeked === null ? null : maskPushWords(peeked.text);
        // FORK: when the agent's own line is there, the notification IS that line. The headline
        // becomes the pane's address ("AI Live · claude") and the verb goes — "claude is done"
        // above "AI Live · <what it said>" said nothing the line did not (2026-09-11). An EMPTY
        // title was tried and is worse: iOS fills it with the app's name, so the phone read
        // "Meow / from Meow / <line>". The title line is the platform's to draw, and so is the
        // "from Meow" beneath it; what is ours is the words, and the pane's address is the most
        // useful short thing to put there — it is what tells two panes of the same agent apart.
        // Without a line the old shape stands: the verb is then the only information there is.
        // FORK (2026-12-02, Simcoe's pick): the line IS the title and the body is empty. The pane's
        // address above it ("Agentry › meow · claude") was one more line to read past on the lock
        // screen; an empty title is not an option (iOS writes "Meow" there), so the bold line carries
        // the words. A long line is cut by iOS at the title's width — the operator chose that over a
        // second line.
        if (line !== null && FORK_PUSH_LINE_AS_TITLE_ON) {
          // The title is one line on iOS, the body wraps: the first clause leads, the rest follows.
          const { title, body } = splitHeadline(line);
          msg.title = title;
          delete msg.titleCode;
          delete msg.titleDetail;
          msg.body = body;
        } else if (line !== null && s.bodyLead !== undefined) {
          msg.title = s.agent === undefined ? s.bodyLead : `${s.bodyLead} · ${s.agent}`;
          // The title is no longer the catalogue's sentence, so the code that would let the
          // worker re-say it in the device's language must not ride along (ADR 0074): the
          // worker would otherwise put "claude is done" back over the pane's address.
          delete msg.titleCode;
          delete msg.titleDetail;
          msg.body = withHost(line);
        } else if (line !== null) msg.body = withHost(line);
        void push.send(msg);
      })();
      return;
    }
    void push.send(msg);
  };
  return {
    render: (s) => {
      if (mute.isMuted()) return;
      deliver(s, toMessage(s, herdTag));
    },
    clear: () => {
      if (mute.isMuted()) return;
      // FORK: `badge: 0` — nothing is outstanding, so the icon's dot goes with the notification.
      void push.send({ type: "clear", tag: herdTag, badge: 0 });
    },
    renderPane: (paneId, s) => {
      if (mute.isMuted()) return;
      const tag = paneTag(herdTag, paneId);
      deliver(s, toMessage(s, tag, paneTopic(tag)));
    },
    clearPane: (paneId) => {
      if (mute.isMuted()) return;
      void push.send(paneClear(herdTag, paneId));
    },
  };
}

/**
 * The notification tag of one pane's own notification: its session's slot tag and the pane id. Pure +
 * exported so the snooze route can close the same slots the sink opened.
 */
export function paneTag(herdTag: string, paneId: string): string {
  return `${herdTag}:${paneId}`;
}

/** The `clear` for one pane's own notification. It rides the pane's topic, so a queued alert and its
 *  retraction replace each other on an offline phone. */
function paneClear(herdTag: string, paneId: string): PushMessage {
  const tag = paneTag(herdTag, paneId);
  return { type: "clear", tag, topic: paneTopic(tag) };
}

/** One `clear` per pane, for the snooze route: it closes what is on screen without the sink's mute gate. */
export function paneClears(herdTag: string, paneIds: Iterable<string>): PushMessage[] {
  return [...paneIds].map((paneId) => paneClear(herdTag, paneId));
}

// ── A PUSH NAMES A PANE BY ITS GIVEN NAME, NEVER BY THE TERMINAL TITLE ──────────────────────────
// Every other surface leads with `paneName` (pane-name.ts), which falls back to the terminal title.
// A push may not. A program sets that title with an escape sequence, so anything running in the pane
// chooses it, and it can carry a path, a command line or a secret. A push crosses a third-party push
// service and shows on a lock screen, which is the last place for any of those. So the push asks
// {@link pushName}: the given name (`givenName`, pane-name.ts) and no fallback to the terminal title,
// not even a stale one. The given name includes, after every name a person set, the title the agent gave its session in
// its own journal (`agentTitle`, decided 2026-11-13): it is the name the person sees for the session in the
// harness itself, it is cleaned and capped by the one normalizer (session-title.ts) before it reaches
// a view, and control and bidi characters are stripped again here. A pane with no given name gets the
// neutral harness word, and the digest's collision rule adds its place when two read the same. The
// body and title are masked on top (`push.ts` § redactPushMessage). Written down in docs/security.md.

export { pushName, stripControlChars } from "./push-name.ts";

function cleanAskText(askText: AskPushText): AskPushText {
  const title = askText.title === undefined ? undefined : stripControlChars(askText.title);
  const line = askText.line === undefined ? undefined : stripControlChars(askText.line);
  if (title !== undefined && line !== undefined) return { title, line };
  if (title !== undefined) return { title };
  if (line !== undefined) return { line };
  return {};
}

/** A pane's two activity timestamps, as a snapshot carries them. */
export interface SeenStamps {
  paneId: string;
  lastActiveAt?: number;
  lastSeenAt?: number;
}

interface Alert {
  agent: string;
  /** Raised by the ask guard for an ask that travels as data: the title says "Permission needed". */
  ask?: true;
  /** The program's own words for the ask's push (`durable/ask-push.ts`), cleaned. Only with `ask`. */
  askText?: AskPushText;
  /**
   * What a blocked pane waits on, in the agent's own words, read from its journal when the alert fires
   * (`waiting-words.ts`, `push_words`, ADR 0186), cleaned. Never with `ask`, and only for `blocked`.
   */
  said?: AskPushText;
  /** What a push calls this pane — {@link pushName}, the operator's label and never the title. */
  label: string;
  /** Where it sits — `space › tab`, or the space alone. The one place rule, same module. */
  place: string;
  status: NotifiableStatus;
  /** The pane as it was when the alert armed — what a per-pane rule is matched against on a prefs
   *  change (bridge/notify-prefs.ts `ruleFor`), since the coordinator never re-reads the herd. */
  pane: AgentView;
  /**
   * A `blocked` alert for a pane that stopped on an error (AgentView.blockedBy): it asks for a look, not
   * an answer, so seeing the pane retracts it like a finished one ({@link retractSeen}).
   */
  error?: true;
}

/** Whether seeing the pane is the end of this alert: a finished pane, or one that stopped on an error. */
function endsWhenSeen(alert: { readonly status: NotifiableStatus; readonly error?: true }): boolean {
  return alert.status === "done" || alert.error === true;
}

/**
 * The digest body's per-alert labels, with a shared name disambiguated by its place. Applied only to
 * a name that collides with another outstanding alert's — a lone name is never touched — and only
 * once: two panes sharing both a name AND a place stay indistinguishable rather than chase a longer
 * key. That residual collision is rare (both panes would need the same name in the same tab) and the
 * digest still names every pane it can.
 */
function digestLabels(alerts: readonly Alert[]): string[] {
  const counts = new Map<string, number>();
  for (const a of alerts) counts.set(a.label, (counts.get(a.label) ?? 0) + 1);
  return alerts.map((a) => ((counts.get(a.label) ?? 0) > 1 ? `${a.label} · ${a.place}` : a.label));
}

// ── THE BUILDERS OF A HERD PUSH'S PARTS (push-parts.ts) ───────────────────────────────────────────
// `titleOf` and `bodyOf` are the only readers of an alert's `askText` and `said`, the words a program or
// an agent chose. `routeOf` takes no alert at all, so no word can reach the slot, the pane a tap opens
// or the icon count, and through them the pictures the service worker draws.

/**
 * One alert's title.
 *
 * An ask's push is GENERIC by rule: the pane's push name and nothing of the ask, because the ask's
 * title and its tool line are the program's words and can carry a path or a command. The program MAY
 * choose the words (`askText`, already cleaned and cut). Its title goes after the pane's push name, so
 * the push still says where it comes from, and carries no code: those words are not Collie's to
 * translate.
 *
 * With push words on (ADR 0186), a blocked pane that is no ask says what it waits on the same way:
 * the agent's words after the pane's push name.
 */
function titleOf(a: Alert): Pick<PushWords, "title" | "titleCode" | "titleDetail"> {
  if (a.ask === true) {
    return a.askText?.title !== undefined ? { title: `${a.label}: ${a.askText.title}` } : pushTitle("ask.permission", { pane: a.label });
  }
  if (a.said?.title !== undefined) return { title: `${a.label}: ${a.said.title}` };
  return pushTitle(a.status === "blocked" ? "agent.blocked" : "agent.done", { agent: a.agent });
}

/**
 * One alert's body: the ask's or the agent's line when it has one, else the PLACE, and nothing else.
 * A push says the same two things the screens say — what it is called (the title) and where it sits —
 * so the notification and the dashboard row it deep-links to read alike. The cwd is deliberately
 * gone: a full absolute path on a lock screen is the least readable fact Collie has, and the space
 * and tab are what locate the work.
 */
function bodyOf(a: Alert): string {
  const line = a.ask === true ? a.askText?.line : a.said?.line;
  return line ?? a.place;
}

/** The digest's title: a count, in the catalogue's words. Never an agent's. */
function digestTitleOf(alerts: readonly Alert[]): Pick<PushWords, "title" | "titleCode" | "titleDetail"> {
  const allBlocked = alerts.every((a) => a.status === "blocked");
  const allDone = alerts.every((a) => a.status === "done");
  const code = allBlocked ? "herd.blocked" : allDone ? "herd.done" : "herd.mixed";
  return pushTitle(code, { count: alerts.length });
}

/** The digest's body: the panes' push names. Never an agent's words. */
function digestBodyOf(alerts: readonly Alert[]): string {
  return digestLabels(alerts).join(", ");
}

/** The coordinator's half of a push's route: the pane a tap opens (none for a digest), the buzz, the count. */
function routeOf(paneId: string | undefined, renotify: boolean, badge: number): Pick<PushRoute, "paneId" | "renotify" | "badge"> {
  return paneId === undefined ? { renotify, badge } : { paneId, renotify, badge };
}

export class NotificationCoordinator<H = unknown> {
  /** paneId → debouncing alert (timer + its kind) that hasn't entered the summary yet. */
  private readonly pending = new Map<string, { handle: H; status: NotifiableStatus; pane: AgentView; error?: true }>();
  /** paneId → alert that has fired and is reflected in the current summary (insertion-ordered). */
  private readonly outstanding = new Map<string, Alert>();
  /** Which shape is on the lock screen right now, so a switch of the preference can move it over. */
  private individualShown: boolean;

  constructor(
    private readonly clock: NotifyClock<H>,
    private readonly sink: NotifySink,
    private readonly delayMs: number,
    // Whether a transition into a status should notify, read live from the prefs store so a runtime
    // change is honoured. A disabled kind behaves exactly like a non-notifiable status (idle/working).
    // The pane rides along so a per-pane rule can answer; a caller that ignores it gets the switches.
    // FORK: that rule is also the notify.toml session/pane mute (3969b9b0), so it holds in both shapes.
    private readonly isNotifiable: (status: AgentStatus, pane: AgentView) => boolean,
    // Whether each alert is its own notification, read live like `isNotifiable`. Absent: the summary.
    private readonly individual: () => boolean = () => false,
    // What a blocked pane waits on, in the agent's own words (`waiting-words.ts`), asked when its alert
    // fires. Absent when `push_words` is off in the config, or transcripts are off (ADR 0186): the push
    // stays generic. The caller also answers nothing while the Settings switch is off.
    private readonly wordsFor?: (paneId: string) => AskPushText | undefined,
  ) {
    this.individualShown = individual();
  }

  /**
   * Wire to `StateEngine.onTransition`. `cause` is `"ask"` when the ask guard raised the push
   * (`durable/ask-push.ts`): the title then says a permission is needed, in generic words.
   */
  onTransition(agent: AgentView, from: AgentStatus, rawTo: AgentStatus, cause?: "ask", askText?: AskPushText): void {
    const id = agent.paneId;
    // Herdr 0.9 can report a finished turn as `idle` instead of `done`, and tmux and zellij never
    // report `done` (issue #345), so a `working → idle` flip IS the completion and is read as `done` from here on: the Finished pref,
    // the debounce, the verb and the payload all behave as for a real `done`. Only that exact pair
    // counts. `blocked → idle` (the operator answered the prompt) and every other way into `idle`
    // stay a resolve. Known limit: an agent the operator interrupts also goes `working → idle` and
    // will push. Not `isNewWork`: that one includes `blocked → idle`.
    const to: AgentStatus = from === "working" && rawTo === "idle" ? "done" : rawTo;
    // A child the multiplexer recorded reports its finish to its parent (`quietWhenDone`, ADR 0204): its
    // own `done` never pushes, and a blocked alert it still had resolves here. Its `blocked` still pushes,
    // and a tag never sets the flag.
    // FORK: the pane rides along, so a per-pane or per-session rule answers for it (notify-prefs.ts).
    if ((agent.quietWhenDone === true && to === "done") || !this.isNotifiable(to, agent)) {
      // Resolved to a non-notifiable (or preference-disabled) state: drop a still-pending alert,
      // retract a delivered one.
      this.resolve(id);
      return;
    }
    // (Re)arm the debounce. A blocked→done flip lands here too, so only the latest verb survives.
    this.cancelPending(id);
    const alert: Alert = {
      agent: stripControlChars(agent.agent),
      label: pushName(agent),
      place: stripControlChars(panePlace(agent)),
      // SAFETY: `onTransition` is only reached for a status the prefs call notifiable, and the
      // notifiable set IS `NotifiableStatus` (blocked/done) — `isNotifiable` returns false for
      // every other member of `AgentStatus`, so this branch cannot be entered with one.
      status: to as NotifiableStatus,
      pane: agent,
    };
    if (cause === "ask" && to === "blocked") {
      alert.ask = true;
      if (askText !== undefined) alert.askText = cleanAskText(askText);
    } else if (to === "blocked" && agent.blockedBy === "error") {
      alert.error = true;
    }
    const handle = this.clock.schedule(() => {
      this.pending.delete(id);
      // Asked at fire time, after the debounce: the poll that reads the journal has run by then.
      const said = alert.status === "blocked" && alert.ask !== true ? this.wordsFor?.(id) : undefined;
      if (said !== undefined) alert.said = cleanAskText(said);
      this.outstanding.set(id, alert);
      this.emitAlert(id, true);
    }, this.delayMs);
    this.pending.set(id, alert.error === true ? { handle, status: alert.status, pane: agent, error: true } : { handle, status: alert.status, pane: agent });
  }

  /**
   * FORK: the operator is looking at this pane (a pane read carrying `x-collie-seen`, server.ts) —
   * its alert has done its job. Drop it, pending or delivered, so it is not pushed after the fact
   * and does not ride along in every later "N agents done" summary. Herdr 0.9 reports most finished
   * turns as `idle` (#345), and an `idle` pane makes no further transition until its next turn, so
   * without this an opened pane stayed in the summary for as long as nobody typed into it.
   */
  onSeen(paneId: string): void {
    this.resolve(paneId);
  }

  /** Wire to `StateEngine.onRemove` — a vanished pane is implicitly resolved. */
  onRemove(paneId: string): void {
    this.resolve(paneId);
  }

  /**
   * Re-evaluate every pending + outstanding alert against the current prefs after they change,
   * dropping any whose kind is now disabled: cancel a still-debouncing timer, retract a delivered
   * alert. Retractions re-emit the shrunk summary (or a clear) once, silently. Call after the prefs
   * store is updated (see the /api/notifications/prefs route).
   */
  applyPrefs(): void {
    // First move what is on screen to the shape the preference asks for, so the retractions below
    // close alerts in the shape they are shown in.
    this.followIndividualPref();
    // Drop pending timers for a now-disabled kind — nothing was shown yet, so no re-emit is needed.
    for (const [id, p] of this.pending) {
      if (!this.isNotifiable(p.status, p.pane)) this.cancelPending(id);
    }
    // Retract delivered alerts of a now-disabled kind; re-emit the shrunk summary once if any went.
    const removed: string[] = [];
    for (const [id, a] of this.outstanding) {
      if (!this.isNotifiable(a.status, a.pane)) {
        this.outstanding.delete(id);
        removed.push(id);
      }
    }
    this.retract(removed);
  }

  /**
   * Move what is on screen to the shape the preference now asks for, silently: the alerts were
   * already announced, so a change of shape is not a new one. Switching on closes the summary and
   * opens one notification per outstanding pane; switching off closes those and opens the summary.
   */
  private followIndividualPref(): void {
    const now = this.individual();
    if (now === this.individualShown) return;
    this.individualShown = now;
    if (this.outstanding.size === 0) return;
    if (!now) {
      for (const id of this.outstanding.keys()) this.sink.clearPane(id);
      this.emit(false);
      return;
    }
    this.sink.clear();
    for (const id of this.outstanding.keys()) this.emitAlert(id, false);
  }

  /**
   * Retract the finished alerts of panes opened since they finished, from each poll's timestamps
   * (bridge/activity.ts). A finished pane stays `done` or `idle` after you read it, so no transition
   * would ever retract its alert, and it would sit on the lock screen and in the icon's count. A pane
   * that stopped on an error goes the same way, since it waits on no answer. Any other blocked alert
   * stays: only an answer clears it. A pane without both timestamps is left alone.
   */
  retractSeen(panes: Iterable<SeenStamps>): void {
    const removed: string[] = [];
    for (const { paneId, lastActiveAt, lastSeenAt } of panes) {
      if (lastActiveAt === undefined || lastSeenAt === undefined || lastSeenAt < lastActiveAt) continue;
      const pending = this.pending.get(paneId);
      if (pending !== undefined && endsWhenSeen(pending)) this.cancelPending(paneId);
      const outstanding = this.outstanding.get(paneId);
      if (outstanding !== undefined && endsWhenSeen(outstanding)) {
        this.outstanding.delete(paneId);
        removed.push(paneId);
      }
    }
    this.retract(removed);
  }

  /**
   * Tear down this session's notifications: cancel every pending timer and retract everything
   * outstanding, closing the herd slot. Called when a session is disposed (its socket vanished) so
   * its alerts never linger on the lock screen with no live session behind them.
   */
  clearAll(): void {
    for (const id of this.pending.keys()) this.cancelPending(id);
    const gone = [...this.outstanding.keys()];
    this.outstanding.clear();
    if (gone.length === 0) return;
    if (this.individual()) {
      for (const id of gone) this.sink.clearPane(id);
      return;
    }
    this.sink.clear();
  }

  /**
   * The operator cleared their notifications (`POST /api/notifications/clear`), which stamps every
   * pane seen: drop every finished alert, still debouncing or shown, as {@link retractSeen} does on
   * the next poll after a pane is opened, only now. A blocked alert stays, because a question still
   * waiting is state, not news, and only an answer clears it. The retraction goes out the way any
   * other does: a shrunk summary, or each pane's own clear.
   */
  retractFinished(): void {
    // A pane's LATEST status decides, so it is read before any timer is cancelled: a pane whose
    // alert went out as blocked and which has since finished (its done alert still debouncing) is
    // finished now, and its blocked alert goes with the pending one. One still debouncing as blocked
    // keeps its timer, whatever was shown before.
    const finished = new Set<string>();
    for (const [id, a] of this.outstanding) if (a.status === "done") finished.add(id);
    for (const [id, p] of this.pending) {
      if (p.status === "done") finished.add(id);
      else finished.delete(id);
    }
    const removed: string[] = [];
    for (const id of finished) {
      if (this.pending.get(id)?.status === "done") this.cancelPending(id);
      if (this.outstanding.delete(id)) removed.push(id);
    }
    this.retract(removed);
  }

  /** The panes with an alert on screen, for the snooze route's clear of what is shown. */
  outstandingPaneIds(): string[] {
    return [...this.outstanding.keys()];
  }

  private resolve(id: string): void {
    this.cancelPending(id);
    if (this.outstanding.delete(id)) this.retract([id]);
  }

  /** Take already-removed alerts off the screen: each one's own notification, or the shrunk summary. */
  private retract(removed: readonly string[]): void {
    if (removed.length === 0) return;
    if (!this.individual()) {
      this.emit(false);
      return;
    }
    for (const id of removed) this.sink.clearPane(id);
  }

  /** Show one alert: its own notification when the preference is on, else the summary it joined. */
  private emitAlert(id: string, renotify: boolean): void {
    const alert = this.outstanding.get(id);
    if (alert === undefined || !this.individual()) {
      this.emit(renotify);
      return;
    }
    this.sink.renderPane(id, this.single(id, alert, renotify));
  }

  /** Re-render the single herd summary from whatever's outstanding (or clear it when empty). */
  private emit(renotify: boolean): void {
    if (this.outstanding.size === 0) {
      this.sink.clear();
      return;
    }
    this.sink.render(this.summarize(renotify));
  }

  private summarize(renotify: boolean): HerdSummary {
    const entries = [...this.outstanding.entries()];
    if (entries.length === 1) {
      const [paneId, a] = entries[0]!;
      return this.single(paneId, a, renotify);
    }
    const alerts = entries.map(([, a]) => a);
    return { ...digestTitleOf(alerts), body: digestBodyOf(alerts), ...routeOf(undefined, renotify, alerts.length) };
  }

  /** What one agent's alert says on its own: the summary of one, and the whole of an individual one. */
  private single(paneId: string, a: Alert, renotify: boolean): HerdSummary {
    // One agent → deep-link straight to its pane on tap.
    // FORK: `bodyLead` is the half that survives when the sink has the agent's own line for the rest
    // (the pane's PLACE, what the body says since 1.9.0's one-place rule); `agent` and `status` let the
    // sink decide on Yes/No buttons and on the done line (makeNotifySink).
    return { ...titleOf(a), body: bodyOf(a), bodyLead: a.place, agent: a.agent, status: a.status, ...routeOf(paneId, renotify, 1) };
  }

  private cancelPending(id: string): void {
    const p = this.pending.get(id);
    if (!p) return;
    this.clock.cancel(p.handle);
    this.pending.delete(id);
  }
}
