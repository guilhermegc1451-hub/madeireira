// Notificações do celular (Web Push). As chaves de envio nascem sozinhas na primeira vez e ficam no banco do VEIO.
import * as webpush from 'web-push';
import { BRINCAZ_URL, VEIO_URL } from './config.js';
import { FalhaDeLeitura, cabSupabase } from './coletar.js';
import type { App } from './tipos.js';

export const TIPOS = ['cadastro', 'pagamento', 'atraso', 'avaliacao'] as const;
export type Tipo = (typeof TIPOS)[number];
export interface Aparelho { endpoint: string; p256dh: string; auth: string; tipos: string[] }
export interface Mensagem { titulo: string; texto: string; marca: string }

export const chaveDo = (app: App) => process.env[app === 'veio' ? 'VEIO_CHAVE_SECRETA' : 'BRINCAZ_CHAVE_SECRETA']?.trim() ?? '';

export async function rpc<T>(app: App, funcao: string, corpo: unknown = {}): Promise<T> {
  const r = await fetch(`${app === 'veio' ? VEIO_URL : BRINCAZ_URL}/rest/v1/rpc/${funcao}`, {
    method: 'POST', headers: { ...cabSupabase(chaveDo(app)), 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new FalhaDeLeitura(`O banco do ${app === 'veio' ? 'VEIO' : 'BRINCAZ'} não aceitou o pedido (${r.status}).`);
  return (r.status === 204 ? null : await r.json()) as T;
}

type Chaves = { publicKey: string; privateKey: string };
export async function chavesDeEnvio(): Promise<Chaves> {
  return (await rpc<Chaves | null>('veio', 'painel_push_chaves')) ?? rpc<Chaves>('veio', 'painel_push_chaves', { p_novas: webpush.generateVAPIDKeys() });
}

// Só servidores de notificação conhecidos: o servidor nunca chama um endereço qualquer.
const SERVIDORES = [/^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
export function enderecoValido(e: unknown): e is string {
  if (typeof e !== 'string' || e.length > 1000) return false;
  try { const u = new URL(e); return u.protocol === 'https:' && !u.port && SERVIDORES.some((s) => s.test(u.hostname)); } catch { return false; }
}

/** 'ok' chegou ao servidor de notificações; 'sumiu' o celular desinstalou ou bloqueou; 'falhou' vale tentar depois. */
export async function enviar(a: Aparelho, m: Mensagem, k: Chaves): Promise<'ok' | 'sumiu' | 'falhou'> {
  try {
    const d = webpush.generateRequestDetails({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(m), {
      TTL: 86_400, urgency: 'high', vapidDetails: { subject: 'https://madideal.vercel.app', ...k },
    });
    const h = Object.fromEntries(Object.entries(d.headers).filter(([n]) => n.toLowerCase() !== 'content-length').map(([n, v]) => [n, String(v)]));
    const r = await fetch(d.endpoint, { method: 'POST', headers: h, body: new Uint8Array(d.body as Buffer), signal: AbortSignal.timeout(8000), redirect: 'error' });
    if (r.ok) return 'ok';
    if (r.status === 404 || r.status === 410) return 'sumiu';
    console.error('notificação recusada', r.status);
  } catch (e) { console.error('notificação falhou', e instanceof Error ? e.name : 'erro'); }
  return 'falhou';
}
