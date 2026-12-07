// 수학 문제 은행 — Windows·Mac 데스크톱 앱 (Electron)
const { app, BrowserWindow, shell, Menu } = require("electron");
const path = require("path");

const wwwDir = app.isPackaged ? path.join(process.resourcesPath, "www") : path.join(__dirname, "..", "www");

function createWindow() {
  const win = new BrowserWindow({
    width: 900, height: 1000, minWidth: 380, minHeight: 600,
    title: "수학 문제 은행", backgroundColor: "#f6f7f9",
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.loadFile(path.join(wwwDir, "index.html"));
  // 외부 링크는 기본 브라우저로
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (/^https?:/.test(url)) { e.preventDefault(); shell.openExternal(url); } });
}

if (process.platform === "darwin") {
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: "appMenu" }, { role: "editMenu" }, { role: "viewMenu" }, { role: "windowMenu" }]));
} else {
  Menu.setApplicationMenu(null);
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
