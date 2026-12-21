export function formatUZS(amount: number | string | undefined | null): string {
  const num = Math.round(Number(amount) || 0);
  const formatted = num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formatted} so'm`;
}

export function formatShortUZS(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)} mln`;
  if (abs >= 1_000) return `${Math.round(amount / 1_000)} ming`;
  return String(Math.round(amount));
}

export function formatDateUz(dateStr: string): string {
  if (!dateStr) return '';
  const months = [
    'Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn',
    'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek',
  ];
  const [y, m, d] = dateStr.split('-');
  if (!y || !m || !d) return dateStr;
  return `${Number(d)} ${months[Number(m) - 1] || m} ${y}`;
}

export function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function paymentLabel(method: string): string {
  if (method === 'naqd') return 'Naqd';
  if (method === 'otkazma') return "O'tkazma";
  return 'Karta';
}

export function monthNameUz(monthStr: string): string {
  const months = [
    'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun',
    'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr',
  ];
  const [y, m] = monthStr.split('-');
  if (!y || !m) return monthStr;
  return `${months[Number(m) - 1] || m} ${y}`;
}
