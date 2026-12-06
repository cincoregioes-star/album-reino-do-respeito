# Reino do Respeito: Álbum Combate ao Bullying e ao Cyberbullying

Projeto novo, separado do álbum original (`album-combate-bullying`): álbum digital com **50 figurinhas** e o game **Reino do Respeito** (estilo Royal Kingdom), com **8 ilhas e 50 fases**. Cada fase vencida pela primeira vez manda a figurinha daquela fase para o álbum.

A escola que aparece no projeto, **Escola Municipal Horizonte Azul**, é **fictícia**.

## Créditos
**Idealização, projeto pedagógico, projeto digital e desenvolvimento:** Prof. Carlos André Tavares de Lima · cincoregioes@gmail.com

## O que tem
- **50 figurinhas em 8 temas** (um por ilha do game), em 16 páginas: 8 raras (as batalhas contra o Troll), 13 especiais e 29 comuns. Cada uma tem mensagem, por que isso importa, reflexão e a lei relacionada.
- Figurinhas montadas com as imagens geradas no Google Flow (pasta `figurinhas/`, 768×1376 px, `01.webp` a `50.webp`). Para trocar uma imagem, salve a nova com o mesmo nome.
- **Game** na pasta `game/`: 8 ilhas, 50 fases, construções em cada ilha, história em cenas, Troll das Sombras, reforços e loja. Músicas e efeitos do Pixabay em `game/audio/`.
- Simulados, Desafio Final, Missões e pesquisas, iguais aos do álbum original.

## Diferenças em relação ao álbum original
- 50 figurinhas e o game Reino do Respeito (o álbum original tem 36 figurinhas e o game Missão Respeito).
- As chaves de gravação no navegador são novas (`rr_`), então este projeto **não mistura** o progresso com o álbum original.
- O Painel do Professor usa tabelas próprias no banco (`rrp_`), no mesmo projeto Supabase do painel original.
- Tem ainda o botão **Pedir ajuda**, o **Dashboard** e o registro de acertos e erros por pergunta (veja abaixo).

## Onde editar
- Figurinhas, páginas, simulados e pesquisas: `album-data.js`
- Fases do game: `game/fases.js` · textos e telas do game: `game/index.html`

## Publicar no GitHub Pages
Em **Settings → Pages**, escolha *Deploy from a branch*, a branch `main` e a pasta `/ (root)`.
Endereço: `https://cincoregioes-star.github.io/album-reino-do-respeito/`

## QR Code
`qrcode-reino-do-respeito.png` abre o endereço do projeto. Serve para imprimir ou mostrar no projetor.

## Painel do Professor e app Android (como no álbum original)
- **Painel do Professor**: `professor.html` (mesmos logins da Secretaria/escolas do painel original). Cartões com código para cada aluno, acompanhamento por turma, pesquisas em papel lançadas, relatório, certificados e exportação.
- **Código do aluno**: no álbum, "🔑 Digitar código do aluno". O progresso vai para o painel sem nome de aluno.
- **Reinício só com o professor**: o aluno pede pelo menu; o professor autoriza no painel; antes de zerar, uma cópia do progresso fica no histórico do painel.
- **Banco (Supabase)**: tabelas e funções próprias com prefixo `rrp_`, no mesmo projeto do painel original (`supabase/REINO_PAINEL.sql`).
- **App Android**: gerado pelo GitHub Actions a cada atualização (`.github/workflows/build-apk.yml`) e publicado em Releases como `reino-do-respeito.apk`. O botão "📲 Baixar o app" do álbum aponta para ele.

## 🛡️ Pedir ajuda (relato sigiloso e identificado)
- No álbum: tile "🛡️ Pedir ajuda" e menu ☰ Mais, no formato "Escuta protegida" do Dupla Exclusão: situação, data aproximada, tipos de bullying e texto opcional.
- O relato chega ao Painel do Professor com o **nº e o código do cartão** do aluno, confirmados pelo celular vinculado ao código: um aluno não consegue relatar em nome de outro. Colegas não veem nada. Limite de 5 relatos por dia. Sem internet, fica guardado e é enviado depois.
- No painel: "🔔 Alertas de bullying e discriminação", com sino que pisca para relato novo, situação Novo → Em acompanhamento → Concluído e campo de encaminhamento.
- **Só as pesquisas inicial e final são anônimas.**

## 📊 Dashboard de acompanhamento (Painel do Professor)
- Filtro por rede, escola ou turma; botão para imprimir.
- Indicadores: códigos ativados, média de figurinhas, uso na semana, % de acerto, álbuns completos e alertas abertos.
- **Tomada de decisão:** sugestões automáticas por prioridade (alertas pendentes, turmas com pouca ativação, alunos parados, perguntas e temas com muito erro, sinais da pesquisa inicial, avanço medido na final).
- Gráficos: perguntas mais erradas (barras horizontais), situação dos alunos (pizza), acerto por tema, turmas (barras verticais), pesquisa inicial × final, alertas por tipo e uso do álbum.
- Os acertos e erros por pergunta (simulados, Desafio Final, Missão Resgate e game) são somados por turma; não há resposta por aluno no servidor.
