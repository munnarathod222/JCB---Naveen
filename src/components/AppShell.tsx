"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Truck,
  Users,
  Clock,
  ReceiptIndianRupee,
  Wallet,
  Building2,
  Settings,
  LogOut,
  Menu,
  X,
  HardHat,
  FileText,
  IdCard,
  BarChart3,
  Receipt,
  Banknote,
  IndianRupee,
  PieChart,
  Calculator,
  FileSpreadsheet,
  BookOpen,
  FileCheck2,
} from "lucide-react";
import { QuickActionDrawers, type QuickDrawerType } from "@/components/QuickActionDrawers";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/jcbs", label: "JCB Manager", icon: Truck },
  { href: "/truck-docs", label: "Truck Docs", icon: FileText },
  { href: "/employees", label: "Employees", icon: Users },
  { href: "/employee-docs", label: "Employee Docs", icon: IdCard },
  { href: "/clients", label: "Clients", icon: Building2 },
  { href: "/trips", label: "Trip Logs", icon: Clock },
  { href: "/payments", label: "Payments & Ledger", icon: ReceiptIndianRupee },
  { href: "/cashbook", label: "Cashbook", icon: BookOpen },
  { href: "/quotes", label: "Quote Maker", icon: FileCheck2 },
  { href: "/expenses", label: "Expenses", icon: Wallet },
  { href: "/emi", label: "EMI Calculator", icon: Calculator },
  { href: "/analytics", label: "ROI & Breakeven", icon: BarChart3 },
  { href: "/analysis", label: "Business Analysis", icon: PieChart },
  { href: "/reports", label: "Reports", icon: FileSpreadsheet },
  { href: "/settings", label: "Settings", icon: Settings },
];

const MOBILE_TABS = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/jcbs", label: "JCBs", icon: Truck },
  { href: "/trips", label: "Trips", icon: Clock },
  { href: "/payments", label: "Dues", icon: ReceiptIndianRupee },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeDrawer, setActiveDrawer] = useState<QuickDrawerType>(null);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  const currentNav =
    NAV_ITEMS.find((item) => isActive(item.href))?.label ?? "JCB Fleet Pro";

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col bg-[#0B1120] text-slate-100 shrink-0 border-r border-slate-800/80 sticky top-0 h-screen print:hidden">
        <div className="h-16 flex items-center gap-3 px-5 border-b border-slate-800/80">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 flex items-center justify-center shadow-sm shadow-amber-500/20">
            <HardHat className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm tracking-wide text-white">JCB FLEET PRO</div>
            <div className="text-[11px] text-amber-400/90 font-medium">Fleet &amp; Accounts</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? "bg-amber-400 text-slate-950 font-semibold shadow-sm shadow-amber-400/20"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-transform ${
                    active ? "text-slate-950" : "text-slate-400 group-hover:text-amber-400"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800/80">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-red-500/10 hover:text-red-300 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0B1120] text-slate-100 flex flex-col z-10">
            <div className="h-16 flex items-center justify-between px-5 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center">
                  <HardHat className="w-4 h-4" />
                </div>
                <span className="font-bold text-sm text-white">JCB FLEET PRO</span>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium ${
                      active
                        ? "bg-amber-400 text-slate-950 font-semibold"
                        : "text-slate-300 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-800">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-slate-300 hover:bg-red-500/10 hover:text-red-300"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 sm:h-16 bg-white/85 backdrop-blur-md border-b border-slate-200/80 flex items-center justify-between px-4 sm:px-6 lg:px-8 sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 active:scale-95 transition-transform"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm sm:text-base font-semibold text-slate-800 truncate">
              {currentNav}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-100 border border-slate-200/80">
              <button
                type="button"
                onClick={() => setActiveDrawer("trip")}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
                title="Log New Trip"
              >
                <Clock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">+ Trip</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawer("expense")}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-slate-200 font-semibold text-xs transition-colors cursor-pointer"
                title="Log Expense"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">+ Expense</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawer("advance")}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-50 text-indigo-700 border border-slate-200 font-semibold text-xs transition-colors cursor-pointer"
                title="Log Driver Advance"
              >
                <Banknote className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">+ Advance</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawer("payment")}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors cursor-pointer"
                title="Record Payment Received"
              >
                <IndianRupee className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">+ Payment</span>
              </button>
            </div>
            <Link
              href="/settings"
              className="hidden sm:inline-flex p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
              title="Settings"
            >
              <Settings className="w-4 h-4" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Sticky Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 h-16 px-1 shadow-lg print:hidden"
      >
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = isActive(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? "text-amber-600 font-semibold" : "text-slate-500"
              }`}
            >
              <div
                className={`px-3 py-1 rounded-full ${
                  active ? "bg-amber-100 text-amber-700" : ""
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          onClick={() => setMobileOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500"
        >
          <div className="px-3 py-1 rounded-full">
            <Menu className="w-4 h-4" />
          </div>
          <span>More</span>
        </button>
      </nav>

      <QuickActionDrawers
        activeDrawer={activeDrawer}
        onClose={() => setActiveDrawer(null)}
      />
    </div>
  );
}
