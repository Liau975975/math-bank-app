// 수학 문제 은행 — Windows·Mac 데스크톱 앱 (Electron)
const { app, BrowserWindow, shell, Menu } = require("electron");
const path = require("path");

const APP_URL = "https://liau975975.github.io/math-bank-app/";
const wwwDir = app.isPackaged ? path.join(process.resourcesPath, "www") : path.join(__dirname, "..", "www");

function createWindow() {
  const win = new BrowserWindow({
    width: 900, height: 1000, minWidth: 380, minHeight: 600,
    title: "수학 문제 은행", backgroundColor: "#f6f7f9",
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  // 항상 최신 웹앱을 불러와서 다시 설치하지 않아도 업데이트가 바로 반영되게 함. 인터넷이 없으면 앱 안에 든 버전으로 연다.
  win.loadURL(APP_URL).catch(() => win.loadFile(path.join(wwwDir, "index.html")));
  win.webContents.on("did-fail-load", (_e, code, _d, url, isMain) => { if (isMain && url.startsWith(APP_URL)) win.loadFile(path.join(wwwDir, "index.html")); });
  // 외부 링크는 기본 브라우저로
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (/^https?:/.test(url) && !url.startsWith(APP_URL)) { e.preventDefault(); shell.openExternal(url); } });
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
