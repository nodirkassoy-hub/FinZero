import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Save } from 'lucide-react';
import { apiFetch } from '../api';
import { BudgetItem } from '../types';
import { currentMonth, formatUZS, monthNameUz } from '../utils/format';

interface BudgetPageProps {
  refreshKey: number;
  onUpdated: () => void;
}

export function BudgetPage({ refreshKey, onUpdated }: BudgetPageProps) {
  const [month, setMonth] = useState(currentMonth());
  const [items, setItems] = useState<BudgetItem[]>([]);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);

  useEffect(() => {
    apiFetch<{ month: string; items: BudgetItem[] }>(`/api/budgets?month=${month}`).then((res) => {
      setItems(res.items || []);
      const d: Record<number, string> = {};
      for (const item of res.items || []) {
        d[item.category_id] = item.limit_amount ? String(item.limit_amount) : '';
      }
      setDrafts(d);
    });
  }, [month, refreshKey]);

  const handleSave = async (categoryId: number) => {
    setSavingId(categoryId);
    try {
      await apiFetch('/api/budgets', {
        method: 'PUT',
        body: JSON.stringify({
          category_id: categoryId,
          month,
          limit_amount: Number(drafts[categoryId] || 0),
        }),
      });
      onUpdated();
    } finally {
      setSavingId(null);
    }
  };

  const totalLimit = items.reduce((s, i) => s + i.limit_amount, 0);
  const totalSpent = items.reduce((s, i) => s + i.spent, 0);
  const overallPct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Oylik budjet — {monthNameUz(month)}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            80% ga yetganda ogohlantirish, 100% dan oshganda aniq xabarnoma chiqadi
          </p>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="input-field w-44"
        />
      </div>

      {/* Overall progress */}
      <div className="glass-card p-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-3">
          <div>
            <div className="text-xs uppercase tracking-wider text-slate-500">Umumiy sarflangan</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {formatUZS(totalSpent)}{' '}
              <span className="text-sm font-normal text-slate-500">/ {formatUZS(totalLimit)}</span>
            </div>
          </div>
          <div
            className={`text-lg font-extrabold ${
              overallPct >= 100 ? 'text-rose-500' : overallPct >= 80 ? 'text-amber-500' : 'text-emerald-500'
            }`}
          >
            {overallPct}%
          </div>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              overallPct >= 100
                ? 'bg-gradient-to-r from-rose-500 to-red-500'
                : overallPct >= 80
                ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                : 'bg-gradient-to-r from-violet-500 via-blue-500 to-cyan-400'
            }`}
            style={{ width: `${Math.min(100, overallPct)}%` }}
          />
        </div>
      </div>

      {/* Per-category budgets */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((item) => {
          const exceeded = item.limit_amount > 0 && item.percent >= 100;
          const warning = item.limit_amount > 0 && item.percent >= 80 && item.percent < 100;
          return (
            <div
              key={item.category_id}
              className={`glass-card p-5 space-y-3 ${
                exceeded
                  ? 'border-rose-500/40'
                  : warning
                  ? 'border-amber-500/40'
                  : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 rounded-full shrink-0"
                    style={{ backgroundColor: item.category_color }}
                  />
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {item.category_name}
                  </span>
                </div>
                {exceeded ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-500">
                    <AlertTriangle className="h-3 w-3" /> Limit oshdi ({item.percent}%)
                  </span>
                ) : warning ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-500">
                    <AlertTriangle className="h-3 w-3" /> Ogohlantirish ({item.percent}%)
                  </span>
                ) : item.limit_amount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-500">
                    <CheckCircle2 className="h-3 w-3" /> {item.percent}%
                  </span>
                ) : null}
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Sarflandi: <strong className="text-slate-900 dark:text-white">{formatUZS(item.spent)}</strong></span>
                <span>
                  {item.limit_amount > 0
                    ? item.remaining >= 0
                      ? `Qoldi: ${formatUZS(item.remaining)}`
                      : `Oshgan: ${formatUZS(Math.abs(item.remaining))}`
                    : 'Limit belgilanmagan'}
                </span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    exceeded
                      ? 'bg-rose-500'
                      : warning
                      ? 'bg-amber-500'
                      : 'bg-gradient-to-r from-violet-500 to-cyan-400'
                  }`}
                  style={{ width: `${Math.min(100, item.percent)}%` }}
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="number"
                  min="0"
                  placeholder="Oylik limit (UZS)"
                  value={drafts[item.category_id] ?? ''}
                  onChange={(e) =>
                    setDrafts((prev) => ({ ...prev, [item.category_id]: e.target.value }))
                  }
                  className="input-field py-2 text-xs"
                />
                <button
                  onClick={() => handleSave(item.category_id)}
                  disabled={savingId === item.category_id}
                  className="btn-secondary py-2 px-3 text-xs shrink-0"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingId === item.category_id ? '...' : 'Saqlash'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
