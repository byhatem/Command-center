"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, KeyRound, ArrowRight, AlertCircle, Lock } from "lucide-react";
import EdugoLogo from "@/components/EdugoLogo";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [trustDevice, setTrustDevice] = useState(true);
  const [requireTotp, setRequireTotp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          totpCode: requireTotp ? totpCode : undefined,
          trustDevice: requireTotp ? trustDevice : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erreur de connexion");
        setLoading(false);
        return;
      }
      if (data.requireTotp) {
        setRequireTotp(true);
        setLoading(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Impossible de joindre le serveur.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F6F3] dark:bg-[#0B0C0F] edugo-dot-grid px-4 py-12 text-[#141519] dark:text-[#ECEEF2]">
      <div className="w-full max-w-[400px] space-y-7">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center space-y-3">
          <EdugoLogo size={44} />
          <div className="space-y-1">
            <h1 className="text-[22px] font-bold tracking-tight">EDUGO Command Center</h1>
            <p className="text-xs text-[#636670] dark:text-[#8A8E99]">
              Connexion à votre espace de pilotage
            </p>
          </div>
        </div>

        {/* Auth Card */}
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#14161D] border border-[#E5E2DA] dark:border-[#21242E] rounded-2xl p-6 sm:p-7 shadow-elevated space-y-4"
        >
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!requireTotp ? (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#2C2E35] dark:text-[#C9CDD6]">
                  Adresse e-mail
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="nom@domaine.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAF8] dark:bg-[#0E1015] border border-[#E5E2DA] dark:border-[#252834] text-sm placeholder:text-[#9CA0AA] transition"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#2C2E35] dark:text-[#C9CDD6]">
                  Mot de passe
                </label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAF8] dark:bg-[#0E1015] border border-[#E5E2DA] dark:border-[#252834] text-sm placeholder:text-[#9CA0AA] transition"
                />
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[#0F766E] dark:text-teal-400 text-xs font-semibold">
                <KeyRound className="w-4 h-4" />
                Vérification en deux étapes (2FA)
              </div>
              <p className="text-xs text-[#636670] dark:text-[#8A8E99] leading-relaxed">
                Saisissez le code à 6 chiffres généré par votre application d&apos;authentification.
              </p>
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                required
                placeholder="000 000"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#FAFAF8] dark:bg-[#0E1015] border border-[#0F766E]/50 text-center font-mono text-xl tracking-[0.28em] transition"
              />
              <label className="flex items-start gap-2.5 pt-1 text-xs text-[#636670] dark:text-[#A0A5B1] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={trustDevice}
                  onChange={(e) => setTrustDevice(e.target.checked)}
                  className="mt-0.5 rounded accent-[#0F766E]"
                />
                <span>Faire confiance à cet appareil pendant 30 jours</span>
              </label>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-[#141519] hover:bg-[#272930] dark:bg-[#F7F6F3] dark:hover:bg-white dark:text-[#141519] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition shadow-sm"
          >
            {loading
              ? "Vérification en cours..."
              : requireTotp
              ? "Valider la connexion"
              : "Se connecter"}
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="pt-3.5 border-t border-[#EEECE6] dark:border-[#21242E] flex items-center justify-between text-[11px] text-[#8A8E99]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" /> Session chiffrée
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Scrypt · TOTP 2FA
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}
