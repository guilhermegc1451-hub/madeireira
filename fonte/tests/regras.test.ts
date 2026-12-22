import { describe, expect, it } from 'vitest';
import { montarPainel } from '../servidor/regras.js';
import type { AssinaturaBruta, ContaBruta, VendaVitalicia } from '../servidor/tipos.js';

const agora = new Date('2026-12-22T12:00:00Z');
const conta = (x: Partial<ContaBruta> = {}): ContaBruta => ({ id: 'c1', app: 'veio', nome: 'Loja', cidade: null, whatsapp: null, email: 'a@a.com', plano: 'gratis', planoAte: null, testeAte: null, criadoEm: '2026-12-01T00:00:00Z', clienteStripe: null, assinaturaStripe: null, sua: false, ...x });
const sub = (x: Partial<AssinaturaBruta> = {}): AssinaturaBruta => ({ id: 's1', app: 'veio', cliente: 'cus1', contato: 'x@x.com', status: 'active', valor: 4900, periodoFim: '2027-01-10T00:00:00Z', vaiCancelar: false, encerradaEm: null, criadaEm: '2026-12-10T00:00:00Z', ...x });
const venda = (x: Partial<VendaVitalicia> = {}): VendaVitalicia => ({ app: 'veio', conta: 'c1', contato: 'x@x.com', pago: 39700, reembolsado: 0, ...x });
const pagante = { plano: 'mensal', clienteStripe: 'cus1', assinaturaStripe: 's1', planoAte: '2027-01-13T00:00:00Z' };
const um = (c: ContaBruta, s: AssinaturaBruta[] = [], f: Parameters<typeof montarPainel>[2] = [], v: VendaVitalicia[] = []) => { const p = montarPainel([c], s, f, v, agora); return { ...p, c: p.clientes[0] }; };

describe('situação do cliente', () => {
  it('mensal em dia é ativo', () => expect(um(conta(pagante), [sub()]).c).toMatchObject({ situacao: 'ativo', mensalidade: 4900, ate: '2027-01-10T00:00:00Z' }));
  it.each(['past_due', 'unpaid'])('%s é atrasado, desde a fatura mais antiga, somando o que deve', (status) => {
    const f = [{ assinatura: 's1', valor: 4900, desde: '2026-12-19T00:00:00Z' }, { assinatura: 's1', valor: 4900, desde: '2026-11-19T00:00:00Z' }, { assinatura: 'outra', valor: 999, desde: '2020-01-01T00:00:00Z' }];
    expect(um(conta(pagante), [sub({ status })], f).c).toMatchObject({ situacao: 'atrasado', venceuEm: '2026-11-19T00:00:00Z', devendo: 9800 });
  });
  it('cancelou mas ainda tem dias pagos: cancelado com a data', () => expect(um(conta(pagante), [sub({ vaiCancelar: true })]).c).toMatchObject({ situacao: 'cancelado', ate: '2027-01-10T00:00:00Z' }));
  it('app voltou para grátis depois do cancelamento: continua cancelado, não grátis', () => expect(um(conta({ clienteStripe: 'cus1' }), [sub({ status: 'canceled', encerradaEm: '2026-12-20T00:00:00Z' })]).c.situacao).toBe('cancelado'));
  it('cancelou e assinou de novo: ativo', () => expect(um(conta(pagante), [sub({ id: 's0', status: 'canceled', criadaEm: '2026-12-15T00:00:00Z' }), sub()]).c.situacao).toBe('ativo'));
  it('primeiro pagamento que não passou continua grátis e sem aviso', () => { const r = um(conta({ clienteStripe: 'cus1' }), [sub({ status: 'incomplete' })]); expect(r.c.situacao).toBe('gratis'); expect(r.avisos).toEqual([]); });
  it('vitalício pago é ativo e soma no total', () => { const r = um(conta({ plano: 'vitalicio' }), [], [], [venda()]); expect(r.c).toMatchObject({ situacao: 'ativo', semStripe: false }); expect(r.vitalicios).toEqual({ veio: 39700, brincaz: 0 }); });
  it('vitalício reembolsado sai do total e vira cancelado', () => { const r = um(conta(), [], [], [venda({ reembolsado: 39700 })]); expect(r.c).toMatchObject({ situacao: 'cancelado', reembolsado: true }); expect(r.vitalicios.veio).toBe(0); });
  it('teste valendo e teste vencido são grátis', () => {
    expect(um(conta({ plano: 'teste', testeAte: '2026-12-30T00:00:00Z' })).c).toMatchObject({ situacao: 'gratis', plano: 'Período de teste' });
    expect(um(conta({ plano: 'teste', testeAte: '2026-12-20T00:00:00Z' })).c).toMatchObject({ situacao: 'gratis', plano: 'Grátis' });
  });
  it('mensal no app sem nada na Stripe fica marcado', () => expect(um(conta({ plano: 'mensal', planoAte: '2027-01-01T00:00:00Z' })).c).toMatchObject({ situacao: 'ativo', semStripe: true }));
  it('assinatura de um app não vale no outro', () => expect(um(conta({ ...pagante, app: 'brincaz' }), [sub({ status: 'past_due' })]).c.situacao).not.toBe('atrasado'));
});

describe('avisos', () => {
  it('assinatura cobrando sem conta no app', () => expect(montarPainel([], [sub()], [], [], agora).avisos).toHaveLength(1));
  it('vitalício com mensalidade ainda cobrando', () => expect(um(conta({ ...pagante, plano: 'vitalicio' }), [sub()], [], [venda()]).avisos).toHaveLength(1));
  it('pagou o vitalício e não foi liberado', () => expect(um(conta(), [], [], [venda()]).avisos).toHaveLength(1));
  it('conta do dono não entra no total de vitalícios', () => expect(um(conta({ plano: 'vitalicio', sua: true }), [], [], [venda()]).vitalicios.veio).toBe(0));
});
