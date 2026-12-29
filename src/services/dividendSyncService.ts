import { Dividend, Investment } from '../types/finance';
import { getCurrentMonthKey, clampDayInMonth } from '../utils/format';
import { fetchTickerQuote } from './brapiService';

export interface DividendSyncResult {
  dividends: Array<Omit<Dividend, 'id' | 'user_id'>>;
  liveCount: number;
  estimatedCount: number;
}

/**
 * Varre ativos de renda variável (FIIs e Ações) na carteira, consulta a brapi.dev
 * e calcula o valor previsto: quantidade * dividendo_por_cota.
 */
export async function syncPortfolioDividends(
  investments: Investment[]
): Promise<DividendSyncResult> {
  const variableAssets = investments.filter(
    (inv) => inv.asset_class === 'fii' || inv.asset_class === 'stock'
  );

  const monthKey = getCurrentMonthKey();
  const dividends: Array<Omit<Dividend, 'id' | 'user_id'>> = [];
  let liveCount = 0;
  let estimatedCount = 0;

  for (const asset of variableAssets) {
    const data = await fetchTickerQuote(asset.ticker);
    if (data.source === 'live') {
      liveCount++;
    } else {
      estimatedCount++;
    }

    const latestRecent = data.dividends[0];
    if (latestRecent && latestRecent.paymentDate >= `${monthKey}-01`) {
      dividends.push({
        ticker: asset.ticker,
        amount_per_share: Number(latestRecent.rate.toFixed(4)),
        total_amount: Number((asset.quantity * latestRecent.rate).toFixed(2)),
        com_date: latestRecent.lastDatePrior,
        payment_date: latestRecent.paymentDate,
        status:
          latestRecent.paymentDate <= new Date().toISOString().slice(0, 10)
            ? 'paid'
            : 'announced',
      });
    } else if (data.lastMonthlyDividend > 0) {
      // Estima próximo provento mensal para FIIs ou projeção mensal quando não houver evento futuro na API
      const comDate = clampDayInMonth(monthKey, 15);
      const paymentDate = clampDayInMonth(monthKey, 25);
      dividends.push({
        ticker: asset.ticker,
        amount_per_share: Number(data.lastMonthlyDividend.toFixed(4)),
        total_amount: Number((asset.quantity * data.lastMonthlyDividend).toFixed(2)),
        com_date: comDate,
        payment_date: paymentDate,
        status: 'announced',
      });
    }
  }

  return { dividends, liveCount, estimatedCount };
}
