import {
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { AssetClass, Dividend, Investment } from '../types/finance';
import { formatCurrency, formatShortDateBR } from '../utils/format';

interface InvestmentsViewProps {
  investments: Investment[];
  dividends: Dividend[];
  onOpenB3Import: () => void;
  onOpenAddInvestment: () => void;
  onDeleteInvestment: (id: string) => void;
  onSyncDividends: () => Promise<void>;
  onToggleDividendStatus: (id: string) => void;
  syncStatusMessage?: string | null;
  syncingDividends: boolean;
}

const CLASS_META: Record<AssetClass, { label: string; color: string; badge: string }> = {
  fixed_income: {
    label: 'Renda Fixa',
    color: '#10b981',
    badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400',
  },
  fii: {
    label: 'FIIs',
    color: '#6366f1',
    badge: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-400',
  },
  stock: {
    label: 'Ações',
    color: '#f59e0b',
    badge: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400',
  },
};

export function InvestmentsView({
  investments,
  dividends,
  onOpenB3Import,
  onOpenAddInvestment,
  onDeleteInvestment,
  onSyncDividends,
  onToggleDividendStatus,
  syncStatusMessage,
  syncingDividends,
}: InvestmentsViewProps) {
  const [filterClass, setFilterClass] = useState<'all' | AssetClass>('all');

  const totals = useMemo(() => {
    const byClass: Record<AssetClass, number> = {
      fixed_income: 0,
      fii: 0,
      stock: 0,
    };
    for (const inv of investments) {
      byClass[inv.asset_class] += inv.quantity * inv.average_price;
    }
    const total = byClass.fixed_income + byClass.fii + byClass.stock;
    const pieData = (Object.keys(byClass) as AssetClass[])
      .map((key) => ({
        name: CLASS_META[key].label,
        value: Number(byClass[key].toFixed(2)),
        color: CLASS_META[key].color,
      }))
      .filter((d) => d.value > 0);
    return { byClass, total, pieData };
  }, [investments]);

  const filteredInvestments = useMemo(
    () =>
      filterClass === 'all'
        ? investments
        : investments.filter((i) => i.asset_class === filterClass),
    [investments, filterClass]
  );

  const upcomingDividendsTotal = useMemo(
    () =>
      dividends
        .filter((d) => d.status === 'announced')
        .reduce((acc, d) => acc + d.total_amount, 0),
    [dividends]
  );

  return (
    <div className="space-y-4 pb-6">
      {/* Carteira consolidada */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-soft">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Patrimônio Consolidado
            </p>
            <p className="text-2xl font-extrabold tabular-nums mt-0.5 text-slate-900 dark:text-slate-100">
              {formatCurrency(totals.total)}
            </p>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-1 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              Proventos previstos: {formatCurrency(upcomingDividendsTotal)}
            </p>
          </div>
          {totals.pieData.length > 0 && (
            <div className="w-24 h-24 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={totals.pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={24}
                    outerRadius={42}
                    paddingAngle={3}
                  >
                    {totals.pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: number) => formatCurrency(val)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Legenda de alocação */}
        <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          {(['fixed_income', 'fii', 'stock'] as AssetClass[]).map((cls) => {
            const pct =
              totals.total > 0
                ? Math.round((totals.byClass[cls] / totals.total) * 100)
                : 0;
            return (
              <div key={cls} className="text-center">
                <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: CLASS_META[cls].color }}
                  />
                  {CLASS_META[cls].label}
                </div>
                <p className="text-xs font-bold tabular-nums mt-0.5">{pct}%</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ações rápidas */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenB3Import}
          className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
        >
          <FileSpreadsheet className="w-4 h-4" />
          Importar B3 (.xlsx)
        </button>
        <button
          type="button"
          onClick={onOpenAddInvestment}
          className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Ativo Manual
        </button>
      </div>

      {/* Filtro de classe */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'all', label: 'Todos' },
            { id: 'fixed_income', label: 'Renda Fixa' },
            { id: 'fii', label: 'FIIs' },
            { id: 'stock', label: 'Ações' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterClass(tab.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-colors ${
              filterClass === tab.id
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Lista de ativos */}
      <section className="space-y-2">
        {filteredInvestments.map((inv) => {
          const totalValue = inv.quantity * inv.average_price;
          const meta = CLASS_META[inv.asset_class];
          return (
            <div
              key={inv.id}
              className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-soft"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-bold text-sm truncate">{inv.ticker}</p>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${meta.badge}`}>
                    {meta.label}
                  </span>
                </div>
                <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                  {inv.asset_class === 'fixed_income'
                    ? `${inv.cdi_percentage ?? 100}% CDI • ${
                        inv.is_tax_exempt ? 'Isento IR' : 'IR regressivo'
                      }`
                    : `${inv.quantity} un. • PM ${formatCurrency(inv.average_price)}`}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <p className="font-bold text-sm tabular-nums">
                  {formatCurrency(totalValue)}
                </p>
                <button
                  type="button"
                  onClick={() => onDeleteInvestment(inv.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-600"
                  aria-label={`Remover ${inv.ticker}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Agenda de Proventos */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Agenda de Proventos
            </h3>
            <p className="text-[11px] text-slate-500">
              FIIs e Ações • brapi.dev com fallback
            </p>
          </div>
          <button
            type="button"
            disabled={syncingDividends}
            onClick={onSyncDividends}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 text-xs font-semibold text-indigo-700 dark:text-indigo-300 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingDividends ? 'animate-spin' : ''}`} />
            {syncingDividends ? 'Buscando...' : 'Atualizar'}
          </button>
        </div>

        {syncStatusMessage && (
          <p className="text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 rounded-xl">
            {syncStatusMessage}
          </p>
        )}

        {dividends.length === 0 ? (
          <p className="text-xs text-slate-400 py-2">
            Nenhum provento registrado. Toque em "Atualizar" para consultar sua carteira.
          </p>
        ) : (
          <div className="space-y-2">
            {dividends.slice(0, 12).map((div) => (
              <div
                key={div.id}
                className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-0"
              >
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {div.ticker}{' '}
                    <span className="text-xs font-normal text-slate-400 tabular-nums">
                      ({formatCurrency(div.amount_per_share)}/cota)
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Data Com: {formatShortDateBR(div.com_date)} • Pgto:{' '}
                    {formatShortDateBR(div.payment_date)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleDividendStatus(div.id)}
                  className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                    div.status === 'paid'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
                  }`}
                >
                  {formatCurrency(div.total_amount)} •{' '}
                  {div.status === 'paid' ? 'Pago' : 'Previsto'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="text-[11px] text-center text-slate-400 px-4">
        Adapter Open Finance (`InvestmentSyncProvider`) pronto para integração futura com Pluggy,
        Belvo ou Klavi.
      </p>
    </div>
  );
}
