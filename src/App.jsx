import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')
// const collectionCandidates = ['/records', '/record', '/api/record'] //* Para varias rutas posibles (1)
const path = '/record' // Example path, replace with actual path logic
const emptyForm = {
  concepto: '',  ingreso: 0,  efectivo: 0,  credito: 0,  debito: 0,  moneda: 'CAD',  banco: '',
  fecha: new Date().toISOString().slice(0, 10), fechaEstadoCuenta: new Date().toISOString().slice(0, 10),
  etiquetas: '', notas: '',  detalle: '',
  extranjero: false,  amt: { descripcion: '', cantidad: 0, divisa: 'MXN' },
}

function Icon({ name, size = 20 }) {
  const paths = {
    icoGrid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
    icoCard: <><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/></>,
    icoChart: <><path d="M3 3v18h18"/><path d="m7 16 4-5 4 3 5-7"/></>,
    icoPlus: <><path d="M12 5v14M5 12h14"/></>,
    // search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    icoBusqueda: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    icoFilter: <><path d="M4 6h16M7 12h10M10 18h4"/></>,
    icoUp: <><path d="m18 15-6-6-6 6"/></>,
    icoDown: <><path d="m6 9 6 6 6-6"/></>,
    icoArrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    icoClose: <><path d="m6 6 12 12M18 6 6 18"/></>,
    icoEdit: <><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></>,
    icoTrash: <><path d="M3 6h18M8 6V3h8v3M19 6l-1 15H6L5 6M10 10v7M14 10v7"/></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}
/* Funciones auxiliares de FORMATO (obtener el ID de un registro, valores números, monetarios y fechas. */
const getId = (record) => record._id || record.id
const number = (value) => Number(value) || 0
const currency = (value, code = 'CAD') => new Intl.NumberFormat('en-CA', { style: 'currency', currency: code || 'CAD' }).format(number(value))
// Funcion para convertir fecha a un formato corto legible, manejando tanto fechas de 10 caracteres (YYYY-MM-DD) como fechas completas (YYYY-MM-DDTHH:MM:SS).
const shortDate = (value) => value ? new Date(value.length === 10 ? `${value}T12:00:00` : value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'

async function readApiResponse(response) {
  const text = await response.text()
  if (!text) return []
  const data = JSON.parse(text)
  if (Array.isArray(data)) return data
  if (Array.isArray(data.records)) return data.records
  if (Array.isArray(data.data)) return data.data
  return data ? [data] : []
}

/**
 * Funcion principal de la aplicación que maneja la visualización y gestión de transacciones financieras.
 * Utiliza React hooks para manejar el estado de los registros, la carga, los errores, la búsqueda y el filtrado.
 * También incluye la lógica para abrir modales de creación y edición de transacciones, así como para enviar y 
 * eliminar transacciones.
 * @returns 
 */
function App() {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [type, setType] = useState('Todos')
  const [collectionPath, setCollectionPath] = useState('/record')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  /* Carga inicial. Intenta obtener los datos de la ruta especificada y maneja errores en caso de fallas. */
  const loadRecords = async () => {
    setLoading(true)
    setError('')
    let lastError
    // for (const path of collectionCandidates) { //* Para varias rutas posibles (2)
      try {
        const response = await fetch(`${API_BASE}${path}`)
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const data = await readApiResponse(response)
        setCollectionPath(path)
        setRecords(data)
        setLoading(false)
        return
      } catch (err) {
        console.error(`Failed to fetch from ${path}:`, err)
        lastError = err
      }
    // }
    setError(`No se pudo acceder a la API: Last error: ${lastError?.message || 'Unknown error'}`)
    setRecords([])
    setLoading(false)
  }

  useEffect(() => { loadRecords() }, [])

  const totals = useMemo(() => ({
    ingreso: records.reduce((sum, r) => sum + number(r.ingreso), 0),
    efectivo: records.reduce((sum, r) => sum + number(r.efectivo), 0),
    credito: records.reduce((sum, r) => sum + number(r.credito), 0),
    debito: records.reduce((sum, r) => sum + number(r.debito), 0),
  }), [records])

  const expenses = totals.efectivo + totals.credito + totals.debito
  const balance = totals.ingreso - expenses

  const filtered = useMemo(() => records.filter((record) => {
    const matchesSearch = `${record.concepto || ''} ${record.detalle || ''} ${record.banco || ''} ${(record.etiquetas || []).join(' ')}`.toLowerCase().includes(search.toLowerCase())
    const recordType = number(record.ingreso) > 0 ? 'Ingresos' : 'Gastos'
    return matchesSearch && (type === 'Todos' || recordType === type)
  }), [records, search, type])

  const openCreate = () => {
    setForm({ ...emptyForm, etiquetas: '', amt: { ...emptyForm.amt } })
    setModal('create')
  }

  const openEdit = (record) => {
    setForm({
      ...emptyForm,
      ...record,
      fecha: record.fecha ? String(record.fecha).slice(0, 10) : '',
      fechaEstadoCuenta: record.fechaEstadoCuenta ? String(record.fechaEstadoCuenta).slice(0, 10) : '',
      etiquetas: Array.isArray(record.etiquetas) ? record.etiquetas.join(', ') : '',
      amt: { descripcion: record.amt?.descripcion || '', cantidad: record.amt?.cantidad || 0, divisa: record.amt?.divisa || 'MXN' },
    })
    setModal(record)
  }

  return (
    <div className="app-shell">
      {/* Lateral */}
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">$</div><span>Gasto Diario</span></div>
        <nav>
          <button className="nav-item active"><Icon name="icoGrid"/><span>Overview</span></button>
          <button className="nav-item"><Icon name="icoCard"/><span>Transactions</span></button>
          <button className="nav-item"><Icon name="icoChart"/><span>Reports</span></button>
        </nav>
        <button className="profile"><div className="avatar">EV</div><div><strong>Ernesto Valle</strong><small>Personal account</small></div></button>
      </aside>

      <main>
        <header className="topbar">
          <div><p className="eyebrow">Finanzas personales</p><h1>General</h1></div>
          <button className="add-button" onClick={openCreate}><Icon name="icoPlus"/> Agregar</button>
        </header>

        {error && <div className="notice"><span>{error}</span><button onClick={loadRecords}>Retry</button></div>}

        {/* Resumen de transacciones */ }
        <section className="summary-grid">
          <article className="summary-card balance-card">
            <div className="card-label"><span>Balance disponible </span>
            {/* <span className="trend"><Icon name="icoUp" size={14}/> 8.2%</span> */}
            </div>
            <h2>{currency(balance)}</h2>
            <p>Todas las cuentas</p>
          </article>
          <article className="summary-card"><div className="card-label"><span>Ingresos</span><span className="dot income"/></div><h2>{currency(totals.ingreso)}</h2><p>Todo el periodo </p></article>
          <article className="summary-card"><div className="card-label"><span>Gastos</span><span className="dot expense"/></div><h2>{currency(expenses)}</h2><p>efectivo, credito & debito </p></article>
          <article className="summary-card"><div className="card-label"><span>Transacciones</span></div><h2>{records.length}</h2><p>Operaciones registradas </p></article>
        </section>

        { /* Lista de transacciones */ }
        <section className="transactions">
          <div className="section-heading"><div><p className="eyebrow">Actividad</p><h2>Transacciones Recientes</h2></div></div>
          <div className="toolbar">
            <label className="search"><Icon name="icoBusqueda" size={18}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar transaction"/></label>
            <label className="filter"><Icon name="icoFilter" size={18}/><select value={type} onChange={(e) => setType(e.target.value)}><option>Todos</option><option>Ingresos</option><option>Gastos</option></select><Icon name="icoDown"/></label>
          </div>

          <div className="table-wrap">
            {loading ? <div className="empty">Cargando transacciones...</div> : filtered.length === 0 ? <div className="empty">No hay Transacciones coincidentes.</div> : (
              <table>
                <thead><tr><th>Operacion</th><th>Categorias</th><th>Date</th><th>Account</th><th className="align-right">Amount</th><th></th></tr></thead>
                <tbody>
                  {filtered.map((record) => {
                    const income = number(record.ingreso) > 0
                    const amount = income ? number(record.ingreso) : number(record.credito) || number(record.debito) || number(record.efectivo)
                    return (
                      <tr key={getId(record)}>
                        <td><div className="transaction-name">
                          <div className={`merchant ${income ? 'income' : ''}`}>{(record.concepto || '?').slice(0, 1).toUpperCase()}</div>
                          <div><strong>{record.concepto || 'Untitled transaction'}</strong>
                          <small>{record.detalle || record.amt?.descripcion || 'No details'}</small></div></div></td>
                        <td><span className="tag">{record.etiquetas?.[0] || (income ? 'Ingreso' : 'Gasto')}</span></td>
                        <td>{shortDate(record.fecha)}</td>
                        <td>{record.banco || 'N/A'}</td>
                        <td className={`amount align-right ${income ? 'positive' : ''}`}>{income ? '+' : '-'}{currency(amount, record.moneda)}</td>
                        <td><button className="row-action" onClick={() => openEdit(record)} aria-label={`Edit ${record.concepto}`}><Icon name="icoArrow" size={17}/></button></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </main>

      {modal && <TransactionModal
        record={modal === 'create' ? null : modal}
        form={form}
        setForm={setForm}
        saving={saving}
        onClose={() => setModal(null)}
        onSubmit={async (payload) => {
          setSaving(true)
          console.log('Submitting payload:', payload)
          setError('')
          try {
            const id = modal === 'create' ? null : getId(modal)
            const response = await fetch(`${API_BASE}${collectionPath}${id ? `/${encodeURIComponent(id)}` : ''}`, {
              method: id ? 'PUT' : 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            })
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            setModal(null)
            await loadRecords()
          } catch (err) {
            setError(`Could not save the transaction: ${err.message}`)
          } finally {
            setSaving(false)
          }
        }}
        onDelete={async () => {
          const id = getId(modal)
          if (!id || !window.confirm('Delete this transaction?')) return
          try {
            const response = await fetch(`${API_BASE}${collectionPath}/${encodeURIComponent(id)}`, { method: 'DELETE' })
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            setModal(null)
            await loadRecords()
          } catch (err) {
            setError(`Could not delete the transaction: ${err.message}`)
          }
        }}
      />}
    </div>
  )
}


/**
 * Segmento de código que representa un modal para crear o editar transacciones financieras. 
 * Permite al usuario ingresar detalles de la transacción, como concepto, monto, fecha, banco, etiquetas y notas. 
 * También maneja la lógica de envío y eliminación de transacciones.
 * @param {*} param0 
 * @returns 
 */
function TransactionModal({ record, form, setForm, saving, onClose, onSubmit, onDelete }) {
  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }))
  const submit = (event) => {
    event.preventDefault()
    const payload = {
      ...form,
      ingreso: number(form.ingreso),
      efectivo: number(form.efectivo),
      credito: number(form.credito),
      debito: number(form.debito),
      etiquetas: form.etiquetas.split(',').map((tag) => tag.trim()).filter(Boolean),
      amt: { ...form.amt, cantidad: number(form.amt?.cantidad) },
    }
    if (!payload.extranjero) delete payload.amt
    onSubmit(payload)
  }
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-header"><div><p className="eyebrow">{record ? 'Edit entry' : 'New entry'}</p><h2 id="modal-title">{record ? 'Transaction details' : 'Add transaction'}</h2></div>
        <button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="icoClose"/></button></div>
        <form onSubmit={submit}>
          <div className="form-grid">
            <label className="wide">Concepto<input required value={form.concepto} onChange={(e) => update('concepto', e.target.value)} placeholder="Coffee shop"/></label>
            <label>Income<input type="number" step="0.01" min="0" value={form.ingreso} onChange={(e) => update('ingreso', e.target.value)}/></label>
            <label>Cash<input type="number" step="0.01" min="0" value={form.efectivo} onChange={(e) => update('efectivo', e.target.value)}/></label>
            <label>Credit<input type="number" step="0.01" min="0" value={form.credito} onChange={(e) => update('credito', e.target.value)}/></label>
            <label>Debit<input type="number" step="0.01" min="0" value={form.debito} onChange={(e) => update('debito', e.target.value)}/></label>
            <label>Currency<select value={form.moneda} onChange={(e) => update('moneda', e.target.value)}><option>CAD</option><option>MXN</option><option>USD</option><option>EUR</option></select></label>
            <label>Bank<input value={form.banco} onChange={(e) => update('banco', e.target.value)} placeholder="Scotiabank"/></label>
            <label>Date<input type="date" value={form.fecha} onChange={(e) => update('fecha', e.target.value)}/></label>
            <label>Statement date<input type="date" value={form.fechaEstadoCuenta} onChange={(e) => update('fechaEstadoCuenta', e.target.value)}/></label>
            <label className="wide">Tags<input value={form.etiquetas} onChange={(e) => update('etiquetas', e.target.value)} placeholder="Restaurants, Friends"/></label>
            <label className="wide">Details<input value={form.detalle} onChange={(e) => update('detalle', e.target.value)} placeholder="Business location or merchant"/></label>
            <label className="wide">Notes<textarea rows="3" value={form.notas} onChange={(e) => update('notas', e.target.value)} placeholder="Optional notes"/></label>
            <label className="checkbox-wide"><input type="checkbox" checked={form.extranjero} onChange={(e) => update('extranjero', e.target.checked)}/> Foreign transaction</label>
          </div>
          <div className="modal-actions">{record && <button type="button" className="delete-button" onClick={onDelete}><Icon name="icoTrash"/> Borrar</button>}<div>
            <button type="button" className="cancel-button" onClick={onClose}>Cancelar</button>
            <button type="submit" className="save-button" disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button></div></div>
        </form>
      </div>
    </div>
  )
}

export default App
