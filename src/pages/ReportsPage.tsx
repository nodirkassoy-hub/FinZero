import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, Printer, Sparkles } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { apiFetch, getToken } from '../api';
import { currentMonth, formatDateUz, formatShortUZS, formatUZS, monthNameUz } from '../utils/format';

export function ReportsPage({ refreshKey }: { refreshKey: number }) {
  const [month, setMonth] = useState(currentMonth());
  const [report, setReport] = useState<any>(null);

  useEffect(() => {
    apiFetch(`/api/reports/monthly?month=${month}`).then(setReport);
  }, [month, refreshKey]);

  const downloadExcel = async () => {
    const token = getToken();
    const res = await fetch(`/api/reports/export/excel?month=${month}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HOMEFIN-${month}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!report) return <div className="glass-card h-48 animate-pulse" />;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Oylik hisobot — {monthNameUz(month)}
          </h2>
          <p className="text-xs text-slate-500">Haqiqiy ma'lumotlarga asoslangan avtomatik tahlil</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="input-field w-44"
          />
          <button onClick={downloadExcel} className="btn-secondary">
            <FileSpreadsheet className="h-4 w-4 text-emerald-500" /> Excel
          </button>
          <button onClick={() => window.print()} className="btn-primary">
            <Printer className="h-4 w-4" /> PDF / Chop etish
          </button>
        </div>
      </div>

      {/* Auto-generated summary */}
      <div className="glass-card p-6 border-violet-500/25 bg-gradient-to-br from-violet-500/10 via-transparent to-cyan-500/10">
        <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white mb-3">
          <Sparkles className="h-4 w-4 text-violet-400" /> Avtomatik oylik xulosa
        </div>
        <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
          {report.summary.map((line: string, i: number) => (
            <li key={i}>• {line}</li>
          ))}
        </ul>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5">
          <div className="text-xs text-slate-500">Jami xarajat</div>
          <div className="mt-1 text-xl font-bold text-rose-500">{formatUZS(report.totalExpense)}</div>
        </div>
        <div className="glass-card p-5">
          <div className="text-xs text-slate-500">Jami daromad</div>
          <div className="mt-1 text-xl font-bold text-emerald-500">{formatUZS(report.totalIncome)}</div>
        </div>
        <div className="glass-card p-5">
          <div className="text-xs text-slate-500">Sof jamg'arma</div>
          <div className="mt-1 text-xl font-bold text-cyan-500">{formatUZS(report.netSavings)}</div>
        </div>
        <div className="glass-card p-5">
          <div className="text-xs text-slate-500">O'rtacha kunlik</div>
          <div className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{formatUZS(report.avgDaily)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Monthly trend bar chart */}
        <div className="glass-card p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
            Oxirgi 6 oylik trend
          </h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.monthlyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => formatShortUZS(v)} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} width={54} />
                <Tooltip
                  formatter={(v: any, n: string) => [formatUZS(v), n === 'income' ? 'Daromad' : 'Xarajat']}
                  contentStyle={{ backgroundColor: 'rgba(15,23,42,0.95)', border: '1px solid rgba(148,163,184,0.2)', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                />
                <Bar dataKey="income" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expense" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top 5 categories */}
        <div className="glass-card p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
            Top 5 xarajat kategoriyalari
          </h3>
          <div className="space-y-3">
            {report.topCategories.map((c: any) => (
              <div key={c.id} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-800 dark:text-slate-200">{c.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{formatUZS(c.total)}</span>
                    {c.prevTotal > 0 && (
                      <span className={`text-xs font-semibold ${c.changePct > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                        {c.changePct > 0 ? '+' : ''}{c.changePct}%
                      </span>
                    )}
                  </div>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, report.totalExpense > 0 ? (c.total / report.totalExpense) * 100 : 0)}%`,
                      backgroundColor: c.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Most expensive purchases */}
      <div className="glass-card p-6">
        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
          Eng qimmat xaridlar
        </h3>
        <div className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
          {report.topPurchases.map((p: any) => (
            <div key={p.id} className="flex items-center justify-between py-3 gap-4">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">{p.title}</div>
                <div className="text-xs text-slate-500">
                  {p.category_name || 'Boshqa'} · {formatDateUz(p.date)} · {p.member_name || "Oila a'zosi"}
                </div>
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white shrink-0">
                {formatUZS(p.amount)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
