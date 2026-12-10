// ============================================================
// Painel do Professor — Dashboard de acompanhamento do projeto
// Gráficos em SVG (pizza, barras horizontais e verticais) e
// sugestões de tomada de decisão geradas a partir dos dados.
// ============================================================
window.PainelDash = (function(){
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pct = v => v == null || isNaN(v) ? '—' : Math.round(v * 100) + '%';
  const num = v => String(v).replace('.', ',');
  const COR = ['#6366f1', '#fb923c', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#a855f7', '#94a3b8'];
  let filtro = 'rede';

  // ---------- banco de perguntas (texto e tema) ----------
  let BANCO = null;
  function banco(){
    if(BANCO) return BANCO;
    BANCO = {};
    const id = window.rrIdPergunta || (t => t);
    const add = (q, tema, origem) => { const k = id(q[0]); if(!BANCO[k]) BANCO[k] = { texto: q[0], tema, origem }; };
    (window.CB_SIMULADOS || []).forEach(s => { const tema = String(s.titulo).replace(/^Simulado\s*\d+\s*[—-]\s*/i, ''); s.perguntas.forEach(q => add(q, tema, s.titulo)); });
    (window.CB_DESAFIO || []).forEach(q => add(q, 'Desafio Final', 'Desafio Final'));
    (window.CB_RESGATE || []).forEach(q => add(q, 'Missão Resgate', 'Missão Resgate'));
    (window.RRPerguntas || []).forEach(q => add(q, 'Perguntas do game', 'Game'));
    return BANCO;
  }

  // ---------- gráficos ----------
  function pizza(itens, vazio){
    const tot = itens.reduce((s, i) => s + i.v, 0);
    if(!tot) return `<p class="muted peq">${vazio || 'Sem dados ainda.'}</p>`;
    let ang = -Math.PI / 2; const R = 70, r = 42, cx = 80, cy = 80;
    const fatias = itens.filter(i => i.v > 0).map((i, n) => {
      const a = i.v / tot * Math.PI * 2, a2 = ang + a, g = a > Math.PI ? 1 : 0;
      const p = (rr, t) => `${(cx + rr * Math.cos(t)).toFixed(2)} ${(cy + rr * Math.sin(t)).toFixed(2)}`;
      const d = itens.filter(x => x.v > 0).length === 1
        ? `M ${p(R, -Math.PI / 2)} A ${R} ${R} 0 1 1 ${p(R, Math.PI * 1.5 - 0.001)} L ${p(r, Math.PI * 1.5 - 0.001)} A ${r} ${r} 0 1 0 ${p(r, -Math.PI / 2)} Z`
        : `M ${p(R, ang)} A ${R} ${R} 0 ${g} 1 ${p(R, a2)} L ${p(r, a2)} A ${r} ${r} 0 ${g} 0 ${p(r, ang)} Z`;
      ang = a2;
      return `<path d="${d}" fill="${i.cor || COR[n % COR.length]}"><title>${esc(i.rot)}: ${i.v}</title></path>`;
    }).join('');
    return `<div class="dsh-pizza"><svg viewBox="0 0 160 160" role="img" aria-label="Gráfico de pizza">${fatias}<text x="80" y="78" text-anchor="middle" class="dsh-tot">${tot}</text><text x="80" y="96" text-anchor="middle" class="dsh-totl">total</text></svg>
      <ul>${itens.map((i, n) => `<li><i style="background:${i.cor || COR[n % COR.length]}"></i>${esc(i.rot)} <b>${i.v}</b> <span>${pct(i.v / tot)}</span></li>`).join('')}</ul></div>`;
  }
  function barrasH(itens, vazio, fmt){
    if(!itens.length) return `<p class="muted peq">${vazio || 'Sem dados ainda.'}</p>`;
    const max = Math.max(...itens.map(i => i.v), 0.0001);
    return `<div class="dsh-bh">${itens.map((i, n) => `<div class="dsh-bh-l"><div class="dsh-bh-t" title="${esc(i.dica || i.rot)}">${esc(i.rot)}${i.sub ? `<small>${esc(i.sub)}</small>` : ''}</div>
      <div class="dsh-bh-b"><i style="width:${Math.max(2, i.v / max * 100)}%;background:${i.cor || COR[n % COR.length]}"></i><b>${fmt ? fmt(i.v, i) : i.v}</b></div></div>`).join('')}</div>`;
  }
  function barrasV(grupos, series, vazio, maximo, fmt){
    if(!grupos.length) return `<p class="muted peq">${vazio || 'Sem dados ainda.'}</p>`;
    const max = maximo || Math.max(...grupos.flatMap(g => g.v.filter(x => x != null)), 0.0001);
    return `<div class="dsh-bv">${grupos.map(g => `<div class="dsh-bv-g"><div class="dsh-bv-c">${g.v.map((x, k) => `<div class="dsh-bv-col"><span>${x == null ? '' : (fmt ? fmt(x) : x)}</span><i style="height:${x == null ? 0 : Math.max(2, x / max * 100)}%;background:${COR[k % COR.length]}" title="${esc(series[k] || '')}: ${x == null ? '—' : (fmt ? fmt(x) : x)}"></i></div>`).join('')}</div><small title="${esc(g.dica || g.rot)}">${esc(g.rot)}</small></div>`).join('')}</div>
      ${series.length > 1 ? `<div class="dsh-leg">${series.map((s, k) => `<span><i style="background:${COR[k]}"></i>${esc(s)}</span>`).join('')}</div>` : ''}`;
  }

  // ---------- dados ----------
  function escopo(dados){
    const esc0 = dados.escolas;
    if(filtro === 'rede') return { titulo: (dados.perfil === 'secretaria' || dados.perfil === 'admin') ? 'Toda a rede' : (esc0[0] ? esc0[0].nome : 'Minha escola'), escolas: esc0, turmas: esc0.flatMap(e => e.turmas.map(t => Object.assign({ escola: e.nome }, t))) };
    const [tipo, id] = filtro.split(':');
    if(tipo === 'e'){ const e = esc0.find(x => x.id === id); if(e) return { titulo: e.nome, escolas: [e], turmas: e.turmas.map(t => Object.assign({ escola: e.nome }, t)) }; }
    if(tipo === 't'){ for(const e of esc0){ const t = e.turmas.find(x => x.id === id); if(t) return { titulo: `${e.nome} · ${t.nome}`, escolas: [e], turmas: [Object.assign({ escola: e.nome }, t)] }; } }
    filtro = 'rede'; return escopo(dados);
  }
  function opcoesFiltro(dados){
    let h = `<option value="rede">${(dados.perfil === 'secretaria' || dados.perfil === 'admin') ? 'Toda a rede' : 'Toda a escola'}</option>`;
    dados.escolas.forEach(e => {
      if((dados.perfil === 'secretaria' || dados.perfil === 'admin')) h += `<option value="e:${e.id}">${esc(e.nome)}</option>`;
      e.turmas.forEach(t => { h += `<option value="t:${t.id}">&nbsp;&nbsp;${esc(e.nome)} · ${esc(t.nome)}</option>`; });
    });
    return h;
  }

  function render(ctx){
    const box = document.getElementById('areaDash'); if(!box || !ctx.dados) return;
    box.classList.remove('oculto');
    const B = banco();
    const E = escopo(ctx.dados);
    const turmaIds = new Set(E.turmas.map(t => t.id));
    const alunos = E.turmas.flatMap(t => t.alunos.map(a => Object.assign({ turma: t.nome, escola: t.escola }, a)));
    const ativos = alunos.filter(a => a.vinculado);
    const agora = Date.now(), dia = 864e5;
    const semana = ativos.filter(a => a.ultimo_uso && agora - new Date(a.ultimo_uso) < 7 * dia).length;
    const parados = ativos.filter(a => !a.ultimo_uso || agora - new Date(a.ultimo_uso) >= 14 * dia);
    const media = ativos.length ? ativos.reduce((s, a) => s + a.figurinhas, 0) / ativos.length : 0;
    const completos = alunos.filter(a => a.figurinhas >= 50).length;

    // respostas por pergunta
    const porQ = {};
    (ctx.respostas || []).filter(r => turmaIds.has(r.turma)).forEach(r => { const x = porQ[r.q] = porQ[r.q] || { a: 0, e: 0 }; x.a += r.a; x.e += r.e; });
    const qs = Object.keys(porQ).map(k => ({ k, a: porQ[k].a, e: porQ[k].e, n: porQ[k].a + porQ[k].e, info: B[k] || { texto: 'Pergunta ' + k, tema: 'Outras' } }));
    const totA = qs.reduce((s, q) => s + q.a, 0), totN = qs.reduce((s, q) => s + q.n, 0);
    const MIN = 3;
    const erradas = qs.filter(q => q.n >= MIN && q.e > 0).map(q => Object.assign(q, { taxa: q.e / q.n })).sort((x, y) => y.taxa - x.taxa || y.e - x.e).slice(0, 10);
    const temas = {};
    qs.forEach(q => { const t = temas[q.info.tema] = temas[q.info.tema] || { a: 0, n: 0 }; t.a += q.a; t.n += q.n; });
    const listaTemas = Object.keys(temas).map(t => ({ rot: t, v: temas[t].a / temas[t].n, n: temas[t].n })).sort((x, y) => x.v - y.v);

    // relatos
    const relatos = (ctx.relatos || []).filter(r => E.turmas.some(t => t.nome === r.turma && t.escola === r.escola));
    const TIPOS = { verbal: 'Verbal', fisico: 'Físico', social: 'Social', cyberbullying: 'Cyberbullying', racista: 'Racista', capacitista: 'Capacitista', aparencia: 'Aparência/corpo', outro: 'Outro' };
    const cTipos = {}; relatos.forEach(r => (r.tipos || []).forEach(t => cTipos[t] = (cTipos[t] || 0) + 1));
    const relNovos = relatos.filter(r => r.status === 'novo').length;
    const relAbertos = relatos.filter(r => r.status !== 'concluido');
    const relVelhos = relAbertos.filter(r => agora - new Date(r.criado_em) > 7 * dia);

    // pesquisas
    const pq = ctx.somarPesquisas ? { i: ctx.somarPesquisas([...turmaIds], 'inicial'), f: ctx.somarPesquisas([...turmaIds], 'final') } : null;
    const P = ctx.PERGUNTAS || [];

    // ---------- tomada de decisão ----------
    const dec = [];
    const add = (nivel, txt) => dec.push({ nivel, txt });
    if(relNovos) add(3, `<b>${relNovos} alerta(s) de bullying novo(s)</b> aguardando leitura. Abra o 🔔 e registre o encaminhamento.`);
    if(relVelhos.length) add(3, `<b>${relVelhos.length} alerta(s) aberto(s) há mais de 7 dias.</b> Conclua o atendimento ou acione a coordenação.`);
    if(alunos.some(a => a.alerta_aparelho)) add(2, `<b>${alunos.filter(a => a.alerta_aparelho).length} código(s)</b> tiveram tentativa de uso em outro celular. Confira com o aluno e, se preciso, use "Liberar celular".`);
    E.turmas.forEach(t => {
      const tot = t.alunos.length, at = t.alunos.filter(a => a.vinculado).length;
      if(tot && at / tot < 0.7) add(2, `<b>${esc(t.escola)} · ${esc(t.nome)}:</b> só ${pct(at / tot)} dos códigos ativados (${at}/${tot}). Reforce a entrega dos cartões e faça a ativação em sala.`);
      const par = t.alunos.filter(a => a.vinculado && (!a.ultimo_uso || agora - new Date(a.ultimo_uso) >= 14 * dia)).length;
      if(at >= 3 && par / at >= 0.3) add(1, `<b>${esc(t.escola)} · ${esc(t.nome)}:</b> ${par} aluno(s) sem usar o álbum há 2 semanas. Proponha uma missão ou o Desafio Final em sala.`);
    });
    erradas.filter(q => q.taxa >= 0.4).slice(0, 3).forEach(q => add(2, `Retomar no Modo Projetor a pergunta <b>“${esc(q.info.texto)}”</b> (${esc(q.info.tema)}): ${pct(q.taxa)} de erro em ${q.n} respostas.`));
    listaTemas.filter(t => t.v < 0.6 && t.n >= 10).slice(0, 2).forEach(t => add(2, `Tema com baixo acerto: <b>${esc(t.rot)}</b> (${pct(t.v)}). Dedique o próximo encontro a ele, com as figurinhas e uma roda de conversa.`));
    if(pq && pq.i.folhas){
      [5, 6, 7, 8].forEach(i => { const v = pq.i.pct[i]; if(v != null && v >= 0.4) add(2, `Pesquisa inicial: <b>${pct(v)}</b> marcaram “${esc(P[i].replace('*', ''))}”. Sinal de alerta para a turma: priorize o tema e o canal Pedir ajuda.`); });
      if(pq.i.pct[9] != null && pq.i.pct[9] < 0.6) add(2, `Só <b>${pct(pq.i.pct[9])}</b> procurariam um adulto. Trabalhe a rede de proteção (ilha 7) e apresente o botão 🛡️ Pedir ajuda.`);
      if(!pq.f.folhas) add(1, `A pesquisa final ainda não foi lançada (${pq.i.folhas} folha(s) da inicial). Aplique-a no último encontro para medir o resultado.`);
    } else if(alunos.length) add(1, 'Nenhuma pesquisa inicial lançada. Aplique-a no primeiro encontro, antes do conteúdo, para ter a linha de base.');
    if(pq && pq.i.folhas && pq.f.folhas){
      const melhoras = [0, 1, 2, 3, 4, 9].map(i => ({ i, d: (pq.f.pct[i] ?? 0) - (pq.i.pct[i] ?? 0) })).filter(x => x.d >= 0.1);
      if(melhoras.length) add(0, `Avanço medido: ${melhoras.map(x => `<b>${esc(P[x.i])}</b> +${Math.round(x.d * 100)} p.p.`).join(', ')}; inclua no relatório à Secretaria.`);
    }
    if(ativos.length && completos / alunos.length >= 0.3) add(0, `<b>${completos} álbum(ns) completo(s).</b> Gere os certificados na turma e reconheça os alunos.`);
    if(!dec.length) add(0, 'Nenhum ponto de atenção no momento. Continue acompanhando a cada semana.');
    dec.sort((a, b) => b.nivel - a.nivel);
    const NIV = ['ok', 'baixa', 'media', 'alta'], ROT = ['Bom sinal', 'Atenção', 'Prioridade', 'Urgente'];

    // ---------- gráficos ----------
    const faixas = [
      { rot: 'Não ativou o código', v: alunos.filter(a => !a.vinculado).length, cor: '#94a3b8' },
      { rot: '0 a 12 figurinhas', v: ativos.filter(a => a.figurinhas <= 12).length, cor: '#ef4444' },
      { rot: '13 a 25', v: ativos.filter(a => a.figurinhas >= 13 && a.figurinhas <= 25).length, cor: '#f59e0b' },
      { rot: '26 a 49', v: ativos.filter(a => a.figurinhas >= 26 && a.figurinhas <= 49).length, cor: '#6366f1' },
      { rot: 'Álbum completo (50)', v: completos, cor: '#22c55e' }
    ];
    const porTurma = E.turmas.map(t => { const at = t.alunos.filter(a => a.vinculado); return { rot: t.nome, dica: `${t.escola} · ${t.nome}`, v: [at.length ? +(at.reduce((s, a) => s + a.figurinhas, 0) / at.length).toFixed(1) : 0, t.alunos.length ? Math.round(at.length / t.alunos.length * 100) : 0] }; });
    const pqGrupos = pq && (pq.i.folhas || pq.f.folhas) ? P.slice(0, 10).map((q, i) => ({ rot: String(i + 1), dica: q, v: [pq.i.pct[i], pq.f.pct[i]] })) : [];

    box.innerHTML = `<div class="linha" style="justify-content:space-between;align-items:center"><h2>📊 Dashboard de acompanhamento</h2>
        <label class="peq muted">Ver: <select id="dshFiltro" style="max-width:340px">${opcoesFiltro(ctx.dados)}</select></label></div>
      <p class="muted peq">${esc(E.titulo)} · os gráficos usam o progresso enviado pelos celulares, as respostas dos simulados, Desafio Final, Missão Resgate e game, as pesquisas em papel e os alertas.</p>
      <div class="metricas dsh-kpi">
        <div><span>Códigos ativados</span><b>${ativos.length}/${alunos.length}</b><small>${pct(alunos.length ? ativos.length / alunos.length : null)}</small></div>
        <div><span>Média de figurinhas</span><b>${num(media.toFixed(1))}</b><small>de 50 (alunos ativos)</small></div>
        <div><span>Usaram na semana</span><b>${semana}</b><small>${pct(ativos.length ? semana / ativos.length : null)} dos ativos</small></div>
        <div><span>Acerto nas perguntas</span><b>${pct(totN ? totA / totN : null)}</b><small>${totN} respostas</small></div>
        <div><span>Álbuns completos</span><b>${completos}</b><small>${pct(alunos.length ? completos / alunos.length : null)}</small></div>
        <div><span>Alertas abertos</span><b>${relAbertos.length}</b><small>${relNovos} novo(s)</small></div>
      </div>
      <div class="dsh-dec"><h3>🧭 Tomada de decisão</h3>${dec.map(d => `<div class="dsh-d ${NIV[d.nivel]}"><span>${ROT[d.nivel]}</span><p>${d.txt}</p></div>`).join('')}</div>
      <div class="dsh-grid">
        <div class="dsh-c dsh-larga"><h3>❌ Perguntas mais erradas</h3><p class="muted peq">Percentual de erro (mínimo de ${MIN} respostas). Passe o mouse para ver a pergunta inteira.</p>
          ${barrasH(erradas.map(q => ({ rot: q.info.texto.length > 90 ? q.info.texto.slice(0, 88) + '…' : q.info.texto, dica: q.info.texto, sub: `${q.info.tema} · ${q.e} erro(s) em ${q.n}`, v: q.taxa, cor: q.taxa >= 0.5 ? '#ef4444' : q.taxa >= 0.3 ? '#f59e0b' : '#6366f1' })), 'Ainda não há respostas suficientes. Elas chegam quando os alunos com código ativado respondem simulados, o Desafio Final ou as perguntas do game.', v => pct(v))}</div>
        <div class="dsh-c"><h3>🥧 Situação dos alunos</h3>${pizza(faixas, 'Nenhum aluno cadastrado.')}</div>
        <div class="dsh-c"><h3>✅ Acerto por tema</h3>${barrasH(listaTemas.map(t => ({ rot: t.rot, sub: `${t.n} respostas`, v: t.v, cor: t.v < 0.6 ? '#ef4444' : t.v < 0.75 ? '#f59e0b' : '#22c55e' })), 'Sem respostas ainda.', v => pct(v))}</div>
        <div class="dsh-c dsh-larga"><h3>📈 Turmas: média de figurinhas e % de ativação</h3>${barrasV(porTurma, ['Média de figurinhas (de 50)', '% de códigos ativados'], 'Nenhuma turma ainda.', 100, v => num(v))}</div>
        <div class="dsh-c dsh-larga"><h3>📋 Pesquisa inicial × final</h3><p class="muted peq">% que marcou 3 ou 4 em cada pergunta. Nas perguntas 6 a 9, quanto menor, melhor.</p>${barrasV(pqGrupos, ['Inicial', 'Final'], 'Nenhuma folha lançada ainda.', 1, v => pct(v))}
          ${pqGrupos.length ? `<ol class="dsh-pq">${P.slice(0, 10).map(q => `<li>${esc(q)}</li>`).join('')}</ol>` : ''}</div>
        <div class="dsh-c"><h3>🔔 Alertas por tipo</h3>${pizza(Object.keys(cTipos).map(t => ({ rot: TIPOS[t] || t, v: cTipos[t] })), 'Nenhum alerta registrado.')}</div>
        <div class="dsh-c"><h3>📱 Uso do álbum</h3>${pizza([
          { rot: 'Usaram nos últimos 7 dias', v: semana, cor: '#22c55e' },
          { rot: 'Entre 7 e 14 dias', v: ativos.filter(a => a.ultimo_uso && agora - new Date(a.ultimo_uso) >= 7 * dia && agora - new Date(a.ultimo_uso) < 14 * dia).length, cor: '#f59e0b' },
          { rot: 'Parados há 14 dias ou mais', v: parados.length, cor: '#ef4444' }], 'Nenhum código ativado ainda.')}</div>
      </div>
      <div class="linha" style="margin-top:10px"><button class="mini" onclick="PainelDash.imprimir()">🖨 Imprimir dashboard</button></div>`;
    const sel = document.getElementById('dshFiltro'); sel.value = filtro;
    sel.onchange = () => { filtro = sel.value; render(ctx); };
  }

  function imprimir(){
    const box = document.getElementById('areaDash'); if(!box) return;
    const w = window.open('', '_blank'); if(!w) return;
    w.document.write(`<html><head><title>Dashboard — Reino do Respeito</title><style>${document.getElementById('dshEstilo').textContent} body{font-family:system-ui,sans-serif;background:#0a0f1f;color:#e8ecf8;padding:20px;-webkit-print-color-adjust:exact;print-color-adjust:exact} select,button{display:none} .metricas{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}.metricas div{background:#18224a;border-radius:12px;padding:10px}.metricas b{display:block;font-size:1.4rem}.muted{color:#a3aecb}.peq{font-size:.8rem}</style></head><body>${box.innerHTML}<script>setTimeout(()=>print(),400)<\/script></body></html>`);
    w.document.close();
  }

  const st = document.createElement('style'); st.id = 'dshEstilo';
  st.textContent = `.dsh-kpi{grid-template-columns:repeat(6,1fr)!important}.dsh-kpi small{display:block;color:var(--txt2,#a3aecb);font-size:.75rem}
  .dsh-dec{background:#0f1630;border:1px solid rgba(148,163,255,.18);border-radius:14px;padding:12px 14px;margin:12px 0}.dsh-dec h3{margin:0 0 8px}
  .dsh-d{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid rgba(148,163,255,.12)}.dsh-d:first-of-type{border-top:0}
  .dsh-d span{flex:none;font-size:.72rem;font-weight:800;padding:3px 8px;border-radius:99px;min-width:72px;text-align:center}.dsh-d p{margin:0;line-height:1.4}
  .dsh-d.alta span{background:#7f1d1d;color:#fecaca}.dsh-d.media span{background:#78350f;color:#fde68a}.dsh-d.baixa span{background:#1e3a5f;color:#bfdbfe}.dsh-d.ok span{background:#14532d;color:#bbf7d0}
  .dsh-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.dsh-c{background:#0f1630;border:1px solid rgba(148,163,255,.18);border-radius:14px;padding:14px;min-width:0}.dsh-c h3{margin:0 0 8px;font-size:1.02rem}.dsh-larga{grid-column:1/-1}
  .dsh-pizza{display:flex;gap:16px;align-items:center;flex-wrap:wrap}.dsh-pizza svg{width:160px;height:160px;flex:none}.dsh-tot{fill:#e8ecf8;font-size:24px;font-weight:800}.dsh-totl{fill:#a3aecb;font-size:11px}
  .dsh-pizza ul{list-style:none;margin:0;padding:0;font-size:.88rem;flex:1;min-width:160px}.dsh-pizza li{display:flex;align-items:center;gap:7px;padding:3px 0}.dsh-pizza li i{width:12px;height:12px;border-radius:3px;flex:none}.dsh-pizza li b{margin-left:auto}.dsh-pizza li span{color:#a3aecb;width:42px;text-align:right}
  .dsh-bh{display:grid;gap:8px}.dsh-bh-l{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:10px;align-items:center}.dsh-bh-t{font-size:.86rem;line-height:1.25}.dsh-bh-t small{display:block;color:#a3aecb;font-size:.74rem}
  .dsh-bh-b{display:flex;align-items:center;gap:8px;background:#0b1228;border-radius:8px;height:24px}.dsh-bh-b i{display:block;height:100%;border-radius:8px}.dsh-bh-b b{font-size:.82rem;white-space:nowrap;padding-right:6px}
  .dsh-bv{display:flex;gap:12px;align-items:flex-end;overflow-x:auto;padding:4px 2px 2px}.dsh-bv-g{flex:1;min-width:54px;text-align:center}.dsh-bv-c{display:flex;gap:4px;align-items:flex-end;justify-content:center;height:170px;border-bottom:1px solid rgba(148,163,255,.25)}
  .dsh-bv-col{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;width:24px}.dsh-bv-col span{font-size:.68rem;color:#a3aecb;margin-bottom:2px;white-space:nowrap}.dsh-bv-col i{display:block;width:100%;border-radius:6px 6px 0 0}
  .dsh-bv-g small{display:block;margin-top:4px;font-size:.78rem;color:#cbd5f5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .dsh-leg{display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;font-size:.8rem;color:#cbd5f5}.dsh-leg i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:5px;vertical-align:-1px}
  .dsh-pq{columns:2;font-size:.78rem;color:#a3aecb;margin:8px 0 0;padding-left:20px}
  @media(max-width:860px){.dsh-grid{grid-template-columns:1fr}.dsh-kpi{grid-template-columns:repeat(2,1fr)!important}.dsh-bh-l{grid-template-columns:1fr}.dsh-pq{columns:1}}`;
  document.head.appendChild(st);

  return { render, imprimir };
})();
