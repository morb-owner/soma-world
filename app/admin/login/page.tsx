"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type HealthState = {
  storageMode: "github" | "local" | "readonly";
  githubConfigured: boolean;
  sessionConfigured: boolean;
  adminPasswordConfigured: boolean;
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
  if (health && !health.sessionConfigured) missing.push("SESSION_SECRET");
  if (health && health.storageMode === "readonly") missing.push("GITHUB_TOKEN");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string; ok?: boolean };
      if (!response.ok || result.ok !== true) {
        throw new Error(result.error || "كلمة المرور غير صحيحة.");
      }
      router.replace("/admin");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذّر تسجيل الدخول.");
    } finally {
      setBusy(false);
    }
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
            للحفظ الدائم والدخول، أضف المتغيرات التالية في Vercel ثم اعمل Redeploy:{" "}
            <strong dir="ltr">{missing.join(" · ")}</strong>
          </div>
        )}
        <form className="admin-login-form" onSubmit={submit}>
          <label className="field-label" htmlFor="admin-password">كلمة مرور الأدمن</label>
          <input id="admin-password" className="glass-input" type="password" autoComplete="current-password" minLength={4} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} required />
          <button className="glass-button" disabled={busy}>{busy ? "جارٍ التحقق…" : "دخول آمن"}</button>
          {error && <p className="form-error" role="alert">{error}</p>}
        </form>
        <p className="form-note" style={{ marginTop: 20 }}>البيانات تُحفظ تلقائيًا في ملفات JSON داخل مستودع GitHub الخاص.</p>
        <Link className="quiet-link" href="/" style={{ display: "inline-block", marginTop: 16 }}>العودة إلى SOMA WORLD</Link>
      </section>
    </main>
  );
}
