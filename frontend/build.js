// Builds two pages from the same parts: the standalone demo (frontend/index.html) and the live site (public/).
const fs = require("fs");
const path = require("path");
const font = require.resolve("@fontsource-variable/inter/files/inter-latin-wght-normal.woff2");
const fontFace = (src) => "@font-face{font-family:Inter;src:url(" + src + ");font-weight:100 900}";
const css = (name) => fs.readFileSync(name, "utf8").replace(/^\uFEFF/, "").trim();

async function bundle(entry, plugins) {
  const result = await require("esbuild").build({ entryPoints: [entry], plugins, bundle: true, minify: true, write: false, legalComments: "inline", define: { "process.env.NODE_ENV": '"production"' } });
  return result.outputFiles[0].text;
}
const local = [{ name: "local", setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => ({ path: require.resolve(a.path, { paths: [a.importer ? path.dirname(a.importer) : process.cwd()] }), namespace: "local" }));
    b.onLoad({ filter: /.*/ }, (a) => ({ contents: fs.readFileSync(a.path, "utf8"), loader: a.path.endsWith("jsx") ? "jsx" : "js" }));
  } }];

const head = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orma | Customer promises</title>';

async function run() {
  const demo = await bundle("./demo.jsx", local);
  fs.writeFileSync("index.html", head + "<style>" + fontFace("data:font/woff2;base64," + fs.readFileSync(font).toString("base64")) + css("style.css") + css("live.css") + '</style><div id="root"></div><script>' + demo.replaceAll("<\/script", "<\\/script") + "<\/script></html>");

  // The live site blocks inline code, so its script, styles and font are separate files.
  const site = path.join("..", "public");
  fs.writeFileSync(path.join(site, "app.js"), await bundle("./main.jsx", []));
  fs.writeFileSync(path.join(site, "style.css"), fontFace("/inter.woff2") + "\n" + css("style.css") + "\n" + css("live.css") + "\n");
  fs.copyFileSync(font, path.join(site, "inter.woff2"));
  fs.writeFileSync(path.join(site, "index.html"), head + '<meta name="theme-color" content="#163f35"><link rel="manifest" href="/manifest.json"><link rel="stylesheet" href="/style.css"><script src="/app.js" defer></script><div id="root"><p>Loading…</p></div></html>\n');
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
