"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { useSyncExternalStore } from "react";
import { ArrowRight, Compass, Globe2, Search, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { EditProfile } from "@/components/edit-profile";
import { BrowserLinking } from "@/components/browser-linking";

type Profile = { id: string; username: string; display_name: string; country: string; bio: string; avatar_url: string | null; cover_url: string | null };
type SearchPost = { id: string; content: string; author: { username: string; display_name: string } | null };

function ExploreSearch() {
  const [term, setTerm] = useState("");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [posts, setPosts] = useState<SearchPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = term.trim().replace(/[%_,]/g, "");
    if (!query) { setError("Enter a name, username or phrase to search."); return; }
    const supabase = createClient();
    if (!supabase) { setError("Connect Supabase to search Afrolink."); return; }
    setLoading(true);
    setSearched(true);
    setError("");
    const [usernameResult, nameResult, postResult] = await Promise.all([
      supabase.from("profiles").select("id,username,display_name,country,bio,avatar_url,cover_url").ilike("username", `%${query}%`).limit(12),
      supabase.from("profiles").select("id,username,display_name,country,bio,avatar_url,cover_url").ilike("display_name", `%${query}%`).limit(12),
      supabase.from("posts").select("id,content,author:profiles!posts_author_id_fkey(username,display_name)").ilike("content", `%${query}%`).order("created_at", { ascending: false }).limit(12),
    ]);
    if (usernameResult.error || nameResult.error || postResult.error) setError(usernameResult.error?.message ?? nameResult.error?.message ?? postResult.error?.message ?? "Search failed.");
    else {
      const profilesById = new Map([...(usernameResult.data ?? []), ...(nameResult.data ?? [])].map((profile) => [profile.id, profile as Profile]));
      setProfiles([...profilesById.values()]);
      setPosts((postResult.data ?? []) as unknown as SearchPost[]);
    }
    setLoading(false);
  }

  return <div className="section-page">
    <span className="eyebrow">FIND YOUR NEXT FAVOURITE</span><h1>Explore Afrolink.</h1><p className="section-lede">Search people and public posts across the community.</p>
    <form className="search-form" onSubmit={(event) => void search(event)}><Search size={18} /><input value={term} onChange={(event) => setTerm(event.target.value)} aria-label="Search people or posts" placeholder="Try a name, username or phrase…" maxLength={100} /><button type="submit" disabled={loading}>{loading ? "Searching…" : "Search"}</button></form>
    {error && <p className="feed-error" role="alert">{error}</p>}
    {searched && !loading && !error && profiles.length === 0 && posts.length === 0 && <div className="section-empty"><Compass size={26} /><h2>No matching profiles or posts</h2><p>Try another name or a shorter search phrase.</p></div>}
    {profiles.length > 0 && <section className="search-results"><h2>People</h2>{profiles.map((profile) => <Link className="search-profile" href={`/@${profile.username}`} key={profile.id}><span className="avatar avatar-medium" style={profile.avatar_url ? { backgroundImage: `url("${profile.avatar_url}")` } : undefined}>{!profile.avatar_url && profile.display_name.slice(0, 1).toUpperCase()}</span><span><b>{profile.display_name}</b><small>@{profile.username}{profile.country ? ` · ${profile.country}` : ""}</small>{profile.bio && <small className="profile-bio">{profile.bio}</small>}</span><ArrowRight size={17} /></Link>)}</section>}
    {posts.length > 0 && <section className="search-results"><h2>Posts</h2>{posts.map((post) => <article className="search-post" key={post.id}><p>{post.content}</p><small>by @{post.author?.username ?? "member"} · {post.author?.display_name ?? "Afrolink member"}</small></article>)}</section>}
  </div>;
}

function PublicProfile({ username }: { username: string }) {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [counts, setCounts] = useState({ posts: 0, followers: 0, following: 0 });
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(() => createClient() !== null);
  const [followingBusy, setFollowingBusy] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    let active = true;
    void (async () => {
      const [profileResult, authResult] = await Promise.all([supabase.from("profiles").select("id,username,display_name,country,bio,avatar_url,cover_url").eq("username", username).maybeSingle(), supabase.auth.getUser()]);
      if (!active) return;
      if (profileResult.error) setError(profileResult.error.message);
      if (!profileResult.data) { setLoading(false); return; }
      setProfile(profileResult.data);
      const viewer = authResult.data.user?.id ?? null;
      setViewerId(viewer);
      const [postCount, followerCount, followingCount, follow] = await Promise.all([
        supabase.from("posts").select("id", { count: "exact", head: true }).eq("author_id", profileResult.data.id),
        supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("followed_id", profileResult.data.id),
        supabase.from("follows").select("followed_id", { count: "exact", head: true }).eq("follower_id", profileResult.data.id),
        viewer ? supabase.from("follows").select("follower_id").eq("follower_id", viewer).eq("followed_id", profileResult.data.id).maybeSingle() : Promise.resolve({ data: null, error: null }),
      ]);
      if (!active) return;
      const countError = postCount.error ?? followerCount.error ?? followingCount.error ?? follow.error;
      if (countError) setError(countError.message);
      setCounts({ posts: postCount.count ?? 0, followers: followerCount.count ?? 0, following: followingCount.count ?? 0 });
      setIsFollowing(Boolean(follow.data));
      setLoading(false);
    })();
    return () => { active = false; };
  }, [username]);

  async function toggleFollow() {
    if (!profile) return;
    if (!viewerId) { router.push(`/login?next=/@${encodeURIComponent(username)}`); return; }
    const supabase = createClient();
    if (!supabase) return;
    setFollowingBusy(true);
    const result = isFollowing
      ? await supabase.from("follows").delete().eq("follower_id", viewerId).eq("followed_id", profile.id)
      : await supabase.from("follows").insert({ follower_id: viewerId, followed_id: profile.id });
    if (result.error) setError(result.error.message);
    else {
      setIsFollowing(!isFollowing);
      setCounts((value) => ({ ...value, followers: value.followers + (isFollowing ? -1 : 1) }));
    }
    setFollowingBusy(false);
  }

  return <div className="section-page profile-page">
    {loading ? <div className="loading-shimmer profile-skeleton" /> : !profile ? <div className="section-empty"><Users size={27} /><h2>Profile not found</h2><p>This username may not exist.</p><Link className="button" href="/explore">Explore Afrolink</Link></div> : <>
      <div className="profile-cover">{profile.cover_url && <Image src={profile.cover_url} alt="" fill unoptimized sizes="100vw" />}</div>
      <div className="profile-heading"><span className="avatar profile-avatar" style={profile.avatar_url ? { backgroundImage: `url("${profile.avatar_url}")` } : undefined}>{!profile.avatar_url && profile.display_name.slice(0, 1).toUpperCase()}</span><div className="profile-buttons">{viewerId === profile.id ? <Link className="profile-follow" href="/edit-profile">Edit profile</Link> : <button className={isFollowing ? "profile-follow following" : "profile-follow"} onClick={() => void toggleFollow()} disabled={followingBusy}>{isFollowing ? "Following" : "Follow"}</button>}</div></div>
      <h1 className="profile-name">{profile.display_name}</h1><p className="profile-handle">@{profile.username}{profile.country && <> <span>·</span> {profile.country}</>}</p>
      {profile.bio && <p className="profile-description">{profile.bio}</p>}
      <div className="profile-stats"><span><b>{counts.posts}</b> posts</span><span><b>{counts.followers}</b> followers</span><span><b>{counts.following}</b> following</span></div>
      {error && <p className="feed-error" role="alert">{error}</p>}
      <div className="section-empty profile-empty"><span className="empty-illustration">✦</span><h2>Posts will show here</h2><p>There are no posts to display yet.</p></div>
    </>}
  </div>;
}

function Marketplace() {
  function openMarketplace() {
    const playUrl = "https://play.google.com/store/apps/details?id=com.kampusx.app";
    if (/Android/i.test(navigator.userAgent)) {
      window.location.href = "market://details?id=com.kampusx.app";
      window.setTimeout(() => { if (!document.hidden) window.location.href = playUrl; }, 1200);
    } else {
      window.open(playUrl, "_blank", "noopener,noreferrer");
    }
  }
  return <div className="marketplace-page"><span className="marketplace-kicker">A SEPARATE KAMPUSX EXPERIENCE</span><div className="marketplace-orb">↗</div><h1>Discover more<br /><span>with KampusX.</span></h1><p>Find buying and selling opportunities through KampusX, a separate application. Afrolink does not process purchases or payments.</p><button className="button" onClick={openMarketplace}>Explore marketplace <ArrowRight size={18} /></button><a className="marketplace-text-link" href="https://play.google.com/store/apps/details?id=com.kampusx.app" target="_blank" rel="noreferrer">View the KampusX app on Google Play</a><div className="marketplace-disclaimer"><Globe2 size={16} /> You&apos;ll leave Afrolink to visit KampusX on Google Play.</div></div>;
}

function themeSubscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("afrolink-theme-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("afrolink-theme-change", onChange);
  };
}

function readTheme() {
  return window.localStorage.getItem("afrolink-theme") === "dark";
}

function SettingsPage() {
  const dark = useSyncExternalStore(themeSubscribe, readTheme, () => false);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  function toggle() {
    const next = !dark;
    document.documentElement.dataset.theme = next ? "dark" : "light";
    window.localStorage.setItem("afrolink-theme", next ? "dark" : "light");
    window.dispatchEvent(new Event("afrolink-theme-change"));
  }
  return <div className="section-page"><span className="eyebrow">MAKE IT YOURS</span><h1>Settings.</h1><p className="section-lede">Your preferences and account controls.</p><section className="settings-card"><div><b>Appearance</b><small>Switch between light and dark mode on this device.</small></div><button className={dark ? "theme-switch theme-switch-on" : "theme-switch"} aria-pressed={dark} onClick={toggle}><span />{dark ? "Dark" : "Light"}</button></section><Link className="settings-link" href="/edit-profile"><span><b>Edit profile</b><small>Update the profile people see.</small></span><ArrowRight size={17} /></Link><Link className="settings-link" href="/link"><span><b>Linked browsers</b><small>Approve or revoke browser-device links.</small></span><ArrowRight size={17} /></Link><Link className="settings-link" href="/community-guidelines"><span><b>Community guidelines</b><small>Learn how we keep Afrolink welcoming.</small></span><ArrowRight size={17} /></Link><p className="settings-note">More account, privacy and notification controls will be added as their backend workflows are implemented.</p></div>;
}

export function SectionContent({ section }: { section: string }) {
  if (section === "explore") return <ExploreSearch />;
  if (section === "link") return <BrowserLinking />;
  if (section === "marketplace") return <Marketplace />;
  if (section === "messages") return <LanChatInfo />;
  if (section === "install") return <InstallGuide />;
  if (section === "settings") return <SettingsPage />;
  if (section === "edit-profile") return <EditProfile />;
  if (section === "profile") return <ProfileShortcut />;
  if (section.startsWith("@")) return <PublicProfile username={section.slice(1).toLowerCase()} />;
  if (section === "community-guidelines") return <Guidelines />;
  const titles: Record<string, { eyebrow: string; title: string; copy: string }> = {
    stories: { eyebrow: "MOMENTS THAT LAST A DAY", title: "Stories are on the way.", copy: "The story data foundation is ready. Story uploads, viewing and expiry controls still need to be built." },
    trending: { eyebrow: "WHAT PEOPLE ARE TALKING ABOUT", title: "Trending is coming next.", copy: "Afrolink will show trends based on real activity once the engagement and country-ranking views are in place. We don't publish fabricated trend counts." },
    communities: { eyebrow: "FIND YOUR PEOPLE", title: "Communities are coming next.", copy: "The database foundation for creating and joining communities is in place. Community discovery, moderation and posts are not available yet." },
    notifications: { eyebrow: "STAY IN THE LOOP", title: "Notifications are coming next.", copy: "The notification data model is ready. Activity delivery, preferences and real-time updates are not available yet." },
    privacy: { eyebrow: "YOUR DATA, YOUR CHOICES", title: "Privacy information.", copy: "Afrolink is an early product starter. Do not submit sensitive personal information. Before public launch, publish a jurisdiction-specific privacy notice describing live data collection, retention, processors and user rights." },
    terms: { eyebrow: "A FEW IMPORTANT DETAILS", title: "Terms of service.", copy: "This starter is not a production service and these project notes are not a binding legal agreement. A complete, reviewed terms of service must be published before launch." },
  };
  const details = titles[section] ?? { eyebrow: "AFROLINK", title: "This page is being built.", copy: "This product area is not available yet. The app will be expanded in stages; no non-working controls are presented as live features." };
  return <div className="section-page"><span className="eyebrow">{details.eyebrow}</span><h1>{details.title}</h1><p className="section-lede">{details.copy}</p><Link className="button" href="/home">Back to home <ArrowRight size={17} /></Link></div>;
}

function LanChatInfo() {
  return <div className="section-page lan-info">
    <span className="eyebrow">LOCAL FIRST, INTERNET OPTIONAL</span>
    <h1>Chat on the same Wi-Fi.</h1>
    <p className="section-lede">One person runs a local chat room from a Windows, Mac or Linux computer. Friends on the same Wi-Fi or phone hotspot join from their phones or computers using the host address and room code.</p>
    <div className="lan-steps"><article><span>01</span><div><b>Choose a host computer</b><p>Install Afrolink and its packages while online, then connect the host and guests to the same private Wi-Fi or hotspot.</p></div></article><article><span>02</span><div><b>Start the local room</b><p>From the Afrolink project folder, run <code>npm run lan-chat</code>. The terminal displays a local web address and a temporary room code.</p></div></article><article><span>03</span><div><b>Join and make groups</b><p>Open the host’s local address on each device, enter the room code, and create or join group chats. Internet access is not used for the local room.</p></div></article></div>
    <div className="lan-notice"><b>Important for this first version</b><p>The host is a computer running the Afrolink server; phones and tablets join it in their browser. Messages are held in memory and disappear when the host stops the server. The room is not end-to-end encrypted—use a trusted network and don’t share sensitive information.</p></div>
    <Link className="section-action" href="/install">Install Afrolink on your device <ArrowRight size={16} /></Link>
    <p className="settings-note">This local room is separate from online private messaging, which is not implemented yet.</p>
  </div>;
}

function InstallGuide() {
  return <div className="section-page install-guide">
    <span className="eyebrow">AFROLINK, ON YOUR DEVICES</span><h1>Install Afrolink.</h1>
    <p className="section-lede">Afrolink is a responsive web app that can be installed from a supported browser. Open the secure Afrolink website online once, then launch it like an app.</p>
    <div className="install-platforms">
      <article><b>Android</b><p>Open Afrolink in Chrome, then choose <strong>Install app</strong> or <strong>Add to Home screen</strong> from the browser menu.</p></article>
      <article><b>iPhone &amp; iPad</b><p>Open Afrolink in Safari, tap <strong>Share</strong>, then choose <strong>Add to Home Screen</strong>.</p></article>
      <article><b>Windows</b><p>Open Afrolink in Edge or Chrome and choose <strong>Install this site as an app</strong> from the address-bar or browser menu.</p></article>
      <article><b>macOS</b><p>Open Afrolink in Safari and choose <strong>File → Add to Dock</strong>, or use Chrome’s <strong>Install page as app</strong> option.</p></article>
    </div>
    <div className="lan-notice"><b>Web app, not store packages</b><p>This build is an installable PWA, not a signed Android APK, Windows installer, Mac app bundle, or App Store release. It needs a secure HTTPS website for installation; LAN chat is a separate local mode hosted by a computer on your Wi-Fi.</p></div>
    <Link className="button" href="/home">Open Afrolink <ArrowRight size={17} /></Link>
  </div>;
}

function ProfileShortcut() {
  const [username, setUsername] = useState("");
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: profile } = await supabase.from("profiles").select("username").eq("id", data.user.id).maybeSingle();
      if (profile?.username) setUsername(profile.username);
    });
  }, []);
  return username ? <PublicProfile username={username} /> : <div className="section-page"><span className="eyebrow">YOUR AFROLINK PROFILE</span><h1>Your profile.</h1><p className="section-lede">Log in to open your profile, or create an account to start your corner.</p><div className="profile-cta"><Link className="button" href="/login">Log in</Link><Link className="section-action" href="/signup">Create account <ArrowRight size={16} /></Link></div></div>;
}

function Guidelines() {
  return <div className="section-page legal-page"><span className="eyebrow">OUR COMMUNITY</span><h1>Community guidelines.</h1><p className="section-lede">Afrolink should be a place where people can share ideas, culture and everyday life with dignity.</p><h2>Be respectful</h2><p>Do not harass, threaten, dox or target people with hateful or abusive content. Respect boundaries and differing perspectives.</p><h2>Share responsibly</h2><p>Only post content you have the right to share. Do not impersonate people, spread scams, or share private information without consent.</p><h2>Help keep the space safe</h2><p>Report content that breaks these expectations. Reports need a human review process before this product is suitable for public launch.</p><p className="settings-note">These initial guidelines are not a substitute for a full, locally reviewed safety and moderation policy.</p></div>;
}
