import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/security";
import CommandCenterApp from "@/components/CommandCenterApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <CommandCenterApp
      initialUser={{
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        totpEnabled: user.totpEnabled,
      }}
    />
  );
}
