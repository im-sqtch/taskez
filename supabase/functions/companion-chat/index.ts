// Conversa livre com o companheiro (modo game). Só para contas com
// game_profiles.ai_chat: as tarefas do usuário vão para o Gemini (plano
// grátis), o que o dono aceitou. Guarda a conversa em game_companion_chat.
// Chamada pelo próprio usuário com supabase.functions.invoke() (JWT da sessão).
// Com { audio, mimeType } no corpo, só transcreve o áudio gravado e devolve
// { text }, sem salvar nada: o usuário revisa e envia como mensagem normal.
// Com { notes }, só guarda falas que o app já mostrou (o "sim" do usuário e o
// "feito" do companheiro depois de Confirmar/Cancelar), sem chamar a IA.
// O companheiro pode pedir uma ação (criar, editar, mandar para a lixeira) no
// workspace atual ({ workspaceId }); quem aplica é o app (ver actions.ts).
import { createClient } from 'npm:@supabase/supabase-js@2'
import type { ActionRefs } from './actions.ts'
import { companionReply, MAX_MESSAGE, type ChatProject, type ChatStatus, type ChatTask, type ChatTurn } from './chat.ts'
import { audioMimeType, transcribeAudio, validAudio } from './transcribe.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY') ?? ''
// Trava de segurança: a cota grátis do Gemini é por projeto. Contas em
// game_ai_unlimited (o dono) não têm limite.
const MAX_PER_DAY = 200

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : 0)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return json({ error: 'unauthorized' }, 401)
  const asUser = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  })
  const { data: userData, error: userError } = await asUser.auth.getUser()
  if (userError || !userData.user) return json({ error: 'unauthorized' }, 401)
  const userId = userData.user.id

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const notes = Array.isArray(body.notes)
    ? (body.notes as { role?: unknown; text?: unknown }[])
        .filter((note) => (note?.role === 'user' || note?.role === 'companion') && text(note.text, 500))
        .slice(0, 4)
        .map((note) => ({
          role: note.role as 'user' | 'companion',
          text: text(note.text, 500),
        }))
    : null
  const transcribing = body.audio !== undefined
  const message = text(body.message, MAX_MESSAGE)
  const today = text(body.today, 10)
  const mimeType = audioMimeType(body.mimeType)
  if (notes ? notes.length === 0 : transcribing ? !validAudio(body.audio) || !mimeType : !message || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return json({ error: 'invalid' }, 400)

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
  const { data: profile } = await admin.from('game_profiles').select('enabled, ai_chat, avatar, xp, coins, streak_current').eq('user_id', userId).maybeSingle()
  if (!profile?.enabled || !profile.ai_chat || !GEMINI_API_KEY) return json({ error: 'disabled' }, 403)

  if (notes) {
    const now = Date.now()
    const { data: saved } = await admin
      .from('game_companion_chat')
      .insert(
        notes.map((note, index) => ({
          user_id: userId,
          role: note.role,
          text: note.text,
          created_at: new Date(now + index).toISOString(),
        })),
      )
      .select('id, role, text, created_at')
    return json({ messages: saved ?? [] })
  }

  const { data: unlimited } = await admin.from('game_ai_unlimited').select('user_id').eq('user_id', userId).maybeSingle()
  const since = new Date(Date.now() - 86_400_000).toISOString()
  const { count } = await admin.from('game_companion_chat').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('role', 'user').gte('created_at', since)
  if (!unlimited && (count ?? 0) >= MAX_PER_DAY) return json({ error: 'limit' }, 429)

  if (transcribing) {
    try {
      return json({
        text: await transcribeAudio(GEMINI_API_KEY, body.audio as string, mimeType!),
      })
    } catch (error) {
      console.error('companion-chat transcribe', error instanceof Error ? error.message : error)
      return json({ error: 'ai' }, 502)
    }
  }

  // Tarefas de todos os workspaces da pessoa: pendentes e as concluídas na última semana.
  const { data: memberships } = await admin.from('workspace_members').select('workspace_id').eq('user_id', userId)
  const workspaceIds = (memberships ?? []).map((row) => row.workspace_id)
  const requested = text(body.workspaceId, 64)
  const currentWorkspace = workspaceIds.includes(requested) ? requested : null
  const weekAgo = new Date(Date.now() - 8 * 86_400_000).toISOString()
  const [{ data: taskRows }, { data: projectRows }, { data: historyRows }] = await Promise.all([
    workspaceIds.length
      ? admin
          .from('tasks')
          .select('id, workspace_id, title, description, status, priority, due_date, due_time, completed_at, not_fulfilled, subtasks, project_id')
          .in('workspace_id', workspaceIds)
          .is('deleted_at', null)
          .or(`status.neq.done,completed_at.gte.${weekAgo}`)
          .limit(400)
      : Promise.resolve({ data: [] }),
    workspaceIds.length
      ? admin.from('projects').select('id, workspace_id, name, description, status, due_date').in('workspace_id', workspaceIds).is('deleted_at', null)
      : Promise.resolve({ data: [] }),
    admin.from('game_companion_chat').select('role, text').eq('user_id', userId).order('created_at', { ascending: false }).limit(16),
  ])
  type ProjectRow = {
    id: string
    workspace_id: string
    name: string
    description: string | null
    status: string
    due_date: string | null
  }
  const projects = new Map((projectRows ?? []).map((row: ProjectRow) => [row.id, row.name]))
  // Códigos para o companheiro citar o que pode mexer (só o workspace atual).
  const refs: ActionRefs = { tasks: new Map(), projects: new Map() }
  const chatProjects: ChatProject[] = []
  for (const row of (projectRows ?? []) as ProjectRow[]) {
    if (row.workspace_id !== currentWorkspace) continue
    const ref = `P${chatProjects.length + 1}`
    refs.projects.set(ref, { id: row.id, name: row.name })
    chatProjects.push({
      ref,
      name: row.name,
      description: row.description,
      status: row.status,
      due_date: row.due_date,
    })
  }
  const tasks: ChatTask[] = (taskRows ?? []).map((row: Record<string, unknown>) => {
    let ref: string | null = null
    if (row.workspace_id === currentWorkspace && row.status !== 'done') {
      ref = `T${refs.tasks.size + 1}`
      refs.tasks.set(ref, {
        id: String(row.id),
        title: String(row.title ?? ''),
      })
    }
    return {
      ref,
      title: String(row.title ?? ''),
      description: (row.description as string | null) ?? null,
      status: String(row.status ?? 'todo'),
      priority: String(row.priority ?? 'medium'),
      due_date: (row.due_date as string | null) ?? null,
      due_time: (row.due_time as string | null) ?? null,
      completed_at: (row.completed_at as string | null) ?? null,
      not_fulfilled: (row.not_fulfilled as boolean | null) ?? null,
      subtasks: Array.isArray(row.subtasks) ? (row.subtasks as ChatTask['subtasks']) : null,
      project: row.project_id ? (projects.get(row.project_id as string) ?? null) : null,
    }
  })
  const history = ((historyRows ?? []) as ChatTurn[]).reverse()

  const status: ChatStatus = {
    firstName: text(body.firstName, 40),
    localNow: text(body.localNow, 80) || today,
    today,
    level: number(body.level),
    levelName: text(body.levelName, 40),
    xp: profile.xp ?? 0,
    coins: profile.coins ?? 0,
    streak: profile.streak_current ?? 0,
    avatar: profile.avatar ?? 'broto',
  }

  try {
    const { reply, action } = await companionReply(GEMINI_API_KEY, status, tasks, chatProjects, refs, history, message)
    const now = Date.now()
    const { data: saved } = await admin
      .from('game_companion_chat')
      .insert([
        {
          user_id: userId,
          role: 'user',
          text: message,
          created_at: new Date(now).toISOString(),
        },
        {
          user_id: userId,
          role: 'companion',
          text: reply,
          created_at: new Date(now + 1).toISOString(),
        },
      ])
      .select('id, role, text, created_at')
    return json({ reply, action, messages: saved ?? [] })
  } catch (error) {
    console.error('companion-chat', error instanceof Error ? error.message : error)
    return json({ error: 'ai' }, 502)
  }
})
