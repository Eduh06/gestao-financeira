import {
  ArrowDownLeft,
  ArrowUpRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Pencil,
  Repeat,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useMemo } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { CategoryIcon } from '../components/CategoryIcon';
import { getLocalTodayISO, getTomorrowISO } from '../services/notificationService';
import { Dividend, Transaction } from '../types/finance';
import {
  formatCurrency,
  formatMonthLabel,
  formatShortDateBR,
} from '../utils/format';

interface HomeViewProps {
  monthKey: string;
  onShiftMonth: (delta: number) => void;
  transactions: Transaction[];
  dividends: Dividend[];
  onToggleStatus: (id: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onToggleDividendStatus: (id: string) => void;
}

export function HomeView({
  monthKey,
  onShiftMonth,
  transactions,
  dividends,
  onToggleStatus,
  onEditTransaction,
  onDeleteTransaction,
  onToggleDividendStatus,
}: HomeViewProps) {
  const monthTransactions = useMemo(
    () =>
      transactions
        .filter((t) => t.date.startsWith(monthKey))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [transactions, monthKey]
  );

  const monthDividends = useMemo(
    () =>
      dividends
        .filter((d) => d.payment_date.startsWith(monthKey))
        .sort((a, b) => a.payment_date.localeCompare(b.payment_date)),
    [dividends, monthKey]
  );

  const summary = useMemo(() => {
    let paidIncome = 0;
    let paidExpense = 0;
    let paidGoals = 0;
    let pendingIncome = 0;
    let pendingExpense = 0;
    let pendingGoals = 0;

    for (const tx of monthTransactions) {
      if (tx.status === 'paid') {
        if (tx.type === 'income') paidIncome += tx.amount;
        else if (tx.type === 'expense') paidExpense += tx.amount;
        else paidGoals += tx.amount;
      } else {
        if (tx.type === 'income') pendingIncome += tx.amount;
        else if (tx.type === 'expense') pendingExpense += tx.amount;
        else pendingGoals += tx.amount;
      }
    }

    const paidDividends = monthDividends
      .filter((d) => d.status === 'paid')
      .reduce((acc, d) => acc + d.total_amount, 0);
    const pendingDividends = monthDividends
      .filter((d) => d.status === 'announced')
      .reduce((acc, d) => acc + d.total_amount, 0);

    const realizedBalance = paidIncome + paidDividends - paidExpense - paidGoals;
    const projectedBalance =
      realizedBalance + pendingIncome + pendingDividends - pendingExpense - pendingGoals;

    return {
      paidIncome: paidIncome + paidDividends,
      paidExpense,
      paidGoals,
      pendingIncome,
      pendingExpense,
      pendingDividends,
      realizedBalance,
      projectedBalance,
      totalIncome: paidIncome + paidDividends + pendingIncome + pendingDividends,
      totalExpense: paidExpense + pendingExpense,
      totalGoals: paidGoals + pendingGoals,
    };
  }, [monthTransactions, monthDividends]);

  const expectedIncomes = useMemo(() => {
    const pendingTxIncomes = monthTransactions.filter(
      (t) => t.type === 'income' && t.status === 'pending'
    );
    const pendingDivs = monthDividends.filter((d) => d.status === 'announced');
    return { pendingTxIncomes, pendingDivs };
  }, [monthTransactions, monthDividends]);

  // Alerta de faturas pendentes vencendo amanhã, hoje ou atrasadas
  const dueSoonBills = useMemo(() => {
    const today = getLocalTodayISO();
    const tomorrow = getTomorrowISO();
    return transactions
      .filter(
        (t) =>
          t.type === 'expense' &&
          t.status === 'pending' &&
          t.date <= tomorrow
      )
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((t) => ({
        tx: t,
        kind:
          t.date < today
            ? ('overdue' as const)
            : t.date === today
            ? ('today' as const)
            : ('tomorrow' as const),
      }));
  }, [transactions]);

  const chartData = useMemo(
    () => [
      { name: 'Entradas', valor: Number(summary.totalIncome.toFixed(2)), fill: '#10b981' },
      { name: 'Despesas', valor: Number(summary.totalExpense.toFixed(2)), fill: '#f43f5e' },
      { name: 'Metas', valor: Number(summary.totalGoals.toFixed(2)), fill: '#6366f1' },
    ],
    [summary]
  );

  return (
    <div className="space-y-4 pb-6">
      {/* Seletor de mês */}
      <div className="flex items-center justify-between px-1">
        <button
          type="button"
          onClick={() => onShiftMonth(-1)}
          className="p-2 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          aria-label="Mês anterior"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
          {formatMonthLabel(monthKey)}
        </span>
        <button
          type="button"
          onClick={() => onShiftMonth(1)}
          className="p-2 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          aria-label="Próximo mês"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Hero Card: Saldo Realizado vs Projetado */}
      <section className="rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-700 text-white p-5 shadow-soft">
        <p className="text-xs font-medium text-indigo-100 uppercase tracking-wide">
          Saldo Atual (Realizado)
        </p>
        <p className="text-3xl font-extrabold tabular-nums mt-1 tracking-tight">
          {formatCurrency(summary.realizedBalance)}
        </p>
        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-indigo-100/90">
          <CalendarClock className="w-3.5 h-3.5" />
          <span>Previsto do mês (Projetado):</span>
          <strong className="tabular-nums text-white">
            {formatCurrency(summary.projectedBalance)}
          </strong>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-white/15">
          <div>
            <div className="flex items-center gap-1 text-[11px] text-indigo-100">
              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-300" />
              Entradas
            </div>
            <p className="text-sm font-bold tabular-nums mt-0.5">
              {formatCurrency(summary.paidIncome, true)}
            </p>
          </div>
          <div>
            <div className="flex items-center gap-1 text-[11px] text-indigo-100">
              <ArrowUpRight className="w-3.5 h-3.5 text-rose-300" />
              Despesas
            </div>
            <p className="text-sm font-bold tabular-nums mt-0.5">
              {formatCurrency(summary.paidExpense, true)}
            </p>
          </div>
          <div>
            <div className="flex items-center gap-1 text-[11px] text-indigo-100">
              <Target className="w-3.5 h-3.5 text-amber-300" />
              Metas
            </div>
            <p className="text-sm font-bold tabular-nums mt-0.5">
              {formatCurrency(summary.paidGoals, true)}
            </p>
          </div>
        </div>
      </section>

      {/* Lembrete de faturas vencendo amanhã / hoje / atrasadas */}
      {dueSoonBills.length > 0 && (
        <section className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 p-4 shadow-soft space-y-2.5">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              Faturas próximas do vencimento ({dueSoonBills.length})
            </h3>
          </div>
          <div className="space-y-2">
            {dueSoonBills.map(({ tx, kind }) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-2 text-sm py-1 border-b border-amber-200/60 dark:border-amber-800/40 last:border-0"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {tx.description}
                  </p>
                  <p className="text-[11px] font-medium flex items-center gap-1.5">
                    <span
                      className={
                        kind === 'overdue'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }
                    >
                      {kind === 'overdue'
                        ? `Atrasada (${formatShortDateBR(tx.date)})`
                        : kind === 'today'
                        ? 'Vence HOJE'
                        : 'Vence AMANHÃ'}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      • {formatCurrency(tx.amount)}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleStatus(tx.id)}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shrink-0"
                >
                  Marcar pago
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Entradas Previstas (incl. Dividendos) */}
      {(expectedIncomes.pendingTxIncomes.length > 0 ||
        expectedIncomes.pendingDivs.length > 0) && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              Entradas Previstas
            </h3>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              +{formatCurrency(summary.pendingIncome + summary.pendingDividends)}
            </span>
          </div>
          <div className="space-y-2">
            {expectedIncomes.pendingTxIncomes.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between text-sm py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 dark:text-slate-100 truncate">
                    {tx.description}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Previsto para {formatShortDateBR(tx.date)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleStatus(tx.id)}
                  className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-full tabular-nums shrink-0"
                  title="Marcar como recebido"
                >
                  +{formatCurrency(tx.amount)}
                </button>
              </div>
            ))}

            {expectedIncomes.pendingDivs.map((div) => (
              <div
                key={div.id}
                className="flex items-center justify-between text-sm py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <span>Dividendo {div.ticker}</span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                      Provento
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Com: {formatShortDateBR(div.com_date)} • Pgto:{' '}
                    {formatShortDateBR(div.payment_date)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleDividendStatus(div.id)}
                  className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-full tabular-nums shrink-0"
                  title="Marcar provento como recebido"
                >
                  +{formatCurrency(div.total_amount)}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Gráfico compacto */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
          Resumo do Mês (Projetado)
        </h3>
        <div className="h-32 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 6, right: 8, left: 8, bottom: 0 }}>
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#64748b' }}
              />
              <Tooltip
                formatter={(val: number) => formatCurrency(val)}
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #e2e8f0',
                  fontSize: 12,
                }}
              />
              <Bar dataKey="valor" radius={[8, 8, 4, 4]} maxBarSize={48}>
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Lista cronológica de lançamentos */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Lançamentos ({monthTransactions.length})
          </h3>
          <span className="text-[11px] text-slate-400">Toque no ícone para dar baixa</span>
        </div>

        {monthTransactions.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Nenhum lançamento neste mês.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Toque no botão <strong>+</strong> abaixo para adicionar em segundos.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {monthTransactions.map((tx) => {
              const isIncome = tx.type === 'income';
              const isGoal = tx.type === 'goal_contribution';
              const isPaid = tx.status === 'paid';

              return (
                <div
                  key={tx.id}
                  className="flex items-center gap-3 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-soft"
                >
                  <button
                    type="button"
                    onClick={() => onToggleStatus(tx.id)}
                    className={`shrink-0 transition-transform active:scale-90 ${
                      isPaid
                        ? 'text-emerald-500'
                        : 'text-amber-500 hover:text-amber-600'
                    }`}
                    title={isPaid ? 'Marcar como pendente' : 'Marcar como pago/recebido'}
                    aria-label={isPaid ? 'Marcar como pendente' : 'Marcar como pago'}
                  >
                    {isPaid ? (
                      <CheckCircle2 className="w-6 h-6" />
                    ) : (
                      <Circle className="w-6 h-6" />
                    )}
                  </button>

                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isIncome
                        ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                        : isGoal
                        ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400'
                        : 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'
                    }`}
                  >
                    <CategoryIcon category={tx.category} className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-semibold truncate ${
                        isPaid
                          ? 'text-slate-800 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {tx.description}
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                      <span>{formatShortDateBR(tx.date)}</span>
                      {tx.recurring_rule_id && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                          <Repeat className="w-2.5 h-2.5" /> Fixo
                        </span>
                      )}
                      {!isPaid && (
                        <span className="px-1.5 py-0.2 rounded bg-amber-100/80 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 font-semibold">
                          Pendente
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-bold tabular-nums ${
                        isIncome
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : isGoal
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(tx.amount)}
                    </p>
                    <div className="flex items-center justify-end gap-1 mt-1">
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        className="p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
                        aria-label="Editar lançamento"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                        aria-label="Excluir lançamento"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
