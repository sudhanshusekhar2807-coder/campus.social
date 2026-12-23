import { getSessionUser } from "@/lib/auth";
import { ensureSeedData } from "@/lib/seed";
import { AuthGate } from "@/components/AuthGate";
import { SocialWorkspace } from "@/components/SocialWorkspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureSeedData();
  const user = await getSessionUser();

  if (!user || user.verification_status !== "VERIFIED") {
    return <AuthGate />;
  }

  return <SocialWorkspace initialUser={user} />;
}
