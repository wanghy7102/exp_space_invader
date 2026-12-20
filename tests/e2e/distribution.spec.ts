import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";

const distDir = resolve("dist");
const mimeTypes: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
};

/** Serve a static directory under a leading- and trailing-slash URL prefix. */
async function startPrefixedServer(
  rootDir: string,
  prefix: string,
): Promise<{ server: Server; url: string }> {
  if (!prefix.startsWith("/") || !prefix.endsWith("/")) {
    throw new Error(`Prefix must start and end with "/": ${prefix}`);
  }
  const resolvedRoot = resolve(rootDir);
  const server = createServer((req, res) => {
    const pathname = new URL(req.url ?? "/", "http://127.0.0.1").pathname;
    if (!pathname.startsWith(prefix)) {
      res.writeHead(404).end("Not found");
      return;
    }
    const relative = pathname.slice(prefix.length) || "index.html";
    const filePath = resolve(resolvedRoot, relative);
    if (!filePath.startsWith(resolvedRoot + sep) && filePath !== resolvedRoot) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    try {
      const target = statSync(filePath).isDirectory()
        ? join(filePath, "index.html")
        : filePath;
      const body = readFileSync(target);
      const contentType =
        mimeTypes[extname(target)] ?? "application/octet-stream";
      res.writeHead(200, { "content-type": contentType }).end(body);
    } catch {
      res.writeHead(404).end("Not found");
    }
  });

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(0, "127.0.0.1", resolveListen);
  });
  const address = server.address();
  if (typeof address !== "object" || address === null) {
    server.close();
    throw new Error("Expected TCP address for distribution test server");
  }
  return { server, url: `http://127.0.0.1:${address.port}${prefix}` };
}

/** Close an ephemeral HTTP server immediately, dropping idle keep-alive sockets. */
function closeServer(server: Server): Promise<void> {
  return new Promise((resolveClose, rejectClose) => {
    server.close((error) => (error ? rejectClose(error) : resolveClose()));
    server.closeAllConnections();
  });
}

/** Collect runtime and asset errors while booting and scoring one opening shot. */
async function verifyHostedPlay(page: Page, url: string): Promise<void> {
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  const badResponses: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("requestfailed", (request) =>
    failedRequests.push(`${request.url()} (${request.failure()?.errorText})`),
  );
  page.on("response", (response) => {
    if (response.status() >= 400) {
      badResponses.push(`${response.status()} ${response.url()}`);
    }
  });

  try {
    await page.goto(`${url}?seed=500`);
    const status = page.getByRole("status");
    await expect(status).toContainText("Ready");
    const fontLoaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return Array.from(document.fonts).some(
        (font) =>
          font.family.includes("Flight Deck") && font.status === "loaded",
      );
    });
    expect(fontLoaded).toBe(true);

    await page.keyboard.press("Enter");
    await expect(status).toContainText("Playing");
    await page.keyboard.press("Space");
    await expect(page.locator("#score")).toHaveText("10");
  } finally {
    expect.soft(pageErrors, "page errors").toEqual([]);
    expect.soft(failedRequests, "failed requests").toEqual([]);
    expect.soft(badResponses, "HTTP >= 400 responses").toEqual([]);
  }
}

test("serves the production build under a repository subpath without asset failures", async ({
  page,
}) => {
  const { server, url } = await startPrefixedServer(
    distDir,
    "/exp_space_invader/",
  );
  try {
    await verifyHostedPlay(page, url);
  } finally {
    await closeServer(server);
  }
});

test("runs from an extracted release zip served under another prefix", async ({
  page,
}) => {
  const tempRoot = mkdtempSync(join(tmpdir(), "space-invader-zip-"));
  const zipPath = join(tempRoot, "space-invader-v1.0.0.zip");
  const extractDir = join(tempRoot, "extracted");
  let server: Server | undefined;
  try {
    execFileSync("zip", ["-r", "-q", zipPath, "."], { cwd: distDir });
    const entries = execFileSync("unzip", ["-Z1", zipPath], {
      encoding: "utf8",
    })
      .trim()
      .split("\n");
    expect(entries).toContain("index.html");
    expect(entries.some((entry) => entry.startsWith("dist/"))).toBe(false);

    execFileSync("unzip", ["-q", zipPath, "-d", extractDir]);
    const hosted = await startPrefixedServer(extractDir, "/hosted/arcade/");
    server = hosted.server;
    await verifyHostedPlay(page, hosted.url);
  } finally {
    if (server) await closeServer(server);
    rmSync(tempRoot, { recursive: true, force: true });
  }
});
