// ============================================================
// Reino do Respeito — Pedir ajuda (relato anônimo)
// O relato vai só para a turma do aluno. O código e o nome do aluno NÃO são guardados com o relato.
// Quem lê: o login da escola no Painel do Professor (e a Secretaria).
// ============================================================
(function(){
  const CFG = window.CB_PAINEL || {};
  const K_FILA = 'rr_relatos_fila_v1';
  const TIPOS = [
    ['verbal', 'Xingamentos, apelidos ou humilhação'],
    ['fisico', 'Empurrões, agressões ou estragar minhas coisas'],
    ['exclusao', 'Me deixam de fora ou espalham boatos'],
    ['cyber', 'Mensagens, grupos ou redes sociais'],
    ['preconceito', 'Preconceito: cor, origem, religião ou deficiência'],
    ['aparencia', 'Ataques ao meu corpo ou aparência'],
    ['ameaca', 'Ameaças ou alguém me obrigando a fazer algo'],
    ['outro', 'Outra situação']
  ];
  const ONDE = [['sala', 'Na sala de aula'], ['patio', 'No pátio ou no intervalo'], ['internet', 'Na internet ou no celular'], ['caminho', 'No caminho da escola'], ['outro', 'Outro lugar']];
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ler = (k, f) => { try{ return JSON.parse(localStorage.getItem(k) || '') || f; }catch(e){ return f; } };

  const css = document.createElement('style');
  css.textContent = `.rr-ajuda h2{margin:0 0 6px}.rr-ajuda p{margin:6px 0}.rr-ajuda .rr-grupo{margin:12px 0 4px;font-weight:800;text-align:left}
  .rr-ops{display:grid;grid-template-columns:1fr;gap:6px;text-align:left}.rr-ops label{display:flex;gap:10px;align-items:center;padding:9px 11px;border-radius:12px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.06);cursor:pointer;font-size:.95rem;line-height:1.25}
  .rr-ops input{width:18px;height:18px;flex:none;accent-color:#F5B841}.rr-ops label:has(input:checked){border-color:#F5B841;background:rgba(245,184,65,.16)}
  .rr-ajuda textarea{width:100%;box-sizing:border-box;min-height:96px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.25);color:inherit;padding:10px;font:inherit;resize:vertical}
  .rr-aviso{font-size:.85rem;opacity:.9;background:rgba(245,184,65,.14);border-radius:10px;padding:8px 10px;text-align:left}.rr-msg{min-height:1.2em;font-weight:700}
  .rr-corpo{max-height:62vh;overflow:auto;padding-right:4px}`;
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

  function abrir(){
    if(typeof modal !== 'function') return;
    fecharMenu();
    const semPainel = !CFG.url || !CFG.key;
    const semCodigo = !codigo();
    const topo = `<h2>🛡️ Pedir ajuda</h2>
      <p>Conte o que está acontecendo. <b>Seu nome e seu código não vão junto.</b> Só o professor da escola lê.</p>
      <p class="rr-aviso">Se você está em perigo agora, procure um adulto da escola imediatamente. Em casa, fale com sua família ou ligue <b>100</b> (Disque Direitos Humanos).</p>`;
    if(semPainel || semCodigo){
      modal(`<div class="dx13-card rr-ajuda">${topo}
        <p>Para enviar pelo app, primeiro ative o <b>código do cartão</b> que o professor entregou (menu ☰ Mais → 🔑 código do aluno).</p>
        <button class="btn" onclick="fecharModal()">Entendi</button></div>`);
      return;
    }
    modal(`<div class="dx13-card rr-ajuda">${topo}
      <div class="rr-corpo">
      <p class="rr-grupo">1. O que aconteceu?</p>
      <div class="rr-ops">${[['comigo','Aconteceu comigo'],['vi','Eu vi acontecer com alguém'],['contaram','Um colega me contou']].map((o, i) => `<label><input type="radio" name="rrCtx" value="${o[0]}"${i ? '' : ' checked'}>${o[1]}</label>`).join('')}</div>
      <p class="rr-grupo">2. Que tipo? (pode marcar mais de um)</p>
      <div class="rr-ops">${TIPOS.map(t => `<label><input type="checkbox" name="rrTipo" value="${t[0]}">${esc(t[1])}</label>`).join('')}</div>
      <p class="rr-grupo">3. Onde?</p>
      <div class="rr-ops">${ONDE.map(t => `<label><input type="radio" name="rrOnde" value="${t[0]}">${esc(t[1])}</label>`).join('')}</div>
      <p class="rr-grupo">4. Quer contar mais? (opcional)</p>
      <textarea id="rrTexto" maxlength="2000" placeholder="Se quiser, escreva o que aconteceu. Não precisa colocar seu nome."></textarea>
      </div>
      <p id="rrMsg" class="rr-msg"></p>
      <button class="btn" id="rrEnviar">Enviar em segredo</button>
      <button class="btn" style="margin-top:8px;background:transparent;border:1px solid currentColor;opacity:.85" onclick="fecharModal()">Cancelar</button></div>`);
    document.getElementById('rrEnviar').addEventListener('click', confirmar);
  }

  async function confirmar(){
    const msg = document.getElementById('rrMsg'), bt = document.getElementById('rrEnviar');
    const tipos = [...document.querySelectorAll('input[name="rrTipo"]:checked')].map(x => x.value);
    const texto = (document.getElementById('rrTexto').value || '').trim();
    if(!tipos.length && !texto){ msg.textContent = 'Marque pelo menos um tipo ou escreva o que aconteceu.'; return; }
    const dados = {
      p_codigo: codigo(), p_device: device(),
      p_contexto: (document.querySelector('input[name="rrCtx"]:checked') || {}).value || 'comigo',
      p_tipos: tipos, p_onde: (document.querySelector('input[name="rrOnde"]:checked') || {}).value || null, p_texto: texto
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
    modal(`<div class="dx13-card rr-ajuda"><h2>💛 Obrigado por contar</h2>
      <p>${ok ? 'Seu relato foi enviado ao professor da sua escola, sem o seu nome.' : 'Sem internet agora: o relato ficou guardado e será enviado sozinho quando a internet voltar.'}</p>
      <p>Pedir ajuda é um ato de coragem. Se a situação continuar, procure um adulto de confiança.</p>
      <button class="btn" onclick="fecharModal()">Fechar</button></div>`);
  }

  window.rrAbrirAjuda = abrir;
  window.addEventListener('online', enviarFila);
  setTimeout(enviarFila, 4000);
})();
