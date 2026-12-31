import type { Session } from '@supabase/supabase-js';
import {
  Cloud,
  Moon,
  RotateCcw,
  Sun,
  User,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { AuthView } from './components/AuthView';
import { B3ImportModal } from './components/B3ImportModal';
import { BottomNav } from './components/BottomNav';
import { GoalContributeModal } from './components/GoalContributeModal';
import { GoalFormModal } from './components/GoalFormModal';
import { HelpTip } from './components/HelpTip';
import { InvestmentFormModal } from './components/InvestmentFormModal';
import { QuickAddModal } from './components/QuickAddModal';
import { DEFAULT_CDI_ANNUAL } from './constants/categories';
import { TAB_HELP } from './constants/helpTexts';
import { financeRepository } from './repositories/LocalFinanceRepository';
import { supabaseFinanceRepository } from './repositories/SupabaseFinanceRepository';
import { fetchCurrentCdiRate } from './services/bcbService';
import { syncPortfolioDividends } from './services/dividendSyncService';
import { checkAndNotifyDueBills } from './services/notificationService';
import { isSupabaseConfigured, supabase } from './services/supabaseClient';
import {
  FinanceDatabase,
  Goal,
  Investment,
  TabId,
  Transaction,
} from './types/finance';
import { getCurrentMonthKey, shiftMonthKey } from './utils/format';
import { AnnualView } from './views/AnnualView';
import { GoalsView } from './views/GoalsView';
import { HomeView } from './views/HomeView';
import { InvestmentsView } from './views/InvestmentsView';
import { SimulatorView } from './views/SimulatorView';

const THEME_STORAGE_KEY = 'meubolso_theme';
const CLOUD_CACHE_PREFIX = 'gf_cloud_cache_';

function createEmptyDatabase(): FinanceDatabase {
  return {
    user: { id: '', email: '', created_at: '' },
    transactions: [],
    recurring_rules: [],
    goals: [],
    investments: [],
    dividends: [],
    market_rates: {
      cdi_annual: {
        key: 'cdi_annual',
        value: DEFAULT_CDI_ANNUAL,
        updated_at: new Date().toISOString(),
      },
    },
    generated_months: [],
  };
}

function readCloudCache(userId: string): FinanceDatabase | null {
  try {
    const raw = localStorage.getItem(`${CLOUD_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FinanceDatabase;
    if (parsed && Array.isArray(parsed.transactions)) return parsed;
  } catch {
    // ignora cache inválido
  }
  return null;
}

function writeCloudCache(userId: string, data: FinanceDatabase): void {
  try {
    localStorage.setItem(`${CLOUD_CACHE_PREFIX}${userId}`, JSON.stringify(data));
  } catch {
    // ignora quota errors
  }
}

function clearCloudCache(userId: string): void {
  try {
    localStorage.removeItem(`${CLOUD_CACHE_PREFIX}${userId}`);
  } catch {
    // ignora
  }
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [forceLocalMode, setForceLocalMode] = useState(!isSupabaseConfigured);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const hasLoadedCloudRef = useRef(false);

  const isCloudMode = isSupabaseConfigured && !forceLocalMode && Boolean(session);

  // Nunca exibe dados de exemplo/demo quando o Supabase está ativo
  const [db, setDb] = useState<FinanceDatabase>(() => {
    if (isSupabaseConfigured) {
      return createEmptyDatabase();
    }
    const initialMonth = getCurrentMonthKey();
    return financeRepository.ensureMonthGenerated(initialMonth);
  });

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [monthKey, setMonthKey] = useState<string>(getCurrentMonthKey);
  const [annualYear, setAnnualYear] = useState<number>(() => new Date().getFullYear());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  // Modais
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [contributeGoal, setContributeGoal] = useState<Goal | null>(null);
  const [b3ModalOpen, setB3ModalOpen] = useState(false);
  const [addInvestmentOpen, setAddInvestmentOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  // Estado de integrações externas
  const [cdiRate, setCdiRate] = useState<number>(
    () => db.market_rates.cdi_annual?.value ?? DEFAULT_CDI_ANNUAL
  );
  const [cdiSource, setCdiSource] = useState<'live' | 'cache' | 'fallback'>('cache');
  const [refreshingCdi, setRefreshingCdi] = useState(false);
  const [syncingDividends, setSyncingDividends] = useState(false);
  const [syncStatusMessage, setSyncStatusMessage] = useState<string | null>(null);

  // Tema claro/escuro
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignora
    }
  }, [darkMode]);

  // Sessão Supabase Auth
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'TOKEN_REFRESHED' && nextSession) {
        return;
      }
      setSession((prev) => {
        if (prev?.user?.id === nextSession?.user?.id && Boolean(prev) === Boolean(nextSession)) {
          return prev;
        }
        if (!nextSession) {
          hasLoadedCloudRef.current = false;
        }
        return nextSession;
      });
      if (nextSession) {
        setForceLocalMode(false);
      }
    });

    return () => {
      subscription.subscription.unsubscribe();
    };
  }, []);

  // Recarrega dados do Supabase com timeout de segurança e sem travar a tela
  const reloadCloud = useCallback(
    async (targetMonth = monthKey) => {
      if (!session?.user) return;
      setCloudSyncing(true);
      setCloudError(null);
      try {
        const userId = session.user.id;
        const email = session.user.email ?? `${userId}@gestaofinanceira.local`;

        const withTimeout = <T,>(promise: Promise<T>, ms = 10000): Promise<T> =>
          new Promise<T>((resolve, reject) => {
            const timer = window.setTimeout(
              () => reject(new Error('Tempo esgotado ao conectar com o Supabase. Verifique sua internet.')),
              ms
            );
            promise
              .then((v) => {
                window.clearTimeout(timer);
                resolve(v);
              })
              .catch((e) => {
                window.clearTimeout(timer);
                reject(e);
              });
          });

        const initial = await withTimeout(supabaseFinanceRepository.loadAll(userId, email));
        let latest = initial;
        if (!initial.generated_months.includes(targetMonth)) {
          await withTimeout(
            supabaseFinanceRepository.ensureMonthGenerated(userId, targetMonth, initial)
          );
          latest = await withTimeout(supabaseFinanceRepository.loadAll(userId, email));
        }
        hasLoadedCloudRef.current = true;
        setDb(latest);
        writeCloudCache(userId, latest);
        if (latest.market_rates.cdi_annual?.value) {
          setCdiRate(latest.market_rates.cdi_annual.value);
        }
      } catch (err) {
        setCloudError(
          err instanceof Error ? err.message : 'Erro ao sincronizar com o Supabase.'
        );
      } finally {
        setCloudSyncing(false);
      }
    },
    [session, monthKey]
  );

  useEffect(() => {
    if (isCloudMode && session?.user) {
      const cached = readCloudCache(session.user.id);
      if (cached) {
        setDb(cached);
        if (cached.market_rates.cdi_annual?.value) {
          setCdiRate(cached.market_rates.cdi_annual.value);
        }
      } else {
        setDb(createEmptyDatabase());
      }
      void reloadCloud(monthKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCloudMode, session?.user?.id]);

  // Atualiza taxa CDI do BCB
  const handleRefreshCdi = useCallback(async () => {
    setRefreshingCdi(true);
    try {
      const cached = db.market_rates.cdi_annual;
      const result = await fetchCurrentCdiRate(cached);
      setCdiRate(result.rate);
      setCdiSource(result.source);
      if (result.source === 'live') {
        const rateObj = {
          key: 'cdi_annual' as const,
          value: result.rate,
          updated_at: result.updatedAt,
        };
        if (isCloudMode) {
          await supabaseFinanceRepository.setMarketRate(rateObj);
        } else {
          setDb(financeRepository.setMarketRate(rateObj));
        }
      }
    } finally {
      setRefreshingCdi(false);
    }
  }, [isCloudMode, db.market_rates.cdi_annual]);

  useEffect(() => {
    void handleRefreshCdi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Verifica faturas pendentes que vencem amanhã ou hoje e dispara notificação
  useEffect(() => {
    if (db.transactions.length > 0) {
      void checkAndNotifyDueBills(db.transactions);
    }
  }, [db.transactions]);

  const runCloudMutation = async (fn: () => Promise<void>, nextMonth = monthKey) => {
    if (!session?.user) return;
    setCloudError(null);
    try {
      await fn();
      await reloadCloud(nextMonth);
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Erro ao salvar no Supabase.');
    }
  };

  const handleShiftMonth = (delta: number) => {
    const nextMonth = shiftMonthKey(monthKey, delta);
    setMonthKey(nextMonth);
    if (isCloudMode && session?.user) {
      void reloadCloud(nextMonth);
    } else {
      setDb(financeRepository.ensureMonthGenerated(nextMonth));
    }
  };

  const handleSaveTransaction = (
    tx: Omit<Transaction, 'id' | 'user_id'>,
    repeatMonthly: boolean,
    dayOfMonth: number
  ) => {
    if (isCloudMode && session?.user) {
      void runCloudMutation(() =>
        supabaseFinanceRepository.addTransaction(
          session.user.id,
          tx,
          repeatMonthly,
          dayOfMonth
        )
      );
    } else {
      setDb(financeRepository.addTransaction(tx, repeatMonthly, dayOfMonth));
    }
  };

  const handleUpdateTransaction = (id: string, patch: Partial<Transaction>) => {
    if (isCloudMode) {
      void runCloudMutation(() => supabaseFinanceRepository.updateTransaction(id, patch));
    } else {
      setDb(financeRepository.updateTransaction(id, patch));
    }
    setEditingTransaction(null);
  };

  const handleToggleTxStatus = (id: string) => {
    const target = db.transactions.find((t) => t.id === id);
    if (!target) return;
    if (isCloudMode) {
      const nextStatus = target.status === 'paid' ? 'pending' : 'paid';
      void runCloudMutation(() =>
        supabaseFinanceRepository.updateTransaction(id, { status: nextStatus })
      );
    } else {
      setDb(financeRepository.toggleTransactionStatus(id));
    }
  };

  const handleDeleteTransaction = (id: string) => {
    if (isCloudMode) {
      void runCloudMutation(() => supabaseFinanceRepository.deleteTransaction(id));
    } else {
      setDb(financeRepository.deleteTransaction(id));
    }
  };

  const handleSaveGoal = (
    goalData: Omit<Goal, 'id' | 'user_id' | 'status'>,
    id?: string
  ) => {
    if (isCloudMode && session?.user) {
      if (id) {
        const existing = db.goals.find((g) => g.id === id);
        if (existing) {
          void runCloudMutation(() =>
            supabaseFinanceRepository.updateGoal(id, goalData, existing)
          );
        }
      } else {
        void runCloudMutation(() =>
          supabaseFinanceRepository.addGoal(session.user.id, goalData)
        );
      }
    } else {
      if (id) {
        setDb(financeRepository.updateGoal(id, goalData));
      } else {
        setDb(financeRepository.addGoal(goalData));
      }
    }
    setEditingGoal(null);
  };

  const handleContributeGoal = (
    goalId: string,
    amount: number,
    registerAsExpense: boolean,
    date: string
  ) => {
    if (isCloudMode && session?.user) {
      const goal = db.goals.find((g) => g.id === goalId);
      if (goal) {
        void runCloudMutation(() =>
          supabaseFinanceRepository.contributeToGoal(
            session.user.id,
            goal,
            amount,
            registerAsExpense,
            date
          )
        );
      }
    } else {
      setDb(financeRepository.contributeToGoal(goalId, amount, registerAsExpense, date));
    }
  };

  const handleDeleteGoal = (id: string) => {
    if (isCloudMode) {
      void runCloudMutation(() => supabaseFinanceRepository.deleteGoal(id));
    } else {
      setDb(financeRepository.deleteGoal(id));
    }
  };

  const handleImportInvestments = (
    items: Array<Omit<Investment, 'id' | 'user_id' | 'updated_at'>>
  ) => {
    if (isCloudMode && session?.user) {
      void runCloudMutation(() =>
        supabaseFinanceRepository.upsertInvestments(session.user.id, items)
      );
    } else {
      setDb(financeRepository.upsertInvestments(items));
    }
    setSyncStatusMessage(`${items.length} ativo(s) importado(s)/atualizado(s) com sucesso.`);
  };

  const handleAddSingleInvestment = (
    item: Omit<Investment, 'id' | 'user_id' | 'updated_at'>
  ) => {
    if (isCloudMode && session?.user) {
      void runCloudMutation(() =>
        supabaseFinanceRepository.upsertInvestments(session.user.id, [item])
      );
    } else {
      setDb(financeRepository.upsertInvestments([item]));
    }
  };

  const handleDeleteInvestment = (id: string) => {
    if (isCloudMode) {
      void runCloudMutation(() => supabaseFinanceRepository.deleteInvestment(id));
    } else {
      setDb(financeRepository.deleteInvestment(id));
    }
  };

  const handleSyncDividends = async () => {
    setSyncingDividends(true);
    setSyncStatusMessage(null);
    try {
      const result = await syncPortfolioDividends(db.investments);
      if (result.dividends.length > 0) {
        if (isCloudMode && session?.user) {
          await supabaseFinanceRepository.upsertDividends(session.user.id, result.dividends);
          await reloadCloud(monthKey);
        } else {
          setDb(financeRepository.upsertDividends(result.dividends));
        }
      }
      if (result.liveCount > 0 && result.estimatedCount === 0) {
        setSyncStatusMessage(
          `Proventos atualizados ao vivo (${result.liveCount} ativo(s) via brapi.dev).`
        );
      } else if (result.liveCount > 0) {
        setSyncStatusMessage(
          `${result.liveCount} ativo(s) ao vivo e ${result.estimatedCount} estimado(s) por limite da API.`
        );
      } else {
        setSyncStatusMessage(
          `API indisponível ou sem token: exibindo ${result.estimatedCount} projeção(ões) estimada(s).`
        );
      }
    } finally {
      setSyncingDividends(false);
    }
  };

  const handleToggleDividendStatus = (id: string) => {
    const target = db.dividends.find((d) => d.id === id);
    if (!target) return;
    if (isCloudMode) {
      const nextStatus = target.status === 'paid' ? 'announced' : 'paid';
      void runCloudMutation(() =>
        supabaseFinanceRepository.toggleDividendStatus(id, nextStatus)
      );
    } else {
      setDb(financeRepository.toggleDividendStatus(id));
    }
  };

  const handleResetDemo = () => {
    if (window.confirm('Restaurar dados iniciais de exemplo?')) {
      setDb(financeRepository.resetDemoData());
      setMonthKey(getCurrentMonthKey());
      setSyncStatusMessage(null);
    }
  };

  const handleSignOut = async () => {
    if (session?.user) {
      clearCloudCache(session.user.id);
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setDb(isSupabaseConfigured ? createEmptyDatabase() : financeRepository.loadAll());
  };

  const handleDeleteAccount = async () => {
    if (isCloudMode && session?.user) {
      clearCloudCache(session.user.id);
      await supabaseFinanceRepository.deleteAccountAndData(session.user.id);
      if (supabase) {
        await supabase.auth.signOut();
      }
      setSession(null);
    }
    setDb(isSupabaseConfigured ? createEmptyDatabase() : financeRepository.resetDemoData());
    setMonthKey(getCurrentMonthKey());
  };

  // Tela de login quando Supabase estiver configurado e sem sessão ativa
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950 text-sm text-slate-500">
        Verificando sessão...
      </div>
    );
  }

  if (isSupabaseConfigured && !session && !forceLocalMode) {
    return <AuthView />;
  }

  const tabTitles: Record<TabId, string> = {
    home: 'GestãoFinanceira',
    goals: 'Metas',
    investments: 'Investimentos',
    simulator: 'Simulador',
    annual: 'Resultados do Ano',
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="mx-auto w-full max-w-lg min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 sm:shadow-xl sm:border-x sm:border-slate-200/70 dark:sm:border-slate-800/80">
        {/* Header compacto */}
        <header className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/60 dark:border-slate-800/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-base font-extrabold leading-tight tracking-tight truncate">
                  {tabTitles[activeTab]}
                </h1>
                <HelpTip content={TAB_HELP[activeTab]} />
              </div>
              <p className="text-[10px] font-medium text-slate-400 truncate flex items-center gap-1">
                {isCloudMode ? (
                  <>
                    <Cloud
                      className={`w-3 h-3 shrink-0 ${
                        cloudSyncing
                          ? 'text-indigo-400 animate-pulse'
                          : 'text-emerald-500'
                      }`}
                    />
                    <span className="truncate">
                      {cloudSyncing ? 'Sincronizando...' : session?.user.email}
                    </span>
                  </>
                ) : (
                  'Armazenamento local • MVP'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isCloudMode ? (
              <button
                type="button"
                onClick={() => setAccountModalOpen(true)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                title="Minha conta e privacidade"
                aria-label="Minha conta"
              >
                <User className="w-4 h-4" />
              </button>
            ) : isSupabaseConfigured ? (
              <button
                type="button"
                onClick={() => setForceLocalMode(false)}
                className="px-2.5 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 text-[11px] font-bold"
              >
                Entrar
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetDemo}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                title="Restaurar dados de exemplo"
                aria-label="Restaurar dados de exemplo"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
              title={darkMode ? 'Ativar modo claro' : 'Ativar modo escuro'}
              aria-label="Alternar tema"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Conteúdo */}
        <main className="flex-1 px-4 pt-4 pb-24 space-y-3">
          {cloudError && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300">
              {cloudError}
            </div>
          )}

          {activeTab === 'home' && (
            <HomeView
              monthKey={monthKey}
              onShiftMonth={handleShiftMonth}
              transactions={db.transactions}
              dividends={db.dividends}
              onToggleStatus={handleToggleTxStatus}
              onEditTransaction={(tx) => {
                setEditingTransaction(tx);
                setQuickAddOpen(true);
              }}
              onDeleteTransaction={handleDeleteTransaction}
              onToggleDividendStatus={handleToggleDividendStatus}
            />
          )}

          {activeTab === 'goals' && (
            <GoalsView
              goals={db.goals}
              onCreateGoal={() => {
                setEditingGoal(null);
                setGoalModalOpen(true);
              }}
              onEditGoal={(goal) => {
                setEditingGoal(goal);
                setGoalModalOpen(true);
              }}
              onContribute={(goal) => setContributeGoal(goal)}
              onDeleteGoal={handleDeleteGoal}
            />
          )}

          {activeTab === 'investments' && (
            <InvestmentsView
              investments={db.investments}
              dividends={db.dividends}
              onOpenB3Import={() => setB3ModalOpen(true)}
              onOpenAddInvestment={() => setAddInvestmentOpen(true)}
              onDeleteInvestment={handleDeleteInvestment}
              onSyncDividends={handleSyncDividends}
              onToggleDividendStatus={handleToggleDividendStatus}
              syncStatusMessage={syncStatusMessage}
              syncingDividends={syncingDividends}
            />
          )}

          {activeTab === 'simulator' && (
            <SimulatorView
              cdiRate={cdiRate}
              cdiSource={cdiSource}
              onRefreshCdi={handleRefreshCdi}
              refreshingCdi={refreshingCdi}
            />
          )}

          {activeTab === 'annual' && (
            <AnnualView
              year={annualYear}
              onShiftYear={(delta) => setAnnualYear((y) => y + delta)}
              transactions={db.transactions}
              goals={db.goals}
              investments={db.investments}
              dividends={db.dividends}
              cdiRate={cdiRate}
            />
          )}
        </main>

        <BottomNav
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onOpenQuickAdd={() => {
            setEditingTransaction(null);
            setQuickAddOpen(true);
          }}
        />
      </div>

      {/* Modais */}
      <QuickAddModal
        open={quickAddOpen}
        onClose={() => {
          setQuickAddOpen(false);
          setEditingTransaction(null);
        }}
        goals={db.goals}
        editingTransaction={editingTransaction}
        onSaveTransaction={handleSaveTransaction}
        onUpdateTransaction={handleUpdateTransaction}
        onContributeGoal={handleContributeGoal}
      />

      <GoalFormModal
        open={goalModalOpen}
        onClose={() => {
          setGoalModalOpen(false);
          setEditingGoal(null);
        }}
        editingGoal={editingGoal}
        onSave={handleSaveGoal}
      />

      <GoalContributeModal
        goal={contributeGoal}
        onClose={() => setContributeGoal(null)}
        onConfirm={handleContributeGoal}
      />

      <B3ImportModal
        open={b3ModalOpen}
        onClose={() => setB3ModalOpen(false)}
        onConfirmImport={handleImportInvestments}
      />

      <InvestmentFormModal
        open={addInvestmentOpen}
        onClose={() => setAddInvestmentOpen(false)}
        onSave={handleAddSingleInvestment}
      />

      <AccountModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        email={session?.user.email ?? db.user.email}
        isCloudMode={isCloudMode}
        onSignOut={() => void handleSignOut()}
        onDeleteAccount={handleDeleteAccount}
      />
    </div>
  );
}
