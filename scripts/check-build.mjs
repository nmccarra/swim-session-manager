/**
 * Checks that `npm run build` produced a single self-contained file:
 * dist/ holds only index.html, and it loads no script or stylesheet from
 * anywhere else. Run in CI after the build.
 */
import { readdirSync, readFileSync } from "node:fs";

const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => entry.name);
const problems = [];

if (files.length !== 1 || files[0] !== "index.html") {
  problems.push(
    `dist/ should hold only index.html, but has: ${files.join(", ")}`,
  );
}

const html = readFileSync("dist/index.html", "utf8");
for (const tag of html.match(/<script\b[^>]*\bsrc=[^>]*>/gi) ?? []) {
  problems.push(`external script: ${tag}`);
}
for (const tag of html.match(
  /<link\b[^>]*\brel=["']?(stylesheet|modulepreload)[^>]*>/gi,
) ?? []) {
  problems.push(`external stylesheet or module: ${tag}`);
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(
  `dist/index.html is a single file (${Math.round(html.length / 1024)} KB).`,
);
