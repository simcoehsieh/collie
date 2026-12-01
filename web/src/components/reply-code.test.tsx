import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { ReplyCode } from "./reply-code";

afterEach(cleanup);

it.each(["typescript", "setup.ts", "tsx"])("colours %s without changing a find match spanning syntax tokens", async (lang) => {
  const text = '  const value = "Read";\n// read\n';
  const { container } = render(<ReplyCode text={text} query='VALUE = "R' lang={lang} className="font-mono" />);
  const pre = container.querySelector("pre")!;
  await waitFor(() => expect(pre.querySelector(".text-syntax-keyword")).toHaveTextContent("const"));
  expect(screen.getByText(lang)).toBeVisible();
  expect(pre.querySelector("mark")?.textContent).toBe('value = "R');
  expect(pre.querySelector("mark .text-syntax-string")).toHaveTextContent('"R');
  expect(pre).toHaveClass("font-mono");
  expect(pre.textContent).toBe(text);
});

it("separates patch metadata from changes and keeps the original signs and line breaks", () => {
  const text = "--- a/main.js\n+++ b/main.js\n@@ -1 +1 @@\n-old\n+new\n\n";
  const { container } = render(<ReplyCode text={text} query="new" lang="diff" className="" />);
  expect(container.querySelector("[data-diff-line=del]")?.textContent).toBe("-old");
  expect(container.querySelector("[data-diff-line=add] mark")?.textContent).toBe("new");
  expect(container.querySelector("pre")?.textContent).toBe(text);
});

it("keeps a multiline search hit intact and renders an unknown fence as literal text", () => {
  const text = "<img onerror=alert(1)>\n\tfirst\nSECOND";
  const { container } = render(<ReplyCode text={text} query={"first\nsecond"} lang="unknown" className="" />);
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector("pre")?.textContent).toBe(text);
  expect(container.querySelector("mark")?.textContent).toBe("first\nSECOND");
});

it("copies only the original source, including surrounding whitespace", async () => {
  const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  const writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  try {
    const text = "  +line\n\n";
    render(<ReplyCode text={text} query="line" lang="patch" className="" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Copied to clipboard" })).toBeVisible());
    expect(writeText).toHaveBeenCalledWith(text);
  } finally {
    if (clipboard) Object.defineProperty(navigator, "clipboard", clipboard);
    else Reflect.deleteProperty(navigator, "clipboard");
  }
});
