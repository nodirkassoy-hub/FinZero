import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: LucideIcon;
  accent?: 'purple' | 'blue' | 'cyan' | 'emerald' | 'rose' | 'amber';
  trend?: { value: string; positive?: boolean };
}

const accentMap = {
  purple: 'from-violet-500/20 to-fuchsia-500/10 text-violet-500 dark:text-violet-400 border-violet-500/20',
  blue: 'from-blue-500/20 to-indigo-500/10 text-blue-500 dark:text-blue-400 border-blue-500/20',
  cyan: 'from-cyan-500/20 to-sky-500/10 text-cyan-500 dark:text-cyan-400 border-cyan-500/20',
  emerald: 'from-emerald-500/20 to-teal-500/10 text-emerald-500 dark:text-emerald-400 border-emerald-500/20',
  rose: 'from-rose-500/20 to-pink-500/10 text-rose-500 dark:text-rose-400 border-rose-500/20',
  amber: 'from-amber-500/20 to-orange-500/10 text-amber-500 dark:text-amber-400 border-amber-500/20',
};

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'blue', trend }: StatCardProps) {
  return (
    <div className="glass-card-hover p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {title}
        </span>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br ${accentMap[accent]}`}
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div>
        <div className="text-xl xl:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {value}
        </div>
        <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          {trend && (
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 font-semibold ${
                trend.positive
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
              }`}
            >
              {trend.value}
            </span>
          )}
          {subtitle && <span className="truncate">{subtitle}</span>}
        </div>
      </div>
    </div>
  );
}
