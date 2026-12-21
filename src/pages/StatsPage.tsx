import React, { useEffect, useState } from 'react';
import { Sparkles, Send, CalendarDays } from 'lucide-react';
import { apiFetch } from '../api';
import { currentMonth, formatShortUZS, formatUZS, monthNameUz } from '../utils/format';

const quickQuestions = [
  'Bu oy qancha pul sarfladik?',
  "Eng ko'p pul nimaga ketdi?",
  "O'tgan oyga nisbatan xarajatlar oshdimi?",
  "Qaysi mahsulotlarga ko'p pul sarflayapmiz?",
  'Qaysi xarajatlarni kamaytirish mumkin?',
  'Oxirgi 3 oyda oziq-ovqat uchun qancha pul ketdi?',
  "Oilamizning o'rtacha kunlik xarajati qancha?",
];

export function StatsPage({ refreshKey }: { refreshKey: number }) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<{ q: string; a: string }[]>([]);
  const [asking, setAsking] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(currentMonth());
  const [calendarDays, setCalendarDays] = useState<any[]>([]);

  useEffect(() => {
    apiFetch(`/api/insights/calendar?month=${calendarMonth}`).then((res) => {
      setCalendarDays(res.days || []);
    });
  }, [calendarMonth, refreshKey]);

  const ask = async (q: string) => {
    if (!q.trim()) return;
    setAsking(true);
    try {
      const res = await apiFetch<{ answer: string }>('/api/insights/ask', {
        method: 'POST',
        body: JSON.stringify({ question: q }),
      });
      setMessages((prev) => [{ q, a: res.answer }, ...prev]);
      setQuestion('');
    } finally {
      setAsking(false);
    }
  };

  // Calendar grid calculation
  const [yr, mo] = calendarMonth.split('-').map(Number);
  const firstDayOffset = (new Date(yr, mo - 1, 1).getDay() + 6) % 7; // Mon=0
  const daysInMonth = new Date(yr, mo, 0).getDate();
  const dayMap = Object.fromEntries(calendarDays.map((d) => [Number(d.date.split('-')[2]), d]));

  return (
    <div className="space-y-6">
      {/* Smart Financial Insights */}
      <div className="glass-card p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Aqlli moliyaviy tahlil
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Haqiqiy ma'lumotlar bazasi asosida savollaringizga javob beradi
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
          className="flex gap-2 mb-4"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Savolingizni yozing..."
            className="input-field"
          />
          <button type="submit" disabled={asking} className="btn-primary shrink-0">
            <Send className="h-4 w-4" />
            So'rash
          </button>
        </form>

        <div className="flex flex-wrap gap-2 mb-5">
          {quickQuestions.map((q) => (
            <button
              key={q}
              onClick={() => ask(q)}
              className="rounded-full border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-violet-500/50 hover:text-violet-500 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {messages.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
              Yuqoridagi tezkor savollardan birini bosing yoki o'zingizning savolingizni kiriting.
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-violet-500/20 bg-gradient-to-r from-violet-500/5 to-cyan-500/5 p-4 space-y-1.5"
              >
                <div className="text-xs font-semibold text-violet-500">{m.q}</div>
                <div className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">{m.a}</div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Expense Calendar */}
      <div className="glass-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Xarajatlar taqvimi — {monthNameUz(calendarMonth)}
              </h2>
              <p className="text-xs text-slate-500">Har bir kundagi xarajat va daromadlar</p>
            </div>
          </div>
          <input
            type="month"
            value={calendarMonth}
            onChange={(e) => setCalendarMonth(e.target.value)}
            className="input-field w-44"
          />
        </div>

        <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold text-slate-400 mb-2">
          {['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-2">
          {[...Array(firstDayOffset)].map((_, i) => (
            <div key={`empty-${i}`} className="h-16 sm:h-20" />
          ))}
          {[...Array(daysInMonth)].map((_, i) => {
            const day = i + 1;
            const info = dayMap[day];
            return (
              <div
                key={day}
                title={
                  info
                    ? `Xarajat: ${formatUZS(info.expense)} | Daromad: ${formatUZS(info.income)}`
                    : ''
                }
                className={`h-16 sm:h-20 rounded-xl border p-1.5 sm:p-2 flex flex-col justify-between transition-all ${
                  info
                    ? 'border-violet-500/30 bg-violet-500/10'
                    : 'border-slate-200/50 dark:border-slate-800/60 bg-slate-50/40 dark:bg-slate-900/30'
                }`}
              >
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {day}
                </span>
                {info && (
                  <div className="text-[10px] leading-tight">
                    {info.expense > 0 && (
                      <div className="font-bold text-rose-500 truncate">
                        -{formatShortUZS(info.expense)}
                      </div>
                    )}
                    {info.income > 0 && (
                      <div className="font-bold text-emerald-500 truncate">
                        +{formatShortUZS(info.income)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
