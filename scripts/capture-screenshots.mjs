import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "site-output");
const SHOTS = "/workspace/kevin-canon/web/screenshots/billmystack";
fs.mkdirSync(SHOTS, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  let filePath = path.join(OUT, urlPath.endsWith("/") ? urlPath + "index.html" : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(OUT, "index.html");
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Connection": "close" });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

const pages = [
  { name: "home", route: "/" },
  { name: "automation", route: "/calculators/automation/" },
  { name: "ai-voice", route: "/calculators/ai-voice-agents/" },
  { name: "cloud-hosting", route: "/calculators/cloud-hosting/" },
  { name: "compare-50k", route: "/compare/make-vs-zapier-50k-tasks/" }
];

try {
  for (const p of pages) {
    for (const vp of [{ tag: "desktop", size: "1440,900" }, { tag: "mobile", size: "390,844" }]) {
      const outPath = path.join(SHOTS, `${p.name}-${vp.tag}.png`);
      await execFileAsync("/usr/bin/google-chrome", [
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        "--hide-scrollbars",
        "--virtual-time-budget=2500",
        `--window-size=${vp.size}`,
        `--screenshot=${outPath}`,
        base + p.route
      ]);
      console.log("Captured", outPath);
    }
  }
} finally {
  server.close();
}
