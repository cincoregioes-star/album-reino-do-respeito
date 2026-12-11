/* Reino do Respeito — motor do jogo de combinar peças (sem tela: roda no navegador e na simulação) */
(function (root) {
  const ROWS = 8, COLS = 8;
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const NOOP = new Proxy({}, { get: () => () => undefined });

  function makeGame(L, H, rng) {
    H = H || NOOP;
    rng = rng || Math.random;
    const G = { L, moves: L.moves, movesUsed: 0, goals: [], cells: [], busy: false, state: 'play', troll: null, torres: [], fogos: [], aguaResta: 0, pontos: 0, pid: 1, combo: 0, ncol: L.cores, ROWS, COLS };
    const cells = G.cells;
    for (let r = 0; r < ROWS; r++) {
      const row = [];
      for (let c = 0; c < COLS; c++) {
        const on = !L.mask || L.mask[r][c] !== '0';
        const o = L.obs ? L.obs[r][c] : '.';
        const cell = { r, c, on, block: null, lock: 0, p: null };
        if (on) {
          if (o === 'c') cell.block = { t: 'caixa', hp: 1, max: 1 };
          else if (o === 'C') cell.block = { t: 'caixa', hp: 2, max: 2 };
          else if (o === 'p') cell.block = { t: 'celular', hp: 2, max: 2 };
          else if (o === 'k') cell.lock = 1;
          else if (o === 'g') cell.block = { t: 'gelo', hp: 3, max: 3 };
        }
        row.push(cell);
      }
      cells.push(row);
    }
    const ALL = cells.flat();
    const at = (r, c) => (r >= 0 && r < ROWS && c >= 0 && c < COLS) ? cells[r][c] : null;
    if (L.obs) for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) if (L.obs[r][c] === 'G') {
      const cs = [cells[r][c], cells[r][c + 1], cells[r + 1][c], cells[r + 1][c + 1]];
      const b = { t: 'gigante', hp: 4, max: 4, cells: cs }; for (const y of cs) { y.block = b; y.lock = 0; }
    }
    G.hitTick = 0;
    G.at = at;
    const topRow = [];
    for (let c = 0; c < COLS; c++) { let r = 0; while (r < ROWS && !cells[r][c].on) r++; topRow.push(r); }

    for (const g of L.goals) {
      const o = { t: g.t, c: g.c, n: 0, left: 0 };
      if (g.t === 'cor') o.n = g.n;
      else if (g.t === 'caixa') o.n = ALL.filter(x => x.block && x.block.t === 'caixa').length;
      else if (g.t === 'celular') o.n = ALL.filter(x => x.block && x.block.t === 'celular').length;
      else if (g.t === 'corrente') o.n = ALL.filter(x => x.lock).length;
      else if (g.t === 'gelo') o.n = ALL.filter(x => x.block && x.block.t === 'gelo').length;
      else if (g.t === 'gigante') o.n = 7 * new Set(ALL.filter(x => x.block && x.block.t === 'gigante').map(x => x.block)).size;
      else if (g.t === 'carta') { o.n = L.cartas || 6; G.cartasResta = o.n; }
      else if (g.t === 'viral') o.n = (L.viral ? L.viral.cols : []).length;
      else if (g.t === 'fogo') { G.fogos = (L.agua ? L.agua.fogos : []).map(c => ({ c, aceso: true })); o.n = G.fogos.length; G.aguaResta = o.n + 2; }
      else if (g.t === 'torre') { G.torres = (L.torres || []).map((t, i) => ({ id: i, c0: t.c0, c1: t.c1, fila: t.fila || 0, tipo: t.tipo || 'torre', quem: t.quem || null, hp: t.hp, max: t.hp })); o.n = G.torres.length; }
      else if (g.t === 'troll') { o.n = L.troll.hp; G.troll = { hp: L.troll.hp, max: L.troll.hp, cada: L.troll.cada, qtd: L.troll.qtd, fraco: L.troll.fraco }; }
      o.left = o.n;
      G.goals.push(o);
    }
    const ponto = n => { G.pontos += n; };
    G.ponto = ponto;
    function goal(t, c, amt, cell) {
      for (const o of G.goals) if (o.t === t && (t !== 'cor' || o.c === c) && o.left > 0) { o.left = Math.max(0, o.left - (amt || 1)); H.goal(o, cell); }
    }
    /* Torres da Fofoca: cada peça que sai de uma coluna lança um foguete para cima,
       na torre que estiver sobre aquela coluna (a da frente primeiro) */
    function torreDmg(cell) {
      if (!G.torres.length || !cell) return;
      let alvo = null;
      for (const t of G.torres) if (t.hp > 0 && cell.c >= t.c0 && cell.c <= t.c1 && (!alvo || t.fila < alvo.fila)) alvo = t;
      if (!alvo) return;
      alvo.hp--;
      H.torre && H.torre(alvo, cell);
      if (alvo.hp <= 0) { goal('torre', null, 1, null); ponto(300); }
    }
    G.torreDmg = torreDmg;
    function trollDmg(n, cell) {
      if (!G.troll || G.troll.hp <= 0) return;
      G.troll.hp = Math.max(0, G.troll.hp - n);
      goal('troll', null, n, cell);
      H.troll(n, cell);
    }
    const newPiece = (col, sp, r, c, y) => ({ id: G.pid++, col, sp: sp || null, x: c, y: y === undefined ? r : y, s: 1 });
    const rc = () => Math.floor(rng() * G.ncol);
    const swappable = x => !!(x && x.on && !x.block && !x.lock && x.p && !x.p.item);
    G.swappable = swappable;
    function colorAt(r, c) { const x = at(r, c); if (!x || !x.on || x.block || !x.p || x.p.sp) return -1; return x.p.col; }

    function fillInit() {
      for (const x of ALL) {
        if (!x.on || x.block) continue;
        let col, t = 0;
        do { col = rc(); t++; } while (t < 60 && (
          (colorAt(x.r, x.c - 1) === col && colorAt(x.r, x.c - 2) === col) ||
          (colorAt(x.r - 1, x.c) === col && colorAt(x.r - 2, x.c) === col) ||
          (colorAt(x.r - 1, x.c) === col && colorAt(x.r, x.c - 1) === col && colorAt(x.r - 1, x.c - 1) === col)));
        x.p = newPiece(col, null, x.r, x.c);
      }
    }

    function findGroups() {
      const items = [];
      for (let r = 0; r < ROWS; r++) {
        let c = 0;
        while (c < COLS) {
          const col = colorAt(r, c);
          if (col < 0) { c++; continue; }
          let e = c + 1; while (e < COLS && colorAt(r, e) === col) e++;
          if (e - c >= 3) items.push({ d: 'h', cells: Array.from({ length: e - c }, (_, i) => cells[r][c + i]), col });
          c = e;
        }
      }
      for (let c = 0; c < COLS; c++) {
        let r = 0;
        while (r < ROWS) {
          const col = colorAt(r, c);
          if (col < 0) { r++; continue; }
          let e = r + 1; while (e < ROWS && colorAt(e, c) === col) e++;
          if (e - r >= 3) items.push({ d: 'v', cells: Array.from({ length: e - r }, (_, i) => cells[r + i][c]), col });
          r = e;
        }
      }
      for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) {
        const col = colorAt(r, c);
        if (col >= 0 && colorAt(r, c + 1) === col && colorAt(r + 1, c) === col && colorAt(r + 1, c + 1) === col)
          items.push({ d: 's', cells: [cells[r][c], cells[r][c + 1], cells[r + 1][c], cells[r + 1][c + 1]], col });
      }
      if (!items.length) return [];
      const parent = items.map((_, i) => i);
      const f = i => parent[i] === i ? i : (parent[i] = f(parent[i]));
      const owner = new Map();
      items.forEach((it, i) => it.cells.forEach(x => { if (owner.has(x)) parent[f(i)] = f(owner.get(x)); else owner.set(x, i); }));
      const gm = new Map();
      items.forEach((it, i) => { const k = f(i); if (!gm.has(k)) gm.set(k, []); gm.get(k).push(it); });
      return [...gm.values()].map(its => {
        const set = new Set(); its.forEach(it => it.cells.forEach(x => set.add(x)));
        const rs = its.filter(i => i.d !== 's');
        const maxRun = Math.max(0, ...rs.map(i => i.cells.length));
        const hasH = rs.some(i => i.d === 'h'), hasV = rs.some(i => i.d === 'v');
        let sp = null;
        if (maxRun >= 5) sp = 'ball';
        else if (hasH && hasV) sp = 'tnt';
        else if (maxRun === 4) sp = rs.find(i => i.cells.length === 4).d === 'h' ? 'rv' : 'rh'; // como no Royal Kingdom: 4 na horizontal = foguete vertical; 4 na vertical = foguete horizontal
        else if (its.some(i => i.d === 's')) sp = 'spin';
        return { cells: [...set], col: its[0].col, sp };
      });
    }
    G.findGroups = findGroups;

    function vizinhoLivre(y) {
      const vs = D4.map(([dr, dc]) => at(y.r + dr, y.c + dc)).filter(z => z && z.on && !z.block && !z.lock && !(z.p && (z.p.item || z.p.sp)));
      return vs.length ? vs[Math.floor(rng() * vs.length)] : null;
    }
    function virarTroll(y, t) { // põe um troll menor numa casa (a peça que estava ali some)
      if (y.p) { const p = y.p; y.p = null; p.dead = true; H.pop(p, y, true); }
      y.block = { t, hp: t === 'trollM' ? 2 : 1, max: t === 'trollM' ? 2 : 1 }; y.lock = 0; H.blockHit(y);
    }
    function golpeTroll(y) {
      const b = y.block;
      if (b.t === 'gigante') {
        if (b.tk === G.hitTick) return; b.tk = G.hitTick;
        b.hp--; H.blockHit(y); H.sound('troll-dano');
        if (b.hp > 0) return;
        for (const z of b.cells) z.block = null;
        ponto(300); goal('gigante', null, 1, b.cells[0]); H.sound('monstro-derrotado');
        virarTroll(b.cells[0], 'trollM'); virarTroll(b.cells[3], 'trollM');
        return;
      }
      b.hp--; H.blockHit(y); H.sound('troll-dano');
      if (b.hp > 0) return;
      y.block = null; ponto(150); goal('gigante', null, 1, y); H.sound('monstro-derrotado');
      if (b.t === 'trollM') { H.sound('troll-risada'); virarTroll(y, 'trollP'); const v = vizinhoLivre(y); if (v) virarTroll(v, 'trollP'); else goal('gigante', null, 1, y); }
    }
    function damageBlock(y) {
      if (!y.block || y.block.t === 'fogo') return;
      if (y.block.t === 'gigante' || y.block.t === 'trollM' || y.block.t === 'trollP') { golpeTroll(y); return; }
      y.block.hp--;
      H.blockHit(y);
      if (y.block.t === 'gelo' && y.block.hp > 0) H.sound('gelo-rachando');
      if (y.block.hp <= 0) {
        const b = y.block; y.block = null; ponto(40);
        H.sound(b.t === 'celular' ? 'celular' : b.t === 'gelo' ? 'gelo-quebrando' : 'caixa');
        if (b.t === 'viral') G.viralQuebrou = true;
        if (!b.troll) goal(b.t, null, 1, y);
        trollDmg(2, y);
      }
    }
    function unlock(x) { x.lock = 0; goal('corrente', null, 1, x); H.unlock(x); H.sound('corrente'); }

    const queue = [];
    function hit(x) {
      if (!x || !x.on) return;
      if (x.block) { damageBlock(x); return; }
      if (x.lock) { unlock(x); return; }
      const p = x.p; if (!p || p.item) return;
      if (p.sp) { if (!p.q) { p.q = 1; queue.push(x); } return; }
      x.p = null; p.dead = true; ponto(10);
      goal('cor', p.col, 1, x);
      trollDmg(G.troll && p.col === G.troll.fraco ? 2 : 1, x);
      torreDmg(x); H.pop(p, x);
    }
    function area(r, c, R) { for (let dr = -R; dr <= R; dr++) for (let dc = -R; dc <= R; dc++) hit(at(r + dr, c + dc)); }
    function common() {
      const cnt = new Array(6).fill(0);
      for (const x of ALL) if (x.on && !x.block && x.p && !x.p.sp && x.p.col >= 0) cnt[x.p.col]++;
      let b = 0; for (let i = 1; i < 6; i++) if (cnt[i] > cnt[b]) b = i;
      return b;
    }
    const taken = new Set();
    function pickTarget() {
      const open = g => g.left > 0;
      let cand = [];
      const want = t => G.goals.some(g => g.t === t && open(g));
      if (want('caixa')) cand = cand.concat(ALL.filter(x => x.block && x.block.t === 'caixa' && !x.block.troll));
      if (want('celular')) cand = cand.concat(ALL.filter(x => x.block && x.block.t === 'celular'));
      if (want('gelo')) cand = cand.concat(ALL.filter(x => x.block && x.block.t === 'gelo'));
      if (want('corrente')) cand = cand.concat(ALL.filter(x => x.lock));
      if (G.troll && G.troll.hp > 0) cand = cand.concat(ALL.filter(x => x.block && x.block.troll));
      if (!cand.length) for (const g of G.goals) if (g.t === 'cor' && open(g)) cand = cand.concat(ALL.filter(x => x.on && !x.block && x.p && !x.p.sp && x.p.col === g.c));
      if (!cand.length) cand = ALL.filter(x => x.on && !x.block && x.p && !x.p.sp && !x.p.item);
      const free = cand.filter(x => !taken.has(x));
      const pool = free.length ? free : cand;
      if (!pool.length) return null;
      const t = pool[Math.floor(rng() * pool.length)];
      taken.add(t);
      return t;
    }

    /* foguete como no Royal Kingdom: sai do ponto de origem para os dois lados e atinge as casas uma a uma, na ordem em que passa */
    async function linha(d, r, c) {
      hit(at(r, c));
      const N = d === 'h' ? COLS : ROWS;
      for (let k = 1; k < N; k++) {
        let algum = false;
        for (const s of [-k, k]) { const y = d === 'h' ? at(r, c + s) : at(r + s, c); if (y) { hit(y); algum = true; } }
        if (!algum) break;
        await H.wait(28);
      }
    }
    async function fire(sp, x, opt) {
      G.hitTick++;
      opt = opt || {};
      const r = x.r, c = x.c;
      trollDmg(3, x);
      if (sp === 'rh' || sp === 'rv') {
        H.sound('foguete'); H.beam(sp === 'rh' ? 'h' : 'v', r, c);
        await linha(sp === 'rh' ? 'h' : 'v', r, c);
        await H.wait(60);
      } else if (sp === 'tnt') {
        const R = opt.raio || 2; H.sound('bomba'); H.boom(r, c, R); area(r, c, R); await H.wait(220);
      } else if (sp === 'spin') {
        H.sound('helice');
        for (const [dr, dc] of D4) hit(at(r + dr, c + dc));
        const t = pickTarget();
        if (t) { await H.fly(x, t, opt.carry || 'spin'); if (opt.carry) await fire(opt.carry, t, {}); else hit(t); }
      } else if (sp === 'ball') {
        const col = opt.col >= 0 ? opt.col : common();
        H.sound('bola');
        const ts = ALL.filter(y => y.on && !y.block && y.p && !y.p.sp && y.p.col === col);
        H.zap(x, ts); await H.wait(260);
        ts.forEach(hit);
      }
    }
    async function runQueue() {
      while (queue.length) {
        const x = queue.shift(); const p = x.p;
        if (!p || !p.sp) continue;
        x.p = null; p.dead = true; torreDmg(x); H.pop(p, x, true);
        await fire(p.sp, x, {});
      }
      taken.clear();
    }

    async function combo(a, b) {
      const pa = a.p, pb = b.p, t1 = pa.sp, t2 = pb.sp;
      a.p = null; b.p = null; pa.dead = pb.dead = true; torreDmg(a); torreDmg(b); H.pop(pa, a, true); H.pop(pb, b, true);
      const isR = t => t === 'rh' || t === 'rv';
      const has = t => t1 === t || t2 === t;
      const x = b;
      trollDmg(6, x);
      H.float('Combinação!', x);
      if (t1 === 'ball' && t2 === 'ball') {
        H.sound('bomba'); H.boom(x.r, x.c, 8); await H.wait(200); ALL.forEach(hit); await H.wait(250);
      } else if (has('ball')) {
        const other = t1 === 'ball' ? t2 : t1, col = common();
        const ts = ALL.filter(y => y.on && !y.block && !y.lock && y.p && !y.p.sp && y.p.col === col);
        H.sound('bola'); H.zap(x, ts); await H.wait(320);
        for (const y of ts) { y.p.sp = isR(other) ? (rng() < .5 ? 'rh' : 'rv') : other; y.p.col = -1; H.spawn(y.p); }
        await H.wait(300);
        for (const y of ts) if (y.p && y.p.sp && !y.p.q) { y.p.q = 1; queue.push(y); }
      } else if (t1 === 'tnt' && t2 === 'tnt') {
        H.sound('bomba'); H.boom(x.r, x.c, 4); area(x.r, x.c, 4); await H.wait(260);
      } else if (has('tnt') && (isR(t1) || isR(t2))) {
        H.sound('bomba');
        const ls = [];
        for (let d = -1; d <= 1; d++) {
          H.beam('h', x.r + d, x.c); H.beam('v', x.r, x.c + d);
          ls.push(linha('h', x.r + d, x.c), linha('v', x.r, x.c + d));
        }
        await Promise.all(ls); await H.wait(120);
      } else if (isR(t1) && isR(t2)) {
        H.sound('foguete'); H.beam('h', x.r, x.c); H.beam('v', x.r, x.c);
        await Promise.all([linha('h', x.r, x.c), linha('v', x.r, x.c)]); await H.wait(80);
      } else if (t1 === 'spin' && t2 === 'spin') {
        H.sound('helice');
        for (const [dr, dc] of D4) hit(at(x.r + dr, x.c + dc));
        const ts = [pickTarget(), pickTarget(), pickTarget()].filter(Boolean);
        await Promise.all(ts.map(t => H.fly(x, t, 'spin')));
        ts.forEach(hit);
      } else {
        const other = t1 === 'spin' ? t2 : t1;
        H.sound('helice');
        for (const [dr, dc] of D4) hit(at(x.r + dr, x.c + dc)); // como no Royal Kingdom: ao decolar, o cata-vento também limpa as casas vizinhas
        const t = pickTarget();
        if (t) { await H.fly(x, t, other); await fire(other, t, {}); }
      }
      await runQueue();
    }

    /* fogo da raiva: ocupa a última casa da coluna. A gota d'água cai na mesma coluna;
       quando chega logo acima do fogo, apaga o fogo e a casa fica livre. */
    const fundo = []; for (let c = 0; c < COLS; c++) { let r = ROWS - 1; while (r >= 0 && !cells[r][c].on) r--; fundo.push(r); }
    G.fundo = fundo;
    for (const f of G.fogos) { f.r = fundo[f.c]; const y = at(f.r, f.c); if (y) { y.block = { t: 'fogo', hp: 1, max: 1 }; y.lock = 0; } }
    /* celulares que se multiplicam: começam no fundo das colunas; se uma jogada passar sem quebrar nenhum, um deles se copia para uma casa vizinha */
    if (L.viral) for (const c of L.viral.cols) { const y = at(fundo[c], c); if (y) { y.block = { t: 'viral', hp: 1, max: 1 }; y.lock = 0; } }
    async function espalharViral() {
      if (!G.goals.some(o => o.t === 'viral')) return;
      const quebrou = G.viralQuebrou; G.viralQuebrou = false;
      const virais = ALL.filter(x => x.on && x.block && x.block.t === 'viral');
      if (quebrou) { G.viralParado = 0; return; }
      G.viralParado = (G.viralParado || 0) + 1;
      // a cada 3 jogadas seguidas sem quebrar nenhum celular, um deles se copia (no máximo o dobro dos iniciais + 2)
      if (!virais.length || G.viralParado < 3 || virais.length >= (L.viral.cols.length * 2 + 2)) return;
      G.viralParado = 0;
      const opcoes = [];
      for (const v of virais) for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const y = at(v.r + dr, v.c + dc);
        if (y && y.on && !y.block && !y.lock && y.p && !y.p.sp && !y.p.item) opcoes.push(y);
      }
      if (!opcoes.length) return;
      const y = opcoes[Math.floor(rng() * opcoes.length)];
      const p = y.p; y.p = null; p.dead = true; H.pop(p, y, true);
      y.block = { t: 'viral', hp: 1, max: 1 };
      for (const o of G.goals) if (o.t === 'viral') { o.left++; H.goal(o, null); }
      H.blockHit(y); H.sound('celular'); H.viral && H.viral(y);
      await H.wait(450);
    }
    const gotasNoTab = () => ALL.filter(x => x.p && x.p.item === 'agua').length;
    function novaPeca(r, c, y) { return newPiece(rc(), null, r, c, y); }
    /* depois de cada jogada, cada fogo aceso sem gota na sua coluna ganha uma gota no alto da coluna (até 2 de cada vez) */
    function caminhoLivre(r, c, ate) { for (let rr = r + 1; rr < ate; rr++) { const y = at(rr, c); if (!y || !y.on || y.block || y.lock) return false; } return true; }
    function reporGotas(ini) {
      const acesos = G.fogos.filter(f => f.aceso);
      if (!acesos.length) return;
      const colAcesa = new Set(acesos.map(f => f.c));
      const comGota = new Set(ALL.filter(x => x.p && x.p.item === 'agua' && colAcesa.has(x.c)).map(x => x.c));
      let n = comGota.size;
      const livres = acesos.filter(f => !comGota.has(f.c));
      while (n < Math.min(2, acesos.length) && livres.length) {
        const f = livres.splice(Math.floor(rng() * livres.length), 1)[0];
        const cand = ALL.filter(x => x.c === f.c && x.on && !x.block && !x.lock && x.p && !x.p.item && !x.p.sp && x.r <= f.r - 3 && caminhoLivre(x.r, f.c, f.r)).sort((a, b) => Math.abs(a.r - 3) - Math.abs(b.r - 3));
        if (!cand.length) continue;
        const x = cand[0];
        x.p.item = 'agua'; x.p.col = -1; n++;
        if (!ini) { H.spawn(x.p); H.sound('agua-gota'); }
      }
    }
    /* cartas de amizade: descem e são recolhidas quando chegam ao fundo da coluna */
    function reporCartas(ini) {
      if (!G.cartasResta && G.cartasResta !== 0) return;
      let n = ALL.filter(x => x.p && x.p.item === 'carta').length;
      while (n < 3 && G.cartasResta > 0) {
        const cand = ALL.filter(x => x.on && !x.block && !x.lock && x.p && !x.p.item && !x.p.sp && x.r >= 1 && x.r <= 3 && x.c >= 1 && x.c <= COLS - 2 && x.r < fundo[x.c] - 2);
        if (!cand.length) break;
        const x = cand[Math.floor(rng() * cand.length)];
        x.p.item = 'carta'; x.p.col = -1; G.cartasResta--; n++;
        if (!ini) { H.spawn(x.p); H.sound('agua-gota'); }
      }
    }
    G.reporCartas = reporCartas;
    function coletarAgua() {
      let achou = false;
      for (const x of ALL) {
        if (!(x.p && x.p.item === 'carta')) continue;
        const b = at(x.r + 1, x.c);
        if (b && b.on && x.r < fundo[x.c] - 1) continue; // recolhida nas 2 últimas casas da coluna
        const p = x.p; x.p = null; p.dead = true; achou = true;
        goal('carta', null, 1, x); ponto(150); H.sound('estrela'); H.pop(p, x, true);
      }
      for (const f of G.fogos) {
        if (!f.aceso) continue;
        // a gota pinga no fogo quando está a até 2 casas acima dele
        let x = null;
        for (const r of [f.r - 1, f.r - 2]) { const y = at(r, f.c); if (y && y.on && y.p && y.p.item === 'agua' && caminhoLivre(r, f.c, f.r)) { x = y; break; } }
        if (!x) continue;
        const p = x.p; x.p = null; p.dead = true; achou = true;
        f.aceso = false; const y = at(f.r, f.c); if (y) y.block = null;
        goal('fogo', null, 1, y || x); ponto(150); H.sound('fogo-apagando'); H.agua && H.agua(p, x, f);
      }
      // gota que escorregou para uma coluna sem fogo e chegou ao fundo: some
      for (let c = 0; c < COLS; c++) { const x = at(fundo[c], c); if (x && x.p && x.p.item === 'agua') { const p = x.p; x.p = null; p.dead = true; achou = true; H.pop(p, x, true); } }
      return achou;
    }
    G.coletarAgua = coletarAgua;
    async function gravity() {
      await gravidade();
      for (let i = 0; i < 6 && coletarAgua(); i++) await gravidade();
    }
    async function gravidade() {
      const spawnN = new Array(COLS).fill(0);
      let any = true, guard = 0;
      while (any && guard++ < 120) {
        any = false;
        for (let r = ROWS - 1; r >= 0; r--) for (let c = 0; c < COLS; c++) {
          const x = cells[r][c];
          if (!x.on || x.block || x.p) continue;
          let rr = r - 1; while (rr >= 0 && !cells[rr][c].on) rr--;
          if (rr < 0) { spawnN[c]++; x.p = novaPeca(r, c, topRow[c] - spawnN[c]); any = true; continue; }
          const s = cells[rr][c];
          if (s.p && !s.block && !s.lock) { x.p = s.p; s.p = null; any = true; continue; }
          if (s.block || s.lock) {
            for (const dc of (rng() < .5 ? [-1, 1] : [1, -1])) {
              const d = at(r - 1, c + dc);
              if (!(d && d.on && d.p && !d.p.item && !d.block && !d.lock)) continue;
              const below = at(r, c + dc);
              if (below && below.on && !below.block && !below.p) continue;
              x.p = d.p; d.p = null; any = true; break;
            }
          }
        }
      }
      for (const x of ALL) if (x.on && !x.block && !x.p) { x.p = newPiece(rc(), null, x.r, x.c); x.p.s = 0; }
      await H.settle();
    }

    async function resolve(prefer) {
      while (true) {
        const groups = findGroups();
        if (!groups.length) break;
        G.combo++;
        H.sound(G.combo >= 3 ? 'combo-grande' : G.combo === 2 ? 'combo-medio' : 'combinar');
        if (G.combo >= 2) H.cascade(G.combo);
        const adj = new Set(), spawns = []; G.hitTick++;
        for (const g of groups) {
          if (g.sp) {
            const free = g.cells.filter(x => !x.lock);
            const pos = (prefer && free.find(x => prefer.includes(x))) || free[Math.floor(free.length / 2)];
            if (pos) spawns.push({ cell: pos, sp: g.sp });
          }
          for (const x of g.cells) {
            for (const [dr, dc] of D4) { const y = at(x.r + dr, x.c + dc); if (y && y.on && y.block) adj.add(y); }
            if (x.lock) { unlock(x); continue; }
            const p = x.p; if (!p) continue;
            x.p = null; p.dead = true; ponto(10 * Math.min(G.combo, 5));
            goal('cor', p.col, 1, x);
            trollDmg(G.troll && p.col === G.troll.fraco ? 2 : 1, x);
            torreDmg(x); H.pop(p, x);
          }
        }
        for (const y of adj) damageBlock(y);
        await H.wait(170);
        for (const s of spawns) if (!s.cell.p && !s.cell.block) { s.cell.p = newPiece(-1, s.sp, s.cell.r, s.cell.c); H.sound('especial'); H.spawn(s.cell.p); }
        await gravity();
        prefer = null;
      }
    }

    function useMove() { G.moves--; G.movesUsed++; G.combo = 0; H.moves(); }
    const done = () => G.goals.every(g => g.left <= 0);
    G.done = done;

    async function trollAttack() {
      const cand = ALL.filter(x => swappable(x) && !x.p.sp && !x.p.item);
      if (!cand.length) return;
      H.sound('troll-risada'); H.trollAttack();
      await H.wait(350);
      for (let i = 0; i < G.troll.qtd && cand.length; i++) {
        const x = cand.splice(Math.floor(rng() * cand.length), 1)[0];
        const p = x.p; x.p = null; p.dead = true; torreDmg(x); H.pop(p, x, true);
        x.block = { t: 'caixa', hp: 1, max: 1, troll: true };
        H.blockHit(x);
      }
      await H.wait(250);
    }

    function hint() {
      for (const x of ALL) if (swappable(x) && x.p.sp) return [x, x];
      for (const x of ALL) {
        if (!swappable(x)) continue;
        for (const [dr, dc] of [[0, 1], [1, 0]]) {
          const y = at(x.r + dr, x.c + dc);
          if (!swappable(y)) continue;
          [x.p, y.p] = [y.p, x.p];
          const ok = findGroups().length > 0;
          [x.p, y.p] = [y.p, x.p];
          if (ok) return [x, y];
        }
      }
      return null;
    }
    G.hint = hint;

    function shuffle() {
      const S = ALL.filter(x => swappable(x) && !x.p.sp && !x.p.item);
      const P = S.map(x => x.p);
      for (let t = 0; t < 300; t++) {
        for (let i = P.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; }
        if (t > 150) P.forEach(p => p.col = rc());
        S.forEach((x, i) => x.p = P[i]);
        if (!findGroups().length && hint()) return;
      }
    }

    async function endTurn(noMove) {
      G.combo = 0;
      if (done()) { G.state = 'won'; G.busy = false; H.end('won'); return; }
      if (!noMove && G.troll && G.troll.hp > 0 && G.movesUsed % G.troll.cada === 0 && G.moves > 0) await trollAttack();
      if (G.moves <= 0) { G.state = 'lost'; G.busy = false; H.end('lost'); return; }
      if (!noMove) await espalharViral();
      reporGotas(false); reporCartas(false);
      if (!hint()) { H.toast('Sem jogadas possíveis: embaralhando!'); H.sound('embaralhar'); await H.wait(500); shuffle(); await H.settle(); }
      G.busy = false; H.idle();
    }

    G.canAct = () => !G.busy && G.state === 'play';
    G.swap = async (a, b) => {
      if (!G.canAct() || !swappable(a) || !swappable(b)) return false;
      if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return false;
      G.busy = true; H.sound('troca');
      [a.p, b.p] = [b.p, a.p];
      await H.settle();
      if (a.p.sp || b.p.sp) {
        useMove();
        if (a.p.sp && b.p.sp) await combo(a, b);
        else {
          const sx = a.p.sp ? a : b, other = sx === a ? b : a, p = sx.p;
          sx.p = null; p.dead = true; torreDmg(sx); H.pop(p, sx, true);
          await fire(p.sp, sx, { col: p.sp === 'ball' ? other.p.col : -1 });
          await runQueue();
        }
        await gravity(); await resolve(null);
      } else {
        if (!findGroups().length) { [a.p, b.p] = [b.p, a.p]; H.sound('erro'); await H.settle(); G.busy = false; H.idle(); return false; }
        useMove(); await resolve([a, b]);
      }
      await endTurn(); return true;
    };
    G.tap = async x => {
      if (!G.canAct() || !swappable(x) || !x.p.sp) return false;
      G.busy = true; useMove();
      const p = x.p; x.p = null; p.dead = true; torreDmg(x); H.pop(p, x, true);
      await fire(p.sp, x, {}); await runQueue(); await gravity(); await resolve(null); await endTurn(); return true;
    };
    G.booster = async (kind, x) => {
      if (!G.canAct()) return false;
      G.busy = true; G.hitTick++;
      if (kind === 'aviao') {
        // avião de papel: solta 3 bombas, de preferência em cima dos obstáculos
        const alvos = [], obst = ALL.filter(y => y.on && (y.block && y.block.t !== 'fogo' || y.lock));
        const resto = ALL.filter(y => y.on && !obst.includes(y));
        for (let i = 0; i < 3; i++) { const lista = obst.length ? obst : resto; if (!lista.length) break; const y = lista.splice(Math.floor(rng() * lista.length), 1)[0]; alvos.push(y); }
        H.aviao && await H.aviao(alvos);
        for (const y of alvos) { G.hitTick++; H.sound('bomba'); H.boom(y.r, y.c, 1); area(y.r, y.c, 1); await H.wait(200); }
      }
      else if (kind === 'martelo') { H.sound('caixa'); H.boom(x.r, x.c, 0); hit(x); }
      else if (kind === 'ariete') { H.sound('foguete'); H.beam('h', x.r, x.c); for (let i = 0; i < COLS; i++) hit(cells[x.r][i]); }
      else if (kind === 'broca') { H.sound('foguete'); H.beam('v', x.r, x.c); for (let i = 0; i < ROWS; i++) hit(cells[i][x.c]); }
      else if (kind === 'varinha') {
        const ps = ALL.filter(y => swappable(y) && !y.p.sp && !y.p.item);
        for (let i = 0; i < 3 && ps.length; i++) { const y = ps.splice(Math.floor(rng() * ps.length), 1)[0]; y.p.sp = ['rh', 'rv', 'tnt', 'spin'][Math.floor(rng() * 4)]; y.p.col = -1; H.spawn(y.p); }
        H.sound('especial');
      }
      await H.wait(160); await runQueue(); await gravity(); await resolve(null); await endTurn(true); return true;
    };
    G.addSpecial = sp => {
      const ps = ALL.filter(y => swappable(y) && !y.p.sp && !y.p.item);
      if (!ps.length) return;
      const y = ps[Math.floor(rng() * ps.length)];
      y.p.sp = sp === 'rocket' ? (rng() < .5 ? 'rh' : 'rv') : sp; y.p.col = -1;
    };
    /* festa final: as jogadas que sobram viram foguetes que disparam (como no fim das fases do gênero) */
    G.finale = async n => {
      G.busy = true;
      for (let i = 0; i < n; i++) {
        const c = ALL.filter(y => swappable(y) && !y.p.sp && !y.p.item);
        if (!c.length) break;
        const y = c[Math.floor(rng() * c.length)];
        y.p.sp = rng() < .5 ? 'rh' : 'rv'; y.p.col = -1; H.spawn(y.p); H.sound('especial');
        G.moves--; H.moves();
        await H.wait(120);
      }
      for (let k = 0; k < 6; k++) {
        const sps = ALL.filter(y => swappable(y) && y.p.sp);
        if (!sps.length) break;
        for (const y of sps) if (!y.p.q) { y.p.q = 1; queue.push(y); }
        await runQueue(); await gravity(); await resolve(null);
      }
      G.busy = false;
    };
    G.extraMoves = n => { G.moves += n; G.state = 'play'; G.busy = false; H.moves(); H.idle(); };

    fillInit();
    if (findGroups().length || !hint()) shuffle();
    if (G.fogos.length) reporGotas(true);
    reporCartas(true);
    return G;
  }

  const api = { makeGame, ROWS, COLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RRCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
