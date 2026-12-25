import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-session";
import { AdminWorkspace } from "@/components/admin-workspace";

export const dynamic = "force-dynamic";
export default async function AdminHomePage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  return <AdminWorkspace section="dashboard" />;
}
