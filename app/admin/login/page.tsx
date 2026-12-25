"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ADMIN_EMAIL, authClient } from "@/lib/auth-client";

export default function AdminLoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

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

  return <main className="admin-page login-shell"><div className="site-bg" aria-hidden="true" /><section className="glass-panel admin-login"><p className="section-kicker">SOMA MASTER CONTROL</p><h1>SOMA ADMIN ACCESS</h1><p>لوحة الإدارة منفصلة عن عالم سوما، والدخول محمي على الخادم.</p><div className="setup-card">يلزم إعداد Supabase ومتغيرات البيئة وإنشاء حساب الأدمن مرة واحدة قبل تسجيل الدخول.</div><form className="admin-login-form" onSubmit={submit}><label className="field-label" htmlFor="admin-password">كلمة مرور الأدمن</label><input id="admin-password" className="glass-input" type="password" autoComplete="current-password" minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} required /><button className="glass-button" disabled={busy}>{busy ? "جارٍ التحقق…" : "دخول آمن"}</button>{error && <p className="form-error" role="alert">{error}</p>}</form><p className="form-note" style={{ marginTop: 20 }}>التسجيل الذاتي مغلق. كلمة المرور لا تُخزّن في المتصفح.</p><Link className="quiet-link" href="/" style={{ display: "inline-block", marginTop: 16 }}>العودة إلى SOMA WORLD</Link></section></main>;
}
