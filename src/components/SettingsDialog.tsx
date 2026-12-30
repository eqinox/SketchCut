/**
 * „Настройки“. What is where, in `settings/`:
 *
 * - `PricesTab.tsx` the prices (with `SlidePrices`, `SlidingDoorPrices` and `BoardPrices`), `TimesTab.tsx` the times.
 * - `use-edits.ts`: what is typed but not saved yet. A new number needs a line in the settings (`lib/settings.ts` or
 *   `lib/assembly-time.ts`: its type and its standard value) and its field here. Loading and saving take it by themselves.
 * - `use-prices.ts` and `use-times.ts`: what an empty field is saved as.
 */
import { useState } from 'react'
import { Settings } from 'lucide-react'
import { NO_COLOR, type NewColor, type SetNewColor } from '@/components/settings/new-color'
import { SaveBar } from '@/components/settings/parts'
import { PricesTab } from '@/components/settings/PricesTab'
import { TimesTab } from '@/components/settings/TimesTab'
import { usePrices } from '@/components/settings/use-prices'
import { useTimes } from '@/components/settings/use-times'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { type AssemblyTimeSettings, DEFAULT_ASSEMBLY_TIME_SETTINGS } from '@/lib/assembly-time'
import type { HardwareSettings } from '@/lib/settings'

interface SettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  settings: HardwareSettings
  onSave: (settings: HardwareSettings) => void
  onReset: () => void
  assemblyTimeSettings: AssemblyTimeSettings
  onSaveAssemblyTime: (settings: AssemblyTimeSettings) => void
  onResetAssemblyTime: () => void
  signedIn?: boolean
}

export function SettingsDialog(props: SettingsDialogProps) {
  const { open, onOpenChange, signedIn = false } = props
  const [newColor, setNewColor] = useState(NO_COLOR)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Настройки
          </DialogTitle>
          <DialogDescription>
            {signedIn
              ? 'Настройките се пазят в акаунта ти и се дърпат при вход. Копие остава и на това устройство.'
              : 'Без вход настройките се пазят само на това устройство. След вход се записват в акаунта.'}
          </DialogDescription>
        </DialogHeader>
        {/* It lives while the window is open: what is not saved is forgotten with it. */}
        <SettingsTabs {...props} newColor={newColor} onNewColor={setNewColor} />
      </DialogContent>
    </Dialog>
  )
}

function SettingsTabs({
  onOpenChange, settings, onSave, onReset, assemblyTimeSettings, onSaveAssemblyTime, onResetAssemblyTime, newColor, onNewColor,
}: SettingsDialogProps & { newColor: NewColor; onNewColor: SetNewColor }) {
  const prices = usePrices(settings)
  const times = useTimes(assemblyTimeSettings)
  const { plinthSmallMinutes, plinthMediumMinutes, plinthLargeMinutes } = DEFAULT_ASSEMBLY_TIME_SETTINGS
  return (
    <Tabs defaultValue="prices" className="w-full min-w-0">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="prices">Цени</TabsTrigger>
        <TabsTrigger value="assembly-time">Време за изработка</TabsTrigger>
      </TabsList>
      <TabsContent value="prices" className="space-y-4 mt-4">
        <PricesTab prices={prices} newColor={newColor} onNewColor={onNewColor} />
        <SaveBar
          label="Запази настройките за цени"
          onReset={onReset}
          onSave={() => {
            onSave(prices.result())
            onOpenChange(false)
          }}
        />
      </TabsContent>
      <TabsContent value="assembly-time" className="space-y-4 mt-4">
        <TimesTab
          times={times}
          onPlinthDefaults={() => onSaveAssemblyTime({ ...assemblyTimeSettings, plinthSmallMinutes, plinthMediumMinutes, plinthLargeMinutes })}
        />
        <SaveBar
          label="Запази настройките за време"
          onReset={onResetAssemblyTime}
          onSave={() => {
            onSaveAssemblyTime(times.result())
            onOpenChange(false)
          }}
        />
      </TabsContent>
    </Tabs>
  )
}
