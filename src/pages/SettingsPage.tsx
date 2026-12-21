import React, { useEffect, useState } from 'react';
import { Bell, Plus, CheckCircle2, Trash2, Moon, Sun } from 'lucide-react';
import { apiFetch } from '../api';
import { Reminder } from '../types';
import { formatDateUz, formatUZS, todayISO } from '../utils/format';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

export function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(todayISO());

  const loadReminders = () => {
    apiFetch<Reminder[]>('/api/reminders').then(setReminders);
  };

  useEffect(() => {
    loadReminders();
  }, []);

  const addReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await apiFetch('/api/reminders', {
      method: 'POST',
      body: JSON.stringify({ title: title.trim(), amount: Number(amount) || 0, due_date: dueDate, is_recurring: true }),
    });
    setTitle('');
    setAmount('');
    loadReminders();
  };

  const togglePaid = async (id: number) => {
    await apiFetch(`/api/reminders/${id}/toggle`, { method: 'PATCH' });
    loadReminders();
  };

  const remove = async (id: number) => {
    await apiFetch(`/api/reminders/${id}`, { method: 'DELETE' });
    loadReminders();
  };

  return (
    <div className="space-y-6">
      {/* Appearance & Profile */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-card p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Tashqi ko'rinish</h3>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                {theme === 'dark' ? 'Tungi rejim (Dark Mode)' : "Yorug' rejim (Light Mode)"}
              </div>
              <div className="text-xs text-slate-500">Valyuta: O'zbek so'mi (UZS) · Til: O'zbekcha</div>
            </div>
            <button onClick={toggleTheme} className="btn-secondary">
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              O'zgartirish
            </button>
          </div>
        </div>

        <div className="glass-card p-6 space-y-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Profil ma'lumotlari</h3>
          <div className="text-sm font-semibold text-slate-900 dark:text-white">{user?.name}</div>
          <div className="text-xs text-slate-500">{user?.email} · {user?.relation}</div>
          <div className="text-xs text-emerald-500 font-medium">Rol: {user?.role === 'admin' ? 'Administrator' : "Oila a'zosi"}</div>
        </div>
      </div>

      {/* Reminders & Recurring payments */}
      <div className="glass-card p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-cyan-400" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Kommunal to'lovlar va oylik eslatmalar
          </h3>
        </div>

        <form onSubmit={addReminder} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            placeholder="Masalan: Elektr energiyasi"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="input-field sm:col-span-2"
          />
          <input
            type="number"
            placeholder="Summa (UZS)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="input-field"
          />
          <div className="flex gap-2">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="input-field"
            />
            <button type="submit" className="btn-primary px-3 shrink-0">
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </form>

        <div className="space-y-2.5">
          {reminders.map((r) => (
            <div
              key={r.id}
              className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-all ${
                r.is_paid
                  ? 'border-emerald-500/20 bg-emerald-500/5 opacity-70'
                  : 'border-slate-200/70 dark:border-slate-800/80'
              }`}
            >
              <button
                onClick={() => togglePaid(r.id)}
                className="flex items-center gap-3 text-left flex-1 min-w-0"
              >
                <CheckCircle2
                  className={`h-5 w-5 shrink-0 ${r.is_paid ? 'text-emerald-500' : 'text-slate-400'}`}
                />
                <div className="min-w-0">
                  <div className={`text-sm font-semibold truncate ${r.is_paid ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                    {r.title}
                  </div>
                  <div className="text-xs text-slate-500">
                    Muddati: {formatDateUz(r.due_date)} {r.is_recurring ? '· Har oylik' : ''}
                  </div>
                </div>
              </button>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-sm font-bold text-cyan-500">{formatUZS(r.amount)}</span>
                <button onClick={() => remove(r.id)} className="text-slate-400 hover:text-rose-500 p-1">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
