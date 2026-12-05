// ✏️ ao lado do ＋ nas listas dos formulários: edita a lista sem sair do cadastro (renomear, excluir, ordem, visível)
const {chromium}=require('playwright');const path=require('path');const ERR=[];
(async()=>{const b=await chromium.launch();
for(const [w,h] of [[1300,850],[390,800]]){
  const ctx=await b.newContext({viewport:{width:w,height:h}});
  await ctx.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+path.resolve(__dirname,'..','index.html'));await p.waitForTimeout(600);
  const r=await p.evaluate(async()=>{const o={};const espera=ms=>new Promise(s=>setTimeout(s,ms));
    const c=upsert('pessoas',{nome:'Cliente Teste',tipo:'Cliente',pasta:'P0001'});
    const antigo=upsert('processos',{clienteId:c.id,seq:1,titulo:'Ação trabalhista',posicao:'Recorrente',status:'Ativo',fase:OPT.faseProc[0],tribunal:'TRT-15'});save();
    formProc({clienteId:c.id});await espera(100);
    const campos=['titulo','posicao','tribunal','comarca','vara','sistema','rito','status','fase','situacaoProc'];
    o.semBotao=campos.filter(k=>!mForm.querySelector(`[data-edlista][data-campo="${k}"]`));
    // posição: escolhe Recorrente, renomeia, oculta Agravante, exclui Embargado, sobe a última, acrescenta nova
    mForm.elements.posicao.value='Recorrente';
    mForm.querySelector('[data-edlista="posicao"]').click();await espera(50);
    const ov=document.getElementById('lsOv');o.abriu=!!ov;
    const row=v=>[...ov.querySelectorAll('.lsItem')].find(x=>x.querySelector('.lsV').value===v);
    o.trava=!!row('Autor').querySelector('.lsV').readOnly;
    row('Recorrente').querySelector('.lsV').value='Recorrente (recurso)';
    row('Agravante').querySelector('.lsVis').checked=false;
    row('Embargado').querySelector('[data-lo="del"]').click();
    const ult=ov.querySelectorAll('.lsItem');ult[ult.length-1].querySelector('[data-lo="up"]').click();
    ov.querySelector('[data-lo="add"]').click();ov.querySelector('#lsOvItens .lsItem:last-child .lsV').value='Assistente';
    const box=ov.querySelector('.lsOvBox').getBoundingClientRect();o.caixa={l:Math.round(box.left),r:Math.round(box.right),larg:document.documentElement.scrollWidth,itensLarg:ov.querySelector('#lsOvItens').scrollWidth-ov.querySelector('#lsOvItens').clientWidth};
    // Esc fecha só a janelinha, não o cadastro
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await espera(30);
    o.escFecha=!document.getElementById('lsOv');o.formAberto=!modal.classList.contains('hidden');
    o.semMudar=!(db.meta.listas||{}).posicao;
    // de novo, agora salvando
    mForm.querySelector('[data-edlista="posicao"]').click();await espera(50);
    const ov2=document.getElementById('lsOv'),row2=v=>[...ov2.querySelectorAll('.lsItem')].find(x=>x.querySelector('.lsV').value===v);
    row2('Recorrente').querySelector('.lsV').value='Recorrente (recurso)';row2('Agravante').querySelector('.lsVis').checked=false;row2('Embargado').querySelector('[data-lo="del"]').click();
    ov2.querySelector('[data-lo="add"]').click();ov2.querySelector('#lsOvItens .lsItem:last-child .lsV').value='Assistente';
    ov2.querySelector('[data-lo="salvar"]').click();await espera(50);
    o.fechouSalvar=!document.getElementById('lsOv');
    const sel=mForm.elements.posicao;o.valor=sel.value;o.opcoes=[...sel.options].map(x=>x.value);
    o.lista=listaItens('posicao').map(x=>x.v+(x.oculto?'*':''));
    o.registro=byId('processos',antigo.id).posicao;
    // repetida → não salva
    mForm.querySelector('[data-edlista="posicao"]').click();await espera(50);
    const ov3=document.getElementById('lsOv');ov3.querySelector('[data-lo="add"]').click();ov3.querySelector('#lsOvItens .lsItem:last-child .lsV').value='autor';
    ov3.querySelector('[data-lo="salvar"]').click();o.repetidaFica=!!document.getElementById('lsOv');ov3.querySelector('[data-lo="fechar"]').click();
    // combo (tribunal): renomear TRT-15 → TRT15 atualiza o campo e as sugestões
    mForm.elements.tribunal.value='TRT-15';
    mForm.querySelector('[data-edlista="tribunal"]').click();await espera(50);
    const ov4=document.getElementById('lsOv');[...ov4.querySelectorAll('.lsV')].find(x=>x.value==='TRT-15').value='TRT15';ov4.querySelector('[data-lo="salvar"]').click();await espera(30);
    o.trib=mForm.elements.tribunal.value;o.dl=[...mForm.querySelector('#dl_tribunal').options].map(x=>x.value);o.tribReg=byId('processos',antigo.id).tribunal;
    // ação/assunto (sugestões)
    mForm.querySelector('[data-edlista="acao"]').click();await espera(50);const ov5=document.getElementById('lsOv');
    ov5.querySelector('[data-lo="add"]').click();ov5.querySelector('#lsOvItens .lsItem:last-child .lsV').value='Ação nova X';ov5.querySelector('[data-lo="salvar"]').click();await espera(30);
    o.acao=OPT.acao.includes('Ação nova X')&&[...mForm.querySelector('#dl_titulo').options].some(x=>x.value==='Ação nova X');
    o.formAinda=!modal.classList.contains('hidden');
    // Configurações › Listas e opções continua salvando
    closeModal();go('#/listas/rito');await espera(150);document.querySelector('#lsItens .lsItem .lsV').value='Rito X';document.querySelector('[data-act="lsSalvar"]').click();await espera(50);
    o.pagina=listaItens('rito')[0].v;
    return o;});
  const E=m=>ERR.push(w+'px: '+m);
  if(r.semBotao.length)E('sem ✏️ em '+r.semBotao.join(', '));
  if(!r.abriu)E('janela não abriu');if(!r.trava)E('opção protegida editável');
  if(!r.escFecha||!r.formAberto)E('Esc não fechou só a janelinha');if(!r.semMudar)E('cancelar gravou');
  if(!r.fechouSalvar)E('não fechou ao salvar');
  if(r.valor!=='Recorrente (recurso)')E('valor escolhido não seguiu a renomeação: '+r.valor);
  if(r.opcoes.includes('Agravante')||r.opcoes.includes('Embargado')||!r.opcoes.includes('Assistente'))E('opções do select não atualizaram '+r.opcoes);
  if(!r.lista.includes('Agravante*')||r.lista.includes('Embargado')||r.lista[r.lista.length-1]!=='Assistente')E('lista gravada errada '+r.lista);
  if(r.registro!=='Recorrente (recurso)')E('registro existente não renomeado: '+r.registro);
  if(!r.repetidaFica)E('aceitou opção repetida');
  if(r.trib!=='TRT15'||!r.dl.includes('TRT15')||r.dl.includes('TRT-15')||r.tribReg!=='TRT15')E('combo tribunal '+JSON.stringify([r.trib,r.tribReg]));
  if(!r.acao)E('ação/assunto não entrou');if(!r.formAinda)E('cadastro fechou');
  if(r.pagina!=='Rito X')E('Listas e opções deixou de salvar');
  if(r.caixa.l<0||r.caixa.r>w||r.caixa.larg>w||r.caixa.itensLarg>2)E('janelinha passa da tela '+JSON.stringify(r.caixa));
  if(errs.length)E('erros '+errs.join(' | '));
  console.log(w+'px',JSON.stringify(r.caixa));
  if(w===390&&process.env.SHOT){await p.evaluate(()=>{formProc({});mForm.querySelector('[data-edlista="posicao"]').click();});await p.waitForTimeout(100);await p.screenshot({path:process.env.SHOT});}
  await ctx.close();}
await b.close();console.log('ERROS:',JSON.stringify(ERR));process.exit(ERR.length?1:0);})();
