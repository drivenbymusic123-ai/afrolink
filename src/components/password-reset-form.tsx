"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function PasswordResetForm({ update = false }: { update?: boolean }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const supabase = createClient();
    if (!supabase) { setMessage("Authentication isn’t connected yet. Add the Supabase environment variables to get started."); return; }
    setBusy(true);
    setMessage("");
    if (update) {
      const password = String(form.get("password") ?? "");
      const { error } = await supabase.auth.updateUser({ password });
      if (error) setMessage(error.message);
      else { setMessage("Your password has been updated. You can log in with it now."); formElement.reset(); }
    } else {
      const email = String(form.get("email") ?? "").trim();
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/update-password` });
      if (error) setMessage(error.message);
      else setMessage("If an account matches that email, a password-reset link is on its way.");
    }
    setBusy(false);
  }

  return <main className="reset-page"><Link className="brand" href="/"><span className="brand-mark">a</span>afrolink<span className="brand-period">.</span></Link><section className="reset-card"><Link className="back-link" href="/login"><ArrowLeft size={16} /> Back to log in</Link><span className="eyebrow">{update ? "SECURE YOUR ACCOUNT" : "ACCOUNT RECOVERY"}</span><h1>{update ? "Choose a new password." : "Forgot your password?"}</h1><p>{update ? "Enter a new password with at least eight characters." : "Enter the email on your account and we’ll send a reset link."}</p><form onSubmit={(event) => void submit(event)}>{update ? <label>New password<input name="password" type="password" autoComplete="new-password" minLength={8} required /></label> : <label>Email address<input name="email" type="email" autoComplete="email" required /></label>}<button className="button" type="submit" disabled={busy}>{busy ? "Please wait…" : update ? "Update password" : "Send reset link"} <ArrowRight size={17} /></button>{message && <p className="form-message" role="status">{message}</p>}</form></section></main>;
}
