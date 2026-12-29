import { createSeedDatabase } from '../db/seed';
import {
  Dividend,
  FinanceDatabase,
  Goal,
  Investment,
  MarketRate,
  Transaction,
} from '../types/finance';
import { clampDayInMonth, generateId } from '../utils/format';
import { FinanceRepository } from './FinanceRepository';

const STORAGE_KEY = 'meubolso_db_v1';

export class LocalFinanceRepository implements FinanceRepository {
  loadAll(): FinanceDatabase {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FinanceDatabase;
        if (parsed && Array.isArray(parsed.transactions) && Array.isArray(parsed.goals)) {
          return parsed;
        }
      }
    } catch {
      // Fallback para seed em caso de JSON corrompido ou storage indisponível
    }
    const seed = createSeedDatabase();
    this.saveAll(seed);
    return seed;
  }

  saveAll(db: FinanceDatabase): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignora quota errors silenciosamente no MVP
    }
  }

  resetDemoData(): FinanceDatabase {
    const seed = createSeedDatabase();
    this.saveAll(seed);
    return seed;
  }

  ensureMonthGenerated(monthKey: string): FinanceDatabase {
    const db = this.loadAll();
    if (db.generated_months.includes(monthKey)) {
      return db;
    }

    const activeRules = db.recurring_rules.filter((r) => r.active);
    const newTransactions: Transaction[] = [];

    for (const rule of activeRules) {
      const alreadyExists = db.transactions.some(
        (t) => t.recurring_rule_id === rule.id && t.date.startsWith(monthKey)
      );
      if (!alreadyExists) {
        newTransactions.push({
          id: generateId('tx'),
          user_id: db.user.id,
          type: rule.type,
          description: rule.description,
          amount: rule.amount,
          category: rule.category,
          date: clampDayInMonth(monthKey, rule.day_of_month),
          status: 'pending',
          recurring_rule_id: rule.id,
        });
      }
    }

    const updated: FinanceDatabase = {
      ...db,
      transactions: [...db.transactions, ...newTransactions],
      generated_months: [...db.generated_months, monthKey],
    };
    this.saveAll(updated);
    return updated;
  }

  addTransaction(
    tx: Omit<Transaction, 'id' | 'user_id'>,
    repeatMonthly = false,
    dayOfMonth?: number
  ): FinanceDatabase {
    const db = this.loadAll();
    let recurringRuleId: string | null = null;
    const recurringRules = [...db.recurring_rules];

    if (repeatMonthly && (tx.type === 'income' || tx.type === 'expense')) {
      const fallbackDay = Number(tx.date.split('-')[2]) || 1;
      const safeDay = Math.max(1, Math.min(31, dayOfMonth || fallbackDay));
      recurringRuleId = generateId('rec');
      recurringRules.push({
        id: recurringRuleId,
        user_id: db.user.id,
        type: tx.type,
        description: tx.description,
        amount: tx.amount,
        category: tx.category,
        day_of_month: safeDay,
        active: true,
      });
    }

    const newTx: Transaction = {
      ...tx,
      id: generateId('tx'),
      user_id: db.user.id,
      recurring_rule_id: recurringRuleId,
    };

    const updated: FinanceDatabase = {
      ...db,
      recurring_rules: recurringRules,
      transactions: [newTx, ...db.transactions],
    };
    this.saveAll(updated);
    return updated;
  }

  updateTransaction(id: string, patch: Partial<Transaction>): FinanceDatabase {
    const db = this.loadAll();
    const updated: FinanceDatabase = {
      ...db,
      transactions: db.transactions.map((t) =>
        t.id === id ? { ...t, ...patch } : t
      ),
    };
    this.saveAll(updated);
    return updated;
  }

  toggleTransactionStatus(id: string): FinanceDatabase {
    const db = this.loadAll();
    const updated: FinanceDatabase = {
      ...db,
      transactions: db.transactions.map((t) =>
        t.id === id
          ? { ...t, status: t.status === 'paid' ? 'pending' : 'paid' }
          : t
      ),
    };
    this.saveAll(updated);
    return updated;
  }

  deleteTransaction(id: string): FinanceDatabase {
    const db = this.loadAll();
    const updated: FinanceDatabase = {
      ...db,
      transactions: db.transactions.filter((t) => t.id !== id),
    };
    this.saveAll(updated);
    return updated;
  }

  toggleRecurringRule(id: string): FinanceDatabase {
    const db = this.loadAll();
    const updated: FinanceDatabase = {
      ...db,
      recurring_rules: db.recurring_rules.map((r) =>
        r.id === id ? { ...r, active: !r.active } : r
      ),
    };
    this.saveAll(updated);
    return updated;
  }

  deleteRecurringRule(id: string): FinanceDatabase {
    const db = this.loadAll();
    const updated: FinanceDatabase = {
      ...db,
      recurring_rules: db.recurring_rules.filter((r) => r.id !== id),
    };
    this.saveAll(updated);
    return updated;
  }

  addGoal(goal: Omit<Goal, 'id' | 'user_id' | 'status'>): FinanceDatabase {
    const db = this.loadAll();
    const status = goal.current_amount >= goal.target_amount ? 'completed' : 'active';
    const newGoal: Goal = {
      ...goal,
      id: generateId('goal'),
      user_id: db.user.id,
      status,
    };
    const updated: FinanceDatabase = {
      ...db,
      goals: [newGoal, ...db.goals],
    };
    this.saveAll(updated);
    return updated;
  }

  updateGoal(id: string, patch: Partial<Goal>): FinanceDatabase {
    const db = this.loadAll();
    const updated: FinanceDatabase = {
      ...db,
      goals: db.goals.map((g) => {
        if (g.id !== id) return g;
        const merged = { ...g, ...patch };
        merged.status =
          merged.current_amount >= merged.target_amount ? 'completed' : 'active';
        return merged;
      }),
    };
    this.saveAll(updated);
    return updated;
  }

  contributeToGoal(
    goalId: string,
    amount: number,
    registerAsExpense: boolean,
    date: string
  ): FinanceDatabase {
    const db = this.loadAll();
    const targetGoal = db.goals.find((g) => g.id === goalId);
    if (!targetGoal || amount <= 0) return db;

    const goals = db.goals.map((g) => {
      if (g.id !== goalId) return g;
      const newAmount = Number((g.current_amount + amount).toFixed(2));
      return {
        ...g,
        current_amount: newAmount,
        status: newAmount >= g.target_amount ? ('completed' as const) : ('active' as const),
      };
    });

    const transactions = [...db.transactions];
    if (registerAsExpense) {
      transactions.unshift({
        id: generateId('tx'),
        user_id: db.user.id,
        type: 'goal_contribution',
        description: `Aporte: ${targetGoal.name}`,
        amount,
        category: 'metas',
        date,
        status: 'paid',
        recurring_rule_id: null,
      });
    }

    const updated: FinanceDatabase = {
      ...db,
      goals,
      transactions,
    };
    this.saveAll(updated);
    return updated;
  }

  deleteGoal(id: string): FinanceDatabase {
    const db = this.loadAll();
    const updated: FinanceDatabase = {
      ...db,
      goals: db.goals.filter((g) => g.id !== id),
    };
    this.saveAll(updated);
    return updated;
  }

  upsertInvestments(
    items: Array<Omit<Investment, 'id' | 'user_id' | 'updated_at'>>
  ): FinanceDatabase {
    const db = this.loadAll();
    const nowIso = new Date().toISOString();
    const map = new Map<string, Investment>();
    for (const inv of db.investments) {
      map.set(inv.ticker.trim().toUpperCase(), inv);
    }

    for (const item of items) {
      const normalizedTicker = item.ticker.trim().toUpperCase();
      if (!normalizedTicker) continue;
      const existing = map.get(normalizedTicker);
      if (existing) {
        map.set(normalizedTicker, {
          ...existing,
          ...item,
          ticker: item.asset_class === 'fixed_income' ? item.ticker.trim() : normalizedTicker,
          updated_at: nowIso,
        });
      } else {
        map.set(normalizedTicker, {
          ...item,
          id: generateId('inv'),
          user_id: db.user.id,
          ticker: item.asset_class === 'fixed_income' ? item.ticker.trim() : normalizedTicker,
          updated_at: nowIso,
        });
      }
    }

    const updated: FinanceDatabase = {
      ...db,
      investments: Array.from(map.values()),
    };
    this.saveAll(updated);
    return updated;
  }

  deleteInvestment(id: string): FinanceDatabase {
    const db = this.loadAll();
    const updated: FinanceDatabase = {
      ...db,
      investments: db.investments.filter((i) => i.id !== id),
    };
    this.saveAll(updated);
    return updated;
  }

  upsertDividends(items: Array<Omit<Dividend, 'id' | 'user_id'>>): FinanceDatabase {
    const db = this.loadAll();
    const map = new Map<string, Dividend>();
    for (const d of db.dividends) {
      map.set(`${d.ticker.toUpperCase()}|${d.com_date}|${d.payment_date}`, d);
    }

    for (const item of items) {
      const ticker = item.ticker.trim().toUpperCase();
      const key = `${ticker}|${item.com_date}|${item.payment_date}`;
      const existing = map.get(key);
      if (existing) {
        map.set(key, { ...existing, ...item, ticker });
      } else {
        map.set(key, {
          ...item,
          id: generateId('div'),
          user_id: db.user.id,
          ticker,
        });
      }
    }

    const updated: FinanceDatabase = {
      ...db,
      dividends: Array.from(map.values()).sort((a, b) =>
        b.payment_date.localeCompare(a.payment_date)
      ),
    };
    this.saveAll(updated);
    return updated;
  }

  toggleDividendStatus(id: string): FinanceDatabase {
    const db = this.loadAll();
    const updated: FinanceDatabase = {
      ...db,
      dividends: db.dividends.map((d) =>
        d.id === id ? { ...d, status: d.status === 'paid' ? 'announced' : 'paid' } : d
      ),
    };
    this.saveAll(updated);
    return updated;
  }

  setMarketRate(rate: MarketRate): FinanceDatabase {
    const db = this.loadAll();
    const updated: FinanceDatabase = {
      ...db,
      market_rates: {
        ...db.market_rates,
        [rate.key]: rate,
      },
    };
    this.saveAll(updated);
    return updated;
  }
}

export const financeRepository: FinanceRepository = new LocalFinanceRepository();
