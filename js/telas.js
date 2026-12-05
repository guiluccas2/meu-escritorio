// Meu Escritório — Componentes e telas (Início, Atendimentos, Agenda, Processos, Clientes, Leads, Financeiro, Backup…)
'use strict';
/* ================= COMPONENTES ================= */
function convItem(c, ctx = {}){
  const t = today();
  let next = '';
  if(c.proximaAcao || c.proximaData){
    const cls = c.retornoFeito ? 'done' : (c.proximaData && c.proximaData < t ? 'late' : '');
    next = `<div class="tl-next ${cls}">${c.retornoFeito ? '✔' : '⏰'} <span><b>Combinado:</b> ${esc(c.proximaAcao || 'retornar')}${c.proximaData ? ` — até ${fmtD(c.proximaData)} (${rel(c.proximaData)})` : ''}</span>
      ${c.retornoFeito ? '' : `<span class="sp"></span><button class="mini" data-act="convDone" data-id="${c.id}">marcar como feito</button>`}</div>`;
  }
  return `<div class="tl-item ${c.leadId && !c.pessoaId ? 'lead' : ''}">
    <div class="tl-meta">💬 <b>${fmtDT(c.dataHora)}</b> · ${esc(c.canal || '')}${c.iniciadoPor ? ` · <span title="Quem iniciou o contato">${c.iniciadoPor === 'escritorio' ? '↗ escritório procurou' : '↙ cliente procurou'}</span>` : ''}${c.categoria ? ` <span class="tag grey">${esc(c.categoria)}</span>` : ''}
      ${ctx.noPessoa ? '' : (c.pessoaId ? ' · ' + linkP(c.pessoaId) : (c.leadId ? ' · ' + linkLead(c.leadId) : ''))}
      ${!ctx.noProc && c.processoId ? ' · 📁 ' + linkProc(c.processoId) : ''}</div>
    ${c.assunto ? `<div class="tl-title">${esc(c.assunto)}</div>` : ''}
    <div class="tl-body${ctx.clamp ? ' clamp' : ''}">${nl2br(c.relato)}</div>${c.conversa ? `<details class="small" style="margin-top:4px"><summary class="muted">📋 conversa completa colada</summary><div class="tl-body">${nl2br(c.conversa)}</div></details>` : ''}${ctx.clamp ? '<button class="verMais" data-act="verMais">ver mais ▾</button>' : ''}${(c.arquivos || []).length ? `<div class="tl-arqs small">📎 ${c.arquivos.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.nome)}</a>`).join(' · ')}</div>` : ''}${next}
    <div class="tl-actions"><button class="mini" data-act="editConv" data-id="${c.id}">editar</button></div></div>`;
}
// descrição do andamento: publicações registradas antes da correção ainda têm as quebras fixas do DJEN/Recorte → junta na tela;
// endereços viram links clicáveis (ex.: sala virtual da audiência)
function andCorpo(a){
  const d = String(a.descricao || ''), fl = typeof pubFluido === 'function', i = d.indexOf('\n\n');   // tribunal: título + “\n\n” + inteiro teor (só o teor é juntado)
  const t = !fl ? d : a.tipo === 'Publicação / Intimação' ? pubFluido(d) : a.tipo === 'Movimentação (tribunal)' ? (i < 0 ? pubFluido(d) : d.slice(0, i + 2) + pubFluido(d.slice(i + 2))) : d;
  return nl2br(t).replace(/https?:\/\/[^\s<]+/g, u => { const lim = u.replace(/[.,;:)\]]+$/, ''); return `<a href="${lim}" target="_blank" rel="noopener">${lim}</a>${u.slice(lim.length)}`; });
}
function andItem(a){
  return `<div class="tl-item and"><div class="tl-meta">📄 <b>${fmtD(a.data)}</b>${a.tipo ? ' · ' + esc(a.tipo) : ''}</div>
    <div class="tl-body">${andCorpo(a)}</div>
    <div class="tl-actions"><button class="mini" data-act="editAnd" data-id="${a.id}">editar</button></div></div>`;
}
// aba “Prazos e compromissos” (processo / serviço): seções por natureza do compromisso, sem depender do nome digitado no título
// prazo processual = tipo “Prazo processual” ou com prazo fatal; audiências e perícias = pelo tipo (mesma regra de ehAud); concluídos recolhidos no fim
const ehPericia = p => /per[íi]cia/i.test(p?.tipo || '');
const przSecao = p => p.concluido ? 'feito' : (p.tipo === 'Prazo processual' || p.dataFatal) && !ehAud(p) ? 'prazo' : ehAud(p) || ehPericia(p) ? 'aud' : 'outro';
const PRZ_SECOES = [['prazo', '⚖️ Prazos processuais'], ['aud', '🏛️ Audiências e perícias'], ['outro', '📋 Outros compromissos']];
function przSecoesHtml(lista, ctx, k){
  const g = {prazo:[], aud:[], outro:[], feito:[]}; lista.forEach(p => g[przSecao(p)].push(p));
  const h = PRZ_SECOES.filter(([s]) => g[s].length).map(([s, t]) => `<div class="przSec" data-sec="${s}"><h3 class="small" style="margin:10px 0 4px">${t} <span class="tag grey">${g[s].length}</span> ${cmpMenu(`data-ids="${g[s].map(p => p.id).join(',')}"`, '🖨️ imprimir todos')}</h3>${limitar(k + ':' + s, g[s], p => prazoItem(p, ctx), 100)}</div>`).join('');
  const f = g.feito.length ? `<details class="przSec" data-sec="feito" style="margin-top:10px"><summary class="small"><b>✔ Concluídos</b> <span class="tag grey">${g.feito.length}</span></summary>${limitar(k + ':feito', g.feito, p => prazoItem(p, ctx), 50)}</details>` : '';
  return h + f;
}
function prazoItem(p, ctx = {}){
  const t = today(); const cls = p.concluido ? 'done' : atrasado(p) ? 'late' : !p.data ? '' : (p.data === t || (p.dataFim > p.data && p.data < t && p.dataFim >= t) ? 'today' : '');
  const ck = (p.checklist || []).length ? `<span class="tag ${p.checklist.every(c => c.ok) ? 'ok' : 'grey'}" title="Lista de verificação">☑ ${p.checklist.filter(c => c.ok).length}/${p.checklist.length}</span>` : '';
  const sel = ctx.sel ? `<input type="checkbox" data-psel="${p.id}" title="Selecionar">` : `<input type="checkbox" data-act="togglePrazo" data-id="${p.id}" ${p.concluido ? 'checked' : ''} title="Marcar como realizado">`;
  return `<div class="li ${cls}${p.leadVer && !p.concluido ? ' liMuitos' : ''}">${sel}
    <div class="grow"><b>${esc(p.titulo)}</b> <span class="tag ${['Audiência','Perícia'].includes(p.tipo) ? 'warn' : 'grey'}">${esc(p.tipo || '')}${p.subtipo ? ' · ' + esc(p.subtipo) : ''}</span> ${contatoTag(p)}
      ${p.situacao && p.situacao !== 'Pendente' ? `<span class="tag ${p.situacao === 'Realizado' ? 'ok' : 'grey'}">${esc(p.situacao.toLowerCase())}</span>` : ''} ${ck}${(p.tags || []).length ? ' ' + tagsHtml(p, 'cmp') : ''}${(p.lembretes || []).length ? ` <span class="tag grey" title="Lembretes e preparação">⏰ ${p.lembretes.length}</span>` : ''}${p.serieId ? ' <span class="tag grey" title="Compromisso recorrente">🔁</span>' : ''}${(p.arquivos || []).length ? ` <span class="tag grey" title="Arquivos">📎 ${p.arquivos.length}</span>` : ''}${(p.relacionados || []).length ? ` <span class="tag grey" title="Compromissos relacionados">🔗 ${p.relacionados.length}</span>` : ''}${p.lembDe && byId('prazos', p.lembDe.pai) ? ` <span class="small muted">· preparação de ${esc(byId('prazos', p.lembDe.pai).titulo)} (${fmtD(byId('prazos', p.lembDe.pai).data)})</span>` : ''}
    <div class="sub">${p.data ? `${fmtD(p.data)}${p.dataFim && p.dataFim !== p.data ? ' a ' + fmtD(p.dataFim) : ''}${horaTxt(p) ? ' · ' + horaTxt(p) : ''} · <b>${!p.concluido && p.dataFim > p.data && p.data < t && p.dataFim >= t ? `em andamento · dia ${diasEntre(p.data, t) + 1} de ${diasEntre(p.data, p.dataFim) + 1} · termina ${rel(p.dataFim)}` : rel(p.data)}</b>` : '<b>sem data</b>'}${p.local ? ' · ' + esc(p.local) : ''}
    ${!ctx.noProc && p.processoId ? ' · 📁 ' + linkProc(p.processoId) : ''}${!ctx.noPessoa && p.pessoaId ? ' · ' + linkP(p.pessoaId) : ''}</div>
    ${reagSelo(p)}${avisosPrazo(p)}
    ${p.obs && ctx.obs ? `<div class="sub">${esc(p.obs)}</div>` : ''}</div>
    ${p.leadVer && !p.concluido ? `<button class="mini" data-act="leadVer" data-id="${p.id}" data-r="sim" title="O lead respondeu: registrar a conversa">💬 respondeu</button><button class="mini" data-act="leadVer" data-id="${p.id}" data-r="nao" title="Conta uma tentativa, leva ao Follow-up e agenda a próxima verificação">📵 não respondeu</button>` : ''}${ctx.sel && !p.concluido && !p.leadVer ? `<button class="mini" data-act="prazoConcluir" data-id="${p.id}" title="Marcar como realizado">✔ concluir</button>` : ''}${ctx.sel && p.concluido ? `<button class="mini" data-act="prazoReabrir" data-id="${p.id}">↩ desfazer</button>` : ''}
    ${p.leadId && byId('leads', p.leadId) ? `<a class="mini" href="#/lead/${p.leadId}">🎯 lead</a>${byId('leads', p.leadId).telefone && !p.concluido ? ` <a class="mini" style="border-color:#25d366;color:#128c3e" href="${esc(waLink(byId('leads', p.leadId).telefone, p.obs || ''))}" target="_blank" rel="noopener">🟢 WhatsApp</a>` : ''} ` : ''}<button class="mini" data-act="editPrazo" data-id="${p.id}">editar</button>${cmpMenu(`data-id="${p.id}"`)}</div>`;
}
const FIN_HEAD = ctx => `<thead><tr><th class="sel"><input type="checkbox" data-selall title="Selecionar todos"></th><th>Venc.</th><th></th>${ctx.noPessoa ? '' : '<th>Cliente</th>'}<th>Descrição</th><th class="right">Valor</th><th>Situação</th><th></th></tr></thead>`;
function finRow(l, ctx = {}){
  const e = l.natureza === 'entrada', pr = byId('processos', l.processoId);
  return `<tr><td class="sel"><input type="checkbox" data-sel="${l.id}"></td><td class="nowrap">${fmtD(l.vencimento)}</td><td title="${e ? 'Entrada' : 'Saída'}" style="color:${e ? 'var(--ok)' : 'var(--bad)'};font-weight:700">${e ? '⬆' : '⬇'}</td>
    ${ctx.noPessoa ? '' : `<td>${linkP(l.pessoaId) || '<span class="muted">—</span>'}</td>`}
    <td>${esc(l.descricao)} <span class="tag grey" title="${esc(pcRotulo(contaDe(l)))}">${esc(contaDe(l)?.nome || l.categoria || '')}</span>${ambDe(l) === 'pes' ? ' <span class="tag">🏠</span>' : ''}
      ${!ctx.noProc && pr ? `<div class="small">📁 <a href="#/processo/${pr.id}">${esc(procCode(pr) || pr.numero || pr.titulo || 'processo')}</a></div>` : ''}
      ${l.saldoDe ? `<div class="small" style="color:var(--warn)">↳ saldo restante de pagamento parcial</div>` : ''}
      ${l.acordoId && !ctx.noAcordo ? `<div class="small">⬆ <a href="#/acordo/${l.acordoId}">ver parcelas</a></div>` : !l.acordoId && (l.grupo || l.serie) ? `<div class="small">🧾 <a href="#" data-act="finGrupo" data-id="${l.id}">parcelas</a></div>` : ''}
      ${l.pagoEm ? `<div class="small muted">${e ? 'Recebido' : 'Pago'} em ${fmtD(l.pagoEm)} · ${money(realV(l))}${l.forma ? ' · ' + esc(l.forma) : ''}</div>` : ''}</td>
    <td class="right nowrap" style="color:${e ? 'var(--ok)' : 'var(--bad)'}">${e ? '' : '− '}${money(l.pagoEm ? realV(l) : l.valor)}</td><td>${finTag(l)}</td>
    <td class="nowrap right">${l.pagoEm || finStatus(l) === 'aguardando' ? '' : `<button class="mini" data-act="payFin" data-id="${l.id}"${ctx.noAcordo ? ' data-direct="1"' : ''}>${e ? 'receber' : (l.categoria === CAT_REP ? 'repassar' : 'pagar')}</button> `}<button class="mini" data-act="editFin" data-id="${l.id}">editar</button></td></tr>`;
}
function finRowParcela(g, ctx = {}){ // várias entradas da mesma parcela de acordo, em uma linha
  const l = g[0], a = byId('acordos', l.acordoId), pr = byId('processos', l.processoId), tot = sum(g.map(x => x.valor));
  return `<tr><td class="sel"><input type="checkbox" data-sel="${g.map(x => x.id).join(',')}"></td><td class="nowrap">${fmtD(l.vencimento)}</td><td style="color:var(--ok);font-weight:700" title="Entrada">⬆</td>
    ${ctx.noPessoa ? '' : `<td>${linkP(l.pessoaId) || '<span class="muted">—</span>'}</td>`}
    <td>⬆ <a href="#/acordo/${l.acordoId}">${esc(a?.descricao || 'Recebimento')}</a> — parcela ${l.parcela}/${a?.parcelas || '?'}
      <div class="small muted">${g.map(x => `${esc(x.categoria === CAT_CLI ? 'do cliente' : x.categoria.replace('Honorários ', ''))} ${money(x.valor)}`).join(' · ')}</div>
      ${pr ? `<div class="small">📁 <a href="#/processo/${pr.id}">${esc(procCode(pr) || pr.numero || pr.titulo || 'processo')}</a></div>` : ''}</td>
    <td class="right nowrap" style="color:var(--ok)">${money(tot)}</td><td>${finTag(l)}</td>
    <td class="nowrap right"><button class="mini" data-act="recParc" data-id="${l.acordoId}" data-k="${l.parcela}">receber</button> <a class="mini" href="#/acordo/${l.acordoId}">ver parcelas</a></td></tr>`;
}
function finTable(list, ctx = {}){
  if(!list.length) return '<div class="empty">Nenhum lançamento.</div>';
  return `<div class="tablewrap"><table>${FIN_HEAD(ctx)}<tbody>${list.map(l => finRow(l, ctx)).join('')}</tbody></table></div>`;
}
const nomeMesLongo = m => { const t = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1).toLocaleDateString('pt-BR', {month:'long', year:'numeric'}); return t.charAt(0).toUpperCase() + t.slice(1); };
function finTableMes(list, {realizados, agrupar} = {}){
  if(!list.length) return '<div class="empty">Nenhum lançamento.</div>';
  const t = today(), grupos = new Map();
  const chave = l => { const d = (realizados ? l.pagoEm : l.vencimento) || '';
    return !realizados && !l.pagoEm && finStatus(l) === 'vencido' ? '0-venc' : !realizados && !l.pagoEm && !l.vencimento ? '9-semdata' : '1-' + d.slice(0, 7); };
  list.forEach(l => { let k = chave(l);
    if(!realizados && !l.pagoEm && finStatus(l) === 'aguardando'){ // repasse/participação que aguarda o recebimento: fica junto dele
      const ent = l.partDe ? list.find(x => x.id === l.partDe) : l.acordoId && list.find(x => x.acordoId === l.acordoId && x.parcela === l.parcela && x.natureza === 'entrada' && !x.pagoEm); if(ent) k = chave(ent); }
    if(!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(l); });
  grupos.forEach(ls => ls.sort((a, b) => (realizados ? 0 : (a.acordoId && a.acordoId === b.acordoId ? (a.parcela - b.parcela) : 0)) || ((realizados ? b.pagoEm || '' : a.vencimento || '').localeCompare(realizados ? a.pagoEm || '' : b.vencimento || '')) || (a.natureza === b.natureza ? 0 : a.natureza === 'entrada' ? -1 : 1)));
  const keys = [...grupos.keys()].sort((a, b) => realizados ? b.localeCompare(a) : a.localeCompare(b));
  const cols = 8;
  const body = keys.map(k => {
    const ls = grupos.get(k), v = x => realizados ? realV(x) : x.valor;
    const ent = sum(ls.filter(x => x.natureza === 'entrada').map(v)), sai = sum(ls.filter(x => x.natureza === 'saida').map(v));
    const titulo = k === '0-venc' ? '🔴 Vencidos / atrasados' : k === '9-semdata' ? '📌 Sem data — ao final do processo' : nomeMesLongo(k.slice(2));
    // agrupa entradas da mesma parcela de acordo
    const rows = [], vistos = new Set();
    ls.forEach(l => {
      if(agrupar && l.acordoId && l.natureza === 'entrada' && !l.pagoEm){
        const key = l.acordoId + '|' + l.parcela; if(vistos.has(key)) return; vistos.add(key);
        const g = ls.filter(x => x.acordoId === l.acordoId && x.parcela === l.parcela && x.natureza === 'entrada' && !x.pagoEm);
        rows.push(g.length > 1 ? finRowParcela(g) : finRow(l));
      } else rows.push(finRow(l));
    });
    return `<tr><td colspan="${cols}" style="background:var(--bg);padding:10px;border-bottom:2px solid var(--line)"><div style="display:flex;gap:12px;flex-wrap:wrap;align-items:baseline">
      <b style="font-size:15px${k === '0-venc' ? ';color:var(--bad)' : ''}">${titulo}</b><span class="sp"></span>
      <span class="small">${realizados ? 'Recebido' : 'A receber'} <b style="color:var(--ok)">${money(ent)}</b> · ${realizados ? 'Pago' : 'A pagar'} <b style="color:var(--bad)">${money(sai)}</b> · Saldo <b>${money(ent - sai)}</b></span></div></td></tr>${rows.join('')}`;
  }).join('');
  return `<div class="tablewrap"><table>${FIN_HEAD({})}<tbody>${body}</tbody></table></div>`;
}
const statBox = (l, v, cls = '') => `<div class="stat ${cls}"><div class="l">${l}</div><div class="n" style="font-size:18px">${money(v)}</div></div>`;
function finResumo(list){
  const r = list.filter(isRec), venc = sum(list.filter(l => l.natureza === 'entrada' && finStatus(l) === 'vencido').map(l => l.valor));
  const cliIn = sum(list.filter(l => l.natureza === 'entrada' && l.categoria === CAT_CLI && l.pagoEm).map(realV));
  const rep = sum(list.filter(l => l.natureza === 'saida' && l.categoria === CAT_REP && l.pagoEm).map(realV));
  const hasCli = list.some(l => l.categoria === CAT_CLI || l.categoria === CAT_REP);
  const desp = list.filter(l => l.natureza === 'saida' && catKind(l.categoria) === 'reemb' && l.pagoEm), reemb = list.filter(l => l.natureza === 'entrada' && catKind(l.categoria) === 'reemb' && l.pagoEm);
  return `<div class="stats" style="margin-bottom:12px">
    ${statBox('Honorários previstos', sum(r.map(l => l.valor)))}${statBox('Honorários recebidos', sum(r.filter(l => l.pagoEm).map(realV)), 'ok')}${statBox('Vencido a receber', venc, venc ? 'bad' : '')}
    ${hasCli ? statBox('Recebido para o cliente', cliIn) + statBox('Repassado ao cliente', rep) + statBox('Saldo do cliente a repassar', cliIn - rep, cliIn - rep > 0.004 ? 'warn' : '') : ''}
    ${desp.length || reemb.length ? statBox('Despesas adiantadas', sum(desp.map(realV))) + statBox('Despesas reembolsadas', sum(reemb.map(realV))) : ''}
  </div>`;
}
function acordoResumo(a){
  const ls = acordoLanc(a.id), ks = [...new Set(ls.map(l => l.parcela))], n = ks.length; let rec = 0;
  ks.forEach(k => { if(parcRecebida(a.id, k)) rec++; });
  const prox = ls.filter(l => !l.pagoEm && l.natureza === 'entrada').sort(byDateAsc('vencimento'))[0];
  const repPend = ls.filter(l => l.categoria === CAT_REP && !l.pagoEm && parcRecebida(a.id, l.parcela));
  return {n, rec, prox, repPend, saldo:saldoClientes(ls)};
}
function acordoItem(a){
  const r = acordoResumo(a), t = today();
  return `<div class="li"><div class="grow"><b><a href="#/acordo/${a.id}">⬆ ${esc(a.descricao)}</a></b>${a.origem ? ` <span class="tag grey">${esc(a.origem)}</span>` : ''}${a.devedor ? ` <span class="small muted">pago por ${esc(a.devedor)}</span>` : ''} <span class="tag ${r.rec === r.n ? 'ok' : ''}">${r.rec}/${r.n} parcelas recebidas</span>
    <div class="sub">${linkP(a.pessoaId)}${a.processoId ? ' · 📁 ' + linkProc(a.processoId) : ''} · total ${money((Number(a.principal) || 0) + (Number(a.sucumbencia) || 0))}</div>
    <div class="sub">${r.prox ? `Próxima parcela: <b style="color:${r.prox.vencimento < t ? 'var(--bad)' : 'inherit'}">${fmtD(r.prox.vencimento)}</b> (${rel(r.prox.vencimento)})` : 'Todas as parcelas recebidas ✔'}
    ${r.repPend.length ? ` · <b style="color:var(--warn)">${r.repPend.length} repasse(s) pendente(s): ${money(sum(r.repPend.map(l => l.valor)))}</b>` : ''}</div></div>
    <a class="btn" href="#/acordo/${a.id}">ver parcelas</a></div>`;
}
const info = (l, v, full) => v ? `<div class="${full ? 'full' : ''}"><span>${esc(l)}</span>${v}</div>` : '';

/* ================= TELAS ================= */
const V = document.getElementById('view');
const VIEWS = {};
let listFn = null;
const F = { pes:{q:'', tipo:'', ord:'pasta'}, proc:{q:'', status:'ativos', area:'', fase:'', rec:'', tag:'', ord:'pasta'}, conv:{q:'', canal:'', cat:'', ini:'', pend:false}, ag:{vis:'lista', sit:'pend', q:'', tipo:'', per:'todos', de:'', ate:'', atras:false, mostrarConc:false, area:''}, fin:{st:'pend', nat:'', cat:'', mes:'', q:'', agrupar:true}, lead:{q:''}, imp:{trib:''} };
const tabs = { proc:'conv', pes:'conv', fin:'lanc', serv:'prz' };

const PAINEL_PADRAO = {
  atalhos:{conv:1, and:1, prazo:1, pessoa:1, proc:1, lead:1, acordo:1, fin:1}, rapido:true,
  ind:{pub:1, atras:1, hoje:1, sem:1, ret:1, leads:1, recMes:1, sCli:1, vencRec:0, procAtivos:0, distrib:1, exitos:0, prevMes:0, semAnd:0},
  blocos:{atalhos:1, hoje:1, prazos:1, retornos:1, julg:1, fin:1, maior:1, conversas:1},
  nConv:3, calTudo:true, menu:{painel:1, conversas:1, agenda:1, publicacoes:1, processos:1, servicos:1, biblioteca:1, pessoas:1, leads:1, financeiro:1, horas:1, workflows:1, config:1},
  ordem:{atalhos:['conv', 'and', 'prazo', 'pessoa', 'proc', 'lead', 'acordo', 'fin'],
    ind:['pub', 'atras', 'hoje', 'sem', 'ret', 'leads', 'recMes', 'sCli', 'vencRec', 'prevMes', 'procAtivos', 'distrib', 'exitos', 'semAnd'],
    blocos:['hoje', 'prazos', 'retornos', 'julg', 'fin', 'maior', 'conversas'],
    menu:['painel', 'conversas', 'agenda', 'publicacoes', 'processos', 'servicos', 'biblioteca', 'pessoas', 'leads', 'financeiro', 'horas', 'workflows', 'config']} };
const NOMES_PAINEL = {
  atalhos:{conv:'💬 Registrar conversa', and:'📄 Novo andamento', prazo:'📅 Novo prazo', pessoa:'👤 Novo cliente', proc:'📁 Novo processo', lead:'🎯 Novo lead', acordo:'🤝 Novo acordo', fin:'💰 Novo lançamento'},
  ind:{pub:'Publicações novas (aparece só quando houver)', atras:'Prazos atrasados', hoje:'Prazos para hoje', sem:'Próximos 7 dias', ret:'Contatos a fazer (clientes, leads, testemunhas…)', leads:'Leads em andamento', recMes:'Honorários recebidos no mês',
    sCli:'Valores de clientes a repassar', vencRec:'A receber vencido', prevMes:'Recebimentos previstos no mês', procAtivos:'Processos ativos', distrib:'Processos a distribuir (sem número)', exitos:'Êxitos a apurar', semAnd:'Processos sem andamento há 60 dias'},
  blocos:{hoje:'Hoje + calendário + agenda do dia', prazos:'Prazos e compromissos (próximos 7 dias)', retornos:'Contatos a fazer: clientes, leads, testemunhas… (próximos 7 dias)', julg:'Aguardando julgamento (em pauta e conclusos)',
    fin:'Financeiro: vencidos e próximos 15 dias', maior:'Clientes atingindo a maioridade', conversas:'Últimas conversas'},
  menu:{painel:'🏠 Início', conversas:'💬 Atendimentos', agenda:'📅 Agenda', publicacoes:'📰 Publicações', processos:'📁 Processos', servicos:'🧰 Serviços', biblioteca:'📚 Biblioteca', pessoas:'👤 Clientes e partes', leads:'🎯 Leads', financeiro:'💰 Financeiro', horas:'⏱️ Horas trabalhadas', workflows:'🔀 Workflows', config:'⚙️ Configurações'}};
// ordem salva + itens novos que ainda não estavam nela (no fim)
// (um item novo entra logo depois do item que o antecede na ordem padrão)
const ordemCfg = (salva, padrao) => { const o = (Array.isArray(salva) ? salva : []).filter(k => padrao.includes(k));
  padrao.forEach((k, i) => { if(o.includes(k)) return; const ant = padrao.slice(0, i).reverse().find(x => o.includes(x)); o.splice(ant ? o.indexOf(ant) + 1 : 0, 0, k); }); return o; };
const REAG_FIXOS = ['Audiência', 'Perícia'];
function painelCfg(){ const c = db.meta.painel || {};
  const ordem = Object.fromEntries(Object.entries(PAINEL_PADRAO.ordem).map(([g, pd]) => [g, ordemCfg(c.ordem?.[g], pd)]));
  return {ordem, atalhos:{...PAINEL_PADRAO.atalhos, ...(c.atalhos || {})}, rapido:c.rapido !== false, reag:{ativo: c.reag?.ativo !== false, tipos:{...Object.fromEntries(OPT.tipoPrazo.map(t => [t, REAG_FIXOS.includes(t) ? 0 : 1])), ...(c.reag?.tipos || {})}}, ind:{...PAINEL_PADRAO.ind, ...(c.ind || {})}, blocos:{...PAINEL_PADRAO.blocos, ...(c.blocos || {})}, menu:{...PAINEL_PADRAO.menu, ...(c.menu || {})},
    nConv:c.nConv || 3, calTudo:c.calTudo !== false, julgSit:Array.isArray(c.julgSit) ? c.julgSit : JULG_SIT_PADRAO, julgDias:c.julgDias || 100}; }
// ⚖️ Aguardando julgamento: sessões de julgamento pendentes (em pauta) + processos cuja situação está entre as escolhidas em ✏️ Personalizar telas (conclusos)
// as situações ficam guardadas PELO NOME (db.meta.painel.julgSit): renomear/excluir é acompanhado em verificacao.js (VINCULOS)
const JULG_SIT_PADRAO = ['Aguardando sentença / julgamento', 'Aguardando julgamento de recurso'];
const ehSessaoJulg = p => (/julgamento/i.test(p.subtipo || '') && !/instru/i.test(p.subtipo || '')) || /sess[aã]o (virtual |telepresencial |presencial )?de julgamento|pauta de julgamento/i.test(p.titulo || '');
const julgDesdeAnd = pr => { const a = andamentosDe(pr.id).filter(x => /conclus/i.test(x.descricao || '') && x.data).sort((x, y) => y.data.localeCompare(x.data))[0]; return a ? a.data.slice(0, 10) : ''; };
const procOk = pr => pr && !pr.servico && !INATIVOS.includes(pr.status);
function julgLista(){ return memo('julgLista', () => { const c = painelCfg(), sit = new Set(c.julgSit), out = [], comSessao = new Set();
  db.prazos.forEach(p => { if(p.concluido || !p.data || !p.processoId || !ehSessaoJulg(p)) return; const pr = byId('processos', p.processoId); if(!procOk(pr)) return;
    comSessao.add(pr.id); out.push({tipo:'pauta', proc:pr, sess:p, ord:'0' + p.data + (p.hora || '')}); });
  db.processos.forEach(pr => { if(!procOk(pr) || comSessao.has(pr.id) || !sit.has(pr.situacaoProc)) return;
    const desde = pr.situacaoDesde || julgDesdeAnd(pr); out.push({tipo:'concl', proc:pr, desde, ord:'1' + (desde || '9')}); });
  return out.sort((a, b) => a.ord.localeCompare(b.ord)); }); }
function julgItem(x, lim){
  const t = today(), pr = x.proc, org = esc((x.tipo === 'pauta' && x.sess.orgaoJulg) || pr.vara || pr.tribunal || '');   // sessão: a turma/órgão dela; senão a vara do processo
  let tag, linha, cls = '';
  if(x.tipo === 'pauta'){ const s = x.sess, fim = s.dataFim && s.dataFim > s.data ? s.dataFim : s.data, per = fmtD(s.data) + (fim !== s.data ? ' a ' + fmtD(fim) : '');
    tag = '<span class="tag warn">⚖️ Em pauta</span>';
    if(t < s.data) linha = `Sessão ${per}${s.modalidade === 'Online' || /virtual/i.test((s.titulo || '') + (s.subtipo || '')) ? ' · virtual' : ''}${horaTxt(s) ? ' · ' + horaTxt(s) : ''} (<b>${rel(s.data)}</b>)`;
    else if(t <= fim){ linha = `<b>Em julgamento agora</b> (sessão ${per})`; cls = 'ativo'; }   // sessão ativa = verde; as demais na cor normal
    else linha = `Sessão ${per} — terminou; aguardando o resultado`;
    linha += ` <button class="mini" data-act="editPrazo" data-id="${s.id}">abrir</button>`;
  } else { const d = x.desde ? Math.round((parseD(t) - parseD(x.desde)) / 86400000) : null;
    tag = '<span class="tag grey">⏳ Concluso p/ julgamento</span>';
    linha = esc(pr.situacaoProc) + (x.desde ? (d > 0 ? ` desde ${fmtD(x.desde)} (há ${d} dia${d === 1 ? '' : 's'})` : ' desde hoje') : ''); if(d != null && d > lim) cls = 'late'; }
  return `<div class="li ${cls}"><div class="grow"><b>${pr.clienteId ? linkP(pr.clienteId) : 'Processo'}</b> ${tag}
    <div class="sub"><a href="#/processo/${pr.id}">${esc(pr.numero || procCode(pr) || 's/ nº')}</a>${org ? ' · ' + org : ''}</div><div class="sub">${linha}</div></div></div>`;
}
// processos a distribuir: judiciais, em andamento, ainda sem número e sem data de distribuição
const aDistribuir = p => procOk(p) && (p.tipoProc || 'Judicial') === 'Judicial' && !digits(p.numero) && !p.dataDistribuicao;
function aplicarMenu(){ const c = painelCfg(), m = c.menu, nav = document.getElementById('nav');
  c.ordem.menu.forEach(k => { const a = nav.querySelector(`a[data-v="${k}"]`); if(a) nav.appendChild(a); });
  nav.querySelectorAll('a').forEach(a => { a.style.display = m[a.dataset.v] === 0 && !['painel', 'config'].includes(a.dataset.v) ? 'none' : ''; }); }
let calMes = null, calSel = null;
const COR_EV = {prazo:'c-prazo', aud:'c-aud', ret:'c-ret', fin:'c-fin', reu:'c-reu'};
const NOME_EV = {prazo:'Prazo', aud:'Audiência', ret:'Retorno', fin:'Financeiro', reu:'Compromisso'};
const noPeriodo = (p, d) => p.data === d || (p.dataFim > p.data && p.data < d && p.dataFim >= d);
const diasEntre = (a, b) => Math.round((parseD(b) - parseD(a)) / 86400000);
// botões do compromisso na Agenda do dia (os mesmos da tela Agenda): concluir · lead · WhatsApp · editar
function prazoBotoes(p){ const l = p.leadId && byId('leads', p.leadId);
  return `<span class="agBtns"><button class="mini" data-act="prazoConcluir" data-id="${p.id}" title="Marcar como realizado">✔ concluir</button>${l ? `<a class="mini" href="#/lead/${p.leadId}">🎯 lead</a>${l.telefone ? `<a class="mini" style="border-color:#25d366;color:#128c3e" href="${esc(waLink(l.telefone, p.obs || ''))}" target="_blank" rel="noopener">🟢 WhatsApp</a>` : ''}` : ''}<button class="mini" data-act="editPrazo" data-id="${p.id}">editar</button>${p.leadVer && !p.concluido ? `<button class="mini" data-act="leadVer" data-id="${p.id}" data-r="sim">💬 respondeu</button><button class="mini" data-act="leadVer" data-id="${p.id}" data-r="nao">📵 não respondeu</button>` : ''}</span>`; }
function eventosDia(d, tudo = true){
  const ev = [];
  // compromisso de vários dias aparece em todos os dias do período; o prazo fatal aparece também no próprio dia (se cair fora do período)
  db.prazos.filter(p => !p.concluido && p.data && (p.data === d || (p.dataFim > p.data && p.data < d && p.dataFim >= d) || (p.dataFatal === d && !noPeriodo(p, d)))).forEach(p => {
    const fat = !noPeriodo(p, d), tipo = fat ? 'prazo' : p.tipo === 'Audiência' || p.tipo === 'Perícia' ? 'aud' : (p.tipo === 'Prazo processual' || p.dataFatal ? 'prazo' : 'reu');
    if(!tudo && tipo === 'reu') return;
    const multi = !fat && p.dataFim > p.data, nDia = multi ? diasEntre(p.data, d) + 1 : 0, tot = multi ? diasEntre(p.data, p.dataFim) + 1 : 0;
    ev.push({tipo, hora:fat || (multi && d !== p.data) ? '' : p.hora, titulo:(fat ? '⚠️ Prazo fatal: ' : '') + p.titulo, id:p.id, fatal:fat, multi:multi ? {n:nDia, tot, fim:p.dataFim} : null,
      sub:[multi ? `dia ${nDia} de ${tot} · até ${fmtD(p.dataFim).slice(0, 5)}` : '', fat ? `trabalho planejado para ${fmtD(p.data).slice(0, 5)}` : p.dataFatal && p.dataFatal !== d ? `⚠️ fatal ${fmtD(p.dataFatal).slice(0, 5)}` : '',
        p.tipo !== 'Prazo processual' && p.tipo !== 'Audiência' ? p.tipo : '', p.local, pessoaNome(p.pessoaId), procCode(byId('processos', p.processoId))].filter(Boolean).join(' · '),
      btn:prazoBotoes(p)}); });
  // WhatsApp: hoje = os para enviar (e atrasados); dias seguintes = os programados para aquele dia
  if(tudo && d >= today() && typeof lembWhatsPendentes === 'function') (d === today() ? lembWhatsPendentes(d, true) : lembWhatsDoDia(d)).forEach(x => ev.push({tipo:'ret', feito:!!x.feito, titulo:(x.feito ? '✔ ' : '🟢 ') + 'Lembrar ' + (x.d.papel === 'eu' ? 'a mim mesmo' : x.d.nome.split(' ')[0]) + ': ' + x.p.titulo,
    hora:d > today() && ['d', 'sem'].includes(x.l.unid) ? x.l.hora || '09:00' : '', sub:(x.feito ? lembFeitoTxt(x) + ' · ' : x.semTel ? '⚠️ sem celular no cadastro · ' : d > today() ? 'WhatsApp programado · ' : '') + 'compromisso em ' + fmtD(x.p.data) + (x.p.hora ? ' às ' + x.p.hora : ''), btn:lembBotoes(x, true)}));
  if(tudo){
    db.conversas.filter(c => c.proximaData === d && !c.retornoFeito).forEach(c => ev.push({tipo:'ret', titulo:'Retorno: ' + (c.proximaAcao || 'falar com o cliente'), sub:pessoaNome(c.pessoaId) || byId('leads', c.leadId)?.nome || '',
      btn:`<button class="mini" data-act="convDone" data-id="${c.id}">feito</button>`}));
    const vistos = new Set();
    db.financeiro.filter(l => !l.pagoEm && l.natureza === 'entrada' && l.vencimento === d).forEach(l => {
      const k = l.acordoId ? l.acordoId + '|' + l.parcela : l.id; if(vistos.has(k)) return; vistos.add(k);
      const v = l.acordoId ? sum(acordoLanc(l.acordoId, l.parcela).filter(x => x.natureza === 'entrada' && !x.pagoEm).map(x => x.valor)) : l.valor;
      ev.push({tipo:'fin', titulo:'A receber ' + money(v), sub:(l.acordoId ? (byId('acordos', l.acordoId)?.descricao || 'Acordo') + ' — parcela ' + l.parcela : l.descricao) + (l.pessoaId ? ' · ' + pessoaNome(l.pessoaId) : ''),
        btn: l.acordoId ? `<button class="mini" data-act="recParc" data-id="${l.acordoId}" data-k="${l.parcela}">receber</button>` : `<button class="mini" data-act="payFin" data-id="${l.id}">receber</button>`}); });
  }
  const ord = {aud:0, reu:1, prazo:2, ret:3, fin:4};
  return ev.sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99') || ord[a.tipo] - ord[b.tipo]);
}
function blocoHoje(){
  const t = today(), ev = eventosDia(t), n = k => ev.filter(e => e.tipo === k && !e.feito).length, atras = db.prazos.filter(atrasado).length, dt = parseD(t);
  return `<div class="hojeBox"><div class="lbl">HOJE</div><div class="dia">${pad(dt.getDate())}</div><div class="mes">${dt.toLocaleDateString('pt-BR', {month:'short'}).replace('.', '')} · ${dt.toLocaleDateString('pt-BR', {weekday:'long'})}</div>
    <a href="#/agenda"><span>Audiências</span><b>${n('aud')}</b></a>
    <a href="#/agenda"><span>Prazos</span><b>${n('prazo')}</b></a>
    <a href="#/agenda"><span>Reuniões / compromissos</span><b>${n('reu')}</b></a>
    <a href="#/conversas" data-act="filtroRet"><span>Retornos a clientes</span><b>${n('ret')}</b></a>
    <a href="#/financeiro"><span>Recebimentos previstos</span><b>${n('fin')}</b></a>
    <a href="#/agenda" class="alerta"><span>⚠️ Prazos atrasados</span><b>${atras}</b></a></div>`;
}
function blocoCal(tudo){
  const t = today(); calMes = calMes || t.slice(0, 7);
  const [y, m] = calMes.split('-').map(Number), first = new Date(y, m - 1, 1), ini = addDays(isoDate(first), -first.getDay());
  const nm = first.toLocaleDateString('pt-BR', {month:'long', year:'numeric'}), nomeM = nm.charAt(0).toUpperCase() + nm.slice(1);
  let cells = ['DOM','SEG','TER','QUA','QUI','SEX','SÁB'].map(d => `<div class="dw">${d}</div>`).join('');
  for(let i = 0; i < 42; i++){
    const d = addDays(ini, i), dd = parseD(d), wd = dd.getDay(), ev = eventosDia(d, tudo), tipos = [...new Set(ev.map(e => e.tipo))];
    const fer = nomeFeriado(d), col = i % 7;
    const cls = ['d', d.slice(0, 7) !== calMes ? 'fora' : '', wd === 0 || wd === 6 ? 'fds' : '', fer ? 'fer' : '', d === t ? 'hoje' : '', d === (calSel || t) ? 'sel' : ''].filter(Boolean).join(' ');
    const e1 = ev[0], tip = (fer ? `<div class="tFer">🏖️ ${esc(fer)}</div>` : '') + (e1 ? `<div><b>${e1.hora ? esc(e1.hora) + ' · ' : ''}${esc(e1.titulo)}</b></div><div class="tSub">${NOME_EV[e1.tipo]}${e1.sub ? ' · ' + esc(e1.sub) : ''}</div>${ev.length > 1 ? `<div class="tMais">+ ${ev.length - 1} outro${ev.length > 2 ? 's' : ''} compromisso${ev.length > 2 ? 's' : ''} — clique para ver</div>` : ''}` : '');
    cells += `<div class="${cls}" data-act="calDia" data-d="${d}"><span class="n">${dd.getDate()}</span><div class="dots">${tipos.map(k => `<i class="${COR_EV[k]}"></i>`).join('')}</div>${tip ? `<div class="calTip ${col < 2 ? 'esq' : col > 4 ? 'dir' : ''}">${tip}</div>` : ''}</div>`;
  }
  return `<div class="card" style="margin:0"><h2>${nomeM}<span class="sp"></span><button class="mini" data-act="calMes" data-d="-1" title="Mês anterior">‹</button><button class="mini" data-act="calMes" data-d="0">hoje</button><button class="mini" data-act="calMes" data-d="1" title="Próximo mês">›</button></h2>
    <div class="calGrid">${cells}</div>
    <div class="legenda">${Object.keys(COR_EV).filter(k => tudo || k === 'prazo' || k === 'aud').map(k => `<span><i class="${COR_EV[k]}"></i>${NOME_EV[k]}</span>`).join('')}<span style="color:var(--bad)">■ feriado</span><span class="sp"></span><button class="mini" data-act="feriados" title="Ver e cadastrar feriados (municipais, estaduais, suspensões do tribunal…)">🏖️ Feriados</button></div></div>`;
}
// atrasados que ainda não foram concluídos (Agenda do dia de hoje e Pauta do dia): data em que venceu = prazo fatal vencido ou fim do período
const vencidoEm = p => { const t = today(), fim = p.tipo !== 'Prazo processual' && p.dataFim > p.data ? p.dataFim : p.data; return p.dataFatal && p.dataFatal < t ? p.dataFatal : fim; };
function agendaAtrasados(tudo, ja){ const t = today(), out = [];
  db.prazos.forEach(p => { if(!atrasado(p) || ja.has(p.id)) return;
    const tipo = p.tipo === 'Audiência' || p.tipo === 'Perícia' ? 'aud' : (p.tipo === 'Prazo processual' || p.dataFatal ? 'prazo' : 'reu'); if(!tudo && tipo === 'reu') return;
    const v = vencidoEm(p);
    out.push({tipo, late:true, ord:v, hora:fmtD(v).slice(0, 5), titulo:p.titulo, id:p.id, p,   // botões montados só para as linhas desenhadas (limitar)
      sub:[`⚠️ ${v === p.dataFatal ? 'prazo fatal venceu' : 'venceu'} ${rel(v)}`, p.tipo !== 'Prazo processual' && p.tipo !== 'Audiência' ? p.tipo : '', p.local, pessoaNome(p.pessoaId), procCode(byId('processos', p.processoId))].filter(Boolean).join(' · ')}); });
  if(tudo) db.conversas.forEach(c => { if(!c.proximaData || c.proximaData >= t || c.retornoFeito) return;
    out.push({tipo:'ret', late:true, ord:c.proximaData, hora:fmtD(c.proximaData).slice(0, 5), titulo:'Retorno: ' + (c.proximaAcao || 'falar com o cliente'), sub:['⚠️ combinado para ' + rel(c.proximaData), pessoaNome(c.pessoaId) || byId('leads', c.leadId)?.nome || ''].filter(Boolean).join(' · '),
      btn:`<button class="mini" data-act="convDone" data-id="${c.id}">feito</button>`}); });
  return out.sort((a, b) => a.ord.localeCompare(b.ord)); }
function blocoAgenda(tudo){
  const t = today(), d = calSel || t, dt = parseD(d).toLocaleDateString('pt-BR', {weekday:'long', day:'numeric', month:'long'});
  // hoje: primeiro o que está atrasado (vermelho), depois o do dia (laranja); outro dia: só o do dia, na cor normal
  const doDia = eventosDia(d, tudo).map(e => ({...e, late:d === t && !!e.id && !e.fatal && atrasado(byId('prazos', e.id) || {})}));
  const atr = d === t ? agendaAtrasados(tudo, new Set(doDia.filter(e => e.id).map(e => e.id))) : [], ev = [...atr, ...doDia];
  const item = e => `<div class="agItem${e.feito ? ' lbFeito' : e.late ? ' late' : d === t ? ' today' : ''}"><div class="bar ${COR_EV[e.tipo]}"></div><div class="hr">${e.hora || '—'}</div><div class="grow"><b>${esc(e.titulo)}</b> <span class="tag grey">${NOME_EV[e.tipo]}</span><div class="small muted">${esc(e.sub || '')}</div></div>${e.btn || (e.p ? prazoBotoes(e.p) : '')}</div>`;
  return `<div class="card agenda" style="margin:0"><h2>📅 Agenda do dia<span class="sp"></span><button class="mini" data-act="newPrazo" data-data="${d}">+ compromisso</button>&nbsp;${relMenu('pautaDia', '🖨️ Pauta do dia')}</h2>
    <div class="small muted" style="margin:-6px 0 6px">${d === t ? 'Hoje, ' : ''}${dt}${d !== t ? ` (${rel(d)})` : ''}${atr.length ? ` · <b style="color:var(--bad)">${atr.length} atrasado${atr.length > 1 ? 's' : ''}</b>` : ''} · clique em um dia do calendário para ver a agenda dele</div>
    ${ev.length ? limitar('painel:agAtr', atr, item, 15) + doDia.map(item).join('') : '<div class="empty">Nada agendado para este dia.</div>'}</div>`;
}
// ===== Feriados: nacionais (automáticos) + cadastrados pelo usuário =====
const TIPOS_FER = ['Municipal','Estadual','Suspensão do tribunal','Ponto facultativo','Outro'];
let ferAno = null;
function formFeriados(ano){
  ferAno = ano || ferAno || +today().slice(0, 4); const y = ferAno;
  const nac = [...holidays(y)].sort().map(d => ({d, desc:nomeFeriadoNac(d), tipo:'Nacional'}));
  const meus = feriadosUsuario().filter(f => f.anual || (f.ini || '').slice(0, 4) <= String(y) && ((f.fim || f.ini) || '').slice(0, 4) >= String(y))
    .map(f => ({d:f.anual ? y + f.ini.slice(4) : f.ini, ate:f.fim && f.fim > f.ini ? (f.anual ? y + f.fim.slice(4) : f.fim) : '', desc:f.desc, tipo:f.tipo || 'Outro', f}));
  const linhas = [...nac, ...meus].sort((a, b) => a.d.localeCompare(b.d)).map(x => `<tr><td>${esc(x.desc)}${x.f && x.f.anual ? ' <span class="small muted">(todo ano)</span>' : ''}${x.f && x.f.prazos === false ? ' <span class="small muted">(não conta nos prazos)</span>' : ''}</td>
    <td><span class="tag ${x.f ? '' : 'grey'}">${esc(x.tipo)}</span></td><td>${fmtD(x.d)}${x.ate ? ' a ' + fmtD(x.ate) : ''}</td>
    <td style="text-align:right;white-space:nowrap">${x.f ? `<button type="button" class="mini" data-fered="${x.f.id}">editar</button> <button type="button" class="mini" data-ferdel="${x.f.id}" title="Excluir">✕</button>` : ''}</td></tr>`).join('');
  openForm({title:'🏖️ Feriados', soFechar:true, fields:[{type:'html', html:`<div class="row" style="align-items:center;gap:8px;margin-bottom:8px">
      <button type="button" class="mini" data-ferano="${y - 1}">‹</button><b>${y}</b><button type="button" class="mini" data-ferano="${y + 1}">›</button>
      <span class="sp" style="flex:1"></span><button type="button" class="btn primary" id="ferAdd">+ Adicionar feriado</button></div>
    <div class="small muted" style="margin-bottom:8px">Os feriados <b>nacionais</b> já são automáticos. Cadastre aqui feriados municipais, estaduais e suspensões de expediente — eles aparecem em vermelho no calendário e, se marcado, <b>contam como dia não útil no cálculo de prazos</b>.</div>
    <div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Descrição</th><th>Tipo</th><th>Data</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>`}],
    after:f => {
      f.querySelectorAll('[data-ferano]').forEach(b => b.onclick = () => formFeriados(+b.dataset.ferano));
      f.querySelector('#ferAdd').onclick = () => formFeriado({ini:y === +today().slice(0, 4) ? today() : y + '-01-01'});
      f.querySelectorAll('[data-fered]').forEach(b => b.onclick = () => formFeriado(feriadosUsuario().find(x => x.id === b.dataset.fered)));
      f.querySelectorAll('[data-ferdel]').forEach(b => b.onclick = () => { const x = feriadosUsuario().find(z => z.id === b.dataset.ferdel); if(!x || !confirm(`Excluir o feriado "${x.desc}"?`)) return;
        db.meta.feriados = feriadosUsuario().filter(z => z.id !== x.id); save(); toast('Feriado excluído'); formFeriados(); render(); });
    }});
}
function formFeriado(f){
  f = f || {}; const novo = !f.id;
  openForm({title:novo ? 'Novo feriado' : 'Editar feriado', data:{prazos:true, tipo:'Municipal', ...f}, fields:[
    {k:'desc', label:'Descrição', req:true, full:true, ph:'Ex.: Aniversário da cidade, Suspensão de expediente TRT15'},
    {k:'tipo', label:'Tipo', type:'select', options:TIPOS_FER, empty:false},
    {k:'ini', label:'Data (início)', type:'date', req:true},
    {k:'fim', label:'Até (se for mais de um dia)', type:'date'},
    {k:'anual', label:'Repete todo ano na mesma data', type:'check'},
    {k:'prazos', label:'Conta como dia não útil no cálculo de prazos', type:'check', full:true}],
    onSave:v => { if(v.fim && v.fim < v.ini){ toast('A data final é anterior à inicial'); return false; } if(v.fim === v.ini) v.fim = '';
      const r = {...f, ...v, id:f.id || uid()}; db.meta.feriados = novo ? [...feriadosUsuario(), r] : feriadosUsuario().map(x => x.id === r.id ? r : x);
      save(); toast(novo ? 'Feriado cadastrado' : 'Feriado atualizado'); ferAno = +r.ini.slice(0, 4); setTimeout(() => formFeriados(), 0); }});
  const c = mForm.querySelector('#mCancel'); if(c) c.onclick = e => { e.stopImmediatePropagation(); setTimeout(() => formFeriados(), 0); };
}
// lista com caixinha (mostrar) e setas (ordem), na ordem em que aparece na tela
const pLista = (c, g, flags, fixos = []) => `<div class="pList" data-grp="${g}">${c.ordem[g].map(k => `<div class="pRow" data-k="${k}">
      <label class="chk"><input type="checkbox" data-pk="${g}.${k}" ${flags[k] || fixos.includes(k) ? 'checked' : ''} ${fixos.includes(k) ? 'disabled title="Sempre visível"' : ''}> ${esc(NOMES_PAINEL[g][k])}</label>
      <span class="sp"></span><button type="button" class="mini pUp" title="Subir">▲</button><button type="button" class="mini pDn" title="Descer">▼</button></div>`).join('')}</div>`;
const pSetas = f => onForm(f, 'click', e => { const b = e.target.closest('.pUp, .pDn'); if(!b) return; const row = b.closest('.pRow');
  if(b.classList.contains('pUp') && row.previousElementSibling) row.parentNode.insertBefore(row, row.previousElementSibling);
  if(b.classList.contains('pDn') && row.nextElementSibling) row.parentNode.insertBefore(row.nextElementSibling, row); });
// ✏️ Personalizar telas (pé do menu lateral): tela inicial (atalhos, indicadores, blocos) e menu lateral, numa janela só
function formPersonalizar(aba = 'inicio'){
  const c = painelCfg(), lista = (g, flags, fixos) => pLista(c, g, flags, fixos);
  openForm({ title:'✏️ Personalizar telas', fields:[{type:'html', html:`
    <div class="tabs pTabs"><button type="button" class="tab" data-paba="inicio">🏠 Tela inicial</button><button type="button" class="tab" data-paba="menu">☰ Menu lateral</button></div>
    <div data-pcorpo="menu"><p class="small muted" style="margin-top:0">Use ▲ ▼ para mudar a posição; desmarque o que não quer ver no menu.</p>${lista('menu', c.menu, ['painel', 'config'])}
      <p class="small muted" style="margin-top:10px"><a href="#" id="mlPadrao">Voltar só o menu à ordem padrão</a></p></div>
    <div data-pcorpo="inicio">
    <p class="small muted" style="margin-top:0">Na ordem da tela inicial. Marque o que aparece e use ▲ ▼ para mudar a posição.</p>
    <div class="psec">1. Atalhos</div>${lista('atalhos', c.atalhos)}
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="pRapido" ${c.rapido ? 'checked' : ''}> Campo ⚡ Rápido (lançamento rápido de prazos e compromissos)</label>
    <div class="psec">2. Indicadores</div>${lista('ind', c.ind)}
    <div class="psec">3. Blocos da tela inicial</div>${lista('blocos', c.blocos)}
    <div class="pgrid" style="margin-top:10px"><label>Quantidade de conversas exibidas: <select id="pNConv" style="width:auto;margin-left:6px">${opts([3, 5, 10].map(n => ({v:String(n), t:String(n)})), String(c.nConv))}</select></label>
      <label>Calendário mostra: <select id="pCal" style="width:auto;margin-left:6px">${opts([{v:'1', t:'tudo'}, {v:'0', t:'só prazos e audiências'}], c.calTudo ? '1' : '0')}</select></label></div>
    <div class="psec">4. Aguardando julgamento</div>
    <p class="small muted" style="margin:0 0 6px">Entram as sessões de julgamento marcadas na agenda (subtipo “Sessão de julgamento”) e os processos com uma destas situações:</p>
    <div class="pgrid">${[...new Set([...OPT.situacaoProc, ...c.julgSit])].map(v => `<label class="chk"><input type="checkbox" data-jsit="${esc(v)}" ${c.julgSit.includes(v) ? 'checked' : ''}> ${esc(v)}</label>`).join('')}</div>
    <label style="margin-top:8px;display:block">Destacar em vermelho quando concluso há mais de <input type="number" id="pJDias" min="1" value="${c.julgDias}" style="width:80px;display:inline-block"> dias</label>
    </div>
    <p class="small muted" style="margin-top:12px">O reagendamento automático agora fica em <a href="#/config" onclick="closeModal()">⚙️ Configurações</a>. As escolhas valem para todos os seus aparelhos (sincronizadas pelo Dropbox). Para voltar ao padrão, <a href="#" id="pPadrao">clique aqui</a>.</p>`}],
    after: f => {
      pSetas(f);
      const abre = a => { f.querySelectorAll('[data-paba]').forEach(b => b.classList.toggle('on', b.dataset.paba === a)); f.querySelectorAll('[data-pcorpo]').forEach(d => { d.hidden = d.dataset.pcorpo !== a; }); };
      f.querySelectorAll('[data-paba]').forEach(b => b.onclick = () => abre(b.dataset.paba)); abre(aba);
      f.querySelector('#mlPadrao').onclick = e => { e.preventDefault(); const p = {...(db.meta.painel || {})}; p.menu = {}; p.ordem = {...(p.ordem || {}), menu:[]}; db.meta.painel = p; save(); closeModal(); render(); toast('Menu na ordem padrão'); };
      f.querySelector('#pPadrao').onclick = e => { e.preventDefault(); if(!confirm('Voltar a área de trabalho ao padrão?')) return; db.meta.painel = {reag:db.meta.painel?.reag}; save(); closeModal(); render(); toast('Área de trabalho no padrão'); };
    },
    onSave: () => {
      const n = {atalhos:{}, ind:{}, blocos:{}, menu:{}, ordem:{}, reag:db.meta.painel?.reag};
      mForm.querySelectorAll('.pList').forEach(lst => { const g = lst.dataset.grp; n.ordem[g] = [...lst.querySelectorAll('.pRow')].map(r => r.dataset.k); });
      mForm.querySelectorAll('[data-pk]').forEach(x => { const [g, k] = x.dataset.pk.split('.'); n[g][k] = x.checked || x.disabled ? 1 : 0; });
      n.blocos.atalhos = 1; n.rapido = mForm.querySelector('#pRapido').checked;
      n.nConv = parseInt(mForm.querySelector('#pNConv').value, 10) || 3; n.calTudo = mForm.querySelector('#pCal').value === '1';
      n.julgSit = [...mForm.querySelectorAll('[data-jsit]')].filter(x => x.checked).map(x => x.dataset.jsit); n.julgDias = Math.max(1, parseInt(mForm.querySelector('#pJDias').value, 10) || 100);
      db.meta.painel = n; save(); toast('Telas personalizadas'); render();
    } });
}
// reagendamento automático (em Configurações)
function formReagendamento(){
  const c = painelCfg();
  openForm({ title:'🔁 Reagendamento automático', fields:[{type:'html', html:`<label class="chk"><input type="checkbox" id="pReag" ${c.reag.ativo ? 'checked' : ''}> Passar para o dia seguinte o que não for concluído no dia</label>
    <div class="small muted" style="margin:4px 0 6px">Prazos processuais guardam o <b>prazo fatal</b> e ficam em vermelho se ele passar. Audiências e perícias normalmente não devem mudar de data sozinhas.</div>
    <div class="pgrid">${OPT.tipoPrazo.map(t => `<label><input type="checkbox" data-reag="${esc(t)}" ${c.reag.tipos[t] ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>`}],
    onSave: () => { db.meta.painel = {...(db.meta.painel || {}), reag:{ativo:mForm.querySelector('#pReag').checked, tipos:Object.fromEntries([...mForm.querySelectorAll('[data-reag]')].map(x => [x.dataset.reag, x.checked ? 1 : 0]))}};
      save(); toast('Reagendamento automático salvo'); } });
}
VIEWS.painel = () => {
  const t = today(), w = addDays(t, 7);
  // prazos e compromissos × contatos (cliente, lead, testemunha…: contatoDe) — cada um no seu quadro
  const pendT = db.prazos.filter(p => !p.concluido).sort(byDateAsc('data')), pend = [], pendC = [];
  pendT.forEach(p => (contatoDe(p) ? pendC : pend).push(p));
  const atras = pend.filter(atrasado), hoje = pend.filter(p => p.data && p.data <= t && !atrasado(p)), sem = pend.filter(p => p.data > t && p.data <= w && !atrasado(p));
  const ret = db.conversas.filter(c => c.proximaData && !c.retornoFeito).sort(byDateAsc('proximaData'));
  const leadsAt = db.leads.filter(l => !['Fechado','Perdido'].includes(l.status));
  const leadsComTarefa = new Set(pendC.filter(p => p.leadId).map(p => p.leadId));   // o lead com tarefa na agenda aparece uma vez só
  const tagC = c => `<span class="tag grey">${CONTATO_IC[c] || '📞'} ${esc(c)}</span>`;
  const cont = [
    ...pendC.filter(p => p.data && (atrasado(p) || p.data <= w)).map(p => ({d:p.data, late:atrasado(p), h:prazoItem(p)})),
    ...ret.filter(c => c.proximaData <= w).map(c => ({d:c.proximaData, late:c.proximaData < t, h:`<div class="li ${c.proximaData < t ? 'late' : c.proximaData === t ? 'today' : ''}"><div class="grow"><b>${esc(c.proximaAcao || 'Retornar ao cliente')}</b> ${tagC(c.pessoaId ? 'Cliente' : 'Lead')}
        <div class="sub">${c.pessoaId ? linkP(c.pessoaId) : linkLead(c.leadId)} · retorno combinado até ${fmtD(c.proximaData)} (<b>${rel(c.proximaData)}</b>)${c.processoId ? ' · 📁 ' + linkProc(c.processoId) : ''}</div></div>
        <button class="mini" data-act="convDone" data-id="${c.id}">feito</button></div>`})),
    ...leadsAt.filter(l => !leadsComTarefa.has(l.id) && (!l.proximoContato || l.proximoContato <= w)).map(l => ({d:l.proximoContato || '9999', late:!!l.proximoContato && l.proximoContato < t, h:`<div class="li ${l.proximoContato && l.proximoContato < t ? 'late' : l.proximoContato === t ? 'today' : ''}"><div class="grow"><b><a href="#/lead/${l.id}">${esc(l.nome)}</a></b> ${tagC('Lead')} <span class="tag grey">${esc(l.status)}</span>
        <div class="sub">${l.proximoContato ? 'contato ' + rel(l.proximoContato) : 'sem data de contato definida'}${l.area ? ' · ' + esc(l.area) : ''}${l.telefone ? ' · ' + wa(l.telefone) : ''}</div></div></div>`}))
  ].sort((a, b) => a.d.localeCompare(b.d));
  const contAtr = cont.filter(x => x.late).length;
  const mes = t.slice(0, 7);
  const recMes = sum(db.financeiro.filter(l => isRec(l) && l.pagoEm && l.pagoEm.startsWith(mes)).map(realV));
  const sCli = saldoClientes();
  const finItems = [], seen = new Set();
  db.financeiro.filter(l => !l.pagoEm).sort(byDateAsc('vencimento')).forEach(l => {
    const isRep = l.categoria === CAT_REP && l.acordoId;
    if(isRep){ if(!parcRecebida(l.acordoId, l.parcela)) return; }
    else if(!l.vencimento || l.vencimento > addDays(t, 15)) return;   // sem vencimento (“ao final do processo”) não entra no quadro
    if(l.acordoId && l.natureza === 'entrada'){
      const key = l.acordoId + '|' + l.parcela; if(seen.has(key)) return; seen.add(key);
      const g = acordoLanc(l.acordoId, l.parcela).filter(x => x.natureza === 'entrada' && !x.pagoEm), a = byId('acordos', l.acordoId);
      finItems.push({venc:l.vencimento, e:true, valor:sum(g.map(x => x.valor)), titulo:`${a?.descricao || 'Acordo'} — parcela ${l.parcela}/${a?.parcelas || '?'}`, pessoaId:l.pessoaId,
        btn:`<button class="mini" data-act="recParc" data-id="${l.acordoId}" data-k="${l.parcela}">receber</button>`});
    } else finItems.push({venc:l.vencimento, e:l.natureza === 'entrada', valor:l.valor, titulo:l.descricao, pessoaId:l.pessoaId,
      btn:`<button class="mini" data-act="payFin" data-id="${l.id}">${l.natureza === 'entrada' ? 'receber' : (l.categoria === CAT_REP ? 'repassar' : 'pagar')}</button>`});
  });
  const dt = new Date().toLocaleDateString('pt-BR', {weekday:'long', day:'numeric', month:'long', year:'numeric'});
  const vazio = !db.pessoas.length && !db.leads.length;
  const cfg = painelCfg(), I = cfg.ind, B = cfg.blocos;
  const ult = [...db.conversas].sort(byDateDesc('dataHora')).slice(0, cfg.nConv);
  const procAtivos = db.processos.filter(p => !p.servico && !INATIVOS.includes(p.status));
  const lim60 = addDays(t, -60);
  const semAnd = procAtivos.filter(p => { const ua = ultAndamento(p); return (ua || p.dataInicio || (p.criadoEm || '').slice(0, 10) || t) < lim60; });
  const vencRec = sum(db.financeiro.filter(l => l.natureza === 'entrada' && finStatus(l) === 'vencido').map(l => l.valor));
  const prevMes = sum(db.financeiro.filter(l => l.natureza === 'entrada' && !l.pagoEm && (l.vencimento || '').startsWith(mes)).map(l => l.valor));
  const nEx = exitosPend().length;
  const stat = (on, html) => on ? html : '';
  const ATALHOS_H = {conv:'<button class="btn primary" data-act="newConv">💬 Registrar conversa</button>', and:'<button class="btn" data-act="newAnd">📄 Novo andamento</button>',
    prazo:'<button class="btn" data-act="newPrazo">📅 Novo prazo</button>', pessoa:'<button class="btn" data-act="newPessoa">👤 Novo cliente</button>',
    proc:'<button class="btn" data-act="newProc">📁 Novo processo</button>', lead:'<button class="btn" data-act="newLead">🎯 Novo lead</button>',
    acordo:'<button class="btn" data-act="newAcordo">⬆ Recebimento (acordo, alvará…)</button>', fin:'<button class="btn" data-act="newFin">💰 Novo lançamento</button>'};
  const atalhosH = cfg.ordem.atalhos.filter(k => cfg.atalhos[k] && ATALHOS_H[k]).map(k => ATALHOS_H[k]).join('\n');
  const STATS_H = {pub:() => (() => { const np = monNovas('publicacao').length, nm = monNovas('movimento').length; return np + nm ? `<a class="stat ${np ? 'warn' : ''}" href="#/publicacoes"><div class="n">${np}</div><div class="l">Publicações novas${nm ? ` · ${nm} movimentação(ões) a confirmar` : ''}</div></a>` : ''; })(),
    atras:() => stat(I.atras, `<a class="stat ${atras.length ? 'bad' : ''}" href="#/agenda"><div class="n">${atras.length}</div><div class="l">Prazos atrasados</div></a>`),
    hoje:() => stat(I.hoje, `<a class="stat ${hoje.length ? 'hoje' : ''}" href="#/agenda"><div class="n">${hoje.length}</div><div class="l">Prazos para hoje</div></a>`),
    sem:() => stat(I.sem, `<a class="stat" href="#/agenda"><div class="n">${sem.length}</div><div class="l">Próximos 7 dias</div></a>`),
    ret:() => stat(I.ret, `<a class="stat ${contAtr ? 'bad' : ''}" href="#" data-act="irContatos"><div class="n">${cont.length}</div><div class="l">Contatos a fazer${contAtr ? ` (${contAtr} atrasados)` : ''}</div></a>`),
    leads:() => stat(I.leads, `<a class="stat" href="#/leads"><div class="n">${leadsAt.length}</div><div class="l">Leads em andamento</div></a>`),
    recMes:() => stat(I.recMes, `<a class="stat ok" href="#/financeiro"><div class="n" style="font-size:19px">${money(recMes)}</div><div class="l">Honorários recebidos no mês</div></a>`),
    sCli:() => stat(I.sCli && sCli > 0.004, `<a class="stat warn" href="#/financeiro"><div class="n" style="font-size:19px">${money(sCli)}</div><div class="l">Valores de clientes em sua conta (a repassar)</div></a>`),
    vencRec:() => stat(I.vencRec, `<a class="stat ${vencRec ? 'bad' : ''}" href="#/financeiro"><div class="n" style="font-size:19px">${money(vencRec)}</div><div class="l">A receber — vencido</div></a>`),
    prevMes:() => stat(I.prevMes, `<a class="stat" href="#/financeiro"><div class="n" style="font-size:19px">${money(prevMes)}</div><div class="l">A receber ainda neste mês</div></a>`),
    procAtivos:() => stat(I.procAtivos, `<a class="stat" href="#/processos"><div class="n">${procAtivos.length}</div><div class="l">Processos ativos</div></a>`),
    distrib:() => stat(I.distrib, (n => `<a class="stat ${n ? 'warn' : ''}" href="#/processos" data-act="filtroDistrib"><div class="n">${n}</div><div class="l">Processos a distribuir</div></a>`)(procAtivos.filter(aDistribuir).length)),
    exitos:() => stat(I.exitos, `<a class="stat ${nEx ? 'warn' : ''}" href="#/financeiro" data-act="tab" data-g="fin" data-tab="exitos"><div class="n">${nEx}</div><div class="l">Êxitos a apurar</div></a>`),
    semAnd:() => stat(I.semAnd, `<a class="stat ${semAnd.length ? 'warn' : ''}" href="#/processos"><div class="n">${semAnd.length}</div><div class="l">Processos sem andamento há 60 dias</div></a>`)};
  const statsH = cfg.ordem.ind.filter(k => STATS_H[k] && (k !== 'pub' || I.pub)).map(k => STATS_H[k]()).join('\n');
  const BLOCOS_H = {hoje:() => B.hoje ? `<div class="hojeWrap">${blocoHoje()}${blocoCal(cfg.calTudo)}${blocoAgenda(cfg.calTudo)}</div>` : '',
    prazos:() => B.prazos ? `<div class="card"><h2>📅 Prazos e compromissos: atrasados e próximos 7 dias<span class="sp"></span><a class="small" href="#/agenda">ver agenda</a></h2>
      ${limitar('painel:prazos', [...atras, ...hoje, ...sem], p => prazoItem(p), 40) || '<div class="empty">Nada atrasado nem para os próximos 7 dias. 👍</div>'}</div>` : '',
    retornos:() => B.retornos ? `<div class="card" id="cardContatos"><h2>📞 Contatos a fazer: atrasados e próximos 7 dias<span class="sp"></span><a class="small" href="#/conversas" data-act="filtroRet">retornos</a>&nbsp;·&nbsp;<a class="small" href="#/leads">leads</a></h2>
      ${limitar('painel:contatos', cont, x => x.h, 40) || '<div class="empty">Nenhum contato atrasado nem para os próximos 7 dias.</div>'}</div>` : '',
    julg:() => { if(!B.julg) return ''; const jl = julgLista(); return `<div class="card"><h2>⚖️ Aguardando julgamento${jl.length ? ` <span class="tag grey">${jl.length}</span>` : ''}<span class="sp"></span><a class="small" href="#/processos" data-act="filtroJulg">ver todos</a></h2>
      <div class="small muted" style="margin:-4px 0 6px">em pauta ou conclusos para sentença / acórdão</div>
      ${limitar('painel:julg', jl, x => julgItem(x, cfg.julgDias), 8) || '<div class="empty">Nenhum processo em pauta ou concluso para julgamento.</div>'}</div>`; },
    fin:() => B.fin ? `<div class="card"><h2>💰 Financeiro: vencidos, próximos 15 dias e repasses<span class="sp"></span><a class="small" href="#/financeiro">financeiro</a></h2>
      ${finItems.slice(0, 12).map(x => { const venc = x.venc && x.venc < t;   // vencido: fundo e faixa vermelhos + selo (o valor a receber continua verde)
        return `<div class="li ${venc ? 'late finVenc' : x.venc === t ? 'today' : ''}"><div class="grow"><b style="color:${x.e ? 'var(--ok)' : 'var(--bad)'}">${x.e ? '⬆' : '⬇'} ${money(x.valor)}</b> · ${esc(x.titulo)}${venc ? ' <span class="tag bad">⚠️ vencido</span>' : ''}
        <div class="sub">${linkP(x.pessoaId) || 'escritório'} · ${x.venc ? `venc. ${fmtD(x.venc)} (${rel(x.venc)})` : 'ao final do processo'}</div></div>${x.btn}</div>`; }).join('') || '<div class="empty">Nada vencido, a vencer ou a repassar.</div>'}</div>` : '',
    maior:() => B.maior ? (() => { const lim = addDays(t, 120), ms = db.pessoas.filter(x => x.menor && x.nascimento && dataMaioridade(x.nascimento) <= lim).sort((a, b) => dataMaioridade(a.nascimento).localeCompare(dataMaioridade(b.nascimento)));
    return ms.length ? `<div class="card" style="margin-top:16px"><h2>👶 Clientes atingindo a maioridade (próximos 120 dias)</h2>${ms.map(x => { const d = dataMaioridade(x.nascimento);
      return `<div class="li ${d <= t ? 'late' : ''}"><div class="grow"><b>${linkP(x.id)}</b> — completa 18 anos em ${fmtD(d)} (<b>${rel(d)}</b>)<div class="sub">${esc(repTxt(x))}${d <= t ? ' · revise a representação no cadastro' : ''}</div></div></div>`; }).join('')}</div>` : ''; })() : '',
    conversas:() => B.conversas ? `<div class="card" style="margin-top:16px"><h2>💬 Últimas conversas <span class="small muted" style="font-weight:400">(${cfg.nConv} mais recentes)</span><span class="sp"></span><a class="small" href="#/conversas">ver todas</a></h2>
    ${ult.map(c => convItem(c, {clamp:true})).join('') || '<div class="empty">Nenhuma conversa registrada ainda.</div>'}</div>` : ''};
  const MEIA = ['prazos', 'retornos', 'julg', 'fin'];
  let blocosH = '', grupo = [];
  const fecha = () => { if(grupo.length) blocosH += `<div class="grid2" style="margin-bottom:16px">${grupo.join('')}</div>`; grupo = []; };
  cfg.ordem.blocos.forEach(k => { if(!BLOCOS_H[k]) return; const h = BLOCOS_H[k](); if(!h) return; if(MEIA.includes(k)) grupo.push(h); else { fecha(); blocosH += h; } }); fecha();
  return `<h1>Início <small>${dt}</small></h1>
  ${vazio ? `<div class="card" style="border-color:var(--pri2)"><h2>👋 Bem-vindo!</h2>
    <p>Comece cadastrando um cliente ou um lead. Na ficha de cada cliente você registra as conversas, os processos, os prazos e os honorários.</p></div>` : ''}
  ${atalhosH ? `<div class="quick">${atalhosH}</div>` : ''}
  ${cfg.rapido ? rapidoHtml() : ''}
  ${statsH ? `<div class="stats">${statsH}</div>` : ''}
  ${blocosH}`;
};

VIEWS.conversas = () => {
  listFn = () => {
    const f = F.conv, t = today();
    let l = db.conversas.filter(c => (!f.canal || c.canal === f.canal) && (!f.cat || c.categoria === f.cat) && (!f.ini || c.iniciadoPor === f.ini) && (!f.pend || (c.proximaData && !c.retornoFeito))
      && has(f.q, c.assunto, c.relato, c.proximaAcao, pessoaNome(c.pessoaId), byId('leads', c.leadId)?.nome, procLabel(byId('processos', c.processoId))));
    l.sort(f.pend ? byDateAsc('proximaData') : byDateDesc('dataHora')); window._convList = l;
    document.getElementById('list').innerHTML = `<div class="muted small" style="margin-bottom:8px">${l.length} registro(s)</div>` + (l.slice(0, 300).map(c => convItem(c)).join('') || '<div class="empty">Nenhuma conversa encontrada.</div>');
  };
  return `<h1>💬 Atendimentos e conversas<span class="sp"></span><button class="btn" data-act="print">🖨️ Imprimir</button>${relMenu('conversas')}<button class="btn primary" data-act="newConv">+ Registrar conversa</button></h1>
  <div class="toolbar"><input type="search" data-f="conv.q" value="${esc(F.conv.q)}" placeholder="Filtrar por cliente, assunto, conteúdo…">
    <select data-f="conv.canal"><option value="">Todos os canais</option>${opts(OPT.canal, F.conv.canal)}</select>
    <select data-f="conv.cat"><option value="">Todas as categorias</option>${opts(OPT.catAtend, F.conv.cat)}</select>
    <select data-f="conv.ini">${opts([{v:'', t:'Iniciado por qualquer um'}, {v:'cliente', t:'Iniciado pelo cliente'}, {v:'escritorio', t:'Iniciado pelo escritório'}], F.conv.ini)}</select>
    <label class="chk"><input type="checkbox" data-f="conv.pend" ${F.conv.pend ? 'checked' : ''}> Só retornos pendentes</label></div>
  <div id="list"></div>`;
};

let agMes = null, agSem = null, agCalVis = 'mes';
const PALETA_AREA = ['#2d6aa3','#2e9d5a','#8e6bbf','#d9a400','#d35400','#c0392b','#16a085','#7f8c8d','#b03a7c','#2c3e50'];
// corArea(): cores das áreas configuráveis — ver js/campos.js
const corTipo = p => p.concluido ? '#9aa5b1' : ['Audiência','Perícia'].includes(p.tipo) ? '#d48806' : p.tipo === 'Prazo processual' ? '#c0392b' : p.tipo === 'Reunião' ? '#8e6bbf' : '#5b7c99';
function filtroAgenda(usarPeriodo, ignorarSit){
  const f = F.ag, t = today();
  let ini = '', fim = '';
  if(usarPeriodo){
    if(f.per === 'hoje'){ ini = fim = t; }
    else if(f.per === 'semana'){ ini = addDays(t, -parseD(t).getDay()); fim = addDays(ini, 6); }
    else if(f.per === 'mes'){ ini = t.slice(0, 8) + '01'; fim = addDays(addMonths(ini, 1), -1); }
    else if(f.per === 'prox30'){ ini = t; fim = addDays(t, 30); }
    else if(f.per === 'pers'){ ini = f.de; fim = f.ate; }
  }
  return db.prazos.filter(p => {
    if(!ignorarSit && f.sit === 'pend' && p.concluido) return false;
    if(!ignorarSit && f.sit !== 'pend' && f.sit !== 'todas' && (p.situacao || (p.concluido ? 'Realizado' : 'Pendente')) !== f.sit) return false;
    if(f.tipo && p.tipo !== f.tipo) return false;
    if(f.atras && !atrasado(p)) return false;
    if(f.area && byId('processos', p.processoId)?.area !== f.area) return false;
    if((ini || fim) && (!p.data || (ini && p.data < ini) || (fim && p.data > fim))) return false;
    const pr = byId('processos', p.processoId);
    return has(f.q, p.titulo, p.obs, p.local, p.subtipo, pessoaNome(p.pessoaId), pessoaNome(pr?.clienteId), procLabel(pr));
  });
}
VIEWS.agenda = () => {
  const f = F.ag, t = today(), vis = f.vis;
  const seg = (k, l) => `<button class="${vis === k ? 'on' : ''}" data-act="agVis" data-v="${k}">${l}</button>`;
  const filtros = `<div class="card fixavel" style="padding:12px"><div class="toolbar" style="margin:0">
    <input type="search" data-f="ag.q" value="${esc(F.ag.q)}" placeholder="Cliente, processo, pasta, descrição…">
    ${vis === 'lista' ? `<select data-f="ag.per">${opts([{v:'todos', t:'Período: todos'}, {v:'hoje', t:'Hoje'}, {v:'semana', t:'Esta semana'}, {v:'mes', t:'Este mês'}, {v:'prox30', t:'Próximos 30 dias'}, {v:'pers', t:'Personalizado…'}], f.per)}</select>
      ${f.per === 'pers' ? `<input type="date" data-f="ag.de" value="${esc(f.de)}" title="De"><input type="date" data-f="ag.ate" value="${esc(f.ate)}" title="Até">` : ''}` : ''}
    <select data-f="ag.tipo"><option value="">Tipo: todos</option>${opts(OPT.tipoPrazo, f.tipo)}</select>
    ${vis !== 'quadro' ? `<select data-f="ag.sit">${opts([{v:'pend', t:'Situação: pendentes'}, ...OPT.situacao.filter(x => x !== 'Pendente').map(x => ({v:x, t:x + 's'})), {v:'todas', t:'Todas as situações'}], f.sit)}</select>` : ''}
    <select data-f="ag.area"><option value="">Todas as áreas</option>${opts(OPT.area, f.area)}</select>
    <label class="chk"><input type="checkbox" data-f="ag.atras" ${f.atras ? 'checked' : ''}> só atrasados</label>
    ${vis === 'quadro' ? `<label class="chk"><input type="checkbox" data-f="ag.mostrarConc" ${f.mostrarConc ? 'checked' : ''}> mostrar concluídos</label>` : ''}
    <button class="btn" data-act="agLimpar">Limpar filtros</button></div></div>`;
  const head = `<h1>📅 Agenda<span class="sp"></span><button class="btn" data-act="print">🖨️ Imprimir</button>${relMenu('agenda')}<button class="btn primary" data-act="newPrazo">+ Novo compromisso</button></h1>${typeof lembCardHtml === 'function' ? lembCardHtml() : ''}
    <div class="fixavel" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><div class="seg">${seg('lista', '☰ Lista')}${seg('cal', '🗓️ Calendário')}${seg('quadro', '▦ Quadro')}</div>
    ${vis === 'quadro' ? '<span class="sp"></span><a class="btn" href="#/listas/colunas">⚙️ Editar colunas</a>' : ''}</div>${filtros}`;
  listFn = () => {
    const el = document.getElementById('list');
    if(vis === 'cal') el.innerHTML = agendaCal(); else if(vis === 'quadro') el.innerHTML = agendaQuadro(); else el.innerHTML = agendaLista();
    updateBulk();
  };
  return head + '<div id="list"></div>';
};
function agendaLista(){
  const f = F.ag, t = today(), l = filtroAgenda(true);
  let html = '';
  if(f.sit === 'pend'){
    const comData = l.filter(p => p.data).sort((a, b) => a.data.localeCompare(b.data) || (a.hora || '99').localeCompare(b.hora || '99')), semData = l.filter(p => !p.data);
    const g = [['🔴 Atrasados', p => atrasado(p)], ['🟠 Hoje', p => p.data <= t && !atrasado(p)], ['Amanhã', p => p.data === addDays(t, 1) && !atrasado(p)],
      ['Próximos 7 dias', p => p.data > addDays(t, 1) && p.data <= addDays(t, 7)], ['Próximos 30 dias', p => p.data > addDays(t, 7) && p.data <= addDays(t, 30)], ['Mais adiante', p => p.data > addDays(t, 30)]];
    html = g.map(([n, fn]) => { const it = comData.filter(fn); return it.length ? `<div class="card"><h2>${n} <span class="tag grey">${it.length}</span><span class="sp"></span><label class="chk small"><input type="checkbox" data-pselall> selecionar</label></h2>${limitar('ag:' + n, it, p => prazoItem(p, {obs:true, sel:true}))}</div>` : ''; }).join('')
      + (semData.length ? `<div class="card"><h2>📌 Sem data <span class="tag grey">${semData.length}</span><span class="sp"></span><label class="chk small"><input type="checkbox" data-pselall> selecionar</label></h2>${semData.map(p => prazoItem(p, {obs:true, sel:true})).join('')}</div>` : '');
  } else { const it = [...l].sort((a, b) => (b.data || '').localeCompare(a.data || '')).slice(0, 400);
    html = it.length ? `<div class="card"><h2>${it.length} compromisso(s)<span class="sp"></span><label class="chk small"><input type="checkbox" data-pselall> selecionar</label></h2>${it.map(p => prazoItem(p, {obs:true, sel:true})).join('')}</div>` : ''; }
  return html || '<div class="card empty">Nenhum compromisso encontrado.</div>';
}
function agendaCal(){
  const t = today(), l = filtroAgenda(false).filter(p => p.data);
  const chip = (p, quebra) => `<span class="chip" data-act="editPrazo" data-id="${p.id}" style="background:${corTipo(p)}${quebra ? ';white-space:normal' : ''}" title="${esc(p.titulo + (p.local ? ' — ' + p.local : ''))}">${p.diaInteiro ? '' : (p.hora || '')} ${esc(procCode(byId('processos', p.processoId)))} ${esc(p.titulo)}</span>`;
  const doDia = d => l.filter(p => p.data === d || (p.dataFim && p.data < d && p.dataFim >= d)).sort((a, b) => (a.hora || '00').localeCompare(b.hora || '00'));
  // vários dias = barra única ligando os dias (como no Google Agenda), cortada na virada da semana; cada barra fica na mesma “faixa” a semana toda
  const ehMulti = p => p.dataFim > p.data;
  const faixas = dias => { const ms = [...new Set(dias.flatMap(d => doDia(d).filter(ehMulti)))].sort((a, b) => a.data.localeCompare(b.data) || b.dataFim.localeCompare(a.dataFim)), oc = [], m = new Map();
    ms.forEach(p => { const a = Math.max(0, dias.findIndex(d => d >= p.data)), z = dias.reduce((k, d, i) => d <= p.dataFim ? i : k, a); let f = 0;
      while((oc[f] || []).some(([x, y]) => x <= z && y >= a)) f++; (oc[f] = oc[f] || []).push([a, z]); m.set(p.id, f); }); return m; };
  const barra = (p, d, i, quebra) => { const ini = d === p.data || i === 0, fim = d === p.dataFim || i === 6;
    return `<span class="chip calBar${ini ? ' bIni' : ''}${fim ? ' bFim' : ''}" data-act="editPrazo" data-id="${p.id}" style="background:${corTipo(p)}${quebra ? ';white-space:normal' : ''}" title="${esc(p.titulo + ' — ' + fmtD(p.data) + ' a ' + fmtD(p.dataFim) + (p.dataFatal ? ' · prazo fatal ' + fmtD(p.dataFatal) : ''))}">${ini ? `${d === p.data && !p.diaInteiro && p.hora ? p.hora + ' ' : ''}${esc(procCode(byId('processos', p.processoId)))} ${esc(p.titulo)}${d !== p.data ? ' (cont.)' : ''}` : '&nbsp;'}</span>`; };
  const fatais = d => l.filter(p => p.dataFatal === d && !p.concluido && !(p.data === d || (p.dataFim > p.data && p.data < d && p.dataFim >= d)));
  const chipFatal = p => `<span class="chip calFatal" data-act="editPrazo" data-id="${p.id}" title="${esc('Prazo fatal: ' + p.titulo + ' (trabalho planejado para ' + fmtD(p.data) + ')')}">⚠️ fatal: ${esc(p.titulo)}</span>`;
  // conteúdo de um dia: barras na ordem das faixas (espaço vazio onde a faixa não passa), depois os de um dia só e os prazos fatais
  const celula = (d, i, fx, quebra, max) => { const its = doDia(d), bs = its.filter(ehMulti), un = [...its.filter(p => !ehMulti(p)).map(p => chip(p, quebra)), ...fatais(d).map(chipFatal)];
    const nF = bs.length ? Math.max(...bs.map(p => fx.get(p.id))) + 1 : 0, lin = Array.from({length:nF}, (_, k) => { const p = bs.find(x => fx.get(x.id) === k); return p ? barra(p, d, i, false) : '<span class="chip calVazio">&nbsp;</span>'; });
    const resto = max ? Math.max(0, max - nF) : un.length;
    return lin.join('') + un.slice(0, resto).join('') + (un.length > resto ? `<span class="small muted">+${un.length - resto} mais</span>` : ''); };
  // lembretes de WhatsApp no dia em que devem ser enviados (hoje: os pendentes; depois: os programados)
  const zapDia = d => (d === t ? lembWhatsPendentes(d).filter(x => x.dt === d) : lembWhatsDoDia(d)).filter(x => !x.feito)
    .map(x => `<span class="chip chipZap" data-act="lembEditar" data-p="${x.p.id}" data-l="${x.l.id}" title="${esc('WhatsApp para ' + x.d.nome + ' — ' + x.p.titulo + (x.semTel ? ' (sem celular no cadastro)' : ''))}">🟢 ${esc(x.d.papel === 'eu' ? 'eu' : x.d.nome.split(' ')[0])}</span>`).join('');
  const nav = `<button class="mini" data-act="agNav" data-d="-1">‹ anterior</button><button class="mini" data-act="agNav" data-d="0">hoje</button><button class="mini" data-act="agNav" data-d="1">próximo ›</button>`;
  const segV = `<div class="seg"><button class="${agCalVis === 'semana' ? 'on' : ''}" data-act="agCalVis" data-v="semana">Semana</button><button class="${agCalVis === 'mes' ? 'on' : ''}" data-act="agCalVis" data-v="mes">Mês</button></div>`;
  const leg = `<div class="legenda" style="margin-top:10px"><span><i style="background:#c0392b"></i>Prazo processual</span><span><i style="background:#d48806"></i>Audiência / perícia</span><span><i style="background:#8e6bbf"></i>Reunião</span><span><i style="background:#5b7c99"></i>Outros</span><span><i style="background:#9aa5b1"></i>Concluído</span><span>· clique num dia vazio para criar</span></div>`;
  if(agCalVis === 'semana'){
    agSem = agSem || addDays(t, -parseD(t).getDay());
    const dias = Array.from({length:7}, (_, i) => addDays(agSem, i));
    const tit = `${fmtD(dias[0]).slice(0, 5)} a ${fmtD(dias[6])}`;
    return `<div class="card"><h2>${nav}<span class="sp"></span>Semana de ${tit}<span class="sp"></span>${segV}</h2>
      <div class="bigCal">${dias.map(d => { const dd = parseD(d); return `<div class="h">${dd.toLocaleDateString('pt-BR', {weekday:'short'})} ${dd.getDate()}</div>`; }).join('')}
      ${(fx => dias.map((d, i) => `<div class="c ${d === t ? 'hoje' : ''}" style="min-height:300px" data-act="agDia" data-d="${d}">${celula(d, i, fx, true)}${zapDia(d)}</div>`).join(''))(faixas(dias))}</div>${leg}</div>`;
  }
  agMes = agMes || t.slice(0, 7);
  const [y, m] = agMes.split('-').map(Number), first = new Date(y, m - 1, 1), ini = addDays(isoDate(first), -first.getDay());
  const nm = first.toLocaleDateString('pt-BR', {month:'long', year:'numeric'});
  const semanas = Math.ceil((first.getDay() + new Date(y, m, 0).getDate()) / 7);
  let cells = ['dom','seg','ter','qua','qui','sex','sáb'].map(d => `<div class="h">${d}</div>`).join('');
  let fx = null;
  for(let i = 0; i < semanas * 7; i++){ const d = addDays(ini, i), dd = parseD(d);
    if(i % 7 === 0) fx = faixas(Array.from({length:7}, (_, k) => addDays(d, k)));
    cells += `<div class="c ${d.slice(0, 7) !== agMes ? 'fora' : ''} ${d === t ? 'hoje' : ''} ${nomeFeriado(d) ? 'fer' : ''}" data-act="agDia" data-d="${d}" ${nomeFeriado(d) ? `title="🏖️ ${esc(nomeFeriado(d))}"` : ''}><div class="dn">${d === t ? '<b>' + dd.getDate() + '</b>' : dd.getDate()}</div>${celula(d, i % 7, fx, false, 4)}${zapDia(d)}</div>`; }
  return `<div class="card"><h2>${nav}<span class="sp"></span>${nm.charAt(0).toUpperCase() + nm.slice(1)}<span class="sp"></span>${segV}</h2><div class="bigCal">${cells}</div>${leg}</div>`;
}
function agendaQuadro(){
  const f = F.ag, t = today(), cols = colunas().filter(c => !c.oculto);
  const l = filtroAgenda(false, true), vis = f.mostrarConc ? l.filter(p => p.situacao !== 'Redesignado') : l.filter(p => !p.concluido);
  const card = p => { const pr = byId('processos', p.processoId), cli = pessoaNome(p.pessoaId || pr?.clienteId), late = atrasado(p);
    const ck = (p.checklist || []).length ? `<span class="${p.checklist.every(c => c.ok) ? 'due ok' : 'due n'}">☑ ${p.checklist.filter(c => c.ok).length}/${p.checklist.length}</span>` : '';
    const ci = cols.findIndex(c => c.id === colunaDe(p));
    return `<div class="kcd ${p.concluido ? 'feito' : ''}" draggable="true" data-pcard="${p.id}">
      <div style="display:flex;gap:6px;align-items:flex-start"><div class="lb" style="background:${corArea(pr?.area)}" title="${esc(pr?.area || 'sem processo')}"></div><span class="sp"></span>
        ${p.concluido ? `<button class="mini kbtn" data-act="prazoReabrir" data-id="${p.id}" title="Desfazer a conclusão">↩ desfazer</button>` : `<button class="mini kbtn" data-act="prazoConcluir" data-id="${p.id}" title="Marcar como concluído">✔</button>`}</div>
      <div class="ktit" data-act="editPrazo" data-id="${p.id}">${pr ? `<b>${esc(procCode(pr) || '')}</b> · ` : ''}${cli ? esc(cli) + ' — ' : ''}${esc(p.titulo)}</div>
      <div class="meta">${p.data ? `<span class="due ${p.concluido ? 'ok' : late ? 'late' : 'n'}">🕑 ${parseD(p.data).toLocaleDateString('pt-BR', {day:'numeric', month:'short'})}${p.hora && !p.diaInteiro ? ' ' + p.hora : ''}</span>` : '<span class="due n">sem data</span>'}
        ${p.subtipo ? `<span class="due n">⚖️ ${esc(p.subtipo)}</span>` : ''}${ck}${p.dataFatal && !p.concluido ? `<span class="due ${p.dataFatal < t ? 'late' : 'n'}" title="Prazo fatal">⚠️ fatal ${parseD(p.dataFatal).toLocaleDateString('pt-BR', {day:'numeric', month:'short'})}</span>` : ''}${p.reagendadoDe && !p.concluido && p.reagendadoDe !== p.data ? `<span class="due n" title="Reagendado de ${fmtD(p.reagendadoDe)}">🔁${p.reagendamentos > 1 ? p.reagendamentos + '×' : ''}</span>` : ''}${agendaDesatualizada(p) || clienteDesatualizado(p) ? '<span class="due late" title="A data mudou — atualizar agenda / avisar cliente">⚠️ data mudou</span>' : ''}
        <span class="sp"></span>${ci > 0 ? `<button class="mini kbtn" data-act="pMove" data-id="${p.id}" data-dir="-1" title="Coluna anterior">◀</button>` : ''}${ci < cols.length - 1 ? `<button class="mini kbtn" data-act="pMove" data-id="${p.id}" data-dir="1" title="Próxima coluna">▶</button>` : ''}</div></div>`; };
  const areas = [...new Set(vis.map(p => byId('processos', p.processoId)?.area).filter(Boolean))];
  return `<div class="kb" style="grid-template-columns:repeat(${cols.length},minmax(210px,1fr))">${cols.map(c => { const it = vis.filter(p => colunaDe(p) === c.id).sort((a, b) => (a.concluido - b.concluido) || (a.data || '9999').localeCompare(b.data || '9999'));
      return `<div class="kbc pcol" data-colid="${esc(c.id)}"><h3><span>${esc(c.v)}</span><span>${it.filter(p => !p.concluido).length}</span></h3>${it.map(card).join('')}<div class="kbadd" data-act="newPrazo" data-coluna="${esc(c.id)}">＋ Adicionar cartão</div></div>`; }).join('')}</div>
    <div class="legenda" style="margin-top:8px">${areas.map(a => `<span><i style="background:${corArea(a)}"></i>${esc(a)}</span>`).join('')}<span>· arraste os cartões entre as colunas (ou use ◀ ▶) — mover não altera data nem situação · ✔ conclui</span></div>`;
}

VIEWS.pessoas = () => {
  listFn = () => {
    const f = F.pes;
    const l = db.pessoas.filter(p => (!f.tipo || p.tipo === f.tipo) && has(f.q, p.nome, p.nomeFantasia, p.doc, digits(p.doc), ...telsDe(p).map(t => t.numero), ...telsDe(p).map(t => digits(t.numero)), p.email, p.pasta, pastaCurta(p.pasta), ...(p.mescladoDe || []).map(m => m.pasta + ' ' + pastaCurta(m.pasta) + ' ' + m.nome), p.cidade, p.mae, nomesReps(p), tagsDe(p, 'pes').map(t => t.nome).join(' ')));
    const byNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
    if(!cvOrdenar('pessoas', l)) l.sort(f.ord === 'nome' ? byNome : f.ord === 'pasta_desc' ? (a, b) => (isNaN(parseInt(a.pasta, 10)) - isNaN(parseInt(b.pasta, 10))) || cmpPasta(b.pasta, a.pasta) || byNome(a, b) : (a, b) => cmpPasta(a.pasta, b.pasta) || byNome(a, b));
    document.getElementById('list').innerHTML = l.length ? cvTabela('pessoas', l) : '<div class="card empty">Ninguém encontrado.</div>';
  };
  return `<h1>👤 Clientes e partes<span class="sp"></span><button class="btn" data-act="print">🖨️ Imprimir</button><button class="btn" data-act="cadEnviar" style="border-color:#25d366;color:#128c3e" title="Mandar ao cliente um link para ele mesmo preencher o cadastro">📨 Enviar link de cadastro</button><button class="btn primary" data-act="newPessoa">+ Nova pessoa</button></h1>
  ${typeof cadQuadro === 'function' ? cadQuadro() : ''}
  <div class="toolbar"><input type="search" data-f="pes.q" value="${esc(F.pes.q)}" placeholder="Nome, nº da pasta, CPF/CNPJ, telefone…">
    <select data-f="pes.tipo"><option value="">Todos os tipos</option>${opts(OPT.tipoPessoa, F.pes.tipo)}</select>
    <select data-f="pes.ord">${opts([{v:'pasta', t:'Ordem: pasta (crescente)'}, {v:'pasta_desc', t:'Ordem: pasta (mais recentes)'}, {v:'nome', t:'Ordem: nome'}], F.pes.ord)}</select></div>
  <div class="toolbar loteBar"><button class="btn" data-act="cvConfig" data-tab="pessoas" title="Escolher e ordenar as colunas da lista">👁️ Exibição</button><button class="btn" data-act="xSelTodos" data-col="pessoas">☑ Selecionar todos</button><button class="btn" data-act="xRelTodos" data-col="pessoas" data-f="pdf">📄 Relatório PDF</button><button class="btn" data-act="xRelTodos" data-col="pessoas" data-f="xls">📊 Excel</button><button class="btn" data-act="xRelTodos" data-col="pessoas" data-f="doc">📝 Word</button><button class="btn" data-act="pesMesclar" title="Juntar duas fichas da mesma pessoa (cadastro duplicado)">🔀 Mesclar duplicados</button></div><div id="list"></div>`;
};

VIEWS.pessoa = id => {
  const p = byId('pessoas', id); if(!p) return notFound();
  const convs = db.conversas.filter(c => c.pessoaId === id).sort(byDateDesc('dataHora'));
  const servs = db.processos.filter(x => x.servico && x.clienteId === id).sort((a, b) => (parseInt(a.seqServ, 10) || 0) - (parseInt(b.seqServ, 10) || 0));
  const procs = db.processos.filter(x => !x.servico && envolve(x, id))
    .sort((a, b) => ((clientesDoProc(a).includes(id) ? 0 : 1) - (clientesDoProc(b).includes(id) ? 0 : 1)) || ((parseInt(a.seq, 10) || 999) - (parseInt(b.seq, 10) || 999)));
  const prz = db.prazos.filter(x => !x.concluido && (x.pessoaId === id || [...procs, ...servs].some(pr => pr.id === x.processoId && clientesDoProc(pr).includes(id)))).sort(byDateAsc('data'));
  const fin = db.financeiro.filter(l => l.pessoaId === id).sort(byDateAsc('vencimento')), avulsos = fin.filter(l => !l.acordoId);
  const acs = db.acordos.filter(a => a.pessoaId === id).sort(byDateDesc('data'));
  const lead = db.leads.find(l => l.pessoaId === id);
  const tel = telsDe(p).map(t => `${esc(t.numero)} ${wa(t.numero)} <span class="muted small">${esc(t.tipo)}${t.obs ? ' · ' + esc(t.obs) : ''}</span>`).join('<br>'), pj = p.natureza === 'Jurídica';
  const idd = idade(p.nascimento), repsP = repsDe(p), repDe = representados(id);
  const alertaMaior = p.menor && p.nascimento ? (idd >= 18 ? `<div class="bn" style="margin:0 0 16px"><span>⚠️ ${esc(p.nome)} completou 18 anos em ${fmtD(dataMaioridade(p.nascimento))}. Revise a representação e atualize o cadastro (desmarque “menor/incapaz” se for o caso).</span></div>`
    : `<div class="bn ok" style="margin:0 0 16px;background:var(--priSoft);color:var(--pri)"><span>👶 Menor de idade (${idd} anos) — completa 18 anos em <b>${fmtD(dataMaioridade(p.nascimento))}</b> (${rel(dataMaioridade(p.nascimento))}).</span></div>`) : '';
  return `${alertaMaior}<h1>${esc(p.nome)} <span class="tag">${esc(p.tipo)}</span>${p.souEu ? ' <span class="tag ok" title="Este cadastro é você (Pessoas → editar)">👤 sou eu</span>' : ''}${p.natureza === 'Jurídica' ? ' <span class="tag">🏢 PJ</span>' : ''}${tagsDe(p, 'pes').length ? ' ' + tagsHtml(p, 'pes') : ''}${p.menor ? ` <span class="tag warn">👶 ${idd != null && idd >= 16 && idd < 18 ? 'relativamente incapaz' : 'menor / incapaz'}</span>` : ''}${p.pasta ? ` <span class="tag warn">📂 Pasta ${esc(p.pasta)}</span>` : ''}<span class="sp"></span>
    <button class="btn primary" data-act="newConv" data-pessoa="${id}">💬 Registrar conversa</button>
    <button class="btn" data-act="wfManual" data-col="pessoas" data-id="${id}" title="Executar um workflow neste cliente">⚙️</button><button class="btn" data-act="tsIniciarAqui" data-pessoa="${id}" title="Cronômetro de horas para este cliente">⏱️</button><button class="btn" data-act="digAbrir" data-pessoa="${id}" title="Digitalizar documento para a pasta deste cliente no Drive">📷</button><button class="btn" data-act="print">🖨️ Imprimir</button><button class="btn" data-act="editPessoa" data-id="${id}">Editar dados</button><button class="btn" data-act="pesMesclar" data-id="${id}" title="Esta ficha está duplicada? Juntar outra ficha a ela">🔀 Mesclar</button></h1>
  <div class="card"><div class="info">
    ${info(pj ? 'CNPJ' : 'CPF', p.doc ? esc(fmtDoc(p.doc)) + ` <button class="mini" data-act="copy" data-txt="${esc(fmtDoc(p.doc))}">copiar</button>` : '')}${pj ? info('Nome fantasia', esc(p.nomeFantasia)) + info('Inscrição estadual', esc(p.ie)) : info('RG', p.rg ? esc(p.rg) + (p.rgOrgao || p.rgUF ? ` <span class="muted small">${esc([p.rgOrgao, p.rgUF].filter(Boolean).join('/'))}${p.rgData ? ' · exp. ' + fmtD(p.rgData) : ''}</span>` : '') : '')}
    ${info(pj ? 'Data de abertura' : 'Nascimento', p.nascimento ? fmtD(p.nascimento) + (pj ? '' : ` <span class="muted small">(${idade(p.nascimento)} anos)</span>`) : '')}
    ${pj ? info('Representante', [p.repPjNome, p.repPjCargo && `(${p.repPjCargo})`, p.repPjCpf && 'CPF ' + p.repPjCpf].filter(Boolean).map(esc).join(' ')) : info('Nacionalidade', esc(p.nacionalidade)) + info('Naturalidade', esc(p.naturalidade)) + info('Estado civil', esc(p.estadoCivil)) + info('Sexo', esc(p.sexo)) + info('Profissão', esc(p.profissao)) + info('Filiação', [p.mae && 'Mãe: ' + esc(p.mae), p.pai && 'Pai: ' + esc(p.pai)].filter(Boolean).join('<br>'))}
    ${info('Telefones', tel)}${info('E-mail', p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : '')}${info('Site', p.site ? `<a href="${esc(/^https?:/.test(p.site) ? p.site : 'https://' + p.site)}" target="_blank" rel="noopener">${esc(p.site)}</a>` : '')}
    ${info('Pasta', p.pasta ? '<b>' + esc(p.pasta) + '</b>' : '')}${info('Cliente desde', p.dataContratacao ? fmtD(p.dataContratacao) : '')}${info('Como chegou até nós', esc(p.origem))}
    ${p.menor ? info('Representação legal', repsP.length ? repsP.map(r => { const rp = byId('pessoas', r.pessoaId);
        return `${linkP(r.pessoaId)} <span class="muted small">(${esc(r.relacao || '')})</span>${rp.telefone ? ' · ' + esc(rp.telefone) + ' ' + wa(rp.telefone) : ''}${rp.doc ? ' · CPF ' + esc(rp.doc) : ''}`; }).join('<br>') : '<span style="color:var(--bad)">representante não informado — clique em “Editar dados”</span>', true) : ''}
    ${repDe.length ? info('Representante legal de', repDe.map(x => `${linkP(x.id)} <span class="muted small">(${esc((x.representantes.find(r => r.pessoaId === id) || {}).relacao || '')}${x.nascimento ? ', ' + idade(x.nascimento) + ' anos' : ''})</span>${x.pasta ? ` <span class="tag warn">pasta ${esc(x.pasta)}</span>` : ''}`).join('<br>'), true) : ''}
    ${(p.contas || []).length ? info('🏦 Dados bancários', contasVerHtml(p), true) : ''}${p.docsUrl ? info('📁 Documentos', `<a href="${esc(p.docsUrl)}" target="_blank" rel="noopener">abrir pasta no Google Drive ↗</a>`) : ''}${camposVerHtml('pessoa', p.extra)}${info('Indicado por', esc(p.indicacao))}${info('Origem', lead ? linkLead(lead.id) : '')}${info('Endereço', esc(enderecoTxt(p) || p.endereco), true)}${info('Observações', nl2br(p.obs), true)}
    ${!p.doc && !tel && !p.email && !p.endereco ? '<div class="muted small">Dados cadastrais incompletos — clique em “Editar dados”.</div>' : ''}
  </div></div>
  <div class="cols">
    <div class="card"><h2>💬 Histórico de conversas <span class="tag grey">${convs.length}</span><span class="sp"></span><button class="mini" data-act="newConv" data-pessoa="${id}">+ registrar</button></h2>
      ${convs.map(c => convItem(c, {noPessoa:true})).join('') || '<div class="empty">Nenhuma conversa registrada com esta pessoa.</div>'}</div>
    <div class="stack">
      <div class="card"><h2>📁 Processos <span class="tag grey">${procs.length}</span><span class="sp"></span><button class="mini" data-act="newProc" data-pessoa="${id}">+ novo</button></h2>
        ${procs.map(pr => `<div class="li"><div class="grow">${procCode(pr) && clientesDoProc(pr).includes(id) ? `<span class="tag warn"${pr.clienteId !== id ? ` title="Pasta de ${esc(pessoaNome(pr.clienteId))} (cliente principal)"` : ''}>${esc(procCode(pr))}</span> ` : ''}<b><a href="#/processo/${pr.id}">${esc(pr.titulo || 's/ título')}</a></b> <span class="tag ${INATIVOS.includes(pr.status) ? 'grey' : 'ok'}">${esc(pr.status || '')}</span>
          ${pr.clienteId === id && contratoResumo(pr) ? `<div class="sub">💰 ${esc(contratoResumo(pr))}</div>` : ''}<div class="sub">${esc(pr.numero || 's/ nº')}${(() => { const pp = papelNoProcesso(pr, id), cn = esc(pessoaNome(pr.clienteId));
            if(pp === 'cliente') return nomesContrarios(pr).length ? ' · x ' + esc(nomesContrarios(pr).join(', ')) : '';
            if(pp === 'cocliente') return ' · <b>cliente</b> (com ' + cn + ')' + (nomesContrarios(pr).length ? ' · x ' + esc(nomesContrarios(pr).join(', ')) : '');
            const xr = (pr.partes || []).find(y => y.pessoaId === id), de = xr && xr.polo === 'representante' && xr.representaId ? ' de ' + esc(pessoaNome(xr.representaId)) : '';
            if(pp === 'testemunha'){ const tt = (pr.testemunhas || []).find(y => y.pessoaId === id); return ` · <b>testemunha</b>${tt?.arroladaPor ? ' (arrolada por: ' + esc(tt.arroladaPor.toLowerCase()) + ')' : ''} — cliente: ${cn}`; }
            return ' · <b>' + ({contraria:'parte contrária', litisconsorte:'litisconsorte do cliente'}[pp] || esc((POLO_LBL[pp] || 'participante').toLowerCase())) + de + '</b> (cliente: ' + cn + ')'; })()}${pr.dataInicio && pr.clienteId === id ? ' · desde ' + fmtD(pr.dataInicio) : ''}</div></div></div>`).join('') || '<div class="empty">Nenhum processo.</div>'}</div>
      <div class="card"><h2>🧰 Serviços <span class="tag grey">${servs.length}</span><span class="sp"></span><button class="mini" data-act="servNovo" data-pessoa="${id}">+ novo</button></h2>
        ${servs.map(sv => `<div class="li"><div class="grow"><span class="tag warn">${esc(procCode(sv))}</span> <b><a href="#/processo/${sv.id}">${esc(sv.titulo || sv.tipoServico)}</a></b> <span class="tag ${SERV_FIM.includes(sv.statusServ) ? 'grey' : 'ok'}">${esc(sv.statusServ || '')}</span>${sv.situacaoServ ? `<div class="sub">⏳ ${esc(sv.situacaoServ)}</div>` : ''}</div></div>`).join('') || '<div class="empty">Nenhum serviço.</div>'}</div>
      <div class="card"><h2>📅 Prazos e compromissos pendentes<span class="sp"></span><button class="mini" data-act="newPrazo" data-pessoa="${id}">+ novo</button>${prz.some(ehAud) ? cmpMenu(`data-ids="${prz.filter(ehAud).map(x => x.id).join(',')}"`, '🖨️ audiências') : ''}</h2>
        ${prz.map(x => prazoItem(x, {noPessoa:true})).join('') || '<div class="empty">Nenhum prazo ou compromisso pendente.</div>'}</div>
    </div>
  </div>
  <div class="card"><h2>💰 Financeiro<span class="sp"></span><button class="mini" data-act="newAcordo" data-pessoa="${id}">+ recebimento (acordo, alvará, penhora…)</button> <button class="mini" data-act="newFin" data-pessoa="${id}">+ lançamento</button></h2>
    ${fin.length ? finResumo(fin) : ''}
    ${acs.length ? `<h2 style="margin-top:6px">⬆ Recebimentos com valor do cliente</h2>${acs.map(acordoItem).join('')}` : ''}
    ${avulsos.length || !acs.length ? `<h2 style="margin-top:14px">Lançamentos avulsos</h2>${finTable(avulsos, {noPessoa:true})}` : ''}
  </div>${tsQuadroPessoa(id)}`;
};

VIEWS.processos = () => {
  listFn = () => {
    const f = F.proc, t = today();
    const jIds = f.status === 'julg' ? new Set(julgLista().map(x => x.proc.id)) : null;
    const l = db.processos.filter(p => !p.servico && (f.status === 'todos' || (f.status === 'ativos' ? !INATIVOS.includes(p.status) : f.status === 'julg' ? jIds.has(p.id) : f.status === 'distrib' ? aDistribuir(p) : p.status === f.status)) && (!f.area || p.area === f.area) && (!f.tag || (p.tags || []).includes(f.tag)) && (!f.fase || p.fase === f.fase) && recFiltro(p, f.rec)
      && has(f.q, procCode(p), pastaCurta(byId('pessoas', p.clienteId)?.pasta) + '.' + p.seq, p.numero, digits(p.numero), p.titulo, pessoaNome(p.clienteId), nomesPartes(p), p.vara, p.comarca, p.tribunal, p.sistema, p.outrasPartes, p.resumo, p.situacaoProc, recTxt(recAtual(p)), tagsDe(p).map(t => t.nome).join(' ')));
    const pasta = p => byId('pessoas', p.clienteId)?.pasta, sq = (a, b) => (parseInt(a.seq, 10) || 0) - (parseInt(b.seq, 10) || 0);
    if(!cvOrdenar('processos', l)) l.sort(f.ord === 'semMov' ? (a, b) => (ultAndamento(a) || a.dataDistribuicao || a.dataInicio || '0').localeCompare(ultAndamento(b) || b.dataDistribuicao || b.dataInicio || '0') : f.ord === 'cliente' ? (a, b) => pessoaNome(a.clienteId).localeCompare(pessoaNome(b.clienteId), 'pt-BR') || sq(a, b) : (a, b) => cmpPasta(pasta(a), pasta(b)) || pessoaNome(a.clienteId).localeCompare(pessoaNome(b.clienteId), 'pt-BR') || sq(a, b));
    document.getElementById('list').innerHTML = l.length ? cvTabela('processos', l) : '<div class="card empty">Nenhum processo encontrado.</div>';
  };
  const nImp = db.importar.filter(i => i.status === 'pendente').length;
  return `<h1>📁 Processos<span class="sp"></span><button class="btn" data-act="print">🖨️ Imprimir</button><a class="btn" href="#/importar">📥 Importar da OAB${nImp ? ` (${nImp})` : ''}</a><button class="btn primary" data-act="newProc">+ Novo processo</button></h1>
  <div class="toolbar"><input type="search" data-f="proc.q" value="${esc(F.proc.q)}" placeholder="Pasta (ex.: 152.2), número, ação, cliente, parte contrária…">
    <select data-f="proc.status">${opts([{v:'ativos', t:'Em andamento'}, {v:'todos', t:'Todos'}, {v:'julg', t:'⚖️ Aguardando julgamento'}, {v:'distrib', t:'📤 A distribuir'}, ...OPT.statusProc.map(s => ({v:s, t:s}))], F.proc.status)}</select>
    <select data-f="proc.area"><option value="">Todas as áreas</option>${opts(OPT.area, F.proc.area)}</select>
    <select data-f="proc.fase"><option value="">Todas as fases</option>${opts(OPT.faseProc, F.proc.fase || '')}</select>
    <select data-f="proc.rec" title="Recurso em curso">${opts(recFiltroOpts(), F.proc.rec || '')}</select>
    <select data-f="proc.tag"><option value="">Todas as tags</option>${opts(tagsProc().map(t => ({v:t.id, t:t.nome})), F.proc.tag || '')}</select>
    <select data-f="proc.ord">${opts([{v:'pasta', t:'Ordem: pasta'}, {v:'cliente', t:'Ordem: cliente'}, {v:'semMov', t:'Ordem: há mais tempo sem andamento'}], F.proc.ord)}</select></div>
  <div class="toolbar loteBar"><button class="btn" data-act="cvConfig" data-tab="processos" title="Escolher e ordenar as colunas da lista">👁️ Exibição</button><button class="btn" data-act="xSelTodos" data-col="processos">☑ Selecionar todos</button><button class="btn" data-act="xRelTodos" data-col="processos" data-f="pdf" title="Relatório da lista filtrada">📄 Relatório PDF</button><button class="btn" data-act="xRelTodos" data-col="processos" data-f="xls" title="Planilha da lista filtrada">📊 Excel</button><button class="btn" data-act="xRelTodos" data-col="processos" data-f="doc" title="Arquivo do Word da lista filtrada">📝 Word</button><button class="btn" data-act="andPeriodo" title="Andamentos de todos os processos num período">📄 Andamentos do período</button><span class="sp" style="flex:1"></span>${LEGENDA_STATUS}</div><div id="list"></div>`;
};

VIEWS.processo = id => {
  const p = byId('processos', id); if(!p) return notFound();
  if(p.servico) return servicoFicha(p);
  const convs = db.conversas.filter(c => c.processoId === id).sort(byDateDesc('dataHora'));
  const ands = db.andamentos.filter(a => a.processoId === id).sort(byAndDesc);
  const prz = db.prazos.filter(x => x.processoId === id).sort((a, b) => (a.concluido - b.concluido) || (a.concluido ? b.data.localeCompare(a.data) : a.data.localeCompare(b.data)));
  const fin = db.financeiro.filter(l => l.processoId === id).sort(byDateAsc('vencimento')), avulsos = fin.filter(l => !l.acordoId);
  const acs = db.acordos.filter(a => a.processoId === id).sort(byDateDesc('data'));
  const tab = tabs.proc === 'hon' ? 'fin' : tabs.proc;
  const code = procCode(p);
  const T = (k, l, n) => `<button data-act="tab" data-g="proc" data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}${n != null ? ` (${n})` : ''}</button>`;
  let body = '';
  if(tab === 'conv') body = `<div class="toolbar"><button class="btn primary" data-act="newConv" data-pessoa="${p.clienteId}" data-proc="${id}">💬 Registrar conversa</button></div>` + (convs.map(c => convItem(c, {noProc:true})).join('') || '<div class="empty">Nenhuma conversa vinculada a este processo.</div>');
  if(tab === 'and') body = `<div class="toolbar"><button class="btn primary" data-act="newAnd" data-proc="${id}">📄 Novo andamento</button>${digits(p.numero).length === 20 ? `<button class="btn" data-act="navHist" data-id="${id}" title="Copia as instruções para o Claude no Chrome trazer todas as movimentações deste processo do site do tribunal">🌐 Histórico completo pelo navegador</button>` : ''}</div>` + (ands.map(andItem).join('') || '<div class="empty">Nenhum andamento registrado.</div>');
  if(tab === 'prz') body = `<div class="toolbar"><button class="btn primary" data-act="newPrazo" data-proc="${id}" data-pessoa="${p.clienteId}">📅 Novo compromisso</button></div>` + (przSecoesHtml(prz, {noProc:true, obs:true}, 'procPrz') || '<div class="empty">Nenhum prazo ou compromisso.</div>');
  if(tab === 'fin') body = contratoCard(p) + `<div class="toolbar"><button class="btn primary" data-act="newAcordo" data-pessoa="${p.clienteId}" data-proc="${id}">⬆ + Recebimento (acordo, alvará, penhora…)</button><button class="btn" data-act="newFin" data-pessoa="${p.clienteId}" data-proc="${id}">💰 Novo lançamento</button></div>`
    + (fin.length ? finResumo(fin) : '') + (acs.length ? '<div class="card"><h2>⬆ Recebimentos com valor do cliente</h2>' + acs.map(acordoItem).join('') + '</div>' : '') + (avulsos.length || !acs.length ? finTable(avulsos, {noPessoa:true, noProc:true}) : '');
  if(tab === 'test') body = abaTestemunhas(p);
  if(tab === 'horas') body = tsAbaProcesso(p);
  if(tab === 'tudo'){
    const fam = procFamilia(p), comVinc = fam.length > 1 && tabs.procVinc !== false;
    const doProc = (pr, eu) => { const rot = eu ? '' : `<div class="tl-vinc">🔗 ${esc(rotuloVinculo(pr))} · <a href="#/processo/${pr.id}">${esc(procLabel(pr))}</a></div>`;
      return [...db.conversas.filter(c => c.processoId === pr.id).map(c => ({d:c.dataHora, h:rot + convItem(c, {noProc:true})})), ...db.andamentos.filter(a => a.processoId === pr.id).map(a => ({d:a.data, h:rot + andItem(a)}))]; };
    const all = (comVinc ? fam : [p]).flatMap(pr => doProc(pr, pr.id === id)).sort((a, b) => String(b.d).localeCompare(String(a.d)));
    body = (fam.length > 1 ? `<div class="toolbar"><label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-act="procVinc" ${comVinc ? 'checked' : ''}> incluir os processos vinculados (${fam.length - 1}): ${fam.filter(x => x.id !== id).map(x => esc(rotuloVinculo(x)) + ' ' + esc(procCode(x) || x.numero || '')).join(', ')}</label></div>` : '')
      + (all.map(x => x.h).join('') || '<div class="empty">Nada registrado ainda.</div>'); }
  const lim = ultimaLiminar(p), corLim = {'Deferida':'ok', 'Deferida parcialmente':'warn', 'Indeferida':'bad'}[lim?.resultado] || 'grey';
  return `<h1>${code ? `<span class="tag warn">📂 ${esc(code)}</span> ` : ''}${esc(p.titulo || 'Processo')} <button class="tag stTag ${STATUS_COR(p.status)}" data-act="procRapido" data-id="${id}" title="Alteração rápida">${esc(p.status || '')} ✎</button>${p.tipoProc && p.tipoProc !== 'Judicial' ? ` <span class="tag">${esc(p.tipoProc)}</span>` : ''}<span class="sp"></span>
    <button class="btn" data-act="wfManual" data-col="processos" data-id="${id}" title="Executar um workflow neste processo">⚙️</button><button class="btn" data-act="tsIniciarAqui" data-proc="${id}" title="Cronômetro de horas para este processo">⏱️</button><button class="btn" data-act="digAbrir" data-proc="${id}" title="Digitalizar documento para a pasta deste processo no Drive">📷</button><button class="btn" data-act="print">🖨️ Imprimir</button><button class="btn" data-act="editProc" data-id="${id}">Editar dados</button></h1>${monBannerProc(id)}
  ${tagsDe(p).length || p.area || p.fase || p.situacaoProc || lim || recAtual(p) ? `<div class="procChips">${areaTag(p.area)}${p.fase ? ` <span class="tag">📍 ${esc(p.fase)}</span>` : ''}${recAtual(p) ? ' ' + recChip(p) : ''}${p.situacaoProc ? ` <span class="tag warn">⏳ ${esc(p.situacaoProc)}</span>` : ''}${lim ? ` <span class="tag ${corLim}">Liminar: ${esc(lim.resultado || 'sem resultado')}</span>` : ''} ${tagsHtml(p)}</div>` : ''}
  ${p.resumo ? `<div class="card procResumo">📝 ${nl2br(p.resumo)}</div>` : ''}
  <div class="card"><div class="info">
    ${info('Número', `<b>${esc(p.numero || 's/ nº')}</b>${p.numero ? ` <button class="mini" data-act="copy" data-txt="${esc(p.numero)}">copiar</button> <button class="mini" data-act="avisarProc" data-id="${id}" title="Enviar ao cliente os dados do processo e o link de consulta">🟢 enviar ao cliente</button>${p.clienteAvisadoProc === digits(p.numero) ? ' <span class="tag ok">cliente avisado</span>' : ''}` : ''}`)}
    ${(() => { const pp = byId('processos', p.principalId); return pp ? info('🔗 Vinculado a', `<a href="#/processo/${pp.id}">${esc(procLabel(pp))}</a> <span class="tag">${esc(p.tipoVinculo || 'vinculado')}</span>`) : ''; })()}
    ${(() => { const vs = procVinculados(id); return info('🔗 Processos vinculados', (vs.map(v => `<div><a href="#/processo/${v.id}">${esc(procLabel(v))}</a> <span class="tag">${esc(v.tipoVinculo || 'vinculado')}</span> <span class="tag ${INATIVOS.includes(v.status) ? 'grey' : 'ok'}">${esc(v.status || '')}</span></div>`).join('')) + `<a href="#" class="small" data-act="newProcVinc" data-id="${id}">+ novo processo vinculado</a>`, true); })()}
    ${info('Pasta', code ? `<b>${esc(code)}</b> <span class="muted small">(pasta ${esc(code.split('.')[0])}, ${esc(p.seq)}º processo)</span>` : '')}${info('Início da atuação', p.dataInicio ? fmtD(p.dataInicio) : '')}
    ${info(coClientes(p).length ? 'Clientes' : 'Cliente', linkP(p.clienteId) + (p.posicao ? ` <span class="muted small">(${esc(p.posicao)})</span>` : '') + repSub(p.clienteId) + coClientes(p).map(x => '<br>' + linkP(x.pessoaId) + repSub(x.pessoaId)).join(''))}
    ${(() => { const pc = poloCliente(p), lista = polo => { const arr = [];
        if(pc === polo) arr.push(linkP(p.clienteId) + ' <span class="tag">cliente</span>' + repProcSub(p, p.clienteId));
        (p.partes || []).filter(x => x.polo === polo).forEach(x => arr.push(linkP(x.pessoaId) + (x.cliente ? ' <span class="tag">cliente</span>' : pc && pc === polo ? ' <span class="tag grey">litisconsorte</span>' : '') + repProcSub(p, x.pessoaId)));
        return arr.join('<br>'); };
      const outros = (p.partes || []).filter(x => x.polo !== 'ativo' && x.polo !== 'passivo')
        .map(x => `${linkP(x.pessoaId)} <span class="tag grey">${esc(POLO_LBL[x.polo] || 'participante')}${x.polo === 'representante' && x.representaId ? ' de ' + esc(pessoaNome(x.representaId)) : ''}</span>`).join('<br>');
      const np = nomesPolos(p);
      return info(`Polo ativo (${pluralPolo(np.ativo)})`, lista('ativo')) + info(`Polo passivo (${pluralPolo(np.passivo)})`, lista('passivo')) + info('Outros participantes', outros); })()}
    ${info('Advogado contrário', esc(p.advContrario))}${info('Observações sobre as partes', esc(p.outrasPartes))}
    ${info('Área', areaTag(p.area))}${info('Tribunal / órgão', esc(p.tribunal))}${info('Sistema', p.sistema ? `<b>${esc(p.sistema)}</b>` : '')}${info('Rito', esc(p.rito))}${info('Fase', esc(p.fase))}${info('Situação', esc(p.situacaoProc))}${info('Vara / Órgão', esc(p.vara))}${info('Comarca', esc(p.comarca))}
    ${info('Distribuição', p.dataDistribuicao ? fmtD(p.dataDistribuicao) : '')}${info('Valor da causa', p.valorCausa ? money(p.valorCausa) : '')}
    ${info('Honorários contratados', contratoResumo(p) ? esc(contratoResumo(p)) + ` <a href="#" class="small" data-act="tab" data-g="proc" data-tab="fin">detalhes</a>` : `<a href="#" data-act="editContrato" data-id="${id}">+ informar</a>`, true)}
    ${info('Consulta', p.link ? `<a href="${esc(p.link)}" target="_blank" rel="noopener">abrir no tribunal ↗</a>` : '')}${info('Observações', nl2br(p.obs), true)}
    ${camposVerHtml('processo', p.extra)}
  </div>
  ${(p.marcos || []).length ? `<details class="procDet" open><summary>📌 Marcos do processo (${p.marcos.length})</summary>${marcosVerHtml(p)}</details>` : ''}
  ${!p.tipoProc || p.tipoProc !== 'Extrajudicial' || (p.recursos || []).length ? recursosVerHtml(p) : ''}
  ${[['estrategia', '🎯 Estratégia'], ['fatos', '📖 Fatos'], ['pretensoes', '🙋 Pretensões do cliente'], ['fundamentacao', '⚖️ Fundamentação jurídica']].filter(([k]) => p[k]).map(([k, l]) => `<details class="procDet"><summary>${l}</summary><div class="procTxt">${nl2br(p[k])}</div></details>`).join('')}
  </div>
  <div class="card"><div class="tabs">${T('conv', '💬 Conversas com o cliente', convs.length)}${T('and', '📄 Andamentos', ands.length)}${T('prz', '📅 Prazos e compromissos', prz.filter(x => !x.concluido).length)}${T('fin', '💰 Financeiro', avulsos.length + acs.length)}${T('test', '🧑‍⚖️ Testemunhas', (p.testemunhas || []).length)}${T('horas', '⏱️ Horas' + ((m => m ? ' (' + fmtMin(m) + ')' : '')(sum(db.horas.filter(h => h.processoId === id).map(h => h.min)))), null)}${T('tudo', '🕑 Linha do tempo')}</div>${body}</div>`;
};

/* ----- ordem dos cartões em cada coluna do funil (temporária ou fixada com 📌) ----- */
const ORDENS_LEAD = [
  {v:'prox', t:'↕ Próximo contato'},
  {v:'cadDesc', t:'↕ 1º contato: recentes'},
  {v:'cadAsc', t:'↕ 1º contato: antigos'},
  {v:'fech', t:'↕ Fechamento'},
  {v:'nome', t:'↕ Nome A–Z'},
  {v:'valor', t:'↕ Honorários'}];
const leadOrdemTemp = {};
VINCULOS.renomear.push((k, de, para) => { const o = db.meta.leadOrdem; if(k !== 'statusLead' || !o || !(de in o)) return 0; if(!(para in o)) o[para] = o[de]; delete o[de]; return 1; });
const leadOrdemPadrao = c => ['Fechado', 'Perdido'].includes(c) ? 'fech' : 'prox';
const leadOrdem = c => leadOrdemTemp[c] || db.meta.leadOrdem?.[c] || leadOrdemPadrao(c);
function ordenarLeads(arr, ord){
  const cad = x => (x.primeiroContato || x.criadoEm || '').slice(0, 16), vazioFim = (a, b, k, desc) => { const x = a[k] || '', y = b[k] || ''; if(!x && !y) return 0; if(!x) return 1; if(!y) return -1; return desc ? y.localeCompare(x) : x.localeCompare(y); };
  const f = {prox:(a, b) => vazioFim(a, b, 'proximoContato') || cad(b).localeCompare(cad(a)), cadDesc:(a, b) => cad(b).localeCompare(cad(a)), cadAsc:(a, b) => cad(a).localeCompare(cad(b)),
    fech:(a, b) => vazioFim(a, b, 'fechadoEm', true) || cad(b).localeCompare(cad(a)), nome:(a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'),
    valor:(a, b) => (Number(b.valorEstimado) || 0) - (Number(a.valorEstimado) || 0)}[ord] || (() => 0);
  return arr.slice().sort(f);
}
// cada coluna mostra até 4 cartões e um pedaço do seguinte (indica que há mais: rolagem dentro da coluna) e nunca passa da altura da tela,
// para o funil inteiro — e a barra de rolagem horizontal, embaixo — caber na tela (pedido do usuário). Lê tudo antes de escrever.
function ajustarColunasLeads(){
  const ks = [...document.querySelectorAll('#view .kcards')]; if(!ks.length) return;
  ks.forEach(k => { k.style.maxHeight = 'none'; });
  const rol = document.scrollingElement.scrollTop || document.body.scrollTop || 0, topo = Math.min(...ks.map(k => k.getBoundingClientRect().top)) + rol;
  const limite = Math.max(240, Math.round(innerHeight - topo - 46));   // 46 = borda da coluna + barra de rolagem horizontal
  const alturas = ks.map(k => { const cs = k.querySelectorAll('.kcard'); if(cs.length <= 4) return Math.min(k.scrollHeight, limite);
    const q = cs[4], t = q.getBoundingClientRect().top - k.getBoundingClientRect().top; return Math.min(Math.round(t + Math.min(38, q.offsetHeight * 0.4)), limite); });
  ks.forEach((k, n) => { k.style.maxHeight = k.scrollHeight > alturas[n] + 1 ? alturas[n] + 'px' : 'none'; });   // o redimensionar da janela refaz (acoes.js)
}
VIEWS.leads = () => {
  const cols = OPT.statusLead, t = today();
  const l = db.leads.filter(x => has(F.lead.q, x.nome, x.telefone, x.descricao, x.area, x.origem));
  const fechados = db.leads.filter(x => x.status === 'Fechado').length, perdidos = db.leads.filter(x => x.status === 'Perdido').length;
  const taxa = fechados + perdidos ? Math.round(fechados / (fechados + perdidos) * 100) : null;
  const orig = {}; db.leads.forEach(x => { const o = x.origem || 'Não informada'; orig[o] = orig[o] || {t:0, f:0}; orig[o].t++; if(x.status === 'Fechado') orig[o].f++; });
  const lpc = typeof lpCfg === 'function' ? lpCfg() : {}, lpe = lpc.id && typeof lpEst === 'function' ? lpEst() : {};
  return `<h1>🎯 Leads (funil de clientes)<span class="sp"></span><button class="btn primary" data-act="newLead">+ Novo lead</button><button class="btn" data-act="leadPlan" title="Planilha do Google compartilhada com o marketing: leads novos entram sozinhos e a planilha é atualizada pelo sistema">📊 Planilha${lpe.erro ? ' ⚠️' : ''}</button></h1>
  <div class="toolbar"><input type="search" id="leadQ" value="${esc(F.lead.q)}" placeholder="Filtrar leads…">
    <span class="muted small">Arraste os cartões entre as colunas para mudar a etapa.${taxa != null ? ` · Taxa de conversão: <b>${taxa}%</b>` : ''}${lpc.id ? ` · 📊 planilha: ${lpe.erro ? `<span style="color:var(--bad)">⚠️ ${esc(lpe.erro)}</span>` : lpe.ult ? 'buscada às ' + new Date(lpe.ult).toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'}) : 'aguardando a 1ª busca'}` : ''}</span></div>
  <div class="kanban" style="grid-template-columns:repeat(${cols.length},minmax(200px,1fr))">${cols.map(c => { const ord = leadOrdem(c), fixa = db.meta.leadOrdem?.[c], it = ordenarLeads(l.filter(x => x.status === c), ord);
    return `<div class="kcol" data-col="${esc(c)}"><h3 title="${esc(LEAD_DESC[c] || '')}"><span>${esc(c)}${LEAD_DESC[c] ? ' <span class="kInfo" aria-hidden="true">ⓘ</span>' : ''}</span> <span class="tag grey">${it.length}</span></h3>
      <div class="kOrdem"><select class="kOrd" data-col="${esc(c)}" title="Ordem dos cartões">${ORDENS_LEAD.map(o => `<option value="${o.v}" ${o.v === ord ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select><button class="mini kPin ${fixa === ord ? 'on' : ''}" data-act="leadFixarOrdem" data-col="${esc(c)}" title="${fixa === ord ? 'Ordem fixada: abre sempre assim. Clique para desfazer.' : 'Fixar esta ordem: abrir sempre assim'}">📌</button></div>
      <div class="kcards">
      ${it.map(x => `<div class="kcard" draggable="true" data-lead="${x.id}" data-href="#/lead/${x.id}"><b>${esc(x.nome)}</b>
        ${x.assunto ? `<div class="small">${esc(x.assunto)}</div>` : ''}<div class="muted">${esc([x.assuntoCat, x.area, x.origem].filter(Boolean).join(' · '))}</div>
        ${x.valorEstimado ? `<div>${money(x.valorEstimado)}</div>` : ''}
        ${x.proximoContato && !['Fechado','Perdido'].includes(x.status) ? `<div style="color:${x.proximoContato < t ? 'var(--bad)' : x.proximoContato === t ? 'var(--warn)' : 'var(--muted)'}">${x.contatoTipo === 'ver' ? '👀 ver se respondeu' : '📞'} ${fmtD(x.proximoContato)} (${rel(x.proximoContato)})</div>` : ''}
        ${x.status === 'Reunião agendada' && x.reuniaoData ? `<div style="color:${x.reuniaoData < t ? 'var(--bad)' : 'var(--muted)'}">🤝 reunião ${fmtD(x.reuniaoData)}${x.reuniaoHora ? ' às ' + esc(x.reuniaoHora) : ''} (${rel(x.reuniaoData)})</div>` : ''}
        ${['Fechado','Perdido'].includes(x.status) && (x.fechadoEm || x.motivoPerda) ? `<div class="muted small">${x.status === 'Fechado' ? '✔' : '✖'} ${x.fechadoEm ? fmtD(x.fechadoEm) : ''}${x.status === 'Perdido' && x.motivoPerda ? (x.fechadoEm ? ' · ' : '') + esc(x.motivoPerda) : ''}</div>` : ''}
        ${x.status === 'Aguardando cliente' && x.docsPedidos ? `<div class="small muted">⏳ aguarda: ${esc(x.docsPedidos)}</div>` : ''}${x.semResposta && !['Fechado','Perdido'].includes(x.status) ? `<div class="small" style="color:var(--bad)">🔁 ${x.semResposta}ª tentativa sem resposta</div>` : ''}
        ${x.pessoaId && byId('pessoas', x.pessoaId) ? '<div class="muted small">👤 cliente cadastrado</div>' : ''}
        <div class="kact">${c !== cols[0] ? `<button class="mini" data-act="leadMove" data-id="${x.id}" data-dir="-1" title="Etapa anterior">◀</button>` : ''}${c !== cols[cols.length - 1] ? `<button class="mini" data-act="leadMove" data-id="${x.id}" data-dir="1" title="Próxima etapa">▶</button>` : ''}</div>
      </div>`).join('')}</div></div>`; }).join('')}</div>
  ${Object.keys(orig).length ? `<div class="card" style="margin-top:16px"><h2>De onde vêm os leads</h2><div class="tablewrap"><table><thead><tr><th>Origem</th><th>Leads</th><th>Fechados</th><th>Conversão</th></tr></thead><tbody>
    ${Object.entries(orig).sort((a, b) => b[1].t - a[1].t).map(([o, v]) => `<tr><td>${esc(o)}</td><td>${v.t}</td><td>${v.f}</td><td>${Math.round(v.f / v.t * 100)}%</td></tr>`).join('')}</tbody></table></div></div>` : ''}`;
};

VIEWS.lead = id => {
  const l = byId('leads', id); if(!l) return notFound();
  const convs = db.conversas.filter(c => c.leadId === id).sort(byDateDesc('dataHora'));
  return `<h1>🎯 ${esc(l.nome)} <span class="tag ${l.status === 'Fechado' ? 'ok' : l.status === 'Perdido' ? 'bad' : ''}">${esc(l.status)}</span><span class="sp"></span>
    <button class="btn primary" data-act="newConv" data-lead="${id}">💬 Registrar contato</button>
    ${l.pessoaId && byId('pessoas', l.pessoaId) ? `<a class="btn" href="#/pessoa/${l.pessoaId}">Ver ficha do cliente</a>` : `${l.status === 'Fechado' ? `<button class="btn" data-act="cadEnviar" data-lead-id="${id}" style="border-color:#25d366;color:#128c3e" title="O cliente preenche os dados pelo link e você revisa">📨 Enviar link de cadastro</button>` : ''}<button class="btn ok" data-act="convertLead" data-id="${id}">✔ Converter em cliente</button>`}
    <button class="btn" data-act="editLead" data-id="${id}">Editar</button></h1>
  <div class="card"><div class="info">
    ${info('Telefone', l.telefone ? esc(l.telefone) + ' ' + wa(l.telefone) : '')}${info('E-mail', esc(l.email))}${info('Cidade', esc(l.cidade))}${info('Assunto', esc(l.assuntoCat))}${info('Observações', esc(l.assunto))}${info('Origem', esc(l.origem))}${info('Indicado por', esc(l.indicadoPor))}
    ${info('Área', esc(l.area))}${info('Próximo contato', l.proximoContato ? fmtD(l.proximoContato) + ' (' + rel(l.proximoContato) + ')' + (l.prazoId && byId('prazos', l.prazoId) && !byId('prazos', l.prazoId).concluido ? ' <span class="tag">📅 na agenda</span>' + leadGcalTag(byId('prazos', l.prazoId)) : '') + (l.telefone && l.msgContato && !['Fechado','Perdido'].includes(l.status) ? ` <a class="mini" href="${esc(waLink(l.telefone, l.msgContato))}" target="_blank" rel="noopener">🟢 enviar mensagem</a>` : '') : '')}
    ${info(l.status === 'Perdido' ? 'Encerrado em' : 'Fechado em', ['Fechado','Perdido'].includes(l.status) && l.fechadoEm ? fmtD(l.fechadoEm) : '')}${info('Cliente', l.pessoaId && byId('pessoas', l.pessoaId) ? linkP(l.pessoaId) : '')}${info('Mensagem do próximo contato', l.msgContato && !['Fechado','Perdido'].includes(l.status) ? nl2br(l.msgContato) : '', true)}
    ${info('Honorários estimados', l.valorEstimado ? money(l.valorEstimado) : '')}${info('Contato inicial', l.primeiroContato ? fmtD(l.primeiroContato.slice(0, 10)) + (l.primeiroContato.length > 10 ? ' às ' + l.primeiroContato.slice(11, 16) : '') : '')}${info('Cadastrado em', l.criadoEm ? fmtD(l.criadoEm.slice(0, 10)) : '')}
    ${info('Etapa', esc(l.status) + (LEAD_DESC[l.status] ? `<div class="small muted">${esc(LEAD_DESC[l.status])}</div>` : ''), true)}
    ${info('Reunião', l.status === 'Reunião agendada' && l.reuniaoData ? fmtD(l.reuniaoData) + (l.reuniaoHora ? ' às ' + esc(l.reuniaoHora) : '') + (l.reuniaoLocal ? ' · ' + esc(l.reuniaoLocal) : '') + ' (' + rel(l.reuniaoData) + ')' : '')}
    ${info('Aguardando do lead', l.status === 'Aguardando cliente' ? esc(l.docsPedidos) : '')}${info('Na planilha', l.planId ? '📊 sim' + (l.planOrigem === 'planilha' ? ' (veio da planilha)' : '') : '')}${info('Tentativas sem resposta', l.semResposta && !['Fechado','Perdido'].includes(l.status) ? '🔁 ' + l.semResposta : '')}
    ${info('Motivo da perda', esc(l.motivoPerda))}${info('O que o lead contou', nl2br(l.descricao), true)}${info('Minha orientação', nl2br(l.orientacao), true)}${camposVerHtml('lead', l.extra)}
  </div></div>
  <div class="card"><h2>Histórico de contatos <span class="tag grey">${convs.length}</span></h2>
    ${convs.map(c => convItem(c, {noPessoa:true})).join('') || '<div class="empty">Nenhum contato registrado. Use “Registrar contato” para anotar ligações e conversas.</div>'}</div>`;
};

let finMes = null, finPA = 'receber';
const exitosPend = () => db.processos.flatMap(p => (p.contrato?.itens || []).filter(it => (it.tipo === 'percentual' || it.tipo === 'beneficios') && it.status !== 'apurado').map(it => ({p, it})));
// abas do Financeiro + seletor Escritório / Pessoal / Tudo
let FIN_AMB = 'esc';
const FIN_ABAS = [['', '📊 Painel'], ['receber', '⬆ A receber'], ['pagar', '⬇ A pagar'], ['repasses', '🤝 Repasses'], ['movimentacoes', '🏦 Movimentações'], ['relatorios', '📈 Relatórios'], ['cadastros', '⚙️ Cadastros']];
const finAbasHtml = on => `<div class="finAbas">${FIN_ABAS.map(([k, t]) => `<a href="#/financeiro${k ? '/' + k : ''}" class="${on === k ? 'on' : ''}">${t}</a>`).join('')}<span class="sp"></span><span class="seg">${[['esc', '🏢 Escritório'], ['pes', '🏠 Pessoal'], ...(on === 'cadastros' ? [] : [['tudo', 'Tudo']])].map(([k, t]) => `<button class="${FIN_AMB === k ? 'on' : ''}" data-act="finAmb" data-v="${k}">${t}</button>`).join('')}</span></div>`;
VIEWS.financeiro = arg => {
  if(arg === 'receber' || arg === 'pagar') return finContasView(arg === 'receber' ? 'entrada' : 'saida');
  if(arg === 'repasses') return finRepassesView();
  if(arg === 'movimentacoes') return finMovView();
  if(arg === 'relatorios') return finRelatoriosView();
  if(arg === 'cadastros') return `<h1>💰 Financeiro</h1>${finAbasHtml('cadastros')}${finCadastrosHtml()}`;
  const t = today(), mes = t.slice(0, 7), L = FIN_AMB === 'tudo' ? db.financeiro : db.financeiro.filter(l => ambDe(l) === FIN_AMB), tab = tabs.fin;
  const recM = m => sum(L.filter(l => isRec(l) && l.pagoEm && l.pagoEm.startsWith(m)).map(realV));
  const despM = m => sum(L.filter(l => isDesp(l) && l.pagoEm && l.pagoEm.startsWith(m)).map(realV));
  const sCli = saldoClientes(), res = recM(mes) - despM(mes);
  const vencRec = sum(L.filter(l => l.natureza === 'entrada' && finStatus(l) === 'vencido').map(l => l.valor));
  const pagAtr = sum(L.filter(l => l.natureza === 'saida' && finStatus(l) === 'vencido').map(l => l.valor));
  const meses = []; for(let i = 5; i >= 0; i--) meses.push(addMonths(mes + '-01', -i).slice(0, 7));
  const mx = Math.max(1, ...meses.map(recM), ...meses.map(despM));
  const nomeMes = m => new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString('pt-BR', {month:'short', year:'2-digit'});
  const bar = (v, c) => `<div title="${money(v)}" style="width:42%;height:${Math.max(2, v / mx * 110)}px;background:${c};border-radius:4px 4px 0 0"></div>`;
  const grafico = `<div class="card"><h2>Últimos 6 meses <span class="small muted" style="font-weight:400">— <span style="color:var(--ok)">■</span> honorários recebidos · <span style="color:var(--bad)">■</span> despesas do escritório (repasses a clientes não entram)</span></h2>
    <div style="display:flex;gap:10px;align-items:flex-end;height:150px">${meses.map(m => `<div style="flex:1;text-align:center;font-size:12px">
      <div style="display:flex;gap:3px;align-items:flex-end;justify-content:center;height:115px">${bar(recM(m), 'var(--ok)')}${bar(despM(m), 'var(--bad)')}</div>
      <div class="muted" style="margin-top:4px">${nomeMes(m)}</div><div class="small">${recM(m) - despM(m) ? money(recM(m) - despM(m)).replace(/,\d\d$/, '') : ''}</div></div>`).join('')}</div></div>`;
  const head = `<h1>💰 Financeiro<span class="sp"></span><button class="btn" data-act="print">🖨️ Imprimir</button>${relMenu('fin')}<button class="btn" data-act="newFin" data-nat="saida">⬇ Nova saída</button><button class="btn primary" data-act="newFin" data-nat="entrada">⬆ Nova entrada</button></h1>${finAbasHtml('')}
  ${(() => {
    const M = finMes || mes, MA = addMonths(M + '-01', -1).slice(0, 7), atual = M === mes;
    const terc = l => ['terc', 'reemb'].includes(contaDe(l)?.kind), ent = m => sum(L.filter(l => l.natureza === 'entrada' && l.pagoEm && l.pagoEm.startsWith(m) && !terc(l)).map(realV)), sai = m => sum(L.filter(l => l.natureza === 'saida' && l.pagoEm && l.pagoEm.startsWith(m) && !terc(l)).map(realV));
    const tercIn = m => sum(L.filter(l => l.natureza === 'entrada' && l.pagoEm && l.pagoEm.startsWith(m) && terc(l)).map(realV)), tercOut = m => sum(L.filter(l => l.natureza === 'saida' && l.pagoEm && l.pagoEm.startsWith(m) && terc(l)).map(realV));
    const pendM = m => L.filter(l => !l.pagoEm && (l.vencimento || '').startsWith(m) && finStatus(l) !== 'aguardando').length;
    const nmC = m => { const x = new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString('pt-BR', {month:'short'}).replace('.', ''); return x.charAt(0).toUpperCase() + x.slice(1) + '/' + m.slice(2, 4); };
    const nmL = m => { const x = new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString('pt-BR', {month:'long'}); return x.charAt(0).toUpperCase() + x.slice(1); };
    const k = v => v >= 1000 ? (v / 1000).toLocaleString('pt-BR', {maximumFractionDigits:1}) + ' mil' : v.toLocaleString('pt-BR', {maximumFractionDigits:0});
    const ms = []; for(let i = -9; i <= 2; i++) ms.push(addMonths(M + '-01', i).slice(0, 7));
    const strip = `<div class="card" style="padding:10px 12px"><div style="display:flex;gap:8px;align-items:center"><button class="mini" data-act="finMesNav" data-d="-3" title="Meses anteriores">‹</button>
      <div class="mstrip" style="flex:1">${ms.map(m => `<div class="m ${m === M ? 'on' : ''} ${m === mes ? 'atual' : ''}" data-act="finMes" data-m="${m}" title="Ver ${nmL(m)}"><b>${nmC(m)}</b><span class="up">↑ ${k(ent(m))}</span> <span class="dn">↓ ${k(sai(m))}</span><div class="pd">pend. ${pendM(m)}</div></div>`).join('')}</div>
      <button class="mini" data-act="finMesNav" data-d="3" title="Próximos meses">›</button>${M !== mes ? '<button class="mini" data-act="finMes" data-m="' + mes + '">mês atual</button>' : ''}</div></div>`;
    const hon = m => recM(m), desp = m => despM(m), pct = (a, b) => b ? Math.round((a - b) / Math.abs(b) * 100) : (a ? 100 : 0);
    const vt = (a, b, inv) => { const p = pct(a, b); if(!a && !b) return '<span class="var">—</span>'; const bom = inv ? p <= 0 : p >= 0; return `<span class="var ${bom ? 'up' : 'dn'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)}%</span>`; };
    const mx = Math.max(hon(M), hon(MA), desp(M), desp(MA), Math.abs(hon(M) - desp(M)), Math.abs(hon(MA) - desp(MA)), 1), bar = (v, c) => `<div style="height:${Math.max(3, Math.max(0, v) / mx * 110)}px;background:${c}" title="${money(v)}"></div>`;
    const pa = L.filter(l => !l.pagoEm && l.natureza === (finPA === 'pagar' ? 'saida' : 'entrada') && finStatus(l) !== 'aguardando' && (((l.vencimento || '').startsWith(M)) || (atual && l.vencimento < M + '-01'))).sort(byDateAsc('vencimento'));
    const paAtr = pa.filter(l => l.vencimento < t);
    return finPainelSaldos() + strip + `<div class="grid2 fin3">
      <div class="card" style="margin:0"><h2>${nmL(M)}${atual ? ' até o momento' : M > mes ? ' (previsão)' : ''}</h2><div class="small muted">Recebimentos e pagamentos realizados no mês</div>
        <div style="margin:12px 0;text-align:center"><div class="muted small">Saldo do mês</div><div style="font-size:26px;font-weight:700;color:${ent(M) - sai(M) >= 0 ? 'var(--ok)' : 'var(--bad)'}">${money(ent(M) - sai(M))}</div></div>
        <div class="li"><div class="grow">⬆ Entrou</div><b style="color:var(--ok)">${money(ent(M))}</b></div><div class="li"><div class="grow">⬇ Saiu</div><b style="color:var(--bad)">${money(sai(M))}</b></div>
        <div class="li"><div class="grow">Honorários (receita)</div><b>${money(hon(M))}</b></div><div class="li"><div class="grow">Despesas do escritório</div><b>${money(desp(M))}</b></div>
        <div class="small muted" style="margin-top:6px">Não conta dinheiro de terceiros: ${money(tercIn(M))} recebidos para clientes · ${money(tercOut(M))} repassados / adiantados.</div></div>
      <div class="card" style="margin:0"><h2>Comparação com ${nmL(MA).toLowerCase()}</h2>
        <div class="cmp"><div class="g"><div class="bars">${bar(hon(MA), '#9fd3b4')}${bar(hon(M), 'var(--ok)')}</div><div style="margin-top:6px">Honorários ${vt(hon(M), hon(MA))}</div></div>
          <div class="g"><div class="bars">${bar(desp(MA), '#f1b0aa')}${bar(desp(M), 'var(--bad)')}</div><div style="margin-top:6px">Despesas ${vt(desp(M), desp(MA), true)}</div></div>
          <div class="g"><div class="bars">${bar(hon(MA) - desp(MA), '#a9c4e0')}${bar(hon(M) - desp(M), 'var(--pri)')}</div><div style="margin-top:6px">Resultado ${vt(hon(M) - desp(M), hon(MA) - desp(MA))}</div></div></div>
        <div class="small muted" style="text-align:center;margin-top:6px">barra clara = ${nmL(MA).toLowerCase()} · barra escura = ${nmL(M).toLowerCase()}${atual ? ' (até hoje)' : ''}</div>
        <div class="small" style="margin-top:8px">Honorários: ${money(hon(MA))} → <b>${money(hon(M))}</b><br>Despesas: ${money(desp(MA))} → <b>${money(desp(M))}</b><br>Resultado: ${money(hon(MA) - desp(MA))} → <b>${money(hon(M) - desp(M))}</b></div></div>
      <div class="card" style="margin:0"><h2>Para acontecer<span class="sp"></span><div class="seg"><button class="${finPA !== 'pagar' ? 'on' : ''}" data-act="finPA" data-v="receber">A receber</button><button class="${finPA === 'pagar' ? 'on' : ''}" data-act="finPA" data-v="pagar">A pagar</button></div></h2>
        <div style="font-size:15px">Total ${finPA === 'pagar' ? 'a pagar' : 'a receber'} em ${nmL(M).toLowerCase()}${atual ? ' (com atrasados)' : ''}: <b>${money(sum(pa.map(l => l.valor)))}</b></div>
        ${paAtr.length ? `<div class="small" style="color:var(--bad)">em atraso: <b>${money(sum(paAtr.map(l => l.valor)))}</b></div>` : ''}
        ${pa.slice(0, 6).map(l => `<div class="li ${l.vencimento < t ? 'late' : ''}"><div class="grow"><b>${money(l.valor)}</b> · ${esc(l.descricao)}<div class="sub">${esc(pessoaNome(l.pessoaId) || 'escritório')} · ${fmtD(l.vencimento)} (${rel(l.vencimento)})</div></div><button class="mini" data-act="payFin" data-id="${l.id}">${finPA === 'pagar' ? (l.categoria === CAT_REP ? 'repassar' : 'pagar') : 'receber'}</button></div>`).join('') || '<div class="empty">Nada pendente neste mês. 👍</div>'}
        ${pa.length > 6 ? `<div class="small muted">+ ${pa.length - 6} outro(s) na lista abaixo</div>` : ''}</div></div>
      <div class="toolbar" style="margin-top:12px;gap:14px;font-size:13.5px">${sCli > 0.004 ? `<span class="tag warn" style="font-size:13px">Valores de clientes a repassar: <b>${money(sCli)}</b></span>` : ''}${vencRec ? `<span class="tag bad" style="font-size:13px">A receber vencido: <b>${money(vencRec)}</b></span>` : ''}${pagAtr ? `<span class="tag bad" style="font-size:13px">A pagar atrasado: <b>${money(pagAtr)}</b></span>` : ''}
        <span class="tag grey" style="font-size:13px">Total a receber em aberto: <b>${money(sum(L.filter(l => l.natureza === 'entrada' && !l.pagoEm).map(l => l.valor)))}</b></span><span class="tag grey" style="font-size:13px">Total a pagar em aberto: <b>${money(sum(L.filter(l => l.natureza === 'saida' && !l.pagoEm).map(l => l.valor)))}</b></span></div>` + finPainelResultado(M);
  })()}
  <div class="tabs"><button data-act="tab" data-g="fin" data-tab="lanc" class="${tab === 'lanc' ? 'on' : ''}">📋 Recebimentos e pagamentos${F.fin.mes ? ' — ' + new Date(+F.fin.mes.slice(0, 4), +F.fin.mes.slice(5) - 1, 1).toLocaleDateString('pt-BR', {month:'long', year:'numeric'}) : ''}</button>${F.fin.mes ? '<button data-act="finTodos" title="Mostrar todos os meses">✕ todos os meses</button>' : ''}<button data-act="tab" data-g="fin" data-tab="exitos" class="${tab === 'exitos' ? 'on' : ''}">⏳ Êxitos a apurar (${exitosPend().length})</button></div>`;
  if(tab === 'exitos'){
    const pend = exitosPend(), semC = db.processos.filter(p => !p.servico && !INATIVOS.includes(p.status) && !(p.contrato?.itens || []).length);
    const ord = (a, b) => cmpPasta(byId('pessoas', a.clienteId)?.pasta, byId('pessoas', b.clienteId)?.pasta) || (parseInt(a.seq, 10) || 0) - (parseInt(b.seq, 10) || 0);
    return head + `<div class="card"><h2>⏳ Honorários de êxito aguardando resultado <span class="tag grey">${pend.length}</span></h2>
      ${pend.length ? `<div class="tablewrap"><table><thead><tr><th>Pasta</th><th>Processo</th><th>Cliente</th><th>Situação</th><th>Combinado</th><th></th></tr></thead><tbody>
      ${pend.sort((a, b) => ord(a.p, b.p)).map(({p, it}) => `<tr><td class="nowrap"><b>${esc(procCode(p))}</b></td><td><a href="#/processo/${p.id}">${esc(p.titulo || p.numero || 'processo')}</a><div class="small muted">${esc(p.numero || '')}${p.area ? ' · ' + esc(p.area) : ''}</div></td>
        <td>${linkP(p.clienteId)}</td><td><span class="tag ${INATIVOS.includes(p.status) ? 'grey' : 'ok'}">${esc(p.status || '')}</span></td><td>${esc(itemTxt(it))}</td>
        <td class="right"><button class="mini" data-act="apurar" data-p="${p.id}" data-i="${it.id}">apurar</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nenhum honorário de êxito pendente.</div>'}</div>
      ${semC.length ? `<div class="card"><h2>Processos em andamento sem honorários informados <span class="tag warn">${semC.length}</span></h2>
        ${semC.sort(ord).map(p => `<div class="li"><div class="grow"><b><a href="#/processo/${p.id}">${esc(procLabel(p))}</a></b><div class="sub">${esc(pessoaNome(p.clienteId))}${p.area ? ' · ' + esc(p.area) : ''}</div></div><button class="mini" data-act="editContrato" data-id="${p.id}">informar</button></div>`).join('')}</div>` : ''}`;
  }
  if(tab === 'acordos') tabs.fin = 'lanc';
  listFn = () => {
    const f = F.fin;
    const l = L.filter(x => {
      const st = finStatus(x);
      if(f.st === 'pend' && st === 'ok') return false; if(f.st === 'vencidos' && st !== 'vencido') return false; if(f.st === 'real' && st !== 'ok') return false;
      if(f.nat && x.natureza !== f.nat) return false; if(f.cat && contaDe(x)?.id !== f.cat && !(contaDe(x)?.pai === f.cat)) return false;
      if(f.mes && !((f.st === 'real' ? x.pagoEm : x.vencimento) || '').startsWith(f.mes)) return false;
      return has(f.q, x.descricao, x.categoria, contaDe(x)?.nome, contaDe(x)?.cod, x.numDoc, pessoaNome(x.pessoaId), procLabel(byId('processos', x.processoId)));
    }).sort(f.st === 'real' ? byDateDesc('pagoEm') : byDateAsc('vencimento'));
    window._finList = l;
    const ent = sum(l.filter(x => x.natureza === 'entrada').map(x => f.st === 'real' ? realV(x) : x.valor)), sai = sum(l.filter(x => x.natureza === 'saida').map(x => f.st === 'real' ? realV(x) : x.valor));
    const lbl = f.st === 'real' ? ['Recebido', 'Pago', 'Saldo'] : f.st === 'todos' ? ['Entradas', 'Saídas', 'Saldo'] : ['A receber', 'A pagar', 'Saldo previsto'];
    document.getElementById('list').innerHTML = `<div class="card"><div style="display:flex;gap:18px;flex-wrap:wrap;margin-bottom:10px;font-size:15px">
      <span>${l.length} lançamento(s)</span><span>${lbl[0]}: <b style="color:var(--ok)">${money(ent)}</b></span><span>${lbl[1]}: <b style="color:var(--bad)">${money(sai)}</b></span><span>${lbl[2]}: <b>${money(ent - sai)}</b></span></div>
      ${finTableMes(l.slice(0, limiteDe('fin', 300)), {realizados: f.st === 'real', agrupar: f.agrupar})}${maisBtn('fin', l.length, 300)}</div>`;
  };
  return head + `<div class="toolbar"><input type="search" data-f="fin.q" value="${esc(F.fin.q)}" placeholder="Cliente, descrição, processo…">
    <select data-f="fin.st">${opts([{v:'pend', t:'Tudo em aberto'}, {v:'vencidos', t:'Vencidos / atrasados'}, {v:'real', t:'Realizados'}, {v:'todos', t:'Todos'}], F.fin.st)}</select>
    <select data-f="fin.nat">${opts([{v:'', t:'Entradas e saídas'}, {v:'entrada', t:'Só entradas'}, {v:'saida', t:'Só saídas'}], F.fin.nat)}</select>
    <select data-f="fin.cat"><option value="">Todas as contas do plano</option>${contaFiltroOpts(F.fin.cat, FIN_AMB)}</select>
    <input type="month" data-f="fin.mes" value="${esc(F.fin.mes)}" title="Filtrar por mês">
    <label class="chk" title="Mostra cada parcela de acordo em uma linha só"><input type="checkbox" data-f="fin.agrupar" ${F.fin.agrupar ? 'checked' : ''}> agrupar parcelas de acordos</label>
    <button class="btn" data-act="exportCsv">⬇ Exportar planilha</button></div><div id="list"></div>` + grafico;
};

VIEWS.acordo = id => {
  const a = byId('acordos', id); if(!a) return notFound();
  const ls = acordoLanc(id), n = parseInt(a.parcelas, 10) || 1, conta = a.modo !== 'cliente', t = today(), r = acordoResumo(a), pl = planoAcordo(a);
  const pct = Number(a.pctContratual) || 0, temPart = (a.participantes || []).length > 0;
  const cell = l => l ? `<a href="#" data-act="editFin" data-id="${l.id}" title="Clique para ver ou corrigir">${money(l.valor)}</a>` : '<span class="muted">—</span>';
  const rows = [];
  const ks = [...new Set(ls.map(l => l.parcela))].sort((x, y) => x - y);
  for(const k of ks){
    const g = ls.filter(l => l.parcela === k), ent = g.filter(l => l.natureza === 'entrada');
    const cli = g.find(l => l.categoria === CAT_CLI), hon = g.find(l => l.categoria === CAT_HC), suc = g.find(l => l.categoria === CAT_HS), rep = g.find(l => l.categoria === CAT_REP && !l.pagoEm) || g.find(l => l.categoria === CAT_REP);
    const venc = (cli || suc)?.vencimento || addMonths(a.primeiroVenc, k - 1);
    const recebida = ent.length > 0 && ent.every(l => l.pagoEm), parcial = !recebida && ent.some(l => l.pagoEm);
    const st = recebida ? `<span class="tag ok">recebida ${fmtD(ent[0].pagoEm)}</span>` : parcial ? '<span class="tag warn">parcial</span>' : venc < t ? '<span class="tag bad">vencida</span>' : '<span class="tag">a receber</span>';
    const rs = !rep ? '' : rep.pagoEm ? `<span class="tag ok">repassado ${fmtD(rep.pagoEm)}</span>` : recebida ? `<span class="tag ${rep.vencimento < t ? 'bad' : 'warn'}">repassar até ${fmtD(rep.vencimento)}</span>` : '<span class="tag grey">aguardando</span>';
    const act = !recebida ? `<button class="mini" data-act="recParc" data-id="${id}" data-k="${k}">receber</button>` : (rep && !rep.pagoEm ? `<button class="mini" data-act="payFin" data-id="${rep.id}">repassar</button>` : '');
    const total = conta ? sum(ent.map(l => l.valor)) : (pl[k - 1]?.p || 0) + (suc?.valor || 0);
    const rbK = sum(g.filter(l => l.reembAcordo).map(l => l.valor)), pP = principalParcela(a, k) / 100, pcC = pP ? (conta ? (cli?.valor || 0) + rbK : pP - (hon?.valor || 0)) / pP * 100 : 0;
    rows.push(`<tr><td class="sel"><input type="checkbox" data-sel="${g.map(l => l.id).join(',')}" title="Selecionar parcela"></td><td>${k}/${n}</td><td class="nowrap">${fmtD(venc)}</td><td class="right nowrap"><b>${money(total)}</b></td>
      ${conta ? `<td class="right nowrap">${cell(cli)}<div class="small muted">${pctTxt(pcC)}${rbK ? ` · −${money(rbK)} despesas` : ''}</div></td>` : `<td class="right nowrap muted">${money(pl[k - 1]?.p || 0)}</td>`}<td class="right nowrap">${cell(hon)}<div class="small muted">${pctTxt(100 - pcC)}</div></td><td class="right nowrap">${cell(suc)}</td>${temPart ? `<td class="right nowrap small">${g.filter(l => l.partId).map(l => `<a href="#" data-act="editFin" data-id="${l.id}" title="${esc(l.descricao)}">${money(l.valor)}</a>${l.pagoEm ? ' ✔' : ''}`).join('<br>') || '—'}</td>` : ''}
      <td>${st}</td>${conta ? `<td>${rs}</td>` : ''}<td class="right nowrap">${act}</td></tr>`);
  }
  const recebido = sum(ls.filter(l => l.natureza === 'entrada' && l.pagoEm).map(realV));
  const honTot = sum(ls.filter(isRec).map(l => l.valor)), honRec = sum(ls.filter(l => isRec(l) && l.pagoEm).map(realV));
  const cliTot = sum(ls.filter(l => l.categoria === CAT_CLI).map(l => l.valor)), repassado = sum(ls.filter(l => l.categoria === CAT_REP && l.pagoEm).map(realV));
  const totalAc = (Number(a.principal) || 0) + (Number(a.sucumbencia) || 0);
  return `<h1>⬆ ${esc(a.descricao)}${a.origem ? ` <span class="tag grey">${esc(a.origem)}</span>` : ''} <span class="tag ${r.rec === n ? 'ok' : ''}">${r.rec}/${n} parcelas recebidas</span><span class="sp"></span>
    <a class="btn" href="${a.processoId ? '#/processo/' + a.processoId : '#/financeiro/receber'}">← Voltar</a><button class="btn" data-act="print">🖨️ Imprimir</button><button class="btn" data-act="editAcordo" data-id="${id}">Editar / excluir</button></h1>
  <div class="card"><div class="info">
    ${info('Cliente', linkP(a.pessoaId))}${a.devedor ? info('Quem paga', esc(a.devedor)) : ''}${info('Processo', linkProc(a.processoId))}${info('Data', fmtD(a.data))}
    ${info('Total', '<b>' + money(totalAc) + '</b>')}${info('Principal (cliente)', money(a.principal))}${info('Honorários sucumbenciais', a.sucumbencia ? money(a.sucumbencia) : '')}
    ${info('Parcelas', `${n}× a partir de ${fmtD(a.primeiroVenc)}`)}
    ${info('Pagamento', conta ? `Na conta do escritório — repasse ao cliente da parte dele no principal${Number(a.diasRepasse) ? ` em até ${a.diasRepasse} dia(s)` : ''}` : 'Direto ao cliente — ele paga os honorários ao escritório')}
    ${info('Honorários contratuais', (() => { const ps = [...new Set(ls.map(l => l.parcela))].map(k => { const pp = principalParcela(a, k); const hh = Math.round(sum(ls.filter(l => l.parcela === k && l.categoria === CAT_HC).map(l => l.valor)) * 100); return pp ? Math.round(hh / pp * 1000) / 10 : 0; });
      return new Set(ps).size > 1 ? `variável por parcela (padrão ${pct}%) — veja a tabela` : (ps.length ? pctTxt(ps[0]) : pct + '%') + ' do principal'; })())}${info('Honorários entram em', esc(pcRotulo(pcById(a.honConta) || pcPorChave('hon_contr'))))}${(a.participantes || []).length ? info('Participantes', a.participantes.map(p => esc(partTxt(p, true))).join('<br>'), true) : ''}${info('Observações', nl2br(a.obs), true)}
  </div></div>
  <div class="stats">
    ${statBox(`Recebido até agora (de ${money(conta ? totalAc : honTot)})`, recebido, 'ok')}${statBox(`Seus honorários recebidos (de ${money(honTot)})`, honRec, 'ok')}
    ${conta ? statBox(`Repassado ao cliente (de ${money(cliTot)})`, repassado) + statBox('Saldo do cliente em sua conta (a repassar)', r.saldo, r.saldo > 0.004 ? 'warn' : '') : ''}
  </div>
  <div class="card"><div class="toolbar"><button class="btn primary" data-act="divAcordo" data-id="${id}">⚖ Alterar divisão cliente × honorários</button><button class="btn" data-act="ajParcAcordo" data-id="${id}">✏️ Ajustar parcela a parcela</button><button class="btn" data-act="finQuitar" data-t="acordo" data-id="${id}">⏩ Quitar o restante</button><button class="btn" data-act="finReneg" data-t="acordo" data-id="${id}">🔁 Renegociar</button><button class="btn" data-act="newAcordo" data-pessoa="${a.pessoaId}" data-proc="${a.processoId || ''}">+ Novo recebimento neste processo</button><span class="small muted">Ex.: parcelas 1 a 5 com 100% ao cliente; parcelas 20 a 24 com 40%. A sucumbência é sempre sua.</span></div>
  <div class="tablewrap"><table><thead><tr><th class="sel"><input type="checkbox" data-selall title="Selecionar todas"></th><th>Parcela</th><th>Vencimento</th><th class="right">Valor da parcela</th>
    <th class="right">${conta ? 'Do cliente' : 'Principal (pago ao cliente)'}</th><th class="right">Contratuais</th><th class="right">Sucumbência</th>${temPart ? '<th class="right">Participantes</th>' : ''}<th>Recebimento</th>${conta ? '<th>Repasse</th>' : ''}<th></th></tr></thead>
    <tbody>${rows.join('')}</tbody></table></div>
    <div class="small muted noprint" style="margin-top:8px">Clique em um valor para corrigir (ex.: parcela paga com correção ou multa). “Receber” aceita qualquer valor: se vier a menos ou a mais, você escolhe o que fazer com a diferença. Marque as caixinhas para excluir ou dar baixa em várias parcelas.</div>
    <details style="margin-top:12px"><summary class="small" style="cursor:pointer">Ver os ${ls.length} lançamentos individuais deste acordo</summary><div style="margin-top:8px">${finTable([...ls].sort((x, y) => x.parcela - y.parcela || x.natureza.localeCompare(y.natureza)), {noPessoa:true, noProc:true, noAcordo:true})}</div></details></div>`;
};

VIEWS.busca = q => {
  q = q || ''; document.getElementById('busca').value = q;
  const P = db.pessoas.filter(p => has(q, p.nome, p.nomeFantasia, p.pasta, pastaCurta(p.pasta), p.doc, digits(p.doc), ...telsDe(p).map(t => t.numero), p.email, p.obs, p.cidade, p.mae, nomesReps(p)));
  const PR = db.processos.filter(p => has(q, procCode(p), pastaCurta(byId('pessoas', p.clienteId)?.pasta) + '.' + p.seq, p.numero, digits(p.numero), p.titulo, p.resumo, p.obs, p.vara, p.comarca, p.outrasPartes, pessoaNome(p.clienteId), nomesPartes(p)));
  const C = db.conversas.filter(c => has(q, c.assunto, c.relato, c.proximaAcao)).sort(byDateDesc('dataHora'));
  const A = db.andamentos.filter(a => has(q, a.descricao)).sort(byAndDesc);
  const L = db.leads.filter(l => has(q, l.nome, l.telefone, l.email, l.descricao));
  const tot = P.length + PR.length + C.length + A.length + L.length;
  return `<h1>🔎 Resultados para “${esc(q)}” <small>${tot} encontrado(s)</small></h1>
  ${P.length ? `<div class="card"><h2>👤 Pessoas</h2>${P.map(p => `<div class="li"><div class="grow"><b>${linkP(p.id)}</b> <span class="tag grey">${esc(p.tipo)}</span><div class="sub">${esc([p.pasta ? 'Pasta ' + p.pasta : '', p.doc, p.telefone, p.email].filter(Boolean).join(' · '))}</div></div></div>`).join('')}</div>` : ''}
  ${PR.length ? `<div class="card"><h2>📁 Processos</h2>${PR.map(p => `<div class="li"><div class="grow"><b>${linkProc(p.id)}</b><div class="sub">${esc(pessoaNome(p.clienteId))} · ${esc(p.status || '')}</div></div></div>`).join('')}</div>` : ''}
  ${L.length ? `<div class="card"><h2>🎯 Leads</h2>${L.map(l => `<div class="li"><div class="grow"><b>${linkLead(l.id)}</b> <span class="tag grey">${esc(l.status)}</span></div></div>`).join('')}</div>` : ''}
  ${C.length ? `<div class="card"><h2>💬 Conversas</h2>${C.slice(0, 50).map(c => convItem(c)).join('')}</div>` : ''}
  ${A.length ? `<div class="card"><h2>📄 Andamentos</h2>${A.slice(0, 50).map(a => `<div class="small muted">📁 ${linkProc(a.processoId)}</div>` + andItem(a)).join('')}</div>` : ''}
  ${!tot ? '<div class="card empty">Nada encontrado.</div>' : ''}`;
};

let listaSel = 'catAtend';
VIEWS.listas = arg => {
  if(arg && listaDef(arg)) listaSel = arg;
  const d = listaDef(listaSel);
  const nav = LISTAS.map(x => `<a href="#/listas/${x.k}" class="${x.k === listaSel ? 'on' : ''}">${esc(x.nome)}</a>`).join('');
  let corpo;
  if(d.especial === 'msgs'){
    corpo = `<h2>${esc(d.nome)}<span class="sp"></span><button class="btn" data-act="lsAddMsg">+ Novo modelo</button><button class="btn primary" data-act="lsSalvarMsgs">Salvar</button></h2>
      <p class="small muted">Use os marcadores, que são trocados automaticamente: <code>{nome}</code> (quem recebe), <code>{cliente}</code>, <code>{compromisso}</code>, <code>{processo}</code>, <code>{data}</code>, <code>{dia_semana}</code>, <code>{hora}</code>, <code>{local}</code>, <code>{observacoes}</code>. Use *asteriscos* para negrito no WhatsApp.</p>
      ${modelosMsg().map(m => `<div class="msgRow" data-id="${esc(m.id)}" style="border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:10px"><div style="display:flex;gap:8px;margin-bottom:6px"><input class="mNome" value="${esc(m.v)}"><button class="mini" data-act="lsDelMsg" data-id="${esc(m.id)}">🗑 excluir</button></div><textarea class="mTxt" rows="8">${esc(m.texto)}</textarea></div>`).join('')}`;
  } else {
    const col = d.especial === 'colunas', its = col ? colunas() : listaItens(d.k), fixo = x => col ? COLUNAS_FIXAS.includes(x.id) : (d.fixos || []).includes(x.v);
    corpo = `<h2>${esc(d.nome)}<span class="sp"></span><button class="btn" data-act="lsAdd">+ Adicionar opção</button><button class="btn primary" data-act="lsSalvar">Salvar alterações</button></h2>
      <p class="small muted">${col ? 'As colunas organizam o quadro; mover cartões entre elas não altera datas nem situação. As colunas com 🔒 recebem itens automaticamente (sem data → Em análise; prazos e tarefas → Tarefas/prazos; audiências e perícias → Audiências) e podem ser renomeadas, mas não excluídas.'
        : 'Use ▲▼ para mudar a ordem. Renomear atualiza os registros que já usam a opção. “Visível” desmarcado tira a opção das listas sem afetar o que já foi cadastrado. Opções com 🔒 têm função no sistema e não podem ser renomeadas nem excluídas.'}</p>
      <div id="lsItens">${its.map((x, i) => `<div class="lsItem" data-orig="${esc(x.v)}" ${col ? `data-id="${esc(x.id)}"` : ''}><button class="mini" data-act="lsUp" title="Subir">▲</button><button class="mini" data-act="lsDown" title="Descer">▼</button>
        <input class="lsV" value="${esc(x.v)}" ${fixo(x) && !col ? 'readonly title="Opção protegida"' : ''}><label class="chk small"><input type="checkbox" class="lsVis" ${x.oculto ? '' : 'checked'}> visível</label>
        ${fixo(x) ? '<span title="Opção protegida — usada pelo sistema" style="width:70px;text-align:center">🔒</span>' : '<button class="mini" data-act="lsDel">🗑 excluir</button>'}</div>`).join('')}</div>
      ${!col ? `<div class="small muted" style="margin-top:10px">Para voltar às opções originais: <a href="#" data-act="lsPadrao">restaurar padrão desta lista</a>.</div>` : ''}`;
  }
  return `<h1>⚙️ Listas e opções<span class="sp"></span><a class="btn" href="#/config">← Configurações</a></h1>
    <div class="lsBox"><div class="card lsNav" style="padding:8px">${nav}</div><div class="card">${corpo}</div></div>`;
};
VIEWS.config = () => {
  const fsOk = 'showSaveFilePicker' in window;
  const n = c => db[c].length;
  const dc = driveCfg(), arquivoLocal = location.protocol === 'file:';
  const cardDrive = `<div class="card" style="border:2px solid var(--pri2)"><h2>☁️ Sincronização com o Dropbox ${driveAtivo() ? '<span class="tag ok">ativa</span>' : '<span class="tag grey">desligada</span>'}</h2>
    ${arquivoLocal ? `<p>Disponível na <b>versão publicada</b> do programa (endereço https). Esta cópia está sendo aberta como arquivo do computador. Para levar seus dados para a versão publicada: clique em <b>“Baixar backup agora”</b> abaixo e, na versão publicada, use <b>“Restaurar a partir de um backup”</b>.</p>`
    : driveAtivo() ? `<p>Os dados ficam no arquivo <b>${ARQ_NOME}</b>, na pasta <b>Aplicativos</b> do seu Dropbox, e são sincronizados entre todos os aparelhos conectados. Este aparelho mantém uma cópia para funcionar sem internet.</p>
      <div class="info" style="margin-bottom:10px">${info('Situação', esc(statusTxt()))}${info('Última sincronização', drive.ultimo ? drive.ultimo.toLocaleString('pt-BR') : '—')}${info('Alterações pendentes neste aparelho', isDirty() ? '<b style="color:var(--warn)">sim</b>' : 'não')}</div>
      <div class="toolbar">${temSessao() ? '<button class="btn primary" data-act="driveSyncNow">🔄 Sincronizar agora</button>' : '<button class="btn primary" data-act="driveLogin">Conectar ao Dropbox</button><button class="btn" data-act="dbxCodigo">Conectar com código</button>'}
      <a class="btn" href="https://www.dropbox.com/home/Aplicativos" target="_blank" rel="noopener">Abrir o Dropbox ↗</a><button class="btn danger" data-act="driveOff">Desligar neste aparelho</button></div>
      <p class="small muted">A conexão é feita uma vez por aparelho e se mantém. Se um dia aparecer “Conectar” no topo, basta um clique.</p>`
    : `<p>Guarde os dados no <b>seu Dropbox</b> e use o mesmo cadastro no celular e no computador.</p>
      ${DROPBOX_APP_KEY_PADRAO ? `<input id="cfgAppKey" type="hidden" value="${esc(appKey())}">` : `<div class="fld" style="margin-bottom:10px"><label for="cfgAppKey">Chave do app no Dropbox (“App key”) — configuração feita uma única vez, veja o guia</label><input id="cfgAppKey" value="${esc(appKey())}" placeholder="ex.: a1b2c3d4e5f6g7h" autocomplete="off" autocapitalize="off" spellcheck="false"></div>`}
      <div class="toolbar"><button class="btn primary" data-act="driveOn">Conectar ao Dropbox</button><button class="btn" data-act="driveOnCodigo">Ativar com código (se o retorno automático não funcionar)</button></div>
      <p class="small muted">O app só tem acesso à <b>pasta própria dele</b> dentro de Aplicativos no seu Dropbox — não enxerga seus outros arquivos.</p>`}
  </div>
  ${arquivoLocal ? '' : `<div class="card"><h2>📲 Instalar o app</h2>
    ${instalarEvt ? '<div class="toolbar"><button class="btn primary" data-act="instalar">Instalar neste aparelho</button></div>' : ''}
    <ul class="small"><li><b>Windows:</b> no Edge ou Chrome, clique no ícone de instalar na barra de endereço (ou menu ⋯ → Aplicativos → Instalar este site como aplicativo).</li>
    <li><b>Android:</b> no Chrome, menu ⋮ → <b>Instalar app</b> (ou “Adicionar à tela inicial”).</li>
    <li><b>iPhone / iPad:</b> no <b>Safari</b>, botão Compartilhar → <b>Adicionar à Tela de Início</b>.</li></ul></div>`}`;
  const rg = painelCfg().reag, rgTipos = OPT.tipoPrazo.filter(t => rg.tipos[t]);
  return `<h1>⚙️ Configurações</h1>
  ${verCardHtml()}
  <div class="card"><h2>🔁 Reagendamento automático <span class="tag ${rg.ativo ? 'ok' : 'grey'}">${rg.ativo ? 'ligado' : 'desligado'}</span><span class="sp"></span><button class="btn" data-act="reagConfig">Configurar</button></h2>
    <p class="small muted" style="margin:0">${rg.ativo ? 'Passa para o dia seguinte o que não for concluído no dia: ' + esc(rgTipos.join(', ') || 'nenhum tipo marcado') + '.' : 'Desligado: o que não for concluído fica atrasado na data original.'}</p></div>
  <div class="card"><h2>📅 Google Agenda <span class="tag ${gcalDireto() ? 'ok' : 'grey'}">${gcalDireto() ? 'direto' : 'pela tela do Google'}</span><span class="sp"></span><button class="btn" data-act="gcalConfig">Configurar</button></h2>
    <p class="small muted" style="margin:0">${gcalResumo()}</p></div>
  ${cardDrive}
  <div class="card"><h2>Onde ficam os seus dados</h2>
    ${driveAtivo() ? `<p>Com a sincronização ativa, a cópia principal fica no seu <b>Dropbox</b> e cada aparelho guarda uma cópia local para funcionar sem internet. Mesmo assim, baixe um backup de vez em quando e guarde em outro lugar (abaixo).</p></div>`
    : `<p>Tudo fica gravado <b>somente neste aparelho, dentro deste navegador</b>. Nada é enviado para a internet. Por isso:</p>
    <ul><li>Use sempre o <b>mesmo navegador</b>${location.protocol === 'file:' ? ' e mantenha este arquivo na mesma pasta' : ''}.</li>
    <li><b>Não limpe os “dados de navegação / cookies”</b> do navegador sem antes fazer backup.</li>
    <li>Faça backup com frequência — ou ative a sincronização com o Dropbox.</li></ul></div>`}
  ${driveAtivo() ? '' : `  <div class="card"><h2>🔄 Backup automático em arquivo ${fileHandle && filePerm ? '<span class="tag ok">ativo</span>' : '<span class="tag warn">desligado</span>'}</h2>
    ${fsOk ? `<p>Escolha um arquivo para o programa salvar uma cópia <b>a cada alteração</b>. Dica: salve-o dentro de uma pasta do <b>OneDrive, Google Drive ou Dropbox</b> — assim você tem backup na nuvem e pode abrir em outro computador.</p>
      ${fileHandle ? `<p class="small">Arquivo atual: <b>${esc(fileHandle.name)}</b>${db.meta.lastFileSave ? ' · última gravação: ' + new Date(db.meta.lastFileSave).toLocaleString('pt-BR') : ''}</p>` : ''}
      <div class="toolbar"><button class="btn primary" data-act="chooseFile">${fileHandle ? 'Trocar arquivo' : 'Escolher arquivo de backup automático'}</button>
      ${fileHandle && !filePerm ? '<button class="btn ok" data-act="reactivateFile">Reativar backup automático</button>' : ''}
      ${fileHandle ? '<button class="btn" data-act="openFromFile">Carregar dados deste arquivo</button><button class="btn danger" data-act="unlinkFile">Desligar</button>' : ''}</div>
      <p class="small muted">Por segurança, o navegador pede para reativar a permissão cada vez que o programa é aberto (um clique no aviso amarelo do topo).</p>`
    : `<p class="muted">Seu navegador não permite gravação automática em arquivo. Use o <b>Google Chrome</b> ou o <b>Microsoft Edge</b> para ter esse recurso, ou faça o backup manual abaixo.</p>`}</div>
`}
  ${bkCardHtml()}
  <div class="card"><h2>📦 Backup manual</h2>
    <p>Baixa um arquivo com todos os dados. Guarde em local seguro (pen drive, nuvem, e-mail).${db.meta.lastBackup ? ` Último backup manual: <b>${new Date(db.meta.lastBackup).toLocaleString('pt-BR')}</b>.` : ''}</p>
    <div class="toolbar"><button class="btn primary" data-act="exportJson">⬇ Baixar backup agora</button><button class="btn" data-act="importJson">⬆ Restaurar a partir de um backup</button></div></div>
  <div class="card"><h2>Resumo da base</h2><div class="info">
    ${info('Pessoas', n('pessoas'))}${info('Processos', n('processos'))}${info('Andamentos', n('andamentos'))}${info('Conversas', n('conversas'))}
    ${info('Prazos', n('prazos'))}${info('Leads', n('leads'))}${info('Lançamentos financeiros', n('financeiro'))}${info('Recebimentos com valor do cliente', n('acordos'))}
    ${info('Última alteração', db.meta.updated ? new Date(db.meta.updated).toLocaleString('pt-BR') : '—')}</div></div>
  <div class="card"><h2>🎨 Aparência</h2><div class="temaSeg" role="group" aria-label="Aparência">${[['light', 'Claro'], ['dark', 'Escuro'], ['auto', 'Auto']].map(([v, n]) => `<button data-act="temaSet" data-v="${v}"${temaAtual() === v ? ' class="on"' : ''}>${n}</button>`).join('')}</div>
    ${typeof apCardHtml === 'function' ? apCardHtml() : ''}
    <p class="small muted" style="margin:12px 0 0">Claro/Escuro também fica no rodapé do menu lateral (no celular: “Mais”). Versão do sistema: <b>${VERSAO}</b></p></div>
  <div class="card"><h2>Atalhos</h2><p class="small"><b>Alt + N</b>: registrar conversa · <b>Alt + B</b>: buscar · <b>Esc</b>: fechar janela</p></div>
  ${arquivoLocal ? '' : (() => { const u = iaUso();
    return `<div class="card"><h2>✨ Inteligência artificial (preencher com IA) ${iaKey() ? '<span class="tag ok">ativa neste aparelho</span>' : '<span class="tag grey">desligada</span>'}</h2>
    <p>Preenche compromissos, conversas e andamentos a partir de textos, prints e PDFs, usando o Claude (Anthropic) com a <b>sua</b> chave de API. O custo é cobrado pela Anthropic na sua conta, por uso.</p>
    <div class="fld" style="margin-bottom:10px"><label for="iaKeyIn">Chave de API da Anthropic (começa com sk-ant-) — fica guardada só neste aparelho</label><input id="iaKeyIn" type="password" autocomplete="off" placeholder="${iaKey() ? '•••••••• (chave salva — digite outra para trocar)' : 'sk-ant-…'}"></div>
    <div class="toolbar"><button class="btn primary" data-act="iaSalvarKey">Salvar chave</button>${iaKey() ? '<button class="btn" data-act="iaTestar">Testar conexão</button><button class="btn danger" data-act="iaRemoverKey">Remover deste aparelho</button>' : ''}<span id="iaTesteSt" class="small muted"></span></div>
    <div class="small muted">Gasto estimado com IA (todos os aparelhos) neste mês: <b>${usd(iaGastoMes())}</b>${iaSaldo() ? ` · saldo estimado: <b>${usd(iaSaldo().disp)}</b>` : ''} — <a href="#" data-act="iaSaldoInf">${iaSaldo() ? 'atualizar saldo' : 'informar saldo de créditos'}</a>. Usado pelo “✨ Preencher com IA” (modelo mais capaz) e pelo 🤖 Assistente (modelo rápido e barato). O conteúdo enviado é processado pela Anthropic; avalie o envio de dados sensíveis de clientes.</div></div>`; })()}
  <div class="card"><h2>📁 Arquivos no Google Drive<span class="sp"></span><button class="btn" data-act="arqCfg">Configurar</button></h2><p class="small muted" style="margin:0">${typeof arqCfg === 'function' && arqCfg().ativosNome ? `Arquivos nas pastas dos clientes (P0159 - Nome) dentro de <b>${esc(arqCfg().ativosNome)}</b>; clientes com todos os processos encerrados vão para <b>${esc(arqCfg().encerradosNome)}</b>.` : 'Escolha as pastas “Ativos” e “Encerrados” do seu Google Drive para guardar os arquivos dos compromissos (ex.: ata de audiência) na pasta de cada cliente.'}</p></div>
  <div class="card"><h2>📨 Link de cadastro para clientes<span class="sp"></span><button class="btn" data-act="cadCfg">Configurar</button></h2><p class="small muted" style="margin:0">${typeof cadCfg === 'function' && cadCfg().pastaNome ? `Os cadastros recebidos vão para a pasta <b>${esc(cadCfg().pastaNome)}</b> do seu Google Drive.` : 'Escolha a pasta do Google Drive onde o robô vai salvar os cadastros e os documentos enviados pelos clientes.'}</p></div>
  <div class="card"><h2>🏷️ Tags e cores das áreas<span class="sp"></span><button class="btn" data-act="tagsCores">Configurar</button></h2><p class="small" style="margin:0">${tagsProc().map(tagChip).join(' ')} ${OPT.area.slice(0, 6).map(areaTag).join(' ')}</p></div>
  <div class="card"><h2>🧩 Campos personalizados<span class="sp"></span><button class="btn" data-act="camposCfg">Gerenciar</button></h2><p class="small muted" style="margin:0">${(db.meta.campos || []).length ? (db.meta.campos || []).map(c => esc(c.titulo)).join(' · ') : 'Nenhum ainda.'} Crie novos campos direto no cadastro do processo, cliente, compromisso ou lead (seção “🧩 Campos personalizados”).</p></div>
  <div class="card"><h2>⚙️ Listas e opções</h2><p>Crie, renomeie, reordene ou oculte as opções das caixas de seleção do sistema (categorias, tipos, áreas, colunas do quadro, modelos de mensagem…).</p><a class="btn primary" href="#/listas">Abrir Listas e opções</a></div>
  <div class="card"><h2>📄 Modelos de honorários<span class="sp"></span><button class="btn" data-act="novoModelo">+ novo modelo</button></h2><p class="small muted">Usados ao cadastrar processos e ao informar os honorários contratados (na ordem abaixo). Crie aqui ou, num processo, monte os itens e clique em “salvar estes itens como modelo”. Editar um modelo não muda os contratos já feitos.</p>
    ${modelos().map((m, i, ls) => `<div class="li" style="flex-wrap:wrap"><div class="grow" style="min-width:min(100%,240px)"><b>${esc(m.nome)}</b>${m.area ? ` <span class="tag grey">${esc(m.area)}</span>` : ''}<div class="sub">${esc((m.itens || []).map(itemTxt).join(' + '))}</div></div><span style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;margin-left:auto"><button class="mini" data-act="modeloSobe" data-id="${esc(m.id)}" title="Subir" aria-label="Subir" ${i ? '' : 'disabled'}>▲</button><button class="mini" data-act="modeloDesce" data-id="${esc(m.id)}" title="Descer" aria-label="Descer" ${i < ls.length - 1 ? '' : 'disabled'}>▼</button><button class="mini" data-act="editModelo" data-id="${esc(m.id)}">✏️ editar</button><button class="mini" data-act="delModelo" data-id="${esc(m.id)}">excluir</button></span></div>`).join('') || '<div class="empty">Nenhum modelo.</div>'}
    <div style="margin-top:8px"><button class="mini" data-act="resetModelos">restaurar modelos padrão</button></div></div>
  <div class="card"><h2 style="color:var(--bad)">Zona de perigo</h2><button class="btn danger" data-act="clearAll">Apagar todos os dados</button></div>`;
};

function notFound(){ return '<div class="card">Registro não encontrado (pode ter sido excluído). <a href="#/painel">Voltar ao início</a></div>'; }

