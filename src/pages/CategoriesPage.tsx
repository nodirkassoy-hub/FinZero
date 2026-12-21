import React, { useState } from 'react';
import { Plus, Trash2, ArrowUpRight } from 'lucide-react';
import { apiFetch } from '../api';
import { Category } from '../types';
import { formatUZS } from '../utils/format';

interface CategoriesPageProps {
  categories: Category[];
  onRefresh: () => void;
  onOpenCategoryHistory: (categoryId: number) => void;
}

const colorPalette = ['#8b5cf6', '#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#ef4444', '#f97316', '#14b8a6'];

export function CategoriesPage({ categories, onRefresh, onOpenCategoryHistory }: CategoriesPageProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [color, setColor] = useState('#8b5cf6');
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await apiFetch('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), type, color }),
      });
      setName('');
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Kategoriyani o'chirmoqchimisiz?")) return;
    await apiFetch(`/api/categories/${id}`, { method: 'DELETE' });
    onRefresh();
  };

  const expenseCats = categories.filter((c) => c.type === 'expense');
  const incomeCats = categories.filter((c) => c.type === 'income');

  return (
    <div className="space-y-6">
      <div className="glass-card p-5">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
          Yangi kategoriya qo'shish
        </h3>
        <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Kategoriya nomi..."
            className="input-field flex-1 min-w-[200px]"
          />
          <select value={type} onChange={(e) => setType(e.target.value as any)} className="input-field w-36">
            <option value="expense">Xarajat</option>
            <option value="income">Daromad</option>
          </select>
          <div className="flex items-center gap-1.5">
            {colorPalette.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-6 w-6 rounded-full transition-transform ${color === c ? 'scale-125 ring-2 ring-white' : ''}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <button type="submit" disabled={saving} className="btn-primary">
            <Plus className="h-4 w-4" /> Qo'shish
          </button>
        </form>
      </div>

      <div>
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
          Xarajat kategoriyalari ({expenseCats.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {expenseCats.map((cat) => (
            <div key={cat.id} className="glass-card-hover p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div
                    className="h-10 w-10 rounded-xl flex items-center justify-center text-white text-xs font-bold"
                    style={{ backgroundColor: cat.color }}
                  >
                    {cat.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{cat.name}</div>
                    <div className="text-xs text-slate-500">{cat.tx_count || 0} ta xarajat</div>
                  </div>
                </div>
                {!cat.is_default && (
                  <button
                    onClick={() => handleDelete(cat.id)}
                    className="text-slate-400 hover:text-rose-500 p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {formatUZS(cat.month_total || 0)}
                </span>
                <button
                  onClick={() => onOpenCategoryHistory(cat.id)}
                  className="text-xs font-semibold text-indigo-500 hover:underline flex items-center gap-0.5"
                >
                  Tarix <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
          Daromad kategoriyalari ({incomeCats.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {incomeCats.map((cat) => (
            <div key={cat.id} className="glass-card-hover p-4 flex items-center gap-3">
              <div
                className="h-9 w-9 rounded-xl flex items-center justify-center text-white text-xs font-bold shrink-0"
                style={{ backgroundColor: cat.color }}
              >
                {cat.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {cat.name}
                </div>
                <div className="text-xs font-bold text-emerald-500">
                  {formatUZS(cat.month_total || 0)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
