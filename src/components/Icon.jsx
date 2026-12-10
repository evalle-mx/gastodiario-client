function Icon({ name, size = 20 }) {
  const paths = {
    icoGrid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
    icoCard: <><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/></>,
    icoChart: <><path d="M3 3v18h18"/><path d="m7 16 4-5 4 3 5-7"/></>,
    icoPlus: <><path d="M12 5v14M5 12h14"/></>,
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

export default Icon
