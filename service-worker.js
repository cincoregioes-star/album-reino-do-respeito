// Reino do Respeito: álbum + game funcionando sem internet depois da primeira visita.
// As músicas do game ficam guardadas na primeira vez que tocam.
const PREFIXO='reino-respeito-album-';
const CACHE=PREFIXO+'v12';
const CORE=["./", "./index.html", "./style.css", "./ux-mobile-fix-v20.css", "./ux-mobile-fix-v20.js", "./album-data.js", "./layout-cb.css", "./tema-cb.css", "./logo-escola.png", "./script.js", "./supabase-config.js", "./jornada-cb.js", "./painel-cb.js", "./painel-config.js", "./simulados-v13.js", "./student-ui-v22.css", "./student-ui-v22.js", "./manifest.webmanifest", "./projetor.html", "./nav-cb.js?v=1", "./logo-projeto.svg", "./logo-projeto-192.png", "./logo-projeto-512.png", "./qrcode-lib.js", "./game/index.html", "./game/arte.js", "./game/core.js", "./game/fases.js", "./game/imagens.js", "./game/img/cenarios/ilha-1.webp", "./game/img/cenarios/ilha-2.webp", "./game/img/cenarios/ilha-3.webp", "./game/img/cenarios/ilha-4.webp", "./game/img/cenarios/ilha-5.webp", "./game/img/cenarios/ilha-6.webp", "./game/img/cenarios/ilha-7.webp", "./game/img/cenarios/ilha-8.webp", "./game/img/cenarios/troll.webp", "./game/img/cenas/01-reino.webp", "./game/img/cenas/02-nuvem.webp", "./game/img/cenas/03-coroa.webp", "./game/img/cenas/04-amigos.webp", "./game/img/cenas/05-troll-na-rede.webp", "./game/img/cenas/06-leo-isolado.webp", "./game/img/cenas/07-avo.webp", "./game/img/cenas/08-rede.webp", "./game/img/cenas/09-batalha.webp", "./game/img/cenas/10-festival.webp", "./game/img/especiais/bola.webp", "./game/img/especiais/dinamite.webp", "./game/img/especiais/foguete.webp", "./game/img/especiais/helice.webp", "./game/img/ilhas/ilha-1.webp", "./game/img/ilhas/ilha-2.webp", "./game/img/ilhas/ilha-3.webp", "./game/img/ilhas/ilha-4.webp", "./game/img/ilhas/ilha-5.webp", "./game/img/ilhas/ilha-6.webp", "./game/img/ilhas/ilha-7.webp", "./game/img/ilhas/ilha-8.webp", "./game/img/interface/ariete.webp", "./game/img/interface/bau.webp", "./game/img/interface/broca.webp", "./game/img/interface/cristal.webp", "./game/img/interface/logo.webp", "./game/img/interface/martelo.webp", "./game/img/interface/moeda.webp", "./game/img/interface/varinha.webp", "./game/img/interface/vida.webp", "./game/img/obstaculos/caixa1.webp", "./game/img/obstaculos/caixa2.webp", "./game/img/obstaculos/celular1.webp", "./game/img/obstaculos/celular2.webp", "./game/img/obstaculos/corrente.webp", "./game/img/pecas/amizade.webp", "./game/img/pecas/dialogo.webp", "./game/img/pecas/empatia.webp", "./game/img/pecas/paz.webp", "./game/img/pecas/protecao.webp", "./game/img/pecas/respeito.webp", "./game/img/personagens/bia.webp", "./game/img/personagens/davi.webp", "./game/img/personagens/dona-lucia.webp", "./game/img/personagens/leo-corpo.webp", "./game/img/personagens/leo-feliz.webp", "./game/img/personagens/leo-retrato.webp", "./game/img/personagens/leo-triste.webp", "./game/img/personagens/professora-ana.webp", "./game/img/personagens/tito.webp", "./game/img/personagens/trolinho.webp", "./game/img/personagens/troll-ataque.webp", "./game/img/personagens/troll-corpo.webp", "./game/img/personagens/troll-derrotado.webp", "./game/img/personagens/troll-retrato.webp", "./game/img/predios/1-biblioteca.webp", "./game/img/predios/1-mural.webp", "./game/img/predios/1-patio.webp", "./game/img/predios/2-centro-comunitario.webp", "./game/img/predios/2-ponto-onibus.webp", "./game/img/predios/2-praca.webp", "./game/img/predios/3-arquibancada.webp", "./game/img/predios/3-quadra.webp", "./game/img/predios/3-vestiario.webp", "./game/img/predios/4-central-ajuda.webp", "./game/img/predios/4-praca-wifi.webp", "./game/img/predios/4-torre-sinal.webp", "./game/img/predios/5-arena-gamer.webp", "./game/img/predios/5-laboratorio.webp", "./game/img/predios/5-torre-privacidade.webp", "./game/img/predios/6-jardim.webp", "./game/img/predios/6-ponte.webp", "./game/img/predios/6-sala-escuta.webp", "./game/img/predios/7-casa-familia.webp", "./game/img/predios/7-coordenacao.webp", "./game/img/predios/7-farol.webp", "./game/img/predios/8-anfiteatro.webp", "./game/img/predios/8-arvore-paz.webp", "./game/img/predios/8-castelo.webp", "./game/img/predios/construcao.webp", "./game/img/predios/troll-torre.webp", "./game/img/predios/troll-castelo.webp", "./game/perguntas.js", "./game/img/especiais/gota.webp", "./game/img/obstaculos/fogo.webp", "./game/img/obstaculos/gelo1.webp", "./game/img/obstaculos/gelo2.webp", "./game/img/obstaculos/gelo3.webp", "./game/img/decor/arvore.webp", "./game/img/decor/bancos.webp", "./game/img/decor/canteiro.webp", "./game/img/decor/coreto.webp", "./game/img/decor/estatua.webp", "./game/img/decor/fonte.webp", "./game/img/decor/ponte-quebrada.webp", "./game/img/decor/ponte.webp"];
const STICKERS=Array.from({length:50},(_,i)=>`./figurinhas/${String(i+1).padStart(2,'0')}.webp`);
const AUDIO=["./audio/acerto.mp3", "./audio/presente.mp3", "./audio/conquista.mp3", "./audio/bomba.mp3", "./audio/click.mp3", "./audio/erro-simulado.mp3", "./audio/erro.mp3", "./audio/foguete.mp3", "./audio/fundo.mp3", "./audio/match.mp3", "./audio/pa.mp3", "./audio/sparkle.mp3", "./audio/swipe.mp3", "./audio/vitoria.mp3", "./game/audio/bau.mp3", "./game/audio/bola.mp3", "./game/audio/bomba.mp3", "./game/audio/caixa.mp3", "./game/audio/celular.mp3", "./game/audio/click.mp3", "./game/audio/coletar.mp3", "./game/audio/combinar.mp3", "./game/audio/combo-grande.mp3", "./game/audio/combo-medio.mp3", "./game/audio/construir.mp3", "./game/audio/corrente.mp3", "./game/audio/derrota.mp3", "./game/audio/embaralhar.mp3", "./game/audio/erro.mp3", "./game/audio/especial.mp3", "./game/audio/festa-final.mp3", "./game/audio/figurinha.mp3", "./game/audio/foguete.mp3", "./game/audio/helice.mp3", "./game/audio/inicio-fase.mp3", "./game/audio/janela.mp3", "./game/audio/moeda.mp3", "./game/audio/poucas-jogadas.mp3", "./game/audio/troca.mp3", "./game/audio/troll-dano.mp3", "./game/audio/troll-derrotado.mp3", "./game/audio/troll-risada.mp3", "./game/audio/vitoria.mp3", "./game/audio/acerto.mp3", "./game/audio/agua-gota.mp3", "./game/audio/erro-resposta.mp3", "./game/audio/estrela.mp3", "./game/audio/fogo-apagando.mp3", "./game/audio/gelo-quebrando.mp3", "./game/audio/gelo-rachando.mp3", "./game/audio/torre-caindo.mp3"];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll([...CORE,...STICKERS,...AUDIO])).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIXO)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});

self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  const url=new URL(e.request.url);
  if(url.origin!==location.origin) return;

  const dynamic=/\.(?:html|css|js)$/.test(url.pathname)||url.pathname.endsWith('/')||url.pathname.includes('/figurinhas/');
  if(dynamic){
    e.respondWith(
      fetch(e.request).then(r=>{
        const copy=r.clone();
        caches.open(CACHE).then(c=>c.put(e.request,copy));
        return r;
      }).catch(()=>caches.match(e.request).then(hit=>hit||caches.match('./index.html')))
    );
    return;
  }

  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{
    const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));return r;
  })));
});
