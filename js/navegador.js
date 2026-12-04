// Meu Escritório — Atualizar andamentos pelo navegador (Claude no Chrome, com o certificado do advogado já logado)
'use strict';
/* O sistema monta as instruções (processos, links, desde quando buscar, regras de segurança) para colar no Claude no Chrome.
   O Claude consulta os sites dos tribunais SOMENTE LENDO e cola o resultado na tela #/navegador.
   As movimentações entram na aba ⚖️ Movimentações (origem "Tribunal") e só viram andamento quando o advogado confirma. */
const NAV_LS = 'escritorio_navegador_v1';
function navCfg(){ try{ return JSON.parse(localStorage.getItem(NAV_LS)) || {}; }catch(e){ return {}; } }
function setNavCfg(o){ try{ localStorage.setItem(NAV_LS, JSON.stringify({...navCfg(), ...o})); }catch(e){} }
const navUlt = () => db.meta.navUlt || {};   // dígitos do processo -> data da última consulta pelo navegador
function navTribunal(p){
  const d = digits(p.numero); if(d.length !== 20) return {sigla:'?', sistema:'', link:''};
  const j = d[13], tr = d.slice(14, 16), org = d.slice(16), mask = mascaraCnj(d), [nd, ano] = [mask.slice(0, 10), mask.slice(11, 15)];
  if(j === '8' && tr === '26'){
    const seg = org === '0000';
    const link = seg ? `https://esaj.tjsp.jus.br/cposg/search.do?conversationId=&paginaConsulta=1&cbPesquisa=NUMPROC&tipoNuProcesso=UNIFICADO&numeroDigitoAnoUnificado=${nd}.${ano}&foroNumeroUnificado=${org}&dePesquisaNuUnificado=${mask}&dePesquisa=`
      : `https://esaj.tjsp.jus.br/cpopg/search.do?conversationId=&cbPesquisa=NUMPROC&numeroDigitoAnoUnificado=${nd}.${ano}&foroNumeroUnificado=${org}&dadosConsulta.valorConsultaNuUnificado=${mask}&dadosConsulta.valorConsulta=&dadosConsulta.tipoNuProcesso=UNIFICADO`;
    return {sigla:'TJSP', sistema:seg ? 'e-SAJ 2º grau' : 'e-SAJ 1º grau', link};
  }
  // PJe: área logada com o certificado (a consulta pública pede captcha a cada processo)
  if(j === '5' && tr !== '00') return {sigla:'TRT' + (+tr), sistema:'PJe-JT (área logada)', link:`https://pje.trt${+tr}.jus.br/pjekz/`, como:'pesquise o número na área do advogado; leia a linha do tempo de todas as instâncias com este mesmo número (1º e 2º grau) e, se houve recurso de revista, também as movimentações no TST'};
  if(j === '4') return {sigla:'TRF' + (+tr), sistema:'PJe (área logada)', link:+tr === 3 ? (org === '0000' ? 'https://pje2g.trf3.jus.br/pje/Processo/ConsultaProcesso/listView.seam' : 'https://pje1g.trf3.jus.br/pje/Processo/ConsultaProcesso/listView.seam') : '', como:'menu Processo → Consultar processos, pesquise o número e abra os autos (sem entrar em Expedientes)'};
  const uf = (typeof TJ_UF_APP !== 'undefined' && TJ_UF_APP[+tr]) || '';
  return {sigla:j === '8' ? 'TJ' + uf.toUpperCase() : 'Tribunal', sistema:'', link:''};
}
const TJ_UF_APP = ['', 'ac', 'al', 'ap', 'am', 'ba', 'ce', 'dft', 'es', 'go', 'ma', 'mt', 'ms', 'mg', 'pa', 'pb', 'pr', 'pe', 'pi', 'rj', 'rn', 'rs', 'ro', 'rr', 'sc', 'se', 'sp', 'to'];
// 1ª consulta do processo pelo navegador: TODO o histórico ('' = completo); depois: os últimos 60 dias
const NAV_JANELA = 60;
function navDesde(p){ return navUlt()[digits(p.numero)] ? addDays(today(), -NAV_JANELA) : ''; }
function navCandidatos(){
  return db.processos.filter(p => !INATIVOS.includes(p.status) && digits(p.numero).length === 20)
    .map(p => ({p, t:navTribunal(p), ult:navUlt()[digits(p.numero)] || ''}))
    .sort((a, b) => a.ult.localeCompare(b.ult) || (procCode(a.p) || '').localeCompare(procCode(b.p) || '', 'pt-BR', {numeric:true}));
}
function navSelecionados(){
  const c = navCfg(), tribs = c.tribs || null, max = c.max || 20;
  const l = navCandidatos().filter(x => !tribs || tribs.includes(x.t.sigla));
  return max === 'todos' ? l : l.slice(0, +max);
}
// lista: processos desta rodada (padrão: a seleção da tela); completo: pede TODO o histórico desde o início do processo
function navInstrucoes(lista, completo){
  const sel = lista || navSelecionados(), unico = !!(completo && lista && sel.length === 1);
  // histórico de UM processo (aba Andamentos): a tela de retorno mostra só ele, para o Claude não seguir a lista geral
  const appUrl = location.origin + location.pathname + '#/navegador' + (unico ? '/' + encodeURIComponent(sel[0].p.id) : '');
  // recursos/incidentes já cadastrados à parte (número próprio): o Claude não deve misturá-los com este processo
  const vincs = unico ? procFamilia(sel[0].p).filter(x => x.id !== sel[0].p.id && digits(x.numero).length === 20 && digits(x.numero) !== digits(sel[0].p.numero)) : [];
  const linhas = sel.map((x, i) => `${i + 1}) ${mascaraCnj(x.p.numero)} | ${x.t.sigla}${x.t.sistema ? ' – ' + x.t.sistema : ''} | ${completo || !navDesde(x.p) ? 'TODO O HISTÓRICO, desde o início do processo (1ª consulta)' : 'movimentações desde ' + fmtD(navDesde(x.p))} | ${x.p.link || x.t.link || 'use a busca por número do processo no sistema do tribunal'}${x.t.como ? ' (' + x.t.como + ')' : ''}`).join('\n');
  return `${unico ? `TAREFA – HISTÓRICO COMPLETO DE UM ÚNICO PROCESSO (${mascaraCnj(sel[0].p.numero)}) NO SITE DO TRIBUNAL (SOMENTE LEITURA)` : 'TAREFA – ATUALIZAR ANDAMENTOS NOS SITES DOS TRIBUNAIS (SOMENTE LEITURA)'}
Sou advogado e já estou logado com o meu certificado digital nos sistemas dos tribunais neste Chrome. Escreva em português do Brasil.
${unico ? `\nATENÇÃO: consulte SOMENTE o processo ${mascaraCnj(sel[0].p.numero)}. Não consulte nenhum outro processo, mesmo que o Meu Escritório ou o site do tribunal mostre outros (listas, rodadas, botões "Copiar instruções"). Ignore essas listas.\n` : ''}
REGRAS (obrigatórias)
- Somente leitura. Nunca peticione, nunca protocole, nunca clique em "tomar ciência", "dar ciência", "confirmar recebimento", "abrir intimação/expediente/citação", nem em nada que registre ciência ou altere o processo.
- Não entre nas áreas de Intimações, Expedientes, Citações, Comunicações ou Painel de pendências. Use só a consulta do processo (dados e lista de movimentações).
- Nunca digite senha, PIN ou dados do certificado. Se aparecer login, captcha ou pedido de PIN, pare e me peça para resolver; depois continue.
- Prefira sempre a ÁREA LOGADA do sistema (onde entrei com o certificado), que normalmente não tem captcha. Evite a "consulta pública/processual", que pede captcha a cada processo; use-a só se a área logada não encontrar o processo.
- SÓ O MESMO NÚMERO: traga apenas as movimentações dos autos com o MESMO número CNJ indicado. Recursos que continuam com o mesmo número (ex.: apelação e recurso inominado no cível; recurso ordinário, recurso de revista e agravo de instrumento em recurso de revista na Justiça do Trabalho; recursos previdenciários e federais que sobem sem número novo) fazem parte do processo: leia as movimentações de todas as instâncias com esse número (1º grau, 2º grau, turma recursal).
- Se o processo subiu a um TRIBUNAL SUPERIOR (TST, STJ ou STF) e lá aparece com o MESMO número CNJ, consulte também as movimentações lá e inclua-as no resultado, começando a descrição por "TST – ", "STJ – " ou "STF – ".
- NÚMERO PRÓPRIO = OUTRO CADASTRO: recursos, incidentes e ações ligadas que têm número DIFERENTE (ex.: agravo de instrumento no cível, que no Tribunal de Justiça recebe número próprio; embargos de terceiro; cumprimento de sentença ou execução autuados à parte; incidentes em autos apartados; mandado de segurança; carta precatória) são processos independentes, com cadastro próprio. NÃO junte as movimentações deles às deste processo e nunca as anote com o número deste processo. Apenas informe que existem, numa linha: {"numero":"número próprio do recurso/incidente","vinculado":"número deste processo","classe":"Agravo de Instrumento"}. A movimentação do próprio processo que só noticia o recurso (ex.: "Comunicação de interposição de agravo de instrumento") continua sendo deste processo.${unico ? (vincs.length ? `\n- Já cadastrados à parte no Meu Escritório (NÃO consulte agora; cada um tem o seu próprio histórico): ${vincs.map(x => mascaraCnj(x.numero) + (x.tipoVinculo ? ' (' + x.tipoVinculo + ')' : '')).join('; ')}.` : '') : '\n- Se o número próprio do recurso/incidente também estiver na lista desta rodada, ele é consultado separadamente, como um processo à parte.'}
- Não baixe arquivos. Para ler o texto de um ato, use só a visualização do documento na própria página do processo/autos (linha do tempo ou movimentações), nunca pela área de Expedientes/Intimações.
- Não altere nada no Meu Escritório além de colar o resultado no campo indicado abaixo.

${unico ? 'PROCESSO (somente este)' : `PROCESSOS (${sel.length})`} — número | tribunal/sistema | buscar a partir de | link sugerido
${linhas}
Se o link não abrir o processo, use a busca por número na consulta do próprio sistema.

O QUE ANOTAR
- Processos marcados "TODO O HISTÓRICO": TODAS as movimentações, desde a distribuição até hoje, em todas as instâncias (use "mostrar todas"/"listar todas as movimentações" e percorra todas as páginas da lista). O histórico pode ser longo: cole e carregue a cada 30 movimentações.
- Demais processos: todas as movimentações com data IGUAL OU POSTERIOR à indicada.
- As movimentações que já estiverem no sistema são ignoradas automaticamente.
- De cada uma: data (e hora, se houver) e a descrição completa como aparece no site, incluindo o complemento.
- ORDEM: cole as movimentações EXATAMENTE na ordem em que aparecem na lista do site (sem reordenar, sem agrupar), começando pela primeira da lista. A ordem das movimentações do mesmo dia é importante e o sistema a reproduz pela ordem das linhas.
- TEXTO COMPLETO DOS ATOS: quando a movimentação for um ato com conteúdo — despacho, decisão, sentença, acórdão, ato ordinatório, certidão com determinação, intimação/edital publicado, ata de audiência, laudo —, copie também o INTEIRO TEOR do ato (o texto todo, sem resumir), que no e-SAJ costuma aparecer junto da movimentação e no PJe ao abrir o documento na linha do tempo. Se o texto não estiver acessível (sigilo, documento só em PDF que não abre na página), anote isso no campo "texto".

ENTREGAR O RESULTADO
1. Abra (ou volte para) a aba do Meu Escritório: ${appUrl}
2. No campo "Resultado da consulta", cole uma linha por movimentação, neste formato:
{"numero":"0000000-00.0000.0.00.0000","data":"AAAA-MM-DD","hora":"HH:MM","descricao":"nome da movimentação","texto":"inteiro teor do ato (se houver)"}
   (cada movimentação em UMA linha; quebras de linha do texto viram \n)
   Processo sem movimentação nova: {"numero":"...","nada":true}
   Recurso/incidente com número próprio (sem as movimentações dele): {"numero":"número próprio","vinculado":"número do processo consultado","classe":"Agravo de Instrumento"}
   Processo com problema (não encontrado, sem acesso, captcha, erro): {"numero":"...","erro":"motivo"}
3. Clique em "Carregar movimentações" e me diga quantas foram carregadas${unico ? ' e se houve problema.\nTerminado este processo, a tarefa acabou: não consulte outros.' : ` e quais processos tiveram problema.
Para não perder o trabalho, carregue em partes: a cada 5 processos consultados (os textos completos ocupam espaço), cole e carregue o que já tiver.`}`;
}
// objs na ordem colada → ordem (1, 2, 3…) de cada linha dentro do mesmo processo e dia, 1 = a mais antiga.
// Sentido da lista de cada processo: se as datas descem (site mostra a mais recente primeiro, como o e-SAJ e o PJe), a 1ª linha do dia é a mais recente; se sobem, a última.
function navOrdemSite(objs){
  const dia = o => { const d = String(o.data || '').trim(), m = d.match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : d.slice(0, 10); };
  const porProc = {}; objs.forEach((o, i) => { if(!o || o.nada || o.erro || !o.descricao) return; const k = digits(o.numero || ''); (porProc[k] = porProc[k] || []).push(i); });
  const out = {};
  Object.values(porProc).forEach(ix => {
    let sobe = 0, desce = 0; for(let j = 1; j < ix.length; j++){ const a = dia(objs[ix[j - 1]]), b = dia(objs[ix[j]]); if(b > a) sobe++; else if(b < a) desce++; }
    const doDia = {}; ix.forEach(i => (doDia[dia(objs[i])] = doDia[dia(objs[i])] || []).push(i));
    Object.values(doDia).forEach(l => l.forEach((i, n) => { out[i] = sobe > desce ? n + 1 : l.length - n; }));
  });
  return out;
}
function navImportar(txt, soId){ // soId: tela de um único processo — linhas de outros processos são ignoradas
  let objs = [];
  const t = String(txt || '').trim(); if(!t) return {erro:'Cole o resultado da consulta no campo.'};
  try{ const j = JSON.parse(t); objs = Array.isArray(j) ? j : [j]; }
  catch(e){ t.split(/\n+/).forEach(l => { const s = l.trim().replace(/,$/, ''); if(!s.startsWith('{')) return; try{ objs.push(JSON.parse(s)); }catch(x){} }); }
  if(!objs.length) return {erro:'Não encontrei linhas no formato esperado ({"numero": …}).'};
  const ex = new Set(db.monitor.map(m => m.id)), r = {novos:0, repetidos:0, semProc:[], problemas:[], outros:new Set(), consultados:new Set(), vinculos:[]}, hoje = today();
  const vistos = new Set(), pUm = soId ? byId('processos', soId) : null;
  const ult = {...navUlt()};
  // ordem do site no mesmo dia: o tribunal lista em ordem (em geral a mais recente primeiro) e a sequência do dia importa
  // (concluso → sentença → remetido ao DJE). Cada movimentação recebe `ordem` dentro do seu dia (maior = mais recente).
  const ord = navOrdemSite(objs);
  objs.forEach((o, i) => {
    if(o && o.vinculado){ // recurso/incidente com número próprio: só registra que existe — as movimentações dele vão no cadastro dele, nunca neste
      const dv = digits(o.numero || ''), dp = digits(o.vinculado), princ = procPorNumero(o.vinculado);
      if(dv.length !== 20 || dv === dp || vistos.has(dv)) return;
      if(pUm && (!princ || princ.id !== pUm.id)) return;
      vistos.add(dv); r.vinculos.push({numero:mascaraCnj(dv), classe:String(o.classe || '').trim().slice(0, 80), principal:princ, proprio:procPorNumero(dv)});
      return; }
    const pr = procPorNumero(o.numero || ''); const dg = digits(o.numero || '');
    if(!pr){ if(dg) r.semProc.push(o.numero); return; }
    if(soId && pr.id !== soId){ r.outros.add(mascaraCnj(dg)); return; }
    if(o.erro){ r.problemas.push(`${mascaraCnj(dg)}: ${o.erro}`); return; }
    r.consultados.add(dg); ult[dg] = hoje;
    if(o.nada || !o.descricao) return;
    let data = String(o.data || '').trim(); const m = data.match(/^(\d{2})\/(\d{2})\/(\d{4})/); if(m) data = `${m[3]}-${m[2]}-${m[1]}`;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(data)) { r.problemas.push(`${mascaraCnj(dg)}: data inválida em “${String(o.descricao).slice(0, 40)}”`); return; }
    const desc = String(o.descricao).replace(/\s+/g, ' ').trim(), hora = /^\d{1,2}:\d{2}/.test(o.hora || '') ? String(o.hora).slice(0, 5) : '';
    const teor = String(o.texto || o.inteiro_teor || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 30000);
    const chave = norm_s(desc).replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 40);
    const id = 'nav:' + dg + ':' + data + 'T' + hora + ':' + chave;
    const ordem = ord[i] || 0;
    const jaAnd = db.andamentos.find(a => a.processoId === pr.id && a.data === data && norm_s(a.descricao || '').replace(/[^a-z0-9]+/g, ' ').trim().startsWith(chave.slice(0, 25)));
    if(ex.has(id) || jaAnd){ r.repetidos++;
      // já registrada: acerta a ordem do dia (e a hora) — colar de novo conserta movimentações trazidas antes fora de ordem
      const m = db.monitor.find(x => x.id === id), an = jaAnd || (m?.andamentoId && byId('andamentos', m.andamentoId));
      let mudou = false; [m, an].forEach(x => { if(!x) return; if(ordem && x.ordem !== ordem){ x.ordem = ordem; mudou = true; } if(hora && !x.hora) x.hora = hora; });
      if(mudou) r.reordenados = (r.reordenados || 0) + 1;
      return; }
    ex.add(id);
    db.monitor.push({id, tipo:'movimento', fonte:'Tribunal', status:'nova', numero:mascaraCnj(dg), data, hora, ordem, tribunal:navTribunal(pr).sigla, orgao:'', titulo:desc.slice(0, 3000), texto:teor, link:'', processoId:pr.id, criadoEm:data});
    r.novos++;
  });
  db.meta.navUlt = ult; setNavCfg({ultRodada:Date.now()}); save();
  return r;
}
// classe informada pelo tribunal → tipo de vínculo do cadastro (TIPOS_VINCULO, cadastros.js)
function navTipoVinculo(c){ const n = norm_s(c || '');
  return /agravo/.test(n) ? 'Agravo de instrumento' : /cumprimento/.test(n) ? 'Cumprimento de sentença' : /embargo/.test(n) ? 'Embargos' : /execu/.test(n) ? 'Execução' : /incidente|impugna|exce/.test(n) ? 'Incidente' : /recurso|apela|mandado/.test(n) ? 'Recurso' : 'Outro'; }
// recursos/incidentes com número próprio informados pelo Claude: cada um tem cadastro próprio (vinculado ao principal)
function navVinculosHtml(l){
  if(!l || !l.length) return '';
  return `<div class="navVinc small" style="margin-top:6px">🔗 <b>Com número próprio</b> (os andamentos não entram neste processo — ficam no cadastro de cada um):<ul style="margin:4px 0 0;padding-left:18px">${l.map(v => `<li>${esc(v.numero)}${v.classe ? ' · ' + esc(v.classe) : ''} — ${v.proprio
    ? `<a href="#/processo/${esc(v.proprio.id)}">${esc(procLabel(v.proprio))}</a>${v.principal && v.proprio.principalId !== v.principal.id ? ' <span class="muted">(cadastrado, mas sem vínculo com o principal)</span>' : ''} <button class="mini" data-act="navHist" data-id="${esc(v.proprio.id)}">🌐 histórico completo</button>`
    : v.principal ? `não cadastrado <button class="mini" data-act="newProcVinc" data-id="${esc(v.principal.id)}" data-num="${esc(v.numero)}" data-tipo="${esc(navTipoVinculo(v.classe))}">➕ cadastrar vinculado</button>` : 'não cadastrado'}</li>`).join('')}</ul></div>`;
}
// #/navegador/<id do processo>: histórico completo de UM processo (botão da aba Andamentos) — sem a lista geral da rodada
function navUmHtml(p){
  const t = navTribunal(p), ult = navUlt()[digits(p.numero)] || '', c = navCfg();
  return `<h1>🌐 Histórico completo pelo navegador<span class="sp"></span><a class="btn" href="#/processo/${esc(p.id)}">← Processo</a></h1>
  <div class="card"><h2>1. Somente este processo</h2>
    <p><a href="#/processo/${esc(p.id)}"><b>${esc(procLabel(p))}</b></a> · ${esc(mascaraCnj(p.numero))} · ${esc(t.sigla)}${t.sistema ? ` <span class="muted small">${esc(t.sistema)}</span>` : ''}</p>
    <p class="small muted">Última consulta pelo navegador: ${ult ? fmtD(ult) : 'nunca'}. As instruções pedem <b>todas</b> as movimentações deste processo, desde o início, e nenhum outro processo. Recursos com o mesmo número (ex.: apelação, recurso ordinário) entram aqui; recursos e incidentes com <b>número próprio</b> (ex.: agravo de instrumento no cível) têm cadastro próprio, vinculado a este.</p>
    ${(() => { const v = procFamilia(p).filter(x => x.id !== p.id && digits(x.numero).length === 20 && digits(x.numero) !== digits(p.numero)); return v.length ? `<p class="small">🔗 Vinculados com número próprio: ${v.map(x => `<a href="#/processo/${esc(x.id)}">${esc(procLabel(x))}</a>${x.tipoVinculo ? ` <span class="tag">${esc(x.tipoVinculo)}</span>` : ''} <button class="mini" data-act="navHist" data-id="${esc(x.id)}" title="Instruções só deste processo vinculado">🌐 histórico completo</button>`).join(' · ')}</p>` : ''; })()}
    <div class="toolbar" style="margin:10px 0 0"><button class="btn primary" data-act="navHist" data-id="${esc(p.id)}">📋 Copiar instruções deste processo</button>
      <details style="flex-basis:100%"><summary class="small">ver as instruções</summary><pre class="navPre">${esc(navInstrucoes([{p, t, ult:''}], true))}</pre></details></div></div>
  <div class="card"><h2>2. Resultado da consulta</h2>
    <p class="small muted" style="margin-top:0">O Claude cola aqui uma linha por movimentação deste processo. Você também pode colar à mão.</p>
    <textarea id="navIn" rows="7" placeholder='{"numero":"${esc(mascaraCnj(p.numero))}","data":"2026-11-12","hora":"14:30","descricao":"Juntada de petição"}'></textarea>
    <div class="toolbar" style="margin:8px 0 0"><button class="btn primary" data-act="navCarregar">⬇️ Carregar movimentações</button><span id="navRes" class="small">${c.ultRodada ? 'Última rodada: ' + new Date(c.ultRodada).toLocaleString('pt-BR', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'}) : ''}</span></div></div>`;
}
VIEWS.navegador = arg => {
  const pUm = arg ? byId('processos', arg) : null;
  if(pUm && digits(pUm.numero).length === 20) return navUmHtml(pUm);
  const c = navCfg(), cand = navCandidatos(), tribs = [...new Set(cand.map(x => x.t.sigla))].sort(), selT = c.tribs || tribs, sel = navSelecionados();
  return `<h1>🌐 Atualizar andamentos pelo navegador<span class="sp"></span><a class="btn" href="#/publicacoes">← Publicações</a></h1>
  <div class="card"><h2>Como funciona</h2>
    <ol class="small" style="margin:0;padding-left:18px;line-height:1.6">
      <li>No <b>Chrome</b> deste computador, entre nos sistemas dos tribunais com o seu <b>certificado</b> (e-SAJ, PJe…).</li>
      <li>Escolha abaixo quais processos consultar e clique em <b>“📋 Copiar instruções”</b>.</li>
      <li>Abra o <b>Claude no Chrome</b> (extensão, no painel lateral) e cole as instruções. Ele consulta cada processo <b>só lendo</b> e cola o resultado no campo “Resultado da consulta” desta tela.</li>
      <li>Para um processo com movimentações antigas faltando, use <b>“histórico completo”</b> (na tabela abaixo ou na aba Andamentos do processo): as instruções pedem todas as movimentações desde o início.</li>
      <li>As movimentações aparecem em <a href="#/publicacoes" data-act="tab" data-g="mon" data-tab="mov">⚖️ Movimentações</a> com a etiqueta <span class="tag ok">Tribunal</span> e só viram andamento quando você confirmar.</li></ol>
    <p class="small muted" style="margin:8px 0 0">O Claude nunca digita senha nem PIN, nunca dá ciência em intimações e não abre documentos. Usa a sua assinatura do Claude, não os créditos da API.</p></div>
  <div class="card"><h2>1. Processos desta rodada</h2>
    <div class="toolbar" style="flex-wrap:wrap">${tribs.map(t => `<label class="small" style="display:flex;gap:5px;align-items:center"><input type="checkbox" class="navTrib" value="${esc(t)}" ${selT.includes(t) ? 'checked' : ''}> ${esc(t)} <span class="muted">(${cand.filter(x => x.t.sigla === t).length})</span></label>`).join('')}
      <label class="small">Quantos: <select id="navMax" style="width:auto">${opts([{v:'10', t:'10'}, {v:'20', t:'20'}, {v:'30', t:'30'}, {v:'50', t:'50'}, {v:'todos', t:'todos'}], String(c.max || 20))}</select></label></div>
    <p class="small muted">Na <b>1ª consulta</b> de cada processo o Claude traz <b>todo o histórico</b>; nas seguintes, os <b>últimos ${NAV_JANELA} dias</b>. Os processos consultados há mais tempo vêm primeiro; a cada rodada o sistema continua de onde parou. Rodadas de 20 a 30 processos costumam caber numa sessão do Claude.</p>
    ${sel.length ? `<div class="tablewrap"><table><thead><tr><th>Processo</th><th>Tribunal</th><th>Buscar desde</th><th>Última consulta pelo navegador</th><th></th></tr></thead><tbody>
      ${sel.map(x => `<tr><td><a href="#/processo/${x.p.id}">${esc(procLabel(x.p))}</a></td><td>${esc(x.t.sigla)}${x.t.sistema ? ` <span class="muted small">${esc(x.t.sistema)}</span>` : ''}</td><td>${navDesde(x.p) ? fmtD(navDesde(x.p)) : '<b>todo o histórico</b>'}</td><td>${x.ult ? fmtD(x.ult) : '<span class="muted">nunca</span>'}</td><td><button class="mini" data-act="navHist" data-id="${x.p.id}" title="Copiar instruções para trazer todas as movimentações deste processo">histórico completo</button></td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">Nenhum processo ativo com número CNJ nos tribunais marcados.</div>'}
    <div class="toolbar" style="margin:10px 0 0"><button class="btn primary" data-act="navCopiar" ${sel.length ? '' : 'disabled'}>📋 Copiar instruções para o Claude (${sel.length})</button>
      <details style="flex-basis:100%"><summary class="small">ver as instruções</summary><pre class="navPre">${esc(navInstrucoes())}</pre></details></div></div>
  <div class="card"><h2>2. Resultado da consulta</h2>
    <p class="small muted" style="margin-top:0">O Claude cola aqui uma linha por movimentação. Você também pode colar à mão.</p>
    <textarea id="navIn" rows="7" placeholder='{"numero":"0011859-48.2026.5.15.0005","data":"2026-11-12","hora":"14:30","descricao":"Juntada de petição"}'></textarea>
    <div class="toolbar" style="margin:8px 0 0"><button class="btn primary" data-act="navCarregar">⬇️ Carregar movimentações</button><span id="navRes" class="small">${c.ultRodada ? 'Última rodada: ' + new Date(c.ultRodada).toLocaleString('pt-BR', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'}) : ''}</span></div></div>`;
};
document.addEventListener('change', e => {
  if(e.target.classList?.contains('navTrib')){ setNavCfg({tribs:[...document.querySelectorAll('.navTrib:checked')].map(x => x.value)}); render(); }
  if(e.target.id === 'navMax'){ setNavCfg({max:e.target.value}); render(); }
});
function navCopiarTexto(t, msg){
  (navigator.clipboard?.writeText(t) || Promise.reject()).then(() => toast(msg)).catch(() => {
    openForm({title:'Instruções para o Claude no Chrome', data:{}, fields:[{type:'html', html:`<p class="small">Não foi possível copiar sozinho: selecione o texto abaixo, copie e cole no Claude no Chrome.</p><pre class="navPre">${esc(t)}</pre>`}], onSave:() => {}}); });
}
Object.assign(A, {
  navHist: d => { const p = byId('processos', d.id); if(!p || digits(p.numero).length !== 20) return toast('O processo precisa ter o número CNJ completo');
    navCopiarTexto(navInstrucoes([{p, t:navTribunal(p), ult:''}], true), '📋 Instruções do histórico completo copiadas — cole no Claude no Chrome'); },
  navCopiar: () => { const t = navInstrucoes();
    (navigator.clipboard?.writeText(t) || Promise.reject()).then(() => toast('📋 Instruções copiadas — cole no Claude no Chrome')).catch(() => { const d = document.querySelector('.navPre'); d?.closest('details')?.setAttribute('open', ''); toast('Não foi possível copiar sozinho: selecione o texto em “ver as instruções” e copie'); }); },
  navCarregar: () => {
    const um = (location.hash.match(/^#\/navegador\/(.+)$/) || [])[1], r = navImportar(document.getElementById('navIn').value, um ? decodeURIComponent(um) : ''), out = document.getElementById('navRes');
    if(r.erro){ toast(r.erro); if(out) out.textContent = r.erro; return; }
    const msg = `✅ ${r.novos} movimentação(ões) nova(s) · ${r.consultados.size} processo(s) consultado(s)` + (r.repetidos ? ` · ${r.repetidos} já registrada(s)` : '') + (r.reordenados ? ` · ordem do dia acertada em ${r.reordenados}` : '')
      + (r.vinculos.length ? ` · ${r.vinculos.length} recurso(s)/incidente(s) com número próprio` : '') + (r.problemas.length ? ` · ⚠️ problemas: ${r.problemas.join('; ')}` : '') + (r.outros.size ? ` · ignorados (outros processos — cada um entra pelo seu próprio histórico): ${[...r.outros].join(', ')}` : '') + (r.semProc.length ? ` · não cadastrados: ${r.semProc.join(', ')}` : '');
    toast(`✅ ${r.novos} movimentação(ões) nova(s) carregada(s)`);
    render(); const o = document.getElementById('navRes'); if(o) o.innerHTML = esc(msg) + (r.novos ? ' — <a href="#/publicacoes" data-act="tab" data-g="mon" data-tab="mov">ver em Movimentações ›</a>' : '') + navVinculosHtml(r.vinculos);
  },
});
