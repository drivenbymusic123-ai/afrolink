"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type EditableProfile = { display_name: string; username: string; bio: string; country: string; city: string | null; website: string | null };

export function EditProfile() {
  const [supabase] = useState(() => createClient());
  const [profile, setProfile] = useState<EditableProfile | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(() => supabase !== null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getUser().then(async ({ data, error: authError }) => {
      if (!active) return;
      if (authError) { setError(authError.message); setLoading(false); return; }
      if (!data.user) { setLoading(false); return; }
      setUserId(data.user.id);
      const result = await supabase.from("profiles").select("display_name,username,bio,country,city,website").eq("id", data.user.id).maybeSingle();
      if (!active) return;
      if (result.error) setError(result.error.message);
      else setProfile(result.data);
      setLoading(false);
    });
    return () => { active = false; };
  }, [supabase]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!supabase || !userId) { setError("Log in to edit your profile."); return; }
    const websiteInput = String(form.get("website") ?? "").trim();
    if (websiteInput && !/^https?:\/\//i.test(websiteInput)) {
      setError("Website links must start with https:// or http://.");
      return;
    }
    setBusy(true);
    setError("");
    setSaved(false);
    const updates = {
      display_name: String(form.get("display_name") ?? "").trim(),
      bio: String(form.get("bio") ?? "").trim(),
      country: String(form.get("country") ?? ""),
      city: String(form.get("city") ?? "").trim() || null,
      website: websiteInput || null,
    };
    const { error: updateError } = await supabase.from("profiles").update(updates).eq("id", userId);
    if (updateError) setError(updateError.message);
    else { setProfile((current) => current ? { ...current, ...updates } : current); setSaved(true); }
    setBusy(false);
  }

  return <div className="create-page">
    <Link className="back-link" href="/profile"><ArrowLeft size={17} /> Back to your profile</Link>
    <div className="create-heading"><span className="eyebrow">YOUR PROFILE, YOUR WAY</span><h1>Edit profile.</h1><p>Share a little about yourself with the Afrolink community.</p></div>
    {!supabase && <div className="setup-banner">Connect Supabase to edit your profile.</div>}
    {!loading && !userId && <div className="setup-banner">Log in to edit your profile. <Link href="/login">Log in</Link> or <Link href="/signup">create an account</Link>.</div>}
    {loading && <div className="loading-shimmer profile-skeleton" />}
    {profile && <form className="create-form" onSubmit={(event) => void save(event)}>
      <label className="profile-edit-field">Username<input value={`@${profile.username}`} readOnly /></label>
      <label className="profile-edit-field">Display name<input name="display_name" defaultValue={profile.display_name} required maxLength={60} /></label>
      <label className="profile-edit-field">Biography<textarea name="bio" defaultValue={profile.bio} maxLength={300} rows={4} placeholder="A few words about you" /></label>
      <label className="profile-edit-field">Country<select name="country" defaultValue={profile.country}><option value="">Choose country</option>{["Nigeria", "Ghana", "Kenya", "South Africa", "Uganda", "Tanzania", "Rwanda", "Senegal", "Other"].map((country) => <option key={country}>{country}</option>)}</select></label>
      <label className="profile-edit-field">City (optional)<input name="city" defaultValue={profile.city ?? ""} maxLength={100} /></label>
      <label className="profile-edit-field">Website (optional)<input name="website" type="url" defaultValue={profile.website ?? ""} placeholder="https://example.com" maxLength={300} /></label>
      {error && <p className="form-message" role="alert">{error}</p>}
      {saved && <p className="success-message" role="status">Your profile has been updated.</p>}
      <button className="button create-submit" type="submit" disabled={busy}>{busy ? "Saving…" : "Save changes"} <ArrowRight size={17} /></button>
    </form>}
  </div>;
}
