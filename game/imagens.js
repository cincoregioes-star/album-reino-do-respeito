/* Reino do Respeito — troca os desenhos simples pelas imagens prontas da pasta img/ (os desenhos ficam de reserva) */
(function (root) {
  const A = root.RRArte, B = root.RR_IMG_BASE || 'img/';
  const PECA = ['respeito', 'empatia', 'amizade', 'dialogo', 'protecao', 'paz'];
  const ARQ = {
    rh: 'especiais/foguete', rv: 'especiais/foguete', tnt: 'especiais/dinamite', spin: 'especiais/helice', ball: 'especiais/bola',
    caixa1: 'obstaculos/caixa1', caixa2: 'obstaculos/caixa2', celular1: 'obstaculos/celular1', celular2: 'obstaculos/celular2', corrente: 'obstaculos/corrente',
    gelo1: 'obstaculos/gelo1', gelo2: 'obstaculos/gelo2', gelo3: 'obstaculos/gelo3', gota: 'especiais/gota', fogo: 'obstaculos/fogo'
  };
  PECA.forEach((n, i) => ARQ['p' + i] = 'pecas/' + n);
  const img = c => B + c + '.webp';
  const URL = {}; for (const k in ARQ) URL[k] = img(ARQ[k]);
  // tamanho de cada imagem dentro da casa do tabuleiro
  const ESC = { gelo1: 1.02, gelo2: 1.02, gelo3: 1.02, gota: .78, fogo: .95, caixa1: 1, caixa2: 1, celular1: .98, celular2: .98, corrente: 1.04, rh: .96, rv: .96 };

  function makeSprites(px) {
    const out = {};
    return Promise.all(Object.keys(URL).map(k => new Promise(res => {
      const im = new Image();
      const pinta = (src, reserva) => {
        const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d');
        const e = reserva ? 1 : (ESC[k] || .92), w = px * e, h = w * (src.naturalHeight / src.naturalWidth || 1);
        x.translate(px / 2, px / 2); if (k === 'rv' && !reserva) x.rotate(Math.PI / 2);
        x.imageSmoothingQuality = 'high'; x.drawImage(src, -w / 2, -h / 2, w, h); out[k] = c; res();
      };
      im.onload = () => pinta(im);
      im.onerror = () => { const r = new Image(); r.onload = () => pinta(r, true); r.onerror = () => res(); r.src = A.URL_IC[k]; };
      im.src = URL[k];
    }))).then(() => out);
  }

  const tag = (c, w, alt, extra) => `<img src="${img(c)}" alt="${alt || ''}" style="width:${w};height:auto;display:block${extra || ''}" draggable="false">`;
  const px = s => typeof s === 'number' ? s + 'px' : s;
  const TROLL = (w, pose) => tag('personagens/troll-' + (pose || 'corpo'), px(w), 'Troll das Sombras');
  const HEROI = (w, humor) => tag('personagens/leo-' + (humor || 'retrato'), px(w), 'Léo');

  const ic = (c, alt) => s => `<img class="icImg" src="${img('interface/' + c)}" alt="${alt}" width="${s}" height="${s}" style="width:${s}px;height:${s}px;object-fit:contain;flex:none" draggable="false">`;
  const IC = Object.assign({}, A.IC, {
    coracao: ic('vida', 'Vidas'), moeda: ic('moeda', 'Moedas'), cristal: ic('cristal', 'Cristais'), bau: ic('bau', 'Baú'),
    martelo: ic('martelo', 'Martelo'), ariete: ic('ariete', 'Aríete'), broca: ic('broca', 'Broca'), varinha: ic('varinha', 'Varinha Mágica')
  });

  /* posição dos três terrenos de cada ilha (centro do terreno, em % da imagem) */
  const LOTES = [
    [[37, 44], [45, 39], [53, 31]],
    [[39, 39], [58, 35], [57, 59]],
    [[60, 37], [66, 48], [56, 59]],
    [[56, 26], [37, 44], [56, 56]],
    [[40, 37], [55, 28], [63, 43]],
    [[36, 34], [53, 26], [66, 40]],
    [[46, 34], [60, 29], [60, 45]],
    [[45, 36], [67, 45], [55, 58]]
  ];
  /* parte visível de cada imagem de prédio (x0, y0, x1, y1 em fração), para assentar o prédio pronto no mesmo terreno da obra */
  const BBOX = {"1-biblioteca": [0.055, 0.036, 0.948, 0.964], "1-mural": [0.036, 0.146, 0.964, 0.852], "1-patio": [0.036, 0.133, 0.964, 0.867], "2-centro-comunitario": [0.036, 0.07, 0.964, 0.93], "2-ponto-onibus": [0.036, 0.161, 0.964, 0.836], "2-praca": [0.036, 0.148, 0.964, 0.852], "3-arquibancada": [0.036, 0.036, 0.961, 0.964], "3-quadra": [0.036, 0.115, 0.964, 0.885], "3-vestiario": [0.036, 0.049, 0.964, 0.951], "4-central-ajuda": [0.073, 0.036, 0.927, 0.964], "4-praca-wifi": [0.036, 0.151, 0.964, 0.846], "4-torre-sinal": [0.141, 0.036, 0.859, 0.964], "5-arena-gamer": [0.036, 0.154, 0.964, 0.844], "5-laboratorio": [0.036, 0.12, 0.964, 0.88], "5-torre-privacidade": [0.242, 0.036, 0.758, 0.964], "6-jardim": [0.036, 0.091, 0.964, 0.906], "6-ponte": [0.036, 0.167, 0.964, 0.833], "6-sala-escuta": [0.044, 0.036, 0.956, 0.964], "7-casa-familia": [0.036, 0.117, 0.964, 0.883], "7-coordenacao": [0.036, 0.104, 0.964, 0.896], "7-farol": [0.18, 0.036, 0.82, 0.964], "8-anfiteatro": [0.036, 0.146, 0.964, 0.854], "8-arvore-paz": [0.073, 0.036, 0.924, 0.964], "8-castelo": [0.115, 0.036, 0.885, 0.964], "construcao": [0.036, 0.148, 0.964, 0.852]};
  const W_OBRA = 11, W_ENF = 7, AR = 1280 / 714; // larguras em % da ilha: cabem dentro da cerca de cada terreno
  function posLote(p, nome) { // devolve {l, t, w} em % para a imagem 'nome' assentada no terreno p
    const c = BBOX.construcao, b = BBOX[nome] || c;
    const w = W_OBRA * Math.max(1, Math.min(1.15, (c[2] - c[0]) / (b[2] - b[0])));
    const base = p[1] - W_OBRA * AR * .5 + c[3] * W_OBRA * AR;   // chão da obra
    return { l: p[0] - (b[0] + b[2]) / 2 * w, t: base - b[3] * w * AR, w };
  }
  /* canteiro de obras assentado no chão: as imagens 'construcao-chao' e 'obra/chao-N' (384x480) têm o losango do chão
     sempre no mesmo lugar (centro em 50,5% x 63,3%), sem o bloco de terra por baixo; aqui o centro do losango vai no centro do terreno */
  const OBRA_W = 13, OBRA_CX = .505, OBRA_CY = .633, OBRA_RAZAO = 480 / 384;
  const posObra = (p, w) => { w = w || OBRA_W; return { l: p[0] - OBRA_CX * w, t: p[1] + 2.5 - OBRA_CY * OBRA_RAZAO * w * AR, w }; };
  /* ilha com os prédios: construídos aparecem prontos; os outros mostram a obra */
  /* lugares de grama livre para os enfeites (estátua, fonte...) em cada ilha, em % da imagem */
  const ENFEITES = [ // os três últimos de cada ilha: horta pedagógica, pomar e pés de tomate-cereja
    [[41,60], [51,68], [74,46], [38,34], [66,43], [35,56]],
    [[48,66], [74,48], [33,30], [68,40], [64,64], [51,27]],
    [[49,34], [64,67], [40,70], [69,60], [42,43], [75,53]],
    [[72,46], [36,30], [66,72], [64,50], [43,36], [58,64]],
    [[61,68], [47,58], [73,40], [52,48], [66,54], [29,31]],
    [[54,40], [78,50], [30,42], [40,46], [61,33], [68,48]],
    [[71,41], [50,56], [70,60], [41,38], [55,38], [64,40], [62,63]],
    [[75,53], [57,72], [28,45], [36,64], [52,30], [36,26], [66,58]],
  ];
  /* personagens do álbum passeando pelas ruas de cada ilha (aparecem conforme as fases da ilha são vencidas) */
  /* quem passeia em cada ilha: alunos do álbum e gente da comunidade (os primeiros aparecem primeiro) */
  const GENTE_ILHA = [
    ['leo-corpo', 'merendeira'],
    ['bia', 'vendedora'],
    ['davi', 'porteiro'],
    ['tito', 'conselheira', 'leo-corpo'],
    ['bia', 'agente-saude', 'davi'],
    ['professora-ana', 'rendeira', 'tito', 'agente-saude'],
    ['dona-lucia', 'pescador', 'conselheira', 'leo-corpo'],
    ['leo-corpo', 'bia', 'vendedora', 'rendeira', 'merendeira']
  ];
  const RAZAO = { 'leo-corpo': 2.246, bia: 1.616, davi: 2.7, tito: 2.5, 'professora-ana': 2.14, 'dona-lucia': 2.246, merendeira: 1.981, porteiro: 1.888, pescador: 1.922, 'agente-saude': 2.634, rendeira: 1.823, conselheira: 3.107, vendedora: 2.051 };
  const ALTURA = n => n === 'rendeira' ? 8.5 : ['leo-corpo', 'bia', 'davi', 'tito'].includes(n) ? 9 : 10.5; // % da altura da ilha
  const RUAS = [
    [[56, 40], [55, 52], [63, 49], [40, 57], [47, 47]],
    [[50, 42], [50, 55], [44, 62], [66, 46], [34, 48]],
    [[48, 58], [56, 38], [44, 66], [36, 48], [62, 30]],
    [[49, 40], [49, 55], [60, 62], [40, 64], [66, 40]],
    [[46, 45], [50, 62], [60, 55], [50, 70], [52, 30]],
    [[47, 44], [49, 60], [58, 52], [52, 66], [64, 44]],
    [[50, 42], [46, 54], [40, 62], [54, 46], [56, 30]],
    [[50, 38], [52, 52], [44, 62], [62, 64], [70, 40]]
  ];
  const W_GENTE = 2.6;
  /* ponte para a próxima ilha, na beira direita de cada ilha */
  const PONTES = [[79, 58], [82, 52], [81, 48], [82, 48], [80, 52], [82, 54], [77, 50], [80, 50]];
  const W_PONTE = 13, AR_PONTE = 283 / 768;
  const posPonte = p => ({ l: p[0] - W_PONTE / 2, t: p[1] - W_PONTE * AR_PONTE * AR / 2, w: W_PONTE });
  const maxGente = i => Math.min(RUAS[i].length, (GENTE_ILHA[i] || []).length, 2 + Math.floor(i * 3 / 7)); // poucas pessoas nas primeiras ilhas, mais nas últimas
  const W_DECOR = { 'decor/horta': 8.5, 'decor/horta2': 8.5, 'decor/pomar': 8, 'decor/pomar2': 8, 'decor/tomate': 4.5, 'decor/tomate2': 4.5, 'decor/secretaria': 9.5 };
  const posEnfeite = (p, nome) => { const w = W_DECOR[nome] || W_ENF; return { l: p[0] - w / 2, t: p[1] - w * AR * .78, w }; };
  const caminho = c => c === 'ponte' ? 'decor/ponte' : c.startsWith('decor/') ? c : 'predios/' + c;
  function ilha(i, I, built, h, comCeu, gente) {
    const pecas = [];
    const nG = Math.min(maxGente(i), Math.max(0, gente | 0));
    for (let g = 0; g < nG; g++) {
      const p = RUAS[i][g], nome = (GENTE_ILHA[i] || [])[g]; if (!nome) continue;
      const hh = ALTURA(nome), w = hh / ((RAZAO[nome] || 2.2) * AR);
      pecas.push(`<img class="lote gente${nome === 'rendeira' ? ' parado' : ''}" src="${img('personagens/' + nome)}" alt="" style="left:${p[0] - w / 2}%;top:${p[1] - hh}%;width:${w}%;z-index:${Math.round(p[1])};animation-delay:-${g * 1.7}s${g % 2 ? ';--vira:-1' : ''}" draggable="false">`);
    }
    LOTES[i].forEach((p, k) => {
      const ok = built && built[k], nome = ok ? I.cons[k][1] : 'construcao-chao', q = ok ? posLote(p, nome) : posObra(p);
      pecas.push(`<img class="lote ${ok ? 'pronto' : 'obra'}" data-k="${k}" src="${img(caminho(nome))}" alt="${I.cons[k][0]}${ok ? '' : ' (em obra)'}" style="left:${q.l}%;top:${q.t}%;width:${q.w}%;z-index:${Math.round(p[1])}" draggable="false">`);
    });
    I.cons.forEach((c, k) => {
      if (c[3] !== 'ponte' || !(built && built[k]) || !PONTES[i]) return;
      const q = posPonte(PONTES[i]);
      pecas.push(`<img class="lote pronto ponte" data-k="${k}" src="${img('decor/ponte')}" alt="${c[0]}" style="left:${q.l}%;top:${q.t}%;width:${q.w}%;z-index:${Math.round(PONTES[i][1])}" draggable="false">`);
    });
    let e = 0;
    I.cons.forEach((c, k) => {
      if (c[3] !== 'enfeite') return;
      const p = ENFEITES[i][e++]; if (!p || !(built && built[k])) return;
      const q = posEnfeite(p, c[1]);
      pecas.push(`<img class="lote pronto enfeite" data-k="${k}" src="${img(caminho(c[1]))}" alt="${c[0]}" style="left:${q.l}%;top:${q.t}%;width:${q.w}%;z-index:${Math.round(p[1])}" draggable="false">`);
    });
    return `<div class="ilhaImg${comCeu ? ' ceu' : ''}" style="${h ? `height:${h}px;` : ''}"><img class="base" src="${img('ilhas/ilha-' + (i + 1))}" alt="${I.nome}" draggable="false">${pecas.join('')}</div>`;
  }
  const predio = (c, w) => `<img class="miniImg" src="${img(caminho(c))}" alt="" style="width:${px(w || 44)};height:${px(w || 44)}" draggable="false">`;

  root.RRArte = Object.assign({}, A, { URL_IC: URL, makeSprites, TROLL, HEROI, IC, ilha, predio, IMG: img, LOTES, posLote, ENFEITES, posEnfeite, maxGente, PONTES, posPonte, posObra, OBRA_RAZAO });
})(window);
