export default function StatusIcon({type}) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {type==='success'?<path d="m6 12 4 4 8-8"/>:type==='pending'?<path d="M12 6v6l4 2"/>:type==='cancel'?<path d="M6 12h12"/>:type==='loss'?<path d="m7 7 10 10M7 17 17 7"/>:<path d="M12 6v8M12 18h.01"/>}
  </svg>;
}
