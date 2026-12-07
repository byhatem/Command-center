"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { getAvatarColor } from "@/lib/constants";

/**
 * monday.com-inspired segmented Status Battery Bar.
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
    return <div className={`w-full ${height} rounded-full bg-[#E2E6F0] dark:bg-[#23252F]`} />;
  }
  return (
    <div
      className={`w-full ${height} rounded-full overflow-hidden flex bg-[#E2E6F0] dark:bg-[#23252F] gap-[1.5px]`}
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
    size === "xs"
      ? "w-6 h-6 text-[10px]"
      : size === "md"
      ? "w-8 h-8 text-xs"
      : "w-7 h-7 text-[11px]";

  if (!clean) {
    return (
      <span
        className={`${dims} rounded-full border border-dashed border-[#C3C6D4] dark:border-[#3A3D4D] text-[#9699A6] inline-flex items-center justify-center shrink-0 font-bold`}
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
 * monday.com Vibe signature interactive Status Picker Popover (replaces native browser <select>).
 * Opens a floating palette on desktop and a thumb-friendly bottom sheet on mobile.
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
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement | null>(null);

  const current = options.find((o) => o.id === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onScroll = () => setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  function toggleOpen(e: React.MouseEvent) {
    e.stopPropagation();
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      const popW = 216;
      const popH = Math.min(340, options.length * 42 + 48);
      const top =
        rect.bottom + 6 + popH > window.innerHeight
          ? Math.max(12, rect.top - popH - 6)
          : rect.bottom + 6;
      const left = Math.min(window.innerWidth - popW - 12, Math.max(12, rect.left));
      setPos({ top, left });
    }
    setOpen((o) => !o);
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={toggleOpen}
        style={{ backgroundColor: current?.hex || "#797E93" }}
        className={`monday-status-pill text-white font-bold rounded-lg inline-flex items-center justify-between gap-1.5 shadow-sm max-w-full ${
          compact
            ? "px-3 py-1.5 text-xs min-w-[126px]"
            : "px-3.5 py-2 text-xs sm:text-sm min-h-[38px] min-w-[140px]"
        }`}
      >
        <span className="truncate">{current?.label || value}</span>
        <ChevronDown className="w-3.5 h-3.5 opacity-85 shrink-0" />
      </button>

      {open && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setOpen(false);
          }}
          className="fixed inset-0 z-[70] bg-black/40 sm:bg-transparent flex items-end sm:block"
        >
          {/* Mobile Bottom Sheet (< sm) */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="sm:hidden w-full rounded-t-3xl bg-white dark:bg-[#111217] border-t border-[#E2E6F0] dark:border-[#23252F] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2 shadow-2xl animate-modal-pop"
          >
            <div className="flex justify-center pb-1">
              <span className="w-10 h-1.5 rounded-full bg-[#C3C6D4] dark:bg-[#2E303D]" />
            </div>
            <div className="text-xs font-bold text-[#676879] dark:text-[#9699A6] px-1 pb-1">
              {ariaLabel}
            </div>
            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              {options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onChange(opt.id);
                    setOpen(false);
                  }}
                  style={{ backgroundColor: opt.hex }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-white font-bold text-xs flex items-center justify-between shadow-sm"
                >
                  <span>{opt.label}</span>
                  {opt.id === value && <Check className="w-4 h-4" />}
                </button>
              ))}
            </div>
          </div>

          {/* Desktop Floating Popover (sm+) */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ top: pos.top, left: pos.left }}
            className="hidden sm:block fixed w-[216px] p-2.5 rounded-2xl bg-white dark:bg-[#14151B] border border-[#E2E6F0] dark:border-[#2A2D38] shadow-2xl animate-modal-pop space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#676879] dark:text-[#9699A6] px-1 pb-1 border-b border-[#E2E6F0] dark:border-[#23252F]">
              {ariaLabel}
            </div>
            <div className="space-y-1.5 max-h-[280px] overflow-y-auto custom-scroll">
              {options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onChange(opt.id);
                    setOpen(false);
                  }}
                  style={{ backgroundColor: opt.hex }}
                  className="monday-status-pill w-full py-2 px-3 rounded-lg text-white font-bold text-xs flex items-center justify-between shadow-xs"
                >
                  <span className="truncate">{opt.label}</span>
                  {opt.id === value && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
