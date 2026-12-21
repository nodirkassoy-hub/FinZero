import React, { useEffect, useState } from 'react';
import { X, Upload, Receipt, Check } from 'lucide-react';
import { apiFetch } from '../api';
import { Category, FamilyMember, Transaction } from '../types';
import { todayISO } from '../utils/format';

interface TransactionModalProps {
  open: boolean;
  initialType?: 'expense' | 'income';
  editing?: Transaction | null;
  categories: Category[];
  members: FamilyMember[];
  onClose: () => void;
  onSaved: () => void;
}

export function TransactionModal({
  open,
  initialType = 'expense',
  editing,
  categories,
  members,
  onClose,
  onSaved,
}: TransactionModalProps) {
  const [type, setType] = useState<'expense' | 'income'>(initialType);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [memberId, setMemberId] = useState('');
  const [merchant, setMerchant] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'naqd' | 'karta' | 'otkazma'>('karta');
  const [note, setNote] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setType(editing.type);
      setTitle(editing.title);
      setAmount(String(editing.amount));
      setCategoryId(editing.category_id ? String(editing.category_id) : '');
      setDate(editing.date);
      setMemberId(editing.member_id ? String(editing.member_id) : '');
      setMerchant(editing.merchant || '');
      setPaymentMethod(editing.payment_method);
      setNote(editing.note || '');
      setIsRecurring(Boolean(editing.is_recurring));
      setReceiptFile(null);
    } else {
      setType(initialType);
      setTitle('');
      setAmount('');
      const defaultCat = categories.find((c) => c.type === initialType);
      setCategoryId(defaultCat ? String(defaultCat.id) : '');
      setDate(todayISO());
      setMemberId(members[0] ? String(members[0].id) : '');
      setMerchant('');
      setPaymentMethod('karta');
      setNote('');
      setIsRecurring(false);
      setReceiptFile(null);
    }
    setError('');
  }, [open, editing, initialType, categories, members]);

  if (!open) return null;

  const filteredCats = categories.filter((c) => c.type === type);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const num = Number(String(amount).replace(/\s/g, ''));
    if (!title.trim() || !num || num <= 0) {
      setError("Iltimos, nomi va to'g'ri summani kiriting.");
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('type', type);
      fd.append('title', title.trim());
      fd.append('amount', String(num));
      if (categoryId) fd.append('category_id', categoryId);
      fd.append('date', date);
      if (memberId) fd.append('member_id', memberId);
      fd.append('merchant', merchant.trim());
      fd.append('payment_method', paymentMethod);
      fd.append('note', note.trim());
      fd.append('is_recurring', isRecurring ? '1' : '0');
      if (receiptFile) fd.append('receipt', receiptFile);

      if (editing) {
        await apiFetch(`/api/transactions/${editing.id}`, { method: 'PUT', body: fd });
      } else {
        await apiFetch('/api/transactions', { method: 'POST', body: fd });
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Saqlashda xatolik yuz berdi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="glass-card w-full max-w-lg max-h-[92vh] overflow-y-auto p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {editing
                ? "Tranzaksiyani tahrirlash"
                : type === 'expense'
                ? "Yangi xarajat qo'shish"
                : "Yangi daromad qo'shish"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Barcha statistikalar avtomatik yangilanadi
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Type toggle */}
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={() => {
              setType('expense');
              const first = categories.find((c) => c.type === 'expense');
              if (first) setCategoryId(String(first.id));
            }}
            className={`rounded-lg py-2 text-sm font-semibold transition-all ${
              type === 'expense'
                ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Xarajat
          </button>
          <button
            type="button"
            onClick={() => {
              setType('income');
              const first = categories.find((c) => c.type === 'income');
              if (first) setCategoryId(String(first.id));
            }}
            className={`rounded-lg py-2 text-sm font-semibold transition-all ${
              type === 'income'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Daromad
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-500">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Summa (UZS / so'm) *
            </label>
            <input
              type="number"
              min="1"
              step="any"
              required
              placeholder="185000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="input-field text-lg font-bold"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              {type === 'expense' ? 'Nima sotib olindi? *' : 'Daromad nomi *'}
            </label>
            <input
              type="text"
              required
              placeholder={type === 'expense' ? 'Masalan: Non va oziq-ovqat' : 'Masalan: Oylik maosh'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Kategoriya
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="input-field"
              >
                <option value="">Tanlang...</option>
                {filteredCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Sana *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Kim {type === 'expense' ? 'xarajat qildi?' : 'qabul qildi?'}
              </label>
              <select
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                className="input-field"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.relation})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                To'lov turi
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as any)}
                className="input-field"
              >
                <option value="karta">Karta</option>
                <option value="naqd">Naqd</option>
                <option value="otkazma">O'tkazma</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              {type === 'expense' ? 'Qayerdan sotib olindi?' : 'Manba'}
            </label>
            <input
              type="text"
              placeholder={type === 'expense' ? 'Masalan: Korzinka, Chorsu bozori' : 'Masalan: IT Kompaniya'}
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Izoh
            </label>
            <textarea
              rows={2}
              placeholder="Qo'shimcha ma'lumot..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="input-field resize-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-indigo-500">
              <Upload className="h-3.5 w-3.5 text-indigo-500" />
              <span>{receiptFile ? receiptFile.name : 'Chek rasmini yuklash'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
              />
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Har oylik takroriy
            </label>
          </div>

          {editing?.receipt_url && !receiptFile && (
            <div className="flex items-center gap-2 text-xs text-emerald-500">
              <Receipt className="h-3.5 w-3.5" />
              <a href={editing.receipt_url} target="_blank" rel="noreferrer" className="underline">
                Yuklangan chekni ko'rish
              </a>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={onClose} className="btn-secondary">
              Bekor qilish
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              <Check className="h-4 w-4" />
              {saving ? 'Saqlanmoqda...' : editing ? "Yangilash" : "Saqlash"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
