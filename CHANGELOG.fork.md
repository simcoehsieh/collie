# Fork changelog

Changes that exist only in `simcoehsieh/collie`, newest first. Upstream's own history stays in
[`CHANGELOG.md`](./CHANGELOG.md), **untouched** — that file is the one place a `git merge
upstream/main` would otherwise conflict on every single release, because upstream appends at exactly
the spot a fork entry would sit. Keeping the two lists apart makes an upstream merge conflict-free by
construction, and a conflict that never happens cannot be resolved wrong in a hurry.

Same style as upstream's: one short line per change, landing order within a section, no commit hash.
Version headings are upstream's — a fork entry records which upstream release it landed on top of,
not a version of its own (`bin/collie version` reports upstream's number plus the commit, and that
stays true).

## On top of 1.34.0

Merged upstream v1.34.0 (2026-12-29): 1 release, 57 commits, 3 conflicted files. Infra taken whole: Claude Code
2.1.358's question dialogs (tabs, pick-many, review) and the auto mode setup offer have their cards, a dialog notice
goes with its dialog, a still pane is parsed once, a closed pane's beacon is read once, sends on an overloaded
machine wait for late reads, subagent reports draw as notes. The fork keeps its own `idleTimeout` (`IDLE_TIMEOUT_S`,
150 s), which covers upstream's new 30 s. The blind-road tally is upstream's 824 dialogs and the fork's 9. No UI
capability and no restyle in the release; no fork patch dropped; no new fork gate.

## On top of 1.33.3

- A message you send stands in the transcript at the tap, and the thread follows the agent while it works. The
  transcript read the whole history page once the mirror had held still, so nothing new showed until the turn
  ended. It now reads the live chat window (`hooks/use-live-transcript.ts`) and draws the composer's pending line
  and the agent's queue. `/history` stays for a machine with no chat route. Turns are memoised.

Merged upstream v1.33.3 (2026-12-25): 1 release, 14 commits, 3 conflicted files. Infra taken whole: Claude
Code 2.1.353's sign-in field and picker (`/login` from the phone), the survey card on a narrow pane, a draft
taken over from the terminal sent once, a slash command by its other name, a list as tall as its pane. New
here: the fork's send queue never takes a submit of the draft the box already holds, which it would have typed
a second time (`composer.fork-same-draft-queue.test.tsx`). The fork's effort-row notice gap (2.1.337) stays
beside upstream's cut gap items. No UI capability and no restyle in the release; no fork patch dropped; no new
fork gate.

## On top of 1.33.2

Merged upstream v1.33.2 (2026-12-22): 1 release, 14 commits, 3 conflicted files. Infra taken whole: Claude
Code 2.1.346's Heads up notice without its star and the `◎` status pill, single-line sends with a curly left
quote to Antigravity as one paste, full-size icons on the large-screen layout, loopback-only Rex ports left out,
the pi-open-tui editor, the omp 19 model switcher. UI capability taken: PDF attachments; the fork's shared
`configBody` publishes the list with `pdf` in it. The fork's effort-row notice gap (2.1.337) stays beside
upstream's new pill row. No restyle in the release; no fork patch dropped; no new fork gate.

## On top of 1.33.1

Merged upstream v1.33.1 (2026-12-20, with v1.32.3, v1.32.4 and v1.33.0 under it): 4 releases, 42 commits,
5 conflicted files. Infra taken whole: sends to a slow-redrawing pane, Claude Code 2.1.350 slash commands
under the warning banner, a branched Claude session keeping its tab's name, long messages to Antigravity
as one paste, widened crew views per session, desktop scrollbars on wide tables and code, IPv6 port links,
owner tokens (none minted here). UI capability taken: Tab name first (Settings, off by default); the fork's
pane menu carries its Rename hint, and the fork's reply table, figure and chart join the desktop
scrollbar (`content-x-scroll`). No restyle declined (the Rex icon never shows here). No fork patch
dropped; no new fork gate.

## On top of 1.32.2

Merged upstream v1.32.2 (2026-12-12, with v1.30.2, v1.31.0, v1.32.0 and v1.32.1 under it): 5 releases,
723 commits, 50 conflicted files. Infra taken whole: Claude Code 2.1.330–2.1.339 dialogs and sends,
`claude -p` no longer taking a Herdr pane's conversation, Codex narrow panes, pickers and native hooks,
Antigravity 1.5.26, launchd `ProcessType Interactive`, the "New version, tap to update" line in place of a
reload under the operator, secret masking in pushes, the Collie API (experimental; no token minted here),
usage windows without the Claude login, the ChatGPT speech option removed. UI capabilities taken in the
fork's look: the session tree, Move / Move under / Mark seen in the fork's grouped pane menu (Manage), the
row's hold-and-drag reorder, Suggested prompt chips, Claude Code progress lines and recap, Edit on the
waiting card, the large-screen sidebar's full menu, "Show what the agent needs", "Scroll closes the
keyboard", the `@` file picker, prefix+o. Declined restyles: the large-screen Dashboard's one grid and dock
(1.32.0) and its centred column (1.31.0) — the fork keeps its wide dashboard; Antigravity's arch mark — the
fork keeps its own artwork. No new fork gate.

- **Dropped:** a closed pane no longer sends the operator Home; upstream's landing on the neighbouring pane
  fixes the same thing, so the fork's own Home return is gone.
- **Merge decisions that later merges must know:**
  - `GET /api/events` is two things on one path: the fork's live feed (a paired device sending
    `accept: text/event-stream`, which `lib/live-feed.ts` does) and upstream's Collie API events (a client
    token or the local door, whatever it accepts).
  - The fork's `artifacts` server option is optional and defaults to the state dir's store, so upstream's
    server tests that build the options without it compile.
  - The fork's routes (`/api/quota`, `/api/docs`, `/api/doc/<slug>`, `/api/boot`, `/api/dirs`,
    `/api/preview`, `/api/artifacts`) have one `device` row in `bridge/api/http-routes.ts`: no client token
    reaches them.
  - The fork's done-push line now goes through upstream's `maskPushWords`: a full commit hash and the word
    after "token:" or "session:" show as `••••`.
  - Upstream's "words" in a needs-you push do not reach this install: every pane is a crew member's, and
    the lead's `PeerNotifier` has no words source.
  - Upstream tests that pin a declined restyle are not carried (the one-grid dashboard in
    `agent-list-wide.test.tsx`, the arch in `agent-icon.test.tsx`); two upstream row tests read the fork's
    `Shell > button` row (`agent-card-signals`, `seen-mark-target`).
  - The before/after shot spec (`.claude/skills/collie-upstream-sync/scripts/shots.spec.ts`) takes `agent`,
    `agents`, `api` and the steps `rclick`, `type`, `fill` and `back`.

## On top of 1.30.1

- **A push needs a live Cloudflare Access sign-in.** With the Access gate on, every notification (reply previews, alerts, clears, update notices, test pushes) goes only to a browser whose Access session is still valid and whose account is still allowed. A phone signed out of Access, or a subscription made before this change, gets nothing until the app is opened again through Access.
- A dashboard row no longer ends in the machine name (`⊟ peiyudemac-mini…`): every pane shown lives on one crew member, so it said the same thing on every row. The cache reading keeps its place; the pane header and the write sheets still name the machine (`FORK_ROW_HOST_ON`).
- A member's "needs you" push has its Yes/No buttons again: the lead reads the member's screen through the crew link before it sends.
- A "done" push is the key point of the agent's reply, measured to fit the lock screen with no "…": the first sentence (or clauses) as the title, the rest of the first paragraph, in whole sentences, as the body; the pane address and the machine name (`peiyudemac-mini-hc ·`) are gone from every push.
- A member's "is done" push carries the agent's own first line again. Since the panes moved to herdr-core every push is a member's, and the lead pushed those with the address only; it now reads the line through the crew link (`pane/<id>/history`). The line also skips a leading Markdown table, so a "table first" reply shows its first sentence, not the header row.
- **Pane notification rules also apply to crew members.** A pane set to alert only when it needs input stays quiet when it finishes, including when a different machine reports the change.

- **The desktop dashboard gives session names a wider column.** Long pane names wrap, workspace groups share a broad reading column, and Spaces and Usage sit beside them. Each device keeps its saved filters and folded sections.

- **Codex panes can open their formatted conversation on Herdr Core.** Meow checks the terminal’s thread identity against its saved history. A fresh device opens readable conversations automatically and remembers a manual Terminal choice.

- **The desktop pane header switches between Transcript and Terminal.** Select a pane to change how its replies are displayed.

- **Chat draws diagrams and colours code in replies.** Mermaid flowcharts, pies and categorical bar and line charts open as pictures with their source and copy control. Code shows its language and highlights changes. Tables align numeric columns and pan independently on a phone. Very large tables keep their searchable, copyable source. In Chat and terminal settings, each device can open new agent panes on their formatted transcript.

- **A single desktop pane fills the workspace.** Opening another pane beside it splits the space. The width control remembers a manual choice.

- **Cloudflare Access can sign browsers in directly.** Set `COLLIE_ACCESS_REPLACES_PAIRING=1` with the Access team, application audience and allowed emails to open Meow without a pairing code.

Merged upstream v1.30.1 (2026-11-27, with v1.28.0 through v1.30.0 under it): 10 releases, 2620 commits,
120 conflicted files (172 against git's own merge base; the release branch's 1.27.x commits sit on
upstream's main under other hashes, so the merge was computed from v1.27.4). Infra taken whole: the Send
Protocol's reliability work (refused sends say what Collie saw, Send anyway, the agent's own word settles
a send, words never lost, the calm send that empties the box at the tap), Claude Code 2.1.328–2.1.330,
Codex, omp, pi, agy and opencode screen reads, the paired-device registry's racy-timestamp rule, Changes
bound to Files' deny list, signed crew request size caps, no crew redirects, the silent-clear budget, the
local key's read-only view, `?logical=1`, the WalkyTalky off switch and its prompt-free skill.
UI taken in the fork's design: Settings as eleven pages with a search (the fork's gates moved onto the new
pages), Profiles, the pane's account word, message pins, the fullscreen reply editor, the unsent-draft
pencil, the session filter, the large-screen dashboard and keyboard shortcuts. Off as upstream ships them
(experiments): tricks, the Hill, Rex, the local API, Claude data sends.

- **Dropped, upstream now has it:** the fork's optimistic clear-on-tap send (upstream's calm send, M104,
  does the same with tests; the fork's "Stop and edit what you sent" now arms on the verified send); the
  paired-device registry's one-second stat throttle (it would have broken upstream's racy-timestamp rule,
  which reads a CLI revocation on the very next request); the fork's lazy route elements with skeletons
  for Settings, Updates, Crew, Machines, History, Changes and the conversations (upstream loads them
  through the router's `lazy` now); the fork's text Wordmark (upstream draws the sidebar name as
  outlines, and a branded build shows `BRAND_WORD` there instead).
- **Off since this merge:** the fork's desktop hotkeys listener (`hooks/use-hotkeys.ts` stays for its
  helpers): upstream's keyboard (`useShortcuts`) binds the same keys and two listeners moved twice per
  press. The 44px phone tab and pane rows of ADR 0171 and the space door in the tab row
  (`FORK_PHONE_ROWS_ON`): the pane header and the tab row keep the fork's shapes. Settings' theme picker,
  "Make Collie your own" and Character (`FORK_THEMES_ON`: the header is the cat, which no character
  replaces), the Zoom pill and Pane navigation rows, Report a problem and the first-run row on the new
  Updates and about page.
- **Kept the fork's, upstream's differs:** the header mark (`collie-home.tsx` keeps the cat; upstream's
  mark contract, beads and character picker do not apply, and the app updating or an agent starting
  turns the cat instead), the connection strip with its green "Connected" flash (upstream moved it onto
  its mark), the pane menu's grouped rows (upstream's walky-off row and back-to-agent-view row ported in),
  the tab row's dashed "+" and its launcher hold (the fork's sheet is now `launcher-pin-sheet.tsx`, so
  upstream owns `new-tab-sheet.tsx`), the composer's in-field microphone and always-Send round button
  (upstream's mic-first button and second draft mic are not drawn), and the fork's palette and tokens in
  `index.css` (upstream's new tokens added beside them).
- **Settings with maintainer-managed updates:** with no System page left, the Updates and about row sits
  LAST on the index with no dot; Low power is on Keys and touch.
- **Lockfiles:** both re-locked from the fork's own (`bun install` over the merged `package.json`), so
  the 2026-11-26 upgrades and held versions stand; upstream's new web dependencies (MathJax, KaTeX, the
  hast utilities, Phosphor and Iconoir glyph sets) were resolved fresh under the 7-day release age.
- **Fixed while landing it:** the dashboard row's memo (`AgentCard`) compared five named props, so a
  session filter's marks and a draft's pencil under another machine's address never reached a row whose
  pane had not changed; it now compares every prop (handlers by presence, `draftScope` by value). The
  phone's tab row had taken upstream's 44px cell into the fork's 30px row; it is the fork's 30px row
  again, with upstream's clear inks and weights and no bar of ink under the open tab (the bar stays on
  the large screen's bar). The sheet's handle row is `pb-0.5` under the redesign's 6px handle, so it is
  the 1rem `SHEET_BODY_STICKY` sums. M102's "no tap vanishes" reaches the fork's controls: the in-field
  microphone is dimmed with its tap kept (it says why it cannot record) and the Quick dock's harness
  pills stay live while a send runs. The keyboard's hints sit on the fork's own controls (the cat mark,
  the dashed "+", Find and the Chat/terminal row). The artifact pages load through `lazyScreen`.
  Upstream's space door in the tab row is ported behind `FORK_PHONE_ROWS_ON`, off here.
  The `/math/*` route called upstream's three-argument `serveStatic`, which in the fork takes the ETag
  validator third, so the math store's root went in as a validator and `web/dist` was served instead;
  it passes the root fourth now (`bridge/math/http.test.ts` pins the call). `lib/brand.ts` reads the
  stock brand when no build defined `__BRAND__` (the sync skill's Playwright shots import app code).

### Security fixes (2026-11-27, security-audit run-4)

- **Removing the named deputy revokes its warrant at every peer** (`collie:crew:removed-deputy-warrant-retains-peer-authority`,
  high). `crew remove` and a member's `leave` on the lead mint the next warrant generation naming nobody in the same
  write (`removeMemberRevokingDeputy`, `bridge/crew/warrant.ts`); the lead's sweep pushes it, and a peer that takes it
  refuses the removed machine's takeover as `generation`. Before, every other peer kept the old warrant for up to 30
  days. The CLI says the revocation is pending until the peers have it.
- **A relayed designation warrant no longer deposes a lead** (`…deposed.ts:isDepositionProof:relayed-warrant-no-presenter-binding`).
  `isDepositionProof` takes the presenter and requires it to be the member the warrant names, at the boot gate, the
  sweep and `POST /crew/v1/warrant` alike. A relayed self-heal is gone with it: the deposed lead learns from the new
  lead's direct push (RFC §9), or from the operator.
- **An unproven `lead_conflict` no longer deposes a running lead** (`…index.ts:onLeadConflict:unproven-conflict-deposes-live-lead`).
  The sweep's fast path deposes only on that proof (`leadConflictDeposes`); otherwise it warns once per member.
- **The bridge and the CLI write the trust store and the paired-device registry as one transaction each**
  (`collie:crew:cross-process-trust-store-write-revocation-race`, `collie:pairing:cross-process-registry-write-revocation-race`).
  One mechanism for both, `bridge/file-lock.ts`: an `O_EXCL` lock file next to the state file (a dead holder's is taken
  over after 10 s), held from the read to the rename by every writer. `TrustStore.update` re-reads the file inside it
  instead of writing its cache; the registry's stamp, claim and revoke take it in `PairingStore.serialize`, and
  `devices revoke`, `set-expiry` and `clear-expiry` take it around their read and write (and now write a temp file and
  rename it). A bridge write that started before a CLI revocation can no longer put the revoked member or device back.
- **`collie push forget` reaches the running bridge** (`collie:push:cli-forget-not-observed-by-active-store`). The bridge
  saves the subscriptions under the same lock, and before every send and save it takes another writer's removals (the
  file's stat changed): it sends nothing more to a forgotten row and no save of its writes the row back. Temp file
  names are unique per write.
- **A device's pairing ending retires its push subscriptions** (`collie:push:pairing-revocation-does-not-retire-subscription`).
  A revoke (phone or CLI), a re-pair over an expired label and the CLI-revoke watch drop that device's rows
  (`Push.forgetDevice`, through `forgetDevice` in `server.ts`), and before each send the bridge drops the rows of a label
  the registry no longer admits (revoked behind its back, or expired). Rows with no device label are kept: nothing says
  whose they are. Operator: re-pairing a device needs nothing more; it subscribes again when it opens Meow.
- **Only the named workspaces reach the phone** (`COLLIE_SHOW_SPACES`, comma-separated labels). Every other
  workspace is dropped from the snapshot before the state engine reads it: not on the dashboard, the switcher or
  search, and its panes never push. Unset, nothing is filtered. This machine shows `Agentry` only.

## On top of 1.27.4

Merged upstream v1.27.4 (2026-11-08, with v1.25.6 through v1.27.3 under it): 11 releases, 536 commits,
52 conflicted files. Infra taken whole: one tap on Send with the iPhone keyboard up, Codex 0.166–0.167
folder-trust and hook-trust prompts, Claude Code 2.1.317 rating survey, verbose token row and ghost
suggestion, a long slash command submitted again, Stop's put-back card, agy 1.4.12 sub-agent band,
Herdr's front folder, Chrome's silent-push budget, a bridge that exits when its port will not open,
the loopback Origin check, the composer's spellchecker off, and the wide layout's tablet fixes.
UI taken (operator, 2026-11-08): one notification per agent (on, upstream's default), the sidebar's
status marks, a printed image in a sheet, the finished-pane ring after a look, `/slot/<n>`.

- **One notification per agent keeps the fork's rules:** a `notify.toml` mute (`dev`) sends nothing in
  either mode, Apple still gets no retraction, and the pane's own notification carries the fork's line
  and buttons (`bridge/notifications.test.ts`, "FORK: notify.toml session mute holds…").
- **Off in the shipped app:** upstream's new default look (`FORK_NEW_LOOK_ON`: folder tab, chat-box
  composer, Atkinson, grain, warmer greys), the Settings Zoom pill row (`FORK_ZOOM_PILL_CHOICE_ON`), the
  worktree row's second line and the header's repo name (`FORK_BRANCH_LABEL_ON`), the Jobs mark
  (`FORK_BELT_PINS_ON`), Updates as the first Settings row and the gear's update dot
  (`MAINTAINER_MANAGED_UPDATES`). The tab row keeps the fork's dashed "+".
- **Telemetry:** upstream's daily ping is off on a `-dev` build by upstream's own rule, and this
  install's `.env` also sets `COLLIE_TELEMETRY=0`.
- **Dependencies upgraded for security (2026-11-26):** both lockfiles moved to the newest releases the
  7-day `minimumReleaseAge` allows, clearing every OSV finding in `web/bun.lock` but `glob` 11 and
  `minimatch` 10 (build-time only, under `workbox-build` 7.4.1, which has no release past glob 11).
  Held on purpose, so the next upstream merge meets no code change: `oxlint` 1.78.0, `@types/bun`
  1.3.14, `lucide-react` 1.22.0, `sugar-high` 2.4.1, `jsdom` 29, `msw` 2. On a lockfile conflict at
  the next merge, take upstream's lockfile and re-run `bun update` in each tree.

## On top of 1.25.5

Merged upstream v1.25.5 (2026-11-02, with v1.24.0 through v1.25.4 under it): 10 releases, 920 commits,
111 conflicted files. Infra taken whole: the probe that waits for late keys, the session rating and
/permissions fixes for Claude Code 2.1.307–2.1.316, screenshot paths and long pastes into Claude, sends
on a slow disk, Codex 0.166 and Ultra prompts, agy 1.4.4–1.4.8 cards with agy Chat and History, held
sends that go as soon as the box is free, `collie doctor`'s sends rows, the terminal symbols font.
UI taken in the fork's design (operator, 2026-11-02): belt Stop, Steer on hold, Keys Clear, the long
paste chip, the photo editor before upload, typed AskUserQuestion answers, Back in the box cards,
Changes line comments, walky cancel, the icon count, and upstream's large-screen layout.

- **Dropped, upstream now has it:** the focus-gated keyboard (upstream took the fork's file as is,
  #616); the fork's app icon counter (`hooks/use-app-badge.ts`), replaced by upstream's per-session
  badge store, with the page still correcting the count; the fork's "draw on the picture" chip after
  an upload, replaced by upstream's editor before the upload.
- **Off in the shipped app:** Report a problem (`FORK_REPORT_ON`: an issue from a fork build would
  land upstream), two-finger and Joystick pane navigation (`FORK_PANE_NAV_ON`: never run on a phone
  upstream), and the model tag's context, limit and cost dots (`FORK_MODEL_TAG_ON`). The bridge's read
  of the Claude login for those dots is off in this install's `.env` (`COLLIE_ACCOUNT_WINDOWS=0`).
- **Large-screen layout on:** `FORK_WIDE_LAYOUT_ON` is `true` by the operator's choice; its sidebar
  names the operator's brand ("Meow") instead of upstream's wordmark.
- **Zoom has a door in the pane menu** ("Zoom output", View group), because its belt pill sits in the
  pinned block the fork hides.
- **One Stop on screen:** the fork's two-tap interrupt in the Send slot shows only where the belt has
  no Stop.
- **agy's completion popup stops at the status rows**, so the strip and the card no longer show the
  same row (upstream's new status-strip test over every capture).
- **Tests:** `bridge/journal/claude.test.ts` holds a NUL byte, so git merged it as binary and kept the
  fork's copy at every merge since 1.15.3, dropping about 300 lines of upstream tests; it is merged
  by hand now. The welcome-sheet tests ask for the sheet first, as the fork's Settings row does.

## On top of 1.23.4

Merged upstream v1.23.4 (2026-10-23, with v1.23.2 and v1.23.3 under it): three patch releases cut on
upstream's `release-1.23` branch, 28 commits, no conflicted file. All infra: Replace sends a slash
command onto a draft; Claude's question without a question mark, the Heads up follow-ups and the
transcript survey read as cards; a send whose first line is a notice key asks first; Bun 1.4.4 is the
floor (#568). No UI change on the fork's screens (dashboard and pane shots identical).

- **Sync tooling:** the survey found releases only on `upstream/main`, so it reported "nothing to
  merge" over v1.23.2–v1.23.4. It now takes the installed release as the newest tag HEAD holds and
  offers any newer tag on any `upstream/*` branch.
- **Tests:** the maintainer preflight fixture names bun 1.4.4.
- **A pane no longer sticks in the keyboard-up layout with no keyboard on screen.** On the iPhone one
  pane could keep its status line folded away and its composer pressed against the home indicator,
  because iOS left the measured height short after the keyboard closed (or a taller reading raised
  the baseline). The keyboard now counts as up only while a field that types has focus as well.
- **The usage card's refresh, the document browser and the document panel answer again.** Upstream
  1.18's default-closed branch (an `/api/` path no route claimed answers 404) sat above the fork's
  `/api/quota`, `/api/docs` and `/api/doc/<slug>`, so from the 1.19.2 merge on a paired phone got
  "404 not found" from all three; the card still drew because the boot bundle carries the first
  reading. The branch now comes last, and a source-order test pins it there.

## On top of 1.23.1

Merged upstream v1.23.1 (2026-10-20, with v1.20.0 through v1.23.0 under it): 16 releases, 1,260
commits, 102 conflicted files. Infra taken whole: the Send Protocol (held sends, receipts, Type here,
Submit/Discard, the confirm after five manual sends), Codex sending with Tab, one key gate for every
key, Claude Code 2.1.296–2.1.302 dialog fixes (the session rating, Heads up, the long Bash permission,
a question ending in a fullwidth ？), CJK columns in the terminal and composing-keyboard fixes, agy
1.3.5, walky talky (engine, Chat cards, the Messages sheet), durable agents (inert here), Sent, hook
edges, `collie doctor`'s surface lines. UI taken in the fork's design (operator, 2026-10-22): status
marks as shapes (▲ needs you, ◐ working) in the fork's colours, Messages in the grouped pane menu,
Recent sends on Pane settings, Settings → Voice and Harness configurations, the `/` command strip on a
touch keyboard.

- **Dropped, upstream supersedes it: the fork's `/config` inner-box skip in `claude/region-top.ts`**
  (1.13.2 merge). Upstream's 2.1.296 reader (closing-rule.ts) reads the panel its own way and the
  fork's skip turned eleven of its tests red. Operator's call.
- **Kept the fork's, by default:** no Tasks pill, Screen pill or subagents mark on the belt; no theme
  picker (the fork's skin stays the look); no Stable/Edge release line; no viewport line under the
  build stamp; no effort in a corner model tag (the header's second line already says it); the New
  page's folder browser and the tab strip's starters door stay off with the New page.
- **Merged into one:** the fork's saved-sends queue rides on upstream's `sendText` (a lost answer keeps
  its request id; a 401 still goes to the fork's queue); the fork's Codex model switch sends its keys
  through the key gate; upstream's recorder takes over dictation (the fork had not redesigned the
  strip) and the fork's Read aloud row moved into Voice's hands-free card.
- **Tests:** the fork's 13 pane captures got Surface labels; the theme tests assert the fork's page
  colours and system face; five Collie-theme-equals-index.css tests skip with a FORK note.

## On top of 1.19.2

Merged upstream v1.19.2 (2026-10-11, with v1.18.0, v1.18.1, v1.19.0 and v1.19.1 under it) — 162
commits, 74 conflicted files. Infra taken whole: pairing always on with reads needing the token (ADR
0086), secret masking, stricter headers, the unpair wipe, Claude Code 2.1.293's footer row, the CJK
journal fix, Chat keeping messages sent mid-turn and showing slash commands, Type mode switching off,
`--help` that changes nothing, the Mac memory figure. UI taken in the fork's design: the Keys editor
(the fixed pad no longer exists, so the default board is upstream's), the left-hand layout, keeping
Chat on the phone for offline reading, Send now, paths as links, copy icons, pictures in Files.

- **Deployment: the phone must be paired before this goes live.** Every `/api` request needs a pairing
  token from 1.18.0; this install had none and relied on the Access header alone.
- **Dropped, upstream supersedes it: the fork's fixed `--app-h: 100dvh`** (1.17 merge). Upstream #394's
  `min(100lvh, 100dvh + top inset)` is the same number here (no `viewport-fit=cover`, so the inset is
  0). `.app-viewport` now reads the one token. Operator's call.
- **The live feed reads `/api/events` over fetch** (`lib/live-feed.ts`), because EventSource cannot
  send the pairing header and the feed would have been refused into slow polling. Tests with a fake
  stream (chunk splits, 403 backoff, cap, abort).
- **Kept the fork's, by the operator:** the dashboard's workspace chip strip (upstream deleted it;
  `components/workspace-chips.tsx` carries it), no New page (`FORK_NEW_PAGE_ON`).
- **Kept the fork's, by default:** no floating "+ New", no branch on the row or the header, no corner
  model tag, no lost badge, the four-cause connection banner (with upstream's not-paired rule ported),
  the tab strip's "+" with its launcher hold, the grouped pane menu (upstream's "New agent on a branch"
  goes in Manage, off with the New page), the header's name/model lines, the fork keycap look.
- **Same bug, fixed in the fork too:** the unpair wipe now clears the fork's send queue and notes;
  the fork's dashboard cache keys on upstream's saved-copy latch; a send refused offline keeps its
  queue row; the fork's beacon status, `diff` and `file` texts go through the secret mask.
- **Merged into one:** `model` on AgentView (upstream's probe wins, the fork's session facts fill in,
  `effort` stays the fork's), and `modelLabel` (a string → "Opus 5.5", `{ model, effort }` → the fork's).
- **Tests:** the fork's `/api/config` memo is cleared with the operator-config store, the fork's
  module stores keep their seams, five new locales are filled from English for the fork's keys.
- **Fixed after the merge (2026-10-22): every framed bridge page read "device not paired".** An artifact,
  a knowledge-base document and an agent's HTML file were each `<iframe src="/api/…">`, and a frame's
  own request cannot carry the pairing token. They now arrive as `srcdoc`, read with the token, still
  `sandbox=""` (`components/authed-frame.tsx`); artifact pictures and text use the same read, and "Open
  in a new tab" opens a sandboxed copy. The 1.19.2 checks proved `collie artifact add` wrote the file,
  not that the page could show it.

## On top of 1.17.2

Merged upstream v1.17.2 (2026-10-08, with v1.17.0 and v1.17.1 under it) — 183 commits, 44 conflicted
files. The first sync under the skill's three classes: infra is taken, a new capability is judged, a
restyle of an existing screen keeps the fork's. What it brings that matters here: Claude Code 2.1.291
dialogs read again (slash list, effort card, plan, permission cards that show the command), the
global cache switch that would not stay on, `collie restart` that waits for launchd's pid, and two new
capabilities the operator took — **Files** (browse the workspace folder, preview Markdown / JSON /
HTML; reached as before, pane menu → diff → the workspace's changes) and **Machines** (Settings → a
day of CPU / memory / disk / network and alert rules).

- **Dropped, upstream supersedes it: the fork's multi-line ctrl+g patch (`f864f3a5`).** 1.17.2 claims
  the plan family only when the plan dialog's own words are on screen, which covers the composer's
  "ctrl+g to edit in <editor>" hint and the 40-column wrap; the fork's `·` rule went. Its fixture
  (`claude--draft-multiline-vscode-hint.txt`) and its negative assertions stay and pass under
  upstream's rule. Operator's call.
- **Declined restyles, each behind a gate with a pinned test (FORK.md):** the dashboard summary
  line's order toggle and needs-you switch (`FORK_DASH_SUMMARY_CONTROLS_ON`, which also keeps both
  counts spelled), Chat as the default pane body (`FORK_CHAT_DEFAULT_ON`, plus a one-time migration
  of devices that never opted in), the header's two tap targets (`FORK_HEADER_NAME_TAP_ON`). The
  footer tabs (Crew / Dashboard / Files) stay off under the existing `FORK_DASH_TABS_ON`; the belt's
  Files button under `FORK_BELT_PINS_ON`; "drastically simplify" is not in the fork's Quick list
  (this install's `quick-replies.toml` replaces it anyway).
- **Kept the fork's: the iOS home-screen height.** Upstream #355 reads `100lvh` in standalone; on the
  operator's iPhone that measured 852 against a 793 viewport and put the composer off the screen
  (index.css, "THE APP'S FULL-SCREEN BOX"). `--app-h` stays `100dvh`, so upstream screens using it
  agree with `.app-viewport`. `routes/root.tsx` and `connection-banner.tsx` stay the fork's; their
  upstream fixes are crew-only.
- **Same bug, fixed in the fork's own parser:** upstream `ddb41eb1` (the global cache switch was
  dropped from the prefs patch) — the fork's `notify-prefs.ts` parser had the same hand-written key
  list; it now reads the switches off `DEFAULT_NOTIFY_PREFS` (`notifyPrefSwitches()`).
- **The fork's one-file read (`file`, bridge/file-view.ts) gets upstream Files' guards:** device-read
  like `files`, and no path through `.git` or to a file named like a Collie state secret, on the path
  asked for and on its real path.
- **The bridge stops within a second on SIGTERM** (`bridge/shutdown.ts`). Bun's graceful
  `server.stop()` waited on the fork's live feed (`/api/events`), which never ends while a phone has
  Meow open; at this merge's restart the old bridge sat draining, all three `launchctl bootstrap`
  retries hit the teardown window, and the new bridge came up unsupervised beside an old one that
  ignored SIGTERM. In-flight requests now get one second, then every connection is closed; and the
  whole shutdown has a five-second deadline after which the process exits regardless, because a
  bridge with the bounded stop still hung in a later step. Each step logs `[bridge] shutdown: <step>`.
- **`collie stop` (and so `restart`) on launchd waits for the old bridge to exit** (`cli/lifecycle.ts`,
  `waitForLaunchdExit`, up to 8 s). `bootout` returns before teardown and `bootstrap` fails with EIO
  until it is done; `start`'s three retries a second apart were shorter than a bridge with a phone
  attached takes to drain, so every restart with Meow open fell back to an unsupervised bridge.
  Upstream's restart golden gains the one `launchctl print` this reads first.
- **Push:** a machine alert is not a retraction (it reaches Apple), and keeps its buzz while a tab is
  visible — it is shown because nothing on screen stands in for it.
- **Tests:** the dash prefs store loads on first read, so upstream's write-then-render tests read what
  they wrote; `region-top.ts`'s pin for the 2.1.291 `/config` capture follows the fork's region (web
  and bridge binding tests agree); `machines-routes.test.ts` passes `dir` fourth (the fork's
  `serveStatic` takes `ifNoneMatch`).

## On top of 1.16.2

Merged upstream v1.16.2 (2026-10-04, with v1.16.0 and v1.16.1 under it) — 208 commits, 8 conflicted
files, no fork patch dropped. What it brings that matters here: **a turn Herdr 0.9 reports as `idle`
now pushes Finished** (#345 — the likely reason app agents' completions stopped reaching the phone;
`dev` stays muted by its session rule), Claude's **"Switch model?" gets Yes / No buttons**, a long
reply reaches Claude whole as one bracketed paste, a tap is confirmed only once the pointer is seen on
the row, the unreadable-dialog Escape needs a second tap, and the pane row scrolls sideways on an iPhone.

### Re-applied on top of upstream's new structure

- **`notifications.ts`**: upstream's `working → idle` reading as `done`, and the fork's pane (with its
  session) still handed to `isNotifiable`, so per-pane and `[[sessions]]` rules keep answering.
- **`pane-strip.tsx`**: upstream's class string without `pointer-events-auto` (the iOS scroll fix),
  under the fork's tonal-selected comment and arms.
- **Upstream's new guards, met by the fork rather than loosened**: the interrupt hook's callback is
  `sendInterruptKeys` (the key-writes scan read the old name `sendKeys` as a call); `handoff.ts` and
  `server.ts` take a base name through `HOST.path.basename` (host guard); `artifacts.ts` and
  `cli/beacon.ts` are listed as private writes under the state folder, with where (private-roots
  guard); the doctor golden carries the fork's `launchers` and `notify` rows (diffed: the only change).
- **Exempted, with the reason written beside it**: `sw.ts`'s one-tap approve posts `/keys` itself (it
  runs with the app closed, where there is no lib/api), and the fork's `/api/events` stream is allowed
  by the Access-gate pin, which now also checks the stream opens after the gate. Before
  `COLLIE_ACCESS_TEAM` is ever set here, cap that stream's lifetime: a stream outlives the token.
- The fork's X3 test passes `host: hostFor("darwin")` (upstream renamed `platform` to `host`).

## On top of 1.15.3

Merged upstream v1.15.3 (2026-10-02, with v1.14.2, v1.15.0, v1.15.1 and v1.15.2 under it) — 119
commits, 43 conflicted files. What it brings that matters here: **a working Claude pane keeps its
composer** (Claude Code's own `esc to interrupt` / `↓ to manage` footer read as a modal's key hints,
so every busy Claude pane showed the unread-dialog card and refused sends), **a Codex pane on `/goal`
keeps its input box**, a two-pane Claude workflow box pans instead of losing its right half, Copy
output in the pane menu, push titles in the device's language, Settings as an index of sections, the
pane switcher's Activity / Cache orders, and History with tool calls and compaction recaps folded by
default.

### A multi-line send reaches a Claude pane again (2026-10-04)

- **Fixed: every multi-line send to a Claude pane stalled with "Message didn't reach the input box"**
  while the text sat typed in the terminal. Once a draft spans two lines (an attached image's path is
  a line of its own), the composer's footer prints `ctrl+g to edit in VS Code` at its right edge, and
  `classifyFooter` read those words as the ExitPlanMode dialog's footer — whose hint is the same
  phrase — so the box locator refused the live box and the draft read as nothing. The plan dialog's
  hint is always followed by a "·" (its plan file, or the wrap that carries it); the composer's ends
  the row. `PLAN_EDIT_HINT` in `web/src/lib/harness/claude/markers.ts` now tells them apart; a hint
  clipped with "…" is still claimed, since a false refusal costs a stall and a false accept types into
  the dialog. Real capture `claude--draft-multiline-vscode-hint.txt`, pinned in
  `status-hints.test.ts`. A fresh pane without an editor integration never prints the hint, which is
  why it would not reproduce there.

### No bare shells in the dashboard list (2026-10-04)

- **The dashboard list draws agents only.** A shell pane has no status to watch and nothing to
  answer, and a workspace holding only a shell became a heading for one grey row. Shells stay one
  tap away in SPACES (which still counts them), the tab strip and the pane switcher. One gate,
  `FORK_DASH_SHELLS_ON` in `web/src/lib/dash-tabs.ts`, asked once in `routes/home.tsx`; pinned in
  `routes/home-no-tabs.test.tsx`. Operator's call: 「空的 shell 不用呈現吧」.

### A "done" push means something finished (2026-10-05)

- **An alert settling no longer pushes the iPhone.** When an agent started working again (the
  operator's own reply, or a job resuming), the coordinator re-rendered the shrunk summary with
  `renotify: false`, and on iOS every render is a visible notification: "2 agents done" arrived each
  time a pane went BACK to work. The 1.12 fix kept retractions (`type: "clear"`) off Apple but not
  this second kind; `bridge/push.ts` now treats both alike. Cost: the app badge on Apple is corrected
  when Meow opens instead of on every settle.
- **Opening a pane settles its alert.** Herdr 0.9 reports most finished turns as `idle` (#345), and
  since 1.16.1 those count as done; an `idle` pane makes no further transition until its next turn,
  so a pane already read stayed in every later summary ("3 agents done: tradingview, folio, meow"
  when one had finished). A pane read carrying `x-collie-seen` now resolves its alert, pending or
  delivered — so a pane the phone is watching when it finishes is not pushed either.
  `NotificationCoordinator.onSeen`, one call beside `activity.noteSeen` in `bridge/server.ts`.
  Operator's report: 「一堆沒意義的通知根本無法反應 job 真的做完」.

### A whole Herdr session can be muted (2026-10-04)

- **`notify.toml` takes `[[sessions]]` rows**: `session = "dev"` with `mode = "mute"` silences every
  pane of that Herdr session, done and blocked alike, whatever its workspace is called. It is the
  most general rule, so a pane rule (the phone's or the file's) still wins for the pane it names.
  Why: `dev` holds agents that a controller in `app` supervises, and a label convention (`aux-…`)
  failed the first day — a `dev` workspace named `Tradingview` pushed every finished job.
  `bridge/operator-notify.ts` (`validateOperatorNotifySessions`), `bridge/notify-prefs.ts`
  (`SessionNotifyRule`, `PaneIdentity.session`), one wiring line in `bridge/index.ts`.

### Survey UI — X1–X4 (2026-10-03)

- **A working Claude or Codex pane offers a deliberate interrupt.** With no draft or message to
  recall, tap the square to arm a labelled destructive confirmation for two seconds, then tap again
  to stop the turn. Switching panes, opening a modal or leaving disarms it; the existing stop-and-edit
  action keeps its behavior. Both interrupt states retain the 44 px target.
- **The tab strip's plus names the launcher it opens.** A pinned launcher adds its small agent mark
  and label to the control; holding it shows the current target and explains that picking opens
  and pins a row. A removed pin falls back to the plain shell.
- **This fork explains that its maintainer merges upstream releases.** Updates link to release
  notes and keep restart commands. Doctor and the complete preflight treat the expected fork source
  as informational, and the server refuses self-updates under the shared policy. Other origin
  problems, failed tag listings and updater failures remain visible.
- **A lost send acknowledgement no longer triggers an automatic resend.** Composer and notes use
  one failure policy: unknown delivery stays saved for review after reconnecting or reopening.
  Expand a row to read its full text; its labelled 44 px Send again and Discard controls distinguish
  rows, and a refused resend shows its reason beside the delivery warning. Known-unsent messages
  continue draining in order.

### Dropped, because upstream superseded it

- **`rounded-sm` on the inline code chip** (`components/markdown-text.tsx`). Upstream's blue code chip
  (1.15.0) is `rounded-sm` itself, so the fork's one-word change had nothing left to change.
  Operator's call, 2026-10-03.

### Not taken

- **Upstream's boot splash** (the collie mark as two SVGs). The fork's cat splash already fixed the
  same mismatch; `index.html` keeps the cat mask. `public/collie-mark-header-{light,dark}.svg` ship
  unused.
- **The ⚙ Display item on the belt** (1.15.0). The belt's no-pins shape keeps it off; Display opens
  from ⋮ → Display settings, which now opens upstream's Display sheet.

### Re-applied on top of upstream's new structure

- **Settings rows** onto the four-section index: Low power under Device, the per-pane notification
  rules (`panes`) under Alerts, the switch-shaped skeleton in `push-control.tsx`; the first-run row
  stays out of Device (the first-run standing shape). `routes/settings.test.tsx` renders the Device
  section now — on the index it had become vacuous.
- **The journal's `todo` part and its result-swallow sets** inside upstream's per-row reducers
  (`journal/claude.ts`, `codex.ts`).
- **The fork's chat mode beside upstream's Chat experiment.** With Settings → Experiments → Chat on
  and chosen, upstream's body owns the pane and the fork's transcript and view toggle stand aside;
  otherwise nothing changes. Upstream's Tool calls default (off) also folds steps in the fork's
  transcript, because both render through `TranscriptView`.
- **`agent-start.tsx`** draws `MeowMark`, and finds the header mark by the fork's `data-slot="header-mark"`.

### Fixed in the merge

- A done push whose title the fork had replaced with the agent's own line kept upstream's
  `titleCode`, so the service worker would have put "claude is done" back over it in the device's
  language. The swap now drops the code (`bridge/notifications.ts`, pinned).
- The service worker reads the push title templates in the same `Promise.all` as the two
  visibility reads, so the iOS deadline still covers one round trip.
- Red on the fork before this merge, green now: `ack-manifest` had no entry for `codexModel`;
  `shot.test.ts` pinned the pane-route regex as a substring (now pins the intent);
  `solo-baseline` was missing the `model` route.

### Survey UI — C1–C4 (2026-10-03)

- **The pane menu leads with four read tiles.** History, Find, Copy output and What changed as a
  2×2 grid, then View / Output / Manage; hand off, screenshot and show-in-terminal fold behind
  More, folded on every opening; Close is still last and two taps. A configured seam that cannot
  run is no longer advertised by `/api/config`: the shot command needs its program on the bridge's
  PATH and every file it names on disk, the document panel its agentry CLI and archive
  (`bridge/command-paths.ts`; looked up, never spawned).
- **The reading toolbars answer a 44px tap.** A hit-area primitive (`ui/hit-area.tsx`) on the view
  switch, the diff and file viewers' tool rows and an HTML artifact's two icons; the fold chevron no
  longer covers the Terminal option, and a patch's tool row fits a 390px phone again. Measured in
  `e2e/hit-areas.spec.ts`.
- **The diff sheet opens the workspace's Changes view.** A labelled "Workspace changes" on the
  list's tool row goes down to `/pane/:id/changes`, the view the belt pill and the dashboard footer
  used to open.
- **Quick on a Codex pane folds its model picker into one row.** "Model / effort: …" names what the
  pane is on and sits under the operator's phrases (`components/codex-model-group.tsx`); the row,
  the models it opens and the folded "others" are drawn 44px, measured in `e2e/hit-areas.spec.ts`.
- **The fork's own strings go through one `t()`.** The pane menu's group names, the diff sheet's
  door and short Back, and Quick's model row moved from `lib/i18n/fork-strings.ts` (`tf()`,
  removed) into `lib/i18n/fork-messages.ts` as `fork.*` keys, so they change language in step with
  the rest of the screen instead of ahead of it while the zh-TW bundle loads.

## On top of 1.14.1

Merged upstream v1.14.1 (2026-09-27, with v1.14.0 under it) — 57 commits, 33 conflicted files. What
it brings that matters here: **Codex 0.157 panes keep their input box** (its full-screen layout puts
a row under the status row, and every Codex pane had the unread-dialog card and refused sends), **a
busy Codex pane keeps its input box** while its first reply streams, History stops showing Claude's
injected text as the operator's turns, `/plugin`'s Marketplaces screens get buttons, a rewrapped row
no longer leaves one word alone, a hold shows while it is pressed, and the new-space sheet offers
recent and favourite folders.

### Dropped, because upstream superseded it

- **The fork's pins** (a long press on a dashboard row opened a PinSheet: pin, unpin, move up, move
  down, open, close; the order lived in `collie:dash-prefs:v1` as pane ids). Upstream's pins
  (ADR 0070, `lib/pins.ts`) are the same feature done more widely: pinned panes lead Panes, Focus,
  Changes AND the switcher, a pin is keyed by row and workspace name so a reused pane id cannot
  inherit it, and the pin row lives in the pane menu every hold already opens. Lost with ours: the
  hand-set order (upstream orders pins by place). Pins a device made before 1.14 are not carried
  over; they are re-pinned from the pane menu. Operator's call, 2026-09-27. Removed: `pin-sheet.tsx`,
  `pinned` / `setPinned` / `movePinned` in the dash prefs, the `triage` third argument and its
  `pinned` section, the row's pin glyph, the `home.pin.*` strings. The overview grid now reads
  upstream's pins to put pinned cards first.

### Not taken, on the operator's call

- **The "+" on each dashboard workspace heading** (M40/03). It opens a plain shell; every tab here is
  opened from a launcher, which the tab strip's "+" hold picks. Off at `lib/dash-tabs.ts`
  (`FORK_HEADING_NEW_TAB_ON`); headings keep their old height.
- **The composer's X on the actions belt** (M40/04). It stands at the belt's right end, which the
  belt's no-pins shape keeps empty; it came in under the same `lib/belt-pins.ts` gate.

### Re-applied on top of upstream's new structure

- **The row stays `Shell > button`** (`agent-card.tsx`): a blocked row carries approve / deny buttons
  and a button cannot hold a button. Upstream's new `id` and `onHold` go on the inner button, and the
  memo's comparison now watches `onHold` and `id`.
- **The tab strip's "+" stays the fork's button**, not upstream's new shared `AddButton`, because a
  hold on it picks a launcher and `AddButton` takes no hold; its class test allows the hold's pair.
- **The image card's `rounded-sm`** (the skin's radius), moved into upstream's new `ImageCard`.

### Kept, and why

- **The folder roots boundary on a space create**, beside upstream's recent folders: the folder must
  resolve inside the operator's roots and exist. Upstream's new tests are run against real temp
  folders under a declared root instead of made-up `~/proj` paths.
- **Clearing the box on the Send tap**: upstream's "the X is inert while a send is in flight" case is
  rewritten to the fork's shape (the words, and so the X, leave on the tap).
- **Swipe-to-close on dashboard rows**: a hold now opens the pane menu, whose Close row is the same
  two-tap close.

### Fixed in the fork's own tree on the way through

- **`bridge/journal/claude.test.ts` merged as a binary file** (it holds a NUL byte), so git kept only
  the fork's side and dropped upstream's new cases. Merged by hand; all 89 cases run.

## On top of 1.13.3

Merged upstream v1.13.3 (2026-09-26) — 9 commits, no conflicts. What it brings that matters here:
**a Codex pane started with no Herdr client attached is readable again** (0.156.1 paints its status
separator with no colour when no client answers its colour queries, and every such idle pane showed
the unread-dialog card), and a fresh Codex pane no longer tells you to reinstall the Herdr
integration (Codex reports its session only after its first prompt). Upstream's harness canary and
verified-versions ledger (`bun run canary`, `bun run harness:drift`) come along as dev tooling.

### Fixed in the fork's own tree on the way through

- **Upstream's canary would not typecheck here.** `scripts/harness-canary/transport.ts` calls
  `readPane(mux, cfg, paneId, url, req)`, but the fork's `readPane` takes the session runtime and the
  shared `PaneReads` cache (the live feed) and was never exported. `bridge/server.ts` now exports
  `readPaneDirect` with upstream's signature, and the canary imports it under upstream's name — one
  import line, so its call sites merge untouched. Dev tooling only; the served bridge is unchanged.

### Kept, and why

- Nothing dropped. The 11 files both sides touched merged on their own and hold different fixes:
  the Codex blank-paragraph test sits beside upstream's headless status-row tests, and the fork's
  belt and composer hunks in `agent-chat.tsx` beside upstream's new session-note key.
- The standing shapes are untouched: the before/after shots show the dashboard with no footer and
  the belt with no pinned pills on both builds.

## On top of 1.13.2

Merged upstream v1.13.2 (2026-09-26) — 8 commits, 2 conflicted files. What it brings that matters
here: **Codex 0.156 panes take messages again** (the new status row hid the input box), **Claude
2.1.283 permission dialogs show their buttons in every state**, a tapped answer no longer types into
the "Type something" field, a pasted `────` or `❯` line no longer blocks sending, and the newer slash
screens (`/mcp`, `/hooks`, `/status`, `/usage`, …) show their keys instead of the Esc card.

### Re-applied on top of upstream's new structure

- **The inner-box skip moved from `claude/menu.ts` into `claude/region-top.ts`** (`findRegionTop`).
  Upstream lifted the region scan out of `menu.ts` to add the `▔` modal edge; its new `/config` test
  covers a search box PAST the rule window, not one inside it, and its own pin for
  `claude-lab--menu-config-panel--w82` still opens the region at the box's lower edge. `menu.ts` is now
  upstream's byte for byte; the fork's pin went red with the skip disabled and green with it back.

### Kept, and why

- **The Codex blank-paragraph regression test** (`codex--draft-blank-paragraph`), beside upstream's
  0.156 marker rewrite. The code patch was already dropped at 1.11.0; the test still passes on
  upstream's new locator, so it stays as the pin for that capture.

### No dashboard footer (2026-09-27)

- **The Panes / Focus / Changes bar is gone from the dashboard** (operator: not needed). Off at one
  gate, `lib/dash-tabs.ts`, the way the glide is; the dashboard always shows the Panes list, even on a
  device that stored Focus or Changes. Changes stays reachable from a pane's menu (the diff row).
- **The belt's two pinned icons are gone too**: the Switch mark (Layers) and the Changes pill
  (GitCompare), off at `lib/belt-pins.ts`. A pull up on the belt still opens the pane switcher.

### A Codex pane's model and effort from the Quick dock (2026-09-26)

- **Quick on a Codex pane picks the model and the effort.** A model row (this host's Codex catalog,
  the list the handoff sheet offers), then that model's efforts; one tap switches the pane for this
  session only. Codex 0.156's `/model` takes no arguments (`/model gpt-6-luna low` goes to the model
  as a prompt), so `POST /api/pane/:id/model` drives the pane's own picker: `/model`, the model's
  number, down into "More reasoning…" for max and ultra, the cursor onto the effort, then `s`, and
  it answers only once Codex prints "Model changed to … for this session only". Each step waits for
  its screen on the pane's grid, because a batched `/model` Enter `2` `3` lands the digits in the
  composer before the picker paints. A digit or Enter on the effort screen would set the DEFAULT and
  rewrite `~/.codex/config.toml`; `s` touches nothing on disk. A step that fails backs out with
  Escape only while a picker is open, so a running turn is never interrupted. Rides a crew link like
  `handoff` (`bridge/crew/forward.ts`).

## On top of 1.13.1

Merged upstream v1.13.1 (2026-09-24, with v1.13.0 under it) — 88 commits, 34 conflicted files. What
it brings that matters here: **the Changes view** (a workspace's git changes as a list or a tree, a
filter, syntax colour, the last commit when the tree is clean, a 5-second refresh), **the dashboard
footer** (Panes / Focus / Changes, Focus narrowing each workspace to the panes that need you), **a swipe
back goes up one level** (ADR 0067), the prefetch that starts a pane's read as the finger lands, a
larger actions belt with a size setting, and the six catalogs catching up. The update-mode rewrite
(ADR 0064) does not reach this install, which never runs `collie update`.

### Not taken, on the operator's call

- **The glide** (ADR 0069: a row's icon and name flying into the pane header). It is built on
  `ScreenTransition`, which the fork dropped at 1.8.2 for its own route entrance; taking it would mean
  either the slide and the glide playing at once or giving up `routeEnter`. Off at one gate in
  `lib/glide.ts` (FORK.md), so every upstream call site merged untouched and the swipe-back fix, which is
  independent of it, came in whole.

### Kept, and why

- **The fork's diff sheet beside upstream's Changes view.** Both stay (operator, 2026-09-24): the routes
  do not collide (`/diff` and `/file` against `/changes`), and the fork's sheet is what hunk notes, the
  file viewer, the mirror's file chips and the away digest hang off. Upstream's Changes pill on the belt
  and its footer tab are the new door; the pane menu's diff row is the old one.
- **The launch strip stays off the dashboard**, now under upstream's "Panes tab only" block beside the
  Spaces navigator and the usage card.
- **Pins lift only on the Panes tab.** Focus narrows each workspace to what needs you; a pinned pane
  lifted out of its workspace there would have dropped a blocked pinned pane from the one list meant
  to show it.

### Fixed in the fork's own tree on the way through

- **`file` was missing from the reads that may not mark a pane seen.** A bare cross-site
  `<img src="…/api/pane/w1:p1/file?path=x">` cleared the pane's unseen mark, the exact hole
  `marksPaneSeen` exists to close. `file` and `diff` now sit in upstream's new `isPaneReadAction` beside
  `history` and `changes`, with a pinned test.
- **Upstream's new bottom bands read `env(safe-area-inset-bottom)`**, which is 0 in this install's iOS
  standalone view (FORK.md → the bottom reserve). The footer tab bar, the Changes screen's step bar and
  the update panel use `--safe-bottom` instead, so none of them sits under the home indicator.
- **`rows.map(row)` would have pinned every row but the first**: upstream's `row` takes one argument,
  the fork's takes `isPinned` second, and `map` hands it the index. Spelled `(a) => row(a)`.
- **The dash prefs store leaked between test cases.** It is one module store read once, and the suite's
  `localStorage.clear()` never reached it, so one case's belt size or Changes depth answered the next
  (four upstream tests went red, order-dependent). `test/setup.ts` now reloads it after the clear, and
  the three tests that write the prefs mid-case call `__resetDashPrefs()` after the write.

### The document archive moved from kb to agentry (2026-09-26)

- **The document panel reads agentry, not kb.** kb (the knowledge system, 127.0.0.1:8082) was shut
  down and its documents imported into agentry. `/api/doc/<slug>` now looks the slug up in
  `documents_latest` with `agentry query` and serves the file that ROW names from
  `$AGENTRY_HOME/documents/`, through `containedRealpath` and the row's `html_sha256`; `/api/docs`
  and `/api/docs/tags` run the list, a substring search (title, summary, slug, tags — kb searched
  text, agentry indexes none) and the tag counts (a child counts under its parent, kb's `<@`) the same
  way, drafts left out. Alfred itself cannot be asked: every request it answers needs a Cloudflare
  Access JWT, loopback included. The sandbox and `DOCUMENT_CSP` are unchanged, and so is the ETag
  (`"d1:<sha>"` over the same bytes), so a phone's cached copies stay valid.
  `COLLIE_KB_ORIGIN` / `COLLIE_KB_TOKEN` are gone; `COLLIE_AGENTRY_HOME` switches the panel on and
  `COLLIE_AGENTRY_CLI` (default `~/.local/bin/agentry`) names the binary.
- **Alfred's links open in the panel too.** `https://<doc host>/doc/<slug>` (Alfred's page) is
  recognised beside `/d/<slug>` (kb's layout, and Alfred's raw path), on every host in
  `COLLIE_DOC_HOSTS`; the fallback host list names `alfred.agnex.dev` beside `knowledge.agnex.dev`.
- **`collie artifact promote` archives with `agentry doc push`.** One call where kb needed push +
  promote; `--source` (default `report`), dotted `--tag`s, `--slug` (`--kb-slug` still accepted), and
  `--home` passed through when `COLLIE_AGENTRY_HOME` is set. It prints
  `https://alfred.agnex.dev/doc/<slug>` (`COLLIE_AGENTRY_PUBLIC_ORIGIN` overrides) and still records
  the slug in the record's `kbSlug` field, whose name stays to spare artifacts.json a migration. The
  artifact viewer's archive button says "Alfred". `COLLIE_KB_CLI` / `COLLIE_KB_PUBLIC_ORIGIN` are gone.

## On top of 1.12.1

Merged upstream v1.12.1 (2026-09-23, with v1.12.0 under it) — 87 commits, 25 conflicted files. The
releases that make Claude Code 2.1.278+ usable from the phone again: **the folder-trust prompt is two
buttons again** (2.1.278 dropped its row numbers), **`/effort` shows Confirm and Cancel and every
level as a tap**, **a `!` shell-mode prompt is a live input box**, and **`/resume` works from the
card**. Also: the unread-dialog card with the harness's own way out, the card dock above the belt, the
one-box composer with attachment chips, the floating terminal-draft notice, 22px shorter tab and pane
rows, and a doctor `restart-pending` that finally reads this launchd install right. The composer was
rebuilt on upstream's box and the fork's physical-keyboard shape re-grafted onto it (FORK.md); the
dashboard kept its pinned section on top of upstream's "a row never moves" (ADR 0063), which the fork
had already reached on its own.

### Dropped, because upstream superseded it

- **The generic menu's synthesised Select** (2026-09-11). It gave any Claude picker whose footer named
  no Enter an Enter of its own, for the `/resume` picker. Upstream now reads `/resume` with its own
  grammar (`claude/resume.ts`, ADR 0058), which claims that screen before the generic menu and sends
  its unprinted Enter as that one dialog's deliberate exception — while the fork's rule granted the
  same exception to every picker, against upstream's "no key the screen did not offer". The `select`
  flag, its renderer branch and the `dialog.menu.select` string in seven locales went with it.
- **The composer field's own soft frame** (`rounded-lg border-input`, lighter fill). It answered "an
  unframed grey slab on a dark phone"; upstream's one box now draws the frame around the field at
  rest, so the field itself is borderless again and the complaint cannot recur.
- **The fork's `/resume` golden in the binding contract** now reads `prompt-select`, regenerated with
  the contract's own derivation: upstream's grammar claims the 2.1.267 capture as well, which is kept
  as a second, older-format pin.

### Kept, and why

- **The inner-box skip in the generic menu** (`claude/menu.ts`). Upstream's resume grammar covers
  `/resume` only; `/config` draws the same `⌕ Search…` box inside its panel, and without the skip the
  region's top lands on the box's lower edge — its golden turned red the moment the rule was removed.
- **ETag + brotli for the static files**, beside upstream's mount support. Upstream's base already had
  gzip and its release changed nothing but the mount; the fork's validator is what stops `sw.js` being
  re-downloaded whole every 60 seconds. A mounted `index.html` skips the ETag (it is not the file on
  disk) and compresses per request with the fork's own encoder.
- **The microphone as its own control.** In upstream's box it is a sibling of the attach button; the
  round end button is always Send, or the fork's Stop-and-edit while the agent works.
- **Clearing on the tap**, extended to chips: they leave the box with the words, are held rather than
  released, come back with the draft on a stall, and are released on a verified send or when the send
  queue takes the message. Restore now puts back the DRAFT (`[Image #1] look`), not the composed line
  with the paths already in it.
- **The parse-once MirrorModel** now also carries upstream's per-pane native-render override, and is
  the one build upstream's card dock, mirror and keyboard lock read.

### Fixed in the fork's own tree on the way through

- `agent-chat.tsx` carried two literal NUL bytes as a `join()` separator; `grep` and `file` read the
  whole file as binary, which is how a conflicted copy was nearly staged. They are `"\0"` escapes now.
- The test setup's Map-backed `localStorage` listed no keys through `Object.keys()`, unlike every real
  Storage; four of upstream's new tests depended on it. A Proxy adds the listing and nothing else.
- The bridge tests no longer need the live service to be restarted afterwards — see FORK.md.

## On top of 1.11.1

Merged upstream v1.11.1 (2026-09-22) — 1 commit, no conflicts. Three fixes around upstream's own
update run; the one this solo install can see is that **the update badge no longer covers the
message box** — it is a line in the band above the header now. `web/src/routes/root.tsx` was touched
by both sides and merged itself: upstream added one strip to the band, the fork's hunks are
elsewhere in the file. No fork patch was dropped.

## On top of 1.11.0

Merged upstream v1.11.0 (2026-09-20) — 23 commits, 9 conflicts. The release this fork had been
waiting two weeks for: **the cache chip turns cold when an action drops the cache**. It lands almost
entirely in `bridge/cache/*` plus the cache sheet, so the fork's own decision to move that chip up
beside the pane name was never touched.

### Dropped, because upstream superseded it

- **The Codex composer's blank-row paragraph break** (2026-09-13). The fork had removed `isBlank(t)`
  from `locateComposer`'s foreign-row test so a draft carrying a blank line stayed visible to the
  reply path — without it the verify read found no composer and the retry typed a second copy of the
  message under the first. Upstream's Astra-starfield fix replaced that whole predicate with
  `/^\S/`, which a blank row does not match either: the same defect, fixed by a broader rule, so
  keeping both would be two answers to one question. `codex--draft-blank-paragraph.txt` stays and
  still pins the case.

### Kept, alongside upstream's new work in the same files

- **`MultiSelectModel.submitKeys`** (agy's direct submit) now rides beside upstream's new
  `toggle` / `submit` choreography fields. They answer different questions — `submitKeys` is about
  the ADVANCE, the choreography is about the toggle — so the action consults `submitKeys` first,
  because it removes the advance walk entirely. agy's detector declares `toggle: "digit"` and
  `pointerRow: null`.
- **The `/rc` indicator filter** in `claude/chrome.ts` sits beside upstream's new `agentsStart` and
  `extractAgentsFooter`: different defects, no overlap.
- **One parse of the mirror** (`use-mirror-model.ts`). Upstream's new background-agents footer
  re-parsed `display` a third time per poll; it reads the existing model's lines here instead. The
  hook gained upstream's `grammars` flag, because a NATIVE-MIRROR agent now keeps its identity with
  raw-terminal on, so the agent alone can no longer say whether the grammars should run.
- **`AnsiOutput`'s `model` prop** takes upstream's `grammars` on the `text` path only — a caller
  handing us a model built the blocks itself and applied the pref there.

## On top of 1.10.2

### Changed

- **The first-run screen never opens by itself.** The Settings row is now the only way to raise it:
  `resetTour()` writes a sentinel (`TOUR_REQUESTED`, -1) and `shouldShowTour` answers true for that
  value alone, so a fresh device, a cleared storage and a bumped `TOUR_VERSION` are all silent.
  Upstream's bump rule shows the screen once per device per version, which on a checkout that IS
  the service means the first-run screen greets the operator after a deployment they made
  themselves. Seven pinned tests and `FORK.md → The first-run screen's standing shape`. Asked a
  second time, the Settings row that raised it ("Show the first screen again") is gone too, so the
  install has no door to that screen at all.

- **On a physical keyboard, one box that types and edits.** When the composer is EMPTY its keys go
  to the pane — arrows, Tab, Escape and Enter, the ones that answer a picker; once it has text it
  is a message being written, and Enter sends it. Ctrl+chords always reach the pane where Cmd is
  the copy key. This replaces three same-day attempts that armed the existing streaming mode
  instead, which put the message on the harness's `❯` line and dragged the "Draft in terminal /
  Take over" strip in with it; because there is no mode now, **voice input and attachments work
  unconditionally**, which they did not while streaming was armed on arrival. The Type toggle, its
  armed strip and its stop-glyph are withdrawn on a fine pointer; the phone keeps all three.
  `FORK.md → One box that types and edits, on a physical keyboard`.

- **…with one exception: a slash command is mirrored into the pane.** A `/` over an empty box arms
  the keystroke mirror, so Claude's own completion list appears and filters as you type and the
  arrows and Enter pick from it — Collie already renders that popup as a list. It ends when the
  harness's line stops being a slash draft. The mirrored line is echoed above the composer (prompt
  glyph, no Take over), because `stripChrome` peels the harness's box off the mirror and that echo
  is the only place the command is drawn. A `/` inside existing text is just a slash; the phone is
  untouched.

Merged upstream v1.10.2 (2026-09-19) — 25 commits, ZERO conflicts, and nothing in `web/src` or
`bridge/` at all: the whole release is `cli/` and the packaging recipes.

- **Two of the three fixes cannot reach this install.** `collie update` refusing to run when the
  home directory is a dotfiles git repository, and a corrupt `.git` being read as a binary install,
  are both on the update path this fork never takes.
- **The third one is broader than its title and is worth having.** `GIT_DIR` and seven siblings that
  RELOCATE a repository are now stripped from every child Collie spawns, the bridge included, so a
  shell (or a git hook) carrying one cannot make Collie answer git questions about somebody else's
  repository. Nothing here sets them today — the bridge starts from launchd's clean environment —
  but the build stamp this fork reads off git (`1.10.x-dev+<sha>`) is exactly the kind of answer
  that would have gone quietly wrong rather than loudly.
- **Held back: `v1.11.0-rc.1`.** A prerelease, and this install takes strict releases only. Worth
  knowing what is in it before it lands, because one item touches a surface this fork has just
  reworked: the cache chip is made to turn COLD when `/model`, an effort change or `/compact` drops
  the cached prefix, read from Claude Code's transcript as it happens. This fork moved that chip
  onto the pane's name line on 2026-09-17, so that merge will meet it.

## On top of 1.10.1

Merged upstream v1.10.1 (2026-09-17) — 6 commits, one conflicted file, and it was a fixture array
both sides had appended to.

- **Taken for two bugs this phone hits daily.** A send stalled when Claude's slash menu cut a long
  command name with a leading ellipsis: Collie lost the input box, typed the text and held back
  Enter, so the message needed sending twice. And a send could land on Claude's background-agents
  screen, whose own typing field Collie read as the message box — pressing Enter there started an
  agent task. Upstream now finds the input box by its own frame and recognises that screen.
- **The dashboard summary line stops splitting a count across two lines** — the line added in
  1.10.0, on a phone showing all five states.
- **Two of upstream's new golden regions were re-derived, because this fork's menu detector is the
  more correct one.** `prompt-binding-regions.json` pins the exact region each detector hands the
  bridge. Upstream's two new captures (`claude-lab--menu-config-panel--w82`,
  `claude-lab--menu-resume-picker--w83`) both draw a rounded `⌕ Search…` box INSIDE the picker, and
  upstream's scan stops at that box's bottom edge and calls it the region's top — which is the
  defect this fork fixed on 2026-09-11 (`claude/menu.ts`, `INNER_BOX_BOTTOM`): the picker's own
  title is then left outside the region and the project label under the box reads as the title. The
  fork's regions include the title, the contract test's own header says to regenerate when a
  detector legitimately changes what it captures, and the BRIDGE half (68 cases) confirms the wider
  regions are still findable in the raw pane text. Pure upstream v1.10.1 passes its own version of
  these two; the divergence is ours and it is the one worth keeping.
- **Nothing in `bridge/`, `cli/`, `.env.example`, `docs/`, `sw.ts` or `push.ts` changed in this
  range** — the whole release is web-side Claude screen parsing plus a large corpus of new pane
  captures.

## On top of 1.10.0

Merged upstream v1.10.0 (2026-09-16) — 19 commits, 14 conflicted files, seven of them the message
dictionaries taking one new key each.

- **The dashboard stops moving, with one exception the operator asked for.** Upstream's rearrangement
  lands whole: every pane stays in its workspace group in the multiplexer's own order, the "Needs
  you" and "Ready · unseen" sections are gone, urgency is a mark (a row wash, a lit heading, a lit
  chip) and the one summary line counts every state in words. The exception is the fork's PINNED
  section, which still sits above the groups — a pin is not a status, it is the operator's own hand
  saying "I am living in this one today", so it does not violate the rule upstream is enforcing. A
  pinned pane is filtered out of the groups and listed exactly once, as before.
- **The all-clear check reads the whole herd, not the unpinned part of it.** Upstream derives it
  from the triage sections; here a pinned blocked pane is lifted out of its bucket, so that reading
  would have said everything was clear while a pinned pane was waiting. It asks the panes directly.
- **The workspace chip strip arrives with the fork's own pieces intact.** `use-dash-prefs.ts` keeps
  the fork's single module store behind `useSyncExternalStore` (upstream still holds the prefs in
  per-hook `useState`), so `isolatedSpace` and `hiddenSpaces` are written through `updateDashPrefs`
  and `toggleHiddenSpace` reads the store rather than a render's snapshot.
- **Swipe-to-close survives the row rewrite.** Upstream's `row` became a one-argument function; the
  fork's wrapper keeps its `isPinned` argument, and the group render passes a lambda rather than the
  function itself so an array index cannot arrive as a boolean.
- **The launch strip stays out.** Upstream's dashboard hands `setLaunchOpen` down again; this fork
  removed the strip in 2026-09-06 and the binding with it.
- **Fixed by this merge, in the fork's own test fixture:** upstream's new build tests assemble a real
  Git checkout in a temp directory and run `web/vite.config.ts` inside it. This fork's config imports
  `./branding`, which imports `src/lib/json`, so the fixture now copies both.
- **No-op here:** `HERDR_PLUGIN_STATE_DIR` is ignored from now on (#226). This install's state has
  always been `~/.local/state/collie`, which is what the new rule resolves to.
- **Taken as-is:** the named-one-pane-tab naming rule (a named tab's name becomes the pane's, with
  Claude's own title moving to the dashboard row's second line — which composes with the fork's rule
  that suppresses a second line merely repeating the agent's name), the unseen SQUARE in place of the
  white dot and green wash, the red dot on the pane switcher's layers mark, the tab belt's underline,
  and the Muse mirror and managed-update fixes (no Muse panes and no `collie update` here).

## On top of 1.9.1

Merged upstream v1.9.1 (2026-09-15) — 18 commits, 2 conflicted files, both in the mirror.

- **Taken for this install specifically: a finished agent no longer hides in Recent.** Herdr 0.9
  reports a completion as `idle` on its API — only its own TUI derives `done` — so Ready · unseen
  read empty here and every completion sat unmarked in Recent. `isUnseen` now counts a settled pane,
  `idle` or `done`, whose last turn ended after the operator last opened it (shells excluded). NOT
  the same defect as the fork's `pushedTurn` dedupe, which fixes a done→idle→done flap pushing
  twice: that one is about the push, this one about which section a row lands in. Both stand.
- **The mirror's native-light rule, folded into the fork's one `mirrorAgent`.** Upstream restated
  "which agent is this mirror" at the render site so a native-mirror harness keeps its identity with
  raw-terminal on; this fork already had that answer in one const (it also feeds the pre-parsed model
  and the adapter), so the rule went into the const instead of becoming a second answer.
  `ansi-output.tsx` keeps the fork's `[contain:layout_paint]` island and takes upstream's
  `native ? MUSE_MIRROR : MIRROR_SPACE` branch on top of it.
- **Taken as-is:** the Codex light-fill rule now reads LUMINANCE rather than one exact colour (so a
  fill Codex shifts by four levels no longer paints a black bar), the actions belt grows back to
  40px with the reply field's focus ring clear of it, and the urgent-release cadence (a release that
  marks itself `**Urgent.**` reaches the phone at publish or the next 09:00 instead of folding into
  the weekly digest).

## On top of 1.9.0

Merged upstream v1.9.0 (2026-09-15) — 130 commits, 50 conflicted files. What the merge decided:

- **Took upstream's actions belt; the composer's status band is gone.** 1.9.0 replaced the controls
  row with one full-bleed belt carrying Collie's own controls and the harness's own commands
  (`components/actions-row.tsx`, `harness-bar.tsx`), and deleted the 14 px band above it. The band
  was where this fork drew the pane's model and effort, so those two facts moved to the PANE
  HEADER's path line, beside 1.9.0's host chip and cache countdown (`data-slot="header-model"`).
  The fork's controls-row fold went with the band; the fork's DOCK fold stays, and the full-width
  grip above the composer is now drawn only when the dock is folded — the way back, not a second
  switcher.
- **The pane's `status` still reaches the composer, and nothing draws it.** Upstream removed the
  prop with the band. Two fork features branch on it — "stop and edit what you sent" (offered only
  while the agent is working) and the send queue's `answer` rows — so the prop stays with a note
  saying it may not be rendered.
- **Took upstream's dashboard: two axes, urgency then workspace.** `AgentList` now lists what needs
  you on top and everything else under its workspace heading; the Working and Recent sections, the
  fold and the sort toggle are gone. The fork's PINNED section is lifted with the urgent ones
  (`LIFTED`), and a pinned pane is excluded from the groups so no row is listed twice. The fork's
  `memo`, its pin glyph and its long-press survive; the card's relative-time chip does not.
- **Upstream's wrapped-URL repair, moved behind the fork's read cache.** 1.9.0 asks Herdr for
  `recent_unwrapped` when a grid shows a URL cut at the column edge (the `gcloud auth login` case,
  ~300 characters). The fork answers pane reads from a cache that the live feed's watcher also
  writes, so the repair lives in `paneReadPayload` — one extra read per CHANGED pane that shows a
  split, the ETag covers the repaired body, and a poll and a poke carry the same `logicalText`.
  Upstream's test drives that function directly.
- **Kept the fork's Antigravity artwork for `agy`.** Upstream shipped a generic triangle path under
  the same key; the fork's mark is the real one. `harness-bar.tsx`'s accent lookup now narrows for
  an artwork brand, which carries no accent.
- **Both notification fixes, both per-pane systems.** Upstream's multi-agent digest now names panes
  rather than agent kinds, and its `cache` switch (default off) joins the fork's `notify.toml` rules
  and per-pane overrides in one card; `NotifyPrefsCard` takes the fork's rules as props so upstream's
  controller/playground split holds.
- **Nine fork settings are now schema rows.** 1.9.0's `~/.collie/config.toml` layer names every
  setting in `bridge/config-schema.ts`; the fork's `COLLIE_DIR_ROOTS`, `COLLIE_DOC_HOSTS`,
  `COLLIE_KB_*`, `COLLIE_QUOTA_COMMAND` and `COLLIE_SHOT_*` are rows rather than exemptions, so
  `collie config show` prints them. Env and `.env` still win over both files.
- **Taken as-is, and they matter here:** the macOS update runner now spawns in its own session (a
  phone-tapped update no longer leaves the launchd job unloaded), the prompt-cache countdown and its
  sourced TTL rules, the one-name / one-place rule on every surface, the compact tab and pane rows,
  the history view's terminal font, and the first-run tour (which holds the push prompt back until
  it closes).

## On top of 1.8.2

Merged upstream v1.8.1 and v1.8.2 (2026-09-13). What the merge decided, so the next one need not
re-litigate it:

- **Kept the fork's route entrance; dropped upstream's `ScreenTransition`.** Upstream 1.8.1 added a
  pane-in / pane-out slide (`components/screen-transition.tsx`); the fork's `routeEnter` already
  answers push, pop and modal for every route kind, with reduced motion restated. The two files are
  deleted from the tree rather than carried unmounted; upstream's "the shell survives a navigation"
  test now looks for `[data-route-enter]`.
- **Keys tray: upstream's seven-column layout, the fork's key caps.** Both sides rewrote
  `nav-tray.tsx` whole. Upstream's pad is 119 px tall at 390 px wide (was 275) and folds 123 /
  Presets / F keys behind one row of chips; that layout is taken. The fork's cap painting (`--card`
  fill, `--rule` edge, 1 px bottom shadow — shape and fill as separate constants so the press echo
  still wins), tonal armed modifiers and the `--card` dock ground are re-applied on it. The fork's
  four-column grid and its "Keyboard" segment string are gone with the segment itself.
- **Static files: kept the fork's brotli, dropped upstream's gzip cache.** Upstream 1.8.2 gzips
  static text with an in-memory cache (`staticGzipStats`, `resetStaticGzipCache`). The fork has
  compressed static assets since the performance pass — `br` when offered, gzip otherwise, hashed
  assets once at top quality, the four mutable files with a strong ETag and 304 — which covers every
  case upstream's does. `serveStatic` takes upstream's `webDir` parameter and is exported so
  upstream's dist-tree tests run; they assert the fork's codings (`bridge/server.test.ts`).
- **A branded machine never builds as "Collie (dev)".** Upstream 1.8.1 paints any checkout not on
  its release tag with orange `-dev` tiles and renames the install. This fork's HEAD is never on an
  upstream tag, so the icon channel follows `~/.config/collie/branding/`: branded → the release icon
  set (which the overlay supplies), unbranded → upstream's rule. The build-info channel still says
  dev. (`iconChannel` in web/vite.config.ts)
- **The connection bar and the update band are `ui/notice.tsx` strips now** (upstream's
  notch-once fix). The fork's four-cause red row — Herdr down, bridge restarting with a spinner and
  no Retry, sign-in link, tunnel down — is re-applied inside the `Notice`; the header identity stays
  mounted across routes (upstream) and still carries the machine's own name and `hideMux` (fork).
- **Tab strip: both hooks on one element.** Upstream's `useRevealActive` (scroll the active tab
  into view) reads a RefObject; the fork's overflow fade wants a callback ref. One callback feeds
  both.
- The fork's `docs/meow-phone-guide.md` is registered in `cli/docs-embed.ts` — the drift-guard test
  had been red since the page landed.
- Taken from upstream as-is, and relevant here: the update band no longer reloads before the new
  worker is in control and can be dismissed; the top of the app reserves the notch once; the iOS
  status bar is opaque (re-add to the Home Screen for it to show); a long tab row reveals its active
  tab. Not relevant to this install: the playground's tabbed page, the omp fixes, a peer's Space in
  a crew.

## On top of 1.8.0

- **Choose the Codex model and effort when handing off.** The host's Codex catalog supplies supported pairs; omitted settings preserve launcher defaults. Configured launchers with existing arguments keep their own settings. Closing during the summary request cancels the pending handoff. Artifacts stay reachable even on an empty Codex pane, and Codex thread identities are recognized by artifact registration. Screenshot setup explains URL → viewport → capture → annotate → draft, excludes API/health probes from suggestions, and preserves a typed URL across terminal updates.

- **The artifact library is easier to browse on a phone.** File-type and pinned filters, remembered search/window per host and session, a reload button, loading and stale states, and 40-card rendering batches. Search covers the entire library; more cards are revealed without another request. The search field has a visible focus ring and 16px text.
- **Artifact refreshes follow the reader and recover missed events.** One shared 30-second fallback checks active libraries; hidden, offline and idle-locked screens pause background reads. Reopening or returning to the foreground catches up, failed reads can retry, and a poke during a request schedules one follow-up. Turn attachment walks the sorted timelines once instead of rescanning every turn for every artifact.
- **Older conversation requests stop at the pane boundary.** Switching pane, host, session or leaving chat aborts pending pagination. Late responses cannot append the previous pane's turns, and rapid double taps share one read.

- **A Codex message with a blank line in it sends.** The Codex composer locator walked up from the status row and stopped at the first blank row, and Codex paints an empty draft line as one space — so any message carrying a paragraph break (a list, then a paragraph) left the composer unlocated: the text landed, the phone reported "Message didn't reach the input box", pressed no Enter, and a retry typed a second copy under the first. A blank row inside the draft is now a paragraph break; a foreign row still ends the walk. (web/src/lib/harness/codex/chrome.ts, fixture `codex--draft-blank-paragraph.txt`)
- **Each pane says which model it is on, and at what effort.** The bridge reads the pair off the newest turn of the agent's own session log — Claude Code's `message.model` and the row's `effort`, Codex's `turn_context` — through a read-through cache like the status line's (a stat per refresh, a tail read only when the log grew), and the snapshot carries them as two text fields. The herd row shows `fable-5-1 · xhigh` under the address line; the composer's status band shows it between the machine and the state. Nothing branches on either. (bridge/session-facts.ts, `facts` on the Claude and Codex journal adapters, web/src/lib/model-label.ts)
- **The app icon shows a badge.** iOS never badges a web app by itself; the service worker now asks for the dot with the number of alerts the bridge says are outstanding, and the app clears or corrects it from the herd whenever it is open — blocked panes plus finished-and-unread ones. (bridge/notifications.ts `count`, `badge` on the push, sw.ts, hooks/use-app-badge.ts)
- **Per-pane notification rules can live in a file.** `notify.toml` beside `.env` — the sixth operator file, read live like the others — carries the rules that are part of the install ("the listener panes never buzz for a finished job"), so they can sit in a repo and follow the setup to the next machine. The phone's own rules win for the same pane; Settings shows which rule applies and names the file when it is the file's. `collie doctor` reports the file. (bridge/operator-notify.ts, notify.toml.example)
- **The same reply is pushed once.** A "done" push remembers which assistant turn it carried, per pane, and a second `done` for the same turn sends nothing — the status had flapped (`done` → `idle` → `done`, which happens while the phone is looking at the pane), not finished anything new. A new turn is a new push. (bridge/notifications.ts, bridge/reply-peek.ts)
- **Hand a pane's conversation to another agent.** A session cannot move between harnesses, so what moves is a document: the pane menu's new "Hand off" row asks the current agent for its own summary (one more turn, skippable), the bridge folds that together with the recent turns, the pane's artifacts and what the operator wants next into a markdown handoff kept as the pane's own artifact, then launches the chosen launcher row (claude, codex or agy) beside the pane with one opening instruction: read that file and continue. The phone lands in the new pane. (bridge/handoff.ts, `POST /api/pane/:id/handoff`, components/handoff-sheet.tsx)
- **The "/rc" row is gone from the pane's status area.** Claude Code's remote-control indicator, painted right-aligned among its status rows, is about the desktop's own link and said nothing on the phone. (harness/claude/chrome.ts)
- **Stop, and edit what you just sent — in the Send button's own slot.** After a send, while the agent works and the box is empty, Send becomes Stop: one tap sends Esc to the pane and puts the message back in the box to change and send again. Typing brings Send back (a new message while the agent works still queues). Offered only for the message that put the agent to work, and dropped by any outcome that already restores the draft. (components/composer.tsx)
- **The pane header no longer shows the work tree's totals.** The "N files · +a −b" chip took width off the pane name and was never tapped; the Changes row in the pane menu still opens the same sheet, and the mirror's file chips still draw from the same read. (components/agent-chat.tsx)
- **No more "Nothing needs you" after every reply on the iPhone.** A retraction push is not sent to Apple's endpoints at all: WebKit revokes a subscription after three silent pushes, so the worker had to draw a placeholder for each one, and every reply the operator sent settled a `done` alert and produced one. The alert now stays until the next one replaces it in the same slot; other push services still get the silent close. (bridge/push.ts)
- **A "done" push that carries the agent's line is headed by the pane, not by a verb.** "AI Live · claude" over "<what it said>", instead of "claude is done" over "AI Live · <what it said>" — the verb line said nothing the body did not. An empty title was tried and is worse: iOS fills it with the app's name. ("from Meow" beneath the title is iOS's own attribution for a web push and stays.) (bridge/notifications.ts)
- **Attaching a photo no longer trips the outage banner.** A picture upload is a long upload exactly as a voice clip is: the poll stands down and the connection clock does not escalate while it is in flight. Before, the megabytes going up a mobile uplink queued the snapshot poll behind them, the bar went amber at 4 s and red with Reload at 15 s, and Reload killed the upload it was blaming — no phone-attached picture had ever reached the bridge. (lib/api.ts, lib/connection-health.ts)
- **Drawing on a camera photo no longer kills the app.** The annotate canvas capped its backing store at 12 Mpx: a 4032×3024 photo at DPR 3 asked for 109 Mpx, past iOS Safari's 16.7 Mpx ceiling. (`canvasScaleFor`, lib/markup.ts)
- **What an agent made is kept beside the conversation that made it.** `collie artifact add <file> [--title …] [--slug …] [--tag …] [--origin …]` copies the file into `<stateDir>/artifacts/` (bytes first, record last, 5 MiB cap) with the harness session id; the bridge joins that id against the multiplexer's own agent list and stamps the pane onto the record, then remembers it. The phone gets a card under the turn that made it, a header chip and sheet on the pane, `/artifacts` (search, pinned first, newest version of each slug) and `/artifacts/:id` (versions, pin, two-tap delete, a note on the whole artifact sent back to the pane, "kb" once promoted). HTML is framed `sandbox=""` under `DOCUMENT_CSP` — the object preview and the kb panel use; markdown and text are served `text/plain` and rendered by the thread's own renderer; anything else is an attachment. The preview panel gains Keep (`POST /api/artifacts`, read through preview's own jail). `collie artifact promote <id> --folder …` pushes and promotes through the operator's `kb` CLI and writes the slug back. An `artifacts` SSE poke refetches every mounted list. (bridge/artifacts.ts)
- The live feed's keepalive was slower than Bun's 10 s `idleTimeout`, so a quiet stream died every nine seconds and reconnected through the tunnel: ping 15 s → 5 s, and the idle timeout is written down (150 s) rather than inherited.
- `GET /api/boot` answers the snapshot, config, launcher rows, notification prefs and (when the card is on) the quota in one response, so a cold boot is one round trip instead of six in a row.
- `/api/config` is fetched once per boot instead of three times, from a memo all three callers share.
- The four non-hashed dist files carry an ETag and compress — `sw.js` was 25 KB fetched once a minute per open screen with no validator, and is now 7.7 KB, or nothing at all.
- `/api/pane/:id/history` validates on its body's hash, so the reply card's settle-triggered read costs a 304 rather than a page of turns.
- An SSE poke carries the version it is about, and a page already holding those bytes skips the fetch it can prove would answer 304.
- The Overview's tails ride the page's live feed instead of a 3 s timer of their own: 123 requests a minute at six panes becomes about five.
- A finished pane's Overview card shows the agent's newest reply from its journal instead of six rows of its own input box.
- The service worker stops precaching six locale chunks nobody reads and a sprite nothing draws: 34 entries / 1440 KiB → 27 / 1038 KiB.
- **An agent pane opens on its conversation, and the terminal is one tap away.** The mirror is a 51-row photograph of a TUI whose top edge cuts every long answer in half; chat mode renders the journal's thread in the same slot the latest-reply card took, with one segmented control in the Controls row that already exists (no third band, #186) and the choice remembered per pane and per device. A dialog that owns the keyboard takes the mirror back on its own, and so does find — it is never a view you can get stuck in. A streaming turn has not been written to the harness's JSONL yet, so a working pane says so instead of looking stalled.
- **Tool cards say what kind of work they were, and how far they got.** Zed's ACP vocabulary (read/edit/delete/move/search/execute/think/fetch/other) is mapped from the tool name alone, so 700 identical wrenches become nine glyphs, with pending/in-progress/completed/failed derived from the result and the pane's own state. Bodies stay collapsed.
- **The plan is kept whole and pinned.** `TodoWrite` (Claude Code) and `update_plan` (Codex) reach the phone as a `todo` part carrying every item and its state, not as the first line of the first one, and the pane pins the latest as a checklist above the thread. A harness with no such tool pins nothing.
- **A pane you have not opened for an hour leads with what happened.** Turns, tool mix, the diff stat from the endpoint the Changes sheet already uses, and the age of the standing question — all counted, none summarised, no model asked. A tap dismisses it.
- **A "done" push says what the agent said.** One journal read, only for a single alert that survived the debounce and the notify rules, puts the reply's first line in the body beside the space. The push always goes out: a missing line leaves the body the address it was.
- **An agent can say what it is working on.** `collie beacon status "<line>"` writes one sentence that the herd list shows under the pane's name — display-only, keyed by the agent's session, dimmed past fifteen minutes and never hidden, gone after a day.
- **A diff hunk, a transcript turn or a document can be held to write a note about it, and the notes go as one prompt.** Long-press (or "+ note" with a mouse) opens a sheet with the excerpt, a field and bug/change/question chips; saved notes wear a numbered pin, count in a header chip, and "Send N notes" builds one Markdown document in Orca's shape — `## Feedback:`, a `###` per note, bold field labels, the human's sentence last — delivered through the guarded reply path, or through the offline queue when the pane is working. Per pane in `localStorage`, 20 notes, 2000 characters of comment, 500 of excerpt; re-noting the same anchor updates that note rather than stacking a second. Sent notes are dimmed, not deleted.
- **The composer shows what will ride along, and asks once.** Pending notes appear as deletable chips above the input; sending an ordinary reply while notes wait offers Include / Not now inline, never as a modal. `n` opens the list on a desk.
- **A file of the work tree opens beside the terminal, not just its patch.** `GET /api/pane/:id/file` serves one text file of the pane's own tree (512 KiB cap, truncated rather than refused; a binary is a 415, decided by a NUL sniff plus a strict UTF-8 decode) through bridge/diff.ts's jail, with a third containment check on the realpath. The sheet is mono, pans rather than wraps, and windows a long file the way History does. No syntax highlighting: a highlighter emits an HTML string, which this app's XSS boundary cannot take.
- **The page the agent just wrote opens in a panel.** `GET /api/preview/file` frames an `.html` file from the pane's own `cwd` under the knowledge base's exact CSP — the same constant, so a relaxation for either surface fails both tests — sandboxed into an opaque origin on both the response and the iframe. Reload, a 390/768/fit width toggle and Open in browser; a live dev server is deliberately not served, because `default-src 'none'` refuses it.
- **The mirror grows chips: open a URL, preview a local server, open a file.** A line with an `http(s)://` URL gets a chip beside it; `localhost:PORT` gets Preview; a line naming a path the pane's diff list already holds gets one that opens the viewer — a lookup, not a path heuristic. Each is a trailing ornament inside the `<pre>`, so no row is added and no find offset moves, and a bare `host:port` is still not a link. The pane header gains "3 files · +82 −11" from the same read.
- **Draw on a screenshot of the Mac's own page and ask about what you circled.** `POST /api/pane/:id/shot` and `/probe` run the operator's own headless-Chrome command (`COLLIE_SHOT_COMMAND`, `bridge/shot.ts`, the `quota.ts` seam again); the phone paints the shot into a canvas, draws pen/highlight/arrow/box/circle/text with undo-redo-clear, taps an element for a numbered pin and a tag/selector/component card, and "Attach & ask" uploads the flattened WebP through the existing chain and seeds the draft. It never sends.
- **The screenshot is taken at the phone's own viewport, not the desktop's.** 390×844 by default, 768 and 1280 a tap away; WebP at q0.85, because a DPR-3 PNG of a full page blows the 10 MB upload cap.
- **A shot can only ever be of this machine.** Loopback plus `COLLIE_SHOT_HOSTS`, checked in the bridge as well as in the command; Orca's attribute allowlist and narrow secret redaction are applied in the page and again in the bridge.
- **Tap an attached picture to draw on it before you ask about it.** The chip appears after an image upload, so attaching still costs the taps it did.
- **A status dot is a fill, and the values tuned for text rasterised to mud.** `--status-X-mark` joins `--status-X`, light halves only, hue kept: blocked `#d93539`, working `#e48f00`, done `#1a9951`, idle `#6f7c89`, unknown `#677380`. StatusDot, the quota bars and the section bullets take the mark half; every chip, badge and word keeps the text half, so no contrast ratio changed.
- **The mirror is a well now, not a hue shift.** It measured 1.013:1 light and 1.034:1 dark against the page; `--rule` on both edges plus a short inset shadow give 1.338/1.566 and 1.157/1.023.
- **The composer's segmented row exists.** `--muted` and `--chrome` are the same value in light, so the container's fill composited to its own ground; a new `--trough` cuts a real step (1.12 light / 1.09 dark) with a 1px inset ring.
- **One rule for the accent:** tonal `--control-on` marks state, solid `--primary` marks the one action a screen wants. `--control-on` gains a hover and a pressed step.
- **Light `--primary` stopped shouting.** `#145ec1` → `#3a6fbd`, 4.89:1 under white, the same chroma as dark's.
- **The terminal keeps its structure when it wraps.** line-height 1.4, a per-line hanging indent behind `@supports (text-indent: -2ch each-line)`, and the default mirror size 10 → 11px.
- **The status bar stops being a stripe.** `theme-color` and the manifest carried the mirror's `#f5f5f5`/`#0a0a0a`; they are the page's `#f1f4f7`/`#0d0f15`.
- **The dock's fold handle is the whole band.** 97×14 → 354×24; it always claimed to be full-width.
- **Nothing is tighter than the radius ramp.** Ten bare `rounded` corners become `rounded-sm`, and the paired-device pill becomes a `<Badge>`.
- **One red.** `--destructive` is retuned onto `--status-blocked`'s hue and chroma — `#c21725` light at 5.84:1.
- **The states playground renders the skin it is auditioning.**
- **The tab strip dissolves instead of being cut**, and only when it overflows.
- **The boot splash is the brand, not the disabled colour.** Mark in `--foreground`, cursor in `--primary`, and a 260 ms hand-off into the header slot.
- **The cat is the herd's state.** Four states driven from the same `worstTriage` the chips use — ears flatten when an agent needs you, one slow blink when the herd is done.
- **One accent, two jobs.** Tonal `--control-on` marks state; solid `--primary` marks the one action a screen wants. Space/tab chips, pane pills, the Appearance three-way and the docs tag filter go tinted; Send, "Tap to resume" and the update CTA stay solid, and a status dot on a selected pill gets its contrast back.
- **Screens that are arriving draw themselves.** A fork-only skeleton primitive and four screen shapes replace the lazy routes' blank fallback, the dashboard's "Waiting for Herdr…" and the push switch's spinner; a 120 ms CSS delay keeps a precached chunk from flashing anything.
- **A route arrives from the direction it came from.** `data-route-enter` gains push / pop / modal, decided by navigation type and path depth, on iOS's own curve at 260 ms; a pane→pane hop still remounts nothing.
- **The Keys pad is one keyboard.** One 4-column grid (Space ×4, Shift ×2), keycaps with a real bottom edge on a `--card` panel that sits over the dock, and "Keys" stops naming three things on one screen.
- **Empty and error screens get the app's own shape.** `<EmptyState>` extracted from the idle lock and mounted on the overview, the dashboard, the root error boundary and a 404 — which now says "No such page" instead of "Unknown error".
- **One squircle for every agent.** The monogram tile is drawn with the brands' own viewBox and radius, so a roster is one shape at one size whether a logo exists or not.
- **The cat stops speaking dog.** A fork-only i18n override layer replaces the animal nouns in the four locales that used one, leaving upstream's seven dictionaries a pure-insertion diff; the unmounted galloping-dog sprite and its CSS are deleted.
- **Cinema mode.** A second pull down on the composer's handle folds the header and both strips; a 28 px capsule over the mirror's corner keeps the mark, the pane's status dot and its name, and a pull up or a tap brings the chrome back.
- **The mark inside the app is the cat, and the header says the machine's own name.** A fork-only
  `MeowMark` takes `CollieMark`'s props and every host (header, boot splash, idle lock, playground)
  uses it; loading blinks the cursor in the accent colour and lets the eyes glance. `branding.json`
  gains `hideMux`, which drops the header's whole "on herdr" line so the name stands alone; the brand
  word is `shortName`. Upstream's generated `collie-mark.tsx` is untouched and its hash test still holds.
- **The home page shows what each of the three agents has left.** A "Usage" section under Spaces
  lists claude, codex and agy with their 5-hour and weekly windows as bars, the reset countdown
  ticking client-side, and a tap opening the other windows, model quotas and credits. Fed by
  `GET /api/quota`, which runs `COLLIE_QUOTA_COMMAND` (this machine: ai-live's `ai-quota --json`)
  behind a 60 s cache that serves stale while refreshing; unset means no route and no card. The
  command's output never reaches a response body — it reads keychain tokens.
- **A chunked kb answer is read under the cap, not refused.** kb is Go's net/http and sends any
  body past its 4 KB write buffer chunked with no Content-Length — the tag list and a full page of
  documents both are — and `body()` had refused those as "unusable" while a three-row search came
  through. It now streams a lengthless answer chunk by chunk and drops it where it crosses the cap.
- **Two panels beside the terminal: what the agent changed, and the knowledge base.** A read-only
  `GET /api/pane/:id/diff` (git status + numstat, one file's unified diff; 5 s deadline, 512 KB cap,
  jailed to the home directory, no write verb) feeds a "What changed" sheet in the pane's actions.
  `GET /api/docs` and `/api/docs/tags` proxy the kb list, search and tag endpoints over the same
  loopback-only, credential-never-leaves discipline as `/api/doc/<slug>`, and the document panel
  grew a browser: search, tag chips, recent, and a back stack so a doc opened from a link is one tap
  from the list.
- **A send the link failed is kept and resent, not handed back to be retyped.** A reply that died
  on the transport (network, timeout, Cloudflare 52x, an Access redirect) goes into a per-pane queue
  in `localStorage` (24 h, 8 KiB each), shown above the composer with Send now / Discard, and drains
  in order when the feed or the network comes back. A queued prompt answer never auto-drains.
- **The red banner says where the connection broke.** `/api/health` is probed and the verdict
  names it: Herdr down, "Collie is restarting" (auto re-probe, no Retry to hammer), "Sign in again"
  on an Access redirect, or the tunnel. A changed build id after the first sighting posts one line
  saying Collie restarted, so pane ids changing under the operator is explained.
- **Four panes on one screen, each with its last six lines.** `/overview` is a grid of memoised
  cards (status, title, plain-text tail) refreshed on a 3 s beat, paused when hidden, read without
  `x-collie-seen` so a glance does not clear "Ready · unseen". Entry glyph on the home header.
- **A long press pins a pane to the top of the dashboard, in the operator's order.** Pinned rows
  lead the triage list; a sheet reorders them; pins are pruned when their pane is gone.
- **The desk gets keyboard shortcuts, and the phone is left alone.** Fine-pointer only, never in a
  field: `j`/`k`, Enter, `1`–`9`, `g o` / `g h` / `g s`, `/`, `?`, Esc, and ⌘K opens the palette.
- **Low power stretches the two fast poll gaps and leaves the feed alone.** A Settings switch (or
  `navigator.connection.saveData`) takes HOT 1 s → 3 s and the post-send burst 300 ms → 1 s; the
  event stream stays up because it is cheaper than polling. A glyph in the header says it is on.
- **The phone reads a reply aloud.** A speaker on the latest-reply card, and a "Read replies aloud"
  switch under hands-free that speaks each new reply on-device via `speechSynthesis`; stops on a
  send, a pane change, or the mirror moving on. Off by default.
- **A Shortcut can hand text to the last pane, as a draft, never a send.** `/pane/last?send=…`
  redirects to the most recently opened pane and seeds the composer; the manifest declares a
  `share_target` and two app shortcuts. iOS ignores `share_target`, so the working path there is a
  Shortcuts "Open URL" action.
- **An agy pane's menus, checklists and slash popup are tappable.** The Antigravity adapter grew
  `menu`, `multi-select` and `autocomplete` detectors from ten fixtures captured live on agy 1.2.0;
  a single-select answers with the digit alone (the old digit + Enter also answered the next
  question of a multi-question call). Wizard, preview-select and paste are asserted not applicable
  rather than left as todo. The multi-select contract admits a TUI whose Enter submits the set.
- **Push heals itself.** The service worker handles `pushsubscriptionchange` and re-subscribes
  with the same VAPID key; on app open the page asks the bridge whether its endpoint is still known
  (`/api/subscribe` now answers `{known}`) and mints a fresh subscription when the bridge had pruned
  it on a 404/410. Before this an Apple endpoint rotation silenced pushes until Settings was opened.
- **A blocked pane answers from the notification shade or the dashboard row.** The bridge peeks the
  pane at push time (`bridge/prompt-peek.ts`) and, when the dialog is a plain Yes/No, the push
  carries two actions plus the exact keystrokes and the prompt region; the worker sends them through
  the guarded keys route with `expected_prompt`, so a dialog that moved is refused and the pane opens
  instead. The dashboard row gets the same Yes/No strip without navigating. `AgentCard` is memoised.
- **Each pane gets its own notification rule.** `notify-prefs` grows per-pane rules matched by pane
  id or label (`default | all | blocked | mute`) with a per-rule snooze, under the existing
  bridge-wide switches, so one chatty listener cannot train the operator to ignore every push.
- **The bridge answers 304 when nothing moved, and pokes the phone instead of being polled.**
  `/api/snapshot` carries an ETag (hashed with `ts` zeroed) and the client hands back the same
  object on a 304, so an unchanged herd costs an empty response and no re-render. Pane reads go
  through a 250 ms cache with an in-flight coalescer, invalidated by herdr events, so a 304 and a
  second tab no longer each cost a herdr round trip. `GET /api/events` is a Server-Sent Events
  stream of `{kind:"snapshot"}` / `{kind:"pane"}` pokes (polling stays the truth; the stream only
  says when to poll), and while it is up the fixed loop relaxes to a 30 s safety net. When it is
  down, `GET /api/pane/:id?wait=1500` long-polls up to 2 s for a change. Bodies go out as brotli
  when the client accepts it; static assets are compressed once in memory. `buildId()` and the
  pairing registry are read once per second instead of `stat`-ed on every request.
- **A followed mirror asks for 200 lines, not 600.** The viewport is what a live tail needs;
  scrolling back or "Load older" still fetches 600 → 1000.
- **Settings, Crew and History paint before their round trip.** The same show-first-fetch-second
  pattern the pane got on 2026-09-10; History opens with 200 turns and extends to 5000 in the
  background.
- **The composer clears on the tap, not on the round trip.** Send is optimistic: the field empties
  and the ✓ / "You sent" chip rises at once; a stalled, blocked or failed send restores the draft.
  The harness guard's probe → send → verify sequence is unchanged, only the pixels moved.
- **The pane screen parses the mirror once per tick.** `useMirrorModel` builds lines and blocks
  once and every derived view — status line, terminal draft, dialog detection, the rendered
  output — reads from it (was four parses and two block builds). `AgentList` and the strips are
  memoised and their handlers identity-stable, so a poll that changed nothing re-renders nothing.
- **The screens a session opens once a week load on demand.** Settings, Updates, Crew and History
  are `React.lazy` chunks; the eager bundle went from 884 KB (256 KB gz) to 529 + 295 KB (158 + 90 KB gz).
- **The mirror re-pins once per frame.** Auto-scroll coalesces its observers behind one
  `requestAnimationFrame`, bails when not following, and reads a fling once per frame; the `<pre>`
  has `contain: layout paint` and rows keep their DOM node when a line shifts. The header's
  backdrop blur is 10px with no `saturate()`.
- **One tap copies a fenced code block off the mirror.** A copy button sits on the closing
  fence; native long-press selection on the mirror already worked and is left alone.
- **The redesign.** Round corners on a real ramp, cool-tinted surfaces with one indigo accent,
  tinted elevation, pill chips and badges, a stadium switch, a filled composer field, a blurred
  header, a floating rounded composer block, sheets with soft top corners — and the phone's own
  typeface as the default, so a fresh device downloads no webfont. Done in the token block, the
  `ui/` primitives and a new fork-only `web/src/skin.css` (by `data-slot`), so upstream's screens
  are structurally untouched. `FORK.md` → "The redesign" says which side to keep on a conflict.
- **Opening a terminal paints before the round trip.** A navigation whose snapshot or mirror is
  already in memory returns it immediately, flagged `pending`, and the root layout revalidates at
  once; the cold path is unchanged. The followed-mirror poll is 1 Hz (was 1.5 s). A 220 ms
  entrance plays when the kind of route changes; a pane→pane hop keeps everything mounted.


**Merged** `v1.8.0` on 2026-09-10, taking `v1.7.0` and `v1.8.0` together. Both releases went out on
the same day and 1.8.0 finishes the rename 1.7.0 began, so merging 1.7.0 first would have meant
resolving the same files twice around a half-renamed middle state. Back to a merge after the one-off
rebase onto 1.6.0, as `FORK.md` says.

**No fork patch was dropped.** Upstream fixed none of the defects this fork carries a patch for, and
the three worth checking every time all came back clean: `sw.ts` was not touched once in the range
and `push-decision.ts` only had `pack` changed to `crew` in its comments, so the iOS silent-push
patch stands; `git log -G'userSelect|user-select|touch-callout|longPress'` over the range is empty,
so the long-press-selects-the-page fix stands; and `bridge/dirs.ts` and `bridge/docs.ts` do not
exist upstream at all, so the folder picker and the document panel are still the fork's alone.

Thirty-one files were contested and seven of them conflicted, every one resolved as "keep both
sides": upstream's `CrewProvider` around the fork's `app-viewport` shell in `root.tsx`, upstream's
scoped `useMuxCapability("createTab", scope)` above the fork's `selectstart` refusal in
`tab-strip.tsx`, the fork's `onLinkOpen` beside upstream's `images` on `AnsiOutput`, the fork's
`kbDocumentResponse` and `/api/dirs` route beside upstream's blob store and `/api/blobs/<hash>` in
`bridge/server.ts`. One assertion had to be re-counted rather than picked: `bridge/server.test.ts`
pins how many session-scoped routes resolve through the gate, and both sides said ten for different
reasons — the fork's `/api/dirs` and upstream's blob route — so the merged tree has eleven.

The pack-to-crew rename costs this deployment nothing: it is solo, `~/.config/collie/.env` holds no
`COLLIE_PACK_*` key, and the state directory has no `pack-*.json` to migrate.

- **The installed PWA takes its icon and its name from the machine that serves it.** This fork now
  runs on two machines — one at the office, one at home — off the same commit, and on an iPhone home
  screen both installs were the same white collie head on black under the same word "Collie". The
  thing that tells them apart therefore cannot be a committed value, so it is a directory outside the
  checkout: `~/.config/collie/branding/`, beside the `.env` that already lives there. Drop an
  `apple-touch-icon.png` in it (and optionally a `branding.json` naming the app) and that machine
  builds its own identity; a machine without the directory builds byte for byte what it built before
  the feature existed, which is what keeps the other install untouched. The overlay replaces
  `publicDir` rather than copying into `dist/` after the build, because vite-plugin-pwa computes each
  precache revision from the bytes the build saw — an icon swapped in afterwards ships under the
  stock file's hash and the service worker serves whichever copy it cached first. Nearly all of it is
  `web/branding.ts`, a new file upstream cannot conflict with; `vite.config.ts` gains thirteen lines.
  The tiles themselves are versioned under `branding/`, which the build never reads — it is how the
  second machine obtains a set through the pull it already makes, and it carries the script that
  redraws them from `web/public/` rather than leaving a PNG nobody can regenerate. The work set is
  Dcard's own brand blue with a small D badge on the iOS tile alone; the badge stays off the
  maskable manifest pair, which Android may crop to exactly where a corner badge sits.

## On top of 1.6.0

**Rebased** onto `v1.6.0` on 2026-09-08, taking `v1.5.6` and `v1.6.0` together. The fork's 18
patches were replayed onto the release rather than merged into it, so this history is linear and
every fork commit's parent chain runs straight to upstream's tag. That is why there is one heading
here and no longer one per release: the "On top of 1.5.3" and "On top of 1.5.5" sections described
merge commits a rebase does not keep, and leaving them would have claimed a history shape `git log`
contradicts. Their still-true findings are folded in below.

**No fork patch was dropped.** Upstream fixed none of the defects this fork carries a patch for. The
one to check every time is the iOS silent-push patch, and upstream did not touch `sw.ts` or
`push-decision.ts` once in the range — upstream's own push work (#178/#179) is on the REGISTRATION
side (`push.ts`, `use-push.ts`, `settings.tsx`), where the defect is a setup that sticks on "setting
up", not a delivered push answered with silence. Different defect, zero file overlap.

Twenty-two files were contested and every one resolved as "keep both sides": the two code bases add
parallel, unrelated things to the same declarations — `controlsOpen` beside upstream's
`expandClippedReply` in `DisplayPrefs`, `docHosts` beside its `upload` capability in three type
declarations, `onLinkOpen` beside its `hideLeadingLines` on `AnsiOutput`, `COLLIE_DIR_ROOTS` beside
`COLLIE_MAX_UPLOAD_MB` in the config roll call. `FONT_MAX` and `web/src/test/setup.ts` were not
touched upstream at all, so the 24px ceiling and the localStorage shim are still the fork's alone.

The one thing removed is the `ImagePlus` icon import in `composer.tsx`: upstream replaced the
picture icon with a paperclip and a two-row picker, so the symbol became unreachable. That is
following upstream's replacement, not dropping a fork patch.

`CHANGELOG.md` did not conflict, which is the whole point of this file.

The suite is green on the rebased tree: 195 web files / 5508 tests, 100 bridge files / 2854 tests,
35 cli files / 1307 tests, 5 script files / 52 tests, both typechecks and oxlint — zero failures.
Upstream's 1.6.0 adds 14 web files and 441 tests to that count and all of them pass here.

Three known-red things that this rebase did NOT cause, each proven against an untouched tree:

- `bridge/pack/harness.test.ts` hangs indefinitely. `git diff v1.6.0..HEAD -- bridge/pack/` is
  empty, so that directory is byte-identical to upstream's and the hang is upstream's.
- `scripts/collie-cli.test.sh` fails one assertion, expecting `collie update` to hand off to
  `systemd-run --user --collect`. A pristine `v1.6.0` worktree fails the same assertion with the
  same message on this machine: the test assumes systemd, and macOS correctly takes the detached-
  child path. This fork never runs `collie update` at all.
- `packaging/refresh.test.sh` fails three checks (new in 1.5.6, which added the Arch and Nix
  recipes). The same pristine `v1.6.0` worktree fails the same three. The fork ships no package.

- **The document panel fills a phone edge to edge.** It shipped inset at `w-[92%]` on every screen,
  holding a strip of backdrop back so iOS's left-edge back-swipe kept its zone and so the strip
  could double as a tap-to-dismiss target. On a 393px phone that strip is ~31px of coloured terminal
  text a few millimetres from the words being read, which reads as an unfinished edge rather than as
  a signal — so below `sm` the panel is `w-full`. The rounded corner and the left rule go with it: a
  `rounded-l-md` against the screen edge would only open two notches of backdrop where the panel no
  longer meets anything. From `sm` up the inset stays, because there the strip is a legible piece of
  terminal beside the document rather than a sliver. What it costs on a phone is stated in the
  component, because it is invisible from the code — there is no backdrop left to tap and the left
  edge is the system's again, so the ways out are the ✕, the header drag and Escape, all of them on
  the panel's own chrome.

- **Tap a knowledge-base link in the mirror and the document opens beside the terminal.** A new
  `GET /api/doc/<slug>` serves one of the operator's own kb documents from Collie's OWN origin,
  fetched over loopback, and the client opens it in a right-side panel you drag away to get back to
  the pane. An iframe of the real page cannot do this and never could: six representative targets
  were measured and all six refuse framing, and the operator's own services are the worst case —
  behind Cloudflare Access, with Safari blocking third-party cookies, a cross-origin frame is handed
  a login page that refuses framing too. Same-origin is what buys all four things at once (Collie
  sets the framing headers, the Access cookie stays first-party so the existing device gate is
  unchanged, `default-src 'self'` already permits the frame with no policy weakened, and loopback
  bypasses Cloudflare so no service token exists to leak). The bytes are contained rather than
  trusted: a kb document is HTML an AGENT wrote, often out of pages on the open web, and 29 of the
  operator's 52 carry an inline `<script>` — so the response goes out under `sandbox` into an opaque
  origin, with `base-uri 'none'` to neutralise the leftover `<base href="about:srcdoc">` in 34 of
  them so in-page anchors work with no script at all. The route lives under `/api/` rather than at a
  prettier `/d/` because an iframe's document load is a NAVIGATION: the service worker answers
  navigations from the precached app shell unless the path is denylisted, and `/^\/api\//` already
  is — at `/d/` the panel would have rendered a second copy of Collie, and would have looked fine in
  a browser tab with no service worker. The slug is an allowlisted charset checked before any string
  is concatenated, because it is interpolated into a loopback call carrying the kb credential.
  `COLLIE_KB_ORIGIN` (refused unless it is loopback), `COLLIE_KB_TOKEN` and `COLLIE_DOC_HOSTS`;
  leave any of them blank and the feature is absent rather than broken — every link stays external,
  which is exactly what a bridge older than the field does. The two halves cannot drift apart
  silently: `bridge/doc-path-contract.test.ts` runs one shared list through the client's classifier
  and the bridge's reader, the same way the `/auth` reservation is pinned.
- **Pick a folder for a new space instead of typing its path.** A new `GET /api/dirs` answers with
  DIRECTORY NAMES and nothing else — no files, no sizes, no contents — rooted at the operator's home
  and enforced on the RESOLVED path, so a `..` or a symlink is refused after the kernel has said
  where it lands rather than before. Gated on write although it writes nothing: a device that may
  not create a space has no use for the list. The sheet browses one tap per level, with a shortcut
  strip built from the directories already open (repo roots first, then pane cwds), and the manual
  path field stays below it for everything the picker deliberately cannot reach. Every filesystem
  call is on a deadline: the operator's own `~` never answered at first, because one symlink in it
  resolves into `~/Library/CloudStorage/`, and the bridge — started by launchd without Full Disk
  Access — waits on that forever. One unresponsive entry now costs its own row and nothing else.
- **The tab strip's "+" can open an agent.** Hold it to choose which launcher row it runs — or a
  plain shell, which is the default and what every install shipped with. The pin is stored as the
  row's `command`, so renaming a row in `launchers.toml` keeps it working and deleting one falls
  back to the shell rather than failing a create nobody remembers configuring. No new plumbing:
  `POST /api/launch` already opened a tab beside a named pane, and the "+" had no way to ask for it.
  Holding it no longer hands iOS the page to highlight. Three rounds, and the first two were the
  wrong model: iOS does not give up when the pressed element is unselectable, it walks UP for the
  nearest SELECTABLE ancestor — so `select-none` on the button moved the selection one level out and
  `select-none` on the scroller moved it out again. The walk ends only at an unselectable ROOT, so on
  a device with no mouse the chrome is now unselectable from `body` down and CONTENT is exempted by
  name (`pre`, `code`, form controls, `[data-selectable]`). Desktop is untouched. Each row in that
  sheet also carries its agent's own mark — the same tile the tab strip and the herd list already
  draw, resolved from the row's COMMAND (`codex --profile work` and `/opt/homebrew/bin/codex` are
  both codex) rather than from a second list of names; a row whose first word names no agent gets
  the neutral initials tile the component already falls back to.
  Antigravity's tile is the real mark now: upstream drew a triangle "A" in white on Google blue —
  the one brand entry with no source cited beside it — and the actual logo is a rounded arch with a
  four-colour gradient. With no official vector to take a path from, this embeds Google's own
  `apple-touch-icon.png` (cropped, 80px WebP, 3.0 kB) through SVG `<image>` in the same tile, rather
  than tracing it by hand the way the wrong one got there. Orca answers this by fetching each
  agent's favicon by domain at runtime; Collie does not copy that — it would need a third-party
  image host in the CSP, tell that host which agents you run, and show nothing offline.

- The mirror's font ceiling goes 16 → 24, for the desktop. Measured in a 1908px browser window: the
  pane view's column is 1400px and the reply field 1320px, but a herdr pane is 84 columns, so at the
  default 10px the terminal draws 504px and the rest of the width has nothing in it. The mirror was
  never narrow — the terminal is — and the only lever that fills the width without touching the
  source pane is the glyph. 16 was a phone's ceiling that had quietly become everyone's.
- **The test suite is green: 181 files, 5067 tests, zero failures.** jsdom 29 defines `Storage` but
  never wires up `globalThis.localStorage`, so 133 tests across 18 files had been failing on it —
  meaning no test in this repo could catch a persistence regression, and a real new failure had to be
  spotted inside a wall of expected ones. `web/src/test/setup.ts` installs a Map-backed Storage whose
  members live on `Storage.prototype`, because that is where this suite's own Safari-private-mode
  spies go. Three assertions that had gone unrun since `controlsOpen` landed are corrected with it.

- The Controls row (Keys / Type / Quick / Agent / ⚙) can be put away, and the status band above it
  is the handle — a surface that was already on screen in both states, so collapsing costs nothing
  to reach. Measured on a 393x852 phone: the terminal mirror gains 40px (the row's 44px plus its
  8px/6px margins, less the 18px the band grows by to stay tappable while it is the only way back).
  Persisted with the other display prefs, so it survives a pane switch and a restart; default is
  open, so an install that never touches it renders exactly what it always did. The band reads
  leading-edge now — handle, machine, state as one group — because a right-aligned word with a lone
  chevron at the far end reads as two unrelated things once the band grows to 32px.
- A home-screen web app fills the screen again, and the fix is the viewport meta rather than any
  CSS height. On iOS 26 `viewport-fit=cover` produced two answers at once: a layout viewport of 793
  on an 852pt screen — already 852 minus a status bar, i.e. sized for an INSET web view — while the
  page was still placed under the status bar and `env(safe-area-inset-top)` still reported 59. iOS
  letterboxed the 59pt difference in page colour above the home indicator, and no CSS reaches it:
  stretching the shell to `lvh` (852) put the composer off the bottom of the screen instead, which
  is what proved whose 793 to believe. Cover is dropped and the status-bar style is `default`, so
  the web view is inset for real, every `env()` reads 0 and the OS paints the bands it reserves.
  The shell stays exactly `100dvh` — the invariant that keeps the Send button reachable.
- …and the home indicator's band is a token, `--safe-bottom`, because with cover gone the platform
  can no longer report it: every `env()` reads 0 by definition, while iOS 26 still runs the page to
  the physical bottom edge, so the composer's last row came out under the indicator — invisible in a
  screenshot, plainly cut on the glass. In standalone the reserve has a floor of 34px (Apple's own
  portrait inset, and therefore what normal looks like); elsewhere `max()` leaves the platform's
  number in charge. Every surface that reserved that band — composer, sheets, toasts, both footers,
  zen — reads the one token now.
- An iPhone's push subscription survives normal use: on a push service that revokes one for
  answering a push with silence (Apple's, after three), a retraction now replaces the alert with a
  quiet "Nothing needs you", and a visible tab shows the alert instead of suppressing it. Chrome and
  Firefox keep the silent paths the code was written against, so the change is opt-in per push
  service rather than a behaviour swap. See [`FORK.md`](./FORK.md) for why this fork carries it.
- `bun build --compile`'s temp artefact is ignored, so a build no longer stamps the version `-dirty`
  and `git status` stays a usable pre-merge check.
- `collie-upstream-sync` skill: surveys the gap to upstream, reports what a new release adds,
  compares each fork patch against an upstream fix of the same defect, and asks before merging,
  rebuilding and restarting. Lives in this repo, symlinked into both agent runtime roots.
- `collie-upstream-sync` hardened after review: prerelease tags compare numerically (`beta.10` after
  `beta.9`), a rename reports both paths so a moved fork-patched file still shows as contested, the
  survey is one `git log` instead of one subprocess per commit, a failed `git fetch` can no longer
  read as "nothing to merge", the merge is held open with `--no-commit` so a drop-ours verdict is
  applicable, and verification failure is a hard stop before the push.
- `collie-upstream-sync` again after a second review: a strict install is never offered a prerelease
  (upstream's own ADR 0020 rule), the survey exits non-zero when it never reached upstream, the
  contested set comes from the effective diff so a second sync is not wrong, an unreadable upstream
  CHANGELOG is reported rather than read as "no changes", and tests run before the build that
  deploys them.
- **The folder picker answered 403 to every browser, and only to browsers.** `GET /api/dirs` is
  gated on write although it writes nothing, and the access gate refuses a write that arrives with
  no `Origin` from a non-loopback Host — a rule written for POSTs, which browsers always give an
  Origin. Browsers OMIT Origin on same-origin GETs, a fact the same function's doc comment already
  relied on to let the snapshot poll through, so the picker was unreachable from the moment it
  shipped. It survived every probe because loopback is exempt from that rule: the only failing path
  was the only one a real user could take. The Origin requirement is now a statement about the
  METHOD — a safe method cannot be forged into a state change, and an attacker page cannot read the
  answer either, because this API sends no CORS headers. Two existing tests asserted the old rule
  with a GET standing in for a write; they now use POST, which is what a write is on the wire and
  what they meant all along.
- **The folder picker can be pointed at just the projects that matter.** `COLLIE_DIR_ROOTS` names
  the directory trees the picker may list; unset keeps upstream's behaviour, where the operator's
  home is the single root. With several roots declared there is no directory above them the operator
  may see, so the top of the browse is not a place on disk — it is the roots themselves, with no
  path and no way up. One root means that root IS the top, rather than a one-row level to tap
  through, and a root that does not resolve is dropped rather than fatal: one typo must not take the
  picker down. **`POST /api/workspace` enforces the same boundary**, which is the half that makes it
  one: that route took a `cwd` straight from the client and defaulted to `$HOME`, so a limit only
  the picker respected would have been decoration — the phone could still have opened a shell
  anywhere on the disk. Both paths call one resolver, so the browse rule and the create rule cannot
  drift apart. The refusal no longer says "outside the home directory", which stopped being true.
- **The dashboard no longer launches a space from a tap.** Upstream draws the operator's
  `launchers.toml` rows as a Launch strip, and a tap CREATES A THROWAWAY SPACE running that
  command — a control shaped like a picker that behaves like a create, which is what made it
  confusing rather than useful here. The strip is no longer rendered. `launchers.toml` itself is
  kept and unchanged: the tab strip's "+" still reads the same rows for its hold-to-pin sheet, where
  they do the thing their shape promises. The two consumers were already independent, so this
  removes exactly the dashboard strip and nothing else; `home.tsx` records what to put back.
- **`collie doctor` names `launchers.toml`, present or not.** With no rows the tab strip's "+"
  opens a plain shell and its long-press is not wired at all, and nothing on the phone says why —
  a second machine that got its `.env` but never this file reads as a broken gesture. The new
  `launchers` line says "none at <path>" and what that costs, counts and labels the rows when
  the file is there, and warns when a row would be dropped or the file does not parse, judged by
  the bridge's own validator so the two cannot disagree. Absent is `ok`, not `warn`: declaring
  nothing is a choice, and a healthy install still warns about nothing.
