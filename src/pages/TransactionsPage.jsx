import Icon from '../components/Icon'
import TransactionsTable from '../components/TransactionsTable'

function TransactionsPage({ error, loadRecords, openCreate, balance, currency, totals, expenses, records, search, setSearch, type, setType, loading, filteredRecords, onEdit }) {
  return (
    <>
      <header className="topbar">
        <div><p className="eyebrow">Finanzas personales</p><h1>General</h1></div>
        <button className="add-button" onClick={openCreate}><Icon name="icoPlus"/> Agregar</button>
      </header>

      {error && <div className="notice"><span>{error}</span><button onClick={loadRecords}>Retry</button></div>}

      <section className="summary-grid">
        <article className="summary-card balance-card">
          <div className="card-label"><span>Balance disponible </span></div>
          <h2>{currency(balance)}</h2>
          <p>Todas las cuentas</p>
        </article>
        <article className="summary-card"><div className="card-label"><span>Ingresos</span><span className="dot income"/></div><h2>{currency(totals.ingreso)}</h2><p>Todo el periodo </p></article>
        <article className="summary-card"><div className="card-label"><span>Gastos</span><span className="dot expense"/></div><h2>{currency(expenses)}</h2><p>efectivo, credito & debito </p></article>
        <article className="summary-card"><div className="card-label"><span>Transacciones</span></div><h2>{records.length}</h2><p>Operaciones registradas </p></article>
      </section>

      <section className="transactions">
        <div className="section-heading"><div><p className="eyebrow">Actividad</p><h2>Transacciones Recientes</h2></div></div>
        <div className="toolbar">
          <label className="search"><Icon name="icoBusqueda" size={18}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar transaction"/></label>
          <label className="filter"><Icon name="icoFilter" size={18}/><select value={type} onChange={(event) => setType(event.target.value)}><option>Todos</option><option>Ingresos</option><option>Gastos</option></select><Icon name="icoDown"/></label>
        </div>

        <div className="table-wrap">
          {loading ? <div className="empty">Cargando transacciones...</div> : filteredRecords.length === 0 ? <div className="empty">No hay Transacciones coincidentes.</div> : (
            <TransactionsTable records={filteredRecords} onEdit={onEdit}/>
          )}
        </div>
      </section>
    </>
  )
}

export default TransactionsPage
