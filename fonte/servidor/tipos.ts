export type App = 'veio' | 'brincaz';
export type Situacao = 'ativo' | 'atrasado' | 'gratis' | 'cancelado' | 'bloqueado';

export interface Cliente {
  id: string;
  app: App;
  nome: string;
  cidade: string | null;
  whatsapp: string | null;
  email: string | null;
  situacao: Situacao;
  /** Nome do plano para mostrar: Mensal, Vitalício, Grátis, Teste, Liberado por você. */
  plano: string;
  /** Mensalidade em centavos, quando existe assinatura. */
  mensalidade: number | null;
  /** Renova em (ativo), vale até (cancelado/teste). */
  ate: string | null;
  /** Desde quando está sem pagar. */
  venceuEm: string | null;
  /** Quanto está em aberto, em centavos. */
  devendo: number;
  criadoEm: string;
  reembolsado: boolean;
  /** Plano pago no app, mas sem pagamento correspondente na Stripe. */
  semStripe: boolean;
  /** Conta do próprio dono: aparece na lista, mas não entra nos números. */
  sua: boolean;
  uso: Uso | null;
}

/** O que a conta já fez no app: só quantidades e datas. */
export interface Uso { ultimo: string; feitoEm: string | null; itens: Record<string, number> }

export interface Aviso { app: App; texto: string; contato: string | null }

/** Recado que o cliente mandou pelo app, com nota de 1 a 5 quando ele deu. */
export interface Avaliacao {
  id: string; app: App; tipo: string; nota: number | null; mensagem: string; status: string; criadoEm: string;
  nome: string; whatsapp: string | null; email: string | null; sua: boolean;
}

export interface Painel { clientes: Cliente[]; avaliacoes: Avaliacao[]; vitalicios: Record<App, number>; avisos: Aviso[]; geradoEm: string }

export interface ContaBruta {
  id: string; app: App; nome: string; cidade: string | null; whatsapp: string | null; email: string | null;
  plano: string; planoAte: string | null; testeAte: string | null; criadoEm: string;
  clienteStripe: string | null; assinaturaStripe: string | null; sua: boolean;
}
export interface AssinaturaBruta {
  id: string; app: App; cliente: string; contato: string | null; status: string; valor: number;
  periodoFim: string | null; vaiCancelar: boolean; encerradaEm: string | null; criadaEm: string;
}
export interface FaturaAberta { assinatura: string; valor: number; desde: string }
export interface VendaVitalicia { app: App; conta: string | null; contato: string | null; pago: number; reembolsado: number; em?: string | null }

/** Um dia do funil de um app: só quantidades. */
export interface DiaFunil { app: App; dia: string; paginas: number; daMeta: number; cadastros: number; vendas: number }
export interface Gasto { id: number; app: App | 'os_dois'; tipo: string; descricao: string; valor: number; dia: string }
/** Cliques e gasto por dia, direto da Meta. Null enquanto a conta de anúncios não estiver conectada. */
export type Anuncios = { app: App; dia: string; cliques: number; gasto: number }[] | null;
export interface Funil { dias: DiaFunil[]; contandoDesde: Record<App, string | null>; anuncios: Anuncios; semApp: CampanhaSemApp[]; metaErro: string | null; gastos: Gasto[]; geradoEm: string }
/** Campanha cujo nome não diz se é do VEIO ou do BRINCAZ: fica fora da soma e aparece na tela. */
export interface CampanhaSemApp { nome: string; gasto: number; cliques: number }
