import { expect, test } from "@playwright/test";

import { en } from "@/lib/i18n/messages/en";
import type { PaneChatResponse } from "@/lib/types";
import { FIXTURE_CHAT_GEN, FIXTURE_SEQ_BASE, fixtureAgents, fixtureKiroSnapshot, KIRO_PANE_ID } from "@/test/handlers";
import { installApiStub, installPaneWorld, paneCapture, pinLocale } from "./fixtures/api";
import { serveWithShellCsp } from "./fixtures/csp";

test.use({ serviceWorkers: "block" });

const code = 'const stage: string = "Read";\nconst message = deliveries.find((delivery) => delivery.stage === stage);';
const diagram = "flowchart LR\nA[Read] --> B[Send]";
const reply = [
  "## Delivery check",
  "Each sample reached its destination.",
  "| Stage | Messages |\n| --- | ---: |\n| Read | 8 |\n| Send | 8 |",
  "```typescript\n" + code + "\n```",
  "```mermaid\n" + diagram + "\n```",
].join("\n\n");

const chat: Extract<PaneChatResponse, { available: true }> = {
  paneId: KIRO_PANE_ID,
  available: true,
  page: "live",
  gen: FIXTURE_CHAT_GEN,
  rev: 1,
  head: FIXTURE_SEQ_BASE,
  oldest: FIXTURE_SEQ_BASE,
  hasOlder: false,
  upserts: [{
    uuid: "delivery-check",
    ts: "2026-10-01T08:00:00.000Z",
    role: "assistant",
    seq: FIXTURE_SEQ_BASE,
    parts: [
      { kind: "tool", name: "Read", summary: "delivery.csv", call: { kind: "read", path: "delivery.csv" }, result: { text: "8 messages" } },
      { kind: "text", text: reply },
    ],
  }],
};

const next = { ...fixtureAgents[1]!, agent: "kiro", hasSession: true };
const snapshot = { ...fixtureKiroSnapshot, agents: [...fixtureKiroSnapshot.agents, next] };

test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.project.name === "app-tablet") await page.setViewportSize({ width: 1440, height: 900 });
  await pinLocale(page, "en");
  await installApiStub(page);
  for (const { paneId } of snapshot.agents) {
    await installPaneWorld(page, {
      paneId, snapshot, chat: { ...chat, paneId },
      history: { paneId, available: true, entries: chat.upserts, hasMore: false, total: chat.upserts.length, fileTruncated: false },
      screens: { idle: paneCapture("kiro--v3-idle-w120") },
      start: "idle",
    });
  }
  await serveWithShellCsp(page);
});

test("Chat renders reply blocks inside the pane and keeps the original source available", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    localStorage.setItem("collie:dash-prefs:v1", JSON.stringify({ paneView: "chat", showToolCalls: true }));
    // Exercise the same clipboard button on every browser without sharing the OS clipboard between tests.
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text: string) => sessionStorage.setItem("test:copied", text) },
    });
  });
  await page.goto(`/pane/${encodeURIComponent(KIRO_PANE_ID)}`);

  const heading = page.getByRole("heading", { name: "Delivery check" });
  const block = page.locator("[data-block]").filter({ has: heading });
  await expect(heading).toBeVisible();
  await expect(page.getByText("delivery.csv", { exact: true })).toBeVisible();
  const table = block.getByRole("table");
  await expect(table.getByRole("columnheader")).toHaveText(["Stage", "Messages"]);
  await expect(table.getByRole("cell")).toHaveText(["Read", "8", "Send", "8"]);
  const snippet = block.locator("pre code").filter({ hasText: "const stage" });
  await expect(block.getByText("typescript", { exact: true })).toBeVisible();
  await expect(snippet).toHaveText(code);
  await expect(snippet.locator(".text-syntax-keyword").first()).toHaveText("const");
  if (page.viewportSize()!.width < 600) {
    expect(await snippet.evaluate((el) => el.parentElement!.scrollWidth > el.parentElement!.clientWidth)).toBe(true);
  }
  const figure = block.locator("figure").filter({ has: page.getByRole("img") });
  await expect(figure.getByRole("img")).toBeVisible();
  await expect(figure.locator("svg text")).toHaveText(["Read", "Send"]);
  const source = figure.locator("summary", { hasText: en["files.view.source"] });
  await expect(source).toBeVisible();

  const bounds = await block.evaluate((el) => {
    const pane = (el.closest("section[data-col-key]") ?? document.documentElement).getBoundingClientRect();
    const stream = el.closest('[data-slot="session-stream"]')!.getBoundingClientRect();
    const drawn = [...el.querySelectorAll("table, pre, figure")].filter((node) => node.checkVisibility());
    return {
      fitPane: stream.left >= pane.left - 1 && stream.right <= pane.right + 1 && drawn.every((node) => {
        const { left, right } = node.getBoundingClientRect();
        return left >= stream.left - 1 && right <= stream.right + 1;
      }),
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  expect(bounds.fitPane).toBe(true);
  expect(bounds.pageOverflow).toBeLessThanOrEqual(1);
  await heading.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("chat-reply.png") });

  await source.click();
  await expect(figure.locator("pre")).toHaveText(diagram);
  await figure.locator("..").getByRole("button", { name: en["copyable.copy"], exact: true }).click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("test:copied"))).toBe(diagram);

  // The message action copies the complete Markdown, including both fences and the GFM separators.
  await heading.click({ button: "right" });
  await page.getByRole("button", { name: en["pins.action.copy"], exact: true }).click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("test:copied"))).toBe(reply);

  await page.goto(`/pane/${encodeURIComponent(KIRO_PANE_ID)}/history`);
  await page.getByRole("button", { name: en["history.findAria"] }).click();
  await page.getByRole("textbox").fill("A[Read] --> B[Send]");
  await expect(page.getByText("1/1", { exact: true })).toBeVisible();
});

test("a new agent pane opens its transcript when its own session arrives and remembers a manual Terminal choice", async ({ page }, testInfo) => {
  const terminal = page.getByRole("radio", { name: en["chat.view.terminal"], exact: true });
  const transcript = page.getByRole("radio", { name: en["chat.view.transcript"], exact: true });
  const thread = page.locator('[data-slot="pane-transcript"]');
  let hasSession = false;
  await page.route((url) => url.pathname === "/api/snapshot", (route) => route.fulfill({
    json: { ...snapshot, agents: snapshot.agents.map((agent) => agent.paneId === KIRO_PANE_ID ? Object.assign({}, agent, { hasSession }) : agent) },
  }));
  await page.goto(`/pane/${encodeURIComponent(KIRO_PANE_ID)}`);
  await expect(page.getByRole("button", { name: en["chat.paneMenu.aria"], exact: true })).toBeVisible();
  await expect(transcript).toHaveCount(0);
  await expect(thread).toHaveCount(0);
  hasSession = true;
  await expect(transcript).toBeChecked({ timeout: 20_000 });
  await expect(thread.getByRole("heading", { name: "Delivery check" })).toBeVisible();
  await expect(thread.getByRole("columnheader")).toHaveText(["Stage", "Messages"]);
  await expect(thread.locator("figure svg text")).toHaveText(["Read", "Send"]);
  await expect(thread.locator("code .text-syntax-keyword").first()).toHaveText("const");
  await page.screenshot({ path: testInfo.outputPath("transcript-reply.png") });
  await terminal.click();

  await page.getByRole("button", { name: en["chat.paneMenu.aria"], exact: true }).click();
  await page.getByRole("button", { name: en["composer.controls.displayAria"], exact: true }).click();
  const first = page.getByRole("switch", { name: en["settings.display.transcriptFirst"] });
  await expect(first).toBeChecked();
  await first.click();
  await expect(first).not.toBeChecked();

  await page.goto(`/pane/${encodeURIComponent(next.paneId)}`);
  await expect(terminal).toBeChecked();
  await transcript.click();
  await expect(transcript).toBeChecked();
  await expect(thread.getByRole("heading", { name: "Delivery check" })).toBeVisible();
  await page.getByRole("button", { name: en["chat.paneMenu.aria"], exact: true }).click();
  await page.getByRole("button", { name: en["composer.controls.displayAria"], exact: true }).click();
  await first.click();
  await expect(first).toBeChecked();
  await page.goto(`/pane/${encodeURIComponent(KIRO_PANE_ID)}`);
  await expect(terminal).toBeChecked();
});
