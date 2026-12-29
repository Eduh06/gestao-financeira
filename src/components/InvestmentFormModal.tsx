import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MODAL_HELP } from '../constants/helpTexts';
import { AssetClass, Investment } from '../types/finance';
import { parseBrazilianNumber } from '../utils/format';
import { HelpTip } from './HelpTip';

interface InvestmentFormModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (item: Omit<Investment, 'id' | 'user_id' | 'updated_at'>) => void;
}

export function InvestmentFormModal({ open, onClose, onSave }: InvestmentFormModalProps) {
  const [assetClass, setAssetClass] = useState<AssetClass>('fixed_income');
  const [ticker, setTicker] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [averagePrice, setAveragePrice] = useState('');
  const [cdiPercentage, setCdiPercentage] = useState('100');
  const [isTaxExempt, setIsTaxExempt] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setAssetClass('fixed_income');
    setTicker('');
    setQuantity('1');
    setAveragePrice('');
    setCdiPercentage('100');
    setIsTaxExempt(false);
    setError('');
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTicker = ticker.trim();
    const qty = assetClass === 'fixed_income' ? 1 : parseBrazilianNumber(quantity);
    const price = parseBrazilianNumber(averagePrice);

    if (!cleanTicker) {
      setError(
        assetClass === 'fixed_income'
          ? 'Informe um nome (ex.: CDB Nubank 100%).'
          : 'Informe o ticker (ex.: MXRF11 ou PETR4).'
      );
      return;
    }
    if (qty <= 0 || price <= 0) {
      setError('Quantidade e valor devem ser maiores que zero.');
      return;
    }

    onSave({
      ticker: assetClass === 'fixed_income' ? cleanTicker : cleanTicker.toUpperCase(),
      asset_class: assetClass,
      quantity: qty,
      average_price: price,
      cdi_percentage:
        assetClass === 'fixed_income' ? parseBrazilianNumber(cdiPercentage) || 100 : null,
      is_tax_exempt: assetClass === 'fii' ? true : isTaxExempt,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 pb-7 border border-slate-200 dark:border-slate-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-1.5">
            <h2 className="text-lg font-bold">Novo Ativo Manual</h2>
            <HelpTip content={MODAL_HELP.investmentForm} />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'fixed_income', label: 'Renda Fixa' },
                { id: 'fii', label: 'FII' },
                { id: 'stock', label: 'Ação' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAssetClass(opt.id)}
                className={`py-2 rounded-xl text-xs font-semibold transition-colors ${
                  assetClass === opt.id
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              {assetClass === 'fixed_income' ? 'Nome do título' : 'Ticker'}
            </label>
            <input
              type="text"
              placeholder={
                assetClass === 'fixed_income'
                  ? 'Ex.: CDB Banco Inter 100%'
                  : assetClass === 'fii'
                  ? 'Ex.: MXRF11'
                  : 'Ex.: PETR4'
              }
              value={ticker}
              onChange={(e) => setTicker(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className={assetClass === 'fixed_income' ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-2 gap-3'}>
            {assetClass !== 'fixed_income' && (
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Quantidade
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                {assetClass === 'fixed_income' ? 'Valor aplicado (R$)' : 'Preço médio (R$)'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={averagePrice}
                onChange={(e) => setAveragePrice(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            {assetClass === 'fixed_income' && (
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">% do CDI</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={cdiPercentage}
                  onChange={(e) => setCdiPercentage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}
          </div>

          {assetClass === 'fixed_income' && (
            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
              <input
                type="checkbox"
                checked={isTaxExempt}
                onChange={(e) => setIsTaxExempt(e.target.checked)}
                className="w-4 h-4 rounded accent-indigo-600"
              />
              <span className="text-sm text-slate-700 dark:text-slate-300">
                Isento de IR (LCI / LCA / CRI / CRA)
              </span>
            </label>
          )}

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl font-semibold text-white bg-indigo-600 hover:bg-indigo-700"
          >
            Salvar Ativo
          </button>
        </form>
      </div>
    </div>
  );
}
