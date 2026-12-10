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
  /* ===== objetos assentados no chão =====
     Todas as imagens de img/base/ (prédios, enfeites e etapas de obra) foram tratadas: sem o bloco de terra por baixo
     e com o losango do chão sempre no mesmo lugar da tela 384x640 (centro em 192,530; largura = 90% da tela).
     Assim, qualquer objeto é colocado dizendo só ONDE fica o centro do chão (p, em % da ilha) e a LARGURA do chão (w). */
  const BASE_CX = .5, BASE_CY = 530 / 384, BASE_DW = .9, BASE_RAZAO = 640 / 384;
  const BASE_TOPO = {"predios/6-ponte": 0.547, "decor/arvore": 0.359, "decor/bancos": 0.506, "decor/canteiro": 0.509, "decor/coreto": 0.459, "decor/estatua": 0.441, "decor/fonte": 0.495, "decor/horta": 0.503, "decor/horta2": 0.53, "decor/pomar": 0.478, "decor/pomar2": 0.52, "decor/secretaria": 0.531, "decor/tomate": 0.494, "decor/tomate2": 0.519, "obra/obra-1": 0.566, "obra/obra-2": 0.531, "obra/obra-3": 0.544, "obra/obra-4": 0.541, "obra/obra-5": 0.525, "obra/obra-6": 0.486, "obra/obra-7": 0.495, "obra/obra-8": 0.453, "predios/1-biblioteca": 0.392, "predios/1-mural": 0.492, "predios/1-patio": 0.534, "predios/2-centro-comunitario": 0.456, "predios/2-ponto-onibus": 0.545, "predios/2-praca": 0.531, "predios/3-arquibancada": 0.434, "predios/3-quadra": 0.509, "predios/3-vestiario": 0.444, "predios/4-central-ajuda": 0.4, "predios/4-praca-wifi": 0.547, "predios/4-torre-sinal": 0.167, "predios/5-arena-gamer": 0.548, "predios/5-laboratorio": 0.48, "predios/5-torre-privacidade": 0.017, "predios/6-jardim": 0.502, "predios/6-sala-escuta": 0.436, "predios/7-casa-familia": 0.495, "predios/7-coordenacao": 0.484, "predios/7-farol": 0.205, "predios/8-anfiteatro": 0.528, "predios/8-arvore-paz": 0.145, "predios/8-castelo": 0.364, "predios/construcao": 0.523};
  const W_LOTE = 12.5; // largura do chão de um prédio/obra (cabe no terreno cercado do desenho)
  const ESCALA = { 'predios/5-torre-privacidade': .72, 'predios/4-torre-sinal': .8, 'predios/7-farol': .85, 'predios/8-arvore-paz': .85 };
  const posBase = (p, wChao) => { const w = wChao / BASE_DW; return { l: p[0] - BASE_CX * w, t: p[1] - BASE_CY * w * AR, w }; };
  const DY_LOTE = 2; // o centro do terreno fica um pouco abaixo do ponto marcado em LOTES
  const posObra = (p, w) => posBase([p[0], p[1] + DY_LOTE], w || W_LOTE);
  const OBRA_RAZAO = BASE_RAZAO;
  /* ilha com os prédios: construídos aparecem prontos; os outros mostram a obra */
  /* lugares de grama livre para os enfeites (estátua, fonte...) em cada ilha, em % da imagem */
  const ENFEITES = [ // centro do chão de cada enfeite (na ordem das tarefas de enfeite da ilha), em gramado livre
    [[38.5,60.0], [51.0,54.5], [33.0,52.0], [68.0,41.5], [58.5,49.0], [44.0,59.0]],
    [[30.0,58.0], [73.0,35.5], [24.5,33.5], [67.5,63.0], [46.5,67.0], [43.5,53.0]],
    [[50.5,35.0], [65.5,66.5], [36.0,42.5], [43.5,41.5], [42.5,20.0], [41.5,57.5]],
    [[73.0,67.5], [43.5,25.5], [57.0,67.0], [66.5,49.0], [66.5,62.0], [46.0,40.0]],
    [[49.0,65.0], [30.0,29.5], [55.0,44.5], [56.5,59.0], [29.5,61.5], [22.0,52.5]],
    [[56.0,41.5], [28.5,61.0], [49.0,57.5], [46.5,46.5], [57.5,57.0], [79.0,47.0]],
    [[71,41], [50,56], [46.0,63.5], [38.4,32.9], [51.5,28.5], [48.5,54.0], [53.5,66.5]],
    [[45.5,60.5], [77.0,60.5], [39.0,60.5], [26.5,37.5], [54.5,31.5], [35.5,24.0], [32.0,51.5]]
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
  const W_CHAO = { 'decor/arvore': 7, 'decor/bancos': 6, 'decor/canteiro': 6, 'decor/coreto': 6.5, 'decor/estatua': 5.5, 'decor/fonte': 6.5, 'decor/horta': 7.5, 'decor/horta2': 7.5, 'decor/pomar': 7.5, 'decor/pomar2': 7.5, 'decor/tomate': 4.5, 'decor/tomate2': 4.5, 'decor/secretaria': 8.5 }; // largura do chão de cada enfeite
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
      const ok = built && built[k], arq = ok ? caminho(I.cons[k][1]) : 'predios/construcao', q = posObra(p, W_LOTE * (ESCALA[arq] || 1));
      pecas.push(`<img class="lote ${ok ? 'pronto' : 'obra'}" data-k="${k}" data-topo="${BASE_TOPO[arq] || 0}" src="${img('base/' + arq)}" alt="${I.cons[k][0]}${ok ? '' : ' (em obra)'}" style="left:${q.l}%;top:${q.t}%;width:${q.w}%;z-index:${Math.round(p[1])}" draggable="false">`);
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
      const q = posBase(p, W_CHAO[c[1]] || 7);
      pecas.push(`<img class="lote pronto enfeite" data-k="${k}" data-topo="${BASE_TOPO[c[1]] || 0}" src="${img('base/' + c[1])}" alt="${c[0]}" style="left:${q.l}%;top:${q.t}%;width:${q.w}%;z-index:${Math.round(p[1])}" draggable="false">`);
    });
    return `<div class="ilhaImg${comCeu ? ' ceu' : ''}" style="${h ? `height:${h}px;` : ''}"><img class="base" src="${img('ilhas/ilha-' + (i + 1))}" alt="${I.nome}" draggable="false">${pecas.join('')}</div>`;
  }
  const predio = (c, w) => `<img class="miniImg" src="${img(caminho(c))}" alt="" style="width:${px(w || 44)};height:${px(w || 44)}" draggable="false">`;

  root.RRArte = Object.assign({}, A, { URL_IC: URL, makeSprites, TROLL, HEROI, IC, ilha, predio, IMG: img, LOTES, posLote, ENFEITES, posEnfeite, maxGente, PONTES, posPonte, posObra, OBRA_RAZAO, posBase, W_CHAO, W_LOTE, ESCALA, BASE_TOPO });
})(window);
