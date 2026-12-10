import { useEffect, useMemo, useState } from 'react'
import './App.css'
import operationTags from './data/operation-tags.json'
import Icon from './components/Icon'
import MonthlyView from './pages/MonthlyView'
import TransactionsPage from './pages/TransactionsPage'
import ReportsPage from './pages/ReportsPage'
import { currency, getId, getRecordType, getStatementDate, number, parseDate } from './utils/transactionFormatting'

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')
// const collectionCandidates = ['/records', '/record', '/api/record'] //* Para varias rutas posibles (1)
const path = '/record' // Example path, replace with actual path logic
const foreignCurrencies = ['COP', 'MXN', 'USD']
const bankEntities = [
  { entity: '', currency: 'CAD' },
  { entity: 'Scotiabank', currency: 'CAD' },
  { entity: 'TD', currency: 'CAD' },
  { entity: 'BBVA', currency: 'MXN' },
]
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const defaultToday = new Date()
const defaultMonth = defaultToday.getMonth() + 1
const defaultYear = defaultToday.getFullYear()
const navItems = [
  { key: 'overview', label: 'Monthly-view', icon: 'icoGrid' },
  { key: 'transactions', label: 'Transactions', icon: 'icoCard' },
  { key: 'reports', label: 'Reports', icon: 'icoChart' },
]
const emptyForm = {
  concepto: '',  ingreso: 0,  efectivo: 0,  credito: 0,  debito: 0,  moneda: 'CAD',  banco: '',
  fecha: new Date().toISOString().slice(0, 10),
  rawText: '', etiquetas: '', detalle: '',
  extranjero: false,  amt: { descripcion: '', cantidad: 0, divisa: 'MXN' },
}

/* Funciones auxiliares para normalizar texto y procesar conceptos. */
const normalizeText = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const tokenizeText = (value) => normalizeText(value).split(/\s+/).filter(Boolean)
const toMNumber = (value) => {
  const parsed = Number.parseFloat(String(value).replace(/[^0-9.-]+/g, ''))
  return Number.isFinite(parsed) ? parsed : 0
}
const parseConceptoMetadata = (rawText) => {
  const firstParenthesis = rawText.indexOf('(')
  const lastParenthesis = rawText.lastIndexOf(')')
  const firstBracket = rawText.indexOf('[')
  const lastBracket = rawText.lastIndexOf(']')
  const detail = firstParenthesis !== -1 && lastParenthesis > firstParenthesis
    ? rawText.substring(firstParenthesis + 1, lastParenthesis).trim()
    : null
  const foreignAmount = firstBracket !== -1 && lastBracket > firstBracket
    ? toMNumber(rawText.substring(firstBracket + 1, lastBracket).trim())
    : 0
  const extranjero = rawText.startsWith('*') || (rawText.includes('[') && rawText.includes(']'))
  const concepto = rawText
    .replace(/^\*\s*/, '')
    .replace(/\s*\[[^\]]*\]\s*/, '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim()

  return {
    concepto,
    detail,
    extranjero,
    foreignAmount,
  }
}
const getSuggestedTags = (concepto) => {
  const normalizedConcepto = normalizeText(concepto)
  const conceptoTokens = tokenizeText(concepto)

  if (!normalizedConcepto) return operationTags.map(({ tag }) => tag)

  return operationTags
    .map(({ tag, tokens }) => {
      const score = tokens.reduce((bestScore, token) => {
        const normalizedToken = normalizeText(token)
        if (!normalizedToken) return bestScore
        const tokenWords = normalizedToken.split(/\s+/)
        let currentScore = 0

        if (normalizedConcepto.includes(normalizedToken) || normalizedToken.includes(normalizedConcepto)) {
          currentScore = Math.max(currentScore, 4)
        }

        const sharedWords = tokenWords.filter((word) => conceptoTokens.includes(word)).length
        if (sharedWords > 0) {
          currentScore = Math.max(currentScore, sharedWords)
        }

        return Math.max(bestScore, currentScore)
      }, 0)

      return { tag, score }
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score || left.tag.localeCompare(right.tag))
    .map(({ tag }) => tag)
}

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
  const [activeView, setActiveView] = useState('overview')
  const [search, setSearch] = useState('')
  const [type, setType] = useState('Todos')
  const [overviewMonth, setOverviewMonth] = useState(defaultMonth)
  const [overviewYear, setOverviewYear] = useState(defaultYear)
  const [overviewTypes, setOverviewTypes] = useState({ ingreso: true, efectivo: true, debito: true, credito: true })
  const [overviewFilterByCategory, setOverviewFilterByCategory] = useState(false)
  const [overviewSelectedCategories, setOverviewSelectedCategories] = useState([])
  const [overviewCategoryModal, setOverviewCategoryModal] = useState(false)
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
    const recordType = getRecordType(record)
    return matchesSearch && (type === 'Todos' || recordType === type)
  }), [records, search, type])

  const availableYears = useMemo(() => {
    const years = records
      .map((record) => parseDate(record.fecha)?.getFullYear())
      .filter(Boolean)
    return [...new Set(years)].sort((left, right) => right - left)
  }, [records])

  const effectiveOverviewYear = useMemo(() => {
    if (availableYears.includes(overviewYear)) return overviewYear
    if (availableYears.includes(defaultYear)) return defaultYear
    return availableYears[0] || defaultYear
  }, [availableYears, overviewYear])

  const availableMonths = useMemo(() => {
    const months = records
      .map((record) => parseDate(record.fecha))
      .filter((date) => date && date.getFullYear() === effectiveOverviewYear)
      .map((date) => date.getMonth() + 1)
    return [...new Set(months)].sort((left, right) => left - right)
  }, [effectiveOverviewYear, records])

  const effectiveOverviewMonth = useMemo(() => {
    if (availableMonths.includes(overviewMonth)) return overviewMonth
    if (effectiveOverviewYear === defaultYear && availableMonths.includes(defaultMonth)) return defaultMonth
    return availableMonths[0] || defaultMonth
  }, [availableMonths, effectiveOverviewYear, overviewMonth])

  const overviewYearOptions = availableYears.length > 0 ? availableYears : [defaultYear]
  const overviewMonthOptions = availableMonths.length > 0 ? availableMonths : [defaultMonth]
  const availableOverviewCategories = useMemo(() => [...new Set([
    ...operationTags.map(({ tag }) => tag),
    ...records.flatMap((record) => Array.isArray(record.etiquetas) ? record.etiquetas.filter(Boolean) : []),
  ])].sort((left, right) => left.localeCompare(right)), [records])

  const overviewRecords = useMemo(() => records
    .filter((record) => {
      const date = parseDate(record.fecha)
      if (!date) return false

      const matchesMonth = date.getFullYear() === effectiveOverviewYear && date.getMonth() + 1 === effectiveOverviewMonth
      const matchesType = ['ingreso', 'efectivo', 'debito', 'credito'].some((field) => overviewTypes[field] && number(record[field]) > 0)
      const recordCategories = Array.isArray(record.etiquetas) ? record.etiquetas.filter(Boolean) : []
      const matchesCategory = !overviewFilterByCategory || overviewSelectedCategories.length === 0 || recordCategories.some((tag) => overviewSelectedCategories.includes(tag))
      return matchesMonth && matchesType && matchesCategory
    })
    .sort((left, right) => (parseDate(right.fecha)?.getTime() || 0) - (parseDate(left.fecha)?.getTime() || 0)), [effectiveOverviewMonth, effectiveOverviewYear, overviewFilterByCategory, overviewSelectedCategories, overviewTypes, records])

  const overviewTotals = useMemo(() => ({
    ingreso: overviewRecords.reduce((sum, record) => sum + number(record.ingreso), 0),
    efectivo: overviewRecords.reduce((sum, record) => sum + number(record.efectivo), 0),
    debito: overviewRecords.reduce((sum, record) => sum + number(record.debito), 0),
    credito: overviewRecords.reduce((sum, record) => sum + number(record.credito), 0),
  }), [overviewRecords])

  const reportCards = useMemo(() => ([
    { label: 'Ingresos', value: currency(totals.ingreso), tone: 'positive' },
    { label: 'Credito', value: currency(totals.credito), tone: 'neutral' },
    { label: 'Debito', value: currency(totals.debito), tone: 'neutral' },
    { label: 'Efectivo', value: currency(totals.efectivo), tone: 'neutral' },
    { label: 'Gasto total', value: currency(expenses), tone: 'negative' },
    { label: 'Balance', value: currency(balance), tone: balance >= 0 ? 'positive' : 'negative' },
  ]), [balance, expenses, totals.credito, totals.debito, totals.efectivo, totals.ingreso])

  const openCreate = () => {
    setForm({ ...emptyForm, etiquetas: '', amt: { ...emptyForm.amt } })
    setModal('create')
  }

  const openEdit = (record) => {
    setForm({
      ...emptyForm,
      ...record,
      rawText: record.rawText ?? record.concepto ?? '',
      fecha: record.fecha ? String(record.fecha).slice(0, 10) : '',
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
          {navItems.map((item) => (
            <button type="button" key={item.key} className={`nav-item ${activeView === item.key ? 'active' : ''}`} onClick={() => setActiveView(item.key)}>
              <Icon name={item.icon}/><span>{item.label}</span>
            </button>
          ))}
        </nav>
        <button type="button" className="profile"><div className="avatar">EV</div><div><strong>Ernesto Valle</strong><small>Personal account</small></div></button>
      </aside>

      <main>
        {activeView === 'overview' && <MonthlyView
          error={error}
          loadRecords={loadRecords}
          openCreate={openCreate}
          monthNames={monthNames}
          effectiveMonth={effectiveOverviewMonth}
          effectiveYear={effectiveOverviewYear}
          setMonth={setOverviewMonth}
          monthOptions={overviewMonthOptions}
          setYear={setOverviewYear}
          yearOptions={overviewYearOptions}
          transactionTypes={overviewTypes}
          setTransactionTypes={setOverviewTypes}
          filterByCategory={overviewFilterByCategory}
          onCategoryFilterChange={(checked) => {
            setOverviewFilterByCategory(checked)
            setOverviewCategoryModal(checked)
          }}
          onOpenCategoryModal={() => setOverviewCategoryModal(true)}
          selectedCategories={overviewSelectedCategories}
          loading={loading}
          records={overviewRecords}
          onEdit={openEdit}
          totals={overviewTotals}
          currency={currency}
        />}
        {activeView === 'transactions' && <TransactionsPage
          error={error}
          loadRecords={loadRecords}
          openCreate={openCreate}
          balance={balance}
          currency={currency}
          totals={totals}
          expenses={expenses}
          records={records}
          search={search}
          setSearch={setSearch}
          type={type}
          setType={setType}
          loading={loading}
          filteredRecords={filtered}
          onEdit={openEdit}
        />}
        {activeView === 'reports' && <ReportsPage
          error={error}
          loadRecords={loadRecords}
          reportCards={reportCards}
          totals={totals}
          records={records}
          currency={currency}
        />}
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

      {overviewCategoryModal && <CategoryFilterModal
        categories={availableOverviewCategories}
        selectedCategories={overviewSelectedCategories}
        onClose={() => setOverviewCategoryModal(false)}
        onApply={(categories) => {
          setOverviewSelectedCategories(categories)
          setOverviewCategoryModal(false)
        }}
        onClear={() => {
          setOverviewSelectedCategories([])
          setOverviewCategoryModal(false)
        }}
      />}
    </div>
  )
}

function CategoryFilterModal({ categories, selectedCategories, onClose, onApply, onClear }) {
  const [draftCategories, setDraftCategories] = useState(selectedCategories)

  const toggleCategory = (category) => {
    setDraftCategories((current) => current.includes(category)
      ? current.filter((item) => item !== category)
      : [...current, category])
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal category-modal" role="dialog" aria-modal="true" aria-labelledby="category-filter-title">
        <div className="modal-header"><div><p className="eyebrow">Overview filter</p><h2 id="category-filter-title">Filter by category</h2></div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="icoClose"/></button></div>
        <div className="category-modal-body">
          {categories.length === 0 ? <div className="empty">No hay categorias disponibles.</div> : <div className="category-chip-list">
            {categories.map((category) => <button type="button" key={category} className={`category-chip ${draftCategories.includes(category) ? 'selected' : ''}`} onClick={() => toggleCategory(category)}>{category}</button>)}
          </div>}
        </div>
        <div className="modal-actions"><button type="button" className="delete-button" onClick={onClear}>Limpiar</button><div>
          <button type="button" className="cancel-button" onClick={onClose}>Cancelar</button>
          <button type="button" className="save-button" onClick={() => onApply(draftCategories)}>Aplicar</button></div></div>
      </div>
    </div>
  )
}


/**
 * Segmento de código que representa un modal para crear o editar transacciones financieras. 
 * Permite al usuario ingresar detalles de la transacción, como concepto, monto, fecha, banco, etiquetas y rawText.
 * También maneja la lógica de envío y eliminación de transacciones.
 * @param {*} param0 
 * @returns 
 */
function TransactionModal({ record, form, setForm, saving, onClose, onSubmit, onDelete }) {
  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }))
  const updateAmt = (field, value) => setForm((current) => ({ ...current, amt: { ...current.amt, [field]: value } }))
  const suggestedTags = useMemo(() => getSuggestedTags(form.concepto).slice(0, 8), [form.concepto])
  const suggestedBanks = useMemo(() => bankEntities.map(({ entity }) => entity).filter(Boolean), [])
  const currencyOptions = useMemo(() => [...new Set([...bankEntities.map(({ currency }) => currency), ...foreignCurrencies, form.moneda].filter(Boolean))], [form.moneda])
  const availableTagOptions = useMemo(() => {
    const selectedTags = form.etiquetas.split(',').map((tag) => tag.trim()).filter(Boolean)
    const merged = [...suggestedTags, ...operationTags.map(({ tag }) => tag)]
    return [...new Set(merged)].filter((tag) => !selectedTags.includes(tag))
  }, [form.etiquetas, suggestedTags])
  const applyTag = (tag) => {
    const selectedTags = form.etiquetas.split(',').map((value) => value.trim()).filter(Boolean)
    if (selectedTags.includes(tag)) return
    update('etiquetas', [...selectedTags, tag].join(', '))
  }
  const applyBank = (entity) => {
    const bankMatch = bankEntities.find((item) => item.entity === entity)
    setForm((current) => ({
      ...current,
      banco: entity,
      moneda: bankMatch?.currency || current.moneda,
    }))
  }
  const handleConceptoChange = (value) => {
    const metadata = parseConceptoMetadata(value)
    setForm((current) => {
      console.log('Updating form based on Raw Text');

      return {
        ...current,
        rawText: value,
        concepto: metadata.concepto,
        detalle: metadata.detail ?? '',
        extranjero: metadata.extranjero,
        amt: {
          ...current.amt,
          cantidad: metadata.foreignAmount,
          descripcion: metadata.detail || current.amt?.descripcion || '',
        },
      }
    })
  }
  const submit = (event) => {
    event.preventDefault()
    const payload = {
      rawText: form.rawText,
      concepto: form.concepto,
      ingreso: number(form.ingreso),
      efectivo: number(form.efectivo),
      credito: number(form.credito),
      debito: number(form.debito),
      moneda: form.moneda,
      banco: form.banco,
      fecha: form.fecha,
      fechaEstadoCuenta: getStatementDate(form.fecha),
      detalle: form.detalle,
      extranjero: form.extranjero,
      etiquetas: form.etiquetas.split(',').map((tag) => tag.trim()).filter(Boolean),
    }
    if (form.extranjero) {
      payload.amt = {
        descripcion: form.amt?.descripcion || '',
        cantidad: number(form.amt?.cantidad),
        divisa: form.amt?.divisa || 'MXN',
      }
    }
    onSubmit(payload)
  }
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-header"><div><p className="eyebrow">{record ? 'Editar' : 'Nueva'}</p><h2 id="modal-title">{record ? 'Detalles Operacion' : 'Agregar nueva'}</h2></div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="icoClose"/></button></div>
        <form onSubmit={submit}>
          <div className="form-grid">
            <label className="wide">Concepto<input required value={form.rawText} onChange={(e) => handleConceptoChange(e.target.value)} placeholder="Coffee shop"/></label>
            <label>Income<input type="number" step="0.01" min="0" value={form.ingreso} onChange={(e) => update('ingreso', e.target.value)}/></label>
            <label>Cash<input type="number" step="0.01" min="0" value={form.efectivo} onChange={(e) => update('efectivo', e.target.value)}/></label>
            <label>Credit<input type="number" step="0.01" min="0" value={form.credito} onChange={(e) => update('credito', e.target.value)}/></label>
            <label>Debit<input type="number" step="0.01" min="0" value={form.debito} onChange={(e) => update('debito', e.target.value)}/></label>
            <label>Currency
              <input list="currency-options" value={form.moneda} onChange={(e) => update('moneda', e.target.value.toUpperCase().slice(0, 3))} placeholder="CAD" maxLength="3"/>
              <datalist id="currency-options">
                {currencyOptions.map((code) => <option key={code} value={code} />)}
              </datalist>
            </label>
            <label>Bank
              <input list="bank-options" value={form.banco} onChange={(e) => applyBank(e.target.value)} placeholder="Scotiabank"/>
              <datalist id="bank-options">
                {suggestedBanks.map((entity) => <option key={entity} value={entity} />)}
              </datalist>
              <div className="tag-suggestions">
                {suggestedBanks.map((entity) => <button type="button" key={entity} className="tag-suggestion" onClick={() => applyBank(entity)}>{entity}</button>)}
              </div>
            </label>
            <label>Date<input type="date" value={form.fecha} onChange={(e) => update('fecha', e.target.value)}/></label>
            <label className="wide">Tags
              <input list="operation-tag-options" value={form.etiquetas} onChange={(e) => update('etiquetas', e.target.value)} placeholder="Restaurants, Friends"/>
              <datalist id="operation-tag-options">
                {availableTagOptions.map((tag) => <option key={tag} value={tag} />)}
              </datalist>
              {suggestedTags.length > 0 && <div className="tag-suggestions">
                {suggestedTags.map((tag) => <button type="button" key={tag} className="tag-suggestion" onClick={() => applyTag(tag)}>{tag}</button>)}
              </div>}
            </label>
            <label className="wide">Details<input value={form.detalle} onChange={(e) => update('detalle', e.target.value)} placeholder="Business location or merchant"/></label>
            <label className="checkbox-wide"><input type="checkbox" checked={form.extranjero} onChange={(e) => update('extranjero', e.target.checked)}/> Foreign transaction</label>
            {form.extranjero && <>
              <label>Descripcion<input value={form.amt?.descripcion || ''} onChange={(e) => updateAmt('descripcion', e.target.value)} placeholder="Original charge description"/></label>
              <label>Cantidad<input type="number" step="0.01" value={form.amt?.cantidad || 0} onChange={(e) => updateAmt('cantidad', e.target.value)}/></label>
              <label>Divisa<select value={form.amt?.divisa || 'MXN'} onChange={(e) => updateAmt('divisa', e.target.value)}>{foreignCurrencies.map((code) => <option key={code}>{code}</option>)}</select></label>
            </>}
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
