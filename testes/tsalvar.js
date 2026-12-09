// Gravação: conexão do IndexedDB perdida (iPhone em segundo plano), alterações feitas durante a sincronização com o Dropbox
// e aparelho que abre com dados mais antigos que o último envio dele ao Dropbox.
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext();await ctx.route('https://**',r=>r.abort());
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
const U='file://'+require('path').resolve(__dirname,'..','index.html');await p.goto(U);await p.waitForTimeout(500);
const ok=(c,m)=>{if(!c)errs.push(m);};
// 1) dados grandes (só no IndexedDB) + conexão fechada pelo sistema: a gravação abre outra conexão e não perde nada
await p.evaluate(()=>{for(let i=0;i<9000;i++)db.monitor.push({id:uid(),tipo:'publicacao',numero:'1',data:today(),titulo:'Intimação',texto:'Texto longo da publicação '.repeat(40)});save();});
await p.waitForTimeout(1500);
ok(await p.evaluate(()=>ARM.falhaLS),'esperava dados grandes demais para o localStorage');
await p.evaluate(()=>{ARM.conn.close();upsert('financeiro',{descricao:'Lançamento após conexão perdida',valor:100,natureza:'entrada',vencimento:today()});});
await p.waitForTimeout(1500);
ok(!(await p.evaluate(()=>ARM.erro)),'erro de gravação ficou: '+await p.evaluate(()=>ARM.erro));
await p.reload();await p.waitForTimeout(2000);
ok(await p.evaluate(()=>db.financeiro.some(l=>l.descricao==='Lançamento após conexão perdida')),'lançamento perdido após conexão fechada');
// 2) data de atualização sempre avança, mesmo com relógio atrasado
const avanca=await p.evaluate(()=>{db.meta.updated='2099-01-01T00:00:00.000Z';save();return db.meta.updated>'2099-01-01T00:00:00.000Z';});
ok(avanca,'meta.updated não avançou');
await p.evaluate(()=>{db.monitor=[];db.meta.updated=new Date().toISOString();save();});await p.waitForTimeout(800);
// Dropbox simulado
await p.evaluate(()=>{
  window.R={rev:'r1',data:null,demora:0,ups:0};
  window.driveAtivo=()=>true;setDriveCfg({ativo:true,refresh:'x',at:'x',exp:Date.now()+1e9});
  window.dbx=async(url,{arg,body}={})=>{
    if(/get_metadata/.test(url)){if(!R.data)throw Object.assign(new Error('nf'),{code:'409',summary:'path/not_found/'});return{json:async()=>({rev:R.rev})};}
    if(/download/.test(url))return{text:async()=>JSON.stringify(R.data)};
    if(/upload/.test(url)){if(R.demora)await new Promise(r=>setTimeout(r,R.demora));R.data=JSON.parse(body);R.rev='r'+(++R.ups+1);return{json:async()=>({rev:R.rev})};}
  };
});
// 3) alteração feita enquanto a sincronização envia (outro aparelho tinha mudado o Dropbox): não some
await p.evaluate(async()=>{setDirty(true);await driveSync('teste');});
const r3=await p.evaluate(async()=>{
  const rem=JSON.parse(JSON.stringify(R.data));rem.pessoas.push({id:'outroAparelho',nome:'Cliente do outro aparelho',tipo:'Cliente'});R.data=rem;R.rev='rX';
  upsert('pessoas',{nome:'Local antes',tipo:'Cliente'});setDirty(true);R.demora=400;
  const s=driveSync('teste');await new Promise(r=>setTimeout(r,150));
  upsert('financeiro',{descricao:'Lançado durante a sincronização',valor:50,natureza:'entrada',vencimento:today()});
  await s;R.demora=0;
  return{fin:db.financeiro.some(l=>l.descricao==='Lançado durante a sincronização'),outro:db.pessoas.some(x=>x.id==='outroAparelho'),local:db.pessoas.some(x=>x.nome==='Local antes'),dirty:isDirty()};
});
ok(r3.fin,'lançamento feito durante a sincronização foi descartado');ok(r3.outro&&r3.local,'junção perdeu registros '+JSON.stringify(r3));ok(r3.dirty,'alteração durante a sincronização não ficou pendente');
await p.evaluate(async()=>{await driveSync('teste');});
ok(await p.evaluate(()=>R.data.financeiro.some(l=>l.descricao==='Lançado durante a sincronização')),'lançamento não foi ao Dropbox na sincronização seguinte');
// 4) aparelho abre atrasado (a última gravação local falhou, mas foi ao Dropbox): baixa e junta em vez de sobrescrever o Dropbox
const r4=await p.evaluate(async()=>{
  await driveSync('teste');
  const novoRem=JSON.parse(JSON.stringify(R.data));novoRem.financeiro.push({id:'soNoDropbox',descricao:'Só no Dropbox',valor:10,natureza:'entrada',vencimento:today()});
  novoRem.meta.updated=new Date(Date.now()+60000).toISOString();
  const r=await remoteUpload(novoRem,R.rev);setDriveCfg({rev:r.rev,upd:novoRem.meta.updated});   // como se este aparelho tivesse enviado e não gravado localmente
  const atr=driveChecarAtraso();
  upsert('pessoas',{nome:'Editado depois de abrir',tipo:'Cliente'});setDirty(true);   // editou antes da sincronização (sem internet, por ex.)
  await driveSync('teste');
  return{atr,local:db.financeiro.some(l=>l.id==='soNoDropbox'),edit:db.pessoas.some(x=>x.nome==='Editado depois de abrir'),
    rem:R.data.financeiro.some(l=>l.id==='soNoDropbox')&&R.data.pessoas.some(x=>x.nome==='Editado depois de abrir'),flag:!!driveCfg().atrasado};
});
ok(r4.atr,'atraso não detectado');ok(r4.local,'registro do Dropbox não voltou ao aparelho atrasado');ok(r4.edit,'edição local perdida');ok(r4.rem,'Dropbox perdeu dados '+JSON.stringify(r4));ok(!r4.flag,'marca de atraso não foi limpa');
// 5) aparelho em dia não é marcado como atrasado
ok(!(await p.evaluate(()=>{drive.atrasado=null;return driveChecarAtraso();})),'aparelho em dia marcado como atrasado');
console.log('ERROS',errs);await b.close();})();
