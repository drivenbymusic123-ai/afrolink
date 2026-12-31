import { Suspense } from "react";
import { PlatformShell } from "@/components/platform-shell";
import { SectionContent } from "@/components/section-content";

async function SectionBody({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  return <SectionContent section={section} />;
}

export default function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  return <PlatformShell><Suspense fallback={<div className="section-loading">Opening Afrolink…</div>}><SectionBody params={params} /></Suspense></PlatformShell>;
}
