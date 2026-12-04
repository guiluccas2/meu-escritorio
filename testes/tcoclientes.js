// Mais de um cliente no processo: parte marcada “também é cliente” (x.cliente) — formulário, ficha do processo e da pessoa, lista, lembretes, verificação
const {chromium}=require('playwright');const fs=require('fs');const seed=fs.readFileSync(__dirname+'/seed2.js','utf8');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:1000}});await ctx.route('https://**',r=>r.abort());
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+require('path').resolve(__dirname,'..','index.html'));await p.waitForTimeout(600);await p.evaluate(`(function(){const t=today();${seed}})()`);
const ok=(c,m)=>{if(!c)errs.push(m);console.log((c?'✔ ':'✘ ')+m);};
const ids=await p.evaluate(()=>{const cli=upsert('pessoas',{nome:'Ana Cliente Principal',tipo:'Cliente',pasta:'P0999'});const co=upsert('pessoas',{nome:'Bruno Cocliente Teste',tipo:'Parte contrária'});
  const rv=upsert('pessoas',{nome:'Carla Re Contraria',tipo:'Parte contrária'});return {cli:cli.id,co:co.id,rv:rv.id};});
// formulário: incluir duas partes, marcar uma como cliente (vai para o polo do cliente)
await p.evaluate(i=>formProc({clienteId:i.cli,posicao:'Autor',titulo:'Ação coclientes',partes:[{pessoaId:i.co,polo:'passivo'},{pessoaId:i.rv,polo:'passivo'}]}),ids);await p.waitForTimeout(400);
const vis=await p.evaluate(()=>[...document.querySelectorAll('.parte-row .pcli')].map(e=>e.style.display!=='none'));ok(vis.length===2&&vis.every(Boolean),'caixa “também é cliente” aparece nas partes do polo ativo/passivo');
await p.evaluate(()=>{const r=document.querySelectorAll('.parte-row')[0];const c=r.querySelector('.pc');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));});
const st=await p.evaluate(()=>({polo:document.querySelectorAll('.parte-row')[0].querySelector('.pl').value,linha:document.querySelector('#cliLine').textContent}));
ok(st.polo==='ativo','marcar cliente leva a parte ao polo do cliente');ok(/Clientes:.*Ana Cliente Principal.*Bruno Cocliente/.test(st.linha),'linha do cliente mostra os dois clientes');
await p.evaluate(()=>{const r=document.querySelectorAll('.parte-row')[1];r.querySelector('.pl').value='representante';r.querySelector('.pl').dispatchEvent(new Event('change',{bubbles:true}));});
ok(await p.evaluate(()=>document.querySelectorAll('.parte-row')[1].querySelector('.pcli').style.display==='none'),'representante não tem a caixa');
await p.evaluate(()=>{const r=document.querySelectorAll('.parte-row')[1];r.querySelector('.pl').value='passivo';r.querySelector('.pl').dispatchEvent(new Event('change',{bubbles:true}));});
await p.evaluate(()=>mForm.requestSubmit());await p.waitForTimeout(500);
const pr=await p.evaluate(()=>db.processos.find(x=>x.titulo==='Ação coclientes'));
const r=await p.evaluate(id=>{const pr=db.processos.find(x=>x.titulo==='Ação coclientes');return {cos:coClientes(pr).map(x=>x.pessoaId),todos:clientesDoProc(pr),contra:nomesContrarios(pr),nomes:nomesClientes(pr),papel:papelNoProcesso(pr,id),id:pr.id};},ids.co);
ok(!!r.id,'salvo');ok(r.cos.length===1&&r.cos[0]===ids.co,'parte gravada com cliente:true');ok(r.todos.length===2&&r.todos[0]===ids.cli,'clientesDoProc: principal primeiro');
ok(r.contra.length===1&&r.contra[0]==='Carla Re Contraria','cocliente não entra como parte contrária');ok(r.nomes==='Ana Cliente Principal, Bruno Cocliente Teste','nomesClientes');ok(r.papel==='cocliente','papelNoProcesso = cocliente');
// ficha do processo
await p.evaluate(id=>go('#/processo/'+id),r.id);await p.waitForTimeout(400);
const ft=await p.evaluate(()=>document.querySelector('#app, main, body').innerText);
ok(/Clientes\s*\n?\s*Ana Cliente Principal[\s\S]*Bruno Cocliente Teste/.test(ft),'ficha do processo: “Clientes” com os dois');
// ficha da pessoa (cocliente)
await p.evaluate(id=>go('#/pessoa/'+id),ids.co);await p.waitForTimeout(400);
const pt=await p.evaluate(()=>document.body.innerText);ok(/cliente \(com Ana Cliente Principal\)/.test(pt),'ficha do cocliente mostra o processo como cliente');
ok(await p.evaluate(()=>{const t=[...document.querySelectorAll('.tag.warn')].find(e=>/Ana Cliente Principal/.test(e.title||''));return !!t&&/^P?\d|\./.test(t.textContent);}),'ficha do cocliente mostra o código da pasta do principal');
// lista de processos (coluna Cliente)
await p.evaluate(()=>go('#/processos'));await p.waitForTimeout(400);
ok(await p.evaluate(()=>/Ana Cliente Principal, Bruno Cocliente Teste/.test(document.querySelector('#list').innerText)),'lista: coluna Cliente com os dois');
// lembrete “cliente” vai aos dois
const dest=await p.evaluate(id=>{const pz=upsert('prazos',{titulo:'Audiência teste co',tipo:'Audiência',data:today(),processoId:id,pessoaId:db.processos.find(x=>x.id===id).clienteId});return lembDestinos(pz,{para:['cliente']}).map(x=>x.nome);},r.id);
ok(dest.length===2,'lembrete para o cliente avisa os dois clientes');
// verificação: cocliente excluído
const v=await p.evaluate(i=>{db.pessoas=db.pessoas.filter(x=>x.id!==i.co);const ps=[];VINCULOS.verificar.forEach(f=>ps.push(...(f()||[])));const it=ps.find(x=>x.corrigir==='coCliOrf');if(!it)return {achou:false};const n=VER_CORRIGIR.coCliOrf();return {achou:true,n,resta:coClientes(db.processos.find(x=>x.id===i.pr)).length};},{...ids,pr:r.id});
ok(v.achou&&v.n===1&&v.resta===0,'Verificação aponta e corrige cliente adicional excluído');
await b.close();console.log('ERROS',errs);})();
