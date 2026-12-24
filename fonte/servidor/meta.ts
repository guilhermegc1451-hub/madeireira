// Cliques e gasto por dia, direto da conta de anúncios. Só GET, com chave ads_read: não mexe em campanha.
import { META_CONTA, META_DESDE } from './config.js';
import type { Anuncios, App, CampanhaSemApp } from './tipos.js';

export interface LeituraMeta { anuncios: Anuncios; semApp: CampanhaSemApp[]; metaErro: string | null }
const VERSAO = 'v25.0', CAMPOS = 'campaign_id,campaign_name,spend,inline_link_clicks,account_currency';
const VAZIA = (metaErro: string | null): LeituraMeta => ({ anuncios: null, semApp: [], metaErro });

class ErroMeta extends Error {}
const recado = (codigo: number) =>
  codigo === 190 ? 'A chave da Meta não vale mais. Gere outra e troque na Vercel.'
    : [10, 200, 272, 294].includes(codigo) || codigo === 100 ? 'A chave da Meta não tem acesso a esta conta de anúncios.'
      : [4, 17, 613, 80000, 80004].includes(codigo) ? 'A Meta pediu uma pausa nas consultas. Volta sozinho em alguns minutos.'
        : 'A Meta não respondeu agora. Tento de novo em instantes.';

/** O nome da campanha diz de qual app ela é. Com os dois nomes, ou nenhum, não dá para saber. */
export function appDaCampanha(nome: string): App | null {
  const n = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const v = /(^|[^a-z])veio(app)?([^a-z]|$)/.test(n), b = n.includes('brincaz');
  return v === b ? null : v ? 'veio' : 'brincaz';
}

async function buscar(chave: string, ate: string): Promise<any[]> {
  const linhas: any[] = [];
  let depois = '';
  for (let p = 0; p < 20; p++) {
    const q = new URLSearchParams({ level: 'campaign', time_increment: '1', fields: CAMPOS, limit: '500', time_range: JSON.stringify({ since: META_DESDE, until: ate }) });
    if (depois) q.set('after', depois);
    const r = await fetch(`https://graph.facebook.com/${VERSAO}/act_${META_CONTA}/insights?${q}`, { headers: { Authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(12_000), redirect: 'error' }).catch(() => null);
    const c = await r?.json().catch(() => null) as any;
    if (!r?.ok || !Array.isArray(c?.data)) {
      console.error('meta recusou', r?.status ?? 'sem resposta', c?.error?.code ?? '', c?.error?.error_subcode ?? '');
      throw new ErroMeta(recado(Number(c?.error?.code ?? 0)));
    }
    linhas.push(...c.data);
    depois = c.paging?.next ? c.paging?.cursors?.after ?? '' : '';
    if (!depois) return linhas;
  }
  throw new ErroMeta('A conta de anúncios tem registros demais para carregar de uma vez.');
}

export function separar(linhas: any[]): LeituraMeta {
  if (linhas.some((l) => l.account_currency && l.account_currency !== 'BRL')) return VAZIA('A conta de anúncios não está em reais, então não somei o gasto.');
  const dias = new Map<string, { app: App; dia: string; cliques: number; gasto: number }>();
  const fora = new Map<string, CampanhaSemApp>();
  for (const l of linhas) {
    const gasto = Math.round(Number(l.spend ?? 0) * 100) || 0, cliques = Number(l.inline_link_clicks ?? 0) || 0, nome = String(l.campaign_name ?? 'Sem nome'), app = appDaCampanha(nome);
    if (!app) { const f = fora.get(l.campaign_id) ?? { nome, gasto: 0, cliques: 0 }; f.gasto += gasto; f.cliques += cliques; fora.set(l.campaign_id, f); continue; }
    const k = `${app}:${l.date_start}`, d = dias.get(k) ?? { app, dia: l.date_start, cliques: 0, gasto: 0 };
    d.cliques += cliques; d.gasto += gasto; dias.set(k, d);
  }
  return { anuncios: [...dias.values()], semApp: [...fora.values()].filter((f) => f.gasto > 0).sort((a, b) => b.gasto - a.gasto), metaErro: null };
}

// A Meta limita as consultas: pergunta a cada 5 minutos. Depois de uma falha, tenta de novo em 1 minuto e mantém o último número bom.
let boa: LeituraMeta | null = null, proxima = 0, atual: Promise<LeituraMeta> | null = null;
export function lerMeta(chave: string, hoje: string): Promise<LeituraMeta> {
  if (!chave) return Promise.resolve(VAZIA(null));
  if (atual && Date.now() < proxima) return atual;
  proxima = Date.now() + 300_000;
  atual = buscar(chave, hoje).then((l) => (boa = separar(l))).catch((e) => {
    proxima = Date.now() + 60_000;
    const metaErro = e instanceof ErroMeta ? e.message : recado(0);
    return boa ? { ...boa, metaErro } : VAZIA(metaErro);
  });
  return atual;
}
