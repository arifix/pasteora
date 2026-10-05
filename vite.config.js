import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // Electron loads the production UI from file://, so bundled assets must be
  // addressed relative to dist/index.html instead of the filesystem root.
  base: "./",
  plugins: [react(), tailwindcss()],
});
