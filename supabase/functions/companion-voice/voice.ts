// Pede ao Gemini a "voz do dia" do companheiro: variações das falas-modelo na
// personalidade de cada um. Sem nada de Deno aqui, para dar para testar no Node.
// A IA só recebe os modelos com marcadores ({tarefa}, {xp}…): nada de títulos
// de tarefas, nomes ou outros dados do usuário (exigência do plano grátis).

// O segundo modelo é a reserva quando o primeiro está sobrecarregado ou no limite.
export const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']

export type Templates = Record<string, string[]>

// Personalidade de cada companheiro: jeito de falar, imagens e expressões.
const PERSONAS: Record<string, { name: string; persona: string }> = {
  broto: {
    name: 'Broto',
    persona: 'um brotinho de planta, pequeno, gentil e curioso. Fala com encanto pelas coisas simples, com imagens de sol, chuva, raízes, sementes e folhas novas. Comemora cada avanço como "mais uma folhinha!". Frases bem curtas, às vezes com uma exclamação animada.',
  },
  musgo: {
    name: 'Musgo',
    persona: 'um mago velho e sereno, de chapéu estrelado. Fala devagar, com calma e sabedoria, usando imagens de feitiços, grimórios, poções, runas e constelações. Às vezes começa com "Hum…" ou menciona o que "os astros" dizem. Chama o usuário de "aprendiz".',
  },
  brasa: {
    name: 'Brasa',
    persona: 'uma aventureira enérgica de capuz de raposa. Fala com entusiasmo e pressa boa, com imagens de trilhas, mapas, mochila, bússola, fogueira e acampamento. Às vezes diz "Bora!" ou "Pé na trilha!".',
  },
  ferro: {
    name: 'Ferro',
    persona: 'um pequeno cavaleiro leal, cortês e um pouco solene, mas carinhoso. Fala de missões, juramentos, escudo, armadura, estandarte e castelo. Às vezes diz "Às ordens!" ou "Por honra!".',
  },
  lume: {
    name: 'Lume',
    persona: 'um mineiro trabalhador, simples e paciente, com lanterna no capacete. Fala de cavar, picareta, túneis, veios de ouro, joias escondidas e luz no caminho. Valoriza o esforço constante: "pedra por pedra".',
  },
  coral: {
    name: 'Coral',
    persona: 'uma pirata bem-humorada de bandana vermelha. Fala de mar, convés, ventos, marés, mapas do tesouro e baús. Às vezes diz "Ahoy!" ou "Ventos a favor!", sem exagerar nas gírias.',
  },
}

const SLOT = /\{(\w+)\}/g
// Marcadores que já trazem a palavra: "{dias} dias" sairia "3 dias dias".
const DOUBLED = /\{(dias|hoje|atrasadas|concluidas|copos)\}\s+(dias?|tarefas?|atrasadas?|conclu[ií]das?|copos?)\b/i
const slotsOf = (text: string) => [...text.matchAll(SLOT)].map((match) => match[1]!)

// Confere o que o app mandou: poucas chaves, curtas, só texto.
export function cleanTemplates(value: unknown): Templates | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const entries = Object.entries(value as Record<string, unknown>)
  if (entries.length === 0 || entries.length > 40) return null
  const templates: Templates = {}
  for (const [key, options] of entries) {
    if (!/^[a-z_]{2,40}$/.test(key) || !Array.isArray(options) || options.length === 0 || options.length > 5) return null
    if (!options.every((option) => typeof option === 'string' && option.length > 0 && option.length <= 200)) return null
    templates[key] = options as string[]
  }
  return templates
}

// Mesma regra do app (validVoiceLine em companionLines.ts).
export function validLine(options: string[], text: unknown): text is string {
  if (typeof text !== 'string' || text.length === 0 || text.length > 200 || /[\n\r]/.test(text)) return false
  const lists = options.map(slotsOf)
  const allowed = [...new Set(lists.flat())]
  const required = allowed.filter((slot) => lists.every((list) => list.includes(slot)))
  const used = slotsOf(text)
  const rest = text.replace(SLOT, '')
  if (rest.includes('{') || rest.includes('}') || DOUBLED.test(text)) return false
  return used.every((slot) => allowed.includes(slot)) && required.every((slot) => used.includes(slot))
}

export function voicePrompt(avatar: string): string {
  const { name, persona } = PERSONAS[avatar] ?? PERSONAS.broto!
  return [
    `Você escreve as falas de ${name}, o companheiro de um app de tarefas no modo game. ${name} é ${persona}.`,
    'Você recebe um JSON: para cada chave, as falas-modelo daquela situação.',
    'Para cada chave, escreva 3 variações novas na voz do personagem, com o mesmo sentido e a mesma informação.',
    'Regras:',
    '- Mantenha os marcadores entre chaves, como {tarefa}, {xp} ou {hoje}, escritos exatamente igual. Use todos os que aparecem em todas as falas-modelo da chave. Não crie marcadores novos.',
    '- Os marcadores são preenchidos depois: {tarefa} vira o título da tarefa entre aspas; {hoje}, {atrasadas}, {dias}, {concluidas} e {copos} já vêm com número e palavra (ex.: "2 tarefas", "3 dias", "4 de 8 copos"); {esperam} vira "espera" ou "esperam"; {bau} já traz a raridade (ex.: "baú raro"), então não repita a raridade.',
    '- Não invente fatos, números, nomes, prazos ou tarefas. Mantenha os convites das falas-modelo (se a fala convida para uma sessão de foco, a variação também convida).',
    '- O personagem fala com o usuário em segunda pessoa ("você") e de si em primeira pessoa ("eu guardei"). Não marque o gênero do usuário (nada de "marujo", "cansado", "pronta"). Revise a concordância e a ortografia.',
    `- Cada fala precisa soar claramente como ${name}, com o jeito e as imagens dele, e não como um assistente genérico.`,
    '- Frases curtas: no máximo 150 caracteres. Uma linha, sem emojis.',
    '- Tom calmo e gentil, sem culpa nem pressão. Português do Brasil com acentuação correta.',
    '- Responda só o JSON com as mesmas chaves, cada uma com uma lista de 3 textos.',
  ].join('\n')
}

// Chama o Gemini e devolve só as variações válidas.
export async function generateVoice(apiKey: string, avatar: string, templates: Templates): Promise<Templates> {
  const keys = Object.keys(templates)
  let response: Response | null = null
  for (const model of GEMINI_MODELS) {
    response = await callGemini(apiKey, model, avatar, templates, keys)
    if (response.ok || (response.status !== 429 && response.status < 500)) break
  }
  if (!response?.ok) throw new Error(`gemini ${response?.status}`)
  const data = await response.json()
  const text = data?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? '').join('') ?? ''
  const parsed = JSON.parse(text) as Record<string, unknown>
  const voice: Templates = {}
  for (const key of keys) {
    const lines = parsed[key]
    if (!Array.isArray(lines)) continue
    const valid = lines.filter((line) => validLine(templates[key]!, line)).slice(0, 5)
    if (valid.length > 0) voice[key] = valid
  }
  return voice
}

function callGemini(apiKey: string, model: string, avatar: string, templates: Templates, keys: string[]) {
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: voicePrompt(avatar) }] },
      contents: [{ role: 'user', parts: [{ text: JSON.stringify(templates) }] }],
      generationConfig: {
        temperature: 0.9,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: Object.fromEntries(keys.map((key) => [key, { type: 'ARRAY', items: { type: 'STRING' } }])),
          required: keys,
        },
      },
    }),
  })
}
