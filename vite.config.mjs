import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // Electron loads the production UI from file://, so bundled assets must be
  // addressed relative to dist/index.html instead of the filesystem root.
  base: "./",
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "pasteora-csp-connect-src",
      transformIndexHtml: {
        order: "pre",
        handler(html, context) {
          const connectSources = context.server
            ? "'self' ws://127.0.0.1:5173"
            : "'self'";
          return html.replace("__CSP_CONNECT_SRC__", connectSources);
        },
      },
    },
  ],
});
