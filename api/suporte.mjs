// fonte/servidor/config.ts
const VEIO_URL = "https://zydsillskjuaarfxvmxv.supabase.co";
const STUDIO_URL = "https://hrduunebujvfuxqhcygs.supabase.co";
const STUDIO_CHAVE_PUBLICA = "sb_publishable_Hy0Soo-L0sH1ALRAh86PHA_FesnYfSq";
// fonte/servidor/coletar.ts
var FalhaDeLeitura = class extends Error {};
const cabSupabase = (chave) => chave.startsWith("sb_") ? { apikey: chave } : {
	apikey: chave,
	Authorization: `Bearer ${chave}`
};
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
// fonte/servidor/suporte.ts
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function banco(funcao, corpo = {}) {
	const r = await fetch(`${VEIO_URL}/rest/v1/rpc/${funcao}`, {
		method: "POST",
		headers: {
			...cabSupabase(process.env.VEIO_CHAVE_SECRETA?.trim() ?? ""),
			"Content-Type": "application/json"
		},
		body: JSON.stringify(corpo),
		signal: AbortSignal.timeout(8e3)
	});
	if (r.status === 404) throw new FalhaDeLeitura("O suporte ainda não foi ligado no VEIO.");
	if (!r.ok) throw new FalhaDeLeitura(`O banco do VEIO não aceitou o pedido (${r.status}).`);
	return r.json();
}
async function POST(req) {
	const token = lerToken(req);
	if (!token) return responder(401, { erro: "Entre de novo para continuar." });
	try {
		const recusa = await conferirDono(token);
		if (recusa) return responder(recusa, { erro: recusa === 403 ? "Só o Proprietário vê esta parte." : "Sua sessão expirou. Entre de novo." });
		if (!process.env.VEIO_CHAVE_SECRETA?.trim()) return responder(503, { erro: "Falta cadastrar na Vercel: VEIO_CHAVE_SECRETA." });
		const bruto = await req.text();
		if (bruto.length > 1e4) return responder(413, { erro: "A mensagem ficou grande demais." });
		let p;
		try {
			p = JSON.parse(bruto) ?? {};
		} catch {
			return responder(400, { erro: "Pedido inválido." });
		}
		if (p.acao === "listar") return responder(200, { conversas: await banco("painel_suporte") });
		if (typeof p.id !== "string" || !UUID.test(p.id)) return responder(400, { erro: "Pedido inválido." });
		if (p.acao === "ver") return responder(200, { mensagens: await banco("painel_suporte_ver", { p_id: p.id }) });
		if (p.acao === "encerrar") return responder(200, { ok: await banco("painel_suporte_resolver", { p_id: p.id }) });
		if (p.acao === "responder") {
			const texto = typeof p.texto === "string" ? p.texto.trim() : "";
			if (!texto || texto.length > 2e3) return responder(400, { erro: "Escreva uma mensagem de até 2.000 letras." });
			return await banco("painel_suporte_responder", {
				p_id: p.id,
				p_texto: texto
			}) ? responder(200, { ok: true }) : responder(404, { erro: "Essa conversa não existe mais." });
		}
		return responder(400, { erro: "Pedido inválido." });
	} catch (e) {
		if (e instanceof FalhaDeLeitura) return responder(502, { erro: e.message });
		console.error("suporte falhou", e instanceof Error ? e.name : "erro");
		return responder(502, { erro: "Não consegui agora. Tente de novo em instantes." });
	}
}
export { POST };
