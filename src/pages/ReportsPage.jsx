function ReportsPage({ error, loadRecords, reportCards, totals, records, currency }) {
  return (
    <>
      <header className="topbar">
        <div><p className="eyebrow">Finanzas personales</p><h1>Reports</h1></div>
      </header>

      {error && <div className="notice"><span>{error}</span><button onClick={loadRecords}>Retry</button></div>}

      <section className="reports-grid">
        {reportCards.map((card) => (
          <article key={card.label} className={`report-card ${card.tone}`}>
            <p className="eyebrow">Resumen</p>
            <h2>{card.value}</h2>
            <p>{card.label}</p>
          </article>
        ))}
      </section>

      <section className="transactions">
        <div className="section-heading"><div><p className="eyebrow">Desglose</p><h2>Reporte de movimientos</h2></div></div>
        <div className="report-list">
          <div className="report-row"><span>Ingresos</span><strong>{currency(totals.ingreso)}</strong></div>
          <div className="report-row"><span>Credito</span><strong>{currency(totals.credito)}</strong></div>
          <div className="report-row"><span>Debito</span><strong>{currency(totals.debito)}</strong></div>
          <div className="report-row"><span>Efectivo</span><strong>{currency(totals.efectivo)}</strong></div>
          <div className="report-row"><span>Transacciones</span><strong>{records.length}</strong></div>
        </div>
      </section>
    </>
  )
}

export default ReportsPage
