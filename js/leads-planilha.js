// Meu Escritório — Leads: planilha do Google compartilhada com o marketing (pelo robô, versão 11; “Assunto” na 12) e ações do follow-up
'use strict';
/* Como funciona (combinado com o usuário em dez/2026):
   · A planilha tem as colunas de cadastro (Data, Nome, Telefone / WhatsApp, Cidade / UF, Origem, Área, Motivo da procura, Observações),
     preenchidas por ele ou pelo marketing, e as de acompanhamento (Etapa, Último contato, Próximo contato, Motivo da perda, No sistema, ID),
     preenchidas só pelo sistema (robô `leadsSync_`).
   · Linha nova (com Nome e sem ID) → lead novo em “Em atendimento” + tarefa “📞 Primeiro contato com Fulano” no mesmo dia (lpBuscar).
     Telefone (ou nome) igual a um lead que já existe → não duplica: a linha é ligada a ele e só os campos vazios são completados.
   · Toda mudança de lead/conversa/tarefa do lead agenda o envio do acompanhamento (lpSyncAgendar → lpSync). Lead sem linha (cadastrado
     no app, ou vindo da planilha antiga) ganha uma linha nova no fim.
   · Importação única da planilha antiga do marketing: lpImportarAntiga (com prévia, backup antes, sem duplicar).
   · Cores, listas suspensas e cabeçalho: por padrão o sistema NÃO mexe (a planilha do usuário tem as dele — pedido de dez/2026);
     só com db.meta.leadPlan.corSistema = true o robô refaz as cores/listas (lpEstilo). O título “Assunto” vale como “Motivo da procura” (robô ≥ 12).
   · Colunas ↔ lead (dez/2026): Assunto = l.assuntoCat (lista assuntoLead) · Observações = l.assunto (resumo em poucas palavras).
     O relato do atendimento (l.descricao) NÃO vai para a planilha.
   · Envio campo a campo (robô ≥ 16): db.meta.leadPlanEnv2 {leadId: {campo: último valor enviado}} — só vai o campo que o APP mudou
     desde o último envio; o que alguém escreveu na planilha fica até o app mudar aquele campo. Lead novo na planilha: linha inteira.
     Lead ligado a uma linha que já existia: cadastro só nas células vazias (se:['']). Migração única: lpMigrar16.
   Configuração em db.meta.leadPlan {id, url, nome, criadaEm, antigaEm, corSistema, migr16}; o que já foi enviado em db.meta.leadPlanEnv2 (antes: leadPlanEnv {leadId: assinatura}, apagado depois da migração).
   Situação da última busca (só deste aparelho): localStorage escritorio_leadplan. */
const LP_VER = 16;   // 12: “Assunto” = “Motivo da procura” · 13: completa as células de cadastro vazias das linhas que já existem · 14/15: respeita listas que rejeitam valor (15: flush dentro da proteção) · 16: só grava o campo que o app mudou
const lpCorPropria = () => lpCfg().corSistema !== true;   // padrão: manter as cores e listas da planilha
const lpCfg = () => db.meta.leadPlan || {};
const setLpCfg = o => { db.meta.leadPlan = {...lpCfg(), ...o}; save(); };
const lpEst = () => { try{ return JSON.parse(localStorage.getItem('escritorio_leadplan') || '{}'); }catch(e){ return {}; } };
const setLpEst = o => { try{ localStorage.setItem('escritorio_leadplan', JSON.stringify({...lpEst(), ...o})); }catch(e){} };
const lpIdDe = v => { const m = String(v || '').match(/\/d\/([\w-]{20,})/); return m ? m[1] : /^[\w-]{20,}$/.test(String(v || '').trim()) ? String(v).trim() : ''; };
const lpTel = t => { let d = digits(t); if(d.startsWith('55') && d.length >= 12) d = d.slice(2); return d.length >= 8 ? d.slice(-11) : ''; };
const lpNome = s => norm_s(s).replace(/[^a-z0-9]+/g, ' ').trim();
// data da planilha (dd/mm/aaaa, dd/mm/aa ou aaaa-mm-dd) → aaaa-mm-dd
function lpData(s){ s = String(s || '').trim(); let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if(m){ const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${pad(+m[2])}-${pad(+m[1])}`; }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : ''; }
// opção de uma lista pelo texto (sem diferenciar maiúsculas/acentos)
const lpOpcao = (lista, v) => { const n = lpNome(v); return n ? (lista.find(x => lpNome(x) === n) || '') : ''; };
// índice dos leads por telefone e por nome (para não duplicar)
function lpIndice(){ const t = new Map(), n = new Map(); db.leads.forEach(l => { const k = lpTel(l.telefone); if(k && !t.has(k)) t.set(k, l); const kn = lpNome(l.nome); if(kn && !n.has(kn)) n.set(kn, l); });
  return {achar:o => (lpTel(o.telefone) && t.get(lpTel(o.telefone))) || (!lpTel(o.telefone) && n.get(lpNome(o.nome))) || null, add:l => { const k = lpTel(l.telefone); if(k) t.set(k, l); n.set(lpNome(l.nome), l); }}; }
// completa só os campos vazios de um lead que já existe
function lpCompletar(l, o){ const d = {}; Object.entries(o).forEach(([k, v]) => { if(v && !String(l[k] || '').trim()) d[k] = v; }); if(Object.keys(d).length) upsert('leads', {id:l.id, ...d}); return Object.keys(d).length; }
// origem: usa a opção da lista; texto novo entra na lista (não vira referência quebrada na Verificação)
function lpAssunto(v){ v = String(v || '').trim(); if(!v) return ''; const o = lpOpcao(OPT.assuntoLead, v); if(o) return o; addOpcao('assuntoLead', v); return v; }
function lpOrigem(v){ v = String(v || '').trim(); if(!v) return ''; const o = lpOpcao(OPT.origemLead, v); if(o) return o; addOpcao('origemLead', v); return v; }

async function lpRobo(corpo){ if(!monCfg().roboUrl) throw new Error('o robô do Google não está configurado (Publicações › ⚙️ Configurar)');
  try{ return await roboChamar(null, corpo); }
  catch(e){ if(/desconhec|leads|not a function|openById|permiss|authoriz|autoriz/i.test(e.message)) throw new Error(`o robô precisa ser atualizado para a versão ${LP_VER} (cole o código novo no Apps Script, rode “autorizarPlanilhaLeads” e crie uma Nova versão da implantação; não acha o robô? Publicações › ⚙️ Configurar › 🔎 Onde está o meu robô?) — ${e.message}`); throw e; } }
async function lpVersaoOk(){ try{ const r = await roboChamar({acao:'ping'}); return (r.versao || 0) >= LP_VER; }catch(e){ return false; } }

/* ----- planilha → sistema: linhas novas viram leads ----- */
let lpBusy = false;
async function lpBuscar(motivo){
  const c = lpCfg(); if(!c.id || lpBusy || ARM.carregando) return {novos:0};
  lpBusy = true; let novos = 0, ligados = 0, erro = '';
  try{
    const r = await lpRobo({leadsLer:{id:c.id}}), ix = lpIndice(), t = today();
    (r.linhas || []).forEach(x => {
      const nome = String(x.nome || '').trim(); if(!nome) return;
      const area = lpOpcao(OPT.area, x.area), desc = x.area && !area ? 'Área informada na planilha: ' + x.area : '';
      const dados = {telefone:String(x.telefone || '').trim(), cidade:String(x.cidade || '').trim(), origem:lpOrigem(x.origem), area, assuntoCat:lpAssunto(x.motivo), assunto:String(x.obs || '').trim(), descricao:desc};
      const ja = ix.achar({nome, telefone:dados.telefone});
      if(ja){ lpCompletar(ja, dados); upsert('leads', {id:ja.id, planLinha:x.linha, planLinhaNome:nome}); ligados++; return; }
      const dt = lpData(x.data);
      const l = upsert('leads', {nome, ...dados, status:leadEtapa1(), primeiroContato:(dt || t) + 'T' + nowLocal().slice(11, 16), planOrigem:'planilha', planLinha:x.linha,
        proximoContato:t, contatoTipo:'primeiro', lembrete:true, msgContato:''});
      sincronizarLembreteLead(byId('leads', l.id)); ix.add(l); novos++; });
    if(novos || ligados){ save(); await lpSync(true); }
    setLpEst({ult:Date.now(), erro:'', novos, ligados, nomePlan:r.nome || ''});
    try{ await lpEstilo(); }catch(e){}   // 1ª vez com o robô novo (ou lista mudou): aplica as cores na planilha
    if((r.versao || 0) < LP_VER) setLpEst({erro:`o robô é anterior à versão ${LP_VER}: a coluna “Assunto”, os dados das linhas que já estavam na planilha e as listas suspensas que rejeitam valores não são tratados — cole o código novo no Apps Script e crie uma Nova versão da implantação`});
    if((r.versao || 0) >= 12 && Array.isArray(r.colunas) && !r.colunas.includes('motivo')) setLpEst({erro:'a planilha não tem a coluna “Assunto” (ou “Motivo da procura”) na primeira linha — confira o título'});
    if(r.temId === false) setLpEst({erro:'a planilha não tem a coluna “ID (não mexer)” — sem ela o sistema não marca as linhas importadas'});
  }catch(e){ erro = /fetch|network|load/i.test(e.message) ? 'sem conexão com o robô' : e.message; setLpEst({ult:Date.now(), erro}); }
  finally{ lpBusy = false; }
  if(novos) toast(`📊 ${novos} lead(s) novo(s) da planilha — tarefa “Primeiro contato” criada para hoje`);
  else if(ligados && motivo === 'manual') toast(`📊 ${ligados} linha(s) ligada(s) a leads que já existiam (sem duplicar)`);
  else if(motivo === 'manual') toast(erro ? '⚠️ Planilha: ' + erro : '📊 Nenhum lead novo na planilha');
  if(novos || motivo === 'manual') renderSeguro();
  return {novos, ligados, erro};
}

/* ----- sistema → planilha: acompanhamento (etapa, último/próximo contato, motivo da perda) ----- */
function lpItens(){
  const ult = memo('lp:ult', () => { const m = new Map(); db.conversas.forEach(c => { if(c.leadId && c.dataHora && String(c.dataHora) > (m.get(c.leadId) || '')) m.set(c.leadId, String(c.dataHora)); }); return m; });
  return db.leads.map(l => { const aberto = !LEAD_FIM.includes(l.status), u = ult.get(l.id) || l.ultimoContatoPlan || '';
    const prox = !aberto ? '' : l.status === 'Reunião agendada' && l.reuniaoData ? l.reuniaoData : l.proximoContato || '';
    return {id:l.id, ...(l.planLinha ? {linha:l.planLinha, linhaNome:l.planLinhaNome || l.nome} : {}),
      cad:{data:fmtD(String(l.primeiroContato || l.criadoEm || '').slice(0, 10)), nome:l.nome || '', telefone:l.telefone || '', cidade:l.cidade || '', origem:l.origem || '', area:l.area || '', motivo:l.assuntoCat || '', obs:l.assunto || ''},
      etapa:l.status || '', ultimo:u ? fmtD(String(u).slice(0, 10)) : '', proximo:prox ? fmtD(prox) + (l.status === 'Reunião agendada' ? ' (reunião)' : l.contatoTipo === 'ver' ? ' (ver se respondeu)' : '') : '',
      perda:l.status === 'Perdido' ? (l.motivoPerda || '') : ''}; }); }
let lpSyncT = null, lpSyncRod = null;
function lpSyncAgendar(ms = 8000){ if(!lpCfg().id) return; clearTimeout(lpSyncT); lpSyncT = setTimeout(() => lpSync(), ms); }
// valores que a planilha recusou (lista suspensa que rejeita o que não está nela): ficaram em branco lá — aviso com o valor, a coluna e o lead
function lpAvisoRecusados(rec){
  if(!rec || !rec.length) return '';
  const g = new Map(); rec.forEach(x => { const k = (x.col || x.campo) + '|' + x.valor; if(!g.has(k)) g.set(k, {col:x.col || x.campo, valor:x.valor, nomes:[]}); const l = byId('leads', x.id); if(l && !g.get(k).nomes.includes(l.nome)) g.get(k).nomes.push(l.nome); });
  const it = [...g.values()], ex = it.slice(0, 4).map(x => `“${x.valor}” em ${x.col}${x.nomes.length ? ' (' + x.nomes.slice(0, 2).join(', ') + (x.nomes.length > 2 ? '…' : '') + ')' : ''}`).join(' · ');
  return `${it.length} valor(es) não estão nas listas suspensas da planilha e não foram gravados lá (a célula ficou como estava): ${ex}${it.length > 4 ? ' · …' : ''}. Acrescente a opção na lista da planilha ou corrija no lead.`;
}
const LP_AC = ['etapa', 'ultimo', 'proximo', 'perda'], LP_CAD = ['data', 'nome', 'telefone', 'cidade', 'origem', 'area', 'motivo', 'obs'];
const lpVal = it => ({etapa:it.etapa, ultimo:it.ultimo, proximo:it.proximo, perda:it.perda, ...it.cad});
// assunto da lista a partir do texto antigo (igual ou opção contida no texto: “Aposentadoria negada” → Aposentadoria)
function lpAssuntoDe(txt){ const n = lpNome(txt); if(!n) return ''; const ops = OPT.assuntoLead, ig = ops.find(o => lpNome(o) === n); if(ig) return ig;
  return ops.filter(o => lpNome(o) && (' ' + n + ' ').includes(' ' + lpNome(o) + ' ')).sort((a, b) => b.length - a.length)[0] || ''; }
/* migração única (dez/2026, por planilha): Observações passou a ser o resumo (l.assunto) e Assunto a lista (l.assuntoCat).
   · Assunto do lead vem da própria planilha (o que já está lá vale); sem nada lá, tenta pelo texto antigo e grava só se a célula estiver vazia.
   · Observações: troca o relato (gravado antes pelo sistema) pelo resumo — só se a célula ainda estiver com o relato ou vazia (o que você escreveu fica).
   · O resto vira a base: nada é reenviado (o que está na planilha fica) — exceto o acompanhamento de quem não tinha sido atualizado com sucesso. */
async function lpMigrar16(c){
  const r = await lpRobo({leadsLerTudo:{id:c.id}}), cab = (r.cab || []).map(lpNome);
  const col = (...ns) => { for(const n of ns){ const i = cab.findIndex(h => h === n); if(i >= 0) return i; } for(const n of ns){ const i = cab.findIndex(h => h.startsWith(n)); if(i >= 0) return i; } return -1; };
  const iId = cab.findIndex(h => /^id\b/.test(h)), iAs = col('motivo da procura', 'assunto'), iOb = col('observacoes'), porId = new Map();
  if(iId >= 0) (r.linhas || []).forEach(row => { const id = String(row[iId] || '').trim(); if(id && !porId.has(id)) porId.set(id, row); });
  const env = db.meta.leadPlanEnv || {}, env2 = db.meta.leadPlanEnv2 = db.meta.leadPlanEnv2 || {}, itens = new Map(lpItens().map(it => [it.id, it]));
  db.leads.forEach(l => { if(l.planId !== c.id || env2[l.id]) return; const row = porId.get(l.id); if(!row) return;
    const celAs = iAs >= 0 ? String(row[iAs] || '').trim() : '', celOb = iOb >= 0 ? String(row[iOb] || '').trim() : '', pend = {};
    if(!l.assuntoCat){ if(celAs) l.assuntoCat = lpAssunto(celAs); else { const g = lpAssuntoDe(l.assunto); if(g){ l.assuntoCat = g; pend.motivo = {v:g, se:['']}; } } }
    if(l.assunto && celOb !== String(l.assunto).trim() && (!celOb || lpNome(celOb) === lpNome(l.descricao))) pend.obs = {v:l.assunto, se:[celOb]};
    const it = itens.get(l.id); if(!it) return; it.cad.motivo = l.assuntoCat || ''; const val = lpVal(it);
    // acompanhamento já enviado com sucesso (assinatura antiga igual) = base; senão manda de novo
    const velhaOk = env[l.id] && (() => { try{ const a = JSON.parse(env[l.id]); return a[0] === it.etapa && a[1] === it.ultimo && a[2] === it.proximo && a[3] === it.perda; }catch(e){ return false; } })();
    const base = {}; LP_CAD.forEach(k => { base[k] = val[k]; }); if(velhaOk) LP_AC.forEach(k => { base[k] = val[k]; });
    Object.keys(pend).forEach(k => { delete base[k]; }); if(Object.keys(pend).length) base._pend = pend;
    env2[l.id] = base; });
  setLpCfg({migr16:true}); save();
}
async function lpSync(agora, tudo){   // tudo = confere todos os leads (botão “🔄 Atualizar a planilha agora”); mesmo assim só vai o campo que o app mudou
  const c = lpCfg(); if(!c.id) return {enviados:0};
  if(lpSyncRod){ if(!agora) return lpSyncRod; await lpSyncRod; }
  lpSyncRod = (async () => {
    let enviados = 0, velho = false, alteradas = 0; const recusados = [];
    try{
      if(!c.migr16 && db.leads.some(l => l.planId === c.id)) await lpMigrar16(c);
      const env2 = db.meta.leadPlanEnv2 = db.meta.leadPlanEnv2 || {}, pend = [];
      lpItens().forEach(it => { const l = byId('leads', it.id); if(!l) return; const val = lpVal(it), ant = env2[it.id];
        const item = {id:it.id, cad:it.cad, ...(it.linha ? {linha:it.linha, linhaNome:it.linhaNome} : {})};
        if(l.planId !== c.id || l.planLinha || !ant){   // ainda sem linha (vai inteira) ou ligado agora a uma linha: cadastro só onde a célula está vazia
          LP_AC.forEach(k => { item[k] = val[k]; }); item.set = {}; LP_CAD.forEach(k => { if(val[k]) item.set[k] = {v:val[k], se:['']}; });
          pend.push({item, val}); return; }
        const set = {...(ant._pend || {})}; let muda = Object.keys(set).length > 0;
        LP_AC.forEach(k => { if(val[k] !== ant[k]){ item[k] = val[k]; muda = true; } });
        LP_CAD.forEach(k => { if(k in ant && val[k] !== ant[k]){ set[k] = {v:val[k]}; muda = true; } });
        if(Object.keys(set).length) item.set = set;
        if(muda || tudo) pend.push({item, val}); });
      for(let i = 0; i < pend.length; i += 300){ const lote = pend.slice(i, i + 300), r = await lpRobo({leadsSync:{id:c.id, itens:lote.map(x => x.item)}});
        const ok = new Set((r.linhas || []).map(x => x.id)), antigo = (r.versao || 0) < LP_VER; if(antigo) velho = true; alteradas += r.alteradas || 0; recusados.push(...(r.recusados || []));
        const recId = new Set((r.recusados || []).map(x => x.id));   // valor que não coube na lista da planilha: não marca como enviado (tenta de novo depois de corrigir)
        lote.forEach(({item, val}) => { if(!ok.has(item.id)) return; const l = byId('leads', item.id); if(l){ l.planId = c.id; delete l.planLinha; delete l.planLinhaNome; }
          if(!antigo && !recId.has(item.id)) env2[item.id] = {...val}; enviados++; }); }
      delete db.meta.leadPlanEnv; if(enviados) save();
      setLpEst({syncEm:Date.now(), syncAviso:lpAvisoRecusados(recusados), syncErro:velho ? `robô anterior à versão ${LP_VER}: atualize o robô (cole o código novo no Apps Script e crie uma Nova versão da implantação) — sem isso o sistema pode escrever por cima do que você alterou na planilha` : ''});
      try{ await lpEstilo(); }catch(e){ setLpEst({syncErro:'cores da planilha: ' + e.message}); }   // lista nova (origem, assunto, motivo…) → refaz as cores
    }catch(e){ let msg = /fetch|network|load/i.test(e.message) ? 'sem conexão com o robô' : e.message;
      if(!/robô versão|sem conexão/.test(msg)){ try{ const v = (await roboChamar({acao:'ping'})).versao || 0; msg += v < LP_VER ? ` — o robô no ar é a versão ${v}: atualize para a ${LP_VER} (cole o código novo e crie uma Nova versão da implantação)` : ` (robô versão ${v})`; }catch(x){} }
      setLpEst({syncEm:Date.now(), syncErro:msg}); }
    return {enviados, alteradas, completadas:alteradas};
  })();
  try{ return await lpSyncRod; } finally{ lpSyncRod = null; }
}

/* ----- visual da planilha: cores por valor + listas suspensas (robô `leadsEstilo_`); refeito sozinho quando uma lista muda ----- */
function lpEstiloDados(){
  const motivos = OPT.assuntoLead;
  return {origens:OPT.origemLead, areas:OPT.area, motivos, etapas:OPT.statusLead, perdas:OPT.motivoPerda}; }
async function lpEstilo(forcar){
  const c = lpCfg(); if(!c.id || (!forcar && lpCorPropria())) return null;   // cores/listas do usuário: não mexe
  const dados = lpEstiloDados(), h = JSON.stringify(dados);
  if(!forcar && c.estiloHash === h) return null;
  const r = await lpRobo({leadsEstilo:{id:c.id, ...dados}});
  if(r.regras == null) throw new Error(`o robô ainda não sabe colorir a planilha — atualize-o para a versão ${LP_VER}`);
  setLpCfg({estiloHash:h}); return r;
}
/* ----- criar a planilha nova (pelo robô, no Drive do usuário) ----- */
async function lpCriar(){
  if(!(await lpVersaoOk())) throw new Error(`atualize o robô para a versão ${LP_VER} antes (cole o código novo no Apps Script, rode “autorizarPlanilhaLeads” e crie uma Nova versão da implantação)`);
  const dados = lpEstiloDados(), r = await lpRobo({leadsCriar:{nome:'Leads — escritório', ...dados}});
  setLpCfg({id:r.id, url:r.url, nome:r.nome || 'Leads — escritório', criadaEm:today(), estiloHash:JSON.stringify(dados), migr16:true}); delete db.meta.leadPlanEnv; db.meta.leadPlanEnv2 = {}; db.leads.forEach(l => { delete l.planId; }); save();
  await lpSync(true); return r;
}

/* ----- importação única da planilha antiga do marketing ----- */
const LP_ANTIGA_ST = {'em atendimento':'Em atendimento', 'aguardando retorno':'Aguardando cliente', 'contrato fechado':'Fechado', 'encerrado':'Perdido'};
function lpAntigaLinhas(r){
  const cab = (r.cab || []).map(lpNome), col = (...ns) => { for(const n of ns){ const i = cab.findIndex(h => h === n); if(i >= 0) return i; } for(const n of ns){ const i = cab.findIndex(h => h.startsWith(n)); if(i >= 0) return i; } return -1; };
  const C = {nome:col('nome'), tel:col('telefone', 'celular', 'whatsapp'), cidade:col('cidade'), data:col('data'), motivo:col('motivo da procura', 'motivo', 'assunto'), origem:col('origem'), status:col('status', 'etapa'),
    ult:col('ultimo contato'), acao:col('proxima acao'), prox:col('proximo contato'), enc:col('motivo encerramento', 'motivo da perda', 'motivo do encerramento'), obs:col('observacoes', 'obs')};
  if(C.nome < 0) throw new Error('a planilha antiga não tem a coluna “Nome” na primeira linha');
  const g = (row, k) => C[k] < 0 ? '' : String(row[C[k]] || '').trim();
  return (r.linhas || []).filter(row => g(row, 'nome')).map(row => { const stTxt = g(row, 'status'), st = LP_ANTIGA_ST[lpNome(stTxt)] || '';
    return {nome:g(row, 'nome'), telefone:g(row, 'tel'), cidade:g(row, 'cidade'), data:lpData(g(row, 'data')), motivo:g(row, 'motivo'), origem:g(row, 'origem'), stTxt, status:st || 'Em atendimento', stDesconhecido:!!stTxt && !st,
      ult:lpData(g(row, 'ult')), acao:g(row, 'acao'), prox:lpData(g(row, 'prox')), enc:g(row, 'enc'), obs:g(row, 'obs')}; });
}
function lpAntigaAplicar(linhas){
  const ix = lpIndice(), t = today(); let novos = 0, completados = 0;
  linhas.forEach(x => {
    const area = '', origem = lpOrigem(x.origem), fim = LEAD_FIM.includes(x.status);
    const ja = ix.achar(x);
    if(ja){ if(lpCompletar(ja, {telefone:x.telefone, cidade:x.cidade, origem, assunto:x.motivo, descricao:x.obs, ultimoContatoPlan:x.ult})) completados++; return; }
    let motivoPerda = '';
    if(x.status === 'Perdido' && x.enc){ motivoPerda = lpOpcao(OPT.motivoPerda, x.enc) || x.enc; if(!OPT.motivoPerda.includes(motivoPerda)) addOpcao('motivoPerda', motivoPerda); }
    const prox = !fim && x.prox && x.prox >= t ? x.prox : '';
    const l = upsert('leads', {nome:x.nome, telefone:x.telefone, cidade:x.cidade, origem, area, assunto:x.motivo, descricao:x.obs, orientacao:x.acao ? 'Próxima ação (planilha antiga): ' + x.acao : '',
      status:x.status, primeiroContato:x.data ? x.data + 'T09:00' : '', ultimoContatoPlan:x.ult, proximoContato:prox, lembrete:true, msgContato:'', motivoPerda,
      fechadoEm:fim ? (x.ult || x.data || t) : '', planOrigem:'antiga', ...(x.status === 'Follow-up' ? {etapaAntesFU:''} : {})});
    if(prox) sincronizarLembreteLead(byId('leads', l.id));
    ix.add(l); novos++; });
  save(); return {novos, completados};
}
async function lpImportarAntiga(url){
  const id = lpIdDe(url); if(!id) throw new Error('cole o link da planilha antiga (docs.google.com/spreadsheets/d/…)');
  const r = await lpRobo({leadsLerTudo:{id}}), linhas = lpAntigaLinhas(r), ix = lpIndice();
  const ja = linhas.filter(x => ix.achar(x)).length, porSt = {}; linhas.forEach(x => { porSt[x.status] = (porSt[x.status] || 0) + 1; });
  const desc = [...new Set(linhas.filter(x => x.stDesconhecido).map(x => x.stTxt))];
  return {nome:r.nome || '', linhas, total:linhas.length, ja, novos:linhas.length - ja, porSt, desc, id};
}

/* ----- tela: Leads › 📊 Planilha ----- */
function formLeadPlan(){
  const c = lpCfg(), e = lpEst(), fu = leadFUCfg(), quando = ms => ms ? new Date(ms).toLocaleString('pt-BR', {dateStyle:'short', timeStyle:'short'}) : '—';
  const sit = c.id ? `<div class="small">📊 <b>${esc(c.nome || 'Planilha de leads')}</b> · <a href="${esc(c.url || 'https://docs.google.com/spreadsheets/d/' + c.id)}" target="_blank" rel="noopener">abrir a planilha ↗</a></div>
      <div class="small muted">Última busca: ${quando(e.ult)}${e.novos ? ` · ${e.novos} novo(s)` : ''}${e.erro ? ` · <span style="color:var(--bad)">⚠️ ${esc(e.erro)}</span>` : ''} · planilha atualizada pelo sistema: ${quando(e.syncEm)}${e.syncErro ? ` · <span style="color:var(--bad)">⚠️ ${esc(e.syncErro)}</span>` : ''}</div>${e.syncAviso ? `<div class="small lpAviso" style="color:var(--warn);margin-top:4px">⚠️ ${esc(e.syncAviso)}</div>` : ''}`
    : `<div class="small">Ainda não há planilha ligada. Crie a planilha nova no seu Google Drive (com as colunas combinadas, listas suspensas e a parte cinza do sistema) e depois compartilhe com o marketing.</div>`;
  openForm({title:'📊 Planilha de leads (marketing)', data:{url:c.url || '', corPropria:lpCorPropria(), antiga:'', fuDias:fu.dias.join(', '), fuMax:fu.max},
    fields:[{type:'html', html:`<div class="lpSit" style="margin:-4px 0 10px">${sit}</div>
      <div class="small muted" style="margin-bottom:8px">Como funciona: cada linha nova (com Nome) vira um lead em “Em atendimento”, com a tarefa “📞 Primeiro contato” para o mesmo dia. Telefone igual a um lead que já existe não duplica. As colunas cinza (Etapa, Último contato, Próximo contato, Motivo da perda, No sistema) são atualizadas pelo sistema. “Assunto” vale como “Motivo da procura”. Precisa do robô do Google na versão ${LP_VER}.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px">${c.id ? '<button type="button" class="btn primary" id="lpBuscar">📥 Buscar leads agora</button><button type="button" class="btn" id="lpEnviar">🔄 Atualizar a planilha agora</button>' + (lpCorPropria() ? '' : '<button type="button" class="btn" id="lpCores" title="Cores por etapa, origem, área, motivo da procura e motivo da perda; listas suspensas; colunas centralizadas">🎨 Refazer cores e listas</button>') : '<button type="button" class="btn primary" id="lpCriar">✨ Criar a planilha nova no meu Drive</button>'}</div>`},
      {type:'grupo', label:'🔗 Usar uma planilha que já existe', fechado:!!c.id},
      {k:'url', label:'Link da planilha de leads', full:true, ph:'https://docs.google.com/spreadsheets/d/…'},
      {type:'html', html:'<div class="small muted">A primeira linha precisa ter os títulos (Nome, Telefone, Assunto ou Motivo da procura, … e “ID (não mexer)”, que pode ficar oculta). A planilha criada pelo botão acima já vem pronta.</div>'},
      {k:'corPropria', label:'🎨 Manter as cores, listas suspensas e o cabeçalho da minha planilha (o sistema só preenche os dados)', type:'check', full:true},
      {type:'html', html:'<div class="small muted">Desmarcado: o sistema pinta a planilha com as cores dele e refaz as listas sempre que uma lista do app muda (apaga as regras de cor que você criou).</div>'},
      {type:'grupo', label:'📦 Importar a planilha antiga do marketing (uma vez)', fechado:!!c.antigaEm},
      ...(c.antigaEm ? [{type:'html', html:`<div class="small">✔ Importada em ${fmtD(c.antigaEm)}. Importar de novo não duplica (telefone igual = mesmo lead).</div>`}] : []),
      {k:'antiga', label:'Link da planilha antiga', full:true, ph:'https://docs.google.com/spreadsheets/d/…'},
      {type:'html', html:'<div class="small muted">Status de lá → etapa daqui: em atendimento → Em atendimento · aguardando retorno → Aguardando cliente · contrato fechado → Fechado · encerrado → Perdido (motivo do encerramento vira o motivo da perda). Quem já está no sistema não é duplicado: só os campos vazios são completados. Backup automático antes.</div><button type="button" class="btn" id="lpAntiga" style="margin-top:6px">🔎 Ver prévia da importação</button><div class="lpPrev small" style="margin-top:8px"></div>'},
      {type:'grupo', label:'🔁 Follow-up (lead que não responde)', fechado:true},
      {k:'fuDias', label:'Dias até “ver se respondeu” (1ª, 2ª, 3ª… verificação)', ph:'2, 5, 10'},
      {k:'fuMax', label:'Tentativas sem resposta antes de sugerir “Perdido”', type:'number'},
      {type:'grupo', fim:true}],
    after: f => {
      const bt = (id, fn) => { const b = f.querySelector('#' + id); if(!b) return; b.onclick = async () => { const t = b.textContent; b.disabled = true; b.textContent = '⏳ aguarde…';
        try{ await fn(); }catch(e){ toast('⚠️ ' + e.message); } finally{ b.disabled = false; b.textContent = t; } }; };
      bt('lpCriar', async () => { const r = await lpCriar(); toast('✨ Planilha criada no seu Drive — compartilhe com o marketing'); closeModal(); window.open(r.url, '_blank', 'noopener'); formLeadPlan(); });
      bt('lpBuscar', async () => { await lpBuscar('manual'); closeModal(); formLeadPlan(); });
      bt('lpCores', async () => { const r = await lpEstilo(true); toast(`🎨 Planilha colorida (${r.regras} regra(s) de cor)`); });
      bt('lpEnviar', async () => { const r = await lpSync(true, true); toast(lpEst().syncErro ? '⚠️ ' + lpEst().syncErro : `🔄 Planilha atualizada (${r.enviados} lead(s)${r.completadas ? ` · ${r.completadas} célula(s) vazia(s) completada(s)` : ''})${lpEst().syncAviso ? ' — veja o aviso sobre as listas' : ''}`); closeModal(); formLeadPlan(); });
      bt('lpAntiga', async () => {
        const pv = await lpImportarAntiga(f.elements.antiga.value), box = f.querySelector('.lpPrev');
        box.innerHTML = `<div class="card" style="padding:10px"><b>${esc(pv.nome || 'Planilha antiga')}</b>: ${pv.total} lead(s) · <b>${pv.novos}</b> novo(s) · ${pv.ja} já no sistema (só completa o que estiver vazio)<br>
          ${Object.entries(pv.porSt).map(([k, v]) => `${esc(k)}: ${v}`).join(' · ')}${pv.desc.length ? `<br><span style="color:var(--warn)">Status sem correspondência (entram como Em atendimento): ${pv.desc.map(esc).join(', ')}</span>` : ''}
          <div style="margin-top:8px"><button type="button" class="btn primary" id="lpAntigaOk">📦 Importar ${pv.novos} lead(s)</button></div></div>`;
        box.querySelector('#lpAntigaOk').onclick = async ev => { ev.target.disabled = true;
          if(typeof bkDoTexto === 'function') await bkDoTexto(JSON.stringify(db), 'antes de importar a planilha antiga de leads');
          const r = lpAntigaAplicar(pv.linhas); setLpCfg({antigaEm:today(), antigaId:pv.id});
          toast(`📦 ${r.novos} lead(s) importado(s)${r.completados ? ` · ${r.completados} completado(s)` : ''}`); lpSyncAgendar(1000); closeModal(); render(); };
      });
    },
    onSave: out => {
      const dias = String(out.fuDias || '').split(/[^\d]+/).map(n => parseInt(n, 10)).filter(n => n > 0).slice(0, 10);
      db.meta.leadFU = {dias:dias.length ? dias : [2, 5, 10], max:Math.max(1, parseInt(out.fuMax, 10) || 3)};
      const sist = !out.corPropria, mudouCor = sist !== (lpCfg().corSistema === true);
      if(mudouCor) setLpCfg({corSistema:sist, estiloHash:''});
      const id = lpIdDe(out.url);
      if(out.url && !id){ toast('⚠️ Link da planilha não reconhecido'); return false; }
      if(id && id !== lpCfg().id){ setLpCfg({id, url:out.url.trim(), nome:'', criadaEm:'', estiloHash:'', migr16:true}); delete db.meta.leadPlanEnv; db.meta.leadPlanEnv2 = {}; db.leads.forEach(l => { delete l.planId; }); setTimeout(() => lpBuscar('manual'), 300); }
      else if(!out.url && lpCfg().id && !lpCfg().criadaEm && confirm('Desligar a planilha de leads? (a planilha continua no Drive)')) setLpCfg({id:'', url:'', nome:''});
      if(mudouCor && sist && lpCfg().id && !(id && id !== c.id)) lpEstilo(true).catch(e => toast('⚠️ Cores da planilha: ' + e.message));
      save(); toast('Salvo'); }
  });
}

/* ----- ligações com o resto do sistema ----- */
A.leadPlan = () => formLeadPlan();
A.leadVer = d => formLeadVer(d.id, d.r);
// conversa registrada com o lead por outro caminho (ex.: “Registrar contato”): ele respondeu → some a verificação “ver se respondeu” pendente
function lpLeadRespondeu(leadId){
  const l = byId('leads', leadId); if(!l) return;
  const pend = db.prazos.filter(p => p.leadId === leadId && p.leadVer && !p.concluido); if(!pend.length) return;
  pend.forEach(p => removeItem('prazos', p.id));
  upsert('leads', {id:l.id, semResposta:0, ...(pend.some(p => p.id === l.prazoId) ? {prazoId:'', proximoContato:'', contatoTipo:''} : {})});
  toast('💬 Conversa registrada — a verificação “ver se respondeu” foi retirada da agenda');
}
{ const orig = upsert; upsert = function(c, obj){
    const novaConv = c === 'conversas' && obj && obj.leadId && !(obj.id && byId('conversas', obj.id));
    const doLead = c === 'leads' || (c === 'conversas' && obj && obj.leadId) || (c === 'prazos' && obj && (obj.leadId || (obj.id && byId('prazos', obj.id)?.leadId)));
    const r = orig(c, obj);
    if(novaConv && !obj.leadForm) setTimeout(() => lpLeadRespondeu(obj.leadId), 0);
    if(doLead) lpSyncAgendar();
    return r; }; }
// funil no celular: tocar no título da coluna mostra o significado da etapa
document.addEventListener('click', e => { const h = e.target.closest('.kcol h3[title]'); if(h && h.title && !e.target.closest('select,button')) toast('ℹ️ ' + h.title); });
// busca automática: ao abrir o app e a cada 10 minutos com o app aberto (e ao voltar para ele)
setTimeout(() => lpBuscar('auto'), 9000);
setInterval(() => { if(!document.hidden) lpBuscar('auto'); }, 10 * 60000);
document.addEventListener('visibilitychange', () => { if(!document.hidden && Date.now() - (lpEst().ult || 0) > 5 * 60000) lpBuscar('auto'); });
