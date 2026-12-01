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
  "title": "Greeting",
  "description": "What it shows; admins read this before installing.",
  "services": {},
  "settings": [ … ],
  "actions": [ … ],
  "ui": { "entry": "index.html", "minHeight": 80, "wide": false }
}
```

- **`settings`:** fields admins fill in when they add the widget. Your UI gets their values in `host.init.settings`.
  - `number`: needs `min`, `max` and `default`.
  - `boolean`: needs `default`.
  - `text`: needs `maxLength` and `default`.
  - `enum`: needs `options` and `default`.
  - `services`: service entries admins add, each with a name, its address and the secret to use. Calomir keeps the addresses and secrets; your UI only sees `{ id, name, kind }`.
- **`services`:** the kinds of service the widget talks to, keyed by name. Each gives a `label`, the `secretHeader` Calomir puts the API key in, and optionally a `testPath` for the admin's **Test** button.
- **`actions`:** the only calls the widget can make. Each names:
  - its `service` kind;
  - `access`: `read` (a GET) or `write` (POST, PUT, PATCH or DELETE). Write is never allowed for visitors.
  - `method` and a fixed `path`;
  - the `query` parameters it accepts: `datetime`, `boolean`, `integer` with `min`/`max`, `enum` with `values`, or `fixed` with a `value`;
  - the response `fields` to keep (everything else is dropped);
  - optionally `cacheSeconds` and a per-group `scope` filter.
- **`ui`:**
  - `entry`: the page.
  - `minHeight`: in pixels.
  - `wide`: `true` to take Home's full width, as a calendar does.

Calomir's [docs/widgets.md](https://github.com/Shalar/Calomir/blob/main/docs/widgets.md) is the full reference, including tag-based scope filters.

## Reading data from a service

1. **Declare the service and the call in `manifest.json`:**
   ```json
   "services": {
     "uptime": { "label": "Uptime Kuma", "secretHeader": "Authorization", "testPath": "/api/status-page/heartbeat/main" }
   },
   "settings": [
     { "type": "services", "key": "services", "label": "Uptime Kuma", "kinds": ["uptime"], "min": 1, "max": 3 }
   ],
   "actions": [
     { "name": "status", "service": "uptime", "method": "GET", "path": "/api/status-page/heartbeat/main", "fields": ["heartbeatList"], "cacheSeconds": 30 }
   ]
   ```
2. **Call it from the UI** with a service the admin configured:
   ```ts
   const service = host.init.services[0];
   if (service !== undefined) {
     const data = await host.call<{ heartbeatList: unknown }>("status", service.id);
   }
   ```
3. **Give the preview something to answer with,** in `dev/mock-calls.ts`: add the action to `MOCK_CALLS` and a sample service to `MOCK_SERVICES`.

Calomir adds the secret to the request itself, sends it only to the addresses that secret allows, keeps only the declared `fields`, and applies the admin's per-group filters before your UI sees anything.

## The rules your widget runs under

- **Sandboxed:** an `<iframe sandbox="allow-scripts">`, so it has no cookies and no access to the page around it.
- **Content Security Policy:**
  - no network at all (`connect-src 'none'`), so all data comes through `host.call()`;
  - no inline scripts;
  - scripts, styles, images and fonts load only from the package itself, plus `data:` images.

  Vite's module-preload polyfill is an inline script, so it's turned off in `vite.config.ts`.
- **Package:**
  - at most 2 MB zipped, 10 MB unpacked and 100 files;
  - file types `html`, `js`, `mjs`, `css`, `json`, `svg`, `png` and `woff2`;
  - plain file names.

  `npm run package` checks all of this.
- **Building the page:** use DOM methods and `textContent`, never HTML strings, for anything that comes from settings or services.
- **Read-only:** `host.init.readonly` is `true` whenever the viewer may not change data. That's always the case for signed-out visitors and for groups without write access, and for everyone if your manifest has no `write` actions. Show controls that change data only when it's `false`; Calomir refuses those calls anyway.
- **Language:** `host.init.locale` is the viewer's language. `ui/strings.ts` shows one way to translate.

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
