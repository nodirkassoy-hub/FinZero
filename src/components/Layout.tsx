import React, { useState } from 'react';
import {
  LayoutDashboard,
  TrendingDown,
  TrendingUp,
  History,
  Tags,
  PiggyBank,
  Sparkles,
  Users,
  FileBarChart2,
  Settings,
  Plus,
  Moon,
  Sun,
  Menu,
  X,
  LogOut,
  Bell,
} from 'lucide-react';
import { PageId } from '../types';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

interface LayoutProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onAddExpense: () => void;
  alertCount?: number;
  children: React.ReactNode;
}

const navItems: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'expenses', label: 'Xarajatlar', icon: TrendingDown },
  { id: 'income', label: 'Daromadlar', icon: TrendingUp },
  { id: 'history', label: 'Xarajatlar tarixi', icon: History },
  { id: 'categories', label: 'Kategoriyalar', icon: Tags },
  { id: 'budget', label: 'Budjet', icon: PiggyBank },
  { id: 'stats', label: 'Statistika', icon: Sparkles },
  { id: 'family', label: "Oila a'zolari", icon: Users },
  { id: 'reports', label: 'Hisobotlar', icon: FileBarChart2 },
  { id: 'settings', label: 'Sozlamalar', icon: Settings },
];

export function Layout({ activePage, onNavigate, onAddExpense, alertCount = 0, children }: LayoutProps) {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const pageTitle = navItems.find((n) => n.id === activePage)?.label || 'Dashboard';

  const SidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 py-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-blue-600 to-cyan-400 shadow-lg shadow-blue-500/25">
          <span className="text-lg font-extrabold text-white">H</span>
        </div>
        <div>
          <div className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
            HOME<span className="bg-gradient-to-r from-violet-500 to-cyan-400 bg-clip-text text-transparent">FIN</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Har bir so'm nazorat ostida
          </div>
        </div>
      </div>

      {/* Prominent Add Expense CTA */}
      <div className="px-4 mb-4">
        <button onClick={onAddExpense} className="btn-primary w-full py-3">
          <Plus className="h-4 w-4" />
          <span>Xarajat qo'shish</span>
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 ${
                active
                  ? 'bg-gradient-to-r from-violet-600/15 via-blue-600/15 to-cyan-500/10 text-violet-600 dark:text-white border border-violet-500/25 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white border border-transparent'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? 'text-violet-500 dark:text-cyan-400' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200'
                }`}
              />
              <span className="truncate">{item.label}</span>
              {item.id === 'budget' && alertCount > 0 && (
                <span className="ml-auto flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500/15 px-1.5 text-[10px] font-bold text-rose-500">
                  {alertCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User card */}
      <div className="p-4 border-t border-slate-200/70 dark:border-slate-800/80">
        <div className="flex items-center gap-3 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 p-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
            style={{ backgroundColor: user?.avatar_color || '#8b5cf6' }}
          >
            {user?.name?.charAt(0) || 'F'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
              {user?.name || 'Foydalanuvchi'}
            </div>
            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {user?.relation || "Oila a'zosi"}
            </div>
          </div>
          <button
            onClick={logout}
            title="Chiqish"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-navy-900/70 backdrop-blur-xl z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[82vw] bg-white dark:bg-navy-900 border-r border-slate-200 dark:border-slate-800 shadow-2xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-5 rounded-lg p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/70 dark:border-slate-800/70 bg-white/75 dark:bg-navy-950/75 px-4 sm:px-6 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigate('budget')}
              className="relative rounded-xl p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
              title="Bildirishnomalar"
            >
              <Bell className="h-5 w-5" />
              {alertCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-navy-950" />
              )}
            </button>

            <button
              onClick={toggleTheme}
              className="rounded-xl p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
              title={theme === 'dark' ? "Yorug' rejim" : "Tungi rejim"}
            >
              {theme === 'dark' ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5" />}
            </button>

            <button onClick={onAddExpense} className="btn-primary hidden sm:inline-flex py-2 px-3.5 text-xs">
              <Plus className="h-4 w-4" />
              Xarajat qo'shish
            </button>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
