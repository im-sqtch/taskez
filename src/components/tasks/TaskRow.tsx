import { Circle, CircleCheck, CircleX, ListChecks, Repeat } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { PriorityBadge } from '@/components/ui/Badge'
import { cn, completionState, formatDue, isOverdue } from '@/lib/utils'
import { CompletionButton } from '@/components/tasks/CompletionButton'
import { useDataStore } from '@/store/dataStore'
import type { Task } from '@/types'
import { CommentUnreadBadge } from '@/components/tasks/CommentUnreadBadge'

export function TaskRow({ task, active, to }: { task: Task; active?: boolean; to?: string }) {
  const toggleTaskStatus = useDataStore((s) => s.toggleTaskStatus)
  const setTaskCompletion = useDataStore((s) => s.setTaskCompletion)
  const project = useDataStore((s) => s.projects.find((p) => p.id === task.projectId))
  const navigate = useNavigate()
  const overdue = isOverdue(task.dueDate, task.dueTime) && task.status !== 'done'
  const doneSubtasks = task.subtasks.filter((s) => s.done).length
  const recurring = Boolean(task.recurrence ?? project?.recurrence)

  return (
    <div data-task-row className={cn('flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-surface-alt', active && 'bg-accent-soft')}>
      <CompletionButton
        state={completionState(task)}
        onToggle={() => toggleTaskStatus(task.id)}
        onSelect={(state) => setTaskCompletion(task.id, state)}
        label={task.title}
        className={task.status === 'done' ? (task.notFulfilled ? 'text-danger' : 'text-success') : 'text-text-faint hover:text-accent'}
      >
        {task.status === 'done' ? (
          task.notFulfilled ? (
            <CircleX size={22} fill="currentColor" className="text-danger [&>path]:stroke-surface" />
          ) : (
            <CircleCheck size={22} fill="currentColor" className="text-success [&>path]:stroke-surface" />
          )
        ) : (
          <Circle size={22} />
        )}
      </CompletionButton>

      <button onClick={() => navigate(to ?? `/tasks/${task.id}`)} className="flex flex-1 flex-col items-start gap-1 text-left min-w-0">
        <p className={cn('text-sm font-medium leading-tight text-text', task.status === 'done' && 'line-through text-text-faint')}>
          {task.title}
          {' '}<CommentUnreadBadge taskId={task.id} />
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          {project && (
            <span className="flex items-center gap-1 text-[11px] font-medium text-text-faint">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: project.color }} />
              {project.name}
            </span>
          )}
          {task.dueDate && (
            <span className={cn('text-[11px] font-medium', overdue ? 'text-danger' : 'text-text-faint')}>
              {formatDue(task.dueDate, task.dueTime, task.durationMinutes)}
            </span>
          )}
          {task.subtasks.length > 0 && (
            <span className="flex items-center gap-0.5 text-[11px] font-medium text-text-faint">
              <ListChecks size={11} /> {doneSubtasks}/{task.subtasks.length}
            </span>
          )}
          {recurring && <Repeat size={11} className="text-text-faint" aria-label="Recorrente" />}
        </div>
      </button>

      <PriorityBadge priority={task.priority} />
    </div>
  )
}
