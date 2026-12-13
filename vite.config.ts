import { viteSingleFile } from "vite-plugin-singlefile";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Inline the JavaScript, CSS and sessions into dist/index.html, so the one
  // file runs anywhere: GitHub Pages, opened from the Files app, or as a
  // Claude artifact.
  plugins: [viteSingleFile()],
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
