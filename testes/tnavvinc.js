// Histórico pelo navegador: só entram andamentos do MESMO número; recurso/incidente com número próprio (ex.: agravo de instrumento cível) fica no cadastro dele
const {chromium}=require('playwright');const path=require('path');const ERR=[];
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:1000}});
await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+path.resolve(__dirname,'..','index.html'));await p.waitForTimeout(700);
const r=await p.evaluate(async()=>{const c=upsert('pessoas',{nome:'Cliente Teste',tipo:'Cliente',pasta:'P0001'});
  const a=upsert('processos',{numero:'1002345-12.2025.8.26.0100',clienteId:c.id,status:'Ativo',titulo:'Cobrança'});
  const ag=upsert('processos',{numero:'2123456-78.2025.8.26.0000',clienteId:c.id,status:'Ativo',titulo:'Agravo',principalId:a.id,tipoVinculo:'Agravo de instrumento'});save();
  let copiado='';navigator.clipboard.writeText=t=>{copiado=t;return Promise.resolve();};
  A.navHist({id:a.id});await new Promise(r=>setTimeout(r,100));
  go('#/navegador/'+a.id);await new Promise(r=>setTimeout(r,200));
  const tela=document.getElementById('view').innerHTML;
  document.getElementById('navIn').value=[
    '{"numero":"1002345-12.2025.8.26.0100","data":"2026-10-01","descricao":"Sentença"}',
    '{"numero":"1002345-12.2025.8.26.0100","data":"2026-11-01","descricao":"Apelação – Distribuído"}',
    '{"numero":"2123456-78.2025.8.26.0000","vinculado":"1002345-12.2025.8.26.0100","classe":"Agravo de Instrumento"}',
    '{"numero":"2999999-11.2025.8.26.0000","vinculado":"1002345-12.2025.8.26.0100","classe":"Agravo de Instrumento"}',
    '{"numero":"2123456-78.2025.8.26.0000","data":"2026-09-01","descricao":"Decisão monocrática"}'].join('\n');
  A.navCarregar();await new Promise(r=>setTimeout(r,200));
  const mon=db.monitor.filter(m=>m.fonte==='Tribunal').map(m=>m.processoId+'|'+m.titulo);
  const res=document.getElementById('navRes')?.innerHTML||'';
  // botão "cadastrar vinculado" já preenche número e vínculo
  document.querySelector('#navRes [data-act="newProcVinc"]')?.click();await new Promise(r=>setTimeout(r,200));
  const f=document.querySelector('form');const form=f?{num:f.elements.numero?.value,pri:f.elements.principalId?.value,tipo:f.elements.tipoVinculo?.value}:null;
  document.querySelector('.modal .close, [data-close]')?.click();
  // rodada geral: linha do agravo cadastrado vai para o cadastro do agravo
  const g=navImportar('{"numero":"2123456-78.2025.8.26.0000","data":"2026-09-02","descricao":"Julgado"}');
  const mon2=db.monitor.filter(m=>m.fonte==='Tribunal'&&m.titulo==='Julgado').map(m=>m.processoId);
  return {a:a.id,ag:ag.id,copiado,tela,mon,res,form,mon2,novosG:g.novos,tv:[navTipoVinculo('Agravo de Instrumento'),navTipoVinculo('Cumprimento de Sentença'),navTipoVinculo('Embargos de Terceiro'),navTipoVinculo('Execução de título')]};});
if(!/MESMO número CNJ/.test(r.copiado))ERR.push('instruções não restringem ao mesmo número');
if(!/NÚMERO PRÓPRIO = OUTRO CADASTRO/.test(r.copiado)||!/"vinculado"/.test(r.copiado))ERR.push('instruções sem a regra do número próprio');
if(!/agravo de instrumento no cível/.test(r.copiado))ERR.push('instruções sem o exemplo do agravo cível');
if(!r.copiado.includes('2123456-78.2025.8.26.0000 (Agravo de instrumento)'))ERR.push('instruções não citam o vinculado já cadastrado');
if(/leia as movimentações de todas\.$/m.test(r.copiado))ERR.push('regra antiga de todas as instâncias continua');
if(!r.tela.includes('Vinculados com número próprio'))ERR.push('tela não mostra os vinculados');
const doA=r.mon.filter(x=>x.startsWith(r.a+'|'));
if(doA.length!==2)ERR.push('movimentações do principal: '+JSON.stringify(r.mon));
if(r.mon.some(x=>/Decisão monocrática|Agravo/.test(x)))ERR.push('andamento do agravo entrou: '+JSON.stringify(r.mon));
if(!/número próprio/.test(r.res)||!r.res.includes('2999999-11.2025.8.26.0000')||!r.res.includes('newProcVinc'))ERR.push('resultado não lista recurso com número próprio: '+r.res.slice(0,300));
if(!r.form||r.form.num!=='2999999-11.2025.8.26.0000'||r.form.pri!==r.a||r.form.tipo!=='Agravo de instrumento')ERR.push('cadastrar vinculado não preencheu: '+JSON.stringify(r.form));
if(JSON.stringify(r.mon2)!==JSON.stringify([r.ag]))ERR.push('rodada geral não mandou para o cadastro do agravo: '+JSON.stringify(r.mon2));
if(r.tv.join('|')!=='Agravo de instrumento|Cumprimento de sentença|Embargos|Execução')ERR.push('tipo de vínculo: '+r.tv.join('|'));
await p.setViewportSize({width:390,height:800});await p.evaluate(id=>go('#/navegador/'+id),r.a);await p.waitForTimeout(300);
const larg=await p.evaluate(()=>document.documentElement.scrollWidth);if(larg>392)ERR.push('não cabe em 390 px: '+larg);
if(errs.length)ERR.push('erros: '+errs.join(' | '));
console.log('ERROS',JSON.stringify(ERR));await b.close();})();
