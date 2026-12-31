import { Feed } from "@/components/feed";
import { PlatformShell } from "@/components/platform-shell";

export default function VideosPage() {
  return <PlatformShell><Feed videosOnly /></PlatformShell>;
}
