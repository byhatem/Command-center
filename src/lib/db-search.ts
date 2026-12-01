/**
 * Case-insensitive text search that works on both databases:
 * - SQLite (local): LIKE is already case-insensitive for ASCII, and Prisma rejects `mode`.
 * - PostgreSQL (Vercel production): needs `mode: "insensitive"` to keep search behaviour identical.
 */
const IS_POSTGRES = /^postgres(ql)?:\/\//i.test(process.env.DATABASE_URL || "");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function textMatch(q: string): any {
  return IS_POSTGRES ? { contains: q, mode: "insensitive" } : { contains: q };
}
