// Conversas do suporte do VEIO: lista, lê, responde e encerra. Só o Proprietário.
import { conferirDono, lerToken, responder } from './acesso.js';
import { FalhaDeLeitura, cabSupabase } from './coletar.js';
import { VEIO_URL } from './config.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function banco(funcao: string, corpo: unknown = {}): Promise<unknown> {
  const r = await fetch(`${VEIO_URL}/rest/v1/rpc/${funcao}`, {
    method: 'POST', headers: { ...cabSupabase(process.env.VEIO_CHAVE_SECRETA?.trim() ?? ''), 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo), signal: AbortSignal.timeout(8000),
  });
  if (r.status === 404) throw new FalhaDeLeitura('O suporte ainda não foi ligado no VEIO.');
  if (!r.ok) throw new FalhaDeLeitura(`O banco do VEIO não aceitou o pedido (${r.status}).`);
  return r.json();
}

export async function POST(req: Request): Promise<Response> {
  const token = lerToken(req);
  if (!token) return responder(401, { erro: 'Entre de novo para continuar.' });
  try {
    const recusa = await conferirDono(token);
    if (recusa) return responder(recusa, { erro: recusa === 403 ? 'Só o Proprietário vê esta parte.' : 'Sua sessão expirou. Entre de novo.' });
    if (!process.env.VEIO_CHAVE_SECRETA?.trim()) return responder(503, { erro: 'Falta cadastrar na Vercel: VEIO_CHAVE_SECRETA.' });

    const bruto = await req.text();
    if (bruto.length > 10_000) return responder(413, { erro: 'A mensagem ficou grande demais.' });
    let p: { acao?: unknown; id?: unknown; texto?: unknown };
    try { p = JSON.parse(bruto) ?? {}; } catch { return responder(400, { erro: 'Pedido inválido.' }); }

    if (p.acao === 'listar') return responder(200, { conversas: await banco('painel_suporte') });
    if (typeof p.id !== 'string' || !UUID.test(p.id)) return responder(400, { erro: 'Pedido inválido.' });
    if (p.acao === 'ver') return responder(200, { mensagens: await banco('painel_suporte_ver', { p_id: p.id }) });
    if (p.acao === 'encerrar') return responder(200, { ok: await banco('painel_suporte_resolver', { p_id: p.id }) });
    if (p.acao === 'responder') {
      const texto = typeof p.texto === 'string' ? p.texto.trim() : '';
      if (!texto || texto.length > 2000) return responder(400, { erro: 'Escreva uma mensagem de até 2.000 letras.' });
      return (await banco('painel_suporte_responder', { p_id: p.id, p_texto: texto })) ? responder(200, { ok: true }) : responder(404, { erro: 'Essa conversa não existe mais.' });
    }
    return responder(400, { erro: 'Pedido inválido.' });
  } catch (e) {
    if (e instanceof FalhaDeLeitura) return responder(502, { erro: e.message });
    console.error('suporte falhou', e instanceof Error ? e.name : 'erro');
    return responder(502, { erro: 'Não consegui agora. Tente de novo em instantes.' });
  }
}
