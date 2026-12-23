import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { POST } from '../servidor/suporte.js';
import { redigir } from '../servidor/textos.js';

const ID = '11111111-1111-4111-8111-111111111111';
let papel = 'owner', rpcs: { f: string; b: unknown }[] = [], status = 200;
const pedir = (b: unknown, h: Record<string, string> = { authorization: `Bearer ${'a'.repeat(40)}` }) => POST(new Request('https://x/api/suporte', { method: 'POST', headers: h, body: JSON.stringify(b) }));
beforeEach(() => {
  papel = 'owner'; rpcs = []; status = 200; vi.stubEnv('VEIO_CHAVE_SECRETA', 'sb_secret_v'); vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (url: string, i: RequestInit = {}) => {
    const u = new URL(url);
    if (u.pathname === '/auth/v1/user') return Response.json({});
    if (u.pathname.endsWith('/bootstrap')) return Response.json({ workspaces: [{ slug: 'personal', role: papel }] });
    expect(u.hostname).toBe('zydsillskjuaarfxvmxv.supabase.co');
    rpcs.push({ f: u.pathname.split('/').pop()!, b: JSON.parse(i.body as string) });
    return status === 200 ? Response.json(true) : new Response('{}', { status });
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('sem login ou sem ser Proprietário, recusa antes de tocar no banco', async () => {
  expect((await pedir({ acao: 'listar' }, {})).status).toBe(401); papel = 'admin';
  expect((await pedir({ acao: 'responder', id: ID, texto: 'oi' })).status).toBe(403); expect(rpcs).toEqual([]);
});
it('responde na conversa certa', async () => {
  expect((await pedir({ acao: 'responder', id: ID, texto: '  oi ' })).status).toBe(200);
  expect(rpcs).toEqual([{ f: 'painel_suporte_responder', b: { p_id: ID, p_texto: 'oi' } }]);
});
it.each([{ acao: 'responder', id: ID, texto: ' ' }, { acao: 'responder', id: ID, texto: 'x'.repeat(2001) }, { acao: 'ver', id: 'x' }, { acao: 'outra', id: ID }, null])('recusa pedido inválido', async (b) => { expect((await pedir(b)).status).toBe(400); expect(rpcs).toEqual([]); });
it('antes de ligar no VEIO, explica', async () => { status = 404; expect((await (await pedir({ acao: 'listar' })).json()).erro).toContain('ainda não foi ligado'); });
it('texto do aviso', () => expect(redigir('veio', { id: 1, tipo: 'suporte', conta: 'x', detalhe: null, nome: 'Loja X', sua: false }, null)).toMatchObject({ titulo: 'Loja X pediu ajuda no VEIO', texto: 'Toque para responder em Suporte' }));
