import { Buffer } from "node:buffer";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { toQR } from "toqr";
const dir = "release";
mkdirSync(dir, { recursive: true });
const html = readFileSync("dist/index.html", "utf8");
const file = html.match(/<script src="([^"]+)"/)[1];
const script = readFileSync("dist" + file, "utf8");
if (
  !script.includes("Annapurna Traders") ||
  script.includes("commit_shop") ||
  /sb_publishable_[a-zA-Z0-9_-]+/.test(script) ||
  script.includes("https://qa.invalid")
)
  throw Error("Demo build required");
const standalone = script.replace(
  /"(\/assets\/[^"]+\.ttf)"/g,
  (_, f) =>
    '"data:font/ttf;base64,' +
    readFileSync("dist" + f).toString("base64") +
    '"',
);
writeFileSync(
  dir + "/Shop-Stock-Demo.html",
  html
    .replace(
      "</body>",
      () =>
        '<template id="notices"><pre>' +
        readFileSync("THIRD_PARTY.md", "utf8")
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;") +
        "</pre></template></body>",
    )
    .replace(
      /<script src="[^"]+" defer><\/script>/,
      () =>
        '<script src="data:text/javascript;base64,' +
        Buffer.from(standalone).toString("base64") +
        '" defer></script>',
    ),
);
const ip = process.argv[2];
if (ip) {
  const url = "exp://" + ip + ":8091";
  const qr = toQR(url),
    n = Math.sqrt(qr.length);
  let path = "";
  qr.forEach((dark, i) => {
    if (dark)
      path += "M" + ((i % n) + 4) + " " + (Math.floor(i / n) + 4) + "h1v1h-1Z";
  });
  writeFileSync(
    dir + "/Expo-Go.svg",
    '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="480" viewBox="0 0 420 480"><rect width="100%" height="100%" fill="white"/><text x="210" y="46" font-family="sans-serif" font-size="22" text-anchor="middle" fill="#10513E">Shop Stock · Expo Go</text><svg x="0" y="48" width="420" height="388" viewBox="0 0 ' +
      (n + 8) +
      " " +
      (n + 8) +
      '"><path fill="#163C30" d="' +
      path +
      '"/></svg><text x="210" y="452" text-anchor="middle" font-family="sans-serif" font-size="18">' +
      url +
      "</text></svg>",
  );
}
