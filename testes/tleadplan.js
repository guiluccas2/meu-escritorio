// Leads × planilha do Google (robô versão 11, simulado em memória — o código do robô roda de verdade num vm):
// criar a planilha · linha nova → lead + “📞 Primeiro contato” · telefone igual não duplica · acompanhamento volta à planilha (etapa, contatos, motivo)
// · follow-up (mandei mensagem → ver se respondeu → não respondeu ×3 → Perdido sem resposta) · conversa registrada retira a verificação
// · reunião agendada vira compromisso · importação única da planilha antiga · tela 📊 Planilha · 390 px
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),vm=require('vm');const seed=fs.readFileSync(__dirname+'/seed2.js','utf8');const ERR=[];const ok=(c,m)=>{console.log(c?'✔':'❌',m);if(!c)ERR.push(m);};
/* ---------- planilhas simuladas (SpreadsheetApp) ---------- */
const chain=()=>new Proxy({},{get:(t,k)=>k==='build'?()=>({}):()=>chain()});
const fmtBR=d=>`${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
class Rg{constructor(sh,r,c,nr=1,nc=1){Object.assign(this,{sh,r,c,nr,nc});}
  getValues(){const o=[];for(let i=0;i<this.nr;i++){const row=this.sh.d[this.r-1+i]||[];o.push(Array.from({length:this.nc},(_,j)=>row[this.c-1+j]??''));}return o;}
  getDisplayValues(){return this.getValues().map(r=>r.map(v=>v instanceof Date?fmtBR(v):String(v)));}
  setValues(a){a.forEach((row,i)=>{const R=this.sh.d[this.r-1+i]=this.sh.d[this.r-1+i]||[];row.forEach((v,j)=>{R[this.c-1+j]=v;});});return this;}
  setValue(v){return this.setValues([[v]]);} protect(){return {setDescription(){return this;},setWarningOnly(){}};}}
for(const k of ['setFontWeight','setBackground','setFontColor','setWrap','setVerticalAlignment','setHorizontalAlignment','setNumberFormat','setNote'])Rg.prototype[k]=function(){return this;};
Rg.prototype.setDataValidation=function(v){(this.sh.val=this.sh.val||{})[this.c]=v;return this;};
// validação como o Google: lista com “rejeitar entrada” (inv===false) recusa valor fora dela — a escrita inteira falha
let VAL_CEGA=false;   // simula o robô sem conseguir ler a regra (só o flush acusa)
Rg.prototype.getDataValidations=function(){const v=VAL_CEGA?null:(this.sh.val||{})[this.c];const r=v&&v.lista?{getAllowInvalid:()=>v.inv!==false,getCriteriaType:()=>({toString:()=>'Enum DataValidationCriteria'}),getCriteriaValues:()=>[v.lista,true]}:null;return Array.from({length:this.nr},()=>Array.from({length:this.nc},()=>r));};
Rg.prototype.getRow=function(){return this.r;};Rg.prototype.getColumn=function(){return this.c;};Rg.prototype.getCell=function(i,j){return new Rg(this.sh,this.r+i-1,this.c+j-1);};
// gravação como no Google: fica pendente e a validação só é conferida no flush (ou na próxima leitura); a escrita recusada é desfeita e o erro sobe ali
const PEND=[];const FLUSH=()=>{while(PEND.length){const q=PEND.shift();try{q.chk();}catch(e){q.undo();PEND.length=0;throw e;}}};
{const sv=Rg.prototype.setValues,gv=Rg.prototype.getValues;Rg.prototype._raw=gv;Rg.prototype.getValues=function(){FLUSH();return gv.call(this);};
 Rg.prototype.setValues=function(a){const me=this,old=gv.call(this);sv.call(this,a);PEND.push({chk:()=>me._chk(a),undo:()=>sv.call(me,old)});return this;};
 Rg.prototype._chk=function(a){a.forEach((row,i)=>row.forEach((x,j)=>{const v=(this.sh.val||{})[this.c+j];if(v&&v.lista&&v.inv===false&&String(x??'')!==''&&!v.lista.includes(String(x)))throw new Error(`Os dados inseridos na célula ${String.fromCharCode(64+this.c+j)}${this.r+i} violam o respectivo conjunto de regras de validação de dados.`);}));};}
class Sh{constructor(n){this.n=n;this.d=[];this.maxR=1000;this.maxC=26;}
  getName(){return this.n;} setName(n){this.n=n;} getRange(r,c,nr,nc){return new Rg(this,r,c,nr,nc);}
  getLastRow(){let n=this.d.length;while(n>0&&(this.d[n-1]||[]).every(v=>v===''||v==null))n--;return n;}
  getLastColumn(){return Math.max(0,...this.d.map(r=>{let n=(r||[]).length;while(n>0&&(r[n-1]===''||r[n-1]==null))n--;return n;}));}
  getMaxRows(){return this.maxR;} insertRowsAfter(a,n){this.maxR+=n;} getMaxColumns(){return this.maxC;} insertColumnsAfter(a,n){this.maxC+=n;}
  setFrozenRows(){} setFrozenColumns(n){this.fixasC=n;} setConditionalFormatRules(r){this.regras=r;} getConditionalFormatRules(){return this.regras||[];} setRowHeight(){} setColumnWidth(){} hideColumns(){} appendRow(a){this.d[this.getLastRow()]=a.slice();}}
const PLAN={};let nP=0;const MAILS=[];
class Ss{constructor(nome){this.id='planilha'+(++nP)+'_abcdefghijklmnopqrstu';this.nome=nome;this.abas=[new Sh('Página1')];PLAN[this.id]=this;}
  getId(){return this.id;} getUrl(){return 'https://docs.google.com/spreadsheets/d/'+this.id+'/edit';} getName(){return this.nome;}
  getSheets(){return this.abas;} getSheetByName(n){return this.abas.find(a=>a.n===n)||null;} insertSheet(n){const s=new Sh(n);this.abas.push(s);return s;}}
const ativa=new Ss('Robô');
const ctx={console,Logger:{log(){}},Date,
  Utilities:{formatDate:(d,tz,f)=>f==='dd/MM/yyyy'?fmtBR(new Date(d)):new Date(d).toISOString().slice(0,10)},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>({TOKEN:'tk'})[k]||null,setProperty(){}})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  ContentService:{createTextOutput:t=>({getContent:()=>t,setMimeType(){return this;}}),MimeType:{JSON:'json',JAVASCRIPT:'js'}},
  ScriptApp:{getScriptId:()=>'ID_DO_SCRIPT'},Session:{getEffectiveUser:()=>({getEmail:()=>'conta@robo.test'})},MailApp:{getRemainingDailyQuota:()=>100,sendEmail:o=>MAILS.push(o)},
  SpreadsheetApp:{flush:()=>FLUSH(),create:n=>new Ss(n),openById:id=>{if(!PLAN[id])throw new Error('planilha não encontrada');return PLAN[id];},getActive:()=>ativa,newDataValidation:()=>{const v={};const b={requireValueInList:l=>{v.lista=l;return b;},requireDate:()=>b,setAllowInvalid:x=>{v.inv=x;return b;},setHelpText:()=>b,build:()=>v};return b;},
    newConditionalFormatRule:()=>{const r={};const b={whenTextEqualTo:t=>{r.t=t;return b;},setBackground:c=>{r.bg=c;return b;},setFontColor:c=>{r.fg=c;return b;},setRanges:a=>{r.col=a[0].c;return b;},build:()=>r};return b;}}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+'/../robo/robo-escritorio.gs','utf8'),ctx);
const robo=corpoTxt=>{const c=JSON.parse(corpoTxt);try{const r=robo0(c);FLUSH();return r;}catch(e){PEND.length=0;return JSON.stringify({ok:false,erro:e.message});}};const robo0=c=>{const o=c._get?vm.runInContext('doGet0_',ctx)({parameter:{...c,token:'tk'}}):vm.runInContext('doPost0_',ctx)({postData:{contents:JSON.stringify({...c,token:'tk'})}});return o.getContent();};
// helpers da planilha: linha por título, como o marketing preencheria
const cab=id=>PLAN[id].abas[0].d[0];
const addLinha=(id,o)=>{const sh=PLAN[id].abas[0],c=cab(id),r=c.map(h=>o[h]??'');sh.d[sh.getLastRow()]=r;return sh.getLastRow();};
const linhas=id=>{const sh=PLAN[id].abas[0],c=cab(id);return sh.d.slice(1,sh.getLastRow()).map(r=>Object.fromEntries(c.map((h,i)=>[h,r[i]instanceof Date?fmtBR(r[i]):String(r[i]??'')])));};
(async()=>{
const b=await chromium.launch();const errs=[];
const abrir=async opt=>{const cx=await b.newContext(opt);await cx.route('https://**',r=>r.abort());const p=await cx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.exposeFunction('roboFake',robo);
  await p.route('https://robo.test/**',async r=>{const u=new URL(r.request().url());const c=r.request().method()==='POST'?r.request().postData():JSON.stringify({...Object.fromEntries(u.searchParams),_get:1});await r.fulfill({status:200,contentType:'application/json',body:robo(c)});});
  await p.goto('file://'+path.resolve(__dirname,'..','index.html'));await p.waitForTimeout(600);await p.evaluate(`(function(){const t=today();${seed}})()`);
  await p.evaluate(()=>{const mc=monCfg;monCfg=()=>({...mc(),roboUrl:'https://robo.test',roboToken:'tk'});roboChamar=async(params,corpo)=>{const j=JSON.parse(await roboFake(JSON.stringify(params?{...params,_get:1}:corpo)));if(!j.ok)throw new Error(j.erro||'erro no robô');return j;};});
  return p;};
const p=await abrir({viewport:{width:1280,height:900}});
const tit=()=>p.evaluate(()=>document.getElementById('modal').classList.contains('hidden')?'':document.getElementById('mTitle').textContent);
// lead que já estava no sistema (cadastrado à mão)
await p.evaluate(()=>{const l=upsert('leads',{nome:'Carlos Já Cadastrado',telefone:'(14) 99777-1111',status:'Aguardando cliente',origem:'Instagram'});window._carlos=l.id;});
ok(await p.evaluate(()=>lpVersaoOk()),'robô simulado responde versão 16');
// 1) criar a planilha nova: colunas combinadas; já recebe os leads do sistema
const pl=await p.evaluate(async()=>{const r=await lpCriar();return {id:r.id,cfg:lpCfg().id};});
const C=cab(pl.id);ok(C.join('|')==='Data|Nome|Telefone / WhatsApp|Cidade / UF|Origem|Área|Motivo da procura|Observações|Etapa|Último contato|Próximo contato|Motivo da perda|No sistema|ID (não mexer)','colunas da planilha nova: '+C.join('|'));
ok(!C.some(h=>/e-?mail|indicado/i.test(h)),'sem E-mail e sem Indicado por');
{const sh=PLAN[pl.id].abas[0],rg=sh.regras||[],cor=(col,t)=>rg.find(r=>r.col===col&&r.t===t);
 ok(cor(9,'Fechado')?.bg==='#0b8043'&&cor(9,'Perdido')?.bg==='#a61c00'&&cor(5,'Google')?.bg==='#fff2cc'&&cor(5,'Site')?.bg&&cor(12,'Sem resposta')&&rg.some(r=>r.col===6),'cores por valor: etapa, origem, área, motivo da perda ('+rg.length+' regras)');
 ok((sh.val[5]?.lista||[]).includes('Google')&&(sh.val[6]?.lista||[]).length>0&&sh.fixasC===2,'listas suspensas e colunas Data/Nome fixas');}
let L=linhas(pl.id);ok(L.length===1&&L[0].Nome==='Carlos Já Cadastrado'&&L[0].Etapa==='Aguardando cliente'&&/^✔ /.test(L[0]['No sistema'])&&L[0]['ID (não mexer)'],'lead que já existia foi para a planilha '+JSON.stringify(L[0]));
// 2) marketing preenche linhas: uma nova e uma do Carlos (telefone em outro formato)
const hoje=await p.evaluate(()=>today());
addLinha(pl.id,{'Data':'01/12/2026','Nome':'Ana Pereira','Telefone / WhatsApp':'14 98888-2222','Cidade / UF':'Bauru/SP','Origem':'google','Área':'Previdenciário','Motivo da procura':'Aposentadoria negada','Observações':'Já tem o CNIS'});
addLinha(pl.id,{'Nome':'Carlos (repetido)','Telefone / WhatsApp':'+55 14 99777-1111','Cidade / UF':'Jaú/SP','Origem':'Indicação'});
addLinha(pl.id,{'Nome':'Bruno Novo','Telefone / WhatsApp':'11 97777-3333','Origem':'TikTok','Área':'Área Inexistente'});
const r1=await p.evaluate(()=>lpBuscar('manual'));ok(r1.novos===2&&r1.ligados===1&&!r1.erro,'busca: 2 novos + 1 ligado sem duplicar '+JSON.stringify(r1));
const ana=await p.evaluate(()=>{const l=db.leads.find(x=>x.nome==='Ana Pereira'),pz=byId('prazos',l.prazoId);return {st:l.status,or:l.origem,ar:l.area,cat:l.assuntoCat,as:l.assunto,ds:l.descricao,pc:l.primeiroContato.slice(0,10),pz:pz&&{t:pz.titulo,d:pz.data,c:contatoDe(pz)},id:l.id};});
ok(ana.st==='Em atendimento'&&ana.or==='Google'&&ana.ar==='Previdenciário'&&ana.cat==='Aposentadoria negada'&&ana.as==='Já tem o CNIS'&&!ana.ds&&ana.pc==='2026-12-01','lead criado da linha '+JSON.stringify(ana));
ok(ana.pz&&ana.pz.t==='📞 Primeiro contato com Ana Pereira'&&ana.pz.d===hoje&&ana.pz.c==='Lead','tarefa “Primeiro contato” para hoje (em Contatos a fazer)');
const car=await p.evaluate(id=>({n:db.leads.filter(x=>/Carlos/.test(x.nome)).length,cid:byId('leads',id).cidade,st:byId('leads',id).status}),await p.evaluate(()=>_carlos));
ok(car.n===1&&car.cid==='Jaú/SP'&&car.st==='Aguardando cliente','Carlos não duplicou; cidade vazia completada; etapa mantida');
const bru=await p.evaluate(()=>{const l=db.leads.find(x=>x.nome==='Bruno Novo');return {or:l.origem,ar:l.area,ds:l.descricao,lista:OPT.origemLead.includes('TikTok')};});
ok(bru.or==='TikTok'&&bru.lista&&!bru.ar&&/Área informada na planilha: Área Inexistente/.test(bru.ds),'origem nova entra na lista; área desconhecida vai para a descrição');
L=linhas(pl.id);ok(L.length===4&&L.every(x=>x['ID (não mexer)']&&/^✔ /.test(x['No sistema'])),'todas as linhas marcadas com ID e “✔ No sistema”');
ok(L.find(x=>x.Nome==='Ana Pereira').Etapa==='Em atendimento'&&/^\d\d\/\d\d\/\d{4}/.test(L.find(x=>x.Nome==='Ana Pereira')['Próximo contato']),'acompanhamento da Ana na planilha');
const ids=new Set(L.map(x=>x['ID (não mexer)']));ok(ids.size===3,'linha repetida do Carlos aponta para o mesmo lead');
const r2=await p.evaluate(()=>lpBuscar('manual'));ok(r2.novos===0&&r2.ligados===0,'2ª busca não traz nada de novo');
// 3) follow-up da Ana: concluir o 1º contato com “mandei mensagem” → ver se respondeu (2 dias) → não respondeu ×3 → Perdido (sem resposta)
await p.evaluate(id=>A.prazoConcluir({id:byId('leads',id).prazoId}),ana.id);await p.waitForTimeout(200);
await p.click('label.chk:has(input[name=como][value="msg"])');await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(300);
let fa=await p.evaluate(id=>{const l=byId('leads',id),pz=byId('prazos',l.prazoId);return {t:pz.titulo,d:pz.data,v:pz.leadVer,st:l.status,ct:l.contatoTipo};},ana.id);
ok(fa.t==='👀 Ver se Ana Pereira respondeu'&&fa.d===await p.evaluate(()=>addDays(today(),2))&&fa.v&&fa.st==='Em atendimento','mandei mensagem → “ver se respondeu” em 2 dias');
for(const [n,dias] of [[1,5],[2,10]]){await p.evaluate(id=>A.leadVer({id:byId('leads',id).prazoId,r:'nao'}),ana.id);await p.waitForTimeout(200);
  ok(await p.inputValue('[name=prox]')===await p.evaluate(d=>addDays(today(),d),dias),`${n}ª sem resposta: próxima verificação em ${dias} dias`);
  await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(250);}
fa=await p.evaluate(id=>({st:byId('leads',id).status,sr:byId('leads',id).semResposta,ant:byId('leads',id).etapaAntesFU}),ana.id);ok(fa.st==='Follow-up'&&fa.sr===2&&fa.ant==='Em atendimento','Follow-up com 2 tentativas');
await p.evaluate(id=>A.leadVer({id:byId('leads',id).prazoId,r:'nao'}),ana.id);await p.waitForTimeout(200);
const lim=await p.evaluate(()=>({acao:mForm.querySelector('[name=acao]:checked')?.value,txt:document.querySelector('.lvLim')?.textContent||''}));ok(lim.acao==='perder'&&/3ª tentativa/.test(lim.txt),'3ª sem resposta sugere Perdido');
await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(300);
fa=await p.evaluate(id=>{const l=byId('leads',id);return {st:l.status,mp:l.motivoPerda,pend:db.prazos.filter(x=>x.leadId===id&&!x.concluido).length,cv:db.conversas.filter(c=>c.leadId===id&&/sem resposta/.test(c.assunto)).length};},ana.id);
ok(fa.st==='Perdido'&&fa.mp==='Sem resposta'&&!fa.pend&&fa.cv===3,'Perdido (sem resposta), sem tarefa pendente, 3 tentativas no histórico '+JSON.stringify(fa));
// 4) Bruno: mandei mensagem, depois o lead respondeu por outro caminho (Registrar contato) → a verificação some sozinha
const bid=await p.evaluate(()=>db.leads.find(x=>x.nome==='Bruno Novo').id);
await p.evaluate(id=>A.prazoConcluir({id:byId('leads',id).prazoId}),bid);await p.waitForTimeout(200);await p.click('label.chk:has(input[name=como][value="msg"])');await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(250);
const verB=await p.evaluate(id=>byId('leads',id).prazoId,bid);
await p.evaluate(id=>upsert('conversas',{leadId:id,dataHora:nowLocal(),canal:'WhatsApp',iniciadoPor:'cliente',assunto:'Respondeu',relato:'Oi, tenho interesse'}),bid);await p.waitForTimeout(150);
const rb=await p.evaluate(({id,v})=>({existe:!!byId('prazos',v),pz:byId('leads',id).prazoId,ct:byId('leads',id).contatoTipo}),{id:bid,v:verB});ok(!rb.existe&&!rb.pz&&!rb.ct,'conversa registrada retirou o “ver se respondeu” '+JSON.stringify(rb));
// 5) Reunião agendada pelo funil: pede data/hora → compromisso “Reunião” na Agenda (não em Contatos a fazer)
const dReu=await p.evaluate(()=>addDays(today(),3));
await p.evaluate(id=>setLeadStatus(byId('leads',id),'Reunião agendada'),bid);await p.waitForTimeout(200);ok(/Reunião agendada/.test(await tit()),'mover para Reunião agendada abre a data');
await p.fill('[name=reuniaoData]',dReu);await p.fill('[name=reuniaoHora]','15:00');await p.fill('[name=reuniaoLocal]','Escritório');await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(250);
const reu=await p.evaluate(id=>{const l=byId('leads',id),pz=byId('prazos',l.reuniaoId);return {st:l.status,pz:pz&&{t:pz.titulo,tipo:pz.tipo,d:pz.data,h:pz.hora,loc:pz.local,c:contatoDe(pz)}};},bid);
ok(reu.st==='Reunião agendada'&&reu.pz&&reu.pz.tipo==='Reunião'&&reu.pz.d===dReu&&reu.pz.h==='15:00'&&reu.pz.loc==='Escritório'&&reu.pz.c==='','reunião na Agenda '+JSON.stringify(reu));
await p.evaluate(()=>go('#/leads'));await p.waitForTimeout(300);
ok(await p.evaluate(()=>/🤝 reunião/.test(document.querySelector('.kcol[data-col="Reunião agendada"]').innerText)),'cartão do funil mostra a reunião');
// concluir a reunião abre o registro (como foi a reunião)
await p.evaluate(id=>A.prazoConcluir({id:byId('leads',id).reuniaoId}),bid);await p.waitForTimeout(200);ok(/Concluir a reunião/.test(await tit()),'concluir a reunião abre o registro');await p.click('#mCancel');
// Perdido pelo funil pede o motivo (lista)
const cid=await p.evaluate(()=>_carlos);await p.evaluate(id=>setLeadStatus(byId('leads',id),'Perdido'),cid);await p.waitForTimeout(200);
await p.selectOption('[name=motivoPerda]','Achou caro');await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(200);
ok(await p.evaluate(id=>byId('leads',id).status==='Perdido'&&byId('leads',id).motivoPerda==='Achou caro',cid),'Perdido pelo funil grava o motivo da lista');
// 6) a planilha recebe o acompanhamento
await p.evaluate(()=>lpSync(true));L=linhas(pl.id);
const la=L.find(x=>x.Nome==='Ana Pereira'),lb=L.find(x=>x.Nome==='Bruno Novo'),lc=L.find(x=>x.Nome==='Carlos Já Cadastrado');
ok(la.Etapa==='Perdido'&&la['Motivo da perda']==='Sem resposta'&&la['Próximo contato']===''&&la['Último contato']===fmtBR(new Date()),'Ana na planilha: Perdido / Sem resposta / último contato hoje '+JSON.stringify(la));
ok(lb.Etapa==='Reunião agendada'&&/\(reunião\)/.test(lb['Próximo contato']),'Bruno na planilha: reunião no próximo contato');
ok(lc.Etapa==='Perdido'&&lc['Motivo da perda']==='Achou caro','Carlos na planilha: Perdido / Achou caro');
ok(lb['Cidade / UF']===''&&L.find(x=>x.Nome==='Ana Pereira')['Observações']==='Já tem o CNIS','sistema não reescreve o que o marketing digitou');
// lead cadastrado no app vai para a planilha (linha nova)
await p.evaluate(()=>{upsert('leads',{nome:'Diana Do App',telefone:'11 95555-0000',status:'Proposta enviada'});});await p.evaluate(()=>lpSync(true));
ok(linhas(pl.id).some(x=>x.Nome==='Diana Do App'&&x.Etapa==='Proposta enviada'),'lead cadastrado no app ganhou linha na planilha');
// 7) importação única da planilha antiga do marketing (colunas do print do usuário)
const antiga=new Ss('Leads marketing');const sa=antiga.abas[0];
sa.d=[['Nome','Telefone','Cidade','Data','Motivo da procura','Origem','Status','Último contato','Próxima ação','Próximo contato','Motivo encerramento','Observações'],
  ['Eva Antiga','14 91111-0001','Bauru','10/11/2026','Revisão da vida toda','Instagram','Em atendimento','20/11/2026','Pedir documentos','10/01/2099','','Primeira conversa ok'],
  ['Fábio Antigo','14 91111-0002','Jaú','05/11/2026','Trabalhista','Google','Aguardando retorno','18/11/2026','','','',''],
  ['Gil Antigo','14 91111-0003','','01/10/2026','Inventário','Indicação','Contrato fechado','15/10/2026','','','',''],
  ['Hugo Antigo','14 91111-0004','','01/09/2026','Divórcio','Site','Encerrado','10/09/2026','','','Valor alto demais',''],
  ['Ana P.','(14) 98888-2222','','','','','Em atendimento','','','','',''],
  ['Ivo Estranho','14 91111-0005','','','','','Status maluco','','','','','']];
const pv=await p.evaluate(async id=>{const r=await lpImportarAntiga('https://docs.google.com/spreadsheets/d/'+id+'/edit?gid=0#gid=0');return {total:r.total,novos:r.novos,ja:r.ja,porSt:r.porSt,desc:r.desc};},antiga.id);
ok(pv.total===6&&pv.novos===5&&pv.ja===1&&pv.desc.join()==='Status maluco','prévia da importação '+JSON.stringify(pv));
const ia=await p.evaluate(async id=>{const r=await lpImportarAntiga(id);return lpAntigaAplicar(r.linhas);},antiga.id);ok(ia.novos===5,'importou 5 (Ana não duplicou)');
const st=await p.evaluate(()=>Object.fromEntries(db.leads.filter(l=>l.planOrigem==='antiga').map(l=>[l.nome,[l.status,l.motivoPerda||'',l.proximoContato||'',l.fechadoEm||''].join('/')])));
ok(st['Eva Antiga']==='Em atendimento//2099-01-10/'&&st['Fábio Antigo']==='Aguardando cliente///'&&/^Fechado\/\/\/2026-10-15$/.test(st['Gil Antigo'])&&st['Hugo Antigo']==='Perdido/Valor alto demais//2026-09-10'&&st['Ivo Estranho']==='Em atendimento///','etapas da planilha antiga '+JSON.stringify(st));
ok(await p.evaluate(()=>OPT.motivoPerda.includes('Valor alto demais')&&db.leads.filter(l=>/^Ana/.test(l.nome)).length===1),'motivo de encerramento entrou na lista; Ana não duplicou');
ok(await p.evaluate(()=>/Próxima ação \(planilha antiga\): Pedir documentos/.test(db.leads.find(l=>l.nome==='Eva Antiga').orientacao)&&db.leads.find(l=>l.nome==='Eva Antiga').prazoId),'próxima ação vira orientação; próximo contato futuro vira tarefa');
ok(await p.evaluate(()=>!db.leads.find(l=>l.nome==='Gil Antigo').pessoaId),'contrato fechado antigo não cria cliente sozinho');
await p.evaluate(()=>lpSync(true));ok(linhas(pl.id).filter(x=>/Antigo|Antiga|Estranho/.test(x.Nome)).length===5,'leads antigos foram para a planilha nova');
const prob=await p.evaluate(()=>vincProblemas().filter(x=>/lead|Origem|motivo|Etapa/i.test(JSON.stringify(x))));ok(!prob.length,'Verificação sem referências quebradas '+JSON.stringify(prob).slice(0,200));
// 8) tela 📊 Planilha
await p.evaluate(()=>go('#/leads'));await p.waitForTimeout(300);
ok(await p.evaluate(()=>!!document.querySelector('#view h1 [data-act="leadPlan"]')&&/planilha: buscada/.test(document.querySelector('#view .toolbar').innerText)),'botão 📊 Planilha e situação na tela de Leads');
await p.evaluate(()=>A.leadPlan());await p.waitForTimeout(200);ok(/Planilha de leads/.test(await tit())&&!!(await p.$('#lpBuscar')),'tela da planilha');
await p.evaluate(()=>mForm.querySelectorAll('details').forEach(d=>d.open=true));await p.fill('[name=fuDias]','3, 7');await p.fill('[name=fuMax]','2');await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(200);
ok(await p.evaluate(()=>JSON.stringify(leadFUCfg())==='{"dias":[3,7],"max":2}'),'intervalos do follow-up configuráveis');
// 8c) padrão: o sistema NÃO mexe nas cores/listas da planilha; com “manter as minhas” desmarcado, lista nova → cores/listas refeitas sozinhas
ok(await p.evaluate(()=>lpCorPropria()&&!document.getElementById('lpCores')),'padrão: manter as cores e listas da planilha');
{const sh=PLAN[pl.id].abas[0];const antes=JSON.stringify([sh.regras,sh.val]);await p.evaluate(()=>{upsert('leads',{nome:'Assunto Antes',status:'Em atendimento',assunto:'Tema que não está na lista'});});await p.evaluate(()=>lpSync(true));
 ok(JSON.stringify([sh.regras,sh.val])===antes,'com “manter as minhas”, lista nova não mexe nas cores nem nas listas da planilha');}
await p.evaluate(()=>A.leadPlan());await p.waitForTimeout(200);ok(await p.evaluate(()=>mForm.elements.corPropria.checked&&!document.getElementById('lpCores')),'caixinha “Manter as cores…” vem marcada e sem o botão “Refazer cores”');
await p.evaluate(()=>{mForm.elements.corPropria.checked=false;});await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(300);
ok(await p.evaluate(()=>lpCfg().corSistema===true&&!lpCorPropria()),'desmarcar = o sistema cuida das cores');
await p.evaluate(()=>{addOpcao('assuntoLead','Usucapião');upsert('leads',{nome:'Assunto Novo',status:'Em atendimento',assuntoCat:'Usucapião'});});await p.evaluate(()=>lpSync(true));
ok((PLAN[pl.id].abas[0].val[7]?.lista||[]).includes('Usucapião')&&(PLAN[pl.id].abas[0].regras||[]).some(r=>r.col===7&&r.t==='Usucapião'),'assunto novo (lista do app) entrou na lista da planilha e ganhou cor');
// 8d) planilha montada pelo usuário (prints de dez/2026): Telefone, Cidade/UF, Assunto (lista que REJEITA valor fora dela), Observações, sem Área, ID oculta no fim
//     Assunto ↔ l.assuntoCat (lista “Assuntos dos leads”) · Observações ↔ l.assunto (resumo em poucas palavras) · o relato (descricao) não vai para a planilha
{const minha=new Ss('Leads (minha)');const sm=minha.abas[0];
 sm.d=[['Data','Nome','Telefone','Cidade/UF','Origem','Assunto','Observações','Etapa','Último contato','Próximo contato','Motivo da perda','No sistema','ID (não mexer)']];
 const ASS=['Aposentadoria','Assédio moral','Auxílio-acidente','BPC/LOAS','Cálculo rescisório','Empréstimo CLT','Diferença salarial','Insalubridade','Outros assuntos','Reconhecimento de vínculo','Rescisão indireta','Verbas rescisórias'];
 ok(await p.evaluate(A=>JSON.stringify(OPT.assuntoLead.slice(0,12))===JSON.stringify(A),ASS),'lista “Assuntos dos leads” com as 12 opções da planilha');
 sm.regras=[{t:'Site',bg:'#00ff00'},{t:'Aposentadoria',bg:'#eeeeee'}];sm.val={5:{lista:['Google','Site','Instagram','Indicação','Facebook']},6:{lista:ASS.slice(),inv:false}};const cores=()=>JSON.stringify(sm.regras);const antes=cores();
 await p.evaluate(()=>{setLpCfg({corSistema:false});closeModal();A.leadPlan();});await p.waitForTimeout(200);
 await p.evaluate(()=>mForm.querySelectorAll('details').forEach(d=>d.open=true));await p.fill('[name=url]','https://docs.google.com/spreadsheets/d/'+minha.id+'/edit#gid=0');
 ok(await p.evaluate(()=>mForm.elements.corPropria.checked),'trocar a planilha: “manter as minhas cores” marcado');
 await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(1500);await p.evaluate(()=>lpSync(true));
 const nL=await p.evaluate(()=>db.leads.length);let M=linhas(minha.id);const L_=n=>linhas(minha.id).find(x=>x.Nome===n);
 ok(await p.evaluate(id=>lpCfg().id===id,minha.id)&&M.length===nL&&M.every(x=>x['ID (não mexer)']&&/^✔ /.test(x['No sistema'])),`planilha do usuário recebeu todos os leads do app (${M.length}/${nL})`);
 ok(!await p.evaluate(()=>lpEst().syncErro),'lista que rejeita valor não trava a atualização');
 const ana2=L_('Ana Pereira');ok(ana2&&ana2.Assunto==='Aposentadoria'&&ana2['Observações']==='Já tem o CNIS'&&ana2['Cidade/UF']==='Bauru/SP','Ana: Assunto da lista (“Aposentadoria negada” → Aposentadoria) e Observações = resumo '+JSON.stringify(ana2));
 ok(L_('Eva Antiga')['Observações']==='Revisão da vida toda'&&!M.some(x=>x['Observações']==='Primeira conversa ok'),'Observações = resumo em poucas palavras; o relato do atendimento não vai para a planilha');
 ok(L_('Carlos Já Cadastrado')?.Etapa==='Perdido','etapa vai para a coluna Etapa');
 // planilha → sistema
 addLinha(minha.id,{'Data':'02/12/2026','Nome':'Joana Da Minha','Telefone':'14 96666-4444','Cidade/UF':'Bauru/SP','Origem':'Site','Assunto':'BPC/LOAS','Observações':'mãe idosa'});
 const r3=await p.evaluate(()=>lpBuscar('manual'));ok(r3.novos===1&&!r3.erro,'linha nova na planilha do usuário vira lead '+JSON.stringify(r3));
 const jo=await p.evaluate(()=>{const l=db.leads.find(x=>x.nome==='Joana Da Minha');return {cat:l.assuntoCat,as:l.assunto,cid:l.cidade,or:l.origem,tel:l.telefone,ds:l.descricao};});
 ok(jo.cat==='BPC/LOAS'&&jo.as==='mãe idosa'&&jo.cid==='Bauru/SP'&&jo.or==='Site'&&jo.tel==='14 96666-4444'&&!jo.ds,'Assunto → lista do lead; Observações → resumo '+JSON.stringify(jo));
 ok(linhas(minha.id).filter(x=>x.Nome==='Joana Da Minha').length===1&&L_('Joana Da Minha')['ID (não mexer)'],'linha da Joana ligada (sem duplicar)');
 // o que o usuário escreve na planilha fica, até o app mudar AQUELE campo
 const sh=minha.abas[0],C=cab(minha.id),ci=n=>C.indexOf(n),ln=n=>sh.d.findIndex(r=>r[1]===n);
 sh.d[ln('Ana Pereira')][ci('Observações')]='Editado na planilha';sh.d[ln('Ana Pereira')][ci('Etapa')]='Fechado';sh.d[ln('Carlos Já Cadastrado')][ci('Cidade/UF')]='Digitado na planilha';
 await p.evaluate(()=>{const a=db.leads.find(x=>x.nome==='Ana Pereira');upsert('leads',{id:a.id,telefone:'(14) 98888-0000'});});const rA=await p.evaluate(()=>lpSync(true));
 ok(L_('Ana Pereira').Telefone==='(14) 98888-0000'&&L_('Ana Pereira')['Observações']==='Editado na planilha'&&L_('Ana Pereira').Etapa==='Fechado'&&L_('Carlos Já Cadastrado')['Cidade/UF']==='Digitado na planilha','só o campo mudado no app foi para a planilha; o que foi escrito nela ficou '+JSON.stringify(rA));
 const rT=await p.evaluate(()=>lpSync(true,true));ok(rT.alteradas===0&&L_('Ana Pereira')['Observações']==='Editado na planilha'&&L_('Ana Pereira').Etapa==='Fechado','“🔄 Atualizar a planilha agora” não escreve por cima do que foi alterado na planilha');
 await p.evaluate(()=>{const a=db.leads.find(x=>x.nome==='Ana Pereira');upsert('leads',{id:a.id,assunto:'Resumo novo no app'});});await p.evaluate(()=>lpSync(true));
 ok(L_('Ana Pereira')['Observações']==='Resumo novo no app'&&L_('Ana Pereira').Etapa==='Fechado','alteração nova no app vai para a planilha (só aquele campo)');
 ok(cores()===antes,'cores do usuário intactas');
 // lista que rejeita: valor parecido vira a opção; sem opção parecida → célula fica como está + aviso; acrescentou a opção → entra
 await p.evaluate(()=>{addOpcao('assuntoLead','Revisão da vida toda');upsert('leads',{nome:'Lia Vida Toda',status:'Em atendimento',assuntoCat:'Revisão da vida toda'});upsert('leads',{nome:'Rui Loas',status:'Em atendimento',assuntoCat:'BPC/LOAS idoso'});});
 await p.evaluate(()=>lpSync(true));
 ok(L_('Rui Loas')?.Assunto==='BPC/LOAS','valor parecido vira a opção da lista');
 ok(L_('Lia Vida Toda')&&L_('Lia Vida Toda').Assunto==='','fora da lista: linha criada com o Assunto em branco');
 const av=await p.evaluate(()=>lpEst().syncAviso||'');ok(/Revisão da vida toda/.test(av)&&/Assunto/.test(av)&&/Lia Vida Toda/.test(av)&&!/Rui/.test(av),'aviso com o valor, a coluna e o lead: '+av);
 await p.evaluate(()=>{closeModal();A.leadPlan();});await p.waitForTimeout(200);ok(await p.evaluate(()=>/Revisão da vida toda/.test(document.querySelector('.lpAviso')?.textContent||'')),'aviso aparece na tela 📊 Planilha');await p.evaluate(()=>closeModal());
 sm.val[6].lista.push('Revisão da vida toda');await p.evaluate(()=>lpSync(true));
 ok(L_('Lia Vida Toda').Assunto==='Revisão da vida toda'&&!/Revisão/.test(await p.evaluate(()=>lpEst().syncAviso||'')),'opção acrescentada na planilha: Assunto entra e sai do aviso');
 // regra que o robô não consegue ler: só o flush acusa → grava célula a célula, sem travar e sem apagar
 VAL_CEGA=true;await p.evaluate(()=>{upsert('leads',{nome:'Zeca Cego',status:'Em atendimento',assuntoCat:'Assunto sem opção'});upsert('leads',{id:db.leads.find(x=>x.nome==='Joana Da Minha').id,status:'Aguardando cliente'});});
 await p.evaluate(()=>lpSync(true));
 ok(!await p.evaluate(()=>lpEst().syncErro)&&L_('Joana Da Minha').Etapa==='Aguardando cliente'&&L_('Zeca Cego')&&L_('Zeca Cego').Assunto===''&&/Assunto sem opção/.test(await p.evaluate(()=>lpEst().syncAviso||'')),'validação só acusada no flush: não trava, linha criada, valor avisado');
 ok(L_('Ana Pereira').Assunto==='Aposentadoria','nada apagado');VAL_CEGA=false;
 sm.val[8]={lista:['Só esta'],inv:false};await p.evaluate(()=>upsert('leads',{id:db.leads.find(x=>x.nome==='Joana Da Minha').id,status:'Proposta enviada'}));await p.evaluate(()=>lpSync(true));
 ok(!await p.evaluate(()=>lpEst().syncErro)&&/Etapa/.test(await p.evaluate(()=>lpEst().syncAviso||''))&&L_('Joana Da Minha').Etapa==='Aguardando cliente','etapa fora da lista: avisa, não trava e não apaga');delete sm.val[8];await p.evaluate(()=>lpSync(true));
 ok(L_('Joana Da Minha').Etapa==='Proposta enviada','lista liberada: a etapa entra');
 // robô antigo (sem “versao” na resposta): aviso e nada marcado como enviado
 await p.evaluate(()=>{window._lpo=lpRobo;lpRobo=async c=>{const r=await window._lpo(c);if(c.leadsSync)delete r.versao;return r;};upsert('leads',{id:db.leads.find(x=>x.nome==='Rui Loas').id,cidade:'Marília/SP'});});
 await p.evaluate(()=>lpSync(true));ok(await p.evaluate(()=>/anterior à versão 16/.test(lpEst().syncErro||'')&&db.meta.leadPlanEnv2[db.leads.find(x=>x.nome==='Rui Loas').id].cidade!=='Marília/SP'),'robô antigo: aviso e o campo fica pendente');
 await p.evaluate(()=>{lpRobo=window._lpo;});await p.evaluate(()=>lpSync(true));ok(await p.evaluate(()=>!lpEst().syncErro&&db.meta.leadPlanEnv2[db.leads.find(x=>x.nome==='Rui Loas').id].cidade==='Marília/SP'),'robô novo: enviado');
 // migração (quem já usava a planilha antes): relato que o sistema tinha posto em Observações vira o resumo; o que o usuário escreveu fica; Assunto vem da planilha
 sh.d[ln('Eva Antiga')][ci('Observações')]='Primeira conversa ok';sh.d[ln('Eva Antiga')][ci('Assunto')]='';sh.d[ln('Gil Antigo')][ci('Observações')]='Escrito pelo usuário';sh.d[ln('Gil Antigo')][ci('Assunto')]='Outros assuntos';sh.d[ln('Fábio Antigo')][ci('Etapa')]='Fechado';
 await p.evaluate(()=>{['Eva Antiga','Gil Antigo'].forEach(n=>{db.leads.find(x=>x.nome===n).assuntoCat='';});const env={};lpItens().forEach(it=>{env[it.id]=JSON.stringify([it.etapa,it.ultimo,it.proximo,it.perda,it.cad]);});db.meta.leadPlanEnv=env;db.meta.leadPlanEnv2={};setLpCfg({migr16:false});});
 const rM=await p.evaluate(()=>lpSync(true));
 ok(L_('Eva Antiga')['Observações']==='Revisão da vida toda'&&L_('Eva Antiga').Assunto==='Revisão da vida toda'&&await p.evaluate(()=>db.leads.find(x=>x.nome==='Eva Antiga').assuntoCat==='Revisão da vida toda'),'migração: relato trocado pelo resumo e Assunto preenchido onde estava vazio '+JSON.stringify(L_('Eva Antiga')));
 ok(L_('Gil Antigo')['Observações']==='Escrito pelo usuário'&&await p.evaluate(()=>db.leads.find(x=>x.nome==='Gil Antigo').assuntoCat==='Outros assuntos')&&L_('Fábio Antigo').Etapa==='Fechado','migração: o que o usuário escreveu fica e o Assunto da planilha vai para o lead');
 ok(await p.evaluate(()=>lpCfg().migr16&&!db.meta.leadPlanEnv),'migração feita uma vez só');
 // formulário do lead: Assunto (lista com ＋) e logo depois Observações, antes do contato inicial
 await p.evaluate(()=>{closeModal();formLead();});await p.waitForTimeout(200);
 const fl=await p.evaluate(()=>{const n=[...mForm.querySelectorAll('[name]')].map(e=>e.name);return {ord:['assuntoCat','assunto','primeiroContato'].map(k=>n.indexOf(k)),mais:!!mForm.querySelector('[data-addopt="assuntoLead"]'),lab:mForm.elements.assunto.closest('.fld').textContent};});
 ok(fl.ord[0]>=0&&fl.ord[0]<fl.ord[1]&&fl.ord[1]<fl.ord[2]&&fl.mais&&/Observações/.test(fl.lab),'formulário: Assunto (lista com ＋) → Observações → Contato inicial '+JSON.stringify(fl));
 await p.evaluate(()=>closeModal());
 const C2=cab(minha.id),iA=C2.indexOf('Assunto'),iA0=C2[iA];C2[iA]='Tema';await p.evaluate(()=>lpBuscar('auto'));ok(await p.evaluate(()=>/não tem a coluna “Assunto”/.test(lpEst().erro||'')),'sem coluna Assunto: aviso');C2[iA]=iA0;await p.evaluate(()=>lpBuscar('auto'));}
// robô anterior à 12 (a leitura não traz “versao”) → aviso para atualizar
await p.evaluate(()=>{window._lpo=lpRobo;lpRobo=async c=>{const r=await window._lpo(c);if(c.leadsLer)delete r.versao;return r;};});await p.evaluate(()=>lpBuscar('auto'));
ok(await p.evaluate(()=>/anterior à versão 16/.test(lpEst().erro||'')),'robô anterior à 16: aviso para atualizar');
await p.evaluate(()=>{lpRobo=window._lpo;});
// 9b) “🔎 Onde está o meu robô?” (Publicações › Configurar): links diretos (robô 11) + e-mail para a conta onde o robô roda
await p.evaluate(()=>A.monConfig());await p.waitForTimeout(250);await p.click('#roboOnde');await p.waitForTimeout(600);
const onde=await p.evaluate(()=>({txt:document.getElementById('roboOndeR').innerText,href:document.querySelector('#roboOndeR a')?.href||''}));
ok(onde.href==='https://script.google.com/home/projects/ID_DO_SCRIPT/edit'&&/conta que receber esse e-mail/.test(onde.txt),'onde está o robô: link do código '+JSON.stringify(onde).slice(0,160));
ok(MAILS.length===1&&MAILS[0].to==='conta@robo.test'&&/onde está o robô/.test(MAILS[0].subject)&&/script\.google\.com\/home/.test(MAILS[0].body)&&/Extensões › Apps Script/.test(MAILS[0].body),'e-mail do robô para a própria conta, com o caminho');
ok(await p.evaluate(()=>!(monLocal().roboAlertas||[]).some(a=>/onde/.test(a.titulo))),'o e-mail não vira aviso no app');
await p.click('#mCancel');
// 8b) funil com muitos leads: cada coluna mostra só os primeiros cartões (rolagem dentro da coluna) e o funil inteiro cabe na altura da tela
await p.evaluate(()=>{for(let i=0;i<40;i++)upsert('leads',{nome:'Perdido '+i,status:'Perdido',assunto:'Assunto '+i,area:'Trabalhista',origem:'Google',motivoPerda:'Sem resposta',fechadoEm:'2026-10-01'});closeModal();go('#/leads');});await p.waitForTimeout(500);
const fun=await p.evaluate(()=>{const k=document.querySelector('.kanban').getBoundingClientRect(),c=document.querySelector('.kcol[data-col="Perdido"] .kcards');return {fundo:Math.round(k.bottom),tela:innerHeight,rola:c.scrollHeight>c.clientHeight+10,vis:[...c.querySelectorAll('.kcard')].filter(x=>x.getBoundingClientRect().bottom<=c.getBoundingClientRect().bottom+1).length,linha:[...c.querySelectorAll('.kcard')].some(x=>x.innerText.includes('✖ 01/10/2026 · Sem resposta'))};});
ok(fun.fundo<=fun.tela&&fun.rola&&fun.vis>=2&&fun.vis<=4&&fun.linha,'funil cabe na tela, coluna longa rola por dentro e mostra 2–4 cartões '+JSON.stringify(fun));
// 9) celular
const c=await abrir({...devices()});
await c.evaluate(()=>{upsert('leads',{nome:'Lead Cel',status:'Em atendimento',telefone:'11999990000',proximoContato:today(),contatoTipo:'ver',lembrete:true});sincronizarLembreteLead(db.leads.find(x=>x.nome==='Lead Cel'));});
for(const [n,fn] of [['planilha','A.leadPlan()'],['respondeu?','A.leadVer({id:db.leads.find(x=>x.nome==="Lead Cel").prazoId,r:"nao"})'],['funil','closeModal();go("#/leads")'],['início','closeModal();go("#/")']]){
  await c.evaluate(fn);await c.waitForTimeout(300);const w=await c.evaluate(()=>{let m=0;document.querySelectorAll('#modal:not(.hidden) *, #view .card *').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&r.right>m&&!e.closest('.kanban,.tablewrap'))m=r.right;});return Math.round(m);});
  ok(w<=391,`celular: ${n} cabe em 390 px (${w})`);if(process.env.FOTOS)await c.screenshot({path:require('os').tmpdir()+'/lp_'+n.replace(/\W/g,'')+'.png'});}
ok(await c.evaluate(()=>!!document.querySelector('[data-act="leadVer"][data-r="nao"]')),'Contatos a fazer mostra “📵 não respondeu”');
console.log('errs',errs);if(errs.length)ERR.push('erros na página');console.log('ERROS',ERR);await b.close();})();
function devices(){return require('playwright').devices['iPhone 13'];}
