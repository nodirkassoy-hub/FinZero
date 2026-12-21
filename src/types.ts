export type PageId =
  | 'dashboard'
  | 'expenses'
  | 'income'
  | 'history'
  | 'categories'
  | 'budget'
  | 'stats'
  | 'family'
  | 'reports'
  | 'settings';

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'member';
  relation: string;
  avatar_color: string;
}

export interface Category {
  id: number;
  name: string;
  type: 'expense' | 'income';
  icon: string;
  color: string;
  is_default: number;
  month_total?: number;
  tx_count?: number;
}

export interface Transaction {
  id: number;
  type: 'expense' | 'income';
  title: string;
  amount: number;
  category_id: number | null;
  category_name?: string;
  category_color?: string;
  category_icon?: string;
  date: string;
  member_id: number | null;
  member_name?: string;
  member_color?: string;
  merchant: string;
  payment_method: 'naqd' | 'karta' | 'otkazma';
  note: string;
  receipt_url: string;
  is_recurring: number;
}

export interface BudgetItem {
  category_id: number;
  category_name: string;
  category_color: string;
  category_icon: string;
  budget_id: number;
  limit_amount: number;
  spent: number;
  month: string;
  percent: number;
  remaining: number;
}

export interface Reminder {
  id: number;
  title: string;
  amount: number;
  category_id: number | null;
  category_name?: string;
  category_color?: string;
  due_date: string;
  is_recurring: number;
  is_paid: number;
  note: string;
}

export interface FamilyMember extends User {
  month_expense: number;
  month_income: number;
  tx_count: number;
  top_categories: { name: string; color: string; total: number }[];
}
