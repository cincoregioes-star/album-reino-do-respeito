// ============================================================
// Combate ao Bullying — código do aluno e envio do progresso
// O app só ENVIA: figurinhas coladas, simulados e pacotes.
// Nenhum nome é pedido ou enviado.
// ============================================================
(function(){
  const CFG = window.CB_PAINEL || {};
  const ATIVO = !!(CFG.url && CFG.key);
  const K_PED = 'rrp_reinicio_pedido_v1';
  let conferindo = false;
  const K_DEV = 'rrp_device_v1', K_COD = 'rrp_codigo_v1', K_INFO = 'rrp_info_v1', K_ULT = 'rrp_ultimo_envio_v1';

  function device(){
    let d = localStorage.getItem(K_DEV);
    if(!d){ d = (crypto.randomUUID ? crypto.randomUUID() : 'd-' + Date.now() + '-' + Math.random().toString(36).slice(2)); localStorage.setItem(K_DEV, d); }
    return d;
  }
  function codigoDaUrl(){ try{ return (new URLSearchParams(location.search).get('codigo') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); }catch(e){ return ''; } }
  function codigo(){ return localStorage.getItem(K_COD) || ''; }
  function info(){ try{ return JSON.parse(localStorage.getItem(K_INFO) || 'null'); }catch(e){ return null; } }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

  async function rpc(nome, corpo){
    const r = await fetch(`${CFG.url}/rest/v1/rpc/${nome}`, {
      method: 'POST',
      headers: { apikey: CFG.key, Authorization: `Bearer ${CFG.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });
    if(!r.ok) throw new Error('falha_rede');
    return r.json();
  }

  function fecharMenu(){ if(typeof cbAlternarMenu === 'function') cbAlternarMenu(false); }

  function abrirCodigo(msg){
    if(typeof modal !== 'function') return;
    fecharMenu();
    const inf = info();
    if(codigo() && inf){
      modal(`<div class="dx13-card cbp-card"><h2>Meu código</h2>
        <div class="cbp-codigo">${esc(codigo())}</div>
        <p><b>${esc(inf.escola)}</b><br>Turma ${esc(inf.turma)} · nº ${esc(inf.numero)}</p>
        <p class="dx13-priv">Seu progresso no álbum é enviado ao professor quando o celular tem internet. Seu nome não é enviado.</p>
        <button class="btn" onclick="fecharModal()">Fechar</button>
        <button class="btn cbp-trocar" style="margin-top:8px;background:transparent;border:1px solid currentColor;opacity:.85" onclick="window.cbpTrocarCodigo()">Trocar código</button></div>`);
      return;
    }
    modal(`<div class="dx13-card cbp-card"><h2>Código do aluno</h2>
      <p>Digite o código do cartão que o professor entregou. É preciso estar com internet só desta vez.</p>
      <input id="cbpCampo" class="cbp-campo" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Ex.: K4P9X">
      <p id="cbpMsg" class="cbp-msg">${msg ? esc(msg) : ''}</p>
      <button class="btn" id="cbpBtn" onclick="window.cbpVincular()">Confirmar código</button>
      <p class="dx13-priv">Não digite seu nome. O código serve só para o professor acompanhar quantas figurinhas e simulados você já fez.</p></div>`);
    setTimeout(() => { const c = document.getElementById('cbpCampo'); if(c){ if(!c.value && codigoDaUrl()) c.value = codigoDaUrl(); c.focus(); c.addEventListener('keydown', e => { if(e.key === 'Enter') window.cbpVincular(); }); } }, 50);
  }

  function esquecerCodigo(){ localStorage.removeItem(K_COD); localStorage.removeItem(K_INFO); localStorage.removeItem(K_ULT); atualizarBotoes(); }
  /* O professor autoriza o reinício digitando o login do painel neste aparelho (a sessão é fechada logo em seguida) */
  window.cbpAutorizarProfessor = async function(usuario, senha){
    if(!CFG.url || !CFG.key) return { ok: false, erro: 'O painel do professor não está configurado.' };
    let r;
    try{ r = await rpc('rrp_autorizar_presencial', { p_usuario: usuario, p_senha: senha, p_codigo: codigo() || null, p_device: device() }); }
    catch(e){ return { ok: false, erro: 'Sem internet. Conecte o aparelho para o professor autorizar.' }; }
    if(!r || !r.ok) return { ok: false, erro: (r && r.erro) || 'Usuário ou senha incorretos.' };
    if(r.com_codigo){
      // com código: o painel registra a autorização, recebe a cópia do progresso e só então o aparelho é zerado
      localStorage.setItem(K_PED, new Date().toISOString());
      conferindo = false;
      await conferirReinicio(); // recarrega a página quando terminar
      return { ok: false, erro: 'Não foi possível guardar a cópia do progresso no painel agora. Tente de novo com internet.' };
    }
    return { ok: true, nome: r.nome };
  };

  /* ---------- pedido de reinício pelo painel ---------- */
  window.cbpReinicioInfo = () => ({ ativo: ATIVO, temCodigo: !!codigo(), pedidoEm: localStorage.getItem(K_PED) });
  window.cbpPedirReinicio = async function(){
    if(!ATIVO) return { ok: false, erro: 'O painel do professor não está ativado.' };
    if(!codigo()) return { ok: false, erro: 'sem_codigo' };
    let r;
    try{ r = await rpc('rrp_aluno_pedir_reinicio', { p_codigo: codigo(), p_device: device() }); }
    catch(e){ return { ok: false, erro: navigator.onLine ? 'O painel ainda não recebe pedidos. Avise o professor.' : 'Sem internet. Tente de novo quando estiver conectado.' }; }
    if(!r || !r.ok) return { ok: false, erro: 'Não foi possível enviar. Confira o código do aluno.' };
    localStorage.setItem(K_PED, new Date().toISOString());
    return { ok: true };
  };
  async function conferirReinicio(){
    if(!ATIVO || !codigo() || !localStorage.getItem(K_PED) || conferindo || !navigator.onLine) return;
    conferindo = true;
    try{
      const r = await rpc('rrp_aluno_reinicio_status', { p_codigo: codigo(), p_device: device() });
      if(r && r.ok && r.autorizado && typeof window.zerarProgressoLocal === 'function'){
        // antes de zerar, manda uma cópia do progresso para ficar guardada no painel do professor
        const copia = { data: new Date().toISOString(), itens: {} };
        Object.keys(localStorage).forEach(k => {
          if(k === 'album_reino_respeito_50_v1' || k === 'rr_pagina_36' || /^rr_(album_game|missao_|simulados|atividade|pesquisa|resgate|progresso|concluintes)/.test(k)) copia.itens[k] = localStorage.getItem(k);
        });
        let feito;
        try{ feito = await rpc('rrp_aluno_reinicio_feito', { p_codigo: codigo(), p_device: device(), p_copia: copia }); }
        catch(e){ try{ feito = await rpc('rrp_aluno_reinicio_feito', { p_codigo: codigo(), p_device: device() }); }catch(e2){ feito = null; } }
        if(!feito || !feito.ok){ conferindo = false; return; } // sem confirmação do painel, não apaga nada (tenta de novo depois)
        window.zerarProgressoLocal();
        localStorage.removeItem(K_PED);
        sessionStorage.setItem('rr_reiniciado_aviso', '1');
        location.reload();
        return;
      }
      if(r && r.ok && !r.pedido){
        localStorage.removeItem(K_PED);
        if(typeof modal === 'function') modal(`<div class="dx13-card" style="text-align:center"><h2>Pedido não autorizado</h2><p>O professor não autorizou reiniciar o álbum. Seu progresso continua salvo.</p><button class="btn" onclick="fecharModal()">Entendi</button></div>`);
      }
    }catch(e){}
    conferindo = false;
  }

  window.cbpTrocarCodigo = function(){
    if(!confirm('Tirar o código deste aparelho? O álbum continua salvo; depois é só digitar o código novo.')) return;
    esquecerCodigo(); abrirCodigo();
  };

  window.cbpVincular = async function(){
    const campo = document.getElementById('cbpCampo'), msg = document.getElementById('cbpMsg'), btn = document.getElementById('cbpBtn');
    const cod = (campo && campo.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if(cod.length !== 5){ if(msg) msg.textContent = 'O código tem 5 letras e números.'; return; }
    if(!navigator.onLine){ if(msg) msg.textContent = 'Sem internet agora. Tente de novo quando estiver conectado.'; return; }
    if(btn){ btn.disabled = true; btn.textContent = 'Conferindo...'; }
    try{
      const r = await rpc('rrp_aluno_vincular', { p_codigo: cod, p_device: device() });
      if(r && r.ok){
        localStorage.setItem(K_COD, cod);
        localStorage.setItem(K_INFO, JSON.stringify({ escola: r.escola, turma: r.turma, numero: r.numero }));
        localStorage.removeItem(K_ULT);
        await enviar(true);
        atualizarBotoes();
        carregarMural();
        abrirCodigo();
        return;
      }
      const erros = {
        codigo_invalido: 'Código não encontrado. Confira as letras e números do cartão.',
        outro_aparelho: 'Este código já está sendo usado em outro celular. Fale com o professor.'
      };
      if(msg) msg.textContent = erros[r && r.erro] || 'Não foi possível confirmar. Tente de novo.';
    }catch(e){
      if(msg) msg.textContent = 'Sem conexão com o servidor. Tente de novo mais tarde.';
    }
    if(btn){ btn.disabled = false; btn.textContent = 'Confirmar código'; }
  };

  function progressoGame(){
    let fases = 0, estrelas = 0;
    try{ const g = JSON.parse(localStorage.getItem('rr_album_game_v1') || 'null'); if(g){ fases = Math.min(50, g.prog || 0); estrelas = Object.values(g.est || {}).reduce((s, v) => s + (+v || 0), 0); } }catch(e){}
    return { fases, estrelas };
  }

  /* Quem usa sem código de aluno entra só num contador anônimo (no máximo um envio por dia):
     um número aleatório do aparelho e quantas figurinhas, fases e simulados fez. Nenhum nome ou localização. */
  function contarVisitante(){
    if(!ATIVO || codigo() || !navigator.onLine || typeof window.cbProgresso !== 'function') return;
    const hoje = new Date().toDateString();
    if(localStorage.getItem('rrp_visita_v1') === hoje) return;
    const p = window.cbProgresso(), g = progressoGame();
    rpc('rrp_visitante_ping', { p_device: device(), p_figurinhas: p.figurinhas, p_fases: g.fases, p_simulados: p.simulados })
      .then(r => { if(r && r.ok !== undefined) localStorage.setItem('rrp_visita_v1', hoje); }).catch(() => {});
  }

  /* ---------- mural da turma: mensagens positivas publicadas pelo professor ---------- */
  let muralMsgs = [];
  const K_MURAL = 'rrp_mural_visto_v1';
  function novasMural(){ const v = localStorage.getItem(K_MURAL) || ''; return muralMsgs.filter(m => m.criado_em > v).length; }
  function botaoMural(){
    const grade = document.getElementById('cbTileAjuda');
    let t = document.getElementById('cbTileMural');
    if(!codigo()){ if(t) t.remove(); return; }
    if(grade && !t){
      t = document.createElement('button'); t.id = 'cbTileMural'; t.onclick = () => window.cbpAbrirMural();
      grade.insertAdjacentElement('beforebegin', t);
    }
    const n = novasMural();
    if(t) t.innerHTML = `<span>📌</span><b>Mural da turma${n ? ` <i style="background:#ef4444;color:#fff;border-radius:99px;padding:0 7px;font-style:normal;font-size:.8em">${n}</i>` : ''}</b><small>Mensagens da sua turma</small>`;
  }
  async function carregarMural(){
    if(!ATIVO || !codigo() || !navigator.onLine) return botaoMural();
    try{ const r = await rpc('rrp_aluno_mural', { p_codigo: codigo(), p_device: device() }); if(r && r.ok) muralMsgs = r.mensagens || []; }catch(e){}
    botaoMural();
  }
  window.cbpAbrirMural = function(){
    if(typeof modal !== 'function') return;
    if(muralMsgs[0]) localStorage.setItem(K_MURAL, muralMsgs[0].criado_em);
    botaoMural();
    const inf = info() || {};
    modal(`<div class="dx13-card" style="text-align:left"><h2 style="text-align:center">📌 Mural da turma ${esc(inf.turma || '')}</h2>
      ${muralMsgs.length ? muralMsgs.map(m => `<div style="background:rgba(255,200,61,.12);border:1px solid rgba(255,200,61,.45);border-radius:14px;padding:10px 12px;margin:8px 0"><div style="font-size:1.05rem">“${esc(m.texto)}”</div><small style="opacity:.75">${new Date(m.criado_em).toLocaleDateString('pt-BR')}</small></div>`).join('')
        : '<p style="text-align:center">Ainda não há mensagens. Quando a turma criar mensagens com o professor, elas aparecem aqui.</p>'}
      <div style="text-align:center;margin-top:10px"><button class="btn" onclick="fecharModal()">Fechar</button></div></div>`);
  };

  let enviando = false;
  async function enviar(forcar){
    if(!ATIVO || !codigo() || enviando || !navigator.onLine || typeof window.cbProgresso !== 'function') return;
    const p = window.cbProgresso();
    const { fases, estrelas } = progressoGame();
    const assinatura = `${p.figurinhas}|${p.simulados}|${p.pacotes}|${fases}|${estrelas}|${new Date().toDateString()}`;
    if(!forcar && localStorage.getItem(K_ULT) === assinatura) return;
    enviando = true;
    try{
      const r = await rpc('rrp_aluno_progresso', { p_codigo: codigo(), p_device: device(), p_figurinhas: p.figurinhas, p_simulados: p.simulados, p_pacotes: p.pacotes, p_fases: fases, p_estrelas: estrelas });
      if(r && r.ok) localStorage.setItem(K_ULT, assinatura);
      else if(r && r.ok === false) esquecerCodigo(); // código que não existe mais no painel (ou é de outro aparelho): libera para digitar um novo
    }catch(e){}
    enviando = false;
  }

  function atualizarBotoes(){
    const nav = document.querySelector('.topo nav');
    let b = document.getElementById('cbpBtnCodigo');
    if(nav && !b){
      b = document.createElement('button'); b.id = 'cbpBtnCodigo'; b.onclick = () => abrirCodigo();
      const ref = document.getElementById('cbMostrarProfessor');
      if(ref && ref.nextSibling) nav.insertBefore(b, ref.nextSibling); else nav.appendChild(b);
    }
    if(b) b.textContent = codigo() ? '🔑 Meu código' : '🔑 Digitar código do aluno';
    const hero = document.querySelector('.cb-hero');
    let aviso = document.getElementById('cbpAviso');
    if(hero && !codigo() && !aviso && codigoDaUrl()){
      aviso = document.createElement('button'); aviso.id = 'cbpAviso'; aviso.className = 'cbp-aviso';
      aviso.innerHTML = '🔑 <b>Recebeu um cartão com código?</b> Toque aqui para digitar.';
      aviso.onclick = () => abrirCodigo();
      hero.insertAdjacentElement('afterend', aviso);
    }
    if(aviso && codigo()) aviso.remove();
    botaoMural();
  }

  if(!ATIVO) return;
  window.cbpAbrirCodigo = abrirCodigo;
  function iniciar(){
    atualizarBotoes();
    if(codigoDaUrl() && !codigo()) abrirCodigo();
    if(sessionStorage.getItem('rr_reiniciado_aviso')){
      sessionStorage.removeItem('rr_reiniciado_aviso');
      if(typeof modal === 'function') modal(`<div class="dx13-card" style="text-align:center"><h2>Álbum reiniciado</h2><p>O professor autorizou e o seu álbum foi reiniciado. Bom recomeço!</p><button class="btn" onclick="fecharModal()">Começar</button></div>`);
    }
    conferirReinicio();
    setInterval(conferirReinicio, 60000);
    window.addEventListener('online', conferirReinicio);
    enviar(false);
    setTimeout(contarVisitante, 3000);
    carregarMural(); setInterval(carregarMural, 300000); window.addEventListener('online', carregarMural);
    window.addEventListener('online', contarVisitante);
    setInterval(() => enviar(false), 30000);
    window.addEventListener('online', () => enviar(false));
    document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden') enviar(false); });
  }
  if(document.readyState === 'complete') setTimeout(iniciar, 400); else window.addEventListener('load', () => setTimeout(iniciar, 400));
})();
