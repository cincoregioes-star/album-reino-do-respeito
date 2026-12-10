/* Reino do Respeito — 8 ilhas e 50 fases. Cores das peças: 0 Respeito, 1 Empatia, 2 Amizade, 3 Diálogo, 4 Proteção, 5 Paz */
(function (root) {
  const F = '11111111';
  const CHEIO = [F, F, F, F, F, F, F, F];
  const CANTOS = ['01111110', F, F, F, F, F, F, '01111110'];
  const OVAL = ['00111100', '01111110', F, F, F, F, '01111110', '00111100'];
  const JANELAS = [F, '10011001', F, F, F, F, '10011001', F];
  const PONTE = ['11100111', '11100111', F, F, F, F, '11100111', '11100111'];
  const CORACAO = ['01100110', F, F, F, F, '01111110', '00111100', '00011000'];
  const DIAMANTE = ['00011000', '00111100', '01111110', F, F, '01111110', '00111100', '00011000'];
  const ESCADA = ['11110000', '11111000', '11111100', F, F, '00111111', '00011111', '00001111'];
  const V = '........';
  const ob = rows => { const o = [V, V, V, V, V, V, V, V]; for (const k in rows) o[k] = rows[k]; return o; };
  const cor = (c, n) => ({ t: 'cor', c, n });
  const G = { viral: { t: 'viral' }, caixa: { t: 'caixa' }, celular: { t: 'celular' }, corrente: { t: 'corrente' }, troll: { t: 'troll' }, torre: { t: 'torre' }, gelo: { t: 'gelo' }, fogo: { t: 'fogo' }, gigante: { t: 'gigante' }, carta: { t: 'carta' } };

  const ILHAS = [
    { nome: 'Escola Horizonte Azul', tema: 'O que é bullying na escola', ceu: ['#3aa7f4', '#a6defc'],
      cons: [['Pátio Acolhedor', '1-patio', 20, 'predio'], ['Biblioteca', '1-biblioteca', 25, 'predio'], ['Mural do Respeito', '1-mural', 30, 'predio'], ['Canteiro de Flores', 'decor/canteiro', 10, 'enfeite'], ['Bancos da Conversa', 'decor/bancos', 10, 'enfeite'], ['Estátua da Amizade', 'decor/estatua', 10, 'enfeite'], ['Ponte para a Vila das Diferenças', 'ponte', 10, 'ponte'], ['Horta Pedagógica', 'decor/horta', 15, 'enfeite'], ['Pomar de Frutas', 'decor/pomar', 12, 'enfeite'], ['Pés de Tomate-Cereja', 'decor/tomate', 8, 'enfeite']] },
    { nome: 'Vila das Diferenças', tema: 'Preconceito e exclusão no bairro', ceu: ['#f2a65a', '#ffe0b0'],
      cons: [['Praça das Culturas', '2-praca', 20, 'predio'], ['Ponto de Ônibus', '2-ponto-onibus', 25, 'predio'], ['Centro Comunitário', '2-centro-comunitario', 35, 'predio'], ['Fonte da Paz', 'decor/fonte', 10, 'enfeite'], ['Árvore do Abraço', 'decor/arvore', 10, 'enfeite'], ['Bancos da Conversa', 'decor/bancos', 10, 'enfeite'], ['Ponte para a Arena dos Esportes', 'ponte', 15, 'ponte'], ['Horta Pedagógica', 'decor/horta2', 15, 'enfeite'], ['Pomar de Frutas', 'decor/pomar2', 12, 'enfeite'], ['Pés de Tomate-Cereja', 'decor/tomate2', 8, 'enfeite']] },
    { nome: 'Arena dos Esportes', tema: 'Bullying no esporte', ceu: ['#3a9ff4', '#b7e3ff'],
      cons: [['Quadra', '3-quadra', 25, 'predio'], ['Vestiário', '3-vestiario', 30, 'predio'], ['Arquibancada', '3-arquibancada', 35, 'predio'], ['Estátua da Amizade', 'decor/estatua', 10, 'enfeite'], ['Canteiro de Flores', 'decor/canteiro', 10, 'enfeite'], ['Árvore do Abraço', 'decor/arvore', 10, 'enfeite'], ['Ponte para a Cidade Digital', 'ponte', 15, 'ponte'], ['Horta Pedagógica', 'decor/horta', 15, 'enfeite'], ['Pomar de Frutas', 'decor/pomar', 12, 'enfeite'], ['Pés de Tomate-Cereja', 'decor/tomate', 8, 'enfeite']] },
    { nome: 'Cidade Digital', tema: 'Cyberbullying nas redes e nos grupos', ceu: ['#5a4cc0', '#b5a4ff'],
      cons: [['Torre de Sinal Seguro', '4-torre-sinal', 25, 'predio'], ['Praça Wi-Fi', '4-praca-wifi', 30, 'predio'], ['Central de Ajuda', '4-central-ajuda', 40, 'predio'], ['Bancos da Conversa', 'decor/bancos', 10, 'enfeite'], ['Fonte da Paz', 'decor/fonte', 10, 'enfeite'], ['Canteiro de Flores', 'decor/canteiro', 10, 'enfeite'], ['Ponte para a Torre dos Games', 'ponte', 15, 'ponte'], ['Horta Pedagógica', 'decor/horta2', 15, 'enfeite'], ['Pomar de Frutas', 'decor/pomar2', 12, 'enfeite'], ['Pés de Tomate-Cereja', 'decor/tomate2', 8, 'enfeite']] },
    { nome: 'Torre dos Games', tema: 'Jogos online, perfis falsos e exposição', ceu: ['#3d1f73', '#8a5cff'],
      cons: [['Arena Gamer', '5-arena-gamer', 30, 'predio'], ['Laboratório de Informática', '5-laboratorio', 35, 'predio'], ['Torre da Privacidade', '5-torre-privacidade', 45, 'predio'], ['Árvore do Abraço', 'decor/arvore', 10, 'enfeite'], ['Estátua da Amizade', 'decor/estatua', 10, 'enfeite'], ['Fonte da Paz', 'decor/fonte', 10, 'enfeite'], ['Ponte para o Vale da Empatia', 'ponte', 15, 'ponte'], ['Horta Pedagógica', 'decor/horta', 15, 'enfeite'], ['Pomar de Frutas', 'decor/pomar', 12, 'enfeite'], ['Pés de Tomate-Cereja', 'decor/tomate', 8, 'enfeite']] },
    { nome: 'Vale da Empatia', tema: 'Sinais de alerta e empatia', ceu: ['#f08fb3', '#ffe0ec'],
      cons: [['Jardim do Cuidado', '6-jardim', 30, 'predio'], ['Sala de Escuta', '6-sala-escuta', 35, 'predio'], ['Ponte da Amizade', '6-ponte', 45, 'predio'], ['Canteiro de Flores', 'decor/canteiro', 10, 'enfeite'], ['Árvore do Abraço', 'decor/arvore', 10, 'enfeite'], ['Bancos da Conversa', 'decor/bancos', 10, 'enfeite'], ['Ponte para o Porto da Proteção', 'ponte', 20, 'ponte'], ['Horta Pedagógica', 'decor/horta2', 15, 'enfeite'], ['Pomar de Frutas', 'decor/pomar2', 12, 'enfeite'], ['Pés de Tomate-Cereja', 'decor/tomate2', 8, 'enfeite']] },
    { nome: 'Porto da Proteção', tema: 'A rede de proteção', ceu: ['#2f8fd8', '#9fd4f7'],
      cons: [['Farol da Proteção', '7-farol', 35, 'predio'], ['Sala da Coordenação', '7-coordenacao', 45, 'predio'], ['Casa da Família', '7-casa-familia', 55, 'predio'], ['Fonte da Paz', 'decor/fonte', 15, 'enfeite'], ['Estátua da Amizade', 'decor/estatua', 15, 'enfeite'], ['Canteiro de Flores', 'decor/canteiro', 15, 'enfeite'], ['Ponte para o Castelo do Respeito', 'ponte', 20, 'ponte'], ['Horta Pedagógica', 'decor/horta', 15, 'enfeite'], ['Pomar de Frutas', 'decor/pomar', 12, 'enfeite'], ['Pés de Tomate-Cereja', 'decor/tomate', 8, 'enfeite'], ['Secretaria de Educação', 'decor/secretaria', 25, 'enfeite']] },
    { nome: 'Castelo do Respeito', tema: 'Cultura de paz e a batalha final', ceu: ['#f5a84a', '#ffe3a8'],
      cons: [['Árvore da Paz', '8-arvore-paz', 40, 'predio'], ['Anfiteatro do Diálogo', '8-anfiteatro', 45, 'predio'], ['Castelo do Respeito', '8-castelo', 60, 'predio'], ['Estátua da Amizade', 'decor/estatua', 15, 'enfeite'], ['Fonte da Paz', 'decor/fonte', 15, 'enfeite'], ['Árvore do Abraço', 'decor/arvore', 15, 'enfeite'], ['Coreto do Festival', 'decor/coreto', 25, 'enfeite'], ['Horta Pedagógica', 'decor/horta2', 15, 'enfeite'], ['Pomar de Frutas', 'decor/pomar2', 12, 'enfeite'], ['Pés de Tomate-Cereja', 'decor/tomate2', 8, 'enfeite']] }
  ];
  const QTD = [6, 6, 6, 6, 6, 6, 7, 7];
  const INICIO = QTD.reduce((a, q, i) => (a.push(i ? a[i - 1] + QTD[i - 1] : 0), a), []);

  const T = (hp, fraco, qtd, cada) => ({ hp, fraco, qtd: qtd || 2, cada: cada || 4 });
  const FASES = [
    // Ilha 1 — Escola Horizonte Azul
    { nome: 'Primeiro dia', cores: 5, moves: 18, mask: CHEIO, obs: null, goals: [cor(0, 15), cor(1, 15)], txt: 'Léo vê Davi cercado no pátio e só assiste. Junte Respeito e Empatia para devolver a cor ao pátio.' },
    { nome: 'Não é brincadeira', cores: 5, moves: 18, mask: CHEIO, obs: ob({ 3: '..cccc..', 4: '..cccc..' }), goals: [G.caixa], txt: 'Todo recreio imitam o jeito de falar do Davi. Ele ri junto, mas fica calado o resto do dia.' },
    { nome: 'Todo dia de novo', cores: 5, moves: 18, mask: CANTOS, obs: ob({ 3: '..gggg..' }), goals: [G.gelo, cor(2, 12)], txt: 'Os ataques contra a Bia se repetem toda semana. Quando se repete, é bullying. Combine peças ao lado dos blocos de gelo: na terceira batida, o gelo quebra.' },
    { nome: 'Mais forte contra mais fraco', cores: 5, moves: 16, mask: CHEIO, obs: null, goals: [G.torre], torres: [{ c0: 1, c1: 2, hp: 9, fila: 0, tipo: 'torre', quem: 'davi' }, { c0: 5, c1: 6, hp: 9, fila: 0, tipo: 'torre', quem: 'bia' }], txt: 'Um grupo maior sempre cerca o Nico na saída. Derrube as Torres da Fofoca: cada combinação lança um foguete para cima, na coluna onde aconteceu.' },
    { nome: 'A plateia', cores: 5, moves: 18, mask: OVAL, obs: ob({ 3: '.kkkkkk.' }), goals: [G.corrente, cor(3, 12)], txt: 'Metade da turma ri e a outra metade filma. Quem assiste também escolhe um lado.' },
    { nome: 'O Troll das Sombras', cores: 5, moves: 18, mask: CHEIO, obs: ob({ 7: 'cc....cc' }), goals: [G.troll], troll: T(200, 0), txt: 'O Troll quer que todo mundo apenas assista. Mostre que o espectador pode mudar a história!' },
    // Ilha 2 — Vila das Diferenças
    { nome: 'Apelidos na praça', cores: 5, moves: 17, mask: OVAL, obs: ob({ 3: '.c.cc.c.' }), goals: [G.viral, G.caixa], viral: { cols: [2, 5] }, txt: 'Na praça, chamam a Júlia por um apelido sobre o cabelo dela, e o apelido se espalha de celular em celular. Quebre os celulares combinando peças ao lado deles. Se passarem 3 jogadas sem quebrar nenhum, eles se multiplicam!' },
    { nome: 'O ônibus escolar', cores: 5, moves: 17, mask: CHEIO, obs: ob({ 1: 'k.k..k.k', 3: 'k.k..k.k', 5: 'k.k..k.k' }), goals: [G.corrente], txt: 'No ônibus, ninguém deixa o Caio sentar perto.' },
    { nome: 'Fora da festa', cores: 5, moves: 16, mask: JANELAS, obs: ob({ 5: '..kkkk..' }), goals: [G.torre, G.corrente], torres: [{ c0: 0, c1: 1, hp: 10, fila: 0, tipo: 'torre', quem: 'bia' }, { c0: 3, c1: 4, hp: 12, fila: 0, tipo: 'torre', quem: 'davi' }, { c0: 6, c1: 7, hp: 10, fila: 0, tipo: 'torre', quem: 'davi' }], txt: 'Combinaram de não convidar a Bia para a festa da rua. Excluir também é bullying.' },
    { nome: 'Sotaque não é defeito', cores: 5, moves: 31, mask: CHEIO, obs: ob({ 7: 'gggggggg' }), goals: [G.gelo], txt: 'O primo do Léo chegou de outra cidade e virou alvo de imitações.' },
    { nome: 'Preconceito não é piada', cores: 5, moves: 16, mask: CANTOS, obs: ob({ 3: '..cccc..', 4: 'kk....kk' }), goals: [G.caixa, G.corrente, cor(4, 15)], txt: 'Uma "piada" sobre a cor da pele de um colega vira risada na roda.' },
    { nome: 'Piadas que ferem', cores: 5, moves: 18, mask: CANTOS, obs: ob({ 0: '.kk..kk.' }), goals: [G.troll, G.corrente], troll: T(230, 1), txt: 'O Troll espalha piadas contra quem é diferente. Derrote-o com respeito!' },
    // Ilha 3 — Arena dos Esportes
    { nome: 'O último escolhido', cores: 6, moves: 27, mask: CHEIO, obs: null, goals: [G.viral, cor(2, 18)], viral: { cols: [1, 3, 6] }, txt: 'Na educação física, o Rafa é sempre o último a ser escolhido, sob risadas.' },
    { nome: 'Xingamentos na arquibancada', cores: 6, moves: 16, mask: CHEIO, obs: null, goals: [G.torre], torres: [{ c0: 2, c1: 5, hp: 16, fila: 1, tipo: 'castelo', quem: 'davi' }, { c0: 0, c1: 1, hp: 10, fila: 0, tipo: 'torre', quem: 'bia' }, { c0: 6, c1: 7, hp: 10, fila: 0, tipo: 'torre', quem: 'davi' }], txt: 'A torcida xinga o goleiro do outro time durante o jogo inteiro.' },
    { nome: 'O vestiário', cores: 6, moves: 25, mask: PONTE, obs: ob({ 2: '..gggg..', 3: '..cccc..' }), goals: [G.gelo, G.caixa], txt: 'Esconderam as roupas do Enzo no vestiário para ele sair atrasado.' },
    { nome: 'Menina joga, sim', cores: 6, moves: 23, mask: CORACAO, obs: ob({ 2: '.kkkkkk.' }), goals: [G.corrente, cor(0, 15)], txt: 'Dizem que a Duda não pode jogar futebol "porque é menina".' },
    { nome: 'Espírito esportivo', cores: 6, moves: 31, mask: CHEIO, obs: ob({ 1: 'k.k..k.k', 6: 'cc....cc', 7: 'cc....cc' }), goals: [G.corrente, G.caixa], txt: 'Davi entra no time e defende o Rafa. Ganhar humilhando não é vitória.' },
    { nome: 'O Troll da arquibancada', cores: 6, moves: 26, mask: CHEIO, obs: ob({ 2: 'k.k..k.k' }), goals: [G.troll, G.corrente], troll: T(250, 2), txt: 'O Troll quer transformar o jogo numa guerra. Mostre o espírito esportivo!' },
    // Ilha 4 — Cidade Digital
    { nome: 'Mensagens de madrugada', cores: 6, moves: 38, mask: CHEIO, obs: ob({ 3: '.p.pp.p.' }), goals: [G.viral, G.celular], viral: { cols: [0, 4, 7] }, txt: 'Mensagens cruéis chegam ao celular da Marina até de madrugada.' },
    { nome: 'O grupo da turma', cores: 6, moves: 17, mask: CHEIO, obs: ob({ 2: 'cc....cc', 5: '..pppp..' }), goals: [G.caixa, G.celular], txt: 'Criaram um grupo só para falar mal de um colega. Sair do grupo e avisar um adulto ajuda.' },
    { nome: 'Figurinha de deboche', cores: 6, moves: 22, mask: JANELAS, obs: ob({ 4: 'p......p' }), goals: [G.torre, G.celular], torres: [{ c0: 0, c1: 1, hp: 10, fila: 1, tipo: 'torre', quem: 'bia' }, { c0: 6, c1: 7, hp: 10, fila: 1, tipo: 'torre', quem: 'davi' }, { c0: 2, c1: 3, hp: 11, fila: 0, tipo: 'torre', quem: 'davi' }, { c0: 4, c1: 5, hp: 11, fila: 0, tipo: 'torre', quem: 'bia' }], txt: 'Transformaram a foto do Davi numa figurinha de deboche que não para de circular.' },
    { nome: 'Comentários de ódio', cores: 6, moves: 46, mask: PONTE, obs: ob({ 3: '...pp...' }), goals: [G.viral, G.celular], viral: { cols: [1, 6] }, txt: 'Uma postagem da Bia recebe dezenas de comentários de ódio. Quebre os celulares antes que o ódio se espalhe!' },
    { nome: 'Não compartilhe', cores: 6, moves: 26, mask: CHEIO, obs: ob({ 1: '.p....p.', 6: 'cc....cc', 7: 'cc....cc' }), goals: [G.celular, G.caixa, cor(0, 15)], txt: 'Um boato mentiroso se espalha pela escola. Quem compartilha também participa.' },
    { nome: 'O Troll das notificações', cores: 6, moves: 28, mask: CHEIO, obs: ob({ 4: 'p......p' }), goals: [G.troll, G.celular], troll: T(270, 3), txt: 'O Troll acha que na internet tudo some. Mostre que o print fica e o respeito também!' },
    // Ilha 5 — Torre dos Games
    { nome: 'Xingamentos na partida', cores: 6, moves: 33, mask: CHEIO, obs: ob({ 3: 'p..pp..p' }), goals: [G.viral, G.celular], viral: { cols: [1, 4, 6] }, txt: 'Na partida online, xingam quem erra uma jogada.' },
    { nome: 'Expulso da equipe', cores: 6, moves: 19, mask: ESCADA, obs: ob({ 4: '..kkkk..' }), goals: [G.torre, G.corrente], torres: [{ c0: 3, c1: 4, hp: 18, fila: 1, tipo: 'castelo', quem: 'davi' }, { c0: 1, c1: 2, hp: 12, fila: 0, tipo: 'torre', quem: 'bia' }, { c0: 5, c1: 6, hp: 12, fila: 0, tipo: 'torre', quem: 'davi' }], txt: 'Tiraram o Caio da equipe do jogo só para humilhá-lo no chat.' },
    { nome: 'Perfil falso', cores: 6, moves: 18, mask: CHEIO, obs: ob({ 2: '.p.kk.p.', 5: '.p.kk.p.' }), goals: [G.celular, G.corrente], txt: 'Um perfil falso usa o nome e as fotos da Lara para zombar dela.' },
    { nome: 'Senha é segredo', cores: 6, moves: 27, mask: CHEIO, obs: ob({ 4: 'gg.pp.gg' }), goals: [G.gelo, G.celular], txt: 'Pegaram a senha do Nico e postaram ofensas em nome dele.' },
    { nome: 'Vídeo sem permissão', cores: 6, moves: 16, mask: DIAMANTE, obs: ob({ 3: '..pCCp..' }), goals: [G.celular, G.caixa], txt: 'Um vídeo do Léo tropeçando começa a circular sem a permissão dele.' },
    { nome: 'O perfil falso do Léo', cores: 6, moves: 31, mask: CHEIO, obs: ob({ 5: '.p.pp.p.' }), goals: [G.troll, G.celular], troll: T(290, 4, 3, 3), txt: 'O Troll criou um perfil falso do próprio Léo. Desligue os celulares e derrote-o!' },
    // Ilha 6 — Vale da Empatia
    { nome: 'Léo se isola', cores: 6, moves: 26, mask: CORACAO, obs: ob({ 2: '.kkkkkk.', 3: 'k......k' }), goals: [G.corrente, cor(1, 20)], txt: 'Léo não sai mais do quarto e parou de responder aos amigos.' },
    { nome: 'Medo de ir à escola', cores: 6, moves: 35, mask: CHEIO, obs: ob({ 3: 'gg....gg', 4: 'gg....gg' }), goals: [G.gelo], txt: 'Léo inventa dores para faltar às aulas. O medo congela: quebre o gelo.' },
    { nome: 'Os amigos percebem', cores: 6, moves: 21, mask: OVAL, obs: ob({ 5: 'cc....cc' }), goals: [G.torre, G.caixa], torres: [{ c0: 0, c1: 1, hp: 12, fila: 1, tipo: 'torre', quem: 'bia' }, { c0: 6, c1: 7, hp: 12, fila: 1, tipo: 'torre', quem: 'davi' }, { c0: 2, c1: 5, hp: 20, fila: 0, tipo: 'castelo', quem: 'davi' }], txt: 'Bia e Davi notam que o Léo mudou e decidem não deixar o amigo sozinho.' },
    { nome: 'A conversa com a avó', cores: 6, moves: 14, mask: DIAMANTE, obs: ob({ 3: '...CC...' }), goals: [G.viral, G.caixa], viral: { cols: [2, 5] }, txt: 'Dona Lúcia percebe a tristeza do neto e pergunta com carinho.' },
    { nome: 'Pedir ajuda é coragem', cores: 6, moves: 27, mask: CHEIO, obs: ob({ 1: 'p..kk..p', 6: 'p..kk..p' }), goals: [G.corrente, G.celular], txt: 'Léo conta tudo à Professora Ana. Pedir ajuda não é fraqueza.' },
    { nome: 'O Troll do Silêncio', cores: 6, moves: 33, mask: CHEIO, obs: ob({ 2: 'k.k..k.k', 5: 'k.k..k.k' }), goals: [G.troll, G.corrente], troll: T(310, 5, 3, 3), txt: 'O Troll quer que ninguém conte nada a ninguém. Quebre o silêncio!' },
    // Ilha 7 — Porto da Proteção
    { nome: 'Guardar provas', cores: 6, moves: 17, mask: CHEIO, obs: ob({ 2: '.p.pp.p.' }), goals: [G.celular, cor(4, 18)], txt: 'Bia ensina a salvar prints, links, datas e nomes dos perfis.' },
    { nome: 'Bloquear e denunciar', cores: 6, moves: 20, mask: ESCADA, obs: ob({ 3: '..pppp..', 4: '..kkkk..' }), goals: [G.celular, G.corrente], txt: 'Toda rede social tem um botão de denúncia. Bloquear protege e denunciar ajuda a parar.' },
    { nome: 'A escola age', cores: 6, moves: 19, mask: CHEIO, obs: ob({ 5: 'k.k..k.k' }), goals: [G.torre, G.corrente], torres: [{ c0: 0, c1: 1, hp: 12, fila: 1, tipo: 'torre', quem: 'bia' }, { c0: 6, c1: 7, hp: 12, fila: 1, tipo: 'torre', quem: 'davi' }, { c0: 2, c1: 3, hp: 13, fila: 0, tipo: 'torre', quem: 'davi' }, { c0: 4, c1: 5, hp: 13, fila: 0, tipo: 'torre', quem: 'bia' }], txt: 'A coordenação chama os envolvidos para conversar e definir o que fazer.' },
    { nome: 'Família junto', cores: 6, moves: 23, mask: CHEIO, obs: ob({ 3: '.g....g.', 4: '.g....g.', 5: '.c....c.', 6: '.c....c.' }), goals: [G.gelo, G.caixa], txt: 'A família do Léo e a escola fazem um plano juntas.' },
    { nome: 'Conselho Tutelar', cores: 6, moves: 19, mask: CHEIO, obs: ob({ 1: '.p.kk.p.', 4: 'CC.cc.CC' }), goals: [G.viral, G.celular, G.corrente], viral: { cols: [2, 5] }, txt: 'Quando os direitos de uma criança ou de um adolescente são violados, o Conselho Tutelar pode ser acionado.' },
    { nome: 'Bullying é crime', cores: 6, moves: 28, mask: JANELAS, obs: ob({ 2: '.k.kk.k.', 3: 'pp....pp', 4: '..CCCC..' }), goals: [G.caixa, G.celular, G.corrente], txt: 'Desde 2024, bullying e cyberbullying estão no Código Penal.' },
    { nome: 'O Troll do Porto', cores: 6, moves: 33, mask: CHEIO, obs: ob({ 5: '.p.pp.p.' }), goals: [G.troll, G.celular], troll: T(330, 0, 3, 3), txt: 'Com a rede unida, o Troll perde força. Derrote-o!' },
    // Ilha 8 — Castelo do Respeito
    { nome: 'Círculo de diálogo', cores: 6, moves: 21, mask: OVAL, obs: ob({ 3: '.kkkkkk.' }), goals: [G.viral, G.corrente], viral: { cols: [2, 5] }, txt: 'Depois de um conflito, a turma senta em roda para falar e ouvir. Conversar impede que o conflito se espalhe pelos celulares.' },
    { nome: 'Combinados de convivência', cores: 6, moves: 28, mask: CHEIO, obs: ob({ 4: 'g.g..g.g', 6: '.c.c.c.c' }), goals: [G.gelo, G.caixa], txt: 'A turma cria as próprias regras. Regra feita por todos é respeitada por todos.' },
    { nome: 'Campanha dos estudantes', cores: 6, moves: 32, mask: JANELAS, obs: ob({ 4: 'pp....pp' }), goals: [G.torre, G.celular], torres: [{ c0: 0, c1: 1, hp: 12, fila: 1, tipo: 'torre', quem: 'bia' }, { c0: 3, c1: 4, hp: 20, fila: 1, tipo: 'castelo', quem: 'davi' }, { c0: 6, c1: 7, hp: 12, fila: 1, tipo: 'torre', quem: 'davi' }, { c0: 1, c1: 2, hp: 12, fila: 0, tipo: 'torre', quem: 'davi' }, { c0: 5, c1: 6, hp: 12, fila: 0, tipo: 'torre', quem: 'bia' }], txt: 'Os alunos criam uma campanha contra o bullying. Protagonismo é fazer parte da solução.' },
    { nome: 'Cidadania digital', cores: 6, moves: 32, mask: CHEIO, obs: ob({ 2: 'kk.kk.kk', 4: '..pppp..', 6: 'kk.kk.kk' }), goals: [G.corrente, G.celular], txt: 'Na internet valem as mesmas regras de respeito da vida real.' },
    { nome: 'Trolinhos em fuga', cores: 6, moves: 27, mask: CANTOS, obs: ob({ 2: 'CC.CC.CC' }), goals: [G.viral, G.caixa], viral: { cols: [1, 4, 6] }, txt: 'Os trolinhos tentam fugir para espalhar a última fofoca. Não deixe!' },
    { nome: 'O portão do castelo', cores: 6, moves: 16, mask: DIAMANTE, obs: ob({ 3: '..pggp..', 4: '..kkkk..' }), goals: [G.celular, G.gelo, G.corrente], txt: 'Só falta abrir o portão do Castelo do Respeito.' },
    { nome: 'O Grande Troll das Sombras', cores: 6, moves: 36, mask: CHEIO, obs: ob({ 3: 'k.k..k.k', 6: '.p....p.' }), goals: [G.troll, G.corrente, G.celular], troll: T(360, 5, 3, 3), txt: 'Missão final! O Grande Troll reuniu todas as ofensas do reino. Mostre que o respeito vence!' }
  ];


  /* novidades inspiradas no Royal Kingdom: Troll Gigante (se divide ao ser derrotado) e cartas de amizade para recolher */
  const NOVIDADES = {
    8: { moves: 18, cartas: 3, goals: [G.carta, G.corrente], txt: ' Recolha as cartas de amizade: elas chegam a quem precisa quando descem até o fundo.' },
    20: { moves: 20, obs: ['........', '........', '...G....', '........', '........', '..pppp..', '........', '........'], goals: [G.gigante, G.celular], txt: ' O Troll Gigante apareceu! A cada golpe ele se divide em trolls menores: derrote todos.' },
    27: { moves: 25, obs: ['........', '........', '.p.kk.p.', '...G....', '........', '.p.kk.p.', '........', '........'], goals: [G.gigante, G.celular, G.corrente], txt: ' Cuidado com o Troll Gigante no meio do caminho!' },
    31: { moves: 36, cartas: 3, goals: [G.carta, G.corrente], txt: ' Leve as cartas de amizade até o fundo do tabuleiro.' },
    37: { moves: 29, cartas: 3, goals: [G.carta, G.celular], txt: ' Leve as cartas de amizade até o fundo do tabuleiro.' },
    38: { moves: 34, obs: ['........', '...G....', '........', '..pppp..', '..kkkk..', '........', '........', '........'], goals: [G.gigante, G.celular, G.corrente], txt: ' O Troll Gigante voltou, mais forte!' }
  };
  for (const n in NOVIDADES) { const f = FASES[n - 1], v = NOVIDADES[n]; if (v.obs) f.obs = v.obs; if (v.cartas) f.cartas = v.cartas; f.goals = v.goals; f.txt += v.txt; if (v.moves) f.moves = v.moves; }
  /* pontos para 2 e 3 estrelas (vencer já dá 1 estrela); calculados com o robô que joga as fases */
  const ESTRELAS = [[1800,2200], [1750,2300], [1700,2200], [1950,2550], [1500,1950], [2650,3050], [1950,2500], [2850,3650], [2300,2750], [4550,5400], [1800,2350], [2600,3250], [2500,2900], [2200,2650], [1850,2250], [1400,1800], [2950,3550], [3000,3250], [2700,3250], [2950,3700], [2750,3350], [2800,3000], [2600,3100], [3150,3700], [2400,3100], [2100,2550], [3200,3900], [2200,3000], [1100,1400], [3800,4300], [2650,3250], [3150,4100], [2650,3150], [1350,1650], [2400,3000], [4000,4500], [2800,3300], [3450,3800], [2600,3150], [2100,2750], [2000,2450], [2100,2550], [4200,4650], [1450,1850], [2500,3250], [3750,4250], [2550,3100], [2800,3200], [950,1250], [4550,5000]];
  FASES.forEach((f, i) => { f.estrelas = ESTRELAS[i]; });
  /* fases Difíceis (1) e Super Difíceis (2), como no Royal Kingdom: menos jogadas, mais chaves e moedas */
  const DIFICIL = { 5: [1, 12], 11: [1, 12], 17: [1, 23], 23: [1, 20], 28: [1, 21], 32: [2, 25], 35: [1, 21], 41: [1, 14], 45: [2, 16], 47: [1, 24] }; // fase: [nível, jogadas]
  FASES.forEach((f, i) => {
    const d = DIFICIL[i + 1]; if (!d) return;
    const k = d[1] / f.moves; f.dif = d[0]; f.moves = d[1]; f.estrelas = f.estrelas.map(v => Math.round(v * k / 50) * 50);
  });

  const ilhaDe = L => { let i = 0; while (i < 7 && L >= INICIO[i + 1]) i++; return i; };
  // figurinhas 1 a 36: uma em cada fase que não é de Troll, na ordem (fases 1 a 42)
  const FIG = {}; FASES.forEach((f, L) => { FIG[L] = L + 1; }); // uma figurinha por fase (1 a 50)
  const figDaFase = L => FIG[L] || null;
  const faseDaFig = n => +Object.keys(FIG).find(k => FIG[k] === n);
  const figDoBau = () => null;

  const api = { ILHAS, FASES, INICIO, QTD, ilhaDe, figDaFase, faseDaFig, figDoBau };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RRFases = api;
})(typeof window !== 'undefined' ? window : globalThis);
