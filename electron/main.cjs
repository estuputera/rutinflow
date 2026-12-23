const { app, BrowserWindow, shell } = require("electron");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
};

function startStaticServer(outDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
      let filePath = path.join(outDir, safePath);

      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
      } else if (!fs.existsSync(filePath)) {
        const withIndex = path.join(outDir, safePath, "index.html");
        if (fs.existsSync(withIndex)) {
          filePath = withIndex;
        } else {
          filePath = path.join(outDir, "index.html");
        }
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      });
      fs.createReadStream(filePath).pipe(res);
    });

    const PREFERRED_PORT = 47821;
    let triedFallback = false;

    server.on("error", (err) => {
      if (err && err.code === "EADDRINUSE" && !triedFallback) {
        triedFallback = true;
        server.listen(0, "127.0.0.1");
        return;
      }
      reject(err);
    });

    server.on("listening", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });

    // Gunakan port tetap agar sesi login Supabase tidak hilang tiap buka ulang app desktop
    server.listen(PREFERRED_PORT, "127.0.0.1");
  });
}

let staticServer = null;

async function createWindow() {
  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, "out", "icons", "icon-512.png")
    : path.join(__dirname, "..", "public", "icons", "icon-512.png");

  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 380,
    minHeight: 600,
    title: "RutinFlow",
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const targetUrl = process.env.RUTINFLOW_URL;
  if (targetUrl) {
    await win.loadURL(targetUrl);
  } else {
    const outDir = app.isPackaged
      ? path.join(process.resourcesPath, "out")
      : path.join(__dirname, "..", "out");
    const started = await startStaticServer(outDir);
    staticServer = started.server;
    await win.loadURL(`http://127.0.0.1:${started.port}/`);
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://127.0.0.1") || url.startsWith("http://localhost")) {
      return { action: "allow" };
    }
    shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
