"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, X, KeyRound, CheckCircle2, Copy } from "lucide-react";

interface Props {
  totpEnabled: boolean;
  onClose: () => void;
  onChanged: () => void;
}

export default function SecurityModal({ totpEnabled, onClose, onChanged }: Props) {
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!totpEnabled) {
      fetch("/api/auth/2fa")
        .then((r) => r.json())
        .then((d) => {
          setQr(d.qrDataUrl || "");
          setSecret(d.secret || "");
        })
        .catch(() => {});
    }
  }, [totpEnabled]);

  async function enable2FA(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErr("");
    const res = await fetch("/api/auth/2fa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, code }),
    });
    const d = await res.json();
    setLoading(false);
    if (!res.ok) {
      setErr(d.error || "Erreur activation 2FA");
      return;
    }
    setBackupCodes(d.backupCodes || []);
    setMsg("Double authentification (2FA TOTP) activée !");
    onChanged();
  }

  async function disable2FA(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErr("");
    const res = await fetch("/api/auth/2fa", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const d = await res.json();
    setLoading(false);
    if (!res.ok) {
      setErr(d.error || "Mot de passe invalide");
      return;
    }
    setMsg("2FA désactivée.");
    onChanged();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
            <h2 className="font-bold text-base">Sécurité &amp; Double Authentification (2FA)</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-slate-500">Chiffrement secrets</div>
            <div className="font-semibold text-emerald-600 dark:text-emerald-400">AES-256-GCM + Scrypt</div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-slate-500">Conformité</div>
            <div className="font-semibold text-blue-600 dark:text-blue-400">OWASP Top 10 · INPDP</div>
          </div>
        </div>

        {err && <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs">{err}</div>}
        {msg && (
          <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {msg}
          </div>
        )}

        {backupCodes.length > 0 ? (
          <div className="space-y-2 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800">
            <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
              Conservez vos 8 codes de secours (affichés une seule fois) :
            </div>
            <div className="grid grid-cols-2 gap-1.5 font-mono text-xs">
              {backupCodes.map((c) => (
                <div key={c} className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900 text-center">
                  {c}
                </div>
              ))}
            </div>
            <button
              onClick={() => navigator.clipboard.writeText(backupCodes.join("\n"))}
              className="text-xs font-semibold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1 hover:underline"
            >
              <Copy className="w-3.5 h-3.5" /> Copier tous les codes
            </button>
          </div>
        ) : !totpEnabled ? (
          <form onSubmit={enable2FA} className="space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Scannez ce QR code avec <strong>Google Authenticator</strong>, <strong>Authy</strong> ou{" "}
              <strong>1Password</strong>, puis entrez le code à 6 chiffres généré.
            </p>
            {qr && (
              <div className="flex flex-col items-center gap-2 p-3 rounded-xl bg-white border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt="QR Code 2FA" className="w-40 h-40" />
                <div className="text-[11px] font-mono text-slate-600 select-all">Clé manuelle : {secret}</div>
              </div>
            )}
            <div className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Code à 6 chiffres"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm font-mono text-center"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" /> Activer la 2FA
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={disable2FA} className="space-y-3">
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
              ✅ La double authentification TOTP est actuellement active sur votre compte.
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                required
                placeholder="Confirmer votre mot de passe pour désactiver"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
              >
                Désactiver
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
