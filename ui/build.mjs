import { build } from "esbuild";
import { readFileSync as read, writeFileSync as write } from "node:fs";
const result = await build({
  entryPoints: ["app.tsx"],
  bundle: true,
  write: false,
  minify: true,
  legalComments: "inline",
  define: { "process.env.NODE_ENV": '"production"' },
});
const font = read(
  "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
).toString("base64");
const styles = read("app.css", "utf8").replace("INTERFONT", font);
for (const [file, mode] of [
  ["../docs/index.html", "browser"],
  ["../index.html", "api"],
]) {
  write(
    file,
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BenefitsLab · Claims</title><style>' +
      styles +
      '</style><body data-mode="' +
      mode +
      '"><div id="root"></div><script>' +
      result.outputFiles[0].text +
      "</script></body></html>",
  );
}
