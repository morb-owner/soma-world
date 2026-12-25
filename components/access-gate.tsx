"use client";

import { FormEvent, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { LockKeyhole, Sparkles } from "lucide-react";

export function AccessGate() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const reduceMotion = useReducedMotion();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/access", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const contentType = response.headers.get("content-type") ?? "";
      let result: { error?: string; ok?: boolean } = {};
      if (contentType.includes("json")) {
        const parsed = await response.json().catch(() => null);
        if (parsed && typeof parsed === "object") result = parsed;
      }
      if (!response.ok) throw new Error(result.error || "خدمة الدخول غير متاحة حاليًا. حاولي لاحقًا.");
      if (result.ok !== true) throw new Error("تعذّر التحقق من الدخول. حاولي مرة أخرى.");
      window.location.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "حدث خطأ غير متوقع.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="soma-page">
      <div className="site-bg" aria-hidden="true" />
      <div className="wrap">
        <header className="topbar">
          <div className="brand"><span className="brand-mark">S</span><span>SOMA WORLD</span></div>
          <span className="top-chip">A PRIVATE LITTLE UNIVERSE</span>
        </header>
        <section className="gate" aria-labelledby="gate-title">
          <motion.div className="gate-card" initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .7 }}>
            <div className="gate-orbit" aria-hidden="true"><span>S</span></div>
            <p className="eyebrow" dir="ltr">A LITTLE UNIVERSE MADE JUST FOR SOMA</p>
            <h1 id="gate-title" dir="ltr">SOMA</h1>
            <p className="gate-copy">أهلًا بسوما.. يمكن العالم كبير جدًا، لكن النهارده حبيت أعملك عالم صغير مخصوص ليكي.</p>
            <p className="gate-sub" dir="ltr">Not just a website. A world made for her.</p>
            <form className="password-form" onSubmit={submit}>
              <label className="field-label" htmlFor="site-password">كلمة المرور</label>
              <input id="site-password" className="glass-input" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="اكتبي كلمة المرور للدخول" required minLength={4} maxLength={128} aria-describedby={error ? "gate-error" : "gate-note"} />
              <button className="glass-button" type="submit" disabled={busy}>{busy ? "لحظة صغيرة…" : <><Sparkles size={16} /> افتحي عالمك</>}</button>
              {error ? <p id="gate-error" className="form-error" role="alert">{error}</p> : <p id="gate-note" className="form-note">مساحة شخصية — الوصول محمي ويُتحقق منه على الخادم.</p>}
            </form>
            <div className="privacy-note"><LockKeyhole size={13} style={{ verticalAlign: "-2px", marginLeft: 5 }} /> محتوى خاص، لا يُفهرس في محركات البحث</div>
          </motion.div>
        </section>
        <footer className="footer"><div className="footer-inner"><span>صُنِع بحب، عشان سوما.</span><Link className="quiet-link" href="/admin/login">SOMA ADMIN ACCESS</Link></div></footer>
      </div>
    </main>
  );
}
