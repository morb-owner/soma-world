"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDown, Cake, Camera, Clock3, Heart, Mail, Music2, Pause, Play, Sparkles, Star, Volume2 } from "lucide-react";
import { getBirthdaySnapshot } from "@/lib/birthday";

type Entry = { id: string; kind: string; title: string; body: string; payload: Record<string, unknown>; startsAt?: string | null; createdAt?: string };
const defaultMessage = "أهلًا بسوما..\nيمكن العالم كبير جدًا، لكن النهارده حبيت أعملك عالم صغير مخصوص ليكي.";
const featureLinks = [
  { id: "letters", kind: "letter", title: "جوابات ليكي", note: "كلمات صغيرة متخبية في ظرف كبير من الحب.", icon: Mail },
  { id: "memories", kind: "memory", title: "حائط الذكريات", note: "لحظات حلوة تستاهل تفضل منوّرة.", icon: Heart },
  { id: "gallery", kind: "photo", title: "ألبومنا", note: "صور وحكايات نرجعلها وقت ما نحب.", icon: Camera },
  { id: "music", kind: "song", title: "موسيقى سوما", note: "أغانيك المفضلة، لما تختاري تسمعيها.", icon: Music2 },
  { id: "surprises", kind: "surprise", title: "مفاجآت سرية", note: "فيه حاجات حلوة مستخبية في الكواكب.", icon: Sparkles },
  { id: "timeline", kind: "timeline", title: "حكاية الأيام", note: "محطات صغيرة من رحلتك الجميلة.", icon: Clock3 },
];

function formatDate(value?: string) {
  if (!value) return "ذكرى من عالم سوما";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Cairo" }).format(date);
}

export function SomaExperience() {
  const [entries, setEntries] = useState<Record<string, Entry[]>>({});
  const [siteSettings, setSiteSettings] = useState<Record<string, unknown>>({});
  const [birthday, setBirthday] = useState(() => getBirthdaySnapshot());
  const [activeSurprise, setActiveSurprise] = useState<Entry | null>(null);
  const [activeLetter, setActiveLetter] = useState<Entry | null>(null);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState("");
  const [volume, setVolume] = useState(0.7);
  const [selectedSong, setSelectedSong] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const timer = window.setInterval(() => setBirthday(getBirthdaySnapshot()), 1000);
    const kinds = ["message", "letter", "memory", "photo", "video", "song", "surprise", "timeline", "timeCapsule", "dailyMessage", "wish"];
    void Promise.all(kinds.map(async (kind) => {
      try {
        const response = await fetch(`/api/content/${kind}`, { cache: "no-store" });
        if (!response.ok) return [kind, []] as const;
        const data = await response.json();
        return [kind, Array.isArray(data.items) ? data.items : []] as const;
      } catch { return [kind, []] as const; }
    })).then((results) => setEntries(Object.fromEntries(results)));
    void fetch("/api/site-settings", { cache: "no-store" }).then(async (response) => response.ok ? response.json() : null).then((data) => { if (data?.settings) setSiteSettings(data.settings); }).catch(() => undefined);
    void fetch("/api/analytics", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ eventType: "page_view", route: "/" }) }).catch(() => undefined);
    return () => window.clearInterval(timer);
  }, []);

  const songs = entries.song ?? [];
  const messages = entries.message ?? [];
  const wishes = entries.wish ?? [];
  const dailyMessages = entries.dailyMessage ?? [];
  const dailyMessage = useMemo(() => {
    if (!dailyMessages.length) return null;
    const { local } = getBirthdaySnapshot();
    const day = local.day + local.month * 31 + local.year;
    return dailyMessages[Math.abs(day) % dailyMessages.length];
  }, [dailyMessages]);
  const safeSongIndex = songs.length ? selectedSong % songs.length : 0;
  const activeSong = songs[safeSongIndex];
  const activeSongUrl = typeof activeSong?.payload?.signedUrl === "string" ? activeSong.payload.signedUrl : undefined;
  const timeUnits = [
    [birthday.countdown.days, "يوم"], [birthday.countdown.hours, "ساعة"], [birthday.countdown.minutes, "دقيقة"], [birthday.countdown.seconds, "ثانية"],
  ] as const;

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  function playSongAt(index: number) {
    const audio = audioRef.current;
    const target = songs[index];
    const src = typeof target?.payload?.signedUrl === "string" ? target.payload.signedUrl : "";
    if (!audio || !src) {
      setAudioError("ملف الأغنية غير متاح حاليًا.");
      return;
    }
    setAudioError("");
    const currentAttr = audio.getAttribute("src") || "";
    const isSame = currentAttr === src;
    setSelectedSong(index);
    audio.volume = volume;
    if (!isSame) {
      audio.src = src;
      audio.load();
    }
    void audio.play().catch(() => {
      setPlaying(false);
      setAudioError("تعذّر تشغيل الأغنية الآن. تأكدي من الاتصال أو اضغطي تشغيل مرة أخرى.");
    });
  }

  function toggleMusic() {
    const audio = audioRef.current;
    if (!audio || !activeSongUrl) return;
    setAudioError("");
    if (playing) {
      audio.pause();
      return;
    }
    if (audio.getAttribute("src") !== activeSongUrl) {
      audio.src = activeSongUrl;
      audio.load();
    }
    audio.volume = volume;
    void audio.play().catch(() => {
      setPlaying(false);
      setAudioError("تعذّر تشغيل الأغنية الآن. تأكدي من الاتصال أو اضغطي تشغيل مرة أخرى.");
    });
  }

  const contentSection = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });

  return (
    <main className="soma-page" style={{ "--gold": typeof siteSettings.secondary_color === "string" ? siteSettings.secondary_color : "#d9b18a", "--wine2": typeof siteSettings.primary_color === "string" ? siteSettings.primary_color : "#641b33" } as CSSProperties}>
      <div className="site-bg" aria-hidden="true" />
      <div className="wrap">
        <header className="topbar">
          <a href="#top" className="brand"><span className="brand-mark">S</span><span>SOMA WORLD</span></a>
          <span className="top-chip">مَساحتك الصغيرة بين النجوم</span>
        </header>
        <section id="top" className="home-hero">
          <motion.div className="hero-copy" initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .8 }}>
            <p className="hero-tag" dir="ltr">A LITTLE UNIVERSE MADE JUST FOR SOMA</p>
            <h1 className="hero-title" dir="ltr">SOMA</h1>
            <p className="hero-phrase" dir="ltr">Not Just a Website.<br />It’s a World Made for Her.</p>
            <p className="hero-message">{dailyMessage?.body || (typeof siteSettings.home_message === "string" ? siteSettings.home_message : defaultMessage)}</p>
            <div className="hero-actions">
              <button className="glass-button" onClick={() => contentSection("our-world")}><Sparkles size={16} /> اكتشفي عالمك</button>
              <button className="glass-button subtle" onClick={() => contentSection("birthday-clock")}><Cake size={16} /> عيد ميلادك</button>
            </div>
          </motion.div>
        </section>

        <section id="birthday-clock" className="content-section">
          {birthday.birthdayMode ? (
            <div className="glass-panel birthday-banner">
              <p className="section-kicker">10 JANUARY · SOMA DAY</p>
              <h2>كل سنة وإنتِ أحلى حكاية يا سوما</h2>
              <p>النهارده عالمك منوّر أكتر. أتمنى سنتك الجديدة تكون مليانة ضحك ومفاجآت حلوة.</p>
              <span aria-hidden="true" style={{ fontSize: 32 }}>🎂 ✨ 🎁</span>
            </div>
          ) : (
            <div className="glass-panel age-panel">
              <div><p className="section-kicker">رحلتك الجميلة</p><div className="age-number">{birthday.years} سنة <span style={{ color: "#d2b4aa", fontSize: 20 }}>·</span> {birthday.months} شهر <span style={{ color: "#d2b4aa", fontSize: 20 }}>·</span> {birthday.days} يوم</div><div className="age-caption">منذ 10 يناير 2014 · بتوقيت القاهرة</div></div>
              <div aria-label="العد التنازلي لعيد الميلاد" className="countdown">{timeUnits.map(([value, label]) => <div className="count-unit" key={label}><b>{String(value).padStart(2, "0")}</b><span>{label}</span></div>)}</div>
            </div>
          )}
          {!!wishes.length && <div className="entry-list" style={{ marginTop: 14 }}>{wishes.map((entry) => <article className="glass-panel entry-card" key={entry.id}><div><h3><Cake size={14} style={{ color: "var(--gold)", verticalAlign: "-2px", marginLeft: 6 }} />{entry.title}</h3><p style={{ whiteSpace: "pre-line" }}>{entry.body}</p></div></article>)}</div>}
        </section>

        <section id="our-world" className="content-section">
          <div className="section-head"><div><p className="section-kicker">YOUR LITTLE UNIVERSE</p><h2 className="section-title">كل ركن هنا ليكي</h2></div><button className="quiet-link" onClick={() => contentSection("memory-wall")}>انزلي واكتشفي <ArrowDown size={13} /></button></div>
          <div className="card-grid">
            {featureLinks.map(({ id, kind, title, note, icon: Icon }) => <button className="glass-panel feature-card" key={id} onClick={() => contentSection(id)}><span className="feature-icon"><Icon size={19} /></span><h3>{title}</h3><p>{note}{entries[kind]?.length ? ` · ${entries[kind].length} محتوى` : ""}</p></button>)}
          </div>
        </section>

        {!!messages.length && <section id="messages" className="content-section">
          <div className="section-head"><div><p className="section-kicker">LITTLE NOTES</p><h2 className="section-title">رسائل ليكي</h2></div></div>
          <div className="entry-list">{messages.map((entry) => <article className="glass-panel entry-card" key={entry.id}><div><h3>{entry.title}</h3><p style={{ whiteSpace: "pre-line" }}>{entry.body}</p></div><time className="entry-date">{formatDate(entry.startsAt || entry.createdAt)}</time></article>)}</div>
        </section>}

        <section id="letters" className="content-section">
          <div className="section-head"><div><p className="section-kicker">SEALED WITH LOVE</p><h2 className="section-title">جوابات صغيرة، حب كبير</h2></div></div>
          {(entries.letter ?? []).length ? <div className="entry-list">{entries.letter.map((entry) => <article className="glass-panel entry-card" key={entry.id}><div><h3>{entry.title}</h3><p>{entry.body.slice(0, 180)}{entry.body.length > 180 ? "…" : ""}</p></div><button className="letter-open" onClick={() => setActiveLetter(entry)}>افتحي الجواب ↗</button></article>)}</div> : <div className="glass-panel media-empty">الجوابات الحلوة هتظهر هنا لما تتضاف من لوحة الإدارة.</div>}
        </section>

        <section id="memory-wall" className="content-section">
          <div className="section-head"><div><p className="section-kicker">MOMENTS TO KEEP</p><h2 className="section-title">ذكريات بتلمع</h2></div></div>
          {(entries.memory ?? []).length ? <div className="entry-list">{entries.memory.map((entry) => <article className="glass-panel entry-card" key={entry.id}><div><h3>{entry.title}</h3><p>{entry.body}</p></div><time className="entry-date">{formatDate(entry.payload.date as string)}</time></article>)}</div> : <div className="glass-panel media-empty">مساحة فاضية للحظاتكم الجميلة — أضيفوا أول ذكرى من SOMA MASTER CONTROL.</div>}
        </section>

        <section id="gallery" className="content-section">
          <div className="section-head"><div><p className="section-kicker">OUR LITTLE ALBUM</p><h2 className="section-title">ألبوم الذكريات</h2></div></div>
          {(entries.photo ?? []).length ? <div className="card-grid">{entries.photo.map((entry) => <figure className="glass-panel" key={entry.id} style={{ margin: 0, overflow: "hidden" }}>{typeof entry.payload.signedUrl === "string" && entry.payload.signedUrl ? <img src={entry.payload.signedUrl} alt={String(entry.payload.alt || entry.title)} loading="lazy" style={{ width: "100%", height: 230, objectFit: "cover" }} /> : <div className="media-empty" style={{ height: 230, display: "grid", placeItems: "center" }}>الصورة غير متاحة مؤقتًا</div>}<figcaption style={{ padding: 14, color: "#ecdadd", fontSize: 12 }}>{entry.title}</figcaption></figure>)}</div> : <div className="glass-panel media-empty">الألبوم محفوظ للصور التي تختارون إضافتها. الصور المرفوعة خاصة ولا تُعرض إلا بعد الدخول.</div>}
          {(entries.video ?? []).map((entry) => typeof entry.payload.signedUrl === "string" && entry.payload.signedUrl ? <div key={entry.id} className="glass-panel" style={{ marginTop: 14, padding: 14 }}><video controls playsInline preload="metadata" style={{ width: "100%", maxHeight: 480, borderRadius: 16 }} src={entry.payload.signedUrl} /><p>{entry.title}</p></div> : null)}
        </section>

        <section id="music" className="content-section">
          <div className="section-head"><div><p className="section-kicker">SOMA SOUNDTRACK</p><h2 className="section-title">موسيقى على مزاجك</h2></div></div>
          <div className="glass-panel age-panel" style={{ flexWrap: "wrap", gap: 16 }}>
            <div style={{ minWidth: 0, flex: "1 1 260px" }}>
              <p className="section-kicker" style={{ wordBreak: "break-word" }}>{activeSong?.title || "قائمة سوما"}</p>
              <div className="age-caption">التشغيل يبدأ لما تضغطي بنفسك — مفيش تشغيل تلقائي.</div>
              {audioError && <p className="form-error" role="alert" style={{ marginTop: 8 }}>{audioError}</p>}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 11, flexWrap: "wrap" }}>
              <button className="glass-button" onClick={toggleMusic} disabled={!activeSongUrl} aria-label={playing ? "إيقاف" : "تشغيل"}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
              <label aria-label="مستوى الصوت" style={{ display: "flex", gap: 6, alignItems: "center" }}><Volume2 size={15} /><input type="range" min="0" max="1" step=".05" value={volume} onChange={(event) => { const next = Number(event.target.value); setVolume(next); if (audioRef.current) audioRef.current.volume = next; }} /></label>
            </div>
            <audio
              ref={audioRef}
              src={activeSongUrl}
              controls
              preload="metadata"
              style={{ width: "100%", marginTop: 4 }}
              onPlay={() => { setPlaying(true); setAudioError(""); }}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              onError={() => {
                setPlaying(false);
                if (activeSongUrl) setAudioError("تعذّر تحميل ملف الصوت حاليًا.");
              }}
            />
          </div>
          {!songs.length && <div className="glass-panel media-empty" style={{ marginTop: 12 }}>أضيفوا الأغاني وقوائم التشغيل من لوحة الإدارة. التشغيل لا يبدأ إلا باختيار سوما.</div>}
          {!!songs.length && <div className="entry-list" style={{ marginTop: 12 }}>{songs.map((song, index) => <button className="glass-panel entry-card" key={song.id} onClick={() => playSongAt(index)} style={index === safeSongIndex ? { borderColor: "var(--gold)" } : undefined}><div style={{ textAlign: "right" }}><h3>{song.title}</h3><p>{String(song.payload.artist || "")}</p></div>{index === safeSongIndex && playing ? <Pause size={15} /> : <Play size={15} />}</button>)}</div>}
        </section>

        <section id="surprises" className="content-section">
          <div className="section-head"><div><p className="section-kicker">A SECRET LITTLE THING</p><h2 className="section-title">افتحي مفاجأة</h2></div></div>
          {(entries.surprise ?? []).length ? <div className="surprise-grid">{entries.surprise.map((entry) => <button className="glass-panel surprise-card" key={entry.id} onClick={() => setActiveSurprise(entry)}><span style={{ fontSize: 27 }}>🎁</span><span>{entry.title}</span></button>)}</div> : <div className="glass-panel media-empty">لسه فيه مفاجآت هتتضاف… خليكِ مستعدة للحاجات الحلوة.</div>}
        </section>

        <section id="timeline" className="content-section">
          <div className="section-head"><div><p className="section-kicker">A STORY IN LITTLE STARS</p><h2 className="section-title">رحلة الأيام</h2></div></div>
          {(entries.timeline ?? []).length ? <div className="entry-list">{entries.timeline.map((entry) => <article className="glass-panel entry-card" key={entry.id}><div><h3><Star size={14} style={{ color: "var(--gold)", verticalAlign: "-2px", marginLeft: 6 }} />{entry.title}</h3><p>{entry.body}</p></div><time className="entry-date">{formatDate(entry.payload.date as string)}</time></article>)}</div> : <div className="glass-panel media-empty">حكاية سوما بتكبر يومًا بعد يوم — الأحداث المضافة هتظهر هنا.</div>}
        </section>

        {!!(entries.timeCapsule ?? []).length && <section className="content-section"><div className="section-head"><div><p className="section-kicker">SEALED FOR THE FUTURE</p><h2 className="section-title">كبسولة الزمن</h2></div></div><div className="entry-list">{entries.timeCapsule.map((entry) => <article className="glass-panel entry-card" key={entry.id}><div><h3>{entry.title}</h3><p>{entry.body}</p></div><time className="entry-date">{formatDate(entry.startsAt || entry.payload.openAt as string)}</time></article>)}</div></section>}

        <footer className="footer"><div className="footer-inner"><span>DESIGNED WITH LOVE. BUILT WITH PERFECTION.</span><a href="/api/access" onClick={async (event) => { event.preventDefault(); await fetch("/api/access", { method: "DELETE" }); window.location.reload(); }}>قفل العالم</a></div><p style={{ marginTop: 18 }}>خلفية كونية: SOMA WORLD</p></footer>
      </div>

      {activeSurprise && <div className="surprise-modal" role="dialog" aria-modal="true" aria-labelledby="surprise-title" onClick={() => setActiveSurprise(null)}><motion.div className="glass-panel" initial={reduceMotion ? false : { scale: .94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} onClick={(event) => event.stopPropagation()}><span style={{ fontSize: 34 }}>✨</span><h2 id="surprise-title">{activeSurprise.title}</h2><p>{activeSurprise.body}</p><button className="glass-button" onClick={() => setActiveSurprise(null)}>حلوة أوي</button></motion.div></div>}
      {activeLetter && <div className="surprise-modal" role="dialog" aria-modal="true" aria-labelledby="letter-title" onClick={() => setActiveLetter(null)}><motion.div className="glass-panel" initial={reduceMotion ? false : { y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onClick={(event) => event.stopPropagation()}><p className="section-kicker">A LETTER FOR SOMA</p><h2 id="letter-title">{activeLetter.title}</h2><p style={{ whiteSpace: "pre-line" }}>{activeLetter.body}</p><button className="glass-button" onClick={() => setActiveLetter(null)}>ارجعي لعالمك</button></motion.div></div>}
    </main>
  );
}
