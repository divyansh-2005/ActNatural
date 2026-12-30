const glyphs={
 play:'<path fill="currentColor" d="M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z"/>',
 group:'<circle cx="9" cy="8" r="4"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 4q6 4 0 8m2 3q4 1 4 5"/>',
 volume:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 4q7 8 0 16"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5"/>',
 settings:'<path d="m10 2 4 0 .6 2.8 2.2 1.3 2.8-.9 2 3.6-2.2 2v2.5l2.2 2-2 3.5-2.8-.9-2.2 1.3L14 22h-4l-.6-2.8-2.2-1.3-2.8.9-2-3.5 2.2-2v-2.5l-2.2-2 2-3.6 2.8.9 2.2-1.3z"/><circle cx="12" cy="12" r="3.5"/>',
 expand:'<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
 book:'<path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15"/>',
 back:'<path d="M10 5 3 12l7 7M3 12h18"/>',next:'<path d="m9 5 7 7-7 7"/>',prev:'<path d="m15 5-7 7 7 7"/>',
 close:'<path d="m5 5 14 14m0-14L5 19"/>',pause:'<path stroke-width="5" d="M8 5v14m8-14v14"/>',
 card:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
 heart:'<path fill="currentColor" d="M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6z"/>',
 clock:'<circle cx="12" cy="13" r="9"/><path d="M12 9v5l3 2M10 2h4"/>',
 exit:'<path d="M12 3H4v18h8m-2-9h12l-4-4m4 4-4 4"/>',
 bolt:'<path fill="currentColor" d="M14 2 4 14h7l-1 8 10-12h-7z"/>',
 mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4"/>',
 star:'<path fill="currentColor" d="m12 2 3 7 7 .5-5 5 1 7-6-3.5-6 3.5 1-7-5-5L9 9Z"/>',
 map:'<path d="m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15"/>',
 eye:'<path d="M2 12Q12 -3 22 12 12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16H3V3h13v1"/>'
}
export function icon(name){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">'+glyphs[name]+'</svg>'}
const props={
 chair:'<path fill="#939ffa" d="M29 36V52M18 53Q29 48 41 53"/><circle cx="18" cy="54" r="3"/><circle cx="41" cy="54" r="3"/><rect x="12" y="7" width="35" height="29" rx="9" fill="#758aff"/><rect x="9" y="32" width="41" height="10" rx="5" fill="#acbdff"/>',
 sofa:'<rect x="8" y="10" width="44" height="30" rx="10" fill="#fa7566"/><path fill="#ea534e" d="M10 46Q4 46 4 39V28a6 6 0 0 1 12 0v5h28v-5a6 6 0 0 1 12 0v11q0 7-6 7z"/>',
 lamp:'<path d="M30 30v17M20 50h20" stroke-width="5"/><path fill="#ffb534" d="m11 35 7-28h24l7 28z"/><path d="M44 35v8"/>',
 bin:'<path fill="#57d4ae" d="M11 13h38l-5 38H16z"/><rect x="8" y="7" width="44" height="8" rx="4" fill="#69efbd"/><path d="M22 35v9m8-9v9m8-9v9"/>',
 cart:'<path d="M2 6h7l9 36h27" fill="none"/><path fill="#7dd9f5" d="M10 12h44l-6 22H16z"/><circle cx="20" cy="49" r="4"/><circle cx="43" cy="49" r="4"/>',
 mirror:'<rect x="12" y="46" width="36" height="7" rx="3" fill="#976456"/><ellipse cx="30" cy="26" rx="20" ry="23" fill="#db97fa"/><ellipse cx="30" cy="26" rx="15" ry="18" fill="#c6f4ff"/><path d="m24 37 6-6" stroke="white"/>'
}
export function portrait(type){return '<svg viewBox="0 0 60 60" aria-hidden="true" fill="#172642" stroke="#14233e" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">'+props[type]+'<g stroke="none"><ellipse cx="24" cy="22" rx="3" ry="4.3"/><ellipse cx="36" cy="22" rx="3" ry="4.3"/></g></svg>'}
