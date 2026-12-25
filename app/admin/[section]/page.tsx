import { notFound, redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-session";
import { AdminWorkspace } from "@/components/admin-workspace";

export const dynamic = "force-dynamic";
const sections = new Set(["home-editor", "messages", "love-letters", "memories", "photos", "videos", "music", "surprises", "timeline", "time-capsule", "birthday", "appearance", "analytics", "security", "backup", "settings"]);
export default async function AdminSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!sections.has(section)) notFound();
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  return <AdminWorkspace section={section} />;
}
