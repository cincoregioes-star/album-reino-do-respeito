// ============================================================
// Reino do Respeito — registro de acertos e erros por pergunta
// Guarda no aparelho quantas vezes cada pergunta foi acertada ou errada
// (simulados, Desafio Final, Missão Resgate e perguntas do game) e envia
// ao Painel do Professor só o total por pergunta, somado na turma.
// ============================================================
(function(){
  const K = 'rr_respostas_v1';
  function idPergunta(t){
    const s = String(t || '').toLowerCase().replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    let h = 5381, g = 0;
    for(let i = 0; i < s.length; i++){ const c = s.charCodeAt(i); h = ((h << 5) + h + c) | 0; g = (g * 31 + c) | 0; }
    return ((h >>> 0).toString(36) + (g >>> 0).toString(36).slice(0, 4)).slice(0, 14);
  }
  function ler(){ try{ return JSON.parse(localStorage.getItem(K) || '{}') || {}; }catch(e){ return {}; } }
  window.rrIdPergunta = idPergunta;
  window.rrRegistrarResposta = function(texto, ok){
    try{
      const q = idPergunta(texto); if(!q) return;
      const d = ler(); const v = d[q] || [0, 0];
      v[ok ? 0 : 1] = Math.min(20, v[ok ? 0 : 1] + 1); d[q] = v;
      localStorage.setItem(K, JSON.stringify(d));
    }catch(e){}
  };
  async function enviar(){
    const CFG = window.CB_PAINEL || {};
    const cod = localStorage.getItem('rrp_codigo_v1'), dev = localStorage.getItem('rrp_device_v1');
    if(!CFG.url || !CFG.key || !cod || !dev || !navigator.onLine) return;
    const d = ler(), itens = Object.keys(d).slice(0, 300).map(q => ({ q, a: d[q][0], e: d[q][1] }));
    if(!itens.length) return;
    try{
      const r = await fetch(`${CFG.url}/rest/v1/rpc/rrp_aluno_respostas`, {
        method: 'POST', headers: { apikey: CFG.key, Authorization: `Bearer ${CFG.key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_codigo: cod, p_device: dev, p_itens: itens })
      });
      if(!r.ok) return;
      const j = await r.json();
      if(j && j.ok){
        const atual = ler();
        itens.forEach(it => { const v = atual[it.q]; if(!v) return; v[0] -= it.a; v[1] -= it.e; if(v[0] <= 0 && v[1] <= 0) delete atual[it.q]; else { v[0] = Math.max(0, v[0]); v[1] = Math.max(0, v[1]); } });
        localStorage.setItem(K, JSON.stringify(atual));
      }
    }catch(e){}
  }
  window.rrEnviarRespostas = enviar;
  if(document.querySelector('script[src*="painel-config"]') && !/professor\.html$/.test(location.pathname)){
    window.addEventListener('online', enviar);
    setTimeout(enviar, 5000);
    setInterval(enviar, 120000);
  }
})();
