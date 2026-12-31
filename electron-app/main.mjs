import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, shell } from "electron";

const appDirectory = path.dirname(fileURLToPath(import.meta.url));

function appOrigin() {
  const configPath = path.join(appDirectory, "afrolink-config.json");
  const config = JSON.parse(readFileSync(configPath, "utf8"));
  const appUrl = process.env.AFROLINK_APP_URL || config.appUrl;
  const parsed = new URL(appUrl);
  if (parsed.protocol !== "https:") {
    throw new Error("Afrolink desktop requires an HTTPS AFROLINK_APP_URL.");
  }
  return parsed.origin;
}

async function createWindow() {
  const origin = appOrigin();
  const window = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 360,
    minHeight: 600,
    backgroundColor: "#17121f",
    title: "Afrolink",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    try {
      if (new URL(url).protocol === "https:") void shell.openExternal(url);
    } catch (error) {
      console.error("Could not open external Afrolink link.", error);
    }
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    try {
      const parsedUrl = new URL(url);
      if (parsedUrl.origin !== origin) {
        event.preventDefault();
        if (parsedUrl.protocol === "https:") void shell.openExternal(url);
      }
    } catch (error) {
      event.preventDefault();
      console.error("Blocked an invalid external Afrolink URL.", error);
    }
  });

  await window.loadURL(origin);
}

app.whenReady().then(createWindow).catch((error) => {
  console.error("Afrolink desktop could not start.", error);
  app.quit();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
