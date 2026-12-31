import { writeFile } from "node:fs/promises";

const appUrl = process.env.AFROLINK_APP_URL ?? "https://afrolink.vercel.app";
let parsedUrl;
try {
  parsedUrl = new URL(appUrl);
} catch {
  throw new Error("Set AFROLINK_APP_URL to your deployed Afrolink website URL.");
}
if (parsedUrl.protocol !== "https:" || parsedUrl.pathname !== "/" || parsedUrl.search || parsedUrl.hash) {
  throw new Error("AFROLINK_APP_URL must be an HTTPS website origin, for example https://afrolink.example.com.");
}

await writeFile(
  new URL("../electron-app/afrolink-config.json", import.meta.url),
  `${JSON.stringify({ appUrl: parsedUrl.origin }, null, 2)}\n`,
);
