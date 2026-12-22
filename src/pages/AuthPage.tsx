import React, { useState } from 'react';
import { ShieldCheck, Sparkles, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [relation, setRelation] = useState("Oila a'zosi");
  const [email, setEmail] = useState('sardor@homefin.uz');
  const [password, setPassword] = useState('homefin123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password, relation);
      }
    } catch (err: any) {
      setError(err.message || 'Xatolik yuz berdi');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 via-blue-600 to-cyan-400 shadow-glow">
            <span className="text-2xl font-extrabold text-white">H</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            HOME<span className="bg-gradient-to-r from-violet-500 to-cyan-400 bg-clip-text text-transparent">FIN</span>
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Har bir so'm nazorat ostida.
          </p>
        </div>

        <div className="glass-card p-6 sm:p-8 shadow-2xl">
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900/80">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                if (!email) {
                  setEmail('sardor@homefin.uz');
                  setPassword('homefin123');
                }
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                mode === 'login' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              Kirish
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                if (email === 'sardor@homefin.uz') {
                  setEmail('');
                  setPassword('');
                }
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                mode === 'register' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              Ro'yxatdan o'tish
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-500">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Ism va familiya
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Masalan: Jasur Aliyev"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Oiladagi o'rni
                  </label>
                  <input
                    type="text"
                    value={relation}
                    onChange={(e) => setRelation(e.target.value)}
                    placeholder="Ota / Ona / Farzand"
                    className="input-field"
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@homefin.uz"
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Parol
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kamida 6 ta belgi"
                className="input-field"
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-3 mt-2">
              {loading ? 'Yuklanmoqda...' : mode === 'login' ? 'Tizimga kirish' : "Hisob yaratish"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-5 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3.5 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-2 font-semibold text-indigo-500 mb-1">
                <Sparkles className="h-3.5 w-3.5" /> Demo oila hisobi tayyor
              </div>
              <div>Email: <span className="font-mono">sardor@homefin.uz</span></div>
              <div>Parol: <span className="font-mono">homefin123</span></div>
            </div>
          )}

          <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Xavfsiz mahalliy SQLite bazasi va JWT himoyasi
          </div>
        </div>
      </div>
    </div>
  );
}
