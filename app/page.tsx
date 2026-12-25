import { hasSiteAccess } from "@/lib/site-session";
import { AccessGate } from "@/components/access-gate";
import { SomaExperience } from "@/components/soma-experience";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const allowed = await hasSiteAccess();
  return allowed ? <SomaExperience /> : <AccessGate />;
}
