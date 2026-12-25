const fs = require("fs");
async function run() {
  const js = (await require("esbuild").build({ entryPoints: ["./app.jsx"], plugins: [{ name: "local", setup(b) {
    const path = require("path");
    b.onResolve({ filter: /.*/ }, (a) => ({ path: require.resolve(a.path, { paths: [a.importer ? path.dirname(a.importer) : process.cwd()] }), namespace: "local" }));
    b.onLoad({ filter: /.*/ }, (a) => ({ contents: fs.readFileSync(a.path, "utf8"), loader: a.path.endsWith("jsx") ? "jsx" : "js" }));
  } }], bundle: true, minify: true, write: false, legalComments: "inline" })).outputFiles[0].text;
  fs.writeFileSync("index.html", '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orma | Customer promises</title><style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,' + fs.readFileSync(require.resolve("@fontsource-variable/inter/files/inter-latin-wght-normal.woff2")).toString("base64") + ");font-weight:100 900}" + fs.readFileSync("style.css", "utf8").trim() + '</style><div id="root"></div><script>' + js.replaceAll("<\/script", "<\\/script") + "<\/script></html>");
}
run();
