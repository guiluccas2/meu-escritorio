// Movimentação trazida pelo navegador (inteiro teor do PJe): sem linhas picadas (uma palavra por linha / quebras a cada ~65 letras),
// cabeçalho e itens mantidos, links da audiência inteiros e clicáveis — na tela de publicações, no andamento novo e nos já gravados
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');const seed=fs.readFileSync(__dirname+'/seed2.js','utf8');const ERR=[];
const TXT=`PODER JUDICIÁRIO\nJUSTIÇA DO TRABALHO\nTRIBUNAL REGIONAL DO TRABALHO DA 15ª REGIÃO\nCON1 - BAURU\nPROCESSO: ATSum 0011742-90.2026.5.15.0091\nAUTOR: FULANA DE TAL\nRÉU: CLINICA EXEMPLO LTDA E OUTROS (1)\nÓrgão Julgador de Origem: 4ª VARA DO TRABALHO DE BAURU\nNOTIFICAÇÃO AUDIÊNCIA UNA POR VIDEOCONFERÊNCIA\nDESTINATÁRIO: EXEMPLO LTDA\n1- Classe do Processo: Ação Trabalhista - Rito Sumaríssimo. Tipo\nde Audiência: Una por videoconferência.\n2- Data : 22/03/2027 10:00\n3- Link da audiência: O link da audiência, para partes, advogados\ne testemunhas, é o que segue:\nhttps://trt15-jus-br.zoom.us/j/83579273123?\npwd=OWFqcmR5Y2JGdXEvcTZ4dkh0WnBRdz09,\nID da reunião: 835 7927 3123, Senha:\n4vt,\ncom\nutilização\nda\nplataforma\nZOOM.\n4- Para conhecimento do pedido, acessar o link da petição\ninicial:\nhttps://pje.trt15.jus.br/pjekz/validacao/26091611174853800000308006503?\ninstancia=1\nOs participantes da audiência deverão ser identificados`;
function confere(t,onde){
  if(!/Senha: 4vt, com utilização da plataforma ZOOM\./.test(t))ERR.push(onde+': palavras ainda uma por linha:\n'+t);
  if(!/Tipo de Audiência: Una/.test(t)||!/advogados e testemunhas/.test(t))ERR.push(onde+': frase quebrada no meio');
  if(!t.includes('83579273123?pwd=OWFqcmR5Y2JGdXEvcTZ4dkh0WnBRdz09'))ERR.push(onde+': link do Zoom quebrado');
  if(!t.includes('26091611174853800000308006503?instancia=1'))ERR.push(onde+': link da petição quebrado');
  if(!/videoconferência\.\n2- Data/.test(t))ERR.push(onde+': item “2-” grudou no anterior');
  if(!/BAURU\nNOTIFICAÇÃO/.test(t)||!/REGIÃO\nCON1/.test(t)||!/\(1\)\nÓrgão/.test(t))ERR.push(onde+': cabeçalho virou um bloco só');
}
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:1280,height:900}});await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+path.resolve(__dirname,'..','index.html'));await p.waitForTimeout(600);await p.evaluate(`(function(){const t=today();${seed}})()`);
const pr=await p.evaluate(TXT=>{const pr=db.processos.find(x=>!x.servico&&x.numero);db.monitor.push({id:'mvX',tipo:'movimento',fonte:'Tribunal',status:'nova',numero:pr.numero,tribunal:'TRT15',data:addDays(today(),-1),titulo:'Notificação(Notificação) - fb5273c',texto:TXT,processoId:pr.id});
  upsert('andamentos',{id:'andT',processoId:pr.id,data:addDays(today(),-3),tipo:'Movimentação (tribunal)',descricao:'Notificação antiga\n\n'+TXT});save();go('#/publicacoes');return pr.id;},TXT);
await p.waitForTimeout(500);await p.evaluate(()=>{const b=document.querySelector('[data-act=tab][data-g=mon][data-tab=mov]');b&&b.click();});await p.waitForTimeout(400);
const tela=await p.evaluate(()=>{const e=[...document.querySelectorAll('.tl-body')].find(x=>x.textContent.includes('PODER JUDICI'));return e?e.innerText:'';});
if(!tela)ERR.push('movimentação não aparece em Publicações');else confere(tela,'tela de publicações');
const d=await p.evaluate(()=>{movConfirmarLista([db.monitor.find(m=>m.id==='mvX')]);const m=db.monitor.find(x=>x.id==='mvX');return byId('andamentos',m.andamentoId).descricao;});
confere(d,'andamento registrado');if(!/^Notificação\(Notificação\) - fb5273c\n\nPODER/.test(d))ERR.push('título separado do teor se perdeu');
await p.evaluate(id=>{go('#/processo/'+id);},pr);await p.waitForTimeout(400);await p.evaluate(()=>{const b=document.querySelector('[data-act=tab][data-tab=and]');b&&b.click();});await p.waitForTimeout(400);
const h=await p.evaluate(()=>{const tb=[...document.querySelectorAll('.tl-item.and .tl-body')].find(e=>e.textContent.includes('Notificação antiga'));return tb?{t:tb.innerText,a:[...tb.querySelectorAll('a')].map(a=>a.href)}:null;});
if(!h)ERR.push('andamento antigo não aparece na ficha');else{confere(h.t,'andamento antigo na ficha');if(!h.a.some(u=>u.endsWith('pwd=OWFqcmR5Y2JGdXEvcTZ4dkh0WnBRdz09')))ERR.push('link não clicável: '+h.a.join(' '));}
if(errs.length)ERR.push('erros: '+errs.join(' | '));
await b.close();
console.log(ERR.length?'✘ movimentação do tribunal sem linhas picadas':'✔ movimentação do tribunal sem linhas picadas (palavra solta, cabeçalho e links)');console.log('ERROS',JSON.stringify(ERR));process.exit(ERR.length?1:0);})();
