import { CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { MODAL_HELP } from '../constants/helpTexts';
import { parseB3Spreadsheet } from '../services/b3ImportService';
import { AssetClass, B3PreviewRow, Investment } from '../types/finance';
import { formatCurrency } from '../utils/format';
import { HelpTip } from './HelpTip';

interface B3ImportModalProps {
  open: boolean;
  onClose: () => void;
  onConfirmImport: (
    items: Array<Omit<Investment, 'id' | 'user_id' | 'updated_at'>>
  ) => void;
}

export function B3ImportModal({ open, onClose, onConfirmImport }: B3ImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<B3PreviewRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const reset = () => {
    setRows([]);
    setFileName('');
    setError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setLoading(true);
    setFileName(file.name);
    try {
      const parsed = await parseB3Spreadsheet(file);
      setRows(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao ler planilha.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleRow = (id: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, include: !r.include } : r))
    );
  };

  const handleChangeClass = (id: string, asset_class: AssetClass) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, asset_class } : r))
    );
  };

  const handleConfirm = () => {
    const selected = rows.filter((r) => r.include);
    if (selected.length === 0) {
      setError('Selecione ao menos um ativo para importar.');
      return;
    }
    onConfirmImport(
      selected.map((r) => ({
        ticker: r.ticker,
        asset_class: r.asset_class,
        quantity: r.quantity,
        average_price: r.average_price,
        cdi_percentage: null,
        is_tax_exempt: r.asset_class === 'fii',
      }))
    );
    handleClose();
  };

  const selectedCount = rows.filter((r) => r.include).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 pb-7 border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4 shrink-0">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-lg font-bold">Importar Extrato / Posição B3</h2>
            <HelpTip content={MODAL_HELP.b3Import} />
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 -mr-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-4 flex-1 pr-0.5">
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Envie o arquivo <strong>.xlsx</strong> ou <strong>.csv</strong> exportado da Área do
            Investidor (B3 / Hub3). Ativos com mesmo ticker serão atualizados automaticamente
            (sem duplicar).
          </p>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex flex-col items-center justify-center gap-2 py-6 px-4 rounded-2xl border-2 border-dashed border-indigo-300 dark:border-indigo-700/70 bg-indigo-50/50 dark:bg-indigo-950/20 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
          >
            <Upload className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            <span className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">
              {fileName || 'Selecionar planilha .xlsx ou .csv'}
            </span>
            <span className="text-[11px] text-slate-500">
              Mapeia Código de Negociação, Produto, Quantidade e Preço Médio
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />

          {loading && (
            <p className="text-sm text-center text-slate-500 py-2">Lendo planilha...</p>
          )}

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 p-3 rounded-xl">
              {error}
            </p>
          )}

          {rows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Prévia ({rows.length} ativos detectados)</span>
                <button type="button" onClick={reset} className="text-indigo-600 hover:underline">
                  Trocar arquivo
                </button>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {rows.map((row) => (
                  <div
                    key={row.id}
                    className={`flex items-center gap-3 p-3 rounded-2xl border transition-colors ${
                      row.include
                        ? 'border-indigo-200 dark:border-indigo-800/70 bg-slate-50/70 dark:bg-slate-800/50'
                        : 'border-slate-200 dark:border-slate-800 opacity-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={row.include}
                      onChange={() => handleToggleRow(row.id)}
                      className="w-4 h-4 rounded accent-indigo-600 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">{row.ticker}</span>
                        <select
                          value={row.asset_class}
                          onChange={(e) =>
                            handleChangeClass(row.id, e.target.value as AssetClass)
                          }
                          className="text-[11px] font-medium px-1.5 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                        >
                          <option value="fii">FII</option>
                          <option value="stock">Ação</option>
                          <option value="fixed_income">Renda Fixa</option>
                        </select>
                      </div>
                      <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                        {row.quantity} un. × {formatCurrency(row.average_price)} ={' '}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {formatCurrency(row.quantity * row.average_price)}
                        </strong>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {rows.length > 0 && (
          <div className="pt-4 mt-2 border-t border-slate-100 dark:border-slate-800 shrink-0">
            <button
              type="button"
              onClick={handleConfirm}
              className="w-full py-3.5 rounded-2xl font-semibold text-white bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5" />
              Confirmar e importar {selectedCount} {selectedCount === 1 ? 'ativo' : 'ativos'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
