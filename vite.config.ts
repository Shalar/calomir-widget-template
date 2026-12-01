/**
 * Builds the widget's UI (ui/) into dist/ui, and serves the preview (dev/) while you develop.
 * Calomir serves widget files under a strict Content Security Policy with no inline scripts, so the module-preload
 * polyfill (an inline script) is off, and every path is relative.
 */
import { defineConfig } from "vite";

export default defineConfig(({ command }) => (command === "build"
  ? {
    root: "ui",
    base: "./",
    build: { outDir: "../dist/ui", emptyOutDir: true, modulePreload: { polyfill: false }, assetsInlineLimit: 0 },
  }
  : {
    root: ".",
    // The preview's iframe is sandboxed (an opaque origin, like in Calomir), so its module scripts need CORS for "null".
    server: { open: "/dev/", cors: { origin: ["null"] } },
  }));
