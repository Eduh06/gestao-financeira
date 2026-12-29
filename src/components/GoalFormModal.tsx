import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GOAL_ICONS } from '../constants/categories';
import { MODAL_HELP } from '../constants/helpTexts';
import { Goal } from '../types/finance';
import { parseBrazilianNumber } from '../utils/format';
import { HelpTip } from './HelpTip';

interface GoalFormModalProps {
  open: boolean;
  onClose: () => void;
  editingGoal?: Goal | null;
  onSave: (goal: Omit<Goal, 'id' | 'user_id' | 'status'>, id?: string) => void;
}

export function GoalFormModal({ open, onClose, editingGoal, onSave }: GoalFormModalProps) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🎯');
  const [target, setTarget] = useState('');
  const [current, setCurrent] = useState('0');
  const [monthly, setMonthly] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingGoal) {
      setName(editingGoal.name);
      setIcon(editingGoal.icon);
      setTarget(String(editingGoal.target_amount).replace('.', ','));
      setCurrent(String(editingGoal.current_amount).replace('.', ','));
      setMonthly(String(editingGoal.monthly_contribution).replace('.', ','));
      setTargetDate(editingGoal.target_date || '');
    } else {
      setName('');
      setIcon('🎯');
      setTarget('');
      setCurrent('0');
      setMonthly('');
      setTargetDate('');
    }
  }, [open, editingGoal]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetAmount = parseBrazilianNumber(target);
    const currentAmount = parseBrazilianNumber(current);
    const monthlyContribution = parseBrazilianNumber(monthly);

    if (!name.trim()) {
      setError('Dê um nome para a meta.');
      return;
    }
    if (targetAmount <= 0) {
      setError('O valor alvo deve ser maior que zero.');
      return;
    }

    onSave(
      {
        name: name.trim(),
        icon,
        target_amount: targetAmount,
        current_amount: Math.max(0, currentAmount),
        monthly_contribution: Math.max(0, monthlyContribution),
        target_date: targetDate || null,
      },
      editingGoal?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 pb-7 border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-1.5">
            <h2 className="text-lg font-bold">{editingGoal ? 'Editar Meta' : 'Nova Meta'}</h2>
            <HelpTip content={MODAL_HELP.goalForm} />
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
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Ícone</label>
            <div className="flex flex-wrap gap-2">
              {GOAL_ICONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setIcon(emoji)}
                  className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center border transition-all ${
                    icon === emoji
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 scale-105'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Nome da meta</label>
            <input
              type="text"
              placeholder="Ex.: Reserva de Emergência"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Valor alvo (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="10.000,00"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Já guardado (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Aporte mensal (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="500,00"
                value={monthly}
                onChange={(e) => setMonthly(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Data alvo (opcional)
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
          >
            {editingGoal ? 'Salvar Meta' : 'Criar Meta'}
          </button>
        </form>
      </div>
    </div>
  );
}
