import { useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlchemistLabScene } from '@/components/game/AlchemistLabScene'
import { DragonLairScene } from '@/components/game/DragonLairScene'
import { DreamsScene } from '@/components/game/DreamsScene'
import { DungeonScene } from '@/components/game/DungeonScene'
import { KingdomVillageScene } from '@/components/game/KingdomVillageScene'
import { ForestScene } from '@/components/game/ForestScene'
import { ForestTrainScene } from '@/components/game/ForestTrainScene'
import { LofiGardenScene } from '@/components/game/LofiGardenScene'
import { MoonlightScene } from '@/components/game/MoonlightScene'
import { OceanScene } from '@/components/game/OceanScene'
import { SpaceScene } from '@/components/game/SpaceScene'
import { NightForestScene } from '@/components/game/NightForestScene'
import { useAppBg } from '@/components/game/useAppBg'
import { WizardTowerScene } from '@/components/game/WizardTowerScene'
import { PixelArtView } from '@/components/game/ItemIcon'
import {
  ALCH_BRANCH,
  ALCH_LEAF_ART,
  ALCH_SPRIG,
  ALCH_VINE,
  ALCH_WREATH,
  artDataUri,
  BARREL,
  BOOK_STACK,
  COIN,
  CAULDRON_SMALL,
  POTION_GREEN,
  POTION_PURPLE,
  POTION_RED,
  POTION_SMALL_AMBER,
  POTION_SMALL_GREEN,
  POTION_SMALL_PURPLE,
  LOG,
  ORANGE_FLOWER,
  RAIL_LANTERN,
  LILAC_FLOWER,
  LILAC_SPARKLE,
  SHIELD_SMALL,
  SPELLBOOK,
  STONE_SMALL,
  TOWER_BRANCH,
  TOWER_FERN,
  TOWER_LEAF_ART,
  TOWER_SPRIG,
  TOWER_VINE,
  TOWER_WREATH,
  TRAIN_BRANCH,
  TRAIN_FERN,
  TRAIN_LEAF_ART,
  TRAIN_LEAF_DARK_ART,
  TRAIN_SPRIG,
  TRAIN_VINE,
  TRAIN_WREATH,
  SPARKLE_GREEN_ART,
  VILLAGE_BRANCH,
  VILLAGE_FERN,
  VILLAGE_LEAF_ART,
  VILLAGE_LEAF_GOLD_ART,
  VILLAGE_SPRIG,
  VILLAGE_VINE,
  VILLAGE_WREATH,
  YELLOW_FLOWER,
  AUTUMN_BRANCH,
  AUTUMN_FERN,
  AUTUMN_SPRIG,
  AUTUMN_VINE,
  AUTUMN_WREATH,
  COBWEB,
  DRAGON_EGG,
  FIREFLY_DOT,
  LAIR_BRANCH,
  LAIR_FERN,
  LAIR_LEAF_ART,
  LAIR_LEAF_LIME_ART,
  LAIR_MUSHROOM,
  LAIR_MUSHROOM_SMALL,
  LAIR_SPRIG,
  LAIR_VINE,
  LAIR_WREATH,
  FLOWER_POT,
  FLOWER_POT_SMALL,
  GARDEN_BRANCH,
  GARDEN_FERN,
  GARDEN_FLOWER_ART,
  GARDEN_LEAF_ART,
  GARDEN_PETAL_ART,
  GARDEN_SPRIG,
  GARDEN_VINE,
  GARDEN_WREATH,
  DREAM_BRANCH,
  DREAM_FERN,
  DREAM_LEAF_ART,
  DREAM_LEAF_VIOLET_ART,
  DREAM_MUSHROOM,
  DREAM_MUSHROOM_SMALL,
  DREAM_MUSHROOM_SMALL_VIOLET,
  DREAM_MUSHROOM_VIOLET,
  DREAM_SPRIG,
  DREAM_VINE,
  DREAM_WREATH,
  BUTTERFLY_ART,
  CRYSTAL_BLUE,
  CRYSTAL_PURPLE,
  CRYSTAL_SMALL_BLUE,
  CRYSTAL_SMALL_PURPLE,
  DUNGEON_FLOWER,
  DUNGEON_IVY_LEAF,
  DUNGEON_SPRIG,
  DUNGEON_VINE,
  DUNGEON_WREATH,
  leafArt,
  MUSHROOM_BROWN,
  MUSHROOM_RED,
  MUSHROOM_SMALL_BROWN,
  MUSHROOM_SMALL_RED,
  MUSHROOM_LILAC,
  MUSHROOM_SMALL_LILAC,
  MUSHROOM_SMALL_TEAL,
  MUSHROOM_TEAL,
  NIGHT_BRANCH,
  NIGHT_BRANCH_DROP,
  NIGHT_FERN,
  NIGHT_LEAF,
  NIGHT_SPRIG,
  NIGHT_SPROUT,
  NIGHT_VINE,
  OWL,
  NIGHT_WREATH,
  LANTERN,
  MOON_BRANCH,
  MOON_FERN,
  MOON_LEAF_ART,
  MOON_LEAF_LAVENDER_ART,
  MOON_SPRIG,
  MOON_WREATH,
  MOONFLOWER,
  OCEAN_SPRIG,
  OCEAN_VINE,
  OCEAN_WREATH,
  OWL_BLINK,
  PALM_CORNER,
  ASTEROID,
  ASTEROID_SMALL,
  RINGED_PLANET,
  ROCKET,
  RUBBLE,
  SATELLITE,
  SPACE_SPRIG,
  SPACE_STAR_ART,
  SPACE_WREATH,
  SHELL,
  SHELL_SMALL,
  SHORE_ROCKS,
  STARFISH,
  STARFISH_SMALL,
  STAR_SMALL,
  vineArt,
} from '@/lib/themeDecorArt'
import type { PixelArt } from '@/lib/gameItemArt'
import { useGameStore } from '@/store/gameStore'
import { useThemeStore } from '@/store/themeStore'

// Decoração animada do tema game, por paleta. Floresta (padrão): animações
// presas à paisagem do fundo (ForestScene), folhas mornas pousadas em alguns
// cards (CSS, data-theme-decor) e caindo de vez em quando. Floresta à noite:
// folhagem escura, cogumelos que brilham, uma corujinha que pisca e
// vaga-lumes. Tudo sem cliques (pointer-events-none) e, com "reduzir
// movimento", parado, sem folhas caindo nem vaga-lumes.

export function ThemeDecor() {
  const theme = useThemeStore((s) => s.theme)
  const palette = useGameStore((s) => (s.profile?.enabled && s.profile.themeEffects ? s.profile.palette : null))
  if (theme !== 'game') return null
  if (palette === 'forest') return <ForestDecor />
  if (palette === 'night_forest') return <NightForestDecor />
  if (palette === 'dungeon') return <DungeonDecor />
  if (palette === 'ocean') return <OceanDecor />
  if (palette === 'moonlight') return <MoonlightDecor />
  if (palette === 'space') return <SpaceDecor />
  if (palette === 'dreams') return <DreamsDecor />
  if (palette === 'lofi_garden') return <LofiGardenDecor />
  if (palette === 'dragon_lair') return <DragonLairDecor />
  if (palette === 'alchemist_lab') return <AlchemistLabDecor />
  if (palette === 'kingdom_village') return <KingdomVillageDecor />
  if (palette === 'forest_train') return <ForestTrainDecor />
  if (palette === 'wizard_tower') return <WizardTowerDecor />
  return null
}

// Desenhos pousados nos cards, nas linhas de tarefa e no pé da sidebar (ver
// index.css): liga data-theme-decor e as imagens --decor-leaf-1 a 5.
function useLandings(name: string, arts: PixelArt[]) {
  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-theme-decor', name)
    arts.forEach((art, index) => root.style.setProperty(`--decor-leaf-${index + 1}`, artDataUri(art)))
    return () => {
      root.removeAttribute('data-theme-decor')
      for (let index = 1; index <= arts.length; index++) root.style.removeProperty(`--decor-leaf-${index}`)
    }
  }, [name, arts])
}

// Coroa atrás da foto do perfil e raminhos atrás dos botões de criar
// (index.css, --decor-wreath e --decor-sprig).
function usePieces(pieces: { wreath: string; sprig: string }) {
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--decor-wreath', pieces.wreath)
    root.style.setProperty('--decor-sprig', pieces.sprig)
    return () => {
      root.style.removeProperty('--decor-wreath')
      root.style.removeProperty('--decor-sprig')
    }
  }, [pieces])
}

// Folhas mornas, que combinam com o pôr do sol do fundo; num card a cada
// oito, um cogumelo em pé na borda.
const FOREST_LANDINGS = [leafArt(2), leafArt(3), leafArt(4), MUSHROOM_SMALL_RED, leafArt(2), leafArt(0)]
const WARM_LEAVES = [2, 3, 4]
const FOREST_VINE = vineArt(46, 2, AUTUMN_VINE)
const FOREST_VINE_MOBILE = vineArt(30, 3, AUTUMN_VINE)
const FOREST_PIECES = { wreath: artDataUri(AUTUMN_WREATH), sprig: artDataUri(AUTUMN_SPRIG) }

function ForestDecor() {
  const reduceMotion = useReducedMotion()
  const background = useGameStore((s) => Boolean(s.profile?.themeBackground))

  // Folhas pousadas nos cards e na sidebar (ver index.css).
  useLandings('forest', FOREST_LANDINGS)
  usePieces(FOREST_PIECES)

  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Sol, raios, lago, poeira, vaga-lumes e passarinhos presos à paisagem. */}
      {background && <ForestScene still={Boolean(reduceMotion)} />}
      <ForestOrnaments still={Boolean(reduceMotion)} />
      {!reduceMotion && <FallingLeaves kinds={WARM_LEAVES} />}
    </div>
  )
}

// Trepadeira, galho, samambaia e cogumelos parados nos cantos, atrás do
// conteúdo (dentro do [data-app-bg], como a cena). Só os cogumelos do
// celular ficam por cima, sentados na barra inferior.
function ForestOrnaments({ still }: { still: boolean }) {
  const host = useAppBg()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  if (!host) return null
  const sway = still ? undefined : 'decor-vine'
  const plant = still ? undefined : 'decor-plant'
  return (
    <>
      {createPortal(
        <div aria-hidden data-forest-ornaments className="pointer-events-none -z-10">
          {sidebarRight !== null && (
            <div className="hidden lg:block">
              <div className="fixed top-0 -z-10" style={{ left: sidebarRight - 13 }}>
                <PixelArtView art={FOREST_VINE} scale={3} className={sway} />
              </div>
              <div className="fixed bottom-0 -z-10 flex items-end gap-1" style={{ left: sidebarRight - 6 }}>
                <PixelArtView art={AUTUMN_FERN} scale={3} className={plant} />
                <PixelArtView art={MUSHROOM_RED} scale={3} />
                <PixelArtView art={MUSHROOM_SMALL_BROWN} scale={3} />
              </div>
              <div className="fixed right-0 top-0 -z-10">
                <PixelArtView art={AUTUMN_BRANCH} scale={3} className={sway} />
              </div>
              <div className="fixed bottom-0 right-4 -z-10 flex items-end gap-0.5">
                <PixelArtView art={MUSHROOM_SMALL_RED} scale={3} />
                <PixelArtView art={MUSHROOM_BROWN} scale={3} />
              </div>
            </div>
          )}
          <div className="lg:hidden">
            <div className="fixed -left-2 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={FOREST_VINE_MOBILE} scale={2} className={sway} />
            </div>
            <div className="fixed right-0 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={AUTUMN_BRANCH} scale={2} className={sway} />
            </div>
          </div>
        </div>,
        host,
      )}
      {/* Celular: cogumelos e um broto sentados em cima da barra inferior. */}
      <div className="lg:hidden">
        <div className="fixed left-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={MUSHROOM_SMALL_RED} scale={3} />
          <PixelArtView art={MUSHROOM_SMALL_BROWN} scale={2} />
        </div>
        <div className="fixed right-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={MUSHROOM_SMALL_BROWN} scale={2} />
          <PixelArtView art={MUSHROOM_RED} scale={2} />
        </div>
      </div>
    </>
  )
}

const NIGHT_VINE_LEFT = vineArt(46, 1, NIGHT_VINE)
const NIGHT_VINE_MOBILE = vineArt(30, 2, NIGHT_VINE)
// Cards: cogumelo verde-água e lilás; linhas de tarefa: folha escura;
// pé da sidebar: cogumelos e folha.
const NIGHT_LANDINGS = [MUSHROOM_SMALL_TEAL, NIGHT_LEAF, NIGHT_LEAF, MUSHROOM_SMALL_LILAC, MUSHROOM_SMALL_LILAC]
const NIGHT_PIECES = { wreath: artDataUri(NIGHT_WREATH), sprig: artDataUri(NIGHT_SPRIG) }

function NightForestDecor() {
  const reduceMotion = useReducedMotion()
  const background = useGameStore((s) => Boolean(s.profile?.themeBackground))
  useLandings('night_forest', NIGHT_LANDINGS)
  usePieces(NIGHT_PIECES)
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Estrelas, Via Láctea, fogueira, faíscas e vaga-lumes presos à paisagem. */}
      {background && <NightForestScene still={Boolean(reduceMotion)} />}
      <NightOrnaments still={Boolean(reduceMotion)} />
      {!reduceMotion && !background && <Fireflies />}
    </div>
  )
}

// Trepadeira, galho com a coruja, samambaia e cogumelos que brilham, atrás
// do conteúdo (como na Floresta). Só os cogumelos do celular ficam por
// cima, sentados na barra inferior.
function NightOrnaments({ still }: { still: boolean }) {
  const host = useAppBg()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  if (!host) return null
  const sway = still ? undefined : 'decor-vine'
  const plant = still ? undefined : 'decor-plant'
  const glow = still ? 'decor-glow-still' : 'decor-glow'
  return (
    <>
      {createPortal(
        <div aria-hidden data-night-ornaments className="pointer-events-none -z-10">
          {sidebarRight !== null && (
            <div className="hidden lg:block">
              <div className="fixed top-0 -z-10" style={{ left: sidebarRight - 13 }}>
                <PixelArtView art={NIGHT_VINE_LEFT} scale={3} className={sway} />
              </div>
              <div className="fixed bottom-0 -z-10 flex items-end gap-1" style={{ left: sidebarRight - 6 }}>
                <PixelArtView art={NIGHT_FERN} scale={3} className={plant} />
                <PixelArtView art={MUSHROOM_TEAL} scale={3} className={`${glow} decor-glow-teal`} />
                <PixelArtView art={MUSHROOM_SMALL_LILAC} scale={3} className={`${glow} decor-glow-lilac`} />
              </div>
              <div className="fixed right-0 top-0 -z-10">
                <BranchWithOwl scale={3} still={still} />
              </div>
              <div className="fixed bottom-0 right-4 -z-10 flex items-end gap-0.5">
                <PixelArtView art={MUSHROOM_SMALL_TEAL} scale={3} className={`${glow} decor-glow-teal`} />
                <PixelArtView art={MUSHROOM_LILAC} scale={3} className={`${glow} decor-glow-lilac`} />
              </div>
            </div>
          )}
          <div className="lg:hidden">
            <div className="fixed -left-2 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={NIGHT_VINE_MOBILE} scale={2} className={sway} />
            </div>
            <div className="fixed right-0 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <BranchWithOwl scale={2} still={still} />
            </div>
          </div>
        </div>,
        host,
      )}
      {/* Celular: cogumelos que brilham e um broto sentados na barra inferior. */}
      <div className="lg:hidden">
        <div className="fixed left-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={MUSHROOM_SMALL_TEAL} scale={3} className={`${glow} decor-glow-teal`} />
          <PixelArtView art={NIGHT_SPROUT} scale={2} className={plant} />
        </div>
        <div className="fixed right-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={MUSHROOM_SMALL_LILAC} scale={2} className={`${glow} decor-glow-lilac`} />
          <PixelArtView art={MUSHROOM_LILAC} scale={2} className={`${glow} decor-glow-lilac`} />
        </div>
      </div>
    </>
  )
}

// Galho escuro no canto, com a corujinha pousada nele.
function BranchWithOwl({ scale, still }: { scale: number; still: boolean }) {
  return (
    <div className="relative">
      <PixelArtView art={NIGHT_BRANCH} scale={scale} />
      <div className="absolute" style={{ left: 33 * scale, top: (NIGHT_BRANCH_DROP - 2) * scale }}>
        <Owl scale={scale} still={still} />
      </div>
    </div>
  )
}

// Masmorra: hera e cristal pousados nos cards, cristal em pé num card a cada
// oito e florzinha no pé da sidebar.
const DUNGEON_LANDINGS = [DUNGEON_IVY_LEAF, CRYSTAL_SMALL_BLUE, DUNGEON_IVY_LEAF, CRYSTAL_SMALL_PURPLE, DUNGEON_FLOWER]
const DUNGEON_PIECES = { wreath: artDataUri(DUNGEON_WREATH), sprig: artDataUri(DUNGEON_SPRIG) }
const DUNGEON_VINE_LEFT = vineArt(46, 3, DUNGEON_VINE)
const DUNGEON_VINE_MOBILE = vineArt(30, 1, DUNGEON_VINE)

function DungeonDecor() {
  const reduceMotion = useReducedMotion()
  const background = useGameStore((s) => Boolean(s.profile?.themeBackground))
  useLandings('dungeon', DUNGEON_LANDINGS)
  usePieces(DUNGEON_PIECES)
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Luz do teto, poeira, cristais, fonte e morcegos presos à paisagem. */}
      {background && <DungeonScene still={Boolean(reduceMotion)} />}
      <DungeonOrnaments still={Boolean(reduceMotion)} />
    </div>
  )
}

// Hera com florzinhas, teia no canto, pedras e cristais que brilham, atrás
// do conteúdo. Só os cristais do celular ficam por cima, na barra inferior.
function DungeonOrnaments({ still }: { still: boolean }) {
  const host = useAppBg()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  if (!host) return null
  const sway = still ? undefined : 'decor-vine'
  const glow = still ? 'decor-glow-still' : 'decor-glow'
  const blue = `${glow} decor-glow-teal`
  const purple = `${glow} decor-glow-lilac`
  return (
    <>
      {createPortal(
        <div aria-hidden data-dungeon-ornaments className="pointer-events-none -z-10">
          {sidebarRight !== null && (
            <div className="hidden lg:block">
              <div className="fixed top-0 -z-10" style={{ left: sidebarRight - 13 }}>
                <PixelArtView art={DUNGEON_VINE_LEFT} scale={3} className={sway} />
              </div>
              <div className="fixed bottom-0 -z-10 flex items-end gap-1" style={{ left: sidebarRight + 4 }}>
                <PixelArtView art={RUBBLE} scale={3} />
                <PixelArtView art={CRYSTAL_BLUE} scale={3} className={blue} />
                <PixelArtView art={CRYSTAL_SMALL_PURPLE} scale={3} className={purple} />
              </div>
              <div className="fixed right-0 top-0 -z-10 opacity-80">
                <PixelArtView art={COBWEB} scale={4} />
              </div>
              <div className="fixed bottom-0 right-4 -z-10 flex items-end gap-1">
                <PixelArtView art={CRYSTAL_PURPLE} scale={3} className={purple} />
                <PixelArtView art={RUBBLE} scale={3} />
              </div>
            </div>
          )}
          <div className="lg:hidden">
            <div className="fixed -left-2 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={DUNGEON_VINE_MOBILE} scale={2} className={sway} />
            </div>
            <div className="fixed right-0 -z-10 opacity-70" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={COBWEB} scale={2} />
            </div>
          </div>
        </div>,
        host,
      )}
      {/* Celular: cristais sentados em cima da barra inferior. */}
      <div className="lg:hidden">
        <div className="fixed left-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={CRYSTAL_SMALL_BLUE} scale={3} className={blue} />
          <PixelArtView art={CRYSTAL_SMALL_PURPLE} scale={2} className={purple} />
        </div>
        <div className="fixed right-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={CRYSTAL_SMALL_PURPLE} scale={2} className={purple} />
          <PixelArtView art={CRYSTAL_BLUE} scale={2} className={blue} />
        </div>
      </div>
    </>
  )
}

// Oceano: conchinhas e estrelas-do-mar pousadas nos cards, uma concha em pé
// num card a cada oito e uma estrela-do-mar no pé da sidebar.
const OCEAN_LANDINGS = [SHELL_SMALL, STARFISH_SMALL, SHELL_SMALL, SHELL, STARFISH_SMALL]
const OCEAN_PIECES = { wreath: artDataUri(OCEAN_WREATH), sprig: artDataUri(OCEAN_SPRIG) }
const OCEAN_VINE_LEFT = vineArt(46, 4, OCEAN_VINE)
const OCEAN_VINE_MOBILE = vineArt(30, 3, OCEAN_VINE)

function OceanDecor() {
  const reduceMotion = useReducedMotion()
  const background = useGameStore((s) => Boolean(s.profile?.themeBackground))
  useLandings('ocean', OCEAN_LANDINGS)
  usePieces(OCEAN_PIECES)
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Lua, reflexo, espuma, areia, estrelas e brilhos presos à paisagem. */}
      {background && <OceanScene still={Boolean(reduceMotion)} />}
      <OceanOrnaments still={Boolean(reduceMotion)} />
    </div>
  )
}

// Cipó da mata, folhas de coqueiro no canto, pedras, conchas e
// estrela-do-mar no chão, atrás do conteúdo. Só as conchas do celular ficam
// por cima, na barra inferior.
function OceanOrnaments({ still }: { still: boolean }) {
  const host = useAppBg()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  if (!host) return null
  const sway = still ? undefined : 'decor-vine'
  const plant = still ? undefined : 'decor-plant'
  return (
    <>
      {createPortal(
        <div aria-hidden data-ocean-ornaments className="pointer-events-none -z-10">
          {sidebarRight !== null && (
            <div className="hidden lg:block">
              <div className="fixed top-0 -z-10" style={{ left: sidebarRight - 13 }}>
                <PixelArtView art={OCEAN_VINE_LEFT} scale={3} className={sway} />
              </div>
              <div className="fixed bottom-0 -z-10 flex items-end gap-1" style={{ left: sidebarRight + 4 }}>
                <PixelArtView art={SHORE_ROCKS} scale={3} />
                <PixelArtView art={SHELL} scale={3} />
                <PixelArtView art={STARFISH_SMALL} scale={3} />
              </div>
              <div className="fixed right-0 top-0 -z-10">
                <PixelArtView art={PALM_CORNER} scale={4} className={plant} />
              </div>
              <div className="fixed bottom-0 right-4 -z-10 flex items-end gap-1">
                <PixelArtView art={STARFISH} scale={3} />
                <PixelArtView art={SHORE_ROCKS} scale={3} />
              </div>
            </div>
          )}
          <div className="lg:hidden">
            <div className="fixed -left-2 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={OCEAN_VINE_MOBILE} scale={2} className={sway} />
            </div>
            <div className="fixed right-0 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={PALM_CORNER} scale={2} className={plant} />
            </div>
          </div>
        </div>,
        host,
      )}
      {/* Celular: concha e estrela-do-mar em cima da barra inferior. */}
      <div className="lg:hidden">
        <div className="fixed left-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={SHELL_SMALL} scale={3} />
          <PixelArtView art={STARFISH_SMALL} scale={2} />
        </div>
        <div className="fixed right-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={STARFISH_SMALL} scale={2} />
          <PixelArtView art={SHELL_SMALL} scale={3} />
        </div>
      </div>
    </>
  )
}

// Moonlight: folhas e estrelinhas pousadas nos cards, um lampião em pé num
// card a cada oito e uma flor-da-lua no pé da sidebar.
const MOON_LANDINGS = [MOON_LEAF_ART, STAR_SMALL, MOON_LEAF_LAVENDER_ART, LANTERN, MOONFLOWER]
const MOON_PIECES = { wreath: artDataUri(MOON_WREATH), sprig: artDataUri(MOON_SPRIG) }

function MoonlightDecor() {
  const reduceMotion = useReducedMotion()
  const background = useGameStore((s) => Boolean(s.profile?.themeBackground))
  useLandings('moonlight', MOON_LANDINGS)
  usePieces(MOON_PIECES)
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Lua, estrelas, nuvens, vaga-lumes e o gato presos à paisagem. */}
      {background && <MoonlightScene still={Boolean(reduceMotion)} />}
      <MoonlightOrnaments still={Boolean(reduceMotion)} />
    </div>
  )
}

// Galho no canto, samambaia, lampião e flores-da-lua,
// atrás do conteúdo. Só o lampião e a flor do celular ficam por cima, na
// barra inferior.
function MoonlightOrnaments({ still }: { still: boolean }) {
  const host = useAppBg()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  if (!host) return null
  const plant = still ? undefined : 'decor-plant'
  const glow = still ? 'decor-glow-still decor-glow-warm' : 'decor-glow decor-glow-warm'
  return (
    <>
      {createPortal(
        <div aria-hidden data-moonlight-ornaments className="pointer-events-none -z-10">
          {sidebarRight !== null && (
            <div className="hidden lg:block">
              <div className="fixed bottom-0 -z-10 flex items-end gap-1" style={{ left: sidebarRight + 4 }}>
                <PixelArtView art={MOON_FERN} scale={3} className={plant} />
                <PixelArtView art={LANTERN} scale={3} className={glow} />
                <PixelArtView art={MOONFLOWER} scale={3} />
              </div>
              <div className="fixed right-0 top-0 -z-10">
                <PixelArtView art={MOON_BRANCH} scale={4} className={plant} />
              </div>
              <div className="fixed bottom-0 right-4 -z-10 flex items-end gap-1">
                <PixelArtView art={MOONFLOWER} scale={3} />
                <PixelArtView art={MOON_FERN} scale={3} className={plant} />
              </div>
            </div>
          )}
          <div className="lg:hidden">
            <div className="fixed right-0 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={MOON_BRANCH} scale={2} className={plant} />
            </div>
          </div>
        </div>,
        host,
      )}
      {/* Celular: lampião e flor-da-lua em cima da barra inferior. */}
      <div className="lg:hidden">
        <div className="fixed left-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={LANTERN} scale={2} className={glow} />
          <PixelArtView art={MOONFLOWER} scale={2} />
        </div>
        <div className="fixed right-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={MOONFLOWER} scale={2} />
          <PixelArtView art={LANTERN} scale={2} className={glow} />
        </div>
      </div>
    </>
  )
}

// Espaço sideral: estrelinhas e asteroides pousados nos cards, um foguetinho
// em pé num card a cada oito e um asteroide no pé da sidebar.
const SPACE_LANDINGS = [SPACE_STAR_ART, ASTEROID_SMALL, SPACE_STAR_ART, ROCKET, ASTEROID_SMALL]
const SPACE_PIECES = { wreath: artDataUri(SPACE_WREATH), sprig: artDataUri(SPACE_SPRIG) }

function SpaceDecor() {
  const reduceMotion = useReducedMotion()
  const background = useGameStore((s) => Boolean(s.profile?.themeBackground))
  useLandings('space', SPACE_LANDINGS)
  usePieces(SPACE_PIECES)
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Planeta, estrelas, nebulosa e visitantes presos à paisagem. */}
      {background && <SpaceScene still={Boolean(reduceMotion)} />}
      <SpaceOrnaments still={Boolean(reduceMotion)} />
    </div>
  )
}

// Satélite no alto, planetinha com anel no canto, foguete e asteroides no
// chão, atrás do conteúdo. Só os asteroides do celular ficam por cima, na
// barra inferior.
function SpaceOrnaments({ still }: { still: boolean }) {
  const host = useAppBg()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  if (!host) return null
  const float = still ? undefined : 'decor-plant'
  return (
    <>
      {createPortal(
        <div aria-hidden data-space-ornaments className="pointer-events-none -z-10">
          {sidebarRight !== null && (
            <div className="hidden lg:block">
              {/* Satélite acima do painel de detalhe, longe dos títulos da lista. */}
              <div className="fixed top-4 -z-10" style={{ left: sidebarRight + 440 }}>
                <PixelArtView art={SATELLITE} scale={3} className={float} />
              </div>
              <div className="fixed bottom-0 -z-10 flex items-end gap-1" style={{ left: sidebarRight + 4 }}>
                <PixelArtView art={ASTEROID} scale={3} />
                <PixelArtView art={ROCKET} scale={3} />
                <PixelArtView art={ASTEROID_SMALL} scale={3} />
              </div>
              <div className="fixed right-3 top-3 -z-10">
                <PixelArtView art={RINGED_PLANET} scale={4} className={float} />
              </div>
              <div className="fixed bottom-1 right-4 -z-10 flex items-end gap-2">
                <PixelArtView art={ASTEROID_SMALL} scale={3} />
                <PixelArtView art={ASTEROID} scale={3} />
              </div>
            </div>
          )}
          <div className="lg:hidden">
            <div className="fixed -right-3 -z-10" style={{ top: 'calc(env(safe-area-inset-top) + 2px)' }}>
              <PixelArtView art={RINGED_PLANET} scale={2} className={float} />
            </div>
          </div>
        </div>,
        host,
      )}
      {/* Celular: asteroides e estrelinha em cima da barra inferior. */}
      <div className="lg:hidden">
        <div className="fixed left-2 z-30 flex items-end gap-1" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={ASTEROID_SMALL} scale={3} />
          <PixelArtView art={SPACE_STAR_ART} scale={2} />
        </div>
        <div className="fixed right-2 z-30 flex items-end gap-1" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={SPACE_STAR_ART} scale={2} />
          <PixelArtView art={ASTEROID} scale={2} />
        </div>
      </div>
    </>
  )
}

// Sonhos: folhas e borboletinhas pousadas nos cards, um cogumelo luminoso em
// pé num card a cada oito e um cogumelinho no pé da sidebar.
const DREAM_LANDINGS = [DREAM_LEAF_ART, BUTTERFLY_ART, DREAM_LEAF_VIOLET_ART, DREAM_MUSHROOM, DREAM_MUSHROOM_SMALL]
const DREAM_PIECES = { wreath: artDataUri(DREAM_WREATH), sprig: artDataUri(DREAM_SPRIG) }
const DREAM_VINE_LEFT = vineArt(46, 2, DREAM_VINE)

function DreamsDecor() {
  const reduceMotion = useReducedMotion()
  const background = useGameStore((s) => Boolean(s.profile?.themeBackground))
  useLandings('dreams', DREAM_LANDINGS)
  usePieces(DREAM_PIECES)
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Luz do caminho, borboletas, cogumelos e luzinhas presos à paisagem. */}
      {background && <DreamsScene still={Boolean(reduceMotion)} />}
      <DreamsOrnaments still={Boolean(reduceMotion)} />
    </div>
  )
}

// Trepadeira com florzinhas de luz, galho no canto, samambaia azul e
// cogumelos luminosos, atrás do conteúdo. Só os cogumelinhos do celular ficam
// por cima, na barra inferior.
function DreamsOrnaments({ still }: { still: boolean }) {
  const host = useAppBg()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  if (!host) return null
  const sway = still ? undefined : 'decor-vine'
  const plant = still ? undefined : 'decor-plant'
  const blue = still ? 'decor-glow-still decor-glow-teal' : 'decor-glow decor-glow-teal'
  const violet = still ? 'decor-glow-still decor-glow-lilac' : 'decor-glow decor-glow-lilac'
  return (
    <>
      {createPortal(
        <div aria-hidden data-dreams-ornaments className="pointer-events-none -z-10">
          {sidebarRight !== null && (
            <div className="hidden lg:block">
              <div className="fixed top-0 -z-10" style={{ left: sidebarRight - 13 }}>
                <PixelArtView art={DREAM_VINE_LEFT} scale={3} className={sway} />
              </div>
              <div className="fixed bottom-0 -z-10 flex items-end gap-1" style={{ left: sidebarRight + 4 }}>
                <PixelArtView art={DREAM_FERN} scale={3} className={plant} />
                <PixelArtView art={DREAM_MUSHROOM} scale={3} className={blue} />
                <PixelArtView art={DREAM_MUSHROOM_SMALL_VIOLET} scale={3} className={violet} />
              </div>
              <div className="fixed right-0 top-0 -z-10">
                <PixelArtView art={DREAM_BRANCH} scale={4} className={plant} />
              </div>
              <div className="fixed bottom-0 right-4 -z-10 flex items-end gap-1">
                <PixelArtView art={DREAM_MUSHROOM_SMALL} scale={3} className={blue} />
                <PixelArtView art={DREAM_MUSHROOM_VIOLET} scale={3} className={violet} />
                <PixelArtView art={DREAM_FERN} scale={3} className={plant} />
              </div>
            </div>
          )}
          <div className="lg:hidden">
            <div className="fixed right-0 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={DREAM_BRANCH} scale={2} className={plant} />
            </div>
          </div>
        </div>,
        host,
      )}
      {/* Celular: cogumelinhos luminosos em cima da barra inferior. */}
      <div className="lg:hidden">
        <div className="fixed left-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={DREAM_MUSHROOM_SMALL} scale={3} className={blue} />
          <PixelArtView art={DREAM_MUSHROOM_SMALL_VIOLET} scale={2} className={violet} />
        </div>
        <div className="fixed right-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={DREAM_MUSHROOM_SMALL_VIOLET} scale={2} className={violet} />
          <PixelArtView art={DREAM_MUSHROOM_SMALL} scale={3} className={blue} />
        </div>
      </div>
    </>
  )
}

// Jardim lo-fi: folhas e florzinhas pousadas nos cards, um lampião em pé num
// card a cada oito e um vasinho no pé da sidebar.
const GARDEN_LANDINGS = [GARDEN_LEAF_ART, GARDEN_FLOWER_ART, GARDEN_PETAL_ART, LANTERN, FLOWER_POT_SMALL]
const GARDEN_PIECES = { wreath: artDataUri(GARDEN_WREATH), sprig: artDataUri(GARDEN_SPRIG) }
const GARDEN_VINE_LEFT = vineArt(46, 5, GARDEN_VINE)

function LofiGardenDecor() {
  const reduceMotion = useReducedMotion()
  const background = useGameStore((s) => Boolean(s.profile?.themeBackground))
  useLandings('lofi_garden', GARDEN_LANDINGS)
  usePieces(GARDEN_PIECES)
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Janela, lanternas, fontes e vaga-lumes presos à paisagem. */}
      {background && <LofiGardenScene still={Boolean(reduceMotion)} />}
      <LofiGardenOrnaments still={Boolean(reduceMotion)} />
    </div>
  )
}

// Trepadeira com florzinhas, galho florido no canto, samambaia, vasos de
// flores e um lampião, atrás do conteúdo. Só os vasinhos e o lampião do
// celular ficam por cima, na barra inferior.
function LofiGardenOrnaments({ still }: { still: boolean }) {
  const host = useAppBg()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  if (!host) return null
  const sway = still ? undefined : 'decor-vine'
  const plant = still ? undefined : 'decor-plant'
  const glow = still ? 'decor-glow-still decor-glow-warm' : 'decor-glow decor-glow-warm'
  return (
    <>
      {createPortal(
        <div aria-hidden data-lofi-ornaments className="pointer-events-none -z-10">
          {sidebarRight !== null && (
            <div className="hidden lg:block">
              <div className="fixed top-0 -z-10" style={{ left: sidebarRight - 13 }}>
                <PixelArtView art={GARDEN_VINE_LEFT} scale={3} className={sway} />
              </div>
              <div className="fixed bottom-0 -z-10 flex items-end gap-1" style={{ left: sidebarRight + 4 }}>
                <PixelArtView art={GARDEN_FERN} scale={3} className={plant} />
                <PixelArtView art={FLOWER_POT} scale={3} />
                <PixelArtView art={LANTERN} scale={3} className={glow} />
              </div>
              <div className="fixed right-0 top-0 -z-10">
                <PixelArtView art={GARDEN_BRANCH} scale={4} className={plant} />
              </div>
              <div className="fixed bottom-0 right-4 -z-10 flex items-end gap-1">
                <PixelArtView art={FLOWER_POT_SMALL} scale={3} />
                <PixelArtView art={FLOWER_POT} scale={3} />
                <PixelArtView art={GARDEN_FERN} scale={3} className={plant} />
              </div>
            </div>
          )}
          <div className="lg:hidden">
            <div className="fixed right-0 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={GARDEN_BRANCH} scale={2} className={plant} />
            </div>
          </div>
        </div>,
        host,
      )}
      {/* Celular: vasinho e lampião em cima da barra inferior. */}
      <div className="lg:hidden">
        <div className="fixed left-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={FLOWER_POT_SMALL} scale={3} />
          <PixelArtView art={LANTERN} scale={2} className={glow} />
        </div>
        <div className="fixed right-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={LANTERN} scale={2} className={glow} />
          <PixelArtView art={FLOWER_POT_SMALL} scale={3} />
        </div>
      </div>
    </>
  )
}

// Lar do dragão: folhas e vaga-lumes pousados nos cards, um ovo de dragão em
// pé num card a cada oito e um cogumelinho no pé da sidebar.
const LAIR_LANDINGS = [LAIR_LEAF_ART, FIREFLY_DOT, LAIR_LEAF_LIME_ART, DRAGON_EGG, LAIR_MUSHROOM_SMALL]
const LAIR_PIECES = { wreath: artDataUri(LAIR_WREATH), sprig: artDataUri(LAIR_SPRIG) }
const LAIR_VINE_LEFT = vineArt(46, 3, LAIR_VINE)

function DragonLairDecor() {
  const reduceMotion = useReducedMotion()
  const background = useGameStore((s) => Boolean(s.profile?.themeBackground))
  useLandings('dragon_lair', LAIR_LANDINGS)
  usePieces(LAIR_PIECES)
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Olhos do dragão, clareira, vaga-lumes e o dragãozinho presos à paisagem. */}
      {background && <DragonLairScene still={Boolean(reduceMotion)} />}
      <DragonLairOrnaments still={Boolean(reduceMotion)} />
    </div>
  )
}

// Trepadeira com florzinhas que brilham, galho no canto, samambaia, cogumelos
// e um ovo de dragão, atrás do conteúdo. Só os cogumelinhos e o ovo do
// celular ficam por cima, na barra inferior.
function DragonLairOrnaments({ still }: { still: boolean }) {
  const host = useAppBg()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  if (!host) return null
  const sway = still ? undefined : 'decor-vine'
  const plant = still ? undefined : 'decor-plant'
  return (
    <>
      {createPortal(
        <div aria-hidden data-dragon-ornaments className="pointer-events-none -z-10">
          {sidebarRight !== null && (
            <div className="hidden lg:block">
              <div className="fixed top-0 -z-10" style={{ left: sidebarRight - 13 }}>
                <PixelArtView art={LAIR_VINE_LEFT} scale={3} className={sway} />
              </div>
              <div className="fixed bottom-0 -z-10 flex items-end gap-1" style={{ left: sidebarRight + 4 }}>
                <PixelArtView art={LAIR_FERN} scale={3} className={plant} />
                <PixelArtView art={LAIR_MUSHROOM} scale={3} />
                <PixelArtView art={DRAGON_EGG} scale={3} />
              </div>
              <div className="fixed right-0 top-0 -z-10">
                <PixelArtView art={LAIR_BRANCH} scale={4} className={plant} />
              </div>
              <div className="fixed bottom-0 right-4 -z-10 flex items-end gap-1">
                <PixelArtView art={LAIR_MUSHROOM_SMALL} scale={3} />
                <PixelArtView art={LAIR_MUSHROOM} scale={3} />
                <PixelArtView art={LAIR_FERN} scale={3} className={plant} />
              </div>
            </div>
          )}
          <div className="lg:hidden">
            <div className="fixed right-0 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={LAIR_BRANCH} scale={2} className={plant} />
            </div>
          </div>
        </div>,
        host,
      )}
      {/* Celular: cogumelinho e ovo de dragão em cima da barra inferior. */}
      <div className="lg:hidden">
        <div className="fixed left-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={LAIR_MUSHROOM_SMALL} scale={3} />
          <PixelArtView art={DRAGON_EGG} scale={2} />
        </div>
        <div className="fixed right-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={DRAGON_EGG} scale={2} />
          <PixelArtView art={LAIR_MUSHROOM_SMALL} scale={3} />
        </div>
      </div>
    </>
  )
}

// Laboratório do alquimista: folhas de hera, brilhos e frascos pousados nos
// cards, um frasco em pé num card a cada oito e um frasquinho no pé da sidebar.
const ALCH_LANDINGS = [ALCH_LEAF_ART, SPARKLE_GREEN_ART, POTION_SMALL_GREEN, POTION_GREEN, POTION_SMALL_PURPLE]
const ALCH_PIECES = { wreath: artDataUri(ALCH_WREATH), sprig: artDataUri(ALCH_SPRIG) }
const ALCH_VINE_LEFT = vineArt(46, 5, ALCH_VINE)

function AlchemistLabDecor() {
  const reduceMotion = useReducedMotion()
  const background = useGameStore((s) => Boolean(s.profile?.themeBackground))
  useLandings('alchemist_lab', ALCH_LANDINGS)
  usePieces(ALCH_PIECES)
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Lanternas, vapor dos caldeirões, frascos e faíscas presos à paisagem. */}
      {background && <AlchemistLabScene still={Boolean(reduceMotion)} />}
      <AlchemistLabOrnaments still={Boolean(reduceMotion)} />
    </div>
  )
}

// Hera com florzinhas lilás junto da sidebar, galho no canto, livros,
// caldeirão e frascos no chão, atrás do conteúdo. Só os frasquinhos do
// celular ficam por cima, na barra inferior.
function AlchemistLabOrnaments({ still }: { still: boolean }) {
  const host = useAppBg()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  if (!host) return null
  const sway = still ? undefined : 'decor-vine'
  const plant = still ? undefined : 'decor-plant'
  return (
    <>
      {createPortal(
        <div aria-hidden data-alchemist-ornaments className="pointer-events-none -z-10">
          {sidebarRight !== null && (
            <div className="hidden lg:block">
              <div className="fixed top-0 -z-10" style={{ left: sidebarRight - 13 }}>
                <PixelArtView art={ALCH_VINE_LEFT} scale={3} className={sway} />
              </div>
              <div className="fixed bottom-0 -z-10 flex items-end gap-1" style={{ left: sidebarRight + 4 }}>
                <PixelArtView art={BOOK_STACK} scale={3} />
                <PixelArtView art={POTION_GREEN} scale={3} />
                <PixelArtView art={POTION_SMALL_AMBER} scale={3} />
              </div>
              <div className="fixed right-0 top-0 -z-10">
                <PixelArtView art={ALCH_BRANCH} scale={4} className={plant} />
              </div>
              <div className="fixed bottom-0 right-4 -z-10 flex items-end gap-1">
                <PixelArtView art={POTION_SMALL_PURPLE} scale={3} />
                <PixelArtView art={CAULDRON_SMALL} scale={4} />
                <PixelArtView art={POTION_RED} scale={3} />
                <PixelArtView art={POTION_PURPLE} scale={3} />
              </div>
            </div>
          )}
          <div className="lg:hidden">
            <div className="fixed right-0 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={ALCH_BRANCH} scale={2} className={plant} />
            </div>
          </div>
        </div>,
        host,
      )}
      {/* Celular: frasquinhos em cima da barra inferior. */}
      <div className="lg:hidden">
        <div className="fixed left-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={POTION_SMALL_GREEN} scale={3} />
          <PixelArtView art={POTION_SMALL_AMBER} scale={2} />
        </div>
        <div className="fixed right-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={POTION_SMALL_PURPLE} scale={2} />
          <PixelArtView art={POTION_SMALL_GREEN} scale={3} />
        </div>
      </div>
    </>
  )
}

// Vila do reino: folhas, flores amarelas e moedas pousadas nos cards, um
// escudo em pé num card a cada oito e uma florzinha no pé da sidebar.
const VILLAGE_LANDINGS = [VILLAGE_LEAF_ART, COIN, VILLAGE_LEAF_GOLD_ART, SHIELD_SMALL, YELLOW_FLOWER]
const VILLAGE_PIECES = { wreath: artDataUri(VILLAGE_WREATH), sprig: artDataUri(VILLAGE_SPRIG) }
const VILLAGE_VINE_LEFT = vineArt(46, 7, VILLAGE_VINE)

function KingdomVillageDecor() {
  const reduceMotion = useReducedMotion()
  const background = useGameStore((s) => Boolean(s.profile?.themeBackground))
  useLandings('kingdom_village', VILLAGE_LANDINGS)
  usePieces(VILLAGE_PIECES)
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Lampiões, janelas, estrelas e a rua de pedra presos à paisagem. */}
      {background && <KingdomVillageScene still={Boolean(reduceMotion)} />}
      <KingdomVillageOrnaments still={Boolean(reduceMotion)} />
    </div>
  )
}

// Hera com florzinhas amarelas junto da sidebar, galho no canto, moitas,
// barril e lampião no chão, atrás do conteúdo. Só o barril e as flores do
// celular ficam por cima, na barra inferior.
function KingdomVillageOrnaments({ still }: { still: boolean }) {
  const host = useAppBg()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  if (!host) return null
  const sway = still ? undefined : 'decor-vine'
  const plant = still ? undefined : 'decor-plant'
  return (
    <>
      {createPortal(
        <div aria-hidden data-village-ornaments className="pointer-events-none -z-10">
          {sidebarRight !== null && (
            <div className="hidden lg:block">
              <div className="fixed top-0 -z-10" style={{ left: sidebarRight - 13 }}>
                <PixelArtView art={VILLAGE_VINE_LEFT} scale={3} className={sway} />
              </div>
              <div className="fixed bottom-0 -z-10 flex items-end gap-1" style={{ left: sidebarRight + 4 }}>
                <PixelArtView art={VILLAGE_FERN} scale={3} className={plant} />
                <PixelArtView art={BARREL} scale={4} />
                <PixelArtView art={YELLOW_FLOWER} scale={3} className={plant} />
              </div>
              <div className="fixed right-0 top-0 -z-10">
                <PixelArtView art={VILLAGE_BRANCH} scale={4} className={plant} />
              </div>
              <div className="fixed bottom-0 right-4 -z-10 flex items-end gap-1">
                <PixelArtView art={YELLOW_FLOWER} scale={3} className={plant} />
                <PixelArtView art={LANTERN} scale={4} />
                <PixelArtView art={BARREL} scale={4} />
                <PixelArtView art={VILLAGE_FERN} scale={3} className={plant} />
              </div>
            </div>
          )}
          <div className="lg:hidden">
            <div className="fixed right-0 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={VILLAGE_BRANCH} scale={2} className={plant} />
            </div>
          </div>
        </div>,
        host,
      )}
      {/* Celular: barril e florzinha em cima da barra inferior. */}
      <div className="lg:hidden">
        <div className="fixed left-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={BARREL} scale={2} />
          <PixelArtView art={YELLOW_FLOWER} scale={2} />
        </div>
        <div className="fixed right-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={YELLOW_FLOWER} scale={2} />
          <PixelArtView art={BARREL} scale={2} />
        </div>
      </div>
    </>
  )
}

// Trem na floresta: folhas de pinheiro e florzinhas laranja pousadas nos
// cards, uma lanterna de ferrovia em pé num card a cada oito.
const TRAIN_LANDINGS = [TRAIN_LEAF_ART, ORANGE_FLOWER, TRAIN_LEAF_DARK_ART, RAIL_LANTERN, ORANGE_FLOWER]
const TRAIN_PIECES = { wreath: artDataUri(TRAIN_WREATH), sprig: artDataUri(TRAIN_SPRIG) }
const TRAIN_VINE_LEFT = vineArt(46, 9, TRAIN_VINE)

function ForestTrainDecor() {
  const reduceMotion = useReducedMotion()
  const background = useGameStore((s) => Boolean(s.profile?.themeBackground))
  useLandings('forest_train', TRAIN_LANDINGS)
  usePieces(TRAIN_PIECES)
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Farol, postes, neblina, poça e passarinhos presos à paisagem. */}
      {background && <ForestTrainScene still={Boolean(reduceMotion)} />}
      <ForestTrainOrnaments still={Boolean(reduceMotion)} />
    </div>
  )
}

// Trepadeira com florzinhas laranja junto da sidebar, galho de pinheiro no
// canto, samambaias, troncos e lanterna de ferrovia no chão, atrás do
// conteúdo. Só o tronquinho e as flores do celular ficam por cima, na barra.
function ForestTrainOrnaments({ still }: { still: boolean }) {
  const host = useAppBg()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  if (!host) return null
  const sway = still ? undefined : 'decor-vine'
  const plant = still ? undefined : 'decor-plant'
  return (
    <>
      {createPortal(
        <div aria-hidden data-train-ornaments className="pointer-events-none -z-10">
          {sidebarRight !== null && (
            <div className="hidden lg:block">
              <div className="fixed top-0 -z-10" style={{ left: sidebarRight - 13 }}>
                <PixelArtView art={TRAIN_VINE_LEFT} scale={3} className={sway} />
              </div>
              <div className="fixed bottom-0 -z-10 flex items-end gap-1" style={{ left: sidebarRight + 4 }}>
                <PixelArtView art={TRAIN_FERN} scale={3} className={plant} />
                <PixelArtView art={LOG} scale={3} />
                <PixelArtView art={ORANGE_FLOWER} scale={3} className={plant} />
              </div>
              <div className="fixed right-0 top-0 -z-10">
                <PixelArtView art={TRAIN_BRANCH} scale={4} className={plant} />
              </div>
              <div className="fixed bottom-0 right-4 -z-10 flex items-end gap-1">
                <PixelArtView art={ORANGE_FLOWER} scale={3} className={plant} />
                <PixelArtView art={RAIL_LANTERN} scale={4} />
                <PixelArtView art={LOG} scale={3} />
                <PixelArtView art={TRAIN_FERN} scale={3} className={plant} />
              </div>
            </div>
          )}
          <div className="lg:hidden">
            <div className="fixed right-0 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={TRAIN_BRANCH} scale={2} className={plant} />
            </div>
          </div>
        </div>,
        host,
      )}
      {/* Celular: tronquinho e florzinha em cima da barra inferior. */}
      <div className="lg:hidden">
        <div className="fixed left-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={LOG} scale={2} />
          <PixelArtView art={ORANGE_FLOWER} scale={2} />
        </div>
        <div className="fixed right-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={ORANGE_FLOWER} scale={2} />
          <PixelArtView art={RAIL_LANTERN} scale={2} />
        </div>
      </div>
    </>
  )
}

// Torre do mago: folhas, flores lilás e brilhos pousados nos cards, um livro
// de feitiços em pé num card a cada oito.
const TOWER_LANDINGS = [TOWER_LEAF_ART, LILAC_FLOWER, LILAC_SPARKLE, SPELLBOOK, LILAC_FLOWER]
const TOWER_PIECES = { wreath: artDataUri(TOWER_WREATH), sprig: artDataUri(TOWER_SPRIG) }
const TOWER_VINE_LEFT = vineArt(46, 11, TOWER_VINE)

function WizardTowerDecor() {
  const reduceMotion = useReducedMotion()
  const background = useGameStore((s) => Boolean(s.profile?.themeBackground))
  useLandings('wizard_tower', TOWER_LANDINGS)
  usePieces(TOWER_PIECES)
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Aura, janelas, faíscas, flores, rio e nuvens presos à paisagem. */}
      {background && <WizardTowerScene still={Boolean(reduceMotion)} />}
      <WizardTowerOrnaments still={Boolean(reduceMotion)} />
    </div>
  )
}

// Trepadeira junto da sidebar, galho no canto, samambaias, flores lilás,
// pedras e o livro de feitiços no chão, atrás do conteúdo. Só as flores e o
// livro do celular ficam por cima, na barra inferior.
function WizardTowerOrnaments({ still }: { still: boolean }) {
  const host = useAppBg()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  if (!host) return null
  const sway = still ? undefined : 'decor-vine'
  const plant = still ? undefined : 'decor-plant'
  return (
    <>
      {createPortal(
        <div aria-hidden data-tower-ornaments className="pointer-events-none -z-10">
          {sidebarRight !== null && (
            <div className="hidden lg:block">
              <div className="fixed top-0 -z-10" style={{ left: sidebarRight - 13 }}>
                <PixelArtView art={TOWER_VINE_LEFT} scale={3} className={sway} />
              </div>
              <div className="fixed bottom-0 -z-10 flex items-end gap-1" style={{ left: sidebarRight + 4 }}>
                <PixelArtView art={TOWER_FERN} scale={3} className={plant} />
                <PixelArtView art={LILAC_FLOWER} scale={4} className={plant} />
                <PixelArtView art={STONE_SMALL} scale={4} />
              </div>
              <div className="fixed right-0 top-0 -z-10">
                <PixelArtView art={TOWER_BRANCH} scale={4} className={plant} />
              </div>
              <div className="fixed bottom-0 right-4 -z-10 flex items-end gap-1">
                <PixelArtView art={LILAC_FLOWER} scale={4} className={plant} />
                <PixelArtView art={SPELLBOOK} scale={4} />
                <PixelArtView art={STONE_SMALL} scale={4} />
                <PixelArtView art={TOWER_FERN} scale={3} className={plant} />
              </div>
            </div>
          )}
          <div className="lg:hidden">
            <div className="fixed right-0 -z-10" style={{ top: 'env(safe-area-inset-top)' }}>
              <PixelArtView art={TOWER_BRANCH} scale={2} className={plant} />
            </div>
          </div>
        </div>,
        host,
      )}
      {/* Celular: flores e livro em cima da barra inferior. */}
      <div className="lg:hidden">
        <div className="fixed left-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={LILAC_FLOWER} scale={3} />
          <PixelArtView art={STONE_SMALL} scale={2} />
        </div>
        <div className="fixed right-2 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={SPELLBOOK} scale={2} />
          <PixelArtView art={LILAC_FLOWER} scale={3} />
        </div>
      </div>
    </>
  )
}

// Coruja num galho que pisca de vez em quando (os olhos fechados por cima).
function Owl({ scale, still }: { scale: number; still: boolean }) {
  return (
    <div data-decor-owl className="relative">
      <PixelArtView art={OWL} scale={scale} />
      {!still && <PixelArtView art={OWL_BLINK} scale={scale} className="decor-blink absolute inset-0" />}
    </div>
  )
}

interface Firefly {
  id: number
  x: number
  y: number
  dx: number
  dy: number
  drift: number
  pulse: number
  delay: number
}

// Vaga-lumes que vagam devagar e acendem e apagam, sempre os mesmos durante
// a visita (6 no computador, 4 no celular).
function Fireflies() {
  const [flies] = useState<Firefly[]>(() =>
    Array.from({ length: window.innerWidth >= 1024 ? 6 : 4 }, (_, id) => ({
      id,
      x: 8 + Math.random() * 84,
      y: 30 + Math.random() * 55,
      dx: (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 60),
      dy: -(20 + Math.random() * 50),
      drift: 14 + Math.random() * 12,
      pulse: 2.6 + Math.random() * 2,
      delay: -Math.random() * 20,
    })),
  )
  return (
    <>
      {flies.map((fly) => (
        <div
          key={fly.id}
          data-firefly
          className="decor-firefly-path fixed z-30"
          style={
            {
              left: `${fly.x}vw`,
              top: `${fly.y}vh`,
              '--fx': `${fly.dx}px`,
              '--fy': `${fly.dy}px`,
              '--drift-time': `${fly.drift}s`,
              animationDelay: `${fly.delay}s`,
            } as React.CSSProperties
          }
        >
          <span className="decor-firefly" style={{ '--pulse': `${fly.pulse}s`, animationDelay: `${fly.delay}s` } as React.CSSProperties} />
        </div>
      ))}
    </>
  )
}

// Altura da barra inferior no celular (inclui a área segura do iPhone).
function useTabBarHeight(): number {
  const [height, setHeight] = useState(64)
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>('[data-tab-bar]')
    if (!bar) return
    const update = () => setHeight(bar.offsetHeight || 64)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(bar)
    return () => observer.disconnect()
  }, [])
  return height
}

// Borda direita da sidebar no desktop (muda ao recolher e expandir).
function useSidebarRight(): number | null {
  const [right, setRight] = useState<number | null>(null)
  useEffect(() => {
    const sidebar = document.querySelector<HTMLElement>('[data-sidebar]')
    if (!sidebar) return
    const update = () => setRight(sidebar.offsetWidth > 0 ? sidebar.getBoundingClientRect().right : null)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(sidebar)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])
  return right
}

interface FallingLeaf {
  id: number
  x: number
  leaf: number
  duration: number
  drift: number
  scale: number
}

// Uma folha cai a cada 6 a 14 s, no máximo 3 ao mesmo tempo. Com a aba
// escondida, não cai nada.
function FallingLeaves({ kinds }: { kinds: number[] }) {
  const [leaves, setLeaves] = useState<FallingLeaf[]>([])
  useEffect(() => {
    let timer = 0
    let next = 1
    const spawn = () => {
      if (!document.hidden) {
        const id = next++
        setLeaves((current) =>
          current.length >= 3
            ? current
            : [...current, { id, x: 4 + Math.random() * 90, leaf: kinds[Math.floor(Math.random() * kinds.length)]!, duration: 9 + Math.random() * 6, drift: 18 + Math.random() * 30, scale: Math.random() < 0.5 ? 2 : 3 }],
        )
      }
      timer = window.setTimeout(spawn, 6000 + Math.random() * 8000)
    }
    timer = window.setTimeout(spawn, 2500)
    return () => window.clearTimeout(timer)
  }, [kinds])
  return (
    <>
      {leaves.map((item) => (
        <div
          key={item.id}
          data-falling-leaf
          className="decor-fall fixed top-0 z-30"
          style={{ left: `${item.x}vw`, '--fall': `${item.duration}s` } as React.CSSProperties}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setLeaves((current) => current.filter((leaf) => leaf.id !== item.id))
          }}
        >
          <div className="decor-sway" style={{ '--drift': `${item.drift}px` } as React.CSSProperties}>
            <div className="decor-flutter" style={{ '--flutter': `${1.4 + (item.id % 3) * 0.5}s` } as React.CSSProperties}>
              <PixelArtView art={leafArt(item.leaf)} scale={item.scale} />
            </div>
          </div>
        </div>
      ))}
    </>
  )
}
