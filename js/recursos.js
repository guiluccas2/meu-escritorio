/* ===== ⚖️ Recursos do processo =====
   p.recursos = [{id, tipo, quem, data, onde, resultado, dataRes, obs, origem}] — histórico de todos os recursos (RO, RR, AIRR, ED…).
   Listas editáveis (base.js, com ＋ e ✏️ nos formulários): tipoRecurso · quemRecurso · ondeRecurso · resRecurso (guardadas pelo NOME → '@recursos' em renomearOpcao).
   “Recurso atual” = o pendente mais recente (recAtual): chip ⚖️ na ficha e na lista, filtro e coluna da lista de processos, relatórios, ficha do compromisso.
   Sugestões sem IA (recSugestoes): classe e tribunal das publicações do DJEN + texto das publicações, andamentos e movimentações
   (interposição, resultado, remessa ao tribunal superior). Só mudam o processo depois do clique (formRecurso); “ignorar” fica em p.recSugIgn.
   Workflow: gatilho proc_recurso (workflows.js). Teste: testes/trecursos.js. */
const REC_PEND = ['Pendente', 'Admitido / recebido'];
const recPendente = r => !r.resultado || REC_PEND.includes(r.resultado);
const recSigla = v => String(v || '').split(/\s+[–—-]\s+/)[0].trim();
const recQuemCurto = q => q === 'Nosso cliente' ? 'nosso' : q === 'Parte contrária' ? 'contrária' : q || '';
const recOrdem = (a, b) => String(b.data || '').localeCompare(String(a.data || ''));
const recursosDe = p => [...(p?.recursos || [])].sort(recOrdem);
const recAtual = p => (p?.recursos || []).length ? recursosDe(p).find(recPendente) || null : null;
const recChipTxt = r => '⚖️ ' + recSigla(r.tipo) + (r.quem ? ` (${recQuemCurto(r.quem)})` : '') + (r.onde ? ' · ' + r.onde : '');
const recChip = p => { const r = recAtual(p); return r ? `<span class="tag recChip" title="${esc([r.tipo, r.quem && 'interposto por: ' + r.quem, r.data && 'em ' + fmtD(r.data), r.onde && 'onde está: ' + r.onde, r.resultado || 'Pendente'].filter(Boolean).join(' · '))}">${esc(recChipTxt(r))}</span>` : ''; };
const recTxt = r => r ? [recSigla(r.tipo) + (r.quem ? ' (' + recQuemCurto(r.quem) + ')' : ''), r.onde, r.resultado && r.resultado !== 'Pendente' ? r.resultado : ''].filter(Boolean).join(' · ') : '';
const recCorRes = v => ({'Provido':'ok', 'Parcialmente provido':'warn', 'Não provido':'bad', 'Denegado / inadmitido':'bad', 'Não conhecido':'bad', 'Desistência':'grey', 'Prejudicado':'grey'}[v] || 'warn');

/* ----- reconhecer o recurso pelo nome (classe do DJEN, texto) ----- */
const REC_MAPA = [
  [/agravo de instrumento em recurso de revista|\bairr\b/, 'AIRR'], [/agravo de instrumento em recurso ordinario|\bairo\b/, 'AIRO'],
  [/agravo (de instrumento )?em recurso especial|\baresp\b/, 'AREsp'], [/agravo (de instrumento )?em recurso extraordinario|\bare\b(?=[\s.-]*\d|$)/, 'ARE'],
  [/agravo de peticao|\bagpet\b/, 'AP'], [/embargos de declaracao|embargos declaratorios|\bembdecl\b/, 'ED'], [/embargos (a|para a) sdi|embargos em recurso de revista|\be-rr\b/, 'E'],
  [/agravo interno|agravo regimental|\bagint\b|\bagr\b/, 'Ag'], [/recurso de revista|\brr\b(?=[\s.-]*\d|$)/, 'RR'], [/recurso ordinario trabalhista|\brot\b/, 'ROT'],
  [/recurso ordinario/, 'RO'], [/recurso inominado/, 'RI'], [/pedido de uniformizacao|\bpuil\b/, 'PUIL'], [/recurso especial|\bresp\b/, 'REsp'],
  [/recurso extraordinario/, 'RE'], [/agravo de instrumento/, 'AI'], [/apelacao( civel| criminal)?\b/, 'Ap'], [/^agravo$/, 'Ag']];
const recTrab = p => /trabalh/i.test(p?.area || '') || digits(p?.numero || '')[13] === '5' || /^TRT|^TST/i.test(p?.tribunal || '');
function recSiglaDe(txt, p){ const t = norm_s(txt).replace(/\s+/g, ' ').trim(); if(!t) return '';
  for(const [re, sg] of REC_MAPA) if(re.test(t)) return sg === 'RO' && recTrab(p) ? 'ROT' : sg;
  return ''; }
// valor da lista com essa sigla (o usuário pode ter renomeado o resto do nome); sem nenhum: o nome padrão
const recTipoPorSigla = sg => { if(!sg) return ''; const l = listaItens('tipoRecurso').map(x => x.v);
  return l.find(v => recSigla(v).toLowerCase() === sg.toLowerCase()) || (listaDef('tipoRecurso').padrao.find(v => recSigla(v) === sg) || sg); };
const pubClasse = it => it.classe || (it.fonte === 'DJEN' || !it.fonte ? String(it.titulo || '').split(' · ').slice(-1)[0] : '');
const REC_RES = [
  [/homolog\w* (a |o pedido de )?desistencia|desistencia do recurso|desistiu do recurso/, 'Desistência'],
  [/\b(denego|denegad[oa]s?|denegar|negad[oa]|nego|negar|negou|negando)(-lhes?)?\s+(o\s+)?seguimento|seguimento (ao recurso )?(foi )?denegado|\bnao admit|\binadmit/, 'Denegado / inadmitido'],
  [/\bnao[- ]conhec/, 'Não conhecido'],
  [/(dou|dar|deu|dando|dado|dada)(-lhes?)?\s+parcial\s+provimento|parcialmente provid|provimento em parte|provimento parcial/, 'Parcialmente provido'],
  [/(nego|negar|negou|negando|negad[oa])(-lhes?)?\s+provimento|\bnao[- ]provi|desprovid|improvid/, 'Não provido'],
  [/(dou|dar|deu|dando|dado|dada)(-lhes?)?\s+provimento|\bprovid[oa]s?\b|^provimento\b|conhecimento e provimento/, 'Provido'],
  [/(recebo|admito|recebid[oa]s?|admitid[oa]s?)\s+(o\s+|os\s+)?recursos?|recursos? (de \w+ )?(admitido|recebido)|dou seguimento ao recurso|determino o processamento do recurso/, 'Admitido / recebido']];
const recResDe = txt => { const t = norm_s(txt).replace(/\s+/g, ' '); for(const [re, v] of REC_RES) if(re.test(t)) return v; return ''; };
// interposição: “interpôs recurso de revista”, “interposição de agravo…”, “juntada a petição de recurso ordinário”, “contrarrazões ao recurso…”
const REC_INTERP = /(interpos\w*|interpusera\w*|interpoe\w*|interposicao d[aeo]s?|juntada (a|da) peticao de|contrarrazoes (ao|a)|contraminuta (ao|a))\s+(o |a |os |as |um |uma )?((recurso|agravo|embargos|apelacao)[a-z ]{0,60})/g;
function recInterpDe(txt, p){ const t = norm_s(txt).replace(/\s+/g, ' '); let m; REC_INTERP.lastIndex = 0;
  while((m = REC_INTERP.exec(t))){ const antes = t.slice(Math.max(0, m.index - 30), m.index);
    if(/(para|prazo|querendo|eventual|cabivel|caso|facultad|possibilidade)\W*\w*\W*$/.test(antes)) continue;   // “prazo para interposição de recurso…”: não houve recurso
    const sg = recSiglaDe(m[5], p); if(sg) return sg; }
  return ''; }
const REC_REMESSA = /remetid\w* (os )?autos (para|ao) (o |a )?(tst|tribunal superior do trabalho|stj|superior tribunal de justica|stf|supremo tribunal federal)|autos (remetidos|encaminhados) (ao|para o) (tst|stj|stf)/;
const recSupDe = txt => { const m = norm_s(txt).replace(/\s+/g, ' ').match(REC_REMESSA); if(!m) return ''; const x = m[4] || m[7] || ''; return /tst|trabalho/.test(x) ? 'TST' : /stj|justica/.test(x) ? 'STJ' : 'STF'; };
const recOndeDoTrib = s => /^(TST|STJ|STF|TNU)$/i.test(String(s || '').trim()) ? String(s).trim().toUpperCase() : '';

/* ----- sugestões a partir de publicações, movimentações e andamentos ----- */
function recFontesDe(p){
  const d = digits(p.numero), out = [];
  db.monitor.forEach(m => { if(m.processoId !== p.id && !(d.length === 20 && digits(m.numero || '') === d)) return;
    if(m.tipo === 'publicacao') out.push({id:'pub:' + m.id, data:m.data || '', txt:[m.titulo, m.texto].join(' \n '), classe:pubClasse(m), trib:m.tribunal || '', rot:`Publicação de ${fmtD(m.data)}${m.tribunal ? ' · ' + m.tribunal : ''}`});
    else if(m.tipo === 'movimento') out.push({id:'mov:' + m.id, data:m.data || '', txt:[m.titulo, m.texto].join(' \n '), classe:'', trib:'', rot:`Movimentação de ${fmtD(m.data)}`}); });
  db.andamentos.forEach(a => { if(a.processoId === p.id) out.push({id:'and:' + a.id, data:a.data || '', txt:[a.tipo, a.descricao].join(' \n '), classe:'', trib:'', rot:`Andamento de ${fmtD(a.data)}`}); });
  return out.sort((a, b) => String(b.data).localeCompare(String(a.data))).slice(0, 60);
}
// sugestões de UMA fonte (publicação, movimentação ou andamento) para o processo p
function recSugDe(p, f){
  const sug = [], recs = p.recursos || [], ign = new Set(p.recSugIgn || []), add = s => { s.chave = `${s.k}|${s.rid || s.sigla || ''}|${s.res || s.onde || ''}`; if(!ign.has(s.chave)) sug.push({...s, fonte:f}); };
  const sgCl = recSiglaDe(f.classe, p), sgTx = recInterpDe(f.txt, p), temSg = sg => recs.some(r => recSigla(r.tipo).toLowerCase() === sg.toLowerCase());
  // 1. recurso novo: a classe da publicação é um recurso ainda não registrado; ou o texto noticia uma interposição depois do último registro dele
  if(sgCl && !temSg(sgCl)) add({k:'novo', sigla:sgCl, onde:recOndeDoTrib(f.trib)});
  else if(sgTx && sgTx !== sgCl && !recs.some(r => recSigla(r.tipo).toLowerCase() === sgTx.toLowerCase() && (recPendente(r) || (r.dataRes || r.data || '') >= f.data))) add({k:'novo', sigla:sgTx, onde:''});
  // 2. resultado / 3. remessa ao tribunal superior: para o recurso pendente a que a fonte se refere
  const pend = recursosDe(p).filter(recPendente); if(!pend.length) return sug;
  const alvo = pend.find(r => sgCl && recSigla(r.tipo).toLowerCase() === sgCl.toLowerCase()) || pend.find(r => recSiglaDe(f.txt, p) && recSigla(r.tipo).toLowerCase() === recSiglaDe(f.txt, p).toLowerCase()) || (pend.length === 1 ? pend[0] : null);
  if(!alvo || (alvo.data && f.data && f.data < alvo.data)) return sug;
  const res = recResDe(f.txt);
  if(res && res !== alvo.resultado && !(res === 'Admitido / recebido' && alvo.resultado && alvo.resultado !== 'Pendente')) add({k:'res', sigla:recSigla(alvo.tipo), rid:alvo.id, res});
  const sup = recSupDe(f.txt) || (sgCl && recSigla(alvo.tipo).toLowerCase() === sgCl.toLowerCase() ? recOndeDoTrib(f.trib) : '');
  if(sup && !norm_s(alvo.onde || '').includes(norm_s(sup))) add({k:'onde', sigla:recSigla(alvo.tipo), rid:alvo.id, onde:sup});
  return sug;
}
function recSugestoes(p){ if(!p || p.servico) return []; const vistos = new Set(), out = [];
  recFontesDe(p).forEach(f => recSugDe(p, f).forEach(s => { const k = s.k + '|' + (s.rid || s.sigla); if(vistos.has(k)) return; vistos.add(k); out.push(s); }));   // só a mais recente de cada assunto
  return out.slice(0, 6); }
const recSugTxt = s => s.k === 'novo' ? `registrar o recurso <b>${esc(recTipoPorSigla(s.sigla))}</b>${s.onde ? ` (no ${esc(s.onde)})` : ''}?`
  : s.k === 'res' ? `marcar o <b>${esc(s.sigla)}</b> como <b>${esc(s.res)}</b>?` : `o <b>${esc(s.sigla)}</b> está agora no <b>${esc(s.onde)}</b>?`;
const recSugHtml = (p, ss) => ss.length ? `<div class="recSugs">${ss.map(s => `<div class="recSug">💡 <span class="grow">${esc(s.fonte.rot)}: ${recSugTxt(s)}</span>
  <span class="recSugB"><button class="mini" data-act="recSugOk" data-proc="${p.id}" data-ch="${esc(s.chave)}">✔ ${s.k === 'novo' ? 'registrar' : 'atualizar'}</button><button class="mini" data-act="recSugIgn" data-proc="${p.id}" data-ch="${esc(s.chave)}" title="Não sugerir de novo">ignorar</button></span></div>`).join('')}</div>` : '';
// na lista de publicações: sugestões vindas só daquela publicação
function recSugPubHtml(it){ const p = typeof monProc === 'function' ? monProc(it) : null; if(!p || p.servico) return '';
  return recSugHtml(p, recSugDe(p, {id:'pub:' + it.id, data:it.data || '', txt:[it.titulo, it.texto].join(' \n '), classe:pubClasse(it), trib:it.tribunal || '', rot:'Recurso'})); }

/* ----- ficha do processo ----- */
function recursosVerHtml(p){
  const rs = recursosDe(p), sug = recSugestoes(p);
  return `<details class="procDet" id="recDet" ${rs.length || sug.length ? 'open' : ''}><summary>⚖️ Recursos (${rs.length})${recAtual(p) ? ` <span class="small muted">— em curso: ${esc(recTxt(recAtual(p)))}</span>` : ''}</summary>
    ${recSugHtml(p, sug)}
    <div class="recV">${rs.map(r => `<div class="recL${recPendente(r) ? ' pend' : ''}"><div class="grow"><b>${esc(r.tipo || '—')}</b>${r.quem ? ` <span class="tag grey">${esc(r.quem)}</span>` : ''}
      <div class="small muted">${[r.data ? 'interposto em ' + fmtD(r.data) : '', r.onde ? '📍 ' + esc(r.onde) : ''].filter(Boolean).join(' · ')}${r.obs ? ` · ${esc(r.obs)}` : ''}</div></div>
      <span class="tag ${recPendente(r) ? 'warn' : recCorRes(r.resultado)}">${esc(r.resultado || 'Pendente')}${r.dataRes ? ' · ' + fmtD(r.dataRes) : ''}</span><button class="mini" data-act="recEditar" data-proc="${p.id}" data-id="${esc(r.id)}">editar</button></div>`).join('') || '<div class="small muted">Nenhum recurso registrado.</div>'}</div>
    <button class="mini" data-act="recNovo" data-proc="${p.id}" style="margin-top:6px">+ registrar recurso</button></details>`;
}

/* ----- formulários ----- */
// um recurso só (ficha, sugestões); as listas têm ＋ e ✏️
function formRecurso(pid, r = {}){
  const p = byId('processos', pid); if(!p) return;
  const ja = r.id && (p.recursos || []).some(x => x.id === r.id);
  openForm({title:(ja ? 'Editar recurso' : '⚖️ Registrar recurso') + ' · ' + procLabel(p), data:{resultado:'Pendente', ...r},
    fields:[
      {k:'tipo', label:'Recurso', type:'select', options:() => OPT.tipoRecurso, lista:'tipoRecurso', req:true, full:true},
      {k:'quem', label:'Quem recorreu', type:'select', options:() => OPT.quemRecurso, lista:'quemRecurso'},
      {k:'data', label:'Interposto em', type:'date'},
      {k:'onde', label:'Onde está', type:'combo', options:() => OPT.ondeRecurso, lista:'ondeRecurso', ph:'ex.: TST, TRT – turma'},
      {k:'resultado', label:'Resultado', type:'select', options:() => OPT.resRecurso, lista:'resRecurso', empty:false},
      {k:'dataRes', label:'Data do resultado', type:'date'},
      {k:'obs', label:'Observação', full:true, ph:'ex.: turma, relator, nº do acórdão'}],
    onSave: out => { if(!out.tipo) return alert('Escolha o recurso.'), false;
      const it = {id:r.id || uid(), ...out, ...(r.origem ? {origem:r.origem} : {})}, lista = (byId('processos', pid).recursos || []).filter(x => x.id !== it.id);
      const ign = [...(byId('processos', pid).recSugIgn || []), ...(r._chave ? [r._chave] : [])].slice(-200);
      upsert('processos', {id:pid, recursos:[...lista, it].sort((a, b) => String(a.data || '9').localeCompare(String(b.data || '9'))), recSugIgn:ign}); toast('Recurso salvo'); },
    onDelete: ja ? () => { if(!confirm('Excluir este recurso do histórico?')) return false; upsert('processos', {id:pid, recursos:(byId('processos', pid).recursos || []).filter(x => x.id !== r.id)}); toast('Recurso excluído'); } : null});
}
// linhas no cadastro do processo (grupo ⚖️ Recursos de formProc)
const recSel = (cls, k, v, vazio) => { let l = L(k); if(v && !l.includes(v)) l = [...l, v]; return `<select class="${cls}" data-lista="${k}" ${vazio != null ? `data-vazio="${esc(vazio)}"` : ''}>${vazio != null ? `<option value="">${esc(vazio)}</option>` : ''}${opts(l, v || '')}</select>`; };
const recBtns = k => `<button type="button" class="mini" data-addopt="${k}" title="Adicionar opção">＋</button><button type="button" class="mini" data-edlista="${k}" title="Editar a lista">✏️</button>`;
function recRowHtml(r = {}){
  return `<div class="rec-row"><input type="hidden" class="rId" value="${esc(r.id || '')}"><input type="hidden" class="rOrig" value="${esc(r.origem || '')}">
    <label class="rFull">Recurso<div class="row">${recSel('rTipo', 'tipoRecurso', r.tipo, '— escolha —')}${recBtns('tipoRecurso')}</div></label>
    <label>Quem recorreu<div class="row">${recSel('rQuem', 'quemRecurso', r.quem, '—')}${recBtns('quemRecurso')}</div></label>
    <label>Interposto em<input type="date" class="rData" value="${esc(r.data || '')}"></label>
    <label>Onde está<div class="row"><input class="rOnde" list="dl_recOnde" value="${esc(r.onde || '')}" autocomplete="off" placeholder="ex.: TST"><button type="button" class="mini" data-addcombo="ondeRecurso" title="Guardar como opção">＋</button><button type="button" class="mini" data-edlista="ondeRecurso" title="Editar a lista">✏️</button></div></label>
    <label>Resultado<div class="row">${recSel('rRes', 'resRecurso', r.resultado || 'Pendente')}${recBtns('resRecurso')}</div></label>
    <label>Data do resultado<input type="date" class="rDataRes" value="${esc(r.dataRes || '')}"></label>
    <label class="rFull">Observação<div class="row"><input class="rObs" value="${esc(r.obs || '')}" placeholder="turma, relator…"><button type="button" class="mini rRm" title="Remover este recurso">🗑</button></div></label></div>`;
}
function recursosEditorLigar(f, recs){
  const box = f.querySelector('#recBox'); if(!box) return;
  box.innerHTML = `<datalist id="dl_recOnde" data-lista="ondeRecurso">${L('ondeRecurso').map(o => `<option value="${esc(o)}">`).join('')}</datalist>` + recursosDe({recursos:recs}).reverse().map(recRowHtml).join('');
  box.addEventListener('click', e => { if(e.target.closest('.rRm') && confirm('Remover este recurso do histórico?')) e.target.closest('.rec-row').remove(); });
  f.querySelector('#recAdd').onclick = () => { box.insertAdjacentHTML('beforeend', recRowHtml({})); box.lastElementChild.querySelector('.rTipo').focus(); };
}
const recursosLer = f => [...f.querySelectorAll('.rec-row')].map(r => { const v = c => r.querySelector(c).value.trim();
  return {id:v('.rId') || uid(), tipo:v('.rTipo'), quem:v('.rQuem'), data:v('.rData'), onde:v('.rOnde'), resultado:v('.rRes'), dataRes:v('.rDataRes'), obs:v('.rObs'), ...(v('.rOrig') ? {origem:v('.rOrig')} : {})}; })
  .filter(r => r.tipo).sort((a, b) => String(a.data || '9').localeCompare(String(b.data || '9')));

/* ----- ações ----- */
function recSugAchar(pid, ch){ const p = byId('processos', pid); return p ? recFontesDe(p).flatMap(f => recSugDe(p, f)).find(s => s.chave === ch) : null; }
Object.assign(A, {
  recNovo: d => formRecurso(d.proc, {}),
  recEditar: d => { const r = (byId('processos', d.proc)?.recursos || []).find(x => x.id === d.id); if(r) formRecurso(d.proc, {...r}); },
  recSugOk: d => { const s = recSugAchar(d.proc, d.ch); if(!s) return toast('Sugestão não encontrada (o processo mudou?)'); const p = byId('processos', d.proc);
    if(s.k === 'novo') return formRecurso(p.id, {tipo:recTipoPorSigla(s.sigla), data:s.fonte.data, onde:s.onde, resultado:'Pendente', origem:s.fonte.id, _chave:s.chave});
    const r = (p.recursos || []).find(x => x.id === s.rid); if(!r) return;
    formRecurso(p.id, {...r, ...(s.k === 'res' ? {resultado:s.res, dataRes:s.fonte.data} : {onde:s.onde}), _chave:s.chave}); },
  recSugIgn: d => { const p = byId('processos', d.proc); if(!p) return; upsert('processos', {id:p.id, recSugIgn:[...(p.recSugIgn || []), d.ch].slice(-200)}); render(); },
});
/* ----- Verificação: valores de recursos fora das listas (opção excluída depois de usada) ----- */
VINCULOS.verificar.push(() => { const out = [];
  [['tipo', 'tipoRecurso'], ['quem', 'quemRecurso'], ['resultado', 'resRecurso']].forEach(([f, k]) => { const vs = new Set(listaItens(k).map(x => x.v)), ps = db.processos.filter(p => (p.recursos || []).some(r => r[f] && !vs.has(r[f])));
    if(ps.length) out.push({area:'⚖️ Recursos', titulo:`${ps.length} processo(s) com recurso fora da lista “${listaDef(k).nome}”`, txt:ps.slice(0, 4).map(p => procLabel(p) + ': ' + [...new Set((p.recursos || []).filter(r => r[f] && !vs.has(r[f])).map(r => r[f]))].join(', ')).join(' · ') + ' — volte a opção em Configurações › Listas e opções, ou edite o recurso', href:'#/listas/' + k}); });
  return out; });

/* ----- filtro da lista de processos (F.proc.rec) ----- */
const recFiltroOpts = () => [{v:'', t:'Recursos: todos'}, {v:'*', t:'⚖️ Com recurso em curso'}, {v:'@nosso', t:'⚖️ Recurso em curso nosso'}, {v:'@contra', t:'⚖️ Recurso em curso da parte contrária'}, {v:'-', t:'Sem recurso em curso'},
  ...L('tipoRecurso').map(v => ({v:'t:' + v, t:'⚖️ Em curso: ' + recSigla(v)}))];
function recFiltro(p, f){ if(!f) return true; const r = recAtual(p);
  if(f === '-') return !r; if(!r) return false; if(f === '*') return true;
  if(f === '@nosso') return r.quem === 'Nosso cliente'; if(f === '@contra') return r.quem === 'Parte contrária';
  return f.startsWith('t:') ? r.tipo === f.slice(2) : true; }
