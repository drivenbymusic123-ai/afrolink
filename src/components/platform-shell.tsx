"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Bell, Compass, Film, Home, LogOut, Menu, MessageCircle, Plus, Search, Settings, Users, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const navigation = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/videos", label: "Videos", icon: Film },
  { href: "/communities", label: "Communities", icon: Users },
  { href: "/messages", label: "Messages", icon: MessageCircle },
  { href: "/notifications", label: "Notifications", icon: Bell },
];

export function PlatformShell({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div className="platform"><main className="platform-main">{children}</main></div>}><PlatformShellContent>{children}</PlatformShellContent></Suspense>;
}

function PlatformShellContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [authError, setAuthError] = useState("");
  const [account, setAccount] = useState<{ id: string; name: string; username: string; avatar?: string } | null>(null);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    let alive = true;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!alive || !data.user) return;
      const { data: profile } = await supabase.from("profiles").select("display_name, username, avatar_url").eq("id", data.user.id).maybeSingle();
      if (alive) setAccount({ id: data.user.id, name: profile?.display_name ?? data.user.email ?? "Your account", username: profile?.username ?? "", avatar: profile?.avatar_url ?? undefined });
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) setAccount(null);
      else if (alive) {
        void supabase.from("profiles").select("display_name, username, avatar_url").eq("id", session.user.id).maybeSingle()
          .then(({ data: profile }) => { if (alive) setAccount({ id: session.user.id, name: profile?.display_name ?? session.user.email ?? "Your account", username: profile?.username ?? "", avatar: profile?.avatar_url ?? undefined }); });
      }
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  async function logout() {
    const supabase = createClient();
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) { setAuthError(error.message); return; }
    }
    setAccount(null);
    router.push("/");
  }

  return (
    <div className="platform">
      <header className="mobile-topbar">
        <Link className="brand" href="/home"><span className="brand-mark">a</span>afrolink<span className="brand-period">.</span></Link>
        <div className="mobile-actions"><Link className="icon-button" href="/explore" aria-label="Search"><Search size={20} /></Link><button className="icon-button" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Close menu" : "Open menu"}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button></div>
      </header>
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <Link className="brand sidebar-brand" href="/home"><span className="brand-mark">a</span>afrolink<span className="brand-period">.</span></Link>
        <div className="sidebar-label">YOUR SPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map(({ href, label, icon: Icon }) => <Link key={href} href={href} onClick={() => setMenuOpen(false)} className={`side-link ${pathname === href ? "side-link-active" : ""}`}><Icon size={19} strokeWidth={pathname === href ? 2.4 : 1.8} /><span>{label}</span></Link>)}
          <Link href="/profile" onClick={() => setMenuOpen(false)} className={`side-link ${pathname === "/profile" ? "side-link-active" : ""}`}><Users size={19} /><span>Profile</span></Link>
          <Link href="/create" onClick={() => setMenuOpen(false)} className={`side-link ${pathname === "/create" ? "side-link-active" : ""}`}><Plus size={19} /><span>Create</span></Link>
          <Link href="/stories" onClick={() => setMenuOpen(false)} className={`side-link ${pathname === "/stories" ? "side-link-active" : ""}`}><span className="story-nav-icon">◎</span><span>Stories</span></Link>
          <Link href="/trending" onClick={() => setMenuOpen(false)} className={`side-link ${pathname === "/trending" ? "side-link-active" : ""}`}><span className="trend-nav-icon">↗</span><span>Trending</span></Link>
          <Link href="/marketplace" onClick={() => setMenuOpen(false)} className={`side-link ${pathname === "/marketplace" ? "side-link-active" : ""}`}><span className="market-nav-icon">↗</span><span>African Marketplace</span></Link>
        </nav>
        <div className="sidebar-bottom">
          <Link href="/settings" className={`side-link ${pathname === "/settings" ? "side-link-active" : ""}`}><Settings size={19} /><span>Settings</span></Link>
          {authError && <p className="sidebar-error" role="alert">{authError}</p>}
          {account ? <div className="side-account-wrap"><Link className="side-account" href={account.username ? `/@${account.username}` : "/profile"}><span className="avatar avatar-small" style={account.avatar ? { backgroundImage: `url("${account.avatar}")` } : undefined}>{!account.avatar && account.name.slice(0, 1).toUpperCase()}</span><span className="account-copy"><b>{account.name}</b><small>@{account.username || "member"}</small></span></Link><button className="logout-button" onClick={logout} aria-label="Log out"><LogOut size={15} /></button></div> : <div className="sidebar-join"><p>Find your people.</p><Link className="button button-small" href="/signup">Join Afrolink</Link><Link href="/login" className="sidebar-login">Already a member? Log in</Link></div>}
        </div>
      </aside>
      <main className="platform-main" onClick={() => menuOpen && setMenuOpen(false)}>{children}</main>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {[navigation[0], navigation[1], { href: "/create", label: "Create", icon: Plus }, navigation[5], { href: account?.username ? `/@${account.username}` : "/profile", label: "Profile", icon: Users }].map(({ href, label, icon: Icon }) => <Link key={label} href={href} className={pathname === href ? "mobile-link mobile-link-active" : "mobile-link"} aria-label={label}><Icon size={21} /></Link>)}
      </nav>
    </div>
  );
}
