/**
 * The widget's code. It runs in a sandboxed iframe inside Calomir: no network, no cookies, no inline scripts.
 * Everything it knows comes from `connect()`; to read data from a service, declare an action in manifest.json
 * and call it with `host.call()` (see the README).
 *
 * Build the page with DOM methods and textContent, never by putting text into HTML strings.
 */
import { connect } from "@diademwom/calomir-widget-sdk";
import { strings } from "./strings.js";

async function main(): Promise<void> {
  const host = await connect(); // waits for Calomir's start-up data (and applies the viewer's theme)
  const root = document.getElementById("widget");
  if (root === null) {
    return;
  }
  const text = strings(host.init.locale);
  const { settings, readonly, widget } = host.init;

  root.className = settings["style"] === "plain" ? "plain" : "card";
  const heading = document.createElement("p");
  heading.className = "hello";
  heading.textContent = text.hello(widget.title);
  const message = document.createElement("p");
  message.className = "message";
  message.textContent = String(settings["message"] ?? "");
  root.replaceChildren(heading, message);

  if (settings["showTime"] === true) {
    const time = document.createElement("p");
    time.className = "time";
    const format = new Intl.DateTimeFormat(host.init.locale, { weekday: "long", hour: "2-digit", minute: "2-digit" });
    const tick = (): void => { time.textContent = format.format(new Date()); };
    tick();
    setInterval(tick, 30_000);
    root.append(time);
  }
  // `readonly` is true whenever this viewer may not change data: always for signed-out visitors and for groups
  // without write access, and for everyone when the manifest has no `write` actions (like this example).
  // Show controls that change data only when it's false; Calomir refuses those calls anyway.
  if (!readonly) {
    // e.g. root.append(aButtonThatCallsAWriteAction);
  }

  // How much room the widget has (one column, two, the whole row; a phone is always narrow): style.css uses it.
  host.onSize(({ band }) => { root.dataset["band"] = band; });

  root.setAttribute("aria-busy", "false");
  host.autoResize(); // keeps the frame as tall as the content
}

void main();
