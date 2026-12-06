// ============================================================
// Reino do Respeito — Pedir ajuda (relato identificado pelo código do cartão)
// O relato chega ao Painel do Professor com o nº e o código do aluno, confirmados pelo aparelho
// vinculado ao código (ninguém consegue enviar em nome de outro colega). Colegas não veem nada.
// Só as pesquisas inicial e final são anônimas.
// ============================================================
(function(){
  const CFG = window.CB_PAINEL || {};
  const K_FILA = 'rr_relatos_fila_v1';
  const TIPOS = [
    ['verbal', 'Verbal — xingamentos, apelidos, humilhações'],
    ['fisico', 'Físico — empurrões, agressões, danos a objetos'],
    ['social', 'Social — exclusão, isolamento, espalhar boatos'],
    ['cyberbullying', 'Cyberbullying — mensagens, grupos, redes sociais'],
    ['racista', 'Racista — ataques ligados à cor, raça ou origem'],
    ['capacitista', 'Capacitista — ataques ligados à deficiência'],
    ['aparencia', 'Aparência/corpo — peso, cabelo, roupa ou aparência'],
    ['outro', 'Outro tipo de intimidação ou discriminação']
  ];
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ler = (k, f) => { try{ return JSON.parse(localStorage.getItem(k) || '') || f; }catch(e){ return f; } };

  const css = document.createElement('style');
  css.textContent = `#modal .rr-shell{width:min(980px,96vw);box-sizing:border-box;text-align:left;background:linear-gradient(180deg,#10213a,#091526);border:1px solid #36577d;border-radius:20px;padding:16px;color:#f5f7fb;max-height:88vh;overflow:auto}
  .rr-eyebrow{font-size:.72rem;font-weight:900;letter-spacing:.12em;color:#facc15}
  .rr-head h2{margin:3px 0 7px;font-size:clamp(1.45rem,4vw,2.05rem);line-height:1.12}.rr-head p{margin:0 0 12px;color:#b8c5d8;font-size:.88rem;line-height:1.4}
  .rr-form{display:grid;grid-template-columns:1fr 1fr;gap:14px}.rr-col{min-width:0}
  .rr-label{display:grid;gap:5px;margin-bottom:10px;color:#dbe5f3;font-size:.9rem;font-weight:900}
  .rr-label select,.rr-label input[type=date],.rr-label textarea{width:100%;box-sizing:border-box;min-width:0;border:1px solid #36577d;border-radius:10px;background:#071525;color:#fff;padding:10px;font:inherit;font-weight:400}
  .rr-label textarea{height:150px;min-height:120px;resize:vertical}
  .rr-tipos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
  .rr-tipo{display:flex;align-items:center;gap:8px;min-height:48px;padding:8px 9px;border:1px solid #34506f;border-radius:10px;background:#0a1a2d;color:#f5f7fb;cursor:pointer}
  .rr-tipo span{font-size:.83rem;font-weight:800;line-height:1.15}.rr-tipo input{flex:0 0 18px;width:18px;height:18px;margin:0;accent-color:#facc15}
  .rr-tipo:has(input:checked){border-color:#facc15;background:#1d2a1a}
  .rr-nota{color:#aebbd0;font-size:.78rem;line-height:1.35;margin:6px 0}.rr-msg{min-height:1.2em;font-weight:800;color:#facc15;font-size:.9rem}
  .rr-acoes{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:8px}
  .rr-acoes button{border:0;border-radius:12px;padding:11px 16px;font:inherit;font-weight:900;cursor:pointer}
  .rr-sec{background:#1b2f4a;color:#dbe5f3}.rr-pri{background:#facc15;color:#1a1300}
  @media(max-width:640px){.rr-form{grid-template-columns:1fr}.rr-tipos{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.rr-tipo{min-height:46px;padding:7px}.rr-tipo span{font-size:.78rem}.rr-shell{padding:12px}}`;
  document.head.appendChild(css);

  function fecharMenu(){ if(typeof cbAlternarMenu === 'function') cbAlternarMenu(false); }
  const codigo = () => localStorage.getItem('rrp_codigo_v1') || '';
  const device = () => localStorage.getItem('rrp_device_v1') || '';

  async function enviar(dados){
    const r = await fetch(`${CFG.url}/rest/v1/rpc/rrp_aluno_relatar`, {
      method: 'POST', headers: { apikey: CFG.key, Authorization: `Bearer ${CFG.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    });
    if(!r.ok) throw new Error('rede');
    return r.json();
  }
  async function enviarFila(){
    if(!CFG.url || !navigator.onLine) return;
    let f = ler(K_FILA, []);
    while(f.length){
      try{ const r = await enviar(f[0]); if(r && (r.ok || r.erro !== undefined)){ f.shift(); localStorage.setItem(K_FILA, JSON.stringify(f)); } else break; }
      catch(e){ break; }
    }
  }

  const CABECA = `<div class="rr-head"><span class="rr-eyebrow">ESCUTA PROTEGIDA</span><h2>Relatar bullying ou discriminação</h2>
    <p>Use este espaço para informar algo que aconteceu com você, que você presenciou ou que um colega contou. <b>O relato é sigiloso:</b> vai para o professor com o seu código do cartão, para que ele saiba quem pediu ajuda e possa te apoiar. Seus colegas não veem nada.</p></div>`;
  function abrir(){
    if(typeof modal !== 'function') return;
    fecharMenu();
    if(!CFG.url || !CFG.key || !codigo()){
      modal(`<div class="rr-shell">${CABECA}
        <p class="rr-nota" style="font-size:.95rem">Para enviar um relato pelo app, primeiro ative o <b>código do cartão</b> que o professor entregou (menu ☰ Mais → 🔑 código do aluno). Enquanto isso, procure um adulto de confiança na escola.</p>
        <div class="rr-acoes"><button class="rr-pri" onclick="fecharModal()">Entendi</button></div></div>`);
      return;
    }
    const hoje = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    modal(`<div class="rr-shell">${CABECA}
      <div class="rr-form">
        <div class="rr-col">
          <label class="rr-label">Situação<select id="rrCtx"><option value="comigo">Aconteceu comigo</option><option value="vi">Eu presenciei</option><option value="contaram">Um colega me contou</option></select></label>
          <label class="rr-label">Data aproximada do fato<input id="rrData" type="date" max="${hoje}"></label>
          <div class="rr-label"><span>Tipo de bullying / discriminação</span><div class="rr-tipos">
            ${TIPOS.map(t => `<label class="rr-tipo"><input type="checkbox" name="rrTipo" value="${t[0]}"><span>${esc(t[1])}</span></label>`).join('')}
          </div></div>
        </div>
        <div class="rr-col">
          <label class="rr-label">Conte o que aconteceu (opcional)<textarea id="rrTexto" maxlength="3000" placeholder="Descreva o fato, onde aconteceu, quem estava presente e o que você considera importante."></textarea></label>
          <div class="rr-nota">Este espaço não substitui atendimento de emergência. Em risco imediato, procure um adulto responsável da escola no mesmo momento. Em casa, fale com sua família ou ligue 100 (Disque Direitos Humanos).</div>
          <div id="rrMsg" class="rr-msg" role="status" aria-live="polite"></div>
          <div class="rr-acoes"><button class="rr-sec" onclick="fecharModal()">Cancelar</button><button class="rr-pri" id="rrEnviar">Enviar relato</button></div>
        </div>
      </div></div>`);
    document.getElementById('rrEnviar').addEventListener('click', confirmar);
  }

  async function confirmar(){
    const msg = document.getElementById('rrMsg'), bt = document.getElementById('rrEnviar');
    const tipos = [...document.querySelectorAll('input[name="rrTipo"]:checked')].map(x => x.value);
    const texto = (document.getElementById('rrTexto').value || '').trim();
    if(!tipos.length && !texto){ msg.textContent = 'Selecione pelo menos um tipo ou conte o que aconteceu.'; return; }
    const dados = {
      p_codigo: codigo(), p_device: device(),
      p_contexto: document.getElementById('rrCtx').value || 'comigo',
      p_tipos: tipos, p_onde: null, p_texto: texto, p_data: document.getElementById('rrData').value || null
    };
    bt.disabled = true; msg.textContent = 'Enviando...';
    let ok = false, guardado = false;
    try{
      const r = await enviar(dados);
      if(r && r.ok) ok = true;
      else if(r && r.erro === 'limite'){ msg.textContent = 'Você já enviou vários relatos hoje. Se precisar, fale com um adulto da escola.'; bt.disabled = false; return; }
      else if(r && r.erro === 'codigo'){ msg.textContent = 'Seu código não está ativo neste aparelho. Fale com o professor.'; bt.disabled = false; return; }
      else throw new Error('x');
    }catch(e){
      const f = ler(K_FILA, []); f.push(dados); localStorage.setItem(K_FILA, JSON.stringify(f.slice(-20))); guardado = true;
    }
    if(typeof somResposta === 'function') try{ somResposta(true); }catch(e){}
    modal(`<div class="rr-shell"><div class="rr-head"><span class="rr-eyebrow">ESCUTA PROTEGIDA</span><h2>💛 Obrigado por contar</h2>
      <p>${ok ? 'Relato enviado com segurança para a equipe da sua escola. Só o professor vê.' : 'Relato salvo neste aparelho. Será enviado automaticamente quando a internet voltar.'}</p>
      <p>Pedir ajuda é um ato de coragem. Se a situação continuar, procure um adulto de confiança.</p></div>
      <div class="rr-acoes"><button class="rr-pri" onclick="fecharModal()">Fechar</button></div></div>`);
  }

  window.rrAbrirAjuda = abrir;
  window.addEventListener('online', enviarFila);
  setTimeout(enviarFila, 4000);
})();
