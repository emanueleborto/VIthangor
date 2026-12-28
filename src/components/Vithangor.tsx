/** Sprite su griglia 80 × 88. Gli stivali e l'ombra restano sul pavimento. */
export function Vithangor({print=false}:{print?:boolean}){
  return <svg className={print?'p-portrait':'dwarf'} viewBox="0 0 80 88" shapeRendering="crispEdges" role="img" aria-label="Vithangor Moskar, nano di Gliecia, con mazza e scudo">
    <ellipse cx="40" cy="82" rx="33" ry="3" fill="#060815" opacity=".8"/>
    <g className="cloak">
      <path fill="#130f20" d="M22 30h32l7 32 6 12-10-2-9 5-12-5-14 3-5-4-14 3 8-11 5-24z"/>
      <path fill="#5a1b33" d="M22 32l34 4 6 30 3 6-10-4-9 7-6-6-20 1-13 2 7-11z"/>
      <path fill="#9d303c" d="M20 39l-6 26-6 6 6-2 7-13-3 13 5 1 4-23z"/>
      <path fill="#de6950" d="M10 69l4-6 5-18-3 18-3 6z"/>
    </g>
    {/* Stivali ferrati */}
    {[0,1].map(i=><g key={i} transform={i?'translate(82 0) scale(-1 1)':undefined}>
      <path fill="#110f1b" d="M23 56h17l-3 12-1 14H15v-5l6-5z"/>
      <path fill="#573337" d="M24 64h12l-2 10H22zM21 74h11l2 5H17v-2z"/>
      <path fill="#805044" d="M24 67h5l-2 7h-5zM19 76h8v2H17z"/>
      <path fill="#b78a58" d="M21 70l14 2v2l-14-2zM23 65h13v2H23z"/>
      <path fill="#ffda88" d="M24 65h5v1h-5zM23 71h3v2h-3z"/>
      <path fill="#82929c" d="M17 77h2v-2h6v1h2v3H17zM28 77h5v2h-5z"/>
      <path fill="#d2e6e3" d="M19 76h5v1h-5zM17 78h3v1h-3z"/>
    </g>)}
    <path fill="#121322" d="M23 43h34l5 20-9 4-11-2-12 3-12-5z"/>
    <path fill="#394257" d="M25 47h29l5 15-8 3-10-4-10 5-10-4z"/>
    {Array.from({length:5},(_,i)=><path key={i} stroke="#8b909e" strokeWidth="1.5" strokeDasharray="2 2" d={'M'+(24-i%2)+' '+(53+i*2)+'h32'}/>)}
    <path fill="#331728" d="M31 48h20l-1 20-9 6-10-6z"/>
    <path fill="#952838" d="M33 51h15v16l-7 5-8-5z"/>
    <path fill="#e1ae61" d="M33 52h1v14l7 4 6-4V52h1v15l-7 5-8-5zM40 56l4 5-4 5-3-5z"/>
    <path fill="#672237" d="M40 59l2 2-2 2-1-2z"/>
    <g className="breath">
      <path fill="#100f1c" d="M16 28l10-6h27l10 7 3 17-11 8H23L9 48l2-12z"/>
      <path fill="#444d60" d="M20 29l36-1v22H21l-9-5 2-10z"/>
      <path fill="#7e8d9f" d="M14 37h7l-4 9-5-3zM27 33h24v13H26z"/>
      <path fill="#91253b" d="M22 25l9 1 5 21-10 1zM49 28l8-2-5 23h-9z"/>
      <path fill="#d99754" d="M25 29l5 18h2l-5-19zM50 28h2l-5 20h-2z"/>
      <path fill="#281927" d="M23 46l17 2 16-2v7l-16 2-17-2z"/>
      <path fill="#724337" d="M24 47l16 2 14-2v4l-14 2-16-2z"/>
      <path fill="#e3a652" d="M36 47h10v7H36zM28 49h2v2h-2zM50 49h2v2h-2z"/>
      <path fill="#352232" d="M38 49h6v3h-6z"/>
      <path fill="#ffe395" d="M36 47h9v1h-9zM41 50h4v1h-4z"/>
      {/* Pelliccia */}
      <path fill="#555062" d="M10 36l3-7 5-3 5-4 11-2 15 1 12 4 6 10-7-1-2 4-5-4-7 3-14-2-5 4-3-4-7 4 1-4z"/>
      <path fill="#a99b97" d="M11 34l5-6 8-5 10-2 19 2 8 4 4 6-6-3 1 4-5-3-3 4-4-6-18 2-3 5-2-5-6 5 1-5z"/>
      <path fill="#e8dfc9" d="M12 33l5-6 7-4 9-2-3 4-6 5 1-4-6 6 1-4zM49 23l8 1 6 5-8-2 2 3z"/>
      <path fill="#fff5df" d="M19 26l5-3h4l-5 2-7 5zM12 32h3v1h-3z"/>
      <path fill="#251a26" d="M21 31h5l2 2v5l-2 2h-5l-2-2v-5z"/>
      <path fill="#c68544" d="M21 32h5l1 2v3l-2 2h-4l-1-2v-3z"/>
      <path fill="#4a2430" d="M22 34h3v3h-3z"/>
      <path fill="#ffe5a0" d="M21 33h4v1h-4zM20 35h1v2h-1z"/>
      {/* Viso scoperto, capelli e barba */}
      <g className="head">
        <path fill="#19101c" d="M26 22l1-10 4-4 6-2 8 1 4 3 3 6-1 7 4 5-2 9-5 4-5 6-7-2-3-5-5-3-2-8-3-3v-4z"/>
        <path fill="#792f27" d="M27 23l2-11 5-3 7-2 7 3 3 5-9 1-7 5-3 7-5-2z"/>
        <path fill="#b64a2b" d="M28 19l2-7 8-5 8 2 3 3-7-2-10 5zM28 22l6-6 4-1-5 4z"/>
        <path fill="#ed8650" d="M29 15l3-5 6-3 6 1-9 2zM34 14l5-4h5l-6 2zM27 20l5-5-2 4z"/>
        <path fill="#974135" d="M34 18l7-5 7 1 2 4-1 4 4 4-4 3-13 1-4-7-4 2-2-3 1-3 5 1z"/>
        <path fill="#dd8553" d="M36 17l5-4 6 1 2 4-7 4-4 4-3-3zM28 20l4 2-2 1zM46 21l6 4-3 2-5-2z"/>
        <path fill="#ffca86" d="M40 15l4-2 3 1-2 2h-5zM46 22l5 3h-5zM35 21h2v2h-2z"/>
        <path fill="#29141d" d="M34 17l7 1 4 3-2 2-7-2zM46 20l4-3 1 5-3 1z"/>
        <path className="eyes" fill="#ffecbd" d="M39 20h3v1h-3zM48 20h1v1h-1z"/>
        <path fill="#4d1f24" d="M32 23l7 5 5-2 5 2 2-2 3 5-4 7-4 1-3 6-6-2-4-6-5-3z"/>
        <path fill="#a43e25" d="M32 24l5 4 7-2-5 6-4-2 3 6-6-4zM47 27l5 2 1 5-4-4zM39 32l4 3 5-3-3 8-4 4zM30 30l4 5 2 4-5-5z"/>
        <path fill="#df6933" d="M32 25l4 5-2 1zM36 29l6-3-2 3-4 2zM47 27l5 3-1 2zM39 33l4 3 2-2-2 5zM36 36l5 6-3-1zM49 32l2 3-3 2z"/>
        <path fill="#ffb365" d="M37 28h3v1h-3zM32 27h1v3h-1zM40 35h2v1h-2z"/>
        <path fill="#efb44d" d="M31 35h5v2h-4zM46 38h4v2h-5zM39 42h6v2h-5z"/>
      </g>
      {/* Scudo con la clessidra di Noxis */}
      <path fill="#110e1b" d="M50 37l12-5 12 5-1 18-5 7-7 4-8-6-4-9z"/>
      <path fill="#a56c3c" d="M51 38l11-5 11 5-1 16-5 7-6 3-7-5-4-9z"/>
      <path fill="#ffdb88" d="M51 38l11-5 10 5-10-3-10 5v10l3 8-5-8z"/>
      <path fill="#202031" d="M53 40l9-4 9 4-1 13-4 6-5 3-6-5-3-8z"/>
      <path fill="#525870" d="M54 41l8-4-1 23-5-5-3-7z"/>
      <path fill="#343347" d="M56 42l6-3 6 3-1 11-6 6-5-6z"/>
      <path fill="#efbc66" d="M57 42h10v2h-2v2l-2 2v1l2 2v2h2v2H56v-2h2v-2l2-2v-1l-2-2v-2h-1z"/>
      <path fill="#422231" d="M60 44h4l-2 3zM59 53l3-3 2 3z"/>
      <path fill="#fff0b0" d="M61 35h2v2h-2zM52 39h2v2h-2zM70 39h2v2h-2zM60 61h2v2h-2z"/>
      {/* Mazza flangiata e guanto */}
      <path fill="#130f1d" d="M8 28l5-1 9 33-5 2z"/>
      <path fill="#b76d37" d="M10 28l2-1 9 32-3 1z"/>
      <path fill="#151221" d="M2 25l2-6 3-1 2-4 3 4 5 3 1 9-4 5-7 1-4-5z"/>
      <path fill="#626580" d="M3 25l3-6 4-1 6 4 1 7-4 4-6 1-3-4z"/>
      <path fill="#b9d1da" d="M3 25l3-6-1 8 2 6-3-3zM8 19l3 2 2 11-3-1zM12 19l4 3 1 5-3-5z"/>
      <path fill="#f3f5de" d="M4 23h2v3H4zM8 19h2v4H8z"/>
      <path fill="#e6ac58" d="M8 34l8-2v3l-8 2zM16 58l6-2 1 4-6 2z"/>
      <path fill="#180f1d" d="M10 44l9-3 5 4-2 8-8 2-5-5z"/>
      <path fill="#8b4c3a" d="M10 45l8-3 4 4-2 6-6 1-3-4z"/>
      <path fill="#e59558" d="M10 45l7-2 2 2-7 2zM12 48l6-2-1 2-5 2zM14 51h4v1h-4z"/>
    </g>
  </svg>;
}
