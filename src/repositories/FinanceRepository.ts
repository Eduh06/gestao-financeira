import {
  Dividend,
  FinanceDatabase,
  Goal,
  Investment,
  MarketRate,
  RecurringRule,
  Transaction,
} from '../types/finance';

export interface FinanceRepository {
  loadAll(): FinanceDatabase;
  saveAll(db: FinanceDatabase): void;
  resetDemoData(): FinanceDatabase;

  // Recurring & Transactions
  ensureMonthGenerated(monthKey: string): FinanceDatabase;
  addTransaction(
    tx: Omit<Transaction, 'id' | 'user_id'>,
    repeatMonthly?: boolean,
    dayOfMonth?: number
  ): FinanceDatabase;
  updateTransaction(id: string, patch: Partial<Transaction>): FinanceDatabase;
  toggleTransactionStatus(id: string): FinanceDatabase;
  deleteTransaction(id: string): FinanceDatabase;
  toggleRecurringRule(id: string): FinanceDatabase;
  deleteRecurringRule(id: string): FinanceDatabase;

  // Goals
  addGoal(goal: Omit<Goal, 'id' | 'user_id' | 'status'>): FinanceDatabase;
  updateGoal(id: string, patch: Partial<Goal>): FinanceDatabase;
  contributeToGoal(
    goalId: string,
    amount: number,
    registerAsExpense: boolean,
    date: string
  ): FinanceDatabase;
  deleteGoal(id: string): FinanceDatabase;

  // Investments
  upsertInvestments(
    items: Array<Omit<Investment, 'id' | 'user_id' | 'updated_at'>>
  ): FinanceDatabase;
  deleteInvestment(id: string): FinanceDatabase;

  // Dividends
  upsertDividends(
    items: Array<Omit<Dividend, 'id' | 'user_id'>>
  ): FinanceDatabase;
  toggleDividendStatus(id: string): FinanceDatabase;

  // Market Rates
  setMarketRate(rate: MarketRate): FinanceDatabase;

  // Optional raw helpers for typing
  _types?: RecurringRule;
}
