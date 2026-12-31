"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type AuthMode = "login" | "signup";

export function AuthForm({ mode }: { mode: AuthMode }) {
  const isSignup = mode === "signup";
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  const searchParams = useSearchParams();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const supabase = createClient();
    if (!supabase) {
      setMessage("Authentication isn’t connected yet. Add the Supabase environment variables to get started.");
      setBusy(false);
      return;
    }

    const result = isSignup
      ? await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/home`, data: { username: String(data.get("username") ?? "").trim().toLowerCase(), display_name: String(data.get("displayName") ?? "").trim(), country: String(data.get("country") ?? "") } },
        })
      : await supabase.auth.signInWithPassword({ email, password });

    if (result.error) {
      setMessage(result.error.message);
    } else if (isSignup && !result.data.session) {
      setMessage("Check your email to confirm your account, then come back to log in.");
    } else {
      const next = searchParams.get("next");
      router.push(next?.startsWith("/") && !next.startsWith("//") ? next : "/home");
      router.refresh();
    }
    setBusy(false);
  }

  return (
    <main className="auth-page">
      <section className="auth-aside">
        <Link className="brand brand-light" href="/"><span className="brand-mark">a</span>afrolink<span className="brand-period">.</span></Link>
        <div className="auth-aside-copy"><span className="eyebrow">A PLACE TO BELONG</span><h1>There&apos;s a whole world in <span>your corner.</span></h1><p>Find your people, share your perspective and stay close to the things you care about.</p></div>
        <div className="auth-aside-foot">Connecting Africa. Sharing the World.</div>
      </section>
      <section className="auth-main">
        <Link className="back-link" href="/"><ArrowLeft size={17} /> Back to home</Link>
        <div className="auth-card">
          <span className="eyebrow">{isSignup ? "YOUR STORY STARTS HERE" : "GOOD TO HAVE YOU BACK"}</span>
          <h2>{isSignup ? "Create your account" : "Welcome back."}</h2>
          <p className="auth-subtitle">{isSignup ? "Join a community made for connection." : "Log in to pick up where you left off."}</p>
          <form onSubmit={handleSubmit} className="auth-form">
            {isSignup && <>
              <label>Display name<input name="displayName" placeholder="How people will know you" autoComplete="name" required maxLength={60} /></label>
              <label>Username<div className="input-prefix"><span>@</span><input name="username" placeholder="yourname" autoComplete="username" required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" title="Use 3–24 letters, numbers, or underscores." /></div></label>
              <label>Country<select name="country" defaultValue="" required><option value="" disabled>Select your country</option><option>Nigeria</option><option>Ghana</option><option>Kenya</option><option>South Africa</option><option>Uganda</option><option>Tanzania</option><option>Rwanda</option><option>Senegal</option><option>Other</option></select></label>
            </>}
            <label>Email address<input name="email" type="email" placeholder="you@example.com" autoComplete="email" required /></label>
            <label>Password<div className="password-field"><input name="password" type={visible ? "text" : "password"} placeholder={isSignup ? "At least 8 characters" : "Your password"} autoComplete={isSignup ? "new-password" : "current-password"} minLength={8} required /><button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
            {!isSignup && <div className="forgot-row"><Link href="/reset-password">Forgot password?</Link></div>}
            {message && <p className="form-message" role="status">{message}</p>}
            <button className="button auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : isSignup ? "Create account" : "Log in"} <ArrowRight size={17} /></button>
          </form>
          <p className="auth-switch">{isSignup ? "Already part of Afrolink?" : "New to Afrolink?"} <Link href={isSignup ? "/login" : "/signup"}>{isSignup ? "Log in" : "Create an account"}</Link></p>
          {isSignup && <p className="fine-print">By joining, you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>}
        </div>
      </section>
    </main>
  );
}
