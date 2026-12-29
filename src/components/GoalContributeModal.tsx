import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MODAL_HELP } from '../constants/helpTexts';
import { Goal } from '../types/finance';
import { formatCurrency, getTodayISO, parseBrazilianNumber } from '../utils/format';
import { HelpTip } from './HelpTip';

interface GoalContributeModalProps {
  goal: Goal | null;
  onClose: () => void;
  onConfirm: (
    goalId: string,
    amount: number,
    registerAsExpense: boolean,
    date: string
  ) => void;
}

export function GoalContributeModal({ goal, onClose, onConfirm }: GoalContributeModalProps) {
  const [amountInput, setAmountInput] = useState('');
  const [registerAsExpense, setRegisterAsExpense] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!goal) return;
    setAmountInput(
      goal.monthly_contribution > 0
        ? String(goal.monthly_contribution).replace('.', ',')
        : ''
    );
    setRegisterAsExpense(true);
    setError('');
  }, [goal]);

  if (!goal) return null;

  const remaining = Math.max(0, goal.target_amount - goal.current_amount);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseBrazilianNumber(amountInput);
    if (amount <= 0) {
      setError('Informe um valor válido.');
      return;
    }
    onConfirm(goal.id, amount, registerAsExpense, getTodayISO());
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
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{goal.icon}</span>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-base font-bold">{goal.name}</h2>
                <HelpTip content={MODAL_HELP.goalContribute} />
              </div>
              <p className="text-xs text-slate-500">
                Faltam {formatCurrency(remaining)}
              </p>
            </div>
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
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">
              R$
            </span>
            <input
              type="text"
              inputMode="decimal"
              autoFocus
              placeholder="0,00"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full pl-12 pr-4 py-3.5 text-2xl font-bold tabular-nums rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[100, 250, 500, 1000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmountInput(String(preset))}
                className="px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 text-slate-700 dark:text-slate-200"
              >
                + R$ {preset}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
            <input
              type="checkbox"
              checked={registerAsExpense}
              onChange={(e) => setRegisterAsExpense(e.target.checked)}
              className="w-4 h-4 rounded accent-indigo-600"
            />
            <span className="text-sm text-slate-700 dark:text-slate-300">
              Criar saída no saldo do mês atual
            </span>
          </label>

          {error && <p className="text-xs text-rose-600">{error}</p>}

          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
          >
            Adicionar dinheiro
          </button>
        </form>
      </div>
    </div>
  );
}
