import { Transaction } from '../types/finance';
import { formatCurrency } from '../utils/format';

const NOTIFIED_STORAGE_KEY = 'gf_notified_due_dates_v1';

export type NotificationPermissionState = NotificationPermission | 'unsupported';

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function getTomorrowISO(): string {
  const now = new Date();
  now.setDate(now.getDate() + 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getNotifiedMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

function saveNotifiedMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignora
  }
}

async function showSystemNotification(title: string, body: string, tag: string): Promise<void> {
  if (getNotificationPermission() !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag,
          data: { url: '/' },
        });
        return;
      }
    }
    new Notification(title, {
      body,
      icon: '/icons/icon-192.png',
      tag,
    });
  } catch {
    // Alguns navegadores bloqueiam Notification fora de contexto seguro
  }
}

export async function sendTestNotification(): Promise<boolean> {
  const perm = await requestNotificationPermission();
  if (perm !== 'granted') return false;
  await showSystemNotification(
    'GestãoFinanceira — Lembrete de teste',
    'Tudo certo! Você receberá alertas 1 dia antes do vencimento das suas faturas.',
    'gf-test-reminder'
  );
  return true;
}

/**
 * Dispara notificações locais (no máximo 1 vez por dia por fatura) para
 * despesas pendentes que vencem amanhã ou hoje.
 */
export async function checkAndNotifyDueBills(transactions: Transaction[]): Promise<number> {
  if (getNotificationPermission() !== 'granted') return 0;

  const today = getLocalTodayISO();
  const tomorrow = getTomorrowISO();
  const notified = getNotifiedMap();

  const dueBills = transactions.filter(
    (t) =>
      t.type === 'expense' &&
      t.status === 'pending' &&
      (t.date === tomorrow || t.date === today)
  );

  let sent = 0;
  for (const bill of dueBills) {
    const key = `${bill.id}_${bill.date}`;
    if (notified[key] === today) continue;

    const whenText = bill.date === today ? 'vence HOJE' : 'vence AMANHÃ';
    await showSystemNotification(
      `Lembrete de fatura (${whenText})`,
      `"${bill.description}" (${formatCurrency(bill.amount)}) ${whenText}. Toque para dar baixa.`,
      `gf-due-${bill.id}`
    );
    notified[key] = today;
    sent++;
  }

  if (sent > 0) {
    saveNotifiedMap(notified);
  }
  return sent;
}
