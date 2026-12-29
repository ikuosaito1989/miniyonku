const paths={
  sound:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  player:'M8 7a4 4 0 1 1 8 0 4 4 0 1 1-8 0 M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2Z',
  book:'M12 6Q8 3 2 5v15q6-2 10 0 4-2 10 0V5q-6-2-10 1v14',
  save:'M4 3h13l4 4v14H3V3Z M8 3v6h8V3 M7 21v-8h10v8',
  tool:'M14 4a6 6 0 0 0-3 7L3 19l2 2 8-8a6 6 0 0 0 8-7l-4 4-3-3 4-4q-2-1-4 1Z',
  options:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h4m4 0h10M7 4h4v4H7zm7 6h4v4h-4zm-7 6h4v4H7z',
  mute:'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  flag:'M4 21V4h16l-4 5 4 5H4M9 4v10',
  close:'M5 5l14 14M19 5 5 19',
};
export function PitIcon({name}:{name:keyof typeof paths}){
  return <svg className="pit-icon" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d={paths[name]}/></svg>;
}
