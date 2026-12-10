import Icon from '../components/Icon'
import TransactionsTable from '../components/TransactionsTable'

function MonthlyView({
  error,
  loadRecords,
  openCreate,
  monthNames,
  effectiveMonth,
  effectiveYear,
  setMonth,
  monthOptions,
  setYear,
  yearOptions,
  transactionTypes,
  setTransactionTypes,
  filterByCategory,
  onCategoryFilterChange,
  onOpenCategoryModal,
  selectedCategories,
  loading,
  records,
  onEdit,
  totals,
  currency,
}) {
  return (
    <>
      <header className="topbar">
        <div><p className="eyebrow">Finanzas personales</p><h1>Monthly-view</h1></div>
        <button className="add-button" onClick={openCreate}><Icon name="icoPlus"/> Agregar</button>
      </header>

      {error && <div className="notice"><span>{error}</span><button onClick={loadRecords}>Retry</button></div>}

      <section className="transactions">
        <div className="section-heading"><div><p className="eyebrow">Actividad mensual</p><h2>{monthNames[effectiveMonth - 1]} {effectiveYear}</h2></div></div>
        <div className="toolbar overview-toolbar">
          <label className="filter"><select value={effectiveMonth} onChange={(event) => setMonth(Number(event.target.value))}>{monthOptions.map((month) => <option key={month} value={month}>{monthNames[month - 1]}</option>)}</select><Icon name="icoDown"/></label>
          <label className="filter"><select value={effectiveYear} onChange={(event) => setYear(Number(event.target.value))}>{yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}</select><Icon name="icoDown"/></label>
          <div className="checkbox-filters">
            {[
              { key: 'ingreso', label: 'Ingreso' },
              { key: 'efectivo', label: 'Efectivo' },
              { key: 'debito', label: 'Debito' },
              { key: 'credito', label: 'Credito' },
            ].map((item) => (
              <label key={item.key} className="checkbox-filter">
                <input type="checkbox" checked={transactionTypes[item.key]} onChange={(event) => setTransactionTypes((current) => ({ ...current, [item.key]: event.target.checked }))}/>
                <span>{item.label}</span>
              </label>
            ))}
            <label className="checkbox-filter">
              <input type="checkbox" checked={filterByCategory} onChange={(event) => onCategoryFilterChange(event.target.checked)}/>
              <span>ByCategory</span>
            </label>
            {filterByCategory && <button type="button" className="filter-link" onClick={onOpenCategoryModal}>{selectedCategories.length > 0 ? `${selectedCategories.length} selected` : 'Choose categories'}</button>}
          </div>
        </div>
        <div className="table-wrap">
          {loading ? <div className="empty">Cargando transacciones...</div> : records.length === 0 ? <div className="empty">No hay transacciones para este mes.</div> : (
            <TransactionsTable records={records} onEdit={onEdit} appearance="overview" alternateDayGroups />
          )}
        </div>
      </section>

      <section className="summary-grid overview-summary-grid">
        <article className="summary-card"><div className="card-label"><span>Ingreso</span><span className="dot income"/></div><h2>{currency(totals.ingreso)}</h2><p>Acumulado del mes</p></article>
        <article className="summary-card"><div className="card-label"><span>Efectivo</span><span className="dot cash"/></div><h2>{currency(totals.efectivo)}</h2><p>Acumulado del mes</p></article>
        <article className="summary-card"><div className="card-label"><span>Debito</span><span className="dot debit"/></div><h2>{currency(totals.debito)}</h2><p>Acumulado del mes</p></article>
        <article className="summary-card"><div className="card-label"><span>Credito</span><span className="dot credit"/></div><h2>{currency(totals.credito)}</h2><p>Acumulado del mes</p></article>
      </section>
    </>
  )
}

export default MonthlyView
