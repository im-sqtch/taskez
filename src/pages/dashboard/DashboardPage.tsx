import { useEffect } from 'react'
import { CustomizeDashboardSheet } from '@/components/dashboard/CustomizeDashboardSheet'
import { DashboardHeader } from '@/components/layout/DashboardHeader'
import { useUiStore } from '@/store/uiStore'
import { GameHudSlot } from '@/components/game'
import { CalendarWidget } from '@/components/widgets/CalendarWidget'
import { ProfileCardWidget } from '@/components/widgets/ProfileCardWidget'
import { ProjectsWidget } from '@/components/widgets/ProjectsWidget'
import { ShortcutsWidget } from '@/components/widgets/ShortcutsWidget'
import { SummaryWidget } from '@/components/widgets/SummaryWidget'
import { TasksWidget } from '@/components/widgets/TasksWidget'
import { TeamWidget } from '@/components/widgets/TeamWidget'
import { UtilityWidget } from '@/components/widgets/UtilityWidget'
import { useDataStore, useWorkspaceLayout } from '@/store/dataStore'
import type { WidgetSize, WidgetType } from '@/types'

const widgetComponents: Record<WidgetType, React.ComponentType<{ size: WidgetSize }>> = {
  summary: SummaryWidget,
  tasks: TasksWidget,
  calendar: CalendarWidget,
  projects: ProjectsWidget,
  team: TeamWidget,
  profile: ProfileCardWidget,
  shortcuts: ShortcutsWidget,
  utility: UtilityWidget,
}

export function DashboardPage() {
  const layout = useWorkspaceLayout()
  const migrateProfileSizeIfNeeded = useDataStore((s) => s.migrateProfileSizeIfNeeded)
  const customizeOpen = useUiStore((s) => s.customizeDashboardOpen)
  const closeCustomize = useUiStore((s) => s.closeCustomizeDashboard)

  useEffect(() => {
    migrateProfileSizeIfNeeded()
  }, [migrateProfileSizeIfNeeded])

  const visibleWidgets = [...layout.widgets].filter((w) => w.visible).sort((a, b) => a.order - b.order)

  return (
    <div className="flex flex-col gap-5">
      <DashboardHeader />
      <GameHudSlot variant="compact" className="px-5 lg:hidden" />
      <div className="grid grid-cols-1 gap-4 px-5 lg:grid-cols-2">
        {visibleWidgets.map((w) => {
          const Widget = widgetComponents[w.type]
          const fullWidth = w.size === 'L' || w.size === 'LS'
          return (
            <div key={w.id} className={fullWidth ? 'lg:col-span-2' : undefined}>
              <Widget size={w.size} />
            </div>
          )
        })}
      </div>
      <CustomizeDashboardSheet open={customizeOpen} onClose={closeCustomize} />
    </div>
  )
}
