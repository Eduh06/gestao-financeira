import { BarChart3, Calculator, Home, Plus, Target, TrendingUp } from 'lucide-react';
import { TabId } from '../types/finance';

interface BottomNavProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  onOpenQuickAdd: () => void;
}

interface NavButtonProps {
  label: string;
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
}

function NavButton({ label, active, onClick, icon }: NavButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-xl transition-colors min-h-[54px] ${
        active
          ? 'text-indigo-600 dark:text-indigo-400'
          : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
      }`}
      aria-current={active ? 'page' : undefined}
    >
      {icon}
      <span
        className={`text-[10px] leading-[1.1] text-center ${
          active ? 'font-bold' : 'font-medium'
        }`}
      >
        {label}
      </span>
    </button>
  );
}

export function BottomNav({ activeTab, onTabChange, onOpenQuickAdd }: BottomNavProps) {
  return (
    <>
      {/* Botão flutuante + posicionado com segurança acima da barra inferior */}
      <div className="fixed bottom-[82px] left-1/2 -translate-x-1/2 w-full max-w-lg pointer-events-none z-40 flex justify-end px-4">
        <button
          type="button"
          onClick={onOpenQuickAdd}
          aria-label="Novo lançamento rápido"
          className="pointer-events-auto w-14 h-14 rounded-full bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white shadow-fab flex items-center justify-center transition-all ring-4 ring-white/90 dark:ring-slate-900/90"
        >
          <Plus className="w-7 h-7" strokeWidth={2.5} />
        </button>
      </div>

      {/* Barra inferior fixa com 5 abas isoladas e simétricas */}
      <nav
        aria-label="Navegação principal"
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 shadow-nav safe-bottom"
      >
        <div className="grid grid-cols-5 items-center px-1 pt-1">
          <NavButton
            label="Início"
            active={activeTab === 'home'}
            onClick={() => onTabChange('home')}
            icon={<Home className="w-5 h-5" strokeWidth={activeTab === 'home' ? 2.4 : 1.9} />}
          />
          <NavButton
            label="Metas"
            active={activeTab === 'goals'}
            onClick={() => onTabChange('goals')}
            icon={<Target className="w-5 h-5" strokeWidth={activeTab === 'goals' ? 2.4 : 1.9} />}
          />
          <NavButton
            label="Carteira"
            active={activeTab === 'investments'}
            onClick={() => onTabChange('investments')}
            icon={
              <TrendingUp
                className="w-5 h-5"
                strokeWidth={activeTab === 'investments' ? 2.4 : 1.9}
              />
            }
          />
          <NavButton
            label="Simulador"
            active={activeTab === 'simulator'}
            onClick={() => onTabChange('simulator')}
            icon={
              <Calculator
                className="w-5 h-5"
                strokeWidth={activeTab === 'simulator' ? 2.4 : 1.9}
              />
            }
          />
          <NavButton
            label="Resultados do Ano"
            active={activeTab === 'annual'}
            onClick={() => onTabChange('annual')}
            icon={
              <BarChart3
                className="w-5 h-5"
                strokeWidth={activeTab === 'annual' ? 2.4 : 1.9}
              />
            }
          />
        </div>
      </nav>
    </>
  );
}
