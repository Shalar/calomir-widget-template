/**
 * A stand-in for Calomir while you develop: it loads the widget in the same kind of sandboxed iframe, answers
 * "ready" with start-up data built from manifest.json (the settings' defaults), answers "call" from
 * dev/mock-calls.ts, and sizes the frame on "resize". URL options: ?mode=light, ?locale=de, ?readonly=1, and
 * ?width=360 (the frame's width in pixels, to try host.onSize's bands).
 * Real Calomir also checks every call against the manifest and filters the data per viewer; test in Calomir too.
 */
import type { HostMessage, WidgetMessage } from "@diademwom/calomir-widget-sdk";
import manifest from "../manifest.json";
import { MOCK_CALLS, MOCK_SERVICES } from "./mock-calls.js";

const PROTOCOL = "calomir-widget/1";
const params = new URLSearchParams(location.search);
const mode = params.get("mode") === "light" ? "light" : "dark";
document.body.classList.toggle("light", mode === "light");

/** A few of the theme variables Calomir sends (see Calomir's docs/themes.md for all of them). */
const THEMES = {
  dark: { "--color-text-primary": "rgb(236 233 252)", "--color-text-secondary": "rgb(190 184 222)", "--color-text-muted": "rgb(150 144 186)", "--color-surface-strong": "rgb(42 37 80)", "--color-accent": "rgb(255 51 102)", "--color-border-subtle": "rgb(60 54 104)", "--radius-control": "6px" },
  light: { "--color-text-primary": "rgb(27 27 27)", "--color-text-secondary": "rgb(70 70 80)", "--color-text-muted": "rgb(110 110 120)", "--color-surface-strong": "rgb(238 243 245)", "--color-accent": "rgb(200 30 80)", "--color-border-subtle": "rgb(210 215 220)", "--radius-control": "6px" },
} as const;

const settings: Record<string, string | number | boolean> = {};
for (const field of manifest.settings as { type: string; key: string; default?: string | number | boolean }[]) {
  if (field.type !== "services" && field.default !== undefined) {
    settings[field.key] = field.default;
  }
}

const frame = document.getElementById("widget") as HTMLIFrameElement;
const width = Number(params.get("width"));
if (Number.isFinite(width) && width > 0) {
  frame.closest<HTMLElement>(".frame-card")?.style.setProperty("max-width", `${String(width)}px`);
}
const log = document.getElementById("log") as HTMLPreElement;
(document.getElementById("title") as HTMLElement).textContent = manifest.title;
frame.style.minHeight = `${String(manifest.ui.minHeight)}px`;
frame.src = `/ui/${manifest.ui.entry}`;
const note = (line: string): void => { log.textContent = `${line}\n${log.textContent ?? ""}`.slice(0, 4000); };

function reply(message: HostMessage): void {
  frame.contentWindow?.postMessage(message, "*");
}

window.addEventListener("message", (event: MessageEvent<WidgetMessage>) => {
  if (event.source !== frame.contentWindow || event.data.protocol !== PROTOCOL) {
    return;
  }
  const message = event.data;
  note(`widget → ${JSON.stringify(message)}`);
  if (message.type === "ready") {
    reply({
      protocol: PROTOCOL, type: "init", widget: { id: "preview", title: manifest.title }, settings, services: MOCK_SERVICES,
      readonly: params.get("readonly") === "1", locale: params.get("locale") ?? "en", theme: { mode, vars: THEMES[mode] },
    });
  } else if (message.type === "call") {
    const mock = MOCK_CALLS[message.action];
    const result = mock === undefined ? new Error(`No mock for action "${message.action}" in dev/mock-calls.ts.`) : mock(message.query ?? {});
    reply(result instanceof Error
      ? { protocol: PROTOCOL, type: "result", requestId: message.requestId, ok: false, error: { code: "preview", message: result.message } }
      : { protocol: PROTOCOL, type: "result", requestId: message.requestId, ok: true, data: result });
  } else if (message.type === "resize") {
    frame.style.height = `${String(Math.max(manifest.ui.minHeight, Math.min(2000, message.height)))}px`;
  }
});
