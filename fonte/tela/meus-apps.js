/* ===== Meus Apps (VEIO e BRINCAZ) · só o Proprietário vê; os dados vêm de /api/meus-apps ===== */
var jaDono=!1,jaCache=null;
function jaMenu(w){return jaDono||w.id!==`personal`?w:{...w,nav:w.nav.filter(i=>i.id!==`apps`)}}
var jaAPP={veio:`VEIO`,brincaz:`BRINCAZ`},jaSIT={atrasado:[`Atrasado`,`bad`],ativo:[`Ativo`,`good`],gratis:[`Grátis`,`neutral`],cancelado:[`Cancelado`,`muted`],bloqueado:[`Bloqueado`,`muted`]},jaPESO={atrasado:0,ativo:1,gratis:2,cancelado:3,bloqueado:4},jaGRUPOS=[[`atrasado`,`Atrasados`],[`ativo`,`Ativos`],[`gratis`,`Grátis`],[`cancelado`,`Cancelados`]];
var jaPORTAL=`https://billing.stripe.com/p/login/bJe3cv5go9tGbuOcLR3VC00`,jaTZ={timeZone:`America/Sao_Paulo`};
function jaDia(d){return new Date(d).toLocaleDateString(`pt-BR`,{...jaTZ,day:`2-digit`,month:`2-digit`,year:`2-digit`})}
function jaNum(d){return Date.parse(new Intl.DateTimeFormat(`en-CA`,jaTZ).format(d))/864e5}
function jaHa(d){let n=jaNum(new Date)-jaNum(new Date(d));return n<=0?`hoje`:n===1?`há 1 dia`:`há ${n} dias`}
function jaLimpo(t){return t.normalize(`NFD`).replace(/[\u0300-\u036f]/g,``).toLowerCase()}
function jaDetalhe(c){
if(c.situacao===`atrasado`)return`${pfR(c.devendo)} em aberto${c.venceuEm?`, venceu ${jaHa(c.venceuEm)}`:``}`;
if(c.reembolsado)return`Reembolsado`;
if(c.situacao===`cancelado`)return c.ate?new Date(c.ate)>new Date?`Usa até ${jaDia(c.ate)}`:`Encerrou em ${jaDia(c.ate)}`:`Encerrado`;
if(c.situacao===`ativo`&&c.mensalidade!==null&&c.ate)return`Renova em ${jaDia(c.ate)}`;
if(c.plano===`Período de teste`&&c.ate)return`Testando grátis até ${jaDia(c.ate)}`;
return`Entrou em ${jaDia(c.criadoEm)}`}
function jaMsg(c){let a=jaAPP[c.app],oi=`Olá! Aqui é o Guilherme, do ${a}.`;
if(c.situacao===`atrasado`)return`${oi} A cobrança do plano Mensal da ${c.nome} não passou. Para continuar sem limite, é só atualizar o pagamento aqui: ${jaPORTAL}\nSe precisar de ajuda, me chama.`;
if(c.situacao===`cancelado`)return`${oi} Vi que a ${c.nome} cancelou o plano. Pode me contar o que faltou? Sua resposta me ajuda a melhorar o ${a}.`;
if(c.situacao===`gratis`)return`${oi} Vi que a ${c.nome} criou uma conta. Conseguiu usar direitinho? Se tiver dúvida, me chama.`;
return`${oi} Tudo certo com a ${c.nome}? Se precisar de algo no ${a}, me chama.`}
function jaContato(c,m){let t=encodeURIComponent(m||jaMsg(c)),n=(c.whatsapp||``).replace(/\D/g,``);
if(n.length>=10)return[`https://wa.me/${n.length<=11?`55`+n:n}?text=${t}`,`Chamar no WhatsApp`];
return c.email?[`mailto:${c.email}?subject=${jaAPP[c.app]}&body=${t}`,`Escrever e-mail`]:null}
async function jaBuscar(){let s=(await h6.auth.getSession()).data.session;if(!s)throw Error(`Sua sessão expirou. Entre de novo.`);let r;
try{r=await fetch(`/api/meus-apps`,{headers:{Authorization:`Bearer ${s.access_token}`},cache:`no-store`,signal:AbortSignal.timeout(35e3)})}catch{throw Error(`Sem resposta. Confira sua internet e tente de novo.`)}
let d=await r.json().catch(()=>null);if(!r.ok||!d||!d.clientes)throw Error(d&&d.erro||`Não consegui carregar agora. Tente de novo.`);return d}
function jaLinha(c){let [rot,tom]=jaSIT[c.situacao],f=jaContato(c);
return pfE(`div`,{key:c.app+c.id,className:`list-row ja-linha`},pfE(`div`,{className:`ja-info`},pfE(`div`,{className:`ja-nome`},pfE(`strong`,null,c.nome),pfE(ac,{tone:tom},rot)),
pfE(`div`,{className:`meta`},[jaAPP[c.app],c.plano!==rot&&c.plano+(c.mensalidade!==null?` ${pfR(c.mensalidade)}`:``),c.cidade].filter(Boolean).join(` · `)),
pfE(`div`,{className:c.situacao===`atrasado`?`ja-bad`:`muted`,style:{fontSize:13}},jaDetalhe(c)),
c.semStripe&&pfE(`div`,{className:`ja-warn`,style:{fontSize:12.5}},`Não achei o pagamento na Stripe. Vale conferir.`)),
f&&pfE(`a`,{className:`btn ${c.situacao===`atrasado`?`primary`:``} ja-falar`,href:f[0],target:`_blank`,rel:`noopener noreferrer`},f[1]))}
var jaTIPO={elogio:[`Elogio`,`good`],sugestao:[`Sugestão`,`neutral`],problema:[`Problema`,`bad`],outro:[`Outro`,`neutral`]},jaST={nova:`Nova`,lida:`Lida`,feita:`Resolvida`};
function jaNota(n){return n.toLocaleString(`pt-BR`,{maximumFractionDigits:1})}
function jaAval(a){let [rot,tom]=jaTIPO[a.tipo]||jaTIPO.outro,f=a.sua?null:jaContato(a,`Olá! Aqui é o Guilherme, do ${jaAPP[a.app]}. Recebi seu recado pelo app, obrigado por escrever! `);
return pfE(`div`,{key:a.app+a.id,className:`list-row ja-linha`},pfE(`div`,{className:`ja-info`},pfE(`div`,{className:`ja-nome`},pfE(`strong`,null,a.nome),pfE(ac,{tone:tom},rot)),
pfE(`div`,{className:`meta`},[jaAPP[a.app],a.nota&&`Nota ${a.nota} de 5`,jaDia(a.criadoEm),jaST[a.status]].filter(Boolean).join(` · `)),
pfE(`p`,{className:`ja-recado`},a.mensagem),
a.sua&&pfE(`div`,{className:`faint`,style:{fontSize:12.5}},`Enviada da sua conta. Não entra na nota.`)),
f&&pfE(`a`,{className:`btn ja-falar`,href:f[0],target:`_blank`,rel:`noopener noreferrer`},f[1]))}
function jaAvaliacoes({lista:l}){let r=l.filter(a=>!a.sua),n=r.filter(a=>a.nota),med=n.length?n.reduce((t,a)=>t+a.nota,0)/n.length:null;
return pfE(j.Fragment,null,pfE(`div`,{className:`stats ja-stats`,style:{gridTemplateColumns:`repeat(3,1fr)`}},pfE(rc,{label:`Nota média`,value:med===null?`—`:jaNota(med),hint:med===null?`Sem notas de clientes`:`${n.length} ${n.length===1?`nota`:`notas`}`}),pfE(rc,{label:`Novas`,value:r.filter(a=>a.status===`nova`).length}),pfE(rc,{label:`Recebidas`,value:r.length})),
pfE(`section`,{className:`card`},pfE(`div`,{className:`section-head`},pfE(`h2`,{className:`section-title`},`Avaliações e sugestões`)),
l.length?pfE(`div`,{className:`list`},l.map(jaAval)):pfE(ic,{title:`Nenhuma avaliação por enquanto`,text:`Quando um cliente mandar um recado pelo app, ele aparece aqui.`})))}
function jaPagina(){let[ver,setVer]=(0,j.useState)(`clientes`),[d,setD]=(0,j.useState)(jaCache),[erro,setErro]=(0,j.useState)(``),[indo,setIndo]=(0,j.useState)(!1),[app,setApp]=(0,j.useState)(`todos`),[g,setG]=(0,j.useState)(null),[b,setB]=(0,j.useState)(``),ocup=(0,j.useRef)(!1),dono=jaDono;
let ir=(0,j.useCallback)(async()=>{if(ocup.current)return;ocup.current=!0,setIndo(!0),setErro(``);try{jaCache=await jaBuscar(),setD(jaCache)}catch(e){setErro(e.message)}finally{ocup.current=!1,setIndo(!1)}},[]);
(0,j.useEffect)(()=>{if(!dono)return;ir();let v=()=>{document.visibilityState===`visible`&&ir()};return document.addEventListener(`visibilitychange`,v),()=>document.removeEventListener(`visibilitychange`,v)},[dono,ir]);
if(!dono)return pfE(ic,{title:`Página restrita`,text:`Só o Proprietário vê esta parte.`});
let topo=pfE(nc,{title:`Meus Apps`,subtitle:d?`Clientes do VEIO e do BRINCAZ · atualizado às ${new Date(d.geradoEm).toLocaleTimeString(`pt-BR`,{...jaTZ,hour:`2-digit`,minute:`2-digit`})}`:`Clientes do VEIO e do BRINCAZ.`,actions:pfE(K,{loading:indo,onClick:ir},`Atualizar`)}),
aviso=erro&&pfE(`div`,{className:`card ja-erro`,role:`alert`},erro,d&&` Os números abaixo são da última atualização.`);
if(!d)return pfE(j.Fragment,null,topo,aviso||pfE(`div`,{className:`card muted`},`Buscando seus clientes…`));
let reais=d.clientes.filter(c=>!c.sua&&(app===`todos`||c.app===app)),n=s=>reais.filter(c=>c.situacao===s).length,dev=reais.reduce((t,c)=>t+c.devendo,0),mes=reais.reduce((t,c)=>t+(c.situacao===`ativo`&&c.mensalidade||0),0),vit=app===`todos`?d.vitalicios.veio+d.vitalicios.brincaz:d.vitalicios[app],av=d.avisos.filter(a=>app===`todos`||a.app===app),q=jaLimpo(b.trim()),
l=reais.filter(c=>(!g||c.situacao===g)&&(!q||jaLimpo(`${c.nome} ${c.cidade||``} ${c.email||``}`).includes(q))).sort((x,y)=>jaPESO[x.situacao]-jaPESO[y.situacao]||y.criadoEm.localeCompare(x.criadoEm));
let avs=(d.avaliacoes||[]).filter(a=>app===`todos`||a.app===app),nov=avs.filter(a=>!a.sua&&a.status===`nova`).length;
return pfE(j.Fragment,null,topo,aviso,
pfE(`div`,{style:{marginBottom:16}},pfE(sc,{value:app,onChange:setApp,label:`Escolher app`,options:[{value:`todos`,label:`Todos`},{value:`veio`,label:`VEIO`},{value:`brincaz`,label:`BRINCAZ`}]})),
pfE(`div`,{style:{marginBottom:16}},pfE(sc,{value:ver,onChange:setVer,label:`Escolher o que ver`,options:[{value:`clientes`,label:`Clientes`},{value:`avaliacoes`,label:nov?`Avaliações (${nov} ${nov===1?`nova`:`novas`})`:`Avaliações`}]})),
ver===`avaliacoes`?pfE(jaAvaliacoes,{lista:avs}):pfE(j.Fragment,null,
pfE(`div`,{className:`stats ja-stats`,role:`group`,"aria-label":`Filtrar por situação`},jaGRUPOS.map(([k,nome])=>pfE(`button`,{key:k,type:`button`,className:`stat ${k===`atrasado`&&n(k)?`ja-tem`:``}`,"aria-pressed":g===k,onClick:()=>setG(g===k?null:k)},pfE(`span`,{className:`stat-label`},nome),pfE(`span`,{className:`stat-value`},n(k)),pfE(`span`,{className:`stat-hint`},k===`atrasado`?n(k)?`${pfR(dev)} em aberto`:`Ninguém devendo`:`\u00a0`)))),
pfE(`div`,{className:`stats ja-stats`},pfE(rc,{label:`Mensalidades por mês`,value:pfR(mes)}),pfE(rc,{label:`Vitalícios, total vendido`,value:pfR(vit)})),
av.length>0&&pfE(`section`,{className:`card ja-avisos`},pfE(`div`,{className:`section-head`},pfE(`h2`,{className:`section-title`},`Para conferir`)),av.map((a,i)=>pfE(`p`,{key:i},a.texto,a.contato&&pfE(`span`,{className:`muted`},` `+a.contato)))),
pfE(`section`,{className:`card`},pfE(`div`,{className:`section-head`},pfE(`h2`,{className:`section-title`},g?jaGRUPOS.find(x=>x[0]===g)[1]:`Todos os clientes`),g&&pfE(K,{size:`sm`,variant:`ghost`,onClick:()=>setG(null)},`Ver todos`)),
pfE(`input`,{className:`input`,type:`search`,placeholder:`Buscar por nome, cidade ou e-mail`,"aria-label":`Buscar cliente`,value:b,onChange:e=>setB(e.target.value)}),
l.length?pfE(`div`,{className:`list`,style:{marginTop:8}},l.map(jaLinha)):pfE(ic,{title:b?`Nenhum cliente com essa busca`:`Nenhum cliente aqui por enquanto`}))))}

