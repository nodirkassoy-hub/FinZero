import React, { useEffect, useState } from 'react';
import { Search, Pencil, Trash2, Receipt, Filter } from 'lucide-react';
import { apiFetch } from '../api';
import { Category, Transaction } from '../types';
import { formatDateUz, formatUZS, paymentLabel } from '../utils/format';

interface HistoryPageProps {
  categories: Category[];
  initialCategoryFilter?: number | null;
  typeFilter?: 'expense' | 'income' | 'all';
  title?: string;
  refreshKey: number;
  onEdit: (tx: Transaction) => void;
  onDeleted: () => void;
}

export function HistoryPage({
  categories,
  initialCategoryFilter = null,
  typeFilter = 'all',
  title = 'Xarajatlar tarixi',
  refreshKey,
  onEdit,
  onDeleted,
}: HistoryPageProps) {
  const [items, setItems] = useState<Transaction[]>([]);
  const [totalExpense, setTotalExpense] = useState(0);
  const [totalIncome, setTotalIncome] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState(initialCategoryFilter ? String(initialCategoryFilter) : '');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sort, setSort] = useState('newest');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (initialCategoryFilter !== undefined) {
      setCategoryId(initialCategoryFilter ? String(initialCategoryFilter) : '');
    }
  }, [initialCategoryFilter]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (typeFilter !== 'all') params.set('type', typeFilter);
    if (categoryId) params.set('category_id', categoryId);
    if (search.trim()) params.set('search', search.trim());
    if (startDate) params.set('start_date', startDate);
    if (endDate) params.set('end_date', endDate);
    params.set('sort', sort);

    apiFetch(`/api/transactions?${params.toString()}`)
      .then((res) => {
        setItems(res.items || []);
        setTotalExpense(res.totalExpense || 0);
        setTotalIncome(res.totalIncome || 0);
      })
      .finally(() => setLoading(false));
  }, [typeFilter, categoryId, search, startDate, endDate, sort, refreshKey]);

  const handleDelete = async (id: number) => {
    if (!confirm("Ushbu tranzaksiyani o'chirishni tasdiqlaysizmi?")) return;
    await apiFetch(`/api/transactions/${id}`, { method: 'DELETE' });
    onDeleted();
  };

  return (
    <div className="space-y-5">
      {/* Summary Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{title}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tanlangan davr bo'yicha {items.length} ta yozuv topildi
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {typeFilter !== 'income' && (
            <div className="glass-card px-4 py-2.5 text-right">
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Jami xarajat</div>
              <div className="text-base font-bold text-rose-500">{formatUZS(totalExpense)}</div>
            </div>
          )}
          {typeFilter !== 'expense' && (
            <div className="glass-card px-4 py-2.5 text-right">
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Jami daromad</div>
              <div className="text-base font-bold text-emerald-500">{formatUZS(totalIncome)}</div>
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Mahsulot yoki joy nomi bo'yicha qidirish..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="input-field"
        >
          <option value="">Barcha kategoriyalar</option>
          {categories
            .filter((c) => typeFilter === 'all' || c.type === typeFilter)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="input-field"
          title="Boshlanish sanasi"
        />
        <select value={sort} onChange={(e) => setSort(e.target.value)} className="input-field">
          <option value="newest">Eng yangilari</option>
          <option value="oldest">Eng eskilari</option>
          <option value="amount_desc">Summa: kattadan kichikka</option>
          <option value="amount_asc">Summa: kichikdan kattaga</option>
        </select>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Sana</th>
                <th className="px-4 py-3.5 font-semibold">Nima olindi?</th>
                <th className="px-4 py-3.5 font-semibold">Kategoriya</th>
                <th className="px-4 py-3.5 font-semibold">Summa</th>
                <th className="px-4 py-3.5 font-semibold">Kim xarajat qildi?</th>
                <th className="px-4 py-3.5 font-semibold">To'lov turi</th>
                <th className="px-4 py-3.5 font-semibold text-right">Amallar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Yuklanmoqda...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    <Filter className="mx-auto mb-2 h-6 w-6 opacity-50" />
                    Hech qanday ma'lumot topilmadi
                  </td>
                </tr>
              ) : (
                items.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                      {formatDateUz(tx.date)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        {tx.title}
                        {tx.receipt_url && (
                          <a
                            href={tx.receipt_url}
                            target="_blank"
                            rel="noreferrer"
                            title="Chekni ko'rish"
                            className="text-cyan-500 hover:text-cyan-400"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                      {tx.merchant && (
                        <div className="text-xs text-slate-400">{tx.merchant}</div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
                        style={{
                          backgroundColor: `${tx.category_color || '#64748b'}1f`,
                          color: tx.category_color || '#64748b',
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: tx.category_color || '#64748b' }}
                        />
                        {tx.category_name || 'Boshqa'}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3.5 whitespace-nowrap font-bold ${
                        tx.type === 'income' ? 'text-emerald-500' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}{formatUZS(tx.amount)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white"
                          style={{ backgroundColor: tx.member_color || '#64748b' }}
                        >
                          {(tx.member_name || 'O').charAt(0)}
                        </span>
                        {tx.member_name || "Oila a'zosi"}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                      {paymentLabel(tx.payment_method)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onEdit(tx)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-500/10 hover:text-indigo-500"
                          title="Tahrirlash"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(tx.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                          title="O'chirish"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
