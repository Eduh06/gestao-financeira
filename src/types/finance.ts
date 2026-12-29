export type TransactionType = 'income' | 'expense' | 'goal_contribution';
export type TransactionStatus = 'pending' | 'paid';
export type GoalStatus = 'active' | 'completed';
export type AssetClass = 'fixed_income' | 'stock' | 'fii';
export type DividendStatus = 'announced' | 'paid';
export type TabId = 'home' | 'goals' | 'investments' | 'simulator' | 'annual';

export interface User {
  id: string;
  email: string;
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  description: string;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  status: TransactionStatus;
  recurring_rule_id: string | null;
}

export interface RecurringRule {
  id: string;
  user_id: string;
  type: Exclude<TransactionType, 'goal_contribution'>;
  description: string;
  amount: number;
  category: string;
  day_of_month: number; // 1..31
  active: boolean;
}

export interface Goal {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  target_amount: number;
  current_amount: number;
  monthly_contribution: number;
  target_date: string | null; // YYYY-MM-DD
  status: GoalStatus;
}

export interface Investment {
  id: string;
  user_id: string;
  ticker: string;
  asset_class: AssetClass;
  quantity: number;
  average_price: number;
  cdi_percentage: number | null;
  is_tax_exempt: boolean;
  updated_at: string;
}

export interface Dividend {
  id: string;
  user_id: string;
  ticker: string;
  amount_per_share: number;
  total_amount: number;
  com_date: string; // YYYY-MM-DD
  payment_date: string; // YYYY-MM-DD
  status: DividendStatus;
}

export interface MarketRate {
  key: 'cdi_annual';
  value: number;
  updated_at: string;
}

export interface CategoryOption {
  id: string;
  label: string;
  icon: string;
  type: 'income' | 'expense';
}

export interface FinanceDatabase {
  user: User;
  transactions: Transaction[];
  recurring_rules: RecurringRule[];
  goals: Goal[];
  investments: Investment[];
  dividends: Dividend[];
  market_rates: Record<string, MarketRate>;
  generated_months: string[]; // YYYY-MM already populated by recurring rules
}

export interface B3PreviewRow {
  id: string;
  ticker: string;
  asset_class: AssetClass;
  quantity: number;
  average_price: number;
  include: boolean;
  raw_name?: string;
}
