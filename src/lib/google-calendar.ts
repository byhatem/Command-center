import { prisma } from "./prisma";
import { decryptSecret, encryptSecret } from "./security";

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function getGoogleRedirectUri(origin: string): string {
  return process.env.GOOGLE_REDIRECT_URI || `${origin}/api/integrations/google/callback`;
}

async function getValidAccessToken(): Promise<string | null> {
  if (!isGoogleOAuthConfigured()) return null;
  const settings = await prisma.companySettings.findUnique({ where: { id: "default" } });
  if (!settings?.googleAccessTokenEnc) return null;

  const now = Date.now();
  if (settings.googleTokenExpiry && settings.googleTokenExpiry.getTime() > now + 60_000) {
    return decryptSecret(settings.googleAccessTokenEnc);
  }

  // Refresh token if expired
  if (!settings.googleRefreshTokenEnc) return null;
  const refreshToken = decryptSecret(settings.googleRefreshTokenEnc);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!data.access_token) return null;

  await prisma.companySettings.update({
    where: { id: "default" },
    data: {
      googleAccessTokenEnc: encryptSecret(data.access_token),
      googleTokenExpiry: new Date(Date.now() + Number(data.expires_in || 3500) * 1000),
    },
  });
  return data.access_token;
}

export async function pushAppointmentToGoogleCalendar(params: {
  summary: string;
  description: string;
  location: string;
  start: Date;
  end: Date;
}): Promise<{ synced: boolean; eventLink?: string }> {
  try {
    const token = await getValidAccessToken();
    if (!token) return { synced: false };

    const res = await fetch(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary: params.summary,
          description: params.description,
          location: params.location,
          start: { dateTime: params.start.toISOString(), timeZone: "Africa/Tunis" },
          end: { dateTime: params.end.toISOString(), timeZone: "Africa/Tunis" },
        }),
      }
    );
    if (!res.ok) return { synced: false };
    const ev = await res.json();
    return { synced: true, eventLink: ev.htmlLink };
  } catch {
    return { synced: false };
  }
}
