/**
 * What the preview answers when the widget calls an action: action name → the data Calomir would send back
 * (already reduced to the manifest's `fields`). Add an entry for each action you declare in manifest.json.
 * Return an Error to see how your widget handles a failed call. A media action (`format: "media"`) answers with an
 * address to play: return one the browser can load, such as a sample file's URL.
 */
export const MOCK_CALLS: Readonly<Record<string, (query: Readonly<Record<string, unknown>>) => unknown>> = {
  // items: (query) => [{ id: 1, title: "First item" }, { id: 2, title: "Second item" }],
};

/** The services the preview pretends an admin configured, as widgets see them (never addresses or secrets). */
export const MOCK_SERVICES: readonly { readonly id: string; readonly name: string; readonly kind: string }[] = [
  // { id: "11111111-1111-4111-8111-111111111111", name: "My service", kind: "myservice" },
];
