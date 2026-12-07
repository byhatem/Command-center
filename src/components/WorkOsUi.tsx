"use client";

import { getAvatarColor } from "@/lib/constants";

/**
 * monday.com-inspired segmented Status Battery Bar.
 * Shows the exact proportional breakdown of statuses inside a group or KPI widget.
 */
export function StatusBatteryBar({
  segments,
  height = "h-2.5",
}: {
  segments: Array<{ id: string; label: string; count: number; hex: string }>;
  height?: string;
}) {
  const total = segments.reduce((acc, s) => acc + s.count, 0);
  if (total === 0) {
    return <div className={`w-full ${height} rounded-full bg-[#E6E9EF] dark:bg-[#30355B]`} />;
  }
  return (
    <div
      className={`w-full ${height} rounded-full overflow-hidden flex bg-[#E6E9EF] dark:bg-[#30355B] gap-[1px]`}
      title={segments
        .filter((s) => s.count > 0)
        .map((s) => `${s.label}: ${s.count} (${Math.round((s.count / total) * 100)}%)`)
        .join(" · ")}
    >
      {segments
        .filter((s) => s.count > 0)
        .map((s) => (
          <div
            key={s.id}
            style={{
              width: `${(s.count / total) * 100}%`,
              backgroundColor: s.hex,
            }}
            className="h-full transition-all duration-300"
          />
        ))}
    </div>
  );
}

/**
 * monday.com-inspired colored circular initials badge for Owners / Authors / Assignees.
 */
export function OwnerAvatar({
  name,
  size = "sm",
}: {
  name?: string | null;
  size?: "xs" | "sm" | "md";
}) {
  const clean = (name || "").trim();
  const dims =
    size === "xs" ? "w-5 h-5 text-[9px]" : size === "md" ? "w-7 h-7 text-[11px]" : "w-6 h-6 text-[10px]";

  if (!clean) {
    return (
      <span
        className={`${dims} rounded-full border border-dashed border-[#C3C6D4] dark:border-[#4B4E69] text-[#9699A6] inline-flex items-center justify-center shrink-0 font-semibold`}
        title="Non assigné"
      >
        ?
      </span>
    );
  }

  const parts = clean.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : clean.slice(0, 2).toUpperCase();

  return (
    <span
      style={{ backgroundColor: getAvatarColor(clean) }}
      className={`${dims} rounded-full text-white font-bold inline-flex items-center justify-center shrink-0 shadow-sm`}
      title={clean}
    >
      {initials}
    </span>
  );
}

/**
 * monday.com signature full-bleed colored status dropdown pill.
 */
export function MondayStatusSelect({
  value,
  options,
  onChange,
  compact = false,
  ariaLabel = "Statut",
}: {
  value: string;
  options: ReadonlyArray<{ id: string; label: string; hex: string }>;
  onChange: (next: string) => void;
  compact?: boolean;
  ariaLabel?: string;
}) {
  const current = options.find((o) => o.id === value) || options[0];
  return (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{ backgroundColor: current?.hex || "#797E93" }}
      className={`text-white font-bold rounded-lg border-0 cursor-pointer transition hover:brightness-95 focus:ring-2 focus:ring-[#6161FF]/40 ${
        compact ? "px-2 py-1 text-[11px]" : "px-3 py-1.5 text-xs min-h-[34px]"
      }`}
    >
      {options.map((o) => (
        <option key={o.id} value={o.id} className="bg-white dark:bg-[#181B34] text-[#323338] dark:text-white">
          {o.label}
        </option>
      ))}
    </select>
  );
}
