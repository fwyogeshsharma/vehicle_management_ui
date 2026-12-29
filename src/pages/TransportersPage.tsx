import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ApiError } from '../api/client'
import { transporters } from '../api/resources'
import { MAX_TRANSPORTER_NUMBERS } from '../api/types'
import type { Transporter, TransporterSaveRequest } from '../api/types'
import { Empty, Field, FormError, Notice, Spinner } from '../components/Form'
import { Pager } from '../components/Pager'
import { DeleteAction, EditAction, RestoreAction } from '../components/RowActions'
import { useAsync, useDebounced } from '../components/useAsync'

/** Only keys the API whitelists: an unknown `sort` is a 422, not a silent fallback. */
const SORTS = ['name', 'firm_name', 'created_at', 'id']

/**
 * The transport contacts the desk already knows.
 *
 * <p>Written down once so that their number is recognised the next time it arrives: Intake marks
 * a number that belongs to a transporter, whether it came from the upload link or the app. A
 * transporter owns nothing here and drives nothing — this is a phone book, not a fleet record.
 *
 * <p><b>Retired, never deleted.</b> A retired transporter's numbers stop being marked at Intake,
 * and the record is still here to put back.
 */
export function TransportersPage() {
  const [params, setParams] = useSearchParams()
  const [term, setTerm] = useState(params.get('q') ?? '')
  const debounced = useDebounced(term)
  const [adding, setAdding] = useState(false)

  const page = Number(params.get('page') ?? 1)
  const pageSize = Number(params.get('page_size') ?? 25)
  const sort = params.get('sort') ?? 'name'
  const showRetired = params.get('retired') === 'true'

  function patch(next: Record<string, string | null>) {
    const merged = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === '') merged.delete(k)
      else merged.set(k, v)
    }
    // Any change of filter invalidates the page number.
    if (!('page' in next)) merged.delete('page')
    setParams(merged, { replace: true })
  }

  const list = useAsync(
    () =>
      transporters.list({
        q: debounced.trim() || undefined,
        active: showRetired ? undefined : true,
        page,
        page_size: pageSize,
        sort,
      }),
    [debounced, showRetired, page, pageSize, sort],
  )
  const reload = () => list.reload()

  return (
    <div className="stack">
      <header className="page-header">
        <h1>Transporters</h1>
        <button type="button" className="primary" onClick={() => setAdding(true)}>
          Add a transporter
        </button>
      </header>

      <Notice>
        Transport contacts the desk already knows. When one of these numbers comes in at{' '}
        <strong>Intake</strong>, by the upload link or the app, the entry shows{' '}
        <em>(transporter)</em> beside it.
      </Notice>

      {adding && (
        <TransporterForm
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            reload()
          }}
        />
      )}

      <div className="filters lr-filters">
        <input
          type="search"
          className="lr-search"
          value={term}
          placeholder="Name, firm or number"
          onChange={(e) => {
            setTerm(e.target.value)
            patch({ q: e.target.value })
          }}
        />
        <label className="check">
          <input
            type="checkbox"
            checked={showRetired}
            onChange={(e) => patch({ retired: e.target.checked ? 'true' : null })}
          />
          Include retired
        </label>
        <label>
          Sort{' '}
          <select value={sort} onChange={(e) => patch({ sort: e.target.value })}>
            {SORTS.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </label>
      </div>

      {list.loading && <Spinner />}
      <FormError error={list.error} />
      {list.data?.items.length === 0 && (
        <Empty>
          {debounced.trim() || showRetired
            ? 'No transporter matches.'
            : 'No transporters yet. Add the first one with the button above.'}
        </Empty>
      )}

      {list.data && list.data.items.length > 0 && (
        <div className="lr-list">
          {list.data.items.map((t) => (
            <TransporterRow key={t.id} transporter={t} onChanged={reload} />
          ))}
        </div>
      )}

      {list.data && (
        <Pager
          page={list.data}
          onPage={(p) => patch({ page: String(p) })}
          onPageSize={(s) => patch({ page_size: String(s), page: null })}
        />
      )}
    </div>
  )
}

function TransporterRow({
  transporter: t,
  onChanged,
}: {
  transporter: Transporter
  onChanged: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)
  const [editing, setEditing] = useState(false)

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      onChanged()
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, String(e)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={t.active ? 'transporter-row' : 'transporter-row retired'}>
      <span className="transporter-who">
        <strong>{t.name}</strong>
        {t.firm_name && <span className="muted"> · {t.firm_name}</span>}
      </span>
      <span className="transporter-numbers">
        {t.mobiles.map((m) => (
          <a key={m} className="phone" href={`tel:+91${m}`}>
            {m}
          </a>
        ))}
      </span>
      <span className="lr-actions">
        <EditAction
          title={editing ? 'Close the editor' : 'Correct this transporter'}
          onClick={() => setEditing((e) => !e)}
          disabled={busy}
        />
        {t.active ? (
          <DeleteAction
            title="Retire this transporter — their numbers stop being marked at Intake"
            onClick={() => run(() => transporters.retire(t.id))}
            disabled={busy}
          />
        ) : (
          <RestoreAction
            title="Put this transporter back"
            onClick={() => run(() => transporters.restore(t.id))}
            disabled={busy}
          />
        )}
      </span>

      <div className="lr-secondary">
        {t.address && <span>{t.address}</span>}
        {t.notes && <span>{t.notes}</span>}
        {!t.active && <span className="lr-cancelled">Retired</span>}
        <span className="lane-by">
          {t.recorded_by ?? 'unknown'} · {t.created_at.slice(0, 10)}
        </span>
      </div>

      <FormError error={error} />

      {editing && (
        <TransporterForm
          existing={t}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            onChanged()
          }}
        />
      )}
    </section>
  )
}

/**
 * Adding or correcting a transporter.
 *
 * <p>Two things are needed: a name and a number. Up to four numbers can be given, one to a box;
 * everything else is context for whoever rings. A number may belong to only one transporter, in
 * any of its four places; the server refuses a second holder and says whose it already is.
 */
function TransporterForm({
  existing,
  onClose,
  onSaved,
}: {
  existing?: Transporter
  onClose: () => void
  onSaved: () => void
}) {
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState<TransporterSaveRequest>(() => ({
    name: existing?.name ?? '',
    firm_name: existing?.firm_name ?? '',
    // Always one box per possible number, so a fourth can be added without a "more" button.
    mobiles: Array.from({ length: MAX_TRANSPORTER_NUMBERS }, (_, i) => existing?.mobiles[i] ?? ''),
    address: existing?.address ?? '',
    notes: existing?.notes ?? '',
  }))
  const set = (patch: Partial<TransporterSaveRequest>) => setForm((f) => ({ ...f, ...patch }))
  const setNumber = (i: number, value: string) =>
    setForm((f) => ({ ...f, mobiles: f.mobiles.map((m, at) => (at === i ? value : m)) }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (existing) await transporters.update(existing.id, form)
      else await transporters.create(form)
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, String(err)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card lr-form" onSubmit={submit}>
      <FormError error={error} />

      <div className="grid-2">
        <Field label="Name" name="name" error={error}>
          <input
            required
            autoFocus
            value={form.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </Field>
        <Field label="Firm — optional" name="firm_name" error={error}>
          <input
            value={form.firm_name ?? ''}
            onChange={(e) => set({ firm_name: e.target.value })}
          />
        </Field>
      </div>
      {/* The first is required, the rest are not. An error names its own box: mobiles[2] is the
          third, whichever boxes before it were left empty. */}
      <div className="grid-4">
        {form.mobiles.map((m, i) => (
          <Field
            key={i}
            label={i === 0 ? 'Mobile 1' : `Mobile ${i + 1} — optional`}
            name={`mobiles[${i}]`}
            error={error}
          >
            <input
              required={i === 0}
              inputMode="tel"
              value={m}
              onChange={(e) => setNumber(i, e.target.value)}
            />
          </Field>
        ))}
      </div>
      <div className="grid-2">
        <Field label="Address — optional" name="address" error={error}>
          <input value={form.address ?? ''} onChange={(e) => set({ address: e.target.value })} />
        </Field>
        <Field label="Notes — optional" name="notes" error={error}>
          <input value={form.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
      </div>

      <div className="actions">
        <button type="submit" className="primary" disabled={busy}>
          {existing ? 'Save' : 'Add transporter'}
        </button>
        <button type="button" className="link" onClick={onClose} disabled={busy}>
          Close
        </button>
      </div>
    </form>
  )
}
