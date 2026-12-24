import { createRequire } from "node:module";
import https from "node:https";
import * as net from "net";
import * as tls from "tls";
import { Agent as Agent$1 } from "https";
import * as http from "http";
import assert from "assert";
import { URL as URL$1 } from "url";
import crypto from "node:crypto";
import { URL as URL$2 } from "node:url";
// \0rolldown/runtime.js
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") {
		for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
			desc = __getOwnPropDesc(from, key);
			__defProp(to, key, {
				get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
				enumerable: !desc || desc.enumerable
			});
		}
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));
var __require = /* #__PURE__ */ (() => createRequire(import.meta.url))();
// fonte/servidor/config.ts
const VEIO_URL = "https://zydsillskjuaarfxvmxv.supabase.co";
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
const NOME$1 = {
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
			texto: `${conta.nome} pagou o Vitalício, mas a conta não está liberada no ${NOME$1[v.app]}.`,
			contato: conta.email ?? v.contato
		});
		else if (!conta) avisos.push({
			app: v.app,
			texto: `Um Vitalício do ${NOME$1[v.app]} foi pago, mas a conta não existe no app.`,
			contato: v.contato
		});
	}
	for (const a of validas) if (viva(a) && !a.vaiCancelar && !usadas.has(a.id)) avisos.push({
		app: a.app,
		texto: `Uma assinatura do ${NOME$1[a.app]} está ativa na Stripe, mas não está ligada a nenhuma conta do app.`,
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
// ../painel/node_modules/ms/index.js
var require_ms = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* Helpers.
	*/
	var s = 1e3;
	var m = s * 60;
	var h = m * 60;
	var d = h * 24;
	var w = d * 7;
	var y = d * 365.25;
	/**
	* Parse or format the given `val`.
	*
	* Options:
	*
	*  - `long` verbose formatting [false]
	*
	* @param {String|Number} val
	* @param {Object} [options]
	* @throws {Error} throw an error if val is not a non-empty string or a number
	* @return {String|Number}
	* @api public
	*/
	module.exports = function(val, options) {
		options = options || {};
		var type = typeof val;
		if (type === "string" && val.length > 0) return parse(val);
		else if (type === "number" && isFinite(val)) return options.long ? fmtLong(val) : fmtShort(val);
		throw new Error("val is not a non-empty string or a valid number. val=" + JSON.stringify(val));
	};
	/**
	* Parse the given `str` and return milliseconds.
	*
	* @param {String} str
	* @return {Number}
	* @api private
	*/
	function parse(str) {
		str = String(str);
		if (str.length > 100) return;
		var match = /^(-?(?:\d+)?\.?\d+) *(milliseconds?|msecs?|ms|seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)?$/i.exec(str);
		if (!match) return;
		var n = parseFloat(match[1]);
		switch ((match[2] || "ms").toLowerCase()) {
			case "years":
			case "year":
			case "yrs":
			case "yr":
			case "y": return n * y;
			case "weeks":
			case "week":
			case "w": return n * w;
			case "days":
			case "day":
			case "d": return n * d;
			case "hours":
			case "hour":
			case "hrs":
			case "hr":
			case "h": return n * h;
			case "minutes":
			case "minute":
			case "mins":
			case "min":
			case "m": return n * m;
			case "seconds":
			case "second":
			case "secs":
			case "sec":
			case "s": return n * s;
			case "milliseconds":
			case "millisecond":
			case "msecs":
			case "msec":
			case "ms": return n;
			default: return;
		}
	}
	/**
	* Short format for `ms`.
	*
	* @param {Number} ms
	* @return {String}
	* @api private
	*/
	function fmtShort(ms) {
		var msAbs = Math.abs(ms);
		if (msAbs >= d) return Math.round(ms / d) + "d";
		if (msAbs >= h) return Math.round(ms / h) + "h";
		if (msAbs >= m) return Math.round(ms / m) + "m";
		if (msAbs >= s) return Math.round(ms / s) + "s";
		return ms + "ms";
	}
	/**
	* Long format for `ms`.
	*
	* @param {Number} ms
	* @return {String}
	* @api private
	*/
	function fmtLong(ms) {
		var msAbs = Math.abs(ms);
		if (msAbs >= d) return plural(ms, msAbs, d, "day");
		if (msAbs >= h) return plural(ms, msAbs, h, "hour");
		if (msAbs >= m) return plural(ms, msAbs, m, "minute");
		if (msAbs >= s) return plural(ms, msAbs, s, "second");
		return ms + " ms";
	}
	/**
	* Pluralization helper.
	*/
	function plural(ms, msAbs, n, name) {
		var isPlural = msAbs >= n * 1.5;
		return Math.round(ms / n) + " " + name + (isPlural ? "s" : "");
	}
}));
// ../painel/node_modules/debug/src/common.js
var require_common = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* This is the common logic for both the Node.js and web browser
	* implementations of `debug()`.
	*/
	function setup(env) {
		createDebug.debug = createDebug;
		createDebug.default = createDebug;
		createDebug.coerce = coerce;
		createDebug.disable = disable;
		createDebug.enable = enable;
		createDebug.enabled = enabled;
		createDebug.humanize = require_ms();
		createDebug.destroy = destroy;
		Object.keys(env).forEach((key) => {
			createDebug[key] = env[key];
		});
		/**
		* The currently active debug mode names, and names to skip.
		*/
		createDebug.names = [];
		createDebug.skips = [];
		/**
		* Map of special "%n" handling functions, for the debug "format" argument.
		*
		* Valid key names are a single, lower or upper-case letter, i.e. "n" and "N".
		*/
		createDebug.formatters = {};
		/**
		* Selects a color for a debug namespace
		* @param {String} namespace The namespace string for the debug instance to be colored
		* @return {Number|String} An ANSI color code for the given namespace
		* @api private
		*/
		function selectColor(namespace) {
			let hash = 0;
			for (let i = 0; i < namespace.length; i++) {
				hash = (hash << 5) - hash + namespace.charCodeAt(i);
				hash |= 0;
			}
			return createDebug.colors[Math.abs(hash) % createDebug.colors.length];
		}
		createDebug.selectColor = selectColor;
		/**
		* Create a debugger with the given `namespace`.
		*
		* @param {String} namespace
		* @return {Function}
		* @api public
		*/
		function createDebug(namespace) {
			let prevTime;
			let enableOverride = null;
			let namespacesCache;
			let enabledCache;
			function debug(...args) {
				if (!debug.enabled) return;
				const self = debug;
				const curr = Number(/* @__PURE__ */ new Date());
				self.diff = curr - (prevTime || curr);
				self.prev = prevTime;
				self.curr = curr;
				prevTime = curr;
				args[0] = createDebug.coerce(args[0]);
				if (typeof args[0] !== "string") args.unshift("%O");
				let index = 0;
				args[0] = args[0].replace(/%([a-zA-Z%])/g, (match, format) => {
					if (match === "%%") return "%";
					index++;
					const formatter = createDebug.formatters[format];
					if (typeof formatter === "function") {
						const val = args[index];
						match = formatter.call(self, val);
						args.splice(index, 1);
						index--;
					}
					return match;
				});
				createDebug.formatArgs.call(self, args);
				(self.log || createDebug.log).apply(self, args);
			}
			debug.namespace = namespace;
			debug.useColors = createDebug.useColors();
			debug.color = createDebug.selectColor(namespace);
			debug.extend = extend;
			debug.destroy = createDebug.destroy;
			Object.defineProperty(debug, "enabled", {
				enumerable: true,
				configurable: false,
				get: () => {
					if (enableOverride !== null) return enableOverride;
					if (namespacesCache !== createDebug.namespaces) {
						namespacesCache = createDebug.namespaces;
						enabledCache = createDebug.enabled(namespace);
					}
					return enabledCache;
				},
				set: (v) => {
					enableOverride = v;
				}
			});
			if (typeof createDebug.init === "function") createDebug.init(debug);
			return debug;
		}
		function extend(namespace, delimiter) {
			const newDebug = createDebug(this.namespace + (typeof delimiter === "undefined" ? ":" : delimiter) + namespace);
			newDebug.log = this.log;
			return newDebug;
		}
		/**
		* Enables a debug mode by namespaces. This can include modes
		* separated by a colon and wildcards.
		*
		* @param {String} namespaces
		* @api public
		*/
		function enable(namespaces) {
			createDebug.save(namespaces);
			createDebug.namespaces = namespaces;
			createDebug.names = [];
			createDebug.skips = [];
			const split = (typeof namespaces === "string" ? namespaces : "").trim().replace(/\s+/g, ",").split(",").filter(Boolean);
			for (const ns of split) if (ns[0] === "-") createDebug.skips.push(ns.slice(1));
			else createDebug.names.push(ns);
		}
		/**
		* Checks if the given string matches a namespace template, honoring
		* asterisks as wildcards.
		*
		* @param {String} search
		* @param {String} template
		* @return {Boolean}
		*/
		function matchesTemplate(search, template) {
			let searchIndex = 0;
			let templateIndex = 0;
			let starIndex = -1;
			let matchIndex = 0;
			while (searchIndex < search.length) if (templateIndex < template.length && (template[templateIndex] === search[searchIndex] || template[templateIndex] === "*")) {
				if (template[templateIndex] === "*") {
					starIndex = templateIndex;
					matchIndex = searchIndex;
					templateIndex++;
				} else {
					searchIndex++;
					templateIndex++;
				}
			} else if (starIndex !== -1) {
				templateIndex = starIndex + 1;
				matchIndex++;
				searchIndex = matchIndex;
			} else return false;
			while (templateIndex < template.length && template[templateIndex] === "*") templateIndex++;
			return templateIndex === template.length;
		}
		/**
		* Disable debug output.
		*
		* @return {String} namespaces
		* @api public
		*/
		function disable() {
			const namespaces = [...createDebug.names, ...createDebug.skips.map((namespace) => "-" + namespace)].join(",");
			createDebug.enable("");
			return namespaces;
		}
		/**
		* Returns true if the given mode name is enabled, false otherwise.
		*
		* @param {String} name
		* @return {Boolean}
		* @api public
		*/
		function enabled(name) {
			for (const skip of createDebug.skips) if (matchesTemplate(name, skip)) return false;
			for (const ns of createDebug.names) if (matchesTemplate(name, ns)) return true;
			return false;
		}
		/**
		* Coerce `val`.
		*
		* @param {Mixed} val
		* @return {Mixed}
		* @api private
		*/
		function coerce(val) {
			if (val instanceof Error) return val.stack || val.message;
			return val;
		}
		/**
		* XXX DO NOT USE. This is a temporary stub function.
		* XXX It WILL be removed in the next major release.
		*/
		function destroy() {
			console.warn("Instance method `debug.destroy()` is deprecated and no longer does anything. It will be removed in the next major version of `debug`.");
		}
		createDebug.enable(createDebug.load());
		return createDebug;
	}
	module.exports = setup;
}));
// ../painel/node_modules/debug/src/browser.js
var require_browser = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* This is the web browser implementation of `debug()`.
	*/
	exports.formatArgs = formatArgs;
	exports.save = save;
	exports.load = load;
	exports.useColors = useColors;
	exports.storage = localstorage();
	exports.destroy = (() => {
		let warned = false;
		return () => {
			if (!warned) {
				warned = true;
				console.warn("Instance method `debug.destroy()` is deprecated and no longer does anything. It will be removed in the next major version of `debug`.");
			}
		};
	})();
	/**
	* Colors.
	*/
	exports.colors = [
		"#0000CC",
		"#0000FF",
		"#0033CC",
		"#0033FF",
		"#0066CC",
		"#0066FF",
		"#0099CC",
		"#0099FF",
		"#00CC00",
		"#00CC33",
		"#00CC66",
		"#00CC99",
		"#00CCCC",
		"#00CCFF",
		"#3300CC",
		"#3300FF",
		"#3333CC",
		"#3333FF",
		"#3366CC",
		"#3366FF",
		"#3399CC",
		"#3399FF",
		"#33CC00",
		"#33CC33",
		"#33CC66",
		"#33CC99",
		"#33CCCC",
		"#33CCFF",
		"#6600CC",
		"#6600FF",
		"#6633CC",
		"#6633FF",
		"#66CC00",
		"#66CC33",
		"#9900CC",
		"#9900FF",
		"#9933CC",
		"#9933FF",
		"#99CC00",
		"#99CC33",
		"#CC0000",
		"#CC0033",
		"#CC0066",
		"#CC0099",
		"#CC00CC",
		"#CC00FF",
		"#CC3300",
		"#CC3333",
		"#CC3366",
		"#CC3399",
		"#CC33CC",
		"#CC33FF",
		"#CC6600",
		"#CC6633",
		"#CC9900",
		"#CC9933",
		"#CCCC00",
		"#CCCC33",
		"#FF0000",
		"#FF0033",
		"#FF0066",
		"#FF0099",
		"#FF00CC",
		"#FF00FF",
		"#FF3300",
		"#FF3333",
		"#FF3366",
		"#FF3399",
		"#FF33CC",
		"#FF33FF",
		"#FF6600",
		"#FF6633",
		"#FF9900",
		"#FF9933",
		"#FFCC00",
		"#FFCC33"
	];
	/**
	* Currently only WebKit-based Web Inspectors, Firefox >= v31,
	* and the Firebug extension (any Firefox version) are known
	* to support "%c" CSS customizations.
	*
	* TODO: add a `localStorage` variable to explicitly enable/disable colors
	*/
	function useColors() {
		if (typeof window !== "undefined" && window.process && (window.process.type === "renderer" || window.process.__nwjs)) return true;
		if (typeof navigator !== "undefined" && navigator.userAgent && navigator.userAgent.toLowerCase().match(/(edge|trident)\/(\d+)/)) return false;
		let m;
		return typeof document !== "undefined" && document.documentElement && document.documentElement.style && document.documentElement.style.WebkitAppearance || typeof window !== "undefined" && window.console && (window.console.firebug || window.console.exception && window.console.table) || typeof navigator !== "undefined" && navigator.userAgent && (m = navigator.userAgent.toLowerCase().match(/firefox\/(\d+)/)) && parseInt(m[1], 10) >= 31 || typeof navigator !== "undefined" && navigator.userAgent && navigator.userAgent.toLowerCase().match(/applewebkit\/(\d+)/);
	}
	/**
	* Colorize log arguments if enabled.
	*
	* @api public
	*/
	function formatArgs(args) {
		args[0] = (this.useColors ? "%c" : "") + this.namespace + (this.useColors ? " %c" : " ") + args[0] + (this.useColors ? "%c " : " ") + "+" + module.exports.humanize(this.diff);
		if (!this.useColors) return;
		const c = "color: " + this.color;
		args.splice(1, 0, c, "color: inherit");
		let index = 0;
		let lastC = 0;
		args[0].replace(/%[a-zA-Z%]/g, (match) => {
			if (match === "%%") return;
			index++;
			if (match === "%c") lastC = index;
		});
		args.splice(lastC, 0, c);
	}
	/**
	* Invokes `console.debug()` when available.
	* No-op when `console.debug` is not a "function".
	* If `console.debug` is not available, falls back
	* to `console.log`.
	*
	* @api public
	*/
	exports.log = console.debug || console.log || (() => {});
	/**
	* Save `namespaces`.
	*
	* @param {String} namespaces
	* @api private
	*/
	function save(namespaces) {
		try {
			if (namespaces) exports.storage.setItem("debug", namespaces);
			else exports.storage.removeItem("debug");
		} catch (error) {}
	}
	/**
	* Load `namespaces`.
	*
	* @return {String} returns the previously persisted debug modes
	* @api private
	*/
	function load() {
		let r;
		try {
			r = exports.storage.getItem("debug") || exports.storage.getItem("DEBUG");
		} catch (error) {}
		if (!r && typeof process !== "undefined" && "env" in process) r = process.env.DEBUG;
		return r;
	}
	/**
	* Localstorage attempts to return the localstorage.
	*
	* This is necessary because safari throws
	* when a user disables cookies/localstorage
	* and you attempt to access it.
	*
	* @return {LocalStorage}
	* @api private
	*/
	function localstorage() {
		try {
			return localStorage;
		} catch (error) {}
	}
	module.exports = require_common()(exports);
	const { formatters } = module.exports;
	/**
	* Map %j to `JSON.stringify()`, since no Web Inspectors do that by default.
	*/
	formatters.j = function(v) {
		try {
			return JSON.stringify(v);
		} catch (error) {
			return "[UnexpectedJSONParseError]: " + error.message;
		}
	};
}));
// ../painel/node_modules/debug/src/node.js
var require_node$1 = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* Module dependencies.
	*/
	const tty = __require("tty");
	const util = __require("util");
	/**
	* This is the Node.js implementation of `debug()`.
	*/
	exports.init = init;
	exports.log = log;
	exports.formatArgs = formatArgs;
	exports.save = save;
	exports.load = load;
	exports.useColors = useColors;
	exports.destroy = util.deprecate(() => {}, "Instance method `debug.destroy()` is deprecated and no longer does anything. It will be removed in the next major version of `debug`.");
	/**
	* Colors.
	*/
	exports.colors = [
		6,
		2,
		3,
		4,
		5,
		1
	];
	try {
		const supportsColor = __require("supports-color");
		if (supportsColor && (supportsColor.stderr || supportsColor).level >= 2) exports.colors = [
			20,
			21,
			26,
			27,
			32,
			33,
			38,
			39,
			40,
			41,
			42,
			43,
			44,
			45,
			56,
			57,
			62,
			63,
			68,
			69,
			74,
			75,
			76,
			77,
			78,
			79,
			80,
			81,
			92,
			93,
			98,
			99,
			112,
			113,
			128,
			129,
			134,
			135,
			148,
			149,
			160,
			161,
			162,
			163,
			164,
			165,
			166,
			167,
			168,
			169,
			170,
			171,
			172,
			173,
			178,
			179,
			184,
			185,
			196,
			197,
			198,
			199,
			200,
			201,
			202,
			203,
			204,
			205,
			206,
			207,
			208,
			209,
			214,
			215,
			220,
			221
		];
	} catch (error) {}
	/**
	* Build up the default `inspectOpts` object from the environment variables.
	*
	*   $ DEBUG_COLORS=no DEBUG_DEPTH=10 DEBUG_SHOW_HIDDEN=enabled node script.js
	*/
	exports.inspectOpts = Object.keys(process.env).filter((key) => {
		return /^debug_/i.test(key);
	}).reduce((obj, key) => {
		const prop = key.substring(6).toLowerCase().replace(/_([a-z])/g, (_, k) => {
			return k.toUpperCase();
		});
		let val = process.env[key];
		if (/^(yes|on|true|enabled)$/i.test(val)) val = true;
		else if (/^(no|off|false|disabled)$/i.test(val)) val = false;
		else if (val === "null") val = null;
		else val = Number(val);
		obj[prop] = val;
		return obj;
	}, {});
	/**
	* Is stdout a TTY? Colored output is enabled when `true`.
	*/
	function useColors() {
		return "colors" in exports.inspectOpts ? Boolean(exports.inspectOpts.colors) : tty.isatty(process.stderr.fd);
	}
	/**
	* Adds ANSI color escape codes if enabled.
	*
	* @api public
	*/
	function formatArgs(args) {
		const { namespace: name, useColors } = this;
		if (useColors) {
			const c = this.color;
			const colorCode = "\x1B[3" + (c < 8 ? c : "8;5;" + c);
			const prefix = `  ${colorCode};1m${name} \u001B[0m`;
			args[0] = prefix + args[0].split("\n").join("\n" + prefix);
			args.push(colorCode + "m+" + module.exports.humanize(this.diff) + "\x1B[0m");
		} else args[0] = getDate() + name + " " + args[0];
	}
	function getDate() {
		if (exports.inspectOpts.hideDate) return "";
		return (/* @__PURE__ */ new Date()).toISOString() + " ";
	}
	/**
	* Invokes `util.formatWithOptions()` with the specified arguments and writes to stderr.
	*/
	function log(...args) {
		return process.stderr.write(util.formatWithOptions(exports.inspectOpts, ...args) + "\n");
	}
	/**
	* Save `namespaces`.
	*
	* @param {String} namespaces
	* @api private
	*/
	function save(namespaces) {
		if (namespaces) process.env.DEBUG = namespaces;
		else delete process.env.DEBUG;
	}
	/**
	* Load `namespaces`.
	*
	* @return {String} returns the previously persisted debug modes
	* @api private
	*/
	function load() {
		return process.env.DEBUG;
	}
	/**
	* Init logic for `debug` instances.
	*
	* Create a new `inspectOpts` object in case `useColors` is set
	* differently for a particular `debug` instance.
	*/
	function init(debug) {
		debug.inspectOpts = {};
		const keys = Object.keys(exports.inspectOpts);
		for (let i = 0; i < keys.length; i++) debug.inspectOpts[keys[i]] = exports.inspectOpts[keys[i]];
	}
	module.exports = require_common()(exports);
	const { formatters } = module.exports;
	/**
	* Map %o to `util.inspect()`, all on a single line.
	*/
	formatters.o = function(v) {
		this.inspectOpts.colors = this.useColors;
		return util.inspect(v, this.inspectOpts).split("\n").map((str) => str.trim()).join(" ");
	};
	/**
	* Map %O to `util.inspect()`, allowing multiple lines if needed.
	*/
	formatters.O = function(v) {
		this.inspectOpts.colors = this.useColors;
		return util.inspect(v, this.inspectOpts);
	};
}));
// ../painel/node_modules/agent-base/dist/index.js
var import_src = /* @__PURE__ */ __toESM((/* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* Detect Electron renderer / nwjs process, which is node, but we should
	* treat as a browser.
	*/
	if (typeof process === "undefined" || process.type === "renderer" || process.browser === true || process.__nwjs) module.exports = require_browser();
	else module.exports = require_node$1();
})))(), 1);
const INTERNAL = Symbol("AgentBaseInternalState");
var Agent = class extends http.Agent {
	constructor(opts) {
		super(opts);
		this[INTERNAL] = {};
	}
	/**
	* Determine whether this is an `http` or `https` request.
	*/
	isSecureEndpoint(options) {
		if (options) {
			if (typeof options.secureEndpoint === "boolean") return options.secureEndpoint;
			if (typeof options.protocol === "string") return options.protocol === "https:";
		}
		const { stack } = /* @__PURE__ */ new Error();
		if (typeof stack !== "string") return false;
		return stack.split("\n").some((l) => l.indexOf("(https.js:") !== -1 || l.indexOf("node:https:") !== -1);
	}
	incrementSockets(name) {
		if (this.maxSockets === 1e400 && this.maxTotalSockets === 1e400) return null;
		if (!this.sockets[name]) this.sockets[name] = [];
		const fakeSocket = new net.Socket({ writable: false });
		this.sockets[name].push(fakeSocket);
		this.totalSocketCount++;
		return fakeSocket;
	}
	decrementSockets(name, socket) {
		if (!this.sockets[name] || socket === null) return;
		const sockets = this.sockets[name];
		const index = sockets.indexOf(socket);
		if (index !== -1) {
			sockets.splice(index, 1);
			this.totalSocketCount--;
			if (sockets.length === 0) delete this.sockets[name];
		}
	}
	getName(options) {
		if (this.isSecureEndpoint(options)) return Agent$1.prototype.getName.call(this, options);
		return super.getName(options);
	}
	createSocket(req, options, cb) {
		const connectOpts = {
			...options,
			secureEndpoint: this.isSecureEndpoint(options)
		};
		const name = this.getName(connectOpts);
		const fakeSocket = this.incrementSockets(name);
		Promise.resolve().then(() => this.connect(req, connectOpts)).then((socket) => {
			this.decrementSockets(name, fakeSocket);
			if (typeof socket.addRequest === "function") try {
				return socket.addRequest(req, connectOpts);
			} catch (err) {
				return cb(err);
			}
			this[INTERNAL].currentSocket = socket;
			super.createSocket(req, options, cb);
		}, (err) => {
			this.decrementSockets(name, fakeSocket);
			cb(err);
		});
	}
	createConnection() {
		const socket = this[INTERNAL].currentSocket;
		this[INTERNAL].currentSocket = void 0;
		if (!socket) throw new Error("No socket was returned in the `connect()` function");
		return socket;
	}
	get defaultPort() {
		return this[INTERNAL].defaultPort ?? (this.protocol === "https:" ? 443 : 80);
	}
	set defaultPort(v) {
		if (this[INTERNAL]) this[INTERNAL].defaultPort = v;
	}
	get protocol() {
		return this[INTERNAL].protocol ?? (this.isSecureEndpoint() ? "https:" : "http:");
	}
	set protocol(v) {
		if (this[INTERNAL]) this[INTERNAL].protocol = v;
	}
};
// ../painel/node_modules/https-proxy-agent/dist/parse-proxy-response.js
const debug$1 = (0, import_src.default)("https-proxy-agent:parse-proxy-response");
function parseProxyResponse(socket) {
	return new Promise((resolve, reject) => {
		let buffersLength = 0;
		const buffers = [];
		function read() {
			const b = socket.read();
			if (b) ondata(b);
			else socket.once("readable", read);
		}
		function cleanup() {
			socket.removeListener("end", onend);
			socket.removeListener("error", onerror);
			socket.removeListener("readable", read);
		}
		function onend() {
			cleanup();
			debug$1("onend");
			reject(/* @__PURE__ */ new Error("Proxy connection ended before receiving CONNECT response"));
		}
		function onerror(err) {
			cleanup();
			debug$1("onerror %o", err);
			reject(err);
		}
		function ondata(b) {
			buffers.push(b);
			buffersLength += b.length;
			const buffered = Buffer.concat(buffers, buffersLength);
			const endOfHeaders = buffered.indexOf("\r\n\r\n");
			if (endOfHeaders === -1) {
				debug$1("have not received end of HTTP headers yet...");
				read();
				return;
			}
			const headerParts = buffered.slice(0, endOfHeaders).toString("ascii").split("\r\n");
			const firstLine = headerParts.shift();
			if (!firstLine) {
				socket.destroy();
				return reject(/* @__PURE__ */ new Error("No header received from proxy CONNECT response"));
			}
			const firstLineParts = firstLine.split(" ");
			const statusCode = +firstLineParts[1];
			const statusText = firstLineParts.slice(2).join(" ");
			const headers = {};
			for (const header of headerParts) {
				if (!header) continue;
				const firstColon = header.indexOf(":");
				if (firstColon === -1) {
					socket.destroy();
					return reject(/* @__PURE__ */ new Error(`Invalid header from proxy CONNECT response: "${header}"`));
				}
				const key = header.slice(0, firstColon).toLowerCase();
				const value = header.slice(firstColon + 1).trimStart();
				const current = headers[key];
				if (typeof current === "string") headers[key] = [current, value];
				else if (Array.isArray(current)) current.push(value);
				else headers[key] = value;
			}
			debug$1("got proxy server response: %o %o", firstLine, headers);
			cleanup();
			resolve({
				connect: {
					statusCode,
					statusText,
					headers
				},
				buffered
			});
		}
		socket.on("error", onerror);
		socket.on("end", onend);
		read();
	});
}
// ../painel/node_modules/proxy-agent-negotiate/dist/index.js
function createNegotiateAuth() {
	return async ({ response, scheme }) => {
		if (scheme.toLowerCase() !== "negotiate") throw new Error(`Expected Negotiate scheme but got "${scheme}"`);
		let kerberos;
		try {
			kerberos = await import("kerberos");
		} catch {
			throw new Error("The \"kerberos\" package is required for Negotiate proxy authentication. Install it with: npm install kerberos");
		}
		const proxyAuthenticate = response.headers["proxy-authenticate"] || "";
		const challengeHeader = Array.isArray(proxyAuthenticate) ? proxyAuthenticate[0] : proxyAuthenticate;
		const serverToken = typeof challengeHeader === "string" && challengeHeader.includes(" ") ? challengeHeader.split(" ").slice(1).join(" ") : void 0;
		const token = await (await kerberos.initializeClient("HTTP@proxy", { mechOID: kerberos.GSS_MECH_OID_SPNEGO })).step(serverToken || "");
		if (!token) throw new Error("Kerberos client.step() returned no token");
		return { headers: { "Proxy-Authorization": `Negotiate ${token}` } };
	};
}
// ../painel/node_modules/https-proxy-agent/dist/index.js
const debug = (0, import_src.default)("https-proxy-agent");
const setServernameFromNonIpHost = (options) => {
	if (options.servername === void 0 && options.host && !net.isIP(options.host)) return {
		...options,
		servername: options.host
	};
	return options;
};
/**
* The `HttpsProxyAgent` implements an HTTP Agent subclass that connects to
* the specified "HTTP(s) proxy server" in order to proxy HTTPS requests.
*
* Outgoing HTTP requests are first tunneled through the proxy server using the
* `CONNECT` HTTP request method to establish a connection to the proxy server,
* and then the proxy server connects to the destination target and issues the
* HTTP request from the proxy server.
*
* `https:` requests have their socket connection upgraded to TLS once
* the connection to the proxy server has been established.
*/
var HttpsProxyAgent = class extends Agent {
	constructor(proxy, opts) {
		super(opts);
		this.options = { path: void 0 };
		this.proxy = typeof proxy === "string" ? new URL$1(proxy) : proxy;
		this.proxyHeaders = opts?.headers ?? {};
		debug("Creating new HttpsProxyAgent instance: %o", this.proxy.href);
		if (opts?.negotiate) this.onProxyAuth = createNegotiateAuth();
		else if (opts?.onProxyAuth) this.onProxyAuth = opts.onProxyAuth;
		const host = (this.proxy.hostname || this.proxy.host).replace(/^\[|\]$/g, "");
		const port = this.proxy.port ? parseInt(this.proxy.port, 10) : this.proxy.protocol === "https:" ? 443 : 80;
		this.connectOpts = {
			ALPNProtocols: ["http/1.1"],
			...opts ? omit(opts, "headers", "onProxyAuth", "negotiate") : null,
			host,
			port
		};
	}
	/**
	* Called when the node-core HTTP client library is creating a
	* new HTTP request.
	*/
	async connect(req, opts) {
		const { proxy } = this;
		if (!opts.host) throw new TypeError("No \"host\" provided");
		let socket;
		if (proxy.protocol === "https:") {
			debug("Creating `tls.Socket`: %o", this.connectOpts);
			socket = tls.connect(setServernameFromNonIpHost(this.connectOpts));
		} else {
			debug("Creating `net.Socket`: %o", this.connectOpts);
			socket = net.connect(this.connectOpts);
		}
		const headers = typeof this.proxyHeaders === "function" ? this.proxyHeaders() : { ...this.proxyHeaders };
		const host = net.isIPv6(opts.host) ? `[${opts.host}]` : opts.host;
		let payload = `CONNECT ${host}:${opts.port} HTTP/1.1\r\n`;
		if (proxy.username || proxy.password) {
			const auth = `${decodeURIComponent(proxy.username)}:${decodeURIComponent(proxy.password)}`;
			headers["Proxy-Authorization"] = `Basic ${Buffer.from(auth).toString("base64")}`;
		}
		headers.Host = `${host}:${opts.port}`;
		if (!headers["Proxy-Connection"]) headers["Proxy-Connection"] = this.keepAlive ? "Keep-Alive" : "close";
		for (const name of Object.keys(headers)) payload += `${name}: ${headers[name]}\r\n`;
		const proxyResponsePromise = parseProxyResponse(socket);
		socket.write(`${payload}\r\n`);
		const { connect, buffered } = await proxyResponsePromise;
		req.emit("proxyConnect", connect);
		this.emit("proxyConnect", connect, req);
		req.emit("proxy", {
			proxy: this.proxy.href,
			socket
		});
		if (connect.statusCode === 200) {
			req.once("socket", resume);
			if (opts.secureEndpoint) {
				debug("Upgrading socket connection to TLS");
				return tls.connect({
					...omit(setServernameFromNonIpHost(opts), "host", "path", "port"),
					socket
				});
			}
			return socket;
		}
		if (connect.statusCode === 407 && this.onProxyAuth) {
			debug("Got 407 response, invoking onProxyAuth callback");
			socket.destroy();
			const proxyAuthenticate = connect.headers["proxy-authenticate"] || "";
			const scheme = Array.isArray(proxyAuthenticate) ? proxyAuthenticate[0].split(/\s/)[0] : proxyAuthenticate.split(/\s/)[0];
			const authResponse = await this.onProxyAuth({
				response: connect,
				scheme
			});
			return this._connectWithAuth(req, opts, authResponse.headers);
		}
		socket.destroy();
		const fakeSocket = new net.Socket({ writable: false });
		fakeSocket.readable = true;
		req.once("socket", (s) => {
			debug("Replaying proxy buffer for failed request");
			assert(s.listenerCount("data") > 0);
			s.push(buffered);
			s.push(null);
		});
		return fakeSocket;
	}
	/**
	* Retry a CONNECT request with additional auth headers.
	*/
	async _connectWithAuth(req, opts, authHeaders) {
		const { proxy } = this;
		let socket;
		if (proxy.protocol === "https:") socket = tls.connect(setServernameFromNonIpHost(this.connectOpts));
		else socket = net.connect(this.connectOpts);
		const headers = typeof this.proxyHeaders === "function" ? this.proxyHeaders() : { ...this.proxyHeaders };
		const host = net.isIPv6(opts.host) ? `[${opts.host}]` : opts.host;
		let payload = `CONNECT ${host}:${opts.port} HTTP/1.1\r\n`;
		if (proxy.username || proxy.password) {
			const auth = `${decodeURIComponent(proxy.username)}:${decodeURIComponent(proxy.password)}`;
			headers["Proxy-Authorization"] = `Basic ${Buffer.from(auth).toString("base64")}`;
		}
		Object.assign(headers, authHeaders);
		headers.Host = `${host}:${opts.port}`;
		if (!headers["Proxy-Connection"]) headers["Proxy-Connection"] = this.keepAlive ? "Keep-Alive" : "close";
		for (const name of Object.keys(headers)) payload += `${name}: ${headers[name]}\r\n`;
		const proxyResponsePromise = parseProxyResponse(socket);
		socket.write(`${payload}\r\n`);
		const { connect } = await proxyResponsePromise;
		req.emit("proxyConnect", connect);
		this.emit("proxyConnect", connect, req);
		if (connect.statusCode === 200) {
			req.once("socket", resume);
			if (opts.secureEndpoint) {
				debug("Upgrading socket connection to TLS");
				return tls.connect({
					...omit(setServernameFromNonIpHost(opts), "host", "path", "port"),
					socket
				});
			}
			return socket;
		}
		socket.destroy();
		throw new Error(`Proxy authentication failed with status ${connect.statusCode} after retry`);
	}
};
HttpsProxyAgent.protocols = ["http", "https"];
function resume(socket) {
	setImmediate(() => {
		socket.resume();
	});
}
function omit(obj, ...keys) {
	const ret = {};
	let key;
	for (key in obj) if (!keys.includes(key)) ret[key] = obj[key];
	return ret;
}
// ../painel/node_modules/web-push/src/web-push-error.js
var WebPushError = class extends Error {
	constructor(message, statusCode, headers, body, endpoint) {
		super(message);
		this.name = "WebPushError";
		this.statusCode = statusCode;
		this.headers = headers;
		this.body = body;
		this.endpoint = endpoint;
	}
};
// ../painel/node_modules/bn.js/lib/bn.js
var require_bn = /* @__PURE__ */ __commonJSMin(((exports, module, this$1) => {
	(function(module, exports) {
		"use strict";
		function assert(val, msg) {
			if (!val) throw new Error(msg || "Assertion failed");
		}
		function inherits(ctor, superCtor) {
			ctor.super_ = superCtor;
			var TempCtor = function() {};
			TempCtor.prototype = superCtor.prototype;
			ctor.prototype = new TempCtor();
			ctor.prototype.constructor = ctor;
		}
		function BN(number, base, endian) {
			if (BN.isBN(number)) return number;
			this.negative = 0;
			this.words = null;
			this.length = 0;
			this.red = null;
			if (number !== null) {
				if (base === "le" || base === "be") {
					endian = base;
					base = 10;
				}
				this._init(number || 0, base || 10, endian || "be");
			}
		}
		if (typeof module === "object") module.exports = BN;
		else exports.BN = BN;
		BN.BN = BN;
		BN.wordSize = 26;
		var Buffer;
		try {
			if (typeof window !== "undefined" && typeof window.Buffer !== "undefined") Buffer = window.Buffer;
			else Buffer = __require("buffer").Buffer;
		} catch (e) {}
		BN.isBN = function isBN(num) {
			if (num instanceof BN) return true;
			return num !== null && typeof num === "object" && num.constructor.wordSize === BN.wordSize && Array.isArray(num.words);
		};
		BN.max = function max(left, right) {
			if (left.cmp(right) > 0) return left;
			return right;
		};
		BN.min = function min(left, right) {
			if (left.cmp(right) < 0) return left;
			return right;
		};
		BN.prototype._init = function init(number, base, endian) {
			if (typeof number === "number") return this._initNumber(number, base, endian);
			if (typeof number === "object") return this._initArray(number, base, endian);
			if (base === "hex") base = 16;
			assert(base === (base | 0) && base >= 2 && base <= 36);
			number = number.toString().replace(/\s+/g, "");
			var start = 0;
			if (number[0] === "-") {
				start++;
				this.negative = 1;
			}
			if (start < number.length) {
				if (base === 16) this._parseHex(number, start, endian);
				else {
					this._parseBase(number, base, start);
					if (endian === "le") this._initArray(this.toArray(), base, endian);
				}
			}
		};
		BN.prototype._initNumber = function _initNumber(number, base, endian) {
			if (number < 0) {
				this.negative = 1;
				number = -number;
			}
			if (number < 67108864) {
				this.words = [number & 67108863];
				this.length = 1;
			} else if (number < 0x10000000000000) {
				this.words = [number & 67108863, number / 67108864 & 67108863];
				this.length = 2;
			} else {
				assert(number < 0x20000000000000);
				this.words = [
					number & 67108863,
					number / 67108864 & 67108863,
					1
				];
				this.length = 3;
			}
			if (endian !== "le") return;
			this._initArray(this.toArray(), base, endian);
		};
		BN.prototype._initArray = function _initArray(number, base, endian) {
			assert(typeof number.length === "number");
			if (number.length <= 0) {
				this.words = [0];
				this.length = 1;
				return this;
			}
			this.length = Math.ceil(number.length / 3);
			this.words = new Array(this.length);
			for (var i = 0; i < this.length; i++) this.words[i] = 0;
			var j, w;
			var off = 0;
			if (endian === "be") for (i = number.length - 1, j = 0; i >= 0; i -= 3) {
				w = number[i] | number[i - 1] << 8 | number[i - 2] << 16;
				this.words[j] |= w << off & 67108863;
				this.words[j + 1] = w >>> 26 - off & 67108863;
				off += 24;
				if (off >= 26) {
					off -= 26;
					j++;
				}
			}
			else if (endian === "le") for (i = 0, j = 0; i < number.length; i += 3) {
				w = number[i] | number[i + 1] << 8 | number[i + 2] << 16;
				this.words[j] |= w << off & 67108863;
				this.words[j + 1] = w >>> 26 - off & 67108863;
				off += 24;
				if (off >= 26) {
					off -= 26;
					j++;
				}
			}
			return this.strip();
		};
		function parseHex4Bits(string, index) {
			var c = string.charCodeAt(index);
			if (c >= 65 && c <= 70) return c - 55;
			else if (c >= 97 && c <= 102) return c - 87;
			else return c - 48 & 15;
		}
		function parseHexByte(string, lowerBound, index) {
			var r = parseHex4Bits(string, index);
			if (index - 1 >= lowerBound) r |= parseHex4Bits(string, index - 1) << 4;
			return r;
		}
		BN.prototype._parseHex = function _parseHex(number, start, endian) {
			this.length = Math.ceil((number.length - start) / 6);
			this.words = new Array(this.length);
			for (var i = 0; i < this.length; i++) this.words[i] = 0;
			var off = 0;
			var j = 0;
			var w;
			if (endian === "be") for (i = number.length - 1; i >= start; i -= 2) {
				w = parseHexByte(number, start, i) << off;
				this.words[j] |= w & 67108863;
				if (off >= 18) {
					off -= 18;
					j += 1;
					this.words[j] |= w >>> 26;
				} else off += 8;
			}
			else for (i = (number.length - start) % 2 === 0 ? start + 1 : start; i < number.length; i += 2) {
				w = parseHexByte(number, start, i) << off;
				this.words[j] |= w & 67108863;
				if (off >= 18) {
					off -= 18;
					j += 1;
					this.words[j] |= w >>> 26;
				} else off += 8;
			}
			this.strip();
		};
		function parseBase(str, start, end, mul) {
			var r = 0;
			var len = Math.min(str.length, end);
			for (var i = start; i < len; i++) {
				var c = str.charCodeAt(i) - 48;
				r *= mul;
				if (c >= 49) r += c - 49 + 10;
				else if (c >= 17) r += c - 17 + 10;
				else r += c;
			}
			return r;
		}
		BN.prototype._parseBase = function _parseBase(number, base, start) {
			this.words = [0];
			this.length = 1;
			for (var limbLen = 0, limbPow = 1; limbPow <= 67108863; limbPow *= base) limbLen++;
			limbLen--;
			limbPow = limbPow / base | 0;
			var total = number.length - start;
			var mod = total % limbLen;
			var end = Math.min(total, total - mod) + start;
			var word = 0;
			for (var i = start; i < end; i += limbLen) {
				word = parseBase(number, i, i + limbLen, base);
				this.imuln(limbPow);
				if (this.words[0] + word < 67108864) this.words[0] += word;
				else this._iaddn(word);
			}
			if (mod !== 0) {
				var pow = 1;
				word = parseBase(number, i, number.length, base);
				for (i = 0; i < mod; i++) pow *= base;
				this.imuln(pow);
				if (this.words[0] + word < 67108864) this.words[0] += word;
				else this._iaddn(word);
			}
			this.strip();
		};
		BN.prototype.copy = function copy(dest) {
			dest.words = new Array(this.length);
			for (var i = 0; i < this.length; i++) dest.words[i] = this.words[i];
			dest.length = this.length;
			dest.negative = this.negative;
			dest.red = this.red;
		};
		BN.prototype.clone = function clone() {
			var r = new BN(null);
			this.copy(r);
			return r;
		};
		BN.prototype._expand = function _expand(size) {
			while (this.length < size) this.words[this.length++] = 0;
			return this;
		};
		BN.prototype.strip = function strip() {
			while (this.length > 1 && this.words[this.length - 1] === 0) this.length--;
			return this._normSign();
		};
		BN.prototype._normSign = function _normSign() {
			if (this.length === 1 && this.words[0] === 0) this.negative = 0;
			return this;
		};
		BN.prototype.inspect = function inspect() {
			return (this.red ? "<BN-R: " : "<BN: ") + this.toString(16) + ">";
		};
		var zeros = [
			"",
			"0",
			"00",
			"000",
			"0000",
			"00000",
			"000000",
			"0000000",
			"00000000",
			"000000000",
			"0000000000",
			"00000000000",
			"000000000000",
			"0000000000000",
			"00000000000000",
			"000000000000000",
			"0000000000000000",
			"00000000000000000",
			"000000000000000000",
			"0000000000000000000",
			"00000000000000000000",
			"000000000000000000000",
			"0000000000000000000000",
			"00000000000000000000000",
			"000000000000000000000000",
			"0000000000000000000000000"
		];
		var groupSizes = [
			0,
			0,
			25,
			16,
			12,
			11,
			10,
			9,
			8,
			8,
			7,
			7,
			7,
			7,
			6,
			6,
			6,
			6,
			6,
			6,
			6,
			5,
			5,
			5,
			5,
			5,
			5,
			5,
			5,
			5,
			5,
			5,
			5,
			5,
			5,
			5,
			5
		];
		var groupBases = [
			0,
			0,
			33554432,
			43046721,
			16777216,
			48828125,
			60466176,
			40353607,
			16777216,
			43046721,
			1e7,
			19487171,
			35831808,
			62748517,
			7529536,
			0xadcea1,
			16777216,
			24137569,
			34012224,
			47045881,
			64e6,
			4084101,
			5153632,
			6436343,
			7962624,
			9765625,
			0xb54ba0,
			0xdaf26b,
			17210368,
			20511149,
			243e5,
			28629151,
			33554432,
			39135393,
			45435424,
			52521875,
			60466176
		];
		BN.prototype.toString = function toString(base, padding) {
			base = base || 10;
			padding = padding | 0 || 1;
			var out;
			if (base === 16 || base === "hex") {
				out = "";
				var off = 0;
				var carry = 0;
				for (var i = 0; i < this.length; i++) {
					var w = this.words[i];
					var word = ((w << off | carry) & 0xffffff).toString(16);
					carry = w >>> 24 - off & 0xffffff;
					off += 2;
					if (off >= 26) {
						off -= 26;
						i--;
					}
					if (carry !== 0 || i !== this.length - 1) out = zeros[6 - word.length] + word + out;
					else out = word + out;
				}
				if (carry !== 0) out = carry.toString(16) + out;
				while (out.length % padding !== 0) out = "0" + out;
				if (this.negative !== 0) out = "-" + out;
				return out;
			}
			if (base === (base | 0) && base >= 2 && base <= 36) {
				var groupSize = groupSizes[base];
				var groupBase = groupBases[base];
				out = "";
				var c = this.clone();
				c.negative = 0;
				while (!c.isZero()) {
					var r = c.modn(groupBase).toString(base);
					c = c.idivn(groupBase);
					if (!c.isZero()) out = zeros[groupSize - r.length] + r + out;
					else out = r + out;
				}
				if (this.isZero()) out = "0" + out;
				while (out.length % padding !== 0) out = "0" + out;
				if (this.negative !== 0) out = "-" + out;
				return out;
			}
			assert(false, "Base should be between 2 and 36");
		};
		BN.prototype.toNumber = function toNumber() {
			var ret = this.words[0];
			if (this.length === 2) ret += this.words[1] * 67108864;
			else if (this.length === 3 && this.words[2] === 1) ret += 0x10000000000000 + this.words[1] * 67108864;
			else if (this.length > 2) assert(false, "Number can only safely store up to 53 bits");
			return this.negative !== 0 ? -ret : ret;
		};
		BN.prototype.toJSON = function toJSON() {
			return this.toString(16);
		};
		BN.prototype.toBuffer = function toBuffer(endian, length) {
			assert(typeof Buffer !== "undefined");
			return this.toArrayLike(Buffer, endian, length);
		};
		BN.prototype.toArray = function toArray(endian, length) {
			return this.toArrayLike(Array, endian, length);
		};
		BN.prototype.toArrayLike = function toArrayLike(ArrayType, endian, length) {
			var byteLength = this.byteLength();
			var reqLength = length || Math.max(1, byteLength);
			assert(byteLength <= reqLength, "byte array longer than desired length");
			assert(reqLength > 0, "Requested array length <= 0");
			this.strip();
			var littleEndian = endian === "le";
			var res = new ArrayType(reqLength);
			var b, i;
			var q = this.clone();
			if (!littleEndian) {
				for (i = 0; i < reqLength - byteLength; i++) res[i] = 0;
				for (i = 0; !q.isZero(); i++) {
					b = q.andln(255);
					q.iushrn(8);
					res[reqLength - i - 1] = b;
				}
			} else {
				for (i = 0; !q.isZero(); i++) {
					b = q.andln(255);
					q.iushrn(8);
					res[i] = b;
				}
				for (; i < reqLength; i++) res[i] = 0;
			}
			return res;
		};
		if (Math.clz32) BN.prototype._countBits = function _countBits(w) {
			return 32 - Math.clz32(w);
		};
		else BN.prototype._countBits = function _countBits(w) {
			var t = w;
			var r = 0;
			if (t >= 4096) {
				r += 13;
				t >>>= 13;
			}
			if (t >= 64) {
				r += 7;
				t >>>= 7;
			}
			if (t >= 8) {
				r += 4;
				t >>>= 4;
			}
			if (t >= 2) {
				r += 2;
				t >>>= 2;
			}
			return r + t;
		};
		BN.prototype._zeroBits = function _zeroBits(w) {
			if (w === 0) return 26;
			var t = w;
			var r = 0;
			if ((t & 8191) === 0) {
				r += 13;
				t >>>= 13;
			}
			if ((t & 127) === 0) {
				r += 7;
				t >>>= 7;
			}
			if ((t & 15) === 0) {
				r += 4;
				t >>>= 4;
			}
			if ((t & 3) === 0) {
				r += 2;
				t >>>= 2;
			}
			if ((t & 1) === 0) r++;
			return r;
		};
		BN.prototype.bitLength = function bitLength() {
			var w = this.words[this.length - 1];
			var hi = this._countBits(w);
			return (this.length - 1) * 26 + hi;
		};
		function toBitArray(num) {
			var w = new Array(num.bitLength());
			for (var bit = 0; bit < w.length; bit++) {
				var off = bit / 26 | 0;
				var wbit = bit % 26;
				w[bit] = (num.words[off] & 1 << wbit) >>> wbit;
			}
			return w;
		}
		BN.prototype.zeroBits = function zeroBits() {
			if (this.isZero()) return 0;
			var r = 0;
			for (var i = 0; i < this.length; i++) {
				var b = this._zeroBits(this.words[i]);
				r += b;
				if (b !== 26) break;
			}
			return r;
		};
		BN.prototype.byteLength = function byteLength() {
			return Math.ceil(this.bitLength() / 8);
		};
		BN.prototype.toTwos = function toTwos(width) {
			if (this.negative !== 0) return this.abs().inotn(width).iaddn(1);
			return this.clone();
		};
		BN.prototype.fromTwos = function fromTwos(width) {
			if (this.testn(width - 1)) return this.notn(width).iaddn(1).ineg();
			return this.clone();
		};
		BN.prototype.isNeg = function isNeg() {
			return this.negative !== 0;
		};
		BN.prototype.neg = function neg() {
			return this.clone().ineg();
		};
		BN.prototype.ineg = function ineg() {
			if (!this.isZero()) this.negative ^= 1;
			return this;
		};
		BN.prototype.iuor = function iuor(num) {
			while (this.length < num.length) this.words[this.length++] = 0;
			for (var i = 0; i < num.length; i++) this.words[i] = this.words[i] | num.words[i];
			return this.strip();
		};
		BN.prototype.ior = function ior(num) {
			assert((this.negative | num.negative) === 0);
			return this.iuor(num);
		};
		BN.prototype.or = function or(num) {
			if (this.length > num.length) return this.clone().ior(num);
			return num.clone().ior(this);
		};
		BN.prototype.uor = function uor(num) {
			if (this.length > num.length) return this.clone().iuor(num);
			return num.clone().iuor(this);
		};
		BN.prototype.iuand = function iuand(num) {
			var b;
			if (this.length > num.length) b = num;
			else b = this;
			for (var i = 0; i < b.length; i++) this.words[i] = this.words[i] & num.words[i];
			this.length = b.length;
			return this.strip();
		};
		BN.prototype.iand = function iand(num) {
			assert((this.negative | num.negative) === 0);
			return this.iuand(num);
		};
		BN.prototype.and = function and(num) {
			if (this.length > num.length) return this.clone().iand(num);
			return num.clone().iand(this);
		};
		BN.prototype.uand = function uand(num) {
			if (this.length > num.length) return this.clone().iuand(num);
			return num.clone().iuand(this);
		};
		BN.prototype.iuxor = function iuxor(num) {
			var a;
			var b;
			if (this.length > num.length) {
				a = this;
				b = num;
			} else {
				a = num;
				b = this;
			}
			for (var i = 0; i < b.length; i++) this.words[i] = a.words[i] ^ b.words[i];
			if (this !== a) for (; i < a.length; i++) this.words[i] = a.words[i];
			this.length = a.length;
			return this.strip();
		};
		BN.prototype.ixor = function ixor(num) {
			assert((this.negative | num.negative) === 0);
			return this.iuxor(num);
		};
		BN.prototype.xor = function xor(num) {
			if (this.length > num.length) return this.clone().ixor(num);
			return num.clone().ixor(this);
		};
		BN.prototype.uxor = function uxor(num) {
			if (this.length > num.length) return this.clone().iuxor(num);
			return num.clone().iuxor(this);
		};
		BN.prototype.inotn = function inotn(width) {
			assert(typeof width === "number" && width >= 0);
			var bytesNeeded = Math.ceil(width / 26) | 0;
			var bitsLeft = width % 26;
			this._expand(bytesNeeded);
			if (bitsLeft > 0) bytesNeeded--;
			for (var i = 0; i < bytesNeeded; i++) this.words[i] = ~this.words[i] & 67108863;
			if (bitsLeft > 0) {
				this.words[i] = ~this.words[i] & 67108863 >> 26 - bitsLeft;
				i++;
			}
			for (; i < this.length; i++) this.words[i] = 0;
			return this.strip();
		};
		BN.prototype.notn = function notn(width) {
			return this.clone().inotn(width);
		};
		BN.prototype.setn = function setn(bit, val) {
			assert(typeof bit === "number" && bit >= 0);
			var off = bit / 26 | 0;
			var wbit = bit % 26;
			this._expand(off + 1);
			if (val) this.words[off] = this.words[off] | 1 << wbit;
			else this.words[off] = this.words[off] & ~(1 << wbit);
			return this.strip();
		};
		BN.prototype.iadd = function iadd(num) {
			var r;
			if (this.negative !== 0 && num.negative === 0) {
				this.negative = 0;
				r = this.isub(num);
				this.negative ^= 1;
				return this._normSign();
			} else if (this.negative === 0 && num.negative !== 0) {
				num.negative = 0;
				r = this.isub(num);
				num.negative = 1;
				return r._normSign();
			}
			var a, b;
			if (this.length > num.length) {
				a = this;
				b = num;
			} else {
				a = num;
				b = this;
			}
			var carry = 0;
			for (var i = 0; i < b.length; i++) {
				r = (a.words[i] | 0) + (b.words[i] | 0) + carry;
				this.words[i] = r & 67108863;
				carry = r >>> 26;
			}
			for (; carry !== 0 && i < a.length; i++) {
				r = (a.words[i] | 0) + carry;
				this.words[i] = r & 67108863;
				carry = r >>> 26;
			}
			this.length = a.length;
			if (carry !== 0) {
				this.words[this.length] = carry;
				this.length++;
			} else if (a !== this) for (; i < a.length; i++) this.words[i] = a.words[i];
			return this;
		};
		BN.prototype.add = function add(num) {
			var res;
			if (num.negative !== 0 && this.negative === 0) {
				num.negative = 0;
				res = this.sub(num);
				num.negative ^= 1;
				return res;
			} else if (num.negative === 0 && this.negative !== 0) {
				this.negative = 0;
				res = num.sub(this);
				this.negative = 1;
				return res;
			}
			if (this.length > num.length) return this.clone().iadd(num);
			return num.clone().iadd(this);
		};
		BN.prototype.isub = function isub(num) {
			if (num.negative !== 0) {
				num.negative = 0;
				var r = this.iadd(num);
				num.negative = 1;
				return r._normSign();
			} else if (this.negative !== 0) {
				this.negative = 0;
				this.iadd(num);
				this.negative = 1;
				return this._normSign();
			}
			var cmp = this.cmp(num);
			if (cmp === 0) {
				this.negative = 0;
				this.length = 1;
				this.words[0] = 0;
				return this;
			}
			var a, b;
			if (cmp > 0) {
				a = this;
				b = num;
			} else {
				a = num;
				b = this;
			}
			var carry = 0;
			for (var i = 0; i < b.length; i++) {
				r = (a.words[i] | 0) - (b.words[i] | 0) + carry;
				carry = r >> 26;
				this.words[i] = r & 67108863;
			}
			for (; carry !== 0 && i < a.length; i++) {
				r = (a.words[i] | 0) + carry;
				carry = r >> 26;
				this.words[i] = r & 67108863;
			}
			if (carry === 0 && i < a.length && a !== this) for (; i < a.length; i++) this.words[i] = a.words[i];
			this.length = Math.max(this.length, i);
			if (a !== this) this.negative = 1;
			return this.strip();
		};
		BN.prototype.sub = function sub(num) {
			return this.clone().isub(num);
		};
		function smallMulTo(self, num, out) {
			out.negative = num.negative ^ self.negative;
			var len = self.length + num.length | 0;
			out.length = len;
			len = len - 1 | 0;
			var a = self.words[0] | 0;
			var b = num.words[0] | 0;
			var r = a * b;
			var lo = r & 67108863;
			var carry = r / 67108864 | 0;
			out.words[0] = lo;
			for (var k = 1; k < len; k++) {
				var ncarry = carry >>> 26;
				var rword = carry & 67108863;
				var maxJ = Math.min(k, num.length - 1);
				for (var j = Math.max(0, k - self.length + 1); j <= maxJ; j++) {
					var i = k - j | 0;
					a = self.words[i] | 0;
					b = num.words[j] | 0;
					r = a * b + rword;
					ncarry += r / 67108864 | 0;
					rword = r & 67108863;
				}
				out.words[k] = rword | 0;
				carry = ncarry | 0;
			}
			if (carry !== 0) out.words[k] = carry | 0;
			else out.length--;
			return out.strip();
		}
		var comb10MulTo = function comb10MulTo(self, num, out) {
			var a = self.words;
			var b = num.words;
			var o = out.words;
			var c = 0;
			var lo;
			var mid;
			var hi;
			var a0 = a[0] | 0;
			var al0 = a0 & 8191;
			var ah0 = a0 >>> 13;
			var a1 = a[1] | 0;
			var al1 = a1 & 8191;
			var ah1 = a1 >>> 13;
			var a2 = a[2] | 0;
			var al2 = a2 & 8191;
			var ah2 = a2 >>> 13;
			var a3 = a[3] | 0;
			var al3 = a3 & 8191;
			var ah3 = a3 >>> 13;
			var a4 = a[4] | 0;
			var al4 = a4 & 8191;
			var ah4 = a4 >>> 13;
			var a5 = a[5] | 0;
			var al5 = a5 & 8191;
			var ah5 = a5 >>> 13;
			var a6 = a[6] | 0;
			var al6 = a6 & 8191;
			var ah6 = a6 >>> 13;
			var a7 = a[7] | 0;
			var al7 = a7 & 8191;
			var ah7 = a7 >>> 13;
			var a8 = a[8] | 0;
			var al8 = a8 & 8191;
			var ah8 = a8 >>> 13;
			var a9 = a[9] | 0;
			var al9 = a9 & 8191;
			var ah9 = a9 >>> 13;
			var b0 = b[0] | 0;
			var bl0 = b0 & 8191;
			var bh0 = b0 >>> 13;
			var b1 = b[1] | 0;
			var bl1 = b1 & 8191;
			var bh1 = b1 >>> 13;
			var b2 = b[2] | 0;
			var bl2 = b2 & 8191;
			var bh2 = b2 >>> 13;
			var b3 = b[3] | 0;
			var bl3 = b3 & 8191;
			var bh3 = b3 >>> 13;
			var b4 = b[4] | 0;
			var bl4 = b4 & 8191;
			var bh4 = b4 >>> 13;
			var b5 = b[5] | 0;
			var bl5 = b5 & 8191;
			var bh5 = b5 >>> 13;
			var b6 = b[6] | 0;
			var bl6 = b6 & 8191;
			var bh6 = b6 >>> 13;
			var b7 = b[7] | 0;
			var bl7 = b7 & 8191;
			var bh7 = b7 >>> 13;
			var b8 = b[8] | 0;
			var bl8 = b8 & 8191;
			var bh8 = b8 >>> 13;
			var b9 = b[9] | 0;
			var bl9 = b9 & 8191;
			var bh9 = b9 >>> 13;
			out.negative = self.negative ^ num.negative;
			out.length = 19;
			lo = Math.imul(al0, bl0);
			mid = Math.imul(al0, bh0);
			mid = mid + Math.imul(ah0, bl0) | 0;
			hi = Math.imul(ah0, bh0);
			var w0 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w0 >>> 26) | 0;
			w0 &= 67108863;
			lo = Math.imul(al1, bl0);
			mid = Math.imul(al1, bh0);
			mid = mid + Math.imul(ah1, bl0) | 0;
			hi = Math.imul(ah1, bh0);
			lo = lo + Math.imul(al0, bl1) | 0;
			mid = mid + Math.imul(al0, bh1) | 0;
			mid = mid + Math.imul(ah0, bl1) | 0;
			hi = hi + Math.imul(ah0, bh1) | 0;
			var w1 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w1 >>> 26) | 0;
			w1 &= 67108863;
			lo = Math.imul(al2, bl0);
			mid = Math.imul(al2, bh0);
			mid = mid + Math.imul(ah2, bl0) | 0;
			hi = Math.imul(ah2, bh0);
			lo = lo + Math.imul(al1, bl1) | 0;
			mid = mid + Math.imul(al1, bh1) | 0;
			mid = mid + Math.imul(ah1, bl1) | 0;
			hi = hi + Math.imul(ah1, bh1) | 0;
			lo = lo + Math.imul(al0, bl2) | 0;
			mid = mid + Math.imul(al0, bh2) | 0;
			mid = mid + Math.imul(ah0, bl2) | 0;
			hi = hi + Math.imul(ah0, bh2) | 0;
			var w2 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w2 >>> 26) | 0;
			w2 &= 67108863;
			lo = Math.imul(al3, bl0);
			mid = Math.imul(al3, bh0);
			mid = mid + Math.imul(ah3, bl0) | 0;
			hi = Math.imul(ah3, bh0);
			lo = lo + Math.imul(al2, bl1) | 0;
			mid = mid + Math.imul(al2, bh1) | 0;
			mid = mid + Math.imul(ah2, bl1) | 0;
			hi = hi + Math.imul(ah2, bh1) | 0;
			lo = lo + Math.imul(al1, bl2) | 0;
			mid = mid + Math.imul(al1, bh2) | 0;
			mid = mid + Math.imul(ah1, bl2) | 0;
			hi = hi + Math.imul(ah1, bh2) | 0;
			lo = lo + Math.imul(al0, bl3) | 0;
			mid = mid + Math.imul(al0, bh3) | 0;
			mid = mid + Math.imul(ah0, bl3) | 0;
			hi = hi + Math.imul(ah0, bh3) | 0;
			var w3 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w3 >>> 26) | 0;
			w3 &= 67108863;
			lo = Math.imul(al4, bl0);
			mid = Math.imul(al4, bh0);
			mid = mid + Math.imul(ah4, bl0) | 0;
			hi = Math.imul(ah4, bh0);
			lo = lo + Math.imul(al3, bl1) | 0;
			mid = mid + Math.imul(al3, bh1) | 0;
			mid = mid + Math.imul(ah3, bl1) | 0;
			hi = hi + Math.imul(ah3, bh1) | 0;
			lo = lo + Math.imul(al2, bl2) | 0;
			mid = mid + Math.imul(al2, bh2) | 0;
			mid = mid + Math.imul(ah2, bl2) | 0;
			hi = hi + Math.imul(ah2, bh2) | 0;
			lo = lo + Math.imul(al1, bl3) | 0;
			mid = mid + Math.imul(al1, bh3) | 0;
			mid = mid + Math.imul(ah1, bl3) | 0;
			hi = hi + Math.imul(ah1, bh3) | 0;
			lo = lo + Math.imul(al0, bl4) | 0;
			mid = mid + Math.imul(al0, bh4) | 0;
			mid = mid + Math.imul(ah0, bl4) | 0;
			hi = hi + Math.imul(ah0, bh4) | 0;
			var w4 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w4 >>> 26) | 0;
			w4 &= 67108863;
			lo = Math.imul(al5, bl0);
			mid = Math.imul(al5, bh0);
			mid = mid + Math.imul(ah5, bl0) | 0;
			hi = Math.imul(ah5, bh0);
			lo = lo + Math.imul(al4, bl1) | 0;
			mid = mid + Math.imul(al4, bh1) | 0;
			mid = mid + Math.imul(ah4, bl1) | 0;
			hi = hi + Math.imul(ah4, bh1) | 0;
			lo = lo + Math.imul(al3, bl2) | 0;
			mid = mid + Math.imul(al3, bh2) | 0;
			mid = mid + Math.imul(ah3, bl2) | 0;
			hi = hi + Math.imul(ah3, bh2) | 0;
			lo = lo + Math.imul(al2, bl3) | 0;
			mid = mid + Math.imul(al2, bh3) | 0;
			mid = mid + Math.imul(ah2, bl3) | 0;
			hi = hi + Math.imul(ah2, bh3) | 0;
			lo = lo + Math.imul(al1, bl4) | 0;
			mid = mid + Math.imul(al1, bh4) | 0;
			mid = mid + Math.imul(ah1, bl4) | 0;
			hi = hi + Math.imul(ah1, bh4) | 0;
			lo = lo + Math.imul(al0, bl5) | 0;
			mid = mid + Math.imul(al0, bh5) | 0;
			mid = mid + Math.imul(ah0, bl5) | 0;
			hi = hi + Math.imul(ah0, bh5) | 0;
			var w5 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w5 >>> 26) | 0;
			w5 &= 67108863;
			lo = Math.imul(al6, bl0);
			mid = Math.imul(al6, bh0);
			mid = mid + Math.imul(ah6, bl0) | 0;
			hi = Math.imul(ah6, bh0);
			lo = lo + Math.imul(al5, bl1) | 0;
			mid = mid + Math.imul(al5, bh1) | 0;
			mid = mid + Math.imul(ah5, bl1) | 0;
			hi = hi + Math.imul(ah5, bh1) | 0;
			lo = lo + Math.imul(al4, bl2) | 0;
			mid = mid + Math.imul(al4, bh2) | 0;
			mid = mid + Math.imul(ah4, bl2) | 0;
			hi = hi + Math.imul(ah4, bh2) | 0;
			lo = lo + Math.imul(al3, bl3) | 0;
			mid = mid + Math.imul(al3, bh3) | 0;
			mid = mid + Math.imul(ah3, bl3) | 0;
			hi = hi + Math.imul(ah3, bh3) | 0;
			lo = lo + Math.imul(al2, bl4) | 0;
			mid = mid + Math.imul(al2, bh4) | 0;
			mid = mid + Math.imul(ah2, bl4) | 0;
			hi = hi + Math.imul(ah2, bh4) | 0;
			lo = lo + Math.imul(al1, bl5) | 0;
			mid = mid + Math.imul(al1, bh5) | 0;
			mid = mid + Math.imul(ah1, bl5) | 0;
			hi = hi + Math.imul(ah1, bh5) | 0;
			lo = lo + Math.imul(al0, bl6) | 0;
			mid = mid + Math.imul(al0, bh6) | 0;
			mid = mid + Math.imul(ah0, bl6) | 0;
			hi = hi + Math.imul(ah0, bh6) | 0;
			var w6 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w6 >>> 26) | 0;
			w6 &= 67108863;
			lo = Math.imul(al7, bl0);
			mid = Math.imul(al7, bh0);
			mid = mid + Math.imul(ah7, bl0) | 0;
			hi = Math.imul(ah7, bh0);
			lo = lo + Math.imul(al6, bl1) | 0;
			mid = mid + Math.imul(al6, bh1) | 0;
			mid = mid + Math.imul(ah6, bl1) | 0;
			hi = hi + Math.imul(ah6, bh1) | 0;
			lo = lo + Math.imul(al5, bl2) | 0;
			mid = mid + Math.imul(al5, bh2) | 0;
			mid = mid + Math.imul(ah5, bl2) | 0;
			hi = hi + Math.imul(ah5, bh2) | 0;
			lo = lo + Math.imul(al4, bl3) | 0;
			mid = mid + Math.imul(al4, bh3) | 0;
			mid = mid + Math.imul(ah4, bl3) | 0;
			hi = hi + Math.imul(ah4, bh3) | 0;
			lo = lo + Math.imul(al3, bl4) | 0;
			mid = mid + Math.imul(al3, bh4) | 0;
			mid = mid + Math.imul(ah3, bl4) | 0;
			hi = hi + Math.imul(ah3, bh4) | 0;
			lo = lo + Math.imul(al2, bl5) | 0;
			mid = mid + Math.imul(al2, bh5) | 0;
			mid = mid + Math.imul(ah2, bl5) | 0;
			hi = hi + Math.imul(ah2, bh5) | 0;
			lo = lo + Math.imul(al1, bl6) | 0;
			mid = mid + Math.imul(al1, bh6) | 0;
			mid = mid + Math.imul(ah1, bl6) | 0;
			hi = hi + Math.imul(ah1, bh6) | 0;
			lo = lo + Math.imul(al0, bl7) | 0;
			mid = mid + Math.imul(al0, bh7) | 0;
			mid = mid + Math.imul(ah0, bl7) | 0;
			hi = hi + Math.imul(ah0, bh7) | 0;
			var w7 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w7 >>> 26) | 0;
			w7 &= 67108863;
			lo = Math.imul(al8, bl0);
			mid = Math.imul(al8, bh0);
			mid = mid + Math.imul(ah8, bl0) | 0;
			hi = Math.imul(ah8, bh0);
			lo = lo + Math.imul(al7, bl1) | 0;
			mid = mid + Math.imul(al7, bh1) | 0;
			mid = mid + Math.imul(ah7, bl1) | 0;
			hi = hi + Math.imul(ah7, bh1) | 0;
			lo = lo + Math.imul(al6, bl2) | 0;
			mid = mid + Math.imul(al6, bh2) | 0;
			mid = mid + Math.imul(ah6, bl2) | 0;
			hi = hi + Math.imul(ah6, bh2) | 0;
			lo = lo + Math.imul(al5, bl3) | 0;
			mid = mid + Math.imul(al5, bh3) | 0;
			mid = mid + Math.imul(ah5, bl3) | 0;
			hi = hi + Math.imul(ah5, bh3) | 0;
			lo = lo + Math.imul(al4, bl4) | 0;
			mid = mid + Math.imul(al4, bh4) | 0;
			mid = mid + Math.imul(ah4, bl4) | 0;
			hi = hi + Math.imul(ah4, bh4) | 0;
			lo = lo + Math.imul(al3, bl5) | 0;
			mid = mid + Math.imul(al3, bh5) | 0;
			mid = mid + Math.imul(ah3, bl5) | 0;
			hi = hi + Math.imul(ah3, bh5) | 0;
			lo = lo + Math.imul(al2, bl6) | 0;
			mid = mid + Math.imul(al2, bh6) | 0;
			mid = mid + Math.imul(ah2, bl6) | 0;
			hi = hi + Math.imul(ah2, bh6) | 0;
			lo = lo + Math.imul(al1, bl7) | 0;
			mid = mid + Math.imul(al1, bh7) | 0;
			mid = mid + Math.imul(ah1, bl7) | 0;
			hi = hi + Math.imul(ah1, bh7) | 0;
			lo = lo + Math.imul(al0, bl8) | 0;
			mid = mid + Math.imul(al0, bh8) | 0;
			mid = mid + Math.imul(ah0, bl8) | 0;
			hi = hi + Math.imul(ah0, bh8) | 0;
			var w8 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w8 >>> 26) | 0;
			w8 &= 67108863;
			lo = Math.imul(al9, bl0);
			mid = Math.imul(al9, bh0);
			mid = mid + Math.imul(ah9, bl0) | 0;
			hi = Math.imul(ah9, bh0);
			lo = lo + Math.imul(al8, bl1) | 0;
			mid = mid + Math.imul(al8, bh1) | 0;
			mid = mid + Math.imul(ah8, bl1) | 0;
			hi = hi + Math.imul(ah8, bh1) | 0;
			lo = lo + Math.imul(al7, bl2) | 0;
			mid = mid + Math.imul(al7, bh2) | 0;
			mid = mid + Math.imul(ah7, bl2) | 0;
			hi = hi + Math.imul(ah7, bh2) | 0;
			lo = lo + Math.imul(al6, bl3) | 0;
			mid = mid + Math.imul(al6, bh3) | 0;
			mid = mid + Math.imul(ah6, bl3) | 0;
			hi = hi + Math.imul(ah6, bh3) | 0;
			lo = lo + Math.imul(al5, bl4) | 0;
			mid = mid + Math.imul(al5, bh4) | 0;
			mid = mid + Math.imul(ah5, bl4) | 0;
			hi = hi + Math.imul(ah5, bh4) | 0;
			lo = lo + Math.imul(al4, bl5) | 0;
			mid = mid + Math.imul(al4, bh5) | 0;
			mid = mid + Math.imul(ah4, bl5) | 0;
			hi = hi + Math.imul(ah4, bh5) | 0;
			lo = lo + Math.imul(al3, bl6) | 0;
			mid = mid + Math.imul(al3, bh6) | 0;
			mid = mid + Math.imul(ah3, bl6) | 0;
			hi = hi + Math.imul(ah3, bh6) | 0;
			lo = lo + Math.imul(al2, bl7) | 0;
			mid = mid + Math.imul(al2, bh7) | 0;
			mid = mid + Math.imul(ah2, bl7) | 0;
			hi = hi + Math.imul(ah2, bh7) | 0;
			lo = lo + Math.imul(al1, bl8) | 0;
			mid = mid + Math.imul(al1, bh8) | 0;
			mid = mid + Math.imul(ah1, bl8) | 0;
			hi = hi + Math.imul(ah1, bh8) | 0;
			lo = lo + Math.imul(al0, bl9) | 0;
			mid = mid + Math.imul(al0, bh9) | 0;
			mid = mid + Math.imul(ah0, bl9) | 0;
			hi = hi + Math.imul(ah0, bh9) | 0;
			var w9 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w9 >>> 26) | 0;
			w9 &= 67108863;
			lo = Math.imul(al9, bl1);
			mid = Math.imul(al9, bh1);
			mid = mid + Math.imul(ah9, bl1) | 0;
			hi = Math.imul(ah9, bh1);
			lo = lo + Math.imul(al8, bl2) | 0;
			mid = mid + Math.imul(al8, bh2) | 0;
			mid = mid + Math.imul(ah8, bl2) | 0;
			hi = hi + Math.imul(ah8, bh2) | 0;
			lo = lo + Math.imul(al7, bl3) | 0;
			mid = mid + Math.imul(al7, bh3) | 0;
			mid = mid + Math.imul(ah7, bl3) | 0;
			hi = hi + Math.imul(ah7, bh3) | 0;
			lo = lo + Math.imul(al6, bl4) | 0;
			mid = mid + Math.imul(al6, bh4) | 0;
			mid = mid + Math.imul(ah6, bl4) | 0;
			hi = hi + Math.imul(ah6, bh4) | 0;
			lo = lo + Math.imul(al5, bl5) | 0;
			mid = mid + Math.imul(al5, bh5) | 0;
			mid = mid + Math.imul(ah5, bl5) | 0;
			hi = hi + Math.imul(ah5, bh5) | 0;
			lo = lo + Math.imul(al4, bl6) | 0;
			mid = mid + Math.imul(al4, bh6) | 0;
			mid = mid + Math.imul(ah4, bl6) | 0;
			hi = hi + Math.imul(ah4, bh6) | 0;
			lo = lo + Math.imul(al3, bl7) | 0;
			mid = mid + Math.imul(al3, bh7) | 0;
			mid = mid + Math.imul(ah3, bl7) | 0;
			hi = hi + Math.imul(ah3, bh7) | 0;
			lo = lo + Math.imul(al2, bl8) | 0;
			mid = mid + Math.imul(al2, bh8) | 0;
			mid = mid + Math.imul(ah2, bl8) | 0;
			hi = hi + Math.imul(ah2, bh8) | 0;
			lo = lo + Math.imul(al1, bl9) | 0;
			mid = mid + Math.imul(al1, bh9) | 0;
			mid = mid + Math.imul(ah1, bl9) | 0;
			hi = hi + Math.imul(ah1, bh9) | 0;
			var w10 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w10 >>> 26) | 0;
			w10 &= 67108863;
			lo = Math.imul(al9, bl2);
			mid = Math.imul(al9, bh2);
			mid = mid + Math.imul(ah9, bl2) | 0;
			hi = Math.imul(ah9, bh2);
			lo = lo + Math.imul(al8, bl3) | 0;
			mid = mid + Math.imul(al8, bh3) | 0;
			mid = mid + Math.imul(ah8, bl3) | 0;
			hi = hi + Math.imul(ah8, bh3) | 0;
			lo = lo + Math.imul(al7, bl4) | 0;
			mid = mid + Math.imul(al7, bh4) | 0;
			mid = mid + Math.imul(ah7, bl4) | 0;
			hi = hi + Math.imul(ah7, bh4) | 0;
			lo = lo + Math.imul(al6, bl5) | 0;
			mid = mid + Math.imul(al6, bh5) | 0;
			mid = mid + Math.imul(ah6, bl5) | 0;
			hi = hi + Math.imul(ah6, bh5) | 0;
			lo = lo + Math.imul(al5, bl6) | 0;
			mid = mid + Math.imul(al5, bh6) | 0;
			mid = mid + Math.imul(ah5, bl6) | 0;
			hi = hi + Math.imul(ah5, bh6) | 0;
			lo = lo + Math.imul(al4, bl7) | 0;
			mid = mid + Math.imul(al4, bh7) | 0;
			mid = mid + Math.imul(ah4, bl7) | 0;
			hi = hi + Math.imul(ah4, bh7) | 0;
			lo = lo + Math.imul(al3, bl8) | 0;
			mid = mid + Math.imul(al3, bh8) | 0;
			mid = mid + Math.imul(ah3, bl8) | 0;
			hi = hi + Math.imul(ah3, bh8) | 0;
			lo = lo + Math.imul(al2, bl9) | 0;
			mid = mid + Math.imul(al2, bh9) | 0;
			mid = mid + Math.imul(ah2, bl9) | 0;
			hi = hi + Math.imul(ah2, bh9) | 0;
			var w11 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w11 >>> 26) | 0;
			w11 &= 67108863;
			lo = Math.imul(al9, bl3);
			mid = Math.imul(al9, bh3);
			mid = mid + Math.imul(ah9, bl3) | 0;
			hi = Math.imul(ah9, bh3);
			lo = lo + Math.imul(al8, bl4) | 0;
			mid = mid + Math.imul(al8, bh4) | 0;
			mid = mid + Math.imul(ah8, bl4) | 0;
			hi = hi + Math.imul(ah8, bh4) | 0;
			lo = lo + Math.imul(al7, bl5) | 0;
			mid = mid + Math.imul(al7, bh5) | 0;
			mid = mid + Math.imul(ah7, bl5) | 0;
			hi = hi + Math.imul(ah7, bh5) | 0;
			lo = lo + Math.imul(al6, bl6) | 0;
			mid = mid + Math.imul(al6, bh6) | 0;
			mid = mid + Math.imul(ah6, bl6) | 0;
			hi = hi + Math.imul(ah6, bh6) | 0;
			lo = lo + Math.imul(al5, bl7) | 0;
			mid = mid + Math.imul(al5, bh7) | 0;
			mid = mid + Math.imul(ah5, bl7) | 0;
			hi = hi + Math.imul(ah5, bh7) | 0;
			lo = lo + Math.imul(al4, bl8) | 0;
			mid = mid + Math.imul(al4, bh8) | 0;
			mid = mid + Math.imul(ah4, bl8) | 0;
			hi = hi + Math.imul(ah4, bh8) | 0;
			lo = lo + Math.imul(al3, bl9) | 0;
			mid = mid + Math.imul(al3, bh9) | 0;
			mid = mid + Math.imul(ah3, bl9) | 0;
			hi = hi + Math.imul(ah3, bh9) | 0;
			var w12 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w12 >>> 26) | 0;
			w12 &= 67108863;
			lo = Math.imul(al9, bl4);
			mid = Math.imul(al9, bh4);
			mid = mid + Math.imul(ah9, bl4) | 0;
			hi = Math.imul(ah9, bh4);
			lo = lo + Math.imul(al8, bl5) | 0;
			mid = mid + Math.imul(al8, bh5) | 0;
			mid = mid + Math.imul(ah8, bl5) | 0;
			hi = hi + Math.imul(ah8, bh5) | 0;
			lo = lo + Math.imul(al7, bl6) | 0;
			mid = mid + Math.imul(al7, bh6) | 0;
			mid = mid + Math.imul(ah7, bl6) | 0;
			hi = hi + Math.imul(ah7, bh6) | 0;
			lo = lo + Math.imul(al6, bl7) | 0;
			mid = mid + Math.imul(al6, bh7) | 0;
			mid = mid + Math.imul(ah6, bl7) | 0;
			hi = hi + Math.imul(ah6, bh7) | 0;
			lo = lo + Math.imul(al5, bl8) | 0;
			mid = mid + Math.imul(al5, bh8) | 0;
			mid = mid + Math.imul(ah5, bl8) | 0;
			hi = hi + Math.imul(ah5, bh8) | 0;
			lo = lo + Math.imul(al4, bl9) | 0;
			mid = mid + Math.imul(al4, bh9) | 0;
			mid = mid + Math.imul(ah4, bl9) | 0;
			hi = hi + Math.imul(ah4, bh9) | 0;
			var w13 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w13 >>> 26) | 0;
			w13 &= 67108863;
			lo = Math.imul(al9, bl5);
			mid = Math.imul(al9, bh5);
			mid = mid + Math.imul(ah9, bl5) | 0;
			hi = Math.imul(ah9, bh5);
			lo = lo + Math.imul(al8, bl6) | 0;
			mid = mid + Math.imul(al8, bh6) | 0;
			mid = mid + Math.imul(ah8, bl6) | 0;
			hi = hi + Math.imul(ah8, bh6) | 0;
			lo = lo + Math.imul(al7, bl7) | 0;
			mid = mid + Math.imul(al7, bh7) | 0;
			mid = mid + Math.imul(ah7, bl7) | 0;
			hi = hi + Math.imul(ah7, bh7) | 0;
			lo = lo + Math.imul(al6, bl8) | 0;
			mid = mid + Math.imul(al6, bh8) | 0;
			mid = mid + Math.imul(ah6, bl8) | 0;
			hi = hi + Math.imul(ah6, bh8) | 0;
			lo = lo + Math.imul(al5, bl9) | 0;
			mid = mid + Math.imul(al5, bh9) | 0;
			mid = mid + Math.imul(ah5, bl9) | 0;
			hi = hi + Math.imul(ah5, bh9) | 0;
			var w14 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w14 >>> 26) | 0;
			w14 &= 67108863;
			lo = Math.imul(al9, bl6);
			mid = Math.imul(al9, bh6);
			mid = mid + Math.imul(ah9, bl6) | 0;
			hi = Math.imul(ah9, bh6);
			lo = lo + Math.imul(al8, bl7) | 0;
			mid = mid + Math.imul(al8, bh7) | 0;
			mid = mid + Math.imul(ah8, bl7) | 0;
			hi = hi + Math.imul(ah8, bh7) | 0;
			lo = lo + Math.imul(al7, bl8) | 0;
			mid = mid + Math.imul(al7, bh8) | 0;
			mid = mid + Math.imul(ah7, bl8) | 0;
			hi = hi + Math.imul(ah7, bh8) | 0;
			lo = lo + Math.imul(al6, bl9) | 0;
			mid = mid + Math.imul(al6, bh9) | 0;
			mid = mid + Math.imul(ah6, bl9) | 0;
			hi = hi + Math.imul(ah6, bh9) | 0;
			var w15 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w15 >>> 26) | 0;
			w15 &= 67108863;
			lo = Math.imul(al9, bl7);
			mid = Math.imul(al9, bh7);
			mid = mid + Math.imul(ah9, bl7) | 0;
			hi = Math.imul(ah9, bh7);
			lo = lo + Math.imul(al8, bl8) | 0;
			mid = mid + Math.imul(al8, bh8) | 0;
			mid = mid + Math.imul(ah8, bl8) | 0;
			hi = hi + Math.imul(ah8, bh8) | 0;
			lo = lo + Math.imul(al7, bl9) | 0;
			mid = mid + Math.imul(al7, bh9) | 0;
			mid = mid + Math.imul(ah7, bl9) | 0;
			hi = hi + Math.imul(ah7, bh9) | 0;
			var w16 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w16 >>> 26) | 0;
			w16 &= 67108863;
			lo = Math.imul(al9, bl8);
			mid = Math.imul(al9, bh8);
			mid = mid + Math.imul(ah9, bl8) | 0;
			hi = Math.imul(ah9, bh8);
			lo = lo + Math.imul(al8, bl9) | 0;
			mid = mid + Math.imul(al8, bh9) | 0;
			mid = mid + Math.imul(ah8, bl9) | 0;
			hi = hi + Math.imul(ah8, bh9) | 0;
			var w17 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w17 >>> 26) | 0;
			w17 &= 67108863;
			lo = Math.imul(al9, bl9);
			mid = Math.imul(al9, bh9);
			mid = mid + Math.imul(ah9, bl9) | 0;
			hi = Math.imul(ah9, bh9);
			var w18 = (c + lo | 0) + ((mid & 8191) << 13) | 0;
			c = (hi + (mid >>> 13) | 0) + (w18 >>> 26) | 0;
			w18 &= 67108863;
			o[0] = w0;
			o[1] = w1;
			o[2] = w2;
			o[3] = w3;
			o[4] = w4;
			o[5] = w5;
			o[6] = w6;
			o[7] = w7;
			o[8] = w8;
			o[9] = w9;
			o[10] = w10;
			o[11] = w11;
			o[12] = w12;
			o[13] = w13;
			o[14] = w14;
			o[15] = w15;
			o[16] = w16;
			o[17] = w17;
			o[18] = w18;
			if (c !== 0) {
				o[19] = c;
				out.length++;
			}
			return out;
		};
		if (!Math.imul) comb10MulTo = smallMulTo;
		function bigMulTo(self, num, out) {
			out.negative = num.negative ^ self.negative;
			out.length = self.length + num.length;
			var carry = 0;
			var hncarry = 0;
			for (var k = 0; k < out.length - 1; k++) {
				var ncarry = hncarry;
				hncarry = 0;
				var rword = carry & 67108863;
				var maxJ = Math.min(k, num.length - 1);
				for (var j = Math.max(0, k - self.length + 1); j <= maxJ; j++) {
					var i = k - j;
					var r = (self.words[i] | 0) * (num.words[j] | 0);
					var lo = r & 67108863;
					ncarry = ncarry + (r / 67108864 | 0) | 0;
					lo = lo + rword | 0;
					rword = lo & 67108863;
					ncarry = ncarry + (lo >>> 26) | 0;
					hncarry += ncarry >>> 26;
					ncarry &= 67108863;
				}
				out.words[k] = rword;
				carry = ncarry;
				ncarry = hncarry;
			}
			if (carry !== 0) out.words[k] = carry;
			else out.length--;
			return out.strip();
		}
		function jumboMulTo(self, num, out) {
			return new FFTM().mulp(self, num, out);
		}
		BN.prototype.mulTo = function mulTo(num, out) {
			var res;
			var len = this.length + num.length;
			if (this.length === 10 && num.length === 10) res = comb10MulTo(this, num, out);
			else if (len < 63) res = smallMulTo(this, num, out);
			else if (len < 1024) res = bigMulTo(this, num, out);
			else res = jumboMulTo(this, num, out);
			return res;
		};
		function FFTM(x, y) {
			this.x = x;
			this.y = y;
		}
		FFTM.prototype.makeRBT = function makeRBT(N) {
			var t = new Array(N);
			var l = BN.prototype._countBits(N) - 1;
			for (var i = 0; i < N; i++) t[i] = this.revBin(i, l, N);
			return t;
		};
		FFTM.prototype.revBin = function revBin(x, l, N) {
			if (x === 0 || x === N - 1) return x;
			var rb = 0;
			for (var i = 0; i < l; i++) {
				rb |= (x & 1) << l - i - 1;
				x >>= 1;
			}
			return rb;
		};
		FFTM.prototype.permute = function permute(rbt, rws, iws, rtws, itws, N) {
			for (var i = 0; i < N; i++) {
				rtws[i] = rws[rbt[i]];
				itws[i] = iws[rbt[i]];
			}
		};
		FFTM.prototype.transform = function transform(rws, iws, rtws, itws, N, rbt) {
			this.permute(rbt, rws, iws, rtws, itws, N);
			for (var s = 1; s < N; s <<= 1) {
				var l = s << 1;
				var rtwdf = Math.cos(2 * Math.PI / l);
				var itwdf = Math.sin(2 * Math.PI / l);
				for (var p = 0; p < N; p += l) {
					var rtwdf_ = rtwdf;
					var itwdf_ = itwdf;
					for (var j = 0; j < s; j++) {
						var re = rtws[p + j];
						var ie = itws[p + j];
						var ro = rtws[p + j + s];
						var io = itws[p + j + s];
						var rx = rtwdf_ * ro - itwdf_ * io;
						io = rtwdf_ * io + itwdf_ * ro;
						ro = rx;
						rtws[p + j] = re + ro;
						itws[p + j] = ie + io;
						rtws[p + j + s] = re - ro;
						itws[p + j + s] = ie - io;
						if (j !== l) {
							rx = rtwdf * rtwdf_ - itwdf * itwdf_;
							itwdf_ = rtwdf * itwdf_ + itwdf * rtwdf_;
							rtwdf_ = rx;
						}
					}
				}
			}
		};
		FFTM.prototype.guessLen13b = function guessLen13b(n, m) {
			var N = Math.max(m, n) | 1;
			var odd = N & 1;
			var i = 0;
			for (N = N / 2 | 0; N; N = N >>> 1) i++;
			return 1 << i + 1 + odd;
		};
		FFTM.prototype.conjugate = function conjugate(rws, iws, N) {
			if (N <= 1) return;
			for (var i = 0; i < N / 2; i++) {
				var t = rws[i];
				rws[i] = rws[N - i - 1];
				rws[N - i - 1] = t;
				t = iws[i];
				iws[i] = -iws[N - i - 1];
				iws[N - i - 1] = -t;
			}
		};
		FFTM.prototype.normalize13b = function normalize13b(ws, N) {
			var carry = 0;
			for (var i = 0; i < N / 2; i++) {
				var w = Math.round(ws[2 * i + 1] / N) * 8192 + Math.round(ws[2 * i] / N) + carry;
				ws[i] = w & 67108863;
				if (w < 67108864) carry = 0;
				else carry = w / 67108864 | 0;
			}
			return ws;
		};
		FFTM.prototype.convert13b = function convert13b(ws, len, rws, N) {
			var carry = 0;
			for (var i = 0; i < len; i++) {
				carry = carry + (ws[i] | 0);
				rws[2 * i] = carry & 8191;
				carry = carry >>> 13;
				rws[2 * i + 1] = carry & 8191;
				carry = carry >>> 13;
			}
			for (i = 2 * len; i < N; ++i) rws[i] = 0;
			assert(carry === 0);
			assert((carry & -8192) === 0);
		};
		FFTM.prototype.stub = function stub(N) {
			var ph = new Array(N);
			for (var i = 0; i < N; i++) ph[i] = 0;
			return ph;
		};
		FFTM.prototype.mulp = function mulp(x, y, out) {
			var N = 2 * this.guessLen13b(x.length, y.length);
			var rbt = this.makeRBT(N);
			var _ = this.stub(N);
			var rws = new Array(N);
			var rwst = new Array(N);
			var iwst = new Array(N);
			var nrws = new Array(N);
			var nrwst = new Array(N);
			var niwst = new Array(N);
			var rmws = out.words;
			rmws.length = N;
			this.convert13b(x.words, x.length, rws, N);
			this.convert13b(y.words, y.length, nrws, N);
			this.transform(rws, _, rwst, iwst, N, rbt);
			this.transform(nrws, _, nrwst, niwst, N, rbt);
			for (var i = 0; i < N; i++) {
				var rx = rwst[i] * nrwst[i] - iwst[i] * niwst[i];
				iwst[i] = rwst[i] * niwst[i] + iwst[i] * nrwst[i];
				rwst[i] = rx;
			}
			this.conjugate(rwst, iwst, N);
			this.transform(rwst, iwst, rmws, _, N, rbt);
			this.conjugate(rmws, _, N);
			this.normalize13b(rmws, N);
			out.negative = x.negative ^ y.negative;
			out.length = x.length + y.length;
			return out.strip();
		};
		BN.prototype.mul = function mul(num) {
			var out = new BN(null);
			out.words = new Array(this.length + num.length);
			return this.mulTo(num, out);
		};
		BN.prototype.mulf = function mulf(num) {
			var out = new BN(null);
			out.words = new Array(this.length + num.length);
			return jumboMulTo(this, num, out);
		};
		BN.prototype.imul = function imul(num) {
			return this.clone().mulTo(num, this);
		};
		BN.prototype.imuln = function imuln(num) {
			assert(typeof num === "number");
			assert(num < 67108864);
			var carry = 0;
			for (var i = 0; i < this.length; i++) {
				var w = (this.words[i] | 0) * num;
				var lo = (w & 67108863) + (carry & 67108863);
				carry >>= 26;
				carry += w / 67108864 | 0;
				carry += lo >>> 26;
				this.words[i] = lo & 67108863;
			}
			if (carry !== 0) {
				this.words[i] = carry;
				this.length++;
			}
			if (num === 0) {
				this.length = 1;
				this._normSign();
			}
			return this;
		};
		BN.prototype.muln = function muln(num) {
			return this.clone().imuln(num);
		};
		BN.prototype.sqr = function sqr() {
			return this.mul(this);
		};
		BN.prototype.isqr = function isqr() {
			return this.imul(this.clone());
		};
		BN.prototype.pow = function pow(num) {
			var w = toBitArray(num);
			if (w.length === 0) return new BN(1);
			var res = this;
			for (var i = 0; i < w.length; i++, res = res.sqr()) if (w[i] !== 0) break;
			if (++i < w.length) for (var q = res.sqr(); i < w.length; i++, q = q.sqr()) {
				if (w[i] === 0) continue;
				res = res.mul(q);
			}
			return res;
		};
		BN.prototype.iushln = function iushln(bits) {
			assert(typeof bits === "number" && bits >= 0);
			var r = bits % 26;
			var s = (bits - r) / 26;
			var carryMask = 67108863 >>> 26 - r << 26 - r;
			var i;
			if (r !== 0) {
				var carry = 0;
				for (i = 0; i < this.length; i++) {
					var newCarry = this.words[i] & carryMask;
					var c = (this.words[i] | 0) - newCarry << r;
					this.words[i] = c | carry;
					carry = newCarry >>> 26 - r;
				}
				if (carry) {
					this.words[i] = carry;
					this.length++;
				}
			}
			if (s !== 0) {
				for (i = this.length - 1; i >= 0; i--) this.words[i + s] = this.words[i];
				for (i = 0; i < s; i++) this.words[i] = 0;
				this.length += s;
			}
			return this.strip();
		};
		BN.prototype.ishln = function ishln(bits) {
			assert(this.negative === 0);
			return this.iushln(bits);
		};
		BN.prototype.iushrn = function iushrn(bits, hint, extended) {
			assert(typeof bits === "number" && bits >= 0);
			var h;
			if (hint) h = (hint - hint % 26) / 26;
			else h = 0;
			var r = bits % 26;
			var s = Math.min((bits - r) / 26, this.length);
			var mask = 67108863 ^ 67108863 >>> r << r;
			var maskedWords = extended;
			h -= s;
			h = Math.max(0, h);
			if (maskedWords) {
				for (var i = 0; i < s; i++) maskedWords.words[i] = this.words[i];
				maskedWords.length = s;
			}
			if (s === 0) {} else if (this.length > s) {
				this.length -= s;
				for (i = 0; i < this.length; i++) this.words[i] = this.words[i + s];
			} else {
				this.words[0] = 0;
				this.length = 1;
			}
			var carry = 0;
			for (i = this.length - 1; i >= 0 && (carry !== 0 || i >= h); i--) {
				var word = this.words[i] | 0;
				this.words[i] = carry << 26 - r | word >>> r;
				carry = word & mask;
			}
			if (maskedWords && carry !== 0) maskedWords.words[maskedWords.length++] = carry;
			if (this.length === 0) {
				this.words[0] = 0;
				this.length = 1;
			}
			return this.strip();
		};
		BN.prototype.ishrn = function ishrn(bits, hint, extended) {
			assert(this.negative === 0);
			return this.iushrn(bits, hint, extended);
		};
		BN.prototype.shln = function shln(bits) {
			return this.clone().ishln(bits);
		};
		BN.prototype.ushln = function ushln(bits) {
			return this.clone().iushln(bits);
		};
		BN.prototype.shrn = function shrn(bits) {
			return this.clone().ishrn(bits);
		};
		BN.prototype.ushrn = function ushrn(bits) {
			return this.clone().iushrn(bits);
		};
		BN.prototype.testn = function testn(bit) {
			assert(typeof bit === "number" && bit >= 0);
			var r = bit % 26;
			var s = (bit - r) / 26;
			var q = 1 << r;
			if (this.length <= s) return false;
			return !!(this.words[s] & q);
		};
		BN.prototype.imaskn = function imaskn(bits) {
			assert(typeof bits === "number" && bits >= 0);
			var r = bits % 26;
			var s = (bits - r) / 26;
			assert(this.negative === 0, "imaskn works only with positive numbers");
			if (this.length <= s) return this;
			if (r !== 0) s++;
			this.length = Math.min(s, this.length);
			if (r !== 0) {
				var mask = 67108863 ^ 67108863 >>> r << r;
				this.words[this.length - 1] &= mask;
			}
			if (this.length === 0) {
				this.words[0] = 0;
				this.length = 1;
			}
			return this.strip();
		};
		BN.prototype.maskn = function maskn(bits) {
			return this.clone().imaskn(bits);
		};
		BN.prototype.iaddn = function iaddn(num) {
			assert(typeof num === "number");
			assert(num < 67108864);
			if (num < 0) return this.isubn(-num);
			if (this.negative !== 0) {
				if (this.length === 1 && (this.words[0] | 0) < num) {
					this.words[0] = num - (this.words[0] | 0);
					this.negative = 0;
					return this;
				}
				this.negative = 0;
				this.isubn(num);
				this.negative = 1;
				return this;
			}
			return this._iaddn(num);
		};
		BN.prototype._iaddn = function _iaddn(num) {
			this.words[0] += num;
			for (var i = 0; i < this.length && this.words[i] >= 67108864; i++) {
				this.words[i] -= 67108864;
				if (i === this.length - 1) this.words[i + 1] = 1;
				else this.words[i + 1]++;
			}
			this.length = Math.max(this.length, i + 1);
			return this;
		};
		BN.prototype.isubn = function isubn(num) {
			assert(typeof num === "number");
			assert(num < 67108864);
			if (num < 0) return this.iaddn(-num);
			if (this.negative !== 0) {
				this.negative = 0;
				this.iaddn(num);
				this.negative = 1;
				return this;
			}
			this.words[0] -= num;
			if (this.length === 1 && this.words[0] < 0) {
				this.words[0] = -this.words[0];
				this.negative = 1;
			} else for (var i = 0; i < this.length && this.words[i] < 0; i++) {
				this.words[i] += 67108864;
				this.words[i + 1] -= 1;
			}
			return this.strip();
		};
		BN.prototype.addn = function addn(num) {
			return this.clone().iaddn(num);
		};
		BN.prototype.subn = function subn(num) {
			return this.clone().isubn(num);
		};
		BN.prototype.iabs = function iabs() {
			this.negative = 0;
			return this;
		};
		BN.prototype.abs = function abs() {
			return this.clone().iabs();
		};
		BN.prototype._ishlnsubmul = function _ishlnsubmul(num, mul, shift) {
			var len = num.length + shift;
			var i;
			this._expand(len);
			var w;
			var carry = 0;
			for (i = 0; i < num.length; i++) {
				w = (this.words[i + shift] | 0) + carry;
				var right = (num.words[i] | 0) * mul;
				w -= right & 67108863;
				carry = (w >> 26) - (right / 67108864 | 0);
				this.words[i + shift] = w & 67108863;
			}
			for (; i < this.length - shift; i++) {
				w = (this.words[i + shift] | 0) + carry;
				carry = w >> 26;
				this.words[i + shift] = w & 67108863;
			}
			if (carry === 0) return this.strip();
			assert(carry === -1);
			carry = 0;
			for (i = 0; i < this.length; i++) {
				w = -(this.words[i] | 0) + carry;
				carry = w >> 26;
				this.words[i] = w & 67108863;
			}
			this.negative = 1;
			return this.strip();
		};
		BN.prototype._wordDiv = function _wordDiv(num, mode) {
			var shift = this.length - num.length;
			var a = this.clone();
			var b = num;
			var bhi = b.words[b.length - 1] | 0;
			shift = 26 - this._countBits(bhi);
			if (shift !== 0) {
				b = b.ushln(shift);
				a.iushln(shift);
				bhi = b.words[b.length - 1] | 0;
			}
			var m = a.length - b.length;
			var q;
			if (mode !== "mod") {
				q = new BN(null);
				q.length = m + 1;
				q.words = new Array(q.length);
				for (var i = 0; i < q.length; i++) q.words[i] = 0;
			}
			var diff = a.clone()._ishlnsubmul(b, 1, m);
			if (diff.negative === 0) {
				a = diff;
				if (q) q.words[m] = 1;
			}
			for (var j = m - 1; j >= 0; j--) {
				var qj = (a.words[b.length + j] | 0) * 67108864 + (a.words[b.length + j - 1] | 0);
				qj = Math.min(qj / bhi | 0, 67108863);
				a._ishlnsubmul(b, qj, j);
				while (a.negative !== 0) {
					qj--;
					a.negative = 0;
					a._ishlnsubmul(b, 1, j);
					if (!a.isZero()) a.negative ^= 1;
				}
				if (q) q.words[j] = qj;
			}
			if (q) q.strip();
			a.strip();
			if (mode !== "div" && shift !== 0) a.iushrn(shift);
			return {
				div: q || null,
				mod: a
			};
		};
		BN.prototype.divmod = function divmod(num, mode, positive) {
			assert(!num.isZero());
			if (this.isZero()) return {
				div: new BN(0),
				mod: new BN(0)
			};
			var div, mod, res;
			if (this.negative !== 0 && num.negative === 0) {
				res = this.neg().divmod(num, mode);
				if (mode !== "mod") div = res.div.neg();
				if (mode !== "div") {
					mod = res.mod.neg();
					if (positive && mod.negative !== 0) mod.iadd(num);
				}
				return {
					div,
					mod
				};
			}
			if (this.negative === 0 && num.negative !== 0) {
				res = this.divmod(num.neg(), mode);
				if (mode !== "mod") div = res.div.neg();
				return {
					div,
					mod: res.mod
				};
			}
			if ((this.negative & num.negative) !== 0) {
				res = this.neg().divmod(num.neg(), mode);
				if (mode !== "div") {
					mod = res.mod.neg();
					if (positive && mod.negative !== 0) mod.isub(num);
				}
				return {
					div: res.div,
					mod
				};
			}
			if (num.length > this.length || this.cmp(num) < 0) return {
				div: new BN(0),
				mod: this
			};
			if (num.length === 1) {
				if (mode === "div") return {
					div: this.divn(num.words[0]),
					mod: null
				};
				if (mode === "mod") return {
					div: null,
					mod: new BN(this.modn(num.words[0]))
				};
				return {
					div: this.divn(num.words[0]),
					mod: new BN(this.modn(num.words[0]))
				};
			}
			return this._wordDiv(num, mode);
		};
		BN.prototype.div = function div(num) {
			return this.divmod(num, "div", false).div;
		};
		BN.prototype.mod = function mod(num) {
			return this.divmod(num, "mod", false).mod;
		};
		BN.prototype.umod = function umod(num) {
			return this.divmod(num, "mod", true).mod;
		};
		BN.prototype.divRound = function divRound(num) {
			var dm = this.divmod(num);
			if (dm.mod.isZero()) return dm.div;
			var mod = dm.mod.abs();
			var half = num.abs().iushrn(1);
			var r2 = num.words[0] & 1;
			var cmp = mod.cmp(half);
			if (cmp < 0 || r2 === 1 && cmp === 0) return dm.div;
			var up = new BN(1);
			up.negative = this.negative ^ num.negative;
			return dm.div.iadd(up);
		};
		BN.prototype.modn = function modn(num) {
			assert(num <= 67108863);
			var p = (1 << 26) % num;
			var acc = 0;
			for (var i = this.length - 1; i >= 0; i--) acc = (p * acc + (this.words[i] | 0)) % num;
			return acc;
		};
		BN.prototype.idivn = function idivn(num) {
			assert(num <= 67108863);
			var carry = 0;
			for (var i = this.length - 1; i >= 0; i--) {
				var w = (this.words[i] | 0) + carry * 67108864;
				this.words[i] = w / num | 0;
				carry = w % num;
			}
			return this.strip();
		};
		BN.prototype.divn = function divn(num) {
			return this.clone().idivn(num);
		};
		BN.prototype.egcd = function egcd(p) {
			assert(p.negative === 0);
			assert(!p.isZero());
			var x = this;
			var y = p.clone();
			if (x.negative !== 0) x = x.umod(p);
			else x = x.clone();
			var A = new BN(1);
			var B = new BN(0);
			var C = new BN(0);
			var D = new BN(1);
			var g = 0;
			while (x.isEven() && y.isEven()) {
				x.iushrn(1);
				y.iushrn(1);
				++g;
			}
			var yp = y.clone();
			var xp = x.clone();
			while (!x.isZero()) {
				for (var i = 0, im = 1; (x.words[0] & im) === 0 && i < 26; ++i, im <<= 1);
				if (i > 0) {
					x.iushrn(i);
					while (i-- > 0) {
						if (A.isOdd() || B.isOdd()) {
							A.iadd(yp);
							B.isub(xp);
						}
						A.iushrn(1);
						B.iushrn(1);
					}
				}
				for (var j = 0, jm = 1; (y.words[0] & jm) === 0 && j < 26; ++j, jm <<= 1);
				if (j > 0) {
					y.iushrn(j);
					while (j-- > 0) {
						if (C.isOdd() || D.isOdd()) {
							C.iadd(yp);
							D.isub(xp);
						}
						C.iushrn(1);
						D.iushrn(1);
					}
				}
				if (x.cmp(y) >= 0) {
					x.isub(y);
					A.isub(C);
					B.isub(D);
				} else {
					y.isub(x);
					C.isub(A);
					D.isub(B);
				}
			}
			return {
				a: C,
				b: D,
				gcd: y.iushln(g)
			};
		};
		BN.prototype._invmp = function _invmp(p) {
			assert(p.negative === 0);
			assert(!p.isZero());
			var a = this;
			var b = p.clone();
			if (a.negative !== 0) a = a.umod(p);
			else a = a.clone();
			var x1 = new BN(1);
			var x2 = new BN(0);
			var delta = b.clone();
			while (a.cmpn(1) > 0 && b.cmpn(1) > 0) {
				for (var i = 0, im = 1; (a.words[0] & im) === 0 && i < 26; ++i, im <<= 1);
				if (i > 0) {
					a.iushrn(i);
					while (i-- > 0) {
						if (x1.isOdd()) x1.iadd(delta);
						x1.iushrn(1);
					}
				}
				for (var j = 0, jm = 1; (b.words[0] & jm) === 0 && j < 26; ++j, jm <<= 1);
				if (j > 0) {
					b.iushrn(j);
					while (j-- > 0) {
						if (x2.isOdd()) x2.iadd(delta);
						x2.iushrn(1);
					}
				}
				if (a.cmp(b) >= 0) {
					a.isub(b);
					x1.isub(x2);
				} else {
					b.isub(a);
					x2.isub(x1);
				}
			}
			var res;
			if (a.cmpn(1) === 0) res = x1;
			else res = x2;
			if (res.cmpn(0) < 0) res.iadd(p);
			return res;
		};
		BN.prototype.gcd = function gcd(num) {
			if (this.isZero()) return num.abs();
			if (num.isZero()) return this.abs();
			var a = this.clone();
			var b = num.clone();
			a.negative = 0;
			b.negative = 0;
			for (var shift = 0; a.isEven() && b.isEven(); shift++) {
				a.iushrn(1);
				b.iushrn(1);
			}
			do {
				while (a.isEven()) a.iushrn(1);
				while (b.isEven()) b.iushrn(1);
				var r = a.cmp(b);
				if (r < 0) {
					var t = a;
					a = b;
					b = t;
				} else if (r === 0 || b.cmpn(1) === 0) break;
				a.isub(b);
			} while (true);
			return b.iushln(shift);
		};
		BN.prototype.invm = function invm(num) {
			return this.egcd(num).a.umod(num);
		};
		BN.prototype.isEven = function isEven() {
			return (this.words[0] & 1) === 0;
		};
		BN.prototype.isOdd = function isOdd() {
			return (this.words[0] & 1) === 1;
		};
		BN.prototype.andln = function andln(num) {
			return this.words[0] & num;
		};
		BN.prototype.bincn = function bincn(bit) {
			assert(typeof bit === "number");
			var r = bit % 26;
			var s = (bit - r) / 26;
			var q = 1 << r;
			if (this.length <= s) {
				this._expand(s + 1);
				this.words[s] |= q;
				return this;
			}
			var carry = q;
			for (var i = s; carry !== 0 && i < this.length; i++) {
				var w = this.words[i] | 0;
				w += carry;
				carry = w >>> 26;
				w &= 67108863;
				this.words[i] = w;
			}
			if (carry !== 0) {
				this.words[i] = carry;
				this.length++;
			}
			return this;
		};
		BN.prototype.isZero = function isZero() {
			return this.length === 1 && this.words[0] === 0;
		};
		BN.prototype.cmpn = function cmpn(num) {
			var negative = num < 0;
			if (this.negative !== 0 && !negative) return -1;
			if (this.negative === 0 && negative) return 1;
			this.strip();
			var res;
			if (this.length > 1) res = 1;
			else {
				if (negative) num = -num;
				assert(num <= 67108863, "Number is too big");
				var w = this.words[0] | 0;
				res = w === num ? 0 : w < num ? -1 : 1;
			}
			if (this.negative !== 0) return -res | 0;
			return res;
		};
		BN.prototype.cmp = function cmp(num) {
			if (this.negative !== 0 && num.negative === 0) return -1;
			if (this.negative === 0 && num.negative !== 0) return 1;
			var res = this.ucmp(num);
			if (this.negative !== 0) return -res | 0;
			return res;
		};
		BN.prototype.ucmp = function ucmp(num) {
			if (this.length > num.length) return 1;
			if (this.length < num.length) return -1;
			var res = 0;
			for (var i = this.length - 1; i >= 0; i--) {
				var a = this.words[i] | 0;
				var b = num.words[i] | 0;
				if (a === b) continue;
				if (a < b) res = -1;
				else if (a > b) res = 1;
				break;
			}
			return res;
		};
		BN.prototype.gtn = function gtn(num) {
			return this.cmpn(num) === 1;
		};
		BN.prototype.gt = function gt(num) {
			return this.cmp(num) === 1;
		};
		BN.prototype.gten = function gten(num) {
			return this.cmpn(num) >= 0;
		};
		BN.prototype.gte = function gte(num) {
			return this.cmp(num) >= 0;
		};
		BN.prototype.ltn = function ltn(num) {
			return this.cmpn(num) === -1;
		};
		BN.prototype.lt = function lt(num) {
			return this.cmp(num) === -1;
		};
		BN.prototype.lten = function lten(num) {
			return this.cmpn(num) <= 0;
		};
		BN.prototype.lte = function lte(num) {
			return this.cmp(num) <= 0;
		};
		BN.prototype.eqn = function eqn(num) {
			return this.cmpn(num) === 0;
		};
		BN.prototype.eq = function eq(num) {
			return this.cmp(num) === 0;
		};
		BN.red = function red(num) {
			return new Red(num);
		};
		BN.prototype.toRed = function toRed(ctx) {
			assert(!this.red, "Already a number in reduction context");
			assert(this.negative === 0, "red works only with positives");
			return ctx.convertTo(this)._forceRed(ctx);
		};
		BN.prototype.fromRed = function fromRed() {
			assert(this.red, "fromRed works only with numbers in reduction context");
			return this.red.convertFrom(this);
		};
		BN.prototype._forceRed = function _forceRed(ctx) {
			this.red = ctx;
			return this;
		};
		BN.prototype.forceRed = function forceRed(ctx) {
			assert(!this.red, "Already a number in reduction context");
			return this._forceRed(ctx);
		};
		BN.prototype.redAdd = function redAdd(num) {
			assert(this.red, "redAdd works only with red numbers");
			return this.red.add(this, num);
		};
		BN.prototype.redIAdd = function redIAdd(num) {
			assert(this.red, "redIAdd works only with red numbers");
			return this.red.iadd(this, num);
		};
		BN.prototype.redSub = function redSub(num) {
			assert(this.red, "redSub works only with red numbers");
			return this.red.sub(this, num);
		};
		BN.prototype.redISub = function redISub(num) {
			assert(this.red, "redISub works only with red numbers");
			return this.red.isub(this, num);
		};
		BN.prototype.redShl = function redShl(num) {
			assert(this.red, "redShl works only with red numbers");
			return this.red.shl(this, num);
		};
		BN.prototype.redMul = function redMul(num) {
			assert(this.red, "redMul works only with red numbers");
			this.red._verify2(this, num);
			return this.red.mul(this, num);
		};
		BN.prototype.redIMul = function redIMul(num) {
			assert(this.red, "redMul works only with red numbers");
			this.red._verify2(this, num);
			return this.red.imul(this, num);
		};
		BN.prototype.redSqr = function redSqr() {
			assert(this.red, "redSqr works only with red numbers");
			this.red._verify1(this);
			return this.red.sqr(this);
		};
		BN.prototype.redISqr = function redISqr() {
			assert(this.red, "redISqr works only with red numbers");
			this.red._verify1(this);
			return this.red.isqr(this);
		};
		BN.prototype.redSqrt = function redSqrt() {
			assert(this.red, "redSqrt works only with red numbers");
			this.red._verify1(this);
			return this.red.sqrt(this);
		};
		BN.prototype.redInvm = function redInvm() {
			assert(this.red, "redInvm works only with red numbers");
			this.red._verify1(this);
			return this.red.invm(this);
		};
		BN.prototype.redNeg = function redNeg() {
			assert(this.red, "redNeg works only with red numbers");
			this.red._verify1(this);
			return this.red.neg(this);
		};
		BN.prototype.redPow = function redPow(num) {
			assert(this.red && !num.red, "redPow(normalNum)");
			this.red._verify1(this);
			return this.red.pow(this, num);
		};
		var primes = {
			k256: null,
			p224: null,
			p192: null,
			p25519: null
		};
		function MPrime(name, p) {
			this.name = name;
			this.p = new BN(p, 16);
			this.n = this.p.bitLength();
			this.k = new BN(1).iushln(this.n).isub(this.p);
			this.tmp = this._tmp();
		}
		MPrime.prototype._tmp = function _tmp() {
			var tmp = new BN(null);
			tmp.words = new Array(Math.ceil(this.n / 13));
			return tmp;
		};
		MPrime.prototype.ireduce = function ireduce(num) {
			var r = num;
			var rlen;
			do {
				this.split(r, this.tmp);
				r = this.imulK(r);
				r = r.iadd(this.tmp);
				rlen = r.bitLength();
			} while (rlen > this.n);
			var cmp = rlen < this.n ? -1 : r.ucmp(this.p);
			if (cmp === 0) {
				r.words[0] = 0;
				r.length = 1;
			} else if (cmp > 0) r.isub(this.p);
			else if (r.strip !== void 0) r.strip();
			else r._strip();
			return r;
		};
		MPrime.prototype.split = function split(input, out) {
			input.iushrn(this.n, 0, out);
		};
		MPrime.prototype.imulK = function imulK(num) {
			return num.imul(this.k);
		};
		function K256() {
			MPrime.call(this, "k256", "ffffffff ffffffff ffffffff ffffffff ffffffff ffffffff fffffffe fffffc2f");
		}
		inherits(K256, MPrime);
		K256.prototype.split = function split(input, output) {
			var mask = 4194303;
			var outLen = Math.min(input.length, 9);
			for (var i = 0; i < outLen; i++) output.words[i] = input.words[i];
			output.length = outLen;
			if (input.length <= 9) {
				input.words[0] = 0;
				input.length = 1;
				return;
			}
			var prev = input.words[9];
			output.words[output.length++] = prev & mask;
			for (i = 10; i < input.length; i++) {
				var next = input.words[i] | 0;
				input.words[i - 10] = (next & mask) << 4 | prev >>> 22;
				prev = next;
			}
			prev >>>= 22;
			input.words[i - 10] = prev;
			if (prev === 0 && input.length > 10) input.length -= 10;
			else input.length -= 9;
		};
		K256.prototype.imulK = function imulK(num) {
			num.words[num.length] = 0;
			num.words[num.length + 1] = 0;
			num.length += 2;
			var lo = 0;
			for (var i = 0; i < num.length; i++) {
				var w = num.words[i] | 0;
				lo += w * 977;
				num.words[i] = lo & 67108863;
				lo = w * 64 + (lo / 67108864 | 0);
			}
			if (num.words[num.length - 1] === 0) {
				num.length--;
				if (num.words[num.length - 1] === 0) num.length--;
			}
			return num;
		};
		function P224() {
			MPrime.call(this, "p224", "ffffffff ffffffff ffffffff ffffffff 00000000 00000000 00000001");
		}
		inherits(P224, MPrime);
		function P192() {
			MPrime.call(this, "p192", "ffffffff ffffffff ffffffff fffffffe ffffffff ffffffff");
		}
		inherits(P192, MPrime);
		function P25519() {
			MPrime.call(this, "25519", "7fffffffffffffff ffffffffffffffff ffffffffffffffff ffffffffffffffed");
		}
		inherits(P25519, MPrime);
		P25519.prototype.imulK = function imulK(num) {
			var carry = 0;
			for (var i = 0; i < num.length; i++) {
				var hi = (num.words[i] | 0) * 19 + carry;
				var lo = hi & 67108863;
				hi >>>= 26;
				num.words[i] = lo;
				carry = hi;
			}
			if (carry !== 0) num.words[num.length++] = carry;
			return num;
		};
		BN._prime = function prime(name) {
			if (primes[name]) return primes[name];
			var prime;
			if (name === "k256") prime = new K256();
			else if (name === "p224") prime = new P224();
			else if (name === "p192") prime = new P192();
			else if (name === "p25519") prime = new P25519();
			else throw new Error("Unknown prime " + name);
			primes[name] = prime;
			return prime;
		};
		function Red(m) {
			if (typeof m === "string") {
				var prime = BN._prime(m);
				this.m = prime.p;
				this.prime = prime;
			} else {
				assert(m.gtn(1), "modulus must be greater than 1");
				this.m = m;
				this.prime = null;
			}
		}
		Red.prototype._verify1 = function _verify1(a) {
			assert(a.negative === 0, "red works only with positives");
			assert(a.red, "red works only with red numbers");
		};
		Red.prototype._verify2 = function _verify2(a, b) {
			assert((a.negative | b.negative) === 0, "red works only with positives");
			assert(a.red && a.red === b.red, "red works only with red numbers");
		};
		Red.prototype.imod = function imod(a) {
			if (this.prime) return this.prime.ireduce(a)._forceRed(this);
			return a.umod(this.m)._forceRed(this);
		};
		Red.prototype.neg = function neg(a) {
			if (a.isZero()) return a.clone();
			return this.m.sub(a)._forceRed(this);
		};
		Red.prototype.add = function add(a, b) {
			this._verify2(a, b);
			var res = a.add(b);
			if (res.cmp(this.m) >= 0) res.isub(this.m);
			return res._forceRed(this);
		};
		Red.prototype.iadd = function iadd(a, b) {
			this._verify2(a, b);
			var res = a.iadd(b);
			if (res.cmp(this.m) >= 0) res.isub(this.m);
			return res;
		};
		Red.prototype.sub = function sub(a, b) {
			this._verify2(a, b);
			var res = a.sub(b);
			if (res.cmpn(0) < 0) res.iadd(this.m);
			return res._forceRed(this);
		};
		Red.prototype.isub = function isub(a, b) {
			this._verify2(a, b);
			var res = a.isub(b);
			if (res.cmpn(0) < 0) res.iadd(this.m);
			return res;
		};
		Red.prototype.shl = function shl(a, num) {
			this._verify1(a);
			return this.imod(a.ushln(num));
		};
		Red.prototype.imul = function imul(a, b) {
			this._verify2(a, b);
			return this.imod(a.imul(b));
		};
		Red.prototype.mul = function mul(a, b) {
			this._verify2(a, b);
			return this.imod(a.mul(b));
		};
		Red.prototype.isqr = function isqr(a) {
			return this.imul(a, a.clone());
		};
		Red.prototype.sqr = function sqr(a) {
			return this.mul(a, a);
		};
		Red.prototype.sqrt = function sqrt(a) {
			if (a.isZero()) return a.clone();
			var mod3 = this.m.andln(3);
			assert(mod3 % 2 === 1);
			if (mod3 === 3) {
				var pow = this.m.add(new BN(1)).iushrn(2);
				return this.pow(a, pow);
			}
			var q = this.m.subn(1);
			var s = 0;
			while (!q.isZero() && q.andln(1) === 0) {
				s++;
				q.iushrn(1);
			}
			assert(!q.isZero());
			var one = new BN(1).toRed(this);
			var nOne = one.redNeg();
			var lpow = this.m.subn(1).iushrn(1);
			var z = this.m.bitLength();
			z = new BN(2 * z * z).toRed(this);
			while (this.pow(z, lpow).cmp(nOne) !== 0) z.redIAdd(nOne);
			var c = this.pow(z, q);
			var r = this.pow(a, q.addn(1).iushrn(1));
			var t = this.pow(a, q);
			var m = s;
			while (t.cmp(one) !== 0) {
				var tmp = t;
				for (var i = 0; tmp.cmp(one) !== 0; i++) tmp = tmp.redSqr();
				assert(i < m);
				var b = this.pow(c, new BN(1).iushln(m - i - 1));
				r = r.redMul(b);
				c = b.redSqr();
				t = t.redMul(c);
				m = i;
			}
			return r;
		};
		Red.prototype.invm = function invm(a) {
			var inv = a._invmp(this.m);
			if (inv.negative !== 0) {
				inv.negative = 0;
				return this.imod(inv).redNeg();
			} else return this.imod(inv);
		};
		Red.prototype.pow = function pow(a, num) {
			if (num.isZero()) return new BN(1).toRed(this);
			if (num.cmpn(1) === 0) return a.clone();
			var windowSize = 4;
			var wnd = new Array(16);
			wnd[0] = new BN(1).toRed(this);
			wnd[1] = a;
			for (var i = 2; i < wnd.length; i++) wnd[i] = this.mul(wnd[i - 1], a);
			var res = wnd[0];
			var current = 0;
			var currentLen = 0;
			var start = num.bitLength() % 26;
			if (start === 0) start = 26;
			for (i = num.length - 1; i >= 0; i--) {
				var word = num.words[i];
				for (var j = start - 1; j >= 0; j--) {
					var bit = word >> j & 1;
					if (res !== wnd[0]) res = this.sqr(res);
					if (bit === 0 && current === 0) {
						currentLen = 0;
						continue;
					}
					current <<= 1;
					current |= bit;
					currentLen++;
					if (currentLen !== windowSize && (i !== 0 || j !== 0)) continue;
					res = this.mul(res, wnd[current]);
					currentLen = 0;
					current = 0;
				}
				start = 26;
			}
			return res;
		};
		Red.prototype.convertTo = function convertTo(num) {
			var r = num.umod(this.m);
			return r === num ? r.clone() : r;
		};
		Red.prototype.convertFrom = function convertFrom(num) {
			var res = num.clone();
			res.red = null;
			return res;
		};
		BN.mont = function mont(num) {
			return new Mont(num);
		};
		function Mont(m) {
			Red.call(this, m);
			this.shift = this.m.bitLength();
			if (this.shift % 26 !== 0) this.shift += 26 - this.shift % 26;
			this.r = new BN(1).iushln(this.shift);
			this.r2 = this.imod(this.r.sqr());
			this.rinv = this.r._invmp(this.m);
			this.minv = this.rinv.mul(this.r).isubn(1).div(this.m);
			this.minv = this.minv.umod(this.r);
			this.minv = this.r.sub(this.minv);
		}
		inherits(Mont, Red);
		Mont.prototype.convertTo = function convertTo(num) {
			return this.imod(num.ushln(this.shift));
		};
		Mont.prototype.convertFrom = function convertFrom(num) {
			var r = this.imod(num.mul(this.rinv));
			r.red = null;
			return r;
		};
		Mont.prototype.imul = function imul(a, b) {
			if (a.isZero() || b.isZero()) {
				a.words[0] = 0;
				a.length = 1;
				return a;
			}
			var t = a.imul(b);
			var c = t.maskn(this.shift).mul(this.minv).imaskn(this.shift).mul(this.m);
			var u = t.isub(c).iushrn(this.shift);
			var res = u;
			if (u.cmp(this.m) >= 0) res = u.isub(this.m);
			else if (u.cmpn(0) < 0) res = u.iadd(this.m);
			return res._forceRed(this);
		};
		Mont.prototype.mul = function mul(a, b) {
			if (a.isZero() || b.isZero()) return new BN(0)._forceRed(this);
			var t = a.mul(b);
			var c = t.maskn(this.shift).mul(this.minv).imaskn(this.shift).mul(this.m);
			var u = t.isub(c).iushrn(this.shift);
			var res = u;
			if (u.cmp(this.m) >= 0) res = u.isub(this.m);
			else if (u.cmpn(0) < 0) res = u.iadd(this.m);
			return res._forceRed(this);
		};
		Mont.prototype.invm = function invm(a) {
			return this.imod(a._invmp(this.m).mul(this.r2))._forceRed(this);
		};
	})(typeof module === "undefined" || module, this$1);
}));
// ../painel/node_modules/inherits/inherits_browser.js
var require_inherits_browser = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	if (typeof Object.create === "function") module.exports = function inherits(ctor, superCtor) {
		if (superCtor) {
			ctor.super_ = superCtor;
			ctor.prototype = Object.create(superCtor.prototype, { constructor: {
				value: ctor,
				enumerable: false,
				writable: true,
				configurable: true
			} });
		}
	};
	else module.exports = function inherits(ctor, superCtor) {
		if (superCtor) {
			ctor.super_ = superCtor;
			var TempCtor = function() {};
			TempCtor.prototype = superCtor.prototype;
			ctor.prototype = new TempCtor();
			ctor.prototype.constructor = ctor;
		}
	};
}));
// ../painel/node_modules/inherits/inherits.js
var require_inherits = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	try {
		var util = __require("util");
		/* istanbul ignore next */
		if (typeof util.inherits !== "function") throw "";
		module.exports = util.inherits;
	} catch (e) {
		/* istanbul ignore next */
		module.exports = require_inherits_browser();
	}
}));
// ../painel/node_modules/safer-buffer/safer.js
var require_safer = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var buffer = __require("buffer");
	var Buffer = buffer.Buffer;
	var safer = {};
	var key;
	for (key in buffer) {
		if (!buffer.hasOwnProperty(key)) continue;
		if (key === "SlowBuffer" || key === "Buffer") continue;
		safer[key] = buffer[key];
	}
	var Safer = safer.Buffer = {};
	for (key in Buffer) {
		if (!Buffer.hasOwnProperty(key)) continue;
		if (key === "allocUnsafe" || key === "allocUnsafeSlow") continue;
		Safer[key] = Buffer[key];
	}
	safer.Buffer.prototype = Buffer.prototype;
	if (!Safer.from || Safer.from === Uint8Array.from) Safer.from = function(value, encodingOrOffset, length) {
		if (typeof value === "number") throw new TypeError("The \"value\" argument must not be of type number. Received type " + typeof value);
		if (value && typeof value.length === "undefined") throw new TypeError("The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof value);
		return Buffer(value, encodingOrOffset, length);
	};
	if (!Safer.alloc) Safer.alloc = function(size, fill, encoding) {
		if (typeof size !== "number") throw new TypeError("The \"size\" argument must be of type number. Received type " + typeof size);
		if (size < 0 || size >= 2 * (1 << 30)) throw new RangeError("The value \"" + size + "\" is invalid for option \"size\"");
		var buf = Buffer(size);
		if (!fill || fill.length === 0) buf.fill(0);
		else if (typeof encoding === "string") buf.fill(fill, encoding);
		else buf.fill(fill);
		return buf;
	};
	if (!safer.kStringMaxLength) try {
		safer.kStringMaxLength = process.binding("buffer").kStringMaxLength;
	} catch (e) {}
	if (!safer.constants) {
		safer.constants = { MAX_LENGTH: safer.kMaxLength };
		if (safer.kStringMaxLength) safer.constants.MAX_STRING_LENGTH = safer.kStringMaxLength;
	}
	module.exports = safer;
}));
// ../painel/node_modules/asn1.js/lib/asn1/base/reporter.js
var require_reporter = /* @__PURE__ */ __commonJSMin(((exports) => {
	const inherits = require_inherits();
	function Reporter(options) {
		this._reporterState = {
			obj: null,
			path: [],
			options: options || {},
			errors: []
		};
	}
	exports.Reporter = Reporter;
	Reporter.prototype.isError = function isError(obj) {
		return obj instanceof ReporterError;
	};
	Reporter.prototype.save = function save() {
		const state = this._reporterState;
		return {
			obj: state.obj,
			pathLen: state.path.length
		};
	};
	Reporter.prototype.restore = function restore(data) {
		const state = this._reporterState;
		state.obj = data.obj;
		state.path = state.path.slice(0, data.pathLen);
	};
	Reporter.prototype.enterKey = function enterKey(key) {
		return this._reporterState.path.push(key);
	};
	Reporter.prototype.exitKey = function exitKey(index) {
		const state = this._reporterState;
		state.path = state.path.slice(0, index - 1);
	};
	Reporter.prototype.leaveKey = function leaveKey(index, key, value) {
		const state = this._reporterState;
		this.exitKey(index);
		if (state.obj !== null) state.obj[key] = value;
	};
	Reporter.prototype.path = function path() {
		return this._reporterState.path.join("/");
	};
	Reporter.prototype.enterObject = function enterObject() {
		const state = this._reporterState;
		const prev = state.obj;
		state.obj = {};
		return prev;
	};
	Reporter.prototype.leaveObject = function leaveObject(prev) {
		const state = this._reporterState;
		const now = state.obj;
		state.obj = prev;
		return now;
	};
	Reporter.prototype.error = function error(msg) {
		let err;
		const state = this._reporterState;
		const inherited = msg instanceof ReporterError;
		if (inherited) err = msg;
		else err = new ReporterError(state.path.map(function(elem) {
			return "[" + JSON.stringify(elem) + "]";
		}).join(""), msg.message || msg, msg.stack);
		if (!state.options.partial) throw err;
		if (!inherited) state.errors.push(err);
		return err;
	};
	Reporter.prototype.wrapResult = function wrapResult(result) {
		const state = this._reporterState;
		if (!state.options.partial) return result;
		return {
			result: this.isError(result) ? null : result,
			errors: state.errors
		};
	};
	function ReporterError(path, msg) {
		this.path = path;
		this.rethrow(msg);
	}
	inherits(ReporterError, Error);
	ReporterError.prototype.rethrow = function rethrow(msg) {
		this.message = msg + " at: " + (this.path || "(shallow)");
		if (Error.captureStackTrace) Error.captureStackTrace(this, ReporterError);
		if (!this.stack) try {
			throw new Error(this.message);
		} catch (e) {
			this.stack = e.stack;
		}
		return this;
	};
}));
// ../painel/node_modules/asn1.js/lib/asn1/base/buffer.js
var require_buffer = /* @__PURE__ */ __commonJSMin(((exports) => {
	const inherits = require_inherits();
	const Reporter = require_reporter().Reporter;
	const Buffer = require_safer().Buffer;
	function DecoderBuffer(base, options) {
		Reporter.call(this, options);
		if (!Buffer.isBuffer(base)) {
			this.error("Input not Buffer");
			return;
		}
		this.base = base;
		this.offset = 0;
		this.length = base.length;
	}
	inherits(DecoderBuffer, Reporter);
	exports.DecoderBuffer = DecoderBuffer;
	DecoderBuffer.isDecoderBuffer = function isDecoderBuffer(data) {
		if (data instanceof DecoderBuffer) return true;
		return typeof data === "object" && Buffer.isBuffer(data.base) && data.constructor.name === "DecoderBuffer" && typeof data.offset === "number" && typeof data.length === "number" && typeof data.save === "function" && typeof data.restore === "function" && typeof data.isEmpty === "function" && typeof data.readUInt8 === "function" && typeof data.skip === "function" && typeof data.raw === "function";
	};
	DecoderBuffer.prototype.save = function save() {
		return {
			offset: this.offset,
			reporter: Reporter.prototype.save.call(this)
		};
	};
	DecoderBuffer.prototype.restore = function restore(save) {
		const res = new DecoderBuffer(this.base);
		res.offset = save.offset;
		res.length = this.offset;
		this.offset = save.offset;
		Reporter.prototype.restore.call(this, save.reporter);
		return res;
	};
	DecoderBuffer.prototype.isEmpty = function isEmpty() {
		return this.offset === this.length;
	};
	DecoderBuffer.prototype.readUInt8 = function readUInt8(fail) {
		if (this.offset + 1 <= this.length) return this.base.readUInt8(this.offset++, true);
		else return this.error(fail || "DecoderBuffer overrun");
	};
	DecoderBuffer.prototype.skip = function skip(bytes, fail) {
		if (!(this.offset + bytes <= this.length)) return this.error(fail || "DecoderBuffer overrun");
		const res = new DecoderBuffer(this.base);
		res._reporterState = this._reporterState;
		res.offset = this.offset;
		res.length = this.offset + bytes;
		this.offset += bytes;
		return res;
	};
	DecoderBuffer.prototype.raw = function raw(save) {
		return this.base.slice(save ? save.offset : this.offset, this.length);
	};
	function EncoderBuffer(value, reporter) {
		if (Array.isArray(value)) {
			this.length = 0;
			this.value = value.map(function(item) {
				if (!EncoderBuffer.isEncoderBuffer(item)) item = new EncoderBuffer(item, reporter);
				this.length += item.length;
				return item;
			}, this);
		} else if (typeof value === "number") {
			if (!(0 <= value && value <= 255)) return reporter.error("non-byte EncoderBuffer value");
			this.value = value;
			this.length = 1;
		} else if (typeof value === "string") {
			this.value = value;
			this.length = Buffer.byteLength(value);
		} else if (Buffer.isBuffer(value)) {
			this.value = value;
			this.length = value.length;
		} else return reporter.error("Unsupported type: " + typeof value);
	}
	exports.EncoderBuffer = EncoderBuffer;
	EncoderBuffer.isEncoderBuffer = function isEncoderBuffer(data) {
		if (data instanceof EncoderBuffer) return true;
		return typeof data === "object" && data.constructor.name === "EncoderBuffer" && typeof data.length === "number" && typeof data.join === "function";
	};
	EncoderBuffer.prototype.join = function join(out, offset) {
		if (!out) out = Buffer.alloc(this.length);
		if (!offset) offset = 0;
		if (this.length === 0) return out;
		if (Array.isArray(this.value)) this.value.forEach(function(item) {
			item.join(out, offset);
			offset += item.length;
		});
		else {
			if (typeof this.value === "number") out[offset] = this.value;
			else if (typeof this.value === "string") out.write(this.value, offset);
			else if (Buffer.isBuffer(this.value)) this.value.copy(out, offset);
			offset += this.length;
		}
		return out;
	};
}));
// ../painel/node_modules/minimalistic-assert/index.js
var require_minimalistic_assert = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	module.exports = assert;
	function assert(val, msg) {
		if (!val) throw new Error(msg || "Assertion failed");
	}
	assert.equal = function assertEqual(l, r, msg) {
		if (l != r) throw new Error(msg || "Assertion failed: " + l + " != " + r);
	};
}));
// ../painel/node_modules/asn1.js/lib/asn1/base/node.js
var require_node = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	const Reporter = require_reporter().Reporter;
	const EncoderBuffer = require_buffer().EncoderBuffer;
	const DecoderBuffer = require_buffer().DecoderBuffer;
	const assert = require_minimalistic_assert();
	const tags = [
		"seq",
		"seqof",
		"set",
		"setof",
		"objid",
		"bool",
		"gentime",
		"utctime",
		"null_",
		"enum",
		"int",
		"objDesc",
		"bitstr",
		"bmpstr",
		"charstr",
		"genstr",
		"graphstr",
		"ia5str",
		"iso646str",
		"numstr",
		"octstr",
		"printstr",
		"t61str",
		"unistr",
		"utf8str",
		"videostr"
	];
	const methods = [
		"key",
		"obj",
		"use",
		"optional",
		"explicit",
		"implicit",
		"def",
		"choice",
		"any",
		"contains"
	].concat(tags);
	const overrided = [
		"_peekTag",
		"_decodeTag",
		"_use",
		"_decodeStr",
		"_decodeObjid",
		"_decodeTime",
		"_decodeNull",
		"_decodeInt",
		"_decodeBool",
		"_decodeList",
		"_encodeComposite",
		"_encodeStr",
		"_encodeObjid",
		"_encodeTime",
		"_encodeNull",
		"_encodeInt",
		"_encodeBool"
	];
	function Node(enc, parent, name) {
		const state = {};
		this._baseState = state;
		state.name = name;
		state.enc = enc;
		state.parent = parent || null;
		state.children = null;
		state.tag = null;
		state.args = null;
		state.reverseArgs = null;
		state.choice = null;
		state.optional = false;
		state.any = false;
		state.obj = false;
		state.use = null;
		state.useDecoder = null;
		state.key = null;
		state["default"] = null;
		state.explicit = null;
		state.implicit = null;
		state.contains = null;
		if (!state.parent) {
			state.children = [];
			this._wrap();
		}
	}
	module.exports = Node;
	const stateProps = [
		"enc",
		"parent",
		"children",
		"tag",
		"args",
		"reverseArgs",
		"choice",
		"optional",
		"any",
		"obj",
		"use",
		"alteredUse",
		"key",
		"default",
		"explicit",
		"implicit",
		"contains"
	];
	Node.prototype.clone = function clone() {
		const state = this._baseState;
		const cstate = {};
		stateProps.forEach(function(prop) {
			cstate[prop] = state[prop];
		});
		const res = new this.constructor(cstate.parent);
		res._baseState = cstate;
		return res;
	};
	Node.prototype._wrap = function wrap() {
		const state = this._baseState;
		methods.forEach(function(method) {
			this[method] = function _wrappedMethod() {
				const clone = new this.constructor(this);
				state.children.push(clone);
				return clone[method].apply(clone, arguments);
			};
		}, this);
	};
	Node.prototype._init = function init(body) {
		const state = this._baseState;
		assert(state.parent === null);
		body.call(this);
		state.children = state.children.filter(function(child) {
			return child._baseState.parent === this;
		}, this);
		assert.equal(state.children.length, 1, "Root node can have only one child");
	};
	Node.prototype._useArgs = function useArgs(args) {
		const state = this._baseState;
		const children = args.filter(function(arg) {
			return arg instanceof this.constructor;
		}, this);
		args = args.filter(function(arg) {
			return !(arg instanceof this.constructor);
		}, this);
		if (children.length !== 0) {
			assert(state.children === null);
			state.children = children;
			children.forEach(function(child) {
				child._baseState.parent = this;
			}, this);
		}
		if (args.length !== 0) {
			assert(state.args === null);
			state.args = args;
			state.reverseArgs = args.map(function(arg) {
				if (typeof arg !== "object" || arg.constructor !== Object) return arg;
				const res = {};
				Object.keys(arg).forEach(function(key) {
					if (key == (key | 0)) key |= 0;
					const value = arg[key];
					res[value] = key;
				});
				return res;
			});
		}
	};
	overrided.forEach(function(method) {
		Node.prototype[method] = function _overrided() {
			const state = this._baseState;
			throw new Error(method + " not implemented for encoding: " + state.enc);
		};
	});
	tags.forEach(function(tag) {
		Node.prototype[tag] = function _tagMethod() {
			const state = this._baseState;
			const args = Array.prototype.slice.call(arguments);
			assert(state.tag === null);
			state.tag = tag;
			this._useArgs(args);
			return this;
		};
	});
	Node.prototype.use = function use(item) {
		assert(item);
		const state = this._baseState;
		assert(state.use === null);
		state.use = item;
		return this;
	};
	Node.prototype.optional = function optional() {
		const state = this._baseState;
		state.optional = true;
		return this;
	};
	Node.prototype.def = function def(val) {
		const state = this._baseState;
		assert(state["default"] === null);
		state["default"] = val;
		state.optional = true;
		return this;
	};
	Node.prototype.explicit = function explicit(num) {
		const state = this._baseState;
		assert(state.explicit === null && state.implicit === null);
		state.explicit = num;
		return this;
	};
	Node.prototype.implicit = function implicit(num) {
		const state = this._baseState;
		assert(state.explicit === null && state.implicit === null);
		state.implicit = num;
		return this;
	};
	Node.prototype.obj = function obj() {
		const state = this._baseState;
		const args = Array.prototype.slice.call(arguments);
		state.obj = true;
		if (args.length !== 0) this._useArgs(args);
		return this;
	};
	Node.prototype.key = function key(newKey) {
		const state = this._baseState;
		assert(state.key === null);
		state.key = newKey;
		return this;
	};
	Node.prototype.any = function any() {
		const state = this._baseState;
		state.any = true;
		return this;
	};
	Node.prototype.choice = function choice(obj) {
		const state = this._baseState;
		assert(state.choice === null);
		state.choice = obj;
		this._useArgs(Object.keys(obj).map(function(key) {
			return obj[key];
		}));
		return this;
	};
	Node.prototype.contains = function contains(item) {
		const state = this._baseState;
		assert(state.use === null);
		state.contains = item;
		return this;
	};
	Node.prototype._decode = function decode(input, options) {
		const state = this._baseState;
		if (state.parent === null) return input.wrapResult(state.children[0]._decode(input, options));
		let result = state["default"];
		let present = true;
		let prevKey = null;
		if (state.key !== null) prevKey = input.enterKey(state.key);
		if (state.optional) {
			let tag = null;
			if (state.explicit !== null) tag = state.explicit;
			else if (state.implicit !== null) tag = state.implicit;
			else if (state.tag !== null) tag = state.tag;
			if (tag === null && !state.any) {
				const save = input.save();
				try {
					if (state.choice === null) this._decodeGeneric(state.tag, input, options);
					else this._decodeChoice(input, options);
					present = true;
				} catch (e) {
					present = false;
				}
				input.restore(save);
			} else {
				present = this._peekTag(input, tag, state.any);
				if (input.isError(present)) return present;
			}
		}
		let prevObj;
		if (state.obj && present) prevObj = input.enterObject();
		if (present) {
			if (state.explicit !== null) {
				const explicit = this._decodeTag(input, state.explicit);
				if (input.isError(explicit)) return explicit;
				input = explicit;
			}
			const start = input.offset;
			if (state.use === null && state.choice === null) {
				let save;
				if (state.any) save = input.save();
				const body = this._decodeTag(input, state.implicit !== null ? state.implicit : state.tag, state.any);
				if (input.isError(body)) return body;
				if (state.any) result = input.raw(save);
				else input = body;
			}
			if (options && options.track && state.tag !== null) options.track(input.path(), start, input.length, "tagged");
			if (options && options.track && state.tag !== null) options.track(input.path(), input.offset, input.length, "content");
			if (state.any) {} else if (state.choice === null) result = this._decodeGeneric(state.tag, input, options);
			else result = this._decodeChoice(input, options);
			if (input.isError(result)) return result;
			if (!state.any && state.choice === null && state.children !== null) state.children.forEach(function decodeChildren(child) {
				child._decode(input, options);
			});
			if (state.contains && (state.tag === "octstr" || state.tag === "bitstr")) {
				const data = new DecoderBuffer(result);
				result = this._getUse(state.contains, input._reporterState.obj)._decode(data, options);
			}
		}
		if (state.obj && present) result = input.leaveObject(prevObj);
		if (state.key !== null && (result !== null || present === true)) input.leaveKey(prevKey, state.key, result);
		else if (prevKey !== null) input.exitKey(prevKey);
		return result;
	};
	Node.prototype._decodeGeneric = function decodeGeneric(tag, input, options) {
		const state = this._baseState;
		if (tag === "seq" || tag === "set") return null;
		if (tag === "seqof" || tag === "setof") return this._decodeList(input, tag, state.args[0], options);
		else if (/str$/.test(tag)) return this._decodeStr(input, tag, options);
		else if (tag === "objid" && state.args) return this._decodeObjid(input, state.args[0], state.args[1], options);
		else if (tag === "objid") return this._decodeObjid(input, null, null, options);
		else if (tag === "gentime" || tag === "utctime") return this._decodeTime(input, tag, options);
		else if (tag === "null_") return this._decodeNull(input, options);
		else if (tag === "bool") return this._decodeBool(input, options);
		else if (tag === "objDesc") return this._decodeStr(input, tag, options);
		else if (tag === "int" || tag === "enum") return this._decodeInt(input, state.args && state.args[0], options);
		if (state.use !== null) return this._getUse(state.use, input._reporterState.obj)._decode(input, options);
		else return input.error("unknown tag: " + tag);
	};
	Node.prototype._getUse = function _getUse(entity, obj) {
		const state = this._baseState;
		state.useDecoder = this._use(entity, obj);
		assert(state.useDecoder._baseState.parent === null);
		state.useDecoder = state.useDecoder._baseState.children[0];
		if (state.implicit !== state.useDecoder._baseState.implicit) {
			state.useDecoder = state.useDecoder.clone();
			state.useDecoder._baseState.implicit = state.implicit;
		}
		return state.useDecoder;
	};
	Node.prototype._decodeChoice = function decodeChoice(input, options) {
		const state = this._baseState;
		let result = null;
		let match = false;
		Object.keys(state.choice).some(function(key) {
			const save = input.save();
			const node = state.choice[key];
			try {
				const value = node._decode(input, options);
				if (input.isError(value)) return false;
				result = {
					type: key,
					value
				};
				match = true;
			} catch (e) {
				input.restore(save);
				return false;
			}
			return true;
		}, this);
		if (!match) return input.error("Choice not matched");
		return result;
	};
	Node.prototype._createEncoderBuffer = function createEncoderBuffer(data) {
		return new EncoderBuffer(data, this.reporter);
	};
	Node.prototype._encode = function encode(data, reporter, parent) {
		const state = this._baseState;
		if (state["default"] !== null && state["default"] === data) return;
		const result = this._encodeValue(data, reporter, parent);
		if (result === void 0) return;
		if (this._skipDefault(result, reporter, parent)) return;
		return result;
	};
	Node.prototype._encodeValue = function encode(data, reporter, parent) {
		const state = this._baseState;
		if (state.parent === null) return state.children[0]._encode(data, reporter || new Reporter());
		let result = null;
		this.reporter = reporter;
		if (state.optional && data === void 0) {
			if (state["default"] !== null) data = state["default"];
			else return;
		}
		let content = null;
		let primitive = false;
		if (state.any) result = this._createEncoderBuffer(data);
		else if (state.choice) result = this._encodeChoice(data, reporter);
		else if (state.contains) {
			content = this._getUse(state.contains, parent)._encode(data, reporter);
			primitive = true;
		} else if (state.children) {
			content = state.children.map(function(child) {
				if (child._baseState.tag === "null_") return child._encode(null, reporter, data);
				if (child._baseState.key === null) return reporter.error("Child should have a key");
				const prevKey = reporter.enterKey(child._baseState.key);
				if (typeof data !== "object") return reporter.error("Child expected, but input is not object");
				const res = child._encode(data[child._baseState.key], reporter, data);
				reporter.leaveKey(prevKey);
				return res;
			}, this).filter(function(child) {
				return child;
			});
			content = this._createEncoderBuffer(content);
		} else if (state.tag === "seqof" || state.tag === "setof") {
			if (!(state.args && state.args.length === 1)) return reporter.error("Too many args for : " + state.tag);
			if (!Array.isArray(data)) return reporter.error("seqof/setof, but data is not Array");
			const child = this.clone();
			child._baseState.implicit = null;
			content = this._createEncoderBuffer(data.map(function(item) {
				const state = this._baseState;
				return this._getUse(state.args[0], data)._encode(item, reporter);
			}, child));
		} else if (state.use !== null) result = this._getUse(state.use, parent)._encode(data, reporter);
		else {
			content = this._encodePrimitive(state.tag, data);
			primitive = true;
		}
		if (!state.any && state.choice === null) {
			const tag = state.implicit !== null ? state.implicit : state.tag;
			const cls = state.implicit === null ? "universal" : "context";
			if (tag === null) {
				if (state.use === null) reporter.error("Tag could be omitted only for .use()");
			} else if (state.use === null) result = this._encodeComposite(tag, primitive, cls, content);
		}
		if (state.explicit !== null) result = this._encodeComposite(state.explicit, false, "context", result);
		return result;
	};
	Node.prototype._encodeChoice = function encodeChoice(data, reporter) {
		const state = this._baseState;
		const node = state.choice[data.type];
		if (!node) assert(false, data.type + " not found in " + JSON.stringify(Object.keys(state.choice)));
		return node._encode(data.value, reporter);
	};
	Node.prototype._encodePrimitive = function encodePrimitive(tag, data) {
		const state = this._baseState;
		if (/str$/.test(tag)) return this._encodeStr(data, tag);
		else if (tag === "objid" && state.args) return this._encodeObjid(data, state.reverseArgs[0], state.args[1]);
		else if (tag === "objid") return this._encodeObjid(data, null, null);
		else if (tag === "gentime" || tag === "utctime") return this._encodeTime(data, tag);
		else if (tag === "null_") return this._encodeNull();
		else if (tag === "int" || tag === "enum") return this._encodeInt(data, state.args && state.reverseArgs[0]);
		else if (tag === "bool") return this._encodeBool(data);
		else if (tag === "objDesc") return this._encodeStr(data, tag);
		else throw new Error("Unsupported tag: " + tag);
	};
	Node.prototype._isNumstr = function isNumstr(str) {
		return /^[0-9 ]*$/.test(str);
	};
	Node.prototype._isPrintstr = function isPrintstr(str) {
		return /^[A-Za-z0-9 '()+,-./:=?]*$/.test(str);
	};
}));
// ../painel/node_modules/asn1.js/lib/asn1/constants/der.js
var require_der$2 = /* @__PURE__ */ __commonJSMin(((exports) => {
	function reverse(map) {
		const res = {};
		Object.keys(map).forEach(function(key) {
			if ((key | 0) == key) key = key | 0;
			const value = map[key];
			res[value] = key;
		});
		return res;
	}
	exports.tagClass = {
		0: "universal",
		1: "application",
		2: "context",
		3: "private"
	};
	exports.tagClassByName = reverse(exports.tagClass);
	exports.tag = {
		0: "end",
		1: "bool",
		2: "int",
		3: "bitstr",
		4: "octstr",
		5: "null_",
		6: "objid",
		7: "objDesc",
		8: "external",
		9: "real",
		10: "enum",
		11: "embed",
		12: "utf8str",
		13: "relativeOid",
		16: "seq",
		17: "set",
		18: "numstr",
		19: "printstr",
		20: "t61str",
		21: "videostr",
		22: "ia5str",
		23: "utctime",
		24: "gentime",
		25: "graphstr",
		26: "iso646str",
		27: "genstr",
		28: "unistr",
		29: "charstr",
		30: "bmpstr"
	};
	exports.tagByName = reverse(exports.tag);
}));
// ../painel/node_modules/asn1.js/lib/asn1/encoders/der.js
var require_der$1 = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	const inherits = require_inherits();
	const Buffer = require_safer().Buffer;
	const Node = require_node();
	const der = require_der$2();
	function DEREncoder(entity) {
		this.enc = "der";
		this.name = entity.name;
		this.entity = entity;
		this.tree = new DERNode();
		this.tree._init(entity.body);
	}
	module.exports = DEREncoder;
	DEREncoder.prototype.encode = function encode(data, reporter) {
		return this.tree._encode(data, reporter).join();
	};
	function DERNode(parent) {
		Node.call(this, "der", parent);
	}
	inherits(DERNode, Node);
	DERNode.prototype._encodeComposite = function encodeComposite(tag, primitive, cls, content) {
		const encodedTag = encodeTag(tag, primitive, cls, this.reporter);
		if (content.length < 128) {
			const header = Buffer.alloc(2);
			header[0] = encodedTag;
			header[1] = content.length;
			return this._createEncoderBuffer([header, content]);
		}
		let lenOctets = 1;
		for (let i = content.length; i >= 256; i >>= 8) lenOctets++;
		const header = Buffer.alloc(2 + lenOctets);
		header[0] = encodedTag;
		header[1] = 128 | lenOctets;
		for (let i = 1 + lenOctets, j = content.length; j > 0; i--, j >>= 8) header[i] = j & 255;
		return this._createEncoderBuffer([header, content]);
	};
	DERNode.prototype._encodeStr = function encodeStr(str, tag) {
		if (tag === "bitstr") return this._createEncoderBuffer([str.unused | 0, str.data]);
		else if (tag === "bmpstr") {
			const buf = Buffer.alloc(str.length * 2);
			for (let i = 0; i < str.length; i++) buf.writeUInt16BE(str.charCodeAt(i), i * 2);
			return this._createEncoderBuffer(buf);
		} else if (tag === "numstr") {
			if (!this._isNumstr(str)) return this.reporter.error("Encoding of string type: numstr supports only digits and space");
			return this._createEncoderBuffer(str);
		} else if (tag === "printstr") {
			if (!this._isPrintstr(str)) return this.reporter.error("Encoding of string type: printstr supports only latin upper and lower case letters, digits, space, apostrophe, left and rigth parenthesis, plus sign, comma, hyphen, dot, slash, colon, equal sign, question mark");
			return this._createEncoderBuffer(str);
		} else if (/str$/.test(tag)) return this._createEncoderBuffer(str);
		else if (tag === "objDesc") return this._createEncoderBuffer(str);
		else return this.reporter.error("Encoding of string type: " + tag + " unsupported");
	};
	DERNode.prototype._encodeObjid = function encodeObjid(id, values, relative) {
		if (typeof id === "string") {
			if (!values) return this.reporter.error("string objid given, but no values map found");
			if (!values.hasOwnProperty(id)) return this.reporter.error("objid not found in values map");
			id = values[id].split(/[\s.]+/g);
			for (let i = 0; i < id.length; i++) id[i] |= 0;
		} else if (Array.isArray(id)) {
			id = id.slice();
			for (let i = 0; i < id.length; i++) id[i] |= 0;
		}
		if (!Array.isArray(id)) return this.reporter.error("objid() should be either array or string, got: " + JSON.stringify(id));
		if (!relative) {
			if (id[1] >= 40) return this.reporter.error("Second objid identifier OOB");
			id.splice(0, 2, id[0] * 40 + id[1]);
		}
		let size = 0;
		for (let i = 0; i < id.length; i++) {
			let ident = id[i];
			for (size++; ident >= 128; ident >>= 7) size++;
		}
		const objid = Buffer.alloc(size);
		let offset = objid.length - 1;
		for (let i = id.length - 1; i >= 0; i--) {
			let ident = id[i];
			objid[offset--] = ident & 127;
			while ((ident >>= 7) > 0) objid[offset--] = 128 | ident & 127;
		}
		return this._createEncoderBuffer(objid);
	};
	function two(num) {
		if (num < 10) return "0" + num;
		else return num;
	}
	DERNode.prototype._encodeTime = function encodeTime(time, tag) {
		let str;
		const date = new Date(time);
		if (tag === "gentime") str = [
			two(date.getUTCFullYear()),
			two(date.getUTCMonth() + 1),
			two(date.getUTCDate()),
			two(date.getUTCHours()),
			two(date.getUTCMinutes()),
			two(date.getUTCSeconds()),
			"Z"
		].join("");
		else if (tag === "utctime") str = [
			two(date.getUTCFullYear() % 100),
			two(date.getUTCMonth() + 1),
			two(date.getUTCDate()),
			two(date.getUTCHours()),
			two(date.getUTCMinutes()),
			two(date.getUTCSeconds()),
			"Z"
		].join("");
		else this.reporter.error("Encoding " + tag + " time is not supported yet");
		return this._encodeStr(str, "octstr");
	};
	DERNode.prototype._encodeNull = function encodeNull() {
		return this._createEncoderBuffer("");
	};
	DERNode.prototype._encodeInt = function encodeInt(num, values) {
		if (typeof num === "string") {
			if (!values) return this.reporter.error("String int or enum given, but no values map");
			if (!values.hasOwnProperty(num)) return this.reporter.error("Values map doesn't contain: " + JSON.stringify(num));
			num = values[num];
		}
		if (typeof num !== "number" && !Buffer.isBuffer(num)) {
			const numArray = num.toArray();
			if (!num.sign && numArray[0] & 128) numArray.unshift(0);
			num = Buffer.from(numArray);
		}
		if (Buffer.isBuffer(num)) {
			let size = num.length;
			if (num.length === 0) size++;
			const out = Buffer.alloc(size);
			num.copy(out);
			if (num.length === 0) out[0] = 0;
			return this._createEncoderBuffer(out);
		}
		if (num < 128) return this._createEncoderBuffer(num);
		if (num < 256) return this._createEncoderBuffer([0, num]);
		let size = 1;
		for (let i = num; i >= 256; i >>= 8) size++;
		const out = new Array(size);
		for (let i = out.length - 1; i >= 0; i--) {
			out[i] = num & 255;
			num >>= 8;
		}
		if (out[0] & 128) out.unshift(0);
		return this._createEncoderBuffer(Buffer.from(out));
	};
	DERNode.prototype._encodeBool = function encodeBool(value) {
		return this._createEncoderBuffer(value ? 255 : 0);
	};
	DERNode.prototype._use = function use(entity, obj) {
		if (typeof entity === "function") entity = entity(obj);
		return entity._getEncoder("der").tree;
	};
	DERNode.prototype._skipDefault = function skipDefault(dataBuffer, reporter, parent) {
		const state = this._baseState;
		let i;
		if (state["default"] === null) return false;
		const data = dataBuffer.join();
		if (state.defaultBuffer === void 0) state.defaultBuffer = this._encodeValue(state["default"], reporter, parent).join();
		if (data.length !== state.defaultBuffer.length) return false;
		for (i = 0; i < data.length; i++) if (data[i] !== state.defaultBuffer[i]) return false;
		return true;
	};
	function encodeTag(tag, primitive, cls, reporter) {
		let res;
		if (tag === "seqof") tag = "seq";
		else if (tag === "setof") tag = "set";
		if (der.tagByName.hasOwnProperty(tag)) res = der.tagByName[tag];
		else if (typeof tag === "number" && (tag | 0) === tag) res = tag;
		else return reporter.error("Unknown tag: " + tag);
		if (res >= 31) return reporter.error("Multi-octet tag encoding unsupported");
		if (!primitive) res |= 32;
		res |= der.tagClassByName[cls || "universal"] << 6;
		return res;
	}
}));
// ../painel/node_modules/asn1.js/lib/asn1/encoders/pem.js
var require_pem$1 = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	const inherits = require_inherits();
	const DEREncoder = require_der$1();
	function PEMEncoder(entity) {
		DEREncoder.call(this, entity);
		this.enc = "pem";
	}
	inherits(PEMEncoder, DEREncoder);
	module.exports = PEMEncoder;
	PEMEncoder.prototype.encode = function encode(data, options) {
		const p = DEREncoder.prototype.encode.call(this, data).toString("base64");
		const out = ["-----BEGIN " + options.label + "-----"];
		for (let i = 0; i < p.length; i += 64) out.push(p.slice(i, i + 64));
		out.push("-----END " + options.label + "-----");
		return out.join("\n");
	};
}));
// ../painel/node_modules/asn1.js/lib/asn1/encoders/index.js
var require_encoders = /* @__PURE__ */ __commonJSMin(((exports) => {
	const encoders = exports;
	encoders.der = require_der$1();
	encoders.pem = require_pem$1();
}));
// ../painel/node_modules/asn1.js/lib/asn1/decoders/der.js
var require_der = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	const inherits = require_inherits();
	const bignum = require_bn();
	const DecoderBuffer = require_buffer().DecoderBuffer;
	const Node = require_node();
	const der = require_der$2();
	function DERDecoder(entity) {
		this.enc = "der";
		this.name = entity.name;
		this.entity = entity;
		this.tree = new DERNode();
		this.tree._init(entity.body);
	}
	module.exports = DERDecoder;
	DERDecoder.prototype.decode = function decode(data, options) {
		if (!DecoderBuffer.isDecoderBuffer(data)) data = new DecoderBuffer(data, options);
		return this.tree._decode(data, options);
	};
	function DERNode(parent) {
		Node.call(this, "der", parent);
	}
	inherits(DERNode, Node);
	DERNode.prototype._peekTag = function peekTag(buffer, tag, any) {
		if (buffer.isEmpty()) return false;
		const state = buffer.save();
		const decodedTag = derDecodeTag(buffer, "Failed to peek tag: \"" + tag + "\"");
		if (buffer.isError(decodedTag)) return decodedTag;
		buffer.restore(state);
		return decodedTag.tag === tag || decodedTag.tagStr === tag || decodedTag.tagStr + "of" === tag || any;
	};
	DERNode.prototype._decodeTag = function decodeTag(buffer, tag, any) {
		const decodedTag = derDecodeTag(buffer, "Failed to decode tag of \"" + tag + "\"");
		if (buffer.isError(decodedTag)) return decodedTag;
		let len = derDecodeLen(buffer, decodedTag.primitive, "Failed to get length of \"" + tag + "\"");
		if (buffer.isError(len)) return len;
		if (!any && decodedTag.tag !== tag && decodedTag.tagStr !== tag && decodedTag.tagStr + "of" !== tag) return buffer.error("Failed to match tag: \"" + tag + "\"");
		if (decodedTag.primitive || len !== null) return buffer.skip(len, "Failed to match body of: \"" + tag + "\"");
		const state = buffer.save();
		const res = this._skipUntilEnd(buffer, "Failed to skip indefinite length body: \"" + this.tag + "\"");
		if (buffer.isError(res)) return res;
		len = buffer.offset - state.offset;
		buffer.restore(state);
		return buffer.skip(len, "Failed to match body of: \"" + tag + "\"");
	};
	DERNode.prototype._skipUntilEnd = function skipUntilEnd(buffer, fail) {
		for (;;) {
			const tag = derDecodeTag(buffer, fail);
			if (buffer.isError(tag)) return tag;
			const len = derDecodeLen(buffer, tag.primitive, fail);
			if (buffer.isError(len)) return len;
			let res;
			if (tag.primitive || len !== null) res = buffer.skip(len);
			else res = this._skipUntilEnd(buffer, fail);
			if (buffer.isError(res)) return res;
			if (tag.tagStr === "end") break;
		}
	};
	DERNode.prototype._decodeList = function decodeList(buffer, tag, decoder, options) {
		const result = [];
		while (!buffer.isEmpty()) {
			const possibleEnd = this._peekTag(buffer, "end");
			if (buffer.isError(possibleEnd)) return possibleEnd;
			const res = decoder.decode(buffer, "der", options);
			if (buffer.isError(res) && possibleEnd) break;
			result.push(res);
		}
		return result;
	};
	DERNode.prototype._decodeStr = function decodeStr(buffer, tag) {
		if (tag === "bitstr") {
			const unused = buffer.readUInt8();
			if (buffer.isError(unused)) return unused;
			return {
				unused,
				data: buffer.raw()
			};
		} else if (tag === "bmpstr") {
			const raw = buffer.raw();
			if (raw.length % 2 === 1) return buffer.error("Decoding of string type: bmpstr length mismatch");
			let str = "";
			for (let i = 0; i < raw.length / 2; i++) str += String.fromCharCode(raw.readUInt16BE(i * 2));
			return str;
		} else if (tag === "numstr") {
			const numstr = buffer.raw().toString("ascii");
			if (!this._isNumstr(numstr)) return buffer.error("Decoding of string type: numstr unsupported characters");
			return numstr;
		} else if (tag === "octstr") return buffer.raw();
		else if (tag === "objDesc") return buffer.raw();
		else if (tag === "printstr") {
			const printstr = buffer.raw().toString("ascii");
			if (!this._isPrintstr(printstr)) return buffer.error("Decoding of string type: printstr unsupported characters");
			return printstr;
		} else if (/str$/.test(tag)) return buffer.raw().toString();
		else return buffer.error("Decoding of string type: " + tag + " unsupported");
	};
	DERNode.prototype._decodeObjid = function decodeObjid(buffer, values, relative) {
		let result;
		const identifiers = [];
		let ident = 0;
		let subident = 0;
		while (!buffer.isEmpty()) {
			subident = buffer.readUInt8();
			ident <<= 7;
			ident |= subident & 127;
			if ((subident & 128) === 0) {
				identifiers.push(ident);
				ident = 0;
			}
		}
		if (subident & 128) identifiers.push(ident);
		const first = identifiers[0] / 40 | 0;
		const second = identifiers[0] % 40;
		if (relative) result = identifiers;
		else result = [first, second].concat(identifiers.slice(1));
		if (values) {
			let tmp = values[result.join(" ")];
			if (tmp === void 0) tmp = values[result.join(".")];
			if (tmp !== void 0) result = tmp;
		}
		return result;
	};
	DERNode.prototype._decodeTime = function decodeTime(buffer, tag) {
		const str = buffer.raw().toString();
		let year;
		let mon;
		let day;
		let hour;
		let min;
		let sec;
		if (tag === "gentime") {
			year = str.slice(0, 4) | 0;
			mon = str.slice(4, 6) | 0;
			day = str.slice(6, 8) | 0;
			hour = str.slice(8, 10) | 0;
			min = str.slice(10, 12) | 0;
			sec = str.slice(12, 14) | 0;
		} else if (tag === "utctime") {
			year = str.slice(0, 2) | 0;
			mon = str.slice(2, 4) | 0;
			day = str.slice(4, 6) | 0;
			hour = str.slice(6, 8) | 0;
			min = str.slice(8, 10) | 0;
			sec = str.slice(10, 12) | 0;
			if (year < 70) year = 2e3 + year;
			else year = 1900 + year;
		} else return buffer.error("Decoding " + tag + " time is not supported yet");
		return Date.UTC(year, mon - 1, day, hour, min, sec, 0);
	};
	DERNode.prototype._decodeNull = function decodeNull() {
		return null;
	};
	DERNode.prototype._decodeBool = function decodeBool(buffer) {
		const res = buffer.readUInt8();
		if (buffer.isError(res)) return res;
		else return res !== 0;
	};
	DERNode.prototype._decodeInt = function decodeInt(buffer, values) {
		const raw = buffer.raw();
		let res = new bignum(raw);
		if (values) res = values[res.toString(10)] || res;
		return res;
	};
	DERNode.prototype._use = function use(entity, obj) {
		if (typeof entity === "function") entity = entity(obj);
		return entity._getDecoder("der").tree;
	};
	function derDecodeTag(buf, fail) {
		let tag = buf.readUInt8(fail);
		if (buf.isError(tag)) return tag;
		const cls = der.tagClass[tag >> 6];
		const primitive = (tag & 32) === 0;
		if ((tag & 31) === 31) {
			let oct = tag;
			tag = 0;
			while ((oct & 128) === 128) {
				oct = buf.readUInt8(fail);
				if (buf.isError(oct)) return oct;
				tag <<= 7;
				tag |= oct & 127;
			}
		} else tag &= 31;
		const tagStr = der.tag[tag];
		return {
			cls,
			primitive,
			tag,
			tagStr
		};
	}
	function derDecodeLen(buf, primitive, fail) {
		let len = buf.readUInt8(fail);
		if (buf.isError(len)) return len;
		if (!primitive && len === 128) return null;
		if ((len & 128) === 0) return len;
		const num = len & 127;
		if (num > 4) return buf.error("length octect is too long");
		len = 0;
		for (let i = 0; i < num; i++) {
			len <<= 8;
			const j = buf.readUInt8(fail);
			if (buf.isError(j)) return j;
			len |= j;
		}
		return len;
	}
}));
// ../painel/node_modules/asn1.js/lib/asn1/decoders/pem.js
var require_pem = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	const inherits = require_inherits();
	const Buffer = require_safer().Buffer;
	const DERDecoder = require_der();
	function PEMDecoder(entity) {
		DERDecoder.call(this, entity);
		this.enc = "pem";
	}
	inherits(PEMDecoder, DERDecoder);
	module.exports = PEMDecoder;
	PEMDecoder.prototype.decode = function decode(data, options) {
		const lines = data.toString().split(/[\r\n]+/g);
		const label = options.label.toUpperCase();
		const re = /^-----(BEGIN|END) ([^-]+)-----$/;
		let start = -1;
		let end = -1;
		for (let i = 0; i < lines.length; i++) {
			const match = lines[i].match(re);
			if (match === null) continue;
			if (match[2] !== label) continue;
			if (start === -1) {
				if (match[1] !== "BEGIN") break;
				start = i;
			} else {
				if (match[1] !== "END") break;
				end = i;
				break;
			}
		}
		if (start === -1 || end === -1) throw new Error("PEM section not found for: " + label);
		const base64 = lines.slice(start + 1, end).join("");
		base64.replace(/[^a-z0-9+/=]+/gi, "");
		const input = Buffer.from(base64, "base64");
		return DERDecoder.prototype.decode.call(this, input, options);
	};
}));
// ../painel/node_modules/asn1.js/lib/asn1/decoders/index.js
var require_decoders = /* @__PURE__ */ __commonJSMin(((exports) => {
	const decoders = exports;
	decoders.der = require_der();
	decoders.pem = require_pem();
}));
// ../painel/node_modules/asn1.js/lib/asn1/api.js
var require_api = /* @__PURE__ */ __commonJSMin(((exports) => {
	const encoders = require_encoders();
	const decoders = require_decoders();
	const inherits = require_inherits();
	const api = exports;
	api.define = function define(name, body) {
		return new Entity(name, body);
	};
	function Entity(name, body) {
		this.name = name;
		this.body = body;
		this.decoders = {};
		this.encoders = {};
	}
	Entity.prototype._createNamed = function createNamed(Base) {
		const name = this.name;
		function Generated(entity) {
			this._initNamed(entity, name);
		}
		inherits(Generated, Base);
		Generated.prototype._initNamed = function _initNamed(entity, name) {
			Base.call(this, entity, name);
		};
		return new Generated(this);
	};
	Entity.prototype._getDecoder = function _getDecoder(enc) {
		enc = enc || "der";
		if (!this.decoders.hasOwnProperty(enc)) this.decoders[enc] = this._createNamed(decoders[enc]);
		return this.decoders[enc];
	};
	Entity.prototype.decode = function decode(data, enc, options) {
		return this._getDecoder(enc).decode(data, options);
	};
	Entity.prototype._getEncoder = function _getEncoder(enc) {
		enc = enc || "der";
		if (!this.encoders.hasOwnProperty(enc)) this.encoders[enc] = this._createNamed(encoders[enc]);
		return this.encoders[enc];
	};
	Entity.prototype.encode = function encode(data, enc, reporter) {
		return this._getEncoder(enc).encode(data, reporter);
	};
}));
// ../painel/node_modules/asn1.js/lib/asn1/base/index.js
var require_base = /* @__PURE__ */ __commonJSMin(((exports) => {
	const base = exports;
	base.Reporter = require_reporter().Reporter;
	base.DecoderBuffer = require_buffer().DecoderBuffer;
	base.EncoderBuffer = require_buffer().EncoderBuffer;
	base.Node = require_node();
}));
// ../painel/node_modules/asn1.js/lib/asn1/constants/index.js
var require_constants = /* @__PURE__ */ __commonJSMin(((exports) => {
	const constants = exports;
	constants._reverse = function reverse(map) {
		const res = {};
		Object.keys(map).forEach(function(key) {
			if ((key | 0) == key) key = key | 0;
			const value = map[key];
			res[value] = key;
		});
		return res;
	};
	constants.der = require_der$2();
}));
// ../painel/node_modules/asn1.js/lib/asn1.js
var require_asn1 = /* @__PURE__ */ __commonJSMin(((exports) => {
	const asn1 = exports;
	asn1.bignum = require_bn();
	asn1.define = require_api().define;
	asn1.base = require_base();
	asn1.constants = require_constants();
	asn1.decoders = require_decoders();
	asn1.encoders = require_encoders();
}));
// ../painel/node_modules/safe-buffer/index.js
var require_safe_buffer = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/*! safe-buffer. MIT License. Feross Aboukhadijeh <https://feross.org/opensource> */
	var buffer = __require("buffer");
	var Buffer = buffer.Buffer;
	function copyProps(src, dst) {
		for (var key in src) dst[key] = src[key];
	}
	if (Buffer.from && Buffer.alloc && Buffer.allocUnsafe && Buffer.allocUnsafeSlow) module.exports = buffer;
	else {
		copyProps(buffer, exports);
		exports.Buffer = SafeBuffer;
	}
	function SafeBuffer(arg, encodingOrOffset, length) {
		return Buffer(arg, encodingOrOffset, length);
	}
	SafeBuffer.prototype = Object.create(Buffer.prototype);
	copyProps(Buffer, SafeBuffer);
	SafeBuffer.from = function(arg, encodingOrOffset, length) {
		if (typeof arg === "number") throw new TypeError("Argument must not be a number");
		return Buffer(arg, encodingOrOffset, length);
	};
	SafeBuffer.alloc = function(size, fill, encoding) {
		if (typeof size !== "number") throw new TypeError("Argument must be a number");
		var buf = Buffer(size);
		if (fill !== void 0) {
			if (typeof encoding === "string") buf.fill(fill, encoding);
			else buf.fill(fill);
		} else buf.fill(0);
		return buf;
	};
	SafeBuffer.allocUnsafe = function(size) {
		if (typeof size !== "number") throw new TypeError("Argument must be a number");
		return Buffer(size);
	};
	SafeBuffer.allocUnsafeSlow = function(size) {
		if (typeof size !== "number") throw new TypeError("Argument must be a number");
		return buffer.SlowBuffer(size);
	};
}));
// ../painel/node_modules/jws/lib/data-stream.js
var require_data_stream = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Buffer = require_safe_buffer().Buffer;
	var Stream = __require("stream");
	function DataStream(data) {
		this.buffer = null;
		this.writable = true;
		this.readable = true;
		if (!data) {
			this.buffer = Buffer.alloc(0);
			return this;
		}
		if (typeof data.pipe === "function") {
			this.buffer = Buffer.alloc(0);
			data.pipe(this);
			return this;
		}
		if (data.length || typeof data === "object") {
			this.buffer = data;
			this.writable = false;
			process.nextTick(function() {
				this.emit("end", data);
				this.readable = false;
				this.emit("close");
			}.bind(this));
			return this;
		}
		throw new TypeError("Unexpected data type (" + typeof data + ")");
	}
	__require("util").inherits(DataStream, Stream);
	DataStream.prototype.write = function write(data) {
		this.buffer = Buffer.concat([this.buffer, Buffer.from(data)]);
		this.emit("data", data);
	};
	DataStream.prototype.end = function end(data) {
		if (data) this.write(data);
		this.emit("end", data);
		this.emit("close");
		this.writable = false;
		this.readable = false;
	};
	module.exports = DataStream;
}));
// ../painel/node_modules/ecdsa-sig-formatter/src/param-bytes-for-alg.js
var require_param_bytes_for_alg = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	function getParamSize(keySize) {
		return (keySize / 8 | 0) + (keySize % 8 === 0 ? 0 : 1);
	}
	var paramBytesForAlg = {
		ES256: getParamSize(256),
		ES384: getParamSize(384),
		ES512: getParamSize(521)
	};
	function getParamBytesForAlg(alg) {
		var paramBytes = paramBytesForAlg[alg];
		if (paramBytes) return paramBytes;
		throw new Error("Unknown algorithm \"" + alg + "\"");
	}
	module.exports = getParamBytesForAlg;
}));
// ../painel/node_modules/ecdsa-sig-formatter/src/ecdsa-sig-formatter.js
var require_ecdsa_sig_formatter = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Buffer = require_safe_buffer().Buffer;
	var getParamBytesForAlg = require_param_bytes_for_alg();
	var MAX_OCTET = 128;
	var ENCODED_TAG_SEQ = 48;
	var ENCODED_TAG_INT = 2;
	function base64Url(base64) {
		return base64.replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
	}
	function signatureAsBuffer(signature) {
		if (Buffer.isBuffer(signature)) return signature;
		else if ("string" === typeof signature) return Buffer.from(signature, "base64");
		throw new TypeError("ECDSA signature must be a Base64 string or a Buffer");
	}
	function derToJose(signature, alg) {
		signature = signatureAsBuffer(signature);
		var paramBytes = getParamBytesForAlg(alg);
		var maxEncodedParamLength = paramBytes + 1;
		var inputLength = signature.length;
		var offset = 0;
		if (signature[offset++] !== ENCODED_TAG_SEQ) throw new Error("Could not find expected \"seq\"");
		var seqLength = signature[offset++];
		if (seqLength === (MAX_OCTET | 1)) seqLength = signature[offset++];
		if (inputLength - offset < seqLength) throw new Error("\"seq\" specified length of \"" + seqLength + "\", only \"" + (inputLength - offset) + "\" remaining");
		if (signature[offset++] !== ENCODED_TAG_INT) throw new Error("Could not find expected \"int\" for \"r\"");
		var rLength = signature[offset++];
		if (inputLength - offset - 2 < rLength) throw new Error("\"r\" specified length of \"" + rLength + "\", only \"" + (inputLength - offset - 2) + "\" available");
		if (maxEncodedParamLength < rLength) throw new Error("\"r\" specified length of \"" + rLength + "\", max of \"" + maxEncodedParamLength + "\" is acceptable");
		var rOffset = offset;
		offset += rLength;
		if (signature[offset++] !== ENCODED_TAG_INT) throw new Error("Could not find expected \"int\" for \"s\"");
		var sLength = signature[offset++];
		if (inputLength - offset !== sLength) throw new Error("\"s\" specified length of \"" + sLength + "\", expected \"" + (inputLength - offset) + "\"");
		if (maxEncodedParamLength < sLength) throw new Error("\"s\" specified length of \"" + sLength + "\", max of \"" + maxEncodedParamLength + "\" is acceptable");
		var sOffset = offset;
		offset += sLength;
		if (offset !== inputLength) throw new Error("Expected to consume entire buffer, but \"" + (inputLength - offset) + "\" bytes remain");
		var rPadding = paramBytes - rLength, sPadding = paramBytes - sLength;
		var dst = Buffer.allocUnsafe(rPadding + rLength + sPadding + sLength);
		for (offset = 0; offset < rPadding; ++offset) dst[offset] = 0;
		signature.copy(dst, offset, rOffset + Math.max(-rPadding, 0), rOffset + rLength);
		offset = paramBytes;
		for (var o = offset; offset < o + sPadding; ++offset) dst[offset] = 0;
		signature.copy(dst, offset, sOffset + Math.max(-sPadding, 0), sOffset + sLength);
		dst = dst.toString("base64");
		dst = base64Url(dst);
		return dst;
	}
	function countPadding(buf, start, stop) {
		var padding = 0;
		while (start + padding < stop && buf[start + padding] === 0) ++padding;
		if (buf[start + padding] >= MAX_OCTET) --padding;
		return padding;
	}
	function joseToDer(signature, alg) {
		signature = signatureAsBuffer(signature);
		var paramBytes = getParamBytesForAlg(alg);
		var signatureBytes = signature.length;
		if (signatureBytes !== paramBytes * 2) throw new TypeError("\"" + alg + "\" signatures must be \"" + paramBytes * 2 + "\" bytes, saw \"" + signatureBytes + "\"");
		var rPadding = countPadding(signature, 0, paramBytes);
		var sPadding = countPadding(signature, paramBytes, signature.length);
		var rLength = paramBytes - rPadding;
		var sLength = paramBytes - sPadding;
		var rsBytes = 2 + rLength + 1 + 1 + sLength;
		var shortLength = rsBytes < MAX_OCTET;
		var dst = Buffer.allocUnsafe((shortLength ? 2 : 3) + rsBytes);
		var offset = 0;
		dst[offset++] = ENCODED_TAG_SEQ;
		if (shortLength) dst[offset++] = rsBytes;
		else {
			dst[offset++] = MAX_OCTET | 1;
			dst[offset++] = rsBytes & 255;
		}
		dst[offset++] = ENCODED_TAG_INT;
		dst[offset++] = rLength;
		if (rPadding < 0) {
			dst[offset++] = 0;
			offset += signature.copy(dst, offset, 0, paramBytes);
		} else offset += signature.copy(dst, offset, rPadding, paramBytes);
		dst[offset++] = ENCODED_TAG_INT;
		dst[offset++] = sLength;
		if (sPadding < 0) {
			dst[offset++] = 0;
			signature.copy(dst, offset, paramBytes);
		} else signature.copy(dst, offset, paramBytes + sPadding);
		return dst;
	}
	module.exports = {
		derToJose,
		joseToDer
	};
}));
// ../painel/node_modules/buffer-equal-constant-time/index.js
var require_buffer_equal_constant_time = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Buffer = __require("buffer").Buffer;
	var SlowBuffer = __require("buffer").SlowBuffer;
	module.exports = bufferEq;
	function bufferEq(a, b) {
		if (!Buffer.isBuffer(a) || !Buffer.isBuffer(b)) return false;
		if (a.length !== b.length) return false;
		var c = 0;
		for (var i = 0; i < a.length; i++) c |= a[i] ^ b[i];
		return c === 0;
	}
	bufferEq.install = function() {
		Buffer.prototype.equal = SlowBuffer.prototype.equal = function equal(that) {
			return bufferEq(this, that);
		};
	};
	var origBufEqual = Buffer.prototype.equal;
	var origSlowBufEqual = SlowBuffer.prototype.equal;
	bufferEq.restore = function() {
		Buffer.prototype.equal = origBufEqual;
		SlowBuffer.prototype.equal = origSlowBufEqual;
	};
}));
// ../painel/node_modules/jwa/index.js
var require_jwa = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Buffer = require_safe_buffer().Buffer;
	var crypto = __require("crypto");
	var formatEcdsa = require_ecdsa_sig_formatter();
	var util = __require("util");
	var MSG_INVALID_ALGORITHM = "\"%s\" is not a valid algorithm.\n  Supported algorithms are:\n  \"HS256\", \"HS384\", \"HS512\", \"RS256\", \"RS384\", \"RS512\", \"PS256\", \"PS384\", \"PS512\", \"ES256\", \"ES384\", \"ES512\" and \"none\".";
	var MSG_INVALID_SECRET = "secret must be a string or buffer";
	var MSG_INVALID_VERIFIER_KEY = "key must be a string or a buffer";
	var MSG_INVALID_SIGNER_KEY = "key must be a string, a buffer or an object";
	var supportsKeyObjects = typeof crypto.createPublicKey === "function";
	var supportsOneShotSign = typeof crypto.sign === "function";
	if (supportsKeyObjects) {
		MSG_INVALID_VERIFIER_KEY += " or a KeyObject";
		MSG_INVALID_SECRET += "or a KeyObject";
	}
	function checkIsPublicKey(key) {
		if (Buffer.isBuffer(key)) return;
		if (typeof key === "string") return;
		if (!supportsKeyObjects) throw typeError(MSG_INVALID_VERIFIER_KEY);
		if (typeof key !== "object") throw typeError(MSG_INVALID_VERIFIER_KEY);
		if (typeof key.type !== "string") throw typeError(MSG_INVALID_VERIFIER_KEY);
		if (typeof key.asymmetricKeyType !== "string") throw typeError(MSG_INVALID_VERIFIER_KEY);
		if (typeof key.export !== "function") throw typeError(MSG_INVALID_VERIFIER_KEY);
	}
	function checkIsPrivateKey(key) {
		if (Buffer.isBuffer(key)) return;
		if (typeof key === "string") return;
		if (typeof key === "object") return;
		throw typeError(MSG_INVALID_SIGNER_KEY);
	}
	function checkIsSecretKey(key) {
		if (Buffer.isBuffer(key)) return;
		if (typeof key === "string") return key;
		if (!supportsKeyObjects) throw typeError(MSG_INVALID_SECRET);
		if (typeof key !== "object") throw typeError(MSG_INVALID_SECRET);
		if (key.type !== "secret") throw typeError(MSG_INVALID_SECRET);
		if (typeof key.export !== "function") throw typeError(MSG_INVALID_SECRET);
	}
	function fromBase64(base64) {
		return base64.replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
	}
	function toBase64(base64url) {
		base64url = base64url.toString();
		var padding = 4 - base64url.length % 4;
		if (padding !== 4) for (var i = 0; i < padding; ++i) base64url += "=";
		return base64url.replace(/\-/g, "+").replace(/_/g, "/");
	}
	function typeError(template) {
		var args = [].slice.call(arguments, 1);
		var errMsg = util.format.bind(util, template).apply(null, args);
		return new TypeError(errMsg);
	}
	function bufferOrString(obj) {
		return Buffer.isBuffer(obj) || typeof obj === "string";
	}
	function normalizeInput(thing) {
		if (!bufferOrString(thing)) thing = JSON.stringify(thing);
		return thing;
	}
	function createHmacSigner(bits) {
		return function sign(thing, secret) {
			checkIsSecretKey(secret);
			thing = normalizeInput(thing);
			var hmac = crypto.createHmac("sha" + bits, secret);
			return fromBase64((hmac.update(thing), hmac.digest("base64")));
		};
	}
	var bufferEqual;
	var timingSafeEqual = "timingSafeEqual" in crypto ? function timingSafeEqual(a, b) {
		if (a.byteLength !== b.byteLength) return false;
		return crypto.timingSafeEqual(a, b);
	} : function timingSafeEqual(a, b) {
		if (!bufferEqual) bufferEqual = require_buffer_equal_constant_time();
		return bufferEqual(a, b);
	};
	function createHmacVerifier(bits) {
		return function verify(thing, signature, secret) {
			var computedSig = createHmacSigner(bits)(thing, secret);
			return timingSafeEqual(Buffer.from(signature), Buffer.from(computedSig));
		};
	}
	function createKeySigner(bits) {
		return function sign(thing, privateKey) {
			checkIsPrivateKey(privateKey);
			thing = normalizeInput(thing);
			var signer = crypto.createSign("RSA-SHA" + bits);
			return fromBase64((signer.update(thing), signer.sign(privateKey, "base64")));
		};
	}
	function createKeyVerifier(bits) {
		return function verify(thing, signature, publicKey) {
			checkIsPublicKey(publicKey);
			thing = normalizeInput(thing);
			signature = toBase64(signature);
			var verifier = crypto.createVerify("RSA-SHA" + bits);
			verifier.update(thing);
			return verifier.verify(publicKey, signature, "base64");
		};
	}
	function isKeyOptions(key) {
		return typeof key === "object" && key !== null && "key" in key;
	}
	function createPSSKeySigner(bits) {
		return function sign(thing, privateKey) {
			checkIsPrivateKey(privateKey);
			thing = normalizeInput(thing);
			var options = isKeyOptions(privateKey) ? Object.assign({}, privateKey) : { key: privateKey };
			options.padding = crypto.constants.RSA_PKCS1_PSS_PADDING;
			options.saltLength = crypto.constants.RSA_PSS_SALTLEN_DIGEST;
			var sig;
			if (supportsOneShotSign) sig = crypto.sign("sha" + bits, Buffer.from(thing), options).toString("base64");
			else {
				var signer = crypto.createSign("RSA-SHA" + bits);
				sig = (signer.update(thing), signer.sign(options, "base64"));
			}
			return fromBase64(sig);
		};
	}
	function createPSSKeyVerifier(bits) {
		return function verify(thing, signature, publicKey) {
			checkIsPublicKey(publicKey);
			thing = normalizeInput(thing);
			signature = toBase64(signature);
			var verifier = crypto.createVerify("RSA-SHA" + bits);
			verifier.update(thing);
			return verifier.verify({
				key: publicKey,
				padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
				saltLength: crypto.constants.RSA_PSS_SALTLEN_DIGEST
			}, signature, "base64");
		};
	}
	function createECDSASigner(bits) {
		var inner = createKeySigner(bits);
		return function sign() {
			var signature = inner.apply(null, arguments);
			signature = formatEcdsa.derToJose(signature, "ES" + bits);
			return signature;
		};
	}
	function createECDSAVerifer(bits) {
		var inner = createKeyVerifier(bits);
		return function verify(thing, signature, publicKey) {
			signature = formatEcdsa.joseToDer(signature, "ES" + bits).toString("base64");
			return inner(thing, signature, publicKey);
		};
	}
	function createNoneSigner() {
		return function sign() {
			return "";
		};
	}
	function createNoneVerifier() {
		return function verify(thing, signature) {
			return signature === "";
		};
	}
	module.exports = function jwa(algorithm) {
		var signerFactories = {
			hs: createHmacSigner,
			rs: createKeySigner,
			ps: createPSSKeySigner,
			es: createECDSASigner,
			none: createNoneSigner
		};
		var verifierFactories = {
			hs: createHmacVerifier,
			rs: createKeyVerifier,
			ps: createPSSKeyVerifier,
			es: createECDSAVerifer,
			none: createNoneVerifier
		};
		var match = algorithm.match(/^(RS|PS|ES|HS)(256|384|512)$|^(none)$/);
		if (!match) throw typeError(MSG_INVALID_ALGORITHM, algorithm);
		var algo = (match[1] || match[3]).toLowerCase();
		var bits = match[2];
		return {
			sign: signerFactories[algo](bits),
			verify: verifierFactories[algo](bits)
		};
	};
}));
// ../painel/node_modules/jws/lib/tostring.js
var require_tostring = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Buffer = __require("buffer").Buffer;
	module.exports = function toString(obj) {
		if (typeof obj === "string") return obj;
		if (typeof obj === "number" || Buffer.isBuffer(obj)) return obj.toString();
		return JSON.stringify(obj);
	};
}));
// ../painel/node_modules/jws/lib/sign-stream.js
var require_sign_stream = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Buffer = require_safe_buffer().Buffer;
	var DataStream = require_data_stream();
	var jwa = require_jwa();
	var Stream = __require("stream");
	var toString = require_tostring();
	var util = __require("util");
	function base64url(string, encoding) {
		return Buffer.from(string, encoding).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
	}
	function jwsSecuredInput(header, payload, encoding) {
		encoding = encoding || "utf8";
		var encodedHeader = base64url(toString(header), "binary");
		var encodedPayload = base64url(toString(payload), encoding);
		return util.format("%s.%s", encodedHeader, encodedPayload);
	}
	function jwsSign(opts) {
		var header = opts.header;
		var payload = opts.payload;
		var secretOrKey = opts.secret || opts.privateKey;
		var encoding = opts.encoding;
		var algo = jwa(header.alg);
		var securedInput = jwsSecuredInput(header, payload, encoding);
		var signature = algo.sign(securedInput, secretOrKey);
		return util.format("%s.%s", securedInput, signature);
	}
	function SignStream(opts) {
		var secret = opts.secret;
		secret = secret == null ? opts.privateKey : secret;
		secret = secret == null ? opts.key : secret;
		if (/^hs/i.test(opts.header.alg) === true && secret == null) throw new TypeError("secret must be a string or buffer or a KeyObject");
		var secretStream = new DataStream(secret);
		this.readable = true;
		this.header = opts.header;
		this.encoding = opts.encoding;
		this.secret = this.privateKey = this.key = secretStream;
		this.payload = new DataStream(opts.payload);
		this.secret.once("close", function() {
			if (!this.payload.writable && this.readable) this.sign();
		}.bind(this));
		this.payload.once("close", function() {
			if (!this.secret.writable && this.readable) this.sign();
		}.bind(this));
	}
	util.inherits(SignStream, Stream);
	SignStream.prototype.sign = function sign() {
		try {
			var signature = jwsSign({
				header: this.header,
				payload: this.payload.buffer,
				secret: this.secret.buffer,
				encoding: this.encoding
			});
			this.emit("done", signature);
			this.emit("data", signature);
			this.emit("end");
			this.readable = false;
			return signature;
		} catch (e) {
			this.readable = false;
			this.emit("error", e);
			this.emit("close");
		}
	};
	SignStream.sign = jwsSign;
	module.exports = SignStream;
}));
// ../painel/node_modules/jws/lib/verify-stream.js
var require_verify_stream = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Buffer = require_safe_buffer().Buffer;
	var DataStream = require_data_stream();
	var jwa = require_jwa();
	var Stream = __require("stream");
	var toString = require_tostring();
	var util = __require("util");
	var JWS_REGEX = /^[a-zA-Z0-9\-_]+?\.[a-zA-Z0-9\-_]+?\.([a-zA-Z0-9\-_]+)?$/;
	function isObject(thing) {
		return Object.prototype.toString.call(thing) === "[object Object]";
	}
	function safeJsonParse(thing) {
		if (isObject(thing)) return thing;
		try {
			return JSON.parse(thing);
		} catch (e) {
			return;
		}
	}
	function headerFromJWS(jwsSig) {
		var encodedHeader = jwsSig.split(".", 1)[0];
		return safeJsonParse(Buffer.from(encodedHeader, "base64").toString("binary"));
	}
	function securedInputFromJWS(jwsSig) {
		return jwsSig.split(".", 2).join(".");
	}
	function signatureFromJWS(jwsSig) {
		return jwsSig.split(".")[2];
	}
	function payloadFromJWS(jwsSig, encoding) {
		encoding = encoding || "utf8";
		var payload = jwsSig.split(".")[1];
		return Buffer.from(payload, "base64").toString(encoding);
	}
	function isValidJws(string) {
		return JWS_REGEX.test(string) && !!headerFromJWS(string);
	}
	function jwsVerify(jwsSig, algorithm, secretOrKey) {
		if (!algorithm) {
			var err = /* @__PURE__ */ new Error("Missing algorithm parameter for jws.verify");
			err.code = "MISSING_ALGORITHM";
			throw err;
		}
		jwsSig = toString(jwsSig);
		var signature = signatureFromJWS(jwsSig);
		var securedInput = securedInputFromJWS(jwsSig);
		return jwa(algorithm).verify(securedInput, signature, secretOrKey);
	}
	function jwsDecode(jwsSig, opts) {
		opts = opts || {};
		jwsSig = toString(jwsSig);
		if (!isValidJws(jwsSig)) return null;
		var header = headerFromJWS(jwsSig);
		if (!header) return null;
		var payload = payloadFromJWS(jwsSig);
		if (header.typ === "JWT" || opts.json) payload = JSON.parse(payload, opts.encoding);
		return {
			header,
			payload,
			signature: signatureFromJWS(jwsSig)
		};
	}
	function VerifyStream(opts) {
		opts = opts || {};
		var secretOrKey = opts.secret;
		secretOrKey = secretOrKey == null ? opts.publicKey : secretOrKey;
		secretOrKey = secretOrKey == null ? opts.key : secretOrKey;
		if (/^hs/i.test(opts.algorithm) === true && secretOrKey == null) throw new TypeError("secret must be a string or buffer or a KeyObject");
		var secretStream = new DataStream(secretOrKey);
		this.readable = true;
		this.algorithm = opts.algorithm;
		this.encoding = opts.encoding;
		this.secret = this.publicKey = this.key = secretStream;
		this.signature = new DataStream(opts.signature);
		this.secret.once("close", function() {
			if (!this.signature.writable && this.readable) this.verify();
		}.bind(this));
		this.signature.once("close", function() {
			if (!this.secret.writable && this.readable) this.verify();
		}.bind(this));
	}
	util.inherits(VerifyStream, Stream);
	VerifyStream.prototype.verify = function verify() {
		try {
			var valid = jwsVerify(this.signature.buffer, this.algorithm, this.key.buffer);
			var obj = jwsDecode(this.signature.buffer, this.encoding);
			this.emit("done", valid, obj);
			this.emit("data", valid);
			this.emit("end");
			this.readable = false;
			return valid;
		} catch (e) {
			this.readable = false;
			this.emit("error", e);
			this.emit("close");
		}
	};
	VerifyStream.decode = jwsDecode;
	VerifyStream.isValid = isValidJws;
	VerifyStream.verify = jwsVerify;
	module.exports = VerifyStream;
}));
// ../painel/node_modules/jws/index.js
var require_jws = /* @__PURE__ */ __commonJSMin(((exports) => {
	var SignStream = require_sign_stream();
	var VerifyStream = require_verify_stream();
	exports.sign = SignStream.sign;
	exports.verify = VerifyStream.verify;
	exports.decode = VerifyStream.decode;
	exports.isValid = VerifyStream.isValid;
}));
// ../painel/node_modules/web-push/src/web-push-constants.js
var import_asn1 = /* @__PURE__ */ __toESM(require_asn1(), 1);
var import_jws = /* @__PURE__ */ __toESM(require_jws(), 1);
const supportedContentEncodings = {
	AES_GCM: "aesgcm",
	AES_128_GCM: "aes128gcm"
};
const supportedUrgency = {
	VERY_LOW: "very-low",
	LOW: "low",
	NORMAL: "normal",
	HIGH: "high"
};
// ../painel/node_modules/web-push/src/urlsafe-base64-helper.js
/**
* @param {string} base64
* @returns {boolean}
*/
function validate(base64) {
	return /^[A-Za-z0-9\-_]+$/.test(base64);
}
// ../painel/node_modules/web-push/src/vapid-helper.js
/**
* DEFAULT_EXPIRATION is set to seconds in 12 hours
*/
const DEFAULT_EXPIRATION_SECONDS = 43200;
const MAX_EXPIRATION_SECONDS = 86400;
const ECPrivateKeyASN = import_asn1.default.define("ECPrivateKey", function() {
	this.seq().obj(this.key("version").int(), this.key("privateKey").octstr(), this.key("parameters").explicit(0).objid().optional(), this.key("publicKey").explicit(1).bitstr().optional());
});
function toPEM(key) {
	return ECPrivateKeyASN.encode({
		version: 1,
		privateKey: key,
		parameters: [
			1,
			2,
			840,
			10045,
			3,
			1,
			7
		]
	}, "pem", { label: "EC PRIVATE KEY" });
}
function generateVAPIDKeys() {
	const curve = crypto.createECDH("prime256v1");
	curve.generateKeys();
	let publicKeyBuffer = curve.getPublicKey();
	let privateKeyBuffer = curve.getPrivateKey();
	if (privateKeyBuffer.length < 32) {
		const padding = Buffer.alloc(32 - privateKeyBuffer.length);
		padding.fill(0);
		privateKeyBuffer = Buffer.concat([padding, privateKeyBuffer]);
	}
	if (publicKeyBuffer.length < 65) {
		const padding = Buffer.alloc(65 - publicKeyBuffer.length);
		padding.fill(0);
		publicKeyBuffer = Buffer.concat([padding, publicKeyBuffer]);
	}
	return {
		publicKey: publicKeyBuffer.toString("base64url"),
		privateKey: privateKeyBuffer.toString("base64url")
	};
}
function validateSubject(subject) {
	if (!subject) throw new Error("No subject set in vapidDetails.subject.");
	if (typeof subject !== "string" || subject.length === 0) throw new Error("The subject value must be a string containing an https: URL or mailto: address. " + subject);
	let subjectParseResult;
	try {
		subjectParseResult = new URL$2(subject);
	} catch (err) {
		throw new Error("Vapid subject is not a valid URL. " + subject, { cause: err });
	}
	if (!["https:", "mailto:"].includes(subjectParseResult.protocol)) throw new Error("Vapid subject is not an https: or mailto: URL. " + subject);
	if (subjectParseResult.hostname === "localhost") console.warn("Vapid subject points to a localhost web URI, which is unsupported by Apple's push notification server and will result in a BadJwtToken error when sending notifications.");
}
function validatePublicKey(publicKey) {
	if (!publicKey) throw new Error("No key set vapidDetails.publicKey");
	if (typeof publicKey !== "string") throw new Error("Vapid public key is must be a URL safe Base 64 encoded string.");
	if (!validate(publicKey)) throw new Error("Vapid public key must be a URL safe Base 64 (without \"=\")");
	publicKey = Buffer.from(publicKey, "base64url");
	if (publicKey.length !== 65) throw new Error("Vapid public key should be 65 bytes long when decoded.");
}
function validatePrivateKey(privateKey) {
	if (!privateKey) throw new Error("No key set in vapidDetails.privateKey");
	if (typeof privateKey !== "string") throw new Error("Vapid private key must be a URL safe Base 64 encoded string.");
	if (!validate(privateKey)) throw new Error("Vapid private key must be a URL safe Base 64 (without \"=\")");
	privateKey = Buffer.from(privateKey, "base64url");
	if (privateKey.length !== 32) throw new Error("Vapid private key should be 32 bytes long when decoded.");
}
/**
* Given the number of seconds calculates
* the expiration in the future by adding the passed `numSeconds`
* with the current seconds from Unix Epoch
*
* @param {Number} numSeconds Number of seconds to be added
* @return {Number} Future expiration in seconds
*/
function getFutureExpirationTimestamp(numSeconds) {
	const futureExp = /* @__PURE__ */ new Date();
	futureExp.setSeconds(futureExp.getSeconds() + numSeconds);
	return Math.floor(futureExp.getTime() / 1e3);
}
/**
* Validates the Expiration Header based on the VAPID Spec
* Throws error of type `Error` if the expiration is not validated
*
* @param {Number} expiration Expiration seconds from Epoch to be validated
*/
function validateExpiration(expiration) {
	if (!Number.isInteger(expiration)) throw new Error("`expiration` value must be a number");
	if (expiration < 0) throw new Error("`expiration` must be a positive integer");
	if (expiration >= getFutureExpirationTimestamp(MAX_EXPIRATION_SECONDS)) throw new Error("`expiration` value is greater than maximum of 24 hours");
}
/**
* This method takes the required VAPID parameters and returns the required
* header to be added to a Web Push Protocol Request.
* @param  {string} audience        This must be the origin of the push service.
* @param  {string} subject         This should be a URL or a 'mailto:' email
* address.
* @param  {string} publicKey       The VAPID public key.
* @param  {string} privateKey      The VAPID private key.
* @param  {string} contentEncoding The contentEncoding type.
* @param  {integer} [expiration]   The expiration of the VAPID JWT.
* @return {Object}                 Returns an Object with the Authorization and
* 'Crypto-Key' values to be used as headers.
*/
function getVapidHeaders(audience, subject, publicKey, privateKey, contentEncoding, expiration) {
	if (!audience) throw new Error("No audience could be generated for VAPID.");
	if (typeof audience !== "string" || audience.length === 0) throw new Error("The audience value must be a string containing the origin of a push service. " + audience);
	try {
		new URL$2(audience);
	} catch (err) {
		throw new Error("VAPID audience is not a url. " + audience, { cause: err });
	}
	validateSubject(subject);
	validatePublicKey(publicKey);
	validatePrivateKey(privateKey);
	privateKey = Buffer.from(privateKey, "base64url");
	if (expiration) validateExpiration(expiration);
	else expiration = getFutureExpirationTimestamp(DEFAULT_EXPIRATION_SECONDS);
	const header = {
		typ: "JWT",
		alg: "ES256"
	};
	const jwtPayload = {
		aud: audience,
		exp: expiration,
		sub: subject
	};
	const jwt = import_jws.sign({
		header,
		payload: jwtPayload,
		privateKey: toPEM(privateKey)
	});
	if (contentEncoding === supportedContentEncodings.AES_128_GCM) return { Authorization: "vapid t=" + jwt + ", k=" + publicKey };
	if (contentEncoding === supportedContentEncodings.AES_GCM) return {
		Authorization: "WebPush " + jwt,
		"Crypto-Key": "p256ecdsa=" + publicKey
	};
	throw new Error("Unsupported encoding type specified.");
}
// ../painel/node_modules/web-push/src/encryption-helper.js
var import_ece = /* @__PURE__ */ __toESM((/* @__PURE__ */ __commonJSMin(((exports, module) => {
	var crypto = __require("crypto");
	var AES_GCM = "aes-128-gcm";
	var PAD_SIZE = {
		"aes128gcm": 1,
		"aesgcm": 2
	};
	var TAG_LENGTH = 16;
	var KEY_LENGTH = 16;
	var NONCE_LENGTH = 12;
	var SHA_256_LENGTH = 32;
	var MODE_ENCRYPT = "encrypt";
	var MODE_DECRYPT = "decrypt";
	var keylog;
	if (process.env.ECE_KEYLOG === "1") keylog = function(m, k) {
		console.warn(m + " [" + k.length + "]: " + k.toString("base64url"));
		return k;
	};
	else keylog = function(m, k) {
		return k;
	};
	function decode(b) {
		if (typeof b === "string") return Buffer.from(b, "base64url");
		return b;
	}
	function HMAC_hash(key, input) {
		var hmac = crypto.createHmac("sha256", key);
		hmac.update(input);
		return hmac.digest();
	}
	function HKDF_extract(salt, ikm) {
		keylog("salt", salt);
		keylog("ikm", ikm);
		return keylog("extract", HMAC_hash(salt, ikm));
	}
	function HKDF_expand(prk, info, l) {
		keylog("prk", prk);
		keylog("info", info);
		var output = Buffer.alloc(0);
		var T = Buffer.alloc(0);
		info = Buffer.from(info, "ascii");
		var counter = 0;
		var cbuf = Buffer.alloc(1);
		while (output.length < l) {
			cbuf.writeUIntBE(++counter, 0, 1);
			T = HMAC_hash(prk, Buffer.concat([
				T,
				info,
				cbuf
			]));
			output = Buffer.concat([output, T]);
		}
		return keylog("expand", output.slice(0, l));
	}
	function HKDF(salt, ikm, info, len) {
		return HKDF_expand(HKDF_extract(salt, ikm), info, len);
	}
	function info(base, context) {
		var result = Buffer.concat([Buffer.from("Content-Encoding: " + base + "\0", "ascii"), context]);
		keylog("info " + base, result);
		return result;
	}
	function lengthPrefix(buffer) {
		var b = Buffer.concat([Buffer.alloc(2), buffer]);
		b.writeUIntBE(buffer.length, 0, 2);
		return b;
	}
	function extractDH(header, mode) {
		var key = header.privateKey;
		var senderPubKey, receiverPubKey;
		if (mode === MODE_ENCRYPT) {
			senderPubKey = key.getPublicKey();
			receiverPubKey = header.dh;
		} else if (mode === MODE_DECRYPT) {
			senderPubKey = header.dh;
			receiverPubKey = key.getPublicKey();
		} else throw new Error("Unknown mode only " + MODE_ENCRYPT + " and " + MODE_DECRYPT + " supported");
		return {
			secret: key.computeSecret(header.dh),
			context: Buffer.concat([
				Buffer.from(header.keylabel, "ascii"),
				Buffer.from([0]),
				lengthPrefix(receiverPubKey),
				lengthPrefix(senderPubKey)
			])
		};
	}
	function extractSecretAndContext(header, mode) {
		var result = {
			secret: null,
			context: Buffer.alloc(0)
		};
		if (header.key) {
			result.secret = header.key;
			if (result.secret.length !== KEY_LENGTH) throw new Error("An explicit key must be " + KEY_LENGTH + " bytes");
		} else if (header.dh) result = extractDH(header, mode);
		else if (typeof header.keyid !== void 0) result.secret = header.keymap[header.keyid];
		if (!result.secret) throw new Error("Unable to determine key");
		keylog("secret", result.secret);
		keylog("context", result.context);
		if (header.authSecret) {
			result.secret = HKDF(header.authSecret, result.secret, info("auth", Buffer.alloc(0)), SHA_256_LENGTH);
			keylog("authsecret", result.secret);
		}
		return result;
	}
	function webpushSecret(header, mode) {
		if (!header.authSecret) throw new Error("No authentication secret for webpush");
		keylog("authsecret", header.authSecret);
		var remotePubKey, senderPubKey, receiverPubKey;
		if (mode === MODE_ENCRYPT) {
			senderPubKey = header.privateKey.getPublicKey();
			remotePubKey = receiverPubKey = header.dh;
		} else if (mode === MODE_DECRYPT) {
			remotePubKey = senderPubKey = header.keyid;
			receiverPubKey = header.privateKey.getPublicKey();
		} else throw new Error("Unknown mode only " + MODE_ENCRYPT + " and " + MODE_DECRYPT + " supported");
		keylog("remote pubkey", remotePubKey);
		keylog("sender pubkey", senderPubKey);
		keylog("receiver pubkey", receiverPubKey);
		return keylog("secret dh", HKDF(header.authSecret, header.privateKey.computeSecret(remotePubKey), Buffer.concat([
			Buffer.from("WebPush: info\0"),
			receiverPubKey,
			senderPubKey
		]), SHA_256_LENGTH));
	}
	function extractSecret(header, mode, keyLookupCallback) {
		if (keyLookupCallback) {
			if (!isFunction(keyLookupCallback)) throw new Error("Callback is not a function");
		}
		if (header.key) {
			if (header.key.length !== KEY_LENGTH) throw new Error("An explicit key must be " + KEY_LENGTH + " bytes");
			return keylog("secret key", header.key);
		}
		if (!header.privateKey) {
			if (!keyLookupCallback) var key = header.keymap && header.keymap[header.keyid];
			else var key = keyLookupCallback(header.keyid);
			if (!key) throw new Error("No saved key (keyid: \"" + header.keyid + "\")");
			return key;
		}
		return webpushSecret(header, mode);
	}
	function deriveKeyAndNonce(header, mode, lookupKeyCallback) {
		if (!header.salt) throw new Error("must include a salt parameter for " + header.version);
		var keyInfo;
		var nonceInfo;
		var secret;
		if (header.version === "aesgcm") {
			var s = extractSecretAndContext(header, mode, lookupKeyCallback);
			keyInfo = info("aesgcm", s.context);
			nonceInfo = info("nonce", s.context);
			secret = s.secret;
		} else if (header.version === "aes128gcm") {
			keyInfo = Buffer.from("Content-Encoding: aes128gcm\0");
			nonceInfo = Buffer.from("Content-Encoding: nonce\0");
			secret = extractSecret(header, mode, lookupKeyCallback);
		} else throw new Error("Unable to set context for mode " + header.version);
		var prk = HKDF_extract(header.salt, secret);
		var result = {
			key: HKDF_expand(prk, keyInfo, KEY_LENGTH),
			nonce: HKDF_expand(prk, nonceInfo, NONCE_LENGTH)
		};
		keylog("key", result.key);
		keylog("nonce base", result.nonce);
		return result;
	}
	function parseParams(params) {
		var header = {};
		header.version = params.version || "aes128gcm";
		header.rs = parseInt(params.rs, 10);
		if (isNaN(header.rs)) header.rs = 4096;
		var overhead = PAD_SIZE[header.version];
		if (header.version === "aes128gcm") overhead += TAG_LENGTH;
		if (header.rs <= overhead) throw new Error("The rs parameter has to be greater than " + overhead);
		if (params.salt) {
			header.salt = decode(params.salt);
			if (header.salt.length !== KEY_LENGTH) throw new Error("The salt parameter must be " + KEY_LENGTH + " bytes");
		}
		header.keyid = params.keyid;
		if (params.key) header.key = decode(params.key);
		else {
			header.privateKey = params.privateKey;
			if (!header.privateKey) header.keymap = params.keymap;
			if (header.version !== "aes128gcm") header.keylabel = params.keylabel || "P-256";
			if (params.dh) header.dh = decode(params.dh);
		}
		if (params.authSecret) header.authSecret = decode(params.authSecret);
		return header;
	}
	function generateNonce(base, counter) {
		var nonce = Buffer.from(base);
		var m = nonce.readUIntBE(nonce.length - 6, 6);
		var x = ((m ^ counter) & 0xffffff) + ((m / 16777216 ^ counter / 16777216) & 0xffffff) * 16777216;
		nonce.writeUIntBE(x, nonce.length - 6, 6);
		keylog("nonce" + counter, nonce);
		return nonce;
	}
	function readHeader(buffer, header) {
		var idsz = buffer.readUIntBE(20, 1);
		header.salt = buffer.slice(0, KEY_LENGTH);
		header.rs = buffer.readUIntBE(KEY_LENGTH, 4);
		header.keyid = buffer.slice(21, 21 + idsz);
		return 21 + idsz;
	}
	function unpadLegacy(data, version) {
		var padSize = PAD_SIZE[version];
		var pad = data.readUIntBE(0, padSize);
		if (pad + padSize > data.length) throw new Error("padding exceeds block size");
		keylog("padding", data.slice(0, padSize + pad));
		var padCheck = Buffer.alloc(pad);
		padCheck.fill(0);
		if (padCheck.compare(data.slice(padSize, padSize + pad)) !== 0) throw new Error("invalid padding");
		return data.slice(padSize + pad);
	}
	function unpad(data, last) {
		var i = data.length - 1;
		while (i >= 0) {
			if (data[i]) {
				if (last) {
					if (data[i] !== 2) throw new Error("last record needs to start padding with a 2");
				} else if (data[i] !== 1) throw new Error("last record needs to start padding with a 2");
				return data.slice(0, i);
			}
			--i;
		}
		throw new Error("all zero plaintext");
	}
	function decryptRecord(key, counter, buffer, header, last) {
		keylog("decrypt", buffer);
		var nonce = generateNonce(key.nonce, counter);
		var gcm = crypto.createDecipheriv(AES_GCM, key.key, nonce);
		gcm.setAuthTag(buffer.slice(buffer.length - TAG_LENGTH));
		var data = gcm.update(buffer.slice(0, buffer.length - TAG_LENGTH));
		data = Buffer.concat([data, gcm.final()]);
		keylog("decrypted", data);
		if (header.version !== "aes128gcm") return unpadLegacy(data, header.version);
		return unpad(data, last);
	}
	/**
	* Decrypt some bytes.  This uses the parameters to determine the key and block
	* size, which are described in the draft.  Binary values are base64url encoded.
	*
	* |params.version| contains the version of encoding to use: aes128gcm is the latest,
	* but aesgcm is also accepted (though the latter might
	* disappear in a future release).  If omitted, assume aes128gcm.
	*
	* If |params.key| is specified, that value is used as the key.
	*
	* If the version is aes128gcm, the keyid is extracted from the header and used
	* as the ECDH public key of the sender.  For version aesgcm ,
	* |params.dh| needs to be provided with the public key of the sender.
	*
	* The |params.privateKey| includes the private key of the receiver.
	*/
	function decrypt(buffer, params, keyLookupCallback) {
		var header = parseParams(params);
		if (header.version === "aes128gcm") {
			var headerLength = readHeader(buffer, header);
			buffer = buffer.slice(headerLength);
		}
		var key = deriveKeyAndNonce(header, MODE_DECRYPT, keyLookupCallback);
		var start = 0;
		var result = Buffer.alloc(0);
		var chunkSize = header.rs;
		if (header.version !== "aes128gcm") chunkSize += TAG_LENGTH;
		for (var i = 0; start < buffer.length; ++i) {
			var end = start + chunkSize;
			if (header.version !== "aes128gcm" && end === buffer.length) throw new Error("Truncated payload");
			end = Math.min(end, buffer.length);
			if (end - start <= TAG_LENGTH) throw new Error("Invalid block: too small at " + i);
			var block = decryptRecord(key, i, buffer.slice(start, end), header, end >= buffer.length);
			result = Buffer.concat([result, block]);
			start = end;
		}
		return result;
	}
	function encryptRecord(key, counter, buffer, pad, header, last) {
		keylog("encrypt", buffer);
		pad = pad || 0;
		var nonce = generateNonce(key.nonce, counter);
		var gcm = crypto.createCipheriv(AES_GCM, key.key, nonce);
		var ciphertext = [];
		var padSize = PAD_SIZE[header.version];
		var padding = Buffer.alloc(pad + padSize);
		padding.fill(0);
		if (header.version !== "aes128gcm") {
			padding.writeUIntBE(pad, 0, padSize);
			keylog("padding", padding);
			ciphertext.push(gcm.update(padding));
			ciphertext.push(gcm.update(buffer));
			if (!last && padding.length + buffer.length < header.rs) throw new Error("Unable to pad to record size");
		} else {
			ciphertext.push(gcm.update(buffer));
			padding.writeUIntBE(last ? 2 : 1, 0, 1);
			keylog("padding", padding);
			ciphertext.push(gcm.update(padding));
		}
		gcm.final();
		var tag = gcm.getAuthTag();
		if (tag.length !== TAG_LENGTH) throw new Error("invalid tag generated");
		ciphertext.push(tag);
		return keylog("encrypted", Buffer.concat(ciphertext));
	}
	function writeHeader(header) {
		var ints = Buffer.alloc(5);
		var keyid = Buffer.from(header.keyid || []);
		if (keyid.length > 255) throw new Error("keyid is too large");
		ints.writeUIntBE(header.rs, 0, 4);
		ints.writeUIntBE(keyid.length, 4, 1);
		return Buffer.concat([
			header.salt,
			ints,
			keyid
		]);
	}
	/**
	* Encrypt some bytes.  This uses the parameters to determine the key and block
	* size, which are described in the draft.
	*
	* |params.version| contains the version of encoding to use: aes128gcm is the latest,
	* but aesgcm is also accepted (though the latter two might
	* disappear in a future release).  If omitted, assume aes128gcm.
	*
	* If |params.key| is specified, that value is used as the key.
	*
	* For Diffie-Hellman (WebPush), |params.dh| includes the public key of the
	* receiver.  |params.privateKey| is used to establish a shared secret.  Key
	* pairs can be created using |crypto.createECDH()|.
	*/
	function encrypt(buffer, params, keyLookupCallback) {
		if (!Buffer.isBuffer(buffer)) throw new Error("buffer argument must be a Buffer");
		var header = parseParams(params);
		if (!header.salt) header.salt = crypto.randomBytes(KEY_LENGTH);
		var result;
		if (header.version === "aes128gcm") {
			if (header.privateKey && !header.keyid) header.keyid = header.privateKey.getPublicKey();
			result = writeHeader(header);
		} else result = Buffer.alloc(0);
		var key = deriveKeyAndNonce(header, MODE_ENCRYPT, keyLookupCallback);
		var start = 0;
		var padSize = PAD_SIZE[header.version];
		var overhead = padSize;
		if (header.version === "aes128gcm") overhead += TAG_LENGTH;
		var pad = isNaN(parseInt(params.pad, 10)) ? 0 : parseInt(params.pad, 10);
		var counter = 0;
		var last = false;
		while (!last) {
			var recordPad = Math.min(header.rs - overhead - 1, pad);
			if (header.version !== "aes128gcm") recordPad = Math.min((1 << padSize * 8) - 1, recordPad);
			if (pad > 0 && recordPad === 0) ++recordPad;
			pad -= recordPad;
			var end = start + header.rs - overhead - recordPad;
			if (header.version !== "aes128gcm") last = end > buffer.length;
			else last = end >= buffer.length;
			last = last && pad <= 0;
			var block = encryptRecord(key, counter, buffer.slice(start, end), recordPad, header, last);
			result = Buffer.concat([result, block]);
			start = end;
			++counter;
		}
		return result;
	}
	function isFunction(object) {
		return typeof object === "function";
	}
	module.exports = {
		decrypt,
		encrypt
	};
})))(), 1);
function encrypt(userPublicKey, userAuth, payload, contentEncoding) {
	if (!userPublicKey) throw new Error("No user public key provided for encryption.");
	if (typeof userPublicKey !== "string") throw new Error("The subscription p256dh value must be a string.");
	if (Buffer.from(userPublicKey, "base64url").length !== 65) throw new Error("The subscription p256dh value should be 65 bytes long.");
	if (!userAuth) throw new Error("No user auth provided for encryption.");
	if (typeof userAuth !== "string") throw new Error("The subscription auth key must be a string.");
	if (Buffer.from(userAuth, "base64url").length < 16) throw new Error("The subscription auth key should be at least 16 bytes long");
	if (typeof payload !== "string" && !Buffer.isBuffer(payload)) throw new Error("Payload must be either a string or a Node Buffer.");
	if (typeof payload === "string" || payload instanceof String) payload = Buffer.from(payload);
	const localCurve = crypto.createECDH("prime256v1");
	const localPublicKey = localCurve.generateKeys();
	const salt = crypto.randomBytes(16).toString("base64url");
	return {
		localPublicKey,
		salt,
		cipherText: import_ece.default.encrypt(payload, {
			version: contentEncoding,
			dh: userPublicKey,
			privateKey: localCurve,
			salt,
			authSecret: userAuth
		})
	};
}
// ../painel/node_modules/web-push/src/web-push-lib.js
const DEFAULT_TTL = 2419200;
let gcmAPIKey = "";
let vapidDetails;
var WebPushLib = class {
	/**
	* When sending messages to a GCM endpoint you need to set the GCM API key
	* by either calling setGMAPIKey() or passing in the API key as an option
	* to sendNotification().
	* @param  {string} apiKey The API key to send with the GCM request.
	*/
	setGCMAPIKey(apiKey) {
		if (apiKey === null) {
			gcmAPIKey = null;
			return;
		}
		if (typeof apiKey === "undefined" || typeof apiKey !== "string" || apiKey.length === 0) throw new Error("The GCM API Key should be a non-empty string or null.");
		gcmAPIKey = apiKey;
	}
	/**
	* When making requests where you want to define VAPID details, call this
	* method before sendNotification() or pass in the details and options to
	* sendNotification.
	* @param  {string} subject    This must be either a URL or a 'mailto:'
	* address. For example: 'https://my-site.com/contact' or
	* 'mailto: contact@my-site.com'
	* @param  {string} publicKey  The public VAPID key, a URL safe, base64 encoded string
	* @param  {string} privateKey The private VAPID key, a URL safe, base64 encoded string.
	*/
	setVapidDetails(subject, publicKey, privateKey) {
		if (arguments.length === 1 && arguments[0] === null) {
			vapidDetails = null;
			return;
		}
		validateSubject(subject);
		validatePublicKey(publicKey);
		validatePrivateKey(privateKey);
		vapidDetails = {
			subject,
			publicKey,
			privateKey
		};
	}
	/**
	* To get the details of a request to trigger a push message, without sending
	* a push notification call this method.
	*
	* This method will throw an error if there is an issue with the input.
	* @param  {PushSubscription} subscription The PushSubscription you wish to
	* send the notification to.
	* @param  {string|Buffer} [payload]       The payload you wish to send to the
	* the user.
	* @param  {Object} [options]              Options for the GCM API key and
	* vapid keys can be passed in if they are unique for each notification you
	* wish to send.
	* @return {Object}                       This method returns an Object which
	* contains 'endpoint', 'method', 'headers' and 'payload'.
	*/
	generateRequestDetails(subscription, payload, options) {
		if (!subscription || !subscription.endpoint) throw new Error("You must pass in a subscription with at least an endpoint.");
		if (typeof subscription.endpoint !== "string" || subscription.endpoint.length === 0) throw new Error("The subscription endpoint must be a string with a valid URL.");
		if (payload) {
			if (typeof subscription !== "object" || !subscription.keys || !subscription.keys.p256dh || !subscription.keys.auth) throw new Error("To send a message with a payload, the subscription must have 'auth' and 'p256dh' keys.");
		}
		let currentGCMAPIKey = gcmAPIKey;
		let currentVapidDetails = vapidDetails;
		let timeToLive = DEFAULT_TTL;
		let extraHeaders = {};
		let contentEncoding = supportedContentEncodings.AES_128_GCM;
		let urgency = supportedUrgency.NORMAL;
		let topic;
		let proxy;
		let agent;
		let timeout;
		if (options) {
			const validOptionKeys = [
				"headers",
				"gcmAPIKey",
				"vapidDetails",
				"TTL",
				"contentEncoding",
				"urgency",
				"topic",
				"proxy",
				"agent",
				"timeout"
			];
			const optionKeys = Object.keys(options);
			for (let i = 0; i < optionKeys.length; i += 1) {
				const optionKey = optionKeys[i];
				if (!validOptionKeys.includes(optionKey)) throw new Error("'" + optionKey + "' is an invalid option. The valid options are ['" + validOptionKeys.join("', '") + "'].");
			}
			if (options.headers) {
				extraHeaders = options.headers;
				let duplicates = Object.keys(extraHeaders).filter(function(header) {
					return typeof options[header] !== "undefined";
				});
				if (duplicates.length > 0) throw new Error("Duplicated headers defined [" + duplicates.join(",") + "]. Please either define the header in thetop level options OR in the 'headers' key.");
			}
			if (options.gcmAPIKey) currentGCMAPIKey = options.gcmAPIKey;
			if (options.vapidDetails !== void 0) currentVapidDetails = options.vapidDetails;
			if (options.TTL !== void 0) {
				timeToLive = Number(options.TTL);
				if (timeToLive < 0) throw new Error("TTL should be a number and should be at least 0");
			}
			if (options.contentEncoding) {
				if (options.contentEncoding === supportedContentEncodings.AES_128_GCM || options.contentEncoding === supportedContentEncodings.AES_GCM) contentEncoding = options.contentEncoding;
				else throw new Error("Unsupported content encoding specified.");
			}
			if (options.urgency) {
				if (options.urgency === supportedUrgency.VERY_LOW || options.urgency === supportedUrgency.LOW || options.urgency === supportedUrgency.NORMAL || options.urgency === supportedUrgency.HIGH) urgency = options.urgency;
				else throw new Error("Unsupported urgency specified.");
			}
			if (options.topic) {
				if (!validate(options.topic)) throw new Error("Unsupported characters set use the URL or filename-safe Base64 characters set");
				if (options.topic.length > 32) throw new Error("use maximum of 32 characters from the URL or filename-safe Base64 characters set");
				topic = options.topic;
			}
			if (options.proxy) {
				if (typeof options.proxy === "string" || typeof options.proxy.host === "string") proxy = options.proxy;
				else console.warn("Attempt to use proxy option, but invalid type it should be a string or proxy options object.");
			}
			if (options.agent) {
				if (options.agent instanceof https.Agent) {
					if (proxy) console.warn("Agent option will be ignored because proxy option is defined.");
					agent = options.agent;
				} else console.warn("Wrong type for the agent option, it should be an instance of https.Agent.");
			}
			if (typeof options.timeout === "number") timeout = options.timeout;
		}
		if (typeof timeToLive === "undefined") timeToLive = DEFAULT_TTL;
		const requestDetails = {
			method: "POST",
			headers: { TTL: timeToLive }
		};
		Object.keys(extraHeaders).forEach(function(header) {
			requestDetails.headers[header] = extraHeaders[header];
		});
		let requestPayload = null;
		if (payload) {
			const encrypted = encrypt(subscription.keys.p256dh, subscription.keys.auth, payload, contentEncoding);
			requestDetails.headers["Content-Length"] = encrypted.cipherText.length;
			requestDetails.headers["Content-Type"] = "application/octet-stream";
			if (contentEncoding === supportedContentEncodings.AES_128_GCM) requestDetails.headers["Content-Encoding"] = supportedContentEncodings.AES_128_GCM;
			else if (contentEncoding === supportedContentEncodings.AES_GCM) {
				requestDetails.headers["Content-Encoding"] = supportedContentEncodings.AES_GCM;
				requestDetails.headers.Encryption = "salt=" + encrypted.salt;
				requestDetails.headers["Crypto-Key"] = "dh=" + encrypted.localPublicKey.toString("base64url");
			}
			requestPayload = encrypted.cipherText;
		} else requestDetails.headers["Content-Length"] = 0;
		const isGCM = subscription.endpoint.startsWith("https://android.googleapis.com/gcm/send");
		const isFCM = subscription.endpoint.startsWith("https://fcm.googleapis.com/fcm/send");
		if (isGCM) {
			if (!currentGCMAPIKey) console.warn("Attempt to send push notification to GCM endpoint, but no GCM key is defined. Please use setGCMApiKey() or add 'gcmAPIKey' as an option.");
			else requestDetails.headers.Authorization = "key=" + currentGCMAPIKey;
		} else if (currentVapidDetails) {
			const parsedUrl = new URL(subscription.endpoint);
			const vapidHeaders = getVapidHeaders(parsedUrl.protocol + "//" + parsedUrl.host, currentVapidDetails.subject, currentVapidDetails.publicKey, currentVapidDetails.privateKey, contentEncoding);
			requestDetails.headers.Authorization = vapidHeaders.Authorization;
			if (contentEncoding === supportedContentEncodings.AES_GCM) {
				if (requestDetails.headers["Crypto-Key"]) requestDetails.headers["Crypto-Key"] += ";" + vapidHeaders["Crypto-Key"];
				else requestDetails.headers["Crypto-Key"] = vapidHeaders["Crypto-Key"];
			}
		} else if (isFCM && currentGCMAPIKey) requestDetails.headers.Authorization = "key=" + currentGCMAPIKey;
		requestDetails.headers.Urgency = urgency;
		if (topic) requestDetails.headers.Topic = topic;
		requestDetails.body = requestPayload;
		requestDetails.endpoint = subscription.endpoint;
		if (proxy) requestDetails.proxy = proxy;
		if (agent) requestDetails.agent = agent;
		if (timeout) requestDetails.timeout = timeout;
		return requestDetails;
	}
	/**
	* To send a push notification call this method with a subscription, optional
	* payload and any options.
	* @param  {PushSubscription} subscription The PushSubscription you wish to
	* send the notification to.
	* @param  {string|Buffer} [payload]       The payload you wish to send to the
	* the user.
	* @param  {Object} [options]              Options for the GCM API key and
	* vapid keys can be passed in if they are unique for each notification you
	* wish to send.
	* @return {Promise}                       This method returns a Promise which
	* resolves if the sending of the notification was successful, otherwise it
	* rejects.
	*/
	sendNotification(subscription, payload, options) {
		let requestDetails;
		try {
			requestDetails = this.generateRequestDetails(subscription, payload, options);
		} catch (err) {
			return Promise.reject(err);
		}
		return new Promise(function(resolve, reject) {
			const httpsOptions = {};
			const urlParts = new URL(requestDetails.endpoint);
			httpsOptions.hostname = urlParts.hostname;
			httpsOptions.port = urlParts.port;
			httpsOptions.path = urlParts.pathname + urlParts.search;
			httpsOptions.headers = requestDetails.headers;
			httpsOptions.method = requestDetails.method;
			if (requestDetails.timeout) httpsOptions.timeout = requestDetails.timeout;
			if (requestDetails.agent) httpsOptions.agent = requestDetails.agent;
			if (requestDetails.proxy) httpsOptions.agent = new HttpsProxyAgent(requestDetails.proxy);
			const pushRequest = https.request(httpsOptions, function(pushResponse) {
				let responseText = "";
				pushResponse.on("data", function(chunk) {
					responseText += chunk;
				});
				pushResponse.on("end", function() {
					if (pushResponse.statusCode < 200 || pushResponse.statusCode > 299) reject(new WebPushError("Received unexpected response code", pushResponse.statusCode, pushResponse.headers, responseText, requestDetails.endpoint));
					else resolve({
						statusCode: pushResponse.statusCode,
						body: responseText,
						headers: pushResponse.headers
					});
				});
			});
			if (requestDetails.timeout) pushRequest.on("timeout", function() {
				pushRequest.destroy(/* @__PURE__ */ new Error("Socket timeout"));
			});
			pushRequest.on("error", function(e) {
				reject(e);
			});
			if (requestDetails.body) pushRequest.write(requestDetails.body);
			pushRequest.end();
		});
	}
};
// ../painel/node_modules/web-push/src/index.js
const webPush = new WebPushLib();
webPush.setGCMAPIKey;
webPush.setVapidDetails;
const generateRequestDetails = webPush.generateRequestDetails;
webPush.sendNotification.bind(webPush);
// fonte/servidor/push.ts
const chaveDo = (app) => process.env[app === "veio" ? "VEIO_CHAVE_SECRETA" : "BRINCAZ_CHAVE_SECRETA"]?.trim() ?? "";
async function rpc(app, funcao, corpo = {}) {
	const r = await fetch(`${app === "veio" ? VEIO_URL : BRINCAZ_URL}/rest/v1/rpc/${funcao}`, {
		method: "POST",
		headers: {
			...cabSupabase(chaveDo(app)),
			"Content-Type": "application/json"
		},
		body: JSON.stringify(corpo),
		signal: AbortSignal.timeout(8e3)
	});
	if (!r.ok) throw new FalhaDeLeitura(`O banco do ${app === "veio" ? "VEIO" : "BRINCAZ"} não aceitou o pedido (${r.status}).`);
	return r.status === 204 ? null : await r.json();
}
async function chavesDeEnvio() {
	return await rpc("veio", "painel_push_chaves") ?? rpc("veio", "painel_push_chaves", { p_novas: generateVAPIDKeys() });
}
/** 'ok' chegou ao servidor de notificações; 'sumiu' o celular desinstalou ou bloqueou; 'falhou' vale tentar depois. */
async function enviar(a, m, k) {
	try {
		const d = generateRequestDetails({
			endpoint: a.endpoint,
			keys: {
				p256dh: a.p256dh,
				auth: a.auth
			}
		}, JSON.stringify(m), {
			TTL: 86400,
			urgency: "high",
			vapidDetails: {
				subject: "https://madideal.vercel.app",
				...k
			}
		});
		const h = Object.fromEntries(Object.entries(d.headers).filter(([n]) => n.toLowerCase() !== "content-length").map(([n, v]) => [n, String(v)]));
		const r = await fetch(d.endpoint, {
			method: "POST",
			headers: h,
			body: new Uint8Array(d.body),
			signal: AbortSignal.timeout(8e3),
			redirect: "error"
		});
		if (r.ok) return "ok";
		if (r.status === 404 || r.status === 410) return "sumiu";
		console.error("notificação recusada", r.status);
	} catch (e) {
		console.error("notificação falhou", e instanceof Error ? e.name : "erro");
	}
	return "falhou";
}
// fonte/servidor/textos.ts
const NOME = {
	veio: "VEIO",
	brincaz: "BRINCAZ"
};
/** Quem não informou o nome fica com o e-mail ou "Minha empresa". */
const semNome = (n) => !n?.trim() || n.includes("@") || /^minha (empresa|loja|locadora)$/i.test(n.trim());
const quemE = (n) => semNome(n) ? "Um cliente" : n.trim();
function redigir(app, p, placar) {
	const site = NOME[app], quem = quemE(p.nome), base = {
		marca: `${app}-${p.id}`,
		app
	};
	if (p.tipo === "pagamento") return {
		...base,
		titulo: `${quem} ${p.detalhe === "vitalicio" ? "comprou o Vitalício" : "assinou o Mensal"} do ${site}`,
		texto: "Pagamento confirmado"
	};
	if (p.tipo === "avaliacao") {
		const oque = {
			elogio: "um elogio",
			sugestao: "uma sugestão",
			problema: "um problema"
		}[p.detalhe ?? ""] ?? "um recado";
		return {
			...base,
			titulo: `${quem} mandou ${oque} no ${site}`,
			texto: "Toque para ler em Avaliações"
		};
	}
	if (p.tipo === "suporte") return {
		...base,
		titulo: `${quem} pediu ajuda no ${site}`,
		texto: "Toque para responder em Suporte"
	};
	const usou = app === "veio" ? "orçamento" : "reserva";
	const conta = placar && placar.total > 0 ? `É o ${placar.total}º cadastro${placar.usaram > 0 ? `, e ${placar.usaram} já ${placar.usaram === 1 ? "fez" : "fizeram"} ${usou}` : ""}` : "Acabou de criar uma conta";
	if (!semNome(p.nome)) return {
		...base,
		titulo: `${quem} se cadastrou no ${site}`,
		texto: conta
	};
	return {
		...base,
		titulo: `Novo cadastro no ${site}`,
		texto: p.nome?.includes("@") ? `${p.nome.trim()} · ${conta.replace("É", "é")}` : `Ainda sem nome · ${conta.replace("É", "é")}`
	};
}
// fonte/servidor/avisar.ts
const reais = (c) => (c / 100).toLocaleString("pt-BR", {
	style: "currency",
	currency: "BRL"
});
/** Se a contagem falhar, o aviso sai sem ela. */
async function contar(app) {
	try {
		const [contas, usos] = await Promise.all([rpc(app, "painel_contas"), rpc(app, "painel_uso")]);
		const clientes = new Set(contas.filter((c) => !c.sua && !CONTAS_DO_DONO.includes(c.id)).map((c) => c.id));
		return {
			total: clientes.size,
			usaram: usos.filter((u) => clientes.has(u.conta) && u.itens.criados > 0).length
		};
	} catch {
		return null;
	}
}
async function GET() {
	const fim = new Response(null, {
		status: 204,
		headers: { "Cache-Control": "no-store" }
	});
	if (!chaveDo("veio") || !chaveDo("brincaz")) return fim;
	try {
		let aparelhos = await rpc("veio", "painel_aparelhos");
		const k = aparelhos.length ? await chavesDeEnvio() : null;
		/** true quando não há mais o que fazer com o aviso. */
		const mandar = async (tipo, m) => {
			const alvo = aparelhos.filter((a) => tipo === "suporte" || a.tipos.includes(tipo));
			const r = await Promise.all(alvo.map((a) => enviar(a, m, k)));
			for (const [i, x] of r.entries()) if (x === "sumiu") {
				aparelhos = aparelhos.filter((a) => a !== alvo[i]);
				await rpc("veio", "painel_aparelho_remover", { p_endpoint: alvo[i].endpoint });
			}
			return !r.includes("falhou") || r.includes("ok");
		};
		await Promise.all(["veio", "brincaz"].map(async (app) => {
			const pendentes = await rpc(app, "painel_avisos_pegar"), feitos = [];
			const placar = pendentes.some((p) => p.tipo === "cadastro" && !p.sua) ? await contar(app) : null;
			for (const p of pendentes) if (p.tipo !== "suporte" && (p.sua || CONTAS_DO_DONO.includes(p.conta)) || await mandar(p.tipo, redigir(app, p, placar))) feitos.push(p.id);
			if (feitos.length) await rpc(app, "painel_avisos_feito", { p_ids: feitos });
		}));
		const stripe = process.env.STRIPE_CHAVE_LEITURA?.trim() ?? "";
		if (stripe.startsWith("rk_live_") && aparelhos.some((a) => a.tipos.includes("atraso")) && await rpc("veio", "painel_atraso_vez")) {
			const { clientes } = await coletar({
				veio: chaveDo("veio"),
				brincaz: chaveDo("brincaz"),
				stripe
			});
			const atrasados = new Map(clientes.filter((c) => c.situacao === "atrasado" && !c.sua).map((c) => [`${c.app}:${c.id}:${c.venceuEm ?? ""}`, c]));
			for (const chave of atrasados.size ? await rpc("veio", "painel_atraso_novos", { p_chaves: [...atrasados.keys()] }) : []) {
				const c = atrasados.get(chave);
				await mandar("atraso", {
					titulo: `${quemE(c.nome)} está com o ${NOME[c.app]} atrasado`,
					texto: `${reais(c.devendo)} em aberto`,
					marca: chave,
					app: c.app
				});
			}
		}
	} catch (e) {
		console.error("avisar falhou", e instanceof Error ? e.message : "erro");
	}
	return fim;
}
const POST = GET;
export { GET, POST };
