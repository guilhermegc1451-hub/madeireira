// Decide a situação de cada cliente cruzando o banco do app com a Stripe. Sem rede: só regra.
import type { App, AssinaturaBruta, Aviso, Cliente, ContaBruta, FaturaAberta, Painel, VendaVitalicia } from './tipos.js';

const EM_DIA = ['active', 'trialing'];
const DEVENDO = ['past_due', 'unpaid'];
const viva = (a: AssinaturaBruta) => EM_DIA.includes(a.status) || DEVENDO.includes(a.status);
const ordem = (a: AssinaturaBruta) => (EM_DIA.includes(a.status) ? 0 : DEVENDO.includes(a.status) ? 1 : 2);
const NOME: Record<App, string> = { veio: 'VEIO', brincaz: 'BRINCAZ' };

export function montarPainel(
  contas: ContaBruta[], assinaturas: AssinaturaBruta[], faturas: FaturaAberta[], vendas: VendaVitalicia[], agora: Date,
): Painel {
  // "incomplete" é quem tentou assinar e o primeiro pagamento não passou: nunca foi cliente pagante.
  const validas = assinaturas.filter((a) => viva(a) || a.status === 'canceled');
  const usadas = new Set<string>();
  const avisos: Aviso[] = [];
  const vitalicios: Record<App, number> = { veio: 0, brincaz: 0 };

  const clientes = contas.map((c): Cliente => {
    const minhas = validas
      .filter((a) => a.app === c.app && (a.id === c.assinaturaStripe || (c.clienteStripe !== null && a.cliente === c.clienteStripe)))
      .sort((a, b) => ordem(a) - ordem(b) || b.criadaEm.localeCompare(a.criadaEm));
    minhas.forEach((a) => usadas.add(a.id));
    const sub = minhas[0];
    const venda = vendas.filter((v) => v.app === c.app && v.conta === c.id);
    const futuro = (d: string | null) => d !== null && new Date(d) > agora;

    const base: Cliente = {
      id: c.id, app: c.app, nome: c.nome, cidade: c.cidade, whatsapp: c.whatsapp, email: c.email, criadoEm: c.criadoEm, sua: c.sua,
      situacao: 'gratis', plano: 'Grátis', mensalidade: null, ate: null, venceuEm: null, devendo: 0, reembolsado: false, semStripe: false, uso: null,
    };

    if (c.plano === 'bloqueado') return { ...base, situacao: 'bloqueado', plano: 'Bloqueado' };
    if (c.plano === 'vitalicio') {
      if (sub && viva(sub) && !sub.vaiCancelar) avisos.push({ app: c.app, texto: `${c.nome} tem o Vitalício, mas a mensalidade continua sendo cobrada. Cancele a assinatura na Stripe.`, contato: c.email });
      return { ...base, situacao: 'ativo', plano: 'Vitalício', semStripe: !venda.some((v) => v.pago > v.reembolsado) };
    }
    if (c.plano === 'ativo') return { ...base, situacao: 'ativo', plano: 'Liberado por você' };

    if (sub && DEVENDO.includes(sub.status)) {
      const abertas = faturas.filter((f) => f.assinatura === sub.id);
      return {
        ...base, situacao: 'atrasado', plano: 'Mensal', mensalidade: sub.valor,
        venceuEm: abertas.map((f) => f.desde).sort()[0] ?? null,
        devendo: abertas.reduce((s, f) => s + f.valor, 0) || sub.valor,
      };
    }
    if (sub && EM_DIA.includes(sub.status)) {
      return { ...base, situacao: sub.vaiCancelar ? 'cancelado' : 'ativo', plano: 'Mensal', mensalidade: sub.valor, ate: sub.periodoFim };
    }
    if (['mensal', 'basico', 'pro'].includes(c.plano) && !sub) {
      const valendo = c.planoAte === null || futuro(c.planoAte);
      return { ...base, situacao: valendo ? 'ativo' : 'cancelado', plano: 'Mensal', ate: c.planoAte, semStripe: true };
    }
    if (sub) return { ...base, situacao: 'cancelado', plano: 'Mensal', ate: sub.encerradaEm };
    if (venda.some((v) => v.pago > 0 && v.reembolsado >= v.pago)) return { ...base, situacao: 'cancelado', plano: 'Vitalício', reembolsado: true };
    if (c.plano === 'teste' && futuro(c.testeAte)) return { ...base, plano: 'Período de teste', ate: c.testeAte };
    return base;
  });

  const porId = new Map(contas.map((c) => [`${c.app}:${c.id}`, c]));
  for (const v of vendas) {
    const liquido = v.pago - v.reembolsado;
    if (liquido <= 0) continue;
    const conta = v.conta ? porId.get(`${v.app}:${v.conta}`) : undefined;
    if (!conta?.sua) vitalicios[v.app] += liquido;
    if (conta && conta.plano !== 'vitalicio' && conta.plano !== 'bloqueado') {
      avisos.push({ app: v.app, texto: `${conta.nome} pagou o Vitalício, mas a conta não está liberada no ${NOME[v.app]}.`, contato: conta.email ?? v.contato });
    } else if (!conta) {
      avisos.push({ app: v.app, texto: `Um Vitalício do ${NOME[v.app]} foi pago, mas a conta não existe no app.`, contato: v.contato });
    }
  }
  for (const a of validas) {
    if (viva(a) && !a.vaiCancelar && !usadas.has(a.id)) {
      avisos.push({ app: a.app, texto: `Uma assinatura do ${NOME[a.app]} está ativa na Stripe, mas não está ligada a nenhuma conta do app.`, contato: a.contato });
    }
  }
  return { clientes, avaliacoes: [], vitalicios, avisos, geradoEm: agora.toISOString() };
}
