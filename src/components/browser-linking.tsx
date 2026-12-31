"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type LinkedDevice = { id: string; device_name: string; linked_at: string };
type Pairing = { id: string; code: string; qr: string };

function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

async function hashCode(code: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function BrowserLinking() {
  const router = useRouter();
  const [scan, setScan] = useState<{ id: string; code: string } | null>(null);
  const pairId = scan?.id ?? null;
  const pairCode = scan?.code ?? null;
  const [userId, setUserId] = useState<string | null>(null);
  const [pairing, setPairing] = useState<Pairing | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [devices, setDevices] = useState<LinkedDevice[]>([]);

  const loadDevices = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) return;
    const { data, error: requestError } = await supabase.rpc("list_browser_pairings");
    if (requestError) setError(requestError.message);
    else setDevices((data ?? []) as LinkedDevice[]);
  }, []);

  useEffect(() => {
    const restorePairing = () => {
      const url = new URL(window.location.href);
      const fragment = new URLSearchParams(url.hash.slice(1));
      const query = url.searchParams;
      let candidate = {
        id: fragment.get("pair") ?? query.get("pair") ?? "",
        code: fragment.get("code") ?? query.get("code") ?? "",
      };
      if (!candidate.id || !candidate.code) {
        try {
          candidate = JSON.parse(sessionStorage.getItem("afrolink-pending-pairing") ?? "null") ?? candidate;
        } catch (cause) {
          console.error("Could not restore the Afrolink pairing request.", cause);
        }
      }
      if (!candidate.id || !candidate.code) return;
      sessionStorage.setItem("afrolink-pending-pairing", JSON.stringify(candidate));
      if (url.hash || query.has("pair") || query.has("code")) window.history.replaceState(null, "", "/link");
      setScan(candidate);
    };
    const timer = window.setTimeout(restorePairing, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    void supabase.auth.getUser().then(({ data, error: authError }) => {
      if (authError) setError(authError.message);
      setUserId(data.user?.id ?? null);
      if (data.user) void loadDevices();
    });
  }, [loadDevices]);

  useEffect(() => {
    if (!pairing) return;
    let active = true;
    const supabase = createClient();
    if (!supabase) return;
    const poll = async () => {
      const { data, error: requestError } = await supabase.rpc("check_browser_pairing", {
        p_pairing_id: pairing.id,
        p_code: pairing.code,
      });
      if (!active) return;
      if (requestError) {
        setError(requestError.message);
        return;
      }
      if (data === "linked") setStatus("Approved on your phone. This browser is now listed as a linked device.");
      else if (data === "expired") setStatus("This QR code expired. Create a new one to try again.");
      else if (data === "revoked") setStatus("This device link was revoked.");
      else if (data === "invalid") setStatus("This pairing code is no longer valid.");
      else return;
      window.clearInterval(timer);
    };
    const timer = window.setInterval(() => void poll(), 1800);
    void poll();
    return () => { active = false; window.clearInterval(timer); };
  }, [pairing]);

  async function createPairing() {
    const supabase = createClient();
    if (!supabase) { setError("Connect Supabase to link a browser."); return; }
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const code = randomCode();
      const userAgent = navigator.userAgent;
      const name = /Windows/i.test(userAgent) ? "Windows browser" : /Macintosh|Mac OS/i.test(userAgent) ? "Mac browser" : /Linux/i.test(userAgent) ? "Linux browser" : "Afrolink web browser";
      const { data: id, error: requestError } = await supabase.rpc("create_browser_pairing", {
        p_code_hash: await hashCode(code),
        p_device_name: name,
      });
      if (requestError) throw requestError;
      const url = new URL("/link", window.location.origin);
      url.hash = new URLSearchParams({ pair: id, code }).toString();
      const qr = await QRCode.toDataURL(url.toString(), {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 280,
        color: { dark: "#24132f", light: "#ffffff" },
      });
      setPairing({ id, code, qr });
      setStatus("Waiting for approval. This QR code expires after five minutes.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create a browser pairing code.");
    } finally {
      setBusy(false);
    }
  }

  async function approvePairing() {
    if (!pairId || !pairCode) return;
    const supabase = createClient();
    if (!supabase) { setError("Connect Supabase before approving a browser."); return; }
    setBusy(true);
    setError("");
    const { error: requestError } = await supabase.rpc("approve_browser_pairing", {
      p_pairing_id: pairId,
      p_code: pairCode,
    });
    if (requestError) setError(requestError.message);
    else {
      setStatus("Browser approved and linked. Sign in on that browser separately to use Afrolink there.");
      sessionStorage.removeItem("afrolink-pending-pairing");
      await loadDevices();
      router.replace("/link");
    }
    setBusy(false);
  }

  async function revokeDevice(id: string) {
    const supabase = createClient();
    if (!supabase) return;
    setBusy(true);
    setError("");
    const { data, error: requestError } = await supabase.rpc("revoke_browser_pairing", { p_pairing_id: id });
    if (requestError) setError(requestError.message);
    else if (!data) setError("That linked browser could not be found.");
    else await loadDevices();
    setBusy(false);
  }

  const invalidPair = Boolean(pairId && (!pairCode || !/^[A-Za-z0-9_-]{43}$/.test(pairCode) || !/^[0-9a-f-]{36}$/i.test(pairId)));
  const visibleError = invalidPair ? "That Afrolink pairing link is invalid." : error;

  if (pairId) {
    return <div className="section-page browser-link-page">
      <span className="eyebrow">AFROLINK WEB LINK</span>
      <h1>Approve this browser.</h1>
      <p className="section-lede">Only approve a QR code you just scanned from a browser you control.</p>
      {visibleError && <p className="feed-error" role="alert">{visibleError}</p>}
      {status && <p className="pairing-status" role="status">{status}</p>}
      {!userId ? <div className="link-card"><p>Sign in to Afrolink on this device to approve the browser link.</p><Link className="button" href="/login?next=%2Flink">Sign in to approve</Link></div>
        : <div className="link-card"><p>Approval links this browser to your Afrolink account. It does not copy your sign-in session or password.</p><button className="button" disabled={busy || Boolean(status) || invalidPair} onClick={() => void approvePairing()}>{busy ? "Approving…" : "Approve browser"}</button></div>}
      <button className="section-action" disabled={busy} onClick={() => { sessionStorage.removeItem("afrolink-pending-pairing"); setScan(null); setStatus(""); setError(""); router.replace("/link"); }}>Cancel pairing</button>
    </div>;
  }

  return <div className="section-page browser-link-page">
    <span className="eyebrow">YOUR CONNECTED BROWSERS</span>
    <h1>Link a browser.</h1>
    <p className="section-lede">Create a one-time QR code, scan it with Afrolink on a signed-in device, and approve the browser link.</p>
    {visibleError && <p className="feed-error" role="alert">{visibleError}</p>}
    {pairing ? <div className="link-card pairing-card">
      <Image className="pairing-qr" src={pairing.qr} alt="One-time Afrolink browser pairing QR code" width={280} height={280} unoptimized />
      <p className="pairing-status" role="status">{status}</p>
      <button className="section-action" disabled={busy} onClick={() => { setPairing(null); setStatus(""); }}>Cancel QR code</button>
    </div> : <button className="button" disabled={busy} onClick={() => void createPairing()}>{busy ? "Preparing secure QR…" : "Create pairing QR code"}</button>}

    <section className="linked-devices">
      <h2>Linked browsers</h2>
      {!userId ? <p>Sign in to Afrolink on this device to review or revoke browsers linked to your account.</p>
        : devices.length === 0 ? <p>No approved browser links yet.</p>
          : devices.map((device) => <article className="linked-device" key={device.id}>
            <div><b>{device.device_name}</b><small>Linked {new Date(device.linked_at).toLocaleString()}</small></div>
            <button className="device-revoke" disabled={busy} onClick={() => void revokeDevice(device.id)}>Revoke</button>
          </article>)}
    </section>
    <div className="lan-notice"><b>Session safety</b><p>Afrolink does not put access or refresh tokens in QR codes. Pairing records device approval only; each browser must sign in separately. Removing a pairing record does not remotely log out an independent browser session; use Log out on that browser too.</p></div>
  </div>;
}
