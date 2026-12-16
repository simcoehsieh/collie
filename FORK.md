# This fork

`simcoehsieh/collie`, tracking `AltanS/collie`. Maintained as a **long-lived divergent fork**, not a
staging area for pull requests: patches here exist because this deployment needs them, and they are
not sent upstream.

`main` is both the fork's line of development and the branch the running service is built from —
there is no separate deploy branch, because there is only one machine and one operator.

## What this deployment is

Not the documented default. Upstream assumes `tailscale serve`; this runs behind Cloudflare.

| | |
| --- | --- |
| Front door | Cloudflare Tunnel → Cloudflare Access (Google SSO, 720 h session) at `https://meow.agnex.dev` (renamed from `collie.agnex.dev` on 2026-09-11 with the cat icon and the name "Meow"; the old hostname stays an alias until the phone is re-added) |
| Bridge | `127.0.0.1:4318`, launchd unit `herdr.collie`, built from this checkout |
| Deployment variant | E ([`docs/deployment.md`](./docs/deployment.md)) — `COLLIE_SKIP_SERVE=1`, the operator owns the ingress |
| Write identity | `COLLIE_DEVICE_HEADER=Cf-Access-Authenticated-User-Email` + a one-address allowlist |
| Multiplexer | herdr, session `listeners` — four long-lived Claude panes plus whatever agents spawn |
| Config | `~/.config/collie/.env` (mode 600) — outside the checkout, so it survives every merge |
| Branding | `~/.config/collie/branding/` — this machine's home screen icon and label (below); this machine installs `branding/cat/` and is called **Meow** |
| Phone | iPhone PWA on the home screen, Web Push subscribed via `web.push.apple.com` |

That last row is why the fork's first patch exists: the silent-push paths upstream wrote against
Chrome's budget are a subscription-revoking offence on Apple's push service, and this deployment's
only notification target is an iPhone.

## Two machines, one commit

There is a second instance at the office, built from this same fork, and the two are told apart on a
phone by the only thing visible at the moment of the tap: the home screen icon and the word under it.
Both were the stock white collie head on black labelled "Collie", so the identity has to be a
per-MACHINE input rather than a committed value — which means it lives outside the checkout, in
`~/.config/collie/branding/`, next to the `.env` that is already there.

```
~/.config/collie/branding/
├── apple-touch-icon.png       180×180 — THE file iOS bakes into the home screen icon
├── favicon-96x96.png          optional — the browser tab
├── web-app-manifest-*.png     optional — Android and other installers; iOS never reads these
└── branding.json              optional — {"name", "shortName", "description"}, all optional
```

A file whose name matches one in `web/public/` replaces it for that machine's build; a name matching
nothing there is copied anyway and warns, because a typo'd filename is the failure that looks exactly
like success. **A machine with no such directory builds byte for byte what it built before the
feature existed**, so leaving it absent here keeps this install exactly as it is.

The artwork itself is versioned in [`branding/`](./branding/), which the build never reads: it is how
the other machine obtains a set through the `git pull` it already has to do, and it carries the
script that redraws every tile from `web/public/` so a set stays in step with upstream's mark instead
of freezing whatever it looked like the day it was copied. Installing one is a copy:

```bash
mkdir -p ~/.config/collie/branding
cp branding/dcard/* ~/.config/collie/branding/
```

The implementation is [`web/branding.ts`](./web/branding.ts) — a new file, so upstream has nothing to
conflict with — plus thirteen lines in `web/vite.config.ts`. It replaces `publicDir` rather than
copying into `dist/` after the build, and that is not a style choice: vite-plugin-pwa computes each
precache entry's revision from the bytes the BUILD saw, so an icon swapped in afterwards ships under
the stock file's hash and the service worker serves whichever copy it cached first.

Rebuild after changing anything in there — the branding is a build input, and `bin/collie version`
will happily report the new bundle while the phone keeps the old icon:

```bash
bash scripts/collie-ctl.sh build && ./bin/collie restart
curl -s http://127.0.0.1:4318/manifest.webmanifest | head -c 120   # the name it will install under
```

**iOS bakes the icon in at "Add to Home Screen" and never revisits it.** Changing the file afterwards
does nothing to an install that already exists: it has to be removed from the home screen and added
again. Removing an installed PWA on iOS also discards its site data **and its Web Push subscription**,
so that install has to re-subscribe from Settings afterwards — which is the reason to give the OTHER
machine the new icon and leave a working, subscribed install alone.

## The mark inside the app is the cat (2026-09-11)

`web/src/components/meow-mark.tsx` stands in for `collie-mark.tsx` at every place the app draws its
own mark — the header's home button, the boot splash, the idle lock, the not-connected screen, the
playground — and `index.html`'s first-paint splash draws the same cat as a CSS mask instead of the
galloping-dog sprite. **This swap is unconditional in the fork**: both machines get the cat mark
in-app, because the mark is a committed component and not a per-machine file. What DOES come from
`branding.json` is the header's brand word (`shortName`, so this machine's header says "Meow" over
"on herdr") and `"hideMux": true`, which drops that "on herdr" line altogether. Both reach
the bundle through vite's `define` as `__BRAND__`, read by `src/lib/brand.ts`; tests see the stock
brand (`vitest.config.ts`) and mock that module for the branded case.

`collie-mark.tsx` is generated upstream and pinned by `collie-mark-hash.test.ts`, so it is left
byte for byte as shipped and simply not imported by the app. `MeowMark` keeps its contract — the one
`svg:has(> style)`, the `cm-live` class, the `--cm-paper` / `--cm-a1` properties, and `cm-`-prefixed
animation names so `collie-home.tsx`'s spin ramp still finds something to drive. On a merge: keep
upstream's `collie-mark.tsx` and `src/test/collie-mark.ts`; if upstream adds a new call site of
`<CollieMark/>`, swap that one import too; if upstream rewrites the splash block in `index.html`,
take theirs and re-apply the mask rule.

**The name in the copy (2026-11-09).** A branded build also says its own name in the text: every
"Collie" in the dictionaries reads "Meow" (`brandDictionary` in `lib/i18n/fork-overrides.ts`, once per
bundle, upstream's message files untouched), and so do the idle lock, the large-screen wordmark and the
boot splash's spoken label. What the operator types keeps `collie`: commands (`collie doctor`), paths,
`COLLIE_*` and `X-Collie-*` (`rebrand` in `lib/brand.ts`). The bridge's own English (the `/auth/`
placeholder page, crew/lead errors) is not rebranded: this solo install never shows it, and every
edit there is a merge conflict. Pinned by `lib/i18n/rebrand.fork.test.ts` and
`components/brand-name.fork.test.tsx`.

## Only the named workspaces reach the phone (2026-11-30)

`COLLIE_SHOW_SPACES` (comma-separated labels, case-insensitive) narrows each session's adapter
snapshot to those workspaces (`bridge/space-filter-mux.ts`, the outermost wrapper in `makeSession`).
A hidden workspace is absent from the dashboard, the switcher and search, and its panes never push.
This machine sets `COLLIE_SHOW_SPACES=Agentry` in BOTH crew instances' `.env` (the lead on herdr
`dev`, the `hc` member on Herdr.app), so the phone shows the Herdr.app Agentry space only: herdr
`dev` (scheduler, `aux-*` lanes) and Alfred are hidden. Unset, nothing is filtered. On a merge: if
upstream reshapes `makeSession`'s wrapper chain, keep `withSpaceFilter` outermost.

## The redesign (2026-09-10)

The web UI does not look like upstream's. Upstream's `DESIGN.md` pins every corner to 2px, paints
chrome in a neutral grey with no accent, and ships Aldrich as the default face; this fork wanted a
modern phone app — round, tinted, one accent, the phone's own typeface — and got it **without
rewriting a screen**, because the look was already concentrated in three places upstream does not
touch between releases (zero commits to any of them across v1.5.0 → v1.8.0):

| Layer | Where | What changed |
| --- | --- | --- |
| Tokens | `web/src/index.css` `:root` + `@theme` | `--radius` 2px → a real ramp (8/12/16/20/24), cool-tinted neutrals (hue ~258), one indigo `--primary`, tinted elevation (`--elev-*` → `shadow-card` / `shadow-float`), the system font as the default stack; the status palette split into a text half and a `--status-*-mark` fill half; `--trough` (the composer's segmented row); `--control-on-hover`/`-pressed`; `--destructive` retuned onto `--status-blocked`'s hue |
| Primitives | `web/src/components/ui/*.tsx` | button (tonal `outline`, softer press), card, chip (pill), badge (pill), switch (stadium track), list-group, chat-input (filled field), sheet (3xl top corners, blurred scrim), notice box |
| Mark | `web/src/components/meow-mark.tsx` | four herd states (idle / working / blocked / done) driven from `lib/triage.ts` through the header; `loading` stays an alias of `working`, `cm-live` still means working only |
| Skin | `web/src/skin.css` — **fork-only, new file** | everything reachable by a `data-slot` selector: the blurred header, the composer's rounded chrome block, the segmented controls row, the mirror's own ground, the route entrance animation (push / pop / modal since 2026-09-11), the mirror's well (border-block + inset shadow) and its own typography, the tab strip's overflow mask, the 260 ms boot hand-off |

Only a handful of component files carry className edits beyond that (`agent-card`, `agent-list`,
`composer` send buttons, `nav-tray` inherits the button change), plus one `data-slot="mirror"`
attribute in `agent-chat.tsx` so the skin can paint the terminal well. Two behaviours were changed
in the same spirit, both from phone reports: the **microphone is its own button** inside the field
beside the attach clip and the round button is always Send (upstream shares one button between the
two, which read as the send key turning into a microphone); and **the dock folds on a downward pull
of its grab handle** — status band, controls and input fold down to the 30px handle, a tap or an
upward pull on it (or a tap on the mirror) brings them back. The pull-down is an `onPullDown` option
added to `hooks/use-sheet-pull.ts`; the fold is `dockOpen` state in `agent-chat.tsx`, session-only. **When a merge conflicts on
one of those, keep upstream's structure and re-apply the class; when it conflicts on `index.css`'s
token block or a `ui/` file, keep the fork's** — those files are the design and upstream's version of
them is the old design.

The default face moved from Aldrich to the system stack (`DEFAULT_FONT = "system"` in
`web/src/lib/design.ts`, mirrored in `public/theme-init.js` and the `index.html` splash), so a fresh
device fetches no webfont at all; Aldrich and Space Grotesk stay shipped as opt-in choices under
`:root.font-aldrich` / `:root.font-grotesk`. `fonts.test.ts` and `typeface-control.test.tsx` pin the
new default.

**Two things were done for the feel of opening a terminal, not the look of it.** A navigation whose
snapshot or mirror is already in memory now returns it at once, flagged `pending`, and
`RootLayout` revalidates in the same tick (`web/src/lib/loaders.ts`, `web/src/routes/root.tsx`) —
so a tap on a pane row paints the pane before the round trip instead of after it, which through
Cloudflare was two of them. And `HOT_MS` in `use-polling.ts` is 1000 rather than 1500: a followed,
moving mirror at 1 Hz reads as live. Both are the kind of edit that will conflict when upstream
touches the same lines; both are a dozen lines and easy to re-apply.

Upstream's `DESIGN.md` is left as it is — it is upstream's argument for upstream's look, and editing
it would conflict on every release. Where a rule of it is knowingly broken here (the stadium, the
ramp, the accent), the reason is in the token's own comment.

## The performance and feature pass (2026-09-10)

An audit the same day the redesign landed measured where the time went: the bridge answers in
1–2 ms on loopback, but every request from the phone is a ~175 ms round trip through Cloudflare
(560 ms cold), the mirror screen made two of them a second, and nothing on either side asked "did
anything change?". Everything below follows from that measurement. The full list is in
[`CHANGELOG.fork.md`](./CHANGELOG.fork.md) → *On top of 1.8.0*; this section is the map of where
each piece lives, for the next merge.

| Piece | Where | On a conflict |
| --- | --- | --- |
| Snapshot ETag / 304, pane read cache + coalescer, long-poll `?wait=`, brotli, precompressed assets, once-per-second `buildId()` and pairing registry | `bridge/server.ts` (snapshot + pane routes, `serveStatic`), `bridge/http-cache.ts`, new `bridge/events.ts`, `bridge/pairing.ts` | Keep upstream's structure, re-apply the cache/ETag hunks. `events.ts` is fork-only |
| SSE pokes `GET /api/events` | `bridge/events.ts`, `bridge/server.ts` (route), new `web/src/lib/live-feed.ts`, `web/src/hooks/use-polling.ts` | Polling stays the truth (ARCHITECTURE.md ADR 0008 is respected: the stream only says *when* to poll). If upstream ever adds its own stream, take theirs and drop `live-feed.ts` |
| Show-first-fetch-second for Settings / Crew / History, follow window 200 lines, snapshot identity memo | `web/src/lib/loaders.ts`, `web/src/lib/api.ts`, `web/src/routes/root.tsx`, `web/src/routes/history.tsx` | Same as the pane's `pending` path from the redesign: a dozen lines each, re-apply |
| Optimistic send, single mirror parse, memo boundaries, lazy routes, rAF auto-scroll, containment, copy-a-fence | `web/src/components/composer.tsx`, new `web/src/hooks/use-mirror-model.ts`, `use-stable-callback.ts`, `web/src/router.tsx`, `web/src/hooks/use-auto-scroll.ts`, `web/src/lib/code-fences.ts` | Keep upstream's screen, re-apply the hook and the `memo()` wrappers |
| Push self-heal, one-tap approve (shade + dashboard row), per-pane notify rules | `web/src/sw.ts`, new `web/src/lib/push-heal.ts`, `bridge/push.ts`, new `bridge/prompt-peek.ts`, `bridge/notify-prefs.ts`, `web/src/components/agent-card.tsx`, `notify-prefs-control.tsx` | `sw.ts` is already a fork file (the iOS silent-push patch); keep the fork's. **Every push must still show a notification** |
| Diff sheet, document browser | new `bridge/diff.ts`, `bridge/docs-list.ts`, `web/src/components/diff-sheet.tsx`, `doc-panel.tsx`, `pane-actions-sheet.tsx` rows | Fork-only files; only the `agent-chat.tsx` mounts and the `server.ts` routes can conflict. **Lives beside upstream's Changes view (1.13, ADR 0065) on the operator's call (2026-09-24)**: different routes (`/diff`, `/file` against `/changes`), and the fork's sheet carries what upstream's does not — hunk notes, the file viewer, the mirror's file chips, the away digest's diff stat. `PANE_ROUTE`, `isPaneReadAction` and `crew/forward.ts` list both families |
| Send queue, connection verdicts | new `web/src/lib/send-queue.ts`, `send-failure.ts`, `queued-sends.tsx`, `web/src/components/connection-banner.tsx`, `web/src/lib/reply-action.ts` (`transport` on the `error` outcome) | `connection-banner.tsx` is a rewrite around `probeBridge()`: keep the fork's |
| Overview, hotkeys, low power, TTS, share target | new `web/src/routes/overview.tsx`, `web/src/lib/overview.ts`, `use-dash-prefs.ts` (store), `use-hotkeys.ts`, `use-tts.ts`, `last-pane.ts`, `web/vite.config.ts` manifest | Mostly new files. The fork's own pins (a `triage` third arg, `pinned` in the dash prefs, the PinSheet) went at 1.14 for upstream's (ADR 0070, `lib/pins.ts`); the overview reads upstream's pins to put pinned cards first |
| agy harness parity | `web/src/lib/harness/agy/*`, ten `web/src/fixtures/panes/agy--*.txt`, `multi-select-model.ts` (`submitKeys`), `conformance.ts` (`notApplicable`) | If upstream ships its own agy adapters, compare fixtures before choosing; theirs may be from a newer agy |

Two things to know when operating it. **The stream watches a followed pane at 400 ms on loopback**
— herdr publishes no pane-output event, so the bridge reads the pane itself while a phone follows it
and pokes on change; that is 2.5 cheap local reads a second per followed pane instead of one
175 ms round trip a second from the phone, and it stops the moment the stream closes. And **the
bridge test run is now `bun test --timeout 20000 ${=FILES}`** with `crew/harness.test.ts` left out
of `FILES` — in zsh an unquoted `$FILES` is one word, and bun then reports that no test file
matched, which reads like an empty suite rather than a shell quirk.

## The second pass — chat mode, notes, surfaces, annotate, and the component layer (2026-09-11)

The day after the first pass, a four-line research round (interactive output, a measured
performance audit, a design audit with rendered pixels, and a read of Orca's own bundle) was
turned into seven parallel worktrees and merged in one go. The headline was a defect, not a
feature: `SSE_PING_MS` (15 s) was longer than Bun's default `idleTimeout` (10 s), so the live feed
died every nine quiet seconds and reconnected through the tunnel — the 30 s relaxation the first
pass built had never held. Everything else is in [`CHANGELOG.fork.md`](./CHANGELOG.fork.md) →
*On top of 1.8.0*; this table is the map for the next merge. The research itself is at
`https://alfred.agnex.dev/doc/meow-product-roadmap-2026-09-11`.

| Piece | Where | On a conflict |
| --- | --- | --- |
| Cold-boot bundle `GET /api/boot` | new `bridge/boot.ts`, `bridge/server.ts` (one route block + the extracted `configBody` closure), `web/src/lib/api.ts` (`fetchBootSnapshot`/`primeBoot`), one identifier in `web/src/lib/loaders.ts` | Fork-only file plus two small hunks. Keep upstream's dispatch and re-register the route; if upstream rewrites `/api/config`, re-extract `configBody` rather than letting the bundle grow a second copy |
| SSE keepalive + explicit `Bun.serve` idleTimeout | `bridge/events.ts` (`SSE_PING_MS`, `IDLE_TIMEOUT_S`), `bridge/server.ts` (one option) | `events.ts` is fork-only; re-apply the one `idleTimeout:` line. The ping must never exceed the runtime's idle window |
| Multi-pane `?pane=` streams, version-stamped pokes | `bridge/events.ts`, `bridge/server.ts` (`watchedPanes`, `eventStream`), `web/src/lib/live-feed.ts`, `web/src/hooks/use-polling.ts` | Fork-only files. If upstream ships its own stream, take theirs and drop these |
| ETag + brotli for the non-hashed dist files | `bridge/server.ts` — `serveStatic`, `isCompressibleAsset`, `staticEtag`, `compressedMutable` | Adds to the hunk the first row already names. Keep upstream's structure, re-apply. **`no-cache` stays on `sw.js`** |
| History ETag | `bridge/server.ts` `paneHistory`, `web/src/lib/api.ts` `fetchHistory` | Mirrors `paneDiff`; a dozen lines each, re-apply |
| One `/api/config` per boot | `web/src/lib/api.ts` (`configMemo`), one `beforeEach` in `web/src/test/setup.ts` | On the "re-apply, a dozen lines each" list. Keep it to the one memoised wrapper |
| Overview tails on the live feed, and the last reply on a resting card | `web/src/lib/overview.ts`, `web/src/routes/overview.tsx`, one call in `web/src/hooks/use-polling.ts` | Fork-only files; only the `use-polling.ts` call site can conflict |
| Precache trim | `web/vite.config.ts` `globIgnores` | Already fork-touched. Re-apply the list and re-check `precache N entries` after a build |
| Chat mode: an agent pane can show its transcript in place of the mirror (readable panes open on it by default from 2026-12-02, with per-device and per-pane choices remembered) | new `web/src/components/pane-transcript.tsx`, `view-toggle.tsx`, `todo-card.tsx`, `web/src/hooks/use-pane-transcript.ts`, `web/src/lib/tool-kind.ts`, `away.ts`; hunks in `agent-chat.tsx` (the `transcriptMode` block + one branch in the mirror slot), `tab-strip.tsx` (the `trailing` slot gains `gap-1`; the toggle shares it with the fold chevron), `transcript-view.tsx` (kind icons, the `todo` part, a `working` prop), `use-display-prefs.ts` (`paneView` + `seedPaneView`), `playground/harness.tsx` (cards pin the terminal) | The feature is in the fork-only files; the upstream hunks are small and re-appliable. If upstream ever ships its own in-pane transcript, take theirs and keep `use-pane-transcript.ts`'s settle trigger — the mirror stays the mirror (ADR 0008). **Upstream did, at 1.15.0, behind Settings → Experiments** (`session-stream.tsx`, default off until 2.0): both live side by side, gated by `transcriptOffered = … && !chatBody` in `agent-chat.tsx` (pinned), and retiring this one is a decision still open |
| A highlighted picker whose footer names no Enter gets a synthesised `Select` (the `/resume` picker) | `web/src/lib/harness/claude/menu.ts` (the `select` synthesis), `claude/region-top.ts` (the inner-box skip when finding the region's top, moved there at 1.13.2), `menu-model.ts` (`select` flag), `menu-block.tsx` (labels it via `dialog.menu.select`), fixture `claude--menu-resume-picker.txt` + its golden row, `.adr/0009` addendum, `HARNESS_CONTRIBUTING.md` rule 1 | Claude-adapter only; the shared grammar still emits nothing the screen did not name. If upstream teaches the generic grammar a commit key, take theirs and drop the adapter's synthesis |
| The plan tool's input, kept whole | new `bridge/journal/todo.ts`, a `todo` arm on `TranscriptPart` in `bridge/journal/types.ts` + `web/src/lib/types.ts`, one branch each in `journal/claude.ts` / `codex.ts` + their result-swallow set | ~12 lines per adapter, around the `tool_use` / `function_call` branch. Keep upstream's parse and re-apply the plan branch **with** its swallow set, or the tool's acknowledgement comes back as an orphan result |
| The "done" push carries the reply's first line | new `bridge/reply-peek.ts`, `bridge/notifications.ts` (`ReplyPeek`, `HerdSummary.bodyLead`, a `done` branch in `makeNotifySink`), `bridge/index.ts` (its own journal registry + store for the peek) | Shaped exactly like the fork's `PromptPeek` branch beside it — if upstream restructures the sink, re-apply both together. **Every push must still show a notification** |
| Agent-authored status line | new `bridge/beacon/status-line.ts`, `bridge/status-lines.ts`, `cli/beacon.ts` (`cmdBeaconStatus`), `bridge/beacon/parse.ts` (`parseStatusLine`, in the ONE file the lint override names), `beacon/types.ts`, `beacon-io.ts`, `server.ts` (`withActivity`), `bridge/types.ts` + `web/src/lib/types.ts`, `agent-card.tsx`, `cli/program.ts` | Fork-only but for four one-liners. Keep it display-only: .adr/0024 permits it *because* nothing is armed, no identity is set and it has exactly one consumer |
| Anchored notes: store, prompt builder, sheets, pins | new `web/src/lib/notes.ts`, `web/src/hooks/use-notes.ts`, `web/src/components/note-badge.tsx`, `notes-sheet.tsx`; hunks in `diff-sheet.tsx` and `doc-panel.tsx` | Fork-only files, upstream has none — nothing to conflict on. The prompt's shape and the fence helper are the two things not to "simplify" |
| Note entry points in upstream's own files | `transcript-view.tsx` (one optional `onTurnLongPress` prop + one wrapper), `composer.tsx` (a `paneName` prop, a chip row, one notice, `sendWithNotes`), `agent-chat.tsx` (a `Drawer` arm, a header chip, a prune effect), `routes/history.tsx`, `hooks/use-hotkeys.ts` (`NOTES_EVENT` + the `n` case) | Keep upstream's structure and re-apply; each is a dozen lines. If upstream ever grows its own per-turn actions, take theirs and hang `TurnNoteHandle` off it |
| File viewer | new `bridge/file-view.ts`, `web/src/components/file-sheet.tsx`; `bridge/diff.ts` exports `resolveRepo`; one word in `PANE_ROUTE` + `isRead` + `crew/forward.ts` | Fork-only files. Re-apply `file` to upstream's regex, `isRead` and the forward grammar; keep the export |
| Artifacts: what an agent made, filed under the pane that made it | new `bridge/artifacts.ts` (+test), `cli/artifact.ts` (+test), `web/src/lib/artifacts.ts` (+test), `components/artifact-card.tsx`, `artifact-sheet.tsx`, `artifact-viewer.tsx`, `routes/artifacts.tsx`, `routes/artifact.tsx` (+tests), `test/artifacts.ts`; hunks in `bridge/server.ts` (routes + two body readers, `ArtifactStore` in `startServer` opts, one `subscribe` in `hubFor`), `bridge/index.ts` (one store), `bridge/events.ts` (an `artifacts` poke), `cli/program.ts` (the `artifact` verb), `cli/beacon.ts` (`readSessionFromEnv`'s `allowChild`), `web/src/lib/{api,nav,types,live-feed,notes,ack-manifest}.ts`, `hooks/use-polling.ts` (one claim line), `components/{transcript-view,pane-transcript,agent-chat,pane-actions-sheet,preview-panel}.tsx`, `routes/{home,overview}.tsx`, `router.tsx`, `test/handlers.ts`, seven locales, three pins (`solo-baseline`, `server.test` resolve count, `chrome` none) | Fork-only files carry the feature; every upstream hunk is a slot or one line. If upstream ships its own artifacts, keep `bridge/artifacts.ts`'s two-file layout and the CLI's direct write (they are what let any agent register without a device credential) and drop the web half for theirs |
| Hand off: a pane's conversation continued by another harness | new `bridge/handoff.ts` (+test), `web/src/lib/handoff.ts` (+test), `components/handoff-sheet.tsx` (+test); hunks in `bridge/server.ts` (`handoff` in `PANE_ROUTE`, one dispatch line, `handoffPane` after `launch`), `web/src/lib/{api,types,ack-manifest}.ts`, `components/{pane-actions-sheet,agent-chat}.tsx` (one row, one drawer arm), seven locales, two pins (`solo-baseline` route regex, `server.test` handoff cases) | `handoffPane` never touches `launch`: it hands it a one-row allowlist holding the derived line, so an upstream change to `launch` needs no edit here. If upstream ships a handoff of its own, keep the document shape (the artifact is what the next agent reads) and drop the sheet for theirs |
| Notification rules in a file: `notify.toml` as the sixth operator file | new `bridge/operator-notify.ts` (+test), `notify.toml.example`; hunks in `bridge/config.ts` (`notifyFile`), `bridge/notify-prefs.ts` (an optional reader, `refreshOperatorRules`, `operatorPanes` on the view), `bridge/index.ts` (reader + timer), `bridge/server.ts` (one refresh before the GET), `cli/doctor.ts` (one finding), `components/notify-prefs-control.tsx` (which rule applies and whose it is), `web/src/lib/types.ts`, seven locales, pins in `solo-baseline` (config keys) and `server.test` (`cfg()`) | The file speaks only where the phone said nothing, through the same `ruleFor` and the same row grammar (`coercePaneRule`) — if upstream grows a per-pane rule store, keep the file and point it at theirs |
| The app icon badge: outstanding alerts on the icon | upstream's since 1.25 (`web/src/lib/app-badge.ts`, the per-session store, and `sw.ts`); the fork keeps only the page-side correction in `routes/root.tsx` and `badge: 0` on a clear in `bridge/notifications.ts` | iOS gets no retraction, so the page must correct the count after a read; keep that effect if upstream reworks the badge again (`routes/root-badge.fork.test.tsx`) |
| Which model, at what effort: two facts off the agent's own log | new `bridge/session-facts.ts` (+test), `web/src/lib/model-label.ts` (+test); hunks in `bridge/journal/types.ts` (`SessionFacts`, optional `facts` on the adapter), `journal/claude.ts` + `journal/codex.ts` (one pure reader each, one line in the factory), `journal/files.ts` (`tail`), `bridge/server.ts` (one store, four lines in `withActivity`), `bridge/types.ts` + `web/src/lib/types.ts` (`model`, `effort`), `components/agent-card.tsx` (`ModelLine`), `components/composer.tsx` (two props, one run on the band), `components/agent-chat.tsx` (two props), pins in both `solo-baseline` key lists | Display-only on the status line's terms: text, no branch, no sort. Hold-last-good in the store — a tail with no assistant row keeps the previous answer — so the chip never flickers while a tool result is being written. If upstream carries a model on the pane, drop `session-facts.ts` and point `model-label.ts` at their field |
| Preview panel | new `bridge/preview.ts`, `web/src/components/preview-panel.tsx`, `web/src/lib/doc-links.ts` preview arm; one `serveSessionRoute` route, `CREW_PROTOCOL.md` §9.1 | Fork-only. `PREVIEW_CSP` must stay `DOCUMENT_CSP` itself, never a copy; iframe `sandbox=""` never gains a token |
| Mirror chips + "what changed" | new `web/src/lib/line-chips.ts`, `web/src/hooks/use-pane-diff.ts`; `// FORK` hunks in `ansi-output.tsx`, header cluster + mounts in `agent-chat.tsx` | Keep upstream's render loop, re-apply the `trailingFor` slot and the chip memo. Chips stay ornaments — never wrap mirror characters in an `<a>` |
| Annotate-and-ask: shot + element probe | new `bridge/shot.ts`, `bridge/server.ts` (`PANE_ROUTE` + two dispatch lines + `shotPane`/`probePane`), `bridge/config.ts` (`shotCommand`, `shotHosts`), new `web/src/components/annotate-sheet.tsx`, new `web/src/lib/markup.ts`, `agent-chat.tsx` mount, `links.ts` (`lastLocalUrl`) | Fork-only files; only the `server.ts` route lines, the `agent-chat.tsx` mount and the `pane-actions-sheet.tsx` row can conflict. The CDP half lives outside the repo (`ai-live/tools/collie_shot`) |
| Draw on an attached image | `composer.tsx` (a chip + `ImageMarkupSheet` mount), `web/src/lib/markup.ts` | Keep upstream's composer, re-apply the chip — it hangs off the existing `uploadFile` success branch |
| Tonal-state rule (`--control-on` for state, `--primary` for the one action) | `pane-strip.tsx`, `ui/chip.tsx`, `theme-control.tsx`, `doc-panel.tsx`, `nav-tray.tsx` | One class string each — keep upstream's structure, re-apply |
| Skeletons | new `ui/skeleton.tsx`, `route-skeleton.tsx`; `router.tsx` fallbacks; `skin.css` FORK · SCREENS block | Fork-only files; only `router.tsx`'s `lazyRoute` signature can conflict |
| Directional route entrance | `routes/root.tsx` (`routeEnter`), `skin.css` **appended block** | Append-only by design — take both sides |
| No glide (upstream 1.13's shared-element move, ADR 0069) | `web/src/lib/glide.ts` — one `FORK_GLIDE_OFF` gate in `canGlide()` | The glide is built on `ScreenTransition`, which this fork deleted at 1.8.2 for `routeEnter`. Off at the gate, every upstream call site (`glideForward`/`glideBack`/`glideForwardWhenReady`) runs its plain `go()` and merges untouched; the engine's own unit tests still run it (vitest MODE is `test`). Upstream's `pane-glide` / `changes-glide` e2e specs will fail here by design. To take the glide, `routeEnter` must first learn `glideOwnsMove` |
| Maintainer-managed updates — `MAINTAINER_MANAGED_UPDATES` | `fork/update-policy.ts` owns `FORK_UPDATE_POLICY`; `web/src/lib/fork-shape.ts` keeps the Vite MODE gate; `cli/{doctor,update-check}.ts` classify the expected origin; `bridge/update-action.ts` refuses self-update starts beside the packaged gate | Release notes, complete preflight diagnostics and restart commands remain available. `components/maintainer-updates.test.tsx` pins the web gate; `cli/{doctor,update-check}.test.ts` and `bridge/update-action.test.ts` pin the CLI and production server policy, with the complete six-check macOS report. Upstream web unit tests run with the gate off (MODE `test`); upstream `web/e2e/update-screen.spec.ts` self-update actions are red by design on this deployment. Re-apply this gate at every update action; keep `assertOrigin()` intact. Changing the shared policy restores self-managed deployments |
| No dashboard footer (upstream 1.13.1's Panes / Focus / Changes bar, ADR 0066/0068) — **a standing shape** (operator, 2026-09-27) | `web/src/lib/dash-tabs.ts` — one `FORK_DASH_TABS_ON` gate, asked twice in `routes/home.tsx` (draw the `TabBar`; which view), plus the build stamp taking back the safe area and the toast losing the bar's lift | The dashboard is the Panes list alone; Changes is still reachable from a pane's menu (the diff row). The view is forced to `panes` as well as the bar hidden, so a device that stored `focus`/`changes` is not stranded. Upstream's `home.test.tsx` runs with the bar (MODE `test`); `routes/home-no-tabs.test.tsx` pins the fork's shape. Upstream's `dashboard-footer` e2e spec fails here by design. A release that adds a fourth tab or moves a feature INTO the bar gets this gate, not the bar |
| No pinned pills on the belt (upstream's Switch mark, 1.9, Changes pill, 1.13.1, and composer X, 1.14.0) — **a standing shape** (operator, 2026-09-27) | `web/src/lib/belt-pins.ts` — one `FORK_BELT_PINS_ON` gate, asked once in `components/actions-row.tsx` (`pinnedCount`) | With `pinned` false the pinned block, its scroll spacer and the fade that steps around it are absent. The belt stays the switcher's DRAG SURFACE (`handle.ref`): a pull up still opens it; only the tap target and its "another pane needs you" red dot are gone. Upstream's `actions-row.test.tsx` runs with the pills (MODE `test`); `components/actions-row-no-pins.test.tsx` pins the fork's shape. A release that adds a third pinned pill gets this gate too |
| No "+" on the dashboard's workspace headings (upstream 1.14.0, M40/03) — **a standing shape** (operator, 2026-09-27) | `web/src/lib/dash-tabs.ts` — `FORK_HEADING_NEW_TAB_ON`, asked in `routes/home.tsx` (no `newTab` passed); `components/agent-list.tsx` keeps `min-h-7` only when `newTab` is wired | The heading "+" opens a plain shell, and every tab here is opened from a launcher, which the tab strip's "+" hold already picks. Unwired, headings keep their old height; wired (tests), every heading reserves the 28px whatever its machine can do, which is upstream's rule. `routes/home-no-tabs.test.tsx` pins it |
| No bare shells in the dashboard list (operator, 2026-10-04) — **a standing shape** | `web/src/lib/dash-tabs.ts` — `FORK_DASH_SHELLS_ON`, asked once in `routes/home.tsx` (AgentList gets no `shellPanes`); SPACES (`SpaceOverview`) still receives and counts them | Pinned in `routes/home-no-tabs.test.tsx`; upstream's `home.test.tsx` runs with shells (MODE `test`). A workspace holding only shells has no dashboard heading; reach it from SPACES |
| No order toggle or needs-you switch on the dashboard summary line, and both counts spelled (upstream 1.17.0, ADR 0085) — **a standing shape** (operator, 2026-10-08) | `web/src/lib/dash-tabs.ts` — `FORK_DASH_SUMMARY_CONTROLS_ON`, asked in `routes/home.tsx` (no `order` / `onOrderChange` / `onNeedsYouOnlyChange`; `needsYouOnly` forced off) and `components/status-counts.tsx` (both counts spelled while there are two or fewer) | 1.17 migrates a stored Focus tab into the switch, ON; with the switch not drawn it must not filter, so it is forced off. The dashboard keeps place order even if the switcher chose Activity or Cache. Pinned in `routes/home-no-tabs.test.tsx` |
| The pane opens on the terminal, not upstream's Chat (upstream 1.17.0, ADR 0082) — **a standing shape** (operator, 2026-10-08) | `web/src/lib/pane-view.ts` — `FORK_CHAT_DEFAULT_ON` / `DEFAULT_PANE_VIEW`; `hooks/use-dash-prefs.ts` migrates a blob with `chatExperiment: false` to `paneView: "terminal"` once | The fork's own Transcript / Terminal switch over the mirror is the design. A device that chose Chat keeps it, and the ⋮ menu still switches. Pinned in `lib/pane-view.fork.test.ts`, `hooks/use-dash-prefs.test.ts` and `components/agent-chat.test.tsx` |
| The pane header is one tap target (upstream 1.17.0 split it: name → Pane settings, place → space) — **a standing shape** (operator, 2026-10-08) | `web/src/lib/fork-shape.ts` — `FORK_HEADER_NAME_TAP_ON`, asked in `components/agent-chat.tsx` (the name line's tap opens the space) | Pane settings stays on the ⋮ menu |
| The dashboard keeps its workspace chip strip (upstream 1.19.0 replaced it with a Workspace select and deleted it, d7a323c3) — **a standing shape** (operator, 2026-10-11: 「保留標籤列」) | `components/workspace-chips.tsx` (the 1.17.2 strip, lifted out whole) drawn by `components/agent-list.tsx` while `FORK_DASH_SELECT_ON` (`lib/dash-tabs.ts`) is off | The strip sits above the summary line as before; no select row. The cost is a fork-owned copy of code upstream deleted. Pinned in `routes/home-no-tabs.test.tsx` |
| No New page (upstream 1.19.0's `/new`) — **a standing shape** (operator, 2026-10-11: 「New 頁：不要」) | `lib/fork-shape.ts` `FORK_NEW_PAGE_ON`, asked in `routes/home.tsx` (SPACES folder button, "Start your first agent") and `components/agent-chat.tsx` ("New agent on a branch"); `space-overview.tsx` draws no folder button without a callback | Upstream also deleted the old new-space sheet, so this install creates no space from the phone; tabs still open from the tab strip's "+". The route stays, unreachable. Pinned in `routes/home-no-tabs.test.tsx` |
| No floating "+ New", no branch on the dashboard row or the pane header, no model tag in the pane's corner, no lost badge on the header mark (upstream 1.18–1.19) — **standing shapes** (2026-10-11) | `lib/dash-tabs.ts` `FORK_DASH_NEW_FAB_ON`; `lib/fork-shape.ts` `FORK_BRANCH_LABEL_ON`, `FORK_MODEL_TAG_ON`, `FORK_MARK_LOST_BADGE_ON` | The row stays one line per pane; the header's second line stays workspace + model (lib/model-label.ts); the fork's banner is not dismissable, so the badge would repeat it. Pinned in `routes/home-no-tabs.test.tsx`; the others run upstream's tests with the gate on |
| No Tasks pill, Screen pill or running-subagents mark on the belt, no theme picker, no Stable/Edge release line, no viewport line under the build stamp (upstream 1.20–1.23) — **standing shapes** (2026-10-22, 1.23 merge) | `lib/fork-shape.ts` `FORK_BELT_TASKS_ON`, `FORK_BELT_SCREEN_ON`, `FORK_THEMES_ON`, `FORK_VIEWPORT_STAMP_ON`; the subagents mark sits in the pinned block (`FORK_BELT_PINS_ON`); the release line hides under `MAINTAINER_MANAGED_UPDATES` (`routes/updates.tsx`, `update-card.tsx`) | The belt keeps Keys / Type / Quick / Agent. The fork's skin and typeface picker stay the look; with the picker off the light/dark card keeps its name "Theme" (`fork.theme.title`). Upstream's five Collie-theme-equals-index.css tests are `it.skip` in `themes/themes.test.ts` (the fork's index.css is the redesign). The bridge still serves task lists and release lines |
| No Report a problem, no two-finger or Joystick pane navigation, no model-tag dots or cost (upstream 1.24–1.25) — **standing shapes** (2026-11-02, 1.25 merge); the large-screen layout is ON by the operator's choice | `lib/fork-shape.ts` `FORK_REPORT_ON`, `FORK_PANE_NAV_ON`, `FORK_MODEL_TAG_ON`, `FORK_WIDE_LAYOUT_ON` (true); Zoom's door in `components/pane-actions-sheet.tsx` | Pinned by `*.fork.test.tsx` beside each component (`composer-report`, `unread-dialog-block`, `strip-column`, `actions-row-zoom`, `agent-chat.fork-gates`, `pane-actions-sheet.fork-doors`, `wide-layout`, `settings-sections`, `root-report`, `detail-zoom`) |
| No new default look, no Settings Zoom pill row, no worktree second line or header repo name, no Jobs mark, no Updates-first Settings or gear dot (upstream 1.26–1.27) — **standing shapes** (2026-11-08, 1.27 merge); one notification per agent is ON and keeps the `notify.toml` mute | `lib/fork-shape.ts` `FORK_NEW_LOOK_ON` (read by `lib/tab-look.ts`, `lib/composer-layout.ts`; literals in `index.css`, `theme-init.js`, `design.ts`), `FORK_ZOOM_PILL_CHOICE_ON`; `FORK_BRANCH_LABEL_ON`, `FORK_BELT_PINS_ON`, `MAINTAINER_MANAGED_UPDATES` | Pinned by `lib/new-look.fork.test.tsx`, `routes/settings-1-27.fork.test.tsx`, `components/space-overview-worktree.fork.test.tsx`, `components/agent-chat.fork-1-27.test.tsx`, `components/actions-row-jobs.fork.test.tsx`, `bridge/notifications.test.ts` (FORK mute) |
| Framed bridge pages load with the pairing token (fork fix, 2026-10-22) | `components/authed-frame.tsx` — artifact viewer, doc panel and preview panel frame `srcdoc` read with the token, still `sandbox=""` | Since 1.18 a frame's own `/api` request is refused ("device not paired"). Any new fork frame or `<img>` of an `/api` path must go through this or `lib/authed-url.ts`. Pinned in `components/authed-frame.test.tsx` |
| Keys pad | `nav-tray.tsx` (grid + keycaps), `composer.tsx` `ComposerDock` one class | Keep upstream's pad geometry, re-apply the grid spans and `KEYCAP` |
| Empty / error states | new `components/empty-state.tsx`; `agent-list.tsx`, `routes/overview.tsx`, `routes/root.tsx` `RootError` | Fork-only file; the mounts are a few lines each |
| Agent tile | `agent-icon.tsx` fallback branch | Keep upstream's brand table, re-apply the svg monogram |
| i18n overrides and the fork's own strings | new `lib/i18n/fork-overrides.ts` (value overrides) and `lib/i18n/fork-messages.ts` (the fork's own `fork.*` keys, en + zh-TW, spread into every dictionary as it enters the runtime); five small hunks in `lib/i18n/index.ts` (the overlay applied twice, `MessageKey` widened by `ForkMessageKey`, the runtime dictionary type) | **Never edit a dictionary value, and never add a fork key to the seven dictionaries** — add to the layer instead, under a `fork.` prefix: the layer is spread over upstream's dictionary, so an unprefixed key could silently replace an upstream string. Every fork string goes through the same `t()`, so it changes language in step with upstream's lazy bundle. `lib/i18n/fork-messages.test.ts` pins the prefix, the zh-TW table's completeness and its slots |
| Cinema mode | `hooks/use-sheet-pull.ts` (`onPullUp`), new `cinema-capsule.tsx`, five small hunks in `agent-chat.tsx` | Keep upstream's screen, re-apply `cinema` state, the two gates and the capsule mount |
| Grouped pane menu (survey C1, 2026-10-03) | `pane-actions-sheet.tsx`: `ReadTiles` (History, Find, Copy output, What changed as a 2×2), `MenuGroup` (View, Output, Manage), `MoreRows` behind `moreOpen`, reset on every opening; `agent-chat.tsx` passes the read callbacks | When upstream adds a row to its pane sheet, decide by hand which group it joins; the sheet's render block follows the fork's. Close stays last and two taps; the dashboard row's and pane pill's holds pass no read rows and stay short. `pane-actions-sheet.groups.test.tsx` pins it |
| Seam readiness (survey C1, round 5) | new `bridge/command-paths.ts`: `commandRunnable()` resolves the program (`argv[0]`) on the bridge's own PATH — `Bun.which` over `process.env.PATH` as it is now, the env the shot runner hands its child, never `findTool`'s fallback directories — and stats every absolute path among the arguments; nothing is spawned. `bridge/shot.ts` `shotCapability()`, `bridge/docs.ts` `agentryPresent()`, and the two lines of `bridge/server.ts`'s config body that call them | Fork-only; re-apply the two config lines. A configured seam whose program is not on the bridge's PATH, or whose files are gone, is not advertised, so its row is not drawn. `bridge/shot.test.ts` drives a setting through `parseShotCommand` → `shotCapability` → `bridgeConfigBody`; `bridge/command-paths.test.ts` pins the PATH lookup |
| Hit areas (survey C4, and Quick's rows in round 5) | new `ui/hit-area.tsx`; a `<HitArea …/>` at each call site (`view-toggle.tsx`, `diff-sheet.tsx`, `file-sheet.tsx`, `artifact-viewer.tsx`) with the rows' `py-1.5 gap-2`; the fold chevron's margins in `agent-chat.tsx`; Quick's model row, its models and the folded "others" drawn `h-11` | Measured by `web/e2e/hit-areas.spec.ts` (`elementFromPoint` at phone and desktop sizes), never by a class name. Re-run it after taking an upstream change to any of these rows |
| Workspace Changes door (survey C2) | `diff-sheet.tsx` (`onWorkspaceChanges`, the repo · branch line under the title, the short Back face), one callback in `agent-chat.tsx` (`changesPath(paneId, scope)`) | Fork-only. It is the ONE production door to upstream's Changes view while the belt pill and the dashboard footer stay gated off; `diff-workspace-changes.spec.ts` walks it |
| Codex model row in Quick (survey C3) | new `components/codex-model-group.tsx`, one mount in `quick-actions.tsx` (after the operator's groups), `CodexFactsContext.Provider` in `agent-chat.tsx` | Fork-only. The row names the snapshot's `model`/`effort` and folds the catalog; `quick-actions.test.tsx` and `agent-chat.codex-quick.test.tsx` pin it |

Three things to know when operating it. **`/api/boot` is a bundle, so its snapshot tag rides in the
body (`snapshotEtag`), not in an HTTP `ETag`** — a validator names one document and this answers
four. **`caller.resolve()` is counted eighteen times** in `bridge/server.test.ts` (1.13.1: upstream's eleven, plus
`/api/dirs`, `/api/preview/file` and the five artifact arms); `shot`, `probe` and `file` are pane-family actions and share the pane block's
one resolve. And **the annotate half outside the repo** — the CDP screenshot/probe command — lives
in `~/git/agentry/runtime/tools/collie_shot/` (it moved out of the retired `ai-live`) and is named by
`COLLIE_SHOT_COMMAND` in `~/.config/collie/.env`; unset means no route, no capability and no button,
exactly like `COLLIE_QUOTA_COMMAND`. Set but unable to start — its program not on the bridge's PATH,
or a file it names gone — means the route stays but `/api/config` does not advertise it, so the
pane menu draws no row (`bridge/command-paths.ts`).

## The dashboard row's standing shape (2026-09-16)

**One line per pane, and that line is never the harness's own name.** This is a standing decision,
not a one-off patch: an upstream release that reintroduces a second line, or that puts `claude` back
on line 1, gets re-grafted onto this shape rather than accepted as it arrives.

Three rules, all in `web/src/components/agent-card.tsx`, each with a pinned test in
`agent-card.test.tsx` so a merge cannot hand them back quietly:

| Rule | Why |
| --- | --- |
| The model and effort never appear on the row | The agent's ICON already answers "which agent". Model and effort live on the pane's own header (`data-slot="header-model"`). |
| Line 2 is withheld when it merely names the agent | Every pane here is opened from `launchers.toml`, so its tab is called `claude` / `codex` / `agy`. A tab with a name of its own (`develop`) is an address and stays. |
| When line 1 IS the harness's name and a live title exists, the TITLE moves up and line 2 goes away | Otherwise line 1 says in words what the tile says in a picture, and the one thing that tells two rows apart sits in grey underneath. |

Only the title is promoted. In a tab-scoped list line 2 carries the pane's PATH, which is an
address and belongs underneath — `withheldTail === liveTitle` is that distinction.

What this fork is defending against specifically: upstream 1.10.0 added "a named one-pane tab names
its pane, and Claude's own title moves to the dashboard row's second line". On an install where
every tab is named after its launcher, that rule produces exactly the row this section forbids.

## The first-run screen's standing shape (2026-09-20)

**The first-run screen never opens by itself.** The Settings row ("show the first screen again") is
the only door in; nothing else — not a fresh device, not cleared storage, not a `TOUR_VERSION` bump
— may raise it. This is a standing decision, not a one-off patch.

Why a fork needs a different rule from upstream's: upstream shows the screen once per device per
version, which is right for an app people install and then leave alone. This checkout **is** the
service, and a merge here is a deployment — so upstream's bump rule turns every sync into "the
first-run screen greets the operator over a dashboard they have run for months". The operator's
words on 2026-09-20 were *"why does opening the app always give me a Collie 'show dashboard' asking
screen — pull it out"*.

The mechanism is one sentinel in `web/src/lib/tour.ts`: `resetTour()` writes `TOUR_REQUESTED` (-1)
instead of `0`, and `shouldShowTour` answers true for that value alone. "Never seen" (`0`) and "the
operator asked" stop being the same case, which is the only thing upstream's single zero could not
express. `markTourSeen()` still stamps `TOUR_VERSION`, so the stored number still says which screen
this device last read — it just no longer decides whether the screen appears.

Seven pinned tests, so a merge cannot hand the behaviour back quietly: four in `lib/tour.test.ts` (a
fresh device stays shut, a bump stays shut in both directions, the sentinel and nothing else opens
it, a v1 device is not ambushed), two in `routes/root.test.tsx` (never-seen and version-bumped
devices both render no dialog) and one in `routes/settings.test.tsx` (the row is absent).
`e2e/fixtures/api.ts`'s `tour: "fresh"` now seeds the sentinel rather than leaving the origin
untouched — an untouched origin is silent by design.

**And the door itself is gone.** Asked a second time, so `TourControl` — upstream's "Show the first
screen again" row, the only caller of `resetTour()` — no longer renders in `routes/settings.tsx`.
Both components stay in the tree: `TourHost` is still mounted at the data root because it is what
reports `"closed"` to the push handshake, and without that report `usePushSetup` never runs. Putting
the screen back is one line in Settings.

## One box that types and edits, on a physical keyboard (2026-09-20)

**When the composer box is EMPTY your keys go to the pane; when it has text you are writing a
message, and Enter sends it.** That is the whole rule, on a `(pointer: fine)` device. A phone with
a Bluetooth keyboard reads coarse and keeps the phone's composer unchanged — the rule exists for a
keyboard you can reach without thinking, not for a keyboard that exists.

What it buys, and why the obvious implementations are wrong, is worth keeping because three of them
shipped and were reverted in two days.

The ask (2026-09-19) was *"when I open the PWA on a computer I don't think I need Keys … every time
I want to select something I have to press Keys to get the arrow keys"*. The obvious reading is
"arm the existing Type mode for them". That mode STREAMS every keystroke to the harness's `❯` line,
so the message you are composing does not live in the composer at all — and `stripChrome` peels
that line off the mirror, which is why it then has to be re-surfaced as the "Draft in terminal /
Take over" strip. Each attempt to hide that consequence produced the next one:

| Attempt | What it did | Why it went |
| --- | --- | --- |
| Arm the mode on mount | The pill sat lit, the armed strip offered Stop, Send became stop-typing | *"Not that you take the lazy route and pre-press Type for me"* |
| Withdraw the pill/strip/stop-glyph | Right about the furniture; the streaming stayed | The staging strip stayed with it |
| Suppress the strip in that mode | The `❯` line is your own output, so the offer is nonsense | That strip is the ONLY place those characters are drawn — typing went into a void, and 中文 made a whole word vanish on the commit Enter |
| Echo the line instead of offering it | Worked | Operator judged the sequence worse than the start; reverted |

The rule above needs none of it, because there is no mode. The box is the ordinary draft box on
every device — a transcript inserts at the caret, an upload appends its path, the text is yours to
edit until you send it — and **voice and attachments therefore work unconditionally**, which they
did not while streaming was armed on arrival (`micShown` is `stt !== null && !direct.active`, and
the attach button is disabled on the same condition). All a physical keyboard adds is that an empty
box has nothing to edit, so the keys that answer a picker can only have been meant for the pane.

Three edges, in `onDraftKeyDown` (`components/composer.tsx`):

| Case | Where the key goes |
| --- | --- |
| `Ctrl` + a printable key, any time | The pane, where the keyboard has a separate Cmd (`applePlatform()`). It is never text editing there, and `Ctrl+C` must not be the one chord you stop and think about. |
| `Shift+Enter` over an empty box | Here — it is how a multi-line message starts. `Shift+Tab` is NOT excluded: that is Claude Code's mode cycle and has no local meaning. |
| A printable character over an empty box | Here. It starts a draft, which is the point; the Keys dock still covers a harness prompt that wants a bare letter. |

The IME guard runs before all of it (`lib/ime.ts`). That matters more than it did when only Enter
was at stake: Up and Down move through a candidate list, and without the guard the empty-box
pass-through would send them to the pane AND swallow them here.

The `Type` toggle, its armed strip and its stop-glyph are withdrawn on a fine pointer
(`terminalNative`): that mode's whole job on a desktop was the pass-through above, and leaving a
pill for it invites the operator back into the streaming behaviour this rule exists to avoid. The
phone keeps all three, unchanged, because a thumb has no arrow keys.

### The one exception: a slash command is mirrored into the pane

*"When I type `/collie` it doesn't show the command the way a terminal would … if it starts with
`/` just mirror the input into herdr, so it feels like a terminal and I can use the arrow keys and
Enter to pick quickly. Plain typing stays the chat box it is now."*

This is the one case a local draft cannot serve, and the reason is the harness rather than us: the
completion list is **Claude's**, drawn by Claude, filtered by what Claude's own input box holds. A
`/` typed into a box on this device is invisible to it, so no popup ever appears — while Collie
already knows how to render that popup as a first-class list when it does
(`lib/harness/claude/index.ts`, `kind: "autocomplete"`). Mirroring the keystrokes is what puts it
on screen; the arrows and Enter that pick from it are the empty-box rule above, unchanged.

- **Entered** on the `/` itself, over an EMPTY box, so the harness sees the command from its first
  character. `activateSilentlyWith("/")` arms and seeds through the mode's OWN ordered sender — two
  senders are two connections, and `send_keys` only guarantees order inside one array, so a `/`
  racing the `c` after it can arrive as `c/`.
- **Left** when the harness's line stops being a slash draft: submitted, cleared, or backspaced
  away. Read off the mirror rather than inferred from our keystrokes, because picking from the
  popup rewrites that line in ways we did not type. `sawSlashLine` guards the way in — the line is
  still empty for up to one poll after arming.
- **Shown** as an echo (`TerminalDraftPreview`'s `echo`): the prompt glyph and the words, no title,
  no Take over, no stability latch. `stripChrome` peels the harness's box off the mirror, so this
  is the only place the command being typed is drawn; hiding it was tried on 2026-09-20 and made
  typing feel like a void. The take-over OFFER is suppressed while mirroring for the same reason it
  is wrong there — the line is your own keystrokes, and Take over would disarm the mirror and hand
  you a copy of what the harness already has. The latch itself is left running, so leaving the
  mirror mid-command still strands the line honestly.
- A `/` **inside existing text** is just a slash, and a phone types a plain `/` — the mirror is
  fine-pointer only.

Pinned in `components/composer.test.tsx`'s fine-pointer suite and one case in
`composer-stt.test.tsx` — including the two the operator named (the microphone and the attach
button), which a rule-only test would pass without.

## Taking upstream's changes

The procedure below is automated by the **`collie-upstream-sync` skill**, which lives in this repo
at [`.claude/skills/collie-upstream-sync/`](./.claude/skills/collie-upstream-sync/) and is symlinked
into `~/.claude/skills/` and `~/.agents/skills/`, so any session — usually one in `ai-live` — can
invoke it. It surveys the gap, reports what the new release adds, compares each fork patch against
any upstream fix of the same bug, and asks before merging. Its survey step runs standalone:

```bash
python3 ~/git/collie/.claude/skills/collie-upstream-sync/scripts/survey.py
```

It lives here rather than in the shared skills repo because it describes *this fork* — its patches,
its deployment, its verification. A procedure kept somewhere else is one that drifts from the thing
it operates on. Doing it by hand instead:

```bash
cd ~/git/collie
git fetch upstream --tags
git tag --list 'v*' | sort -V | tail -3   # what upstream has released
git merge v1.6.0                          # the RELEASE you decided to take, not upstream/main
bash scripts/collie-ctl.sh build          # THIS checkout is the running service
./bin/collie restart
git push origin main
```

Merge the **tag**, the way [`docs/upgrading.md` → *You run a fork*](./docs/upgrading.md) says to.
`upstream/main` is wherever upstream's development happens to sit today, which may be mid-release
work nobody has shipped; a `v*` tag is a version someone decided was finished.

**`v1.6.0` was taken by rebase, once, and that was a one-off.** So `git log` shows this fork's 18
patches in a straight line on top of that tag with no merge commit for `v1.5.6` or `v1.6.0` — the
linear stretch is history, not a change of procedure. Merge is still the way, for the reason the
next release makes obvious: a rebase replays every fork patch individually, so one contested file
can be resolved several times over (`v1.6.0` cost eight rounds), and it rewrites commits that are
already pushed, which means a force push every time. Neither is worth paying on a schedule.

**The rebuild is not optional.** launchd runs `bin/collie _exec-bridge` out of this directory, and
both `bin/` and `web/dist/` are build output that git does not carry. Merge without rebuilding and
`git log` reports the new version while the service keeps serving the old one — the failure mode is
that everything looks correct.

Verify with `./bin/collie version` (reports the built bundle's stamp, not the checkout's) and by
checking that the shipped service worker still carries this fork's patch:

```bash
curl -s http://127.0.0.1:4318/sw.js | grep -c push.apple.com   # expect 1
```

## Do not run `collie update`

It refuses this checkout, and the refusal is correct. `assertOrigin()` in
[`cli/update.ts`](./cli/update.ts) compares `origin` against the configured update repo
(`AltanS/collie`) **before any fetch or checkout**, and this fork's origin does not match. The guard
exists because the git update path force-checks-out onto release tags: pointed at a fork, it would
discard local commits. `git merge upstream/main` above is the supported way, and the only one.

`COLLIE_UPDATE_REPO` can retarget the guard, and upstream says to set it "if your fork releases its
own tags". This one does not, so leave it unset — pointed here it would find no releases at all.

The shared maintainer policy makes the expected `simcoehsieh/collie` origin observing
`AltanS/collie` informational in both `collie doctor`'s `update-source` finding and the update
preflight's `upstream` check. The phone shows upstream releases and their notes, plus all six
preflight checks (doctor, disk, bun, tree, upstream, service). Unknown origins, failed tag listings
and real updater failures still show their reasons. `POST /api/update` refuses a self-update even
with a green preflight; `assertOrigin()` stays unchanged. After a maintainer merge or package swap,
the restart notice still offers the host's restart command.

## Merge hygiene

- **Upstream's `CHANGELOG.md` is never edited here.** Fork entries go in
  [`CHANGELOG.fork.md`](./CHANGELOG.fork.md), which upstream does not have, so it cannot conflict.
  Editing upstream's file instead would guarantee a conflict on every release, and a conflict that
  recurs is one that eventually gets resolved with `-X ours`.
- **`git status` is the pre-merge check**, which is why the build's temp artefact is ignored rather
  than tolerated: a tree that is always slightly dirty teaches you to skip looking at it.
- Config lives outside the checkout, so no merge can touch it. Nothing here needs a local `.env`.

## Running the bridge tests takes the live service down with them

`bun test ./bridge` and the live bridge cannot both have the herdr socket. Measured 2026-09-06: with
the suite running, every session-scoped route — `/api/config`, `/api/launchers`, `/api/dirs`, the
pane family — hangs until Bun's 10s idle timeout, while `/api/snapshot` and `/api/health` (which
never call `caller.resolve()`) stay fast. The bridge does not recover on its own.

**Run them with the herdr environment scrubbed, and they leave the live service alone** (measured
2026-09-24: the full `./bridge` suite ran for 25 minutes and the live `/api/config` answered 200 in
under 1.3 s throughout):

```bash
env -u HERDR_SESSION -u HERDR_PANE_ID -u HERDR_TAB_ID -u HERDR_WORKSPACE_ID -u HERDR_ENV -u HERDR_BIN_PATH \
  HERDR_SOCKET_PATH=/private/tmp/collie-test-no-such-herdr.sock bun test ./bridge ./cli
```

A shell opened inside a herdr pane carries that pane's `HERDR_SOCKET_PATH` — on this machine the
`listeners` session, which is every listener and the scheduler, not just Collie. Without the scrub, a
test run dials it. Without the scrub, too, the old rule stands: **`./bin/collie restart` after the
run**, and never while the phone is in use.

Three failures are the tree's own and not a merge's, identical on the fork before 1.12.1 was taken:
the TLS one below, `resolveBlobPath > resolves candidate contained in sibling blobs directory`
(`bridge/journal/pi.test.ts`), and `collie --version` / `-V` printing the same as `collie version`
(`cli/`). The fourth that 1.13.1 brought, `repoOfFolder` under macOS's `/var` → `/private/var`
symlink, upstream fixed in 1.15.3. Under a loaded machine `filePairingIo > a revocation written by
another process` can time out; it passes on its own. `bridge/pack/harness.test.ts` is the worst of them — several minutes on its own — and it also
carries one failure that is NOT yours: "an unpinned client certificate is refused before any handler
runs" fails identically on an unmodified tree.

The web suite (`cd web && bun run vitest run`) touches nothing and is safe to run at any time.


## Desktop home (2026-12-02)

On the expanded Dashboard, `routes/home.tsx` places the session list beside the workspace navigator and usage meters. The route keeps the same controls and per-device preferences at every width. The desktop groups and rows in `components/wide-dashboard.tsx` follow the width of the session list. The empty home, Files, Crew and the phone use their own layouts. The browser fixture in `e2e/dashboard-workbench.spec.ts` exercises the fork's production dashboard.

## Codex transcripts on Herdr Core (2026-12-02)

For Codex 0.172 on this machine, the last configured item on both native TUI surfaces identifies the current conversation. The desktop title includes a shortened UUID. The status line includes the full UUID. Add the following fields under the existing `[tui]` section of the host's Codex configuration to retain its standard title and status items.

```toml
[tui]
terminal_title = ["activity", "thread-name", "project-name", "thread-id"]
status_line = ["model-with-reasoning", "current-dir", "thread-name", "thread-id"]
```

A new Codex TUI reads the settings at startup. The bridge checks the foreground program, both native surfaces and the matching journal under its configured Codex roots. A missing or clipped identifier leaves the terminal visible. An operator can also register an independently identified, already-running conversation with the process and title checks in `bridge/mux/herdr-core/codex-binding.ts`.

## Mobile library and read lifecycle (2026-09-13)

The next frontend pass keeps the bridge and multiplexer running. `web/src/lib/artifacts.ts` retains
one reader count per scope and one fallback timer for the app: only mounted, visible, online,
unlocked readers refetch. A poke invalidates every known scope but fetches only active ones; a poke
received during a fetch is drained once afterwards. The 30-second fallback and foreground/online
catch-up recover missed events. `routes/artifacts.tsx` keeps filters/search/revealed count in a
bounded, per-scope memory map, renders 40 cards initially, and searches the complete list before
windowing. `hooks/use-pane-transcript.ts` cancels older-page reads on address changes and unmount.
The seven locale dictionaries and new `e2e/artifacts.spec.ts` cover the library surface.

For a frontend-only update while the operator is away, build and test in a separate worktree using
`bun run build`. Back up live `web/dist`, copy new hashed assets first while retaining old assets
(open tabs may still lazy-load them), then atomically replace each nonhashed file, with `index.html`,
`build-info.json` and `sw.js` last. Publish the tested bytes. Do not run the broad bridge suite or
restart bridge/herdr for this path. Verify the bridge PID, snapshot health, published build id and
old/new assets afterwards. A future ordinary full build may discard the retained old assets.

## Handoff and screenshot usability follow-up (2026-09-13)

`bridge/handoff-models.ts` reads Codex's non-secret `models_cache.json` (bounded to 2 MiB,
cached for 10 seconds). `/api/launchers` and boot expose optional `handoffModels`; older clients
ignore it and a missing catalog leaves launcher defaults available. Handoff accepts an optional
validated model/effort pair only for a bare Codex launcher; profiles and launcher flags remain
authoritative. No Codex global configuration is changed. Tests use fake muxes and temporary stores.

Empty panes retain the Artifacts menu and its All artifacts link. Registration also recognizes
`CODEX_THREAD_ID`; assignment still requires an exact session match from the multiplexer. A pane
with missing session metadata is never matched by newest log or working directory.

Screenshot setup explains the complete workflow, labels screen sizes and preserves the entered
address while terminal output changes. `links.ts` excludes API/health/JSON endpoints only from
automatic suggestions; it does not change the screenshot route's host policy. The browser tests
in `e2e/handoff-screenshot.spec.ts` cover all three surfaces on phone and tablet with fixture APIs.

## A member's done push says what the agent said (2026-12-02)

After the 2026-11-30 move to herdr-core, every pane belongs to the member `herdr.collie-hc`, so every
push is the lead's `PeerNotifier` speaking for a member. That sink had no reply peek, and the phone got
"claude is done / host · Space › Tab" with nothing else. `PeerNotifierDeps.replyPeek` (bridge/crew/notify.ts)
now reads the member's `pane/<id>/history` through `CrewLead.forward` (bridge/index.ts) and
`memberReplyLine` (bridge/reply-peek.ts) checks the body before using it. `firstProseLine` skips Markdown
table rows on its first pass. Pinned in `bridge/crew/notify.test.ts` and `bridge/reply-peek.test.ts`.

Same day, Simcoe's pick: a `done` push with a line shows ONLY that line, as the title, with an empty
body (`FORK_PUSH_LINE_AS_TITLE_ON`), and no push names the machine in its body
(`FORK_PUSH_HOST_PREFIX_ON = false`; `host` still rides the payload). An empty title is not an option:
iOS writes "Meow" there. Pinned in `bridge/notifications.test.ts` and `bridge/crew/notify.test.ts`.

Later the same day ("為什麼只有一行", then "不要有 ... 應該量好長度讓回覆精簡取重點"): the push is
MEASURED, never cut. `splitHeadline` (bridge/reply-peek.ts) counts display columns (CJK = 2): the title
is the reply's first sentence, or as many of its clauses as fit `TITLE_COLUMNS` (28); the body is the
rest of the FIRST paragraph, whole sentences only, within `BODY_COLUMNS` (140) — a sentence that does
not fit is left out. Both budgets come from a photo of the lock screen (title ~30 columns beside the
time, body 4 lines of ~38). `proseExcerpt` keeps paragraphs and drops tables, fences and lead-in lines
ending in a colon. No "…" anywhere.

The Yes/No buttons on a member's `blocked` push were lost the same way (2026-12-02):
`PeerNotifierDeps.peek` now reads the member's screen through `CrewLead.forward` on `pane/<id>?lines=60`
and runs `peekBinaryPrompt` on it. The tap needs nothing new: the worker's keys already carry `host`,
and the member's prompt binding refuses a dialog that changed. Pinned in `bridge/crew/notify.test.ts`.

## No machine name on a dashboard row (2026-12-02)

Since 2026-11-30 every pane this install shows lives on the herdr-core member, so every dashboard row
ended in the same `⊟ peiyudemac-mini…`. The operator asked for it gone. `FORK_ROW_HOST_ON` in
`lib/fork-shape.ts` is off here; `agent-card.tsx` then passes `hostInHeading` to `PaneMeta`, which drops
the host chip and keeps the cache reading. The action sheets and the composer still name the machine,
because those are the places a write needs its target. Pinned by `agent-card.fork-row-host.test.tsx`.

## No machine name in a pane header (2026-12-16)

The same `⊟ peiyudemac-mini…` then sat beside every pane's name in the phone header and in the large
screen's title. The operator asked for it gone there too. `FORK_HEADER_HOST_ON` in `lib/fork-shape.ts` is
off here; `agent-chat.tsx` passes `hostInHeading` to `PaneMeta` (the cache reading stays), and
`wide-layout.tsx` gives `SpaceTitle` no machine. The action sheets and the composer keep their target.
Pinned by `agent-chat.fork-header-host.test.tsx`.

## A push needs a live Access binding (2026-12-03)

Meow's access review (Alfred `meow:access-review:2026-12-01`) found three old subscriptions with no
Access expiry: two with no device label, one on an old pairing label. They kept getting reply
previews after the browser left Access. `/api/subscribe` now stores the verified Access account and
token `exp` on every row (`StoredSubscription.accessUser` / `accessExpiresAt`), whatever label the
device has. `Push.deliver` is the one place every send path ends (render, held render sent late,
clear, burst, machine, update, `collie push test`), and it asks `accessWithholdReason` (bridge/push.ts)
at send time: with `COLLIE_ACCESS_TEAM` or `COLLIE_ACCESS_AUD` set, a row with no binding, an ended
session or an account off `COLLIE_DEVICE_ALLOWLIST` gets nothing, not a blank push (every push must
show a notification on iOS). The row stays on file; `usePushSetup` re-registers on every app open, which
binds it again. The device check (`setDeviceCheck`) is back to a label-only question: an Access label
is gone when its email leaves the allowlist or the switch is off. Pinned in
`bridge/push-access-binding.test.ts`.

## No "Add a pane" column on the wide strip (2026-12-15)

The large-screen layout ends its strip of pane columns with a dashed "Add a pane" column, so a sideways
scroll past the last pane opened a column of empty space. The operator opens panes from the sidebar and
asked for it gone. `FORK_WIDE_ADD_COLUMN_ON` in `lib/fork-shape.ts` is off here: `wide-layout.tsx` draws
no add column and `stripGeometry` measures no add width, so the scroll range, snaps and position line end
at the last pane. Pinned by `lib/wide-layout.fork-add-column.test.ts`.
