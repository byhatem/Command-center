import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { prisma } from "./prisma";

export const SESSION_COOKIE = "edugo_cc_session";
const SESSION_TTL_HOURS = 12;

export type UserRole =
  | "SUPER_ADMIN"
  | "COMMERCIAL"
  | "PROJET_TECH"
  | "PEDAGOGIE"
  | "FINANCE_COMPTA";

function getEncryptionKey(): Buffer {
  const raw =
    process.env.ENCRYPTION_KEY ||
    process.env.AUTH_SECRET ||
    "edugo-fallback-dev-key-must-be-set-in-env-32bytes";
  return crypto.createHash("sha256").update(raw).digest();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const key = getEncryptionKey();
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

export function decryptSecret(payload: string): string {
  const [ivHex, tagHex, encHex] = payload.split(":");
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const dec = Buffer.concat([
    decipher.update(Buffer.from(encHex, "hex")),
    decipher.final(),
  ]);
  return dec.toString("utf8");
}

export function hashToken(rawToken: string): string {
  const secret = process.env.AUTH_SECRET || "edugo-dev-secret";
  return crypto.createHmac("sha256", secret).update(rawToken).digest("hex");
}

// Sliding window in-memory rate limiter (OWASP anti-brute-force)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  key: string,
  maxRequests = 10,
  windowMs = 60_000
): { ok: boolean; remaining: number } {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt < now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: maxRequests - 1 };
  }
  if (entry.count >= maxRequests) {
    return { ok: false, remaining: 0 };
  }
  entry.count += 1;
  return { ok: true, remaining: maxRequests - entry.count };
}

export async function getClientIp(): Promise<string> {
  try {
    const h = await headers();
    return (
      h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      h.get("x-real-ip") ||
      "127.0.0.1"
    );
  } catch {
    return "127.0.0.1";
  }
}

export async function logAudit(params: {
  userId?: string | null;
  userEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
}) {
  const ipAddress = await getClientIp();
  await prisma.auditLog.create({
    data: {
      userId: params.userId ?? null,
      userEmail: params.userEmail ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      detailsJson: params.details ? JSON.stringify(params.details) : null,
      ipAddress,
    },
  });
}

export async function createSession(userId: string) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 3600 * 1000);
  const ipAddress = await getClientIp();
  let userAgent = "";
  try {
    userAgent = (await headers()).get("user-agent") || "";
  } catch {
    userAgent = "";
  }

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      ipAddress,
      userAgent: userAgent.slice(0, 240),
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure: Boolean(process.env.VERCEL || process.env.FORCE_SECURE_COOKIE === "true"),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return { expiresAt };
}

export async function destroySession() {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  if (raw) {
    await prisma.session
      .deleteMany({ where: { tokenHash: hashToken(raw) } })
      .catch(() => {});
  }
  cookieStore.delete(SESSION_COOKIE);
}

const TRUSTED_DEVICE_COOKIE = "edugo_trusted_device";
const TRUSTED_DEVICE_DAYS = 30;

function signTrustedPayload(payload: string, secretAnchor: string): string {
  const key = process.env.AUTH_SECRET || "edugo-dev-secret";
  return crypto
    .createHmac("sha256", `${key}:${secretAnchor.slice(0, 16)}`)
    .update(payload)
    .digest("hex");
}

export async function setTrustedDeviceCookie(userId: string, secretAnchor: string) {
  const expiresAtMs = Date.now() + TRUSTED_DEVICE_DAYS * 24 * 3600 * 1000;
  const payload = `${userId}.${expiresAtMs}`;
  const sig = signTrustedPayload(payload, secretAnchor);
  const cookieStore = await cookies();
  cookieStore.set(TRUSTED_DEVICE_COOKIE, `${payload}.${sig}`, {
    httpOnly: true,
    secure: Boolean(process.env.VERCEL || process.env.FORCE_SECURE_COOKIE === "true"),
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAtMs),
  });
}

export async function isTrustedDevice(userId: string, secretAnchor: string): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(TRUSTED_DEVICE_COOKIE)?.value;
    if (!raw) return false;
    const parts = raw.split(".");
    if (parts.length !== 3) return false;
    const [cookieUserId, expStr, sig] = parts;
    const expMs = Number(expStr);
    if (cookieUserId !== userId || !Number.isFinite(expMs) || expMs < Date.now()) return false;
    const expected = signTrustedPayload(`${cookieUserId}.${expStr}`, secretAnchor);
    const a = Buffer.from(sig, "hex");
    const b = Buffer.from(expected, "hex");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  if (!raw) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(raw) },
    include: { user: true },
  });

  if (!session || session.expiresAt < new Date()) {
    if (session) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    }
    return null;
  }

  return session.user;
}

export async function requireUser(allowedRoles?: UserRole[]) {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  if (
    allowedRoles &&
    user.role !== "SUPER_ADMIN" &&
    !allowedRoles.includes(user.role as UserRole)
  ) {
    throw new Error("FORBIDDEN");
  }
  return user;
}

// 2FA TOTP Helpers (RFC 6238 — Google Authenticator / Authy)
export async function generateTotpSetup(email: string) {
  const secret = authenticator.generateSecret();
  const otpauth = authenticator.keyuri(email, "EDUGO Command Center", secret);
  const qrDataUrl = await QRCode.toDataURL(otpauth);
  return { secret, otpauth, qrDataUrl };
}

export function verifyTotpCode(code: string, encryptedSecret: string): boolean {
  const secret = decryptSecret(encryptedSecret);
  const clean = code.replace(/\s+/g, "");
  return authenticator.check(clean, secret);
}

export function generateBackupCodes(): { plain: string[]; hashedJson: string } {
  const plain: string[] = [];
  const hashed: string[] = [];
  for (let i = 0; i < 8; i++) {
    const code = `${crypto.randomBytes(2).toString("hex").toUpperCase()}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;
    plain.push(code);
    hashed.push(hashToken(code));
  }
  return { plain, hashedJson: JSON.stringify(hashed) };
}
