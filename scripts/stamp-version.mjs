// Run before every upload: gives each CSS/JS file a new ?v= so browsers cannot mix old and new files.
import fs from "node:fs";

const root = new URL("../", import.meta.url);
const version = Date.now().toString(36);
const page = new URL("index.html", root);
const imports = Object.fromEntries(
  fs.readdirSync(new URL("js/", root)).filter((f) => f.endsWith(".js")).sort()
    .map((f) => [`./js/${f}`, `./js/${f}?v=${version}`]),
);
const map = `<script type="importmap">${JSON.stringify({ imports })}</script>`;

let html = fs.readFileSync(page, "utf8").replace(/[ \t]*<script type="importmap">.*?<\/script>\r?\n/s, "");
html = html
  .replace(/(href="\.\/css\/[\w-]+\.css)(\?v=\w+)?"/g, `$1?v=${version}"`)
  .replace(/(src="\.\/js\/unitb-bootstrap\.js)(\?v=\w+)?"/, `$1?v=${version}"`)
  .replace("</head>", `  ${map}\n  </head>`);
fs.writeFileSync(page, html);
console.log(`Stamped version ${version}`);

// Stylesheets pulled in with @import need the version too.
for (const name of fs.readdirSync(new URL("css/", root)).filter((f) => f.endsWith(".css"))) {
  const file = new URL(`css/${name}`, root);
  const css = fs.readFileSync(file, "utf8");
  const next = css.replace(/(@import\s+(?:url\()?["']?[^"')?]+\.css)(\?v=\w+)?/g, `$1?v=${version}`);
  if (next !== css) fs.writeFileSync(file, next);
}
