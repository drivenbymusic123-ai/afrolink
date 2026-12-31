import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaRegistration } from "@/components/pwa-registration";

export const metadata: Metadata = {
  title: "Afrolink — Connecting Africa. Sharing the World.",
  description: "Discover, create, connect and share what makes Africa extraordinary.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Afrolink", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/afrolink-icon-192.png", sizes: "192x192", type: "image/png" }, { url: "/afrolink-icon-512.png", sizes: "512x512", type: "image/png" }],
    apple: "/afrolink-icon-192.png",
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#7026D9" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en"><head><script dangerouslySetInnerHTML={{ __html: "try { if (localStorage.getItem('afrolink-theme') === 'dark') document.documentElement.dataset.theme = 'dark'; } catch (error) { console.error('Could not restore the Afrolink theme preference.', error); }" }} /></head><body><PwaRegistration />{children}</body></html>;
}
