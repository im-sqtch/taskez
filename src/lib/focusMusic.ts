export const FOCUS_TRACKS = [
  { id: '2-am-debug-loop', title: '2 AM Debug Loop' },
  { id: 'coffee-ring-notebook', title: 'Coffee Ring Notebook' },
  { id: 'chapter-by-lamplight', title: 'Chapter By Lamplight' },
  { id: 'first-coffee-thoughts', title: 'First Coffee Thoughts' },
  { id: 'terminal-rain', title: 'Terminal Rain' },
  { id: 'stacks-of-quiet-books', title: 'Stacks of Quiet Books' },
  { id: 'hour-between-clicks', title: 'Hour Between Clicks' },
  { id: 'cursor-after-midnight', title: 'Cursor After Midnight' },
  { id: 'kettle-before-work', title: 'Kettle Before Work' },
  { id: 'margin-notes-at-dusk', title: 'Margin Notes at Dusk' },
  { id: 'graphite-in-the-quiet', title: 'Graphite in the Quiet' },
  { id: 'dog-eared-pages', title: 'Dog-Eared Pages' },
  { id: 'morning-pages', title: 'Morning Pages' },
  { id: 'stacks-of-quiet-hours', title: 'Stacks of Quiet Hours' },
  { id: 'penciled-sunbeams', title: 'Penciled Sunbeams' },
  { id: 'window-seat-daydream', title: 'Window Seat Daydream' },
  { id: 'dust-on-the-morning-keys', title: 'Dust on the Morning Keys' },
  { id: 'paper-lantern-rain', title: 'Paper Lantern Rain' },
  { id: 'teacup-morning-fog', title: 'Teacup Morning Fog' },
  { id: 'last-train-home', title: 'Last Train Home' },
].map((track) => ({ ...track, src: `/audio/lofi/${track.id}.mp3`, artist: 'Open Lo-Fi · btahir' }))

// Faixas extras, vendidas na loja do modo game (item `music:<id>`). Só
// aparecem no foco para quem usa o modo e comprou.
export type GameTrackRarity = 'common' | 'rare' | 'mystic'
export const GAME_FOCUS_TRACKS = ([
  ['brushstrokes-and-rain', 'Brushstrokes and Rain', 'common', 'Pinceladas e chuva na janela.'],
  ['sunrise-stretch-flow', 'Sunrise Stretch Flow', 'common', 'Para começar a manhã sem pressa.'],
  ['porchlight-golden-hour', 'Porchlight Golden Hour', 'common', 'Fim de tarde na varanda.'],
  ['sunset-offbeat', 'Sunset Offbeat', 'common', 'Batida torta e pôr do sol.'],
  ['fireplace-loop', 'Fireplace Loop', 'common', 'Lareira acesa e lenha estalando.'],
  ['winter-turntable', 'Winter Turntable', 'common', 'Vinil girando num dia frio.'],
  ['moon-through-bamboo', 'Moon Through Bamboo', 'common', 'Lua entre os bambus.'],
  ['deep-space-loop', 'Deep Space Loop', 'common', 'Flutuando longe de tudo.'],
  ['rain-on-the-boulevard', 'Rain on the Boulevard', 'rare', 'Jazz de chuva na avenida.'],
  ['saxophone-in-the-rain', 'Saxophone in the Rain', 'rare', 'Um sax na chuva.'],
  ['temple-at-dawn', 'Temple at Dawn', 'rare', 'Sinos de templo ao amanhecer.'],
  ['rain-off-the-neon-signs', 'Rain Off the Neon Signs', 'rare', 'Chuva escorrendo nos letreiros.'],
  ['elevator-to-the-moon', 'Elevator To the Moon', 'rare', 'Subindo, andar por andar.'],
  ['basement-groove-86', 'Basement Groove 86', 'rare', 'Groove de porão, direto de 86.'],
  ['cafe-da-tarde', 'Café da Tarde', 'mystic', 'Bossa lo-fi com cheiro de café.'],
  ['pixel-quest-save-point', 'Pixel Quest Save Point', 'mystic', 'A música do ponto de salvamento.'],
] as const).map(([id, title, rarity, description]) => ({
  id,
  title,
  rarity: rarity as GameTrackRarity,
  description,
  code: `music:${id}`,
  src: `/audio/lofi/${id}.mp3`,
  artist: 'Open Lo-Fi · btahir',
}))

export type FocusTrack = (typeof FOCUS_TRACKS)[number]
export const ALL_FOCUS_TRACKS: FocusTrack[] = [...FOCUS_TRACKS, ...GAME_FOCUS_TRACKS]

export function focusTrackById(id: string): FocusTrack | undefined {
  return ALL_FOCUS_TRACKS.find((track) => track.id === id)
}

export const FOCUS_MUSIC_SOURCE = 'https://github.com/btahir/open-lofi'

// Faixas disponíveis: as grátis e as compradas na loja do modo game.
export function availableFocusTracks(ownsMusic: (code: string) => boolean): FocusTrack[] {
  return [...FOCUS_TRACKS, ...GAME_FOCUS_TRACKS.filter((track) => ownsMusic(track.code))]
}

export function nextFocusTrack(id: string, direction = 1, tracks: FocusTrack[] = FOCUS_TRACKS): string {
  const index = Math.max(0, tracks.findIndex((track) => track.id === id))
  return tracks[(index + direction + tracks.length) % tracks.length]!.id
}
