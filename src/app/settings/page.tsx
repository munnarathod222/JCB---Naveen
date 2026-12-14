"use client";

import { useEffect, useState } from "react";
import {
  Save,
  ShieldCheck,
  Building,
  CheckCircle2,
  AlertCircle,
  Tags,
  Plus,
  Trash2,
  Pencil,
  Download,
  History,
  Upload,
  QrCode,
} from "lucide-react";
import { formatDate } from "@/lib/format";
import { compressImageFile } from "@/lib/compressImage";

type ExpCat = {
  id: string;
  name: string;
  slug: string;
  color: string;
  isSystem: boolean;
};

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
    upiNumber: "",
    upiQrUrl: "",
    bankName: "",
    accountHolder: "",
    accountNumber: "",
    ifscCode: "",
  });
  const [uploadingQr, setUploadingQr] = useState(false);

  const [pwd, setPwd] = useState({
    newUsername: "",
    newName: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [expCats, setExpCats] = useState<ExpCat[]>([]);
  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState("emerald");
  const [editingCat, setEditingCat] = useState<ExpCat | null>(null);
  const [catMsg, setCatMsg] = useState<string>("");
  const [auditLogs, setAuditLogs] = useState<
    { id: string; username: string; action: string; summary: string; createdAt: string }[]
  >([]);

  const loadCategories = async () => {
    const res = await fetch("/api/expense-categories");
    if (res.ok) setExpCats(await res.json());
  };

  useEffect(() => {
    loadCategories();
    fetch("/api/audit")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setAuditLogs(d));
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
            upiNumber: data.settings.upiNumber ?? "",
            upiQrUrl: data.settings.upiQrUrl ?? "",
            bankName: data.settings.bankName ?? "",
            accountHolder: data.settings.accountHolder ?? "",
            accountNumber: data.settings.accountNumber ?? "",
            ifscCode: data.settings.ifscCode ?? "",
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

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.files?.[0];
    if (!raw) return;
    setUploadingQr(true);
    try {
      const { file } = await compressImageFile(raw, "doc");
      const fd = new FormData();
      fd.append("file", file);
      const up = await fetch("/api/upload", { method: "POST", body: fd });
      if (up.ok) {
        const { url } = await up.json();
        setBiz((b) => ({ ...b, upiQrUrl: url }));
      }
    } finally {
      setUploadingQr(false);
      e.target.value = "";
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

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setCatMsg("");
    const res = await fetch("/api/expense-categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCatName, color: newCatColor }),
    });
    if (res.ok) {
      setNewCatName("");
      setCatMsg("Category added! It now appears as a tile on Expenses.");
      await loadCategories();
    }
  };

  const handleSaveEditCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat) return;
    const res = await fetch("/api/expense-categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingCat.id,
        name: editingCat.name,
        color: editingCat.color,
      }),
    });
    if (res.ok) {
      setEditingCat(null);
      setCatMsg("Category updated.");
      await loadCategories();
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm("Delete this custom expense category?")) return;
    const res = await fetch(`/api/expense-categories?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadCategories();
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  UPI ID (for payment requests)
                </label>
                <input
                  value={biz.upiId}
                  onChange={(e) => setBiz({ ...biz, upiId: e.target.value })}
                  placeholder="e.g. naveen@okaxis"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  UPI Mobile No (PhonePe / GPay)
                </label>
                <input
                  value={biz.upiNumber}
                  onChange={(e) => setBiz({ ...biz, upiNumber: e.target.value })}
                  placeholder="e.g. 9876543210"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Bank Name</label>
                <input
                  value={biz.bankName}
                  onChange={(e) => setBiz({ ...biz, bankName: e.target.value })}
                  placeholder="e.g. SBI / HDFC Bank"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Account Holder Name
                </label>
                <input
                  value={biz.accountHolder}
                  onChange={(e) => setBiz({ ...biz, accountHolder: e.target.value })}
                  placeholder="Account holder"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Bank Account Number
                </label>
                <input
                  value={biz.accountNumber}
                  onChange={(e) => setBiz({ ...biz, accountNumber: e.target.value })}
                  placeholder="Account number"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">IFSC Code</label>
                <input
                  value={biz.ifscCode}
                  onChange={(e) => setBiz({ ...biz, ifscCode: e.target.value })}
                  placeholder="e.g. SBIN0001234"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1">
              {biz.upiQrUrl ? (
                <img
                  src={biz.upiQrUrl}
                  alt="UPI QR"
                  className="w-16 h-16 rounded-xl object-contain border border-slate-200 bg-white p-1"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center">
                  <QrCode className="w-6 h-6" />
                </div>
              )}
              <div className="space-y-1">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingQr ? "Uploading QR..." : biz.upiQrUrl ? "Change UPI QR Image" : "Upload UPI QR Code Image"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleQrUpload}
                    className="hidden"
                    disabled={uploadingQr}
                  />
                </label>
                <div className="text-[11px] text-slate-400">
                  Shown &amp; shared when requesting payments from clients.
                </div>
              </div>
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

      {/* Expense Categories Management */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Tags className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-slate-900">Expense Categories</h2>
            <p className="text-xs text-slate-500">
              Add or rename expense categories — each category creates a live summary tile on the Expenses page.
            </p>
          </div>
        </div>

        {catMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {catMsg}
          </div>
        )}

        <form onSubmit={handleAddCategory} className="flex flex-col sm:flex-row gap-2">
          <input
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="New category name (e.g. Tyres, Toll & Permit)"
            className="flex-1 px-3 py-2 border border-slate-300 rounded-xl text-sm"
          />
          <select
            value={newCatColor}
            onChange={(e) => setNewCatColor(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
          >
            <option value="emerald">Emerald</option>
            <option value="amber">Amber</option>
            <option value="purple">Purple</option>
            <option value="indigo">Indigo</option>
            <option value="rose">Rose</option>
            <option value="cyan">Cyan</option>
            <option value="slate">Slate</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Category
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {expCats.map((cat) => (
            <div
              key={cat.id}
              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2"
            >
              {editingCat?.id === cat.id ? (
                <form onSubmit={handleSaveEditCategory} className="w-full space-y-2">
                  <input
                    value={editingCat.name}
                    onChange={(e) =>
                      setEditingCat({ ...editingCat, name: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                  <div className="flex gap-1.5">
                    <select
                      value={editingCat.color}
                      onChange={(e) =>
                        setEditingCat({ ...editingCat, color: e.target.value })
                      }
                      className="flex-1 px-2 py-1 border border-slate-300 rounded-lg text-xs"
                    >
                      <option value="amber">Amber</option>
                      <option value="purple">Purple</option>
                      <option value="indigo">Indigo</option>
                      <option value="slate">Slate</option>
                      <option value="emerald">Emerald</option>
                      <option value="rose">Rose</option>
                      <option value="cyan">Cyan</option>
                    </select>
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                    >
                      Save
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 truncate">
                      {cat.name}
                    </div>
                    <div className="text-[11px] text-slate-400 capitalize">
                      {cat.color} {cat.isSystem ? "• Core" : "• Custom"}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingCat(cat)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white"
                      title="Edit category"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {!cat.isSystem && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat.id)}
                        className="p-1.5 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50"
                        title="Delete category"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Data Backup & Security Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">Full Database Backup</h2>
              <p className="text-xs text-slate-500">
                All data lives permanently in Supabase PostgreSQL. Download an offline backup anytime.
              </p>
            </div>
          </div>

          <a
            href="/api/backup"
            download
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm"
          >
            <Download className="w-4 h-4" />
            Download Full Backup (.json)
          </a>
        </section>

        <section className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">Security &amp; Activity Audit Log</h2>
              <p className="text-xs text-slate-500">Recent logins, password changes, exports &amp; deletes</p>
            </div>
          </div>

          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-400">No audit events recorded yet.</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 truncate">
                      {log.action}: {log.summary}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      by {log.username} • {formatDate(log.createdAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
