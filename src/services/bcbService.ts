import { DEFAULT_CDI_ANNUAL } from '../constants/categories';
import { MarketRate } from '../types/finance';
import { parseBrazilianNumber } from '../utils/format';

export interface CdiFetchResult {
  rate: number;
  source: 'live' | 'cache' | 'fallback';
  updatedAt: string;
}

const BCB_CDI_SERIES_URL =
  'https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados/ultimos/1?formato=json';

interface BcbEntry {
  data: string;
  valor: string;
}

/**
 * Busca a taxa CDI anualizada (série SGS 4389 do Banco Central do Brasil).
 * Trata CORS/timeout com fallback gracioso para o último valor em cache ou padrão.
 */
export async function fetchCurrentCdiRate(
  cachedRate?: MarketRate | null
): Promise<CdiFetchResult> {
  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);

    const response = await fetch(BCB_CDI_SERIES_URL, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    window.clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = (await response.json()) as BcbEntry[];
    if (Array.isArray(data) && data.length > 0) {
      const parsed = parseBrazilianNumber(data[0].valor);
      if (parsed > 0 && parsed < 100) {
        return {
          rate: Number(parsed.toFixed(2)),
          source: 'live',
          updatedAt: new Date().toISOString(),
        };
      }
    }
    throw new Error('Resposta inválida da API BCB');
  } catch {
    if (cachedRate && cachedRate.value > 0) {
      return {
        rate: cachedRate.value,
        source: 'cache',
        updatedAt: cachedRate.updated_at,
      };
    }
    return {
      rate: DEFAULT_CDI_ANNUAL,
      source: 'fallback',
      updatedAt: new Date().toISOString(),
    };
  }
}

/**
 * Tabela regressiva de IR para Renda Fixa (CDB / Tesouro / LC).
 * LCI e LCA são isentos de IR para pessoa física.
 */
export function getFixedIncomeIrRate(days: number, isTaxExempt: boolean): number {
  if (isTaxExempt) return 0;
  if (days <= 180) return 0.225;
  if (days <= 360) return 0.2;
  if (days <= 720) return 0.175;
  return 0.15;
}

export interface FixedIncomeSimulation {
  principal: number;
  cdiAnnual: number;
  cdiPercentage: number;
  effectiveAnnualRate: number;
  grossMonthly: number;
  netMonthly: number;
  grossAnnual: number;
  netAnnual: number;
  irMonthlyRate: number;
  irAnnualRate: number;
  projection: Array<{ month: string; bruto: number; liquido: number }>;
}

export function simulateFixedIncome(
  principal: number,
  cdiAnnual: number,
  cdiPercentage: number,
  isTaxExempt: boolean
): FixedIncomeSimulation {
  const safePrincipal = Math.max(0, principal);
  const effectiveAnnualRate = (cdiAnnual / 100) * (cdiPercentage / 100);
  const monthlyRate = Math.pow(1 + effectiveAnnualRate, 1 / 12) - 1;

  const grossMonthly = safePrincipal * monthlyRate;
  const irMonthlyRate = getFixedIncomeIrRate(30, isTaxExempt);
  const netMonthly = grossMonthly * (1 - irMonthlyRate);

  const grossAnnual = safePrincipal * effectiveAnnualRate;
  const irAnnualRate = getFixedIncomeIrRate(365, isTaxExempt);
  const netAnnual = grossAnnual * (1 - irAnnualRate);

  const projection: Array<{ month: string; bruto: number; liquido: number }> = [];
  for (let m = 0; m <= 12; m++) {
    const grossAcc = safePrincipal * Math.pow(1 + monthlyRate, m);
    const grossProfit = grossAcc - safePrincipal;
    const irRate = getFixedIncomeIrRate(Math.max(1, m * 30), isTaxExempt);
    const netAcc = safePrincipal + grossProfit * (1 - irRate);
    projection.push({
      month: m === 0 ? 'Hoje' : `${m}m`,
      bruto: Number(grossAcc.toFixed(2)),
      liquido: Number(netAcc.toFixed(2)),
    });
  }

  return {
    principal: safePrincipal,
    cdiAnnual,
    cdiPercentage,
    effectiveAnnualRate,
    grossMonthly,
    netMonthly,
    grossAnnual,
    netAnnual,
    irMonthlyRate,
    irAnnualRate,
    projection,
  };
}
