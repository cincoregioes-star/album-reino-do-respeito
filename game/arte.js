/* Reino do Respeito — arte v2: peças em SVG com iluminação (volume e brilho), cenários, herói e Troll.
   Tudo desenhado aqui, sem imagens externas. */
(function (root) {
  const PECAS = [
    { nome: 'Respeito' }, { nome: 'Empatia' }, { nome: 'Amizade' }, { nome: 'Diálogo' }, { nome: 'Proteção' }, { nome: 'Paz' }
  ];
  const COR_PARTICULA = ['#ffd23f', '#ff3d6a', '#ff9a2f', '#3fa4ff', '#3fd05a', '#b06bff'];

  /* ---------- utilidades ---------- */
  const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join(''); };
  const P = pts => pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  const LUZ = [-.55, -.83];
  const FILTRO = (id, forte) => `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="${forte ? 2.4 : 1.8}" result="b"/>
    <feSpecularLighting in="b" surfaceScale="${forte ? 4 : 3}" specularConstant="1.05" specularExponent="22" lighting-color="#ffffff" result="s"><fePointLight x="22" y="4" z="75"/></feSpecularLighting>
    <feComposite in="s" in2="SourceAlpha" operator="in" result="si"/>
    <feComposite in="SourceGraphic" in2="si" operator="arithmetic" k1="0" k2="1" k3="${forte ? .75 : .55}" k4="0" result="lit"/>
    <feDropShadow in="lit" dx="0" dy="3.2" stdDeviation="1.8" flood-color="#160a00" flood-opacity=".45"/></filter>`;
  const svg100 = (body, forte = true, extraDefs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><defs>${FILTRO('f', forte)}${extraDefs}</defs><g filter="url(#f)">${body}</g></svg>`;
  const brilho = (x, y, s) => `<path d="M${x} ${y - s} Q${x + s * .18} ${y - s * .18} ${x + s} ${y} Q${x + s * .18} ${y + s * .18} ${x} ${y + s} Q${x - s * .18} ${y + s * .18} ${x - s} ${y} Q${x - s * .18} ${y - s * .18} ${x} ${y - s}Z" fill="#fff"/>`;

  /* gema facetada: contorno (pontos), mesa interna, sombreamento por direção da face */
  function gema(out, cx, cy, mesa, claro, escuro, traco) {
    const inn = out.map(([x, y]) => [cx + (x - cx) * mesa, cy + (y - cy) * mesa]);
    let s = `<polygon points="${P(out)}" fill="${escuro}" stroke="${traco}" stroke-width="4" stroke-linejoin="round"/>`;
    for (let i = 0; i < out.length; i++) {
      const j = (i + 1) % out.length;
      const mx = (out[i][0] + out[j][0]) / 2 - cx, my = (out[i][1] + out[j][1]) / 2 - cy, l = Math.hypot(mx, my) || 1;
      const d = (mx / l) * LUZ[0] + (my / l) * LUZ[1];
      s += `<polygon points="${P([out[i], out[j], inn[j], inn[i]])}" fill="${mix(escuro, claro, .5 + d * .55)}" stroke="${mix(escuro, claro, .75)}" stroke-width=".6" stroke-opacity=".6"/>`;
    }
    s += `<polygon points="${P(inn)}" fill="url(#mesa)"/>`;
    s += `<polygon points="${P(out)}" fill="none" stroke="${traco}" stroke-width="3.5" stroke-linejoin="round"/>`;
    const defs = `<radialGradient id="mesa" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="${mix(claro, '#ffffff', .55)}"/><stop offset=".55" stop-color="${claro}"/><stop offset="1" stop-color="${mix(claro, escuro, .45)}"/></radialGradient>`;
    return { s, defs };
  }

  /* ---------- peças ---------- */
  function estrela() {
    const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 21 : 46; pts.push([50 + Math.cos(a) * r, 54 + Math.sin(a) * r]); }
    const g = gema(pts, 50, 54, .42, '#fff06a', '#e07d00', '#8f4a00');
    return svg100(g.s + brilho(36, 36, 7), true, g.defs);
  }
  function coracao() {
    const pts = []; for (let i = 0; i < 22; i++) { const t = i / 22 * Math.PI * 2; const x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); pts.push([50 + x * 2.75, 50 - y * 2.75 + 2]); }
    const g = gema(pts, 50, 47, .5, '#ff8da3', '#b80a35', '#6e0420');
    return svg100(g.s + brilho(33, 33, 7), true, g.defs);
  }
  function escudo() {
    const pts = [[50, 6], [67, 10], [85, 17], [86, 33], [84, 49], [78, 63], [67, 77], [50, 93], [33, 77], [22, 63], [16, 49], [14, 33], [15, 17], [33, 10]];
    const g = gema(pts, 50, 47, .55, '#6fdc4e', '#0f7024', '#0a4a16');
    const emb = `<path d="M37 47 L46 57 L64 37" fill="none" stroke="#0a4a16" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" opacity=".35" transform="translate(0 2)"/><path d="M37 47 L46 57 L64 37" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
    return svg100(g.s + emb + brilho(32, 26, 6), true, g.defs);
  }
  function aneis() {
    const defs = `<linearGradient id="ou" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".35" stop-color="#ffb12e"/><stop offset=".7" stop-color="#e85d0c"/><stop offset="1" stop-color="#9a3300"/></linearGradient>
      <linearGradient id="ou2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".4" stop-color="#ff9a1f"/><stop offset="1" stop-color="#a83a00"/></linearGradient>`;
    const ring = (cx, g) => `<circle cx="${cx}" cy="52" r="22" fill="none" stroke="#6a2600" stroke-width="16"/><circle cx="${cx}" cy="52" r="22" fill="none" stroke="url(#${g})" stroke-width="11"/><circle cx="${cx}" cy="52" r="22" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.5" stroke-dasharray="18 120" stroke-dashoffset="-88"/>`;
    const cima = `<path d="M ${36 + 22 * Math.cos(-.9)} ${52 + 22 * Math.sin(-.9)} A22 22 0 0 1 ${36 + 22 * Math.cos(.35)} ${52 + 22 * Math.sin(.35)}" fill="none" stroke="#6a2600" stroke-width="16"/><path d="M ${36 + 22 * Math.cos(-.85)} ${52 + 22 * Math.sin(-.85)} A22 22 0 0 1 ${36 + 22 * Math.cos(.3)} ${52 + 22 * Math.sin(.3)}" fill="none" stroke="url(#ou)" stroke-width="11"/>`;
    return svg100(ring(36, 'ou') + ring(64, 'ou2') + cima + brilho(24, 34, 5), true, defs);
  }
  function balao() {
    const defs = `<linearGradient id="bl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a6ecff"/><stop offset=".45" stop-color="#2f97f2"/><stop offset="1" stop-color="#0f4cb0"/></linearGradient>`;
    const corpo = `<path d="M24 14 H76 Q92 14 92 30 V58 Q92 74 76 74 H44 L26 90 L30 74 H24 Q8 74 8 58 V30 Q8 14 24 14 Z" fill="url(#bl)" stroke="#0a3278" stroke-width="4" stroke-linejoin="round"/>
      <path d="M24 19 H76 Q86 19 87 30 Q60 26 13 34 Q13 19 24 19 Z" fill="#fff" opacity=".55"/>`;
    const pts = [30, 50, 70].map(x => `<circle cx="${x}" cy="46" r="7.5" fill="#0a3278" opacity=".35" transform="translate(0 2)"/><circle cx="${x}" cy="46" r="7" fill="#fff"/>`).join('');
    return svg100(corpo + pts, true, defs);
  }
  function flor() {
    const defs = `<radialGradient id="pt" cx=".5" cy=".25" r=".9"><stop offset="0" stop-color="#f6e3ff"/><stop offset=".45" stop-color="#b072ff"/><stop offset="1" stop-color="#5a17b8"/></radialGradient>
      <radialGradient id="mio" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff8b0"/><stop offset=".6" stop-color="#ffc21a"/><stop offset="1" stop-color="#c77700"/></radialGradient>`;
    let s = '';
    for (let i = 0; i < 5; i++) { const a = i * 72; s += `<ellipse cx="50" cy="28" rx="17" ry="22" fill="url(#pt)" stroke="#3d0d86" stroke-width="3.5" transform="rotate(${a} 50 52)"/>`; }
    s += `<circle cx="50" cy="52" r="14" fill="url(#mio)" stroke="#8a5200" stroke-width="3"/>`;
    s += [[46, 48], [54, 50], [49, 56]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#a35f00"/>`).join('');
    return svg100(s + brilho(34, 22, 5), true, defs);
  }
  function foguete(vert) {
    const defs = `<linearGradient id="rk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb0a3"/><stop offset=".4" stop-color="#ee2f22"/><stop offset="1" stop-color="#8f0c07"/></linearGradient>
      <linearGradient id="nz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a6"/><stop offset=".5" stop-color="#ffc21a"/><stop offset="1" stop-color="#c26f00"/></linearGradient>
      <radialGradient id="vd" cx=".35" cy=".3"><stop offset="0" stop-color="#e9fbff"/><stop offset=".5" stop-color="#5cc8ff"/><stop offset="1" stop-color="#1259b8"/></radialGradient>`;
    const asas = d => `<path d="M${50 + d * 24} 38 L${50 + d * 34} 22 L${50 + d * 38} 38 Z M${50 + d * 24} 62 L${50 + d * 34} 78 L${50 + d * 38} 62 Z" fill="url(#nz)" stroke="#5e2a00" stroke-width="3" stroke-linejoin="round"/>`;
    const s = asas(-1) + asas(1) +
      `<rect x="17" y="36" width="66" height="28" rx="13" fill="url(#rk)" stroke="#5e0805" stroke-width="3.5"/>
      <path d="M17 39 Q4 50 17 61 Z M83 39 Q96 50 83 61 Z" fill="url(#nz)" stroke="#5e2a00" stroke-width="3" stroke-linejoin="round"/>
      <rect x="44" y="36" width="12" height="28" fill="#fff" opacity=".9"/>
      <circle cx="50" cy="50" r="7.5" fill="url(#vd)" stroke="#0a2f66" stroke-width="2.5"/>
      <rect x="22" y="39" width="56" height="6" rx="3" fill="#fff" opacity=".45"/>`;
    return svg100(vert ? `<g transform="rotate(90 50 50)">${s}</g>` : s, true, defs);
  }
  function dinamite() {
    const defs = `<linearGradient id="dn" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff9a8a"/><stop offset=".45" stop-color="#e3231a"/><stop offset="1" stop-color="#7d0a05"/></linearGradient>
      <radialGradient id="fg" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#ffe14d"/><stop offset="1" stop-color="#ff7a00" stop-opacity="0"/></radialGradient>`;
    const pav = (x, y, h) => `<rect x="${x}" y="${y}" width="20" height="${h}" rx="7" fill="url(#dn)" stroke="#4a0603" stroke-width="3"/><ellipse cx="${x + 10}" cy="${y + 4}" rx="7" ry="3" fill="#ffd2c8" opacity=".7"/>`;
    const s = pav(18, 30, 58) + pav(62, 30, 58) + pav(40, 22, 66) +
      `<rect x="14" y="58" width="72" height="13" rx="4" fill="#ffcf4d" stroke="#6a3d00" stroke-width="3"/><text x="50" y="68.5" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="10" fill="#7a2a00">BUM!</text>
      <path d="M50 22 Q52 10 64 9" fill="none" stroke="#3a2a1a" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="66" cy="9" r="11" fill="url(#fg)"/>${brilho(66, 9, 6)}`;
    return svg100(s, true, defs);
  }
  function helice() {
    const cores = [['#ffb3b3', '#e5262e'], ['#fff3a0', '#f0a500'], ['#b3dcff', '#1f6fe0'], ['#b8f5b0', '#1f9a2e']];
    let defs = '', s = '';
    cores.forEach((c, i) => {
      defs += `<linearGradient id="h${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient>`;
      s += `<path d="M50 50 Q54 14 80 12 Q78 36 50 50 Z" fill="url(#h${i})" stroke="#1e1e3a" stroke-width="3" stroke-linejoin="round" transform="rotate(${i * 90 + 8} 50 50)"/>`;
    });
    s += `<circle cx="50" cy="50" r="11" fill="#fff" stroke="#1e1e3a" stroke-width="3"/><circle cx="50" cy="50" r="4.5" fill="#ff3d6a"/>`;
    return svg100(s, true, defs);
  }
  function bola() {
    const defs = `<radialGradient id="bo" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="#ffe97a"/><stop offset=".5" stop-color="#ff6fae"/><stop offset=".75" stop-color="#8a4dff"/><stop offset="1" stop-color="#2c1a8f"/></radialGradient>
      <radialGradient id="aur" cx=".5" cy=".5" r=".5"><stop offset=".6" stop-color="#fff6a0" stop-opacity=".9"/><stop offset="1" stop-color="#ff8af0" stop-opacity="0"/></radialGradient>`;
    const s = `<circle cx="50" cy="50" r="48" fill="url(#aur)"/><circle cx="50" cy="50" r="36" fill="url(#bo)" stroke="#2a0d61" stroke-width="3.5"/>
      <path d="M22 44 Q50 30 78 44" fill="none" stroke="#5ee0ff" stroke-width="4" opacity=".75"/><path d="M20 58 Q50 72 80 58" fill="none" stroke="#7dff8a" stroke-width="4" opacity=".7"/>
      <path d="M50 64 C30 52 38 38 50 46 C62 38 70 52 50 64 Z" fill="#fff" stroke="#c2187a" stroke-width="2"/>${brilho(36, 32, 7)}${brilho(70, 68, 4)}`;
    return svg100(s, true, defs);
  }
  function caixa(hp) {
    const defs = `<linearGradient id="md" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hp > 1 ? '#d8955a' : '#f6b36a'}"/><stop offset="1" stop-color="${hp > 1 ? '#8e4e1c' : '#c4702a'}"/></linearGradient>
      <linearGradient id="mt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9eef3"/><stop offset=".5" stop-color="#9aa6b2"/><stop offset="1" stop-color="#58636e"/></linearGradient>`;
    let s = `<rect x="5" y="5" width="90" height="90" rx="9" fill="url(#md)" stroke="#4e2508" stroke-width="4"/>
      <rect x="13" y="13" width="74" height="74" rx="4" fill="none" stroke="#7a3a10" stroke-width="3" opacity=".7"/>
      <path d="M13 37 H87 M13 63 H87" stroke="#7a3a10" stroke-width="3" opacity=".6"/>
      <path d="M16 84 L84 16" stroke="#7a3a10" stroke-width="9" opacity=".55" stroke-linecap="round"/><path d="M16 84 L84 16" stroke="${hp > 1 ? '#c98a52' : '#ffc684'}" stroke-width="5" stroke-linecap="round"/>
      <path d="M8 9 H92" stroke="#fff" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/>`;
    s += [[13, 13], [87, 13], [13, 87], [87, 87]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#3a2a1a"/><circle cx="${x - .8}" cy="${y - .8}" r="1.2" fill="#fff" opacity=".6"/>`).join('');
    s += `<g transform="translate(50 50)"><path d="M-14 -11 H14 Q19 -11 19 -6 V4 Q19 9 14 9 H-3 L-10 16 L-9 9 H-14 Q-19 9 -19 4 V-6 Q-19 -11 -14 -11 Z" fill="#5a2a08" opacity=".55"/><text x="0" y="3" text-anchor="middle" font-family="Arial Black,Arial" font-size="12" font-weight="900" fill="${hp > 1 ? '#c98a52' : '#ffcf8a'}">bla</text></g>`;
    if (hp > 1) s += `<path d="M5 22 H95 M5 78 H95" stroke="url(#mt)" stroke-width="9"/><path d="M5 22 H95 M5 78 H95" stroke="#2f3740" stroke-width="9" fill="none" stroke-opacity=".0"/>` + [20, 50, 80].map(x => `<circle cx="${x}" cy="22" r="2.4" fill="#2f3740"/><circle cx="${x}" cy="78" r="2.4" fill="#2f3740"/>`).join('');
    return svg100(s, false, defs);
  }
  function celular(hp) {
    const defs = `<linearGradient id="cp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b5f7a"/><stop offset=".5" stop-color="#26283a"/><stop offset="1" stop-color="#0c0d16"/></linearGradient>
      <linearGradient id="tl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a4fc0"/><stop offset="1" stop-color="#2a1250"/></linearGradient>`;
    let s = `<rect x="22" y="5" width="56" height="90" rx="11" fill="url(#cp)" stroke="#05060c" stroke-width="3.5"/>
      <rect x="27" y="13" width="46" height="70" rx="5" fill="url(#tl)"/>
      <rect x="44" y="8" width="12" height="2.5" rx="1.2" fill="#000"/>
      <path d="M31 22 H69 Q72 22 72 25 V45 Q72 48 69 48 H44 L36 56 L37 48 H31 Q28 48 28 45 V25 Q28 22 31 22 Z" fill="#ff2e55" stroke="#8a0020" stroke-width="2"/>
      <text x="50" y="40" text-anchor="middle" font-family="Arial Black,Arial" font-size="13" font-weight="900" fill="#fff">#@!</text>
      <circle cx="40" cy="68" r="8" fill="#ffcf3f" stroke="#8a5200" stroke-width="1.5"/><path d="M36 65 L39 66.5 M44 65 L41 66.5" stroke="#5a2a00" stroke-width="1.6"/><path d="M36.5 72 Q40 69 43.5 72" fill="none" stroke="#5a2a00" stroke-width="1.6"/>
      <rect x="52" y="64" width="17" height="3" rx="1.5" fill="#ff9db0"/><rect x="52" y="70" width="12" height="3" rx="1.5" fill="#ff9db0"/>
      <path d="M27 13 L50 13 L27 50 Z" fill="#fff" opacity=".12"/>`;
    if (hp < 2) s += `<path d="M30 18 L46 40 L40 52 L62 78 M46 40 L68 30 M40 52 L30 62" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>`;
    return svg100(s, true, defs);
  }
  function corrente() {
    const defs = `<linearGradient id="ac" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#aab5c0"/><stop offset="1" stop-color="#55606b"/></linearGradient>
      <linearGradient id="cd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a0"/><stop offset=".5" stop-color="#f5b400"/><stop offset="1" stop-color="#9a6400"/></linearGradient>`;
    let s = '';
    for (const rot of [45, -45]) {
      s += `<g transform="rotate(${rot} 50 50)">`;
      for (let i = -3; i <= 3; i++) { const v = i % 2 !== 0; s += `<ellipse cx="${50 + i * 15}" cy="50" rx="${v ? 9 : 10}" ry="${v ? 4 : 7}" fill="none" stroke="#2f3740" stroke-width="7"/><ellipse cx="${50 + i * 15}" cy="50" rx="${v ? 9 : 10}" ry="${v ? 4 : 7}" fill="none" stroke="url(#ac)" stroke-width="4"/>`; }
      s += `</g>`;
    }
    s += `<path d="M42 48 V40 A8 8 0 0 1 58 40 V48" fill="none" stroke="#5a3a00" stroke-width="6"/><path d="M42 48 V40 A8 8 0 0 1 58 40 V48" fill="none" stroke="url(#ac)" stroke-width="3"/>
      <rect x="36" y="46" width="28" height="22" rx="5" fill="url(#cd)" stroke="#6a4200" stroke-width="2.5"/><circle cx="50" cy="55" r="3.2" fill="#5a3a00"/><rect x="48.8" y="56" width="2.4" height="7" fill="#5a3a00"/>`;
    return svg100(s, true, defs);
  }

  const SVGS = {
    p0: estrela(), p1: coracao(), p2: aneis(), p3: balao(), p4: escudo(), p5: flor(),
    rh: foguete(false), rv: foguete(true), tnt: dinamite(), spin: helice(), ball: bola(),
    caixa1: caixa(1), caixa2: caixa(2), celular1: celular(1), celular2: celular(2), corrente: corrente()
  };
  const URL = {}; for (const k in SVGS) URL[k] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SVGS[k]);

  function makeSprites(px) {
    const out = {};
    return Promise.all(Object.keys(URL).map(k => new Promise(res => {
      const im = new Image();
      im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(im, 0, 0, px, px); out[k] = c; res(); };
      im.onerror = () => res();
      im.src = URL[k];
    }))).then(() => out);
  }

  /* ---------- personagens ---------- */
  const TROLL = (w) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${w}" height="${w}" aria-label="Troll das Sombras"><defs>
    <radialGradient id="tg" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#c9a6ff"/><stop offset=".5" stop-color="#7a3df0"/><stop offset="1" stop-color="#32107a"/></radialGradient>
    <linearGradient id="tc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a6"/><stop offset="1" stop-color="#d48a00"/></linearGradient></defs>
  <ellipse cx="60" cy="113" rx="34" ry="6" fill="rgba(0,0,0,.3)"/>
  <path d="M30 34 L20 6 L46 26 Z M90 34 L100 6 L74 26 Z" fill="url(#tc)" stroke="#5a3a00" stroke-width="3" stroke-linejoin="round"/>
  <path d="M20 70 C14 34 40 20 60 20 C82 20 106 34 100 70 C98 96 82 110 60 110 C38 110 22 96 20 70 Z" fill="url(#tg)" stroke="#1e0750" stroke-width="4"/>
  <ellipse cx="44" cy="36" rx="12" ry="6" fill="#fff" opacity=".35" transform="rotate(-20 44 36)"/>
  <path d="M33 45 L53 54 M87 45 L67 54" stroke="#1e0750" stroke-width="6.5" stroke-linecap="round"/>
  <ellipse cx="45" cy="61" rx="10" ry="9" fill="#fff" stroke="#1e0750" stroke-width="2"/><ellipse cx="75" cy="61" rx="10" ry="9" fill="#fff" stroke="#1e0750" stroke-width="2"/>
  <circle cx="47" cy="63" r="5" fill="#e0103e"/><circle cx="73" cy="63" r="5" fill="#e0103e"/><circle cx="48.5" cy="61.5" r="1.6" fill="#fff"/><circle cx="74.5" cy="61.5" r="1.6" fill="#fff"/>
  <path d="M36 80 Q60 102 84 80 Q60 90 36 80 Z" fill="#1e0750"/><path d="M44 83 l4 7 l4 -6 l4 7 l4 -7 l4 6 l4 -7 l4 6" fill="none" stroke="#fff" stroke-width="2.8" stroke-linejoin="round"/>
  <g transform="rotate(14 99 89)"><rect x="88" y="70" width="23" height="36" rx="5" fill="#26283a" stroke="#05060c" stroke-width="3"/><rect x="92" y="75" width="15" height="12" rx="3" fill="#ff2e55"/><text x="99.5" y="84" text-anchor="middle" font-size="7" font-weight="900" fill="#fff" font-family="Arial">#@!</text></g></svg>`;

  const HEROI = (w) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${w}" height="${w}" aria-label="Léo, o Guardião do Respeito"><defs>
    <radialGradient id="hpele" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#d9946a"/><stop offset="1" stop-color="#8a5132"/></radialGradient>
    <linearGradient id="hcor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a6"/><stop offset=".55" stop-color="#ffc21a"/><stop offset="1" stop-color="#b86f00"/></linearGradient>
    <linearGradient id="hcam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfdcf0"/></linearGradient>
    <radialGradient id="hfun" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#7fd0ff"/><stop offset="1" stop-color="#1f5fbf"/></radialGradient></defs>
    <rect width="100" height="100" fill="url(#hfun)"/>
    <path d="M14 100 Q16 76 50 74 Q84 76 86 100 Z" fill="url(#hcam)" stroke="#203a6e" stroke-width="2.5"/>
    <path d="M14 100 Q16 80 30 78 L34 100 Z M86 100 Q84 80 70 78 L66 100 Z" fill="#1f4fa8"/>
    <path d="M40 75 L50 86 L60 75" fill="none" stroke="#1f4fa8" stroke-width="4"/>
    <path d="M64 86 l2.5 5 l5.5 .6 l-4 3.8 l1 5.4 l-5 -2.6 l-5 2.6 l1 -5.4 l-4 -3.8 l5.5 -.6 z" fill="#ffc21a" stroke="#8a5200" stroke-width="1.2"/>
    <rect x="43" y="62" width="14" height="14" rx="5" fill="#9a5a38"/>
    <ellipse cx="50" cy="48" rx="24" ry="26" fill="url(#hpele)" stroke="#5a2e15" stroke-width="2.5"/>
    <ellipse cx="25" cy="50" rx="5" ry="7" fill="#b06e48" stroke="#5a2e15" stroke-width="2"/><ellipse cx="75" cy="50" rx="5" ry="7" fill="#b06e48" stroke="#5a2e15" stroke-width="2"/>
    <g fill="#1a0f0a">${[[30, 30, 9], [40, 23, 9], [52, 21, 10], [63, 24, 9], [71, 32, 8], [27, 40, 6], [73, 41, 6], [46, 27, 8], [58, 27, 8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
    <path d="M32 22 L36 8 L44 16 L50 4 L56 16 L64 8 L68 22 Z" fill="url(#hcor)" stroke="#6a3d00" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M50 18 C45 13 47 9 50 12 C53 9 55 13 50 18 Z" fill="#ff3d6a" stroke="#7d0a25" stroke-width="1"/>
    <ellipse cx="41" cy="50" rx="5" ry="6" fill="#fff"/><ellipse cx="59" cy="50" rx="5" ry="6" fill="#fff"/>
    <circle cx="42" cy="51" r="3.5" fill="#2a160a"/><circle cx="58" cy="51" r="3.5" fill="#2a160a"/><circle cx="43" cy="49.5" r="1.3" fill="#fff"/><circle cx="59" cy="49.5" r="1.3" fill="#fff"/>
    <path d="M35 42 Q41 38 46 41 M54 41 Q59 38 65 42" fill="none" stroke="#1a0f0a" stroke-width="2.5" stroke-linecap="round"/>
    <ellipse cx="34" cy="59" rx="4.5" ry="3" fill="#ff7a7a" opacity=".45"/><ellipse cx="66" cy="59" rx="4.5" ry="3" fill="#ff7a7a" opacity=".45"/>
    <path d="M41 61 Q50 70 59 61 Q50 65 41 61 Z" fill="#7a1a10" stroke="#5a2e15" stroke-width="1.5"/></svg>`;

  /* ---------- cenários ---------- */
  function nuvem(x, y, s, op) {
    return `<g transform="translate(${x} ${y}) scale(${s})" opacity="${op || 1}"><ellipse cx="0" cy="8" rx="38" ry="12" fill="#cfe6ff"/><circle cx="-18" cy="0" r="14" fill="#fff"/><circle cx="2" cy="-8" r="19" fill="#fff"/><circle cx="22" cy="0" r="13" fill="#fff"/><ellipse cx="0" cy="6" rx="34" ry="9" fill="#fff"/></g>`;
  }
  /* castelo-escola que aparece atrás do tabuleiro */
  function castelo(I, troll) {
    const ceu0 = troll ? '#4a2a8c' : I.ceu[0], ceu1 = troll ? '#b48cff' : I.ceu[1];
    const tel = troll ? '#7a3df0' : '#2f6fdc', tel2 = troll ? '#3d1590' : '#163f96';
    const tor = x => `<g transform="translate(${x} 0)">
      <rect x="-22" y="66" width="44" height="130" fill="url(#pedra)" stroke="#6b5636" stroke-width="2.5"/>
      <path d="M-28 70 L0 18 L28 70 Z" fill="url(#telh)" stroke="${tel2}" stroke-width="2.5" stroke-linejoin="round"/>
      <line x1="0" y1="18" x2="0" y2="0" stroke="#5a3a1a" stroke-width="2.5"/><path d="M0 0 L22 6 L0 12 Z" fill="${troll ? '#5b2cc0' : '#ffd23f'}" stroke="#6a3d00" stroke-width="1.5"/>
      <path d="M-10 100 v-10 a10 10 0 0 1 20 0 v10 z" fill="#203a6e" stroke="#6b5636" stroke-width="2"/><path d="M-6 96 v-6 a6 6 0 0 1 12 0 v6 z" fill="${troll ? '#ff6b8a' : '#ffe9a0'}" opacity=".85"/></g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax meet" width="100%" height="100%"><defs>
      <linearGradient id="pedra" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff3d6"/><stop offset=".6" stop-color="#ead2a0"/><stop offset="1" stop-color="#c7a36a"/></linearGradient>
      <linearGradient id="telh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${troll ? '#c9a6ff' : '#8fc4ff'}"/><stop offset=".5" stop-color="${tel}"/><stop offset="1" stop-color="${tel2}"/></linearGradient>
      <linearGradient id="arv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ee36a"/><stop offset="1" stop-color="#2f8a2a"/></linearGradient></defs>
      <path d="M-20 200 Q60 120 140 160 Q220 110 300 150 Q360 120 420 160 V200 Z" fill="${troll ? '#3d1f73' : I.cor2}" opacity=".55"/>
      ${[[30, 150, 1.1], [370, 152, 1.2], [70, 168, .8], [334, 170, .85]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="0" width="8" height="30" fill="#7a4a1e"/><circle cx="0" cy="-8" r="22" fill="url(#arv)" stroke="#2a6a22" stroke-width="2"/><circle cx="-8" cy="-16" r="6" fill="#fff" opacity=".25"/></g>`).join('')}
      ${tor(110)}${tor(290)}
      <rect x="128" y="96" width="144" height="104" fill="url(#pedra)" stroke="#6b5636" stroke-width="2.5"/>
      <path d="M128 96 v-12 h12 v12 h12 v-12 h12 v12 h12 v-12 h12 v12 h12 v-12 h12 v12 h12 v-12 h12 v12 h12 v-12 h12 v12 h12 v-12 h12 v12" fill="url(#pedra)" stroke="#6b5636" stroke-width="2.5"/>
      <path d="M176 200 v-46 a24 24 0 0 1 48 0 v46 z" fill="#5a3a1a" stroke="#3a2410" stroke-width="3"/><path d="M200 130 v70 M182 160 h36" stroke="#3a2410" stroke-width="2"/>
      <rect x="150" y="112" width="100" height="22" rx="4" fill="${troll ? '#3d1590' : '#1f5fbf'}" stroke="#ffd23f" stroke-width="2.5"/>
      <text x="200" y="128" text-anchor="middle" font-family="Lilita One,Arial Black,Arial" font-size="13" fill="#fff">${troll ? 'Troll das Sombras' : 'Horizonte Azul'}</text>
      <path d="M144 150 v-10 a7 7 0 0 1 14 0 v10z M242 150 v-10 a7 7 0 0 1 14 0 v10z" fill="#203a6e" stroke="#6b5636" stroke-width="2"/>
      <path d="M190 84 L200 66 L210 84 Z" fill="url(#telh)" stroke="${tel2}" stroke-width="2"/>
      <path d="M200 46 C190 36 194 28 200 34 C206 28 210 36 200 46 Z" fill="${troll ? '#5b2cc0' : '#ff3d6a'}" stroke="#7d0a25" stroke-width="1.5"/><line x1="200" y1="46" x2="200" y2="66" stroke="#5a3a1a" stroke-width="2"/>
      </svg>`;
  }
  const MURO = `data:image/svg+xml;charset=utf-8,` + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40" viewBox="0 0 80 40"><defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9b79a"/><stop offset="1" stop-color="#a8957a"/></linearGradient></defs><rect width="80" height="40" fill="#7d6b52"/><rect x="1.5" y="1.5" width="37" height="17" rx="3" fill="url(#t)"/><rect x="41.5" y="1.5" width="37" height="17" rx="3" fill="url(#t)"/><rect x="-18.5" y="21.5" width="37" height="17" rx="3" fill="url(#t)"/><rect x="21.5" y="21.5" width="37" height="17" rx="3" fill="url(#t)"/><rect x="61.5" y="21.5" width="37" height="17" rx="3" fill="url(#t)"/><path d="M3 3h34M43 3h34M23 23h34M63 23h17M0 23h17" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/></svg>`);
  const NUVENS = `data:image/svg+xml;charset=utf-8,` + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" width="400" height="260">${nuvem(60, 60, 1, .95)}${nuvem(300, 40, 1.3, .9)}${nuvem(200, 140, .8, .8)}${nuvem(380, 170, .9, .7)}${nuvem(20, 200, .7, .7)}</svg>`);

  /* ---------- prédios das ilhas ---------- */
  const CORES_PAREDE = ['#ffd99a', '#bfe6ff', '#d9c8ff', '#ffc9d8', '#c6f5cf', '#fff0b8'];
  function predio(kind, cor, built) {
    const id = (kind + cor + (built ? 1 : 0)).replace(/[^a-z0-9]/gi, '');
    const parede = built ? cor : '#dfe6ee', parede2 = built ? mix(cor, '#5a3a1a', .35) : '#aeb9c6';
    const telha = built ? '#ef4a3b' : '#c3ccd8', telha2 = built ? '#9a1a10' : '#8a97a8';
    const st = built ? '#3b2412' : '#7f8ea3';
    const dash = built ? '' : ' stroke-dasharray="6 4"';
    const S = `stroke="${st}" stroke-width="3" stroke-linejoin="round"${dash}`;
    const win = built ? `url(#j${id})` : '#eef2f6';
    const defs = `<defs><linearGradient id="w${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${mix(parede, '#ffffff', .45)}"/><stop offset=".55" stop-color="${parede}"/><stop offset="1" stop-color="${parede2}"/></linearGradient>
      <linearGradient id="r${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mix(telha, '#ffffff', .4)}"/><stop offset=".5" stop-color="${telha}"/><stop offset="1" stop-color="${telha2}"/></linearGradient>
      <radialGradient id="j${id}" cx=".5" cy=".5" r=".7"><stop offset="0" stop-color="#fffbe0"/><stop offset="1" stop-color="#ffc94a"/></radialGradient></defs>`;
    const W = `url(#w${id})`, R = `url(#r${id})`;
    const sombra = `<ellipse cx="0" cy="2" rx="44" ry="7" fill="#000" opacity=".22"/>`;
    let g = '';
    if (kind === 'casa') g = `<rect x="-30" y="-46" width="60" height="46" rx="3" fill="${W}" ${S}/><path d="M-40 -42 L0 -76 L40 -42 Z" fill="${R}" ${S}/><rect x="-8" y="-24" width="16" height="24" rx="4" fill="#8a5a2b" ${S}/><rect x="-24" y="-36" width="12" height="12" rx="2" fill="${win}" ${S}/><rect x="12" y="-36" width="12" height="12" rx="2" fill="${win}" ${S}/><rect x="14" y="-70" width="8" height="14" fill="${W}" ${S}/>`;
    else if (kind === 'torre') g = `<rect x="-15" y="-82" width="30" height="82" rx="3" fill="${W}" ${S}/><path d="M-22 -80 L0 -106 L22 -80 Z" fill="${R}" ${S}/><line x1="0" y1="-106" x2="0" y2="-120" ${S}/><circle cx="0" cy="-122" r="5" fill="#ffd23f" ${S}/><rect x="-7" y="-64" width="14" height="13" rx="2" fill="${win}" ${S}/><rect x="-7" y="-40" width="14" height="13" rx="2" fill="${win}" ${S}/>${built ? '<path d="M8 -120 q10 -6 18 0 M10 -126 q14 -9 24 0" fill="none" stroke="#3fa4ff" stroke-width="2.5"/>' : ''}`;
    else if (kind === 'cupula') g = `<rect x="-36" y="-38" width="72" height="38" rx="3" fill="${W}" ${S}/><path d="M-32 -38 A32 32 0 0 1 32 -38 Z" fill="${R}" ${S}/><rect x="-28" y="-30" width="9" height="30" fill="${win}" ${S}/><rect x="-4.5" y="-30" width="9" height="30" fill="${win}" ${S}/><rect x="19" y="-30" width="9" height="30" fill="${win}" ${S}/>`;
    else if (kind === 'arvore') g = `<rect x="-7" y="-38" width="14" height="38" rx="3" fill="#8a5a2b" ${S}/><circle cx="0" cy="-60" r="31" fill="${built ? 'url(#a' + id + ')' : '#dfe6ee'}" ${S}/><circle cx="-12" cy="-72" r="9" fill="#fff" opacity=".25"/>${built ? '<circle cx="-12" cy="-58" r="5" fill="#ff5d7a"/><circle cx="12" cy="-52" r="5" fill="#ffd23f"/><circle cx="8" cy="-76" r="5" fill="#b06bff"/>' : ''}`;
    else if (kind === 'mural') g = `<rect x="-28" y="-30" width="7" height="30" fill="#8a5a2b" ${S}/><rect x="21" y="-30" width="7" height="30" fill="#8a5a2b" ${S}/><rect x="-40" y="-70" width="80" height="44" rx="5" fill="${W}" ${S}/>${built ? '<path d="M-22 -54 c-6 -8 -16 0 -6 8 l6 6 l6 -6 c10 -8 0 -16 -6 -8 z" fill="#ff4d6d"/><path d="M10 -60 l4 8 l9 1 l-7 6 l2 9 l-8 -5 l-8 5 l2 -9 l-7 -6 l9 -1 z" fill="#ffc21a"/>' : ''}`;
    else if (kind === 'farol') g = `<path d="M-17 0 L-11 -84 L11 -84 L17 0 Z" fill="${built ? 'url(#w' + id + ')' : '#dfe6ee'}" ${S}/><path d="M-15 -20 L15 -20 L14 -34 L-14 -34 Z M-13 -54 L13 -54 L12 -66 L-12 -66 Z" fill="${R}"/><rect x="-13" y="-100" width="26" height="16" fill="${built ? '#ffe14d' : '#eef2f6'}" ${S}/><path d="M-17 -100 L0 -116 L17 -100 Z" fill="${R}" ${S}/>${built ? '<path d="M13 -94 L70 -110 L70 -78 Z" fill="#fff6a0" opacity=".55"/>' : ''}`;
    else if (kind === 'ponte') g = `<path d="M-48 0 Q0 -62 48 0 L38 0 Q0 -46 -38 0 Z" fill="${W}" ${S}/><path d="M-46 -20 Q0 -66 46 -20" fill="none" ${S}/>${[-30, -15, 0, 15, 30].map(xx => `<line x1="${xx}" y1="${-42 + Math.abs(xx) * .6}" x2="${xx}" y2="${-25 + Math.abs(xx) * .5}" ${S}/>`).join('')}`;
    else if (kind === 'quadra') g = `<path d="M-50 0 L-38 -36 L38 -36 L50 0 Z" fill="${built ? '#e96d3c' : '#dfe6ee'}" ${S}/><path d="M0 -36 L0 0 M-44 -18 L44 -18" stroke="#fff" stroke-width="2.5"/><ellipse cx="0" cy="-18" rx="10" ry="5" fill="none" stroke="#fff" stroke-width="2.5"/><rect x="-38" y="-60" width="4" height="26" fill="#555"/><rect x="34" y="-60" width="4" height="26" fill="#555"/><rect x="-42" y="-64" width="12" height="9" fill="#fff" ${S}/><rect x="30" y="-64" width="12" height="9" fill="#fff" ${S}/>`;
    else if (kind === 'castelo') g = `<rect x="-38" y="-48" width="76" height="48" fill="${W}" ${S}/><rect x="-48" y="-76" width="22" height="76" fill="${W}" ${S}/><rect x="26" y="-76" width="22" height="76" fill="${W}" ${S}/><path d="M-50 -76 h6 v-8 h6 v8 h6 v-8 h6 v8 M24 -76 h6 v-8 h6 v8 h6 v-8 h6 v8" fill="none" ${S}/><path d="M-12 0 v-24 a12 12 0 0 1 24 0 v24 Z" fill="#8a5a2b" ${S}/><line x1="-37" y1="-84" x2="-37" y2="-108" ${S}/><path d="M-37 -108 L-14 -100 L-37 -92 Z" fill="${built ? '#43d17a' : '#eef2f6'}" ${S}/><circle cx="0" cy="-36" r="7" fill="${built ? '#ff4d6d' : '#eef2f6'}" ${S}/>`;
    const arvDefs = kind === 'arvore' && built ? `<defs><radialGradient id="a${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#b8f58f"/><stop offset=".6" stop-color="#3fbf4a"/><stop offset="1" stop-color="#1f7a2a"/></radialGradient></defs>` : '';
    if (!built) g += `<circle cx="0" cy="-36" r="15" fill="#fff" stroke="#7f8ea3" stroke-width="2.5"/><text x="0" y="-27" text-anchor="middle" font-size="24" fill="#7f8ea3" font-family="Lilita One,Arial Black,Arial">?</text>`;
    return `${defs}${arvDefs}${sombra}<g${built ? '' : ' opacity=".75"'}>${g}</g>`;
  }

  function ilha(i, I, built, h, comCeu) {
    const pos = [[95, 176, 1], [200, 146, .95], [305, 176, 1]];
    const bs = I.cons.map((c, k) => `<g transform="translate(${pos[k][0]} ${pos[k][1]}) scale(${pos[k][2]})">${predio(c[1], CORES_PAREDE[(i + k) % 6], built[k])}</g>`).join('');
    const palm = ([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 Q5 -24 -2 -44" stroke="#7a4a1e" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-2 -44 q-20 -6 -28 6 M-2 -44 q18 -12 28 0 M-2 -44 q-4 -18 -18 -20 M-2 -44 q10 -16 22 -14" stroke="${I.cor2}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M-2 -44 q-20 -6 -28 6 M-2 -44 q18 -12 28 0" stroke="#fff" stroke-opacity=".25" stroke-width="2.5" fill="none"/></g>`;
    const flores = [[150, 196], [252, 200], [178, 206], [228, 190], [128, 186], [280, 186]].map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="3" fill="${['#ff5d7a', '#ffd23f', '#fff', '#b06bff', '#ff9a2f', '#3fa4ff'][k]}"/>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${comCeu ? -40 : 0} 400 ${comCeu ? 290 : 250}" ${h ? `height="${h}"` : ''} width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${I.nome}">
      <defs><radialGradient id="gr${i}" cx=".45" cy=".35" r=".7"><stop offset="0" stop-color="${mix(I.cor, '#ffffff', .35)}"/><stop offset=".7" stop-color="${I.cor}"/><stop offset="1" stop-color="${I.cor2}"/></radialGradient>
      <linearGradient id="ar${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a6"/><stop offset="1" stop-color="#d9a24f"/></linearGradient>
      <linearGradient id="pe${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c98a4a"/><stop offset="1" stop-color="#7a4a1e"/></linearGradient></defs>
      ${comCeu ? nuvem(60, 0, .8, .9) + nuvem(330, -10, 1, .85) : ''}
      <ellipse cx="200" cy="218" rx="198" ry="34" fill="#fff" opacity=".35"/>
      <path d="M18 196 Q20 236 200 240 Q380 236 382 196 Z" fill="url(#pe${i})"/>
      <ellipse cx="200" cy="196" rx="182" ry="42" fill="url(#ar${i})" stroke="#b07a2a" stroke-width="2.5"/>
      <ellipse cx="200" cy="182" rx="164" ry="36" fill="url(#gr${i})" stroke="${I.cor2}" stroke-width="3"/>
      <path d="M92 190 Q200 210 308 190" stroke="#f2d49a" stroke-width="11" fill="none" stroke-linecap="round"/><path d="M92 190 Q200 210 308 190" stroke="#d8b06a" stroke-width="11" fill="none" stroke-linecap="round" stroke-dasharray="2 16"/>
      ${flores}${[[40, 176, 1], [362, 178, 1.05]].map(palm).join('')}${bs}
      <path d="M30 230 q12 -6 24 0 M330 232 q12 -6 24 0 M180 246 q12 -6 24 0" stroke="#fff" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/></svg>`;
  }

  /* ---------- ícones (HTML) ---------- */
  const bev = `<filter id="bv" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="1" result="b"/><feSpecularLighting in="b" surfaceScale="2" specularConstant="1" specularExponent="18" lighting-color="#fff" result="s"><fePointLight x="4" y="0" z="24"/></feSpecularLighting><feComposite in="s" in2="SourceAlpha" operator="in" result="si"/><feComposite in="SourceGraphic" in2="si" operator="arithmetic" k2="1" k3=".6"/></filter>`;
  const IC = {
    coracao: s => `<svg viewBox="0 0 24 24" width="${s}" height="${s}"><defs><radialGradient id="icc" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffb3c0"/><stop offset=".5" stop-color="#ff2e55"/><stop offset="1" stop-color="#a5002a"/></radialGradient></defs><path d="M12 21.5 C-2 12 4 1 12 7 C20 1 26 12 12 21.5 Z" fill="url(#icc)" stroke="#6e0420" stroke-width="1.6"/><ellipse cx="7.5" cy="8" rx="2.4" ry="1.4" fill="#fff" opacity=".7" transform="rotate(-30 7.5 8)"/></svg>`,
    moeda: s => `<svg viewBox="0 0 24 24" width="${s}" height="${s}"><defs><radialGradient id="icm" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6b0"/><stop offset=".55" stop-color="#ffc21a"/><stop offset="1" stop-color="#b86f00"/></radialGradient></defs><circle cx="12" cy="12" r="10.5" fill="url(#icm)" stroke="#7a4a00" stroke-width="1.6"/><circle cx="12" cy="12" r="6.8" fill="none" stroke="#d48a00" stroke-width="1.6"/><path d="M12 7.5 l1.4 3 l3.2 .3 l-2.4 2.1 l.7 3.1 l-2.9 -1.7 l-2.9 1.7 l.7 -3.1 l-2.4 -2.1 l3.2 -.3 z" fill="#fff3b0" stroke="#a36a00" stroke-width=".8"/></svg>`,
    cristal: s => `<svg viewBox="0 0 24 24" width="${s}" height="${s}"><path d="M6 3 H18 L23 9 L12 22 L1 9 Z" fill="#2fb8ef" stroke="#07466e" stroke-width="1.6" stroke-linejoin="round"/><path d="M1 9 H23 L12 22 Z" fill="#1585c4"/><path d="M6 3 L9 9 H15 L18 3 Z" fill="#bff0ff"/><path d="M9 9 L12 22 L15 9 Z" fill="#5fd2ff"/><path d="M1 9 L6 3 L9 9 Z" fill="#8fe2ff"/></svg>`,
    cadeado: s => `<svg viewBox="0 0 24 24" width="${s}" height="${s}"><rect x="4" y="10" width="16" height="12" rx="3" fill="#ffc21a" stroke="#6a4200" stroke-width="1.8"/><path d="M8 10 V7 a4 4 0 0 1 8 0 V10" fill="none" stroke="#6a4200" stroke-width="2.5"/><circle cx="12" cy="15.5" r="1.8" fill="#6a4200"/></svg>`,
    check: s => `<svg viewBox="0 0 24 24" width="${s}" height="${s}"><circle cx="12" cy="12" r="11" fill="#3fc22a" stroke="#155a10" stroke-width="1.8"/><path d="M6.5 12.5 L10.5 16.5 L17.5 8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    engrenagem: s => `<svg viewBox="0 0 24 24" width="${s}" height="${s}"><path d="M12 8 a4 4 0 1 0 0.01 0 Z M10 1 h4 l1 3 l3 -1 l2 3 l-2 2 l1 3 l3 1 v4 l-3 1 l-1 3 l2 2 l-2 3 l-3 -1 l-1 3 h-4 l-1 -3 l-3 1 l-2 -3 l2 -2 l-1 -3 l-3 -1 v-4 l3 -1 l1 -3 l-2 -2 l2 -3 l3 1 Z" fill="#f2f6ff" stroke="#24406e" stroke-width="1.6" fill-rule="evenodd"/></svg>`,
    bau: s => `<svg viewBox="0 0 48 40" width="${s}" height="${s * .83}"><defs><linearGradient id="icb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6b36a"/><stop offset="1" stop-color="#a85a1c"/></linearGradient></defs><path d="M4 16 Q24 -2 44 16 Z" fill="url(#icb)" stroke="#4e2508" stroke-width="2.5"/><rect x="4" y="16" width="40" height="22" rx="3" fill="url(#icb)" stroke="#4e2508" stroke-width="2.5"/><rect x="4" y="16" width="40" height="5" fill="#ffc21a" stroke="#4e2508" stroke-width="2"/><rect x="20" y="18" width="8" height="10" rx="2" fill="#ffc21a" stroke="#4e2508" stroke-width="2"/></svg>`,
    martelo: s => `<svg viewBox="0 0 48 48" width="${s}" height="${s}"><defs>${bev}<linearGradient id="icmt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2f5f8"/><stop offset="1" stop-color="#6b7785"/></linearGradient></defs><g filter="url(#bv)"><rect x="21" y="18" width="7" height="27" rx="3" fill="#c98a4a" stroke="#4a2a0e" stroke-width="2.2" transform="rotate(-30 24 30)"/><rect x="7" y="5" width="32" height="15" rx="4" fill="url(#icmt)" stroke="#2f3740" stroke-width="2.2" transform="rotate(-30 24 13)"/></g></svg>`,
    ariete: s => `<svg viewBox="0 0 48 48" width="${s}" height="${s}"><defs>${bev}<linearGradient id="icar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8b27a"/><stop offset="1" stop-color="#7a4a1e"/></linearGradient></defs><g filter="url(#bv)"><rect x="3" y="17" width="35" height="14" rx="7" fill="url(#icar)" stroke="#4a2a0e" stroke-width="2.2"/><path d="M36 12 L46 24 L36 36 Z" fill="#c8d2dc" stroke="#2f3740" stroke-width="2.2" stroke-linejoin="round"/><path d="M11 17 v14 M20 17 v14" stroke="#ffc21a" stroke-width="3"/></g></svg>`,
    broca: s => `<svg viewBox="0 0 48 48" width="${s}" height="${s}"><defs>${bev}<linearGradient id="icbr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f2f5f8"/><stop offset="1" stop-color="#6b7785"/></linearGradient></defs><g filter="url(#bv)"><rect x="13" y="2" width="22" height="15" rx="4" fill="#ffb13b" stroke="#6a3d00" stroke-width="2.2"/><path d="M15 17 L33 17 L24 46 Z" fill="url(#icbr)" stroke="#2f3740" stroke-width="2.2" stroke-linejoin="round"/><path d="M17 23 L31 27 M19 31 L29 34 M21 38 L27 40" stroke="#2f3740" stroke-width="1.8"/></g></svg>`,
    varinha: s => `<svg viewBox="0 0 48 48" width="${s}" height="${s}"><defs>${bev}</defs><g filter="url(#bv)"><rect x="20" y="16" width="7" height="31" rx="3" fill="#4a2f8c" stroke="#1a0f33" stroke-width="2.2" transform="rotate(35 24 31)"/><path d="M30 2 l3 7 l8 1 l-6 5 l2 8 l-7 -4 l-7 4 l2 -8 l-6 -5 l8 -1 z" fill="#ffd23f" stroke="#8a5a00" stroke-width="2" stroke-linejoin="round"/></g><circle cx="42" cy="26" r="2" fill="#fff"/><circle cx="20" cy="8" r="1.6" fill="#fff"/></svg>`
  };

  /* cada desenho inserido na página ganha ids próprios (evita conflito entre cópias escondidas) */
  let nId = 0;
  const U = fn => (...a) => { const n = ++nId; return fn(...a).replace(/id="([^"]+)"/g, `id="$1_${n}"`).replace(/url\(#([^)]+)\)/g, `url(#$1_${n})`); };
  const ICu = {}; for (const k in IC) ICu[k] = U(IC[k]);
  root.RRArte = { PECAS, COR_PARTICULA, URL_IC: URL, makeSprites, TROLL: U(TROLL), HEROI: U(HEROI), castelo: U(castelo), MURO, NUVENS, ilha: U(ilha), predio: U(predio), IC: ICu };
})(window);
