// Supabase Edge Function (Cron diário sugerido: "0 11 * * *" - 08:00 BRT)
// Atualiza a taxa CDI anual (API SGS 4389 do BCB) e proventos anunciados na brapi.dev.
// Para implantar: supabase functions deploy daily-market-sync

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const BCB_CDI_URL =
  'https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados/ultimos/1?formato=json';

Deno.serve(async () => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const brapiToken = Deno.env.get('BRAPI_TOKEN') ?? '';

  if (!supabaseUrl || !serviceKey) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Missing Supabase env vars' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const supabase = createClient(supabaseUrl, serviceKey);

  // 1. Atualiza taxa CDI
  let cdiUpdated: number | null = null;
  try {
    const res = await fetch(BCB_CDI_URL);
    if (res.ok) {
      const data = await res.json();
      const rawValue = String(data?.[0]?.valor ?? '').replace(',', '.');
      const parsed = Number(rawValue);
      if (Number.isFinite(parsed) && parsed > 0) {
        cdiUpdated = parsed;
        await supabase.from('market_rates').upsert({
          key: 'cdi_annual',
          value: parsed,
          updated_at: new Date().toISOString(),
        });
      }
    }
  } catch (err) {
    console.error('Erro ao buscar CDI:', err);
  }

  // 2. Consulta proventos dos ativos de renda variável cadastrados
  const { data: investments } = await supabase
    .from('investments')
    .select('user_id, ticker, quantity, asset_class')
    .in('asset_class', ['fii', 'stock']);

  let dividendsUpserted = 0;

  if (investments && investments.length > 0) {
    for (const inv of investments) {
      try {
        const params = new URLSearchParams({ dividends: 'true' });
        if (brapiToken) params.set('token', brapiToken);
        const res = await fetch(
          `https://brapi.dev/api/quote/${encodeURIComponent(inv.ticker)}?${params.toString()}`
        );
        if (!res.ok) continue;
        const json = await res.json();
        const latest = json?.results?.[0]?.dividendsData?.cashDividends?.[0];
        if (!latest || !latest.rate) continue;

        const comDate = String(latest.lastDatePrior ?? new Date().toISOString()).slice(0, 10);
        const paymentDate = String(latest.paymentDate ?? comDate).slice(0, 10);
        const rate = Number(latest.rate);
        const total = Number((Number(inv.quantity) * rate).toFixed(2));

        await supabase.from('dividends').upsert(
          {
            user_id: inv.user_id,
            ticker: inv.ticker,
            amount_per_share: rate,
            total_amount: total,
            com_date: comDate,
            payment_date: paymentDate,
            status: paymentDate <= new Date().toISOString().slice(0, 10) ? 'paid' : 'announced',
          },
          { onConflict: 'user_id,ticker,com_date,payment_date' }
        );
        dividendsUpserted++;
      } catch (err) {
        console.error(`Erro no ticker ${inv.ticker}:`, err);
      }
    }
  }

  return new Response(
    JSON.stringify({ ok: true, cdiUpdated, dividendsUpserted }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
});
