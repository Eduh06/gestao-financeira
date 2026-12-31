import { Bell, LogOut, ShieldCheck, Trash2, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  getNotificationPermission,
  NotificationPermissionState,
  requestNotificationPermission,
  sendTestNotification,
} from '../services/notificationService';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  email: string;
  isCloudMode: boolean;
  onSignOut: () => void;
  onDeleteAccount: () => Promise<void>;
}

export function AccountModal({
  open,
  onClose,
  email,
  isCloudMode,
  onSignOut,
  onDeleteAccount,
}: AccountModalProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermissionState>('default');
  const [notifMsg, setNotifMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setNotifPerm(getNotificationPermission());
    setNotifMsg('');
  }, [open]);

  if (!open) return null;

  const handleClose = () => {
    setConfirmingDelete(false);
    onClose();
  };

  const handleEnableNotifications = async () => {
    const result = await requestNotificationPermission();
    setNotifPerm(result);
    if (result === 'granted') {
      await sendTestNotification();
      setNotifMsg('Notificações ativadas! Enviamos um alerta de teste.');
    } else if (result === 'denied') {
      setNotifMsg('Bloqueadas no navegador. Libere nas configurações do site/app.');
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDeleteAccount();
      handleClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 pb-7 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Minha Conta
              </h2>
              <p className="text-xs text-slate-500 truncate">{email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 -mr-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Lembretes de vencimento */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Bell className="w-4 h-4 text-amber-500 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Lembretes de vencimento
                </p>
                <p className="text-[11px] text-slate-500">
                  Alerta 1 dia antes de faturas pendentes
                </p>
              </div>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                notifPerm === 'granted'
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                  : notifPerm === 'denied'
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                  : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
              }`}
            >
              {notifPerm === 'granted'
                ? 'Ativo'
                : notifPerm === 'denied'
                ? 'Bloqueado'
                : notifPerm === 'unsupported'
                ? 'Indisponível'
                : 'Inativo'}
            </span>
          </div>

          {notifPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void handleEnableNotifications()}
              className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
            >
              {notifPerm === 'granted' ? 'Enviar notificação de teste' : 'Ativar notificações'}
            </button>
          )}
          {notifMsg && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{notifMsg}</p>
          )}
        </div>

        <a
          href="/privacidade.html"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 text-sm font-medium transition-colors"
        >
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>Política de Privacidade (LGPD)</span>
        </a>

        {isCloudMode && (
          <button
            type="button"
            onClick={() => {
              handleClose();
              onSignOut();
            }}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sair da conta
          </button>
        )}

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          {!confirmingDelete ? (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Excluir minha conta e todos os dados
            </button>
          ) : (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 space-y-3">
              <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                <strong>Ação irreversível:</strong> isso apagará permanentemente seus lançamentos,
                metas, investimentos, dividendos e sua conta. Deseja continuar?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleConfirmDelete()}
                  className="py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  {deleting ? 'Excluindo...' : 'Confirmar exclusão'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
