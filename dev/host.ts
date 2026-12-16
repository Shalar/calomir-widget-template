/**
 * A stand-in for Calomir while you develop: it loads the widget in the same kind of sandboxed iframe, answers
 * "ready" with start-up data built from manifest.json (the settings' defaults), answers "call" from
 * dev/mock-calls.ts over the private channel Calomir hands over with init, keeps storage (the viewer's and shared) in
 * memory, opens links, fetches media for a player, watches live streams (the "Send a live change" button tells the
 * widget they changed), and sizes the frame on "resize". URL options: ?mode=light,
 * ?locale=de, ?readonly=1, and ?width=360 (the frame's width in pixels, to try host.onSize's bands).
 * Real Calomir also checks every call against the manifest and filters the data per viewer; test in Calomir too.
 */
import { PROTOCOL, type HostMessage, type WidgetMessage } from "@diademwom/calomir-widget-sdk";
import manifest from "../manifest.json";
import { MOCK_CALLS, MOCK_SERVICES } from "./mock-calls.js";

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

/** The private channel to the widget, as Calomir makes it: its other end goes with init, and carries everything after. */
let channel: MessagePort | undefined;

function reply(message: HostMessage): void {
  channel?.postMessage(message);
}

/** Storage in memory: the viewer's own, and the widget's shared storage. */
const stores = { own: new Map<string, unknown>(), shared: new Map<string, unknown>() };
/** The live streams the widget watches, as "stream|service". */
const watched = new Set<string>();
const changeButton = document.getElementById("change") as HTMLButtonElement;
changeButton.addEventListener("click", () => {
  for (const key of watched) {
    const [stream = "", service = ""] = key.split("|");
    reply({ protocol: PROTOCOL, type: "changed", stream, service });
  }
});

// Only "ready" comes to the window, once (Calomir stops a widget that says it twice, or whose frame loads another
// page); it's answered with init and the port everything else goes over.
window.addEventListener("message", (event: MessageEvent<WidgetMessage>) => {
  if (event.source !== frame.contentWindow || event.data.protocol !== PROTOCOL || event.data.type !== "ready") {
    return;
  }
  note(`widget → ${JSON.stringify(event.data)}`);
  if (channel !== undefined) {
    note("The widget said \"ready\" twice: Calomir would stop it here.");
    return;
  }
  const { port1, port2 } = new MessageChannel();
  channel = port1;
  port1.onmessage = (incoming: MessageEvent<WidgetMessage>) => { handle(incoming.data); };
  const init: HostMessage = {
    protocol: PROTOCOL, type: "init", widget: { id: "preview", title: manifest.title }, settings, services: MOCK_SERVICES,
    readonly: params.get("readonly") === "1", locale: params.get("locale") ?? "en", theme: { mode, vars: THEMES[mode] },
  };
  frame.contentWindow?.postMessage(init, "*", [port2]);
});

/** Everything else the widget says, over its channel. */
function handle(message: WidgetMessage): void {
  if (message.protocol !== PROTOCOL) {
    return;
  }
  note(`widget → ${JSON.stringify(message)}`);
  if (message.type === "call") {
    const mock = MOCK_CALLS[message.action];
    const result = mock === undefined ? new Error(`No mock for action "${message.action}" in dev/mock-calls.ts.`) : mock(message.query ?? {});
    reply(result instanceof Error
      ? { protocol: PROTOCOL, type: "result", requestId: message.requestId, ok: false, error: { code: "preview", message: result.message } }
      : { protocol: PROTOCOL, type: "result", requestId: message.requestId, ok: true, data: result });
  } else if (message.type === "resize") {
    frame.style.height = `${String(Math.max(manifest.ui.minHeight, Math.min(2000, message.height)))}px`;
  } else if (message.type === "storage") {
    const store = message.scope === "shared" ? stores.shared : stores.own;
    const data = message.op === "get" ? { found: store.has(message.key), value: store.get(message.key) }
      : message.op === "set" ? (store.set(message.key, message.value), null)
        : message.op === "remove" ? (store.delete(message.key), null)
          : { keys: [...store.keys()], used: JSON.stringify([...store]).length, ...(message.scope === "shared" ? { size: 65536 } : { perUser: 65536, total: null }) };
    reply({ protocol: PROTOCOL, type: "result", requestId: message.requestId, ok: true, data });
  } else if (message.type === "live") {
    watched.add(`${message.stream}|${message.service}`);
    changeButton.disabled = false;
    reply({ protocol: PROTOCOL, type: "result", requestId: message.requestId, ok: true, data: null });
  } else if (message.type === "liveStop") {
    watched.delete(`${message.stream}|${message.service}`);
    changeButton.disabled = watched.size === 0;
  } else if (message.type === "mediaFetch") {
    // A player's request (hls.js through host.play): Calomir's page fetches its own media addresses; the preview
    // fetches whatever the mock gave.
    void fetch(message.address, message.range === undefined ? {} : { headers: { Range: message.range } }).then(async (response) => {
      const contentRange = response.headers.get("content-range");
      const data = message.as === "text" ? await response.text() : await response.arrayBuffer();
      channel?.postMessage({ protocol: PROTOCOL, type: "result", requestId: message.requestId, ok: true, data: { status: response.status, data, ...(contentRange === null ? {} : { contentRange }) } } satisfies HostMessage, typeof data === "string" ? [] : [data]);
    }, () => { reply({ protocol: PROTOCOL, type: "result", requestId: message.requestId, ok: false, error: { code: "preview", message: "The preview couldn't fetch that address." } }); });
  } else if (message.type === "openLink") {
    // Calomir only opens links the manifest allows (its services' addresses, `links`); the preview opens any.
    window.open(message.url, "_blank", "noopener,noreferrer");
  }
}
