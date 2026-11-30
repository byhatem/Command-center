import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { encryptSecret, logAudit, requireUser } from "@/lib/security";
import { getGoogleRedirectUri, isGoogleOAuthConfigured } from "@/lib/google-calendar";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    if (!code || !isGoogleOAuthConfigured()) {
      return NextResponse.redirect(`${url.origin}/?gcal=error`);
    }

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: getGoogleRedirectUri(url.origin),
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${url.origin}/?gcal=token_error`);
    }
    const tokens = await tokenRes.json();

    let email = user.email;
    if (tokens.access_token) {
      const uiRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });
      if (uiRes.ok) {
        const ui = await uiRes.json();
        if (ui.email) email = ui.email;
      }
    }

    await prisma.companySettings.update({
      where: { id: "default" },
      data: {
        googleCalendarEmail: email,
        googleAccessTokenEnc: encryptSecret(tokens.access_token),
        googleRefreshTokenEnc: tokens.refresh_token
          ? encryptSecret(tokens.refresh_token)
          : undefined,
        googleTokenExpiry: new Date(Date.now() + Number(tokens.expires_in || 3500) * 1000),
      },
    });

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "GOOGLE_CALENDAR_OAUTH_CONNECTED",
      entityType: "CompanySettings",
      details: { email },
    });

    return NextResponse.redirect(`${url.origin}/?gcal=connected`);
  } catch {
    return NextResponse.redirect("http://localhost:3000/?gcal=error");
  }
}
