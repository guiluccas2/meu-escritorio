// Agenda: “📆 Programados” dos lembretes de WhatsApp começa fechado (e continua aberto se o usuário abrir);
// “📞 Contatos a fazer”: lead sem data de contato aparece só em Em atendimento / Aguardando cliente / Proposta enviada / Follow-up
const {chromium}=require('playwright');const path=require('path');const ERR=[];
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:900}});
await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+path.resolve(__dirname,'..','index.html'));await p.waitForTimeout(600);
await p.evaluate(()=>{const c=upsert('pessoas',{nome:'Ana Cliente',tipo:'Cliente',pasta:'P0001',telefone:'(14) 99999-0001'});
  upsert('prazos',{tipo:'Audiência',titulo:'Audiência UNA',pessoaId:c.id,data:addDays(today(),20),hora:'10:00',
    lembretes:[{id:'lb1',canal:'whats',n:7,unid:'d',hora:'09:00',dest:['cliente'],msg:'Olá'}]});
  ['Em atendimento','Reunião agendada','Aguardando cliente','Proposta enviada','Follow-up','Fechado','Perdido'].forEach(s=>upsert('leads',{nome:'Lead '+s,status:s}));
  upsert('leads',{nome:'Lead Longe',status:'Aguardando cliente',proximoContato:addDays(today(),30)});save();});
await p.evaluate(()=>go('#/agenda'));await p.waitForTimeout(400);
const d=await p.evaluate(()=>{const x=document.querySelector('#view .lbProg');return x?{open:x.open}:null;});console.log('programados:',d);
if(!d)ERR.push('sem a lista Programados');else if(d.open)ERR.push('Programados deveria começar fechado');
if(d){await p.click('#view .lbProg summary');await p.waitForTimeout(100);await p.evaluate(()=>render());await p.waitForTimeout(300);
  const ab=await p.evaluate(()=>document.querySelector('#view .lbProg').open);if(!ab)ERR.push('Programados fechou sozinho ao redesenhar');}
await p.evaluate(()=>go('#/'));await p.waitForTimeout(400);
const txt=await p.evaluate(()=>(document.getElementById('cardContatos')||document.body).textContent);
const deve=['Em atendimento','Aguardando cliente','Proposta enviada','Follow-up'],nao=['Reunião agendada','Fechado','Perdido'];
deve.forEach(s=>{if(!txt.includes('Lead '+s))ERR.push('faltou lead sem data em '+s);});
nao.forEach(s=>{if(txt.includes('Lead '+s))ERR.push('não devia aparecer lead sem data em '+s);});
if(txt.includes('Lead Longe'))ERR.push('lead com contato daqui a 30 dias não devia aparecer');
// lista de processos nos formulários (Vínculos): pasta em ordem crescente, ativos primeiro
const ord=await p.evaluate(()=>{const a=upsert('pessoas',{nome:'Zé',tipo:'Cliente',pasta:'P0140'}),b2=upsert('pessoas',{nome:'Bia',tipo:'Cliente',pasta:'P0019'}),c=upsert('pessoas',{nome:'Caio',tipo:'Cliente',pasta:'P0001'});
  upsert('processos',{titulo:'A',clienteId:a.id,seq:1,status:'Ativo'});upsert('processos',{titulo:'B',clienteId:b2.id,seq:6,status:'Ativo'});
  upsert('processos',{titulo:'C',clienteId:c.id,seq:11,status:'Ativo'});upsert('processos',{titulo:'D',clienteId:c.id,seq:2,status:'Ativo'});
  return procOpts().map(o=>o.t.slice(0,8));});
console.log('ordem:',ord);if(ord.join()!=='P0001.2 ,P0001.11,P0019.6 ,P0140.1 '.replace(/ /g,'')&&ord.map(x=>x.trim().split(' ')[0]).join()!=='P0001.2,P0001.11,P0019.6,P0140.1')ERR.push('processos fora da ordem de pasta: '+ord);
await b.close();console.log('ERROS',[...ERR,...errs]);})();
