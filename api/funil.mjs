// fonte/servidor/config.ts
const VEIO_URL = "https://zydsillskjuaarfxvmxv.supabase.co";
const STUDIO_URL = "https://hrduunebujvfuxqhcygs.supabase.co";
const STUDIO_CHAVE_PUBLICA = "sb_publishable_Hy0Soo-L0sH1ALRAh86PHA_FesnYfSq";
const BRINCAZ_URL = "https://loatbbwhpcrrcygwzkvp.supabase.co";
const CONTAS_DO_DONO = ["ea7b8bb0-ba4a-4bce-81b6-722c7c4c2a1f"];
const PRODUTO_MENSAL = {
	prod_VqF6N26EkUjzW0: "veio",
	prod_VqcClW2ZIJ2lcU: "brincaz",
	prod_VriTx6XzX4QOIf: "brincaz"
};
const LINKS_VITALICIO = {
	veio: ["plink_1Upu0II8U0H9b25BoKqtgUwV", "plink_1UoYcpI8U0H9b25BI0a288MB"],
	brincaz: ["plink_1UpoRrI8U0H9b25B1kKJLgVb", "plink_1UouyYI8U0H9b25BY7VSqXuJ"]
};
const META_CONTA = "1157906286644481";
const META_DESDE = "2026-12-19";
// fonte/servidor/coletar.ts
var FalhaDeLeitura = class extends Error {};
const LIMITE_MS = 12e3;
const MAX_PAGINAS = 200;
async function ler(origem, url, headers) {
	let r;
	try {
		r = await fetch(url, {
			method: "GET",
			headers,
			signal: AbortSignal.timeout(LIMITE_MS),
			redirect: "error"
		});
	} catch {
		throw new FalhaDeLeitura(`${origem} não respondeu. Tente de novo em instantes.`);
	}
	if (r.status === 401 || r.status === 403) throw new FalhaDeLeitura(`${origem} recusou a chave. Confira a chave e as permissões dela na Vercel.`);
	if (r.status === 404) throw new FalhaDeLeitura(`${origem} ainda não tem a consulta do painel.`);
	if (!r.ok) throw new FalhaDeLeitura(`${origem} respondeu com erro (${r.status}).`);
	return r.json();
}
const cabSupabase = (chave) => chave.startsWith("sb_") ? { apikey: chave } : {
	apikey: chave,
	Authorization: `Bearer ${chave}`
};
/** Consulta de leitura criada em cada banco (pasta banco/). Devolve só o que o painel mostra. */
async function contas(app, chave) {
	const v = app === "veio";
	return (await ler(v ? "O banco do VEIO" : "O banco do BRINCAZ", `${v ? VEIO_URL : BRINCAZ_URL}/rest/v1/rpc/painel_contas`, cabSupabase(chave))).map((l) => ({
		id: l.id,
		app,
		nome: l.nome,
		cidade: l.cidade,
		whatsapp: l.whatsapp,
		email: l.email,
		plano: l.plano,
		planoAte: l.plano_ate,
		testeAte: l.teste_ate,
		criadoEm: l.criado_em,
		clienteStripe: l.stripe_customer_id,
		assinaturaStripe: l.stripe_subscription_id,
		sua: l.sua || CONTAS_DO_DONO.includes(l.id)
	}));
}
async function listaStripe(chave, caminho, params) {
	const tudo = [];
	let depois = "";
	for (let p = 0; p < MAX_PAGINAS; p++) {
		const q = new URLSearchParams([...params, ["limit", "100"]]);
		if (depois) q.set("starting_after", depois);
		const r = await ler("A Stripe", `https://api.stripe.com/v1/${caminho}?${q}`, {
			Authorization: `Bearer ${chave}`,
			"Stripe-Version": "2024-06-20"
		});
		tudo.push(...r.data);
		if (!r.has_more || r.data.length === 0) return tudo;
		depois = r.data[r.data.length - 1].id;
	}
	throw new FalhaDeLeitura("A Stripe tem registros demais para carregar de uma vez.");
}
const data = (s) => s ? (/* @__PURE__ */ new Date(s * 1e3)).toISOString() : null;
const codigo = (x) => typeof x === "string" ? x : x?.id ?? "";
async function assinaturas(chave) {
	return (await listaStripe(chave, "subscriptions", [["status", "all"], ["expand[]", "data.customer"]])).flatMap((s) => {
		const doApp = (s.items?.data ?? []).filter((i) => PRODUTO_MENSAL[codigo(i.price?.product)]);
		if (doApp.length === 0) return [];
		return [{
			id: s.id,
			app: PRODUTO_MENSAL[codigo(doApp[0].price.product)],
			cliente: codigo(s.customer),
			contato: s.customer?.email ?? null,
			status: s.status,
			valor: doApp.reduce((t, i) => t + (i.price.unit_amount ?? 0) * (i.quantity ?? 1), 0),
			periodoFim: data(s.cancel_at ?? s.current_period_end ?? doApp[0].current_period_end),
			vaiCancelar: Boolean(s.cancel_at_period_end || s.cancel_at),
			encerradaEm: data(s.ended_at ?? s.canceled_at),
			criadaEm: data(s.created)
		}];
	});
}
async function vendasVitalicias(chave, app) {
	return (await Promise.all(LINKS_VITALICIO[app].map((link) => listaStripe(chave, "checkout/sessions", [
		["payment_link", link],
		["status", "complete"],
		["expand[]", "data.payment_intent.latest_charge"]
	])))).flat().filter((x) => x.payment_status === "paid").map((x) => ({
		app,
		conta: x.client_reference_id ?? null,
		contato: x.customer_details?.email ?? null,
		em: data(x.created),
		pago: x.amount_total ?? 0,
		reembolsado: x.payment_intent?.latest_charge?.amount_refunded ?? 0
	}));
}
// fonte/servidor/acesso.ts
const responder = (status, corpo) => new Response(JSON.stringify(corpo), {
	status,
	headers: {
		"Content-Type": "application/json; charset=utf-8",
		"Cache-Control": "private, no-store",
		"X-Content-Type-Options": "nosniff"
	}
});
/** Devolve null se é o Proprietário, ou o motivo da recusa. Quem responde é o banco do QG, não a tela. */
async function conferirDono(token) {
	const cab = {
		apikey: STUDIO_CHAVE_PUBLICA,
		Authorization: `Bearer ${token}`,
		"Content-Type": "application/json"
	};
	const r = await fetch(`${STUDIO_URL}/auth/v1/user`, {
		headers: cab,
		signal: AbortSignal.timeout(8e3)
	});
	if (r.status >= 500 || r.status === 429) throw new FalhaDeLeitura("O login do QG não respondeu. Tente de novo em instantes.");
	if (!r.ok) return 401;
	const b = await fetch(`${STUDIO_URL}/rest/v1/rpc/bootstrap`, {
		method: "POST",
		headers: cab,
		body: "{}",
		signal: AbortSignal.timeout(8e3)
	});
	if (!b.ok) throw new FalhaDeLeitura("Não consegui conferir seu acesso. Tente de novo em instantes.");
	return ((await b.json())?.workspaces ?? []).some((a) => a.slug === "personal" && a.role === "owner") ? null : 403;
}
const lerToken = (req) => /^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(req.headers.get("authorization") ?? "")?.[1];
// fonte/servidor/meta.ts
const VERSAO = "v25.0";
const CAMPOS = "campaign_id,campaign_name,spend,inline_link_clicks,account_currency";
const VAZIA = (metaErro) => ({
	anuncios: null,
	semApp: [],
	metaErro
});
var ErroMeta = class extends Error {};
const recado = (codigo) => codigo === 190 ? "A chave da Meta não vale mais. Gere outra e troque na Vercel." : [
	10,
	200,
	272,
	294
].includes(codigo) || codigo === 100 ? "A chave da Meta não tem acesso a esta conta de anúncios." : [
	4,
	17,
	613,
	8e4,
	80004
].includes(codigo) ? "A Meta pediu uma pausa nas consultas. Volta sozinho em alguns minutos." : "A Meta não respondeu agora. Tento de novo em instantes.";
/** O nome da campanha diz de qual app ela é. Com os dois nomes, ou nenhum, não dá para saber. */
function appDaCampanha(nome) {
	const n = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
	const v = /(^|[^a-z])veio(app)?([^a-z]|$)/.test(n);
	return v === n.includes("brincaz") ? null : v ? "veio" : "brincaz";
}
async function buscar(chave, ate) {
	const linhas = [];
	let depois = "";
	for (let p = 0; p < 20; p++) {
		const q = new URLSearchParams({
			level: "campaign",
			time_increment: "1",
			fields: CAMPOS,
			limit: "500",
			time_range: JSON.stringify({
				since: META_DESDE,
				until: ate
			})
		});
		if (depois) q.set("after", depois);
		const r = await fetch(`https://graph.facebook.com/${VERSAO}/act_${META_CONTA}/insights?${q}`, {
			headers: { Authorization: `Bearer ${chave}` },
			signal: AbortSignal.timeout(12e3),
			redirect: "error"
		}).catch(() => null);
		const c = await r?.json().catch(() => null);
		if (!r?.ok || !Array.isArray(c?.data)) {
			console.error("meta recusou", r?.status ?? "sem resposta", c?.error?.code ?? "", c?.error?.error_subcode ?? "");
			throw new ErroMeta(recado(Number(c?.error?.code ?? 0)));
		}
		linhas.push(...c.data);
		depois = c.paging?.next ? c.paging?.cursors?.after ?? "" : "";
		if (!depois) return linhas;
	}
	throw new ErroMeta("A conta de anúncios tem registros demais para carregar de uma vez.");
}
function separar(linhas) {
	if (linhas.some((l) => l.account_currency && l.account_currency !== "BRL")) return VAZIA("A conta de anúncios não está em reais, então não somei o gasto.");
	const dias = /* @__PURE__ */ new Map();
	const fora = /* @__PURE__ */ new Map();
	for (const l of linhas) {
		const gasto = Math.round(Number(l.spend ?? 0) * 100) || 0, cliques = Number(l.inline_link_clicks ?? 0) || 0, nome = String(l.campaign_name ?? "Sem nome"), app = appDaCampanha(nome);
		if (!app) {
			const f = fora.get(l.campaign_id) ?? {
				nome,
				gasto: 0,
				cliques: 0
			};
			f.gasto += gasto;
			f.cliques += cliques;
			fora.set(l.campaign_id, f);
			continue;
		}
		const k = `${app}:${l.date_start}`, d = dias.get(k) ?? {
			app,
			dia: l.date_start,
			cliques: 0,
			gasto: 0
		};
		d.cliques += cliques;
		d.gasto += gasto;
		dias.set(k, d);
	}
	return {
		anuncios: [...dias.values()],
		semApp: [...fora.values()].filter((f) => f.gasto > 0).sort((a, b) => b.gasto - a.gasto),
		metaErro: null
	};
}
let boa = null;
let proxima = 0;
let atual = null;
function lerMeta(chave, hoje) {
	if (!chave) return Promise.resolve(VAZIA(null));
	if (atual && Date.now() < proxima) return atual;
	proxima = Date.now() + 3e5;
	atual = buscar(chave, hoje).then((l) => boa = separar(l)).catch((e) => {
		proxima = Date.now() + 6e4;
		const metaErro = e instanceof ErroMeta ? e.message : recado(0);
		return boa ? {
			...boa,
			metaErro
		} : VAZIA(metaErro);
	});
	return atual;
}
// fonte/servidor/funil.ts
const config = { maxDuration: 30 };
const diaBR = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(d));
/** Venda = primeira cobrança paga de cada assinatura, ou um Vitalício pago e não devolvido. */
async function vendas(chave) {
	const [subs, pagas, ...vit] = await Promise.all([
		assinaturas(chave),
		listaStripe(chave, "invoices", [["status", "paid"]]),
		vendasVitalicias(chave, "veio"),
		vendasVitalicias(chave, "brincaz")
	]);
	const porSub = new Map(subs.map((s) => [s.id, s]));
	const primeira = /* @__PURE__ */ new Map();
	for (const f of pagas) {
		const s = porSub.get(codigo(f.subscription)), em = data(f.status_transitions?.paid_at ?? f.created);
		if (!s || !em || !(f.amount_paid > 0)) continue;
		const antes = primeira.get(s.id);
		if (!antes || em < antes.em) primeira.set(s.id, {
			app: s.app,
			cliente: s.cliente,
			conta: null,
			em
		});
	}
	const unicas = vit.flat().filter((v) => v.pago > v.reembolsado && v.em).map((v) => ({
		app: v.app,
		cliente: null,
		conta: v.conta,
		em: v.em
	}));
	return [...primeira.values(), ...unicas];
}
let guardadas = null;
function vendasRecentes(chave) {
	if (!guardadas || guardadas.ate < Date.now()) {
		const lista = vendas(chave);
		guardadas = {
			ate: Date.now() + 2e4,
			lista
		};
		lista.catch(() => {
			guardadas = null;
		});
	}
	return guardadas.lista;
}
function montarFunil(contasTodas, visitas, lista, gastos, meta, agora) {
	const dias = /* @__PURE__ */ new Map();
	const no = (app, dia) => {
		const k = `${app}:${dia}`;
		if (!dias.has(k)) dias.set(k, {
			app,
			dia,
			paginas: 0,
			daMeta: 0,
			cadastros: 0,
			vendas: 0
		});
		return dias.get(k);
	};
	for (const app of ["veio", "brincaz"]) for (const v of visitas[app]) {
		const d = no(app, v.dia);
		d.paginas += v.total;
		if (v.meta) d.daMeta += v.total;
	}
	const minhas = /* @__PURE__ */ new Set();
	for (const c of contasTodas) if (c.sua) {
		minhas.add(`${c.app}:${c.id}`);
		if (c.clienteStripe) minhas.add(`${c.app}:${c.clienteStripe}`);
	} else no(c.app, diaBR(c.criadoEm)).cadastros++;
	for (const v of lista) if (!minhas.has(`${v.app}:${v.conta}`) && !minhas.has(`${v.app}:${v.cliente}`)) no(v.app, diaBR(v.em)).vendas++;
	const desde = (app) => visitas[app].map((v) => v.dia).sort()[0] ?? null;
	return {
		dias: [...dias.values()].sort((a, b) => a.dia.localeCompare(b.dia)),
		contandoDesde: {
			veio: desde("veio"),
			brincaz: desde("brincaz")
		},
		...meta,
		gastos,
		geradoEm: agora.toISOString()
	};
}
async function gravar(chave, rpc, corpo) {
	if (!(await fetch(`https://zydsillskjuaarfxvmxv.supabase.co/rest/v1/rpc/${rpc}`, {
		method: "POST",
		headers: {
			...cabSupabase(chave),
			"Content-Type": "application/json"
		},
		body: JSON.stringify(corpo),
		signal: AbortSignal.timeout(1e4)
	}).catch(() => null))?.ok) throw new FalhaDeLeitura("Não consegui salvar agora. Tente de novo.");
}
/** Confere cada campo do gasto. Devolve null se algo não serve. */
function lerGasto(c) {
	const dia = String(c.dia ?? ""), descricao = String(c.descricao ?? "").trim();
	return [
		"veio",
		"brincaz",
		"os_dois"
	].includes(c.app) && [
		"anuncio",
		"dominio",
		"ferramenta",
		"outro"
	].includes(c.tipo) && Number.isInteger(c.valor) && c.valor > 0 && c.valor <= 1e8 && descricao.length <= 80 && /^20\d\d-\d\d-\d\d$/.test(dia) && !Number.isNaN(Date.parse(dia)) && dia >= "2026-01-01" && dia <= diaBR(/* @__PURE__ */ new Date()) ? {
		p_app: c.app,
		p_tipo: c.tipo,
		p_descricao: descricao,
		p_valor: c.valor,
		p_dia: dia
	} : null;
}
async function porta(req, fazer) {
	const token = lerToken(req);
	if (!token) return responder(401, { erro: "Entre de novo para continuar." });
	try {
		const recusa = await conferirDono(token);
		if (recusa) return responder(recusa, { erro: recusa === 403 ? "Só o Proprietário vê esta parte." : "Sua sessão expirou. Entre de novo." });
		const k = {
			veio: process.env.VEIO_CHAVE_SECRETA?.trim() ?? "",
			brincaz: process.env.BRINCAZ_CHAVE_SECRETA?.trim() ?? "",
			stripe: process.env.STRIPE_CHAVE_LEITURA?.trim() ?? ""
		};
		if (!k.veio || !k.brincaz || !k.stripe.startsWith("rk_live_")) return responder(503, { erro: "Falta uma chave na Vercel. Abra Meus Apps para ver qual." });
		return await fazer(k);
	} catch (e) {
		if (e instanceof FalhaDeLeitura) return responder(502, { erro: e.message });
		console.error("funil falhou", e instanceof Error ? e.name : "erro");
		return responder(502, { erro: "Não consegui carregar agora. Tente de novo em instantes." });
	}
}
const GET = (req) => porta(req, async (k) => {
	const visitas = (app) => ler(`O banco do ${app.toUpperCase()}`, `${app === "veio" ? VEIO_URL : BRINCAZ_URL}/rest/v1/rpc/painel_visitas`, cabSupabase(k[app]));
	const [cv, cb, vv, vb, lista, gastos, meta] = await Promise.all([
		contas("veio", k.veio),
		contas("brincaz", k.brincaz),
		visitas("veio"),
		visitas("brincaz"),
		vendasRecentes(k.stripe),
		ler("O banco do VEIO", `${VEIO_URL}/rest/v1/rpc/painel_gastos`, cabSupabase(k.veio)),
		lerMeta(process.env.META_CHAVE_LEITURA?.trim() ?? "", diaBR(/* @__PURE__ */ new Date()))
	]);
	return responder(200, montarFunil([...cv, ...cb], {
		veio: vv,
		brincaz: vb
	}, lista, gastos, meta, /* @__PURE__ */ new Date()));
});
const POST = (req) => porta(req, async (k) => {
	const c = await req.json().catch(() => null);
	if (c?.acao === "anotar") {
		const g = lerGasto(c);
		if (!g) return responder(400, { erro: "Confira o valor e a data do gasto." });
		await gravar(k.veio, "painel_gasto_salvar", g);
	} else if (c?.acao === "apagar" && Number.isSafeInteger(c.id) && c.id > 0) await gravar(k.veio, "painel_gasto_apagar", { p_id: c.id });
	else return responder(400, { erro: "Pedido inválido." });
	return responder(200, { ok: true });
});
export { GET, POST, config, montarFunil };
