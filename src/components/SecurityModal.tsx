"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, X, KeyRound, CheckCircle2, Copy, Users, Lock, Trash2, Plus } from "lucide-react";

interface Props {
  totpEnabled: boolean;
  userRole?: string;
  onClose: () => void;
  onChanged: () => void;
}

interface TeamUser {
  id: string;
  email: string;
  name: string;
  role: string;
  totpEnabled: boolean;
  lastLoginAt: string | null;
}

export default function SecurityModal({ totpEnabled, userRole, onClose, onChanged }: Props) {
  const [tab, setTab] = useState<"2fa" | "password" | "team">("2fa");
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);

  // Password change
  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");

  // Team RBAC
  const [team, setTeam] = useState<TeamUser[]>([]);
  const [tName, setTName] = useState("");
  const [tEmail, setTEmail] = useState("");
  const [tRole, setTRole] = useState("COMMERCIAL");
  const [tPass, setTPass] = useState("");

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const loadTeam = useCallback(async () => {
    const res = await fetch("/api/users");
    if (res.ok) {
      const d = await res.json();
      setTeam(d.items || []);
    }
  }, []);

  useEffect(() => {
    if (!totpEnabled && tab === "2fa") {
      fetch("/api/auth/2fa")
        .then((r) => r.json())
        .then((d) => {
          setQr(d.qrDataUrl || "");
          setSecret(d.secret || "");
        })
        .catch(() => {});
    }
    if (tab === "team") loadTeam();
  }, [totpEnabled, tab, loadTeam]);

  async function enable2FA(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErr("");
    setMsg("");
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

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErr("");
    setMsg("");
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: curPass, newPassword: newPass }),
    });
    const d = await res.json();
    setLoading(false);
    if (!res.ok) {
      setErr(d.error || "Erreur changement mot de passe");
      return;
    }
    setCurPass("");
    setNewPass("");
    setMsg("Mot de passe mis à jour avec succès (hash Scrypt) !");
  }

  async function createCollaborator(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErr("");
    setMsg("");
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: tName, email: tEmail, role: tRole, password: tPass }),
    });
    const d = await res.json();
    setLoading(false);
    if (!res.ok) {
      setErr(d.error || "Erreur ajout collaborateur");
      return;
    }
    setTName("");
    setTEmail("");
    setTPass("");
    setMsg(`Compte créé pour ${d.email} (${d.role}) !`);
    loadTeam();
  }

  async function deleteCollaborator(id: string) {
    const res = await fetch(`/api/users?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      loadTeam();
      setMsg("Collaborateur supprimé.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl max-h-[92dvh] overflow-y-auto custom-scroll p-4 sm:p-6 space-y-4 shadow-2xl text-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
            <h2 className="font-bold text-base">Sécurité, 2FA &amp; Équipe (RBAC)</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
          {[
            { id: "2fa", label: "Double Auth (2FA)", Icon: KeyRound },
            { id: "password", label: "Mot de passe", Icon: Lock },
            ...(userRole === "SUPER_ADMIN" ? [{ id: "team", label: "Équipe & RBAC", Icon: Users }] : []),
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => {
                setTab(id as "2fa" | "password" | "team");
                setErr("");
                setMsg("");
              }}
              className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 ${
                tab === id
                  ? "bg-blue-600 text-white"
                  : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        {err && <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">{err}</div>}
        {msg && (
          <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {msg}
          </div>
        )}

        {/* TAB 1: 2FA */}
        {tab === "2fa" && (
          <>
            {backupCodes.length > 0 ? (
              <div className="space-y-2 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800">
                <div className="font-bold text-amber-800 dark:text-amber-300">
                  Conservez vos 8 codes de secours (affichés une seule fois) :
                </div>
                <div className="grid grid-cols-2 gap-1.5 font-mono">
                  {backupCodes.map((c) => (
                    <div key={c} className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900 text-center">
                      {c}
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => navigator.clipboard.writeText(backupCodes.join("\n"))}
                  className="font-semibold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1 hover:underline"
                >
                  <Copy className="w-3.5 h-3.5" /> Copier tous les codes
                </button>
              </div>
            ) : !totpEnabled ? (
              <form onSubmit={enable2FA} className="space-y-3">
                <p className="text-slate-600 dark:text-slate-400">
                  Scannez ce QR code avec <strong>Google Authenticator</strong>, <strong>Authy</strong> ou{" "}
                  <strong>1Password</strong>, puis saisissez le code à 6 chiffres.
                </p>
                {qr && (
                  <div className="flex flex-col items-center gap-2 p-3 rounded-xl bg-white border border-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={qr} alt="QR Code 2FA" className="w-40 h-40" />
                    <div className="text-[11px] font-mono text-slate-600 select-all">Clé manuelle : {secret}</div>
                  </div>
                )}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Code à 6 chiffres"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm font-mono text-center"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                  >
                    Activer la 2FA
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={disable2FA} className="space-y-3">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-medium">
                  ✅ La double authentification TOTP est active sur votre compte.
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    required
                    placeholder="Mot de passe actuel pour désactiver"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                  <button type="submit" disabled={loading} className="min-h-[42px] px-3.5 py-2 rounded-xl bg-rose-600 text-white font-semibold">
                    Désactiver
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {/* TAB 2: PASSWORD */}
        {tab === "password" && (
          <form onSubmit={changePassword} className="space-y-3">
            <div>
              <label className="text-slate-500 block mb-1">Mot de passe actuel</label>
              <input
                type="password"
                required
                value={curPass}
                onChange={(e) => setCurPass(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">Nouveau mot de passe (min. 10 caractères)</label>
              <input
                type="password"
                required
                minLength={10}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
            >
              Mettre à jour le mot de passe
            </button>
          </form>
        )}

        {/* TAB 3: TEAM RBAC */}
        {tab === "team" && (
          <div className="space-y-4">
            <form onSubmit={createCollaborator} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="font-bold">Ajouter un collaborateur ou votre expert-comptable</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  required
                  placeholder="Nom complet"
                  value={tName}
                  onChange={(e) => setTName(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  required
                  type="email"
                  placeholder="Email professionnel"
                  value={tEmail}
                  onChange={(e) => setTEmail(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <select
                  value={tRole}
                  onChange={(e) => setTRole(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="COMMERCIAL">Commercial (CRM, Agenda, Devis)</option>
                  <option value="FINANCE_COMPTA">Expert-Comptable / Finance</option>
                  <option value="PEDAGOGIE">Pédagogie (201 Manuels CNP)</option>
                  <option value="PROJET_TECH">Chef de Projet / Tech</option>
                  <option value="SUPER_ADMIN">Super Admin</option>
                </select>
                <input
                  required
                  type="password"
                  minLength={10}
                  placeholder="Mot de passe initial (10+ car.)"
                  value={tPass}
                  onChange={(e) => setTPass(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <button type="submit" disabled={loading} className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white font-semibold inline-flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" /> Créer le compte
              </button>
            </form>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {team.map((u) => (
                <div key={u.id} className="p-3 flex items-center justify-between gap-2 bg-white dark:bg-slate-900">
                  <div>
                    <div className="font-bold">
                      {u.name} <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 ml-1">{u.role}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {u.email} · 2FA : {u.totpEnabled ? "✅ Active" : "○ Inactive"}
                    </div>
                  </div>
                  <button
                    onClick={() => deleteCollaborator(u.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                    title="Supprimer ce compte"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
