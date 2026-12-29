import * as XLSX from 'xlsx';
import { AssetClass, B3PreviewRow } from '../types/finance';
import { generateId, parseBrazilianNumber } from '../utils/format';

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function extractTicker(raw: string): string {
  const cleaned = raw.trim().toUpperCase();
  // Exemplos da B3: "MXRF11 - MAXI RENDA FII" -> "MXRF11"
  const match = cleaned.match(/\b([A-Z]{4}\d{1,2})\b/);
  if (match) return match[1];
  return cleaned.split(/[\s-]/)[0].replace(/[^A-Z0-9]/g, '');
}

function inferAssetClass(ticker: string, rawProduct: string): AssetClass {
  const normProduct = normalizeHeader(rawProduct);
  if (
    normProduct.includes('fii') ||
    normProduct.includes('fundo imobiliario') ||
    normProduct.includes('imob') ||
    ticker.endsWith('11')
  ) {
    return 'fii';
  }
  if (
    normProduct.includes('cdb') ||
    normProduct.includes('lci') ||
    normProduct.includes('lca') ||
    normProduct.includes('tesouro') ||
    normProduct.includes('debenture')
  ) {
    return 'fixed_income';
  }
  return 'stock';
}

const TICKER_KEYS = [
  'codigo de negociacao',
  'codigo',
  'ticker',
  'ativo',
  'produto',
  'papel',
  'sigla',
];

const QTY_KEYS = [
  'quantidade',
  'qtd',
  'qtde',
  'quantidade disponivel',
  'saldo',
  'cotas',
];

const PRICE_KEYS = [
  'preco medio',
  'preco de fechamento',
  'preco unitario',
  'valor unitario',
  'preco',
  'cotacao',
  'pm',
];

const TOTAL_KEYS = [
  'valor atualizado',
  'valor total',
  'posicao',
  'financeiro',
  'total',
];

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const candidate of candidates) {
    const exact = headers.findIndex((h) => h === candidate);
    if (exact !== -1) return exact;
  }
  for (const candidate of candidates) {
    const partial = headers.findIndex((h) => h.includes(candidate));
    if (partial !== -1) return partial;
  }
  return -1;
}

/**
 * Lê um arquivo .xlsx ou .csv exportado da Área do Investidor (B3 / Hub3)
 * com mapeamento tolerante a variações de cabeçalho.
 */
export async function parseB3Spreadsheet(file: File): Promise<B3PreviewRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('Planilha vazia ou sem abas legíveis.');
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  if (rows.length < 2) {
    throw new Error('A planilha não possui dados suficientes para importar.');
  }

  // Encontra a linha de cabeçalho nas primeiras 15 linhas (a B3 costuma ter título no topo)
  let headerRowIdx = -1;
  let headers: string[] = [];
  let tickerCol = -1;
  let qtyCol = -1;

  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const candidateHeaders = (rows[i] || []).map(normalizeHeader);
    const tIdx = findColumnIndex(candidateHeaders, TICKER_KEYS);
    const qIdx = findColumnIndex(candidateHeaders, QTY_KEYS);
    if (tIdx !== -1 && qIdx !== -1) {
      headerRowIdx = i;
      headers = candidateHeaders;
      tickerCol = tIdx;
      qtyCol = qIdx;
      break;
    }
  }

  if (headerRowIdx === -1) {
    throw new Error(
      'Não encontramos colunas reconhecíveis (ex.: "Código de Negociação" ou "Produto" e "Quantidade"). Verifique o arquivo.'
    );
  }

  const priceCol = findColumnIndex(headers, PRICE_KEYS);
  const totalCol = findColumnIndex(headers, TOTAL_KEYS);
  const productCol = findColumnIndex(headers, ['produto', 'nome', 'descricao']);

  const merged = new Map<string, B3PreviewRow>();

  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const row = rows[i] || [];
    const rawTickerCell = String(row[tickerCol] ?? '').trim();
    if (!rawTickerCell) continue;

    const ticker = extractTicker(rawTickerCell);
    if (!ticker || ticker.length < 3) continue;

    const quantity = parseBrazilianNumber(row[qtyCol]);
    if (quantity <= 0) continue;

    let averagePrice = priceCol !== -1 ? parseBrazilianNumber(row[priceCol]) : 0;
    if (averagePrice <= 0 && totalCol !== -1) {
      const total = parseBrazilianNumber(row[totalCol]);
      if (total > 0) averagePrice = total / quantity;
    }

    const rawName =
      productCol !== -1 ? String(row[productCol] ?? rawTickerCell) : rawTickerCell;
    const assetClass = inferAssetClass(ticker, rawName);

    const existing = merged.get(ticker);
    if (existing) {
      const totalCost =
        existing.quantity * existing.average_price + quantity * averagePrice;
      const newQty = existing.quantity + quantity;
      merged.set(ticker, {
        ...existing,
        quantity: Number(newQty.toFixed(4)),
        average_price: newQty > 0 ? Number((totalCost / newQty).toFixed(2)) : averagePrice,
      });
    } else {
      merged.set(ticker, {
        id: generateId('b3'),
        ticker,
        asset_class: assetClass,
        quantity: Number(quantity.toFixed(4)),
        average_price: Number(averagePrice.toFixed(2)),
        include: true,
        raw_name: rawName,
      });
    }
  }

  const result = Array.from(merged.values());
  if (result.length === 0) {
    throw new Error('Nenhum ativo válido encontrado na planilha.');
  }

  return result;
}
