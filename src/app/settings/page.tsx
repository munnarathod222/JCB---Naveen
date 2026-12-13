"use client";

import { useEffect, useState } from "react";
import { Save, ShieldCheck, Building, CheckCircle2, AlertCircle } from "lucide-react";

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [savingBiz, setSavingBiz] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [bizMsg, setBizMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [pwdMsg, setPwdMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [biz, setBiz] = useState({
    companyName: "JCB Fleet Pro",
    ownerName: "Fleet Owner",
    phone: "",
    address: "",
    gstNumber: "",
    defaultHourlyRate: "1200",
    docAlertDays: "30",
    upiId: "",
  });

  const [pwd, setPwd] = useState({
    newUsername: "",
    newName: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.settings) {
          setBiz({
            companyName: data.settings.companyName ?? "JCB Fleet Pro",
            ownerName: data.settings.ownerName ?? "Fleet Owner",
            phone: data.settings.phone ?? "",
            address: data.settings.address ?? "",
            gstNumber: data.settings.gstNumber ?? "",
            defaultHourlyRate: String(data.settings.defaultHourlyRate ?? 1200),
            docAlertDays: String(data.settings.docAlertDays ?? 30),
            upiId: data.settings.upiId ?? "",
          });
        }
        if (data?.user) {
          setPwd((p) => ({
            ...p,
            newUsername: data.user.username ?? "",
            newName: data.user.name ?? "",
          }));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBiz(true);
    setBizMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...biz,
          defaultHourlyRate: Number(biz.defaultHourlyRate || 1200),
          docAlertDays: Number(biz.docAlertDays || 30),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBizMsg({ type: "err", text: data.error || "Failed to save settings" });
      } else {
        setBizMsg({ type: "ok", text: "Business & fleet settings saved." });
      }
    } finally {
      setSavingBiz(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    if (pwd.newPassword !== pwd.confirmPassword) {
      setPwdMsg({ type: "err", text: "New passwords do not match." });
      return;
    }
    setSavingPwd(true);
    try {
      const res = await fetch("/api/settings/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: pwd.currentPassword,
          newPassword: pwd.newPassword,
          newUsername: pwd.newUsername,
          newName: pwd.newName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwdMsg({ type: "err", text: data.error || "Failed to update password" });
      } else {
        setPwdMsg({ type: "ok", text: "Credentials & password updated successfully." });
        setPwd((p) => ({
          ...p,
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        }));
      }
    } finally {
      setSavingPwd(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Loading settings...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">
          Manage your business profile, fleet defaults, and login password.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Business & Fleet Preferences */}
        <section className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">Business &amp; Fleet Preferences</h2>
              <p className="text-xs text-slate-500">Used across invoices, alerts, and trip logs</p>
            </div>
          </div>

          {bizMsg && (
            <div
              className={`p-3 rounded-xl text-sm flex items-center gap-2 ${
                bizMsg.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {bizMsg.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
              {bizMsg.text}
            </div>
          )}

          <form onSubmit={handleSaveBusiness} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Company / Fleet Name *
                </label>
                <input
                  required
                  value={biz.companyName}
                  onChange={(e) => setBiz({ ...biz, companyName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Owner Name *
                </label>
                <input
                  required
                  value={biz.ownerName}
                  onChange={(e) => setBiz({ ...biz, ownerName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                <input
                  value={biz.phone}
                  onChange={(e) => setBiz({ ...biz, phone: e.target.value })}
                  placeholder="9876543210"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">GST Number</label>
                <input
                  value={biz.gstNumber}
                  onChange={(e) => setBiz({ ...biz, gstNumber: e.target.value })}
                  placeholder="Optional"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
              <input
                value={biz.address}
                onChange={(e) => setBiz({ ...biz, address: e.target.value })}
                placeholder="Office / Yard address"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Hourly Rate (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={biz.defaultHourlyRate}
                  onChange={(e) => setBiz({ ...biz, defaultHourlyRate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Doc Expiry Alert Window (days)
                </label>
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={biz.docAlertDays}
                  onChange={(e) => setBiz({ ...biz, docAlertDays: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                UPI ID (for WhatsApp payment links)
              </label>
              <input
                value={biz.upiId}
                onChange={(e) => setBiz({ ...biz, upiId: e.target.value })}
                placeholder="e.g. naveen@okaxis"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingBiz}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {savingBiz ? "Saving..." : "Save Preferences"}
              </button>
            </div>
          </form>
        </section>

        {/* Security & Change Password */}
        <section className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">Account &amp; Change Password</h2>
              <p className="text-xs text-slate-500">Update login username or password</p>
            </div>
          </div>

          {pwdMsg && (
            <div
              className={`p-3 rounded-xl text-sm flex items-center gap-2 ${
                pwdMsg.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {pwdMsg.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
              {pwdMsg.text}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Display Name
                </label>
                <input
                  value={pwd.newName}
                  onChange={(e) => setPwd({ ...pwd, newName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Login Username
                </label>
                <input
                  value={pwd.newUsername}
                  onChange={(e) => setPwd({ ...pwd, newUsername: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Current Password *
              </label>
              <input
                required
                type="password"
                value={pwd.currentPassword}
                onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  New Password * (min 6 chars)
                </label>
                <input
                  required
                  minLength={6}
                  type="password"
                  value={pwd.newPassword}
                  onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Confirm New Password *
                </label>
                <input
                  required
                  minLength={6}
                  type="password"
                  value={pwd.confirmPassword}
                  onChange={(e) => setPwd({ ...pwd, confirmPassword: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingPwd}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                {savingPwd ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
