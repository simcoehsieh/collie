import type { ComponentProps } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { markLive, resetLiveness } from "@/lib/liveness";
import { queuedForPane, __resetSendQueue } from "@/lib/send-queue";
import { clearStatus } from "@/lib/status";
import { server } from "@/test/setup";
import { Composer } from "./composer";

// FORK: upstream 1.33.3 submits a text the agent's box already holds instead of typing it again. The
// fork's queue resends a text the front door refused, as a plain send. The two must not meet: a queued
// copy of a submit that may have landed would type the same words a second time.

beforeAll(() => {
  if (!Element.prototype.scrollTo) Element.prototype.scrollTo = () => {};
});
beforeEach(() => {
  clearStatus();
  __resetSendQueue();
  resetLiveness();
  markLive("w1:p1");
});
afterEach(() => cleanup());

const DRAFT_PRESENT = {
  receipt: { outcome: "refused", reason: "draft_present", keys: [] },
  offers: ["append", "replace", "cancel"],
  rowsHash: "h1",
  draftText: "same words",
};

function renderComposer(): void {
  const props: ComponentProps<typeof Composer> = {
    paneId: "w1:p1",
    agent: "claude",
    isShell: false,
    gone: false,
    readOnly: false,
    surface: { revision: 1, turn: "idle", modal: "none", composer: "empty" },
    text: "pane output",
    terminalDraft: null,
    rawTerminalDraft: null,
    prefs: { wrap: true, fontSize: 11, draftFontSize: 14, chatFontSize: 14, fontFamily: "system", rawTerminal: false, tapToFocus: true, expandClippedReply: true, stretchText: false, controlsOpen: true, paneView: {} },
    display: { open: false, onToggle: vi.fn() },
    onSent: vi.fn(),
  };
  const router = createMemoryRouter([{ path: "/", element: <Composer {...props} /> }]);
  render(<RouterProvider router={router} />);
}

/** Answers each send in turn: a body, or the HTTP status of a failure. Returns the modes posted. */
function bridge(answers: (object | number)[]): string[] {
  const modes: string[] = [];
  server.use(
    http.post(/\/api\/send$/, async ({ request }) => {
      // SAFETY: the composer under test is the only poster, and every SendRequestBody carries a mode.
      modes.push(((await request.json()) as { mode: string }).mode);
      const next = answers.shift() ?? 500;
      return typeof next === "number" ? new HttpResponse("no", { status: next }) : HttpResponse.json(next);
    }),
  );
  return modes;
}

describe("a submit of the box's own draft never enters the fork's send queue", () => {
  it("a plain send the front door refused is queued: the control", async () => {
    const user = userEvent.setup();
    bridge([401]);
    renderComposer();
    await user.type(screen.getByPlaceholderText(/type a reply/i), "same words");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(queuedForPane(undefined, "w1:p1")).toHaveLength(1));
  });

  it("the submit refused at the front door keeps the text in the box, and the queue stays empty", async () => {
    const user = userEvent.setup();
    const modes = bridge([DRAFT_PRESENT, 401]);
    renderComposer();
    await user.type(screen.getByPlaceholderText(/type a reply/i), "same words");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(modes).toEqual(["send", "submit"]));
    await waitFor(() => expect(screen.getByPlaceholderText(/type a reply/i)).toHaveValue("same words"));
    expect(queuedForPane(undefined, "w1:p1")).toHaveLength(0);
  });

  it("the repeat of a submit whose answer was lost is not queued either", async () => {
    const user = userEvent.setup();
    const modes = bridge([DRAFT_PRESENT, 500, 401]);
    renderComposer();
    await user.type(screen.getByPlaceholderText(/type a reply/i), "same words");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(modes).toHaveLength(2));
    await waitFor(() => expect(screen.getByPlaceholderText(/type a reply/i)).toHaveValue("same words"));
    await user.click(await screen.findByRole("button", { name: /^Send/ }));
    await waitFor(() => expect(modes).toEqual(["send", "submit", "submit"]));
    await waitFor(() => expect(screen.getByPlaceholderText(/type a reply/i)).toHaveValue("same words"));
    expect(queuedForPane(undefined, "w1:p1")).toHaveLength(0);
  });
});
