// Compromisso: calculadora grava no “Prazo fatal” (data de início fica como está); fatal guardado em todo tipo menos audiência; título do prazo na Google Agenda com a pasta
const {chromium}=require('playwright');const fs=require('fs');const seed=fs.readFileSync(__dirname+'/seed2.js','utf8');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1366,height:1000}});await ctx.route('https://**',r=>r.abort());
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+require('path').resolve(__dirname,'..','index.html'));await p.waitForTimeout(600);await p.evaluate(`(function(){const t=today();${seed}})()`);
const ok=(c,m)=>{if(!c)errs.push(m);console.log((c?'✔ ':'✘ ')+m);};
const calc=async(tipo,data)=>p.evaluate(async([tipo,data])=>{formPrazo({tipo});await new Promise(r=>setTimeout(r,200));const f=mForm;f.elements.data.value=data;
  const box=f.querySelector('.calc');box.querySelector('.cBase').value='2026-12-03';box.querySelector('.cN').value='15';box.querySelector('.cTipo').value='u';box.querySelector('.cBtn').click();
  await new Promise(r=>setTimeout(r,100));return {data:f.elements.data.value,fatal:f.elements.dataFatal.value};},[tipo,data]);
let r=await calc('Prazo processual','');ok(r.fatal&&r.data==='','prazo com início em branco: resultado no fatal, início continua vazio '+JSON.stringify(r));
const fat=r.fatal;await p.evaluate(()=>closeModal());
r=await calc('Prazo processual','2026-12-08');ok(r.fatal===fat&&r.data==='2026-12-08','prazo com início preenchido: início não muda '+JSON.stringify(r));await p.evaluate(()=>closeModal());
r=await calc('Audiência','');ok(r.data===fat,'audiência (sem campo fatal): resultado na data '+JSON.stringify(r));await p.evaluate(()=>closeModal());
// salvar: fatal fica em tarefa e prazo; some em audiência
const salvo=await p.evaluate(async()=>{const out={};for(const tipo of ['Tarefa','Prazo processual','Audiência']){closeModal();formPrazo({tipo});await new Promise(r=>setTimeout(r,200));const f=mForm;f.elements.titulo.value='TF '+tipo;f.elements.data.value='2026-12-10';f.elements.dataFatal.value='2026-12-15';f.requestSubmit();await new Promise(r=>setTimeout(r,300));
  const x=db.prazos.find(y=>y.titulo==='TF '+tipo);out[tipo]=x&&x.dataFatal;await new Promise(r=>setTimeout(r,400));closeModal();}return out;});
ok(salvo['Tarefa']==='2026-12-15'&&salvo['Prazo processual']==='2026-12-15'&&salvo['Audiência']==='','prazo fatal salvo em tarefa/prazo, apagado na audiência '+JSON.stringify(salvo));
// só o fatal, sem início: pergunta ao salvar (OK = usa o fatal como início; Cancelar = fica sem data)
let resp=true;p.removeAllListeners('dialog');p.on('dialog',d=>{if(/sem data de início/.test(d.message())){resp?d.accept():d.dismiss();}else d.accept();});
const so=async(t)=>p.evaluate(async t=>{closeModal();formPrazo({tipo:'Prazo processual'});await new Promise(r=>setTimeout(r,200));const f=mForm;f.elements.titulo.value=t;f.elements.data.value='';f.elements.dataFatal.value='2026-12-15';f.requestSubmit();await new Promise(r=>setTimeout(r,400));closeModal();const x=db.prazos.find(y=>y.titulo===t);return x&&[x.data,x.dataFatal];},t);
let s1=await so('SoFatal OK');resp=false;let s2=await so('SoFatal Cancela');
ok(s1&&s1[0]==='2026-12-15'&&s1[1]==='2026-12-15','OK: fatal vira também a data de início');ok(s2&&s2[0]===''&&s2[1]==='2026-12-15','Cancelar: fica sem data de início, com o fatal');
// título na Google Agenda
const tit=await p.evaluate(()=>{const c=upsert('pessoas',{nome:'Zeca Titulo Gcal',tipo:'Cliente',pasta:'P0777'});const pr=upsert('processos',{titulo:'Ação X',clienteId:c.id,seq:'2',status:'Ativo'});
  const z=upsert('prazos',{titulo:'Contestação',tipo:'Prazo processual',data:'2026-12-10',processoId:pr.id,pessoaId:c.id});const t1=gcalTitulo(z,gcalCfg());
  db.meta.gcal={titulo:'{titulo} - {cliente}',tituloTipo:{'Audiência':'{pasta} - {subtipo} - {cliente}','Prazo processual':''}};delete db.meta.gcalTitPrazoV1;norm(db);const t2=gcalTitulo(z,gcalCfg());
  db.meta.gcal.tituloTipo['Prazo processual']='{titulo}';db.meta.gcalTitPrazoV1=false;norm(db);const t3=gcalTitulo(z,gcalCfg());
  const s=upsert('prazos',{titulo:'Manifestação',tipo:'Prazo processual',data:'2026-12-10'});const t4=gcalTitulo(s,gcalCfg());return {t1,t2,t3,t4};});
ok(tit.t1==='P0777.2 - Contestação - Zeca Titulo Gcal','padrão: pasta - título - cliente '+tit.t1);
ok(tit.t2==='P0777.2 - Contestação - Zeca Titulo Gcal','configuração salva com o título do prazo em branco ganha o padrão '+tit.t2);
ok(tit.t3==='Contestação','título do prazo escolhido pelo usuário não é trocado '+tit.t3);
ok(tit.t4==='Manifestação','sem processo/cliente: sobra só o título '+tit.t4);
await b.close();console.log('ERROS',errs);})();
