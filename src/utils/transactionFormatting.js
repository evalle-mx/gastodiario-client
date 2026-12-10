export const getId = (record) => record._id || record.id
export const number = (value) => Number(value) || 0
export const currency = (value, code = 'CAD') => new Intl.NumberFormat('en-CA', { style: 'currency', currency: code || 'CAD' }).format(number(value))
export const shortDate = (value) => value ? new Date(value.length === 10 ? `${value}T12:00:00` : value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
export const parseDate = (value) => {
  if (!value) return null
  const parsed = new Date(String(value).length === 10 ? `${value}T12:00:00` : value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}
export const getStatementDate = (value) => value ? String(value).slice(0, 10) : ''
export const getRecordType = (record) => number(record.ingreso) > 0 ? 'Ingresos' : 'Gastos'
export const getRecordTags = (record) => {
  const tags = Array.isArray(record.etiquetas) ? record.etiquetas.filter(Boolean) : []
  return tags.length > 0 ? tags : [number(record.ingreso) > 0 ? 'Ingreso' : 'Gasto']
}
export const getVisibleAmounts = (record) => [
  { key: 'ingreso', label: 'Ingreso', value: number(record.ingreso), positive: true },
  { key: 'credito', label: 'Credito', value: number(record.credito) },
  { key: 'debito', label: 'Debito', value: number(record.debito) },
  { key: 'efectivo', label: 'Efectivo', value: number(record.efectivo) },
].filter(({ value }) => value !== 0)
export const getPrimaryOperation = (record) => {
  if (number(record.ingreso) > 0) return { label: 'In', tone: 'income' }
  if (number(record.efectivo) > 0) return { label: 'Cx', tone: 'cash' }
  if (number(record.credito) > 0) return { label: 'CC', tone: 'credit' }
  if (number(record.debito) > 0) return { label: 'DC', tone: 'debit' }
  return { label: '?', tone: 'default' }
}
