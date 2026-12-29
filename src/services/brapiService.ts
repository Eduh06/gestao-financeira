export interface DividendEvent {
  rate: number;
  lastDatePrior: string; // YYYY-MM-DD (Data Com)
  paymentDate: string; // YYYY-MM-DD
  label?: string;
}

export interface TickerMarketData {
  ticker: string;
  shortName: string;
  price: number;
  changePercent: number;
  lastMonthlyDividend: number;
  annualDividendPerShare: number;
  dividends: DividendEvent[];
  source: 'live' | 'estimated';
}

const ESTIMATED_MARKET_FALLBACK: Record<string, Omit<TickerMarketData, 'source'>> = {
  MXRF11: {
    ticker: 'MXRF11',
    shortName: 'Maxi Renda FII',
    price: 9.95,
    changePercent: 0.42,
    lastMonthlyDividend: 0.09,
    annualDividendPerShare: 1.08,
    dividends: [],
  },
  HGLG11: {
    ticker: 'HGLG11',
    shortName: 'CSHG Logística FII',
    price: 159.8,
    changePercent: -0.18,
    lastMonthlyDividend: 1.1,
    annualDividendPerShare: 13.2,
    dividends: [],
  },
  XPML11: {
    ticker: 'XPML11',
    shortName: 'XP Malls FII',
    price: 108.5,
    changePercent: 0.65,
    lastMonthlyDividend: 0.92,
    annualDividendPerShare: 11.04,
    dividends: [],
  },
  KNRI11: {
    ticker: 'KNRI11',
    shortName: 'Kinea Renda Imob. FII',
    price: 148.2,
    changePercent: 0.12,
    lastMonthlyDividend: 1.0,
    annualDividendPerShare: 12.0,
    dividends: [],
  },
  PETR4: {
    ticker: 'PETR4',
    shortName: 'Petrobras PN',
    price: 37.85,
    changePercent: 1.15,
    lastMonthlyDividend: 0.48,
    annualDividendPerShare: 5.76,
    dividends: [],
  },
  ITSA4: {
    ticker: 'ITSA4',
    shortName: 'Itaúsa PN',
    price: 10.12,
    changePercent: 0.3,
    lastMonthlyDividend: 0.075,
    annualDividendPerShare: 0.9,
    dividends: [],
  },
  BBAS3: {
    ticker: 'BBAS3',
    shortName: 'Banco do Brasil ON',
    price: 27.4,
    changePercent: 0.55,
    lastMonthlyDividend: 0.23,
    annualDividendPerShare: 2.76,
    dividends: [],
  },
  VALE3: {
    ticker: 'VALE3',
    shortName: 'Vale ON',
    price: 58.9,
    changePercent: -0.74,
    lastMonthlyDividend: 0.42,
    annualDividendPerShare: 5.04,
    dividends: [],
  },
};

interface BrapiDividendRaw {
  rate?: number;
  lastDatePrior?: string;
  paymentDate?: string;
  label?: string;
}

interface BrapiResultRaw {
  symbol?: string;
  shortName?: string;
  longName?: string;
  regularMarketPrice?: number;
  regularMarketChangePercent?: number;
  dividendsData?: {
    cashDividends?: BrapiDividendRaw[];
  };
}

function normalizeIsoDate(raw?: string): string {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const datePart = raw.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return datePart;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

/**
 * Consulta cotação e proventos na brapi.dev usando VITE_BRAPI_TOKEN quando disponível.
 * Possui fallback gracioso para nunca quebrar a UI em caso de rate-limit ou offline.
 */
export async function fetchTickerQuote(ticker: string): Promise<TickerMarketData> {
  const cleanTicker = ticker.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const token = import.meta.env.VITE_BRAPI_TOKEN as string | undefined;

  if (!cleanTicker) {
    throw new Error('Informe um ticker válido (ex.: MXRF11 ou PETR4).');
  }

  try {
    const params = new URLSearchParams({ dividends: 'true' });
    if (token && token.trim()) {
      params.set('token', token.trim());
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5500);

    const response = await fetch(
      `https://brapi.dev/api/quote/${encodeURIComponent(cleanTicker)}?${params.toString()}`,
      { signal: controller.signal }
    );
    window.clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const json = (await response.json()) as { results?: BrapiResultRaw[] };
    const result = json.results?.[0];

    if (!result || !result.regularMarketPrice) {
      throw new Error('Ticker não encontrado');
    }

    const cashDividends = result.dividendsData?.cashDividends ?? [];
    const mappedDividends: DividendEvent[] = cashDividends
      .filter((d) => typeof d.rate === 'number' && d.rate > 0)
      .slice(0, 12)
      .map((d) => ({
        rate: Number(d.rate),
        lastDatePrior: normalizeIsoDate(d.lastDatePrior),
        paymentDate: normalizeIsoDate(d.paymentDate || d.lastDatePrior),
        label: d.label,
      }));

    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    const oneYearAgoIso = oneYearAgo.toISOString().slice(0, 10);

    const lastYearSum = mappedDividends
      .filter((d) => d.paymentDate >= oneYearAgoIso)
      .reduce((acc, d) => acc + d.rate, 0);

    const annualDividendPerShare =
      lastYearSum > 0
        ? lastYearSum
        : mappedDividends.length > 0
        ? mappedDividends[0].rate * 12
        : result.regularMarketPrice * 0.08;

    return {
      ticker: cleanTicker,
      shortName: result.shortName || result.longName || cleanTicker,
      price: Number(result.regularMarketPrice),
      changePercent: Number(result.regularMarketChangePercent ?? 0),
      lastMonthlyDividend: Number((annualDividendPerShare / 12).toFixed(4)),
      annualDividendPerShare: Number(annualDividendPerShare.toFixed(4)),
      dividends: mappedDividends,
      source: 'live',
    };
  } catch {
    const preset = ESTIMATED_MARKET_FALLBACK[cleanTicker];
    if (preset) {
      return { ...preset, source: 'estimated' };
    }

    const isFii = cleanTicker.endsWith('11');
    const estimatedPrice = isFii ? 100 : 25;
    const estimatedYield = isFii ? 0.1 : 0.07;
    const annual = estimatedPrice * estimatedYield;

    return {
      ticker: cleanTicker,
      shortName: `${cleanTicker} (Estimado)`,
      price: estimatedPrice,
      changePercent: 0,
      lastMonthlyDividend: Number((annual / 12).toFixed(4)),
      annualDividendPerShare: Number(annual.toFixed(4)),
      dividends: [],
      source: 'estimated',
    };
  }
}
