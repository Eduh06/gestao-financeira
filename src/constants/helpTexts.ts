import { HelpContent } from '../components/HelpTip';
import { TabId } from '../types/finance';

export const TAB_HELP: Record<TabId, HelpContent> = {
  home: {
    title: 'Como funciona o Início',
    intro:
      'Acompanhe o saldo real do mês e o que ainda está previsto para entrar ou sair.',
    items: [
      {
        label: 'Saldo Atual (Realizado)',
        text: 'Soma apenas o que já foi marcado como pago/recebido (Entradas − Despesas − Aportes em Metas).',
      },
      {
        label: 'Saldo Previsto (Projetado)',
        text: 'Inclui também lançamentos pendentes e dividendos anunciados para o mês.',
      },
      {
        label: 'Dar baixa com 1 toque',
        text: 'Toque no círculo ao lado de qualquer lançamento para alternar entre Pendente e Pago/Recebido.',
      },
      {
        label: 'Entradas Previstas',
        text: 'Reúne receitas pendentes e dividendos de FIIs/ações com Data Com e Data de Pagamento.',
      },
    ],
    tip: 'Use as setas < > no topo para navegar entre meses. Contas marcadas como "Repetir todo mês" são criadas automaticamente como pendentes.',
  },
  goals: {
    title: 'Como funcionam as Metas',
    intro:
      'Organize seus objetivos financeiros e acompanhe exatamente quanto falta para atingi-los.',
    items: [
      {
        label: 'Progresso e Prazo',
        text: 'Cada card mostra a porcentagem concluída, quanto falta e a estimativa de tempo (quanto falta ÷ aporte mensal).',
      },
      {
        label: 'Adicionar dinheiro',
        text: 'Soma o valor na meta e permite opcionalmente descontar do saldo do mês atual.',
      },
      {
        label: 'Ativas vs. Concluídas',
        text: 'Quando uma meta chega a 100%, ela vai automaticamente para a aba Concluídas.',
      },
    ],
    tip: 'Você pode criar ou editar qualquer meta clicando em "+ Nova Meta" ou no ícone de lápis no card.',
  },
  investments: {
    title: 'Como funciona a Carteira',
    intro:
      'Consolide sua Renda Fixa, FIIs e Ações e acompanhe sua agenda de dividendos.',
    items: [
      {
        label: 'Importar B3 (.xlsx/.csv)',
        text: 'Envie a planilha da Área do Investidor (B3/Hub3). Você revisa a prévia antes de confirmar e ativos iguais são atualizados sem duplicar.',
      },
      {
        label: 'Ativo Manual',
        text: 'Cadastre investimentos fora da B3, como CDB, LCI e LCA de bancos digitais.',
      },
      {
        label: 'Agenda de Proventos',
        text: 'Toque em "Atualizar" para buscar dividendos via brapi.dev (com cálculo por quantidade de cotas) e exibi-los no Início.',
      },
    ],
    tip: 'Se a API externa estiver offline ou sem token, o app avisa discretamente quando exibe valores estimados.',
  },
  simulator: {
    title: 'Como funciona o Simulador',
    intro:
      'Compare rendimentos estimados de Renda Fixa (% CDI) e Renda Variável (Ações/FIIs).',
    items: [
      {
        label: 'Renda Fixa (% CDI)',
        text: 'Busca a taxa CDI atual no Banco Central (série SGS 4389) e calcula rendimento bruto e líquido com IR regressivo (CDB) ou isento (LCI/LCA).',
      },
      {
        label: 'Ações & FIIs',
        text: 'Consulta cotação e últimos dividendos na brapi.dev e estima quanto você receberia por mês com base no valor ou número de cotas.',
      },
    ],
    tip: 'Dividendos passados não garantem rendimentos futuros. Use o simulador como referência de planejamento.',
  },
  annual: {
    title: 'Como funciona Resultados do Ano',
    intro: 'Visão consolidada do seu ano inteiro: economia, onde o dinheiro foi gasto, rendimentos, investimentos e metas.',
    items: [
      {
        label: 'Guardado / Saldo Líquido',
        text: 'Soma tudo o que entrou (incluindo dividendos pagos) menos as despesas pagas no ano selecionado.',
      },
      {
        label: 'Onde foi gasto o dinheiro',
        text: 'Agrupa todas as despesas pagas do ano por categoria (Moradia/Contas, Saúde/Remédios, Viagens, Alimentação etc.) e destaca seus maiores gastos.',
      },
      {
        label: 'Rendeu / Est. Ano',
        text: 'Combina a estimativa líquida anual da sua Renda Fixa (% CDI atual) com os proventos pagos e previstos do ano.',
      },
      {
        label: 'Metas Alcançadas',
        text: 'Mostra quantas metas chegaram a 100% e exatamente quanto ainda falta para bater o restante.',
      },
    ],
    tip: 'Use as setas < > ao lado do ano para comparar outros anos.',
  },
};

export const MODAL_HELP: Record<string, HelpContent> = {
  quickAdd: {
    title: 'Lançamento Rápido',
    intro: 'Registre despesas, receitas ou aportes em metas em poucos toques.',
    items: [
      {
        label: 'Status Pago vs. Pendente',
        text: 'Itens pagos/recebidos entram imediatamente no Saldo Atual. Pendentes aparecem apenas no Saldo Previsto.',
      },
      {
        label: 'Repetir todo mês (fixo)',
        text: 'Ideal para salário, aluguel, internet e seguro. O app gera esse lançamento como Pendente automaticamente ao abrir um novo mês.',
      },
      {
        label: 'Aportar em Meta',
        text: 'Soma na meta escolhida e permite descontar o valor do seu saldo do mês.',
      },
    ],
  },
  goalForm: {
    title: 'Como preencher a Meta',
    items: [
      {
        label: 'Valor alvo',
        text: 'Quanto você quer juntar no total para concluir esse objetivo.',
      },
      {
        label: 'Já guardado',
        text: 'Valor que você já separou hoje para essa meta.',
      },
      {
        label: 'Aporte mensal',
        text: 'Quanto pretende guardar por mês. Usamos esse valor para calcular o prazo estimado (quanto falta ÷ aporte mensal).',
      },
      {
        label: 'Data alvo (opcional)',
        text: 'Apenas uma referência visual de quando gostaria de atingir a meta.',
      },
    ],
    tip: 'Depois de salvar, use "+ Adicionar dinheiro" no card para registrar novos aportes.',
  },
  goalContribute: {
    title: 'Adicionar dinheiro na Meta',
    items: [
      {
        label: 'Valor do aporte',
        text: 'Use os atalhos rápidos (+ R$ 100, + R$ 250...) ou digite o valor exato que você guardou.',
      },
      {
        label: 'Criar saída no saldo do mês',
        text: 'Marcado: registra também uma saída do tipo "Aporte" no Início para manter seu saldo real atualizado. Desmarcado: altera apenas o valor da meta.',
      },
    ],
  },
  b3Import: {
    title: 'Importar Extrato / Posição B3',
    intro:
      'Compatível com arquivos .xlsx e .csv exportados da Área do Investidor (B3 / Hub3).',
    items: [
      {
        label: 'Mapeamento inteligente',
        text: 'Reconhece variações de cabeçalho como "Código de Negociação" ou "Produto", "Quantidade", "Preço Médio" e "Preço de Fechamento".',
      },
      {
        label: 'Prévia antes de salvar',
        text: 'Você pode desmarcar ativos ou corrigir a classe (FII, Ação ou Renda Fixa) antes de confirmar.',
      },
      {
        label: 'Sem duplicação (Upsert)',
        text: 'Ao reimportar, ativos com o mesmo ticker são atualizados em vez de duplicados.',
      },
    ],
  },
  investmentForm: {
    title: 'Cadastro Manual de Ativo',
    items: [
      {
        label: 'Renda Fixa',
        text: 'Informe o valor aplicado, o % do CDI e marque se é isento de IR (LCI, LCA, CRI ou CRA).',
      },
      {
        label: 'FII / Ação',
        text: 'Informe o ticker (ex.: MXRF11 ou PETR4), quantidade de cotas/ações e preço médio.',
      },
    ],
    tip: 'Se você informar um ticker que já existe na carteira, o sistema atualiza a posição sem duplicar.',
  },
};
