// Sessão de julgamento: turma/órgão próprio (p.orgaoJulg) — campo no formulário, quadro ⚖️ Aguardando julgamento, ficha do compromisso e sugestão da publicação de pauta
const {chromium}=require('playwright');const fs=require('fs');const seed=fs.readFileSync(__dirname+'/seed2.js','utf8');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:1000}});await ctx.route('https://**',r=>r.abort());
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+require('path').resolve(__dirname,'..','index.html'));await p.waitForTimeout(600);await p.evaluate(`(function(){const t=today();${seed}})()`);
const ok=(c,m)=>{if(!c)errs.push(m);console.log((c?'✔ ':'✘ ')+m);};
const ids=await p.evaluate(()=>{const c=upsert('pessoas',{nome:'Olga Orgao Teste',tipo:'Cliente',pasta:'P0888'});const pr=upsert('processos',{titulo:'Recurso inominado',clienteId:c.id,seq:'1',status:'Ativo',vara:'1ª Vara do JEF de Bauru',numero:'5000111-22.2026.4.03.6325'});
  const s=upsert('prazos',{titulo:'Sessão de julgamento',tipo:'Audiência',subtipo:'Sessão de julgamento',data:addDays(today(),10),dataFim:addDays(today(),14),modalidade:'Online',processoId:pr.id,pessoaId:c.id,situacao:'Pendente',concluido:false,orgaoJulg:'7ª Turma Recursal de SP'});
  const pr2=upsert('processos',{titulo:'Outro',clienteId:c.id,seq:'2',status:'Ativo',vara:'2ª Vara Cível',numero:'1000222-33.2026.8.26.0071'});
  upsert('prazos',{titulo:'Sessão de julgamento',tipo:'Audiência',subtipo:'Sessão de julgamento',data:addDays(today(),20),processoId:pr2.id,pessoaId:c.id,situacao:'Pendente',concluido:false});return {s:s.id,pr:pr.id};});
// quadro da tela inicial
const html=await p.evaluate(()=>julgLista().filter(x=>/Olga/.test(pessoaNome(x.proc.clienteId))).map(x=>julgItem(x,100)).join('|'));
ok(/7ª Turma Recursal de SP/.test(html)&&!/1ª Vara do JEF/.test(html),'sessão com turma: mostra a turma, não a vara do processo');ok(/2ª Vara Cível/.test(html),'sessão sem turma: continua com a vara do processo');
// formulário: campo só na sessão de julgamento
const vis=await p.evaluate(async id=>{const o={};formPrazo(byId('prazos',id));await new Promise(r=>setTimeout(r,200));const v=()=>mForm.elements.orgaoJulg.closest('.fld').style.display!=='none';o.sess=v()&&mForm.elements.orgaoJulg.value;closeModal();
  formPrazo({tipo:'Tarefa'});await new Promise(r=>setTimeout(r,200));o.tarefa=v();mForm.elements.tipo.value='Audiência';mForm.elements.tipo.dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,50));
  mForm.elements.subtipo.innerHTML+='<option>Sessão de julgamento</option>';mForm.elements.subtipo.value='Sessão de julgamento';mForm.elements.subtipo.dispatchEvent(new Event('change'));o.depois=v();closeModal();return o;},ids.s);
ok(vis.sess==='7ª Turma Recursal de SP','campo aparece na sessão com o valor');ok(!vis.tarefa,'campo escondido em tarefa');ok(vis.depois,'aparece ao escolher o subtipo Sessão de julgamento');
// ficha do compromisso
ok(await p.evaluate(id=>/Turma \/ órgão julgador[\s\S]*7ª Turma Recursal de SP/.test(cmpFichaHtml?cmpFichaHtml([byId('prazos',id)]):''),ids.s),'ficha do compromisso mostra a turma');
// sugestão da publicação de pauta
const sg=await p.evaluate(()=>{const base={numero:'5000111-22.2026.4.03.6325',data:today()};const d=addDays(today(),12).split('-').reverse().join('/'),d2=addDays(today(),16).split('-').reverse().join('/');
  const a=sugerirPrazo({...base,orgao:'7ª Turma Recursal de São Paulo',texto:`Fica a parte intimada de que o processo foi incluído na pauta da sessão virtual de julgamento de ${d} a ${d2}.`});
  const b=sugerirPrazo({...base,orgao:'Secretaria',texto:`Seção Judiciária de São Paulo. Processo incluído em pauta de julgamento da 3ª Turma Recursal de Campinas na sessão de ${d} às 14h.`});
  const c=sugerirPrazo({...base,orgao:'',texto:`Processo incluído em pauta para a sessão de julgamento de ${d}.`});
  return [a.orgaoJulg,b.orgaoJulg,c.orgaoJulg,sugestaoRegistro({...base},a,null).orgaoJulg];});
ok(sg[0]==='7ª Turma Recursal de São Paulo','órgão da publicação: '+sg[0]);ok(sg[1]==='3ª Turma Recursal de Campinas','órgão no texto (ignora Seção Judiciária): '+sg[1]);ok(sg[2]==='','sem órgão: fica em branco');ok(sg[3]==='7ª Turma Recursal de São Paulo','registro do compromisso leva o órgão');
await b.close();console.log('ERROS',errs);})();
