// Leads (etapas Em atendimento · Reunião agendada · Aguardando cliente · Proposta enviada · Follow-up · Fechado · Perdido):
// migração das etapas antigas · cadastro em blocos · “✔ concluir” a tarefa do lead só conclui ao SALVAR (cancelar = continua pendente)
// · tarefa nova para o próximo contato · “mandei mensagem” → “👀 ver se respondeu” → não respondeu (Follow-up, tentativas) · formulário curto da tarefa do lead · botões na Agenda do dia · 390 px
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');const seed=fs.readFileSync(__dirname+'/seed2.js','utf8');const ERR=[];
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+path.resolve(__dirname,'..','index.html'));await p.waitForTimeout(600);await p.evaluate(`(function(){const t=today();${seed}})()`);
const larg=async(q='#modal *')=>p.evaluate(q=>{let m=0;document.querySelectorAll(q).forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&r.right>m)m=r.right;});return Math.round(m);},q);
const tit=()=>p.evaluate(()=>document.getElementById('modal').classList.contains('hidden')?'':document.getElementById('mTitle').textContent);
// 0) migração das etapas antigas (lista personalizada, leads, ordem fixada e workflow)
const mig=await p.evaluate(()=>{const d=norm({leads:[{id:'a',status:'Em contato'},{id:'b',status:'Reunião agendada'},{id:'c',status:'Proposta enviada'},{id:'d',status:'Minha etapa'}],
  meta:{listas:{statusLead:[{v:'Novo'},{v:'Em contato'},{v:'Reunião agendada'},{v:'Proposta enviada'},{v:'Minha etapa'},{v:'Fechado'},{v:'Perdido'}]},leadOrdem:{'Reunião agendada':'cadAsc'},
  workflows:[{id:'w',gatilhos:[{ev:'lead_etapa',etapa:'Proposta enviada'}],passos:[{acao:'campo',onde:'lead',campo:'status',valor:'Em contato'}]}]}});
  return {st:d.leads.map(x=>x.status).join(','),lista:d.meta.listas.statusLead.map(x=>x.v).join(','),ord:JSON.stringify(d.meta.leadOrdem),wf:d.meta.workflows[0].gatilhos[0].etapa+'/'+d.meta.workflows[0].passos[0].valor};});
console.log('migração:',mig);
if(mig.st!=='Em atendimento,Em atendimento,Follow-up,Minha etapa')ERR.push('migração dos leads: '+mig.st);if(mig.lista!=='Em atendimento,Reunião agendada,Aguardando cliente,Proposta enviada,Follow-up,Minha etapa,Fechado,Perdido')ERR.push('migração da lista: '+mig.lista);
if(mig.ord!=='{"Em atendimento":"cadAsc"}')ERR.push('migração da ordem fixada: '+mig.ord);if(mig.wf!=='Follow-up/Em atendimento')ERR.push('migração do workflow: '+mig.wf);
// migração v3 (quem já estava nas etapas de nov/2026): Novo/Atendimento/Documento/Análise → Em atendimento; motivos da perda digitados entram na lista
const mig3=await p.evaluate(()=>{const d=norm({leads:[{id:'a',status:'Novo'},{id:'b',status:'Documento'},{id:'c',status:'Análise'},{id:'d',status:'Atendimento'},{id:'e',status:'Follow-up'},{id:'f',status:'Perdido',motivoPerda:' Preço alto '}],
  meta:{leadEtapasV2:true,listas:{statusLead:['Novo','Documento','Análise','Atendimento','Follow-up','Fechado','Perdido'].map(v=>({v}))},leadOrdem:{'Documento':'nome'}}});
  return {st:d.leads.map(x=>x.status).join(','),lista:d.meta.listas.statusLead.map(x=>x.v).join(','),mot:d.meta.listas.motivoPerda.map(x=>x.v).join(','),mp:d.leads[5].motivoPerda,ord:JSON.stringify(d.meta.leadOrdem)};});
console.log('migração v3:',mig3);
if(mig3.st!=='Em atendimento,Em atendimento,Em atendimento,Em atendimento,Follow-up,Perdido')ERR.push('migração v3 dos leads');if(mig3.lista!=='Em atendimento,Reunião agendada,Aguardando cliente,Proposta enviada,Follow-up,Fechado,Perdido')ERR.push('migração v3 da lista: '+mig3.lista);
if(!/Preço alto,Outro$/.test(mig3.mot)||mig3.mp!=='Preço alto')ERR.push('motivo da perda digitado não entrou na lista: '+mig3.mot);if(mig3.ord!=='{"Em atendimento":"nome"}')ERR.push('ordem fixada v3');
if((await p.evaluate(()=>OPT.statusLead.join(',')))!=='Em atendimento,Reunião agendada,Aguardando cliente,Proposta enviada,Follow-up,Fechado,Perdido')ERR.push('etapas padrão');
// 1) Novo lead em blocos; etapa Aguardando cliente mostra o que o lead vai enviar; significado da etapa no formulário; mensagem segue a etapa; conversa colada vai recolhida ao histórico
await p.evaluate(()=>formLead({}));await p.waitForTimeout(250);
const gr=await p.evaluate(()=>[...document.querySelectorAll('#mForm details.fgrupo>summary')].map(x=>x.textContent.trim()));console.log('blocos:',gr);
if(!/Dados do lead/.test(gr[0])||!/Contato inicial/.test(gr[1])||!/Andamento/.test(gr[2])||!/Próximo contato/.test(gr[3]))ERR.push('ordem dos blocos do lead');
if(await p.$('[name=valorEstimado]')||await p.$('[name=pessoaId]')||await p.$('[name=perdido]'))ERR.push('campos retirados ainda aparecem');
await p.fill('[name=nome]','Maria Souza');await p.fill('[name=telefone]','14999990000');await p.fill('[name=assunto]','Aposentadoria negada');
await p.fill('[name=descricao]','Pediu aposentadoria e foi negada');await p.fill('[name=orientacao]','Pedi o CNIS');
await p.click('.ldColar summary');await p.fill('[name=ldConversa]','[10:00] Maria: oi');
const vis=n=>p.evaluate(n=>{const e=mForm.elements[n];const f=(e instanceof RadioNodeList?e[0]:e).closest('.fld');return f.offsetParent!==null;},n);
if(await vis('docsPedidos'))ERR.push('documentos aparece fora da etapa Aguardando cliente');
const desc0=await p.evaluate(()=>document.querySelector('.ldDesc').textContent);if(!/entendendo o caso/.test(desc0))ERR.push('significado da etapa inicial: '+desc0);
await p.click('label.chk:has(input[name=status][value="Aguardando cliente"])');if(!(await vis('docsPedidos')))ERR.push('Aguardando cliente não mostrou o que o lead vai enviar');
const desc1=await p.evaluate(()=>document.querySelector('.ldDesc').textContent);if(!/Espera combinada/.test(desc1))ERR.push('significado não mudou com a etapa: '+desc1);
await p.click('label.chk:has(input[name=status][value="Reunião agendada"])');if(!(await vis('reuniaoData'))||await vis('proximoContato'))ERR.push('Reunião agendada: data da reunião / sem próximo contato');
await p.click('label.chk:has(input[name=status][value="Aguardando cliente"])');
await p.fill('[name=docsPedidos]','CNIS');const m1=await p.inputValue('[name=msgContato]');console.log('mensagem Aguardando cliente:',m1);if(!/Conseguiu separar os documentos \(CNIS\)/.test(m1))ERR.push('mensagem não seguiu a etapa');
await p.click('label.chk:has(input[name=status][value="Perdido"])');if(!(await vis('motivoPerda'))||await vis('proximoContato'))ERR.push('Perdido: motivo/próximo contato');
const mot=await p.evaluate(()=>[...mForm.elements.motivoPerda.options].map(o=>o.value).filter(Boolean).join(','));if(!/^Sem resposta,Achou caro/.test(mot)||!(await p.$('[data-addopt="motivoPerda"]')))ERR.push('motivo da perda em lista editável: '+mot);
await p.click('label.chk:has(input[name=status][value="Aguardando cliente"])');
const L1=await larg();console.log('largura novo lead:',L1);if(L1>390)ERR.push('novo lead passa de 390 px');
await p.fill('[name=proximoContato]',await p.evaluate(()=>addDays(today(),2)));
await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(400);
const r1=await p.evaluate(()=>{const l=db.leads.find(x=>x.nome==='Maria Souza');const c=db.conversas.find(x=>x.leadId===l.id);return {st:l.status,docs:l.docsPedidos,as:l.assunto,or:l.orientacao,pz:!!byId('prazos',l.prazoId),rel:c&&c.relato,conv:c&&c.conversa,id:l.id};});
console.log('lead salvo:',r1);if(r1.st!=='Aguardando cliente'||r1.docs!=='CNIS'||!r1.pz)ERR.push('lead não salvou etapa/documentos/lembrete');
if(!/Orientação: Pedi o CNIS/.test(r1.rel||'')||r1.conv!=='[10:00] Maria: oi')ERR.push('contato inicial/conversa colada');
const ficha=await p.evaluate(()=>document.body.innerText);if(!/Minha orientação/.test(ficha)||!/conversa completa colada/.test(ficha))ERR.push('ficha sem orientação/conversa colada');
// 2) funil: 7 colunas e cartão com assunto e documentos
await p.evaluate(()=>go('#/leads'));await p.waitForTimeout(400);
const fun=await p.evaluate(()=>({cols:[...document.querySelectorAll('.kcol')].map(c=>c.dataset.col).join(','),card:document.querySelector('.kcard').innerText}));
console.log('funil:',fun.cols,'|',fun.card.replace(/\s+/g,' '));if(fun.cols!=='Em atendimento,Reunião agendada,Aguardando cliente,Proposta enviada,Follow-up,Fechado,Perdido')ERR.push('colunas do funil');
if(!(await p.evaluate(()=>/combinou de enviar/.test(document.querySelector('.kcol[data-col="Aguardando cliente"] h3').title))))ERR.push('significado no título da coluna');if(!/Aposentadoria negada/.test(fun.card)||!/aguarda: CNIS/.test(fun.card))ERR.push('cartão sem assunto/documentos');
// 3) concluir pela Agenda do dia: botões; abre a tela; CANCELAR não conclui
const pid=await p.evaluate(id=>{const l=byId('leads',id);upsert('leads',{id,proximoContato:today()});sincronizarLembreteLead(byId('leads',id));return byId('leads',id).prazoId;},r1.id);
await p.evaluate(()=>go('#/'));await p.waitForTimeout(500);
const bts=await p.evaluate(pid=>{const b=document.querySelector(`.agItem [data-act=prazoConcluir][data-id="${pid}"]`);return b?[...b.parentElement.children].map(x=>x.textContent.trim()).join('|'):'';},pid);console.log('agenda do dia:',bts);
if(bts!=='✔ concluir|🎯 lead|🟢 WhatsApp|editar')ERR.push('botões da Agenda do dia: '+bts);
const LA=await larg('.agItem, .agItem *');if(LA>390)ERR.push('agenda do dia passa de 390 px ('+LA+')');
await p.click(`.agItem [data-act=prazoConcluir][data-id="${pid}"]`);await p.waitForTimeout(300);
if(!/Concluir contato com o lead/.test(await tit()))ERR.push('concluir não abriu a tela');
const g2=await p.evaluate(()=>[...document.querySelectorAll('#mForm details.fgrupo>summary')].map(x=>x.textContent.trim()).join('|'));
const como=await p.evaluate(()=>[...mForm.querySelectorAll('[name=como]')].map(x=>x.value+(x.checked?'*':'')).join(','));if(como!=='conversa*,msg')ERR.push('opções “Conversamos / Mandei mensagem”: '+como);if(!/^💬 Contato feito\|📈 Andamento do lead\|📞 Próximo contato/.test(g2))ERR.push('ordem dos blocos do concluir: '+g2);
const env=await p.inputValue('[name=enviada]');if(!/Conseguiu separar/.test(env))ERR.push('mensagem enviada não veio do lembrete');
const L2=await larg();console.log('largura concluir:',L2);if(L2>390)ERR.push('concluir passa de 390 px');
await p.click('#mCancel');await p.waitForTimeout(200);
if(await p.evaluate(pid=>byId('prazos',pid).concluido,pid))ERR.push('CANCELAR concluiu a tarefa');
// caixinha (togglePrazo) também não conclui antes de salvar
await p.evaluate(pid=>A.togglePrazo({id:pid},{checked:true}),pid);await p.waitForTimeout(200);await p.click('#mClose');await p.waitForTimeout(150);
if(await p.evaluate(pid=>byId('prazos',pid).concluido,pid))ERR.push('fechar no X concluiu a tarefa');
// 4) “Mandei mensagem, aguardando resposta”: conclui na hora e cria “👀 Ver se respondeu” (2 dias); depois “não respondeu” → Follow-up, tentativa, nova verificação (5 dias)
await p.evaluate(pid=>A.prazoConcluir({id:pid}),pid);await p.waitForTimeout(250);
await p.click('label.chk:has(input[name=como][value="msg"])');await p.waitForTimeout(100);
const msgModo=await p.evaluate(()=>({resp:mForm.elements.resposta.closest('.fld').offsetParent!==null,ver:mForm.elements.verEm.closest('.fld').offsetParent!==null,and:mForm.elements.status[0].closest('details').offsetParent!==null,verV:mForm.elements.verEm.value}));
if(msgModo.resp||!msgModo.ver||msgModo.and||msgModo.verV!==await p.evaluate(()=>addDays(today(),2)))ERR.push('modo “mandei mensagem”: '+JSON.stringify(msgModo));
await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(300);
const r4a=await p.evaluate(({id,pid})=>{const l=byId('leads',id),n=byId('prazos',l.prazoId);return {velho:byId('prazos',pid).concluido,tit:n&&n.titulo,ver:n&&n.leadVer,nd:n&&n.data,st:l.status,cv:db.conversas.filter(c=>c.leadId===id).map(c=>c.assunto)};},{id:r1.id,pid});
console.log('mandei mensagem:',r4a);if(!r4a.velho||r4a.tit!=='👀 Ver se Maria Souza respondeu'||!r4a.ver||r4a.nd!==await p.evaluate(()=>addDays(today(),2))||r4a.st!=='Aguardando cliente')ERR.push('ver se respondeu: '+JSON.stringify(r4a));
if(!r4a.cv.some(a=>/aguardando resposta/.test(a)))ERR.push('mensagem enviada não foi ao histórico');
const pidV=await p.evaluate(id=>byId('leads',id).prazoId,r1.id);
// concluir a verificação pergunta se respondeu; “não respondeu” (botão) → Follow-up
await p.evaluate(pid=>A.prazoConcluir({id:pid}),pidV);await p.waitForTimeout(200);if(!/respondeu\?/.test(await tit()))ERR.push('concluir “ver se respondeu” não perguntou: '+await tit());await p.click('#mCancel');
await p.evaluate(pid=>A.leadVer({id:pid,r:'nao'}),pidV);await p.waitForTimeout(250);
const m2=await p.inputValue('[name=msg]');if(!/ainda tem interesse/.test(m2))ERR.push('mensagem de retomada');
const d5v=await p.evaluate(()=>addDays(today(),5));if(await p.inputValue('[name=prox]')!==d5v)ERR.push('2ª verificação não ficou em 5 dias');
const L4=await larg();if(L4>390)ERR.push('“respondeu?” passa de 390 px');
await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(300);
const r4=await p.evaluate(({id,pid})=>{const l=byId('leads',id),n=byId('prazos',l.prazoId);return {velho:byId('prazos',pid).concluido,novo:l.prazoId!==pid,nd:n&&n.data,np:n&&!n.concluido&&n.leadVer,st:l.status,ant:l.etapaAntesFU,sr:l.semResposta,cv:db.conversas.filter(c=>c.leadId===id).map(c=>c.assunto)};},{id:r1.id,pid:pidV});
console.log('não respondeu:',r4);if(!r4.velho||!r4.novo||r4.nd!==d5v||!r4.np)ERR.push('tarefa velha/nova');if(r4.st!=='Follow-up'||r4.sr!==1||r4.ant!=='Aguardando cliente')ERR.push('etapa/tentativa');if(!r4.cv.some(a=>/1ª sem resposta/.test(a)))ERR.push('tentativa não foi ao histórico');
// 5) editar a tarefa do lead: formulário curto; mudar a data muda o lead; “formulário completo” ainda existe
const pid2=await p.evaluate(id=>byId('leads',id).prazoId,r1.id);
await p.evaluate(pid=>A.editPrazo({id:pid}),pid2);await p.waitForTimeout(250);
const curto=await p.evaluate(()=>({t:document.getElementById('mTitle').textContent,n:[...mForm.elements].filter(e=>e.name).map(e=>e.name).join(','),f:[...document.querySelectorAll('#mForm .mfoot button')].map(x=>x.textContent.trim()).join('|')}));
console.log('formulário curto:',curto);if(!/Contato com o lead/.test(curto.t)||/dataFatal|tipo|processoId/.test(curto.n))ERR.push('formulário curto: '+curto.n);
if(curto.f!=='Excluir|Cancelar|✔ Concluir contato|Salvar|Salvar e continuar →')ERR.push('rodapé do formulário curto: '+curto.f);
const d5=await p.evaluate(()=>addDays(today(),5));await p.fill('[name=data]',d5);await p.fill('[name=hora]','10:30');await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(250);
const r5=await p.evaluate(({id,pid})=>({lp:byId('leads',id).proximoContato,pd:byId('prazos',pid).data,ph:byId('prazos',pid).hora}),{id:r1.id,pid:pid2});if(r5.lp!==d5||r5.pd!==d5||r5.ph!=='10:30')ERR.push('formulário curto não gravou: '+JSON.stringify(r5));
await p.evaluate(pid=>A.editPrazo({id:pid}),pid2);await p.waitForTimeout(200);await p.click('.ldCompleto');await p.waitForTimeout(250);
if(!(await p.$('[name=dataFatal]')))ERR.push('formulário completo não abriu');await p.click('#mCancel');
// 6) “respondeu” → registra a conversa (volta à etapa de antes do Follow-up); etapa Fechado: sem próximo contato, oferece converter
await p.evaluate(pid=>A.leadVer({id:pid,r:'sim'}),pid2);await p.waitForTimeout(250);
const st6=await p.evaluate(()=>mForm.querySelector('[name=status]:checked').value);if(st6!=='Aguardando cliente')ERR.push('respondeu não voltou à etapa de antes do Follow-up: '+st6);
await p.fill('[name=resposta]','Topou contratar');
await p.click('label.chk:has(input[name=status][value="Fechado"])');if(await vis('proximoContato'))ERR.push('Fechado ainda mostra próximo contato');
await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(600);
if(!(await p.$('#mForm [name=modo]')))ERR.push('Fechado não perguntou se o cliente já está cadastrado');else{await p.click('#mForm .mfoot button[type=submit]');await p.waitForTimeout(400);}
const r6=await p.evaluate(id=>({st:byId('leads',id).status,sr:byId('leads',id).semResposta,pend:db.prazos.filter(x=>x.leadId===id&&!x.concluido).length,cli:!!byId('leads',id).pessoaId}),r1.id);console.log('fechado:',r6);
if(r6.st!=='Fechado'||r6.sr!==0||r6.pend)ERR.push('Fechado: '+JSON.stringify(r6));
// depois de cliente: a tarefa usa o formulário completo
if(r6.cli){const x=await p.evaluate(id=>{const t=upsert('prazos',{titulo:'Tarefa do novo cliente',tipo:'Tarefa',data:today(),leadId:id,situacao:'Pendente'});A.editPrazo({id:t.id});return document.querySelector('[name=dataFatal]')?1:0;},r1.id);if(!x)ERR.push('cliente convertido ainda usa o formulário curto');await p.click('#mCancel');}
else ERR.push('Fechado não converteu em cliente');
// 7) compromisso comum continua concluindo direto
const t7=await p.evaluate(()=>{const x=upsert('prazos',{titulo:'Tarefa comum',tipo:'Tarefa',data:today(),situacao:'Pendente'});A.prazoConcluir({id:x.id});return {c:byId('prazos',x.id).concluido,m:document.getElementById('modal').classList.contains('hidden')};});
if(!t7.c||!t7.m)ERR.push('tarefa comum mudou de comportamento');
console.log('errs',errs);console.log('ERROS',ERR);await b.close();})();
