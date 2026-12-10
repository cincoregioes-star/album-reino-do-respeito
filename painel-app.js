// ============================================================
// Área da Escola — Reino do Respeito
// Um único painel com quatro perfis:
//  admin       → suporte e configuração de toda a rede
//  secretaria  → vê todas as escolas, somente leitura
//  coordenador → gerencia a própria escola (turmas, professores, códigos)
//  professor   → acompanha e opera as turmas vinculadas a ele
// ============================================================
const Painel = (function(){
  const CFG = window.CB_PAINEL || {};
  const K_SESSAO = 'rrp_sessao_painel';
  const K_NOMES = 'rrp_nomes_locais_v1';
  const K_ANO = 'rrp_ano_painel';
  const TOT_FIG = 50, TOT_FASES = 50, TOT_SIM = 5;
  const PERFIS = { admin: 'Administrador', secretaria: 'Secretaria de Educação', coordenador: 'Coordenação', professor: 'Professor(a)' };
  const PAPEIS = {
    admin: '<b>Administrador.</b> Cadastra escolas e logins de toda a rede, dá suporte e pode ajustar qualquer turma.',
    secretaria: '<b>Secretaria de Educação.</b> Acesso a todas as escolas e turmas para acompanhamento. Este perfil é somente leitura: alterações são feitas pela coordenação de cada escola ou pelo administrador.',
    coordenador: '<b>Coordenação.</b> Cria as turmas da escola, gera os códigos dos alunos, cria os logins dos professores e define quais turmas cada um acompanha.',
    professor: '<b>Professor(a).</b> Acompanha as turmas vinculadas ao seu login: imprime os cartões, libera celulares, autoriza reinícios e lança as pesquisas em papel.'
  };
  let sessao = null, dados = null, pesquisas = {}, lancando = null, pedidos = [], historico = [];
  let anoSel = localStorage.getItem(K_ANO) || '';
  let escSel = localStorage.getItem('rrp_escola_painel') || '', turSel = localStorage.getItem('rrp_turma_painel') || '';

  const PERGUNTAS = ['Diferenciar bullying de brincadeira','Identificar cyberbullying','Saber como agir','Empatia antes de postar','Conhecer leis e canais de ajuda',
    'Presenciou humilhação na escola*','Viu exposição nas redes*','Participou de algo que machucou*','Sentiu-se alvo*','Procuraria um adulto',
    'Álbum ajudou a compreender','Simulados ajudaram','Game ajudou a aprender','Missões e desafio ajudaram','Mudou a percepção do tema'];

  const $ = id => document.getElementById(id);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dec = v => v.toFixed(1).replace('.', ',');
  const perfil = () => dados ? dados.perfil : '';
  const leitura = () => perfil() === 'secretaria';
  const gereEscola = e => perfil() === 'admin' || (perfil() === 'coordenador' && dados.escola_id === e.id);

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
      sessao = { token: r.token };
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

  function indexarPesquisas(lista){ const m = {}; (lista || []).forEach(r => { (m[r.turma] = m[r.turma] || {})[r.tipo] = r; }); return m; }

  async function carregar(){
    try{
      dados = await rpc('rrp_painel', { p_token: sessao.token });
      const [p, h, pe, rs, rl, lx, vs, mu] = await Promise.all([
        rpc('rrp_pesquisas_resumo', { p_token: sessao.token }).catch(() => []),
        rpc('rrp_historico_reinicios', { p_token: sessao.token }).catch(() => []),
        rpc('rrp_pedidos_reinicio', { p_token: sessao.token }).catch(() => []),
        rpc('rrp_respostas_resumo', { p_token: sessao.token }).catch(() => []),
        rpc('rrp_relatos', { p_token: sessao.token }).catch(() => null),
        rpc('rrp_lixeira', { p_token: sessao.token }).catch(() => []),
        dados.perfil === 'admin' ? rpc('rrp_visitantes_resumo', { p_token: sessao.token }).catch(() => null) : null,
        rpc('rrp_mural_lista', { p_token: sessao.token }).catch(() => [])
      ]);
      respostas = Array.isArray(rs) ? rs : [];
      relatosOk = Array.isArray(rl); relatos = relatosOk ? rl : [];
      lixeira = Array.isArray(lx) ? lx : [];
      visitantes = vs && vs.ok ? vs : null;
      mural = {}; (Array.isArray(mu) ? mu : []).forEach(m => (mural[m.turma] = mural[m.turma] || []).push(m));
      pesquisas = indexarPesquisas(p);
      historico = Array.isArray(h) ? h : [];
      pedidos = Array.isArray(pe) ? pe : [];
      $('quem').innerHTML = `${esc(dados.nome)} · <span class="perfil">${PERFIS[dados.perfil] || esc(dados.perfil)}</span>`;
      render(); mostrar('painel');
    }catch(e){ alert(e.message); }
  }

  // ---------- ano letivo ----------
  function anos(){
    const s = new Set([2027]);
    dados.escolas.forEach(e => e.turmas.forEach(t => s.add(t.ano)));
    return [...s].sort((a, b) => b - a);
  }
  // ---------- filtros: ano letivo, escola e turma ----------
  const turmasDoAno = e => e.turmas.filter(t => (!anoSel || String(t.ano) === String(anoSel)) && (!turSel || t.id === turSel));
  const escolasVis = () => dados.escolas.filter(e => !escSel || e.id === escSel);
  function nomesFiltro(){
    const e = escSel && dados.escolas.find(x => x.id === escSel);
    let t = null; if(turSel) dados.escolas.some(x => (t = x.turmas.find(y => y.id === turSel)));
    return { escola: e ? e.nome : null, turma: t ? t.nome : null };
  }
  function noFiltro(x){ const f = nomesFiltro(); return (!f.escola || x.escola === f.escola) && (!f.turma || x.turma === f.turma); }
  function salvarFiltros(){ localStorage.setItem(K_ANO, anoSel); localStorage.setItem('rrp_escola_painel', escSel); localStorage.setItem('rrp_turma_painel', turSel); }
  function trocarAno(v){ anoSel = v; turSel = ''; salvarFiltros(); lancando = null; render(); }
  function trocarEscola(v){ escSel = v; turSel = ''; salvarFiltros(); lancando = null; render(); }
  function trocarTurma(v){ turSel = v; salvarFiltros(); lancando = null; render(); }
  function montarFiltros(){
    if(escSel && !dados.escolas.some(e => e.id === escSel)) escSel = '';
    if(turSel && !dados.escolas.some(e => e.turmas.some(t => t.id === turSel))) turSel = '';
    const se = $('filtroEscola'), st = $('filtroTurma');
    if(se){
      se.innerHTML = `<option value="">Todas</option>` + dados.escolas.map(e => `<option value="${e.id}" ${e.id === escSel ? 'selected' : ''}>${esc(e.nome)}</option>`).join('');
      se.closest('label').classList.toggle('oculto', dados.escolas.length < 2);
    }
    if(st){
      const ts = dados.escolas.filter(e => !escSel || e.id === escSel).flatMap(e => e.turmas.filter(t => !anoSel || String(t.ano) === String(anoSel)).map(t => ({ t, e })));
      st.innerHTML = `<option value="">Todas</option>` + ts.map(({ t, e }) => `<option value="${t.id}" ${t.id === turSel ? 'selected' : ''}>${dados.escolas.length > 1 && !escSel ? esc(e.nome) + ' · ' : ''}${esc(t.nome)}${anoSel ? '' : ' (' + t.ano + ')'}</option>`).join('');
      st.closest('label').classList.toggle('oculto', !ts.length);
    }
  }

  // ---------- nomes só neste navegador ----------
  function nomes(){ try{ return JSON.parse(localStorage.getItem(K_NOMES) || '{}'); }catch(e){ return {}; } }
  function salvarNome(id, valor){ const n = nomes(); if(valor.trim()) n[id] = valor.trim().slice(0, 80); else delete n[id]; localStorage.setItem(K_NOMES, JSON.stringify(n)); }

  // ---------- métricas ----------
  function metricas(alunos){
    const ativos = alunos.filter(a => a.vinculado);
    const med = campo => ativos.length ? ativos.reduce((s, a) => s + (a[campo] || 0), 0) / ativos.length : 0;
    return {
      total: alunos.length, ativos: ativos.length,
      fig: med('figurinhas'), fases: med('fases'), sim: med('simulados'),
      completos: alunos.filter(a => a.figurinhas >= TOT_FIG).length,
      semana: alunos.filter(a => a.ultimo_uso && (Date.now() - new Date(a.ultimo_uso)) < 7 * 864e5).length
    };
  }
  function blocoMetricas(m){
    return `<div><span>Alunos com cartão · ativados</span><b>${m.total} · ${m.ativos}</b></div>
      <div><span>Média de figurinhas (ativos)</span><b>${dec(m.fig)}/${TOT_FIG}</b></div>
      <div><span>Média de fases no game (ativos)</span><b>${dec(m.fases)}/${TOT_FASES}</b></div>
      <div><span>Álbuns completos · usaram na semana</span><b>${m.completos} · ${m.semana}</b></div>`;
  }
  function quando(iso){
    if(!iso) return '—';
    const d = (Date.now() - new Date(iso)) / 864e5;
    if(d < 1) return 'hoje'; if(d < 2) return 'ontem'; return `há ${Math.floor(d)} dias`;
  }
  const barra = (v, tot) => `<span class="barra"><i style="width:${Math.min(100, Math.round(v / tot * 100))}%"></i></span>`;

  // ---------- pesquisas ----------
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

  // ---------- relatos dos alunos (Pedir ajuda) e dashboard ----------
  let relatos = [], relatosOk = true, respostas = [];
  function dadosDoAno(){ return Object.assign({}, dados, { escolas: escolasVis().map(e => Object.assign({}, e, { turmas: turmasDoAno(e) })) }); }
  function renderDash(){ try{ if(window.PainelDash) PainelDash.render({ dados: dadosDoAno(), respostas, relatos, somarPesquisas, PERGUNTAS }); }catch(e){ console.warn('dashboard', e); } }
  const R_CTX = { comigo: 'Aconteceu comigo', vi: 'Eu presenciei', contaram: 'Um colega me contou' };
  const R_TIPO = { verbal: 'Verbal', fisico: 'Físico', social: 'Social', cyberbullying: 'Cyberbullying', racista: 'Racista', capacitista: 'Capacitista', aparencia: 'Aparência/corpo', outro: 'Outro' };
  const R_ONDE = { sala: 'sala de aula', patio: 'pátio/intervalo', internet: 'internet/celular', caminho: 'caminho da escola', outro: 'outro lugar' };
  function renderRelatos(){
    const box = $('areaRelatos'); if(!box) return;
    box.classList.remove('oculto');
    if(!relatosOk){ box.innerHTML = '<h2>🛡️ Relatos dos alunos</h2><p class="muted">Os relatos ainda não estão ativados no banco.</p>'; return; }
    const lista = relatos.filter(noFiltro);
    const abertos = lista.filter(r => r.status !== 'concluido');
    const novos = lista.filter(r => r.status === 'novo').length;
    const item = r => `<div style="border-top:1px solid var(--borda);padding:12px 0">
        <div style="display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center"><b>${r.numero ? 'nº ' + String(r.numero).padStart(2, '0') + ' · ' : ''}${r.codigo && !leitura() ? '<code>' + esc(r.codigo) + '</code>' : ''}${r.aluno && nomes()[r.aluno] ? ' · ' + esc(nomes()[r.aluno]) : ''}</b><span>${esc(r.escola)} · ${esc(r.turma)}</span>
        <span class="muted peq">${new Date(r.criado_em).toLocaleString('pt-BR')}</span>
        <span class="peq" style="padding:2px 8px;border-radius:99px;background:${r.status === 'novo' ? '#7f1d1d' : r.status === 'lido' ? '#78350f' : '#14532d'}">${r.status === 'novo' ? 'NOVO' : r.status === 'lido' ? 'EM ACOMPANHAMENTO' : 'CONCLUÍDO'}</span></div>
        <div class="peq" style="margin:6px 0">${esc(R_CTX[r.contexto] || r.contexto)}${r.onde ? ' · ' + esc(R_ONDE[r.onde] || r.onde) : ''}${r.data_fato ? ' · data aproximada do fato: ' + new Date(r.data_fato + 'T12:00:00').toLocaleDateString('pt-BR') : ''}${(r.tipos || []).length ? ' · <b>' + r.tipos.map(t => esc(R_TIPO[t] || t)).join(', ') + '</b>' : ''}</div>
        ${r.texto ? `<div style="white-space:pre-wrap;background:var(--bg2);border-radius:10px;padding:10px">${esc(r.texto)}</div>` : '<div class="muted peq">Sem texto: o aluno só marcou as opções.</div>'}
        ${r.status !== 'concluido' && !leitura() ? `<div class="linha" style="margin-top:8px;flex-wrap:wrap">
            ${r.status === 'novo' ? `<button class="mini" onclick="Painel.relato('${r.id}', 'lido')">👁 Marcar como lido</button>` : ''}
            <input id="nota_${r.id}" placeholder="Encaminhamento (opcional)" style="flex:1;min-width:200px">
            <button class="mini pri" onclick="Painel.relato('${r.id}', 'concluido')">✔ Concluir</button></div>`
          : `<div class="muted peq" style="margin-top:6px">Concluído em ${r.concluido_em ? new Date(r.concluido_em).toLocaleString('pt-BR') : '—'}${r.concluido_por ? ' por ' + esc(r.concluido_por) : ''}${r.nota ? ' · ' + esc(r.nota) : ''}</div>`}</div>`;
    atualizarSino(novos, abertos.length);
    box.innerHTML = `<h2>🔔 Alertas de bullying e discriminação${novos ? ` <span style="background:#dc2626;border-radius:99px;padding:2px 10px;font-size:.9rem">${novos} novo${novos > 1 ? 's' : ''}</span>` : ''}</h2>
      <p class="muted peq">Relatos enviados pelo botão "🛡️ Pedir ajuda" do álbum. O aluno é identificado pelo nº e pelo código do cartão, confirmados pelo celular vinculado: ninguém consegue relatar em nome de outro colega. O nome aparece se você o anotou na coluna "Nome" da turma. O sino pisca enquanto houver relato novo e fica parado enquanto houver atendimento pendente. Só as pesquisas em papel são anônimas. Situações graves devem seguir o protocolo da escola (coordenação, família e, se for o caso, Conselho Tutelar).</p>
      ${abertos.length ? abertos.map(item).join('') : '<p class="muted">Nenhum relato em aberto.</p>'}
      ${lista.length > abertos.length ? `<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">Concluídos (${lista.length - abertos.length})</summary>${lista.filter(r => r.status === 'concluido').map(item).join('')}</details>` : ''}`;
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
    if(status === 'concluido' && !await confirmar({ icone: '🛡️', titulo: 'Concluir relato', palavra: 'CONCLUIR', botao: 'Concluir',
      texto: 'O relato sai da lista de alertas em aberto e passa para "Concluídos". Confirme só depois do encaminhamento ter sido feito.' })) return;
    try{
      const r = await rpc('rrp_relato_atualizar', { p_token: sessao.token, p_id: id, p_status: status, p_nota: nota });
      if(!r || !r.ok){ alert((r && r.erro) || 'Não foi possível atualizar.'); return; }
      relatos = await rpc('rrp_relatos', { p_token: sessao.token }); renderRelatos();
    }catch(e){ alert(e.message); }
  }



  // ---------- confirmação explícita ----------
  const PRAZO_DIAS = 30;
  const dataPrazo = () => new Date(Date.now() + PRAZO_DIAS * 864e5).toLocaleDateString('pt-BR');
  function confirmar(o){
    return new Promise(ok => {
      const fundo = document.createElement('div');
      fundo.className = 'cfm-fundo';
      fundo.innerHTML = `<div class="cfm" role="dialog" aria-modal="true">
        <h2>${o.icone || '⚠️'} ${esc(o.titulo)}</h2>
        <p>${o.texto}</p>
        ${o.desfaz === false ? '<p class="cfm-alerta">Esta ação <b>não pode ser desfeita</b> depois.</p>'
          : `<p class="cfm-ok">↩ Se for engano, dá para desfazer até <b>${dataPrazo()}</b> em <b>🗑️ Lixeira e histórico de ações</b>, no fim do painel.</p>`}
        <label>Para confirmar, digite <b>${o.palavra}</b>:<input class="cfm-campo" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
        <div class="linha" style="justify-content:flex-end;margin-top:12px"><button class="cfm-nao">Cancelar</button><button class="perigo cfm-sim" disabled>${esc(o.botao || 'Confirmar')}</button></div></div>`;
      document.body.appendChild(fundo);
      const campo = fundo.querySelector('.cfm-campo'), sim = fundo.querySelector('.cfm-sim');
      const fim = v => { fundo.remove(); document.removeEventListener('keydown', tecla); ok(v); };
      const tecla = ev => { if(ev.key === 'Escape') fim(false); };
      document.addEventListener('keydown', tecla);
      campo.addEventListener('input', () => { sim.disabled = campo.value.trim().toUpperCase() !== o.palavra; });
      campo.addEventListener('keydown', ev => { if(ev.key === 'Enter' && !sim.disabled) fim(true); });
      sim.onclick = () => fim(true);
      fundo.querySelector('.cfm-nao').onclick = () => fim(false);
      fundo.addEventListener('click', ev => { if(ev.target === fundo) fim(false); });
      setTimeout(() => campo.focus(), 30);
    });
  }

  // ---------- mural da turma (mensagens positivas que aparecem no app dos alunos da turma) ----------
  let mural = {};
  function blocoMural(t, pode){
    const lista = mural[t.id] || [];
    return `<details><summary>📌 Mural da turma (${lista.length})</summary>
      <p class="muted peq">Mensagens positivas criadas pela turma. Aparecem no app de todos os alunos desta turma (botão 📌 Mural da turma). Publique só depois de combinar com a turma. Não use nomes de alunos.</p>
      ${pode ? `<div class="linha"><textarea id="mu_${t.id}" maxlength="280" rows="2" placeholder="Ex.: Na nossa turma ninguém fica de fora!" style="flex:1;min-width:240px;padding:10px;border-radius:11px;border:1px solid var(--borda);background:#0b1228;color:#fff;font:inherit"></textarea><button class="pri" onclick="Painel.publicarMural('${t.id}')">Publicar</button></div><div id="mum_${t.id}" class="msg"></div>` : ''}
      ${lista.map(m => `<div class="lx"><div>“${esc(m.texto)}”<br><span class="muted peq">${esc(m.autor || '')} · ${new Date(m.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span></div>${pode ? `<button class="mini perigo" onclick="Painel.removerMural('${m.id}')">Remover</button>` : ''}</div>`).join('') || '<p class="muted peq">Nenhuma mensagem ainda.</p>'}</details>`;
  }
  const publicarMural = t => acao('rrp_mural_publicar', { p_turma: t, p_texto: ($('mu_' + t) || {}).value || '' }, 'mum_' + t);
  async function removerMural(id){
    if(await confirmar({ icone: '📌', titulo: 'Remover mensagem do mural', palavra: 'REMOVER', botao: 'Remover',
      texto: 'A mensagem some do app dos alunos desta turma.' })) acao('rrp_mural_remover', { p_id: id });
  }

  // ---------- visitantes sem código (contador anônimo, só administrador) ----------
  let visitantes = null;
  function blocoVisitantes(){
    if(!visitantes) return '<p class="muted peq">Contador de visitantes indisponível no momento.</p>';
    const v = visitantes, n = x => x == null ? '0' : String(x).replace('.', ',');
    const max = Math.max(1, ...v.dias.map(d => d.n));
    const barras = v.dias.map(d => { const dt = new Date(d.dia + 'T12:00:00'); return `<div class="vb" title="${dt.toLocaleDateString('pt-BR')}: ${d.n}"><span style="height:${Math.round(d.n / max * 100)}%"></span><b>${d.n || ''}</b><i>${dt.getDate()}/${dt.getMonth() + 1}</i></div>`; }).join('');
    return `<p class="muted peq">Pessoas que abriram o álbum <b>sem código de aluno</b> (fora das turmas do piloto). Cada celular conta uma vez por dia, identificado só por um número aleatório: nenhum nome, telefone ou localização. Quem depois recebe um código deixa de contar aqui. Visível apenas para o administrador.</p>
      <div class="metricas"><div><span>Hoje · últimos 7 dias</span><b>${n(v.hoje)} · ${n(v.semana)}</b></div><div><span>Últimos 30 dias · total</span><b>${n(v.mes)} · ${n(v.total)}</b></div>
      <div><span>Voltaram em outro dia</span><b>${n(v.voltaram)}</b></div><div><span>Jogaram o game · completaram o álbum</span><b>${n(v.jogaram)} · ${n(v.completos)}</b></div></div>
      <p class="peq">Média por visitante: <b>${n(v.media_fig)}</b> figurinhas e <b>${n(v.media_fases)}</b> fases do game.${v.primeiro ? ' Contando desde ' + new Date(v.primeiro).toLocaleDateString('pt-BR') + '.' : ''}</p>
      <div class="vgraf">${barras}</div>`;
  }

  // ---------- lixeira e histórico de ações ----------
  let lixeira = [];
  const ICONE_LX = { turma: '🏫', usuario: '👤', codigo: '🔑', aparelho: '📱', pesquisa: '📝', relato: '🛡️', reinicio: '🔄', reinicio_local: '📱', mural: '📌' };
  function renderLixeira(){
    const box = $('areaLixeira'); if(!box) return;
    const lista = lixeira.filter(l => (!escSel || l.escola_id === escSel) && (!turSel || l.turma_id === turSel));
    const abertos = lista.filter(l => !l.desfeito_em);
    const dt = iso => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const item = l => `<div class="lx ${l.desfeito_em ? 'lx-feito' : ''}">
        <div><b>${ICONE_LX[l.tipo] || '•'} ${esc(l.resumo)}</b><br>
        <span class="muted peq">${l.escola ? esc(l.escola) + ' · ' : ''}por ${esc(l.feito_por || '—')} em ${dt(l.feito_em)}${l.desfeito_em ? ` · <b style="color:#86efac">desfeito</b> por ${esc(l.desfeito_por || '—')} em ${dt(l.desfeito_em)}` : ` · pode ser desfeito até <b>${new Date(l.expira_em).toLocaleDateString('pt-BR')}</b>`}</span></div>
        ${l.pode ? `<button class="mini pri" onclick="Painel.desfazer('${l.id}')">↩ Desfazer</button>` : ''}</div>`;
    box.innerHTML = `<details ${abertos.length ? '' : ''}><summary>🗑️ Lixeira e histórico de ações (${abertos.length} que ainda podem ser desfeitas)</summary>
      <p class="muted peq">Toda ação que apaga ou troca informação fica registrada aqui por ${PRAZO_DIAS} dias: excluir turma ou login, gerar código novo, liberar celular, remover folha de pesquisa ou mensagem do mural, concluir relato e autorizar reinício. Dentro do prazo, quem tem permissão sobre a escola ou a turma pode desfazer. Depois do prazo, a cópia é apagada para sempre.${leitura() ? ' A Secretaria acompanha o histórico, mas não desfaz ações.' : ''}</p>
      ${lista.length ? lista.map(item).join('') : '<p class="muted">Nenhuma ação registrada.</p>'}</details>`;
  }
  async function desfazer(id){
    const l = lixeira.find(x => x.id === id); if(!l) return;
    let aviso = '';
    if(l.tipo === 'aparelho' || l.tipo === 'codigo') aviso = '<br><br>O aluno volta a usar o código e o celular de antes. Se ele já ativou outro celular, esse outro deixa de funcionar.';
    if(l.tipo === 'turma') aviso = '<br><br>A turma volta com todos os alunos, códigos, progresso, pesquisas, relatos e professores vinculados.';
    if(l.tipo === 'reinicio') aviso = '<br><br>A autorização é cancelada. Só funciona se o celular do aluno ainda não reiniciou o álbum.';
    if(!await confirmar({ icone: '↩', titulo: 'Desfazer ação', texto: `<b>${esc(l.resumo)}</b>${aviso}`, palavra: 'DESFAZER', botao: 'Desfazer', desfaz: false })) return;
    await acao('rrp_lixeira_desfazer', { p_id: id });
  }

  // ---------- pedidos de reinício ----------
  function renderPedidos(){
    const box = $('areaPedidos');
    const pend = pedidos.filter(noFiltro), hist = historico.filter(noFiltro);
    if(!pend.length && !hist.length){ box.classList.add('oculto'); return; }
    box.classList.remove('oculto');
    const n = nomes();
    box.innerHTML = `<h2>🔄 Pedidos para reiniciar o álbum (${pend.length})</h2>
      ${pend.length ? `<p class="muted peq">O aluno pediu pelo app. Se autorizar, o aparelho dele apaga todo o progresso (álbum, simulados, missões e game) na próxima vez que abrir com internet. Antes de apagar, uma cópia fica guardada no histórico.</p>` : '<p class="muted peq">Nenhum pedido no momento.</p>'}
      ${pend.map(p => `<div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;border-top:1px solid var(--borda);padding:10px 0">
          <div><b>nº ${p.numero}</b>${leitura() ? '' : ' · <code>' + esc(p.codigo) + '</code>'}${n[p.id] ? ' · <b>' + esc(n[p.id]) + '</b>' : ''}<br>
          <span class="muted peq">${esc(p.escola)} · ${esc(p.turma)} · ${p.figurinhas}/${TOT_FIG} figurinhas · ${p.fases || 0}/${TOT_FASES} fases · pedido ${quando(p.pedido_em)}</span></div>
          ${p.autorizado ? '<span class="muted peq">✅ Autorizado — aguardando o aparelho abrir</span>'
            : p.pode ? `<div class="linha"><button class="mini perigo" onclick="Painel.responderReinicio('${p.id}', true)">Autorizar</button><button class="mini" onclick="Painel.responderReinicio('${p.id}', false)">Recusar</button></div>`
            : '<span class="muted peq">Aguardando o professor da turma</span>'}</div>`).join('')}
      ${blocoHistorico(hist)}`;
  }
  function blocoHistorico(historico){
    if(!historico.length) return '';
    return `<details style="margin-top:12px"><summary>📜 Histórico de reinícios (${historico.length}) — progresso guardado antes de zerar</summary>
      ${historico.map(h => `<div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;border-top:1px solid var(--borda);padding:10px 0">
        <div><b>nº ${h.numero}</b>${leitura() ? '' : ' · <code>' + esc(h.codigo) + '</code>'}<br>
        <span class="muted peq">${esc(h.escola)} · ${esc(h.turma)} · reiniciado em ${new Date(h.feito_em).toLocaleString('pt-BR')}${h.autorizado_por ? ' · autorizado por ' + esc(h.autorizado_por) : ''}</span><br>
        <span class="peq">Tinha: <b>${h.figurinhas}/${TOT_FIG}</b> figurinhas · <b>${h.fases || 0}</b> fases · <b>${h.simulados}</b> simulados</span></div>
        ${h.tem_copia && !leitura() ? `<button class="mini" onclick="Painel.baixarCopia('${h.id}', '${esc(h.codigo)}')">⬇ Cópia completa</button>` : ''}</div>`).join('')}</details>`;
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
    const p = pedidos.find(x => x.id === id) || {};
    if(autorizar && !await confirmar({ icone: '🔄', titulo: 'Autorizar reinício do álbum', palavra: 'AUTORIZAR', botao: 'Autorizar',
      texto: `Aluno <b>nº ${p.numero || '?'}</b> da turma <b>${esc(p.turma || '')}</b>. Quando o celular dele abrir com internet, todo o progresso do aparelho (álbum, simulados, missões e game) será apagado. Antes disso, uma cópia fica guardada no Histórico de reinícios.<br><br>Enquanto o celular ainda não tiver reiniciado, a autorização pode ser cancelada.` })) return;
    if(!autorizar && !await confirmar({ icone: '✋', titulo: 'Recusar pedido de reinício', palavra: 'RECUSAR', botao: 'Recusar', desfaz: false,
      texto: `O pedido do aluno <b>nº ${p.numero || '?'}</b> será apagado. Se for engano, o aluno pode pedir de novo pelo álbum.` })) return;
    await acao('rrp_responder_reinicio', { p_aluno: id, p_autorizar: autorizar });
  }

  // ---------- logins ----------
  function linhaUsuario(u, turmasEscola){
    const prof = u.perfil === 'professor';
    const vinc = prof ? `<div style="flex-basis:100%">${turmasEscola.length ? turmasEscola.map(t =>
        `<label class="chk"><input type="checkbox" ${u.turmas && u.turmas.includes(t.id) ? 'checked' : ''} onchange="Painel.vincular('${u.id}','${t.id}',this.checked)"> ${esc(t.nome)}</label>`).join('')
        : '<span class="muted peq">Crie as turmas deste ano para vincular.</span>'}</div>` : '';
    return `<div class="u ${u.ativo ? '' : 'inativo'}">
      <div><b>${esc(u.nome)}</b> <span class="muted peq">· ${esc(u.usuario)} · ${PERFIS[u.perfil] || u.perfil}${u.ativo ? '' : ' · desativado'}</span></div>
      ${u.id === dados.id ? '<span class="muted peq">(você)</span>' : `<div class="linha">
        <button class="mini" onclick="Painel.novaSenha('${u.id}','${esc(u.usuario)}')">Nova senha</button>
        <button class="mini" onclick="Painel.ativar('${u.id}', ${!u.ativo})">${u.ativo ? 'Desativar' : 'Reativar'}</button>
        <button class="mini perigo" onclick="Painel.excluirUsuario('${u.id}','${esc(u.usuario)}')">Excluir</button></div>`}
      ${vinc}</div>`;
  }
  function formLogin(prefixo, opcoes){
    return `<div class="linha" style="margin-top:8px">
      ${opcoes.length > 1 ? `<select id="${prefixo}_p">${opcoes.map(o => `<option value="${o}">${PERFIS[o]}</option>`).join('')}</select>` : `<input type="hidden" id="${prefixo}_p" value="${opcoes[0]}">`}
      <input id="${prefixo}_u" placeholder="usuário (ex.: prof.maria)" autocapitalize="none">
      <input id="${prefixo}_n" placeholder="Nome (ex.: Profa. Maria)">
      <input id="${prefixo}_s" type="password" placeholder="Senha (mín. 8)">
      <button class="pri" onclick="Painel.criarLogin('${prefixo}')">Criar login</button></div>
      <div id="${prefixo}_m" class="msg"></div>`;
  }

  function renderAdmin(){
    const box = $('areaAdmin');
    if(perfil() !== 'admin'){ box.classList.add('oculto'); return; }
    box.classList.remove('oculto');
    box.innerHTML = `<h2>🛠 Administração da rede</h2>
      <h3>Cadastrar escola</h3>
      <div class="linha"><input id="novaEscola" placeholder="Nome da escola" style="flex:1;min-width:220px"><button class="pri" onclick="Painel.criarEscola()">Cadastrar</button></div>
      <div id="msgEscola" class="msg"></div>
      <details><summary>Logins da Secretaria e da administração (${dados.rede.length})</summary>
        <div class="usuarios">${dados.rede.map(u => linhaUsuario(u, [])).join('') || '<p class="muted peq">Nenhum.</p>'}</div>
        ${formLogin('rede', ['secretaria', 'admin'])}</details>
      <p class="muted peq">Logins de coordenação e de professores são criados dentro de cada escola, abaixo.</p>
      <details><summary>👀 Visitantes sem código (anônimo)${visitantes ? ` · ${visitantes.semana} nos últimos 7 dias` : ''}</summary>${blocoVisitantes()}</details>`;
  }

  // ---------- tela principal ----------
  function render(){
    const anosLista = anos();
    if(anoSel && !anosLista.map(String).includes(String(anoSel))) anoSel = '';
    $('filtroAno').innerHTML = `<option value="">Todos</option>` + anosLista.map(a => `<option value="${a}" ${String(a) === String(anoSel) ? 'selected' : ''}>${a}</option>`).join('');
    montarFiltros();
    $('papel').innerHTML = PAPEIS[perfil()] || '';
    renderRelatos();
    renderPedidos();
    renderDash();
    renderAdmin();
    renderLixeira();
    const rede = perfil() === 'admin' || perfil() === 'secretaria';
    const todos = escolasVis().flatMap(e => turmasDoAno(e).flatMap(t => t.alunos));
    const fn = nomesFiltro();
    $('tituloVisao').textContent = fn.turma ? `${fn.escola || (dados.escolas.find(e => e.turmas.some(t => t.id === turSel)) || {}).nome} · ${fn.turma}` : fn.escola ? fn.escola : rede ? 'Visão da rede' : (perfil() === 'professor' ? 'Minhas turmas' : (dados.escolas[0] ? dados.escolas[0].nome : 'Minha escola'));
    $('metricasGerais').innerHTML = blocoMetricas(metricas(todos));
    $('atualizadoEm').textContent = 'Atualizado às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    $('resultadoGeral').innerHTML = tabelaPesquisas(escolasVis().flatMap(e => turmasDoAno(e).map(t => t.id)));
    $('resumoEscolas').innerHTML = rede && escolasVis().length > 1 && !turSel ? `<div class="tabwrap"><table class="tabela"><thead><tr><th>Escola</th><th>Turmas</th><th>Alunos</th><th>Ativados</th><th>Figurinhas (média)</th><th>Fases do game (média)</th><th>Simulados (média)</th><th>Completos</th></tr></thead><tbody>${
      escolasVis().map(e => { const ts = turmasDoAno(e); const m = metricas(ts.flatMap(t => t.alunos)); return `<tr><td>${esc(e.nome)}</td><td>${ts.length}</td><td>${m.total}</td><td>${m.ativos}</td><td>${dec(m.fig)}</td><td>${dec(m.fases)}</td><td>${dec(m.sim)}</td><td>${m.completos}</td></tr>`; }).join('')
    }</tbody></table></div>` : '';

    const n = nomes();
    const anoNovo = anoSel || anosLista[0];
    $('escolas').innerHTML = escolasVis().filter(e => !turSel || turmasDoAno(e).length).map(e => {
      const ts = turmasDoAno(e), gere = gereEscola(e);
      const usuarios = (e.usuarios || []);
      return `<section class="card escola">
        <div class="linha" style="justify-content:space-between"><h2>${esc(e.nome)}</h2><div class="linha"><span class="muted peq">${ts.length} turma(s)${anoSel ? ' em ' + anoSel : ''}</span><button class="mini sol" onclick="Painel.relatorio('${e.id}')">📄 Relatório da escola</button></div></div>
        ${leitura() ? '<div class="leitura">👁 Somente leitura.</div>' : ''}
        ${gere ? `<details><summary>👥 Logins desta escola (${usuarios.length})</summary>
          <p class="muted peq">Marque as turmas que cada professor acompanha. O professor só vê as turmas marcadas.</p>
          <div class="usuarios">${usuarios.map(u => linhaUsuario(u, ts)).join('') || '<p class="muted peq">Nenhum login criado.</p>'}</div>
          ${formLogin('e_' + e.id, perfil() === 'admin' ? ['coordenador', 'professor'] : ['professor'])}</details>
          <details ${e.turmas.length ? '' : 'open'}><summary>➕ Nova turma</summary>
          <div class="linha"><input id="t_${e.id}" placeholder="Turma (ex.: 6º A)"><input id="tq_${e.id}" type="number" min="1" max="60" value="30" style="width:100px" title="Número de alunos"><input id="ta_${e.id}" type="number" min="2026" max="2100" value="${anoNovo}" style="width:100px" title="Ano letivo"><button class="pri" onclick="Painel.criarTurma('${e.id}')">Criar turma e gerar códigos</button></div>
          <div id="mt_${e.id}" class="msg"></div></details>` : ''}
        ${ts.length ? ts.map(t => blocoTurma(e, t, n)).join('') : '<p class="muted peq">Nenhuma turma' + (anoSel ? ' neste ano letivo.' : '.') + '</p>'}
      </section>`;
    }).join('') || `<section class="card"><p class="muted">${perfil() === 'professor' ? 'Nenhuma turma vinculada ao seu login ainda. Peça à coordenação da escola para vincular as suas turmas.' : 'Nenhuma escola cadastrada ainda.'}</p></section>`;
  }

  function blocoTurma(e, t, n){
    const m = metricas(t.alunos), pode = !leitura(), gere = gereEscola(e);
    return `<div class="turma">
      <div class="linha" style="justify-content:space-between">
        <h3>${esc(t.nome)} <span class="muted peq">· ${t.ano} · ${m.ativos}/${m.total} ativados · média ${dec(m.fig)} figurinhas · ${dec(m.fases)} fases${t.professores && t.professores.length ? ' · ' + t.professores.map(esc).join(', ') : ''}</span></h3>
        <div class="linha">
          ${pode ? `<button class="mini sol" onclick="Painel.cartoes('${e.id}','${t.id}')">🖨 Imprimir cartões</button>` : ''}
          <button class="mini" onclick="Painel.csv('${e.id}','${t.id}')">Baixar planilha</button>
          ${pode ? `<button class="mini" onclick="Painel.certificados('${e.id}','${t.id}')">🏅 Certificados</button><button class="mini pri" onclick="Painel.abrirLancamento('${t.id}')">📝 Lançar pesquisas</button><button class="mini" onclick="Painel.addAluno('${t.id}')">+ Aluno</button>` : ''}
          ${gere ? `<button class="mini perigo" onclick="Painel.excluirTurma('${t.id}','${esc(t.nome)}')">Excluir turma</button>` : ''}
        </div>
      </div>
      <div class="tabwrap"><table class="tabela"><thead><tr><th>Nº</th>${pode ? '<th>Nome (só neste navegador)</th><th>Código</th>' : ''}<th>Situação</th><th>Figurinhas</th><th>Game</th><th class="esconde-mob">Simulados</th><th class="esconde-mob">Último uso</th>${pode ? '<th></th>' : ''}</tr></thead><tbody>
      ${t.alunos.map(a => `<tr>
        <td><b>${String(a.numero).padStart(2, '0')}</b></td>
        ${pode ? `<td><input class="nome-local" value="${esc(n[a.id] || '')}" placeholder="opcional" onchange="Painel.nome('${a.id}', this.value)"></td><td class="cod">${esc(a.codigo)}</td>` : ''}
        <td>${a.alerta_aparelho ? '<span class="pill p-alerta" title="Alguém tentou usar este código em outro celular">⚠ outro celular</span>' : a.vinculado ? '<span class="pill p-ok">Ativo</span>' : '<span class="pill p-nao">Aguardando</span>'}${a.reinicios ? ` <span class="pill p-alerta" title="O aluno reiniciou o álbum no celular; o painel guarda o maior progresso">↺ ${a.reinicios}</span>` : ''}</td>
        <td class="nw">${barra(a.figurinhas, TOT_FIG)}${a.figurinhas}/${TOT_FIG}</td>
        <td class="nw">${barra(a.fases || 0, TOT_FASES)}${a.fases || 0}/${TOT_FASES} <span class="estrela">★</span>${a.estrelas || 0}</td>
        <td class="esconde-mob">${a.simulados}/${TOT_SIM}</td>
        <td class="esconde-mob">${quando(a.ultimo_uso)}</td>
        ${pode ? `<td class="linha">${a.vinculado || a.alerta_aparelho ? `<button class="mini" title="Use quando o aluno trocar de celular" onclick="Painel.liberar('${a.id}', false)">Liberar celular</button>` : ''}<button class="mini" title="Gera um código novo (cartão perdido)" onclick="Painel.liberar('${a.id}', true)">Novo código</button></td>` : ''}
      </tr>`).join('')}
      </tbody></table></div>
      ${lancando === t.id ? blocoLancamento(t) : ''}
      ${blocoMural(t, pode)}
      <details><summary>📊 Resultado das pesquisas desta turma</summary>${tabelaPesquisas([t.id])}</details></div>`;
  }

  // ---------- ações ----------
  async function acao(nome, corpo, msgId){
    try{
      const r = await rpc(nome, Object.assign({ p_token: sessao.token }, corpo));
      if(!r || !r.ok){ const erro = (r && r.erro) || 'Não foi possível concluir.'; if(msgId && $(msgId)) $(msgId).textContent = erro; else alert(erro); return false; }
      await carregar(); return true;
    }catch(e){ alert(e.message); return false; }
  }
  const criarEscola = () => acao('rrp_criar_escola', { p_nome: $('novaEscola').value }, 'msgEscola');
  const criarTurma = id => acao('rrp_criar_turma', { p_escola: id, p_nome: $('t_' + id).value, p_alunos: parseInt($('tq_' + id).value, 10), p_ano: parseInt($('ta_' + id).value, 10) }, 'mt_' + id);
  function criarLogin(prefixo){
    const escola = prefixo.startsWith('e_') ? prefixo.slice(2) : null;
    return acao('rrp_criar_usuario', { p_perfil: $(prefixo + '_p').value, p_escola: escola, p_usuario: $(prefixo + '_u').value, p_nome: $(prefixo + '_n').value, p_senha: $(prefixo + '_s').value }, prefixo + '_m');
  }
  const vincular = (u, t, ligar) => acao('rrp_usuario_turma', { p_usuario: u, p_turma: t, p_ligar: ligar });
  async function ativar(u, ativo){
    if(!ativo && !await confirmar({ icone: '⏸', titulo: 'Desativar login', palavra: 'DESATIVAR', botao: 'Desativar', desfaz: false,
      texto: 'A pessoa sai do painel na hora e não consegue mais entrar. Para voltar, basta clicar em <b>Reativar</b> no mesmo login.' })) return;
    acao('rrp_usuario_ativo', { p_usuario: u, p_ativo: ativo });
  }
  async function novaSenha(u, usuario){
    const s = prompt(`Nova senha para ${usuario} (mínimo 8 caracteres). Entregue a senha pessoalmente.`);
    if(!s) return;
    if(!await confirmar({ icone: '🔒', titulo: 'Trocar a senha de ' + usuario, palavra: 'CONFIRMAR', desfaz: false,
      texto: 'A senha antiga deixa de funcionar e a pessoa sai do painel. Ela entra de novo com a senha nova.' })) return;
    acao('rrp_redefinir_senha', { p_usuario: u, p_senha: s });
  }
  async function excluirUsuario(u, usuario){
    if(await confirmar({ icone: '👤', titulo: 'Excluir o login ' + usuario, palavra: 'EXCLUIR', botao: 'Excluir login',
      texto: 'A pessoa não consegue mais entrar no painel. O progresso dos alunos não é apagado.' })) acao('rrp_excluir_usuario', { p_usuario: u });
  }
  const addAluno = t => acao('rrp_adicionar_aluno', { p_turma: t });
  async function liberar(a, novo){
    const ok = novo
      ? await confirmar({ icone: '🔑', titulo: 'Gerar código novo', palavra: 'CONFIRMAR', botao: 'Gerar código novo',
          texto: 'Use quando o aluno perdeu o cartão. O código antigo deixa de funcionar e será preciso imprimir um cartão novo. O progresso do aluno continua guardado.' })
      : await confirmar({ icone: '📱', titulo: 'Liberar celular', palavra: 'CONFIRMAR', botao: 'Liberar',
          texto: 'Use quando o aluno trocar de celular. O mesmo código poderá ser digitado no aparelho novo.' });
    if(ok) acao('rrp_liberar_aparelho', { p_aluno: a, p_novo_codigo: novo });
  }
  async function excluirTurma(t, nome){
    if(await confirmar({ icone: '🏫', titulo: 'Excluir a turma ' + nome, palavra: 'EXCLUIR', botao: 'Excluir turma',
      texto: `A turma <b>${esc(nome)}</b> some do painel com todos os códigos, o progresso dos alunos, as pesquisas lançadas, os relatos e os professores vinculados. Os cartões impressos deixam de funcionar.` })) acao('rrp_excluir_turma', { p_turma: t });
  }

  function achar(eId, tId){ const e = dados.escolas.find(x => x.id === eId); return { e, t: e && e.turmas.find(x => x.id === tId) }; }

  function cartoes(eId, tId){
    const { e, t } = achar(eId, tId); if(!t) return;
    const n = nomes();
    const site = new URL('index.html', location.href).href.replace(/index\.html$/, '');
    const qrDe = cod => { try{ const q = qrcode(0, 'M'); q.addData(site + 'index.html?codigo=' + cod); q.make(); return q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); }catch(err){ return ''; } };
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

  const CAB = ['Escola', 'Ano', 'Turma', 'Nº', 'Nome (local)', 'Código', 'Situação', 'Figurinhas', 'Fases do game', 'Estrelas', 'Simulados', 'Pacotes', 'Reinícios', 'Último uso'];
  function linhaCsv(e, t, a, n){
    const priv = leitura();
    return [e.nome, t.ano, t.nome, a.numero, priv ? '' : (n[a.id] || ''), priv ? '' : a.codigo, a.vinculado ? 'Ativo' : 'Aguardando', a.figurinhas, a.fases || 0, a.estrelas || 0, a.simulados, a.pacotes, a.reinicios || 0, a.ultimo_uso ? new Date(a.ultimo_uso).toLocaleString('pt-BR') : ''];
  }
  function csv(eId, tId){
    const { e, t } = achar(eId, tId); if(!t) return;
    const n = nomes();
    baixarCsv([CAB].concat(t.alunos.map(a => linhaCsv(e, t, a, n))), `progresso_${e.nome}_${t.nome}.csv`);
  }
  function exportarTudo(){
    if(!dados) return;
    const n = nomes(), linhas = [CAB];
    escolasVis().forEach(e => turmasDoAno(e).forEach(t => t.alunos.forEach(a => linhas.push(linhaCsv(e, t, a, n)))));
    baixarCsv(linhas, `progresso_${anoSel || 'todos'}_${new Date().toISOString().slice(0, 10)}.csv`);
  }
  function baixarCsv(linhas, nome){
    const txt = '﻿' + linhas.map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
    link.download = nome.replace(/[^\w.\-]+/g, '_'); link.click();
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
  const focarLanc = () => setTimeout(() => { const c = $('lancCampo'); if(c) c.focus(); }, 50);
  function abrirLancamento(t){ lancando = t; ultimoLanc = []; render(); focarLanc(); }
  function trocarTipo(tp){ tipoLanc = tp; render(); focarLanc(); }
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
      render(); focarLanc();
      const m = $('lancMsg'); if(m){ m.textContent = `✅ Folha salva (${resp.join(' ')}). Total desta pesquisa: ${r.total}.`; m.style.color = '#86efac'; }
    }catch(e){ const m = $('lancMsg'); if(m) m.textContent = e.message; }
    salvandoLanc = false;
  }
  async function desfazerLanc(){
    const id = ultimoLanc.pop(); if(!id) return;
    try{ await rpc('rrp_excluir_pesquisa', { p_token: sessao.token, p_id: id }); pesquisas = indexarPesquisas(await rpc('rrp_pesquisas_resumo', { p_token: sessao.token })); render(); const m = $('lancMsg'); if(m) m.textContent = 'Última folha removida.'; }catch(e){ alert(e.message); }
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
    const ts = turmasDoAno(e), todos = ts.flatMap(t => t.alunos), m = metricas(todos);
    const faixa = (a, b) => todos.filter(x => x.vinculado && x.figurinhas >= a && x.figurinhas <= b).length;
    const corpo = `<h1>Relatório do piloto — ${esc(e.nome)}</h1>
      <div class="sub">Reino do Respeito · Álbum Digital Combate ao Bullying e ao Cyberbullying · ${anoSel ? 'ano letivo ' + anoSel : 'todos os anos letivos'} · gerado em ${new Date().toLocaleString('pt-BR')}</div>
      <div class="kpis"><div><b>${m.total}</b><span>alunos com cartão</span></div><div><b>${m.ativos}</b><span>códigos ativados (${m.total ? Math.round(m.ativos / m.total * 100) : 0}%)</span></div>
      <div><b>${dec(m.fig)}</b><span>média de figurinhas (ativos, de ${TOT_FIG})</span></div><div><b>${dec(m.fases)}</b><span>média de fases do game (ativos, de ${TOT_FASES})</span></div></div>
      <h2>Por turma</h2><table><tr><th>Turma</th><th>Ano</th><th>Alunos</th><th>Ativados</th><th>Figurinhas (média)</th><th>Fases do game (média)</th><th>Simulados (média)</th><th>Completos</th><th>Usaram na semana</th></tr>
      ${ts.map(t => { const k = metricas(t.alunos);
        return `<tr><td>${esc(t.nome)}</td><td>${t.ano}</td><td>${k.total}</td><td>${k.ativos}</td><td><span class="bar" style="width:${Math.round(k.fig / TOT_FIG * 25)}mm"></span> ${dec(k.fig)}</td><td>${dec(k.fases)}</td><td>${dec(k.sim)} de ${TOT_SIM}</td><td>${k.completos}</td><td>${k.semana}</td></tr>`; }).join('')}</table>
      <h2>Distribuição do progresso no álbum (alunos ativos)</h2><table><tr><th>Figurinhas coladas</th><th>Alunos</th></tr>
      <tr><td>0 a 12</td><td>${faixa(0, 12)}</td></tr><tr><td>13 a 25</td><td>${faixa(13, 25)}</td></tr><tr><td>26 a 49</td><td>${faixa(26, 49)}</td></tr><tr><td>50 (completo)</td><td>${faixa(50, 50)}</td></tr></table>
      <h2>Resultados das pesquisas (antes e depois)</h2>
      <p>Pesquisas em papel, anônimas, lançadas no painel.</p>${tabelaPesquisas(ts.map(t => t.id), 'tab')}
      <p class="nota">Privacidade: o sistema não guarda nomes de alunos. Os alunos são identificados apenas por códigos aleatórios; a correspondência com os nomes fica com a escola. O progresso no álbum e no game é um indicador de engajamento, não uma avaliação.</p>`;
    janela('Relatório ' + e.nome, corpo);
  }

  // ---------- certificados ----------
  function certificados(eId, tId){
    const { e, t } = achar(eId, tId); if(!t) return;
    const n = nomes();
    const lista = t.alunos.filter(a => a.figurinhas >= TOT_FIG);
    if(!lista.length){ alert(`Nenhum aluno desta turma completou o álbum ainda (${TOT_FIG} figurinhas).`); return; }
    const data = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
    const corpo = lista.map(a => `<div class="cert"><div class="borda">
      <div class="selo">🏅</div><h1>Certificado</h1>
      <p class="txt">Certificamos que</p><div class="nome">${esc(n[a.id] || '')}</div>
      <p class="txt">estudante da turma <b>${esc(t.nome)}</b> da <b>${esc(e.nome)}</b>, completou o<br><b>Reino do Respeito · Álbum Digital Combate ao Bullying e ao Cyberbullying</b>,<br>reconhecendo, prevenindo e enfrentando o bullying com respeito e empatia.</p>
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

  return { publicarMural, removerMural, desfazer, relato, responderReinicio, baixarCopia, abrirLancamento, tipoLanc: trocarTipo, digitarLanc, desfazerLanc, exportarTudo, relatorio, certificados,
    entrar, sair, abrirSenha, trocarSenha, carregar, mostrar, ano: trocarAno, escola: trocarEscola, turma: trocarTurma, criarEscola, criarTurma, criarLogin, vincular, ativar, novaSenha, excluirUsuario,
    addAluno, liberar, excluirTurma, cartoes, csv, nome: salvarNome };
})();
