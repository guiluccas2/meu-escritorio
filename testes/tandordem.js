// Ordem das movimentações do mesmo dia = ordem do site do tribunal (ex.: TJSP: Conclusos para Sentença → Homologada a Transação → Remetido ao DJE).
// Lista colada com a mais recente primeiro (e-SAJ) ou a mais antiga primeiro; confirmar vira andamento na mesma ordem; colar de novo acerta registros antigos sem ordem.
const {chromium}=require('playwright');const path=require('path');const ERR=[];
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:1000}});
await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+path.resolve(__dirname,'..','index.html'));await p.waitForTimeout(700);
const r=await p.evaluate(async()=>{const espera=ms=>new Promise(r=>setTimeout(r,ms));
  const c=upsert('pessoas',{nome:'Cliente Teste',tipo:'Cliente',pasta:'P0001'});
  const N1='1002345-12.2025.8.26.0100',N2='1009999-12.2025.8.26.0100';
  const a=upsert('processos',{numero:N1,pessoaId:c.id,status:'Ativo'}),b2=upsert('processos',{numero:N2,pessoaId:c.id,status:'Ativo'});save();
  const L=(n,d,t)=>JSON.stringify({numero:n,data:d,descricao:t});
  // como no TJSP: a mais recente primeiro
  const site=[L(N1,'2026-12-03','Certidão de Publicação Expedida'),L(N1,'2026-12-02','Remetido ao DJE'),L(N1,'2026-12-02','Homologada a Transação de Acordo ExtraJudicial'),L(N1,'2026-12-02','Conclusos para Sentença'),L(N1,'2026-12-01','Juntada de Petição')];
  // outro processo colado na ordem inversa (a mais antiga primeiro)
  const asc=[L(N2,'2026-11-30','Distribuído'),L(N2,'2026-12-02','Conclusos para Despacho'),L(N2,'2026-12-02','Despacho Proferido'),L(N2,'2026-12-02','Remetido ao DJE')];
  navImportar([...site,...asc].join('\n'));
  const ordMov=pid=>{go('#/publicacoes');return db.monitor.filter(m=>m.processoId===pid&&m.status==='nova').sort(byAndDesc).map(m=>m.titulo);};
  const mov1=ordMov(a.id);
  movConfirmarLista(db.monitor.filter(m=>m.status==='nova'));await espera(100);
  const tela=async pid=>{go('#/processo/'+pid);await espera(150);document.querySelector('[data-act="tab"][data-tab="and"]')?.click();await espera(150);
    return [...document.querySelectorAll('#view .tl-item.and .tl-body')].map(e=>e.textContent.trim());};
  const t1=await tela(a.id),t2=await tela(b2.id);
  // registros antigos sem ordem (como os já importados): colar de novo acerta
  db.andamentos.filter(x=>x.processoId===a.id).forEach(x=>delete x.ordem);db.monitor.forEach(x=>delete x.ordem);
  const antes=await tela(a.id);
  const rr=navImportar(site.join('\n'));const depois=await tela(a.id);
  return {mov1,t1,t2,antes,depois,rr:{novos:rr.novos,rep:rr.repetidos,reord:rr.reordenados}};});
const esperado=['Certidão de Publicação Expedida','Remetido ao DJE','Homologada a Transação de Acordo ExtraJudicial','Conclusos para Sentença','Juntada de Petição'];
const ok=(l,e)=>JSON.stringify(l.map(x=>e.find(y=>x.startsWith(y))||x))===JSON.stringify(e);
if(!ok(r.mov1,esperado))ERR.push('Movimentações fora de ordem: '+JSON.stringify(r.mov1));
if(!ok(r.t1,esperado))ERR.push('andamentos fora de ordem: '+JSON.stringify(r.t1));
const esp2=['Remetido ao DJE','Despacho Proferido','Conclusos para Despacho','Distribuído'];
if(!ok(r.t2,esp2))ERR.push('lista crescente fora de ordem: '+JSON.stringify(r.t2));
if(r.rr.novos!==0||r.rr.rep!==5||!r.rr.reord)ERR.push('colar de novo: '+JSON.stringify(r.rr));
if(!ok(r.depois,esperado))ERR.push('colar de novo não acertou: '+JSON.stringify(r.depois));
if(errs.length)ERR.push('erros: '+errs.join(' | '));
console.log('antes de colar de novo:',JSON.stringify(r.antes.map(x=>x.slice(0,25))));
console.log('ERROS',JSON.stringify(ERR));await b.close();})();
