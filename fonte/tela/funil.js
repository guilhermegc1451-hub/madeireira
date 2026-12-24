/* ===== Área Apps: Funil e Gastos. Números de /api/funil; o que não é medido aparece como falta conectar ===== */
var jaPER=[[1,`Hoje`],[7,`7 dias`],[30,`30 dias`],[0,`Tudo`]],jaTIPOG={anuncio:`Anúncio`,dominio:`Domínio`,ferramenta:`Ferramenta`,outro:`Outro`},jaFUN=null;
function jaDiaISO(menos=0){return new Date((jaNum(new Date)-menos)*864e5).toISOString().slice(0,10)}
function jaDM(d){return d.split(`-`).reverse().slice(0,2).join(`/`)}
function jaUseFunil(){let[d,setD]=(0,j.useState)(jaFUN),[erro,setErro]=(0,j.useState)(``),[indo,setIndo]=(0,j.useState)(!1),oc=(0,j.useRef)(!1),dono=jaDono;
let ir=(0,j.useCallback)(async(m)=>{if(oc.current)return;oc.current=!0,m===!0&&setIndo(!0);try{jaFUN=await jaPedir(`/api/funil`),setD(jaFUN),setErro(``)}catch(e){setErro(e.message)}finally{oc.current=!1,setIndo(!1)}},[]);
(0,j.useEffect)(()=>{if(!dono)return;ir();let v=()=>{document.visibilityState===`visible`&&ir()},r=setInterval(v,15e3);return document.addEventListener(`visibilitychange`,v),()=>{clearInterval(r),document.removeEventListener(`visibilitychange`,v)}},[dono,ir]);
return{d,erro,indo,ir}}
function jaSoma(l,k){return l.reduce((t,x)=>t+x[k],0)}
/* gasto dividido ao meio quando é dos dois apps */
function jaParte(g,app){return app===`todos`||g.app===app?g.valor:g.app===`os_dois`?Math.round(g.valor/2):0}
function jaContas(d,app,per){let ini=per?jaDiaISO(per-1):`0`,no=x=>x.dia>=ini,meu=x=>app===`todos`||x.app===app,dias=d.dias.filter(x=>no(x)&&meu(x)),gs=d.gastos.filter(g=>no(g)&&jaParte(g,app)>0),
an=d.anuncios&&d.anuncios.filter(x=>no(x)&&meu(x)),mao=gs.filter(g=>g.tipo===`anuncio`),cad=jaSoma(dias,`cadastros`),ven=jaSoma(dias,`vendas`),
ads=an?jaSoma(an,`gasto`):mao.length?mao.reduce((t,g)=>t+jaParte(g,app),0):null,outros=gs.filter(g=>g.tipo!==`anuncio`).reduce((t,g)=>t+jaParte(g,app),0);
return{ini,dias,gs,cad,ven,ads,outros,an,cliques:an&&jaSoma(an,`cliques`),paginas:jaSoma(dias,`paginas`),daMeta:jaSoma(dias,`daMeta`)}}
function jaPct(a,b){return b>0&&a<=b?(a/b*100).toLocaleString(`pt-BR`,{maximumFractionDigits:a/b<.1?1:0})+`%`:null}
function jaPeriodo({v,set}){return pfE(`div`,{style:{marginBottom:16}},pfE(sc,{value:String(v),onChange:x=>set(Number(x)),label:`Escolher o período`,options:jaPER.map(([n,l])=>({value:String(n),label:l}))}))}
function jaTopo({titulo,f}){return pfE(j.Fragment,null,pfE(nc,{title:titulo,subtitle:f.d?`Atualiza sozinho · última às ${new Date(f.d.geradoEm).toLocaleTimeString(`pt-BR`,{...jaTZ,hour:`2-digit`,minute:`2-digit`,second:`2-digit`})}`:`VEIO e BRINCAZ`,actions:pfE(K,{loading:f.indo,onClick:()=>f.ir(!0)},`Atualizar`)}),
f.erro&&pfE(`div`,{className:`card ja-erro`,role:`alert`},f.erro,f.d&&` Os números abaixo são da última atualização.`),!f.d&&!f.erro&&pfE(`div`,{className:`card muted`},`Buscando os números…`))}
function jaCustos({c}){let cus=(n)=>c.ads===null||!n?`—`:pfR(Math.round(c.ads/n));
return pfE(`div`,{className:`stats ja-stats`},pfE(rc,{label:`Gasto em anúncio`,value:c.ads===null?`—`:pfR(c.ads),hint:c.ads===null?`Ainda sem dados`:c.cliques===null?`Anotado por você`:`Direto da Meta`}),
pfE(rc,{label:`Custo por cadastro`,value:cus(c.cad),hint:c.cad?`${c.cad} ${c.cad===1?`cadastro`:`cadastros`}`:`Sem cadastros no período`}),pfE(rc,{label:`Custo por venda`,value:cus(c.ven),hint:c.ven?`${c.ven} ${c.ven===1?`venda`:`vendas`}`:`Sem vendas no período`}))}
function jaFunilDesenho({c,desde,semMeta}){
/* a taxa de página para cadastro só usa os dias inteiros em que as duas coisas foram medidas */
let med=c.dias.filter(x=>desde&&x.dia>desde),tp=jaPct(jaSoma(med,`cadastros`),jaSoma(med,`paginas`)),antes=desde&&c.ini<=desde,tc=c.an?jaPct(jaSoma(med,`daMeta`),jaSoma(c.an.filter(x=>desde&&x.dia>desde),`cliques`)):null,tv=jaPct(c.ven,c.cad),f=n=>n.toLocaleString(`pt-BR`);
let et=[[`Cliques no anúncio`,c.cliques===null?null:f(c.cliques),semMeta,tc&&`${tc} abriram a página`],
[`Abriram a página`,desde?f(c.paginas):null,`Contador ainda não ligado`,tp&&`${tp} fizeram cadastro${antes?`, contando a partir de ${jaDM(jaMais(desde))}`:``}`],
[`Cadastros`,f(c.cad),``,tv&&`${tv} ${c.ven===1?`virou venda`:`viraram venda`}`],[`Vendas`,f(c.ven),``,null]];
return pfE(`ol`,{className:`ja-funil`},et.map(([n,v,sem,taxa],i)=>pfE(`li`,{key:n},pfE(`div`,{className:`ja-etapa e${i}${v===null?` sem`:``}`},pfE(`span`,null,n),v===null?pfE(`small`,null,sem):pfE(`strong`,null,v)),i<3&&pfE(`p`,null,taxa||`\u00a0`))))}
/* avisos da Meta: chave com problema e campanhas que o nome não diz de qual app são */
function jaMeta({d}){let l=d.semApp||[];return pfE(j.Fragment,null,d.metaErro&&pfE(`div`,{className:`card ja-erro`,role:`status`},d.metaErro,d.anuncios&&` Cliques e gasto são da última leitura.`),l.length>0&&pfE(`section`,{className:`card`,style:{marginBottom:16}},pfE(`div`,{className:`section-head`},pfE(`h2`,{className:`section-title`},`Campanhas fora da conta`)),pfE(`p`,{className:`muted`,style:{margin:`0 0 8px`,fontSize:13.5}},`O nome não diz se é do VEIO ou do BRINCAZ, então não entram nos números.`),pfE(`div`,{className:`list`},l.map((x,i)=>pfE(`div`,{key:i,className:`list-row`,style:{gap:12}},pfE(`div`,{style:{flex:1,minWidth:0}},pfE(`strong`,{style:{overflowWrap:`anywhere`}},x.nome),pfE(`div`,{className:`meta`},`${x.cliques.toLocaleString(`pt-BR`)} ${x.cliques===1?`clique`:`cliques`}`)),pfE(`strong`,{className:`num`},pfR(x.gasto)))))))}
function jaMais(d){return new Date(Date.parse(d)+864e5).toISOString().slice(0,10)}
function jaFunilPg(){let f=jaUseFunil(),[app,setApp]=(0,j.useState)(`veio`),[per,setPer]=(0,j.useState)(7),d=f.d;
if(!jaDono)return pfE(ic,{title:`Página restrita`,text:`Só o Proprietário vê esta parte.`});
if(!d)return pfE(jaTopo,{titulo:`Funil`,f});let c=jaContas(d,app,per),desde=d.contandoDesde[app];
return pfE(j.Fragment,null,pfE(jaTopo,{titulo:`Funil`,f}),pfE(`div`,{style:{marginBottom:16}},pfE(sc,{value:app,onChange:setApp,label:`Escolher app`,options:[{value:`veio`,label:`VEIO`},{value:`brincaz`,label:`BRINCAZ`}]})),pfE(jaPeriodo,{v:per,set:setPer}),d.metaErro&&pfE(jaMeta,{d:{...d,semApp:[]}}),
pfE(`section`,{className:`card`,style:{marginBottom:16}},pfE(jaFunilDesenho,{c,desde,semMeta:d.metaErro?`Sem resposta da Meta`:`Falta conectar a Meta`}),
desde&&pfE(`p`,{className:`ja-nota muted`},c.daMeta>0&&`${c.daMeta.toLocaleString(`pt-BR`)} ${c.daMeta===1?`visita veio`:`visitas vieram`} do Instagram ou do Facebook. `,c.ini<=desde&&`As visitas são contadas desde ${jaDM(desde)}.`)),
pfE(jaCustos,{c}),pfE(`a`,{className:`btn`,href:`#/apps/gastos`,style:{textDecoration:`none`}},`Ver e anotar gastos`))}
function jaGastosPg(){let f=jaUseFunil(),[app,setApp]=(0,j.useState)(`todos`),[per,setPer]=(0,j.useState)(30),vazio={app:`veio`,tipo:`anuncio`,valor:``,descricao:``,dia:jaDiaISO()},[g,setG]=(0,j.useState)(vazio),[ab,setAb]=(0,j.useState)(!1),[erro,setErro]=(0,j.useState)(``),[indo,setIndo]=(0,j.useState)(``),d=f.d;
if(!jaDono)return pfE(ic,{title:`Página restrita`,text:`Só o Proprietário vê esta parte.`});
if(!d)return pfE(jaTopo,{titulo:`Gastos`,f});
let c=jaContas(d,app,per),muda=k=>e=>{setErro(``),setG({...g,[k]:e.target.value})},tipos=d.anuncios===null?jaTIPOG:{dominio:jaTIPOG.dominio,ferramenta:jaTIPOG.ferramenta,outro:jaTIPOG.outro},tipo=tipos[g.tipo]?g.tipo:`dominio`,
salvar=async e=>{e.preventDefault();if(indo)return;let valor=Ps(g.valor);if(!valor)return setErro(`Digite o valor do gasto.`);if(!g.dia||g.dia>jaDiaISO())return setErro(`Escolha uma data até hoje.`);setIndo(`salvar`),setErro(``);
try{await jaPedir(`/api/funil`,{acao:`anotar`,...g,tipo,valor}),setG({...vazio,app:g.app,tipo:g.tipo}),setAb(!1),D.success(`Gasto anotado`),await f.ir()}catch(x){setErro(x.message)}finally{setIndo(``)}},
apagar=async x=>{if(indo||!confirm(`Apagar este gasto de ${pfR(x.valor)}?`))return;setIndo(x.id);try{await jaPedir(`/api/funil`,{acao:`apagar`,id:x.id}),D.success(`Gasto apagado`),await f.ir()}catch(y){D.error(y.message)}finally{setIndo(``)}},
campo=(id,rot,el)=>pfE(`label`,{className:`ja-campo`,htmlFor:id},pfE(`span`,null,rot),el),op=o=>Object.entries(o).map(([v,l])=>pfE(`option`,{key:v,value:v},l));
return pfE(j.Fragment,null,pfE(jaTopo,{titulo:`Gastos`,f}),pfE(`div`,{style:{marginBottom:16}},pfE(sc,{value:app,onChange:setApp,label:`Escolher app`,options:[{value:`todos`,label:`Todos`},{value:`veio`,label:`VEIO`},{value:`brincaz`,label:`BRINCAZ`}]})),pfE(jaPeriodo,{v:per,set:setPer}),
pfE(`div`,{className:`stats ja-stats`},pfE(rc,{label:`Total gasto`,value:pfR((c.ads||0)+c.outros)}),pfE(rc,{label:`Outros gastos`,value:pfR(c.outros),hint:`Domínio, ferramentas e outros`})),pfE(jaCustos,{c}),
pfE(jaMeta,{d}),pfE(`p`,{className:`ja-nota muted`,style:{margin:`0 0 16px`}},d.anuncios===null?`Enquanto a Meta não está conectada, anote aqui o que gastou em anúncio.`:`O gasto em anúncio vem direto da Meta. Aqui você anota só o resto. O que já foi anotado como Anúncio não soma de novo.`),
pfE(`section`,{className:`card`},pfE(`div`,{className:`section-head`},pfE(`h2`,{className:`section-title`},`Gastos anotados`),pfE(K,{size:`sm`,variant:ab?`ghost`:`primary`,"aria-expanded":ab,onClick:()=>{setAb(!ab),setErro(``)}},ab?`Fechar`:`Anotar gasto`)),
ab&&pfE(`form`,{className:`ja-form`,onSubmit:salvar,noValidate:!0},campo(`jg-valor`,`Valor`,pfE(`input`,{id:`jg-valor`,className:`input`,inputMode:`decimal`,placeholder:`R$ 0,00`,value:g.valor,onChange:muda(`valor`)})),campo(`jg-tipo`,`Tipo`,pfE(`select`,{id:`jg-tipo`,className:`input`,value:tipo,onChange:muda(`tipo`)},op(tipos))),
campo(`jg-app`,`De qual app`,pfE(`select`,{id:`jg-app`,className:`input`,value:g.app,onChange:muda(`app`)},op({veio:`VEIO`,brincaz:`BRINCAZ`,os_dois:`Os dois`}))),campo(`jg-dia`,`Dia`,pfE(`input`,{id:`jg-dia`,className:`input`,type:`date`,max:jaDiaISO(),value:g.dia,onChange:muda(`dia`)})),
campo(`jg-desc`,`Descrição (opcional)`,pfE(`input`,{id:`jg-desc`,className:`input`,maxLength:80,value:g.descricao,onChange:muda(`descricao`)})),erro&&pfE(`p`,{className:`ja-bad`,role:`alert`},erro),pfE(K,{variant:`primary`,type:`submit`,loading:indo===`salvar`},`Salvar gasto`)),
c.gs.length?pfE(`div`,{className:`list`},c.gs.map(x=>pfE(`div`,{key:x.id,className:`list-row`,style:{gap:12}},pfE(`div`,{style:{flex:1,minWidth:0}},pfE(`strong`,{style:{overflowWrap:`anywhere`}},x.descricao||jaTIPOG[x.tipo]),pfE(`div`,{className:`meta`},[jaDM(x.dia),x.app===`os_dois`?`VEIO e BRINCAZ`:jaAPP[x.app],x.descricao&&jaTIPOG[x.tipo]].filter(Boolean).join(` · `))),pfE(`strong`,{className:`num`},pfR(x.valor)),pfE(K,{size:`sm`,variant:`ghost`,loading:indo===x.id,"aria-label":`Apagar gasto de ${pfR(x.valor)}`,onClick:()=>apagar(x)},`Apagar`)))):!ab&&pfE(ic,{title:`Nenhum gasto anotado neste período`})))}
