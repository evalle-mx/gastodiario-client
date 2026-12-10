import Icon from './Icon'
import { currency, getId, getPrimaryOperation, getRecordTags, getStatementDate, getVisibleAmounts, number, shortDate } from '../utils/transactionFormatting'

function TransactionsTable({ records, onEdit, appearance = 'default', alternateDayGroups = false }) {
  const rows = records.reduce((result, record) => {
    const dateKey = getStatementDate(record.fecha)
    const previousRow = result[result.length - 1]
    const dayGroupIndex = !alternateDayGroups ? 0 : previousRow?.dateKey === dateKey ? previousRow.dayGroupIndex : (previousRow?.dayGroupIndex ?? -1) + 1

    result.push({ record, dateKey, dayGroupIndex })
    return result
  }, [])

  return (
    <table>
      <thead><tr><th>Operacion</th><th>Categorias</th><th>Account</th><th className="align-right">Amount</th><th>Date</th><th></th></tr></thead>
      <tbody>
        {rows.map((row) => {
          const { record } = row
          const income = number(record.ingreso) > 0
          const amounts = getVisibleAmounts(record)
          const badge = getPrimaryOperation(record)

          return (
            <tr key={getId(record)} className={alternateDayGroups ? `day-group-${row.dayGroupIndex % 2}` : ''}>
              <td><div className="transaction-name">
                <div className={`merchant ${appearance === 'overview' ? badge.tone : income ? 'income' : ''}`}>{appearance === 'overview' ? badge.label : (record.concepto || '?').slice(0, 1).toUpperCase()}</div>
                <div><strong>{record.concepto || 'Untitled transaction'}</strong>
                <small>{record.detalle || record.amt?.descripcion || 'No details'}</small></div></div></td>
              <td>
                <div className="tag-list">
                  {getRecordTags(record).map((tag, index) => <span key={`${tag}-${index}`} className="tag">{tag}</span>)}
                </div>
              </td>
              <td>{record.banco || 'N/A'}</td>
              <td className="align-right">
                <div className="amount-stack">
                  {amounts.length === 0 ? <span className="amount">—</span> : amounts.map((item) => (
                    <span key={item.key} className={`amount ${item.positive ? 'positive' : ''}`}>
                      {item.positive ? '+' : ''}{currency(item.value, record.moneda)} <small>{item.label}</small>
                    </span>
                  ))}
                </div>
              </td>
              <td>{shortDate(record.fecha)}</td>
              <td><button className="row-action" onClick={() => onEdit(record)} aria-label={`Edit ${record.concepto}`}><Icon name="icoArrow" size={17}/></button></td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export default TransactionsTable
