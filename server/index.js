import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as XLSX from 'xlsx';
import { db, initDatabase } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

initDatabase();

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'homefin-local-dev-secret-change-in-prod';

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(uploadsDir));

// Receipt upload config
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `receipt-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Faqat rasm fayllari ruxsat etilgan'));
  },
});

// Helper functions
function getMonthStr(dateObj = new Date(), offset = 0) {
  const d = new Date(dateObj.getFullYear(), dateObj.getMonth() + offset, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function fmtUZS(val) {
  return `${Math.round(Number(val) || 0).toLocaleString('uz-UZ').replace(/,/g, ' ')} so'm`;
}

function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' });
  }
  try {
    const payload = jwt.verify(auth.slice(7), JWT_SECRET);
    const user = db.prepare('SELECT id, name, email, role, relation, avatar_color FROM users WHERE id = ?').get(payload.id);
    if (!user) return res.status(401).json({ error: 'Foydalanuvchi topilmadi' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Token yaroqsiz yoki muddati tugagan' });
  }
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'HOMEFIN' });
});

// ==================== AUTH ====================
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email va parolni kiriting' });
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).trim().toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: "Email yoki parol noto'g'ri" });
  }
  const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '14d' });
  const { password_hash, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, password, relation } = req.body || {};
  if (!name || !email || !password || password.length < 6) {
    return res.status(400).json({ error: "Ism, email va kamida 6 belgili parol kiriting" });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'Bu email allaqachon ro\'yxatdan o\'tgan' });
  }
  const colors = ['#8b5cf6', '#06b6d4', '#3b82f6', '#10b981', '#ec4899', '#f59e0b'];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const hash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare('INSERT INTO users (name, email, password_hash, role, relation, avatar_color) VALUES (?, ?, ?, ?, ?, ?)')
    .run(String(name).trim(), normalizedEmail, hash, 'member', relation || "Oila a'zosi", color);
  const user = db.prepare('SELECT id, name, email, role, relation, avatar_color FROM users WHERE id = ?').get(info.lastInsertRowid);
  const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '14d' });
  res.status(201).json({ token, user });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// ==================== DASHBOARD ====================
app.get('/api/dashboard', authMiddleware, (req, res) => {
  const range = req.query.range || '30d';
  const thisMonth = getMonthStr(new Date(), 0);
  const prevMonth = getMonthStr(new Date(), -1);
  const today = getTodayStr();
  const dayOfMonth = Math.max(1, new Date().getDate());

  const sumByTypeMonth = (type, month) =>
    db
      .prepare("SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE type = ? AND substr(date, 1, 7) = ?")
      .get(type, month).total;

  const thisMonthExpense = sumByTypeMonth('expense', thisMonth);
  const prevMonthExpense = sumByTypeMonth('expense', prevMonth);
  const thisMonthIncome = sumByTypeMonth('income', thisMonth);
  const todayExpense = db
    .prepare("SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE type = 'expense' AND date = ?")
    .get(today).total;

  const totalBudget = db
    .prepare('SELECT COALESCE(SUM(limit_amount), 0) as total FROM budgets WHERE month = ?')
    .get(thisMonth).total;

  const remainingBudget = totalBudget > 0 ? totalBudget - thisMonthExpense : thisMonthIncome - thisMonthExpense;
  const avgDailyExpense = Math.round(thisMonthExpense / dayOfMonth);

  const topCategoryRow = db
    .prepare(
      `SELECT c.id, c.name, c.color, c.icon, SUM(t.amount) as total
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.type = 'expense' AND substr(t.date, 1, 7) = ?
       GROUP BY c.id
       ORDER BY total DESC
       LIMIT 1`
    )
    .get(thisMonth);

  // Category distribution for donut chart (current month)
  const categoryDistribution = db
    .prepare(
      `SELECT c.id, c.name, c.color, c.icon, COALESCE(SUM(t.amount), 0) as amount
       FROM categories c
       LEFT JOIN transactions t ON t.category_id = c.id AND t.type = 'expense' AND substr(t.date, 1, 7) = ?
       WHERE c.type = 'expense'
       GROUP BY c.id
       ORDER BY amount DESC`
    )
    .all(thisMonth)
    .map((row) => ({
      ...row,
      percentage: thisMonthExpense > 0 ? Number(((row.amount / thisMonthExpense) * 100).toFixed(1)) : 0,
    }));

  // Chart series depending on range
  let chartSeries = [];
  if (range === '7d' || range === '30d') {
    const days = range === '7d' ? 7 : 30;
    const rows = db
      .prepare(
        `SELECT date,
                SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense,
                SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income
         FROM transactions
         WHERE date >= date('now', ?)
         GROUP BY date
         ORDER BY date ASC`
      )
      .all(`-${days - 1} days`);
    const map = Object.fromEntries(rows.map((r) => [r.date, r]));
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
      chartSeries.push({
        label,
        date: key,
        expense: map[key]?.expense || 0,
        income: map[key]?.income || 0,
        prevExpense: Math.round((map[key]?.expense || 0) * (prevMonthExpense / Math.max(thisMonthExpense, 1))),
      });
    }
  } else {
    const months = range === '3m' ? 3 : range === '6m' ? 6 : 12;
    const monthNames = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date();
      const target = new Date(d.getFullYear(), d.getMonth() - i, 1);
      const mStr = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`;
      const prevM = getMonthStr(target, -1);
      chartSeries.push({
        label: `${monthNames[target.getMonth()]}`,
        date: mStr,
        expense: sumByTypeMonth('expense', mStr),
        income: sumByTypeMonth('income', mStr),
        prevExpense: sumByTypeMonth('expense', prevM),
      });
    }
  }

  // Recent transactions
  const recentTransactions = db
    .prepare(
      `SELECT t.*, c.name as category_name, c.color as category_color, c.icon as category_icon,
              u.name as member_name, u.avatar_color as member_color
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       LEFT JOIN users u ON t.member_id = u.id
       ORDER BY t.date DESC, t.id DESC
       LIMIT 8`
    )
    .all();

  // Budget warnings
  const budgetWarnings = db
    .prepare(
      `SELECT b.id, b.category_id, b.limit_amount, c.name as category_name, c.color as category_color,
              COALESCE((
                SELECT SUM(t.amount) FROM transactions t
                WHERE t.type = 'expense' AND t.category_id = b.category_id AND substr(t.date, 1, 7) = b.month
              ), 0) as spent
       FROM budgets b
       JOIN categories c ON b.category_id = c.id
       WHERE b.month = ?`
    )
    .all(thisMonth)
    .map((b) => ({ ...b, percent: b.limit_amount > 0 ? Math.round((b.spent / b.limit_amount) * 100) : 0 }))
    .filter((b) => b.percent >= 80)
    .sort((a, b) => b.percent - a.percent);

  const upcomingReminders = db
    .prepare(
      `SELECT r.*, c.name as category_name, c.color as category_color
       FROM reminders r
       LEFT JOIN categories c ON r.category_id = c.id
       WHERE r.is_paid = 0
       ORDER BY r.due_date ASC
       LIMIT 5`
    )
    .all();

  const expenseChangePct =
    prevMonthExpense > 0 ? Number((((thisMonthExpense - prevMonthExpense) / prevMonthExpense) * 100).toFixed(1)) : 0;

  res.json({
    stats: {
      thisMonthExpense,
      prevMonthExpense,
      todayExpense,
      thisMonthIncome,
      totalBudget,
      remainingBudget,
      avgDailyExpense,
      expenseChangePct,
      topCategory: topCategoryRow || null,
    },
    chartSeries,
    categoryDistribution,
    recentTransactions,
    budgetWarnings,
    upcomingReminders,
  });
});

// ==================== TRANSACTIONS ====================
app.get('/api/transactions', authMiddleware, (req, res) => {
  const { type, category_id, member_id, search, start_date, end_date, sort = 'newest', month } = req.query;
  const conditions = [];
  const params = [];

  if (type && (type === 'expense' || type === 'income')) {
    conditions.push('t.type = ?');
    params.push(type);
  }
  if (category_id) {
    conditions.push('t.category_id = ?');
    params.push(Number(category_id));
  }
  if (member_id) {
    conditions.push('t.member_id = ?');
    params.push(Number(member_id));
  }
  if (month) {
    conditions.push('substr(t.date, 1, 7) = ?');
    params.push(String(month));
  }
  if (start_date) {
    conditions.push('t.date >= ?');
    params.push(String(start_date));
  }
  if (end_date) {
    conditions.push('t.date <= ?');
    params.push(String(end_date));
  }
  if (search) {
    conditions.push('(t.title LIKE ? OR t.merchant LIKE ? OR t.note LIKE ?)');
    const q = `%${String(search).trim()}%`;
    params.push(q, q, q);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  let orderBy = 'ORDER BY t.date DESC, t.id DESC';
  if (sort === 'oldest') orderBy = 'ORDER BY t.date ASC, t.id ASC';
  if (sort === 'amount_desc') orderBy = 'ORDER BY t.amount DESC';
  if (sort === 'amount_asc') orderBy = 'ORDER BY t.amount ASC';

  const items = db
    .prepare(
      `SELECT t.*, c.name as category_name, c.color as category_color, c.icon as category_icon,
              u.name as member_name, u.avatar_color as member_color
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       LEFT JOIN users u ON t.member_id = u.id
       ${where}
       ${orderBy}`
    )
    .all(...params);

  const totalExpense = items.filter((i) => i.type === 'expense').reduce((s, i) => s + Number(i.amount), 0);
  const totalIncome = items.filter((i) => i.type === 'income').reduce((s, i) => s + Number(i.amount), 0);

  res.json({ items, totalExpense, totalIncome, count: items.length });
});

app.post('/api/transactions', authMiddleware, upload.single('receipt'), (req, res) => {
  const { type = 'expense', title, amount, category_id, date, member_id, merchant, payment_method = 'karta', note, is_recurring } = req.body || {};
  const numAmount = Number(amount);
  if (!title || !String(title).trim() || !numAmount || numAmount <= 0 || !date) {
    return res.status(400).json({ error: "Nomi, to'g'ri summa va sanani kiriting" });
  }
  const receiptUrl = req.file ? `/uploads/${req.file.filename}` : '';
  const info = db
    .prepare(
      `INSERT INTO transactions (type, title, amount, category_id, date, member_id, merchant, payment_method, note, receipt_url, is_recurring, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      type === 'income' ? 'income' : 'expense',
      String(title).trim(),
      numAmount,
      category_id ? Number(category_id) : null,
      String(date),
      member_id ? Number(member_id) : req.user.id,
      merchant ? String(merchant).trim() : '',
      ['naqd', 'karta', 'otkazma'].includes(payment_method) ? payment_method : 'karta',
      note ? String(note).trim() : '',
      receiptUrl,
      is_recurring === '1' || is_recurring === 'true' || is_recurring === true ? 1 : 0,
      req.user.id
    );

  const created = db
    .prepare(
      `SELECT t.*, c.name as category_name, c.color as category_color, c.icon as category_icon,
              u.name as member_name, u.avatar_color as member_color
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       LEFT JOIN users u ON t.member_id = u.id
       WHERE t.id = ?`
    )
    .get(info.lastInsertRowid);

  res.status(201).json(created);
});

app.put('/api/transactions/:id', authMiddleware, upload.single('receipt'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Tranzaksiya topilmadi' });

  const { type, title, amount, category_id, date, member_id, merchant, payment_method, note, is_recurring } = req.body || {};
  const receiptUrl = req.file ? `/uploads/${req.file.filename}` : existing.receipt_url;

  db.prepare(
    `UPDATE transactions
     SET type = ?, title = ?, amount = ?, category_id = ?, date = ?, member_id = ?, merchant = ?, payment_method = ?, note = ?, receipt_url = ?, is_recurring = ?
     WHERE id = ?`
  ).run(
    type === 'income' || type === 'expense' ? type : existing.type,
    title ? String(title).trim() : existing.title,
    amount !== undefined ? Number(amount) : existing.amount,
    category_id !== undefined ? (category_id ? Number(category_id) : null) : existing.category_id,
    date || existing.date,
    member_id !== undefined ? (member_id ? Number(member_id) : null) : existing.member_id,
    merchant !== undefined ? String(merchant).trim() : existing.merchant,
    payment_method && ['naqd', 'karta', 'otkazma'].includes(payment_method) ? payment_method : existing.payment_method,
    note !== undefined ? String(note).trim() : existing.note,
    receiptUrl,
    is_recurring !== undefined ? (is_recurring === '1' || is_recurring === 'true' || is_recurring === true ? 1 : 0) : existing.is_recurring,
    id
  );

  const updated = db
    .prepare(
      `SELECT t.*, c.name as category_name, c.color as category_color, c.icon as category_icon,
              u.name as member_name, u.avatar_color as member_color
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       LEFT JOIN users u ON t.member_id = u.id
       WHERE t.id = ?`
    )
    .get(id);
  res.json(updated);
});

app.delete('/api/transactions/:id', authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
  if (result.changes === 0) return res.status(404).json({ error: 'Tranzaksiya topilmadi' });
  res.json({ success: true });
});

// ==================== CATEGORIES ====================
app.get('/api/categories', authMiddleware, (req, res) => {
  const month = req.query.month || getMonthStr();
  const rows = db
    .prepare(
      `SELECT c.*,
              COALESCE((
                SELECT SUM(t.amount) FROM transactions t
                WHERE t.category_id = c.id AND substr(t.date, 1, 7) = ?
              ), 0) as month_total,
              (
                SELECT COUNT(*) FROM transactions t
                WHERE t.category_id = c.id AND substr(t.date, 1, 7) = ?
              ) as tx_count
       FROM categories c
       ORDER BY c.type ASC, month_total DESC, c.name ASC`
    )
    .all(month, month);
  res.json(rows);
});

app.post('/api/categories', authMiddleware, (req, res) => {
  const { name, type = 'expense', icon = 'Tag', color = '#8b5cf6' } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Kategoriya nomini kiriting' });
  }
  try {
    const info = db
      .prepare('INSERT INTO categories (name, type, icon, color, is_default) VALUES (?, ?, ?, ?, 0)')
      .run(String(name).trim(), type === 'income' ? 'income' : 'expense', icon, color);
    res.status(201).json(db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid));
  } catch {
    res.status(409).json({ error: 'Bu kategoriya allaqachon mavjud' });
  }
});

app.delete('/api/categories/:id', authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  res.json({ success: true });
});

// ==================== BUDGETS ====================
app.get('/api/budgets', authMiddleware, (req, res) => {
  const month = req.query.month || getMonthStr();
  const rows = db
    .prepare(
      `SELECT c.id as category_id, c.name as category_name, c.color as category_color, c.icon as category_icon,
              COALESCE(b.id, 0) as budget_id,
              COALESCE(b.limit_amount, 0) as limit_amount,
              COALESCE((
                SELECT SUM(t.amount) FROM transactions t
                WHERE t.type = 'expense' AND t.category_id = c.id AND substr(t.date, 1, 7) = ?
              ), 0) as spent
       FROM categories c
       LEFT JOIN budgets b ON b.category_id = c.id AND b.month = ?
       WHERE c.type = 'expense'
       ORDER BY limit_amount DESC, spent DESC`
    )
    .all(month, month)
    .map((r) => ({
      ...r,
      month,
      percent: r.limit_amount > 0 ? Math.round((r.spent / r.limit_amount) * 100) : 0,
      remaining: r.limit_amount - r.spent,
    }));
  res.json({ month, items: rows });
});

app.put('/api/budgets', authMiddleware, (req, res) => {
  const { category_id, month = getMonthStr(), limit_amount } = req.body || {};
  if (!category_id || limit_amount === undefined || Number(limit_amount) < 0) {
    return res.status(400).json({ error: "Kategoriya va to'g'ri limit kiriting" });
  }
  db.prepare(
    `INSERT INTO budgets (category_id, month, limit_amount) VALUES (?, ?, ?)
     ON CONFLICT(category_id, month) DO UPDATE SET limit_amount = excluded.limit_amount`
  ).run(Number(category_id), String(month), Number(limit_amount));
  res.json({ success: true });
});

// ==================== FAMILY ====================
app.get('/api/family', authMiddleware, (req, res) => {
  const month = req.query.month || getMonthStr();
  const members = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.relation, u.avatar_color, u.created_at,
              COALESCE((
                SELECT SUM(t.amount) FROM transactions t
                WHERE t.member_id = u.id AND t.type = 'expense' AND substr(t.date, 1, 7) = ?
              ), 0) as month_expense,
              COALESCE((
                SELECT SUM(t.amount) FROM transactions t
                WHERE t.member_id = u.id AND t.type = 'income' AND substr(t.date, 1, 7) = ?
              ), 0) as month_income,
              (
                SELECT COUNT(*) FROM transactions t
                WHERE t.member_id = u.id AND t.type = 'expense' AND substr(t.date, 1, 7) = ?
              ) as tx_count
       FROM users u
       ORDER BY u.id ASC`
    )
    .all(month, month, month);

  for (const m of members) {
    m.top_categories = db
      .prepare(
        `SELECT c.name, c.color, SUM(t.amount) as total
         FROM transactions t
         JOIN categories c ON t.category_id = c.id
         WHERE t.member_id = ? AND t.type = 'expense' AND substr(t.date, 1, 7) = ?
         GROUP BY c.id
         ORDER BY total DESC
         LIMIT 3`
      )
      .all(m.id, month);
  }
  res.json({ month, members });
});

app.post('/api/family', authMiddleware, (req, res) => {
  const { name, email, password = 'homefin123', relation = "Oila a'zosi", role = 'member', avatar_color = '#06b6d4' } = req.body || {};
  if (!name || !email) {
    return res.status(400).json({ error: "Ism va email majburiy" });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (exists) return res.status(409).json({ error: "Bu email band" });
  const hash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare('INSERT INTO users (name, email, password_hash, role, relation, avatar_color) VALUES (?, ?, ?, ?, ?, ?)')
    .run(String(name).trim(), normalizedEmail, hash, role === 'admin' ? 'admin' : 'member', relation, avatar_color);
  res.status(201).json(db.prepare('SELECT id, name, email, role, relation, avatar_color FROM users WHERE id = ?').get(info.lastInsertRowid));
});

app.delete('/api/family/:id', authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) {
    return res.status(400).json({ error: "O'zingizni o'chira olmaysiz" });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ success: true });
});

// ==================== REMINDERS ====================
app.get('/api/reminders', authMiddleware, (_req, res) => {
  const items = db
    .prepare(
      `SELECT r.*, c.name as category_name, c.color as category_color
       FROM reminders r
       LEFT JOIN categories c ON r.category_id = c.id
       ORDER BY r.is_paid ASC, r.due_date ASC`
    )
    .all();
  res.json(items);
});

app.post('/api/reminders', authMiddleware, (req, res) => {
  const { title, amount = 0, category_id, due_date, is_recurring = true, note = '' } = req.body || {};
  if (!title || !due_date) return res.status(400).json({ error: "Sarlavha va sanani kiriting" });
  const info = db
    .prepare('INSERT INTO reminders (title, amount, category_id, due_date, is_recurring, note) VALUES (?, ?, ?, ?, ?, ?)')
    .run(String(title).trim(), Number(amount) || 0, category_id ? Number(category_id) : null, due_date, is_recurring ? 1 : 0, note);
  res.status(201).json(db.prepare('SELECT * FROM reminders WHERE id = ?').get(info.lastInsertRowid));
});

app.patch('/api/reminders/:id/toggle', authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM reminders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Eslatma topilmadi' });
  db.prepare('UPDATE reminders SET is_paid = ? WHERE id = ?').run(existing.is_paid ? 0 : 1, id);
  res.json({ success: true, is_paid: !existing.is_paid });
});

app.delete('/api/reminders/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM reminders WHERE id = ?').run(Number(req.params.id));
  res.json({ success: true });
});

// ==================== REPORTS ====================
app.get('/api/reports/monthly', authMiddleware, (req, res) => {
  const month = req.query.month || getMonthStr();
  const [y, m] = month.split('-').map(Number);
  const prevMonthDate = new Date(y, m - 2, 1);
  const prevMonth = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;

  const totalExpense = db
    .prepare("SELECT COALESCE(SUM(amount), 0) as t FROM transactions WHERE type = 'expense' AND substr(date, 1, 7) = ?")
    .get(month).t;
  const totalIncome = db
    .prepare("SELECT COALESCE(SUM(amount), 0) as t FROM transactions WHERE type = 'income' AND substr(date, 1, 7) = ?")
    .get(month).t;
  const prevExpense = db
    .prepare("SELECT COALESCE(SUM(amount), 0) as t FROM transactions WHERE type = 'expense' AND substr(date, 1, 7) = ?")
    .get(prevMonth).t;

  const daysInMonth = new Date(y, m, 0).getDate();
  const currentDay = month === getMonthStr() ? Math.max(1, new Date().getDate()) : daysInMonth;
  const avgDaily = Math.round(totalExpense / currentDay);

  const topCategories = db
    .prepare(
      `SELECT c.id, c.name, c.color, SUM(t.amount) as total, COUNT(*) as count
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.type = 'expense' AND substr(t.date, 1, 7) = ?
       GROUP BY c.id
       ORDER BY total DESC
       LIMIT 5`
    )
    .all(month)
    .map((c) => {
      const prev = db
        .prepare("SELECT COALESCE(SUM(amount), 0) as t FROM transactions WHERE type = 'expense' AND category_id = ? AND substr(date, 1, 7) = ?")
        .get(c.id, prevMonth).t;
      const changePct = prev > 0 ? Number((((c.total - prev) / prev) * 100).toFixed(1)) : 0;
      return { ...c, prevTotal: prev, changePct };
    });

  const topPurchases = db
    .prepare(
      `SELECT t.*, c.name as category_name, c.color as category_color, u.name as member_name
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       LEFT JOIN users u ON t.member_id = u.id
       WHERE t.type = 'expense' AND substr(t.date, 1, 7) = ?
       ORDER BY t.amount DESC
       LIMIT 8`
    )
    .all(month);

  const monthlyTrend = [];
  const monthNames = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    const ms = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const exp = db.prepare("SELECT COALESCE(SUM(amount), 0) as t FROM transactions WHERE type = 'expense' AND substr(date, 1, 7) = ?").get(ms).t;
    const inc = db.prepare("SELECT COALESCE(SUM(amount), 0) as t FROM transactions WHERE type = 'income' AND substr(date, 1, 7) = ?").get(ms).t;
    monthlyTrend.push({ month: monthNames[d.getMonth()], key: ms, expense: exp, income: inc });
  }

  // Real data-based Uzbek summary lines
  const summary = [];
  summary.push(`Bu oyda oilangiz jami ${fmtUZS(totalExpense)} xarajat qildi.`);
  if (topCategories.length > 0) {
    summary.push(`Eng ko'p pul "${topCategories[0].name}" kategoriyasiga sarflandi (${fmtUZS(topCategories[0].total)}).`);
  }
  const biggestChange = topCategories.find((c) => Math.abs(c.changePct) >= 5 && c.prevTotal > 0);
  if (biggestChange) {
    summary.push(
      biggestChange.changePct > 0
        ? `O'tgan oyga nisbatan "${biggestChange.name}" xarajatlari ${biggestChange.changePct}% ga oshdi.`
        : `O'tgan oyga nisbatan "${biggestChange.name}" xarajatlari ${Math.abs(biggestChange.changePct)}% ga kamaydi.`
    );
  }
  summary.push(`Jamg'arma (daromad - xarajat): ${fmtUZS(totalIncome - totalExpense)}.`);

  res.json({
    month,
    prevMonth,
    totalExpense,
    totalIncome,
    prevExpense,
    netSavings: totalIncome - totalExpense,
    avgDaily,
    topCategories,
    topPurchases,
    monthlyTrend,
    summary,
  });
});

app.get('/api/reports/export/excel', authMiddleware, (req, res) => {
  const month = req.query.month || getMonthStr();
  const rows = db
    .prepare(
      `SELECT t.date as "Sana",
              CASE WHEN t.type = 'expense' THEN 'Xarajat' ELSE 'Daromad' END as "Turi",
              t.title as "Nomi",
              COALESCE(c.name, 'Boshqa') as "Kategoriya",
              t.amount as "Summa (UZS)",
              COALESCE(u.name, '') as "Oila azosi",
              t.merchant as "Joy",
              t.payment_method as "Tolov turi",
              t.note as "Izoh"
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       LEFT JOIN users u ON t.member_id = u.id
       WHERE substr(t.date, 1, 7) = ?
       ORDER BY t.date DESC`
    )
    .all(month);

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Xabar: "Ma'lumot topilmadi" }]);
  XLSX.utils.book_append_sheet(wb, ws, 'HOMEFIN Hisobot');
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="HOMEFIN-${month}.xlsx"`);
  res.send(buffer);
});

// ==================== SMART INSIGHTS ====================
app.post('/api/insights/ask', authMiddleware, (req, res) => {
  const q = String(req.body?.question || '').toLowerCase();
  const thisMonth = getMonthStr();
  const prevMonth = getMonthStr(new Date(), -1);
  const dayOfMonth = Math.max(1, new Date().getDate());

  const thisExp = db.prepare("SELECT COALESCE(SUM(amount), 0) as t FROM transactions WHERE type = 'expense' AND substr(date, 1, 7) = ?").get(thisMonth).t;
  const prevExp = db.prepare("SELECT COALESCE(SUM(amount), 0) as t FROM transactions WHERE type = 'expense' AND substr(date, 1, 7) = ?").get(prevMonth).t;
  const thisInc = db.prepare("SELECT COALESCE(SUM(amount), 0) as t FROM transactions WHERE type = 'income' AND substr(date, 1, 7) = ?").get(thisMonth).t;

  const topCats = db
    .prepare(
      `SELECT c.name, SUM(t.amount) as total
       FROM transactions t JOIN categories c ON t.category_id = c.id
       WHERE t.type = 'expense' AND substr(t.date, 1, 7) = ?
       GROUP BY c.id ORDER BY total DESC LIMIT 3`
    )
    .all(thisMonth);

  const topItems = db
    .prepare(
      `SELECT title, SUM(amount) as total, COUNT(*) as cnt
       FROM transactions WHERE type = 'expense' AND substr(date, 1, 7) = ?
       GROUP BY title ORDER BY total DESC LIMIT 3`
    )
    .all(thisMonth);

  let answer = '';
  if (q.includes('oziq-ovqat') || q.includes('3 oy')) {
    const threeMonthsAgo = getMonthStr(new Date(), -2);
    const foodRow = db
      .prepare(
        `SELECT COALESCE(SUM(t.amount), 0) as total
         FROM transactions t JOIN categories c ON t.category_id = c.id
         WHERE t.type = 'expense' AND c.name LIKE '%Oziq%' AND substr(t.date, 1, 7) >= ?`
      )
      .get(threeMonthsAgo);
    answer = `Oxirgi 3 oyda (shu jumladan joriy oy) oziq-ovqat uchun jami ${fmtUZS(foodRow.total)} sarflangan.`;
  } else if (q.includes('kunlik') || q.includes("o'rtacha")) {
    answer = `Joriy oyda oilangizning o'rtacha kunlik xarajati ${fmtUZS(thisExp / dayOfMonth)} ni tashkil qilmoqda.`;
  } else if (q.includes('oshdi') || q.includes("o'tgan oy")) {
    const diff = thisExp - prevExp;
    const pct = prevExp > 0 ? ((diff / prevExp) * 100).toFixed(1) : '0';
    answer =
      diff > 0
        ? `O'tgan oyga (${fmtUZS(prevExp)}) nisbatan xarajatlar ${fmtUZS(diff)} (${pct}%) ga oshdi.`
        : `O'tgan oyga (${fmtUZS(prevExp)}) nisbatan xarajatlar ${fmtUZS(Math.abs(diff))} (${Math.abs(Number(pct))}%) ga kamaydi. Ajoyib natija!`;
  } else if (q.includes('eng ko') || q.includes('nimaga')) {
    answer =
      topCats.length > 0
        ? `Bu oyda eng ko'p pul "${topCats[0].name}" (${fmtUZS(topCats[0].total)}) kategoriyasiga ketdi. Keyingi o'rinlarda: ${topCats
            .slice(1)
            .map((c) => `${c.name} (${fmtUZS(c.total)})`)
            .join(', ')}.`
        : "Hozircha xarajatlar mavjud emas.";
  } else if (q.includes('kamaytir')) {
    const nonEssential = db
      .prepare(
        `SELECT c.name, SUM(t.amount) as total
         FROM transactions t JOIN categories c ON t.category_id = c.id
         WHERE t.type = 'expense' AND substr(t.date, 1, 7) = ?
         AND c.name IN ('Restoran va kafelar', 'Ko''ngilochar xarajatlar', 'Kiyim-kechak')
         GROUP BY c.id ORDER BY total DESC`
      )
      .all(thisMonth);
    if (nonEssential.length > 0) {
      answer = `Tejash uchun eng qulay yo'nalishlar: ${nonEssential
        .map((c) => `${c.name} (${fmtUZS(c.total)})`)
        .join(', ')}. Shu toifalarni 20% ga qisqartirish orqali ${fmtUZS(
        nonEssential.reduce((s, c) => s + c.total, 0) * 0.2
      )} tejashingiz mumkin.`;
    } else {
      answer = "Hozircha nozaruriy kategoriyalarda katta xarajatlar aniqlanmadi.";
    }
  } else if (q.includes('mahsulot')) {
    answer =
      topItems.length > 0
        ? `Bu oyda eng ko'p pul sarflangan xaridlar: ${topItems.map((i) => `${i.title} (${fmtUZS(i.total)})`).join(', ')}.`
        : "Hozircha xaridlar mavjud emas.";
  } else {
    answer = `Bu oyda jami xarajat: ${fmtUZS(thisExp)}, daromad: ${fmtUZS(thisInc)}, qoldiq: ${fmtUZS(thisInc - thisExp)}. Eng katta kategoriya: ${topCats[0]?.name || '—'}.`;
  }

  res.json({ question: req.body?.question, answer, source: 'database' });
});

app.get('/api/insights/calendar', authMiddleware, (req, res) => {
  const month = req.query.month || getMonthStr();
  const rows = db
    .prepare(
      `SELECT date,
              SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense,
              SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
              COUNT(*) as count
       FROM transactions
       WHERE substr(date, 1, 7) = ?
       GROUP BY date
       ORDER BY date ASC`
    )
    .all(month);
  res.json({ month, days: rows });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`HOMEFIN API server running on http://0.0.0.0:${PORT}`);
});
