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
// fonte/servidor/regras.ts
const EM_DIA = ["active", "trialing"];
const DEVENDO = ["past_due", "unpaid"];
const viva = (a) => EM_DIA.includes(a.status) || DEVENDO.includes(a.status);
const ordem = (a) => EM_DIA.includes(a.status) ? 0 : DEVENDO.includes(a.status) ? 1 : 2;
const NOME = {
	veio: "VEIO",
	brincaz: "BRINCAZ"
};
function montarPainel(contas, assinaturas, faturas, vendas, agora) {
	const validas = assinaturas.filter((a) => viva(a) || a.status === "canceled");
	const usadas = /* @__PURE__ */ new Set();
	const avisos = [];
	const vitalicios = {
		veio: 0,
		brincaz: 0
	};
	const clientes = contas.map((c) => {
		const minhas = validas.filter((a) => a.app === c.app && (a.id === c.assinaturaStripe || c.clienteStripe !== null && a.cliente === c.clienteStripe)).sort((a, b) => ordem(a) - ordem(b) || b.criadaEm.localeCompare(a.criadaEm));
		minhas.forEach((a) => usadas.add(a.id));
		const sub = minhas[0];
		const venda = vendas.filter((v) => v.app === c.app && v.conta === c.id);
		const futuro = (d) => d !== null && new Date(d) > agora;
		const base = {
			id: c.id,
			app: c.app,
			nome: c.nome,
			cidade: c.cidade,
			whatsapp: c.whatsapp,
			email: c.email,
			criadoEm: c.criadoEm,
			sua: c.sua,
			situacao: "gratis",
			plano: "Grátis",
			mensalidade: null,
			ate: null,
			venceuEm: null,
			devendo: 0,
			reembolsado: false,
			semStripe: false,
			uso: null
		};
		if (c.plano === "bloqueado") return {
			...base,
			situacao: "bloqueado",
			plano: "Bloqueado"
		};
		if (c.plano === "vitalicio") {
			if (sub && viva(sub) && !sub.vaiCancelar) avisos.push({
				app: c.app,
				texto: `${c.nome} tem o Vitalício, mas a mensalidade continua sendo cobrada. Cancele a assinatura na Stripe.`,
				contato: c.email
			});
			return {
				...base,
				situacao: "ativo",
				plano: "Vitalício",
				semStripe: !venda.some((v) => v.pago > v.reembolsado)
			};
		}
		if (c.plano === "ativo") return {
			...base,
			situacao: "ativo",
			plano: "Liberado por você"
		};
		if (sub && DEVENDO.includes(sub.status)) {
			const abertas = faturas.filter((f) => f.assinatura === sub.id);
			return {
				...base,
				situacao: "atrasado",
				plano: "Mensal",
				mensalidade: sub.valor,
				venceuEm: abertas.map((f) => f.desde).sort()[0] ?? null,
				devendo: abertas.reduce((s, f) => s + f.valor, 0) || sub.valor
			};
		}
		if (sub && EM_DIA.includes(sub.status)) return {
			...base,
			situacao: sub.vaiCancelar ? "cancelado" : "ativo",
			plano: "Mensal",
			mensalidade: sub.valor,
			ate: sub.periodoFim
		};
		if ([
			"mensal",
			"basico",
			"pro"
		].includes(c.plano) && !sub) {
			const valendo = c.planoAte === null || futuro(c.planoAte);
			return {
				...base,
				situacao: valendo ? "ativo" : "cancelado",
				plano: "Mensal",
				ate: c.planoAte,
				semStripe: true
			};
		}
		if (sub) return {
			...base,
			situacao: "cancelado",
			plano: "Mensal",
			ate: sub.encerradaEm
		};
		if (venda.some((v) => v.pago > 0 && v.reembolsado >= v.pago)) return {
			...base,
			situacao: "cancelado",
			plano: "Vitalício",
			reembolsado: true
		};
		if (c.plano === "teste" && futuro(c.testeAte)) return {
			...base,
			plano: "Período de teste",
			ate: c.testeAte
		};
		return base;
	});
	const porId = new Map(contas.map((c) => [`${c.app}:${c.id}`, c]));
	for (const v of vendas) {
		const liquido = v.pago - v.reembolsado;
		if (liquido <= 0) continue;
		const conta = v.conta ? porId.get(`${v.app}:${v.conta}`) : void 0;
		if (!conta?.sua) vitalicios[v.app] += liquido;
		if (conta && conta.plano !== "vitalicio" && conta.plano !== "bloqueado") avisos.push({
			app: v.app,
			texto: `${conta.nome} pagou o Vitalício, mas a conta não está liberada no ${NOME[v.app]}.`,
			contato: conta.email ?? v.contato
		});
		else if (!conta) avisos.push({
			app: v.app,
			texto: `Um Vitalício do ${NOME[v.app]} foi pago, mas a conta não existe no app.`,
			contato: v.contato
		});
	}
	for (const a of validas) if (viva(a) && !a.vaiCancelar && !usadas.has(a.id)) avisos.push({
		app: a.app,
		texto: `Uma assinatura do ${NOME[a.app]} está ativa na Stripe, mas não está ligada a nenhuma conta do app.`,
		contato: a.contato
	});
	return {
		clientes,
		avaliacoes: [],
		vitalicios,
		avisos,
		geradoEm: agora.toISOString()
	};
}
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
async function avaliacoes(app, chave) {
	const v = app === "veio";
	return (await ler(v ? "O banco do VEIO" : "O banco do BRINCAZ", `${v ? VEIO_URL : BRINCAZ_URL}/rest/v1/rpc/painel_avaliacoes`, cabSupabase(chave))).map((l) => ({
		id: l.id,
		app,
		conta: l.conta,
		tipo: l.tipo,
		nota: l.nota,
		mensagem: l.mensagem,
		status: l.status,
		criadoEm: l.criado_em
	}));
}
async function usos(app, chave) {
	const v = app === "veio";
	return (await ler(v ? "O banco do VEIO" : "O banco do BRINCAZ", `${v ? VEIO_URL : BRINCAZ_URL}/rest/v1/rpc/painel_uso`, cabSupabase(chave))).map((l) => [`${app}:${l.conta}`, {
		ultimo: l.ultimo,
		feitoEm: l.feito_em,
		itens: l.itens
	}]);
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
async function faturasAbertas(chave) {
	return (await listaStripe(chave, "invoices", [["status", "open"]])).filter((x) => x.subscription).map((x) => ({
		assinatura: codigo(x.subscription),
		valor: x.amount_remaining ?? 0,
		desde: data(x.due_date ?? x.created)
	}));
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
async function coletar(chaves, agora = /* @__PURE__ */ new Date()) {
	const [veio, brincaz, subs, faturas, vVeio, vBrincaz, aVeio, aBrincaz, uVeio, uBrincaz] = await Promise.all([
		contas("veio", chaves.veio),
		contas("brincaz", chaves.brincaz),
		assinaturas(chaves.stripe),
		faturasAbertas(chaves.stripe),
		vendasVitalicias(chaves.stripe, "veio"),
		vendasVitalicias(chaves.stripe, "brincaz"),
		avaliacoes("veio", chaves.veio),
		avaliacoes("brincaz", chaves.brincaz),
		usos("veio", chaves.veio),
		usos("brincaz", chaves.brincaz)
	]);
	const contasTodas = [...veio, ...brincaz];
	const porConta = new Map(contasTodas.map((c) => [`${c.app}:${c.id}`, c]));
	const painel = montarPainel(contasTodas, subs, faturas, [...vVeio, ...vBrincaz], agora);
	const uso = new Map([...uVeio, ...uBrincaz]);
	for (const c of painel.clientes) c.uso = uso.get(`${c.app}:${c.id}`) ?? null;
	painel.avaliacoes = [...aVeio, ...aBrincaz].map(({ conta, ...a }) => {
		const c = porConta.get(`${a.app}:${conta}`);
		return {
			...a,
			nome: c?.nome ?? "Conta não encontrada",
			whatsapp: c?.whatsapp ?? null,
			email: c?.email ?? null,
			sua: c?.sua ?? false
		};
	}).sort((x, y) => y.criadoEm.localeCompare(x.criadoEm));
	return painel;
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
// fonte/servidor/porta.ts
const config = { maxDuration: 30 };
async function GET(req) {
	const token = lerToken(req);
	if (!token) return responder(401, { erro: "Entre de novo para continuar." });
	try {
		const recusa = await conferirDono(token);
		if (recusa) return responder(recusa, { erro: recusa === 403 ? "Só o Proprietário vê esta parte." : "Sua sessão expirou. Entre de novo." });
		const chaves = {
			veio: process.env.VEIO_CHAVE_SECRETA?.trim() ?? "",
			brincaz: process.env.BRINCAZ_CHAVE_SECRETA?.trim() ?? "",
			stripe: process.env.STRIPE_CHAVE_LEITURA?.trim() ?? ""
		};
		const faltam = [
			!chaves.veio && "VEIO_CHAVE_SECRETA",
			!chaves.brincaz && "BRINCAZ_CHAVE_SECRETA",
			!chaves.stripe && "STRIPE_CHAVE_LEITURA"
		].filter(Boolean);
		if (faltam.length) return responder(503, { erro: `Falta cadastrar na Vercel: ${faltam.join(", ")}. Depois, publique de novo.` });
		if (!chaves.stripe.startsWith("rk_live_")) return responder(503, { erro: "A STRIPE_CHAVE_LEITURA precisa ser uma chave restrita do modo real (começa com rk_live_)." });
		return responder(200, await coletar(chaves));
	} catch (e) {
		if (e instanceof FalhaDeLeitura) return responder(502, { erro: e.message });
		console.error("painel falhou", e instanceof Error ? e.name : "erro");
		return responder(502, { erro: "Não consegui carregar agora. Tente de novo em instantes." });
	}
}
export { GET, config };
