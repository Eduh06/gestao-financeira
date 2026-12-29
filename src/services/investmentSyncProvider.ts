import { AssetClass } from '../types/finance';

export interface SyncedPortfolioPosition {
  ticker: string;
  asset_class: AssetClass;
  quantity: number;
  average_price: number;
  cdi_percentage: number | null;
  is_tax_exempt: boolean;
}

export interface InvestmentSyncResult {
  provider: string;
  syncedAt: string;
  positions: SyncedPortfolioPosition[];
  status: 'ok' | 'not_configured';
  message: string;
}

/**
 * Adapter desacoplado para Fase 2 (Open Finance: Pluggy, Belvo, Klavi).
 * Permite plugar novos provedores sem alterar o banco de dados ou a interface.
 */
export interface InvestmentSyncProvider {
  readonly name: string;
  syncPortfolio(userId: string): Promise<InvestmentSyncResult>;
}

export class OpenFinanceStubProvider implements InvestmentSyncProvider {
  readonly name = 'Open Finance (Fase 2)';

  async syncPortfolio(userId: string): Promise<InvestmentSyncResult> {
    void userId;
    return {
      provider: this.name,
      syncedAt: new Date().toISOString(),
      positions: [],
      status: 'not_configured',
      message:
        'Integração Open Finance (Pluggy/Belvo/Klavi) preparada via adapter. No MVP, utilize "Importar Planilha B3".',
    };
  }
}

export const defaultInvestmentSyncProvider: InvestmentSyncProvider =
  new OpenFinanceStubProvider();
