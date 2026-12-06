import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { TRPCClientError } from "@trpc/client";
import type { FormEvent } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  BarChart3,
  Bookmark,
  Check,
  CircleHelp,
  Disc3,
  Eye,
  EyeOff,
  Headphones,
  Heart,
  Library,
  LockKeyhole,
  LogOut,
  Menu,
  Music2,
  Pause,
  Play,
  Radio,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  UsersRound,
  Waves,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type MusicRole = "listener" | "developer";

type DialogContent = { title: string; body: string };

const roleDetails = {
  listener: { title: "Pendengar", subtitle: "Temukan musik yang terasa seperti ceritamu.", icon: Headphones },
  developer: { title: "Pengembang musik", subtitle: "Bangun audiens dan bawa karyamu lebih jauh.", icon: Music2 },
} as const;

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <a className={`brand ${compact ? "brand-compact" : ""}`} href="/" aria-label="Sonora — beranda">
      <span className="brand-mark" aria-hidden="true"><Waves size={22} strokeWidth={2.6} /></span>
      <span>sonora<span className="brand-period">.</span></span>
    </a>
  );
}

function SoundMark() {
  return <span className="sound-mark" aria-hidden="true"><i /><i /><i /><i /><i /></span>;
}

function ActionDialog({ content, onClose }: { content: DialogContent | null; onClose: () => void }) {
  useEffect(() => {
    if (!content) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [content, onClose]);

  if (!content) return null;
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="action-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <button className="dialog-close" type="button" onClick={onClose} aria-label="Tutup"><X size={18} /></button>
        <span className="dialog-mark"><Waves size={20} /></span>
        <span className="section-kicker">SONORA · RUANG UNTUK SETIAP SUARA</span>
        <h2 id="dialog-title">{content.title}</h2>
        <p>{content.body}</p>
        <button className="primary-cta" type="button" onClick={onClose}>Mengerti <Check size={16} /></button>
      </section>
    </div>
  );
}

function RoleCard({ role, selected, onClick }: { role: MusicRole; selected: boolean; onClick: () => void }) {
  const Icon = roleDetails[role].icon;
  return (
    <button className={`role-card ${selected ? "selected" : ""}`} onClick={onClick} type="button" aria-pressed={selected}>
      <span className="role-icon"><Icon size={19} /></span>
      <span className="role-copy"><strong>{roleDetails[role].title}</strong><small>{roleDetails[role].subtitle}</small></span>
      <span className="role-check">{selected && <Check size={15} strokeWidth={3} />}</span>
    </button>
  );
}

function LoginExperience({ onAuthenticated, loginError, setLoginError }: {
  onAuthenticated: () => Promise<boolean>;
  loginError: string;
  setLoginError: (error: string) => void;
}) {
  const [dialog, setDialog] = useState<DialogContent | null>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError("");
    setBusy(true);
    try {
      const response = await fetch(mode === "login" ? "/api/auth/login" : "/api/auth/register", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "login" ? { email, password } : { email, password, username }),
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) {
        throw new Error(result?.error || `Server belum merespons dengan benar (HTTP ${response.status}). Pastikan \`pnpm dev\` berjalan dan tidak ada server lama di port yang sama.`);
      }
      const hasSession = await onAuthenticated();
      if (!hasSession) throw new Error("Login berhasil, tetapi sesi tidak tersimpan di browser. Izinkan cookie untuk localhost lalu coba lagi.");
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Tidak dapat menghubungi layanan. Periksa koneksi lalu coba lagi.");
    } finally { setBusy(false); }
  };
  return (
    <main className="login-shell">
      <div className="login-glow" />
      <header className="topbar login-topbar"><Brand /><button className="topbar-link" type="button" onClick={() => setDialog({ title: "Tentang Sonora", body: "Sonora adalah ruang untuk orang yang mencintai musik—baik yang mendengarkan maupun yang menciptakannya. Masuk dahulu, lalu pilih peranmu." })}>Tentang Sonora <ArrowRight size={14} /></button></header>
      <div className="login-layout">
        <section className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> RUANG UNTUK SETIAP SUARA</div>
          <h1>Musik yang<br />menemukan <em>rumahnya.</em></h1>
          <p className="hero-subtitle">Satu ruang untuk mendengarkan lebih dekat, dan untuk para kreator membagikan lebih luas.</p>
          <div className="hero-proof"><div className="avatar-stack"><span>R</span><span>A</span><span>N</span><b>+</b></div><span>Untuk yang mendengar<br />dan yang menciptakan.</span></div>
          <div className="hero-wave"><SoundMark /><span>Putar kemungkinanmu</span><span className="wave-line" /></div>
        </section>
        <section className="login-card" aria-labelledby="login-title">
          <div className="login-card-top"><span className="card-kicker">MULAI DI SINI</span><span className="secure-note"><LockKeyhole size={13} /> AMAN &amp; PRIBADI</span></div>
          <div className="auth-tabs" role="tablist" aria-label="Masuk atau daftar">
            <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Masuk</button>
            <button type="button" role="tab" aria-selected={mode === "register"} className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>Daftar</button>
          </div>
          <h2 id="login-title">{mode === "login" ? <>Masuk ke<br />ruang musikmu.</> : <>Buat ruang<br />musikmu.</>}</h2>
          <p className="login-intro">{mode === "login" ? "Masuk dengan email dan password." : "Buat akun menggunakan email dan password."}</p>
          <form className="email-auth-form" onSubmit={submit}>
            {mode === "register" && <label htmlFor="auth-username">Username<input id="auth-username" type="text" autoComplete="username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_.]{3,30}" title="3–30 karakter: huruf, angka, titik, atau garis bawah" value={username} onChange={event => setUsername(event.target.value)} placeholder="contoh: musik_pagi" /></label>}
            <label htmlFor="auth-email">Email<input id="auth-email" type="email" autoComplete="email" required maxLength={320} value={email} onChange={event => setEmail(event.target.value)} placeholder="nama@email.com" /></label>
            <label htmlFor="auth-password">Password<span className="password-field"><input id="auth-password" type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={8} maxLength={128} value={password} onChange={event => setPassword(event.target.value)} placeholder="Minimal 8 karakter" /><button type="button" className="password-toggle" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Sembunyikan password" : "Lihat password"} aria-pressed={showPassword} title={showPassword ? "Sembunyikan password" : "Lihat password"}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
            {loginError && <p className="inline-error" role="alert">{loginError}</p>}
            <button className="email-submit" type="submit" disabled={busy}>{busy ? "Memproses…" : mode === "login" ? "Masuk" : "Buat akun"} <ArrowRight size={16} /></button>
          </form>
          <p className="terms-copy">Dengan melanjutkan, kamu menyetujui <button className="text-link" type="button" onClick={() => setDialog({ title: "Ketentuan Layanan", body: "Sonora adalah ruang musik. Rilisan yang kamu tandai untuk katalog pendengar akan dapat diakses publik di Sonora." })}>Ketentuan Layanan</button> dan <button className="text-link" type="button" onClick={() => setDialog({ title: "Kebijakan Privasi", body: "Sonora menggunakan email dan password untuk autentikasi. Password disimpan dalam bentuk hash yang aman." })}>Kebijakan Privasi</button> Sonora.</p>
          <div className="login-card-foot"><ShieldCheck size={15} /> Pilih peran setelah berhasil masuk.</div>
        </section>
      </div>
      <footer className="landing-footer"><span>© 2026 Sonora Studio</span><span className="footer-center"><span className="tiny-eq"><i /><i /><i /><i /></span> Dibuat untuk semua yang hidup bersama musik</span><button className="footer-link" type="button" onClick={() => setDialog({ title: "Pusat bantuan", body: "Masuk atau daftar terlebih dahulu. Setelah autentikasi, pilih peran pendengar atau kreator untuk membuka dashboard yang sesuai." })}>Pusat bantuan <ArrowRight size={13} /></button></footer>
      <ActionDialog content={dialog} onClose={() => setDialog(null)} />
    </main>
  );
}

function RolePicker({ selectedRole, setSelectedRole, onContinue, saving }: {
  selectedRole: MusicRole;
  setSelectedRole: (role: MusicRole) => void;
  onContinue: () => void;
  saving: boolean;
}) {
  return (
    <main className="onboard-shell">
      <header className="onboard-top"><Brand compact /><span className="step-label">SATU LANGKAH LAGI <span>01 / 01</span></span></header>
      <section className="onboard-card">
        <div className="onboard-icon"><Sparkles size={22} /></div>
        <div className="eyebrow"><span className="eyebrow-dot" /> SELAMAT DATANG DI SONORA</div>
        <h1>Bagaimana musik<br />hidup <em>di harimu?</em></h1>
        <p className="login-intro">Pilih jalur yang paling cocok. Kamu bisa mengubahnya nanti.</p>
        <div className="role-list"><RoleCard role="listener" selected={selectedRole === "listener"} onClick={() => setSelectedRole("listener")} /><RoleCard role="developer" selected={selectedRole === "developer"} onClick={() => setSelectedRole("developer")} /></div>
        <button className="primary-cta" onClick={onContinue} disabled={saving} type="button">{saving ? "Menyimpan pilihan…" : "Masuk ke Sonora"} {!saving && <ArrowRight size={17} />}</button>
        <div className="onboard-safe"><ShieldCheck size={15} /> Pilihanmu tersimpan aman di profil.</div>
      </section>
      <div className="onboard-foot"><Brand compact /><span>Ruang musikmu, caramu.</span></div>
    </main>
  );
}

const moodCards = [
  { title: "Senja, pelan-pelan", type: "MIX UNTUK MENEMANI", color: "cover-sunset", symbol: "◒", detail: "Indie lembut · 28 lagu" },
  { title: "Ruang untuk fokus", type: "PILIHAN EDITOR", color: "cover-focus", symbol: "✳", detail: "Instrumental · 42 lagu" },
  { title: "Gelombang baru", type: "SEDANG BERTUMBUH", color: "cover-wave", symbol: "〰", detail: "Indie Indonesia · 36 lagu" },
];
type ListenerTab = "home" | "explore" | "library";
type CreatorTab = "overview" | "releases" | "audience";
type MusicRelease = { id: number; title: string; artistName: string; genre: string; releaseDate: string; status: "draft" | "published" };

function ListenerDashboard({ name, onRoleChange, onLogout }: { name: string; onRoleChange: () => void; onLogout: () => void }) {
  const catalogQuery = trpc.music.publicCatalog.useQuery();
  const [playing, setPlaying] = useState(false);
  const [playingTitle, setPlayingTitle] = useState("Hari ini, pelan saja");
  const [activeTab, setActiveTab] = useState<ListenerTab>("home");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState<string[]>(["Senja, pelan-pelan"]);
  const [position, setPosition] = useState(8);
  const [volume, setVolume] = useState(55);
  const [dialog, setDialog] = useState<DialogContent | null>(null);
  const filteredCards = useMemo(() => moodCards.filter(card => `${card.title} ${card.detail} ${card.type}`.toLowerCase().includes(search.toLowerCase())), [search]);
  const play = (title: string) => { setPlayingTitle(title); setPlaying(true); };
  const toggleSaved = (title: string) => setSaved(items => items.includes(title) ? items.filter(item => item !== title) : [...items, title]);
  const setTab = (tab: ListenerTab) => { setActiveTab(tab); if (tab !== "home") window.scrollTo({ top: 0, behavior: "smooth" }); };

  return (
    <div className="app-shell">
      <aside className="sidebar"><Brand /><nav className="side-nav" aria-label="Navigasi pendengar">
        <button className={`side-item ${activeTab === "home" ? "active" : ""}`} onClick={() => setTab("home")}><Disc3 size={18} /> Untukmu</button>
        <button className={`side-item ${activeTab === "explore" ? "active" : ""}`} onClick={() => setTab("explore")}><Search size={18} /> Jelajahi</button>
        <button className={`side-item ${activeTab === "library" ? "active" : ""}`} onClick={() => setTab("library")}><Library size={18} /> Pustakaku</button>
      </nav><div className="sidebar-label">KOLEKSI KAMU</div>
        <button className="mini-playlist" onClick={() => play("Senja-senja")}><span className="mini-cover mini-one">✦</span><span><b>Senja-senja</b><small>Playlist · 24 lagu</small></span></button>
        <button className="mini-playlist" onClick={() => { setTab("library"); setSearch(""); }}><span className="mini-cover mini-two">◌</span><span><b>Simpan nanti</b><small>Lagu tersimpan</small></span></button>
        <div className="sidebar-bottom"><div className="plan-chip"><Sparkles size={15} /><span><b>Suaramu berarti.</b><small>Temukan rilisan baru tiap hari.</small></span></div><button className="side-item role-switch" onClick={onRoleChange}><UsersRound size={17} /> Ganti peran</button></div>
      </aside>
      <main className="dashboard-main"><header className="dash-topbar"><div className="mobile-brand"><Brand compact /></div><label className="search-box"><Search size={17} /><input value={search} onChange={event => { setSearch(event.target.value); if (event.target.value) setActiveTab("explore"); }} placeholder="Cari lagu, artis, atau suasana" aria-label="Cari musik" /><kbd>⌘ K</kbd></label><button className="mobile-menu-button" onClick={() => setMobileNavOpen(!mobileNavOpen)} aria-label={mobileNavOpen ? "Tutup menu" : "Buka menu"}>{mobileNavOpen ? <X size={18} /> : <Menu size={18} />}</button><button className="user-pill" onClick={onLogout} title="Keluar"><span className="user-avatar">{name.slice(0, 1).toUpperCase()}</span><span>{name}</span><LogOut size={15} /></button></header>
        {mobileNavOpen && <nav className="mobile-nav" aria-label="Navigasi pendengar"><button onClick={() => { setTab("home"); setMobileNavOpen(false); }}><Disc3 size={17} /> Untukmu</button><button onClick={() => { setTab("explore"); setMobileNavOpen(false); }}><Search size={17} /> Jelajahi</button><button onClick={() => { setTab("library"); setMobileNavOpen(false); }}><Library size={17} /> Pustakaku</button><button onClick={() => { onRoleChange(); setMobileNavOpen(false); }}><UsersRound size={17} /> Ganti peran</button><button onClick={onLogout}><LogOut size={17} /> Keluar</button></nav>}
        <div className="dash-content">
          <div className="greeting"><div className="eyebrow"><span className="eyebrow-dot" /> {activeTab === "home" ? "SENANG KAMU KEMBALI" : activeTab === "explore" ? "JELAJAHI SUARA BARU" : "KOLEKSI PRIBADIMU"}</div><h1>{activeTab === "home" ? <>Musik untuk <em>harimu,</em><br />{name.split(" ")[0]}.</> : activeTab === "explore" ? <>Temukan suara<br /><em>berikutnya.</em></> : <>Simpan yang<br /><em>kamu suka.</em></>}</h1><p>{activeTab === "home" ? "Pilih suasana. Biar Sonora menemukan nadanya." : activeTab === "explore" ? "Cari berdasarkan judul, genre, atau suasana." : "Playlist dan musik favoritmu tersimpan di sini."}</p></div>
          {activeTab === "home" && <section className="feature-banner"><div className="banner-copy"><span className="banner-tag">MIX PILIHAN HARI INI</span><h2>Pelankan dunia.<br /><em>Rasakan sisanya.</em></h2><p>Kurasi hangat untuk momen ketika kamu ingin kembali ke diri sendiri.</p><button className="banner-play" onClick={() => playing ? setPlaying(false) : play("Mix pilihan hari ini")}>{playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />} {playing ? "Jeda musik" : "Putar pilihan"}</button></div><div className="banner-art" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit-orb" /><SoundMark /></div><span className="banner-count">01 — 03</span></section>}
          <div className="section-heading"><div><span className="section-kicker">{activeTab === "library" ? "TERSIMPAN UNTUKMU" : activeTab === "explore" ? "HASIL YANG BISA KAMU JELAJAHI" : "SESUAIKAN DENGAN MOMENMU"}</span><h2>{activeTab === "library" ? "Pustaka musik" : activeTab === "explore" ? "Jelajahi suasana" : "Temukan suasana"}</h2></div>{activeTab !== "explore" && <button className="heading-link" onClick={() => setTab("explore")}>Lihat semua <ArrowRight size={14} /></button>}</div>
          {activeTab === "library" && saved.length === 0 && <div className="empty-library"><Bookmark size={23} /><h3>Pustakamu masih kosong</h3><p>Simpan playlist dari halaman Jelajahi untuk menemukannya lagi di sini.</p><button className="outline-cta" onClick={() => setTab("explore")}>Jelajahi musik <ArrowRight size={14} /></button></div>}
          <div className="mood-grid">{filteredCards.filter(card => activeTab !== "library" || saved.includes(card.title)).map(card => <article className="mood-card" key={card.title}><button className={`mood-art ${card.color}`} type="button" onClick={() => play(card.title)} aria-label={`Putar ${card.title}`}><span className="mood-tag">{card.type}</span><span className="mood-symbol">{card.symbol}</span><span className="small-play"><Play size={14} fill="currentColor" /></span></button><div className="mood-card-row"><button className="mood-title" onClick={() => play(card.title)}>{card.title}</button><button className={`save-button ${saved.includes(card.title) ? "saved" : ""}`} onClick={() => toggleSaved(card.title)} aria-label={saved.includes(card.title) ? "Hapus dari pustaka" : "Simpan ke pustaka"}><Bookmark size={15} fill={saved.includes(card.title) ? "currentColor" : "none"} /></button></div><p>{card.detail}</p></article>)}</div>
          {activeTab !== "library" && filteredCards.length === 0 && <div className="empty-library"><Search size={20} /><h3>Belum ada yang cocok</h3><p>Coba kata lain, seperti “indie”, “fokus”, atau “senja”.</p></div>}
          {activeTab === "home" && <section className="sonora-catalog"><div className="catalog-heading"><div className="fresh-icon"><Radio size={18} /></div><div><span className="section-kicker">KATALOG SONORA</span><h3>Rilisan dari para kreator</h3><p>Musik yang dipublikasikan langsung di Sonora.</p></div><button className="outline-cta" onClick={onRoleChange}>Jadi kreator <ArrowRight size={15} /></button></div>
            {catalogQuery.isLoading && <p className="catalog-note">Memuat rilisan terbaru…</p>}
            {catalogQuery.error && <p className="catalog-note">Katalog belum dapat dimuat. Coba lagi nanti.</p>}
            {!catalogQuery.isLoading && !catalogQuery.error && catalogQuery.data?.length === 0 && <p className="catalog-note">Belum ada rilisan publik. Kreator Sonora dapat menerbitkan karya di sini.</p>}
            {catalogQuery.data?.map((release: MusicRelease) => <article className="catalog-release" key={release.id}><div className="catalog-release-copy"><strong>{release.title}</strong><span>{release.artistName} · {release.genre} · {release.releaseDate}</span></div><audio controls preload="none" src={`/api/music/releases/${release.id}/audio`} aria-label={`Putar ${release.title} oleh ${release.artistName}`} /> </article>)}
          </section>}
        </div><footer className="dash-footer"><span>SONORA · RUANG UNTUK SETIAP SUARA</span><button className="footer-link" onClick={() => setDialog({ title: "Pusat bantuan", body: "Gunakan pencarian untuk menemukan suasana, tombol simpan untuk memasukkan mix ke pustaka, dan pemutar di bagian bawah untuk mengontrol demo pemutaran." })}>Pusat bantuan <CircleHelp size={13} /></button></footer>
      </main>
      <div className="player-bar"><div className="now-playing"><span className="now-art">◒</span><span><b>{playingTitle}</b><small>{playing ? "Sedang diputar · demo" : "Sonora Daily Mix"}</small></span><button className={`like-button ${liked ? "liked" : ""}`} onClick={() => setLiked(!liked)} aria-label={liked ? "Hapus dari favorit" : "Sukai lagu"}><Heart size={15} fill={liked ? "currentColor" : "none"} /></button></div><div className="player-controls"><button onClick={() => setPlaying(!playing)} aria-label={playing ? "Jeda" : "Putar"}>{playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}</button><input aria-label="Posisi pemutaran" className="track-slider" type="range" min="0" max="100" value={position} onChange={event => setPosition(Number(event.target.value))} /><small>{playing ? "1:12" : "0:00"} <i> / 3:42</i></small></div><label className="player-volume"><Waves size={16} /><input aria-label="Volume" type="range" min="0" max="100" value={volume} onChange={event => setVolume(Number(event.target.value))} /></label></div>
      <ActionDialog content={dialog} onClose={() => setDialog(null)} />
    </div>
  );
}

function DeveloperDashboard({ name, onRoleChange, onLogout }: { name: string; onRoleChange: () => void; onLogout: () => void }) {
  const [activeTab, setActiveTab] = useState<CreatorTab>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dialog, setDialog] = useState<DialogContent | null>(null);
  const releasesQuery = trpc.music.myReleases.useQuery();
  const [releaseTitle, setReleaseTitle] = useState("");
  const [artistName, setArtistName] = useState("");
  const [genre, setGenre] = useState("");
  const [releaseDate, setReleaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [publishNow, setPublishNow] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadNotice, setUploadNotice] = useState("");
  const openComingSoon = (feature: string) => setDialog({ title: feature, body: "Modul ini belum terhubung. Distribusi rilisan dalam katalog Sonora sudah tersedia; analitik audiens akan menyusul." });
  const submitRelease = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setUploadError("");
    setUploadNotice("");
    if (!audioFile) { setUploadError("Pilih berkas audio untuk rilisan ini."); return; }
    if (audioFile.size > 25 * 1024 * 1024) { setUploadError("Ukuran audio maksimal 25 MiB."); return; }
    const extension = audioFile.name.split(".").pop()?.toLowerCase() ?? "";
    const fallbackTypes: Record<string, string> = { mp3: "audio/mpeg", wav: "audio/wav", flac: "audio/flac", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", opus: "audio/opus", webm: "audio/webm" };
    const contentType = audioFile.type && audioFile.type !== "application/octet-stream" ? audioFile.type : fallbackTypes[extension];
    if (!contentType) { setUploadError("Gunakan MP3, WAV, FLAC, M4A, AAC, OGG, OPUS, atau WEBM."); return; }

    setUploadBusy(true);
    try {
      const response = await fetch("/api/music/releases", {
        method: "POST",
        headers: {
          "Content-Type": contentType,
          "X-Sonora-Audio-Type": contentType,
          "X-Sonora-Title": encodeURIComponent(releaseTitle.trim()),
          "X-Sonora-Artist": encodeURIComponent(artistName.trim()),
          "X-Sonora-Genre": encodeURIComponent(genre.trim()),
          "X-Sonora-Release-Date": releaseDate,
          "X-Sonora-Publish": String(publishNow),
        },
        body: audioFile,
      });
      const result = await response.json().catch(() => ({})) as { error?: string; status?: string };
      if (!response.ok) throw new Error(result.error || "Unggah rilisan belum berhasil. Coba lagi.");
      await releasesQuery.refetch();
      setReleaseTitle(""); setArtistName(""); setGenre(""); setAudioFile(null);
      setReleaseDate(new Date().toISOString().slice(0, 10));
      setPublishNow(false);
      event.currentTarget.reset();
      setUploadNotice(publishNow ? "Rilisan sudah tayang di katalog pendengar Sonora." : "Rilisan tersimpan sebagai draf privat.");
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Unggah rilisan belum berhasil. Coba lagi.");
    } finally {
      setUploadBusy(false);
    }
  };
  return (
    <div className="app-shell creator-shell"><aside className="sidebar"><Brand /><nav className="side-nav" aria-label="Navigasi kreator">
      <button className={`side-item ${activeTab === "overview" ? "active" : ""}`} onClick={() => setActiveTab("overview")}><BarChart3 size={18} /> Ringkasan</button>
      <button className={`side-item ${activeTab === "releases" ? "active" : ""}`} onClick={() => setActiveTab("releases")}><Disc3 size={18} /> Musik &amp; rilisan</button>
      <button className={`side-item ${activeTab === "audience" ? "active" : ""}`} onClick={() => setActiveTab("audience")}><UsersRound size={18} /> Audiens</button>
    </nav><div className="sidebar-label">RUANG KREATORMU</div><div className="creator-note"><Waves size={16} /><span>Setiap karya punya<br />tempat untuk tumbuh.</span></div><div className="sidebar-bottom"><button className="side-item role-switch" onClick={onRoleChange}><Headphones size={17} /> Beralih ke pendengar</button></div></aside>
      <main className="dashboard-main"><header className="dash-topbar"><div className="mobile-brand"><Brand compact /></div><div className="creator-top-label"><span className="creator-status" /> RUANG KREATOR</div><button className="mobile-menu-button" onClick={() => setMobileNavOpen(!mobileNavOpen)} aria-label={mobileNavOpen ? "Tutup menu" : "Buka menu"}>{mobileNavOpen ? <X size={18} /> : <Menu size={18} />}</button><button className="user-pill" onClick={onLogout} title="Keluar"><span className="user-avatar creator-avatar">{name.slice(0, 1).toUpperCase()}</span><span>{name}</span><LogOut size={15} /></button></header>{mobileNavOpen && <nav className="mobile-nav creator-mobile-nav" aria-label="Navigasi kreator"><button onClick={() => { setActiveTab("overview"); setMobileNavOpen(false); }}><BarChart3 size={17} /> Ringkasan</button><button onClick={() => { setActiveTab("releases"); setMobileNavOpen(false); }}><Disc3 size={17} /> Musik &amp; rilisan</button><button onClick={() => { setActiveTab("audience"); setMobileNavOpen(false); }}><UsersRound size={17} /> Audiens</button><button onClick={() => { onRoleChange(); setMobileNavOpen(false); }}><Headphones size={17} /> Pendengar</button><button onClick={onLogout}><LogOut size={17} /> Keluar</button></nav>}<div className="dash-content creator-content">
        <div className="creator-welcome"><div><div className="eyebrow"><span className="eyebrow-dot" /> HALO, KREATOR</div><h1>{activeTab === "releases" ? <>Musik &amp;<br /><em>rilisanmu.</em></> : activeTab === "audience" ? <>Kenali para<br /><em>pendengarmu.</em></> : <>Karyamu layak<br />didengar <em>lebih jauh.</em></>}</h1><p>{activeTab === "overview" ? "Bangun profil artis dan mulai kenalkan musikmu ke dunia." : activeTab === "releases" ? "Kelola rilisan dan siapkan karya untuk dibagikan." : "Pahami siapa yang mendengarkan dan karya yang mereka sukai."}</p></div><div className="creator-vinyl"><Disc3 size={96} strokeWidth={0.7} /><span><Waves size={22} /></span></div></div>
        {activeTab === "overview" && <section className="creator-hero"><div><span className="banner-tag">KATALOG SONORA</span><h2>Mulai dari satu<br /><em>suara yang jujur.</em></h2><p>Unggah rilisanmu dan pilih apakah ingin menerbitkannya untuk pendengar Sonora.</p><button className="banner-play" onClick={() => setActiveTab("releases")}><Upload size={16} /> Kelola rilisan</button></div><div className="creator-art"><span>STUDIO<br />01</span><SoundMark /></div></section>}
        {activeTab === "releases" && <>
          <section className="release-form-panel"><div className="release-form-title"><Disc3 size={21} /><div><h2>Distribusi di Sonora</h2><p>Siapkan audio dan metadata. Draf bersifat privat sampai kamu memilih publikasi.</p></div></div>
            <form className="release-form" onSubmit={submitRelease}>
              <label>Judul rilisan<input required maxLength={160} value={releaseTitle} onChange={event => setReleaseTitle(event.target.value)} placeholder="Contoh: Langit Pagi" /></label>
              <label>Nama artis<input required maxLength={160} value={artistName} onChange={event => setArtistName(event.target.value)} placeholder="Nama artis atau proyek musik" /></label>
              <label>Genre<input required maxLength={80} value={genre} onChange={event => setGenre(event.target.value)} placeholder="Contoh: Indie pop" /></label>
              <label>Tanggal rilis<input required type="date" value={releaseDate} onChange={event => setReleaseDate(event.target.value)} /></label>
              <label className="release-file-field">Berkas audio<input required type="file" accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/flac,audio/x-flac,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/opus,audio/webm,.mp3,.wav,.flac,.m4a,.aac,.ogg,.opus,.webm" onChange={event => setAudioFile(event.target.files?.[0] ?? null)} /><small>MP3, WAV, FLAC, M4A, AAC, OGG, OPUS, atau WEBM · maks. 25 MiB</small></label>
              <label className="release-publish-option"><input type="checkbox" checked={publishNow} onChange={event => setPublishNow(event.target.checked)} /><span><strong>Tampilkan di katalog pendengar Sonora</strong><small>Audio akan dapat diakses publik di Sonora. Jika tidak dicentang, rilisan disimpan sebagai draf privat.</small></span></label>
              {uploadError && <p className="inline-error release-message" role="alert">{uploadError}</p>}
              {uploadNotice && <p className="release-success" role="status"><Check size={15} /> {uploadNotice}</p>}
              <button className="banner-play release-submit" type="submit" disabled={uploadBusy}>{uploadBusy ? "Mengunggah dan menyimpan…" : publishNow ? "Terbitkan di Sonora" : "Simpan sebagai draf"} {!uploadBusy && <ArrowRight size={15} />}</button>
            </form>
          </section>
          <section className="creator-release-list"><div className="release-list-heading"><div><span className="section-kicker">PUSTAKA KREATOR</span><h2>Rilisanmu</h2></div><span>{releasesQuery.data?.length ?? 0} total</span></div>
            {releasesQuery.isLoading && <p className="catalog-note">Memuat rilisan…</p>}
            {releasesQuery.error && <p className="inline-error">Rilisan belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.</p>}
            {!releasesQuery.isLoading && !releasesQuery.error && releasesQuery.data?.length === 0 && <p className="catalog-note">Belum ada rilisan. Unggah audio pertamamu di formulir atas.</p>}
            {releasesQuery.data?.map((release: MusicRelease) => <article className="creator-release-item" key={release.id}><div className="release-disc"><Disc3 size={20} /></div><div className="creator-release-copy"><strong>{release.title}</strong><span>{release.artistName} · {release.genre} · {release.releaseDate}</span></div><span className={`release-status ${release.status}`}>{release.status === "published" ? "Tayang" : "Draf"}</span><audio controls preload="none" src={`/api/music/releases/${release.id}/audio`} aria-label={`Pratinjau ${release.title}`} /></article>)}
          </section>
        </>}
        {activeTab === "audience" && <section className="creator-feature-panel"><UsersRound size={25} /><h2>Audiensmu akan tampil di sini.</h2><p>Statistik akan tersedia setelah rilisanmu mulai diputar di Sonora.</p><button className="banner-play" onClick={() => openComingSoon("Analitik audiens")}>Tentang statistik <ArrowRight size={15} /></button></section>}
        <div className="creator-stat-grid"><article className="stat-card"><span className="stat-icon"><UsersRound size={18} /></span><small>PENDENGAR BULAN INI</small><strong>—</strong><span className="stat-muted">Statistik audiens belum tersedia</span></article><article className="stat-card"><span className="stat-icon stat-icon-purple"><BarChart3 size={18} /></span><small>STREAMING</small><strong>—</strong><span className="stat-muted">Statistik streaming belum tersedia</span></article><article className="stat-card"><span className="stat-icon stat-icon-orange"><Disc3 size={18} /></span><small>RILISAN TAYANG</small><strong>{releasesQuery.data?.filter(release => release.status === "published").length ?? 0}</strong><span className="stat-muted">Di katalog pendengar Sonora</span></article></div>
        <section className="creator-lower"><div className="creator-lower-icon"><ArrowDownToLine size={18} /></div><div><span className="section-kicker">DISTRIBUSI SONORA</span><h3>Rilisan publik muncul di katalog pendengar.</h3><p>Distribusi ke Spotify atau layanan eksternal belum terhubung.</p></div><button className="outline-cta" onClick={() => setActiveTab("releases")}><Disc3 size={15} /> Kelola rilisan</button></section>
      </div><footer className="dash-footer"><span>SONORA STUDIO · UNTUK PARA PEMBUAT MUSIK</span><button className="footer-link" onClick={() => openComingSoon("Pusat bantuan kreator")}>Pusat bantuan <CircleHelp size={13} /></button></footer></main>
      <div className="creator-toast"><span><Check size={13} /></span> PROFIL KREATOR</div><ActionDialog content={dialog} onClose={() => setDialog(null)} />
    </div>
  );
}

export default function Home() {
  const auth = useAuth();
  const roleQuery = trpc.music.role.useQuery(undefined, {
    enabled: Boolean(auth.user),
    retry: (failureCount, error) => failureCount < 3 && error instanceof TRPCClientError && error.message.includes("Unexpected token '<'"),
    retryDelay: attempt => Math.min(500 * 2 ** attempt, 3000),
  });
  const chooseRole = trpc.music.chooseRole.useMutation({
    onSuccess: async () => {
      await roleQuery.refetch();
    },
  });
  const [selectedRole, setSelectedRoleState] = useState<MusicRole>("listener");
  const [loginError, setLoginError] = useState("");
  const saveRole = (role: MusicRole) => { setSelectedRoleState(role); chooseRole.mutate({ role }); };

  if (auth.loading || (auth.user && roleQuery.isLoading)) return <main className="loading-screen"><Brand /><span className="loading-orbit"><Waves size={21} /></span><p>Menyiapkan ruang musikmu…</p></main>;
  if (!auth.user) return <LoginExperience onAuthenticated={async () => { const result = await auth.refresh(); return Boolean(result.data); }} loginError={loginError} setLoginError={setLoginError} />;
  if (chooseRole.error) return <main className="loading-screen"><Brand /><h2>Peran belum tersimpan</h2><p>Periksa koneksi lalu coba lagi.</p><button className="primary-cta" onClick={() => saveRole(selectedRole)}>Coba lagi <ArrowRight size={16} /></button><button className="quiet-button" onClick={auth.logout}>Keluar</button></main>;
  const role = (roleQuery.data as MusicRole | null | undefined) ?? null;
  const onRoleChange = () => saveRole(role === "developer" ? "listener" : "developer");
  if (!role) return <RolePicker selectedRole={selectedRole} setSelectedRole={setSelectedRoleState} onContinue={() => saveRole(selectedRole)} saving={chooseRole.isPending} />;
  const displayName = auth.user.name?.trim() || "Teman musik";
  return role === "developer" ? <DeveloperDashboard name={displayName} onRoleChange={onRoleChange} onLogout={auth.logout} /> : <ListenerDashboard name={displayName} onRoleChange={onRoleChange} onLogout={auth.logout} />;
}
