// Voz do dia do companheiro (modo game): o app manda os modelos das falas, com
// marcadores no lugar dos dados, e a função pede ao Gemini variações na
// personalidade do companheiro escolhido. Fica salvo por pessoa e por dia
// (game_companion_voice), no máximo 3 gerações por dia: a chave grátis do
// Gemini tem limite diário por projeto. Chamada pelo próprio usuário com
// supabase.functions.invoke() (JWT da sessão).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { cleanTemplates, generateVoice } from './voice.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY') ?? ''
const MAX_PER_DAY = 3

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

// O dia vem do aparelho (fuso do usuário); só aceita ontem, hoje ou amanhã em UTC.
function validDay(day: unknown): day is string {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const diff = Math.abs(Date.parse(`${day}T12:00:00Z`) - Date.now())
  return Number.isFinite(diff) && diff < 2 * 86_400_000
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return json({ error: 'unauthorized' }, 401)
  const asUser = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: authHeader } } })
  const { data: userData, error: userError } = await asUser.auth.getUser()
  if (userError || !userData.user) return json({ error: 'unauthorized' }, 401)
  const userId = userData.user.id

  const body = (await req.json().catch(() => ({}))) as { day?: unknown; templates?: unknown }
  const templates = cleanTemplates(body.templates)
  if (!validDay(body.day) || !templates) return json({ error: 'invalid' }, 400)
  const day = body.day

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
  const { data: profile } = await admin.from('game_profiles').select('enabled, avatar').eq('user_id', userId).maybeSingle()
  if (!profile?.enabled) return json({ error: 'disabled' }, 403)

  const { data: saved } = await admin.from('game_companion_voice').select('avatar, lines, attempts').eq('user_id', userId).eq('day', day).maybeSingle()
  if (saved && saved.avatar === profile.avatar && Object.keys(saved.lines ?? {}).length > 0) return json({ avatar: saved.avatar, lines: saved.lines })
  if (!GEMINI_API_KEY || (saved?.attempts ?? 0) >= MAX_PER_DAY) return json({ error: 'limit', avatar: saved?.avatar ?? null, lines: saved?.lines ?? null })

  // Conta a tentativa antes de chamar: falhas também gastam a cota do Gemini.
  const attempts = (saved?.attempts ?? 0) + 1
  await admin.from('game_companion_voice').upsert({ user_id: userId, day, avatar: saved?.avatar ?? profile.avatar, lines: saved?.lines ?? {}, attempts })
  try {
    const lines = await generateVoice(GEMINI_API_KEY, profile.avatar, templates)
    if (Object.keys(lines).length === 0) throw new Error('empty')
    await admin.from('game_companion_voice').upsert({ user_id: userId, day, avatar: profile.avatar, lines, attempts })
    // Guarda só os últimos dias.
    await admin.from('game_companion_voice').delete().eq('user_id', userId).lt('day', new Date(Date.parse(`${day}T12:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10))
    return json({ avatar: profile.avatar, lines })
  } catch (error) {
    console.error('companion-voice', error instanceof Error ? error.message : error)
    return json({ error: 'ai', avatar: saved?.avatar ?? null, lines: saved?.lines ?? null })
  }
})
