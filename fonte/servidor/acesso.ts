// Resposta padrão e conferência de quem está pedindo, usadas por todas as portas.
import { STUDIO_CHAVE_PUBLICA, STUDIO_URL } from './config.js';
import { FalhaDeLeitura } from './coletar.js';

export const responder = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), {
    status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });

/** Devolve null se é o Proprietário, ou o motivo da recusa. Quem responde é o banco do IDEAL STUDIO, não a tela. */
export async function conferirDono(token: string): Promise<null | 401 | 403> {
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

export const lerToken = (req: Request) => /^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(req.headers.get('authorization') ?? '')?.[1];
