import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { appRoot } from "./fs-utils";

const distDir = path.join(appRoot, "dist");
const indexPath = path.join(distDir, "index.html");

function firstMatch(source: string, pattern: RegExp, label: string): string {
  const match = source.match(pattern);
  if (!match?.[1]) throw new Error(`Could not find ${label} in dist/index.html`);
  return match[1].replace(/^\.\//, "");
}

function escapeInlineScript(source: string): string {
  return source
    .replace(/\/\/# sourceMappingURL=.*$/m, "")
    .replace(/<\/script/gi, "<\\/script");
}

async function main(): Promise<void> {
  const indexHtml = await readFile(indexPath, "utf8");
  const scriptPath = firstMatch(indexHtml, /<script[^>]+src="([^"]+)"[^>]*><\/script>/, "script asset");
  const cssPath = firstMatch(indexHtml, /<link[^>]+href="([^"]+)"[^>]*>/, "CSS asset");
  const js = escapeInlineScript(await readFile(path.join(distDir, scriptPath), "utf8"));
  const css = await readFile(path.join(distDir, cssPath), "utf8");
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Run PhD Protocol Search</title>
    <style>${css}</style>
  </head>
  <body>
    <noscript>This search engine needs JavaScript enabled in your browser.</noscript>
    <div id="root"></div>
    <script>${js}</script>
  </body>
</html>
`;
  await writeFile(path.join(distDir, "START_HERE_Run_PhD_Protocol_Search.html"), html, "utf8");
  await writeFile(indexPath, html, "utf8");
  console.log("Wrote dist/START_HERE_Run_PhD_Protocol_Search.html and replaced dist/index.html with a self-contained runnable file.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
