// Supabase Edge Function (Cron diário sugerido: "0 11 * * *" - 08:00 BRT)
// Identifica todas as faturas/despesas com status = 'pending' que vencem AMANHÃ
// e prepara o disparo de lembretes (Web Push / e-mail HTTPS).
// Para implantar: supabase functions deploy due-date-reminders

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

function getTomorrowISO(): string {
  const now = new Date();
  // Ajusta para UTC-3 (Brasília)
  now.setHours(now.getHours() - 3);
  now.setDate(now.getDate() + 1);
  return now.toISOString().slice(0, 10);
}

Deno.serve(async () => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (!supabaseUrl || !serviceKey) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Missing Supabase env vars' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  const tomorrow = getTomorrowISO();

  const { data: dueBills, error } = await supabase
    .from('transactions')
    .select('id, user_id, description, amount, date')
    .eq('type', 'expense')
    .eq('status', 'pending')
    .eq('date', tomorrow);

  if (error) {
    return new Response(
      JSON.stringify({ ok: false, error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const reminders = (dueBills ?? []).map((bill) => ({
    transaction_id: bill.id,
    user_id: bill.user_id,
    title: 'Lembrete de vencimento (amanhã)',
    body: `"${bill.description}" (R$ ${Number(bill.amount).toFixed(2).replace('.', ',')}) vence amanhã.`,
    due_date: bill.date,
  }));

  // Integração de envio (ex.: Resend HTTPS para e-mail ou Web Push VAPID)
  // pode consumir `reminders` + `public.push_subscriptions` aqui.

  return new Response(
    JSON.stringify({ ok: true, targetDate: tomorrow, count: reminders.length, reminders }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
});
