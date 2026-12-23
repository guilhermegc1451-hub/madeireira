// Liga, ajusta, testa e desliga as notificações de um celular. Só o Proprietário.
import { conferirDono, lerToken, responder } from './acesso.js';
import { FalhaDeLeitura } from './coletar.js';
import { TIPOS, chaveDo, chavesDeEnvio, enderecoValido, enviar, rpc, type Aparelho } from './push.js';

async function atender(req: Request): Promise<Response> {
  const token = lerToken(req);
  if (!token) return responder(401, { erro: 'Entre de novo para continuar.' });
  try {
    const recusa = await conferirDono(token);
    if (recusa) return responder(recusa, { erro: recusa === 403 ? 'Só o Proprietário vê esta parte.' : 'Sua sessão expirou. Entre de novo.' });
    if (!chaveDo('veio')) return responder(503, { erro: 'Falta cadastrar na Vercel: VEIO_CHAVE_SECRETA.' });
    if (req.method === 'GET') return responder(200, { chave: (await chavesDeEnvio()).publicKey });

    const texto = await req.text();
    if (texto.length > 4000) return responder(413, { erro: 'Pedido inválido.' });
    let p: { acao?: string; endpoint?: unknown; p256dh?: unknown; auth?: unknown; tipos?: unknown };
    try { p = JSON.parse(texto) ?? {}; } catch { return responder(400, { erro: 'Pedido inválido.' }); }
    if (!enderecoValido(p.endpoint)) return responder(400, { erro: 'Este navegador não é compatível. Use o Chrome.' });
    const endpoint = p.endpoint;

    if (p.acao === 'desligar') { await rpc('veio', 'painel_aparelho_remover', { p_endpoint: endpoint }); return responder(200, { ok: true }); }
    if (p.acao === 'salvar') {
      const b64 = /^[A-Za-z0-9_-]{16,200}={0,2}$/;
      if (typeof p.p256dh !== 'string' || typeof p.auth !== 'string' || !b64.test(p.p256dh) || !b64.test(p.auth) || !Array.isArray(p.tipos)) return responder(400, { erro: 'Pedido inválido.' });
      const tipos = TIPOS.filter((t) => (p.tipos as unknown[]).includes(t));
      await rpc('veio', 'painel_aparelho_salvar', { p_endpoint: endpoint, p_p256dh: p.p256dh, p_auth: p.auth, p_tipos: tipos });
      return responder(200, { ok: true, tipos });
    }
    const a = (await rpc<Aparelho[]>('veio', 'painel_aparelhos')).find((x) => x.endpoint === endpoint);
    if (p.acao === 'estado') return responder(200, { ligado: Boolean(a), tipos: a?.tipos ?? [] });
    if (p.acao === 'testar' && a) {
      const r = await enviar(a, { titulo: 'Teste: os avisos estão funcionando', texto: 'A logo ao lado mostra de qual site veio', marca: 'teste', app: 'veio' }, await chavesDeEnvio());
      return r === 'ok' ? responder(200, { ok: true }) : responder(502, { erro: 'Não consegui enviar o teste. Desligue e ative de novo.' });
    }
    return responder(400, { erro: 'Ative as notificações primeiro.' });
  } catch (e) {
    if (e instanceof FalhaDeLeitura) return responder(502, { erro: e.message });
    console.error('avisos falhou', e instanceof Error ? e.name : 'erro');
    return responder(502, { erro: 'Não consegui agora. Tente de novo em instantes.' });
  }
}
export { atender as GET, atender as POST };
