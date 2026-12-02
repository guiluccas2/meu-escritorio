// Barra fixa das listas (pesquisa + opções sempre à vista ao rolar; no celular encolhe para só a pesquisa) e fonte 12 pt na impressão/Word das publicações
const {chromium,devices}=require('playwright');const fs=require('fs');const seed=fs.readFileSync(__dirname+'/seed2.js','utf8');const SS=require('os').tmpdir()+'/';
(async()=>{const b=await chromium.launch();const errs=[];
const abrir=async opt=>{const ctx=await b.newContext(opt);await ctx.route('https://**',r=>r.abort());const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 await p.goto('file://'+require('path').resolve(__dirname,'..','index.html'));await p.waitForTimeout(600);await p.evaluate(()=>{window.rolar=y=>{document.body.scrollTop=y;document.scrollingElement.scrollTop=y;window.scrollTo(0,y);};});await p.evaluate(`(function(){const t=today();${seed}})()`);
 await p.evaluate(()=>{for(let i=0;i<120;i++)db.processos.push({id:'pf'+i,clienteId:db.pessoas[0].id,seq:String(50+i),titulo:'Ação teste '+i,status:'Ativo',numero:''});save();});await p.waitForTimeout(200);return p;};
// --- computador
let p=await abrir({viewport:{width:1280,height:800}});
for(const v of ['processos','pessoas','conversas','agenda','servicos','financeiro']){await p.evaluate(v=>go('#/'+v),v);await p.waitForTimeout(250);
 const r=await p.evaluate(()=>{const w=document.querySelector('#view .fixaTopo');if(!w)return 'sem bloco fixo';const busca=w.querySelector('input[type=search],input[data-f$=".q"]');rolar(1e6);
  const topo=document.querySelector('header.top').getBoundingClientRect().bottom,rr=w.getBoundingClientRect();return {busca:!!busca,topo:Math.round(topo),bloco:Math.round(rr.top),alt:Math.round(rr.height),rolou:(document.body.scrollTop||document.scrollingElement.scrollTop||scrollY)>0,linhas:document.querySelectorAll('#list tr').length};});
 const ok=typeof r==='object'&&r.busca&&(!r.rolou||Math.abs(r.bloco-r.topo)<=2);console.log(v.padEnd(11),ok?'ok':'❌',JSON.stringify(r));if(!ok)errs.push('fixo '+v);}
// processos: Exibição, Selecionar e Relatório ficam no bloco fixo
await p.evaluate(()=>go('#/processos'));await p.waitForTimeout(250);
const proc=await p.evaluate(()=>{const w=document.querySelector('#view .fixaTopo');rolar(1e6);return ['cvConfig','xSelTodos','xRelTodos','newProc'].every(a=>w&&w.querySelector(`[data-act="${a}"]`)&&w.querySelector(`[data-act="${a}"]`).getBoundingClientRect().top>=0);});
console.log('processos: botões no bloco fixo',proc?'ok':'❌');if(!proc)errs.push('botões processos');
if(process.env.FOTOS)await p.screenshot({path:SS+'fixo_pc.png'});
// --- fonte 12 pt (publicação avulsa e lista)
const fz=await p.evaluate(()=>{const it={id:'m1',numero:'1000000-00.2024.8.26.0100',titulo:'Intimação',texto:'Texto da publicação',data:today()};const h=pubHtml(it);
 const l=relDoc({titulo:'Publicações',linhas:[{it,pr:null}],colunas:PUB_COLS,fonte:12}),d=relDoc({titulo:'X',linhas:[1],colunas:[['a',()=>1]]});
 return {avulsa:/body\{font:12pt\/1\.5 Arial/.test(h),lista:/body\{font:12pt/.test(l)&&/td\{[^}]*font-size:12pt/.test(l),outros:/body\{font:11px/.test(d),fonte:REL_FONTES.pubs().fonte};});
console.log('fonte 12 pt',JSON.stringify(fz));if(!(fz.avulsa&&fz.lista&&fz.outros&&fz.fonte===12))errs.push('fonte');
// --- celular: ao rolar, só a pesquisa fica (não cobre a tela)
p=await abrir({...devices['iPhone 13']});
for(const v of ['processos','pessoas','agenda']){await p.evaluate(v=>go('#/'+v),v);await p.waitForTimeout(250);
 const antes=await p.evaluate(()=>document.querySelector('#view .fixaTopo').getBoundingClientRect().height);
 await p.evaluate(()=>rolar(1e6));await p.waitForTimeout(150);
 const r=await p.evaluate(()=>{const w=document.querySelector('#view .fixaTopo'),i=w.querySelector('input[type=search]');return {preso:w.classList.contains('preso'),alt:Math.round(w.getBoundingClientRect().height),buscaVisivel:!!i&&i.getBoundingClientRect().height>0,sw:document.documentElement.scrollWidth,W:innerWidth};});
 const ok=r.preso&&r.buscaVisivel&&r.alt<=80&&r.sw<=r.W;console.log(('cel '+v).padEnd(14),ok?'ok':'❌','antes',Math.round(antes),JSON.stringify(r));if(!ok)errs.push('cel '+v);
 if(process.env.FOTOS)await p.screenshot({path:SS+'fixo_cel_'+v+'.png'});
 await p.evaluate(()=>rolar(0));await p.waitForTimeout(150);const volta=await p.evaluate(()=>!document.querySelector('#view .fixaTopo').classList.contains('preso'));if(!volta)errs.push('cel volta '+v);}
console.log('ERROS',errs);await b.close();})();
