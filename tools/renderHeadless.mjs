import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "dist");
const CACHE_DIR = path.join(ROOT_DIR, ".cache", "soundfonts");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};

const HEADLESS_FALLBACK_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Orchestra Engine Headless Renderer</title>
  </head>
  <body>
    <script type="module" src="./headless.js"></script>
  </body>
</html>
`;

function ensureDistBuilt() {
  const headlessHtml = path.join(DIST_DIR, "headless.html");
  if (fs.existsSync(headlessHtml)) return;
  console.error("[headless] dist/headless.html missing — running npm run build once...");
  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
  const res = spawnSync(npmCmd, ["run", "build"], {
    cwd: ROOT_DIR,
    stdio: "inherit",
  });
  if (res.status === 0 && fs.existsSync(headlessHtml)) {
    return;
  }

  console.error(
    "[headless] npm run build did not produce dist/headless.html — running build:headless (esbuild fallback)..."
  );
  const fallbackRes = spawnSync(npmCmd, ["run", "build:headless"], {
    cwd: ROOT_DIR,
    stdio: "inherit",
  });
  const headlessJs = path.join(DIST_DIR, "headless.js");
  if (fallbackRes.status === 0 && fs.existsSync(headlessJs)) {
    fs.mkdirSync(DIST_DIR, { recursive: true });
    fs.writeFileSync(headlessHtml, HEADLESS_FALLBACK_HTML, "utf8");
    return;
  }

  throw new Error(
    `Failed to build ${headlessHtml} via both "npm run build" and "npm run build:headless".`
  );
}

function resolveBrowserLaunchOptions() {
  const exePath = chromium.executablePath();
  if (fs.existsSync(exePath)) {
    return { headless: true };
  }

  const candidatePaths = [
    // Windows Chrome & Edge
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    // macOS Chrome & Edge
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    // Linux Chrome & Chromium
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ];

  const found = candidatePaths.find((p) => fs.existsSync(p));
  if (found) {
    return { headless: true, executablePath: found };
  }

  throw new Error(
    `No Chromium/Chrome binary found (checked Playwright at ${exePath} and system browsers). Run "npx playwright install chromium" first.`
  );
}

function startDistServer(distDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || "/").split("?")[0];
      const relPath = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
      const filePath = path.resolve(distDir, relPath);

      if (!filePath.startsWith(distDir) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        reject(new Error("Failed to bind localhost port for dist server."));
        return;
      }
      resolve({ server, port: addr.port });
    });
  });
}

function getCachePaths(url) {
  const hash = crypto.createHash("sha256").update(url).digest("hex");
  return {
    dataPath: path.join(CACHE_DIR, `${hash}.bin`),
    metaPath: path.join(CACHE_DIR, `${hash}.json`),
  };
}

async function attachSoundfontCacheRoute(page, port) {
  const failedHosts = new Set();

  await page.route("**/*", async (route) => {
    const url = route.request().url();
    if (
      url.startsWith(`http://127.0.0.1:${port}`) ||
      url.startsWith("data:") ||
      url.startsWith("blob:")
    ) {
      await route.continue();
      return;
    }

    const host = new URL(url).host;
    if (failedHosts.has(host) && !host.includes("gleitz")) {
      await route.abort("failed");
      return;
    }

    const { dataPath, metaPath } = getCachePaths(url);
    if (fs.existsSync(dataPath) && fs.existsSync(metaPath)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
        const body = fs.readFileSync(dataPath);
        await route.fulfill({
          status: meta.status || 200,
          headers: {
            "Content-Type": meta.contentType || "application/octet-stream",
            "Access-Control-Allow-Origin": "*",
          },
          body,
        });
        return;
      } catch {
        // Fall through to network fetch if cache read fails
      }
    }

    try {
      const timeoutMs = host.includes("gleitz") ? 12000 : 4000;
      const resp = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      const arrayBuf = await resp.arrayBuffer();
      const body = Buffer.from(arrayBuf);
      const contentType =
        resp.headers.get("content-type") || "application/octet-stream";

      if (resp.ok) {
        fs.writeFileSync(dataPath, body);
        fs.writeFileSync(
          metaPath,
          JSON.stringify({ url, status: resp.status, contentType })
        );
      }

      await route.fulfill({
        status: resp.status,
        headers: {
          "Content-Type": contentType,
          "Access-Control-Allow-Origin": "*",
        },
        body,
      });
    } catch {
      if (!host.includes("gleitz")) {
        failedHosts.add(host);
      }
      await route.abort("failed");
    }
  });
}

export async function renderBatchHeadless(jobs) {
  ensureDistBuilt();
  const launchOptions = resolveBrowserLaunchOptions();
  fs.mkdirSync(CACHE_DIR, { recursive: true });

  const { server, port } = await startDistServer(DIST_DIR);
  let browser = null;

  try {
    browser = await chromium.launch(launchOptions);
    const context = await browser.newContext();
    const page = await context.newPage();
    page.on("console", (msg) => {
      if (msg.type() === "warning") {
        console.error(msg.text());
      }
    });

    await attachSoundfontCacheRoute(page, port);

    await page.goto(`http://127.0.0.1:${port}/headless.html`, {
      waitUntil: "networkidle",
    });
    await page.waitForFunction(() => typeof window.__renderScoreToWav === "function");

    const outputs = [];
    for (const job of jobs) {
      const result = await page.evaluate(
        async ({ plan, opts }) => {
          return await window.__renderScoreToWav(plan, opts);
        },
        { plan: job.plan, opts: job.options || {} }
      );
      outputs.push({
        id: job.id,
        wavBuffer: Buffer.from(result.wavBase64, "base64"),
        stats: result.stats,
      });
    }
    return outputs;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    await new Promise((res) => server.close(() => res()));
  }
}

/**
 * Render a ScorePlan headlessly using Playwright Chromium + OfflineAudioContext.
 */
export async function renderScoreHeadless(scorePlan, options = {}) {
  const [rendered] = await renderBatchHeadless([
    { id: "single", plan: scorePlan, options },
  ]);

  const { wavBuffer, stats } = rendered;
  if (!stats || !Number.isFinite(stats.rms) || stats.rms <= 0) {
    throw new Error("Headless render produced silent or invalid RMS.");
  }
  if (!Number.isFinite(stats.peak) || stats.peak > 1.05) {
    throw new Error(`Headless render peak out of bounds: ${stats?.peak}`);
  }

  return { wavBuffer, stats };
}
