const paths = {
  expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  collapse: 'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
  move: 'M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3m4 4 3 3 3-3m4-10 3 3-3 3',
  pass: 'M3 12h18m-6-6 6 6-6 6',
  movement: 'M2 12h3m4 0h3m4 0h5m-6-6 6 6-6 6',
  undo: 'M9 4 3 10l6 6M4 10h10q7 0 7 9',
  redo: 'M15 4l6 6-6 6M20 10H10q-7 0-7 9',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
}

export function BoardIcon({ name }: { name: keyof typeof paths }) {
  return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
}
