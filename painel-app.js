// ============================================================
// Painel do Professor / Secretaria — Reino do Respeito
// ============================================================
const Painel = (function(){
  const CFG = window.CB_PAINEL || {};
  const K_SESSAO = 'rrp_sessao_painel';
  const K_NOMES = 'rrp_nomes_locais_v1';
  let sessao = null, dados = null, pesquisas = {}, lancando = null;
  const PERGUNTAS = ['Diferenciar bullying de brincadeira','Identificar cyberbullying','Saber como agir','Empatia antes de postar','Conhecer leis e canais de ajuda',
    'Presenciou humilhação na escola*','Viu exposição nas redes*','Participou de algo que machucou*','Sentiu-se alvo*','Procuraria um adulto',
    'Álbum ajudou a compreender','Simulados ajudaram','Game ajudou a aprender','Missões e desafio ajudaram','Mudou a percepção do tema'];
  function indexarPesquisas(lista){ const m = {}; (lista || []).forEach(r => { (m[r.turma] = m[r.turma] || {})[r.tipo] = r; }); return m; }
  function somarPesquisas(turmaIds, tipo){
    const n = tipo === 'inicial' ? 10 : 15, pos = Array(n).fill(0), resp = Array(n).fill(0); let folhas = 0;
    turmaIds.forEach(id => { const r = (pesquisas[id] || {})[tipo]; if(!r) return; folhas += r.folhas; r.positivas.forEach((v, i) => pos[i] += v); r.respondidas.forEach((v, i) => resp[i] += v); });
    return { folhas, pct: pos.map((v, i) => resp[i] ? v / resp[i] : null) };
  }
  function tabelaPesquisas(turmaIds, classe){
    const a = somarPesquisas(turmaIds, 'inicial'), b = somarPesquisas(turmaIds, 'final');
    if(!a.folhas && !b.folhas) return '<p class="muted peq">Nenhuma folha lançada ainda.</p>';
    const f = v => v == null ? '—' : Math.round(v * 100) + '%';
    const d = (x, y) => (x == null || y == null) ? '—' : ((y - x) >= 0 ? '+' : '') + Math.round((y - x) * 100) + ' p.p.';
    return `<p class="peq muted">Folhas lançadas: inicial ${a.folhas} · final ${b.folhas}. Percentual de quem marcou 3 ou 4 (concordo / algumas ou muitas vezes). *Nas perguntas 6 a 9, quanto menor, melhor.</p>
      <div class="tabwrap"><table class="${classe || 'tabela'}"><thead><tr><th>Nº</th><th>O que mede</th><th>Inicial</th><th>Final</th><th>Variação</th></tr></thead><tbody>
      ${PERGUNTAS.map((q, i) => `<tr><td>${i + 1}</td><td>${q}</td><td>${i < 10 ? f(a.pct[i]) : '—'}</td><td>${f(b.pct[i])}</td><td>${i < 10 ? d(a.pct[i], b.pct[i]) : '—'}</td></tr>`).join('')}
      </tbody></table></div>`;
  }

  const $ = id => document.getElementById(id);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  async function rpc(nome, corpo){
    const r = await fetch(`${CFG.url}/rest/v1/rpc/${nome}`, {
      method: 'POST',
      headers: { apikey: CFG.key, Authorization: `Bearer ${CFG.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo || {})
    });
    const txt = await r.text();
    let j = null; try { j = JSON.parse(txt); } catch(e) {}
    if(!r.ok){
      if(txt.includes('sessao_invalida')){ sair(false); throw new Error('Sua sessão expirou. Entre de novo.'); }
      throw new Error('Não foi possível falar com o servidor.');
    }
    return j;
  }

  function mostrar(t){
    ['telaLogin','telaPainel','telaSenha','semConfig'].forEach(id => $(id).classList.add('oculto'));
    $({login:'telaLogin', painel:'telaPainel', senha:'telaSenha', config:'semConfig'}[t]).classList.remove('oculto');
    $('topoUsuario').classList.toggle('oculto', !(t === 'painel' || t === 'senha'));
  }

  async function entrar(ev){
    ev.preventDefault();
    $('lMsg').textContent = ''; $('lBtn').disabled = true;
    try{
      const r = await rpc('rrp_login', { p_usuario: $('lUsuario').value, p_senha: $('lSenha').value });
      if(!r || !r.ok){ $('lMsg').textContent = (r && r.erro) || 'Não foi possível entrar.'; return; }
      sessao = { token: r.token, nome: r.nome, perfil: r.perfil };
      sessionStorage.setItem(K_SESSAO, JSON.stringify(sessao));
      $('lSenha').value = '';
      await carregar();
    }catch(e){ $('lMsg').textContent = e.message; }
    finally{ $('lBtn').disabled = false; }
  }

  async function sair(chamar = true){
    if(chamar && sessao){ try{ await rpc('rrp_logout', { p_token: sessao.token }); }catch(e){} }
    sessao = null; dados = null; sessionStorage.removeItem(K_SESSAO);
    mostrar('login');
  }

  function abrirSenha(){ $('sMsg').textContent = ''; mostrar('senha'); }
  async function trocarSenha(ev){
    ev.preventDefault();
    try{
      const r = await rpc('rrp_trocar_senha', { p_token: sessao.token, p_atual: $('sAtual').value, p_nova: $('sNova').value });
      if(!r.ok){ $('sMsg').textContent = r.erro; return; }
      $('sAtual').value = ''; $('sNova').value = '';
      alert('Senha alterada.'); mostrar('painel');
    }catch(e){ $('sMsg').textContent = e.message; }
  }

  async function carregar(){
    try{
      dados = await rpc('rrp_painel', { p_token: sessao.token });
      try{ pesquisas = indexarPesquisas(await rpc('rrp_pesquisas_resumo', { p_token: sessao.token })); }catch(e){ pesquisas = {}; }
      try{ historico = await rpc('rrp_historico_reinicios', { p_token: sessao.token }); if(!Array.isArray(historico)) historico = []; }catch(e){ historico = []; }
      try{ respostas = await rpc('rrp_respostas_resumo', { p_token: sessao.token }); if(!Array.isArray(respostas)) respostas = []; }catch(e){ respostas = []; }
      try{ relatos = await rpc('rrp_relatos', { p_token: sessao.token }); relatosOk = Array.isArray(relatos); if(!relatosOk) relatos = []; }catch(e){ relatos = []; relatosOk = false; }
      try{ pedidos = await rpc('rrp_pedidos_reinicio', { p_token: sessao.token }); pedidosOk = Array.isArray(pedidos); if(!pedidosOk) pedidos = []; }catch(e){ pedidos = []; pedidosOk = false; }
      $('quem').textContent = `${dados.nome} · ${dados.perfil === 'secretaria' ? 'Secretaria (todas as escolas)' : 'Escola'}`;
      render(); mostrar('painel');
    }catch(e){ alert(e.message); }
  }


  // ---------- relatos anônimos dos alunos (Pedir ajuda) ----------
  let relatos = [], relatosOk = true, respostas = [];
  function renderDash(){ try{ if(window.PainelDash) PainelDash.render({ dados, respostas, relatos, somarPesquisas, PERGUNTAS }); }catch(e){ console.warn('dashboard', e); } }
  const R_CTX = { comigo: 'Aconteceu comigo', vi: 'Eu presenciei', contaram: 'Um colega me contou' };
  const R_TIPO = { verbal: 'Verbal', fisico: 'Físico', social: 'Social', cyberbullying: 'Cyberbullying', racista: 'Racista', capacitista: 'Capacitista', aparencia: 'Aparência/corpo', outro: 'Outro' };
  const R_ONDE = { sala: 'sala de aula', patio: 'pátio/intervalo', internet: 'internet/celular', caminho: 'caminho da escola', outro: 'outro lugar' };
  function renderRelatos(){
    const box = $('areaRelatos'); if(!box) return;
    box.classList.remove('oculto');
    if(!relatosOk){ box.innerHTML = '<h2>🛡️ Relatos anônimos dos alunos</h2><p class="muted">Os relatos ainda não estão ativados no banco.</p>'; return; }
    const abertos = relatos.filter(r => r.status !== 'concluido');
    const novos = relatos.filter(r => r.status === 'novo').length;
    const item = r => `<div style="border-top:1px solid var(--borda);padding:12px 0">
        <div style="display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center"><b>${r.numero ? 'nº ' + String(r.numero).padStart(2, '0') + ' · ' : ''}${r.codigo ? '<code>' + esc(r.codigo) + '</code>' : ''}${r.aluno && nomes()[r.aluno] ? ' · ' + esc(nomes()[r.aluno]) : ''}</b><span>${esc(r.escola)} · ${esc(r.turma)}</span>
        <span class="muted peq">${new Date(r.criado_em).toLocaleString('pt-BR')}</span>
        <span class="peq" style="padding:2px 8px;border-radius:99px;background:${r.status === 'novo' ? '#7f1d1d' : r.status === 'lido' ? '#78350f' : '#14532d'}">${r.status === 'novo' ? 'NOVO' : r.status === 'lido' ? 'EM ACOMPANHAMENTO' : 'CONCLUÍDO'}</span></div>
        <div class="peq" style="margin:6px 0">${esc(R_CTX[r.contexto] || r.contexto)}${r.onde ? ' · ' + esc(R_ONDE[r.onde] || r.onde) : ''}${r.data_fato ? ' · data aproximada do fato: ' + new Date(r.data_fato + 'T12:00:00').toLocaleDateString('pt-BR') : ''}${(r.tipos || []).length ? ' · <b>' + r.tipos.map(t => esc(R_TIPO[t] || t)).join(', ') + '</b>' : ''}</div>
        ${r.texto ? `<div style="white-space:pre-wrap;background:var(--bg2);border-radius:10px;padding:10px">${esc(r.texto)}</div>` : '<div class="muted peq">Sem texto: o aluno só marcou as opções.</div>'}
        ${r.status !== 'concluido' ? `<div class="linha" style="margin-top:8px;flex-wrap:wrap">
            ${r.status === 'novo' ? `<button class="mini" onclick="Painel.relato('${r.id}', 'lido')">👁 Marcar como lido</button>` : ''}
            <input id="nota_${r.id}" placeholder="Encaminhamento (opcional)" style="flex:1;min-width:200px">
            <button class="mini pri" onclick="Painel.relato('${r.id}', 'concluido')">✔ Concluir</button></div>`
          : `<div class="muted peq" style="margin-top:6px">Concluído em ${r.concluido_em ? new Date(r.concluido_em).toLocaleString('pt-BR') : '—'}${r.concluido_por ? ' por ' + esc(r.concluido_por) : ''}${r.nota ? ' · ' + esc(r.nota) : ''}</div>`}</div>`;
    atualizarSino(novos, abertos.length);
    box.innerHTML = `<h2>🔔 Alertas de bullying e discriminação${novos ? ` <span style="background:#dc2626;border-radius:99px;padding:2px 10px;font-size:.9rem">${novos} novo${novos > 1 ? 's' : ''}</span>` : ''}</h2>
      <p class="muted peq">Relatos enviados pelo botão "🛡️ Pedir ajuda" do álbum. O aluno é identificado pelo nº e pelo código do cartão, confirmados pelo celular vinculado: ninguém consegue relatar em nome de outro colega. O nome aparece se você o anotou na coluna "Nome" da turma. O sino pisca enquanto houver relato novo e fica parado enquanto houver atendimento pendente. Só as pesquisas em papel são anônimas. Situações graves devem seguir o protocolo da escola (coordenação, família e, se for o caso, Conselho Tutelar).</p>
      ${abertos.length ? abertos.map(item).join('') : '<p class="muted">Nenhum relato em aberto.</p>'}
      ${relatos.length > abertos.length ? `<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">Concluídos (${relatos.length - abertos.length})</summary>${relatos.filter(r => r.status === 'concluido').map(item).join('')}</details>` : ''}`;
  }
  function atualizarSino(novos, pend){
    let b = $('sinoRelatos');
    if(!b){
      b = document.createElement('button'); b.id = 'sinoRelatos'; b.type = 'button'; b.setAttribute('aria-label', 'Alertas de bullying');
      b.innerHTML = '🔔<span></span>';
      b.onclick = () => { const box = $('areaRelatos'); if(box) box.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      document.body.appendChild(b);
      const st = document.createElement('style');
      st.textContent = '#sinoRelatos{position:fixed;z-index:50;top:auto;bottom:22px;right:22px;width:52px;height:52px;border-radius:50%;border:1px solid #ef4444;background:#280b12;color:#fecaca;font-size:1.4rem;display:grid;place-items:center;cursor:pointer;box-shadow:0 12px 28px rgba(0,0,0,.35)}#sinoRelatos span{position:absolute;top:-5px;right:-4px;min-width:21px;height:21px;padding:0 5px;border-radius:999px;background:#ef4444;color:#fff;font-size:.7rem;font-weight:900;display:grid;place-items:center}#sinoRelatos.pisca{animation:sinoPisca 1s ease-in-out infinite}@keyframes sinoPisca{50%{transform:rotate(-14deg) scale(1.08);box-shadow:0 0 0 8px rgba(239,68,68,.25)}}';
      document.head.appendChild(st);
    }
    b.hidden = !(novos || pend);
    b.style.display = (novos || pend) ? '' : 'none';
    b.querySelector('span').textContent = String(novos || pend);
    b.classList.toggle('pisca', novos > 0);
    b.title = novos ? `${novos} relato(s) novo(s)` : `${pend} relato(s) em acompanhamento`;
  }
  async function relato(id, status){
    const nota = ($('nota_' + id) || {}).value || null;
    try{
      const r = await rpc('rrp_relato_atualizar', { p_token: sessao.token, p_id: id, p_status: status, p_nota: nota });
      if(!r || !r.ok){ alert((r && r.erro) || 'Não foi possível atualizar.'); return; }
      relatos = await rpc('rrp_relatos', { p_token: sessao.token }); renderRelatos();
    }catch(e){ alert(e.message); }
  }

  // ---------- pedidos de reinício do álbum ----------
  let pedidos = [], pedidosOk = true, historico = [];
  function renderPedidos(){
    const box = $('areaPedidos'); if(!box) return;
    box.classList.remove('oculto');
    if(!pedidosOk){ box.innerHTML = `<h2>🔄 Pedidos para reiniciar o álbum</h2><p class="muted">⚠️ Os pedidos ainda não estão ativados no banco. No Supabase, abra o <b>SQL Editor</b>, cole o conteúdo do arquivo <code>supabase/PAINEL_PILOTO_v4.sql</code> e clique em <b>Run</b>. Depois clique em ↻ Atualizar.</p>`; return; }
    if(!pedidos.length){ box.innerHTML = `<h2>🔄 Pedidos para reiniciar o álbum</h2><p class="muted">Nenhum pedido no momento. Quando um aluno pedir pelo app (menu ☰ Mais → 🔒 Pedir ao professor para reiniciar), o pedido aparece aqui com os botões Autorizar e Recusar.</p>` + blocoHistorico(); return; }
    const n = nomes();
    box.innerHTML = `<h2>🔄 Pedidos para reiniciar o álbum (${pedidos.length})</h2>
      <p class="muted peq">O aluno pediu pelo app. Se autorizar, o aparelho dele apaga todo o progresso (álbum, simulados, missões e game) na próxima vez que abrir com internet. Antes de apagar, uma cópia fica guardada no histórico abaixo.</p>
      ${pedidos.map(p => `<div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;border-top:1px solid var(--borda);padding:10px 0">
          <div><b>nº ${p.numero}</b> · <code>${esc(p.codigo)}</code>${n[p.id] ? ' · <b>' + esc(n[p.id]) + '</b>' : ''}<br>
          <span class="muted peq">${esc(p.escola)} · ${esc(p.turma)} · ${p.figurinhas}/50 figurinhas · pedido ${quando(p.pedido_em)}</span></div>
          ${p.autorizado ? '<span class="muted peq">✅ Autorizado — aguardando o aparelho abrir</span>'
            : `<div class="linha"><button class="mini perigo" onclick="Painel.responderReinicio('${p.id}', true)">Autorizar</button><button class="mini" onclick="Painel.responderReinicio('${p.id}', false)">Recusar</button></div>`}</div>`).join('')}` + blocoHistorico();
  }
  function blocoHistorico(){
    if(!historico.length) return '';
    const n = nomes();
    return `<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">📜 Histórico de reinícios (${historico.length}) — progresso guardado antes de zerar</summary>
      ${historico.map(h => `<div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;border-top:1px solid var(--borda);padding:10px 0">
        <div><b>nº ${h.numero}</b> · <code>${esc(h.codigo)}</code>${n[h.aluno] ? ' · <b>' + esc(n[h.aluno]) + '</b>' : ''}<br>
        <span class="muted peq">${esc(h.escola)} · ${esc(h.turma)} · reiniciado em ${new Date(h.feito_em).toLocaleString('pt-BR')}${h.autorizado_por ? ' · autorizado por ' + esc(h.autorizado_por) : ''}</span><br>
        <span class="peq">Tinha: <b>${h.figurinhas}/50</b> figurinhas · <b>${h.simulados}</b> simulados · <b>${h.pacotes}</b> pacotes${h.ultimo_uso ? ' · último uso ' + new Date(h.ultimo_uso).toLocaleDateString('pt-BR') : ''}</span></div>
        ${h.tem_copia ? `<button class="mini" onclick="Painel.baixarCopia('${h.id}', '${esc(h.codigo)}')">⬇ Cópia completa</button>` : ''}</div>`).join('')}</details>`;
  }
  async function baixarCopia(id, cod){
    try{
      const r = await rpc('rrp_copia_reinicio', { p_token: sessao.token, p_id: id });
      if(!r || !r.ok || !r.copia){ alert((r && r.erro) || 'Cópia não encontrada.'); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(r.copia, null, 2)], { type: 'application/json' }));
      a.download = `progresso_${cod}_${(r.copia.data || '').slice(0, 10)}.json`; a.click();
    }catch(e){ alert(e.message); }
  }
  async function responderReinicio(id, autorizar){
    if(autorizar && !confirm('Autorizar? Todo o progresso deste aluno no aparelho será apagado e não tem como desfazer.')) return;
    try{
      const r = await rpc('rrp_responder_reinicio', { p_token: sessao.token, p_aluno: id, p_autorizar: autorizar });
      if(!r || !r.ok){ alert((r && r.erro) || 'Não foi possível responder.'); }
    }catch(e){ alert(e.message); }
    await carregar();
  }

  // ---------- nomes só neste navegador ----------
  function nomes(){ try{ return JSON.parse(localStorage.getItem(K_NOMES) || '{}'); }catch(e){ return {}; } }
  function salvarNome(id, valor){ const n = nomes(); if(valor.trim()) n[id] = valor.trim().slice(0, 80); else delete n[id]; localStorage.setItem(K_NOMES, JSON.stringify(n)); }

  // ---------- métricas ----------
  function metricas(alunos){
    const ativos = alunos.filter(a => a.vinculado);
    const media = ativos.length ? ativos.reduce((s, a) => s + a.figurinhas, 0) / ativos.length : 0;
    const completos = alunos.filter(a => a.figurinhas >= 50).length;
    const semana = alunos.filter(a => a.ultimo_uso && (Date.now() - new Date(a.ultimo_uso)) < 7 * 864e5).length;
    return { total: alunos.length, ativos: ativos.length, media, completos, semana };
  }
  function blocoMetricas(m){
    return `<div><span>Alunos com cartão</span><b>${m.total}</b></div>
      <div><span>Códigos ativados</span><b>${m.ativos}</b></div>
      <div><span>Média de figurinhas (ativos)</span><b>${m.media.toFixed(1).replace('.', ',')}/50</b></div>
      <div><span>Álbuns completos · usaram na semana</span><b>${m.completos} · ${m.semana}</b></div>`;
  }
  function quando(iso){
    if(!iso) return '—';
    const d = (Date.now() - new Date(iso)) / 864e5;
    if(d < 1) return 'hoje'; if(d < 2) return 'ontem'; return `há ${Math.floor(d)} dias`;
  }

  function render(){
    renderRelatos();
    renderPedidos();
    renderDash();
    const sec = dados.perfil === 'secretaria';
    $('areaSecretaria').classList.toggle('oculto', !sec);
    const todos = dados.escolas.flatMap(e => e.turmas.flatMap(t => t.alunos));
    $('tituloVisao').textContent = sec ? 'Visão da rede' : (dados.escolas[0] ? dados.escolas[0].nome : 'Minha escola');
    $('metricasGerais').innerHTML = blocoMetricas(metricas(todos));
    $('atualizadoEm').textContent = 'Atualizado às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const todasTurmas = dados.escolas.flatMap(e => e.turmas.map(t => t.id));
    $('resultadoGeral').innerHTML = tabelaPesquisas(todasTurmas);
    $('resumoEscolas').innerHTML = sec && dados.escolas.length ? `<div class="tabwrap"><table class="tabela"><thead><tr><th>Escola</th><th>Turmas</th><th>Alunos</th><th>Ativados</th><th>Média figurinhas</th><th>Completos</th></tr></thead><tbody>${
      dados.escolas.map(e => { const m = metricas(e.turmas.flatMap(t => t.alunos)); return `<tr><td>${esc(e.nome)}</td><td>${e.turmas.length}</td><td>${m.total}</td><td>${m.ativos}</td><td>${m.media.toFixed(1).replace('.', ',')}</td><td>${m.completos}</td></tr>`; }).join('')
    }</tbody></table></div>` : '';

    const n = nomes();
    $('escolas').innerHTML = dados.escolas.map(e => `
      <section class="card escola">
        <div class="linha" style="justify-content:space-between"><h2>${esc(e.nome)}</h2><div class="linha"><span class="muted peq">${e.turmas.length} turma(s)</span><button class="mini sol" onclick="Painel.relatorio('${e.id}')">📄 Relatório da escola</button></div></div>
        ${sec ? `<details><summary>Logins desta escola (${e.usuarios.length})</summary>
          <p class="muted peq">${e.usuarios.length ? e.usuarios.map(u => `${esc(u.usuario)} (${esc(u.nome)})`).join(' · ') : 'Nenhum login criado.'}</p>
          <div class="linha"><input id="u_${e.id}" placeholder="usuário (ex.: escola.horizonte)"><input id="un_${e.id}" placeholder="Nome (ex.: Coordenação)"><input id="us_${e.id}" type="password" placeholder="Senha (mín. 8)"><button onclick="Painel.criarLogin('${e.id}')">Criar login</button></div>
          <div id="mu_${e.id}" class="msg"></div></details>` : ''}
        <details ${e.turmas.length ? '' : 'open'}><summary>Nova turma</summary>
          <div class="linha"><input id="t_${e.id}" placeholder="Turma (ex.: 6º A)"><input id="tq_${e.id}" type="number" min="1" max="60" value="30" style="width:110px" title="Número de alunos"><button class="pri" onclick="Painel.criarTurma('${e.id}')">Criar turma e gerar códigos</button></div>
          <div id="mt_${e.id}" class="msg"></div></details>
        ${e.turmas.map(t => {
          const m = metricas(t.alunos);
          return `<div class="turma">
            <div class="linha" style="justify-content:space-between">
              <h3>${esc(t.nome)} <span class="muted peq">· ${m.ativos}/${m.total} ativados · média ${m.media.toFixed(1).replace('.', ',')} figurinhas</span></h3>
              <div class="linha"><button class="mini sol" onclick="Painel.cartoes('${e.id}','${t.id}')">🖨 Imprimir cartões</button><button class="mini" onclick="Painel.csv('${e.id}','${t.id}')">Baixar planilha</button><button class="mini" onclick="Painel.certificados('${e.id}','${t.id}')">🏅 Certificados</button><button class="mini pri" onclick="Painel.abrirLancamento('${t.id}')">📝 Lançar pesquisas</button><button class="mini" onclick="Painel.addAluno('${t.id}')">+ Aluno</button><button class="mini perigo" onclick="Painel.excluirTurma('${t.id}','${esc(t.nome)}')">Excluir turma</button></div>
            </div>
            <div class="tabwrap"><table class="tabela"><thead><tr><th>Nº</th><th>Nome (só neste navegador)</th><th>Código</th><th>Situação</th><th>Figurinhas</th><th class="esconde-mob">Simulados</th><th class="esconde-mob">Último uso</th><th></th></tr></thead><tbody>
            ${t.alunos.map(a => `<tr>
              <td><b>${String(a.numero).padStart(2, '0')}</b></td>
              <td><input class="nome-local" value="${esc(n[a.id] || '')}" placeholder="opcional" onchange="Painel.nome('${a.id}', this.value)"></td>
              <td class="cod">${esc(a.codigo)}</td>
              <td>${a.alerta_aparelho ? '<span class="pill p-alerta" title="Alguém tentou usar este código em outro celular">⚠ outro celular</span>' : a.vinculado ? '<span class="pill p-ok">Ativo</span>' : '<span class="pill p-nao">Aguardando</span>'}${a.reinicios ? ` <span class="pill p-alerta" title="O aluno reiniciou o álbum no celular; o painel guarda o maior progresso">↺ ${a.reinicios}</span>` : ''}</td>
              <td><span class="barra"><i style="width:${Math.round(a.figurinhas / 50 * 100)}%"></i></span>${a.figurinhas}/50</td>
              <td class="esconde-mob">${a.simulados}/5</td>
              <td class="esconde-mob">${quando(a.ultimo_uso)}</td>
              <td class="linha">${a.vinculado || a.alerta_aparelho ? `<button class="mini" title="Use quando o aluno trocar de celular" onclick="Painel.liberar('${a.id}', false)">Liberar celular</button>` : ''}<button class="mini" title="Gera um código novo (cartão perdido)" onclick="Painel.liberar('${a.id}', true)">Novo código</button></td>
            </tr>`).join('')}
            </tbody></table></div>
            ${lancando === t.id ? blocoLancamento(t) : ''}
            <details><summary>📊 Resultado das pesquisas desta turma</summary>${tabelaPesquisas([t.id])}</details></div>`;
        }).join('')}
      </section>`).join('') || '<section class="card"><p class="muted">Nenhuma escola cadastrada ainda.</p></section>';
  }

  // ---------- ações ----------
  async function acao(nome, corpo, msgId){
    try{
      const r = await rpc(nome, Object.assign({ p_token: sessao.token }, corpo));
      if(!r.ok){ if(msgId && $(msgId)) $(msgId).textContent = r.erro; else alert(r.erro); return false; }
      await carregar(); return true;
    }catch(e){ alert(e.message); return false; }
  }
  const criarEscola = () => acao('rrp_criar_escola', { p_nome: $('novaEscola').value }, 'msgEscola').then(ok => { if(ok) $('novaEscola').value = ''; });
  const criarTurma = id => acao('rrp_criar_turma', { p_escola: id, p_nome: $('t_' + id).value, p_alunos: parseInt($('tq_' + id).value, 10) }, 'mt_' + id);
  const criarLogin = id => acao('rrp_criar_usuario_escola', { p_escola: id, p_usuario: $('u_' + id).value, p_nome: $('un_' + id).value, p_senha: $('us_' + id).value }, 'mu_' + id);
  const addAluno = t => acao('rrp_adicionar_aluno', { p_turma: t });
  function liberar(a, novo){
    const txt = novo ? 'Gerar um código novo para este aluno? O cartão antigo deixa de funcionar e será preciso imprimir outro.' : 'Liberar o código para ser usado em outro celular? Use quando o aluno trocar de aparelho.';
    if(confirm(txt)) acao('rrp_liberar_aparelho', { p_aluno: a, p_novo_codigo: novo });
  }
  function excluirTurma(t, nome){
    if(prompt(`Isto apaga a turma ${nome} e todos os códigos e progressos dela. Para confirmar, digite EXCLUIR`) === 'EXCLUIR') acao('rrp_excluir_turma', { p_turma: t });
  }

  function achar(eId, tId){ const e = dados.escolas.find(x => x.id === eId); return { e, t: e && e.turmas.find(x => x.id === tId) }; }

  function cartoes(eId, tId){
    const { e, t } = achar(eId, tId); if(!t) return;
    const n = nomes();
    const site = new URL('index.html', location.href).href.replace(/index\.html$/, '');
    const qrDe = cod => { try{ const q = qrcode(0, 'M'); q.addData(site + 'index.html?codigo=' + cod); q.make(); return q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); }catch(e){ return ''; } };
    const w = window.open('', '_blank');
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Cartões ${esc(t.nome)}</title><style>
      @page{size:A4;margin:8mm}body{font-family:Arial,sans-serif;margin:0;color:#111}
      .grade{display:grid;grid-template-columns:1fr 1fr;gap:4mm}
      .c{border:1.5px dashed #555;border-radius:4mm;padding:4mm 5mm;height:64mm;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;break-inside:avoid}
      .t{font-size:9pt;color:#333}.t b{font-size:10pt;color:#111}
      .cod{font-family:Consolas,monospace;font-size:26pt;font-weight:800;letter-spacing:.2em;text-align:center;border:2px solid #111;border-radius:3mm;padding:1.5mm 0;margin:1.5mm 0}
      .baixo{display:flex;gap:3mm;align-items:center}.qr{width:22mm;height:22mm;flex:0 0 22mm}.qr svg{width:100%;height:100%}
      ol{margin:0;padding-left:4.5mm;font-size:8.2pt;line-height:1.3}
      .nome{font-size:8.5pt;border-bottom:1px solid #999;min-height:4mm}
      .ac{text-align:center;margin:6mm 0}button{font-size:14px;padding:8px 16px}
      @media print{.ac{display:none}}
    </style></head><body><div class="ac"><button onclick="print()">Imprimir</button></div><div class="grade">
    ${t.alunos.map(a => `<div class="c">
      <div class="t"><b>Reino do Respeito · Álbum Combate ao Bullying</b><br>${esc(e.nome)} · Turma ${esc(t.nome)} · Nº ${String(a.numero).padStart(2, '0')}</div>
      <div class="nome">${esc(n[a.id] || '')}</div>
      <div class="cod">${esc(a.codigo)}</div>
      <div class="baixo"><div class="qr">${qrDe(a.codigo)}</div><ol><li>Aponte a câmera do celular para o QR Code. O código entra sozinho.</li><li>Sem câmera: abra ${esc(site)} e toque em <b>☰ Mais → Digitar código do aluno</b>.</li><li>Não digite seu nome.</li><li>Guarde o cartão: o código funciona só no seu celular.</li></ol></div>
    </div>`).join('')}
    </div></body></html>`);
    w.document.close();
  }

  function csv(eId, tId){
    const { e, t } = achar(eId, tId); if(!t) return;
    const n = nomes();
    const linhas = [['Escola', 'Turma', 'Nº', 'Nome (local)', 'Código', 'Situação', 'Figurinhas', 'Simulados', 'Pacotes', 'Último uso']]
      .concat(t.alunos.map(a => [e.nome, t.nome, a.numero, n[a.id] || '', a.codigo, a.vinculado ? 'Ativo' : 'Aguardando', a.figurinhas, a.simulados, a.pacotes, a.ultimo_uso ? new Date(a.ultimo_uso).toLocaleString('pt-BR') : '']));
    const txt = '﻿' + linhas.map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const b = new Blob([txt], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a'); link.href = URL.createObjectURL(b);
    link.download = `progresso_${e.nome}_${t.nome}.csv`.replace(/[^\w.\-]+/g, '_'); link.click();
  }



  // ---------- lançamento das pesquisas em papel ----------
  let tipoLanc = 'inicial', ultimoLanc = [];
  function blocoLancamento(t){
    const r = pesquisas[t.id] || {};
    const n = tipoLanc === 'inicial' ? 10 : 15;
    return `<div class="lanc">
      <div class="linha" style="justify-content:space-between"><h3>📝 Lançar folhas — ${esc(t.nome)}</h3><button class="mini" onclick="Painel.abrirLancamento(null)">Fechar</button></div>
      <div class="linha"><label><input type="radio" name="tipoLanc" ${tipoLanc === 'inicial' ? 'checked' : ''} onchange="Painel.tipoLanc('inicial','${t.id}')"> Pesquisa inicial (10)</label>
        <label><input type="radio" name="tipoLanc" ${tipoLanc === 'final' ? 'checked' : ''} onchange="Painel.tipoLanc('final','${t.id}')"> Pesquisa final (15)</label>
        <span class="muted peq">Lançadas: inicial <b>${(r.inicial || {}).folhas || 0}</b> · final <b>${(r.final || {}).folhas || 0}</b></span></div>
      <p class="peq muted">Para cada folha, digite as marcações em ordem: <b>1</b> = Discordo totalmente/Nunca · <b>2</b> = Discordo/Raramente · <b>3</b> = Concordo/Algumas vezes · <b>4</b> = Concordo totalmente/Muitas vezes · <b>0</b> = em branco. Ao completar ${n} números, a folha é salva sozinha.</p>
      <input id="lancCampo" class="lanc-campo" inputmode="numeric" maxlength="${n}" placeholder="${'3'.repeat(n)}" oninput="Painel.digitarLanc(this,'${t.id}')" autocomplete="off">
      <div id="lancMsg" class="peq"></div>
      ${ultimoLanc.length ? `<button class="mini" onclick="Painel.desfazerLanc('${t.id}')">↶ Desfazer a última folha</button>` : ''}
    </div>`;
  }
  function abrirLancamento(t){ lancando = t; ultimoLanc = []; render(); setTimeout(() => { const c = $('lancCampo'); if(c) c.focus(); }, 50); }
  function trocarTipo(tp, t){ tipoLanc = tp; render(); setTimeout(() => { const c = $('lancCampo'); if(c) c.focus(); }, 50); }
  let salvandoLanc = false;
  async function digitarLanc(campo, t){
    campo.value = campo.value.replace(/[^0-4]/g, '');
    const n = tipoLanc === 'inicial' ? 10 : 15;
    if(campo.value.length < n || salvandoLanc) return;
    salvandoLanc = true;
    const resp = campo.value.split('').map(Number);
    try{
      const r = await rpc('rrp_lancar_pesquisa', { p_token: sessao.token, p_turma: t, p_tipo: tipoLanc, p_respostas: resp });
      if(!r.ok){ $('lancMsg').textContent = r.erro; salvandoLanc = false; return; }
      ultimoLanc.push(r.id);
      pesquisas = indexarPesquisas(await rpc('rrp_pesquisas_resumo', { p_token: sessao.token }));
      render();
      const c = $('lancCampo'); if(c){ c.focus(); }
      const m = $('lancMsg'); if(m){ m.textContent = `✅ Folha salva (${resp.join(' ')}). Total desta pesquisa: ${r.total}.`; m.style.color = '#86efac'; }
    }catch(e){ const m = $('lancMsg'); if(m) m.textContent = e.message; }
    salvandoLanc = false;
  }
  async function desfazerLanc(t){
    const id = ultimoLanc.pop(); if(!id) return;
    try{ await rpc('rrp_excluir_pesquisa', { p_token: sessao.token, p_id: id }); pesquisas = indexarPesquisas(await rpc('rrp_pesquisas_resumo', { p_token: sessao.token })); render(); const m = $('lancMsg'); if(m) m.textContent = 'Última folha removida.'; }catch(e){ alert(e.message); }
  }

  // ---------- exportar tudo ----------
  function exportarTudo(){
    if(!dados) return;
    const n = nomes();
    const linhas = [['Escola', 'Turma', 'Nº', 'Nome (local)', 'Código', 'Situação', 'Figurinhas', 'Simulados', 'Pacotes', 'Reinícios', 'Último uso']];
    dados.escolas.forEach(e => e.turmas.forEach(t => t.alunos.forEach(a => linhas.push([e.nome, t.nome, a.numero, n[a.id] || '', a.codigo, a.vinculado ? 'Ativo' : 'Aguardando', a.figurinhas, a.simulados, a.pacotes, a.reinicios || 0, a.ultimo_uso ? new Date(a.ultimo_uso).toLocaleString('pt-BR') : '']))));
    baixarCsv(linhas, `progresso_completo_${new Date().toISOString().slice(0, 10)}.csv`);
  }
  function baixarCsv(linhas, nome){
    const txt = '﻿' + linhas.map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
    link.download = nome.replace(/[^\w.\-]+/g, '_'); link.click();
  }

  // ---------- relatório ----------
  function janela(titulo, corpo, css){
    const w = window.open('', '_blank');
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>
      @page{size:A4;margin:14mm}body{font-family:Arial,sans-serif;color:#111;margin:0;font-size:11pt}
      h1{font-size:17pt;margin:0 0 2mm}h2{font-size:13pt;margin:7mm 0 2mm;border-bottom:2px solid #333;padding-bottom:1mm}
      .sub{color:#444;font-size:10pt}.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm;margin:4mm 0}
      .kpis div{border:1px solid #bbb;border-radius:3mm;padding:3mm}.kpis b{display:block;font-size:17pt}.kpis span{font-size:8.5pt;color:#444}
      table{width:100%;border-collapse:collapse;font-size:9.5pt}th,td{border:1px solid #999;padding:1.6mm 2mm;text-align:left}th{background:#eee}
      .bar{display:inline-block;height:3mm;background:#f59e0b;vertical-align:middle}.ac{text-align:center;margin:5mm}@media print{.ac{display:none}}
      .nota{font-size:9pt;color:#333;margin-top:4mm;border-left:3px solid #999;padding-left:3mm}${css || ''}
    </style></head><body><div class="ac"><button onclick="print()" style="font-size:14px;padding:8px 18px">Imprimir / salvar em PDF</button></div>${corpo}</body></html>`);
    w.document.close();
  }
  function relatorio(eId){
    const e = dados.escolas.find(x => x.id === eId); if(!e) return;
    const todos = e.turmas.flatMap(t => t.alunos); const m = metricas(todos);
    const faixa = (a, b) => todos.filter(x => x.vinculado && x.figurinhas >= a && x.figurinhas <= b).length;
    const corpo = `<h1>Relatório do piloto — ${esc(e.nome)}</h1>
      <div class="sub">Reino do Respeito · Álbum Combate ao Bullying e ao Cyberbullying · gerado em ${new Date().toLocaleString('pt-BR')}</div>
      <div class="kpis"><div><b>${m.total}</b><span>alunos com cartão</span></div><div><b>${m.ativos}</b><span>códigos ativados (${m.total ? Math.round(m.ativos / m.total * 100) : 0}%)</span></div>
      <div><b>${m.media.toFixed(1).replace('.', ',')}</b><span>média de figurinhas (ativos, de 50)</span></div><div><b>${m.completos}</b><span>álbuns completos</span></div></div>
      <h2>Por turma</h2><table><tr><th>Turma</th><th>Alunos</th><th>Ativados</th><th>Média de figurinhas</th><th>Simulados (média)</th><th>Completos</th><th>Usaram na última semana</th></tr>
      ${e.turmas.map(t => { const k = metricas(t.alunos); const at = t.alunos.filter(a => a.vinculado); const sim = at.length ? at.reduce((s, a) => s + a.simulados, 0) / at.length : 0;
        return `<tr><td>${esc(t.nome)}</td><td>${k.total}</td><td>${k.ativos}</td><td><span class="bar" style="width:${Math.round(k.media / 50 * 30)}mm"></span> ${k.media.toFixed(1).replace('.', ',')}</td><td>${sim.toFixed(1).replace('.', ',')} de 5</td><td>${k.completos}</td><td>${k.semana}</td></tr>`; }).join('')}</table>
      <h2>Distribuição do progresso (alunos ativos)</h2><table><tr><th>Figurinhas coladas</th><th>Alunos</th></tr>
      <tr><td>0 a 12</td><td>${faixa(0, 12)}</td></tr><tr><td>13 a 25</td><td>${faixa(13, 25)}</td></tr><tr><td>26 a 49</td><td>${faixa(26, 49)}</td></tr><tr><td>50 (completo)</td><td>${faixa(50, 50)}</td></tr></table>
      <h2>Resultados das pesquisas (antes e depois)</h2>
      <p>Pesquisas em papel, anônimas, lançadas no painel.</p>${tabelaPesquisas(e.turmas.map(t => t.id), 'tab')}
      <p class="nota">Privacidade: o sistema não guarda nomes de alunos. Os alunos são identificados apenas por códigos aleatórios; a correspondência com os nomes fica com a escola. O progresso no álbum é um indicador de engajamento, não uma avaliação.</p>`;
    janela('Relatório ' + e.nome, corpo);
  }

  // ---------- certificados ----------
  function certificados(eId, tId){
    const { e, t } = achar(eId, tId); if(!t) return;
    const n = nomes();
    const lista = t.alunos.filter(a => a.figurinhas >= 50);
    if(!lista.length){ alert('Nenhum aluno desta turma completou o álbum ainda (50 figurinhas).'); return; }
    const data = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
    const corpo = lista.map(a => `<div class="cert"><div class="borda">
      <div class="selo">🏅</div><h1>Certificado</h1>
      <p class="txt">Certificamos que</p><div class="nome">${esc(n[a.id] || '')}</div>
      <p class="txt">estudante da turma <b>${esc(t.nome)}</b> da <b>${esc(e.nome)}</b>, completou o<br><b>Reino do Respeito · Álbum Combate ao Bullying e ao Cyberbullying</b>,<br>reconhecendo, prevenindo e enfrentando o bullying com respeito e empatia.</p>
      <p class="data">Beberibe/CE, ${data}.</p>
      <div class="ass"><div>Professor(a) responsável</div><div>Direção da escola</div></div>
      <p class="rod">Projeto: Prof. Carlos André Tavares de Lima</p></div></div>`).join('');
    janela('Certificados ' + t.nome, corpo, `@page{size:A4 landscape;margin:10mm}.cert{page-break-after:always;height:180mm;display:flex}.cert:last-child{page-break-after:auto}
      .borda{flex:1;border:3mm double #4338ca;border-radius:5mm;padding:10mm 16mm;text-align:center;display:flex;flex-direction:column;justify-content:center}
      .selo{font-size:28pt}.cert h1{font-size:30pt;letter-spacing:.1em;color:#312e81;text-transform:uppercase}.txt{font-size:13pt;line-height:1.5;margin:2mm 0}
      .nome{font-size:22pt;font-weight:bold;border-bottom:1px solid #333;min-height:12mm;margin:2mm 25mm}.data{margin-top:6mm}
      .ass{display:flex;justify-content:space-around;margin-top:12mm}.ass div{border-top:1px solid #333;padding-top:1mm;width:70mm;font-size:10pt}.rod{font-size:8.5pt;color:#555;margin-top:6mm}`);
  }

  // ---------- início ----------
  if(!CFG.url || !CFG.key){ mostrar('config'); }
  else{
    try{ sessao = JSON.parse(sessionStorage.getItem(K_SESSAO) || 'null'); }catch(e){}
    if(sessao) carregar(); else mostrar('login');
  }

  return { relato, responderReinicio, baixarCopia, abrirLancamento, tipoLanc: trocarTipo, digitarLanc, desfazerLanc, exportarTudo, relatorio, certificados, entrar, sair, abrirSenha, trocarSenha, carregar, mostrar, criarEscola, criarTurma, criarLogin, addAluno, liberar, excluirTurma, cartoes, csv, nome: salvarNome };
})();
