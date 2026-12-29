import { Calendar, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Goal } from '../types/finance';
import {
  estimateMonthsRemaining,
  formatCurrency,
  formatDateBR,
} from '../utils/format';

interface GoalsViewProps {
  goals: Goal[];
  onCreateGoal: () => void;
  onEditGoal: (goal: Goal) => void;
  onContribute: (goal: Goal) => void;
  onDeleteGoal: (id: string) => void;
}

export function GoalsView({
  goals,
  onCreateGoal,
  onEditGoal,
  onContribute,
  onDeleteGoal,
}: GoalsViewProps) {
  const [filter, setFilter] = useState<'active' | 'completed'>('active');

  const activeGoals = goals.filter((g) => g.status === 'active');
  const completedGoals = goals.filter((g) => g.status === 'completed');
  const visibleGoals = filter === 'active' ? activeGoals : completedGoals;

  const totalSaved = goals.reduce((acc, g) => acc + g.current_amount, 0);
  const totalTarget = goals.reduce((acc, g) => acc + g.target_amount, 0);

  return (
    <div className="space-y-4 pb-6">
      {/* Resumo */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-soft flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total guardado em metas
          </p>
          <p className="text-2xl font-extrabold tabular-nums mt-0.5 text-slate-900 dark:text-slate-100">
            {formatCurrency(totalSaved)}
          </p>
          <p className="text-xs text-slate-400 tabular-nums mt-0.5">
            de {formatCurrency(totalTarget)} planejados
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateGoal}
          className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nova Meta
        </button>
      </section>

      {/* Tabs Ativas / Concluídas */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setFilter('active')}
          className={`py-2 rounded-xl text-xs font-semibold transition-colors ${
            filter === 'active'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-500'
          }`}
        >
          Ativas ({activeGoals.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('completed')}
          className={`py-2 rounded-xl text-xs font-semibold transition-colors ${
            filter === 'completed'
              ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
              : 'text-slate-500'
          }`}
        >
          Concluídas ({completedGoals.length})
        </button>
      </div>

      {/* Lista de cards */}
      {visibleGoals.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {filter === 'active'
              ? 'Nenhuma meta ativa no momento.'
              : 'Nenhuma meta concluída ainda.'}
          </p>
          {filter === 'active' && (
            <button
              type="button"
              onClick={onCreateGoal}
              className="mt-3 text-xs font-semibold text-indigo-600 hover:underline"
            >
              Criar minha primeira meta
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleGoals.map((goal) => {
            const pct = Math.min(
              100,
              Math.round((goal.current_amount / goal.target_amount) * 100)
            );
            const remaining = Math.max(0, goal.target_amount - goal.current_amount);
            const estimate = estimateMonthsRemaining(
              remaining,
              goal.monthly_contribution
            );

            return (
              <article
                key={goal.id}
                className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-soft space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-2xl shrink-0">
                      {goal.icon}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        {goal.name}
                        {goal.status === 'completed' && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        )}
                      </h3>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {formatCurrency(goal.current_amount)} de{' '}
                        {formatCurrency(goal.target_amount)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditGoal(goal)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600"
                      aria-label="Editar meta"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      aria-label="Excluir meta"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Barra de progresso */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
                      {pct}% concluído
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {remaining > 0 ? `Faltam ${formatCurrency(remaining)}` : 'Meta atingida!'}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        goal.status === 'completed' ? 'bg-emerald-500' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="text-[11px] text-slate-500 space-y-0.5">
                    <p>
                      Prazo estimado: <strong className="text-slate-700 dark:text-slate-300">{estimate}</strong>
                    </p>
                    {goal.target_date && (
                      <p className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> Alvo: {formatDateBR(goal.target_date)}
                      </p>
                    )}
                  </div>
                  {goal.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => onContribute(goal)}
                      className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-bold transition-colors"
                    >
                      + Adicionar dinheiro
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
