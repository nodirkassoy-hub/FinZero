import React, { useEffect, useState } from 'react';
import {
  TrendingDown,
  TrendingUp,
  Wallet,
  Calendar,
  Activity,
  Award,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  Bell,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { apiFetch } from '../api';
import { StatCard } from '../components/StatCard';
import { formatDateUz, formatShortUZS, formatUZS, paymentLabel } from '../utils/format';
import { PageId, Transaction } from '../types';

interface DashboardPageProps {
  refreshKey: number;
  onNavigate: (page: PageId, filterCategoryId?: number) => void;
  onEditTx: (tx: Transaction) => void;
}

const ranges = [
  { id: '7d', label: '7 kun' },
  { id: '30d', label: '30 kun' },
  { id: '3m', label: '3 oy' },
  { id: '6m', label: '6 oy' },
  { id: '1y', label: '1 yil' },
];

export function DashboardPage({ refreshKey, onNavigate, onEditTx }: DashboardPageProps) {
  const [range, setRange] = useState('30d');
  const [chartMode, setChartMode] = useState<'income_expense' | 'compare'>('income_expense');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch(`/api/dashboard?range=${range}`)
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, [range, refreshKey]);

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {[...Array(7)].map((_, i) => (
          <div key={i} className="glass-card h-32" />
        ))}
      </div>
    );
  }

  const stats = data?.stats || {};
  const donutData = (data?.categoryDistribution || []).filter((c: any) => c.amount > 0);
  const changePct = stats.expenseChangePct || 0;

  return (
    <div className="space-y-6">
      {/* Budget Warning Banner */}
      {data?.budgetWarnings?.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
            <div className="text-sm text-amber-800 dark:text-amber-200">
              <span className="font-semibold">Budjet ogohlantirishi: </span>
              {data.budgetWarnings
                .slice(0, 2)
                .map((w: any) => `${w.category_name} (${w.percent}%)`)
                .join(', ')}
            </div>
          </div>
          <button
            onClick={() => onNavigate('budget')}
            className="text-xs font-semibold text-amber-600 dark:text-amber-300 hover:underline flex items-center gap-1"
          >
            Budjetni ko'rish <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 7 Financial Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Bu oydagi jami xarajatlar"
          value={formatUZS(stats.thisMonthExpense)}
          icon={TrendingDown}
          accent="rose"
          trend={{
            value: `${changePct > 0 ? '+' : ''}${changePct}%`,
            positive: changePct <= 0,
          }}
          subtitle="o'tgan oyga nisbatan"
        />
        <StatCard
          title="O'tgan oy xarajatlari"
          value={formatUZS(stats.prevMonthExpense)}
          icon={Clock}
          accent="purple"
          subtitle="oldingi oy jami"
        />
        <StatCard
          title="Bugungi xarajatlar"
          value={formatUZS(stats.todayExpense)}
          icon={Calendar}
          accent="cyan"
          subtitle="bugungi kunda"
        />
        <StatCard
          title="Bu oygi daromad"
          value={formatUZS(stats.thisMonthIncome)}
          icon={TrendingUp}
          accent="emerald"
          subtitle="jami oilaviy daromad"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Qolgan budjet"
          value={formatUZS(stats.remainingBudget)}
          icon={Wallet}
          accent={stats.remainingBudget >= 0 ? 'blue' : 'rose'}
          subtitle={stats.totalBudget > 0 ? `Limit: ${formatUZS(stats.totalBudget)}` : 'daromad - xarajat'}
        />
        <StatCard
          title="O'rtacha kunlik xarajat"
          value={formatUZS(stats.avgDailyExpense)}
          icon={Activity}
          accent="cyan"
          subtitle="joriy oy bo'yicha"
        />
        <StatCard
          title="Eng ko'p sarflangan"
          value={stats.topCategory ? stats.topCategory.name : "Ma'lumot yo'q"}
          icon={Award}
          accent="amber"
          subtitle={stats.topCategory ? formatUZS(stats.topCategory.total) : '—'}
        />
      </div>

      {/* Main Chart + Donut Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Large Interactive Financial Chart */}
        <div className="glass-card p-5 sm:p-6 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Moliyaviy dinamika
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daromad, xarajat va o'tgan oy bilan taqqoslash
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-xl bg-slate-100 dark:bg-slate-900/80 p-1">
                <button
                  onClick={() => setChartMode('income_expense')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                    chartMode === 'income_expense'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Daromad/Xarajat
                </button>
                <button
                  onClick={() => setChartMode('compare')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                    chartMode === 'compare'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Taqqoslash
                </button>
              </div>
              <div className="flex rounded-xl bg-slate-100 dark:bg-slate-900/80 p-1">
                {ranges.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setRange(r.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                      range === r.id
                        ? 'bg-gradient-to-r from-violet-600 to-blue-500 text-white shadow-sm'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.chartSeries || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradExpense" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradIncome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => formatShortUZS(v)}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(value: any, name: string) => [
                    formatUZS(value),
                    name === 'expense'
                      ? 'Xarajat'
                      : name === 'income'
                      ? 'Daromad'
                      : "O'tgan oy",
                  ]}
                  contentStyle={{
                    backgroundColor: 'rgba(15, 23, 42, 0.94)',
                    border: '1px solid rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                {chartMode === 'income_expense' ? (
                  <>
                    <Area
                      type="monotone"
                      dataKey="income"
                      stroke="#06b6d4"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#gradIncome)"
                    />
                    <Area
                      type="monotone"
                      dataKey="expense"
                      stroke="#8b5cf6"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#gradExpense)"
                    />
                  </>
                ) : (
                  <>
                    <Area
                      type="monotone"
                      dataKey="expense"
                      stroke="#8b5cf6"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#gradExpense)"
                    />
                    <Area
                      type="monotone"
                      dataKey="prevExpense"
                      stroke="#64748b"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                      fillOpacity={0}
                    />
                  </>
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Interactive Donut Chart */}
        <div className="glass-card p-5 sm:p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Xarajatlar taqsimoti
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kategoriyani bosing — tafsilotlar ochiladi
            </p>
          </div>

          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="amount"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={82}
                  paddingAngle={3}
                  onClick={(entry) => onNavigate('history', entry.id)}
                  className="cursor-pointer outline-none"
                >
                  {donutData.map((entry: any) => (
                    <Cell key={entry.id} fill={entry.color} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: any) => formatUZS(v)}
                  contentStyle={{
                    backgroundColor: 'rgba(15, 23, 42, 0.94)',
                    border: '1px solid rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 flex-1 max-h-[190px] overflow-y-auto space-y-1.5 pr-1">
            {(data?.categoryDistribution || []).map((cat: any) => (
              <button
                key={cat.id}
                onClick={() => onNavigate('history', cat.id)}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                    {cat.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {formatShortUZS(cat.amount)}
                  </span>
                  <span className="w-10 text-right text-slate-400">{cat.percentage}%</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Transactions + Reminders */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="glass-card p-5 sm:p-6 xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              So'nggi operatsiyalar
            </h2>
            <button
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-indigo-500 hover:underline flex items-center gap-1"
            >
              Barchasi <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-2">
            {(data?.recentTransactions || []).map((tx: Transaction) => (
              <div
                key={tx.id}
                onClick={() => onEditTx(tx)}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-transparent p-3 hover:border-slate-200 dark:hover:border-slate-800 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white font-bold text-xs"
                    style={{ backgroundColor: tx.category_color || '#64748b' }}
                  >
                    {(tx.category_name || 'B').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {tx.title}
                    </div>
                    <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {tx.category_name || 'Boshqa'} · {formatDateUz(tx.date)} · {paymentLabel(tx.payment_method)}
                    </div>
                  </div>
                </div>
                <div
                  className={`shrink-0 text-sm font-bold ${
                    tx.type === 'income' ? 'text-emerald-500' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {tx.type === 'income' ? '+' : '-'}{formatUZS(tx.amount)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Reminders */}
        <div className="glass-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Bell className="h-4 w-4 text-cyan-400" />
              Yaqinlashayotgan to'lovlar
            </h2>
            <button
              onClick={() => onNavigate('settings')}
              className="text-xs font-semibold text-indigo-500 hover:underline"
            >
              Boshqarish
            </button>
          </div>
          <div className="space-y-3">
            {(data?.upcomingReminders || []).length === 0 ? (
              <p className="text-xs text-slate-500">Hozircha eslatmalar yo'q.</p>
            ) : (
              (data?.upcomingReminders || []).map((r: any) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-200/70 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/50 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {r.title}
                    </div>
                    <span className="text-xs font-bold text-cyan-500 shrink-0">
                      {formatUZS(r.amount)}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Muddati: {formatDateUz(r.due_date)} {r.is_recurring ? '· Takroriy' : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
