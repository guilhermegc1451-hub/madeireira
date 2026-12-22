"""Encaixa a parte Meus Apps no index.html compilado. Cada troca precisa achar exatamente 1 ponto, senão para."""
import sys, pathlib
aqui = pathlib.Path(__file__).parent
s = pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
trocas = [
  ('    <title>IDEAL STUDIO</title>\n', '    <title>IDEAL STUDIO</title>\n    <link rel="manifest" href="/app.webmanifest" />\n    <link rel="apple-touch-icon" href="/icones/qg-apple-180.png" />\n'),
  ("label:`Histórico`,icon:Na}]}", "label:`Histórico`,icon:Na},{id:`apps`,label:`Meus Apps`,icon:Oo}]}"),
  ("historico:z_,configuracoes:Zu}", "historico:z_,apps:jaPagina,configuracoes:Zu}"),
  ("function iu({children:e}){let t=ct(),n=js[t.ws],", "function iu({children:e}){let t=ct(),n=jaMenu(js[t.ws]),"),
  ("i=js[t];for(let n of i.nav)", "i=jaMenu(js[t]);for(let n of i.nav)"),
  ("t={...t,workspaces:i};let a=r&&", "t={...t,workspaces:i},jaDono=t.mode===`supabase`&&t.user?.role===`owner`;let a=r&&"),
  # logo QG no menu e na tela de entrada
  ("(0,G.jsx)(`span`,{className:`brand-mark`,children:`IS`}),(0,G.jsx)(`span`,{className:`brand-name`,children:`IDEAL STUDIO`})", "(0,G.jsx)(`span`,{className:`brand-name`,children:jaMarca()})"),
  ("(0,ed.jsx)(`span`,{className:`brand-mark`,children:`IS`}),`IDEAL STUDIO`,", "jaMarca(),"),
  ("var v6={madeireira:{dashboard:", (aqui/'marca/marca.js').read_text(encoding='utf-8') + (aqui/'tela/meus-apps.js').read_text(encoding='utf-8') + "var v6={madeireira:{dashboard:"),
  ('<style id="design-v3">', '<style id="meus-apps">\n' + (aqui/'tela/meus-apps.css').read_text(encoding='utf-8') + (aqui/'marca/marca.css').read_text(encoding='utf-8') + '</style>\n    <style id="design-v3">'),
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
