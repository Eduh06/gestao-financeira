import { HelpCircle, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface HelpItem {
  label: string;
  text: string;
}

export interface HelpContent {
  title: string;
  intro?: string;
  items: HelpItem[];
  tip?: string;
}

interface HelpTipProps {
  content: HelpContent;
  ariaLabel?: string;
  className?: string;
}

/**
 * Componente reutilizável de ajuda contextual (`?`).
 * Abre um modal leve e responsivo (mobile-first) sem deslocar o layout da tela.
 */
export function HelpTip({ content, ariaLabel, className = '' }: HelpTipProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={ariaLabel || `Ajuda sobre ${content.title}`}
        aria-expanded={open}
        title="Como funciona?"
        className={`inline-flex items-center justify-center p-1 rounded-full text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:text-indigo-400 dark:hover:bg-indigo-950/60 transition-colors shrink-0 ${className}`}
      >
        <HelpCircle className="w-[18px] h-[18px]" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={content.title}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 pb-7 sm:pb-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <HelpCircle className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {content.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar ajuda"
                className="p-1.5 -mr-1.5 -mt-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {content.intro && (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {content.intro}
              </p>
            )}

            <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              {content.items.map((item) => (
                <li
                  key={item.label}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60"
                >
                  <strong className="text-indigo-700 dark:text-indigo-300">{item.label}:</strong>{' '}
                  {item.text}
                </li>
              ))}
            </ul>

            {content.tip && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-indigo-50/70 dark:bg-indigo-950/30 p-3 rounded-xl border border-indigo-200/60 dark:border-indigo-900/50 leading-relaxed">
                <strong>Dica:</strong> {content.tip}
              </p>
            )}

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
