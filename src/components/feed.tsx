"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Bookmark, Heart, MessageCircle, MoreHorizontal, Send, Share2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Post = {
  id: string;
  content: string;
  media_url: string | null;
  media_type: "image" | "video" | null;
  created_at: string;
  author: { id: string; username: string; display_name: string; avatar_url: string | null; country: string } | null;
  likes: { count: number }[];
  comments: { count: number }[];
};

function postedAt(date: string) {
  const elapsed = Math.max(0, Date.now() - new Date(date).getTime());
  const mins = Math.floor(elapsed / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h`;
  return `${Math.floor(mins / 1440)}d`;
}

export function Feed({ videosOnly = false }: { videosOnly?: boolean }) {
  const router = useRouter();
  const [posts, setPosts] = useState<Post[]>([]);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(() => createClient() !== null);
  const [error, setError] = useState(() => createClient() ? "" : "Connect Supabase to load posts. See the setup steps in README.");
  const [tab, setTab] = useState<"for-you" | "following">("for-you");
  const [commenting, setCommenting] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) return;
    const { data: auth } = await supabase.auth.getUser();
    setUserId(auth.user?.id ?? null);
    let query = supabase.from("posts").select("id, content, media_url, media_type, created_at, author:profiles!posts_author_id_fkey(id, username, display_name, avatar_url, country), likes(count), comments(count)").order("created_at", { ascending: false }).limit(30);
    if (videosOnly) query = query.eq("media_type", "video");
    if (tab === "following") {
      if (!auth.user) { setPosts([]); setLoading(false); return; }
      const { data: following, error: followError } = await supabase.from("follows").select("followed_id").eq("follower_id", auth.user.id);
      if (followError) { setError(followError.message); setLoading(false); return; }
      const ids = (following ?? []).map((row) => row.followed_id);
      if (!ids.length) { setPosts([]); setLoading(false); return; }
      query = query.in("author_id", ids);
    }
    const { data, error: feedError } = await query;
    if (feedError) setError(feedError.message);
    else {
      const rows = (data ?? []) as unknown as Post[];
      setPosts(rows);
      if (auth.user && rows.length) {
        const postIds = rows.map((post) => post.id);
        const [likesResult, bookmarksResult] = await Promise.all([
          supabase.from("likes").select("post_id").eq("user_id", auth.user.id).in("post_id", postIds),
          supabase.from("bookmarks").select("post_id").eq("user_id", auth.user.id).in("post_id", postIds),
        ]);
        if (likesResult.error) setError(likesResult.error.message);
        else setLiked(new Set((likesResult.data ?? []).map((row) => row.post_id)));
        if (bookmarksResult.error) setError(bookmarksResult.error.message);
        else setSaved(new Set((bookmarksResult.data ?? []).map((row) => row.post_id)));
      }
    }
    setLoading(false);
  }, [tab, videosOnly]);

  // Supabase reads are asynchronous; the empty-client path returns without changing state.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void loadFeed(); }, [loadFeed]);

  async function toggleLike(postId: string) {
    if (!userId) { router.push("/login?next=/home"); return; }
    const supabase = createClient();
    if (!supabase) return;
    const wasLiked = liked.has(postId);
    setLiked((current) => { const next = new Set(current); if (wasLiked) next.delete(postId); else next.add(postId); return next; });
    setPosts((current) => current.map((post) => post.id === postId ? { ...post, likes: [{ count: (post.likes[0]?.count ?? 0) + (wasLiked ? -1 : 1) }] } : post));
    const result = wasLiked
      ? await supabase.from("likes").delete().eq("user_id", userId).eq("post_id", postId)
      : await supabase.from("likes").insert({ user_id: userId, post_id: postId });
    if (result.error) { setError(result.error.message); await loadFeed(); }
  }

  async function toggleBookmark(postId: string) {
    if (!userId) { router.push("/login?next=/home"); return; }
    const supabase = createClient();
    if (!supabase) return;
    const wasSaved = saved.has(postId);
    const result = wasSaved
      ? await supabase.from("bookmarks").delete().eq("user_id", userId).eq("post_id", postId)
      : await supabase.from("bookmarks").insert({ user_id: userId, post_id: postId });
    if (result.error) { setError(result.error.message); return; }
    setSaved((current) => { const next = new Set(current); if (wasSaved) next.delete(postId); else next.add(postId); return next; });
  }

  async function submitComment(event: FormEvent<HTMLFormElement>, postId: string) {
    event.preventDefault();
    if (!userId) { router.push("/login?next=/home"); return; }
    const input = new FormData(event.currentTarget).get("comment");
    const content = typeof input === "string" ? input.trim() : "";
    if (!content) return;
    const supabase = createClient();
    if (!supabase) return;
    const { error: commentError } = await supabase.from("comments").insert({ post_id: postId, author_id: userId, content });
    if (commentError) setError(commentError.message);
    else { setCommenting(null); await loadFeed(); }
  }

  return (
    <div className="feed-page">
      <div className="feed-heading"><div><span className="eyebrow">{videosOnly ? "SHORTS FROM EVERYWHERE" : "YOUR CORNER OF THE WORLD"}</span><h1>{videosOnly ? "Video stories." : "Good to see you."}</h1><p>{videosOnly ? "Discover video posts shared by the community." : "Catch up with voices across Africa and beyond."}</p></div><Link className="create-button" href="/create"><span>+</span> Create post</Link></div>
      <div className="feed-tabs" role="tablist" aria-label="Feed type">
        <button role="tab" aria-selected={tab === "for-you"} className={tab === "for-you" ? "feed-tab active" : "feed-tab"} onClick={() => { setLoading(true); setTab("for-you"); }}>For you</button>
        <button role="tab" aria-selected={tab === "following"} className={tab === "following" ? "feed-tab active" : "feed-tab"} onClick={() => { setLoading(true); setTab("following"); }}>Following</button>
      </div>
      <section className="feed-list" aria-label="Posts">
        {error && <div className="feed-error" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss error">×</button></div>}
        {loading && <div className="feed-loading"><span className="loading-shimmer" /><span className="loading-shimmer" /><span className="loading-shimmer" /></div>}
        {!loading && posts.length === 0 && <div className="empty-feed"><span className="empty-illustration">✦</span><h2>{tab === "following" ? "Your circle is just getting started." : "Your feed is ready for you."}</h2><p>{tab === "following" ? "Follow a few creators and their posts will show up here." : "Be the first to share a thought, a photo or a little moment from your day."}</p><Link className="button" href={tab === "following" ? "/explore" : "/create"}>{tab === "following" ? "Discover people" : "Create your first post"}</Link></div>}
        {!loading && posts.map((post) => {
          const author = post.author;
          return <article className="post-card" key={post.id}>
            <header className="post-header"><Link href={author?.username ? `/@${author.username}` : "/profile"} className="avatar post-avatar" style={author?.avatar_url ? { backgroundImage: `url("${author.avatar_url}")` } : undefined}>{!author?.avatar_url && (author?.display_name?.slice(0, 1).toUpperCase() ?? "?")}</Link><div className="post-author"><Link href={author?.username ? `/@${author.username}` : "/profile"} className="author-name">{author?.display_name ?? "Afrolink member"}</Link><div><span>@{author?.username ?? "member"}</span>{author?.country && <><span className="meta-dot">·</span><span>{author.country}</span></>}<span className="meta-dot">·</span><time dateTime={post.created_at}>{postedAt(post.created_at)}</time></div></div><button className="post-more" aria-label="More post options"><MoreHorizontal size={20} /></button></header>
            {post.content && <p className="post-content">{post.content}</p>}
            {post.media_url && post.media_type === "image" && <div className="post-media"><Image src={post.media_url} alt="Post attachment" fill unoptimized sizes="(max-width: 720px) 100vw, 640px" /></div>}
            {post.media_url && post.media_type === "video" && <div className="post-media"><video src={post.media_url} controls playsInline preload="none" aria-label="Post video" /></div>}
            <div className="post-actions">
              <button className={liked.has(post.id) ? "post-action action-liked" : "post-action"} onClick={() => void toggleLike(post.id)} aria-label={liked.has(post.id) ? "Unlike post" : "Like post"}><Heart size={19} fill={liked.has(post.id) ? "currentColor" : "none"} /><span>{post.likes?.[0]?.count ?? 0}</span></button>
              <button className="post-action" onClick={() => setCommenting(commenting === post.id ? null : post.id)} aria-label="Comment on post"><MessageCircle size={19} /><span>{post.comments?.[0]?.count ?? 0}</span></button>
              <button className="post-action" onClick={() => { void navigator.clipboard.writeText(`${window.location.origin}/post/${post.id}`).then(() => setError("Post link copied."), () => setError("Could not copy the link. Please try again.")); }} aria-label="Copy post link"><Share2 size={18} /></button>
              <button className={saved.has(post.id) ? "post-action action-saved" : "post-action"} onClick={() => void toggleBookmark(post.id)} aria-label={saved.has(post.id) ? "Remove bookmark" : "Bookmark post"}><Bookmark size={18} fill={saved.has(post.id) ? "currentColor" : "none"} /></button>
            </div>
            {commenting === post.id && <form className="comment-form" onSubmit={(event) => void submitComment(event, post.id)}><input name="comment" aria-label="Write a comment" placeholder="Add a thoughtful comment…" required maxLength={2000} /><button aria-label="Send comment" type="submit"><Send size={17} /></button></form>}
          </article>;
        })}
      </section>
      <aside className="feed-side-note"><span className="side-note-mark">✳</span><div><b>Your space, your pace.</b><p>Build your corner of Afrolink one connection at a time.</p></div></aside>
    </div>
  );
}
