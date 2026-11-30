import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/security";
import { getGoogleRedirectUri, isGoogleOAuthConfigured } from "@/lib/google-calendar";

export async function GET(req: Request) {
  try {
    await requireUser();
    const { origin } = new URL(req.url);
    const configured = isGoogleOAuthConfigured();
    const settings = await prisma.companySettings.findUnique({ where: { id: "default" } });
    const connected = Boolean(settings?.googleAccessTokenEnc);
    const redirectUri = getGoogleRedirectUri(origin);

    let authUrl = "";
    if (configured) {
      const params = new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/userinfo.email",
        access_type: "offline",
        prompt: "consent",
      });
      authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    }

    return NextResponse.json({
      configured,
      connected,
      email: settings?.googleCalendarEmail || "",
      redirectUri,
      authUrl,
    });
  } catch {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
}

export async function DELETE() {
  try {
    await requireUser(["SUPER_ADMIN"]);
    await prisma.companySettings.update({
      where: { id: "default" },
      data: {
        googleCalendarEmail: "",
        googleAccessTokenEnc: null,
        googleRefreshTokenEnc: null,
        googleTokenExpiry: null,
      },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Erreur déconnexion Google Calendar" }, { status: 500 });
  }
}
