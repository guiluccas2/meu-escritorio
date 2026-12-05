// Meu Escritório — Publicações do DJEN, movimentações do DataJud (robô) e importação de processos da OAB
'use strict';
/* ================= PUBLICAÇÕES (DJEN) E MOVIMENTAÇÕES (DataJud) ================= */
const MON_OAB_PADRAO = [{numero:'355980', uf:'SP'}];
const MON_LS = 'escritorio_monitor_v1';   // estado deste aparelho (últimas buscas)
function monCfg(){ const m = db.meta.monitor || {};
  return {oabs: Array.isArray(m.oabs) && m.oabs.length ? m.oabs : MON_OAB_PADRAO, ativo: m.ativo !== false, roboUrl: m.roboUrl || '', roboToken: m.roboToken || '',
    nomes: Array.isArray(m.nomes) ? m.nomes : ['GUILHERME LUCCAS GARCIA'], porProc: m.porProc !== false}; }
function monLocal(){ try{ return JSON.parse(localStorage.getItem(MON_LS)) || {}; }catch(e){ return {}; } }
function setMonLocal(o){ try{ localStorage.setItem(MON_LS, JSON.stringify({...monLocal(), ...o})); }catch(e){} }
const mascaraCnj = s => { const d = digits(s); return d.length === 20 ? `${d.slice(0, 7)}-${d.slice(7, 9)}.${d.slice(9, 13)}.${d[13]}.${d.slice(14, 16)}.${d.slice(16)}` : String(s || ''); };
const limparHtml = h => String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
// DJEN: publicação = 1º dia útil após a disponibilização; o prazo começa no dia útil seguinte à publicação
const pubDataPublicacao = (disp, fed) => { let d = addDays(disp, 1); while(!isBusiness(d, false, fed)) d = addDays(d, 1); return d; };
const pubInicioPrazo = (disp, fed) => { let d = addDays(pubDataPublicacao(disp, fed), 1); while(!isBusiness(d, true, fed)) d = addDays(d, 1); return d; };
function procPorNumero(n){ const d = digits(n); return d.length === 20 ? db.processos.find(p => digits(p.numero) === d) || null : null; }
const monProc = it => byId('processos', it.processoId) || procPorNumero(it.numero);
const monNovas = tipo => db.monitor.filter(m => m.status === 'nova' && (!tipo || m.tipo === tipo));
const monEm = ts => ts ? new Date(ts).toLocaleString('pt-BR', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'}) : 'nunca';
let monBusy = {djen:false, robo:false, agenda:false};

function pubDoDjen(x, id, o){
  const num = x.numeroprocessocommascara || x.numero_processo || x.numeroProcesso || '';
  let disp = String(x.data_disponibilizacao || '').slice(0, 10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(disp)){ const m = String(x.datadisponibilizacao || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); disp = m ? `${m[3]}-${m[2]}-${m[1]}` : today(); }
  const pr = procPorNumero(num);
  return {id, tipo:'publicacao', fonte:'DJEN', status:'nova', numero:mascaraCnj(num), data:disp, tribunal:x.siglaTribunal || '', orgao:x.nomeOrgao || '',
    titulo:[x.tipoComunicacao, x.tipoDocumento, x.nomeClasse].filter(Boolean).join(' · '), classe:x.nomeClasse || '', texto:limparHtml(x.texto).slice(0, 30000), link:x.link || '',
    processoId:pr?.id || '', oab:`${o.numero}/${o.uf}`, cancelada: x.ativo === false || !!x.data_cancelamento, criadoEm:disp};
}
// consulta o DJEN insistindo quando ele está sobrecarregado (429: espera 65 s; erro do servidor: 20 s), até 4 tentativas
async function djenFetch(url, aoEsperar){
  let r;
  for(let k = 1; k <= 4; k++){
    r = await fetch(url, {headers:{Accept:'application/json'}});
    if(r.status !== 429 && r.status < 500) return r;
    if(k < 4){ const s = r.status === 429 ? 65 : 20; if(aoEsperar) aoEsperar(s, k); await new Promise(z => setTimeout(z, s * 1000)); }
  }
  return r;
}
async function djenBuscar(motivo){
  const cfg = monCfg(); if(!cfg.ativo || monBusy.djen) return {novos:0, erro:''};
  monBusy.djen = true; setMonLocal({djenTent:Date.now()});
  const t = today(), L = monLocal();
  const ini = L.djenAte && L.djenAte > addDays(t, -30) ? L.djenAte : addDays(t, -10);
  const existentes = new Set(db.monitor.map(m => m.id)), novos = []; let erro = '';
  try{
    for(const o of cfg.oabs){
      for(let pag = 1; pag <= 20; pag++){
        const q = new URLSearchParams({numeroOab:digits(o.numero), ufOab:String(o.uf || '').toUpperCase(), dataDisponibilizacaoInicio:ini, dataDisponibilizacaoFim:t, pagina:pag, itensPorPagina:100});
        const r = await djenFetch('https://comunicaapi.pje.jus.br/api/v1/comunicacao?' + q, motivo === 'manual' ? s => toast(`⏳ DJEN sobrecarregado — tentando de novo em ${s} s…`) : null);
        if(!r.ok) throw new Error(r.status === 429 ? 'o DJEN está sobrecarregado (muitas consultas) — o app tenta de novo mais tarde' : 'o DJEN respondeu com erro ' + r.status);
        const j = await r.json(), it = j.items || [];
        it.forEach(x => { const id = 'djen:' + (x.id || x.hash); if(existentes.has(id)) return; existentes.add(id); novos.push(pubDoDjen(x, id, o)); });
        if(it.length < 100) break;
      }
    }
  }catch(e){ erro = /fetch|network|load/i.test(e.message) ? 'sem conexão com o DJEN' : e.message; }
  const incl = novos.filter(x => typeof pubIncluir === 'function' ? pubIncluir(x) : (db.monitor.push(x), true)); novos.length = 0; novos.push(...incl);   // não repete o que já veio pelo recorte
  if(novos.length){ save(); if(typeof wfPublicacoes === 'function') wfPublicacoes(novos); }
  setMonLocal(erro ? {djenErro:erro} : {djenAte:t, djenUlt:Date.now(), djenErro:''});
  monBusy.djen = false;
  if(novos.length){ toast(`📰 ${novos.length} publicação(ões) nova(s) no DJEN`); roboEnviarPubs(novos); }
  if(novos.length || motivo === 'manual' || naTelaPub()) renderSeguro(); else updateCounts();
  return {novos:novos.length, erro};
}
// “🔎 Onde está o meu robô?”: o próprio robô manda um e-mail para a conta Google onde ele roda (com o caminho para achar o código);
// do robô 11 em diante ele devolve também os links diretos do código (Apps Script) e da planilha dele
async function roboOnde(){
  const out = document.getElementById('roboOndeR'), c = monCfg(), url = (mForm.elements.roboUrl?.value || c.roboUrl || '').trim(), tok = (mForm.elements.roboToken?.value || c.roboToken || '').trim();
  if(!url || !tok){ out.innerHTML = '<span style="color:var(--bad)">Preencha o endereço e o código de acesso do robô acima: sem eles o app não consegue falar com o robô.</span>'; return; }
  out.textContent = '⏳ perguntando ao robô…';
  const chamar = async (params, corpo) => { const r = corpo ? await fetch(url, {method:'POST', body:JSON.stringify({token:tok, ...corpo})}) : await fetch(url + (url.includes('?') ? '&' : '?') + new URLSearchParams({token:tok, ...params}));
    const j = await r.json(); if(!j.ok) throw new Error(j.erro || 'erro no robô'); return j; };
  try{
    let links = '';
    try{ const r = await chamar({acao:'onde'}); if(r.script) links = `<div>✔ <a href="${esc(r.script)}" target="_blank" rel="noopener"><b>Abrir o código do robô (Apps Script) ↗</b></a>${r.planilha ? ` · <a href="${esc(r.planilha)}" target="_blank" rel="noopener">planilha do robô ↗</a>` : ''}</div><div class="muted">Dica: salve o link do código nos favoritos.</div>`; }catch(e){}
    await chamar(null, {alerta:{chave:'robo_onde', titulo:'onde está o robô do escritório', texto:`Este e-mail foi enviado pelo próprio robô do escritório (Google Apps Script). Ele roda NESTA conta Google — a mesma que recebeu este e-mail.

Para abrir o código do robô:
1. Entre em https://script.google.com/home usando ESTA conta (confira a foto/conta no canto superior direito; se tiver várias contas, troque para esta).
2. O projeto pode estar com o nome “Projeto sem título” (ele foi criado dentro de uma planilha).
3. Ou: no Google Drive DESTA conta, pesquise por  número CNJ (o app preenche)  — abre a planilha do robô (abas Itens, Processos e Log). Nela, vá em Extensões › Apps Script.

Endereço do robô usado pelo app: ${url}`}});
    out.innerHTML = links + `<div>📧 O robô enviou um e-mail “⚠️ Meu Escritório: onde está o robô do escritório” para a conta Google onde ele roda — <b>a conta que receber esse e-mail é a conta do robô</b>. Siga as instruções do e-mail (se não aparecer, veja Spam e Promoções; é um e-mail por dia).</div>`;
  }catch(e){ out.innerHTML = `<span style="color:var(--bad)">⚠️ O robô não respondeu: ${esc(/fetch|network|load|JSON/i.test(e.message) ? 'confira o endereço (precisa terminar em /exec) e a internet' : e.message)}.</span>`; }
}
document.addEventListener('click', e => { if(e.target.closest('#roboOnde')){ e.preventDefault(); roboOnde(); } });
async function roboChamar(params, corpo){
  const c = monCfg(); if(!c.roboUrl || !c.roboToken) throw new Error('robô não configurado');
  const r = corpo ? await fetch(c.roboUrl, {method:'POST', body:JSON.stringify({token:c.roboToken, ...corpo}), keepalive:!!corpo.agenda})
                  : await fetch(c.roboUrl + (c.roboUrl.includes('?') ? '&' : '?') + new URLSearchParams({token:c.roboToken, ...params}));
  let j; try{ j = await r.json(); }catch(e){ throw new Error('o robô não respondeu corretamente (confira o endereço e a implantação)'); }
  if(!j.ok) throw new Error(j.erro || 'erro no robô');
  return j;
}
function roboEnviarPubs(itens){
  if(!monCfg().roboUrl) return;
  roboChamar(null, {publicacoes: itens.map(({id, tipo, fonte, numero, data, tribunal, orgao, titulo, texto, link}) => ({id, tipo, fonte, numero, data, tribunal, orgao, titulo, texto:String(texto || '').slice(0, 20000), link}))}).catch(() => {});
}
async function roboSincronizar(motivo){
  const c = monCfg(); if(!c.roboUrl || !c.roboToken || monBusy.robo) return {novos:0, erro:''};
  monBusy.robo = true; setMonLocal({roboTent:Date.now()});
  const L = monLocal(); let erro = '', novos = 0;
  try{
    const nums = [...new Set(db.processos.filter(p => !INATIVOS.includes(p.status)).map(p => digits(p.numero)).filter(d => d.length === 20))].sort(), h = nums.join(',');
    if(h !== L.roboLista || Date.now() - (L.roboListaEm || 0) > 3 * 864e5){ await roboChamar(null, {processos:nums}); setMonLocal({roboLista:h, roboListaEm:Date.now()}); }
    const r = await roboChamar({acao:'itens', desde:L.roboDesde || ''});
    const ex = new Set(db.monitor.map(m => m.id)); let maxC = L.roboDesde || '';
    const jaAnd = (pr, data, txt) => { const k = norm_s(txt || '').replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 25); return !!pr && !!k && db.andamentos.some(a => a.processoId === pr.id && a.data === data && norm_s(a.descricao || '').replace(/[^a-z0-9]+/g, ' ').trim().startsWith(k)); };
    (r.itens || []).forEach(i => { if(String(i.capturadoEm) > maxC) maxC = String(i.capturadoEm); if(!i.id) return; if(ex.has(i.id)){ if(i.tipo === 'publicacao' && typeof pubIncluir === 'function') pubIncluir({id:i.id, tipo:'publicacao', texto:String(i.texto || '').slice(0, 30000)}); return; } ex.add(i.id); // já existe: só completa texto cortado
      if(i.tipo !== 'publicacao' && jaAnd(procPorNumero(i.numero), String(i.data || '').slice(0, 10), i.titulo)) return;
      const pr = procPorNumero(i.numero), dt = String(i.data || '').slice(0, 10);
      const o = {id:i.id, tipo:i.tipo === 'publicacao' ? 'publicacao' : 'movimento', fonte:i.fonte || 'DataJud', status:'nova', numero:mascaraCnj(i.numero), data:dt, tribunal:i.tribunal || '', orgao:i.orgao || '',
        titulo:i.titulo || '', texto:String(i.texto || '').slice(0, 30000), link:i.link || '', processoId:pr?.id || '', criadoEm:dt, ...(i.pubEm ? {pubEm:String(i.pubEm).slice(0, 10)} : {})};
      if(o.tipo === 'publicacao' && typeof pubIncluir === 'function' ? pubIncluir(o) : (db.monitor.push(o), true)) novos++; });
    if(novos) save();
    setMonLocal({roboDesde:maxC, roboUlt:Date.now(), roboErro:'', roboExec:r.ultimaExecucao || '', roboAlertas:Array.isArray(r.alertas) ? r.alertas : [], roboVersao:r.versao || 0, recorteUlt:r.recorteUlt || '', recorteSiteUlt:r.recorteSiteUlt || ''});
  }catch(e){ erro = /fetch|network|load/i.test(e.message) ? 'sem conexão com o robô' : e.message; setMonLocal({roboErro:erro}); }
  monBusy.robo = false;
  if(novos){ toast(`⚖️ ${novos} movimentação(ões) nova(s) do DataJud`); renderSeguro(); } else if(motivo === 'manual' || naTelaPub()) renderSeguro(); else updateCounts();
  return {novos, erro};
}
// agenda enviada ao robô para o e-mail diário (próximos 30 dias + atrasados)
function agendaParaRobo(){
  const lim = addDays(today(), 30);
  return db.prazos.filter(p => !p.concluido && p.data && p.data <= lim).sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || ''))).slice(0, 250).map(p => {
    const pr = byId('processos', p.processoId), pe = byId('pessoas', p.pessoaId || pr?.clienteId);
    return {id:p.id, data:p.data, hora:p.diaInteiro ? '' : (p.hora || ''), horaFim:p.diaInteiro ? '' : (p.horaFim || ''), tipo:p.tipo || '', subtipo:p.subtipo || '', titulo:String(p.titulo || '').slice(0, 200),
      processo:pr ? procLabel(pr).slice(0, 160) : '', cliente:pe?.nome || '', local:String(p.local || '').slice(0, 200), dataFatal:p.dataFatal || '', reagendadoDe:p.reagendadoDe || ''}; });
}
async function roboEnviarAgenda(forcar){
  const c = monCfg(); if(!c.roboUrl || !c.roboToken || monBusy.agenda || !navigator.onLine) return;
  const ag = agendaParaRobo(), h = JSON.stringify(ag), L = monLocal();
  if(!forcar && h === L.agendaHash && Date.now() - (L.agendaEm || 0) < 12 * 3600e3) return;
  monBusy.agenda = true;
  try{ await roboChamar(null, {agenda:ag}); setMonLocal({agendaHash:h, agendaEm:Date.now(), agendaErro:''}); }
  catch(e){ setMonLocal({agendaErro:e.message}); }
  finally{ monBusy.agenda = false; if(naTelaPub()) renderSeguro(); }
}
const naTelaPub = () => location.hash.startsWith('#/publicacoes');
function monitorAuto(){
  if(document.visibilityState !== 'visible' || !navigator.onLine) return;
  const L = monLocal(), agora = Date.now(), c = monCfg();
  const vencido = (ult, tent) => agora - (ult || 0) > 2 * 3600e3 && agora - (tent || 0) > 20 * 60e3;
  if(c.ativo && vencido(L.djenUlt, L.djenTent)) djenBuscar('auto');
  if(c.roboUrl && vencido(L.roboUlt, L.roboTent)) roboSincronizar('auto');
  if(c.roboUrl) roboEnviarAgenda();
  if(typeof gcalAgendar === 'function') gcalAgendar(3000);
}
function monLimpar(){ // guarda o texto completo por 120 dias depois de tratado; remove após ~13 meses
  const t = today(), lim = addDays(t, -120), limDel = addDays(t, -400); let mud = false;
  db.monitor = db.monitor.filter(m => { if(m.status !== 'nova' && m.data < limDel){ mud = true; return false; } return true; });
  db.monitor.forEach(m => { if(m.status !== 'nova' && m.data < lim && m.texto){ m.texto = ''; mud = true; } });
  if(mud) save();
}
function pubDescricao(it){
  return `Publicação no DJEN (${it.tribunal}${it.orgao ? ' — ' + it.orgao : ''}). Disponibilizada em ${fmtD(it.data)}; considera-se publicada em ${fmtD(pubDataPublicacao(it.data, ehFederal(it.numero)))}.${it.titulo ? '\n' + it.titulo : ''}\n\n${pubFluido(it.texto || '')}`.trim();   // texto já sem as quebras fixas do DJEN/Recorte (andamento não fica picotado nem quebra links)
}
function iaPrefill(txt){ const el = document.getElementById('iaTxt'); if(el) el.value = txt; }
function monBannerProc(id){
  const n = db.monitor.filter(m => m.status === 'nova' && monProc(m)?.id === id);
  if(!n.length) return '';
  const np = n.filter(m => m.tipo === 'publicacao').length, nm = n.length - np;
  return `<div class="card" style="border-color:var(--warn);background:var(--warnSoft);padding:10px 14px">📰 ${[np ? `<b>${np}</b> publicação(ões) nova(s)` : '', nm ? `<b>${nm}</b> movimentação(ões) a confirmar` : ''].filter(Boolean).join(' e ')} neste processo. <a href="#/publicacoes" data-act="pubIr" data-proc="${esc(id)}" data-tab="${np ? 'pub' : 'mov'}">Ver ›</a></div>`;
}
// “Ver ›” do aviso no processo: abre Publicações já na(s) publicação(ões) novas daquele processo (rola até a primeira e destaca)
let pubFoco = null;   // {proc, ids:Set, rolar}
function pubFocoDe(it){ return !!(pubFoco && pubFoco.ids.has(it.id)); }
function pubFocoRolar(){
  if(!pubFoco || !pubFoco.rolar) return; pubFoco.rolar = false;
  setTimeout(() => { const el = document.querySelector('#view .pubFoco'); if(el) el.scrollIntoView({block:'start'}); }, 0);
}
window.addEventListener('hashchange', () => { if(!naTelaPub()) pubFoco = null; });
// texto que chega com quebra de linha fixa (DJEN/Recorte quebram a cada ~65 letras): junta as linhas do mesmo parágrafo
// para o texto ocupar a largura toda (só na tela; o texto guardado não muda). Linha curta = fim de parágrafo/título: mantém a quebra
// linha terminada num endereço (link de audiência etc.) e a seguinte continua esse endereço: o 1º pedaço da linha seguinte tem cara de
// pedaço de link (número, / ? = & % _ - . #, ou maiúscula no meio como nos códigos “pwd=”) ou o link termina em / ? = & - _ . % #
function pubUrlCortada(prev, cur){
  const m = /https?:\/\/\S+$/.exec(prev); if(!m) return false;
  const tk = String(cur || '').split(/\s/)[0];
  if(!tk || /^[-–—•(]/.test(tk) || /^[A-ZÀ-Ú]?[a-zà-úç]+[,.;:!?)]?$/.test(tk) && !/[\/?=&\-_.%#]$/.test(m[0])) return false;   // palavra comum: é texto, não resto do link
  return /[\d\/?=&%_\-.#]/.test(tk) || /[a-z][A-Z]/.test(tk) || /[\/?=&\-_.%#]$/.test(m[0]);
}
// também vale para o inteiro teor das movimentações trazidas pelo navegador (PJe): além das quebras a cada ~65 letras, o PDF do
// tribunal às vezes chega com UMA palavra por linha (“Senha:\n4vt,\ncom\nutilização…”) → palavra solta continua a frase anterior.
// Mantém a quebra: itens (“1-”, “a)”, “•”), campos do cabeçalho (“AUTOR:”, “Órgão Julgador de Origem:”) e linha só em maiúsculas (título; texto todo em maiúsculas só se a anterior for curta)
function pubFluido(t){
  const ls = String(t || '').split('\n'), lens = ls.map(l => l.trim().length).filter(n => n);
  if(lens.length < 4) return String(t || '');
  let max = 0; lens.forEach(n => { if(n > max) max = n; }); if(max > 160) return String(t || '');
  const lim = Math.max(30, Math.round(max * .6)), item = /^([-•*–]\s|\d{1,2}\s?[.)\-–]\s|[a-z][.)]\s)/,
    campo = /^[A-ZÀ-Ú][^\s:]*(\s[^\s:]+){0,3}\s?:\s/, caixaAlta = s => /[A-ZÀ-Ú]/.test(s) && !/[a-zà-ÿ]/.test(s);
  return ls.reduce((o, l, i) => { if(!i) return l; const prev = ls[i - 1].trim(), cur = l.trim();
    const solta = cur && !/\s/.test(cur) && prev && !/[.!?]$/.test(prev) && !/^https?:/i.test(cur);   // palavra sozinha na linha: resto da frase
    if(!cur || !prev || item.test(cur) || campo.test(cur) || caixaAlta(cur) && (!solta || caixaAlta(prev)) && (!caixaAlta(prev) || prev.length < max * .85) || !(prev.length >= lim || solta)) return o + '\n' + l;
    return o + (pubUrlCortada(prev, cur) ? '' : ' ') + cur; }, '');   // endereço cortado no fim da linha: junta sem espaço
}
// um registro com defeito não pode derrubar a tela inteira (a aba das lidas não abria por causa de uma publicação sem data)
function pubItemSeguro(it){ try{ return it.tipo === 'publicacao' ? pubItem(it) : movLinha(it); }catch(e){ console.warn('publicação com problema', it && it.id, e);
  return `<div class="li"><div class="grow"><b>⚠️ Registro com problema</b> <span class="small muted">${esc(String(it?.numero || it?.id || ''))} · ${esc(String(it?.titulo || it?.texto || '').slice(0, 120))}</span>${it && it.status !== 'nova' ? `<div class="toolbar pubOps" style="margin:8px 0 0"><button class="mini" data-act="monStatus" data-id="${esc(it.id)}" data-st="nova">↩ voltar para novas</button></div>` : ''}</div></div>`; } }
function pubItem(it){
  const pr = monProc(it), nova = it.status === 'nova';
  const emTxt = it.lidaEm ? ' em ' + fmtD(String(it.lidaEm).slice(0, 10)) : '';
  const st = {lida:`<span class="tag grey">lida${emTxt}</span>`, ignorada:`<span class="tag grey">ignorada${emTxt}</span>`, registrada:'<span class="tag ok">andamento registrado</span>', prazo:'<span class="tag ok">prazo criado</span>'}[it.status] || '';
  return `<div class="li${pubFocoDe(it) ? ' pubFoco' : ''}" id="pub_${esc(it.id)}"><div class="grow">
    ${pubFocoDe(it) ? '<div class="small" style="color:var(--warn);font-weight:600;margin-bottom:4px">👉 Publicação nova do processo que você abriu</div>' : ''}
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">${pr ? `<a href="#/processo/${pr.id}"><b>${esc(procLabel(pr))}</b></a>` : `<b>${esc(it.numero || 's/ nº')}</b> <span class="tag warn">processo não cadastrado</span>`}
      <span class="tag grey">${esc(it.tribunal)}</span><span class="tag grey" title="Onde foi encontrada">${esc(typeof pubFontes === 'function' ? pubFontes(it) : it.fonte || 'DJEN')}</span>${it.outraParte ? '<span class="tag warn" title="Encontrada pelo número do processo; o texto não cita seu nome nem sua OAB">não cita você</span>' : ''}${typeof RS_CORTADO !== 'undefined' && RS_CORTADO.test(it.texto || '') && /Recorte/.test(typeof pubFontes === 'function' ? pubFontes(it) : it.fonte || '') ? '<span class="tag warn" title="O site do Recorte mostrou só o começo; o robô traz o texto inteiro na próxima leitura. Confira no Recorte se precisar agora.">✂ texto incompleto</span>' : ''}${it.cancelada ? '<span class="tag bad">cancelada</span>' : ''}${st}</div>
    ${it.orgao || it.titulo ? `<div class="sub">${esc([it.orgao, it.titulo].filter(Boolean).join(' · '))}</div>` : ''}
    <div class="sub">${it.data ? `Disponibilizada em <b>${fmtD(it.data)}</b> · publicação em <b>${fmtD(pubDataPub(it))}</b> · prazo começa a contar em <b>${fmtD(pubInicioPrazo(it.data, ehFederal(it.numero || '')))}</b>` : '<span style="color:var(--warn)">⚠️ data de disponibilização não informada — confira no diário</span>'}</div>
    ${nova && (it.andamentoId || it.prazoId) ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">${it.andamentoId && byId('andamentos', it.andamentoId) ? '<span class="tag ok">✔ andamento registrado</span>' : ''}${it.prazoId && byId('prazos', it.prazoId) ? '<span class="tag ok">✔ prazo criado</span>' : ''}</div>` : ''}
    ${nova && typeof sugestaoHtml === 'function' ? sugestaoHtml(it) : ''}
    ${nova && typeof recSugPubHtml === 'function' ? recSugPubHtml(it) : ''}
    ${it.texto ? `<div class="tl-body clamp" style="margin-top:6px">${nl2br(pubFluido(it.texto))}</div><button class="verMais" data-act="verMais">ver mais ▾</button>` : ''}
    <div class="toolbar pubOps" style="margin:8px 0 0">${nova ? `
      <button class="btn primary" data-act="pubAnd" data-id="${esc(it.id)}">📄 Registrar andamento</button>
      <button class="btn" data-act="pubPrazo" data-id="${esc(it.id)}">📅 Criar prazo</button>
      ${pr ? '' : `<button class="btn" data-act="pubCadProc" data-id="${esc(it.id)}">📁 Cadastrar processo</button>`}
      <button class="mini" data-act="monStatus" data-id="${esc(it.id)}" data-st="lida">✔ marcar como lida</button>
      <button class="mini" data-act="monStatus" data-id="${esc(it.id)}" data-st="ignorada">ignorar</button>` : `<button class="mini" data-act="monStatus" data-id="${esc(it.id)}" data-st="nova">↩ voltar para novas</button>`}
      ${it.link ? `<a class="mini" href="${esc(it.link)}" target="_blank" rel="noopener">documento ↗</a>` : ''}${pubMenu(it)}</div>
  </div></div>`;
}
function movLinha(it){
  const nova = it.status === 'nova';
  return `<div class="li"><div style="min-width:78px"><b>${fmtD(it.data)}</b><div><span class="tag ${/^PUSH|^Tribunal/.test(it.fonte) ? 'ok' : 'grey'}" title="Origem">${esc(/^PUSH/.test(it.fonte) ? 'PUSH' : it.fonte || 'DataJud')}</span></div></div><div class="grow"><b>${esc(it.titulo)}</b>${it.hora ? ` <span class="sub">às ${esc(it.hora)}</span>` : ''}${it.texto && it.fonte === 'Tribunal' ? `<div class="tl-body clamp small" style="margin-top:4px">${nl2br(pubFluido(it.texto))}</div><button class="verMais" data-act="verMais">ver mais ▾</button>` : it.texto ? ` <span class="sub">— ${esc(it.texto)}</span>` : ''}${it.orgao ? `<div class="sub">${esc(it.orgao)}</div>` : ''}</div>
    ${nova ? `<button class="mini" data-act="movConfirmar" data-id="${esc(it.id)}" title="Registrar como andamento">✔ confirmar</button><button class="mini" data-act="monStatus" data-id="${esc(it.id)}" data-st="descartada" title="Descartar">✕</button>`
      : `<span class="tag ${it.status === 'confirmada' ? 'ok' : 'grey'}">${it.status === 'confirmada' ? 'virou andamento' : 'descartada'}</span><button class="mini" data-act="monStatus" data-id="${esc(it.id)}" data-st="nova">↩</button>`}</div>`;
}
VIEWS.publicacoes = () => {
  const tab = tabs.mon || 'pub', L = monLocal(), c = monCfg();
  const recentes = monLocal().ordemPub === 'recentes', ordPub = (a, b) => recentes ? String(b.data || '').localeCompare(String(a.data || '')) : String(a.data || '').localeCompare(String(b.data || ''));
  const pubs = monNovas('publicacao').sort(ordPub), movs = monNovas('movimento');
  const T = (k, l, n) => `<button data-act="tab" data-g="mon" data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}${n != null ? ` (${n})` : ''}</button>`;
  let body = '';
  let nLidas = 0; db.monitor.forEach(m => { if(m.tipo === 'publicacao' && m.status !== 'nova') nLidas++; });
  if(tab === 'pub') body = (pubs.length ? `<div class="toolbar"><button class="btn primary" data-act="pubLote">⚡ Lançar todas (${pubs.length})</button><select id="ordemPub" style="width:auto" title="Ordem das publicações"><option value="antigas" ${recentes ? '' : 'selected'}>Mais antigas primeiro</option><option value="recentes" ${recentes ? 'selected' : ''}>Mais recentes primeiro</option></select><span class="small muted">Prazos sugeridos pelo sistema, sem IA — confira sempre.</span><span class="sp"></span>${pubs.length > 1 ? '<button class="mini" data-act="monTodasLidas" data-tipo="publicacao">marcar todas como lidas</button>' : ''}</div>` : '')
    + (pubs.map(pubItemSeguro).join('') || '<div class="empty">Nenhuma publicação nova. 🎉</div>')
    + (nLidas ? `<div style="text-align:center;margin-top:12px"><button class="mini" data-act="tab" data-g="mon" data-tab="hist">✔ Ver as publicações já lidas (${nLidas}) — marcou sem querer? Lá tem “↩ voltar para novas”</button></div>` : '');
  if(tab === 'mov'){
    const grupos = {}; movs.forEach(m => { const k = monProc(m)?.id || m.numero; (grupos[k] = grupos[k] || []).push(m); });
    body = (!c.roboUrl ? `<div class="card" style="background:var(--warnSoft)">Para receber as movimentações do DataJud, configure o <b>robô</b> (Google Apps Script) em <a href="#" data-act="monConfig">⚙️ Configurar</a>.</div>` : '')
      + `<p class="small muted"><span class="tag grey">DataJud</span> vem do CNJ, trazido pelo robô uma vez por dia, e pode atrasar dias ou semanas. <span class="tag ok">Tribunal</span> vem da consulta nos sites dos tribunais pelo navegador (<a href="#/navegador">🌐 atualizar pelo navegador</a>). Confirme para virar andamento do processo.</p>`
      + (Object.keys(grupos).map(k => { const its = grupos[k].sort(byAndDesc), pr = monProc(its[0]);
        return `<div class="card${pubFoco && pr && pubFoco.proc === pr.id ? ' pubFoco' : ''}"><h2>${pr ? `<a href="#/processo/${pr.id}">${esc(procLabel(pr))}</a>` : esc(its[0].numero)}<span class="sp"></span><button class="mini" data-act="movConfirmarTodas" data-k="${esc(k)}">✔ confirmar todas (${its.length})</button><button class="mini" data-act="movDescartarTodas" data-k="${esc(k)}">descartar todas</button></h2>${its.map(pubItemSeguro).join('')}</div>`; }).join('')
      || '<div class="empty">Nenhuma movimentação nova.</div>');
  }
  window._pubList = tab === 'hist' ? [] : pubs;
  // lidas e tratadas: as marcadas por último primeiro (lidaEm), filtro por tipo e busca — para desfazer o que foi marcado sem querer
  if(tab === 'hist'){ const H = pubHistF, q = norm_(H.q), qd = q.replace(/\D/g, '');
    const casa = m => H.tipo === 'tudo' ? true : H.tipo === 'mov' ? m.tipo !== 'publicacao' : m.tipo === 'publicacao' && (H.tipo === 'pub' || m.status === H.tipo);
    const busca = m => !q || norm_([m.numero, m.tribunal, m.orgao, m.titulo, m.texto, monProc(m) ? procLabel(monProc(m)) : ''].join(' ')).includes(q) || (qd.length >= 5 && String(m.numero || '').replace(/\D/g, '').includes(qd));
    const quando = m => String(m.lidaEm || m.data || '');
    const h = db.monitor.filter(m => m.status !== 'nova' && casa(m) && busca(m)).sort((a, b) => quando(b).localeCompare(quando(a)));
    const C = (k, t) => `<button class="mini${H.tipo === k ? ' on' : ''}" data-act="pubHistTipo" data-k="${k}" style="${H.tipo === k ? 'background:var(--priSoft);color:var(--text);font-weight:600' : ''}">${t}</button>`;
    window._pubList = h.filter(m => m.tipo === 'publicacao');
    body = `<div class="toolbar">${C('pub', '📰 Publicações')}${C('lida', '✔ Lidas')}${C('ignorada', 'Ignoradas')}${C('mov', '⚖️ Movimentações')}${C('tudo', 'Tudo')}<input type="search" id="pubHistQ" placeholder="Buscar nº do processo ou texto" value="${esc(H.q)}"></div>
      <p class="small muted" style="margin-top:-6px">As marcadas por último aparecem primeiro. Marcou sem querer? Use “↩ voltar para novas”.</p>`
      + (h.length ? limitar('pubHist', h, pubItemSeguro, 50) : `<div class="empty">${q ? 'Nada encontrado.' : 'Nada tratado ainda.'}</div>`); }
  if(tab !== 'hist') pubFocoRolar();
  const linha = (rot, ult, err) => `${rot}: ${err ? `<b style="color:var(--bad)">⚠️ ${esc(err)}</b>` : 'ok'} · última busca ${monEm(ult)}`;
  return `<h1>📰 Publicações e andamentos<span class="sp"></span><a class="btn" href="#/navegador">🌐 Atualizar pelo navegador</a><button class="btn" data-act="monBuscar">🔄 Buscar agora</button><button class="btn" data-act="pubImportar" title="Colar o texto do e-mail ou da tela do Recorte Digital da OAB (ou usar o botão do navegador)">📥 Importar recorte</button>${relMenu('pubs')}<button class="btn" data-act="monConfig">⚙️ Configurar</button></h1>
  <div class="small muted" style="margin:-6px 0 12px">${c.ativo ? linha(`DJEN (OAB ${c.oabs.map(o => esc(o.numero + '/' + o.uf)).join(', ')})`, L.djenUlt, L.djenErro) : 'DJEN: busca desligada'}
    <br>${c.roboUrl ? linha('Robô (DataJud)', L.roboUlt, L.roboErro) + (L.roboExec ? ` · robô rodou em ${monEm(L.roboExec)}` : '') + `<br>Agenda para o e-mail diário: ${L.agendaErro ? `<b style="color:var(--bad)">⚠️ ${esc(L.agendaErro)}</b>` : 'enviada em ' + monEm(L.agendaEm)}` : 'Robô (DataJud): não configurado'}${c.roboUrl || L.recorteBotaoUlt ? `<br>Recorte OAB: site ${L.roboVersao >= 8 ? monEm(L.recorteSiteUlt) : '(atualize o robô)'} · e-mail ${monEm(L.recorteUlt)} · botão ${monEm(L.recorteBotaoUlt)}` : ''}</div>
  <div class="card"><div class="tabs tabsQuebra">${T('pub', '📰 Publicações', pubs.length)}${T('mov', '⚖️ Movimentações', movs.length)}${T('hist', '✔ Lidas e tratadas')}</div>${body}
  <p class="small muted" style="margin:12px 0 0">Ferramenta de apoio: não substitui a conferência no DJEN, no Domicílio Judicial Eletrônico e nos sistemas dos tribunais (comunicações pessoais e intimações feitas dentro dos sistemas não passam pelo DJEN).</p></div>`;
};
let pubHistF = {tipo:'pub', q:''};
const norm_ = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
let pubHistT = null;
document.addEventListener('input', e => { if(e.target.id !== 'pubHistQ') return; pubHistF.q = e.target.value; clearTimeout(pubHistT);
  pubHistT = setTimeout(() => { render(); const i = document.getElementById('pubHistQ'); if(i){ i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300); });
document.addEventListener('change', e => { if(e.target.id === 'ordemPub'){ setMonLocal({ordemPub:e.target.value}); render(); } });
Object.assign(A, {
  monBuscar: async () => { toast('🔄 Buscando…'); const [a, b, x] = await Promise.all([djenBuscar('manual'), roboSincronizar('manual'), typeof djenBuscarExtra === 'function' ? djenBuscarExtra('silencioso') : {novos:0}]); a.novos += x.novos || 0;
    const msg = [a.erro ? 'DJEN: ' + a.erro : `DJEN: ${a.novos} nova(s)`, monCfg().roboUrl ? (b.erro ? 'Robô: ' + b.erro : `Movimentações: ${b.novos} nova(s)`) : ''].filter(Boolean).join(' · ');
    toast(msg); renderSeguro(); },
  // marcar como lida / ignorar: guarda quando (lidaEm) e oferece “↩ desfazer”; depois, a aba “✔ Lidas e tratadas” tem “↩ voltar para novas”
  monStatus: d => { const it = byId('monitor', d.id); if(!it) return; const antes = {status:it.status, lidaEm:it.lidaEm || ''};
    upsert('monitor', {id:it.id, status:d.st, lidaEm:d.st === 'nova' ? '' : nowLocal()}); render();
    if(antes.status === 'nova' && d.st !== 'nova' && it.tipo === 'publicacao') toastDesfazer(d.st === 'lida' ? 'Publicação marcada como lida' : 'Publicação ignorada', () => { upsert('monitor', {id:it.id, ...antes}); render(); }); },
  monTodasLidas: d => { const l = monNovas(d.tipo); if(!l.length || !confirm(`Marcar ${l.length} publicação(ões) como lidas?`)) return; const em = nowLocal(), ids = l.map(m => m.id);
    l.forEach(m => { m.status = 'lida'; m.lidaEm = em; }); save(); render();
    toastDesfazer(`${ids.length} publicação(ões) marcada(s) como lidas`, () => { ids.forEach(id => { const m = byId('monitor', id); if(m){ m.status = 'nova'; m.lidaEm = ''; } }); save(); render(); }); },
  pubIr: d => { const ids = new Set(db.monitor.filter(m => m.status === 'nova' && monProc(m)?.id === d.proc && (d.tab === 'pub' ? m.tipo === 'publicacao' : m.tipo !== 'publicacao')).map(m => m.id));
    tabs.mon = d.tab; pubFoco = {proc:d.proc, ids, rolar:true}; },
  pubHistTipo: d => { pubHistF.tipo = d.k; render(); },
  pubAnd: d => { const it = byId('monitor', d.id); if(!it) return; const pr = monProc(it);
    // registrar andamento / criar prazo NÃO tiram a publicação das novas: só “✔ marcar como lida” tira (pedido do usuário)
    formAnd({processoId:pr?.id || '', data:pubDataPub(it), tipo:'Publicação / Intimação', descricao:pubDescricao(it)}, salvo => upsert('monitor', {id:it.id, andamentoId:salvo.id, processoId:salvo.processoId || it.processoId}));
    iaPrefill(pubDescricao(it)); },
  pubPrazo: d => { const it = byId('monitor', d.id); if(!it) return; const pr = monProc(it);
    const s = sugerirPrazo(it);
    formPrazo(s.soAndamento ? {processoId:pr?.id || '', pessoaId:pr?.clienteId || '', tipo:'Prazo processual', obs:sugestaoObs(it, {...s, fundamento:'mero expediente segundo o sistema — prazo informado manualmente'})} : sugestaoRegistro(it, s, pr), salvo => upsert('monitor', {id:it.id, prazoId:salvo.id}));
    iaPrefill(pubDescricao(it)); },
  pubCadProc: d => { const it = byId('monitor', d.id); if(it) formProc({numero:it.numero}); },
  movConfirmar: d => { movConfirmarLista([byId('monitor', d.id)].filter(Boolean)); },
  movConfirmarTodas: d => { const l = monNovas('movimento').filter(m => (monProc(m)?.id || m.numero) === d.k); if(l.length && confirm(`Registrar ${l.length} movimentação(ões) como andamentos?`)) movConfirmarLista(l); },
  movDescartarTodas: d => { const l = monNovas('movimento').filter(m => (monProc(m)?.id || m.numero) === d.k); if(!l.length || !confirm(`Descartar ${l.length} movimentação(ões)?`)) return; l.forEach(m => m.status = 'descartada'); save(); render(); },
  monConfig: () => {
    const c = monCfg();
    openForm({ title:'⚙️ Publicações e andamentos — configuração', data:{oabs:c.oabs.map(o => `${o.numero}/${o.uf}`).join('; '), nomes:c.nomes.join('; '), porProc:c.porProc, ativo:c.ativo, roboUrl:c.roboUrl, roboToken:c.roboToken},
      fields:[
        {type:'sect', label:'📰 Publicações (DJEN) — buscadas pelo próprio app'},
        {k:'ativo', label:'Buscar publicações automaticamente (ao abrir o app e a cada 2 horas)', type:'check', full:true},
        {k:'oabs', label:'Inscrições na OAB (número/UF; separe várias com ponto e vírgula)', full:true, ph:'355980/SP; 123456/RJ'},
        {k:'nomes', label:'Buscar também pelo nome (como aparece nas publicações; separe com ponto e vírgula)', full:true, ph:'GUILHERME LUCCAS GARCIA'},
        {k:'porProc', label:'Buscar também pelo número de cada processo cadastrado (ativos e inativos) — em rodízio, sem sobrecarregar o DJEN', type:'check', full:true},
        {type:'sect', label:'⚖️ Robô (Google Apps Script) — movimentações do DataJud e e-mail diário'},
        {k:'roboUrl', label:'Endereço do robô (URL do app da Web, termina em /exec)', full:true, ph:'https://script.google.com/macros/s/…/exec'},
        {k:'roboToken', label:'Código de acesso do robô (aparece ao executar “configurar”)', full:true},
        {type:'html', html:'<div style="margin:2px 0 8px"><button type="button" class="btn" id="roboOnde">🔎 Onde está o meu robô?</button><div id="roboOndeR" class="small" style="margin-top:6px"></div></div>'},
        {type:'html', html:'<p class="small muted">Com o robô configurado, o app também envia a ele os seus <b>prazos e compromissos dos próximos 30 dias</b> (descrição, data, processo e cliente), para o e-mail diário das 8h trazer a agenda do dia.</p>'},
        {type:'html', html:'<p class="small muted">Estas configurações são sincronizadas entre os seus aparelhos. O robô recebe apenas os números dos processos ativos.</p>'},
      ],
      onSave: out => {
        const oabs = String(out.oabs || '').split(/[;,\n]+/).map(s => s.trim()).filter(Boolean).map(s => { const m = s.match(/(\d[\d.]*)\s*\/?\s*([A-Za-z]{2})?/); return m ? {numero:digits(m[1]), uf:(m[2] || 'SP').toUpperCase()} : null; }).filter(Boolean);
        const url = String(out.roboUrl || '').trim();
        if(url && !/^https:\/\/script\.google(usercontent)?\.com\//.test(url)){ toast('O endereço do robô deve começar com https://script.google.com/'); return false; }
        const ant = monCfg();
        db.meta.monitor = {...(db.meta.monitor || {}), oabs: oabs.length ? oabs : MON_OAB_PADRAO, ativo: !!out.ativo, roboUrl:url, roboToken:String(out.roboToken || '').trim(),
          nomes:String(out.nomes || '').split(/[;\n]+/).map(s => s.trim().toUpperCase()).filter(Boolean), porProc:!!out.porProc};
        if(ant.roboUrl !== url) setMonLocal({roboDesde:'', roboLista:'', roboUlt:0, roboTent:0});
        if(JSON.stringify(ant.oabs) !== JSON.stringify(db.meta.monitor.oabs)) setMonLocal({djenAte:'', djenUlt:0, djenTent:0});
        save(); toast('Configuração salva'); setTimeout(() => { A.monBuscar(); roboEnviarAgenda(true); }, 300);
      } });
  },
});
function movConfirmarLista(l){
  let n = 0;
  l.forEach(it => { const pr = monProc(it); if(!pr){ toast('Processo não cadastrado: ' + it.numero); return; }
    const push = /^PUSH/.test(it.fonte || ''), trib = it.fonte === 'Tribunal';
    const a = upsert('andamentos', {processoId:pr.id, data:it.data, ...(it.hora ? {hora:it.hora} : {}), ...(it.ordem ? {ordem:it.ordem} : {}), tipo:push ? 'Movimentação (PUSH)' : trib ? 'Movimentação (tribunal)' : 'Movimentação (DataJud)', descricao:trib ? [it.titulo, pubFluido(it.texto || '')].filter(Boolean).join('\n\n') : [it.titulo, push ? '' : it.texto].filter(Boolean).join(' — ') + (it.orgao ? `\n(${it.orgao})` : ''), origem:push ? 'PUSH' : trib ? 'Tribunal' : 'DataJud', monitorId:it.id});
    it.status = 'confirmada'; it.andamentoId = a.id; it.processoId = pr.id; n++; });
  save(); if(n) toast(`${n} andamento(s) registrado(s)`); render();
}


/* ================= IMPORTAR PROCESSOS DA OAB (pelas intimações do DJEN) ================= */
const nomeProprio = s => String(s || '').toLowerCase().replace(/(^|[\s\-'(])([a-zà-ú])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(D[aoe]s?|E|Em|Com)\b/g, w => w.toLowerCase()).replace(/^./, c => c.toUpperCase())
  .replace(/\b(Ltda|S\.?a\.?|Me|Epp|Eireli|Inss|Cpf|Cnpj)\b/gi, w => w.toUpperCase());
const poloDjen = p => /^a/i.test(String(p || '')) ? 'ativo' : /^p/i.test(String(p || '')) ? 'passivo' : '';
let impBusca = null; // {rodando, msg, achados}
async function djenVarrer(desde){
  const cfg = monCfg(), t = today(), mapa = {}, existentes = new Set(db.processos.map(p => digits(p.numero)).filter(Boolean));
  const jaFila = new Set(db.importar.map(i => digits(i.numero)));
  impBusca = {rodando:true, msg:'Iniciando…', achados:0, consultas:0};
  const prog = () => { const el = document.getElementById('impProg'); if(el) el.textContent = impBusca.msg; };
  const janela = async (o, ini, fim, dias) => {
    for(let pag = 1; pag <= 50; pag++){
      const q = new URLSearchParams({numeroOab:digits(o.numero), ufOab:String(o.uf || '').toUpperCase(), dataDisponibilizacaoInicio:ini, dataDisponibilizacaoFim:fim, pagina:pag, itensPorPagina:100});
      const r = await djenFetch('https://comunicaapi.pje.jus.br/api/v1/comunicacao?' + q, s => { impBusca.msg = `⏳ DJEN sobrecarregado — aguardando ${s} s para tentar de novo…`; prog(); });
      impBusca.consultas++;
      if(!r.ok){ if(dias > 7 && (r.status === 400 || r.status === 422)) return 'menor'; throw new Error('o DJEN respondeu com erro ' + r.status); }
      const j = await r.json(), it = j.items || [];
      it.forEach(x => {
        const d = digits(x.numero_processo || x.numeroprocessocommascara); if(d.length !== 20 || existentes.has(d) || jaFila.has(d)) return;
        const disp = String(x.data_disponibilizacao || '').slice(0, 10);
        const g = mapa[d] = mapa[d] || {numero:mascaraCnj(d), tribunal:x.siglaTribunal || '', orgao:'', classe:'', partes:{}, advogados:{}, n:0, primeira:disp, ultima:disp};
        g.n++; if(disp && disp < g.primeira) g.primeira = disp;
        if(disp >= g.ultima){ g.ultima = disp; if(x.nomeOrgao) g.orgao = x.nomeOrgao; if(x.nomeClasse) g.classe = x.nomeClasse; }
        if(!g.orgao) g.orgao = x.nomeOrgao || ''; if(!g.classe) g.classe = x.nomeClasse || '';
        (x.destinatarios || []).forEach(p => { const nm = String(p.nome || '').trim(); if(nm && !g.partes[norm_s(nm)]) g.partes[norm_s(nm)] = {nome:nm, polo:poloDjen(p.polo)}; });
        (x.destinatarioadvogados || []).forEach(a => { const ad = a.advogado || a; const nm = String(ad.nome || '').trim(); if(nm) g.advogados[norm_s(nm)] = nm + (ad.numero_oab ? ` (OAB ${ad.numero_oab}/${ad.uf_oab || ''})` : ''); });
      });
      impBusca.achados = Object.keys(mapa).length;
      impBusca.msg = `Consultando ${fmtD(ini)} a ${fmtD(fim)}… ${impBusca.achados} processo(s) novo(s) encontrado(s) até agora`; prog();
      if(it.length < 100) break;
      await new Promise(z => setTimeout(z, 250));
    }
  };
  try{
    for(const o of cfg.oabs){
      let ini = desde;
      while(ini <= t){
        let dias = 30, fim = addDays(ini, dias - 1); if(fim > t) fim = t;
        if(await janela(o, ini, fim, dias) === 'menor'){ for(let a = ini; a <= fim; a = addDays(a, 7)){ const b = addDays(a, 6) > fim ? fim : addDays(a, 6); await janela(o, a, b, 7); } }
        ini = addDays(fim, 1);
      }
    }
    const novos = Object.entries(mapa).map(([d, g]) => ({id:'imp:' + d, numero:g.numero, tribunal:g.tribunal, orgao:g.orgao, classe:g.classe, partes:Object.values(g.partes), advogados:Object.values(g.advogados),
      comunicacoes:g.n, primeira:g.primeira, ultima:g.ultima, status:'pendente', criadoEm:t}));
    if(novos.length){ db.importar.push(...novos); save(); }
    impBusca = {rodando:false, msg:`✅ Busca concluída: ${novos.length} processo(s) novo(s) para revisar (${impBusca.consultas} consulta(s) ao DJEN).`};
  }catch(e){
    impBusca = {rodando:false, msg:'⚠️ ' + (/fetch|network|load/i.test(e.message) ? 'sem conexão com o DJEN' : e.message) + ' — tente de novo; o que já foi encontrado não se perde se você repetir a busca.'};
  }
  if(location.hash.startsWith('#/importar')) renderSeguro();
}
function impInfo(it){ const d = digits(it.numero), j = d[13], tr = d.slice(14, 16);
  const temOpt = (lista, v) => lista.includes(v) ? v : '';
  return {trab: j === '5', area: j === '5' ? temOpt(OPT.area, 'Trabalhista') : '',
    sistema: j === '5' ? temOpt(OPT.sistema, 'PJe — Justiça do Trabalho') : j === '4' ? temOpt(OPT.sistema, 'PJe') : (j === '8' && tr === '26') ? temOpt(OPT.sistema, 'e-SAJ') : ''}; }
function impCard(it){
  const sug = it.partes.findIndex(p => db.pessoas.some(x => x.tipo === 'Cliente' && norm_s(x.nome).trim() === norm_s(p.nome).trim()));
  const pol = {ativo:'polo ativo', passivo:'polo passivo'};
  return `<div class="card" data-imp="${esc(it.id)}"><h2 style="flex-wrap:wrap">${esc(it.numero)} <span class="tag grey">${esc(it.tribunal)}</span><span class="sp"></span>
    ${it.status === 'pendente' ? `<button class="btn primary" data-act="impCadastrar" data-id="${esc(it.id)}">📁 Revisar e cadastrar</button><button class="mini" data-act="impStatus" data-id="${esc(it.id)}" data-st="descartado">descartar</button>`
      : `<span class="tag ${it.status === 'importado' ? 'ok' : 'grey'}">${it.status === 'importado' ? 'cadastrado' : 'descartado'}</span>${it.processoId && byId('processos', it.processoId) ? ` <a class="mini" href="#/processo/${it.processoId}">abrir</a>` : ''}<button class="mini" data-act="impStatus" data-id="${esc(it.id)}" data-st="pendente">↩ voltar</button>`}</h2>
    <div class="sub">${esc([nomeProprio(it.classe), it.orgao].filter(Boolean).join(' · '))}</div>
    ${it.fonte === 'colado' ? `<div class="sub">🏛️ Da lista colada do site do tribunal${it.trecho ? ': ' + esc(it.trecho) : ''}</div>` : `<div class="sub">${it.comunicacoes} intimação(ões) no DJEN · de ${fmtD(it.primeira)} a ${fmtD(it.ultima)}</div>`}
    ${it.partes.length ? `<div style="margin-top:8px"><div class="small muted" style="margin-bottom:4px">Partes intimadas — marque quem é o seu <b>cliente</b>:</div>
      ${it.partes.map((p, i) => `<label class="impParte"><input type="radio" name="cli-${esc(it.id)}" value="${i}" ${i === sug ? 'checked' : ''} ${it.status !== 'pendente' ? 'disabled' : ''}> ${esc(nomeProprio(p.nome))} ${p.polo ? `<span class="tag grey">${pol[p.polo]}</span>` : ''}${i === sug ? ' <span class="tag ok">já é cliente</span>' : ''}</label>`).join('')}</div>`
      : `<div class="small muted" style="margin-top:6px">${it.fonte === 'colado' ? 'Informe o cliente e as partes ao cadastrar — depois o robô (DataJud) traz o histórico completo.' : 'O DJEN não informou as partes.'}</div>`}
    ${it.advogados.length ? `<div class="small muted" style="margin-top:6px">Advogados intimados: ${esc(it.advogados.slice(0, 6).join('; '))}</div>` : ''}</div>`;
}
VIEWS.importar = () => {
  const tab = tabs.imp || 'pendente';
  const lista = db.importar.filter(i => tab === 'pendente' ? i.status === 'pendente' : i.status !== 'pendente').sort((a, b) => b.ultima.localeCompare(a.ultima));
  const nP = db.importar.filter(i => i.status === 'pendente').length;
  const T = (k, l, n) => `<button data-act="tab" data-g="imp" data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}${n != null ? ` (${n})` : ''}</button>`;
  const tribs = [...new Set(lista.map(i => i.tribunal))].sort();
  const fT = F.imp?.trib || '', vis = lista.filter(i => !fT || i.tribunal === fT);
  return `<h1>📥 Importar processos da OAB<span class="sp"></span><a class="btn" href="#/processos">← Processos</a></h1>
  <div class="card"><p style="margin-top:0">Busca no <b>DJEN</b> todas as intimações da OAB ${esc(monCfg().oabs.map(o => o.numero + '/' + o.uf).join(', '))} desde a data escolhida e lista os processos que <b>ainda não estão cadastrados</b>. Nada entra no sistema sem a sua revisão.</p>
    <p class="small muted">Limitação: só aparecem processos em que houve intimação pelo DJEN (obrigatório desde 16/05/2025; alguns tribunais publicam lá desde antes). Processos sem intimação nesse período, em segredo de justiça ou com intimação feita só pelo sistema do tribunal não aparecem.</p>
    <div class="toolbar" style="margin:0"><label class="small">Desde <input type="date" id="impDesde" value="${esc(db.meta.impDesde || '2024-01-01')}" style="width:auto"></label>
      <button class="btn primary" data-act="impBuscar" ${impBusca?.rodando ? 'disabled' : ''}>🔎 Buscar no DJEN</button><span id="impProg" class="small">${esc(impBusca?.msg || '')}</span></div></div>
  ${typeof impAntigosCard === 'function' ? impAntigosCard() : ''}
  <div class="card"><div class="tabs">${T('pendente', '📝 A revisar', nP)}${T('feito', '🗂️ Cadastrados / descartados')}</div>
    ${lista.length ? `<div class="toolbar">${tribs.length > 1 ? `<select data-f="imp.trib" style="width:auto"><option value="">Todos os tribunais</option>${opts(tribs, fT)}</select>` : ''}<span class="small muted">Mais recentes primeiro.</span>
      ${tab === 'pendente' && vis.length ? `<span class="sp"></span><button class="mini" data-act="impDescartarTodos">descartar todos os listados</button>` : ''}</div>` : ''}
    ${vis.map(impCard).join('') || `<div class="empty">${tab === 'pendente' ? 'Nenhum processo a revisar. Use “Buscar no DJEN” acima.' : 'Nada ainda.'}</div>`}</div>`;
};
Object.assign(A, {
  impBuscar: () => { const d = document.getElementById('impDesde')?.value || '2024-01-01'; if(d < '2020-01-01') return toast('Escolha uma data a partir de 2020');
    db.meta.impDesde = d; save(); djenVarrer(d); render(); },
  impStatus: d => { const it = byId('importar', d.id); if(!it) return; upsert('importar', {id:it.id, status:d.st}); render(); },
  impDescartarTodos: () => { const fT = F.imp?.trib || ''; const l = db.importar.filter(i => i.status === 'pendente' && (!fT || i.tribunal === fT));
    if(!l.length || !confirm(`Descartar ${l.length} processo(s) da lista?`)) return; l.forEach(i => i.status = 'descartado'); save(); render(); },
  impCadastrar: d => {
    const it = byId('importar', d.id); if(!it) return;
    const sel = document.querySelector(`input[name="cli-${CSS.escape(it.id)}"]:checked`), cli = sel ? it.partes[+sel.value] : null;
    let cliente = null, criado = null;
    if(cli){ cliente = db.pessoas.find(x => norm_s(x.nome).trim() === norm_s(cli.nome).trim());
      if(!cliente){ criado = cliente = upsert('pessoas', {nome:nomeProprio(cli.nome), tipo:'Cliente', ...novoClienteExtra('Cliente')}); } }
    const inf = impInfo(it), outros = it.partes.filter(p => p !== cli);
    const posicao = cli?.polo === 'ativo' ? (inf.trab ? 'Reclamante' : 'Autor') : cli?.polo === 'passivo' ? (inf.trab ? 'Reclamado' : 'Réu') : '';
    let salvo = false;
    formProc({titulo:it.classe ? nomeProprio(it.classe) : '', numero:it.numero, ...(cliente ? {clienteId:cliente.id, seq:nextSeq(cliente.id)} : {}), posicao, area:inf.area, sistema:inf.sistema,
      tribunal:it.tribunal, vara:it.orgao, dataInicio:it.primeira || '', status:'Ativo',
      outrasPartes:outros.map(p => nomeProprio(p.nome)).join('; '),
      obs:(it.fonte === 'colado' ? `Importado da lista do site do tribunal em ${fmtD(today())}.` : `Importado do DJEN em ${fmtD(today())} (${it.comunicacoes} intimação(ões) entre ${fmtD(it.primeira)} e ${fmtD(it.ultima)}).`) + (outros.length ? `\nPartes intimadas: ${outros.map(p => nomeProprio(p.nome) + (p.polo ? ` (${p.polo === 'ativo' ? 'polo ativo' : 'polo passivo'})` : '')).join('; ')}.` : '')},
      r => { salvo = true; upsert('importar', {id:it.id, status:'importado', processoId:r.id}); setTimeout(() => toast('Processo cadastrado — continue a revisão da lista'), 200); });
    if(criado) novasPessoas.add(criado.id);
    if(criado){ const w = setInterval(() => { if(!modal.classList.contains('hidden')) return; clearInterval(w);
      if(!salvo && !db.processos.some(p => p.clienteId === criado.id) && !db.conversas.some(c => c.pessoaId === criado.id)) removeItem('pessoas', criado.id); }, 400); }
  },
});


