"""Encaixa a parte Meus Apps no index.html compilado. Cada troca precisa achar exatamente 1 ponto, senão para."""
import sys, pathlib
aqui = pathlib.Path(__file__).parent
s = pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
trocas = [
  ('    <title>IDEAL STUDIO</title>\n', '    <title>IDEAL STUDIO</title>\n    <link rel="manifest" href="/app.webmanifest" />\n    <link rel="apple-touch-icon" href="/icones/qg-apple-180.png" />\n'),
  # Empresa enxuta: as outras páginas saem do menu, mas continuam abrindo pelos atalhos do Dashboard. Nada é apagado.
  ("{id:`funil`,label:`Funil`,icon:di,mobile:!0},{id:`leads`", "{id:`leads`"),
  (",{id:`hoje`,label:`Vendas hoje`,icon:cn},{id:`clientes`,label:`Clientes`,icon:Oo,group:`Clientes e sites`},{id:`sites`,label:`Meus Sites`,icon:mi},{id:`precos`,label:`Tabela de Preços`,icon:oo},{id:`projetos`,label:`Projetos`,icon:ai,mobile:!0},{id:`financeiro`,label:`Financeiro`,icon:mr,group:`Gestão`},{id:`historico`,label:`Histórico`,icon:Na}]}",
   ",{id:`precos`,label:`Tabela de Preços`,icon:oo,mobile:!0,curto:`Preços`}]},apps:{id:`apps`,name:`Apps`,subtitle:`VEIO e BRINCAZ`,icon:Oo,logo:`/icones/qg-192.png`,nav:[{id:`dashboard`,label:`Meus Apps`,icon:Oo,mobile:!0,curto:`Apps`,group:`Meus aplicativos`},{id:`funil`,label:`Funil`,icon:di,mobile:!0},{id:`gastos`,label:`Gastos`,icon:mr,mobile:!0}]}"),
  ("historico:z_,configuracoes:Zu}", "historico:z_,configuracoes:Zu},apps:{dashboard:jaPagina,funil:jaFunilPg,gastos:jaGastosPg}"),
  # endereço antigo (#/personal/apps, usado pelas notificações) cai na área nova
  ("return r!==`madeireira`&&r!==`personal`&&r!==`pessoal`?null:{ws:r,", "r===`personal`&&i===`apps`&&(r=`apps`,i=`dashboard`);return r!==`madeireira`&&r!==`personal`&&r!==`pessoal`&&r!==`apps`?null:{ws:r,"),
  ("function Ml(e){let t=document.documentElement;", "function Ml(e){e===`apps`&&(e=`personal`);let t=document.documentElement;"),
  ("ws:a.ws===`pessoal`?`personal`:a.ws,", "ws:a.ws===`pessoal`||a.ws===`apps`?`personal`:a.ws,"),
  ("o?a.ws===`pessoal`?(0,G.jsx)(o,{})", "o?a.ws===`pessoal`||a.ws===`apps`?(0,G.jsx)(o,{})"),
  ("href:M(t.ws,`configuracoes`)", "href:M(t.ws===`apps`?`personal`:t.ws,`configuracoes`)"),
  ("(0,j.useEffect)(()=>{let e=e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()===`k`){", "(0,j.useEffect)(()=>{let e=e=>{if(location.hash.startsWith(`#/apps`))return;if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()===`k`){"),
  ("e.label.split(` `)[0]", "e.curto||e.label.split(` `)[0]"),
  # a área Apps só existe para o Proprietário
  ("t={...t,workspaces:i};let a=r&&", "jaDono=t.mode===`supabase`&&t.user?.role===`owner`&&i.includes(`personal`),jaDono&&(i=[...i,`apps`]),t={...t,workspaces:i};let a=r&&"),
  # logo QG no menu e na tela de entrada
  ("(0,G.jsx)(`span`,{className:`brand-mark`,children:`IS`}),(0,G.jsx)(`span`,{className:`brand-name`,children:`IDEAL STUDIO`})", "(0,G.jsx)(`span`,{className:`brand-name`,children:jaMarca()})"),
  ("(0,ed.jsx)(`span`,{className:`brand-mark`,children:`IS`}),`IDEAL STUDIO`,", "jaMarca(),"),
  ("var v6={madeireira:{dashboard:", (aqui/'marca/marca.js').read_text(encoding='utf-8') + (aqui/'tela/meus-apps.js').read_text(encoding='utf-8') + (aqui/'tela/funil.js').read_text(encoding='utf-8') + "var v6={madeireira:{dashboard:"),
  ('<style id="design-v3">', '<style id="meus-apps">\n' + (aqui/'tela/meus-apps.css').read_text(encoding='utf-8') + (aqui/'tela/funil.css').read_text(encoding='utf-8') + (aqui/'marca/marca.css').read_text(encoding='utf-8') + '</style>\n    <style id="design-v3">'),
]
for de, para in trocas:
    assert s.count(de) == 1, f'ponto de encaixe mudou: {de[:50]!r} apareceu {s.count(de)} vezes'
    s = s.replace(de, para)
# ícone da aba
import re
s, n = re.subn(r'<link rel="icon" href="data:image/svg\+xml,[^"]*" />', lambda m: '<link rel="icon" href="' + (aqui/'marca/favicon.txt').read_text(encoding='utf-8').strip() + '" />', s)
assert n == 1, 'ícone da aba não encontrado'
# nome antigo -> QG. As chaves internas em minúsculas (ideal-studio:...) ficam: são elas que guardam as preferências já salvas.
s = s.replace('IDEAL STUDIO', 'QG').replace('Ideal Studio / Painel', 'QG / Painel')
pathlib.Path(sys.argv[2]).write_text(s, encoding='utf-8')
