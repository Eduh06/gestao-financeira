import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  PiggyBank,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CategoryIcon } from '../components/CategoryIcon';
import { EXPENSE_CATEGORIES } from '../constants/categories';
import { getFixedIncomeIrRate } from '../services/bcbService';
import { Dividend, Goal, Investment, Transaction } from '../types/finance';
import { formatCurrency, formatShortDateBR } from '../utils/format';

interface AnnualViewProps {
  year: number;
  onShiftYear: (delta: number) => void;
  transactions: Transaction[];
  goals: Goal[];
  investments: Investment[];
  dividends: Dividend[];
  cdiRate: number;
}

const MONTH_NAMES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const CATEGORY_COLORS = [
  '#f43f5e',
  '#f59e0b',
  '#6366f1',
  '#10b981',
  '#06b6d4',
  '#ec4899',
  '#8b5cf6',
  '#64748b',
  '#f97316',
];

const CATEGORY_LABELS: Record<string, string> = EXPENSE_CATEGORIES.reduce(
  (acc, cat) => {
    acc[cat.id] = cat.label;
    return acc;
  },
  {} as Record<string, string>
);

export function AnnualView({
  year,
  onShiftYear,
  transactions,
  goals,
  investments,
  dividends,
  cdiRate,
}: AnnualViewProps) {
  const yearPrefix = `${year}-`;

  const yearTransactions = useMemo(
    () => transactions.filter((t) => t.date.startsWith(yearPrefix)),
    [transactions, yearPrefix]
  );

  const yearDividends = useMemo(
    () => dividends.filter((d) => d.payment_date.startsWith(yearPrefix)),
    [dividends, yearPrefix]
  );

  const financialStats = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let totalGoalContributions = 0;

    for (const tx of yearTransactions) {
      if (tx.status !== 'paid') continue;
      if (tx.type === 'income') totalIncome += tx.amount;
      else if (tx.type === 'expense') totalExpense += tx.amount;
      else totalGoalContributions += tx.amount;
    }

    const dividendsPaid = yearDividends
      .filter((d) => d.status === 'paid')
      .reduce((acc, d) => acc + d.total_amount, 0);
    const dividendsPending = yearDividends
      .filter((d) => d.status === 'announced')
      .reduce((acc, d) => acc + d.total_amount, 0);

    const incomeWithDividends = totalIncome + dividendsPaid;
    const savedNet = incomeWithDividends - totalExpense;
    const savingsRate =
      incomeWithDividends > 0 ? Math.max(0, (savedNet / incomeWithDividends) * 100) : 0;

    return {
      totalIncome: incomeWithDividends,
      totalExpense,
      totalGoalContributions,
      dividendsPaid,
      dividendsPending,
      savedNet,
      savingsRate,
    };
  }, [yearTransactions, yearDividends]);

  // Onde o dinheiro foi gasto (categorias de despesas pagas no ano)
  const expenseBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    const counts = new Map<string, number>();

    for (const tx of yearTransactions) {
      if (tx.type !== 'expense' || tx.status !== 'paid') continue;
      const key = tx.category || 'outros_despesa';
      totals.set(key, (totals.get(key) ?? 0) + tx.amount);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    const totalAll = Array.from(totals.values()).reduce((acc, v) => acc + v, 0);

    const list = Array.from(totals.entries())
      .map(([category, amount], idx) => ({
        category,
        label: CATEGORY_LABELS[category] || category,
        amount: Number(amount.toFixed(2)),
        count: counts.get(category) ?? 0,
        pct: totalAll > 0 ? Math.round((amount / totalAll) * 100) : 0,
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      }))
      .sort((a, b) => b.amount - a.amount)
      .map((item, idx) => ({
        ...item,
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      }));

    return { list, totalAll };
  }, [yearTransactions]);

  // Top 5 maiores gastos individuais do ano
  const topExpenses = useMemo(() => {
    return yearTransactions
      .filter((t) => t.type === 'expense' && t.status === 'paid')
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  }, [yearTransactions]);

  const investmentStats = useMemo(() => {
    const totalInvested = investments.reduce(
      (acc, i) => acc + i.quantity * i.average_price,
      0
    );

    const fixedIncomeEstimatedNet = investments
      .filter((i) => i.asset_class === 'fixed_income')
      .reduce((acc, i) => {
        const principal = i.quantity * i.average_price;
        const pct = (i.cdi_percentage ?? 100) / 100;
        const grossAnnual = principal * (cdiRate / 100) * pct;
        const ir = getFixedIncomeIrRate(365, i.is_tax_exempt);
        return acc + grossAnnual * (1 - ir);
      }, 0);

    const totalYieldAnnual =
      fixedIncomeEstimatedNet +
      financialStats.dividendsPaid +
      financialStats.dividendsPending;

    return {
      totalInvested,
      fixedIncomeEstimatedNet,
      totalYieldAnnual,
    };
  }, [investments, cdiRate, financialStats.dividendsPaid, financialStats.dividendsPending]);

  const goalStats = useMemo(() => {
    const totalTarget = goals.reduce((acc, g) => acc + g.target_amount, 0);
    const totalSaved = goals.reduce((acc, g) => acc + g.current_amount, 0);
    const remaining = Math.max(0, totalTarget - totalSaved);
    const completedCount = goals.filter((g) => g.status === 'completed').length;
    const pct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

    return {
      totalTarget,
      totalSaved,
      remaining,
      completedCount,
      totalCount: goals.length,
      pct,
    };
  }, [goals]);

  const monthlyChartData = useMemo(() => {
    return MONTH_NAMES.map((label, idx) => {
      const mKey = `${year}-${String(idx + 1).padStart(2, '0')}`;
      let entradas = 0;
      let despesas = 0;
      let metas = 0;

      for (const tx of yearTransactions) {
        if (!tx.date.startsWith(mKey) || tx.status !== 'paid') continue;
        if (tx.type === 'income') entradas += tx.amount;
        else if (tx.type === 'expense') despesas += tx.amount;
        else metas += tx.amount;
      }

      for (const div of yearDividends) {
        if (div.payment_date.startsWith(mKey) && div.status === 'paid') {
          entradas += div.total_amount;
        }
      }

      return {
        mes: label,
        Entradas: Number(entradas.toFixed(2)),
        Despesas: Number(despesas.toFixed(2)),
        Metas: Number(metas.toFixed(2)),
      };
    });
  }, [year, yearTransactions, yearDividends]);

  return (
    <div className="space-y-4 pb-8">
      {/* Seletor de ano */}
      <div className="flex items-center justify-between px-1">
        <button
          type="button"
          onClick={() => onShiftYear(-1)}
          className="p-2 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          aria-label="Ano anterior"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="text-sm font-extrabold tabular-nums text-slate-800 dark:text-slate-100">
          Resultados de {year}
        </span>
        <button
          type="button"
          onClick={() => onShiftYear(1)}
          className="p-2 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          aria-label="Próximo ano"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Hero Card: Saldo/Economia do Ano */}
      <section className="rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-indigo-700 text-white p-5 shadow-soft">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-emerald-100 uppercase tracking-wide">
            Guardado / Saldo Líquido
          </p>
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/15 tabular-nums">
            {financialStats.savingsRate.toFixed(0)}% economizado
          </span>
        </div>
        <p className="text-3xl font-extrabold tabular-nums mt-1 tracking-tight">
          {formatCurrency(financialStats.savedNet)}
        </p>

        <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-white/15">
          <div>
            <div className="flex items-center gap-1 text-[11px] text-emerald-100">
              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-200" />
              Entradas
            </div>
            <p className="text-sm font-bold tabular-nums mt-0.5">
              {formatCurrency(financialStats.totalIncome, true)}
            </p>
          </div>
          <div>
            <div className="flex items-center gap-1 text-[11px] text-emerald-100">
              <ArrowUpRight className="w-3.5 h-3.5 text-rose-200" />
              Despesas
            </div>
            <p className="text-sm font-bold tabular-nums mt-0.5">
              {formatCurrency(financialStats.totalExpense, true)}
            </p>
          </div>
          <div>
            <div className="flex items-center gap-1 text-[11px] text-emerald-100">
              <PiggyBank className="w-3.5 h-3.5 text-amber-200" />
              Aportes
            </div>
            <p className="text-sm font-bold tabular-nums mt-0.5">
              {formatCurrency(financialStats.totalGoalContributions, true)}
            </p>
          </div>
        </div>
      </section>

      {/* ONDE FOI GASTO O DINHEIRO */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Onde foi gasto o dinheiro
            </h3>
            <p className="text-[11px] text-slate-400">
              Contas, saúde/remédios, viagens e mais
            </p>
          </div>
          <span className="text-sm font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
            {formatCurrency(expenseBreakdown.totalAll)}
          </span>
        </div>

        {expenseBreakdown.list.length === 0 ? (
          <p className="text-xs text-slate-400 py-3 text-center">
            Nenhuma despesa paga registrada em {year}.
          </p>
        ) : (
          <>
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={expenseBreakdown.list}
                    dataKey="amount"
                    nameKey="label"
                    innerRadius={38}
                    outerRadius={66}
                    paddingAngle={2}
                  >
                    {expenseBreakdown.list.map((entry) => (
                      <Cell key={entry.category} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: number) => formatCurrency(val)} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-3">
              {expenseBreakdown.list.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: item.color }}
                      >
                        <CategoryIcon category={item.category} className="w-3.5 h-3.5" />
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {item.label}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        ({item.count}x)
                      </span>
                    </span>
                    <span className="tabular-nums font-bold text-slate-900 dark:text-slate-100 shrink-0">
                      {formatCurrency(item.amount)}{' '}
                      <span className="text-[10px] font-medium text-slate-400">
                        {item.pct}%
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Top 5 maiores gastos individuais */}
            {topExpenses.length > 0 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Maiores gastos do ano
                </p>
                {topExpenses.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between text-xs gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-700 dark:text-slate-200 truncate">
                        {tx.description}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {formatShortDateBR(tx.date)} • {CATEGORY_LABELS[tx.category] || 'Outros'}
                      </p>
                    </div>
                    <span className="font-bold text-rose-600 dark:text-rose-400 tabular-nums shrink-0">
                      -{formatCurrency(tx.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* Cards de Investimentos & Rendimentos */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <TrendingUp className="w-3.5 h-3.5 text-indigo-500" />
            Total Investido
          </div>
          <p className="text-lg font-extrabold tabular-nums mt-1 text-slate-900 dark:text-slate-100">
            {formatCurrency(investmentStats.totalInvested)}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">
            {investments.length} ativo(s) na carteira
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
            Rendeu / Est. Ano
          </div>
          <p className="text-lg font-extrabold tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
            {formatCurrency(investmentStats.totalYieldAnnual)}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">
            RF líq.: {formatCurrency(investmentStats.fixedIncomeEstimatedNet, true)} • Prov.:{' '}
            {formatCurrency(financialStats.dividendsPaid + financialStats.dividendsPending, true)}
          </p>
        </div>
      </section>

      {/* Gráfico mensal Jan-Dez */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
          Fluxo Mês a Mês ({year})
        </h3>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyChartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <XAxis
                dataKey="mes"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#64748b' }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))}
              />
              <Tooltip
                formatter={(val: number) => formatCurrency(val)}
                contentStyle={{ borderRadius: 12, fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="Entradas" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Despesas" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Metas" fill="#6366f1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Resumo das Metas */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-indigo-500" />
            Metas Alcançadas ({goalStats.completedCount}/{goalStats.totalCount})
          </h3>
          <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
            {goalStats.pct}%
          </span>
        </div>

        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-500"
            style={{ width: `${goalStats.pct}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs tabular-nums">
          <span className="text-slate-500">
            Guardado: <strong className="text-slate-800 dark:text-slate-100">{formatCurrency(goalStats.totalSaved)}</strong>
          </span>
          <span className="text-slate-500">
            Falta bater: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(goalStats.remaining)}</strong>
          </span>
        </div>

        {goals.length > 0 && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            {goals.map((g) => {
              const gRem = Math.max(0, g.target_amount - g.current_amount);
              const gPct = Math.min(100, Math.round((g.current_amount / g.target_amount) * 100));
              return (
                <div key={g.id} className="flex items-center justify-between text-xs gap-2">
                  <span className="flex items-center gap-1.5 min-w-0 truncate">
                    <span>{g.icon}</span>
                    <span className="font-medium truncate">{g.name}</span>
                    {g.status === 'completed' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    )}
                  </span>
                  <span className="tabular-nums text-slate-500 shrink-0">
                    {g.status === 'completed'
                      ? 'Concluída'
                      : `${gPct}% • falta ${formatCurrency(gRem, true)}`}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
