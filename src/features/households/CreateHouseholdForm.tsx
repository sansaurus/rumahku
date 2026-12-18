import { useState, type FormEvent } from 'react'
import { Button, Input, Textarea } from '@/components/ui'
import { getErrorMessage } from '@/lib/errors'
import { createHousehold } from './api'

interface Props {
  onCreated: (householdId: string) => void | Promise<void>
  onCancel?: () => void
  submitLabel?: string
}

export function CreateHouseholdForm({ onCreated, onCancel, submitLabel = 'Create household' }: Props) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [nameError, setNameError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setNameError('Give your household a name.')
    if (trimmed.length > 80) return setNameError('Keep the name under 80 characters.')
    setNameError(null)
    setError(null)
    setSaving(true)
    try {
      const id = await createHousehold(trimmed, description)
      await onCreated(id)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create the household.'))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Input
        label="Household name"
        placeholder="e.g. Rumah Keluarga Ahmad"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={nameError}
        maxLength={80}
        required
        data-autofocus
        autoComplete="off"
      />
      <Textarea
        label="Description"
        hint="Optional — e.g. your address or who lives here."
        placeholder="Our home in Shah Alam"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        maxLength={500}
        rows={2}
      />
      {error && (
        <p className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-600" role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
