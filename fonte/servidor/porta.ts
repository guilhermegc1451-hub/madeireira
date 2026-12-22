// Única porta de Meus Apps. Confere quem está pedindo ANTES de ler qualquer dado.
import { conferirDono, lerToken, responder } from './acesso.js';
import { FalhaDeLeitura, coletar } from './coletar.js';

export const config = { maxDuration: 30 };

export async function GET(req: Request): Promise<Response> {
  const token = lerToken(req);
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
