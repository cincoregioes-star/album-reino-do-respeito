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
    [[36, 45], [52, 35], [64, 52]],
    [[41, 37], [58, 32], [61, 61]],
    [[60, 40], [68, 54], [52, 62]],
    [[57, 30], [41, 47], [57, 60]],
    [[40, 37], [54, 31], [63, 45]],
    [[37, 34], [55, 29], [66, 44]],
    [[43, 34], [58, 30], [59, 46]],
    [[41, 38], [66, 44], [52, 57]]
  ];
  /* ilha com os prédios: construídos aparecem prontos; os outros mostram a obra */
  /* lugares de grama livre para os enfeites (estátua, fonte...) em cada ilha, em % da imagem */
  const ENFEITES = [
    [[41, 60], [62, 70], [74, 46]], [[48, 66], [74, 48], [33, 30]], [[49, 34], [64, 67], [40, 70]], [[72, 46], [36, 30], [66, 72]],
    [[61, 68], [47, 58], [73, 40]], [[54, 40], [78, 50], [30, 42]], [[71, 41], [50, 56], [70, 60]], [[75, 53], [57, 72], [28, 45], [36, 64]]
  ];
  const caminho = c => c === 'ponte' ? 'decor/ponte' : c.startsWith('decor/') ? c : 'predios/' + c;
  function ilha(i, I, built, h, comCeu) {
    const pecas = [];
    LOTES[i].forEach((p, k) => {
      const ok = built && built[k];
      const w = ok ? 18.5 : 17;
      pecas.push(`<img class="lote ${ok ? 'pronto' : 'obra'}" src="${img(caminho(ok ? I.cons[k][1] : 'construcao'))}" alt="${I.cons[k][0]}${ok ? '' : ' (em obra)'}" style="left:${p[0] - w / 2}%;top:${p[1] - w * 1.793 * .5}%;width:${w}%;z-index:${Math.round(p[1])}" draggable="false">`);
    });
    let e = 0;
    I.cons.forEach((c, k) => {
      if (c[3] !== 'enfeite') return;
      const p = ENFEITES[i][e++]; if (!p || !(built && built[k])) return;
      const w = 12;
      pecas.push(`<img class="lote pronto enfeite" src="${img(caminho(c[1]))}" alt="${c[0]}" style="left:${p[0] - w / 2}%;top:${p[1] - w * 1.793 * .78}%;width:${w}%;z-index:${Math.round(p[1])}" draggable="false">`);
    });
    return `<div class="ilhaImg${comCeu ? ' ceu' : ''}" style="${h ? `height:${h}px;` : ''}"><img class="base" src="${img('ilhas/ilha-' + (i + 1))}" alt="${I.nome}" draggable="false">${pecas.join('')}</div>`;
  }
  const predio = (c, w) => `<img class="miniImg" src="${img(caminho(c))}" alt="" style="width:${px(w || 44)};height:${px(w || 44)}" draggable="false">`;

  root.RRArte = Object.assign({}, A, { URL_IC: URL, makeSprites, TROLL, HEROI, IC, ilha, predio, IMG: img });
})(window);
