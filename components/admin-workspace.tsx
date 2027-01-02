"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Archive, ArrowDown, ArrowUp, BarChart3, Cake, ChevronLeft, Clock3, Compass, FileHeart, Film, Image, LayoutDashboard, LockKeyhole, Mail, Music2, Palette, Save, Settings, Shield, Sparkles, Trash2, Upload, X } from "lucide-react";
import { contentLabels, type ContentKind } from "@/lib/content";

type Entry = { id: string; kind: string; title: string; body: string; payload: Record<string, unknown>; startsAt: string | null; endsAt: string | null; isPublished: boolean; sortOrder: number; createdAt: string };
type Stats = { totals: Record<string, number>; latest: { action: string; entityType: string | null; createdAt: string }[]; popular: { route: string; views: number }[] };
const navigation = [
  { id: "dashboard", label: "لوحة المعلومات", icon: LayoutDashboard },
  { id: "home-editor", label: "تحرير الصفحة الرئيسية", icon: Compass },
  { id: "messages", label: "الرسائل", icon: Mail },
  { id: "love-letters", label: "جوابات الحب", icon: FileHeart },
  { id: "memories", label: "الذكريات", icon: Clock3 },
  { id: "photos", label: "الصور", icon: Image },
  { id: "videos", label: "الفيديوهات", icon: Film },
  { id: "music", label: "استوديو الموسيقى", icon: Music2 },
  { id: "surprises", label: "المفاجآت", icon: Sparkles },
  { id: "timeline", label: "الخط الزمني", icon: Activity },
  { id: "time-capsule", label: "كبسولة الزمن", icon: Clock3 },
  { id: "birthday", label: "مدير عيد الميلاد", icon: Cake },
  { id: "appearance", label: "استوديو المظهر", icon: Palette },
  { id: "analytics", label: "التحليلات", icon: BarChart3 },
  { id: "security", label: "مركز الأمان", icon: Shield },
  { id: "backup", label: "نسخ احتياطي", icon: Archive },
  { id: "settings", label: "الإعدادات", icon: Settings },
];
const kindBySection: Record<string, ContentKind> = { messages: "message", "love-letters": "letter", memories: "memory", photos: "photo", videos: "video", music: "song", surprises: "surprise", timeline: "timeline", "time-capsule": "timeCapsule", birthday: "wish" };
const titleBySection = Object.fromEntries(navigation.map((item) => [item.id, item.label]));
const initialStats: Stats = { totals: {}, latest: [], popular: [] };

function messageFrom(data: unknown, fallback: string) { return data && typeof data === "object" && "error" in data && typeof (data as { error: unknown }).error === "string" ? String((data as { error: string }).error) : fallback; }
function isoToLocal(value?: string | null) { if (!value) return ""; const date = new Date(value); if (Number.isNaN(date.getTime())) return ""; const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000); return local.toISOString().slice(0, 16); }

export function AdminWorkspace({ section = "dashboard" }: { section?: string }) {
  const [stats, setStats] = useState(initialStats);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [form, setForm] = useState({ title: "", body: "", payload: "{}", startsAt: "", endsAt: "", isPublished: true, sortOrder: 0 });
  const [publishAfterUpload, setPublishAfterUpload] = useState(true);
  const router = useRouter();
  const kind = kindBySection[section];
  const currentTitle = titleBySection[section] || "لوحة المعلومات";
  const isSettings = ["home-editor", "appearance", "settings"].includes(section);
  const isSecurity = section === "security";
  const isBackup = section === "backup";

  useEffect(() => {
    void (async () => {
      setError(""); setStatus("");
      if (["dashboard", "analytics"].includes(section)) {
        const response = await fetch("/api/admin/stats", { cache: "no-store" }).catch(() => null);
        if (!response) { setError("تعذّر الوصول إلى واجهة البيانات."); return; }
        const data = await response.json();
        if (!response.ok) { setError(messageFrom(data, "تعذّر تحميل الإحصائيات.")); return; }
        setStats(data); return;
      }
      if (kind) {
        const response = await fetch(`/api/content/${kind}?admin=1`, { cache: "no-store" }).catch(() => null);
        if (!response) { setError("تعذّر الوصول إلى واجهة المحتوى."); return; }
        const data = await response.json();
        if (!response.ok) { setError(messageFrom(data, "تعذّر تحميل المحتوى.")); return; }
        setEntries(data.items); return;
      }
      if (isSettings) {
        const response = await fetch("/api/admin/settings", { cache: "no-store" }).catch(() => null);
        if (!response) { setError("تعذّر تحميل إعدادات الموقع."); return; }
        const data = await response.json();
        if (!response.ok) { setError(messageFrom(data, "تعذّر تحميل الإعدادات.")); return; }
        setSettings(data.settings || {});
      }
    })();
  }, [section, kind, isSettings]);

  const mediaKind = useMemo(() => section === "photos" ? "photo" : section === "videos" ? "video" : section === "music" ? "song" : null, [section]);
  function resetForm() { setEditing(null); setForm({ title: "", body: "", payload: "{}", startsAt: "", endsAt: "", isPublished: true, sortOrder: 0 }); }
  function editEntry(item: Entry) { setEditing(item); setForm({ title: item.title, body: item.body, payload: JSON.stringify(item.payload, null, 2), startsAt: isoToLocal(item.startsAt), endsAt: isoToLocal(item.endsAt), isPublished: item.isPublished, sortOrder: item.sortOrder }); window.scrollTo({ top: 0, behavior: "smooth" }); }

  async function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!kind) return; setBusy(true); setError(""); setStatus("");
    try {
      let payload: Record<string, unknown>;
      try { payload = JSON.parse(form.payload) as Record<string, unknown>; if (!payload || Array.isArray(payload) || typeof payload !== "object") throw new Error(); }
      catch { throw new Error("البيانات الإضافية يجب أن تكون JSON صالحًا (مثال: {})."); }
      const data = { title: form.title, body: form.body, payload, startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null, endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null, isPublished: form.isPublished, sortOrder: Number(form.sortOrder) };
      const response = await fetch(`/api/content/${kind}`, { method: editing ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(editing ? { id: editing.id, data } : data) });
      const result = await response.json();
      if (!response.ok) throw new Error(messageFrom(result, "تعذّر حفظ المحتوى."));
      setStatus(editing ? "تم حفظ التعديلات." : "تمت إضافة المحتوى."); resetForm(); await reloadEntries();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذّر حفظ المحتوى."); }
    finally { setBusy(false); }
  }

  async function reloadEntries() {
    if (!kind) return;
    const response = await fetch(`/api/content/${kind}?admin=1`, { cache: "no-store" });
    const data = await response.json(); if (response.ok) setEntries(data.items);
  }

  async function togglePublish(item: Entry) {
    if (!kind) return; setBusy(true); setError(""); setStatus("");
    try {
      const response = await fetch(`/api/content/${kind}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          data: { title: item.title, body: item.body, payload: item.payload, startsAt: item.startsAt, endsAt: item.endsAt, isPublished: !item.isPublished, sortOrder: item.sortOrder },
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(messageFrom(data, "تعذّر تحديث حالة النشر."));
      setStatus(!item.isPublished ? "تم نشر المحتوى وأصبح ظاهرًا في الموقع." : "تم تحويل المحتوى إلى مسودة.");
      await reloadEntries();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذّر تحديث حالة النشر."); }
    finally { setBusy(false); }
  }

  async function deleteEntry(item: Entry) {
    if (!kind || !window.confirm(`حذف «${item.title}»؟ لا يمكن استعادة سجل المحتوى بعد الحذف.`)) return;
    const response = await fetch(`/api/content/${kind}`, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: item.id }) });
    const data = await response.json(); if (!response.ok) setError(messageFrom(data, "تعذّر الحذف.")); else { setStatus("تم حذف العنصر."); await reloadEntries(); }
  }

  async function shiftEntry(item: Entry, delta: number) {
    if (!kind) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/content/${kind}?admin=1`, { cache: "no-store" });
      const list = await response.json(); if (!response.ok || !Array.isArray(list.items)) return;
      const ordered: Entry[] = list.items; const index = ordered.findIndex((row) => row.id === item.id); const target = index + delta;
      if (target < 0 || target >= ordered.length) return;
      const a = ordered[index], b = ordered[target];
      const nextAOrder = a.sortOrder === b.sortOrder ? target : b.sortOrder;
      const nextBOrder = a.sortOrder === b.sortOrder ? index : a.sortOrder;
      // Sequential PATCHes avoid concurrent GitHub SHA conflicts on data/content.json.
      for (const [row, sortOrder] of [[a, nextAOrder], [b, nextBOrder]] as const) {
        const res = await fetch(`/api/content/${kind}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: row.id, data: { title: row.title, body: row.body, payload: row.payload, startsAt: row.startsAt, endsAt: row.endsAt, isPublished: row.isPublished, sortOrder } }) });
        if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(messageFrom(err, "تعذّر تغيير الترتيب.")); }
      }
      await reloadEntries();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذّر تغيير الترتيب."); }
    finally { setBusy(false); }
  }

  async function saveSetting(key: string, value: unknown) {
    setBusy(true); setError(""); setStatus("");
    try { const response = await fetch("/api/admin/settings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key, value }) }); const data = await response.json(); if (!response.ok) throw new Error(messageFrom(data, "تعذّر حفظ الإعداد.")); setStatus("تم حفظ الإعداد في GitHub."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "تعذّر حفظ الإعداد."); }
    finally { setBusy(false); }
  }

  async function uploadMedia(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file || !mediaKind) return; setBusy(true); setError(""); setStatus("");
    try {
      if (file.size > 4 * 1024 * 1024) {
        throw new Error("الحد الأقصى للرفع المباشر هو 4 ميجابايت (قيد Vercel). للملفات الأكبر الصق رابطًا مباشرًا في خانة JSON بالشكل {\"externalUrl\":\"https://...\"}.");
      }
      const formData = new FormData();
      formData.append("kind", mediaKind);
      formData.append("publish", publishAfterUpload ? "1" : "0");
      formData.append("file", file);
      const response = await fetch("/api/media/upload", { method: "POST", body: formData });
      const done = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(messageFrom(done, "تعذّر رفع الملف."));
      setStatus(publishAfterUpload ? "تم رفع الملف ونشره في الموقع بنجاح." : "تم حفظ الملف في GitHub كمسودة. انشره من القائمة أدناه ليظهر في الموقع.");
      await reloadEntries();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذّر رفع الملف."); }
    finally { setBusy(false); event.target.value = ""; }
  }

  async function exportBackup() {
    const response = await fetch("/api/admin/export", { cache: "no-store" });
    if (!response.ok) { const data = await response.json(); setError(messageFrom(data, "تعذّر تنزيل النسخة.")); return; }
    const blob = await response.blob(); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = `soma-world-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(url); setStatus("تم تنزيل نسخة JSON.");
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    try { if (file.size > 5_000_000) throw new Error("حجم الملف يتجاوز 5 ميجابايت."); const json = await file.text(); const response = await fetch("/api/admin/import", { method: "POST", headers: { "content-type": "application/json" }, body: json }); const result = await response.json(); if (!response.ok) throw new Error(messageFrom(result, "ملف النسخة غير صالح.")); setStatus(`اكتمل الدمج: ${result.imported.content} عنصر محتوى.`); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "تعذّر استيراد النسخة."); }
    finally { event.target.value = ""; }
  }

  async function changeSitePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setStatus(""); const formData = new FormData(event.currentTarget); const sitePassword = String(formData.get("sitePassword") || "");
    try { const response = await fetch("/api/admin/settings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sitePassword }) }); const data = await response.json(); if (!response.ok) throw new Error(messageFrom(data, "تعذّر تغيير كلمة مرور الموقع.")); (event.currentTarget as HTMLFormElement).reset(); setStatus("تم تغيير كلمة مرور الموقع."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "تعذّر تغيير كلمة المرور."); }
    finally { setBusy(false); }
  }

  async function changeAdminPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setStatus(""); const formData = new FormData(event.currentTarget); const currentPassword = String(formData.get("currentPassword") || ""); const newPassword = String(formData.get("newPassword") || "");
    try { const response = await fetch("/api/admin/change-password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ currentPassword, newPassword }) }); const data = await response.json(); if (!response.ok) throw new Error(messageFrom(data, "تعذّر تغيير كلمة المرور.")); (event.currentTarget as HTMLFormElement).reset(); setStatus("تم تغيير كلمة مرور الأدمن وإبطال الجلسات الأخرى."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "تعذّر تغيير كلمة المرور."); }
    finally { setBusy(false); }
  }

  async function signOut() { await fetch("/api/admin/logout", { method: "POST" }); router.replace("/"); router.refresh(); }
  const statsItems = [["إجمالي الزيارات", stats.totals.visits], ["زيارات اليوم", stats.totals.dailyVisits], ["عدد المحتويات", stats.totals.messages], ["الصور", stats.totals.photos], ["الأغاني", stats.totals.songs], ["المفاجآت", stats.totals.surprises], ["الأقسام", stats.totals.pages], ["ملفات الوسائط", stats.totals.media]] as const;

  return <main className="admin-page"><div className="admin-layout">
    <aside className="admin-sidebar"><Link href="/admin" className="admin-brand"><span className="brand-mark">S</span><span><strong>SOMA CONTROL</strong><small>PRIVATE STUDIO</small></span></Link><nav className="admin-nav">{navigation.map(({ id, label, icon: Icon }) => <Link className={id === section ? "active" : ""} key={id} href={id === "dashboard" ? "/admin" : `/admin/${id}`}><Icon size={16} />{label}</Link>)}</nav><button className="small-button" onClick={signOut}><LockKeyhole size={14} /> تسجيل الخروج</button></aside>
    <div className="admin-main"><header className="admin-header"><div><p className="section-kicker">SOMA MASTER CONTROL</p><h1>{currentTitle}</h1><p>تحكم آمن في عالم سوما ومحتواه.</p></div><button className="glass-button subtle" onClick={() => router.push("/")}><ChevronLeft size={15} /> العودة للموقع</button></header>
      {error && <div className="status-note" role="alert">{error}</div>}{status && <div className="status-note" role="status">{status}</div>}
      {(section === "dashboard" || section === "analytics") && <>
        <div className="admin-stats">{statsItems.map(([label, value]) => <div className="glass-panel stat-card" key={label}><span>{label}</span><strong>{value === undefined ? "—" : value}</strong></div>)}</div>
        {section === "analytics" ? <section className="glass-panel admin-panel"><h2>الصفحات الأكثر مشاهدة (بيانات فعلية)</h2>{stats.popular.length ? stats.popular.map((row) => <div className="admin-row" key={row.route}><span>{row.route}</span><strong>{row.views}</strong></div>) : <p className="form-note">لا توجد زيارات مسجلة بعد.</p>}</section> : <section className="glass-panel admin-panel"><h2>آخر التعديلات</h2>{stats.latest.length ? stats.latest.map((row, index) => <div className="admin-row" key={`${row.action}-${index}`}><span>{row.action}{row.entityType ? ` · ${row.entityType}` : ""}</span><small>{new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(row.createdAt))}</small></div>) : <p className="form-note">لا توجد تعديلات في سجل النشاط حتى الآن.</p>}</section>}
        <div className="status-note" style={{ marginTop: 18 }}>الإحصاءات تُقرأ مباشرة من ملفات JSON في مستودع GitHub (تم إيقاف عدّاد الزيارات حتى لا يمتلئ سجل الـ commits).</div>
      </>}

      {kind && <>
        <section className="glass-panel admin-panel"><h2>{editing ? "تعديل المحتوى" : `إضافة ${contentLabels[kind]}`}</h2><form className="admin-content-form" onSubmit={saveEntry}>
          <label className="field-label">العنوان<input className="glass-input" maxLength={160} required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
          <label className="field-label">ترتيب العرض<input className="glass-input" type="number" value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: Number(event.target.value) })} /></label>
          <label className="field-label wide">النص / الوصف<textarea className="glass-textarea" rows={4} maxLength={20000} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} /></label>
          <label className="field-label">يظهر من<input className="glass-input" type="datetime-local" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} /></label>
          <label className="field-label">يختفي في<input className="glass-input" type="datetime-local" value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} /></label>
          <label className="field-label wide">بيانات إضافية بصيغة JSON<textarea className="glass-textarea" rows={3} value={form.payload} onChange={(event) => setForm({ ...form, payload: event.target.value })} /></label>
          <label className="field-label wide" style={{ display: "flex", alignItems: "center", gap: 9 }}><input type="checkbox" checked={form.isPublished} onChange={(event) => setForm({ ...form, isPublished: event.target.checked })} /> نشر المحتوى الآن (أزل العلامة لحفظه كمسودة)</label>
          <div className="wide" style={{ display: "flex", gap: 10 }}><button className="glass-button" disabled={busy}><Save size={15} /> {busy ? "جارٍ الحفظ…" : editing ? "حفظ التعديل" : "إضافة محتوى"}</button>{editing && <button type="button" className="glass-button subtle" onClick={resetForm}><X size={15} /> إلغاء</button>}</div>
        </form></section>
        {mediaKind && <section className="glass-panel admin-panel"><h2>رفع ملف خاص (GitHub)</h2><p className="form-note">تُحفظ الصور والصوتيات الخفيفة (حتى <strong>4 ميجابايت</strong> على Vercel) داخل مجلد خاص <code>data/media/</code> في مستودع GitHub وتُعرض فقط بعد تسجيل الدخول. للملفات الأكبر يمكنك لصق رابط خارجي داخل حقل JSON بالشكل <code>{`{"externalUrl":"https://..."}`}</code>.</p><label className="field-label" style={{ display: "flex", alignItems: "center", gap: 9, marginTop: 12 }}><input type="checkbox" checked={publishAfterUpload} onChange={(event) => setPublishAfterUpload(event.target.checked)} /> نشر الملف تلقائيًا في الموقع فور رفعه</label><label className="glass-button subtle" style={{ display: "inline-flex", gap: 8, alignItems: "center", marginTop: 12 }}><Upload size={15} /> {busy ? "جارٍ الرفع…" : "اختيار ملف"}<input type="file" hidden accept={mediaKind === "photo" ? "image/jpeg,image/png,image/webp,image/avif,image/gif" : mediaKind === "video" ? "video/mp4,video/webm,video/quicktime" : "audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/wav,audio/webm"} onChange={uploadMedia} disabled={busy} /></label></section>}
        <section className="glass-panel admin-panel"><div className="admin-toolbar"><h2 style={{ margin: 0 }}>المحتوى الحالي · {entries.length}</h2><button className="small-button" onClick={() => void reloadEntries()}><Activity size={14} /> تحديث</button></div>{entries.length ? entries.map((item, index) => {
          const previewUrl = typeof item.payload?.signedUrl === "string" ? item.payload.signedUrl : null;
          return <article className="admin-row" key={item.id} style={{ flexDirection: "column", alignItems: "stretch", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div style={{ minWidth: 0, flex: "1 1 220px" }}><strong>{item.title}</strong><small>{item.isPublished ? "منشور ✅" : "مسودة (مخفي من الموقع)"}{item.startsAt ? ` · يبدأ ${new Date(item.startsAt).toLocaleString("ar-EG")}` : ""}</small>{item.body && <small>{item.body.slice(0, 120)}</small>}</div>
              <div className="admin-row-actions">
                <button className="small-button" disabled={busy} onClick={() => void togglePublish(item)}>{item.isPublished ? "إخفاء" : "نشر"}</button>
                <button className="small-button" aria-label="تحريك لأعلى" onClick={() => void shiftEntry(item, -1)} disabled={busy || index === 0}><ArrowUp size={14} /></button>
                <button className="small-button" aria-label="تحريك لأسفل" onClick={() => void shiftEntry(item, 1)} disabled={busy || index === entries.length - 1}><ArrowDown size={14} /></button>
                <button className="small-button" onClick={() => editEntry(item)}>تعديل</button>
                <button className="small-button danger" disabled={busy} onClick={() => void deleteEntry(item)}><Trash2 size={14} /> حذف</button>
              </div>
            </div>
            {previewUrl && item.kind === "song" && <audio controls preload="none" src={previewUrl} style={{ width: "100%" }} />}
            {previewUrl && item.kind === "photo" && <img src={previewUrl} alt={item.title} style={{ maxHeight: 160, width: "auto", maxWidth: "100%", borderRadius: 12, objectFit: "cover" }} />}
            {previewUrl && item.kind === "video" && <video controls playsInline preload="metadata" src={previewUrl} style={{ maxHeight: 220, width: "100%", borderRadius: 12 }} />}
          </article>;
        }) : <p className="form-note">لا يوجد محتوى بعد. أضف أول عنصر باستخدام النموذج أعلاه.</p>}</section>
      </>}

      {isSettings && <section className="glass-panel admin-panel"><h2>{section === "appearance" ? "المظهر" : "محتوى الصفحة الرئيسية"}</h2><label className="field-label">رسالة الترحيب<textarea className="glass-textarea" rows={5} value={String(settings.home_message ?? "أهلًا بسوما..\nيمكن العالم كبير جدًا، لكن النهارده حبيت أعملك عالم صغير مخصوص ليكي.")} onChange={(event) => setSettings({ ...settings, home_message: event.target.value })} /></label><button className="glass-button" style={{ marginTop: 12 }} disabled={busy} onClick={() => void saveSetting("home_message", settings.home_message ?? "أهلًا بسوما..\nيمكن العالم كبير جدًا، لكن النهارده حبيت أعملك عالم صغير مخصوص ليكي.")}><Save size={15} /> حفظ رسالة الصفحة</button><div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 20 }}><label className="field-label">اللون الأساسي<input className="glass-input" type="color" value={String(settings.primary_color ?? "#641b33")} onChange={(event) => setSettings({ ...settings, primary_color: event.target.value })} /></label><label className="field-label">اللون الثانوي<input className="glass-input" type="color" value={String(settings.secondary_color ?? "#d9b18a")} onChange={(event) => setSettings({ ...settings, secondary_color: event.target.value })} /></label></div><div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}><button className="glass-button" disabled={busy} onClick={() => void saveSetting("primary_color", settings.primary_color ?? "#641b33")}>حفظ اللون الأساسي</button><button className="glass-button subtle" disabled={busy} onClick={() => void saveSetting("secondary_color", settings.secondary_color ?? "#d9b18a")}>حفظ اللون الثانوي</button></div></section>}

      {isSecurity && <><section className="glass-panel admin-panel"><h2>تغيير كلمة مرور الأدمن</h2><form className="admin-content-form" onSubmit={changeAdminPassword}><label className="field-label">كلمة المرور الحالية<input name="currentPassword" type="password" className="glass-input" required autoComplete="current-password" /></label><label className="field-label">كلمة مرور جديدة (6 أحرف على الأقل)<input name="newPassword" type="password" className="glass-input" minLength={6} maxLength={128} required autoComplete="new-password" /></label><button className="glass-button" disabled={busy}><LockKeyhole size={15} /> تغيير كلمة المرور</button></form></section><section className="glass-panel admin-panel"><h2>تغيير كلمة مرور الموقع</h2><form onSubmit={changeSitePassword} className="admin-content-form"><label className="field-label">كلمة مرور الموقع الجديدة (4 أحرف على الأقل)<input name="sitePassword" className="glass-input" type="password" minLength={4} maxLength={128} required autoComplete="new-password" /></label><button className="glass-button" disabled={busy}>حفظ كلمة المرور</button></form><p className="form-note" style={{ marginTop: 12 }}>تُحفظ مباشرة داخل <code>data/auth.json</code> في مستودع GitHub الخاص بدون أي hash.</p></section></>}

      {isBackup && <section className="glass-panel admin-panel"><h2>نسخ احتياطي واستعادة</h2><p className="form-note">النسخة تضم المحتوى والإعدادات العامة وفهرس الوسائط، ولا تضم كلمات المرور. الاستيراد يدمج السجلات ولا يمسح بيانات غير موجودة في النسخة.</p><div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 18 }}><button className="glass-button" onClick={() => void exportBackup()}><Archive size={15} /> تنزيل نسخة JSON</button><label className="glass-button subtle" style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><Upload size={15} /> استيراد نسخة<input type="file" hidden accept="application/json,.json" onChange={importBackup} /></label></div></section>}

      {section === "home-editor" && <section className="glass-panel admin-panel"><h2>معاينة</h2><p className="form-note">هذه معاينة فورية لإعدادات اللون ورسالة الترحيب. النشر المباشر لا يحدث إلا بعد حفظ التغييرات.</p><div className="glass-panel" style={{ padding: 20, marginTop: 12, borderColor: String(settings.secondary_color ?? "#d9b18a") }}><strong style={{ color: String(settings.secondary_color ?? "#d9b18a") }}>SOMA</strong><p style={{ whiteSpace: "pre-line" }}>{String(settings.home_message ?? "أهلًا بسوما..")}</p></div></section>}

      {section === "appearance" && <section className="glass-panel admin-panel"><h2>استوديو المظهر</h2><p className="form-note">تم حفظ الألوان في <code>data/settings.json</code> داخل GitHub وتُطبّق مباشرة على الصفحة الرئيسية.</p><button className="small-button" onClick={() => router.push("/admin/home-editor")}>فتح محرر الصفحة الرئيسية</button></section>}
      {section === "settings" && <section className="glass-panel admin-panel"><h2>إعدادات النظام</h2><div className="admin-row"><span>المنطقة الزمنية</span><strong>Africa/Cairo</strong></div><div className="admin-row"><span>تخزين البيانات</span><strong>ملفات JSON في GitHub (بدون قاعدة بيانات)</strong></div><div className="admin-row"><span>الملفات المرفوعة</span><strong>مجلد خاص data/media/ في GitHub</strong></div><div className="admin-row"><span>حالة النشر</span><strong>تلقائي عند التفعيل (مع [skip ci])</strong></div></section>}
      {section === "home-editor" && <section className="glass-panel admin-panel"><h2>ملاحظة</h2><p className="form-note">بعض عناصر الصفحة مثل العداد والتجميعات تُشتق تلقائيًا. عدّلي الرسائل والأقسام في وحداتها الخاصة.</p></section>}
    </div>
  </div></main>;
}
