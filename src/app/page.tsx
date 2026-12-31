import Link from "next/link";
import { ArrowRight, Globe2, Play, Sparkles } from "lucide-react";
import { InstallButton } from "@/components/install-button";

const features = [
  { icon: "✦", title: "Your people, your way", description: "Find your community across cities, countries and the diaspora." },
  { icon: "▶", title: "Stories worth sharing", description: "Post the moments, ideas and sounds that move you." },
  { icon: "◎", title: "A world of perspectives", description: "Explore fresh voices, creativity and culture from across Africa." },
];

export default function LandingPage() {
  return (
    <main className="landing">
      <header className="landing-nav">
        <Link className="brand" href="/" aria-label="Afrolink home"><span className="brand-mark">a</span>afrolink<span className="brand-period">.</span></Link>
        <nav aria-label="Main navigation">
          <a href="#about">Our vision</a>
          <a href="#features">Discover</a>
        </nav>
        <div className="landing-actions">
          <InstallButton />
          <Link className="login-link" href="/login">Log in</Link>
          <Link className="button button-small" href="/signup">Join Afrolink <ArrowRight size={16} /></Link>
        </div>
      </header>

      <section className="hero" id="about">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> MADE OF MANY. CONNECTED AS ONE.</div>
          <h1>Africa,<br /><span>connected.</span></h1>
          <p className="hero-lede">One platform. Millions of voices. Discover, create, connect and share what makes Africa extraordinary.</p>
          <div className="hero-actions">
            <Link className="button" href="/signup">Join Afrolink <ArrowRight size={18} /></Link>
            <Link className="button button-secondary" href="/home"><Play size={15} fill="currentColor" /> Explore Afrolink</Link>
          </div>
          <div className="hero-note"><Globe2 size={16} /> Made for Africa, open to the world.</div>
        </div>
        <div className="hero-art" aria-label="Abstract pink and purple artwork representing connection">
          <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
          <div className="art-sun"><span>a</span></div>
          <div className="art-chip chip-one"><span className="chip-avatar avatar-orange">N</span><span><b>New voices</b><small>Meet someone new</small></span><Sparkles size={16} /></div>
          <div className="art-chip chip-two"><span className="chip-avatar avatar-lilac">✦</span><span><b>Made to connect</b><small>Across every border</small></span></div>
          <div className="art-caption">YOUR WORLD, A LITTLE CLOSER.</div>
          <div className="art-sticker">✳</div>
        </div>
      </section>

      <section className="feature-section" id="features">
        <div className="section-heading"><span className="eyebrow">A SPACE FOR EVERY SIDE OF YOU</span><h2>More connection.<br /><span>More possibility.</span></h2></div>
        <div className="feature-grid">
          {features.map((feature, index) => <article className="feature-card" key={feature.title}><span className={`feature-icon feature-${index}`}>{feature.icon}</span><h3>{feature.title}</h3><p>{feature.description}</p><span className="feature-arrow"><ArrowRight size={18} /></span></article>)}
        </div>
      </section>
      <section className="closing-cta"><div><span className="eyebrow">YOUR NEXT CONNECTION STARTS HERE</span><h2>Come as you are.<br /><span>Find your people.</span></h2></div><Link className="button" href="/signup">Join Afrolink <ArrowRight size={18} /></Link></section>
      <footer className="landing-footer"><Link className="brand" href="/"><span className="brand-mark">a</span>afrolink<span className="brand-period">.</span></Link><span>Connecting Africa. Sharing the World.</span><span>© Afrolink</span></footer>
    </main>
  );
}
