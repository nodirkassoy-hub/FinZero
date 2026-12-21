import React, { useState } from 'react';
import { UserPlus, Trash2, Shield } from 'lucide-react';
import { apiFetch } from '../api';
import { FamilyMember } from '../types';
import { formatUZS } from '../utils/format';
import { useAuth } from '../context/AuthContext';

interface FamilyPageProps {
  members: FamilyMember[];
  onRefresh: () => void;
}

export function FamilyPage({ members, onRefresh }: FamilyPageProps) {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [relation, setRelation] = useState("Oila a'zosi");
  const [role, setRole] = useState<'member' | 'admin'>('member');
  const [error, setError] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/family', {
        method: 'POST',
        body: JSON.stringify({ name, email, relation, role }),
      });
      setName('');
      setEmail('');
      onRefresh();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Oila a'zosini o'chirishni tasdiqlaysizmi?")) return;
    try {
      await apiFetch(`/api/family/${id}`, { method: 'DELETE' });
      onRefresh();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-card p-5">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-cyan-400" />
          Yangi oila a'zosini qo'shish
        </h3>
        {error && <div className="mb-3 text-xs text-rose-500">{error}</div>}
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            required
            placeholder="Ism familiya"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-field"
          />
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-field"
          />
          <input
            type="text"
            placeholder="Ota / Ona / Farzand"
            value={relation}
            onChange={(e) => setRelation(e.target.value)}
            className="input-field"
          />
          <select value={role} onChange={(e) => setRole(e.target.value as any)} className="input-field">
            <option value="member">A'zo</option>
            <option value="admin">Admin</option>
          </select>
          <button type="submit" className="btn-primary">
            <UserPlus className="h-4 w-4" /> Qo'shish
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {members.map((m) => (
          <div key={m.id} className="glass-card-hover p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-2xl text-lg font-bold text-white shadow-md"
                  style={{ backgroundColor: m.avatar_color }}
                >
                  {m.name.charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    {m.name}
                    {m.role === 'admin' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-400">
                        <Shield className="h-2.5 w-2.5" /> Admin
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500">{m.relation} · {m.email}</div>
                </div>
              </div>
              {m.id !== user?.id && (
                <button
                  onClick={() => handleDelete(m.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-100/70 dark:bg-slate-900/60 p-3">
                <div className="text-[11px] text-slate-500">Bu oy xarajati</div>
                <div className="text-sm font-bold text-rose-500">{formatUZS(m.month_expense)}</div>
              </div>
              <div className="rounded-xl bg-slate-100/70 dark:bg-slate-900/60 p-3">
                <div className="text-[11px] text-slate-500">Bu oy daromadi</div>
                <div className="text-sm font-bold text-emerald-500">{formatUZS(m.month_income)}</div>
              </div>
            </div>

            {m.top_categories?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {m.top_categories.map((tc, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium"
                    style={{ backgroundColor: `${tc.color}1f`, color: tc.color }}
                  >
                    {tc.name}: {formatUZS(tc.total)}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
