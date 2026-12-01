import type { Page } from "@playwright/test";
import type { AgentView, QuotaResponse, SnapshotResponse } from "@/lib/types";
import { fixtureSnapshot } from "@/test/handlers";
import { installApiStub, pinLocale } from "./api";

// All titles, percentages, hosts and account data here are synthetic.
const groups = [
  { label: "Agentry", id: "sample-project", titles: ["Release notes", "Review workspace permissions for the next release", "Compose a weekly maintenance summary", "Refine the desktop dashboard", "Check scheduling against the project calendar"] },
  { label: "Alfred", id: "sample-assistant", titles: ["Organize the next week"] },
] as const;

export const sampleRow = groups[0].titles[1];
export const sampleRowId = "sample-project-p2";
const host = "studio-core";
const tabsByGroup = [["Notes", "Permissions", "Weekly brief", "Meow", "Calendar"], ["Inbox"]];
const now = Date.now();

export function workbenchSnapshot(): SnapshotResponse {
  const workspaces = groups.map(({ id, label, titles }, i) => ({
    workspaceId: id, label, number: i + 1, focused: i === 0, activeTabId: id + "-t1",
    tabCount: titles.length, paneCount: titles.length, host,
  }));
  const tabs = groups.flatMap(({ id, titles }, group) => titles.map((_, i) => ({
    workspaceId: id, tabId: id + "-t" + (i + 1), label: tabsByGroup[group]![i]!, number: i + 1, focused: i === 0, paneCount: 1, host,
  })));
  const agents = groups.flatMap(({ id, label, titles }, group) => titles.map((title, i): AgentView => ({
    paneId: id + "-p" + (i + 1), workspaceId: id, workspaceLabel: label, workspaceNumber: group + 1, tabId: id + "-t" + (i + 1),
    tabLabel: tabsByGroup[group]![i]!, sessionName: title, agent: i % 3 === 0 ? "claude" : "codex", status: i === 3 ? "working" : "idle",
    cwd: "/work/" + label.toLowerCase(), focused: i === 0 && group === 0, lastActiveAt: now - (i + 1) * 220_000,
    lastSeenAt: now - 120_000, host, session: "default", usage: { context: 12 + i * 9 }, hasSession: true, model: i % 3 === 0 ? "claude-sonnet-4-6" : "gpt-5.3-codex",
  })));
  return { ...fixtureSnapshot, agents, workspaces, tabs, shellPanes: [], ts: now,
    servers: [
      { id: host, name: "Studio", host: "studio.local", mux: "herdr-core", isLead: true, reachable: true, protocol: "ok", lastSeenAt: now },
      { id: "studio-main", name: "Studio Legacy", host: "studio.local", mux: "herdr", isLead: false, reachable: true, protocol: "ok", lastSeenAt: now },
    ],
    sessions: [
      { name: "default", host: "studio-main", isPrimary: true, reachable: true, agents: 0, working: 0, blocked: 0 },
      { name: "default", host, isPrimary: true, reachable: true, agents: 6, working: 1, blocked: 0 },
    ],
  };
}

const quota: QuotaResponse = {
  ok: true, fetchedAt: new Date(now).toISOString(),
  agents: (["claude", "codex", "agy"] as const).map((key, i) => ({
    key, name: key, status: "ok", windows: [
      { kind: "5h", label: "Five hours", usedPercent: [16, 32, 8][i]!, resetAt: null, resetAfterSeconds: 11_480, status: "allowed" },
      { kind: "weekly", label: "Weekly", usedPercent: [52, 68, 27][i]!, resetAt: null, resetAfterSeconds: 230_400, status: "allowed" },
    ],
  })),
};

export async function installWorkbench(page: Page) {
  await installApiStub(page);
  await pinLocale(page, "en");
  await page.addInitScript(() => {
    localStorage.setItem("collie:pin-hint:v1", "1");
    localStorage.setItem("collie:design:v1", JSON.stringify({ markMoves: false }));
    localStorage.setItem("collie:dash-prefs:v1", JSON.stringify({ spacesOpen: true }));
  });
  await page.route((url) => url.pathname === "/api/snapshot", (route) => route.fulfill({ json: workbenchSnapshot() }));
  await page.route((url) => url.pathname === "/api/config", (route) => route.fulfill({ json: { push: false, vapidPublicKey: "", quota: true } }));
  await page.route((url) => url.pathname === "/api/quota", (route) => route.fulfill({ json: quota }));
}
