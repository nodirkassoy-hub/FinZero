import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Layout } from './components/Layout';
import { TransactionModal } from './components/TransactionModal';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { BudgetPage } from './pages/BudgetPage';
import { StatsPage } from './pages/StatsPage';
import { FamilyPage } from './pages/FamilyPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { apiFetch } from './api';
import { Category, FamilyMember, PageId, Transaction } from './types';

function MainApp() {
  const { user, loading } = useAuth();
  const [page, setPage] = useState<PageId>('dashboard');
  const [historyCategoryFilter, setHistoryCategoryFilter] = useState<number | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [alertCount, setAlertCount] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'expense' | 'income'>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const refreshAll = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!user) return;
    apiFetch<Category[]>('/api/categories').then(setCategories).catch(() => {});
    apiFetch<{ members: FamilyMember[] }>('/api/family')
      .then((res) => setMembers(res.members || []))
      .catch(() => {});
    apiFetch<{ budgetWarnings: any[] }>('/api/dashboard?range=30d')
      .then((res) => setAlertCount(res.budgetWarnings?.length || 0))
      .catch(() => {});
  }, [user, refreshKey]);

  const handleNavigate = (nextPage: PageId, filterCategoryId?: number) => {
    setPage(nextPage);
    if (nextPage === 'history') {
      setHistoryCategoryFilter(filterCategoryId ?? null);
    }
  };

  const openAddModal = (type: 'expense' | 'income' = 'expense') => {
    setEditingTx(null);
    setModalType(type);
    setModalOpen(true);
  };

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setModalType(tx.type);
    setModalOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="h-10 w-10 rounded-full border-4 border-violet-500/30 border-t-cyan-400 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <Layout
      activePage={page}
      onNavigate={(p) => handleNavigate(p)}
      onAddExpense={() => openAddModal('expense')}
      alertCount={alertCount}
    >
      {page === 'dashboard' && (
        <DashboardPage
          refreshKey={refreshKey}
          onNavigate={handleNavigate}
          onEditTx={openEditModal}
        />
      )}
      {page === 'expenses' && (
        <HistoryPage
          categories={categories}
          typeFilter="expense"
          title="Xarajatlar"
          refreshKey={refreshKey}
          onEdit={openEditModal}
          onDeleted={refreshAll}
        />
      )}
      {page === 'income' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => openAddModal('income')} className="btn-primary">
              + Daromad qo'shish
            </button>
          </div>
          <HistoryPage
            categories={categories}
            typeFilter="income"
            title="Daromadlar"
            refreshKey={refreshKey}
            onEdit={openEditModal}
            onDeleted={refreshAll}
          />
        </div>
      )}
      {page === 'history' && (
        <HistoryPage
          categories={categories}
          initialCategoryFilter={historyCategoryFilter}
          typeFilter="all"
          title="Xarajatlar tarixi"
          refreshKey={refreshKey}
          onEdit={openEditModal}
          onDeleted={refreshAll}
        />
      )}
      {page === 'categories' && (
        <CategoriesPage
          categories={categories}
          onRefresh={refreshAll}
          onOpenCategoryHistory={(catId) => handleNavigate('history', catId)}
        />
      )}
      {page === 'budget' && <BudgetPage refreshKey={refreshKey} onUpdated={refreshAll} />}
      {page === 'stats' && <StatsPage refreshKey={refreshKey} />}
      {page === 'family' && <FamilyPage members={members} onRefresh={refreshAll} />}
      {page === 'reports' && <ReportsPage refreshKey={refreshKey} />}
      {page === 'settings' && <SettingsPage />}

      <TransactionModal
        open={modalOpen}
        initialType={modalType}
        editing={editingTx}
        categories={categories}
        members={members}
        onClose={() => setModalOpen(false)}
        onSaved={refreshAll}
      />
    </Layout>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </ThemeProvider>
  );
}
