# Testes automáticos

`./rodar.sh` roda todos. Os dados usados (`seed2.js`) são fictícios.

- `tperf.js` — desempenho com volume grande (rodar à parte: `node tperf.js`; `DOM=1` conta elementos; `PERF=painel,processos` mostra o perfil).
- `tcel.js` — todas as telas e formulários no tamanho de celular (`FOTOS=1` salva as imagens na pasta temporária).
- `tarm.js` — gravação no aparelho (dados grandes no IndexedDB, recarregar, fechar logo após editar).
- `tsalvar.js` — gravação com o banco do aparelho fechado pelo sistema (reabre e tenta de novo), alterações feitas durante a sincronização com o Dropbox e aparelho que abre atrasado em relação ao Dropbox.
- `tbk.js` — backups automáticos, cópia antes de exclusão em massa, alerta, restaurar e desfazer, retenção.
- `tvinc.js` — vínculos: renomear opções reflete nos workflows e configurações; verificação do sistema.
- `taudgcal.js` — audiência na Google Agenda: título pasta - subtipo - cliente, agenda “Audiências”, presencial × online, descrição completa.
- `tlembeu.js` — lembretes de WhatsApp: “eu mesmo” (cadastro “sou eu”), vários contatos, enviado fica riscado com desfazer/editar.
- `taparencia.js` — paletas de cores (5 × claro/escuro), ajustes de fundo/menu/destaque/botões, ícones discretos, contraste de todas as combinações, impressão em branco.
- `tinicio.js` — tela inicial: ✏️ Personalizar telas (abas tela inicial / menu lateral), prazos × 📞 contatos (lead uma vez só, testemunha, outros tipos), ⚖️ Aguardando julgamento (em pauta / concluso há N dias), indicador e filtro “a distribuir”, sugestão de pauta pelas publicações, vínculo das situações na Verificação.
- `tmodhon.js` — modelos de honorários: criar, editar, ordenar (▲▼), excluir, escolha pelo id, aplicar sem mudar contratos antigos, área na Verificação, celular.
- `tagendaatr.js` — tela inicial: atrasados na Agenda do dia (vermelho) antes dos do dia (laranja), cores dos quadros, sessão em julgamento em verde, financeiro vencido em destaque, Pauta do dia em retrato com os vencidos primeiro, celular.
- `tpubandamento.js` — “Registrar andamento” da publicação: descrição sem as quebras fixas do DJEN/Recorte, links de audiência inteiros e clicáveis (também nos andamentos antigos).
- `tmovfluido.js` — movimentação do tribunal (inteiro teor pelo navegador): sem palavras uma por linha nem frases picadas, cabeçalho e itens mantidos, links inteiros (tela, andamento novo e já gravado).
- `trepproc.js` — ficha do processo: parte menor/incapaz mostra o representante legal (do cadastro e o incluído no processo como “Representante legal de…”).
- `tfixo.js` — barra fixa das listas (título, pesquisa e opções presos no topo ao rolar; no celular encolhe para só a pesquisa) e fonte 12 pt na impressão/Word das publicações.
- `tcmpficha.js` — 🖨️ ficha do compromisso com os dados do processo: botão na Agenda, na aba do processo (item e seção) e no cliente; seleção múltipla da Agenda (uma ficha por página); logo no cabeçalho; Word (MHTML com a imagem); celular.
- `tleadplan.js` — leads × planilha do Google (o código do robô roda simulado num vm): criar a planilha, linha nova → lead + “Primeiro contato”, telefone igual não duplica, acompanhamento na planilha, follow-up (mandei mensagem → ver se respondeu → não respondeu ×3 → Perdido), reunião na Agenda, importação da planilha antiga, 390 px. `tleadcumprido.js` cobre as etapas novas e a migração.
- `tmesclar.js` — converter lead em cliente: “já está cadastrado?” (sugere a ficha pelo telefone/nome, liga sem duplicar, ou cria a ficha) · mesclar fichas duplicadas: sugestões, todos os vínculos passam, dados vazios completados, nº de processo repetido renumerado, backup antes, busca pela pasta antiga; 390 px.
- `tnavhist.js` — “🌐 Histórico completo pelo navegador” na aba Andamentos: instruções e tela de retorno (`#/navegador/<id>`) só daquele processo; linhas de outros processos são ignoradas; a rodada geral continua igual; 390 px.
- `tandordem.js` — movimentações do mesmo dia na ordem do site do tribunal (`ordem` gravado por `navOrdemSite`, lista mais recente primeiro ou mais antiga primeiro; `byAndDesc` em base.js); colar de novo acerta as já registradas.
- `ttitulo.js` — título das telas: nome comprido quebra linha e os botões ficam no mesmo lugar (computador e celular).
- `tlistaform.js` — ✏️ ao lado do ＋ nas listas dos formulários: edita a lista por cima do cadastro (renomear segue nos registros e no campo, ocultar, excluir, ordem, repetida recusada, Esc fecha só a janelinha), combo e select; 390 px.
- `trecursos.js` — ⚖️ recursos do processo: linhas no cadastro com ＋/✏️ das listas, recurso em curso (chip, filtro, seção da ficha), sugestões pelas publicações/andamentos (classe do DJEN, denegado, negar provimento, remessa ao TST, “prazo para interposição” não conta), ignorar, renomear tipo, Verificação, gatilho de workflow; 390 px.
- `twf.js` — workflows. Demais: compromissos, seleção em lote, processos, pessoas, novidades.
