import { DEFAULT_CDI_ANNUAL } from '../constants/categories';
import { supabase } from '../services/supabaseClient';
import {
  Dividend,
  FinanceDatabase,
  Goal,
  Investment,
  MarketRate,
  RecurringRule,
  Transaction,
} from '../types/finance';
import { clampDayInMonth } from '../utils/format';

function toNumber(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Repositório remoto usando Supabase (PostgreSQL + RLS).
 * Todas as operações filtram automaticamente pelo usuário autenticado via RLS.
 */
export class SupabaseFinanceRepository {
  private get client() {
    if (!supabase) {
      throw new Error('Supabase não está configurado neste ambiente.');
    }
    return supabase;
  }

  async ensureUserProfile(userId: string, email: string): Promise<void> {
    await this.client
      .from('users')
      .upsert({ id: userId, email }, { onConflict: 'id' });
  }

  async loadAll(userId: string, email: string): Promise<FinanceDatabase> {
    await this.ensureUserProfile(userId, email);

    const [txRes, recRes, goalRes, invRes, divRes, genRes, rateRes] = await Promise.all([
      this.client.from('transactions').select('*').order('date', { ascending: false }),
      this.client.from('recurring_rules').select('*').order('day_of_month', { ascending: true }),
      this.client.from('goals').select('*').order('created_at', { ascending: false }),
      this.client.from('investments').select('*').order('ticker', { ascending: true }),
      this.client.from('dividends').select('*').order('payment_date', { ascending: false }),
      this.client.from('generated_months').select('month_key'),
      this.client.from('market_rates').select('*'),
    ]);

    const firstError =
      txRes.error ||
      recRes.error ||
      goalRes.error ||
      invRes.error ||
      divRes.error ||
      genRes.error ||
      rateRes.error;

    if (firstError) {
      throw new Error(`Erro ao carregar dados do Supabase: ${firstError.message}`);
    }

    const marketRates: Record<string, MarketRate> = {};
    for (const row of rateRes.data ?? []) {
      if (row.key === 'cdi_annual') {
        marketRates.cdi_annual = {
          key: 'cdi_annual',
          value: toNumber(row.value, DEFAULT_CDI_ANNUAL),
          updated_at: String(row.updated_at),
        };
      }
    }

    if (!marketRates.cdi_annual) {
      marketRates.cdi_annual = {
        key: 'cdi_annual',
        value: DEFAULT_CDI_ANNUAL,
        updated_at: new Date().toISOString(),
      };
    }

    const transactions: Transaction[] = (txRes.data ?? []).map((t) => ({
      id: String(t.id),
      user_id: String(t.user_id),
      type: t.type as Transaction['type'],
      description: String(t.description),
      amount: toNumber(t.amount),
      category: String(t.category),
      date: String(t.date).slice(0, 10),
      status: t.status as Transaction['status'],
      recurring_rule_id: t.recurring_rule_id ? String(t.recurring_rule_id) : null,
    }));

    const recurringRules: RecurringRule[] = (recRes.data ?? []).map((r) => ({
      id: String(r.id),
      user_id: String(r.user_id),
      type: r.type as RecurringRule['type'],
      description: String(r.description),
      amount: toNumber(r.amount),
      category: String(r.category),
      day_of_month: toNumber(r.day_of_month, 1),
      active: Boolean(r.active),
    }));

    const goals: Goal[] = (goalRes.data ?? []).map((g) => ({
      id: String(g.id),
      user_id: String(g.user_id),
      name: String(g.name),
      icon: String(g.icon || '🎯'),
      target_amount: toNumber(g.target_amount),
      current_amount: toNumber(g.current_amount),
      monthly_contribution: toNumber(g.monthly_contribution),
      target_date: g.target_date ? String(g.target_date).slice(0, 10) : null,
      status: g.status as Goal['status'],
    }));

    const investments: Investment[] = (invRes.data ?? []).map((i) => ({
      id: String(i.id),
      user_id: String(i.user_id),
      ticker: String(i.ticker),
      asset_class: i.asset_class as Investment['asset_class'],
      quantity: toNumber(i.quantity),
      average_price: toNumber(i.average_price),
      cdi_percentage: i.cdi_percentage != null ? toNumber(i.cdi_percentage) : null,
      is_tax_exempt: Boolean(i.is_tax_exempt),
      updated_at: String(i.updated_at),
    }));

    const dividends: Dividend[] = (divRes.data ?? []).map((d) => ({
      id: String(d.id),
      user_id: String(d.user_id),
      ticker: String(d.ticker),
      amount_per_share: toNumber(d.amount_per_share),
      total_amount: toNumber(d.total_amount),
      com_date: String(d.com_date).slice(0, 10),
      payment_date: String(d.payment_date).slice(0, 10),
      status: d.status as Dividend['status'],
    }));

    return {
      user: {
        id: userId,
        email,
        created_at: new Date().toISOString(),
      },
      transactions,
      recurring_rules: recurringRules,
      goals,
      investments,
      dividends,
      market_rates: marketRates,
      generated_months: (genRes.data ?? []).map((g) => String(g.month_key)),
    };
  }

  async ensureMonthGenerated(userId: string, monthKey: string, currentDb: FinanceDatabase): Promise<void> {
    if (currentDb.generated_months.includes(monthKey)) return;

    const activeRules = currentDb.recurring_rules.filter((r) => r.active);
    const toInsert = activeRules
      .filter(
        (rule) =>
          !currentDb.transactions.some(
            (t) => t.recurring_rule_id === rule.id && t.date.startsWith(monthKey)
          )
      )
      .map((rule) => ({
        user_id: userId,
        type: rule.type,
        description: rule.description,
        amount: rule.amount,
        category: rule.category,
        date: clampDayInMonth(monthKey, rule.day_of_month),
        status: 'pending',
        recurring_rule_id: rule.id,
      }));

    if (toInsert.length > 0) {
      const { error } = await this.client.from('transactions').insert(toInsert);
      if (error) throw new Error(error.message);
    }

    await this.client
      .from('generated_months')
      .upsert({ user_id: userId, month_key: monthKey }, { onConflict: 'user_id,month_key' });
  }

  async addTransaction(
    userId: string,
    tx: Omit<Transaction, 'id' | 'user_id'>,
    repeatMonthly = false,
    dayOfMonth?: number
  ): Promise<void> {
    let recurringRuleId: string | null = null;

    if (repeatMonthly && (tx.type === 'income' || tx.type === 'expense')) {
      const fallbackDay = Number(tx.date.split('-')[2]) || 1;
      const safeDay = Math.max(1, Math.min(31, dayOfMonth || fallbackDay));
      const { data: recData, error: recError } = await this.client
        .from('recurring_rules')
        .insert({
          user_id: userId,
          type: tx.type,
          description: tx.description,
          amount: tx.amount,
          category: tx.category,
          day_of_month: safeDay,
          active: true,
        })
        .select('id')
        .single();
      if (recError) throw new Error(recError.message);
      recurringRuleId = String(recData.id);
    }

    const { error } = await this.client.from('transactions').insert({
      user_id: userId,
      type: tx.type,
      description: tx.description,
      amount: tx.amount,
      category: tx.category,
      date: tx.date,
      status: tx.status,
      recurring_rule_id: recurringRuleId,
    });
    if (error) throw new Error(error.message);
  }

  async updateTransaction(id: string, patch: Partial<Transaction>): Promise<void> {
    const cleanPatch: Record<string, unknown> = {};
    if (patch.amount !== undefined) cleanPatch.amount = patch.amount;
    if (patch.description !== undefined) cleanPatch.description = patch.description;
    if (patch.category !== undefined) cleanPatch.category = patch.category;
    if (patch.date !== undefined) cleanPatch.date = patch.date;
    if (patch.status !== undefined) cleanPatch.status = patch.status;
    if (patch.type !== undefined) cleanPatch.type = patch.type;

    const { error } = await this.client.from('transactions').update(cleanPatch).eq('id', id);
    if (error) throw new Error(error.message);
  }

  async deleteTransaction(id: string): Promise<void> {
    const { error } = await this.client.from('transactions').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async addGoal(
    userId: string,
    goal: Omit<Goal, 'id' | 'user_id' | 'status'>
  ): Promise<void> {
    const status = goal.current_amount >= goal.target_amount ? 'completed' : 'active';
    const { error } = await this.client.from('goals').insert({
      user_id: userId,
      name: goal.name,
      icon: goal.icon,
      target_amount: goal.target_amount,
      current_amount: goal.current_amount,
      monthly_contribution: goal.monthly_contribution,
      target_date: goal.target_date,
      status,
    });
    if (error) throw new Error(error.message);
  }

  async updateGoal(id: string, patch: Partial<Goal>, existing: Goal): Promise<void> {
    const merged = { ...existing, ...patch };
    const status = merged.current_amount >= merged.target_amount ? 'completed' : 'active';
    const { error } = await this.client
      .from('goals')
      .update({
        name: merged.name,
        icon: merged.icon,
        target_amount: merged.target_amount,
        current_amount: merged.current_amount,
        monthly_contribution: merged.monthly_contribution,
        target_date: merged.target_date,
        status,
      })
      .eq('id', id);
    if (error) throw new Error(error.message);
  }

  async contributeToGoal(
    userId: string,
    goal: Goal,
    amount: number,
    registerAsExpense: boolean,
    date: string
  ): Promise<void> {
    const newAmount = Number((goal.current_amount + amount).toFixed(2));
    const status = newAmount >= goal.target_amount ? 'completed' : 'active';

    const { error: goalErr } = await this.client
      .from('goals')
      .update({ current_amount: newAmount, status })
      .eq('id', goal.id);
    if (goalErr) throw new Error(goalErr.message);

    if (registerAsExpense) {
      const { error: txErr } = await this.client.from('transactions').insert({
        user_id: userId,
        type: 'goal_contribution',
        description: `Aporte: ${goal.name}`,
        amount,
        category: 'metas',
        date,
        status: 'paid',
        recurring_rule_id: null,
      });
      if (txErr) throw new Error(txErr.message);
    }
  }

  async deleteGoal(id: string): Promise<void> {
    const { error } = await this.client.from('goals').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async upsertInvestments(
    userId: string,
    items: Array<Omit<Investment, 'id' | 'user_id' | 'updated_at'>>
  ): Promise<void> {
    if (items.length === 0) return;
    const nowIso = new Date().toISOString();
    const payload = items.map((item) => ({
      user_id: userId,
      ticker:
        item.asset_class === 'fixed_income'
          ? item.ticker.trim()
          : item.ticker.trim().toUpperCase(),
      asset_class: item.asset_class,
      quantity: item.quantity,
      average_price: item.average_price,
      cdi_percentage: item.cdi_percentage,
      is_tax_exempt: item.is_tax_exempt,
      updated_at: nowIso,
    }));

    const { error } = await this.client
      .from('investments')
      .upsert(payload, { onConflict: 'user_id,ticker' });
    if (error) throw new Error(error.message);
  }

  async deleteInvestment(id: string): Promise<void> {
    const { error } = await this.client.from('investments').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async upsertDividends(
    userId: string,
    items: Array<Omit<Dividend, 'id' | 'user_id'>>
  ): Promise<void> {
    if (items.length === 0) return;
    const payload = items.map((d) => ({
      user_id: userId,
      ticker: d.ticker.trim().toUpperCase(),
      amount_per_share: d.amount_per_share,
      total_amount: d.total_amount,
      com_date: d.com_date,
      payment_date: d.payment_date,
      status: d.status,
    }));

    const { error } = await this.client
      .from('dividends')
      .upsert(payload, { onConflict: 'user_id,ticker,com_date,payment_date' });
    if (error) throw new Error(error.message);
  }

  async toggleDividendStatus(id: string, nextStatus: Dividend['status']): Promise<void> {
    const { error } = await this.client
      .from('dividends')
      .update({ status: nextStatus })
      .eq('id', id);
    if (error) throw new Error(error.message);
  }

  async setMarketRate(rate: MarketRate): Promise<void> {
    await this.client.from('market_rates').upsert({
      key: rate.key,
      value: rate.value,
      updated_at: rate.updated_at,
    });
  }

  /**
   * Exclui todos os dados do usuário e tenta remover a conta via RPC delete_my_account().
   */
  async deleteAccountAndData(userId: string): Promise<void> {
    const { error: rpcError } = await this.client.rpc('delete_my_account');
    if (!rpcError) return;

    // Fallback: remove os dados das tabelas do usuário caso a RPC ainda não esteja instalada
    await Promise.all([
      this.client.from('transactions').delete().eq('user_id', userId),
      this.client.from('recurring_rules').delete().eq('user_id', userId),
      this.client.from('goals').delete().eq('user_id', userId),
      this.client.from('investments').delete().eq('user_id', userId),
      this.client.from('dividends').delete().eq('user_id', userId),
      this.client.from('generated_months').delete().eq('user_id', userId),
    ]);
  }

  /**
   * Importa os dados locais (localStorage) para a conta do usuário no Supabase.
   */
  async importLocalSnapshot(userId: string, localDb: FinanceDatabase): Promise<void> {
    if (localDb.goals.length > 0) {
      await this.client.from('goals').insert(
        localDb.goals.map((g) => ({
          user_id: userId,
          name: g.name,
          icon: g.icon,
          target_amount: g.target_amount,
          current_amount: g.current_amount,
          monthly_contribution: g.monthly_contribution,
          target_date: g.target_date,
          status: g.status,
        }))
      );
    }

    if (localDb.investments.length > 0) {
      await this.upsertInvestments(
        userId,
        localDb.investments.map((i) => ({
          ticker: i.ticker,
          asset_class: i.asset_class,
          quantity: i.quantity,
          average_price: i.average_price,
          cdi_percentage: i.cdi_percentage,
          is_tax_exempt: i.is_tax_exempt,
        }))
      );
    }

    if (localDb.dividends.length > 0) {
      await this.upsertDividends(
        userId,
        localDb.dividends.map((d) => ({
          ticker: d.ticker,
          amount_per_share: d.amount_per_share,
          total_amount: d.total_amount,
          com_date: d.com_date,
          payment_date: d.payment_date,
          status: d.status,
        }))
      );
    }

    const ruleIdMap = new Map<string, string>();
    for (const rule of localDb.recurring_rules) {
      const { data } = await this.client
        .from('recurring_rules')
        .insert({
          user_id: userId,
          type: rule.type,
          description: rule.description,
          amount: rule.amount,
          category: rule.category,
          day_of_month: rule.day_of_month,
          active: rule.active,
        })
        .select('id')
        .single();
      if (data?.id) {
        ruleIdMap.set(rule.id, String(data.id));
      }
    }

    if (localDb.transactions.length > 0) {
      await this.client.from('transactions').insert(
        localDb.transactions.map((t) => ({
          user_id: userId,
          type: t.type,
          description: t.description,
          amount: t.amount,
          category: t.category,
          date: t.date,
          status: t.status,
          recurring_rule_id: t.recurring_rule_id
            ? ruleIdMap.get(t.recurring_rule_id) ?? null
            : null,
        }))
      );
    }

    for (const monthKey of localDb.generated_months) {
      await this.client
        .from('generated_months')
        .upsert({ user_id: userId, month_key: monthKey }, { onConflict: 'user_id,month_key' });
    }
  }
}

export const supabaseFinanceRepository = new SupabaseFinanceRepository();
