# Padrão dos temas do modo alternativo

Guia obrigatório para criar ou repaginar uma paleta do modo game.
Ele foi tirado da **Floresta** (`forest`), o primeiro tema feito do jeito completo (PRs #81 a #84).
O que se repete aqui é a **estrutura**, não o visual: cada tema tem paisagem, animações e enfeites próprios, que contam a história do seu cenário.
Siga também o [DESIGN.md](DESIGN.md) e as regras do modo alternativo no [AGENTS.md](AGENTS.md).

Paletas (`GAME_PALETTES`, em `src/lib/gameShop.ts`):

| Paleta | Id | Situação |
|---|---|---|
| Floresta | `forest` | Pronta: é a referência deste guia |
| Floresta à noite | `night_forest` | Pronta: acampamento sob a Via Láctea |
| Masmorra | `dungeon` | Pronta: ruínas com feixe de luz, cristais e morcegos |
| Oceano | `ocean` | Pronta: praia à noite com ondas que brilham |
| Moonlight | `moonlight` | Pronta: céu estrelado no campo, com o gato na varanda |
| Espaço sideral | `space` | Pronta: planeta com borda neon, nebulosa e disco voador |
| Sonhos | `dreams` | Pronta: floresta encantada com borboletas de luz e cogumelos |
| Jardim lo-fi | `lofi_garden` | Pronta: quintal à noite com lanternas, fontes e vaga-lumes |
| Lar do dragão | `dragon_lair` | Pronta: mata com o dragão de olhos que brilham, vaga-lumes e asas no perfil |
| Laboratório do alquimista | `alchemist_lab` | Pronta: prateleiras de poções, caldeirões com vapor e frascos no perfil |
| Vila do reino | `kingdom_village` | Pronta: rua de pedra com lampiões, castelo no alto e estandartes no perfil |
| Trem na floresta | `forest_train` | Pronta: trem nos trilhos da mata com neblina, farol e sinal de ferrovia no perfil |
| Torre do mago | `wizard_tower` | Pronta (clara, sem véu): torre na colina com aura lilás, nuvens e chapéu de mago no perfil |

Ao terminar um tema, atualize esta tabela.

## Fluxo de trabalho

1. **Um tema por vez.** Não comece o próximo antes de o atual ser publicado.
2. **A paisagem é do usuário.** Ele fornece duas imagens próprias do cenário: uma **vertical** (celular, cerca de 800 × 1340) e uma **horizontal** (computador, cerca de 1380 × 770). Não gere paisagem por código e não copie imagem de terceiros (Pinterest, artistas, jogos).
3. **Em etapas, com prints antes de publicar.** Cada etapa leva prints do celular (390 × 844) e do computador (1366 × 820), em `/tasks`, `/dashboard` e `/profile`, e só é publicada com a aprovação do usuário:
   1. fundo e véu;
   2. animações presas à paisagem;
   3. cabeçalhos transparentes;
   4. enfeites parados.
4. **Publique cada etapa num PR próprio**, sempre pelo fluxo do AGENTS.md (branch, PR, verificações e merge).

## 1. Fundo (paisagem)

- As imagens ficam em `public/themes/<paleta>-tall.jpg` e `public/themes/<paleta>-wide.jpg`, em JPEG, com até cerca de 400 KB cada.
- A regra no `src/index.css` vale só com o fundo ilustrado ligado (`[data-theme='game'][data-theme-bg='on'][data-game-palette='<id>']`) e só no `[data-app-bg].bg-base` (AppShell).
  - Use `background-size: cover` e `background-position: center bottom`.
  - A imagem vertical é o padrão, e a horizontal entra em `@media (min-width: 1024px)`.
  - Os outros `.bg-base` do tema ficam com `background-image: none`.
- **Véu de legibilidade:** um `linear-gradient` da cor da base por cima da imagem, com `--bg-veil: color-mix(in srgb, var(--color-base) 30%, transparent)`. Ajuste a porcentagem com o usuário. `text-shadow` nas letras foi testado e não resolveu.
- Os tokens de cor da paleta (base, superfícies, acento) precisam combinar com a paisagem. Os textos devem continuar legíveis com o véu.

## 2. Animações presas à paisagem (a "cena")

Referências: `src/components/game/ForestScene.tsx` e `NightForestScene.tsx`.

- É um componente `<Paleta>Scene`, renderizado por portal dentro do `[data-app-bg]` (hook `useAppBg`, em `src/components/game/useAppBg.ts`).
  - A camada é `pointer-events-none absolute inset-0 -z-10 overflow-hidden`, com um atributo `data-<paleta>-scene`.
  - O `[data-app-bg]` ganha `position: relative; isolation: isolate` quando `data-theme-decor='<id>'`. Assim a cena fica atrás do conteúdo e na frente da imagem.
- **Pontos medidos na imagem:** para cada versão (horizontal e vertical), registre num objeto `Landscape` a largura e a altura da imagem e as posições, em pixels da imagem, do que vai ser animado (sol, lago, chão, céu…).
  - O `useFrame` converte esses pontos para a tela seguindo o mesmo enquadramento do `cover` alinhado embaixo: `scale = max(W/iw, H/ih)`, `offsetX = (W − iw·scale)/2`, `offsetY = H − ih·scale`.
  - Ele também troca de versão em `min-width: 1024px`. Assim as animações ficam presas ao cenário em qualquer tamanho de tela.
- **Tipos de animação** (escolha os que fazem sentido no cenário; os da Floresta foram sol, raios, brilho no lago, poeira, vaga-lumes e passarinhos):
  - **Luz que respira:** um halo com `radial-gradient` e `mix-blend-mode: screen`.
  - **Raios ou feixes:** use um leque com `repeating-conic-gradient` e máscara radial, girando bem devagar. Feixes soltos parecem holofotes.
  - **Cintilação:** brilhos curtos numa superfície, como água ou cristais.
  - **Partículas** flutuando, como poeira, bolhas, brasas ou faíscas.
  - **Luzes que acendem e apagam**, como vaga-lumes ou runas.
  - **Algo que atravessa a tela de vez em quando:** pássaros, peixes, morcegos ou estrelas cadentes, sorteados a cada 25 a 45 s e nunca com a aba escondida. Para atravessar a tela, use `translateX` em px a partir da largura do host, e não em `%`.
- Sorteie as posições uma vez por visita (`useState(() => …)`), nunca a cada render.
- As animações são em CSS (keyframes com prefixo `decor-`), suaves e lentas, para não distrair da lista de tarefas.

## 3. Cabeçalhos transparentes

- Na paleta com fundo ilustrado, os cabeçalhos grudados (`.bg-base.sticky`) ficam com `background-color: transparent` e mostram a paisagem.
- O conteúdo que rola por baixo some na borda de baixo do cabeçalho. Quem faz isso é o `useHeaderFade` (no `ForestScene.tsx`), que aplica uma `mask-image` aos irmãos que vêm depois do cabeçalho. Não use vidro fosco nem cor sólida.
- O `useHeaderFade` e o `useFrame` ficam em `src/components/game/scene.ts`, comuns a todas as cenas. Acrescente a paleta nova aos seletores `:is(…)` da regra do cabeçalho e do `[data-app-bg]` no `index.css`.

## 4. Enfeites parados

Referência: `ForestDecor` e `ForestOrnaments` (`src/components/game/ThemeDecor.tsx`), artes em `src/lib/themeDecorArt.ts` e regras com `[data-theme-decor='<id>']` no `src/index.css`.

- As peças com versão por tema são geradas por funções com parâmetros: `branchArt`, `wreathArt` e `sprigArt` recebem as folhas, e `vineArt`, a paleta. Os seletores da coroa e do raminho no `index.css` usam `:is(…)` com as paletas que os têm.
- **Arte:** pixel art desenhada pelo `PixelArtView` (ou `artDataUri` para CSS), nas cores da paisagem. Desenhos maiores são gerados por código, com `grid` e `compose`, e saem sempre iguais. Faça uma prévia das artes isoladas antes de colocá-las na tela.
- **O que cada tema deve ter**, com o equivalente da Floresta:

| Peça | Onde | Floresta |
|---|---|---|
| Elemento pendurado no alto | Junto da sidebar (computador) e num canto (celular) | Trepadeira com florzinhas |
| Elemento de canto | Canto de cima à direita | Galho seco com folhas |
| Elemento de chão | Pé da tela junto da sidebar e canto de baixo à direita (computador) | Samambaia e cogumelos |
| Pousados na barra inferior | Cantos da barra no celular (`z-30`, baixinhos) | Cogumelos |
| Atrás da foto do perfil | `[data-avatar-hero]::before` (`z-index: -1`) | Coroa de folhas |
| Atrás do botão de criar | Dos dois lados do "+" na barra e no canto do "Criar" na sidebar | Raminho de folhas |
| Pousados nos cards e linhas | `--decor-leaf-1` a `6`, ligadas pelo `useLandings` | Folhas e um cogumelo em pé |
| Caindo ou atravessando de vez em quando | No máximo 3 ao mesmo tempo, com a aba visível | Folhas de outono (na noite: estrela cadente e faíscas, na cena) |

- Elementos pendurados, de canto e de chão ficam **atrás do conteúdo**, num portal no `[data-app-bg]` com `-z-10` e `fixed`: nunca cobrem textos nem botões. Só os pousados na barra inferior ficam por cima.
- Peças atrás de um elemento (avatar, botão) usam `::before` com `z-index: -1`, num elemento **sem contexto de empilhamento próprio**. Se o elemento tiver `transform`, como o "+" da barra, a peça vai no pai (`div:has(> [data-create-button])`).
- Não esconda texto: no celular, os enfeites das bordas ficam fora da margem `px-5` do título.
- Use pouco movimento nos enfeites: só um balanço lento (`decor-vine`, `decor-plant`) no que é planta ou pendurado.

## Regras que valem para todo tema

- **Reduzir movimento:** com `prefers-reduced-motion`, nada se mexe. A cena mostra só a luz parada; não há partículas, nem nada caindo ou atravessando, e os enfeites ficam parados. Inclua as classes novas na lista de "reduzir movimento" do `index.css`.
- **Sem cliques:** toda camada decorativa tem `pointer-events-none` e `aria-hidden`.
- **Sem rastro:** fora do modo game ou com outra paleta, nada aparece. Os ganchos nos componentes (`data-avatar-hero`, `data-app-bg`) não têm estilo próprio.
- **Desempenho:** use timers só com a aba visível, ResizeObserver e `requestAnimationFrame` em vez de cálculo a cada evento, e limpe tudo ao desmontar.
- **Testes:** em `tests/themeDecor.browser.mjs`, cada tema verifica:
  - a cena e as animações principais;
  - o fundo certo no computador (`-wide`) e no celular (`-tall`);
  - `pointer-events: none`;
  - o que some com "reduzir movimento".

  Com `DECOR_SHOTS=pasta DECOR_PALETTES=<id>`, o mesmo arquivo salva os prints para mostrar ao usuário.
