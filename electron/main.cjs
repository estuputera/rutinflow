const { app, BrowserWindow, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const LIVE_URL = process.env.RUTINFLOW_URL || "https://rutinflowapp.vercel.app";

const OFFLINE_HTML = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>RutinFlow — Koneksi Terputus</title>
  <style>
    body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#F4F7FB; color:#0F172A; display:flex; align-items:center; justify-content:center; min-height:100vh; }
    .card { background:#fff; border:1px solid #E2E8F0; border-radius:24px; padding:32px; max-width:380px; text-align:center; box-shadow:0 10px 30px rgba(15,23,42,.08); }
    h1 { font-size:20px; margin:0 0 8px; }
    p { font-size:13px; color:#64748B; line-height:1.5; margin:0 0 20px; }
    button { background:#2563EB; color:#fff; border:none; border-radius:999px; padding:10px 22px; font-weight:700; font-size:13px; cursor:pointer; }
    button:hover { background:#1D4ED8; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Tidak Ada Koneksi Internet</h1>
    <p>RutinFlow membutuhkan internet untuk sinkronisasi otomatis dengan Supabase Cloud.</p>
    <button onclick="location.href='${LIVE_URL}'">Coba Lagi</button>
  </div>
</body>
</html>`;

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

  // Fallback rapi jika dibuka saat laptop sedang offline
  win.webContents.on("did-fail-load", (_event, errorCode, _desc, validatedURL) => {
    if (errorCode === -3) return; // Aborted navigation (normal)
    if (validatedURL && validatedURL.startsWith("data:")) return;
    void win.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent(OFFLINE_HTML)}`
    );
  });

  // Auto-update langsung dari URL Vercel — cukup install Desktop App 1x selamanya
  await win.loadURL(LIVE_URL);

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.startsWith(LIVE_URL) ||
      url.startsWith("http://127.0.0.1") ||
      url.startsWith("http://localhost")
    ) {
      return { action: "allow" };
    }
    shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
