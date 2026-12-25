"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ADMIN_EMAIL, authClient } from "@/lib/auth-client";

type HealthState = {
  databaseConfigured: boolean;
  storageConfigured: boolean;
  sessionConfigured: boolean;
};

export default function AdminLoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState<HealthState | null>(null);
  const router = useRouter();

  useEffect(() => {
    void fetch("/api/health", { cache: "no-store" })
      .then(async (response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data && typeof data === "object") setHealth(data as HealthState);
      })
      .catch(() => undefined);
  }, []);

  const missing: string[] = [];
  if (health && !health.databaseConfigured) missing.push("SUPABASE_DATABASE_URL");
  if (health && !health.sessionConfigured) missing.push("SESSION_SECRET");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const result = await authClient.signIn.email({ email: ADMIN_EMAIL, password, rememberMe: true, callbackURL: "/admin" });
      if (result.error) throw new Error(result.error.message || "كلمة المرور غير صحيحة.");
      router.replace("/admin"); router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذّر تسجيل الدخول.");
    } finally { setBusy(false); }
  }

  return (
    <main className="admin-page login-shell">
      <div className="site-bg" aria-hidden="true" />
      <section className="glass-panel admin-login">
        <p className="section-kicker" dir="ltr">SOMA MASTER CONTROL</p>
        <h1 dir="ltr">SOMA ADMIN ACCESS</h1>
        <p>لوحة الإدارة منفصلة عن عالم سوما، والدخول محمي على الخادم.</p>
        {missing.length > 0 && (
          <div className="setup-card" role="status">
            متغيرات البيئة التالية غير مضبوطة بعد على الخادم:{" "}
            <strong dir="ltr">{missing.join(" · ")}</strong>. أضفها في Vercel ثم نفّذ Redeploy وتهيئة الأدمن.
          </div>
        )}
        <form className="admin-login-form" onSubmit={submit}>
          <label className="field-label" htmlFor="admin-password">كلمة مرور الأدمن</label>
          <input id="admin-password" className="glass-input" type="password" autoComplete="current-password" minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} required />
          <button className="glass-button" disabled={busy}>{busy ? "جارٍ التحقق…" : "دخول آمن"}</button>
          {error && <p className="form-error" role="alert">{error}</p>}
        </form>
        <p className="form-note" style={{ marginTop: 20 }}>التسجيل الذاتي مغلق. كلمة المرور لا تُخزّن في المتصفح.</p>
        <Link className="quiet-link" href="/" style={{ display: "inline-block", marginTop: 16 }}>العودة إلى SOMA WORLD</Link>
      </section>
    </main>
  );
}
