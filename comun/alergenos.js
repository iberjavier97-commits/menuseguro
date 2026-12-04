/* ==========================================================================
   MenúSeguro · código común a la app del restaurante y a la de alérgicos.
   Los 14 alérgenos de declaración obligatoria (Reglamento UE 1169/2011).
   ¡El orden importa! Cada alérgeno es un bit en el enlace del QR.
   ========================================================================== */
const ALG = [
  {k:'gluten',     n:'Gluten',            en:'Gluten'},
  {k:'crust',      n:'Crustáceos',        en:'Crustaceans'},
  {k:'huevo',      n:'Huevo',             en:'Egg'},
  {k:'pescado',    n:'Pescado',           en:'Fish'},
  {k:'cacahuete',  n:'Cacahuetes',        en:'Peanuts'},
  {k:'soja',       n:'Soja',              en:'Soy'},
  {k:'lacteos',    n:'Lácteos',           en:'Milk / dairy'},
  {k:'frutos',     n:'Frutos de cáscara', en:'Tree nuts'},
  {k:'apio',       n:'Apio',              en:'Celery'},
  {k:'mostaza',    n:'Mostaza',           en:'Mustard'},
  {k:'sesamo',     n:'Sésamo',            en:'Sesame'},
  {k:'sulfitos',   n:'Sulfitos',          en:'Sulphites'},
  {k:'altramuces', n:'Altramuces',        en:'Lupin'},
  {k:'moluscos',   n:'Moluscos',          en:'Molluscs'},
];
const ALG_BY = Object.fromEntries(ALG.map(a=>[a.k,a]));
const COURSES = [['1','Primeros','primero'],['2','Segundos','segundo'],['P','Postres','postre']];
/* Restaurantes de carta fija: las secciones las pone el restaurante ({id, n:nombre}).
   Si aún no ha tocado nada, empieza con estas (mismos códigos que el menú del día). */
const DEFAULT_SECTIONS = [{id:'1',n:'Entrantes'},{id:'2',n:'Principales'},{id:'P',n:'Postres'}];
const cartaSections = s => Array.isArray(s) && s.length ? s : DEFAULT_SECTIONS;
/* Secciones a enseñar: [id, nombre, singular]. Si algún plato está en una sección que ya
   no existe (p. ej. tras cambiar de tipo), se añade al final para que nunca desaparezca. */
function sectionsFor(kind, sections, dishes=[]){
  const base = kind==='carta' ? cartaSections(sections).map(x=>[x.id, x.n, 'plato']) : COURSES;
  const ids = new Set(base.map(x=>x[0])), extra=[];
  dishes.forEach(d=>{ if(!ids.has(d.course)){ ids.add(d.course); const c=COURSES.find(x=>x[0]===d.course); extra.push(c ? [d.course, c[1], c[2]] : [d.course, 'Otros', 'plato']) } });
  return [...base, ...extra];
}

/* Iconos de línea dibujados a mano (24×24, trazo = currentColor) */
const ICON_PATHS = {
  gluten:'<path d="M12 22V7"/><path d="M12 7c-1.4-1-1.4-3.2 0-4.5 1.4 1.3 1.4 3.5 0 4.5z"/><path d="M12 11.5c-2.2 0-3.9-1.3-4.5-3.3 2.2 0 3.9 1.3 4.5 3.3z"/><path d="M12 11.5c2.2 0 3.9-1.3 4.5-3.3-2.2 0-3.9 1.3-4.5 3.3z"/><path d="M12 16c-2.2 0-3.9-1.3-4.5-3.3 2.2 0 3.9 1.3 4.5 3.3z"/><path d="M12 16c2.2 0 3.9-1.3 4.5-3.3-2.2 0-3.9 1.3-4.5 3.3z"/>',
  crust:'<path d="M19 7.5C14.5 4 6 5.5 6 12.5c0 3.2 2.2 5.5 5.3 5.5H14"/><path d="M6.6 10.2c2.2.1 3.6 1.4 3.7 3.6"/><path d="M9.3 7.2c1.9.8 3 2.4 3 4.6"/><path d="M13.2 6.1c1.4 1 2.1 2.6 1.9 4.4"/><path d="M19 7.5 22 5M19 7.5l1.2 3"/><path d="M11.5 18 9.5 21M14 18l1 3"/>',
  huevo:'<path d="M12 2.8c3.6 0 6.5 5.7 6.5 10.4a6.5 6.5 0 0 1-13 0C5.5 8.5 8.4 2.8 12 2.8z"/><path d="M8.6 14.5a3.4 3.4 0 0 0 2.4 3.1" opacity=".55"/>',
  pescado:'<path d="M2.5 12c3.2-4.4 8.6-6 12.8-3.6L21 5.5v13l-5.7-2.9C11.1 18 5.7 16.4 2.5 12z"/><circle cx="7.6" cy="11.2" r=".9" fill="currentColor" stroke="none"/><path d="M11.5 9.5c.8.8.8 4.2 0 5"/>',
  cacahuete:'<path d="M9.2 3a4.4 4.4 0 0 1 4.4 5c-.2 1.4.6 2.2 1.9 2.8a4.6 4.6 0 1 1-6.2 6.2c-.6-1.3-1.4-2.1-2.8-1.9A4.4 4.4 0 1 1 9.2 3z"/><path d="M8 7.5h.01M10 9.5h.01M14.5 14.5h.01M16 17h.01" stroke-width="2.2"/>',
  soja:'<path d="M4.5 19.5C4.5 11 11 4.5 19.5 4.5c0 8.5-6.5 15-15 15z"/><circle cx="9" cy="15" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="15" cy="9" r="1.8"/>',
  lacteos:'<path d="M8.5 2.5h7v3l2.5 3.5V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V9l2.5-3.5z"/><path d="M8.5 5.5h7"/><path d="M6 12.5c2-1 4-1 6 0s4 1 6 0"/>',
  frutos:'<path d="M5 10.5C5 7 8 4.8 12 4.8s7 2.2 7 5.7H5z"/><path d="M6.3 10.5c0 5.3 2.7 9.7 5.7 9.7s5.7-4.4 5.7-9.7"/><path d="M12 4.8c0-1.4.6-2.3 1.8-2.8"/><path d="M8 8h.01M11 7.4h.01M14 7.6h.01M16.5 8.4h.01" stroke-width="2"/>',
  apio:'<path d="M8 22c-.3-5.5-.6-9.8-1.6-13.5"/><path d="M12 22V8"/><path d="M16 22c.3-5.5.6-9.8 1.6-13.5"/><path d="M6.4 8.5C4.6 7 4.8 4.2 7 3.4c1.2 1.6 1 3.7-.6 5.1z"/><path d="M12 8c-1.6-1.3-1.6-3.8 0-5.3 1.6 1.5 1.6 4 0 5.3z"/><path d="M17.6 8.5c1.8-1.5 1.6-4.3-.6-5.1-1.2 1.6-1 3.7.6 5.1z"/>',
  mostaza:'<path d="M10.5 1.8h3l.5 3.4h-4z"/><path d="M9 5.2h6l1.5 3.3V20a1.5 1.5 0 0 1-1.5 1.5H9A1.5 1.5 0 0 1 7.5 20V8.5z"/><path d="M7.5 11.5h9M7.5 16.5h9"/>',
  sesamo:'<ellipse cx="8" cy="8.5" rx="2.1" ry="3.3" transform="rotate(-28 8 8.5)"/><ellipse cx="15.8" cy="9.5" rx="2.1" ry="3.3" transform="rotate(22 15.8 9.5)"/><ellipse cx="11" cy="16.5" rx="2.1" ry="3.3" transform="rotate(-62 11 16.5)"/>',
  sulfitos:'<path d="M6.8 2.5h10.4l-.6 6a4.6 4.6 0 0 1-9.2 0z"/><path d="M12 13.2v7.3M8.3 21.5h7.4"/><path d="M7.1 6.8h9.8"/>',
  altramuces:'<path d="M4.2 13.6a5.2 5.2 0 0 1 9.4-3 5.2 5.2 0 1 1-1.3 6.6 5.2 5.2 0 0 1-8.1-3.6z"/><path d="M9.5 11.2c-.7 1.3-.7 2.7 0 4M15.8 11.2c.7 1.3.7 2.7 0 4"/>',
  moluscos:'<path d="M12 20.5 3.6 10.2a8.6 8.6 0 0 1 16.8 0z"/><path d="M12 20.5V4.4M12 20.5 7.2 5.6M12 20.5l4.8-14.9M12 20.5 4.3 8M12 20.5 19.7 8"/><path d="M9.5 20.5h5"/>',
};
const icon = (k, cls='') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[k]}</svg>`;

/* Utilidades */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const todayISO = () => { const d=new Date(); return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10) };
const fmtDate = (d, opts={weekday:'long',day:'numeric',month:'long'}) => { try{ const s=new Date(d+'T12:00').toLocaleDateString('es-ES',opts); return s[0].toUpperCase()+s.slice(1) }catch{ return d } };
const listNames = ks => { const n=ks.map(k=>ALG_BY[k].n.toLowerCase()); return n.length<2 ? n.join('') : n.slice(0,-1).join(', ')+' y '+n.at(-1) };
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function store(prefix){
  return {
    get(k,d){ try{ return JSON.parse(localStorage.getItem(prefix+k)) ?? d }catch{ return d } },
    set(k,v){ localStorage.setItem(prefix+k, JSON.stringify(v)) },
    del(k){ localStorage.removeItem(prefix+k) },
  };
}

/* El menú del día viaja dentro del enlace del QR: así funciona sin servidor. */
const toMask = arr => arr.reduce((m,k)=> m | (1 << ALG.findIndex(a=>a.k===k)), 0);
const fromMask = m => ALG.filter((a,i)=> m & (1<<i)).map(a=>a.k);
function b64e(str){ const b=new TextEncoder().encode(str); let s=''; b.forEach(x=>s+=String.fromCharCode(x)); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'') }
function b64d(str){ str=str.replace(/-/g,'+').replace(/_/g,'/'); const s=atob(str); return new TextDecoder().decode(Uint8Array.from(s,c=>c.charCodeAt(0))) }
function encodeMenu(r){
  return b64e(JSON.stringify({v:1, n:r.name, d:r.date, pr:r.price||'',
    p: r.dishes.filter(x=>x.on && x.name.trim()).map(x=>[x.name.trim(), x.course, toMask(x.c), toMask(x.t)])}));
}
function decodeMenu(s){
  const o = JSON.parse(b64d(s));
  return {name:o.n, date:o.d, price:o.pr, dishes:o.p.map(([name,course,c,t])=>({name,course,c:fromMask(c),t:fromMask(t)}))};
}

/* Marca: un plato visto desde arriba con un tick */
const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true" class="logo-mark"><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="9" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".45"/><path d="M11.5 16.4l3.1 3.1 6-6.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
