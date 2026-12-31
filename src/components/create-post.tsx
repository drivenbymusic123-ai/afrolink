"use client";

import Link from "next/link";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { ArrowLeft, ImagePlus, Video } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function CreatePost() {
  const [userId, setUserId] = useState<string | null>(null);
  const [configured] = useState(() => createClient() !== null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    void supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    setError("");
    if (!selected) { setFile(null); return; }
    const supported = ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/quicktime"];
    if (!supported.includes(selected.type)) { setFile(null); setError("Choose a JPG, PNG, WebP, GIF, MP4 or MOV file."); return; }
    const maxBytes = selected.type.startsWith("video/") ? 100 * 1024 * 1024 : 15 * 1024 * 1024;
    if (selected.size > maxBytes) { setFile(null); setError(selected.type.startsWith("video/") ? "Videos must be 100 MB or smaller." : "Images must be 15 MB or smaller."); return; }
    setFile(selected);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setError("");
    setSuccess(false);
    if (!configured) { setError("Connect Supabase before creating posts. See the setup steps in README."); return; }
    if (!userId) { setError("Log in to create a post."); return; }
    const form = new FormData(event.currentTarget);
    const content = String(form.get("content") ?? "").trim();
    if (!content && !file) { setError("Add some text or choose a photo/video to share."); return; }
    const supabase = createClient();
    if (!supabase) { setError("Supabase is not configured."); return; }
    setBusy(true);
    let mediaUrl: string | null = null;
    let storagePath: string | null = null;
    if (file) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      storagePath = `${userId}/${crypto.randomUUID()}-${safeName}`;
      const { data: uploaded, error: uploadError } = await supabase.storage.from("media").upload(storagePath, file, { contentType: file.type, upsert: false });
      if (uploadError) { setError(`Upload failed: ${uploadError.message}`); setBusy(false); return; }
      mediaUrl = supabase.storage.from("media").getPublicUrl(uploaded.path).data.publicUrl;
    }
    const { error: insertError } = await supabase.from("posts").insert({ author_id: userId, content, media_url: mediaUrl, media_type: file ? file.type.startsWith("video/") ? "video" : "image" : null });
    if (insertError) {
      if (storagePath) {
        const { error: cleanupError } = await supabase.storage.from("media").remove([storagePath]);
        if (cleanupError) setError(`Post failed: ${insertError.message}. Uploaded file cleanup also failed: ${cleanupError.message}`);
        else setError(`Post failed: ${insertError.message}`);
      } else setError(`Post failed: ${insertError.message}`);
      setBusy(false);
      return;
    }
    setSuccess(true);
    setBusy(false);
    formElement.reset();
    setFile(null);
  }

  return <div className="create-page">
    <Link className="back-link" href="/home"><ArrowLeft size={17} /> Back to your feed</Link>
    <div className="create-heading"><span className="eyebrow">MAKE SOMETHING YOURS</span><h1>Share a moment.</h1><p>Say what is on your mind or share something worth seeing.</p></div>
    {!configured && <div className="setup-banner" role="status">Connect a Supabase project to publish posts. See <Link href="/">the setup instructions in README</Link>.</div>}
    {!userId && configured && <div className="setup-banner">You need an Afrolink account to post. <Link href="/login">Log in</Link> or <Link href="/signup">create an account</Link>.</div>}
    <form className="create-form" onSubmit={(event) => void submit(event)}>
      <label className="create-label" htmlFor="post-content">Your post</label>
      <textarea id="post-content" name="content" placeholder="What would you like to share?" maxLength={5000} rows={6} />
      <div className="upload-card"><div className="upload-symbol"><ImagePlus size={19} /></div><div className="upload-copy"><b>Add a photo or video</b><span>JPG, PNG, WebP, GIF, MP4 or MOV</span><span>Up to 15 MB for images and 100 MB for video</span></div><label className="upload-button">{file ? "Change file" : "Choose file"}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime" onChange={chooseFile} /></label></div>
      {file && <div className="selected-file"><span>{file.type.startsWith("video/") ? <Video size={17} /> : <ImagePlus size={17} />}{file.name}</span><button type="button" onClick={() => setFile(null)}>Remove</button></div>}
      <p className="create-guidance">Be kind. Only share media you have the right to post.</p>
      {error && <p className="form-message" role="alert">{error}</p>}
      {success && <p className="success-message" role="status">Your post has been shared.</p>}
      <button className="button create-submit" type="submit" disabled={busy || !userId}>{busy ? "Sharing…" : "Share post"}</button>
    </form>
  </div>;
}
