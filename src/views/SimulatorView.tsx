import { Info, RefreshCw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { simulateFixedIncome } from '../services/bcbService';
import { fetchTickerQuote, TickerMarketData } from '../services/brapiService';
import { formatCurrency, parseBrazilianNumber } from '../utils/format';

interface SimulatorViewProps {
  cdiRate: number;
  cdiSource: 'live' | 'cache' | 'fallback';
  onRefreshCdi: () => Promise<void>;
  refreshingCdi: boolean;
}

export function SimulatorView({
  cdiRate,
  cdiSource,
  onRefreshCdi,
  refreshingCdi,
}: SimulatorViewProps) {
  const [tab, setTab] = useState<'fixed' | 'variable'>('fixed');

  // Renda Fixa
  const [amountInput, setAmountInput] = useState('10000');
  const [cdiPercentInput, setCdiPercentInput] = useState('100');
  const [isTaxExempt, setIsTaxExempt] = useState(false);

  // Renda Variável
  const [tickerInput, setTickerInput] = useState('MXRF11');
  const [rvMode, setRvMode] = useState<'amount' | 'shares'>('amount');
  const [rvValueInput, setRvValueInput] = useState('5000');
  const [quoteData, setQuoteData] = useState<TickerMarketData | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState('');

  const fixedResult = useMemo(
    () =>
      simulateFixedIncome(
        parseBrazilianNumber(amountInput),
        cdiRate,
        parseBrazilianNumber(cdiPercentInput) || 100,
        isTaxExempt
      ),
    [amountInput, cdiRate, cdiPercentInput, isTaxExempt]
  );

  const handleFetchQuote = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setQuoteError('');
    setLoadingQuote(true);
    try {
      const result = await fetchTickerQuote(tickerInput);
      setQuoteData(result);
    } catch (err) {
      setQuoteError(err instanceof Error ? err.message : 'Erro ao consultar ativo.');
      setQuoteData(null);
    } finally {
      setLoadingQuote(false);
    }
  };

  const variableStats = useMemo(() => {
    if (!quoteData) return null;
    const rawVal = Math.max(0, parseBrazilianNumber(rvValueInput));
    const shares =
      rvMode === 'shares'
        ? Math.floor(rawVal)
        : quoteData.price > 0
        ? Math.floor(rawVal / quoteData.price)
        : 0;
    const invested = shares * quoteData.price;
    const monthlyIncome = shares * quoteData.lastMonthlyDividend;
    const annualIncome = shares * quoteData.annualDividendPerShare;
    const dy =
      quoteData.price > 0
        ? (quoteData.annualDividendPerShare / quoteData.price) * 100
        : 0;
    return { shares, invested, monthlyIncome, annualIncome, dy };
  }, [quoteData, rvMode, rvValueInput]);

  return (
    <div className="space-y-4 pb-6">
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setTab('fixed')}
          className={`py-2.5 rounded-xl text-xs font-bold transition-colors ${
            tab === 'fixed'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-500'
          }`}
        >
          Renda Fixa (% CDI)
        </button>
        <button
          type="button"
          onClick={() => setTab('variable')}
          className={`py-2.5 rounded-xl text-xs font-bold transition-colors ${
            tab === 'variable'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-500'
          }`}
        >
          Ações & FIIs
        </button>
      </div>

      {tab === 'fixed' ? (
        <div className="space-y-4">
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500 uppercase">CDI Atual</span>
                <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {cdiRate.toFixed(2)}% a.a.
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                  {cdiSource === 'live'
                    ? 'BCB ao vivo'
                    : cdiSource === 'cache'
                    ? 'Cache local'
                    : 'Estimado'}
                </span>
              </div>
              <button
                type="button"
                onClick={onRefreshCdi}
                disabled={refreshingCdi}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                title="Atualizar taxa CDI no Banco Central"
              >
                <RefreshCw className={`w-4 h-4 ${refreshingCdi ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Valor a investir (R$)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  % do CDI
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={cdiPercentInput}
                  onChange={(e) => setCdiPercentInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {[90, 100, 110, 120].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setCdiPercentInput(String(pct))}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                    cdiPercentInput === String(pct)
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {pct}% CDI
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setIsTaxExempt(false)}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  !isTaxExempt
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                CDB (com IR)
              </button>
              <button
                type="button"
                onClick={() => setIsTaxExempt(true)}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  isTaxExempt
                    ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                LCI / LCA (Isento)
              </button>
            </div>
          </section>

          {/* Resultados */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft">
              <p className="text-[11px] font-medium text-slate-500">Rendimento Mensal</p>
              <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                {formatCurrency(fixedResult.netMonthly)}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                Bruto: {formatCurrency(fixedResult.grossMonthly)}
              </p>
              <p className="text-[10px] text-slate-400 mt-1">
                IR (30 dias): {Math.round(fixedResult.irMonthlyRate * 1000) / 10}%
              </p>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft">
              <p className="text-[11px] font-medium text-slate-500">Rendimento Anual</p>
              <p className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5">
                {formatCurrency(fixedResult.netAnnual)}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                Bruto: {formatCurrency(fixedResult.grossAnnual)}
              </p>
              <p className="text-[10px] text-slate-400 mt-1">
                IR (12 meses): {Math.round(fixedResult.irAnnualRate * 1000) / 10}%
              </p>
            </div>
          </div>

          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Evolução Líquida em 12 Meses
            </h3>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={fixedResult.projection}>
                  <defs>
                    <linearGradient id="cdiFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: '#64748b' }}
                  />
                  <YAxis hide domain={['dataMin', 'dataMax']} />
                  <Tooltip formatter={(val: number) => formatCurrency(val)} />
                  <Area
                    type="monotone"
                    dataKey="liquido"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    fill="url(#cdiFill)"
                    name="Valor Líquido"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          <form
            onSubmit={handleFetchQuote}
            className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft space-y-4"
          >
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Ticker (FII ou Ação)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Ex.: MXRF11, HGLG11, PETR4"
                  value={tickerInput}
                  onChange={(e) => setTickerInput(e.target.value.toUpperCase())}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm font-bold uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={loadingQuote}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                >
                  <Search className="w-4 h-4" />
                  {loadingQuote ? '...' : 'Simular'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {['MXRF11', 'HGLG11', 'PETR4', 'ITSA4', 'BBAS3'].map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => setTickerInput(sym)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    {sym}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setRvMode('amount')}
                className={`py-2 rounded-lg text-xs font-semibold ${
                  rvMode === 'amount'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                Por valor (R$)
              </button>
              <button
                type="button"
                onClick={() => setRvMode('shares')}
                className={`py-2 rounded-lg text-xs font-semibold ${
                  rvMode === 'shares'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                Por cotas
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                {rvMode === 'amount' ? 'Valor a investir (R$)' : 'Quantidade de cotas/ações'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={rvValueInput}
                onChange={(e) => setRvValueInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {quoteError && (
              <p className="text-xs font-medium text-rose-600">{quoteError}</p>
            )}
          </form>

          {quoteData && variableStats && (
            <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-soft space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-extrabold">{quoteData.ticker}</h3>
                  <p className="text-xs text-slate-500">{quoteData.shortName}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-extrabold tabular-nums">
                    {formatCurrency(quoteData.price)}
                  </p>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                    {quoteData.source === 'live' ? 'brapi.dev ao vivo' : 'Estimado'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30">
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    Provento mensal est.
                  </p>
                  <p className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatCurrency(variableStats.monthlyIncome)}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30">
                  <p className="text-[11px] text-indigo-700 dark:text-indigo-400">
                    Provento anual est.
                  </p>
                  <p className="text-lg font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
                    {formatCurrency(variableStats.annualIncome)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
                <div>
                  <p className="text-[11px] text-slate-500">Cotas</p>
                  <p className="text-sm font-bold tabular-nums">{variableStats.shares}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Investido</p>
                  <p className="text-sm font-bold tabular-nums">
                    {formatCurrency(variableStats.invested, true)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">DY est. 12m</p>
                  <p className="text-sm font-bold tabular-nums">
                    {variableStats.dy.toFixed(1)}%
                  </p>
                </div>
              </div>
            </section>
          )}

          <p className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 px-2">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>Dividendos passados não garantem rendimentos futuros.</span>
          </p>
        </div>
      )}
    </div>
  );
}
