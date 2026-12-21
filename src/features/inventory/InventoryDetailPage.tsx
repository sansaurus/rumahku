import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Download, FileText, History, ImageIcon, Paperclip, Pencil, Plus, ShieldCheck, Trash2, Upload, Wrench } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { ActionsMenu, Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, ErrorState, Select, Skeleton, useToast } from '@/components/ui'
import { useAuth } from '@/features/auth/auth-context'
import { useActiveHousehold } from '@/features/households/household-context'
import { MemberLabel } from '@/features/households/members-ui'
import { fetchRecords, fetchSchedules } from '@/features/maintenance/api'
import { RecordRow, ScheduleRow } from '@/features/maintenance/rows'
import { useMaintenanceDialogs } from '@/features/maintenance/useMaintenanceDialogs'
import { useLiveQuery } from '@/hooks/useLiveQuery'
import { formatISODate, todayISO } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import { DOCUMENT_TYPES, formatBytes, signedUrl, validateFile } from '@/lib/files'
import { formatCurrency, formatRelative } from '@/lib/format'
import type { InventoryDocument, InventoryItem, MaintenanceRecord, MaintenanceSchedule } from '@/types/app'
import { addDocument, deleteDocument, deleteInventoryItem, fetchDocuments, fetchInventoryItem, saveInventoryItem, type DocumentKind, type InventoryCategory } from './api'
import { InventoryForm } from './InventoryForm'
import { ItemPhoto } from './ItemPhoto'
import { documentKinds, inventoryCategories, warrantyState } from './meta'

interface Data {
  item: InventoryItem | null
  documents: InventoryDocument[]
  schedules: MaintenanceSchedule[]
  records: MaintenanceRecord[]
}

export function InventoryDetailPage() {
  const { id = '' } = useParams()
  const { active } = useActiveHousehold()
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const today = todayISO(active.timezone)

  const fetcher = useCallback(async (): Promise<Data> => {
    const [item, documents, schedules, records] = await Promise.all([
      fetchInventoryItem(id),
      fetchDocuments(id),
      fetchSchedules(active.id, id),
      fetchRecords(active.id, { itemId: id }),
    ])
    return { item, documents, schedules, records }
  }, [active.id, id])
  const { data, loading, error, reload } = useLiveQuery<Data>(
    `inventory-item:${id}`,
    active.id,
    ['inventory_items', 'inventory_documents', 'maintenance_schedules', 'maintenance_records'],
    fetcher,
    { item: null, documents: [], schedules: [], records: [] },
    (d, rowId) => d.item?.id === rowId || [...d.documents, ...d.schedules, ...d.records].some((r) => r.id === rowId),
  )
  const item = data.item
  const dlg = useMaintenanceDialogs({ householdId: active.id, items: item ? [item] : [], today, presetItemId: id, reload })

  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [kind, setKind] = useState<DocumentKind>('receipt')
  const [uploading, setUploading] = useState(false)
  const [removingDoc, setRemovingDoc] = useState<InventoryDocument | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  async function upload(file: File | undefined) {
    if (!file || !item) return
    const problem = validateFile(file, DOCUMENT_TYPES)
    if (problem) {
      toast.error('Could not upload', problem)
      return
    }
    setUploading(true)
    try {
      await addDocument(active.id, item.id, kind, file)
      toast.success(`${documentKinds[kind]} uploaded`)
      await reload()
    } catch (e) {
      toast.error('Could not upload the file', getErrorMessage(e))
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  async function open(doc: InventoryDocument, download = false) {
    try {
      const url = await signedUrl(doc.file_path, download ? doc.file_name : undefined)
      if (download) window.location.href = url
      else window.open(url, '_blank', 'noopener,noreferrer')
    } catch (e) {
      toast.error('Could not open the file', getErrorMessage(e))
    }
  }

  if (error) return <ErrorState message={error} onRetry={reload} />
  if (loading && !item) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-72 w-full" />
      </div>
    )
  }
  if (!item) {
    return (
      <Card>
        <EmptyState
          icon={<FileText />}
          title="Item not found"
          description="It may have been deleted by someone in your household."
          action={
            <Link to="/inventory">
              <Button variant="secondary" leftIcon={<ArrowLeft className="size-4" />}>
                Back to inventory
              </Button>
            </Link>
          }
        />
      </Card>
    )
  }

  const w = warrantyState(item.warranty_expires_on, today)
  const cat = inventoryCategories[item.category as InventoryCategory] ?? inventoryCategories.other
  const details: Array<[string, string | null]> = [
    ['Category', cat.label],
    ['Brand', item.brand],
    ['Model', item.model],
    ['Serial number', item.serial_number],
    ['Location', item.location],
    ['Purchased', item.purchase_date ? formatISODate(item.purchase_date) : null],
    ['Price', item.purchase_price != null ? formatCurrency(Number(item.purchase_price)) : null],
    ['Warranty until', item.warranty_expires_on ? formatISODate(item.warranty_expires_on) : null],
  ]

  return (
    <>
      <Link to="/inventory" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" /> Inventory
      </Link>
      <PageHeader
        title={item.name}
        subtitle={[item.brand, item.model].filter(Boolean).join(' ') || cat.label}
        actions={
          <>
            <Button variant="secondary" leftIcon={<Pencil className="size-4" />} onClick={() => setEditOpen(true)}>
              Edit
            </Button>
            <Button variant="ghost" className="text-danger-600" leftIcon={<Trash2 className="size-4" />} onClick={() => setDeleteOpen(true)}>
              Delete
            </Button>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card className="h-fit overflow-hidden">
          <ItemPhoto item={item} className="aspect-[4/3] w-full" iconClassName="size-14" />
          <CardBody className="pt-4">
            {w && (
              <div className="mb-4">
                <Badge tone={w.tone}>
                  <ShieldCheck className="size-3.5" />
                  {w.label}
                </Badge>
              </div>
            )}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              {details
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-meta">{k}</dt>
                    <dd className="truncate text-sm font-medium text-ink">{v}</dd>
                  </div>
                ))}
            </dl>
            {item.notes && <p className="mt-4 whitespace-pre-line rounded-lg bg-subtle px-3 py-2 text-sm text-ink-soft">{item.notes}</p>}
            <p className="text-meta mt-4 flex flex-wrap items-center gap-1">
              Added by <MemberLabel userId={item.created_by} you={user?.id} /> · {formatRelative(item.created_at)}
            </p>
          </CardBody>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader icon={<Paperclip />} title="Receipts & documents" description="Receipts, warranty cards and manuals" />
            <CardBody className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Select
                  aria-label="Document type"
                  value={kind}
                  onChange={(e) => setKind(e.target.value as DocumentKind)}
                  options={Object.entries(documentKinds).map(([value, label]) => ({ value, label }))}
                  wrapperClassName="sm:w-40"
                />
                <Button variant="secondary" leftIcon={<Upload className="size-4" />} loading={uploading} onClick={() => fileInput.current?.click()}>
                  Upload file
                </Button>
                <input ref={fileInput} type="file" accept={DOCUMENT_TYPES.join(',')} className="sr-only" aria-label="Upload document" onChange={(e) => upload(e.target.files?.[0])} />
              </div>
              {data.documents.length === 0 ? (
                <p className="text-meta">No files yet. Photos or PDFs up to 10 MB. Files are private to your household.</p>
              ) : (
                <ul className="divide-y divide-line rounded-xl border border-line">
                  {data.documents.map((d) => (
                    <li key={d.id} className="flex items-center gap-3 px-3 py-2.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-subtle text-ink-soft">
                        {d.mime_type?.startsWith('image/') ? <ImageIcon className="size-4" /> : <FileText className="size-4" />}
                      </span>
                      <button type="button" onClick={() => open(d)} className="min-w-0 flex-1 text-left">
                        <span className="block truncate text-sm font-medium text-ink hover:underline">{d.file_name}</span>
                        <span className="text-meta">
                          {documentKinds[d.kind as DocumentKind]} · {formatBytes(d.size_bytes)} · {formatRelative(d.created_at)}
                        </span>
                      </button>
                      <ActionsMenu
                        label={`Actions for ${d.file_name}`}
                        items={[
                          { key: 'dl', label: 'Download', icon: <Download />, onSelect: () => open(d, true) },
                          { key: 'rm', label: 'Delete', icon: <Trash2 />, tone: 'danger', onSelect: () => setRemovingDoc(d) },
                        ]}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              icon={<Wrench />}
              title="Maintenance schedule"
              action={
                <Button variant="ghost" size="sm" leftIcon={<Plus className="size-4" />} onClick={dlg.newSchedule}>
                  Add schedule
                </Button>
              }
            />
            {data.schedules.length === 0 ? (
              <CardBody>
                <p className="text-meta">No repeating service yet — for example, aircon servicing every 6 months.</p>
              </CardBody>
            ) : (
              <div className="divide-y divide-line border-t border-line">
                {data.schedules.map((s) => (
                  <ScheduleRow key={s.id} schedule={s} today={today} onLog={() => dlg.logFor(s)} onEdit={() => dlg.editSchedule(s)} onDelete={() => dlg.deleteSchedule(s)} />
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              icon={<History />}
              title="Service history"
              description={data.records.length ? `${data.records.length} records · ${formatCurrency(data.records.reduce((s, r) => s + Number(r.cost ?? 0), 0))} total` : undefined}
              action={
                <Button variant="ghost" size="sm" leftIcon={<Plus className="size-4" />} onClick={() => dlg.logFor(null)}>
                  Log service
                </Button>
              }
            />
            {data.records.length === 0 ? (
              <CardBody>
                <p className="text-meta">No services recorded for this item.</p>
              </CardBody>
            ) : (
              <div className="divide-y divide-line border-t border-line">
                {data.records.map((r) => (
                  <RecordRow key={r.id} record={r} you={user?.id} onEdit={() => dlg.editRecord(r)} onDelete={() => dlg.deleteRecord(r)} />
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {dlg.dialogs}
      <InventoryForm
        open={editOpen}
        item={item}
        onClose={() => setEditOpen(false)}
        onSubmit={async (input, photo) => {
          await saveInventoryItem(active.id, item, input, photo)
          toast.success('Item updated')
          await reload()
        }}
      />
      <ConfirmDialog
        open={deleteOpen}
        title="Delete item?"
        description={`"${item.name}", its photo and documents will be deleted. Its maintenance schedules and service history are kept.`}
        confirmLabel="Delete item"
        loading={busy}
        onConfirm={async () => {
          setBusy(true)
          try {
            await deleteInventoryItem(item)
            toast.success(`${item.name} deleted`)
            navigate('/inventory', { replace: true })
          } catch (e) {
            toast.error('Could not delete the item', getErrorMessage(e))
          } finally {
            setBusy(false)
          }
        }}
        onCancel={() => setDeleteOpen(false)}
      />
      <ConfirmDialog
        open={!!removingDoc}
        title="Delete file?"
        description={removingDoc ? `"${removingDoc.file_name}" will be permanently deleted.` : ''}
        confirmLabel="Delete"
        loading={busy}
        onConfirm={async () => {
          if (!removingDoc) return
          setBusy(true)
          try {
            await deleteDocument(removingDoc)
            toast.success('File deleted')
            setRemovingDoc(null)
            await reload()
          } catch (e) {
            toast.error('Could not delete the file', getErrorMessage(e))
          } finally {
            setBusy(false)
          }
        }}
        onCancel={() => setRemovingDoc(null)}
      />
    </>
  )
}
