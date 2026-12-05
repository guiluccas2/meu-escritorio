// ⚖️ Recursos do processo: histórico no cadastro (com ＋/✏️ das listas), recurso em curso (chip, filtro, coluna), sugestões sem IA
// pelas publicações/andamentos (classe do DJEN, interposição, resultado, remessa ao TST), ignorar, renomear opção, Verificação, workflow, 390 px
const {chromium}=require('playwright');const path=require('path');const ERR=[];
(async()=>{const b=await chromium.launch();
for(const [w,h] of [[1300,850],[390,800]]){
  const ctx=await b.newContext({viewport:{width:w,height:h}});
  await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept(d.type()==='prompt'?'Recurso adesivo':undefined));
  await p.goto('file://'+path.resolve(__dirname,'..','index.html'));await p.waitForTimeout(600);
  const r=await p.evaluate(async()=>{const o={};const espera=ms=>new Promise(s=>setTimeout(s,ms));const clica=sel=>{const e=document.querySelector(sel);if(!e)throw new Error('não achei '+sel);e.click();};
    const c=upsert('pessoas',{nome:'Maria Teste',tipo:'Cliente',pasta:'P0001'});
    const pr=upsert('processos',{clienteId:c.id,seq:1,titulo:'Ação trabalhista',numero:'0010001-23.2023.5.15.0089',area:'Trabalhista',status:'Ativo',fase:'Recursal',tipoProc:'Judicial'});save();
    // 1. cadastro do processo: grupo ⚖️ Recursos, linhas, ＋ e ✏️
    formProc(byId('processos',pr.id));await espera(100);
    o.grupo=!!mForm.querySelector('#recBox')&&!!mForm.querySelector('#recAdd');
    mForm.querySelector('#recAdd').click();mForm.querySelector('#recAdd').click();
    const rows=()=>[...mForm.querySelectorAll('.rec-row')];
    const r1=rows()[0],r2=rows()[1];
    r1.querySelector('.rTipo').value='ROT – Recurso Ordinário Trabalhista';r1.querySelector('.rQuem').value='Parte contrária';r1.querySelector('.rData').value='2025-03-10';r1.querySelector('.rRes').value='Não provido';r1.querySelector('.rDataRes').value='2025-06-01';r1.querySelector('.rOnde').value='TRT – turma';
    r2.querySelector('.rTipo').value='RR – Recurso de Revista';r2.querySelector('.rQuem').value='Parte contrária';r2.querySelector('.rData').value='2025-07-02';r2.querySelector('.rOnde').value='TRT – admissibilidade (Vice-Presidência)';
    // ＋ na linha (prompt → “Recurso adesivo”): entra na lista e nas duas linhas
    r2.querySelector('[data-addopt="tipoRecurso"]').click();await espera(30);
    o.maisLinha=r2.querySelector('.rTipo').value;o.maisOutra=[...r1.querySelector('.rTipo').options].some(x=>x.value==='Recurso adesivo');
    r2.querySelector('.rTipo').value='RR – Recurso de Revista';
    // ✏️ na linha: renomeia “Parte contrária”? (protegida) — renomeia “Ambas as partes” e confere que as linhas atualizam
    r1.querySelector('[data-edlista="quemRecurso"]').click();await espera(40);
    o.trava=[...document.querySelectorAll('#lsOv .lsV')].find(x=>x.value==='Parte contrária').readOnly;
    [...document.querySelectorAll('#lsOv .lsV')].find(x=>x.value==='Ambas as partes').value='Ambas';document.querySelector('#lsOv [data-lo="salvar"]').click();await espera(30);
    o.quemLinhas=[...r2.querySelector('.rQuem').options].map(x=>x.value);o.quemMantido=r1.querySelector('.rQuem').value;
    mForm.requestSubmit();await espera(150);
    let P=byId('processos',pr.id);o.salvos=(P.recursos||[]).map(x=>[x.tipo.split(' ')[0],x.quem,x.resultado]);
    o.atual=recTxt(recAtual(P));
    // 2. ficha: chip + seção
    go('#/processo/'+pr.id);await espera(150);
    o.chip=document.querySelector('.procChips .recChip')?.textContent||'';
    o.secao=document.querySelectorAll('#recDet .recL').length;
    o.largFicha=document.documentElement.scrollWidth;
    // 3. publicação do TST como AIRR → sugestão “registrar AIRR (no TST)”
    db.monitor.push({id:'pub1',tipo:'publicacao',fonte:'DJEN',status:'nova',numero:pr.numero,data:'2025-11-12',tribunal:'TST',orgao:'7ª Turma',titulo:'Intimação · Despacho · AGRAVO DE INSTRUMENTO EM RECURSO DE REVISTA',classe:'AGRAVO DE INSTRUMENTO EM RECURSO DE REVISTA',texto:'Vistos. Autos recebidos do TRT.',processoId:pr.id});
    // e o RR foi denegado (publicação do TRT)
    db.monitor.push({id:'pub0',tipo:'publicacao',fonte:'DJEN',status:'nova',numero:pr.numero,data:'2025-09-20',tribunal:'TRT15',orgao:'Vice-Presidência',titulo:'Intimação · Decisão · RECURSO DE REVISTA',classe:'RECURSO DE REVISTA',texto:'Diante do exposto, DENEGO SEGUIMENTO ao recurso de revista.',processoId:pr.id});
    // não é recurso: “prazo para interposição de recurso ordinário”
    db.andamentos.push({id:'a0',processoId:pr.id,data:'2025-01-10',tipo:'Publicação / Intimação',descricao:'Sentença publicada. Fica aberto o prazo para interposição de recurso ordinário.'});
    save();P=byId('processos',pr.id);
    let sg=recSugestoes(P);o.sug1=sg.map(s=>s.k+':'+s.sigla+':'+(s.res||s.onde||''));
    // a publicação também mostra a sugestão
    go('#/publicacoes');await espera(150);o.naPub=!!document.querySelector('#pub_pub1 [data-act="recSugOk"]')&&!!document.querySelector('#pub_pub0 [data-act="recSugOk"]');
    // aceita “RR denegado” (abre o formulário com o resultado já preenchido)
    go('#/processo/'+pr.id);await espera(120);
    const bRes=[...document.querySelectorAll('#recDet [data-act="recSugOk"]')].find(x=>x.dataset.ch.startsWith('res|')&&x.closest('.recSug').textContent.includes('RR')&&!x.closest('.recSug').textContent.includes('AIRR'));bRes.click();await espera(60);
    o.formRes=[mForm.elements.tipo.value.split(' ')[0],mForm.elements.resultado.value,mForm.elements.dataRes.value];
    o.formTemEd=!!mForm.querySelector('[data-edlista="tipoRecurso"]')&&!!mForm.querySelector('[data-addopt="resRecurso"]');
    mForm.requestSubmit();await espera(120);
    P=byId('processos',pr.id);o.rrRes=P.recursos.find(x=>x.tipo.startsWith('RR')).resultado;
    // aceita “registrar AIRR”
    const bNovo=[...document.querySelectorAll('#recDet [data-act="recSugOk"]')].find(x=>x.dataset.ch.startsWith('novo|AIRR|'));bNovo.click();await espera(60);
    o.formNovo=[mForm.elements.tipo.value,mForm.elements.onde.value,mForm.elements.data.value];
    mForm.elements.quem.value='Parte contrária';mForm.requestSubmit();await espera(120);
    P=byId('processos',pr.id);o.atual2=recTxt(recAtual(P));o.sug2=recSugestoes(P).map(s=>s.k+':'+s.sigla);
    // 4. remessa ao TST e resultado do AIRR por andamento; ignorar
    upsert('processos',{id:pr.id,recursos:P.recursos.map(x=>x.tipo.startsWith('AIRR')?{...x,onde:'TRT – admissibilidade (Vice-Presidência)'}:x)});
    db.andamentos.push({id:'a1',processoId:pr.id,data:'2025-11-20',tipo:'Movimentação (tribunal)',descricao:'Remetidos os autos para o Tribunal Superior do Trabalho para processar recurso'});
    db.andamentos.push({id:'a2',processoId:pr.id,data:'2026-02-03',tipo:'Acórdão',descricao:'ACORDAM os Ministros, por unanimidade, conhecer do agravo de instrumento e, no mérito, negar-lhe provimento.'});save();
    P=byId('processos',pr.id);sg=recSugestoes(P);o.sug3=sg.map(s=>s.k+':'+s.sigla+':'+(s.res||s.onde||''));
    go('#/processo/'+pr.id);await espera(120);
    const bOnde=[...document.querySelectorAll('#recDet [data-act="recSugIgn"]')].find(x=>x.dataset.ch.startsWith('onde|'));bOnde&&bOnde.click();await espera(60);
    o.ignorou=!recSugestoes(byId('processos',pr.id)).some(s=>s.k==='onde');
    // 5. lista de processos: filtro + chip
    go('#/processos');await espera(120);
    const fil=document.querySelector('[data-f="proc.rec"]');o.temFiltro=!!fil;
    F.proc.rec='@contra';render();await espera(80);o.filtroContra=document.querySelectorAll('#list .recChip').length;
    F.proc.rec='@nosso';render();await espera(80);o.filtroNosso=document.querySelectorAll('#list tbody tr').length;
    F.proc.rec='';render();await espera(50);
    // 6. renomear o tipo na lista → registros acompanham; Verificação acusa opção excluída
    formRecurso(pr.id,{});await espera(50);mForm.querySelector('[data-edlista="tipoRecurso"]').click();await espera(40);
    [...document.querySelectorAll('#lsOv .lsV')].find(x=>x.value.startsWith('AIRR')).value='AIRR – Agravo de Instrumento em RR';document.querySelector('#lsOv [data-lo="salvar"]').click();await espera(30);
    o.formAtualizou=[...mForm.elements.tipo.options].some(x=>x.value==='AIRR – Agravo de Instrumento em RR');closeModal();
    o.renomeado=byId('processos',pr.id).recursos.find(x=>x.tipo.startsWith('AIRR')).tipo;
    o.reconhece=recTipoPorSigla('AIRR');
    db.meta.listas.tipoRecurso=listaItens('tipoRecurso').filter(x=>!x.v.startsWith('ROT'));save();
    o.verif=vincProblemas().some(x=>x.area==='⚖️ Recursos'&&/ROT/.test(x.txt));
    // 7. workflow: AIRR com resultado → cria tarefa
    db.meta.workflows=[{id:'wr',titulo:'Recurso decidido',ativo:true,gatilhos:[{ev:'proc_recurso',resRec:'Não provido'}],passos:[{id:'s1',acao:'compromisso',ctipo:'Tarefa',titulo:'Avaliar próximo recurso',qtd:0,unid:'dc',dir:'depois',ref:'gatilho'}]}];save();
    o.wfProb=wfProblemas(db.meta.workflows[0]);
    P=byId('processos',pr.id);upsert('processos',{id:pr.id,recursos:P.recursos.map(x=>x.tipo.startsWith('AIRR')?{...x,resultado:'Não provido',dataRes:'2026-02-03'}:x)});
    await espera(400);o.wfTarefa=db.prazos.filter(x=>x.titulo==='Avaliar próximo recurso').length;
    o.semCurso=recAtual(byId('processos',pr.id))===null;
    // 8. celular: linhas do cadastro cabem
    formProc(byId('processos',pr.id));await espera(100);mForm.querySelector('#recBox').closest('details')?.setAttribute('open','');await espera(30);
    o.largForm=Math.max(document.documentElement.scrollWidth,...[...mForm.querySelectorAll('.rec-row')].map(x=>Math.ceil(x.getBoundingClientRect().right)));
    o.linhasForm=mForm.querySelectorAll('.rec-row').length;
    return o;});
  const E=m=>ERR.push(w+'px: '+m);
  if(!r.grupo)E('sem grupo Recursos no cadastro');
  if(r.maisLinha!=='Recurso adesivo'||!r.maisOutra)E('＋ na linha não funcionou '+r.maisLinha);
  if(!r.trava)E('opção protegida editável');
  if(!r.quemLinhas.includes('Ambas')||r.quemLinhas.includes('Ambas as partes')||r.quemMantido!=='Parte contrária')E('✏️ não atualizou as linhas '+r.quemLinhas);
  if(JSON.stringify(r.salvos)!==JSON.stringify([['ROT','Parte contrária','Não provido'],['RR','Parte contrária','Pendente']]))E('recursos salvos errado '+JSON.stringify(r.salvos));
  if(!/^RR \(contrária\)/.test(r.atual))E('recurso atual '+r.atual);
  if(!/RR/.test(r.chip)||r.secao!==2)E('ficha: chip/seção '+r.chip+' '+r.secao);
  if(!r.sug1.includes('novo:AIRR:TST')||!r.sug1.includes('res:RR:Denegado / inadmitido')||r.sug1.some(x=>/ROT|RO:/.test(x)))E('sugestões 1 '+JSON.stringify(r.sug1));
  if(!r.naPub)E('sugestão não aparece na publicação');
  if(r.formRes.join('|')!=='RR|Denegado / inadmitido|2025-09-20'||!r.formTemEd)E('form do resultado '+r.formRes);
  if(r.rrRes!=='Denegado / inadmitido')E('resultado do RR não gravou');
  if(!r.formNovo[0].startsWith('AIRR')||r.formNovo[1]!=='TST'||r.formNovo[2]!=='2025-11-12')E('form do AIRR '+r.formNovo);
  if(!/^AIRR \(contrária\) · TST/.test(r.atual2))E('atual depois do AIRR '+r.atual2);
  if(r.sug2.length)E('sobrou sugestão depois de aceitar '+r.sug2);
  if(!r.sug3.includes('onde:AIRR:TST')||!r.sug3.includes('res:AIRR:Não provido'))E('sugestões 3 '+JSON.stringify(r.sug3));
  if(!r.ignorou)E('ignorar não funcionou');
  if(!r.temFiltro||r.filtroContra!==1||r.filtroNosso!==0)E('filtro da lista '+[r.filtroContra,r.filtroNosso]);
  if(!r.formAtualizou||r.renomeado!=='AIRR – Agravo de Instrumento em RR'||r.reconhece!=='AIRR – Agravo de Instrumento em RR')E('renomear '+r.renomeado+' / '+r.reconhece);
  if(!r.verif)E('Verificação não acusou opção excluída');
  if(r.wfProb.length)E('workflow com problemas '+r.wfProb);
  if(r.wfTarefa!==1)E('workflow não disparou '+r.wfTarefa);
  if(!r.semCurso)E('sem recurso pendente deveria sumir o chip');
  if(r.largForm>w||r.largFicha>w)E('passa da tela '+r.largForm+' '+r.largFicha);
  if(r.linhasForm!==3)E('linhas no cadastro '+r.linhasForm);
  if(errs.length)E('erros '+errs.join(' | '));
  console.log(w+'px',JSON.stringify({sug1:r.sug1,sug3:r.sug3,atual2:r.atual2}));
  if(process.env.SHOT){await p.evaluate(()=>{closeModal();go('#/processo/'+db.processos[0].id);});await p.waitForTimeout(200);await p.screenshot({path:process.env.SHOT.replace('.png','-'+w+'.png'),fullPage:true});}
  await ctx.close();}
await b.close();console.log('ERROS:',JSON.stringify(ERR));process.exit(ERR.length?1:0);})();
