import type { CapacitorConfig } from "@capacitor/cli";

const appUrl = process.env.AFROLINK_APP_URL ?? "https://afrolink.vercel.app";
const parsedUrl = new URL(appUrl);

if (parsedUrl.protocol !== "https:" && parsedUrl.hostname !== "localhost") {
  throw new Error("AFROLINK_APP_URL must use HTTPS (localhost is allowed for development).");
}

const config: CapacitorConfig = {
  appId: "com.afrolink.app",
  appName: "Afrolink",
  webDir: "capacitor-web",
  server: {
    url: parsedUrl.origin,
    cleartext: parsedUrl.protocol !== "https:",
    allowNavigation: [parsedUrl.host],
  },
};

export default config;
