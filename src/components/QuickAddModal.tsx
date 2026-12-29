import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  Repeat,
  Target,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../constants/categories';
import { MODAL_HELP } from '../constants/helpTexts';
import { Goal, Transaction, TransactionStatus, TransactionType } from '../types/finance';
import { getTodayISO, parseBrazilianNumber } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';
import { HelpTip } from './HelpTip';

type QuickMode = 'menu' | 'expense' | 'income' | 'goal';

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  goals: Goal[];
  editingTransaction?: Transaction | null;
  onSaveTransaction: (
    tx: Omit<Transaction, 'id' | 'user_id'>,
    repeatMonthly: boolean,
    dayOfMonth: number
  ) => void;
  onUpdateTransaction: (id: string, patch: Partial<Transaction>) => void;
  onContributeGoal: (
    goalId: string,
    amount: number,
    registerAsExpense: boolean,
    date: string
  ) => void;
}

export function QuickAddModal({
  open,
  onClose,
  goals,
  editingTransaction,
  onSaveTransaction,
  onUpdateTransaction,
  onContributeGoal,
}: QuickAddModalProps) {
  const [mode, setMode] = useState<QuickMode>('menu');
  const [amountInput, setAmountInput] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('alimentacao');
  const [date, setDate] = useState(getTodayISO());
  const [status, setStatus] = useState<TransactionStatus>('paid');
  const [repeatMonthly, setRepeatMonthly] = useState(false);
  const [dayOfMonth, setDayOfMonth] = useState(new Date().getDate());
  const [selectedGoalId, setSelectedGoalId] = useState('');
  const [registerAsExpense, setRegisterAsExpense] = useState(true);
  const [error, setError] = useState('');

  const activeGoals = goals.filter((g) => g.status === 'active');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTransaction) {
      setMode(
        editingTransaction.type === 'income'
          ? 'income'
          : editingTransaction.type === 'goal_contribution'
          ? 'expense'
          : 'expense'
      );
      setAmountInput(String(editingTransaction.amount).replace('.', ','));
      setDescription(editingTransaction.description);
      setCategory(editingTransaction.category);
      setDate(editingTransaction.date);
      setStatus(editingTransaction.status);
      setRepeatMonthly(false);
      setDayOfMonth(Number(editingTransaction.date.split('-')[2]) || 1);
    } else {
      setMode('menu');
      setAmountInput('');
      setDescription('');
      setCategory('alimentacao');
      const today = getTodayISO();
      setDate(today);
      setStatus('paid');
      setRepeatMonthly(false);
      setDayOfMonth(Number(today.split('-')[2]) || 1);
      setSelectedGoalId(activeGoals[0]?.id || goals[0]?.id || '');
      setRegisterAsExpense(true);
    }
  }, [open, editingTransaction]);

  if (!open) return null;

  const chooseMode = (nextMode: QuickMode) => {
    setError('');
    setMode(nextMode);
    if (nextMode === 'expense') {
      setCategory('alimentacao');
      setDescription('');
    } else if (nextMode === 'income') {
      setCategory('salario');
      setDescription('');
    } else if (nextMode === 'goal') {
      setSelectedGoalId(activeGoals[0]?.id || goals[0]?.id || '');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseBrazilianNumber(amountInput);
    if (amount <= 0) {
      setError('Informe um valor maior que zero.');
      return;
    }

    if (mode === 'goal') {
      if (!selectedGoalId) {
        setError('Crie ou selecione uma meta primeiro.');
        return;
      }
      onContributeGoal(selectedGoalId, amount, registerAsExpense, date);
      onClose();
      return;
    }

    const txType: TransactionType =
      editingTransaction?.type === 'goal_contribution'
        ? 'goal_contribution'
        : mode === 'income'
        ? 'income'
        : 'expense';

    const cleanDescription =
      description.trim() ||
      (txType === 'income' ? 'Receita' : 'Despesa');

    if (editingTransaction) {
      onUpdateTransaction(editingTransaction.id, {
        amount,
        description: cleanDescription,
        category,
        date,
        status,
      });
    } else {
      onSaveTransaction(
        {
          type: txType,
          amount,
          description: cleanDescription,
          category,
          date,
          status,
          recurring_rule_id: null,
        },
        repeatMonthly,
        dayOfMonth
      );
    }
    onClose();
  };

  const categories = mode === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 pb-7 sm:pb-6 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            {mode !== 'menu' && !editingTransaction && (
              <button
                type="button"
                onClick={() => setMode('menu')}
                className="p-1.5 -ml-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                aria-label="Voltar"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {editingTransaction
                ? 'Editar Lançamento'
                : mode === 'menu'
                ? 'Lançamento Rápido'
                : mode === 'expense'
                ? 'Nova Despesa'
                : mode === 'income'
                ? 'Nova Receita / Salário'
                : 'Aportar em Meta'}
            </h2>
            <HelpTip content={MODAL_HELP.quickAdd} />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {mode === 'menu' ? (
          <div className="grid gap-3">
            <button
              type="button"
              onClick={() => chooseMode('expense')}
              className="flex items-center gap-4 p-4 rounded-2xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100/70 dark:hover:bg-rose-950/50 transition-colors text-left"
            >
              <div className="w-12 h-12 rounded-2xl bg-rose-500 text-white flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-6 h-6" />
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">Nova Despesa</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Gasto único ou conta fixa mensal
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => chooseMode('income')}
              className="flex items-center gap-4 p-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50 transition-colors text-left"
            >
              <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                <ArrowDownLeft className="w-6 h-6" />
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Nova Receita / Salário
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Entrada pontual ou salário recorrente
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => chooseMode('goal')}
              className="flex items-center gap-4 p-4 rounded-2xl border border-indigo-200/80 dark:border-indigo-900/50 bg-indigo-50/70 dark:bg-indigo-950/30 hover:bg-indigo-100/70 dark:hover:bg-indigo-950/50 transition-colors text-left"
            >
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Target className="w-6 h-6" />
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">Aportar em Meta</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Guardar dinheiro em um objetivo
                </p>
              </div>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Valor em destaque */}
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Valor (R$)
              </label>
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
            </div>

            {mode === 'goal' ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Escolha a meta
                  </label>
                  {goals.length === 0 ? (
                    <p className="text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-xl">
                      Nenhuma meta cadastrada ainda. Crie uma na aba Metas.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 max-h-40 overflow-y-auto">
                      {goals.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setSelectedGoalId(g.id)}
                          className={`flex items-center justify-between p-3 rounded-xl border text-left transition-colors ${
                            selectedGoalId === g.id
                              ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="flex items-center gap-2 font-medium text-sm">
                            <span className="text-lg">{g.icon}</span>
                            {g.name}
                          </span>
                          <span className="text-xs text-slate-500 tabular-nums">
                            {Math.min(100, Math.round((g.current_amount / g.target_amount) * 100))}%
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Data do aporte
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={registerAsExpense}
                    onChange={(e) => setRegisterAsExpense(e.target.checked)}
                    className="w-4 h-4 rounded accent-indigo-600"
                  />
                  <span className="text-sm text-slate-700 dark:text-slate-300">
                    Descontar do saldo do mês (registrar como aporte)
                  </span>
                </label>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Descrição curta
                  </label>
                  <input
                    type="text"
                    placeholder={
                      mode === 'income' ? 'Ex.: Salário, Freelance...' : 'Ex.: Mercado, Uber...'
                    }
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {editingTransaction?.type !== 'goal_contribution' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                      Categoria
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((cat) => {
                        const active = category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setCategory(cat.id)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                              active
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <CategoryIcon category={cat.id} className="w-3.5 h-3.5" />
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Data
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => {
                        setDate(e.target.value);
                        const d = Number(e.target.value.split('-')[2]);
                        if (d >= 1 && d <= 31) setDayOfMonth(d);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Status
                    </label>
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setStatus('paid')}
                        className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          status === 'paid'
                            ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                            : 'text-slate-500'
                        }`}
                      >
                        {mode === 'income' ? 'Recebido' : 'Pago'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatus('pending')}
                        className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          status === 'pending'
                            ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-sm'
                            : 'text-slate-500'
                        }`}
                      >
                        Pendente
                      </button>
                    </div>
                  </div>
                </div>

                {!editingTransaction && (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-2.5">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={repeatMonthly}
                        onChange={(e) => setRepeatMonthly(e.target.checked)}
                        className="w-4 h-4 rounded accent-indigo-600"
                      />
                      <Repeat className="w-4 h-4 text-indigo-500" />
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        Repetir todo mês (fixo)
                      </span>
                    </label>
                    {repeatMonthly && (
                      <div className="flex items-center gap-2 pl-6">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Dia de vencimento/recebimento:
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={31}
                          value={dayOfMonth}
                          onChange={(e) => setDayOfMonth(Number(e.target.value) || 1)}
                          className="w-16 px-2 py-1 text-center text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900"
                        />
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {error && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
            )}

            <button
              type="submit"
              className={`w-full py-3.5 rounded-2xl font-semibold text-white transition-all active:scale-[0.98] ${
                mode === 'income'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : mode === 'goal'
                  ? 'bg-indigo-600 hover:bg-indigo-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {editingTransaction
                ? 'Salvar Alterações'
                : mode === 'income'
                ? 'Registrar Receita'
                : mode === 'goal'
                ? 'Confirmar Aporte'
                : 'Registrar Despesa'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
