const STORAGE_KEY = "album_reino_respeito_50_v1";
let paginaAtual = Number(localStorage.getItem("rr_pagina_36") || 1);

function estadoInicial(){
  return {
    album:{},
    pacotes:2,
    repetidas:0,
    historico:[],
    simuladosFeitos:[],
    desafioFeito:false,
    conclusaoRegistrada:false,
    codigoConfirmacao:null
  };
}
let estado = carregar();

const albumAudio = {
  fundo: new Audio("audio/fundo.mp3"),
  click: new Audio("audio/click.mp3"),
  page: new Audio("audio/swipe.mp3"),
  pack: new Audio("audio/sparkle.mp3"),
  sticker: new Audio("audio/click.mp3"),
  erro: new Audio("audio/erro.mp3"),
  vitoria: new Audio("audio/vitoria.mp3"),
  acerto: new Audio("audio/acerto.mp3"),
  erroSim: new Audio("audio/erro-simulado.mp3"),
  presente: new Audio("audio/presente.mp3"),
  conquista: new Audio("audio/conquista.mp3")
};
/* som de presente/conquista: toca sempre que o volume não estiver no zero (como os sons dos simulados) */
function somPremio(nome, vol){ try{ const v = volumeGeral(); if(v <= 0) return; const a = albumAudio[nome]; a.currentTime = 0; a.volume = Math.min(1, (vol || .8) * v); a.play().catch(()=>{}); }catch(e){} }
function volumeGeral(){ const v = parseFloat(localStorage.getItem("rr_volume")); return isNaN(v) ? 0.5 : Math.min(1, Math.max(0, v)); }
function definirVolume(v){
  localStorage.setItem("rr_volume", String(v));
  try{ albumAudio.fundo.volume = 0.14 * volumeGeral(); }catch(e){}
}
// Sons de acerto e erro dos simulados (iguais aos do Pangeia): tocam mesmo com a música desligada.
function somResposta(certo){
  try{
    const v = volumeGeral(); if(v <= 0) return;
    const a = certo ? albumAudio.acerto : albumAudio.erroSim;
    a.currentTime = 0; a.volume = Math.min(1, 0.8 * v); a.play().catch(()=>{});
  }catch(e){}
}
albumAudio.fundo.loop = true;
let somAtivo = localStorage.getItem("rr_som_album") === "on";

// Clique em todos os botões do álbum. Toca mesmo com a música desligada (só não toca se o volume estiver no zero).
let ultimoClique = 0;
function somClique(){
  const agora = Date.now(); if(agora - ultimoClique < 120) return; ultimoClique = agora;
  try{ const v = volumeGeral(); if(v <= 0) return; const a = albumAudio.click; a.currentTime = 0; a.volume = Math.min(1, 0.6 * v); a.play().catch(()=>{}); }catch(e){}
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("button, a, [role=button], summary, .figurinha, .slot, .menu-item");
  if(!b || b.disabled || b.closest(".opcao")) return;
  somClique();
}, true);
function playAudio(nome, volume=.65){
  if(nome === "click"){ somClique(); return; }
  try{
    if(!somAtivo) return;
    const a = albumAudio[nome];
    if(!a) return;
    a.currentTime = 0;
    a.volume = Math.min(1, volume * volumeGeral());
    a.play().catch(()=>{});
  }catch(e){}
}
function atualizarBotaoSom(){
  const btn = document.getElementById("btnSomAlbum");
  if(btn) btn.textContent = somAtivo ? "🎵 Música e efeitos: ON" : "🎵 Música e efeitos: OFF";
}
function alternarSom(){
  somAtivo = !somAtivo;
  localStorage.setItem("rr_som_album", somAtivo ? "on" : "off");
  atualizarBotaoSom();
  try{
    if(somAtivo){ albumAudio.fundo.volume = 0.14 * volumeGeral(); albumAudio.fundo.play().catch(()=>{}); }
    else albumAudio.fundo.pause();
  }catch(e){}
}


function supabaseConfig(){
  return window.SUPABASE_CONFIG || {
    enabled:false,
    url: SUPABASE_URL || "",
    anonKey: SUPABASE_ANON_KEY || "",
    table:"rr_concluintes",
    premiosDisponiveis:10,
    totalFigurinhas:50
  };
}
function supabaseAtivo(){
  const cfg = supabaseConfig();
  return Boolean(cfg.enabled && cfg.url && cfg.anonKey && !cfg.url.includes("COLE_AQUI") && !cfg.anonKey.includes("COLE_AQUI"));
}
function supabaseHeaders(){
  const cfg = supabaseConfig();
  return {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${cfg.anonKey}`,
    "Content-Type": "application/json",
    Prefer: "return=representation"
  };
}
async function supabaseInsertConcluinte(item){
  const cfg = supabaseConfig();
  if(!supabaseAtivo()) return {ok:false, offline:true};
  const resp = await fetch(`${cfg.url}/rest/v1/${cfg.table}`, {
    method:"POST",
    headers:supabaseHeaders(),
    body:JSON.stringify(item)
  });
  if(!resp.ok){
    const txt = await resp.text();
    throw new Error(txt || "Erro ao registrar no Supabase");
  }
  return {ok:true, data: await resp.json()};
}
async function supabaseListConcluintes(){
  const cfg = supabaseConfig();
  if(!supabaseAtivo()) return null;
  const resp = await fetch(`${cfg.url}/rest/v1/${cfg.table}?select=*&order=created_at.asc`, {
    headers:supabaseHeaders()
  });
  if(!resp.ok) throw new Error(await resp.text());
  return await resp.json();
}
async function supabaseAtualizarPremio(codigo, entregue=true){
  const cfg = supabaseConfig();
  if(!supabaseAtivo()) return false;
  const resp = await fetch(`${cfg.url}/rest/v1/${cfg.table}?codigo_confirmacao=eq.${encodeURIComponent(codigo)}`, {
    method:"PATCH",
    headers:supabaseHeaders(),
    body:JSON.stringify({premio_entregue:entregue})
  });
  if(!resp.ok) throw new Error(await resp.text());
  return true;
}


function carregar(){
  try{
    return {...estadoInicial(), ...(JSON.parse(localStorage.getItem(STORAGE_KEY))||{})};
  }catch(e){return estadoInicial()}
}
function salvar(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(estado));
  atualizarStatus();
}
function reg(num){
  const id = "fig-"+String(num).padStart(2,"0");
  if(!estado.album[id]) estado.album[id]={quantidade:0,colada:false};
  return estado.album[id];
}
function irInicioAlbum(){
  playAudio("click");
  paginaAtual = 1;
  localStorage.setItem("rr_pagina_36", "1");
  abrirTela("projeto");
}

function abrirTela(nome){
  document.querySelectorAll(".tela").forEach(t=>t.classList.remove("ativa"));
  document.getElementById("tela-"+nome).classList.add("ativa");
  if(nome==="album"){ renderAlbum(); setTimeout(ativarSwipeMobileAlbum, 50); }
  if(nome==="simulados") renderSimulados();
  if(nome==="admin") carregarConcluintes();
}
function atualizarStatus(){
  const coladas = FIGURINHAS.filter(f=>reg(f.numero).colada).length;
  const cbBarra=document.getElementById("cbBarraProgresso"), cbTxt=document.getElementById("cbTextoProgresso");
  if(cbBarra) cbBarra.style.width=Math.round(coladas/50*100)+"%";
  if(cbTxt) cbTxt.textContent=`${coladas} de 50 figurinhas coladas`;
  const repetidas = estado.repetidas || 0;
  const pacotes = estado.pacotes || 0;

  const pac = document.getElementById("pacotesQtd");
  const rep = document.getElementById("repetidasQtd");
  const col = document.getElementById("coladasQtd");
  if(pac) pac.textContent = pacotes;
  if(rep) rep.textContent = repetidas;
  if(col) col.textContent = coladas;

  const np = document.getElementById("navStatusPacotes");
  const nc = document.getElementById("navStatusColadas");
  const nr = document.getElementById("navStatusRepetidas");
  if(np) np.textContent = pacotes;
  if(nc) nc.textContent = coladas;
  if(nr) nr.textContent = repetidas;
}
function imgSrc(num){return `figurinhas/${String(num).padStart(2,"0")}.webp`}

/* páginas do álbum: cada ilha (tema) em páginas de 3 ou 4 figurinhas */
function paginasAlbum(){
  if(window._RR_PAGS) return window._RR_PAGS;
  const out=[];
  PAGINAS.forEach(p=>{
    const figs=FIGURINHAS.filter(f=>f.pagina===p.pagina);
    const partes = figs.length<=4 ? [figs.length] : figs.length===7 ? [4,3] : [Math.ceil(figs.length/2), Math.floor(figs.length/2)];
    let i=0; partes.forEach(q=>{ out.push({p, figs:figs.slice(i,i+q)}); i+=q; });
  });
  return (window._RR_PAGS=out);
}
function totalPaginasAlbum(){ return paginasAlbum().length; }
function _antigoTotalPaginas(){
  return Math.ceil(FIGURINHAS.length / 3);
}

function dadosPaginaAtual(){
  const total = totalPaginasAlbum();
  if(paginaAtual < 1) paginaAtual = 1;
  if(paginaAtual > total) paginaAtual = total;

  const {p, figs} = paginasAlbum()[paginaAtual - 1];

  return {p, figs, total};
}

function renderAlbum(){
  localStorage.setItem("rr_pagina_36", paginaAtual);
  const {p, figs, total} = dadosPaginaAtual();

  document.getElementById("tituloPagina").textContent = `Página ${paginaAtual} de ${total}`;

  const textoBarra = document.getElementById("textoPagina");
  if(textoBarra) textoBarra.textContent = "";

  const secao = Number(p.pagina || 1);
  const coladasPag = figs.filter(f=>reg(f.numero).colada).length;
  const pontos = Array.from({length: total}, (_,i)=>`<button class="cb-ponto ${i+1===paginaAtual?'ativo':''}" aria-label="Página ${i+1}" onclick="paginaAtual=${i+1};renderAlbum()"></button>`).join("");
  const html = `<article class="pagina pagina-tres cb-pagina cb-secao-${secao}">
    <header class="cb-pagina-topo">
      <span class="cb-pagina-num">${String(paginaAtual).padStart(2,"0")}</span>
      <div class="cb-pagina-tit"><small>Tema ${secao} de ${PAGINAS.length}</small><h2>${p.titulo}</h2></div>
      <span class="cb-pagina-cont">${coladasPag}/${figs.length} coladas</span>
    </header>
    <div class="texto-pagina cb-pagina-texto">${p.texto}</div>
    <div class="cb-grid" style="grid-template-columns:repeat(${figs.length},minmax(0,1fr))!important;${figs.length>3?"max-width:980px":""}">${figs.map(cardFig).join("")}</div>
    <nav class="cb-pontos" aria-label="Páginas do álbum">${pontos}</nav>
  </article>`;

  document.getElementById("albumPages").innerHTML = html;
  verificarConclusao();
  atualizarStatus();
}


function caminhoFigurinha(f){
  if(typeof f === "number") return `figurinhas/${String(f).padStart(2,'0')}.webp`;
  if(!f) return "";
  return f.arquivo || f.imagem || f.img || f.src || `figurinhas/${String(f.numero).padStart(2,'0')}.webp`;
}
function textoImpactoFicha(f){
  const t1 = f.mensagem || `Esta figurinha representa "${f.titulo}" e chama atenção para situações reais que exigem escuta, acolhimento e ação coletiva na escola.`;
  const t2 = f.importancia || "Quando esse tema é debatido, a comunidade escolar fortalece o respeito, a empatia e o direito de aprender sem medo.";
  const pg = (typeof PAGINAS!=="undefined" && PAGINAS.find(p=>p.pagina===f.pagina)) || {};
  const t3 = pg.atitude || "Não ria, não compartilhe, acolha quem sofreu e procure um adulto de confiança.";
  return [t1, t2, t3];
}

function cardFig(f){
  const r = reg(f.numero);
  const tem = r.quantidade > 0 || r.colada;
  const img = caminhoFigurinha(f);
  const num = String(f.numero).padStart(2,"0");
  const rar = (f.raridade || "COMUM").toUpperCase();
  const rarCls = rar==="RARA" ? "cb-rara" : rar==="ESPECIAL" ? "cb-especial" : "cb-comum";

  if(!tem){
    return `<div class="cb-card cb-bloqueada ${rarCls}">
      <div class="cb-card-moldura">
        <div class="cb-vazio"><span class="cb-vazio-num">${num}</span><span class="cb-vazio-tit">${f.titulo || ""}</span></div>
      </div>
      <button class="cb-card-btn" disabled>🔒 Bloqueada</button>
    </div>`;
  }
  if(!r.colada){
    return `<div class="cb-card cb-disponivel ${rarCls}">
      <div class="cb-card-moldura">
        <img src="${img}" alt="Figurinha ${num}" loading="lazy" onerror="this.style.visibility='hidden'">
        <span class="cb-nova">NOVA</span>
      </div>
      <button class="cb-card-btn cb-colar" onclick="colarFig(${f.numero})">✋ Colar figurinha</button>
    </div>`;
  }
  return `<div class="cb-card cb-colada ${rarCls}">
    <div class="cb-card-moldura" onclick="abrirFicha(${f.numero})">
      <img src="${img}" alt="Figurinha ${num} — ${f.titulo || ""}" loading="lazy" onerror="this.style.visibility='hidden'">
    </div>
    <button class="cb-card-btn cb-info" onclick="abrirFicha(${f.numero})">ⓘ <span>Ver informações</span></button>
  </div>`;
}
function paginaAnterior(){ playAudio("page"); if(paginaAtual>1){paginaAtual--; renderAlbum();} }
function proximaPagina(){ playAudio("page"); if(paginaAtual<totalPaginasAlbum()){paginaAtual++; renderAlbum();} }

function abrirPacote(){
  playAudio('click');
  if(estado.pacotes<=0){
    modal(`<div class="pacote-modal">
      <button class="ficha-fechar-x" onclick="fecharModal()">×</button>
      <div class="pacote-cabecalho">
        <h2>Sem pacotes</h2>
        <p>Ganhe pacotes nos simulados, no game e no desafio final para continuar completando o álbum.</p>
      </div>
      <div class="pacote-acoes">
        <button class="pacote-btn secundario" onclick="fecharModal()">Fechar</button>
        <button class="pacote-btn" onclick="fecharModal();abrirTela('simulados')">Ir para simulados</button>
      </div>
    </div>`);
    return;
  }

  estado.pacotes--;
  const ganhas = [];
  for(let i=0;i<5;i++) ganhas.push(liberarFigurinha("pacote"));
  salvar();
  atualizarStatus();
  somPremio("presente");
  setTimeout(() => somPremio("conquista", .7), 900);

  modal(`<div class="pacote-modal">
    <button class="ficha-fechar-x" onclick="fecharModal()">×</button>
    <div class="pacote-cabecalho">
      <h2>Pacote aberto</h2>
      <p>Você ganhou estas figurinhas:</p>
    </div>
    <div class="pacote-grid cb-pacote-grid">
      ${ganhas.map(num=>{
        const f = FIGURINHAS.find(x => x.numero === num) || {numero:num,titulo:"Combate ao Bullying"};
        return `
        <div class="pacote-card">
          <div class="pacote-card-img">
            <img src="${caminhoFigurinha(f)}" alt="Figurinha ${String(f.numero).padStart(2,'0')}" loading="lazy">
          </div>
          <div class="pacote-card-info">
            <strong>Figurinha ${String(f.numero).padStart(2,'0')}</strong>
            <span>${f.titulo || f.tema || "Combate ao Bullying"}</span>
          </div>
        </div>`;
      }).join("")}
    </div>
    <div class="pacote-acoes">
      <button class="pacote-btn secundario" onclick="fecharModal()">Fechar</button>
      <button class="pacote-btn" onclick="fecharModal();abrirTela('album')">Ir para o álbum</button>
    </div>
  </div>`);
}
function liberarFigurinha(motivo){
  let disponiveis = FIGURINHAS.filter(f=>!reg(f.numero).colada && reg(f.numero).quantidade===0);
  let f = disponiveis.length ? disponiveis[Math.floor(Math.random()*disponiveis.length)] : FIGURINHAS[Math.floor(Math.random()*FIGURINHAS.length)];
  const r=reg(f.numero);
  if(r.quantidade>0 || r.colada) estado.repetidas = Number(estado.repetidas||0)+1;
  r.quantidade++;
  estado.historico.push({tipo:"figurinha",motivo,numero:f.numero,data:new Date().toISOString()});
  return f.numero;
}
function colarFig(num){
  playAudio('click');
  const r=reg(num);
  if(r.quantidade<=0 || r.colada) return;
  r.quantidade--;
  r.colada=true;
  estado.historico.push({tipo:"colada",numero:num,data:new Date().toISOString()});
  salvar();
  renderAlbum();
  abrirFicha(num);
}
function abrirFicha(num){
  playAudio("click");
  const f = FIGURINHAS.find(x => x.numero === num);
  const r = reg(num);
  if(!r.colada){
    modal(`<div class="ficha-detalhada">
      <button class="ficha-fechar-x" onclick="fecharModal()">×</button>
      <div class="ficha-bloqueada-wrap">
        <h2>Ficha bloqueada</h2>
        <p>Primeiro ganhe a figurinha, cole no álbum e depois volte aqui para visualizar a ficha técnica completa.</p>
        <div class="ficha-acoes">
          <button class="ficha-fechar-btn" onclick="fecharModal()">Fechar</button><button class="ficha-fechar-btn ficha-voltar" onclick="fecharModal();abrirTela('album')">← Voltar ao álbum</button>
        </div>
      </div>
    </div>`);
    return;
  }

  const img = caminhoFigurinha(f);
  const rar = (f.raridade || "COMUM").toUpperCase();
  const tema = f.tema || f.titulo || "Respeito na escola";
  const textos = textoImpactoFicha(f);

  modal(`<div class="ficha-detalhada">
    <button class="ficha-fechar-x" onclick="fecharModal()">×</button>
    <div class="ficha-layout">
      <div class="ficha-texto">
        <h2>${String(num).padStart(2,"0")} — ${f.titulo}</h2>
        <div class="ficha-tags">
          <span class="ficha-tag">Tema: ${tema}</span>
          <span class="ficha-tag">Raridade: ${rar}</span>
        </div>
        <p><strong>Mensagem central:</strong> ${textos[0]}</p>
        <p><strong>Por que isso importa?</strong> ${textos[1]}</p>
        <p><strong>Atitude:</strong> ${textos[2]}</p>
        <p><strong>Pense e converse:</strong> ${f.reflexao || ""}</p>
        <div class="ficha-destaque">Bullying não é brincadeira. Respeito, empatia e cidadania digital transformam a escola num lugar seguro para todos.</div>
        <div class="ficha-acoes">
          <button class="ficha-fechar-btn" onclick="fecharModal()">Fechar</button><button class="ficha-fechar-btn ficha-voltar" onclick="fecharModal();abrirTela('album')">← Voltar ao álbum</button>
        </div>
      </div>
      <div class="ficha-midia">
        <div class="ficha-figure-wrap">
          <img class="ficha-img-grande" src="${img}" alt="Figurinha ${String(num).padStart(2,"0")}" loading="lazy">
        </div>
      </div>
    </div>
  </div>`);
}


const SIMULADOS_TEMA = (window.CB_SIMULADOS || []).map(s=>({titulo:s.titulo, perguntas:s.perguntas.map(q=>[q[0],[...q[1]],q[2]])}));

let simuladoAtual = null;
let respostasSimuladoAtual = {};

function premioSimuladoTexto(titulo){
  const p = (estado.premiosSimulado || {})[titulo] || {};
  if(p.pacote) return '<p class="premio-status ok">✅ Pacote já recebido · agora é treino</p>';
  if(p.figurinha) return '<p class="premio-status meio">⭐ Figurinha já recebida · acerte 10/10 para ganhar o pacote</p>';
  return '<p class="premio-status novo">🎁 Prêmio disponível</p>';
}
function renderSimulados(){
  respostasSimuladoAtual = {};
  simuladoAtual = null;
  const area = document.getElementById("simuladosArea");
  area.innerHTML = SIMULADOS_TEMA.map((s,i)=>`
    <div class="quiz-card quiz-card-unico">
      <h3>${s.titulo}</h3>
      <p>10 questões. Acertou as 10: ganha <b>1 pacote</b> (uma vez). Errou alguma: ganha <b>1 figurinha</b> (uma vez). Depois, vale como treino.</p>
      ${premioSimuladoTexto(s.titulo)}
      <button class="btn" onclick="iniciarSimuladoTema(${i})">Responder</button>
    </div>
  `).join("");
}

function iniciarSimuladoTema(indice){
  simuladoAtual = SIMULADOS_TEMA[indice];
  respostasSimuladoAtual = {};
  renderPerguntasSimuladoTema();
}

function renderPerguntasSimuladoTema(){
  const area = document.getElementById("simuladosArea");
  area.innerHTML = `
    <div class="quiz-card quiz-card-unico">
      <h3>${simuladoAtual.titulo}</h3>
      <p>Marque uma alternativa em cada questão. Depois de marcar, você vê na hora se acertou.</p>
    </div>
    ${simuladoAtual.perguntas.map((q,i)=>`
      <div class="pergunta-box">
        <p><b>${i+1}. ${q[0]}</b></p>
        ${q[1].map((op,j)=>{ const r = respostasSimuladoAtual[i]; const cls = r === undefined ? '' : (j === q[2] ? 'certa' : (r === j ? 'errada' : 'apagada')); return `<button class="opcao ${cls}" ${r !== undefined ? 'disabled' : ''} onclick="marcarRespostaSimuladoTema(${i},${j})">${"ABCD"[j]}) ${op}${r !== undefined && j === q[2] ? ' ✓' : ''}${r === j && j !== q[2] ? ' ✗' : ''}</button>`; }).join("")}
      </div>
    `).join("")}
    <button class="btn btn-finalizar-quiz" onclick="finalizarSimuladoTema()">Finalizar simulado</button>
  `;
}

function marcarRespostaSimuladoTema(i,j){
  if(respostasSimuladoAtual[i] !== undefined) return; // resposta fica travada depois de marcada
  respostasSimuladoAtual[i]=j;
  if(window.rrRegistrarResposta) rrRegistrarResposta(simuladoAtual.perguntas[i][0], simuladoAtual.perguntas[i][2] === j);
  somResposta(simuladoAtual.perguntas[i][2] === j);
  renderPerguntasSimuladoTema();
}

function finalizarSimuladoTema(){
  if(!simuladoAtual) return;
  if(Object.keys(respostasSimuladoAtual).length < simuladoAtual.perguntas.length){
    alert("Responda todas as 10 questões.");
    return;
  }

  let acertos = 0;
  simuladoAtual.perguntas.forEach((q,i)=>{ if(respostasSimuladoAtual[i] === q[2]) acertos++; });

  estado.historico = estado.historico || [];
  estado.premiosSimulado = estado.premiosSimulado || {};
  const chavePremio = simuladoAtual.titulo;
  const premios = estado.premiosSimulado[chavePremio] = estado.premiosSimulado[chavePremio] || {};
  const jaGanhouPacote = !!premios.pacote, jaGanhouFigurinha = !!premios.figurinha;

  if((acertos === 10 && jaGanhouPacote) || (acertos < 10 && jaGanhouFigurinha)){
    estado.historico.push({tipo:"simulado", titulo:simuladoAtual.titulo, acertos, premio:"treino", data:new Date().toISOString()});
    salvar();
    document.getElementById("simuladosArea").innerHTML = `<div class="quiz-card quiz-card-unico">
      <h3>Resultado: ${acertos}/10</h3>
      <p>Bom treino! Você já recebeu ${acertos === 10 ? "o pacote" : "a figurinha"} deste simulado, então esta tentativa não vale prêmio.</p>
      <p>${acertos < 10 && !jaGanhouPacote ? "Acerte as 10 questões para ganhar o pacote deste simulado." : "Responda outro simulado ou jogue o game para ganhar mais figurinhas."}</p>
      <button class="btn" onclick="renderSimulados()">Ver outros simulados</button>
      <button class="btn" onclick="abrirTela('album')">← Voltar ao álbum</button>
    </div>`;
    return;
  }

  if(acertos === 10){
    premios.pacote = true;
    estado.pacotes = Number(estado.pacotes || 0) + 1;
    estado.historico.push({tipo:"simulado", titulo:simuladoAtual.titulo, acertos, premio:"1 pacote", data:new Date().toISOString()});
    salvar();
    atualizarStatus();
    document.getElementById("simuladosArea").innerHTML = `<div class="quiz-card quiz-card-unico">
      <h3>Resultado: ${acertos}/10</h3>
      <p>Parabéns! Você acertou tudo e ganhou <b>1 pacote</b>.</p>
      <button class="btn" onclick="abrirPacote()">Abrir pacote</button>
      <button class="btn" onclick="renderSimulados()">Voltar aos simulados</button>
    </div>`;
  }else{
    premios.figurinha = true;
    const n = liberarFigurinha("simulado");
    const f = FIGURINHAS.find(x => x.numero === n);
    estado.historico.push({tipo:"simulado", titulo:simuladoAtual.titulo, acertos, premio:"1 figurinha", numero:n, data:new Date().toISOString()});
    salvar();
    atualizarStatus();
    document.getElementById("simuladosArea").innerHTML = `<div class="quiz-card quiz-card-unico">
      <h3>Resultado: ${acertos}/10</h3>
      <p>Você não acertou as 10, mas ganhou <b>1 figurinha</b> para continuar participando.</p>
      <div class="premio-simulado-figurinha">
        <img src="${caminhoFigurinha(f)}" alt="Figurinha ${String(n).padStart(2,'0')}">
        <div>
          <strong>Figurinha ${String(n).padStart(2,'0')}</strong>
          <span>${f ? f.titulo : "Combate ao Bullying"}</span>
          <small>Ela foi enviada para o álbum. Vá ao álbum e clique em colar.</small>
        </div>
      </div>
      <button class="btn" onclick="abrirTela('album')">Ir para o álbum</button>
      <button class="btn" onclick="renderSimulados()">Responder outro simulado</button>
    </div>`;
  }
}


function iniciarDesafio(){
  const perguntas = (window.CB_DESAFIO || []).map(q=>[q[0],[...q[1]],q[2]]);
  let pos=0, acertos=0;
  function tela(){
    const q=perguntas[pos];
    modal(`<h2>Desafio Final</h2><p><b>${pos+1}/10.</b> ${q[0]}</p>${q[1].map((op,idx)=>`<button class="opcao" onclick="responderDesafio(${idx})">${"ABCD"[idx]}) ${op}</button>`).join("")}`);
  }
  window.responderDesafio=(idx)=>{
    if(window.rrRegistrarResposta) rrRegistrarResposta(perguntas[pos][0], idx===perguntas[pos][2]);
    if(idx===perguntas[pos][2]) acertos++;
    pos++;
    if(pos<perguntas.length) tela();
    else{
      if(acertos===10 && estado.desafioFeito){
        modal(`<h2>Desafio vencido de novo!</h2><p>Você acertou 10/10. O prêmio do Desafio Final é dado uma única vez, e você já recebeu as 10 figurinhas. Esta foi uma rodada de treino.</p><button class="btn" onclick="fecharModal();abrirTela('album')">← Voltar ao álbum</button>`);
      }else if(acertos===10){
        for(let i=0;i<10;i++) liberarFigurinha("desafio-final");
        estado.desafioFeito=true;
        salvar();
        modal(`<h2>Desafio vencido</h2><p>Você acertou 10/10 e ganhou 10 figurinhas.</p><button class="btn" onclick="fecharModal();abrirTela('album')">Ir para o álbum</button>`);
      }else{
        modal(`<h2>Tente novamente</h2><p>Você acertou ${acertos}/10. Para ganhar as 10 figurinhas, precisa acertar todas.</p><button class="btn" onclick="fecharModal()">Fechar</button>`);
      }
    }
  }
  tela();
}

function verificarConclusao(){
  const total=FIGURINHAS.filter(f=>reg(f.numero).colada).length;
  if(total===50 && !estado.conclusaoRegistrada){
    telaConclusao();
  }
}
function telaConclusao(){
  const codigo = estado.codigoConfirmacao || ("CB-"+Date.now().toString().slice(-6));
  estado.codigoConfirmacao = codigo;
  salvar();
  modal(`<div class="conclusao"><h2>Parabéns!</h2><p>Você completou o Álbum Digital Combate ao Bullying e ao Cyberbullying.</p><p><b>Código de confirmação:</b> ${codigo}</p><p>Mostre esta tela à equipe pedagógica para confirmar sua conclusão.</p></div>
  <div class="form-final"><input id="nomeFinal" placeholder="Nome do participante"><input id="escolaFinal" placeholder="Escola, bairro ou cidade"><input id="whatsFinal" placeholder="WhatsApp opcional"></div>
  <button class="btn" onclick="registrarConclusao()">Registrar conclusão</button>`);
}
async function registrarConclusao(){
  const nome=document.getElementById("nomeFinal").value.trim();
  const escola=document.getElementById("escolaFinal").value.trim();
  const whats=document.getElementById("whatsFinal").value.trim();

  if(!nome){
    alert("Digite o nome.");
    return;
  }

  const item={
    nome,
    escola_bairro:escola,
    whatsapp:whats,
    codigo_confirmacao:estado.codigoConfirmacao,
    total_figurinhas:50,
    album_completo:true,
    premio_entregue:false,
    user_agent:navigator.userAgent,
    origem:"album-combate-bullying",
    created_at:new Date().toISOString()
  };

  let lista=JSON.parse(localStorage.getItem("rr_concluintes_local")||"[]");
  if(!lista.some(x=>x.codigo_confirmacao===item.codigo_confirmacao)) lista.push(item);
  localStorage.setItem("rr_concluintes_local", JSON.stringify(lista));

  let onlineOk=false;
  let erroOnline="";

  try{
    if(supabaseAtivo()){
      await supabaseInsertConcluinte(item);
      onlineOk=true;
    }
  }catch(e){
    erroOnline = e.message || String(e);
    console.warn("Erro Supabase:", e);
  }

  estado.conclusaoRegistrada=true;
  salvar();

  const ranking = await obterRankingConcluintes();
  const pos = ranking.findIndex(x=>x.codigo_confirmacao===item.codigo_confirmacao) + 1;
  const cfg = supabaseConfig();
  const ganhou = pos > 0 && pos <= Number(cfg.premiosDisponiveis || 10);

  modal(`
    <h2>Conclusão registrada</h2>
    <div class="conclusao">
      <p><b>Código:</b> ${item.codigo_confirmacao}</p>
      <p><b>Participante:</b> ${item.nome}</p>
      ${pos ? `<p><b>Ordem de chegada:</b> ${pos}º</p>` : ""}
      ${ganhou ? `<p style="color:#166534"><b>Você está entre os 10 primeiros. Procure a equipe pedagógica.</b></p>` : `<p><b>Álbum completo.</b> Obrigado por completar a jornada!</p>`}
      <p>${onlineOk ? "Registro enviado ao Supabase com sucesso." : "Registro salvo neste navegador."}</p>
      ${erroOnline ? `<p style="color:#b91c1c"><small>Supabase não confirmou agora: ${erroOnline}</small></p>` : ""}
    </div>
    <button class="btn" onclick="fecharModal()">Fechar</button>
  `);
}

async function obterRankingConcluintes(){
  let listaLocal=JSON.parse(localStorage.getItem("rr_concluintes_local")||"[]");
  try{
    const online = await supabaseListConcluintes();
    if(Array.isArray(online)) return online;
  }catch(e){
    console.warn("Ranking Supabase indisponível:", e);
  }
  return listaLocal.sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));
}

async function carregarConcluintes(){
  const area = document.getElementById("listaConcluintes");
  area.innerHTML = "<p>Carregando concluintes...</p>";

  let lista = [];
  let origem = "local";

  try{
    const online = await supabaseListConcluintes();
    if(Array.isArray(online)){
      lista = online;
      origem = "Supabase";
    }
  }catch(e){
    console.warn("Erro ao buscar Supabase:", e);
  }

  if(!lista.length){
    lista = JSON.parse(localStorage.getItem("rr_concluintes_local")||"[]");
  }

  lista.sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));

  if(!lista.length){
    area.innerHTML = "<p>Nenhum concluinte registrado ainda.</p>";
    return;
  }

  const cfg = supabaseConfig();
  const limite = Number(cfg.premiosDisponiveis || 10);

  area.innerHTML = `
    <p><b>Fonte:</b> ${origem} • <b>Total:</b> ${lista.length} • <b>Premiados:</b> primeiros ${limite}</p>
    ${lista.map((x,i)=>{
      const pos=i+1;
      const premiado=pos<=limite;
      return `<div class="linha-concluinte ${premiado?'premiado':''}">
        <b>${pos}</b>
        <span>
          <b>${x.nome}</b><br>
          <small>${x.escola_bairro||""} ${x.whatsapp? " • "+x.whatsapp : ""}</small><br>
          <small>Código: ${x.codigo_confirmacao} • ${new Date(x.created_at).toLocaleString("pt-BR")}</small>
          ${premiado? '<br><small style="color:#22c55e"><b>Entre os 10 primeiros</b></small>' : ''}
        </span>
        <button onclick="marcarPremio('${x.codigo_confirmacao}')">${x.premio_entregue?"Entregue":"Marcar prêmio"}</button>
      </div>`;
    }).join("")}
  `;
}

async function marcarPremio(cod){
  let lista=JSON.parse(localStorage.getItem("rr_concluintes_local")||"[]");
  lista=lista.map(x=>x.codigo_confirmacao===cod?{...x,premio_entregue:true}:x);
  localStorage.setItem("rr_concluintes_local", JSON.stringify(lista));

  try{
    await supabaseAtualizarPremio(cod, true);
  }catch(e){
    console.warn("Não foi possível atualizar no Supabase agora:", e);
  }

  carregarConcluintes();
}

function exportarConcluintes(){
  const lista=JSON.parse(localStorage.getItem("rr_concluintes_local")||"[]");
  const csv=["nome,escola_bairro,whatsapp,codigo_confirmacao,created_at,premio_entregue"].concat(lista.map(x=>`"${x.nome}","${x.escola_bairro||""}","${x.whatsapp||""}","${x.codigo_confirmacao}","${x.created_at}","${x.premio_entregue}"`)).join("\n");
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
  a.download="concluintes_album_combate_bullying.csv"; a.click();
}
/* Zera TUDO o que é progresso neste aparelho: álbum, figurinhas, pacotes, simulados, missões,
   pesquisas e o game (fases, estrelas, reforços/boosters, baú, sequência de vitórias).
   Mantém só o aparelho, o volume/som e o código do aluno (para o painel receber o progresso zerado). */
function zerarProgressoLocal(){
  const fixos = ["album_reino_respeito_50_v1","rr_pagina_36","rr_album_game_v1","rr_concluintes_local","rr_progresso","rr_concluintes",
    "rr_simulados_resultados","rr_atividades_resultados","rr_pesquisas_respostas","rrp_ultimo_envio_v1"];
  fixos.forEach(k => localStorage.removeItem(k));
  Object.keys(localStorage).forEach(k => {
    if(k.startsWith("rr_missao_") || k.startsWith("rr_pesquisa_") || k.startsWith("rr_atividade_") || k.startsWith("rr_resgate_")) localStorage.removeItem(k);
  });
  try{ sessionStorage.clear(); }catch(e){}
}
/* Reiniciar: o aluno PEDE ao professor; o professor autoriza no painel e o aparelho é zerado sozinho.
   (Se o professor estiver junto, ele também pode autorizar aqui com o login do painel.) */
function confirmarReinicio(){
  if(typeof cbAlternarMenu === "function") cbAlternarMenu(false);
  const info = typeof window.cbpReinicioInfo === "function" ? window.cbpReinicioInfo() : { ativo: false };
  let corpo;
  if(info.pedidoEm){
    corpo = `<p>✅ Seu pedido foi enviado em <b>${new Date(info.pedidoEm).toLocaleString("pt-BR")}</b>.</p>
      <p>Assim que o professor autorizar no painel, o álbum reinicia sozinho quando você abrir com internet.</p>
      <button class="btn" onclick="fecharModal()">Ok</button>`;
  } else if(info.ativo && !info.temCodigo){
    corpo = `<p>Para pedir, primeiro digite o <b>código do aluno</b> que está no seu cartão.</p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="btn" onclick="fecharModal()">Cancelar</button>
      <button class="btn" onclick="fecharModal();window.cbpAbrirCodigo&&window.cbpAbrirCodigo()">🔑 Digitar código</button></div>`;
  } else if(info.ativo){
    corpo = `<p>O pedido vai para o <b>painel do professor</b>. Quando ele autorizar, <b>todo o progresso deste aparelho</b> será apagado: álbum, figurinhas, pacotes, simulados, missões e o game.</p>
      <p id="cbPedMsg" style="min-height:1.3em;color:#fca5a5;font-weight:700;margin:6px 0"></p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="btn" onclick="fecharModal()">Cancelar</button>
      <button class="btn" id="cbPedOk" onclick="enviarPedidoReinicio()">📨 Enviar pedido ao professor</button></div>`;
  } else {
    corpo = `<p>Só o professor pode reiniciar o álbum. Fale com ele.</p><button class="btn" onclick="fecharModal()">Ok</button>`;
  }
  const presente = info.ativo ? `<details style="margin-top:16px;font-size:.9rem;opacity:.9"><summary style="cursor:pointer">👩‍🏫 O professor está aqui? Autorizar neste aparelho</summary>
      <input id="cbProfUsuario" autocomplete="off" autocapitalize="none" placeholder="Usuário do professor" style="${CAMPO_PROF}"><br>
      <input id="cbProfSenha" type="password" autocomplete="new-password" placeholder="Senha" style="${CAMPO_PROF}"><br>
      <p style="margin:8px 0 2px;font-size:.85rem">Isto apaga <b>todo o progresso deste celular</b> (álbum, simulados, missões e game). Para confirmar, digite <b>REINICIAR</b>:</p>
      <input id="cbProfPalavra" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="REINICIAR" style="${CAMPO_PROF}">
      <p id="cbProfMsg" style="min-height:1.3em;color:#fca5a5;font-weight:700;margin:6px 0"></p>
      <button class="btn" id="cbProfOk" style="background:#b91c1c;color:#fff" onclick="executarReinicio()">Autorizar e reiniciar</button></details>` : "";
  modal(`<div class="dx13-card" style="text-align:center"><h2>🔒 Pedir ao professor para reiniciar</h2>${corpo}${presente}</div>`);
}
const CAMPO_PROF = "font-size:1rem;padding:9px;border-radius:10px;border:2px solid #f59e0b;text-align:center;width:min(260px,92%);margin:4px 0";
async function enviarPedidoReinicio(){
  const msg = document.getElementById("cbPedMsg"), ok = document.getElementById("cbPedOk");
  ok.disabled = true; msg.style.color = "#fde68a"; msg.textContent = "Enviando...";
  const r = await window.cbpPedirReinicio();
  if(!r.ok){ ok.disabled = false; msg.style.color = "#fca5a5"; msg.textContent = r.erro === "sem_codigo" ? "Digite o código do aluno primeiro." : r.erro; return; }
  confirmarReinicio();
}
window.enviarPedidoReinicio = enviarPedidoReinicio;
window.zerarProgressoLocal = zerarProgressoLocal;
async function executarReinicio(){
  const u = document.getElementById("cbProfUsuario"), s = document.getElementById("cbProfSenha"), msg = document.getElementById("cbProfMsg"), ok = document.getElementById("cbProfOk");
  if(!u || !s) return;
  if(!u.value.trim() || !s.value){ msg.textContent = "Digite o usuário e a senha do professor."; return; }
  const pal = document.getElementById("cbProfPalavra");
  if(!pal || pal.value.trim().toUpperCase() !== "REINICIAR"){ msg.textContent = "Para confirmar, digite REINICIAR."; return; }
  if(typeof window.cbpAutorizarProfessor !== "function"){ msg.textContent = "Não foi possível verificar o professor."; return; }
  ok.disabled = true; msg.style.color = "#fde68a"; msg.textContent = "Verificando...";
  const r = await window.cbpAutorizarProfessor(u.value.trim(), s.value);
  s.value = "";
  if(!r.ok){ ok.disabled = false; msg.style.color = "#fca5a5"; msg.textContent = r.erro; return; }
  zerarProgressoLocal();
  localStorage.removeItem("rrp_reinicio_pedido_v1");
  estado=estadoInicial();
  paginaAtual=1;
  salvar();
  location.reload();
}
window.executarReinicio = executarReinicio;
function modal(html){document.getElementById("modalConteudo").innerHTML=html;document.getElementById("modal").classList.remove("oculto")}
function fecharModal(){document.getElementById("modal").classList.add("oculto")}

/* ===== MOBILE: ARRASTAR PARA VIRAR PÁGINA ===== */
let touchAlbumInicioX = 0;
let touchAlbumInicioY = 0;
let touchAlbumFimX = 0;
let touchAlbumFimY = 0;
let touchAlbumAtivo = false;

function iniciarSwipeAlbum(e){
  if(!window.matchMedia("(max-width: 760px)").matches) return;
  const telaAlbum = document.getElementById("tela-album");
  if(!telaAlbum || !telaAlbum.classList.contains("ativa")) return;

  const toque = e.changedTouches ? e.changedTouches[0] : e;
  touchAlbumInicioX = toque.clientX;
  touchAlbumInicioY = toque.clientY;
  touchAlbumFimX = toque.clientX;
  touchAlbumFimY = toque.clientY;
  touchAlbumAtivo = true;
}

function moverSwipeAlbum(e){
  if(!touchAlbumAtivo) return;
  const toque = e.changedTouches ? e.changedTouches[0] : e;
  touchAlbumFimX = toque.clientX;
  touchAlbumFimY = toque.clientY;
}

function finalizarSwipeAlbum(e){
  if(!touchAlbumAtivo) return;
  touchAlbumAtivo = false;

  const deltaX = touchAlbumFimX - touchAlbumInicioX;
  const deltaY = touchAlbumFimY - touchAlbumInicioY;

  // Evita trocar página quando o usuário estiver rolando para cima/baixo
  if(Math.abs(deltaY) > Math.abs(deltaX)) return;

  // distância mínima do gesto
  if(Math.abs(deltaX) < 55) return;

  if(deltaX < 0){
    proximaPagina();
  }else{
    paginaAnterior();
  }
}

function ativarSwipeMobileAlbum(){
  const area = document.getElementById("albumPages");
  if(!area || area.dataset.swipeAtivo === "1") return;

  area.dataset.swipeAtivo = "1";
  area.addEventListener("touchstart", iniciarSwipeAlbum, {passive:true});
  area.addEventListener("touchmove", moverSwipeAlbum, {passive:true});
  area.addEventListener("touchend", finalizarSwipeAlbum, {passive:true});
}

function init(){
  atualizarStatus();
  ativarSwipeMobileAlbum();
  atualizarBotaoSom();
  abrirTela("projeto");
}
init();

/* Exposição defensiva para botões HTML */
window.abrirTela = abrirTela;
window.abrirPacote = abrirPacote;
window.paginaAnterior = paginaAnterior;
window.proximaPagina = proximaPagina;
window.confirmarReinicio = confirmarReinicio;
window.alternarSom = alternarSom;
window.definirVolume = definirVolume;
window.volumeGeral = volumeGeral;
window.somResposta = somResposta;

window.irInicioAlbum = irInicioAlbum;
