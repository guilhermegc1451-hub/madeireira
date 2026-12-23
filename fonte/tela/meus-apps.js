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
/* passo a passo de como avaliar, igual ao que a pessoa vê hoje em cada app; se a tela de lá mudar, mudar aqui */
var jaAVALIAR={veio:[`Entre na sua conta em https://www.veioapp.com.br`,`Na tela *Início*, desça até o fim e toque em *Tem uma ideia para o VEIO? Conte para a gente*`,`Escolha *Sugestão*, *Problema* ou *Elogio*`,`Toque nas estrelas para dar sua nota, de 1 a 5`,`Escreva o que gostou ou o que faltou e toque em *Enviar*`],
brincaz:[`Entre na sua conta em https://brincaz.com.br`,`Toque em *Mais* e depois em *Enviar sugestão*`,`Escolha *Sugestão*, *Problema* ou *Elogio*`,`Toque nas estrelas para dar sua nota, de 1 a 5`,`Escreva o que gostou ou o que faltou e toque em *Enviar mensagem*`]};
function jaSemNome(n){return!n.trim()||/@|^minha (empresa|loja|locadora)$/i.test(n.trim())}
function jaPede(c){return c.situacao!==`atrasado`&&c.situacao!==`bloqueado`&&!c.avaliou}
function jaMsg(c){let a=jaAPP[c.app],v=c.app===`veio`,oi=`Olá${jaSemNome(c.nome)?``:`, ${c.nome.trim()}`}! Aqui é o Guilherme, criador do ${a}. Tudo bem?`;
if(c.situacao===`atrasado`)return`${oi}\n\nA cobrança do seu plano Mensal não passou. Para continuar sem limite, é só atualizar o pagamento aqui: ${jaPORTAL}\n\nSe precisar de ajuda, me chama.`;
if(!jaPede(c))return c.avaliou?`${oi}\n\nRecebi sua avaliação, muito obrigado! Se tiver mais alguma ideia ou dúvida, me chama por aqui.`:`${oi}\n\nSe precisar de algo no ${a}, me chama por aqui.`;
let motivo=c.situacao===`cancelado`?`Vi que você cancelou o plano, e queria muito saber o que faltou para você.`:jaEtapa(c)===`usou`?`Vi que você já ${v?`fez orçamento`:`teve reserva`} no ${a}, que legal! Queria saber o que você está achando.`:`Obrigado por se cadastrar! Mesmo que você ainda não tenha ${v?`feito um orçamento`:`recebido uma reserva`}, sua opinião já ajuda muito.`;
return`${oi}\n\n${motivo} Estou melhorando o ${a} com a opinião de quem trabalha no ramo. Avaliar leva 1 minuto:\n\n${jaAVALIAR[c.app].map((p,i)=>`${i+1}. ${p}`).join(`\n`)}\n\nPode ser sincero, eu leio tudo. Se preferir, é só me responder por aqui!`}
function jaContato(c,m){let pede=!m&&jaPede(c),txt=m||jaMsg(c),n=(c.whatsapp||``).replace(/\D/g,``);
if(n.length>=10)return[`https://wa.me/${n.length<=11?`55`+n:n}?text=${encodeURIComponent(txt)}`,pede?`Pedir avaliação no WhatsApp`:`Chamar no WhatsApp`];
return c.email?[`mailto:${c.email}?subject=${encodeURIComponent(pede?`O que você achou do ${jaAPP[c.app]}?`:jaAPP[c.app])}&body=${encodeURIComponent(txt.replace(/\*/g,``))}`,pede?`Pedir avaliação por e-mail`:`Escrever e-mail`]:null}
async function jaPedir(url,corpo){let s=(await h6.auth.getSession()).data.session;if(!s)throw Error(`Sua sessão expirou. Entre de novo.`);let r;
try{r=await fetch(url,{method:corpo?`POST`:`GET`,body:corpo?JSON.stringify(corpo):void 0,headers:{Authorization:`Bearer ${s.access_token}`,...(corpo?{"Content-Type":`application/json`}:{})},cache:`no-store`,signal:AbortSignal.timeout(35e3)})}catch{throw Error(`Sem resposta. Confira sua internet e tente de novo.`)}
let d=await r.json().catch(()=>null);if(!r.ok||!d)throw Error(d&&d.erro||`Não consegui carregar agora. Tente de novo.`);return d}
async function jaBuscar(){let d=await jaPedir(`/api/meus-apps`);if(!d.clientes)throw Error(`Não consegui carregar agora. Tente de novo.`);d.clientes.forEach(c=>{c.avaliou=!!c.email&&(d.avaliacoes||[]).some(a=>a.app===c.app&&a.email===c.email)});return d}
/* ---- notificações no celular ---- */
var jaAVISOS=[[`cadastro`,`Cadastros`],[`pagamento`,`Pagamentos`],[`atraso`,`Atrasos`],[`avaliacao`,`Avaliações`]],jaInstalar=null;
window.addEventListener(`beforeinstallprompt`,e=>{e.preventDefault(),jaInstalar=e,window.dispatchEvent(new Event(`ja:instalar`))});window.addEventListener(`appinstalled`,()=>{jaInstalar=null,window.dispatchEvent(new Event(`ja:instalar`))});
if(`serviceWorker`in navigator&&location.protocol.startsWith(`http`))navigator.serviceWorker.register(`/sw.js`).catch(()=>{});
function jaBytes(c){let b=atob(c.replace(/-/g,`+`).replace(/_/g,`/`));return Uint8Array.from(b,x=>x.charCodeAt(0))}
function jaAvisos({fechar,aberto,avisar}){let pode=`serviceWorker`in navigator&&`PushManager`in window&&`Notification`in window,[e,setE]=(0,j.useState)(null),[erro,setErro]=(0,j.useState)(``),[indo,setIndo]=(0,j.useState)(``),[inst,setInst]=(0,j.useState)(!!jaInstalar);
let sub=async()=>{let r=await navigator.serviceWorker.ready;return r.pushManager.getSubscription()};
(0,j.useEffect)(()=>{let f=()=>setInst(!!jaInstalar);window.addEventListener(`ja:instalar`,f);return()=>window.removeEventListener(`ja:instalar`,f)},[]);
(0,j.useEffect)(()=>{if(!pode)return;let viva=!0;(async()=>{try{let s=await sub(),r=s?await jaPedir(`/api/avisos`,{acao:`estado`,endpoint:s.endpoint}):{ligado:!1,tipos:[]};viva&&(setE(r),avisar(r.ligado))}catch(x){viva&&(setE({ligado:!1,tipos:[]}),setErro(x.message))}})();return()=>{viva=!1}},[]);
let fazer=(nome,f)=>async()=>{if(indo)return;setIndo(nome),setErro(``);try{await f()}catch(x){setErro(x.message||`Não deu certo. Tente de novo.`)}finally{setIndo(``)}};
let salvar=async(s,tipos)=>{let k=s.toJSON().keys,r=await jaPedir(`/api/avisos`,{acao:`salvar`,endpoint:s.endpoint,p256dh:k.p256dh,auth:k.auth,tipos});setE({ligado:!0,tipos:r.tipos}),avisar(!0)};
let ativar=fazer(`ativar`,async()=>{if(await Notification.requestPermission()!==`granted`)throw Error(`As notificações estão bloqueadas. Libere nas configurações do Chrome para este site e tente de novo.`);
let {chave}=await jaPedir(`/api/avisos`),r=await navigator.serviceWorker.ready,s=await r.pushManager.getSubscription();s&&await s.unsubscribe();
s=await r.pushManager.subscribe({userVisibleOnly:!0,applicationServerKey:jaBytes(chave)}),await salvar(s,jaAVISOS.map(x=>x[0])),await jaPedir(`/api/avisos`,{acao:`testar`,endpoint:s.endpoint}),D.success(`Notificações ligadas`)}),
testar=fazer(`testar`,async()=>{let s=await sub();if(!s)throw Error(`Ative as notificações primeiro.`);await jaPedir(`/api/avisos`,{acao:`testar`,endpoint:s.endpoint}),D.success(`Teste enviado`)}),
desligar=fazer(`desligar`,async()=>{let s=await sub();s&&(await jaPedir(`/api/avisos`,{acao:`desligar`,endpoint:s.endpoint}),await s.unsubscribe()),setE({ligado:!1,tipos:[]}),avisar(!1),D.success(`Notificações desligadas`)}),
trocar=t=>fazer(t,async()=>{let s=await sub();if(!s)throw Error(`Ative as notificações primeiro.`);await salvar(s,e.tipos.includes(t)?e.tipos.filter(x=>x!==t):[...e.tipos,t])}),
instalar=fazer(`instalar`,async()=>{let p=jaInstalar;if(!p)return;jaInstalar=null,setInst(!1),await p.prompt()});
if(!pode||!e||e.ligado&&!aberto)return null;
let erroEl=erro&&pfE(`p`,{className:`ja-bad`,role:`alert`,style:{margin:`10px 0 0`,fontSize:13.5}},erro),bi=inst&&pfE(K,{onClick:instalar,loading:indo===`instalar`},`Instalar no celular`);
return pfE(`section`,{className:`card`,style:{marginBottom:16}},pfE(`div`,{className:`section-head`},pfE(`h2`,{className:`section-title`},e.ligado?`Avisos neste celular`:`Receba um aviso a cada cadastro`),e.ligado&&pfE(K,{size:`sm`,variant:`ghost`,onClick:fechar},`Fechar`)),
e.ligado?pfE(`div`,{className:`row wrap`,role:`group`,"aria-label":`Escolher os avisos`},jaAVISOS.map(([k,n])=>pfE(`button`,{key:k,type:`button`,className:`chip ja-chip`,"aria-pressed":e.tipos.includes(k),disabled:!!indo,onClick:trocar(k)},n))):pfE(`p`,{className:`muted`,style:{margin:0,fontSize:14}},`Chega no celular mesmo com o app fechado. Também avisa de pagamentos, atrasos, avaliações e pedidos de ajuda.`),
pfE(`div`,{className:`row wrap`,style:{marginTop:14}},e.ligado?pfE(j.Fragment,null,pfE(K,{onClick:testar,loading:indo===`testar`},`Enviar teste`),bi,pfE(K,{variant:`ghost`,onClick:desligar,loading:indo===`desligar`},`Desligar`)):pfE(j.Fragment,null,pfE(K,{variant:`primary`,onClick:ativar,loading:indo===`ativar`},`Ativar notificações`),bi)),erroEl)}
/* ---- uso do app: só quantidades e datas ---- */
var jaPASSOS={veio:[[`materiais`,`Cadastrou material`],[`servicos`,`Cadastrou serviço`],[`clientes`,`Cadastrou cliente`],[`criados`,`Fez orçamento`],[`enviados`,`Enviou orçamento`],[`vistos`,`Cliente abriu o orçamento`],[`aprovados`,`Orçamento aprovado`]],
brincaz:[[`brinquedos`,`Cadastrou brinquedo`],[`clientes`,`Cadastrou cliente`],[`criados`,`Teve reserva`],[`pelo_link`,`Reserva pelo link`],[`confirmadas`,`Reserva confirmada`]]};
function jaEtapa(c){if(!c.uso)return null;let i=c.uso.itens;return i.criados>0?`usou`:Object.values(i).some(n=>n>0)?`comecou`:`parou`}
function jaQuando(d){let q=jaHa(d);return q===`hoje`?`hoje às ${new Date(d).toLocaleTimeString(`pt-BR`,{...jaTZ,hour:`2-digit`,minute:`2-digit`})}`:q}
function jaResumo(c){let e=jaEtapa(c),n=c.uso.itens.criados,v=c.app===`veio`;return e===`usou`?v?`Fez ${n} ${n===1?`orçamento`:`orçamentos`}`:`Teve ${n} ${n===1?`reserva`:`reservas`}`:e===`comecou`?`Começou a cadastrar, sem ${v?`orçamento`:`reserva`}`:`Só criou a conta`}
function jaLinha({c}){let [rot,tom]=jaSIT[c.situacao],f=jaContato(c),[ab,setAb]=(0,j.useState)(!1),e=jaEtapa(c),id=`ja-${c.app}-${c.id}`;
return pfE(`div`,{className:`list-row ja-linha`},pfE(`button`,{type:`button`,className:`ja-info ja-abrir`,"aria-expanded":ab,"aria-controls":id,onClick:()=>setAb(!ab)},pfE(`span`,{className:`ja-nome`},pfE(`strong`,null,c.nome),pfE(ac,{tone:tom},rot),pfE(`svg`,{className:`ja-seta`,viewBox:`0 0 24 24`,width:18,height:18,fill:`none`,stroke:`currentColor`,strokeWidth:2,"aria-hidden":!0},pfE(`path`,{d:`m6 9 6 6 6-6`}))),
pfE(`span`,{className:`meta`},[jaAPP[c.app],c.plano!==rot&&c.plano+(c.mensalidade!==null?` ${pfR(c.mensalidade)}`:``),c.cidade].filter(Boolean).join(` · `)),
e&&pfE(`span`,{className:`ja-uso ${e}`},jaResumo(c)),
pfE(`span`,{className:c.situacao===`atrasado`?`ja-bad`:`muted`,style:{fontSize:13}},jaDetalhe(c)),
c.semStripe&&pfE(`span`,{className:`ja-warn`,style:{fontSize:12.5}},`Não achei o pagamento na Stripe. Vale conferir.`)),
ab&&pfE(`div`,{id,className:`ja-ficha`},c.uso?pfE(j.Fragment,null,pfE(`p`,null,pfE(`b`,null,`Último uso: `),jaQuando(c.uso.ultimo),pfE(`span`,{className:`muted`},` · entrou em ${jaDia(c.criadoEm)}`)),
pfE(`ul`,null,jaPASSOS[c.app].map(([k,n])=>{let q=c.uso.itens[k]||0;return pfE(`li`,{key:k,className:q?`sim`:`nao`},pfE(`span`,{className:`ja-marca`,"aria-hidden":!0},q?`✓`:`–`),pfE(`span`,null,n),pfE(`b`,null,q||`Não`))})),
c.uso.feitoEm&&pfE(`p`,{className:`muted`},`${c.app===`veio`?`Último orçamento`:`Última reserva`}: ${jaQuando(c.uso.feitoEm)}`)):pfE(`p`,{className:`muted`},`Ainda não tenho os dados de uso desta conta.`),
c.email&&pfE(`p`,{className:`muted`,style:{overflowWrap:`anywhere`}},c.email)),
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
/* ---- suporte do VEIO: a assistente responde primeiro; quem pede uma pessoa aparece aqui ---- */
var jaQUEM={cliente:`Cliente`,ia:`Assistente`,dono:`Você`};
function jaHora(d){let h=new Date(d).toLocaleTimeString(`pt-BR`,{...jaTZ,hour:`2-digit`,minute:`2-digit`}),q=jaHa(d);return q===`hoje`?h:`${q}, ${h}`}
function jaEspera(c){return c.status===`pessoa`&&c.novas>0}
function jaSup(acao,x){return jaPedir(`/api/suporte`,{acao,...x})}
function jaFio({c,voltar,mudou}){let [ms,setMs]=(0,j.useState)(null),[t,setT]=(0,j.useState)(``),[erro,setErro]=(0,j.useState)(``),[indo,setIndo]=(0,j.useState)(``),cx=(0,j.useRef)(null);
let ler=(0,j.useCallback)(async()=>{try{let d=await jaSup(`ver`,{id:c.id});setMs(d.mensagens),setErro(``)}catch(e){setErro(e.message)}},[c.id]);
(0,j.useEffect)(()=>{ler().then(mudou);let r=setInterval(()=>{document.visibilityState===`visible`&&ler()},6e3);return()=>clearInterval(r)},[ler]);
let ult=ms&&ms.length?ms[ms.length-1].id:0;(0,j.useEffect)(()=>{let e=cx.current;e&&(e.scrollTop=e.scrollHeight)},[ult]);
let fazer=(n,f)=>async()=>{if(indo)return;setIndo(n),setErro(``);try{await f()}catch(e){setErro(e.message)}finally{setIndo(``)}};
let mandar=fazer(`mandar`,async()=>{let v=t.trim();if(!v)return;await jaSup(`responder`,{id:c.id,texto:v}),setT(``),await ler(),mudou()}),
encerrar=fazer(`encerrar`,async()=>{await jaSup(`encerrar`,{id:c.id}),mudou(),voltar(),D.success(`Conversa encerrada`)});
let z=jaContato({...c,app:`veio`},`Olá! Aqui é o Guilherme, do VEIO. Vi sua mensagem na Ajuda do app. `);
return pfE(`section`,{className:`card`},pfE(`div`,{className:`section-head`},pfE(`div`,{style:{minWidth:0}},pfE(`h2`,{className:`section-title`,style:{overflowWrap:`anywhere`}},c.nome),pfE(`div`,{className:`meta`,style:{overflowWrap:`anywhere`}},c.email)),pfE(K,{size:`sm`,variant:`ghost`,onClick:voltar},`Voltar`)),
pfE(`div`,{className:`ja-fio`,ref:cx,role:`log`,"aria-label":`Conversa`,tabIndex:0},ms===null?pfE(`p`,{className:`muted`},erro?``:`Abrindo…`):ms.map(m=>m.autor===`sistema`?pfE(`p`,{key:m.id,className:`ja-fio-nota`},m.texto===`Chamei o Guilherme. A resposta dele aparece aqui.`?`Pediu uma pessoa`:m.texto):pfE(`div`,{key:m.id,className:`ja-fala ${m.autor}`},pfE(`small`,null,`${jaQUEM[m.autor]} · ${jaHora(m.criado_em)}`),pfE(`p`,null,m.texto)))),
erro&&pfE(`p`,{className:`ja-bad`,role:`alert`,style:{margin:`0 0 10px`,fontSize:13.5}},erro),
pfE(`textarea`,{className:`input ja-resposta`,rows:3,maxLength:2e3,value:t,onChange:e=>setT(e.target.value),placeholder:`Escreva sua resposta`,"aria-label":`Sua resposta`}),
pfE(`p`,{className:`muted`,style:{margin:`8px 0 12px`,fontSize:13}},`A resposta aparece na Ajuda do VEIO. Depois que você responde, a assistente para de falar nesta conversa.`),
pfE(`div`,{className:`row wrap`},pfE(K,{variant:`primary`,onClick:mandar,loading:indo===`mandar`,disabled:!t.trim()},`Responder`),z&&pfE(`a`,{className:`btn`,style:{textDecoration:`none`},href:z[0],target:`_blank`,rel:`noopener noreferrer`},z[1]),c.status!==`resolvida`&&pfE(K,{variant:`ghost`,onClick:encerrar,loading:indo===`encerrar`},`Encerrar`)))}
function jaSuporte({lista:l,erro,mudou}){let [id,setId]=(0,j.useState)(null),c=l&&l.find(x=>x.id===id);
if(c)return pfE(jaFio,{key:c.id,c,mudou,voltar:()=>setId(null)});
return pfE(`section`,{className:`card`},pfE(`div`,{className:`section-head`},pfE(`h2`,{className:`section-title`},`Pedidos de ajuda do VEIO`)),erro&&pfE(`p`,{className:`ja-bad`,role:`alert`},erro),
l===null?!erro&&pfE(`p`,{className:`muted`},`Buscando as conversas…`):l.length?pfE(`div`,{className:`list`},l.map(x=>{let e=jaEspera(x),s=e?[`Esperando você`,`bad`]:x.status===`pessoa`?[`Respondida`,`good`]:x.status===`ia`?[`Com a assistente`,`neutral`]:[`Encerrada`,`muted`];
return pfE(`div`,{key:x.id,className:`list-row ja-linha`},pfE(`button`,{type:`button`,className:`ja-info ja-abrir`,onClick:()=>setId(x.id)},pfE(`span`,{className:`ja-nome`},pfE(`strong`,null,x.nome),pfE(ac,{tone:s[1]},s[0])),
x.ultima&&pfE(`span`,{className:`ja-previa`},`${jaQUEM[x.ultima.autor]}: ${x.ultima.texto}`),pfE(`span`,{className:`muted`,style:{fontSize:13}},jaHora(x.atualizado_em))))})):pfE(ic,{title:`Ninguém pediu ajuda por enquanto`,text:`Quando alguém usar a Ajuda do VEIO, a conversa aparece aqui.`}))}
function jaPagina(){let[ver,setVer]=(0,j.useState)(`clientes`),[sup,setSup]=(0,j.useState)(null),[supErro,setSupErro]=(0,j.useState)(``),esperaAntes=(0,j.useRef)(0),[avL,setAvL]=(0,j.useState)(!1),[avA,setAvA]=(0,j.useState)(!1),[d,setD]=(0,j.useState)(jaCache),[erro,setErro]=(0,j.useState)(``),[indo,setIndo]=(0,j.useState)(!1),[app,setApp]=(0,j.useState)(`todos`),[g,setG]=(0,j.useState)(null),[b,setB]=(0,j.useState)(``),ocup=(0,j.useRef)(!1),dono=jaDono;
let ir=(0,j.useCallback)(async()=>{if(ocup.current)return;ocup.current=!0,setIndo(!0),setErro(``);try{jaCache=await jaBuscar(),setD(jaCache)}catch(e){setErro(e.message)}finally{ocup.current=!1,setIndo(!1)}},[]);
let verSup=(0,j.useCallback)(async()=>{try{let {conversas:c}=await jaSup(`listar`),n=c.filter(jaEspera).length;setSup(c),setSupErro(``);n>esperaAntes.current&&setVer(`suporte`);esperaAntes.current=n}catch(e){setSupErro(e.message)}},[]);
(0,j.useEffect)(()=>{if(!dono)return;ir(),verSup();let v=()=>{document.visibilityState===`visible`&&(ir(),verSup())},r=setInterval(()=>{document.visibilityState===`visible`&&verSup()},3e4);return document.addEventListener(`visibilitychange`,v),()=>{clearInterval(r),document.removeEventListener(`visibilitychange`,v)}},[dono,ir,verSup]);
if(!dono)return pfE(ic,{title:`Página restrita`,text:`Só o Proprietário vê esta parte.`});
let topo=pfE(nc,{title:`Meus Apps`,subtitle:d?`Clientes do VEIO e do BRINCAZ · atualizado às ${new Date(d.geradoEm).toLocaleTimeString(`pt-BR`,{...jaTZ,hour:`2-digit`,minute:`2-digit`})}`:`Clientes do VEIO e do BRINCAZ.`,actions:pfE(j.Fragment,null,avL&&pfE(K,{"aria-expanded":avA,onClick:()=>setAvA(!avA)},`Avisos no celular`),pfE(K,{loading:indo,onClick:ir},`Atualizar`))}),
aviso=erro&&pfE(`div`,{className:`card ja-erro`,role:`alert`},erro,d&&` Os números abaixo são da última atualização.`);
if(!d)return pfE(j.Fragment,null,topo,aviso||pfE(`div`,{className:`card muted`},`Buscando seus clientes…`));
let reais=d.clientes.filter(c=>!c.sua&&(app===`todos`||c.app===app)),n=s=>reais.filter(c=>c.situacao===s).length,dev=reais.reduce((t,c)=>t+c.devendo,0),mes=reais.reduce((t,c)=>t+(c.situacao===`ativo`&&c.mensalidade||0),0),vit=app===`todos`?d.vitalicios.veio+d.vitalicios.brincaz:d.vitalicios[app],av=d.avisos.filter(a=>app===`todos`||a.app===app),q=jaLimpo(b.trim()),
l=reais.filter(c=>(!g||c.situacao===g)&&(!q||jaLimpo(`${c.nome} ${c.cidade||``} ${c.email||``}`).includes(q))).sort((x,y)=>jaPESO[x.situacao]-jaPESO[y.situacao]||y.criadoEm.localeCompare(x.criadoEm));
let avs=(d.avaliacoes||[]).filter(a=>app===`todos`||a.app===app),nov=avs.filter(a=>!a.sua&&a.status===`nova`).length,esp=(sup||[]).filter(jaEspera).length;
return pfE(j.Fragment,null,topo,aviso,pfE(jaAvisos,{aberto:avA,fechar:()=>setAvA(!1),avisar:setAvL}),
pfE(`div`,{style:{marginBottom:16}},pfE(sc,{value:app,onChange:setApp,label:`Escolher app`,options:[{value:`todos`,label:`Todos`},{value:`veio`,label:`VEIO`},{value:`brincaz`,label:`BRINCAZ`}]})),
pfE(`div`,{style:{marginBottom:16}},pfE(sc,{value:ver,onChange:setVer,label:`Escolher o que ver`,options:[{value:`clientes`,label:`Clientes`},{value:`avaliacoes`,label:nov?`Avaliações (${nov})`:`Avaliações`},{value:`suporte`,label:esp?`Suporte (${esp})`:`Suporte`}]})),
ver===`suporte`?pfE(jaSuporte,{lista:sup,erro:supErro,mudou:verSup}):ver===`avaliacoes`?pfE(jaAvaliacoes,{lista:avs}):pfE(j.Fragment,null,
pfE(`div`,{className:`stats ja-stats`,role:`group`,"aria-label":`Filtrar por situação`},jaGRUPOS.map(([k,nome])=>pfE(`button`,{key:k,type:`button`,className:`stat ${k===`atrasado`&&n(k)?`ja-tem`:``}`,"aria-pressed":g===k,onClick:()=>setG(g===k?null:k)},pfE(`span`,{className:`stat-label`},nome),pfE(`span`,{className:`stat-value`},n(k)),pfE(`span`,{className:`stat-hint`},k===`atrasado`?n(k)?`${pfR(dev)} em aberto`:`Ninguém devendo`:`\u00a0`)))),
reais.some(c=>c.uso)&&pfE(`div`,{className:`stats ja-stats`},pfE(rc,{label:app===`veio`?`Fizeram orçamento`:app===`brincaz`?`Tiveram reserva`:`Usaram de verdade`,value:`${reais.filter(c=>jaEtapa(c)===`usou`).length} de ${reais.length}`,hint:app===`todos`?`Orçamento ou reserva`:null}),pfE(rc,{label:`Só criaram a conta`,value:`${reais.filter(c=>jaEtapa(c)===`parou`).length} de ${reais.length}`,hint:app===`todos`?`Não cadastraram nada`:null})),
pfE(`div`,{className:`stats ja-stats`},pfE(rc,{label:`Mensalidades por mês`,value:pfR(mes)}),pfE(rc,{label:`Vitalícios, total vendido`,value:pfR(vit)})),
av.length>0&&pfE(`section`,{className:`card ja-avisos`},pfE(`div`,{className:`section-head`},pfE(`h2`,{className:`section-title`},`Para conferir`)),av.map((a,i)=>pfE(`p`,{key:i},a.texto,a.contato&&pfE(`span`,{className:`muted`},` `+a.contato)))),
pfE(`section`,{className:`card`},pfE(`div`,{className:`section-head`},pfE(`h2`,{className:`section-title`},g?jaGRUPOS.find(x=>x[0]===g)[1]:`Todos os clientes`),g&&pfE(K,{size:`sm`,variant:`ghost`,onClick:()=>setG(null)},`Ver todos`)),
pfE(`input`,{className:`input`,type:`search`,placeholder:`Buscar por nome, cidade ou e-mail`,"aria-label":`Buscar cliente`,value:b,onChange:e=>setB(e.target.value)}),
l.length?pfE(`div`,{className:`list`,style:{marginTop:8}},l.map(c=>pfE(jaLinha,{key:c.app+c.id,c}))):pfE(ic,{title:b?`Nenhum cliente com essa busca`:`Nenhum cliente aqui por enquanto`}))))}

