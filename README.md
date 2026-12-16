# Calomir widget template

A starting point for a [Calomir](https://github.com/Shalar/Calomir) widget: a small working example widget, a local preview, and a build that produces the zip Calomir installs. Click **Use this template** on GitHub to start your own.

A Calomir widget is two things:
- **`manifest.json`:** what the widget is, the settings admins fill in, the services it talks to, and every call it may make.
- **`ui/`:** a small web page that runs in a sandboxed iframe on Calomir's Home page and talks to Calomir through [`@diademwom/calomir-widget-sdk`](https://www.npmjs.com/package/@diademwom/calomir-widget-sdk).

Widgets are treated as untrusted code: they never see API keys, can't reach the network, and can only make the calls their manifest declares. That's what makes it safe for admins to install widgets from other people.

## Quick start

```sh
npm install
npm run dev      # opens a preview that plays Calomir's part, at http://localhost:5173/dev/
npm run check    # typecheck, build, and package: greeting-1.0.0.zip
```

The preview's links switch between dark and light, German, and read-only (as for a visitor).

## Make it yours

1. In `manifest.json`, change `id` (2–40 lowercase letters, digits and `-`), `title`, `description` and `version`.
2. Change `name` and `description` in `package.json`.
3. Build your UI in `ui/` (`main.ts`, `style.css`, `strings.ts`). Any framework works, as long as the build runs under the rules below.
4. Replace `LICENSE` with your own licence if you like. The template and the SDK are MIT, so your widget can use any licence.

## The manifest

```json
{
  "sdk": 1,
  "id": "greeting",
  "version": "1.0.0",
  "requires": { "calomir": "1.1.0-alpha.17" },
  "title": "Greeting",
  "description": "What it shows; admins read this before installing.",
  "services": {},
  "settings": [ … ],
  "actions": [ … ],
  "ui": { "entry": "index.html", "minHeight": 80, "width": "normal" }
}
```

- **`requires`:** the oldest Calomir your widget works with. Calomir refuses to install it on an older version, and says which one it needs. Pre-releases count as older than their release: `1.1.0` isn't met by `1.1.0-rc.1`. Calomir before 1.1.0-alpha.4 doesn't know this field and refuses any manifest that has it.
- **`settings`:** fields admins fill in when they add the widget. Your UI gets their values in `host.init.settings`.
  - `number`: needs `min`, `max` and `default`.
  - `boolean`: needs `default`.
  - `text`: needs `maxLength` and `default`.
  - `enum`: needs `options` and `default`.
  - `services`: service entries admins add, each with a name, its address and its secret. Calomir keeps the addresses and secrets; your UI only sees `{ id, name, kind }`.
- **`services`:** the kinds of service the widget talks to, keyed by name. Each gives:
  - `label`: what admins see ("Sonarr").
  - `service` (optional): which service it is, as a lowercase name shared with other widgets (`"sonarr"`, `"home-assistant"`); without it, the kind's name lowercased. A saved secret is for a service and a type, so every widget declaring `sonarr` with a `key` can use the same Sonarr key: use the same name as other widgets for the same product.
  - `secret`: what admins enter and how Calomir sends it. Its `label` and `help` (both optional) shape the form, e.g. `"label": "API key", "help": "In Sonarr: Settings → General → API Key"`.
    - `"type": "key"`: one value, sent in `header` (or, for services that only take it that way, in the query parameter named by `query`). `format` wraps it, with `{secret}` exactly once: `"Bearer {secret}"`, or Jellyfin's `"MediaBrowser Token=\"{secret}\""`.
    - `"type": "login"`: a username and password, sent as HTTP Basic authentication, or through a sign-in `session` (see Calomir's docs).
    - `"type": "template"`: the secret is an address the admin gives, with `{1}`, `{2}`… filled from the values your `fields` name (`"fields": [{ "label": "Location", "list": true }, { "label": "API key" }]`; one field may be a list, and each widget entry picks one of its values). With no `fields` it's a plain address: a private calendar link, or a public site such as a weather API.
  - `url`: the address the widget takes. `"base"`: a service's base address that your actions add their paths to (`http://sonarr.lan:8989`). `"full"`: an address read as it is, with empty action paths (a Home Assistant calendar's `https://ha.lan:8123/api/calendars/calendar.family`). Required for a key or login; a template defaults to `"full"`.
  - `testPath`: a GET answered with JSON that shows whether the secret works. Every secret is tested before it's saved, so each service needs a `testPath` or a read action with no path parameters, which Calomir calls with safe values instead. A package with a service that has neither is refused.
  - Admins enter a new secret in a **New secret** dialog that tests it before saving, or choose a saved one for the same service and type. Calomir only ever sends it to the addresses that secret allows.
  - `userSignIn: true` when each person should sign in themselves (their own login or key, in Calomir's Sign in dialog) and act as themselves, as in Seerr: the admin then gives only the address. Until someone signs in, the service's `init.services` entry says `signIn: "needed"`. `signInFlow` (`plex`, `jellyfin` or `oauth` with its `oauth` endpoints and scopes) lets them sign in at the service instead of typing a key, and `whoAmI` links their account on the widget's other services (their Plex account on Tautulli).
  - Widgets with services need Calomir 1.1.0-alpha.9 or later for this shape: set `"requires": { "calomir": "1.1.0-alpha.9" }`.
- **`storage`** and **`sharedStorage`** (optional): data kept for each signed-in viewer, or for everyone who sees the widget (`host.storage`, `host.sharedStorage`).
- **`actions`:** the only calls the widget can make. Calomir works out from them what the widget may do and shows it to the admin before approving; a new version that asks for nothing more keeps its approval. Each names:
  - its `service` kind;
  - `access`: `read` or `write`. A read is a GET (or a WebDAV `PROPFIND` or `REPORT`), or a POST whose body the widget only picks within bounds (JSON-RPC reads). Anything that changes data is a write, which only groups allowed to change data can use, never visitors.
  - `method` and a fixed `path`, spelled as the service does (`/v1/items:batchGet`), with `{name}` where a `pathParams` value goes: an `id`, a `name` (any text, one segment: `Benchy 0.2mm.gcode`) or a relative `path` (`parts/.thumbs/x.png`);
  - the `query` and `body` values it takes, named as the service names them (`filter[status]`): `datetime`, `boolean`, `integer` and `number` (with `min`/`max`), `enum`, `id`, `ids`, `text`, `names`, `keys` (names that become parameters or JSON keys, such as Moonraker's objects to read), `object` (JSON the widget builds), or `fixed`;
  - the response `fields` to keep, as the answer's keys joined by `.` (any key without a dot; everything else is dropped);
  - for JSON-RPC, XML-RPC, SOAP or WebDAV services, `inputs` placed inside a fixed JSON body or an `xml` document, and fixed `headers`;
  - optionally `cacheSeconds`, per-group data `filters`, and `people`, for answers that name people (who sees whose names is set per group).
  - media: `"format": "media"` makes the call answer with an address, never the data: a `"camera"` (MJPEG or single images, for an `<img src>`), a `"video"` or `"audio"` file (with seeking), `"hls"`, or `"live"` fragmented MP4 (go2rtc, Frigate). Calomir relays it checked by its bytes, for as long as the viewer may watch; play it with `host.play(element, address)` (SDK 1.5.0). An optional `"scope"` limits the item a call names to ones the viewer's own listing holds. Needs Calomir 1.1.0-alpha.17 (cameras alone: alpha.16).
  - Field names with a dot inside a key are written `a\.b`.
  - This shape needs Calomir 1.1.0-alpha.15: set `"requires": { "calomir": "1.1.0-alpha.15" }`. Calomir's [docs/widgets.md](https://github.com/Shalar/Calomir/blob/main/docs/widgets.md) has every detail.
- **`streams`** (optional, Calomir 1.1.0-alpha.16, SDK 1.4.0): live updates for services that push changes over a WebSocket or server-sent events. Calomir keeps the connection, tells the widget only that some of its read actions changed (`host.live(stream, service, listener)`), and the widget calls them again. Keep a slow poll as a fallback.
- **`ui`:** the widget's frame on Home.
  - `entry`: the page.
  - `minHeight`: the height in pixels it starts at, before it reports its own.
  - `width` (optional): the room it would like: `"normal"` (one column, the default), `"wide"` (two) or `"full"` (the whole row, for a month grid or a row of posters). Home fits as many columns as the screen allows and caps the width at those, so a phone always has one column.
  - `widthBy` (optional): a width per option of one `enum` setting, e.g. `{ "setting": "view", "widths": { "month": "full", "list": "normal" } }`; other options use `width`.
  - `maxHeight` (optional, 120–4000 pixels): where it stops growing. Taller content scrolls inside the widget on desktops and tablets, and folds behind **Show more** on phones.
  - Admins can override the width and maximum height per widget. `width`, `widthBy` and `maxHeight` need Calomir 1.1.0-alpha.14 (set `requires` to match).

Calomir's [docs/widgets.md](https://github.com/Shalar/Calomir/blob/main/docs/widgets.md) is the full reference, including sign-in sessions, response formats (feeds, XML, metrics, images, status checks), data filters and people views.

## Reading data from a service

1. **Declare the service and the call in `manifest.json`:**
   ```json
   "services": {
     "sonarr": {
       "label": "Sonarr",
       "secret": { "type": "key", "label": "API key", "help": "In Sonarr: Settings → General → API Key", "header": "X-Api-Key" },
       "url": "base",
       "testPath": "/api/v3/system/status"
     }
   },
   "settings": [
     { "type": "services", "key": "services", "label": "Sonarr", "kinds": ["sonarr"], "min": 1, "max": 3 }
   ],
   "actions": [
     { "name": "queue", "service": "sonarr", "method": "GET", "path": "/api/v3/queue", "fields": ["records.title", "records.status"], "cacheSeconds": 30 }
   ]
   ```
2. **Call it from the UI** with a service the admin configured:
   ```ts
   const service = host.init.services[0];
   if (service !== undefined) {
     const data = await host.call<{ records?: { title?: string; status?: string }[] }>("queue", service.id);
   }
   ```
3. **Give the preview something to answer with,** in `dev/mock-calls.ts`: add the action to `MOCK_CALLS` and a sample service to `MOCK_SERVICES`.

Calomir adds the secret to the request itself, sends it only to the addresses that secret allows, keeps only the declared `fields`, and applies the admin's per-group filters before your UI sees anything.

## The rules your widget runs under

- **Sandboxed:** an `<iframe sandbox="allow-scripts">`, so it has no cookies and no access to the page around it.
- **Content Security Policy:**
  - no network at all (`connect-src 'none'`, WebRTC removed, its frame can't navigate off Calomir, and no connection hints, `<link rel="preconnect">` or `rel="dns-prefetch"`, or `<iframe srcdoc>`: a package with them isn't installed): data comes only through `host.call()`, and media only through `<img>`, `<video>` and `<audio>` loading the addresses Calomir gives it (hls.js gets its bytes through Calomir's page, via `host.play()`);
  - no inline scripts;
  - scripts, styles, images and fonts load only from the package itself, plus `data:` images; cameras, video and music only from Calomir's media addresses.

  Vite's module-preload polyfill is an inline script, so it's turned off in `vite.config.ts`.
- **Package:**
  - at most 2 MB zipped, 10 MB unpacked and 100 files;
  - file types `html`, `js`, `mjs`, `css`, `json`, `svg`, `png` and `woff2`;
  - plain file names.

  `npm run package` checks all of this.
- **Building the page:** use DOM methods and `textContent`, never HTML strings, for anything that comes from settings or services.
- **Read-only:** `host.init.readonly` is `true` whenever the viewer may not change data. That's always the case for signed-out visitors and for groups without write access, and for everyone if your manifest has no `write` actions. Show controls that change data only when it's `false`; Calomir refuses those calls anyway.
- **Language:** `host.init.locale` is the viewer's language. `ui/strings.ts` shows one way to translate.
- **Live updates:** `host.live(stream, service, () => refresh())` (SDK 1.4.0) calls you when a manifest `stream` says its actions changed; call them again then, and keep a slow poll as a fallback. In the dev host, the **Send a live change** button plays the service.
- **Media:** `const stop = await host.play(element, address)` (SDK 1.5.0) plays what a media call answered in an `<audio>` or `<video>`; for HLS, `host.play(element, address, { hls: true, loadHls: () => import("hls.js") })` uses native playback where the browser has it, and hls.js (installed in your widget, loaded only then) elsewhere. A camera's address goes in an `<img src>`.
- **Room:** `host.onSize(({ width, band }) => …)` (SDK 1.3.0) reports the frame's size now and whenever it changes. `band` is `"narrow"` (one column, and always on a phone), `"medium"` (from 560px) or `"wide"` (from 960px): lay out for the room you get, e.g. a list when narrow and a grid when wide. `ui/main.ts` sets it as `data-band` for the styles. In the dev host, try `?width=360` or `?width=1200`.

## Installing it in Calomir

1. Run `npm run check`; it writes `<id>-<version>.zip`.
2. In Calomir, open **Settings → Widgets → Installation** and upload the zip.
3. Choose **Review…**: you see exactly what the widget asks for. Then choose **Approve and enable**.
4. Under **Settings → Widgets → Configuration**, choose **Add a widget**, pick yours, fill in its settings, and choose who sees it.

A new version is uploaded the same way. It needs approving again before it runs.

## Releasing

Bump `version` in `manifest.json`, commit, and push a matching tag:

```sh
git tag v1.0.1 && git push origin v1.0.1
```

`.github/workflows/release.yml` builds the package and attaches the zip to a GitHub release, ready for admins to download. Every push is also checked by `.github/workflows/ci.yml`.

## Licence

MIT, for the template. Replace `LICENSE` with your widget's own licence.
