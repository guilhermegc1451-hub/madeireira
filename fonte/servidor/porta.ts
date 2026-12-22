// Única porta de Meus Apps. Confere quem está pedindo ANTES de ler qualquer dado.
import { STUDIO_CHAVE_PUBLICA, STUDIO_URL } from './config.js';
import { FalhaDeLeitura, coletar } from './coletar.js';

export const config = { maxDuration: 30 };

const responder = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), {
    status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });

/** Devolve null se é o Proprietário, ou o motivo da recusa. Quem responde é o banco do IDEAL STUDIO, não a tela. */
async function conferirDono(token: string): Promise<null | 401 | 403> {
  const cab = { apikey: STUDIO_CHAVE_PUBLICA, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const r = await fetch(`${STUDIO_URL}/auth/v1/user`, { headers: cab, signal: AbortSignal.timeout(8000) });
  if (r.status >= 500 || r.status === 429) throw new FalhaDeLeitura('O login do IDEAL STUDIO não respondeu. Tente de novo em instantes.');
  if (!r.ok) return 401;
  // "bootstrap" é a mesma consulta que o sistema faz ao entrar: devolve o nível de acesso da pessoa em cada área.
  const b = await fetch(`${STUDIO_URL}/rest/v1/rpc/bootstrap`, { method: 'POST', headers: cab, body: '{}', signal: AbortSignal.timeout(8000) });
  if (!b.ok) throw new FalhaDeLeitura('Não consegui conferir seu acesso. Tente de novo em instantes.');
  const areas = ((await b.json()) as { workspaces?: { slug?: string; role?: string }[] } | null)?.workspaces ?? [];
  return areas.some((a) => a.slug === 'personal' && a.role === 'owner') ? null : 403;
}

export async function GET(req: Request): Promise<Response> {
  const token = /^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!token) return responder(401, { erro: 'Entre de novo para continuar.' });
  try {
    const recusa = await conferirDono(token);
    if (recusa) {
      return responder(recusa, { erro: recusa === 403 ? 'Só o Proprietário vê esta parte.' : 'Sua sessão expirou. Entre de novo.' });
    }
    const chaves = {
      veio: process.env.VEIO_CHAVE_SECRETA?.trim() ?? '',
      brincaz: process.env.BRINCAZ_CHAVE_SECRETA?.trim() ?? '',
      stripe: process.env.STRIPE_CHAVE_LEITURA?.trim() ?? '',
    };
    const faltam = [!chaves.veio && 'VEIO_CHAVE_SECRETA', !chaves.brincaz && 'BRINCAZ_CHAVE_SECRETA', !chaves.stripe && 'STRIPE_CHAVE_LEITURA'].filter(Boolean);
    if (faltam.length) return responder(503, { erro: `Falta cadastrar na Vercel: ${faltam.join(', ')}. Depois, publique de novo.` });
    // Só aceita chave restrita e do modo real: a chave completa da Stripe poderia movimentar dinheiro.
    if (!chaves.stripe.startsWith('rk_live_')) return responder(503, { erro: 'A STRIPE_CHAVE_LEITURA precisa ser uma chave restrita do modo real (começa com rk_live_).' });
    return responder(200, await coletar(chaves));
  } catch (e) {
    if (e instanceof FalhaDeLeitura) return responder(502, { erro: e.message });
    console.error('painel falhou', e instanceof Error ? e.name : 'erro');
    return responder(502, { erro: 'Não consegui carregar agora. Tente de novo em instantes.' });
  }
}
