import { viteSingleFile } from "vite-plugin-singlefile";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Inline the JavaScript, CSS and sessions into dist/index.html, so the one
  // file runs on its own: as a Claude artifact, or opened from the Files app.
  plugins: [viteSingleFile()],
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
