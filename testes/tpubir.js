// Aviso “📰 publicação(ões) nova(s) neste processo · Ver ›” na ficha do processo: leva direto às publicações daquele processo
// (aba Publicações, rola até a primeira e destaca só as dele); movimentações → aba Movimentações com o card do processo destacado;
// sair da tela limpa o destaque · 390 px
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');const seed=fs.readFileSync(__dirname+'/seed2.js','utf8');const ERR=[];
(async()=>{const b=await chromium.launch();
for(const W of [1280,390]){
const ctx=await b.newContext({viewport:{width:W,height:800}});await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+path.resolve(__dirname,'..','index.html'));await p.waitForTimeout(600);await p.evaluate(`(function(){const t=today();${seed}})()`);
const ids=await p.evaluate(()=>{const ps=db.processos.filter(x=>!x.servico&&x.numero);const alvo=ps[1],outro=ps[0];const t='Fica V. Sa. intimado para se manifestar no prazo de 15 dias. '.repeat(8);
  db.monitor=db.monitor.filter(m=>m.status!=='nova');
  for(let i=0;i<12;i++)db.monitor.push({id:'o'+i,tipo:'publicacao',status:'nova',numero:outro.numero,tribunal:'TJSP',data:addDays(today(),-20+i),texto:t+i,fonte:'DJEN'});
  db.monitor.push({id:'alvo1',tipo:'publicacao',status:'nova',numero:alvo.numero,tribunal:'TJSP',data:addDays(today(),-1),texto:t,fonte:'DJEN'});
  db.monitor.push({id:'alvoMov',tipo:'movimento',status:'nova',numero:alvo.numero,tribunal:'TJSP',data:addDays(today(),-1),titulo:'Conclusos',fonte:'DataJud'});
  db.monitor.push({id:'outroMov',tipo:'movimento',status:'nova',numero:outro.numero,tribunal:'TJSP',data:addDays(today(),-1),titulo:'Juntada',fonte:'DataJud'});
  save();go('#/processo/'+alvo.id);return {alvo:alvo.id,outro:outro.id};});
await p.waitForTimeout(400);
const lk=await p.$('#view [data-act=pubIr]');if(!lk){ERR.push(W+': aviso sem link');await ctx.close();continue;}
await lk.click();await p.waitForTimeout(500);
const r=await p.evaluate(()=>{const f=[...document.querySelectorAll('#view .pubFoco')];const el=document.getElementById('pub_alvo1');const rc=el&&el.getBoundingClientRect();
  return {hash:location.hash,n:f.length,id:f[0]&&f[0].id,top:rc&&Math.round(rc.top),vis:rc&&rc.top>=0&&rc.top<innerHeight,y:Math.round(scrollY),tab:document.querySelector('.tabs button.on')?.dataset.tab};});
console.log(W,'ir:',r);
if(r.hash!=='#/publicacoes'||r.tab!=='pub')ERR.push(W+': não abriu a aba Publicações');
if(r.n!==1||r.id!=='pub_alvo1')ERR.push(W+': destaque errado');
if(!r.vis)ERR.push(W+': não rolou até a publicação');
const larg=await p.evaluate(()=>{let m=0;document.querySelectorAll('#view .pubFoco, #view .pubFoco *').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&r.right>m)m=r.right;});return Math.round(m);});
if(larg>W)ERR.push(W+': destaque passa da largura ('+larg+')');
// novo desenho da tela (ex.: marcar outra como lida) mantém o destaque mas não rola de novo
const sc=()=>p.evaluate(()=>document.getElementById('pub_alvo1').getBoundingClientRect().top);const t0=await sc();await p.evaluate(()=>{document.querySelector('#view .tabs').scrollIntoView();render();});await p.waitForTimeout(100);
if(Math.abs((await sc())-t0)<5)ERR.push(W+': rolou de novo sem pedir');
if(!(await p.$('#pub_alvo1.pubFoco')))ERR.push(W+': perdeu o destaque ao redesenhar');
// sair e voltar pelo menu: sem destaque
await p.evaluate(()=>go('#/painel'));await p.waitForTimeout(150);await p.evaluate(()=>go('#/publicacoes'));await p.waitForTimeout(200);
if(await p.$('#view .pubFoco'))ERR.push(W+': destaque ficou ao voltar pelo menu');
// só movimentações → aba Movimentações, card do processo destacado
await p.evaluate(a=>{byId('monitor','alvo1').status='lida';save();go('#/processo/'+a);},ids.alvo);await p.waitForTimeout(300);
await p.click('#view [data-act=pubIr]');await p.waitForTimeout(400);
const m=await p.evaluate(()=>{const f=[...document.querySelectorAll('#view .card.pubFoco')];return {tab:document.querySelector('.tabs button.on')?.dataset.tab,n:f.length,tem:f[0]&&/Conclusos/.test(f[0].textContent)&&!/Juntada/.test(f[0].textContent)};});
console.log(W,'mov:',m);if(m.tab!=='mov'||m.n!==1||!m.tem)ERR.push(W+': movimentações sem destaque do processo');
if(errs.length)ERR.push(W+': '+errs.join(' | '));
await ctx.close();}
await b.close();console.log('ERROS',ERR);})();
