// What the user sets for this device alone: silence it, or give it limits of its own.
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { DEVICE_MODES, type DeviceMode, type DeviceRules } from '~/core/device-rules'
import { m } from '~/paraglide/messages.js'
import { saveDeviceRules } from '~/server/fn/admin'
import { Card, CardHint, CardTitle } from './ui/card'
import { Button, inputClass, TextField } from './ui/field'

/** The pages whose status, counts or order the rules change */
const AFFECTED = ['overview', 'device', 'network', 'heatmap']

const MODE_LABEL: Record<DeviceMode, () => string> = {
  normal: m.rules_mode_normal,
  muted: m.rules_mode_muted,
  ignored: m.rules_mode_ignored,
}

/** An empty field means the general setting */
const numberOrNull = (text: string) => (text.trim() === '' ? null : Number(text))

export const DeviceRulesCard = ({
  id,
  rules,
  general,
}: {
  id: number
  rules: DeviceRules
  general: { weak: number; offlineMinutes: number }
}) => {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState(rules)
  const save = useMutation({
    mutationFn: () => saveDeviceRules({ data: { id, rules: draft } }),
    onSuccess: () =>
      Promise.all(AFFECTED.map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  })
  const changed = (Object.keys(draft) as (keyof DeviceRules)[]).some((k) => draft[k] !== rules[k])
  return (
    <Card className="flex flex-col gap-3 px-[18px] py-4">
      <div>
        <CardTitle>{m.rules_device_title()}</CardTitle>
        <CardHint>{m.rules_hint()}</CardHint>
      </div>
      <form
        className="flex flex-wrap items-end gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate()
        }}
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="rules-mode" className="text-xs font-medium text-foreground-muted">
            {m.rules_mode()}
          </label>
          <select
            id="rules-mode"
            value={draft.mode}
            onChange={(e) => setDraft({ ...draft, mode: e.target.value as DeviceMode })}
            className={inputClass}
          >
            {DEVICE_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {MODE_LABEL[mode]()}
              </option>
            ))}
          </select>
        </div>
        <TextField
          id="rules-offline"
          type="number"
          label={m.rules_offline()}
          min={5}
          max={1440}
          placeholder={String(general.offlineMinutes)}
          value={draft.offlineMinutes ?? ''}
          disabled={draft.mode !== 'normal'}
          onChange={(e) => setDraft({ ...draft, offlineMinutes: numberOrNull(e.target.value) })}
        />
        <TextField
          id="rules-weak"
          type="number"
          label={m.rules_weak()}
          min={0}
          max={99}
          placeholder={String(general.weak)}
          value={draft.weak ?? ''}
          onChange={(e) => setDraft({ ...draft, weak: numberOrNull(e.target.value) })}
        />
        <Button type="submit" variant="primary" disabled={!changed || save.isPending}>
          {m.rules_save()}
        </Button>
        {save.isError ? (
          <span role="alert" className="self-center text-xs text-weak">
            {m.rules_failed()}
          </span>
        ) : save.isSuccess && !changed ? (
          <span role="status" className="self-center text-xs text-good">
            {m.settings_name_saved()}
          </span>
        ) : null}
      </form>
    </Card>
  )
}
