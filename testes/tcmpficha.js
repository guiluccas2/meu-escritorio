// 🖨️ Ficha do compromisso (com dados do processo): botão em cada compromisso (Agenda, aba do processo, cliente), seções do processo, seleção da Agenda
const {chromium,devices}=require('playwright');const fs=require('fs');const seed=fs.readFileSync(__dirname+'/seed2.js','utf8');const SS=require('os').tmpdir()+'/';
(async()=>{const b=await chromium.launch();const errs=[];const ok=(c,m)=>{console.log(c?'✔':'❌',m);if(!c)errs.push(m);};
const abrir=async opt=>{const ctx=await b.newContext(opt);await ctx.route('https://**',r=>r.abort());const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 await p.goto('file://'+require('path').resolve(__dirname,'..','index.html'));await p.waitForTimeout(600);await p.evaluate(`(function(){const t=today();${seed}})()`);
 await p.evaluate(()=>{window._ger=[];relGerar=(f,fmt)=>window._ger.push({fmt,html:f.htmlPronto||'',titulo:f.titulo});
  const a=db.prazos.find(x=>x.titulo==='Audiência de conciliação');window._aud=a;Object.assign(a,{modalidade:'Online',audLink:'https://exemplo.test/sala',audId:'123 456',audSenha:'abc',obs:'Levar documentos',checklist:[{t:'Confirmar testemunhas',ok:false}]});
  const pr=byId('processos',a.processoId);pr.testemunhas=[{id:'t1',pessoaId:db.pessoas[1].id,arroladaPor:'Autor',situacao:'A confirmar'}];save();});await p.waitForTimeout(200);return p;};
const p=await abrir({viewport:{width:1280,height:900}});
// Agenda: botão em cada item
await p.evaluate(()=>go('#/agenda'));await p.waitForTimeout(300);
const nAg=await p.evaluate(()=>document.querySelectorAll('#list [data-act="cmpPrint"][data-id]').length/2);ok(nAg>0,'Agenda: botão 🖨️ nos compromissos ('+nAg+')');
await p.evaluate(()=>{const d=document.querySelector(`#list [data-act="cmpPrint"][data-id="${_aud.id}"][data-f="pdf"]`).closest('details');d.open=true;d.querySelector('[data-f="pdf"]').click();});
let g=await p.evaluate(()=>{const x=_ger.pop(),pr=byId('processos',_aud.processoId);return {fmt:x.fmt,tem:[pr.numero,pessoaNome(pr.clienteId),'CEJUSC','https://exemplo.test/sala','123 456','Levar documentos','Confirmar testemunhas',db.pessoas[1].nome,'Testemunhas','Anotações','12pt','Conciliação'].filter(s=>!x.html.includes(s))};});
ok(g.fmt==='pdf'&&!g.tem.length,'ficha da audiência com dados do processo e do compromisso '+JSON.stringify(g.tem));
// Word
await p.evaluate(()=>document.querySelector(`#list [data-act="cmpPrint"][data-id="${_aud.id}"][data-f="doc"]`).click());
g=await p.evaluate(()=>_ger.pop().fmt);ok(g==='doc','Word');
// seleção múltipla na Agenda → barra de baixo
await p.evaluate(()=>{[...document.querySelectorAll('#list [data-psel]')].slice(0,3).forEach(c=>c.checked=true);updateBulk();});
const bulk=await p.evaluate(()=>!!document.querySelector('#bulk [data-act="cmpPrint"][data-sel]'));ok(bulk,'barra de seleção tem 🖨️ Imprimir');
await p.evaluate(()=>document.querySelector('#bulk [data-act="cmpPrint"][data-f="pdf"]').click());
g=await p.evaluate(()=>{const x=_ger.pop();return (x.html.match(/<section class="ficha"/g)||[]).length;});ok(g===3,'3 selecionados = 3 fichas (uma por página): '+g);
await p.evaluate(()=>A.bulkClear());
// Processo: aba Prazos e compromissos (item + seção)
await p.evaluate(()=>{tabs.proc='prz';go('#/processo/'+_aud.processoId);});await p.waitForTimeout(300);
const pr=await p.evaluate(()=>({item:!!document.querySelector(`#view [data-act="cmpPrint"][data-id="${_aud.id}"]`),sec:!!document.querySelector('#view .przSec[data-sec="aud"] h3 [data-act="cmpPrint"][data-ids]')}));
ok(pr.item&&pr.sec,'processo: botão no compromisso e “imprimir todos” na seção '+JSON.stringify(pr));
await p.evaluate(()=>document.querySelector('#view .przSec[data-sec="aud"] h3 [data-act="cmpPrint"][data-f="pdf"]').click());
g=await p.evaluate(()=>(_ger.pop().html.match(/<section class="ficha"/g)||[]).length);ok(g>=1,'seção audiências imprime '+g);
if(process.env.FOTOS)await p.screenshot({path:SS+'cmp_proc.png'});
// Cliente: card de pendentes
await p.evaluate(()=>go('#/pessoa/'+byId('processos',_aud.processoId).clienteId));await p.waitForTimeout(300);
const pe=await p.evaluate(()=>({item:!!document.querySelector(`#view [data-act="cmpPrint"][data-id="${_aud.id}"]`),aud:!!document.querySelector('#view h2 [data-act="cmpPrint"][data-ids]')}));
ok(pe.item&&pe.aud,'cliente: botão no compromisso e “🖨️ audiências” '+JSON.stringify(pe));
// HTML real (sem o relGerar falso) não quebra
const real=await p.evaluate(()=>{const h=cmpFichaHtml([_aud,db.prazos.find(x=>!x.processoId)||_aud]);return h.startsWith('<!doctype html>')&&h.includes('page-break-after');});ok(real,'HTML da ficha');
// logo do escritório no cabeçalho (impressão) e Word em MHTML com a imagem como parte própria
const lg=await p.evaluate(()=>{const h=cmpFichaHtml([_aud]),m=relMhtml(h),partes=m.split('------=_Parte_MeuEscritorio').length-2;
 const htmlB64=m.split('Content-Location: file:///C:/meu-escritorio/ficha.htm\r\n\r\n')[1].split('\r\n--')[0].replace(/\r\n/g,'');const dec=decodeURIComponent(escape(atob(htmlB64)));
 return {logo:h.includes('<img src="'+LOGO+'"'),porFicha:(cmpFichaHtml([_aud,_aud]).match(/class="cab"/g)||[]).length,mhtml:/^MIME-Version: 1\.0\r\nContent-Type: multipart\/related/.test(m),partes,
  src:dec.includes('src="file:///C:/meu-escritorio/img1.png"')&&m.includes('Content-Location: file:///C:/meu-escritorio/img1.png'),acento:dec.includes('Audiência'),semData:!dec.includes('data:image')};});
ok(lg.logo&&lg.porFicha===2&&lg.mhtml&&lg.partes===2&&lg.src&&lg.acento&&lg.semData,'logo no cabeçalho de cada ficha e Word (MHTML) com a imagem '+JSON.stringify(lg));
await p.evaluate(()=>{_ger.length=0;const r=relGerar;});
fs.writeFileSync(SS+'ficha.html',await p.evaluate(()=>cmpFichaHtml([_aud])));
// celular: nada vaza dos 390 px
const c=await abrir({...devices['iPhone 13']});
for(const v of ['agenda','processo','pessoa']){await c.evaluate(v=>{tabs.proc='prz';go(v==='agenda'?'#/agenda':v==='processo'?'#/processo/'+_aud.processoId:'#/pessoa/'+byId('processos',_aud.processoId).clienteId);},v);await c.waitForTimeout(300);
 const sw=await c.evaluate(()=>document.documentElement.scrollWidth);ok(sw<=390,'celular '+v+' cabe em 390 px ('+sw+')');if(process.env.FOTOS)await c.screenshot({path:SS+'cmp_cel_'+v+'.png'});}
console.log('ERROS',errs);await b.close();})();
