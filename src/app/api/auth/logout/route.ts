import { NextResponse } from "next/server";
import { destroySession, getCurrentUser, logAudit } from "@/lib/security";

export async function POST() {
  const user = await getCurrentUser();
  if (user) {
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "LOGOUT",
      entityType: "User",
      entityId: user.id,
    });
  }
  await destroySession();
  return NextResponse.json({ ok: true });
}
