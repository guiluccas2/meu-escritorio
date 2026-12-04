// Lead → cliente: “já está cadastrado?” (criar ficha nova × ligar à ficha existente, com sugestão pelo telefone/nome)
// · Mesclar fichas duplicadas: sugestões, vínculos (processos, partes, conversas, compromissos, financeiro, leads, horas, chaves em meta),
//   dados vazios completados, nº de processo repetido renumerado, backup antes, busca pela pasta antiga · 390 px
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');const seed=fs.readFileSync(__dirname+'/seed2.js','utf8');const ERR=[];
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message+' '+(e.stack||'').split('\n')[1]));p.on('dialog',d=>d.accept());
await p.goto('file://'+path.resolve(__dirname,'..','index.html'));await p.waitForTimeout(600);await p.evaluate(`(function(){const t=today();${seed}})()`);
const larg=async()=>p.evaluate(()=>{let m=0;document.querySelectorAll('#modal *').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&r.right>m)m=r.right;});return Math.round(m);});
// 1) lead que já é cliente (mesmo telefone): sugere a ficha e liga sem criar outra
const r1=await p.evaluate(()=>{const l=upsert('leads',{nome:'Eduardo S.',telefone:'11988881111',email:'edu@x.com',origem:'Google',status:'Proposta enviada'});
  upsert('conversas',{leadId:l.id,dataHora:nowLocal(),assunto:'Contato inicial',relato:'oi'});window._L=l.id;window._nP=db.pessoas.length;convertLead(l.id);
  return {modo:document.querySelector('[name=modo]:checked')?.value,sel:mForm.elements.pessoaId.value,ed:MP.ed.id,sug:!!document.querySelector('.cvParec')};});
console.log('lead já cadastrado:',r1);if(r1.modo!=='existe'||r1.sel!==r1.ed||!r1.sug)ERR.push('não sugeriu a ficha existente');
const L1=await larg();if(L1>390)ERR.push('converter lead passa de 390 px: '+L1);
await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(300);
const r2=await p.evaluate(()=>{const l=byId('leads',_L),pe=byId('pessoas',MP.ed.id);return {n:db.pessoas.length-_nP,pid:l.pessoaId===pe.id,st:l.status,conv:db.conversas.filter(c=>c.leadId===l.id).every(c=>c.pessoaId===pe.id),email:pe.email,orig:pe.origem,hash:location.hash};});
console.log('ligado:',r2);if(r2.n!==0||!r2.pid||r2.st!=='Fechado'||!r2.conv||r2.email!=='edu@x.com'||r2.orig!=='Google')ERR.push('ligar à ficha existente: '+JSON.stringify(r2));
// 2) lead novo (sem parecido): cria a ficha
const r3=await p.evaluate(()=>{const l=upsert('leads',{nome:'Zuleica Novaes',telefone:'21900001111',status:'Fechado'});window._L2=l.id;window._nP=db.pessoas.length;convertLead(l.id);
  return {modo:document.querySelector('[name=modo]:checked')?.value,vis:mForm.elements.pessoaId.closest('.fld').style.display};});
if(r3.modo!=='novo'||r3.vis!=='none')ERR.push('lead sem parecido deveria começar em “criar ficha”: '+JSON.stringify(r3));
await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(300);
const r4=await p.evaluate(()=>{const l=byId('leads',_L2),pe=byId('pessoas',l.pessoaId);return {n:db.pessoas.length-_nP,nome:pe&&pe.nome,pasta:pe&&pe.pasta};});
console.log('criado:',r4);if(r4.n!==1||r4.nome!=='Zuleica Novaes'||!r4.pasta)ERR.push('criar ficha a partir do lead');
// 3) mesclar: ficha duplicada de Higor com processo seq 1, parte em outro processo, conversa, compromisso, financeiro, horas, chave em meta
const r5=await p.evaluate(()=>{const hi=MP.hi,d=upsert('pessoas',{nome:'Higor  Barros',tipo:'Cliente',pasta:'P0999',telefone:'(11) 91234-0000',email:'higor@x.com',doc:'',rg:'12.345.678-9',obs:'Veio pelo site',tags:['t1']});
  const pr=upsert('processos',{titulo:'Outro caso',clienteId:d.id,status:'Ativo',seq:'1',partes:[{pessoaId:d.id,polo:'ativo'}],testemunhas:[]});
  const pr2=MP.p1;pr2.partes=[{pessoaId:d.id,polo:'passivo'},{pessoaId:hi.id,polo:'passivo'}];
  upsert('conversas',{pessoaId:d.id,dataHora:nowLocal(),assunto:'x',relato:'y'});upsert('prazos',{titulo:'Ligar',tipo:'Tarefa',data:today(),pessoaId:d.id});
  upsert('financeiro',{pessoaId:d.id,descricao:'Consulta',valor:100,vencimento:today(),natureza:'receber'});upsert('horas',{pessoaId:d.id,min:30,data:today()});
  upsert('leads',{nome:'Higor',pessoaId:d.id,status:'Fechado'});db.meta.mescTeste={[d.id]:'x'};
  window._D=d.id;window._PR=pr.id;return {sug:mescParecidos().some(x=>[x.a,x.b].includes(d.id)&&[x.a,x.b].includes(hi.id))};});
if(!r5.sug)ERR.push('não sugeriu o par duplicado (nome)');
await p.evaluate(()=>{go('#/pessoas');});await p.waitForTimeout(250);
if(!(await p.$('[data-act="pesMesclar"]')))ERR.push('botão Mesclar duplicados na lista');
await p.click('[data-act="pesMesclar"]');await p.waitForTimeout(250);
await p.evaluate(()=>{const bt=[...document.querySelectorAll('[data-ma]')].find(x=>[x.dataset.ma,x.dataset.mb].includes(_D));bt.click();});
const pv=await p.evaluate(()=>({m:mForm.elements.manter.value,j:mForm.elements.juntar.value,prev:document.getElementById('mescPrev').textContent}));
console.log('prévia:',pv.prev.slice(0,200));if(pv.m!==await p.evaluate(()=>MP.hi.id)||pv.j!==await p.evaluate(()=>_D))ERR.push('“usar” não escolheu a ficha com mais vínculos para ficar');
if(!/Telefone/.test(pv.prev)||!/Pasta/.test(pv.prev))ERR.push('prévia não mostrou dados diferentes');
const L2=await larg();console.log('largura mesclar:',L2);if(L2>390)ERR.push('mesclar passa de 390 px');
await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(800);
const r6=await p.evaluate(async()=>{const h=MP.hi.id,pe=byId('pessoas',h),pr=byId('processos',_PR);const s=JSON.stringify(db);
  const bks=(await bkListar()).map(x=>x.motivo);
  return {sumiu:!byId('pessoas',_D),resto:s.includes(_D),cli:pr.clienteId===h,seq:pr.seq,cod:pr.codAnterior,partes:MP.p1.partes.length,
    conv:db.conversas.some(c=>c.pessoaId===h&&c.assunto==='x'),prz:db.prazos.some(x=>x.titulo==='Ligar'&&x.pessoaId===h),fin:db.financeiro.some(x=>x.descricao==='Consulta'&&x.pessoaId===h),
    hor:db.horas.some(x=>x.pessoaId===h),lead:db.leads.some(x=>x.nome==='Higor'&&x.pessoaId===h),meta:db.meta.mescTeste[h],
    email:pe.email,rg:pe.rg,tel:telsDe(pe).map(t=>digits(t.numero)).join(','),obs:pe.obs,tags:(pe.tags||[]).join(','),mesc:JSON.stringify(pe.mescladoDe),
    bk:bks.some(m=>/^antes de mesclar/.test(m))};});
console.log('mesclado:',r6);
if(!r6.sumiu||r6.resto)ERR.push('ficha juntada ainda existe/referenciada');if(!r6.cli||r6.seq!=='2'||!/P0999\.1/.test(r6.cod||''))ERR.push('processo da ficha juntada: '+r6.cli+' '+r6.seq+' '+r6.cod);
if(r6.partes!==1)ERR.push('partes duplicadas no processo: '+r6.partes);
if(!r6.conv||!r6.prz||!r6.fin||!r6.hor||!r6.lead||r6.meta!=='x')ERR.push('vínculos não passaram');
if(r6.email!=='higor@x.com'||r6.rg!=='12.345.678-9'||!/912340000/.test(r6.tel)||!/Veio pelo site/.test(r6.obs)||r6.tags!=='t1')ERR.push('dados não completados');
if(!r6.bk)ERR.push('sem backup antes de mesclar');
await p.evaluate(()=>{F.pes.q='999';go('#/pessoas');});await p.waitForTimeout(300);
const ach=await p.evaluate(()=>document.querySelector('#list').textContent.includes('Higor Barros'));if(!ach)ERR.push('busca pela pasta antiga não achou');
await p.evaluate(()=>go('#/pessoa/'+MP.hi.id));await p.waitForTimeout(250);const bf=await p.evaluate(()=>[location.hash,!!document.querySelector('[data-act="pesMesclar"][data-id]')]);if(!bf[1])ERR.push('botão Mesclar na ficha '+bf[0]);

console.log('ERROS',[...ERR,...errs]);await b.close();})();
