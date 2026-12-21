import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, 'homefin.sqlite');

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      relation TEXT NOT NULL DEFAULT 'Oila azosi',
      avatar_color TEXT NOT NULL DEFAULT '#6366f1',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL DEFAULT 'expense',
      icon TEXT NOT NULL DEFAULT 'ShoppingBag',
      color TEXT NOT NULL DEFAULT '#8b5cf6',
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('expense', 'income')),
      title TEXT NOT NULL,
      amount REAL NOT NULL CHECK(amount > 0),
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      date TEXT NOT NULL,
      member_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      merchant TEXT DEFAULT '',
      payment_method TEXT NOT NULL DEFAULT 'karta' CHECK(payment_method IN ('naqd', 'karta', 'otkazma')),
      note TEXT DEFAULT '',
      receipt_url TEXT DEFAULT '',
      is_recurring INTEGER NOT NULL DEFAULT 0,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
      month TEXT NOT NULL,
      limit_amount REAL NOT NULL CHECK(limit_amount >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(category_id, month)
    );

    CREATE TABLE IF NOT EXISTS reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      due_date TEXT NOT NULL,
      is_recurring INTEGER NOT NULL DEFAULT 1,
      is_paid INTEGER NOT NULL DEFAULT 0,
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  if (userCount === 0) {
    seedDatabase();
  }
}

function formatDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return formatDate(d);
}

function monthsAgoDay(monthsBack, day) {
  const d = new Date();
  const targetMonth = d.getMonth() - monthsBack;
  const target = new Date(d.getFullYear(), targetMonth, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, maxDay));
  return formatDate(target);
}

function currentMonthStr(offset = 0) {
  const d = new Date();
  const target = new Date(d.getFullYear(), d.getMonth() + offset, 1);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`;
}

function seedDatabase() {
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, relation, avatar_color)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const demoHash = bcrypt.hashSync('homefin123', 10);
  const sardor = insertUser.run('Sardor Karimov', 'sardor@homefin.uz', demoHash, 'admin', 'Ota (Admin)', '#8b5cf6').lastInsertRowid;
  const malika = insertUser.run('Malika Karimova', 'malika@homefin.uz', demoHash, 'admin', 'Ona', '#06b6d4').lastInsertRowid;
  const timur = insertUser.run('Timur Karimov', 'timur@homefin.uz', demoHash, 'member', "O'g'il", '#3b82f6').lastInsertRowid;
  const madina = insertUser.run('Madina Karimova', 'madina@homefin.uz', demoHash, 'member', 'Qiz', '#ec4899').lastInsertRowid;

  const insertCat = db.prepare(`
    INSERT INTO categories (name, type, icon, color, is_default)
    VALUES (?, ?, ?, ?, 1)
  `);

  const expenseCategories = [
    ['Oziq-ovqat', 'ShoppingBasket', '#10b981'],
    ["Kommunal to'lovlar", 'Zap', '#f59e0b'],
    ['Transport', 'Car', '#3b82f6'],
    ['Kiyim-kechak', 'Shirt', '#ec4899'],
    ["Sog'liqni saqlash", 'HeartPulse', '#ef4444'],
    ["Ta'lim", 'GraduationCap', '#8b5cf6'],
    ["Uy-ro'zg'or buyumlari", 'Home', '#14b8a6'],
    ['Restoran va kafelar', 'Utensils', '#f97316'],
    ['Internet va aloqa', 'Wifi', '#06b6d4'],
    ["Ko'ngilochar xarajatlar", 'Gamepad2', '#a855f7'],
    ['Boshqa', 'MoreHorizontal', '#64748b'],
  ];

  const catIds = {};
  for (const [name, icon, color] of expenseCategories) {
    catIds[name] = insertCat.run(name, 'expense', icon, color).lastInsertRowid;
  }

  const incomeCategories = [
    ['Oylik maosh', 'Briefcase', '#10b981'],
    ['Biznes / Frilans', 'TrendingUp', '#3b82f6'],
    ['Bonus / Mukofot', 'Award', '#8b5cf6'],
    ["Qo'shimcha daromad", 'Wallet', '#06b6d4'],
  ];

  for (const [name, icon, color] of incomeCategories) {
    catIds[name] = insertCat.run(name, 'income', icon, color).lastInsertRowid;
  }

  const insertTx = db.prepare(`
    INSERT INTO transactions (type, title, amount, category_id, date, member_id, merchant, payment_method, note, is_recurring, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Current month realistic transactions
  const currentMonthTxs = [
    ['income', 'Oylik maosh (Sardor)', 9500000, 'Oylik maosh', monthsAgoDay(0, 5), sardor, 'IT Kompaniya', 'otkazma', 'Asosiy oylik', 1],
    ['income', 'Oylik maosh (Malika)', 5200000, 'Oylik maosh', monthsAgoDay(0, 7), malika, 'Dizayn studiya', 'karta', 'Oylik maosh', 1],
    ['income', 'Frilans loyiha', 2800000, 'Biznes / Frilans', monthsAgoDay(0, 14), sardor, 'Xalqaro mijoz', 'otkazma', 'Veb-sayt buyurtmasi', 0],

    ['expense', 'Haftalik oziq-ovqat xaridi', 685000, 'Oziq-ovqat', daysAgo(0), malika, 'Korzinka', 'karta', "Meva, sabzavot, go'sht", 0],
    ['expense', 'Taksida ishga borish', 45000, 'Transport', daysAgo(0), sardor, 'Yandex Go', 'karta', 'Ertalabki safar', 0],
    ['expense', 'Non va sut mahsulotlari', 62000, 'Oziq-ovqat', daysAgo(1), timur, 'Havas', 'naqd', 'Nonushta uchun', 0],
    ['expense', 'Oilaviy kechki ovqat', 340000, 'Restoran va kafelar', daysAgo(1), sardor, 'Afsona Restoran', 'karta', 'Dam olish kuni', 0],
    ['expense', 'Elektr energiyasi', 285000, "Kommunal to'lovlar", daysAgo(2), sardor, 'HETK (Click)', 'otkazma', 'Oylik elektr', 1],
    ['expense', 'Tabiiy gaz to\'lovi', 195000, "Kommunal to'lovlar", daysAgo(2), sardor, 'Hududgaz', 'otkazma', 'Oylik gaz', 1],
    ['expense', 'Benzin (AI-92)', 320000, 'Transport', daysAgo(3), sardor, 'UNG Petro', 'karta', "To'liq bak", 0],
    ['expense', 'Dorixona xarajati', 145000, "Sog'liqni saqlash", daysAgo(4), malika, 'Dori-Darmon', 'karta', 'Vitaminlar', 0],
    ['expense', 'Uy interneti (Uzonline)', 160000, 'Internet va aloqa', daysAgo(5), sardor, 'Uztelecom', 'otkazma', '100 Mbit/s tarif', 1],
    ['expense', 'Mobil aloqa (4 ta raqam)', 140000, 'Internet va aloqa', daysAgo(5), malika, 'Beeline / Ucell', 'otkazma', 'Oila tariflari', 1],
    ['expense', "Ingliz tili kursi (Timur)", 650000, "Ta'lim", daysAgo(6), malika, 'Inter Nation', 'karta', 'Oylik to\'lov', 1],
    ['expense', "Oziq-ovqat bozori", 820000, 'Oziq-ovqat', daysAgo(6), sardor, 'Chorsu bozori', 'naqd', "Go'sht va quruq mevalar", 0],
    ['expense', 'Qishki kurtka (Madina)', 580000, 'Kiyim-kechak', daysAgo(8), malika, 'LC Waikiki', 'karta', 'Mavsumiy xarid', 0],
    ['expense', 'Kino va popcorn', 180000, "Ko'ngilochar xarajatlar", daysAgo(9), timur, 'Magic City Cinema', 'karta', 'Oilaviy dam olish', 0],
    ['expense', 'Yuvish vositalari va tozalik', 235000, "Uy-ro'zg'or buyumlari", daysAgo(10), malika, 'Makro', 'karta', 'Uy uchun kerakli', 0],
    ['expense', 'Sovuq suv va chiqindi', 92000, "Kommunal to'lovlar", daysAgo(11), sardor, 'Payme', 'otkazma', 'Oylik kommunal', 1],
    ['expense', 'Matematika repetitor (Madina)', 480000, "Ta'lim", daysAgo(12), malika, "O'quv markazi", 'naqd', '12 ta dars', 1],
    ['expense', 'Kofe va shirinliklar', 95000, 'Restoran va kafelar', daysAgo(13), madina, 'Safia', 'karta', 'Tug\'ilgan kun uchun', 0],
    ['expense', 'Oylik supermarket xaridi', 740000, 'Oziq-ovqat', daysAgo(14), malika, 'Korzinka', 'karta', 'Asosiy mahsulotlar', 0],
    ['expense', 'Avto yuvish', 70000, 'Transport', daysAgo(15), sardor, 'AutoSpa', 'naqd', 'Tozalash', 0],
    ['expense', "Kichik uy ta'miri", 210000, "Uy-ro'zg'or buyumlari", daysAgo(16), sardor, 'Usta bozor', 'naqd', 'Santexnika qismlari', 0],
    ['expense', "Bolalar o'yinchoqlari", 165000, "Ko'ngilochar xarajatlar", daysAgo(17), malika, 'Erkatoy', 'karta', 'Sovg\'a', 0],
    ['expense', 'Sartaroshxona', 120000, 'Boshqa', daysAgo(18), sardor, 'Barbershop', 'naqd', 'Xizmat', 0],
  ];

  // Previous 3 months summary transactions for rich charts and trends
  const pastMonthsTxs = [
    // 1 month ago
    ['income', 'Oylik maosh (Sardor)', 9500000, 'Oylik maosh', monthsAgoDay(1, 5), sardor, 'IT Kompaniya', 'otkazma', '', 1],
    ['income', 'Oylik maosh (Malika)', 5000000, 'Oylik maosh', monthsAgoDay(1, 7), malika, 'Dizayn studiya', 'karta', '', 1],
    ['expense', 'Oziq-ovqat xaridlari', 2650000, 'Oziq-ovqat', monthsAgoDay(1, 10), malika, 'Korzinka / Bozor', 'karta', 'Oylik jami xarid', 0],
    ['expense', "Kommunal to'lovlar", 540000, "Kommunal to'lovlar", monthsAgoDay(1, 12), sardor, 'Payme', 'otkazma', 'Elektr, gaz, suv', 1],
    ['expense', 'Transport va benzin', 390000, 'Transport', monthsAgoDay(1, 15), sardor, 'UNG Petro', 'karta', '', 0],
    ['expense', 'Kiyim-kechak', 720000, 'Kiyim-kechak', monthsAgoDay(1, 18), malika, 'Terra Pro', 'karta', '', 0],
    ['expense', "Ta'lim kurslari", 1130000, "Ta'lim", monthsAgoDay(1, 6), malika, 'Inter Nation', 'karta', '', 1],
    ['expense', 'Restoran va kafelar', 520000, 'Restoran va kafelar', monthsAgoDay(1, 20), sardor, 'Osh markazi', 'karta', '', 0],
    ['expense', 'Internet va aloqa', 300000, 'Internet va aloqa', monthsAgoDay(1, 5), sardor, 'Uztelecom', 'otkazma', '', 1],
    ['expense', "Sog'liqni saqlash", 240000, "Sog'liqni saqlash", monthsAgoDay(1, 22), malika, 'Dorixona', 'naqd', '', 0],
    ['expense', "Ko'ngilochar", 290000, "Ko'ngilochar xarajatlar", monthsAgoDay(1, 25), timur, 'Park', 'karta', '', 0],

    // 2 months ago
    ['income', 'Oylik maosh (Sardor)', 9000000, 'Oylik maosh', monthsAgoDay(2, 5), sardor, 'IT Kompaniya', 'otkazma', '', 1],
    ['income', 'Oylik maosh (Malika)', 5000000, 'Oylik maosh', monthsAgoDay(2, 7), malika, 'Dizayn studiya', 'karta', '', 1],
    ['income', 'Kuzgi bonus', 1500000, 'Bonus / Mukofot', monthsAgoDay(2, 20), sardor, 'IT Kompaniya', 'otkazma', '', 0],
    ['expense', 'Oziq-ovqat xaridlari', 2480000, 'Oziq-ovqat', monthsAgoDay(2, 11), malika, 'Korzinka', 'karta', '', 0],
    ['expense', "Kommunal to'lovlar", 490000, "Kommunal to'lovlar", monthsAgoDay(2, 12), sardor, 'Click', 'otkazma', '', 1],
    ['expense', 'Transport va benzin', 460000, 'Transport', monthsAgoDay(2, 16), sardor, 'Yandex Go', 'karta', '', 0],
    ['expense', "Ta'lim kurslari", 1130000, "Ta'lim", monthsAgoDay(2, 6), malika, 'Inter Nation', 'karta', '', 1],
    ['expense', "Uy-ro'zg'or buyumlari", 480000, "Uy-ro'zg'or buyumlari", monthsAgoDay(2, 19), malika, 'Makro', 'karta', '', 0],
    ['expense', 'Restoran va kafelar', 410000, 'Restoran va kafelar', monthsAgoDay(2, 23), sardor, 'Besh Qozon', 'naqd', '', 0],
    ['expense', 'Internet va aloqa', 300000, 'Internet va aloqa', monthsAgoDay(2, 5), sardor, 'Uztelecom', 'otkazma', '', 1],

    // 3 months ago
    ['income', 'Oylik maosh (Sardor)', 9000000, 'Oylik maosh', monthsAgoDay(3, 5), sardor, 'IT Kompaniya', 'otkazma', '', 1],
    ['income', 'Oylik maosh (Malika)', 4800000, 'Oylik maosh', monthsAgoDay(3, 7), malika, 'Dizayn studiya', 'karta', '', 1],
    ['expense', 'Oziq-ovqat xaridlari', 2390000, 'Oziq-ovqat', monthsAgoDay(3, 9), malika, 'Chorsu', 'naqd', '', 0],
    ['expense', "Kommunal to'lovlar", 450000, "Kommunal to'lovlar", monthsAgoDay(3, 12), sardor, 'Payme', 'otkazma', '', 1],
    ['expense', 'Transport va benzin', 380000, 'Transport', monthsAgoDay(3, 15), sardor, 'UNG Petro', 'karta', '', 0],
    ['expense', 'Kiyim-kechak', 950000, 'Kiyim-kechak', monthsAgoDay(3, 17), malika, 'Samarqand Darvoza', 'karta', '', 0],
    ['expense', "Ta'lim kurslari", 1100000, "Ta'lim", monthsAgoDay(3, 6), malika, "O'quv markazi", 'karta', '', 1],
    ['expense', 'Internet va aloqa', 290000, 'Internet va aloqa', monthsAgoDay(3, 5), sardor, 'Uztelecom', 'otkazma', '', 1],
  ];

  for (const row of [...currentMonthTxs, ...pastMonthsTxs]) {
    const [type, title, amount, catName, date, memberId, merchant, pm, note, rec] = row;
    insertTx.run(type, title, amount, catIds[catName] || null, date, memberId, merchant, pm, note, rec, sardor);
  }

  // Monthly budgets for current month
  const thisMonth = currentMonthStr(0);
  const insertBudget = db.prepare(`
    INSERT INTO budgets (category_id, month, limit_amount) VALUES (?, ?, ?)
  `);
  const defaultBudgets = [
    ['Oziq-ovqat', 3000000],
    ["Kommunal to'lovlar", 700000],
    ['Transport', 500000],
    ['Kiyim-kechak', 700000],
    ["Sog'liqni saqlash", 400000],
    ["Ta'lim", 1200000],
    ["Uy-ro'zg'or buyumlari", 500000],
    ['Restoran va kafelar', 400000],
    ['Internet va aloqa', 350000],
    ["Ko'ngilochar xarajatlar", 400000],
  ];
  for (const [catName, limit] of defaultBudgets) {
    if (catIds[catName]) {
      insertBudget.run(catIds[catName], thisMonth, limit);
    }
  }

  // Upcoming reminders
  const insertReminder = db.prepare(`
    INSERT INTO reminders (title, amount, category_id, due_date, is_recurring, is_paid, note)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const futureDate = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return formatDate(d);
  };
  insertReminder.run("Elektr energiyasi to'lovi", 300000, catIds["Kommunal to'lovlar"], futureDate(4), 1, 0, 'Har oy 23-sanagacha');
  insertReminder.run('Uy interneti (Uzonline)', 160000, catIds['Internet va aloqa'], futureDate(8), 1, 0, 'Avtomatik eslatma');
  insertReminder.run('Ingliz tili kursi (Timur)', 650000, catIds["Ta'lim"], futureDate(12), 1, 0, 'Inter Nation');
  insertReminder.run('Tabiiy gaz hisoblagichi', 210000, catIds["Kommunal to'lovlar"], futureDate(15), 1, 0, 'Hududgaz');
}
