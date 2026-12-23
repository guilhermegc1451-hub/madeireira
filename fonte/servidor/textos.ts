// O que cada notificação diz. Sem rede: só texto.
import type { App } from './tipos.js';

export type Tipo = 'cadastro' | 'pagamento' | 'atraso' | 'avaliacao' | 'suporte';
export interface Mensagem { titulo: string; texto: string; marca: string; app?: App }
export interface Pendente { id: number; tipo: Tipo; conta: string; detalhe: string | null; nome: string | null; sua: boolean }
/** Quantos já se cadastraram e quantos já usaram, sem as contas do dono. */
export interface Placar { total: number; usaram: number }

export const NOME: Record<App, string> = { veio: 'VEIO', brincaz: 'BRINCAZ' };

/** Quem não informou o nome fica com o e-mail ou "Minha empresa". */
const semNome = (n: string | null) => !n?.trim() || n.includes('@') || /^minha (empresa|loja|locadora)$/i.test(n.trim());
export const quemE = (n: string | null) => (semNome(n) ? 'Um cliente' : n!.trim());

export function redigir(app: App, p: Pendente, placar: Placar | null): Mensagem {
  const site = NOME[app], quem = quemE(p.nome), base = { marca: `${app}-${p.id}`, app };
  if (p.tipo === 'pagamento') {
    return { ...base, titulo: `${quem} ${p.detalhe === 'vitalicio' ? 'comprou o Vitalício' : 'assinou o Mensal'} do ${site}`, texto: 'Pagamento confirmado' };
  }
  if (p.tipo === 'avaliacao') {
    const oque = ({ elogio: 'um elogio', sugestao: 'uma sugestão', problema: 'um problema' } as Record<string, string>)[p.detalhe ?? ''] ?? 'um recado';
    return { ...base, titulo: `${quem} mandou ${oque} no ${site}`, texto: 'Toque para ler em Avaliações' };
  }
  if (p.tipo === 'suporte') return { ...base, titulo: `${quem} pediu ajuda no ${site}`, texto: 'Toque para responder em Suporte' };
  const usou = app === 'veio' ? 'orçamento' : 'reserva';
  const conta = placar && placar.total > 0
    ? `É o ${placar.total}º cadastro${placar.usaram > 0 ? `, e ${placar.usaram} já ${placar.usaram === 1 ? 'fez' : 'fizeram'} ${usou}` : ''}` : 'Acabou de criar uma conta';
  if (!semNome(p.nome)) return { ...base, titulo: `${quem} se cadastrou no ${site}`, texto: conta };
  return { ...base, titulo: `Novo cadastro no ${site}`, texto: p.nome?.includes('@') ? `${p.nome.trim()} · ${conta.replace('É', 'é')}` : `Ainda sem nome · ${conta.replace('É', 'é')}` };
}
