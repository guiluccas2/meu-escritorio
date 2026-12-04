/* =========================================================
   Mesclar fichas de clientes/partes duplicadas (Clientes e partes › 🔀 Mesclar duplicados; ficha › 🔀 Mesclar)
   · a ficha “que fica” recebe o que a outra tem e ela não (campos vazios, telefones, contas, tags, representantes);
     observações e e-mail diferentes ficam anotados nas observações; pasta antiga em p.mescladoDe (busca acha)
   · todo vínculo com a ficha juntada (processos, partes, testemunhas, conversas, compromissos, financeiro, acordos,
     leads, horas, links de cadastro, workflows, configurações…) passa para a que fica — troca genérica do id em todo o db
   · processos/serviços que vieram dela ganham número novo se o da pasta já existir (código antigo em p.codAnterior)
   · backup automático antes (bkDoTexto). Os arquivos no Google Drive da pasta antiga não são movidos (aviso no fim).
   ========================================================= */
const MESC_IGNORA = new Set(['id', 'criadoEm', 'souEu', 'mescladoDe']);
const mescVazio = v => v == null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
const mescNome = s => norm_s(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

// pares que parecem a mesma pessoa: mesmo CPF/CNPJ, mesmo nome, mesmo telefone (8 últimos dígitos) ou mesmo e-mail
function mescParecidos(lim = 30){
  const grupos = new Map(), add = (k, id) => { if(!k) return; (grupos.get(k) || grupos.set(k, []).get(k)).push(id); };
  db.pessoas.forEach(p => { const d = digits(p.doc); if(d.length >= 11) add('d' + d, p.id);
    const n = mescNome(p.nome); if(n.length > 3) add('n' + n, p.id);
    new Set(telsDe(p).map(t => digits(t.numero).slice(-8)).filter(t => t.length === 8)).forEach(t => add('t' + t, p.id));
    const e = String(p.email || '').trim().toLowerCase(); if(e.includes('@')) add('e' + e, p.id); });
  const pares = new Map(), POR = {d:'CPF/CNPJ', n:'nome', t:'telefone', e:'e-mail'};
  grupos.forEach((ids, k) => { const u = [...new Set(ids)]; if(u.length < 2 || u.length > 6) return;
    for(let i = 0; i < u.length; i++) for(let j = i + 1; j < u.length; j++){ const ch = [u[i], u[j]].sort().join('|'), r = pares.get(ch) || pares.set(ch, {a:u[i], b:u[j], por:new Set()}).get(ch); r.por.add(POR[k[0]]); } });
  return [...pares.values()].sort((x, y) => y.por.size - x.por.size).slice(0, lim);
}
// quanto cada ficha tem ligado a ela (para a pessoa decidir qual fica)
function mescResumo(id){
  const n = (c, f) => db[c].filter(f).length;
  return {proc:n('processos', x => !x.servico && envolve(x, id)), serv:n('processos', x => x.servico && (x.clienteId === id || x.devedorId === id)),
    conv:n('conversas', x => x.pessoaId === id), comp:n('prazos', x => x.pessoaId === id), fin:n('financeiro', x => x.pessoaId === id)};
}
// campos preenchidos nas duas fichas com valores diferentes (o da ficha que fica prevalece)
function mescConflitos(a, b){
  const lbl = {nome:'Nome', doc:'CPF/CNPJ', rg:'RG', email:'E-mail', telefone:'Telefone', pasta:'Pasta', tipo:'Tipo', nascimento:'Nascimento', endereco:'Endereço', mae:'Mãe', natureza:'Pessoa'};
  return Object.keys(lbl).filter(k => !mescVazio(a[k]) && !mescVazio(b[k]) && (k === 'doc' || k === 'telefone' ? digits(a[k]) !== digits(b[k]) : mescNome(a[k]) !== mescNome(b[k]))).map(k => ({k, t:lbl[k], a:a[k], b:b[k]}));
}
// troca o id em qualquer lugar do db (valores e chaves de objeto) — ids são UUID, não há colisão com outros textos
function mescTrocarId(o, de, para){
  if(Array.isArray(o)){ for(let i = 0; i < o.length; i++){ if(o[i] === de) o[i] = para; else if(o[i] && typeof o[i] === 'object') mescTrocarId(o[i], de, para); } return; }
  for(const k of Object.keys(o)){ let v = o[k];
    if(v === de) o[k] = v = para; else if(v && typeof v === 'object') mescTrocarId(v, de, para);
    if(k === de){ if(!(para in o)) o[para] = v; delete o[k]; } }
}
function pessoaMesclar(manterId, juntarId){
  const a = byId('pessoas', manterId), b = byId('pessoas', juntarId); if(!a || !b || a.id === b.id) return null;
  if(typeof bkDoTexto === 'function') bkDoTexto(JSON.stringify(db), 'antes de mesclar ' + b.nome + ' em ' + a.nome);
  const r = {...a}, dig = t => digits(t.numero);
  // 1) dados da ficha juntada que a outra não tem
  for(const k of Object.keys(b)){ if(MESC_IGNORA.has(k) || mescVazio(b[k])) continue;
    if(mescVazio(r[k])){ r[k] = JSON.parse(JSON.stringify(b[k])); continue; }
    if(k === 'telefones'){ const tem = new Set(telsDe(r).map(dig)); r.telefones = [...r.telefones, ...b.telefones.filter(t => !tem.has(dig(t)))]; }
    else if(k === 'tags') r.tags = [...new Set([...r.tags, ...b.tags])];
    else if(k === 'representantes'){ const tem = new Set(r.representantes.map(x => x.pessoaId)); r.representantes = [...r.representantes, ...b.representantes.filter(x => !tem.has(x.pessoaId))]; }
    else if(k === 'contas'){ const tem = new Set(r.contas.map(x => JSON.stringify(x))); r.contas = [...r.contas, ...b.contas.filter(x => !tem.has(JSON.stringify(x)))]; }
    else if(k === 'extra' && typeof b.extra === 'object'){ r.extra = {...r.extra}; Object.keys(b.extra).forEach(c => { if(mescVazio(r.extra[c])) r.extra[c] = b.extra[c]; }); }
    else if(k === 'obs' && mescNome(r.obs) !== mescNome(b.obs)) r.obs = r.obs + '\n\n— Da ficha juntada (' + b.nome + '): ' + b.obs;
    else if(k === 'telefone' && !telsDe(r).some(t => dig(t) === digits(b.telefone))) r.telefones = [...(r.telefones || []), {tipo:'Outro', numero:b.telefone}];
    else if(k === 'email' && String(r.email).trim().toLowerCase() !== String(b.email).trim().toLowerCase()) r.obs = (r.obs ? r.obs + '\n' : '') + 'Outro e-mail (ficha juntada): ' + b.email; }
  if(b.souEu) r.souEu = true;
  r.mescladoDe = [...(a.mescladoDe || []), ...(b.mescladoDe || []), {nome:b.nome, pasta:b.pasta || '', doc:b.doc || '', em:today()}];
  // 2) processos/serviços que eram da ficha juntada: número livre na pasta que fica
  const veio = db.processos.filter(p => p.clienteId === b.id).map(p => ({p, cod:procCode(p)}));
  // 3) todos os vínculos passam para a ficha que fica
  db.pessoas = db.pessoas.filter(x => x.id !== b.id);
  for(const c of Object.keys(db)) if(db[c] && typeof db[c] === 'object') mescTrocarId(db[c], b.id, a.id);
  mescTrocarId(r, b.id, a.id); r.representantes = (r.representantes || []).filter((x, i, l) => x.pessoaId !== a.id && l.findIndex(y => y.pessoaId === x.pessoaId) === i);
  db.processos.forEach(p => { if(p.partes) p.partes = p.partes.filter((x, i, l) => l.findIndex(y => y.pessoaId === x.pessoaId && y.polo === x.polo) === i);
    if(p.testemunhas) p.testemunhas = p.testemunhas.filter((x, i, l) => !x.pessoaId || l.findIndex(y => y.pessoaId === x.pessoaId) === i); });
  let renum = 0;
  veio.forEach(({p, cod}) => { if(p.servico){ if(db.processos.some(x => x !== p && x.servico && x.clienteId === a.id && String(x.seqServ) === String(p.seqServ))){ p.seqServ = nextSeqServ(a.id, p.id); renum++; } }
    else if(db.processos.some(x => x !== p && !x.servico && x.clienteId === a.id && String(x.seq) === String(p.seq))){ p.seq = nextSeq(a.id, p.id); renum++; }
    if(cod && b.pasta !== a.pasta) p.codAnterior = cod; });
  upsert('pessoas', r); save();
  return {nome:r.nome, procs:veio.length, renum, pastaAntiga:b.pasta && b.pasta !== r.pasta ? b.pasta : ''};
}
function formMesclar(pre = {}){
  if(db.pessoas.length < 2) return toast('É preciso ter ao menos duas fichas');
  const par = mescParecidos(), nm = id => esc(pessoaNome(id)), pa = id => { const p = byId('pessoas', id); return p?.pasta ? ` <span class="muted">(${esc(p.pasta)})</span>` : ''; };
  openForm({title:'🔀 Mesclar fichas duplicadas', data:{manter:pre.manter || '', juntar:pre.juntar || ''}, fields:[
    {type:'html', html:`<div class="small muted" style="margin:-4px 0 10px">A ficha juntada <b>deixa de existir</b>: processos, atendimentos, compromissos, financeiro e leads passam para a ficha que fica, e ela recebe os dados que não tinha. Um backup é feito antes.</div>${par.length ? `<div class="small" style="margin-bottom:10px"><b>🔎 Possíveis duplicados</b>${par.map(x => `<div class="mescPar" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:4px 0;border-bottom:1px solid var(--line)"><span style="flex:1;min-width:0">${nm(x.a)}${pa(x.a)} ↔ ${nm(x.b)}${pa(x.b)} <span class="muted">· ${[...x.por].join(', ')}</span></span><button type="button" class="mini" data-ma="${x.a}" data-mb="${x.b}">usar</button></div>`).join('')}</div>` : ''}`},
    {k:'manter', label:'Ficha que fica', type:'select', full:true, options:pessoasOpts, req:true, emptyLabel:'— escolha —'},
    {k:'juntar', label:'Ficha que será juntada a ela (e apagada)', type:'select', full:true, options:pessoasOpts, req:true, emptyLabel:'— escolha —'},
    {type:'html', html:'<div id="mescPrev" class="small"></div>'}],
    after: f => {
      const prev = f.querySelector('#mescPrev');
      const lin = (id, t) => { const s = mescResumo(id); return `<div>${t}: <b>${nm(id)}</b>${pa(id)} — ${s.proc} processo(s), ${s.serv} serviço(s), ${s.conv} atendimento(s), ${s.comp} compromisso(s), ${s.fin} lançamento(s)</div>`; };
      const upd = () => { const m = f.elements.manter.value, j = f.elements.juntar.value; if(!m || !j){ prev.innerHTML = ''; return; }
        if(m === j){ prev.innerHTML = '<span style="color:var(--bad)">Escolha duas fichas diferentes.</span>'; return; }
        const cf = mescConflitos(byId('pessoas', m), byId('pessoas', j));
        prev.innerHTML = `<div class="card" style="padding:8px;margin:6px 0">${lin(m, '✔ Fica')}${lin(j, '➜ Juntada')}</div>${cf.length ? `<div class="mescConf" style="color:var(--warn)">⚠️ Dados diferentes nas duas — fica o da primeira:<br>${cf.map(c => `${c.t}: <b>${esc(c.a)}</b> × ${esc(c.b)}`).join('<br>')}${cf.some(c => c.k === 'doc') ? '<br><b>CPF/CNPJ diferentes: confira se é mesmo a mesma pessoa.</b>' : ''}</div>` : ''}`; };
      f.elements.manter.addEventListener('change', upd); f.elements.juntar.addEventListener('change', upd);
      f.querySelectorAll('[data-ma]').forEach(bt => bt.onclick = () => { const a = byId('pessoas', bt.dataset.ma), b = byId('pessoas', bt.dataset.mb), sa = mescResumo(a.id), sb = mescResumo(b.id);
        const peso = (p, s) => s.proc * 5 + s.serv * 5 + s.conv + s.fin + (p.pasta ? 3 : 0) + Object.values(p).filter(v => !mescVazio(v)).length / 10;
        const [m, j] = peso(b, sb) > peso(a, sa) ? [b, a] : [a, b]; f.elements.manter.value = m.id; f.elements.juntar.value = j.id; upd(); });
      upd(); },
    onSave: out => {
      if(out.manter === out.juntar) return toast('Escolha duas fichas diferentes'), false;
      const a = byId('pessoas', out.manter), b = byId('pessoas', out.juntar); if(!a || !b) return false;
      const cf = mescConflitos(a, b);
      if(!confirm(`Juntar “${b.nome}” em “${a.nome}”?\n\nA ficha “${b.nome}” será apagada e tudo o que está ligado a ela passa para “${a.nome}”.${cf.some(c => c.k === 'doc') ? '\n\n⚠️ Os CPF/CNPJ são diferentes.' : ''}\n\nUm backup é feito antes.`)) return false;
      const res = pessoaMesclar(a.id, b.id); if(!res) return false;
      toast(`🔀 Fichas mescladas em ${res.nome}`);
      if(res.renum || res.pastaAntiga) setTimeout(() => alert(`Fichas mescladas.${res.renum ? `\n\n${res.renum} processo(s)/serviço(s) ganharam número novo na pasta (o código antigo fica anotado no processo).` : ''}${res.pastaAntiga ? `\n\nOs arquivos da pasta ${res.pastaAntiga} no Google Drive não são movidos: se quiser, mova-os para a pasta da ficha que ficou.` : ''}`), 300);
      setTimeout(() => go('#/pessoa/' + a.id), 50); } });
}
Object.assign(A, {
  pesMesclar: d => formMesclar(d.id ? {manter:d.id} : {}),
});
