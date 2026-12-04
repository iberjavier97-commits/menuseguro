/* ==========================================================================
   MenúSeguro · capa de datos
   --------------------------------------------------------------------------
   Las dos apps hablan solo con este archivo. Hay dos "motores":
     · Supabase (base de datos y cuentas reales), si config.js tiene datos.
     · Demo local (localStorage), si no. Misma interfaz, para poder probar.
   Uso:  const DB = createDB('rest')  ó  createDB('alergia')
   Cada app guarda su sesión por separado, así un restaurante y un cliente
   pueden estar conectados a la vez en el mismo navegador.
   ========================================================================== */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function niceError(e){
  const m = (e && (e.message || e.error_description || String(e))) || 'Error desconocido';
  if(/invalid login credentials/i.test(m)) return new Error('Correo o contraseña incorrectos.');
  if(/anonymous sign-ins are disabled/i.test(m)) return new Error('Probar sin cuenta no está activado en Supabase (Authentication → Allow anonymous sign-ins).');
  if(/already registered|already exists/i.test(m)) return new Error('Ya hay una cuenta con ese correo. Prueba a iniciar sesión.');
  if(/password should be at least|at least 6/i.test(m)) return new Error('La contraseña debe tener al menos 6 caracteres.');
  if(/email not confirmed/i.test(m)) return new Error('Tienes que confirmar tu correo: revisa tu bandeja de entrada.');
  if(/unable to validate email|invalid email|email address .* is invalid/i.test(m)) return new Error('Ese correo no parece válido.');
  if(/failed to fetch|network/i.test(m)) return new Error('Sin conexión. Comprueba tu internet e inténtalo de nuevo.');
  if(/rate limit/i.test(m)) return new Error('Demasiados intentos seguidos. Espera un minuto.');
  if(/column .*(kind|sections)|(kind|sections).* column|'(kind|sections)'/i.test(m)) return new Error('Falta actualizar la base de datos: ejecuta supabase/actualizacion-4.sql en Supabase.');
  return new Error(m);
}

/* Conversión entre filas de la base de datos y objetos de la app */
const rowToDish = r => ({id:r.id, name:r.name, course:r.course, c:r.contains||[], t:r.traces||[], on:!!r.on_today, rev:!!r.reviewed, position:r.position||0});
const dishToRow = d => {
  const o={};
  if('name' in d) o.name=d.name; if('course' in d) o.course=d.course;
  if('c' in d) o.contains=d.c; if('t' in d) o.traces=d.t; if('on' in d) o.on_today=d.on; if('rev' in d) o.reviewed=d.rev;
  if('position' in d) o.position=d.position;
  return o;
};

function createDB(app){
  const hasCfg = typeof MS_CONFIG!=='undefined' && MS_CONFIG.SUPABASE_URL && MS_CONFIG.SUPABASE_ANON_KEY;
  if(hasCfg && window.supabase) return supabaseDB(app);
  return demoDB(app);
}

/* ------------------------------------------------------------------ */
function supabaseDB(app){
  const sb = window.supabase.createClient(MS_CONFIG.SUPABASE_URL, MS_CONFIG.SUPABASE_ANON_KEY,
    {auth:{storageKey:'ms-'+app+'-auth', persistSession:true, autoRefreshToken:true}});
  let uid=null;
  const ok = ({data,error}) => { if(error) throw niceError(error); return data };
  return {
    mode:'supabase',
    async session(){ const {data}=await sb.auth.getSession(); const s=data.session; uid=s?s.user.id:null; return s?{user:{id:s.user.id,email:s.user.email||null,anon:!!s.user.is_anonymous}}:null },
    /* Probar sin cuenta: usuario anónimo (en Supabase: Authentication → Sign In / Providers → "Allow anonymous sign-ins") */
    async signInAnon(){ const d=ok(await sb.auth.signInAnonymously()); uid=d.user.id; return {id:d.user.id,email:null,anon:true} },
    /* Convertir la cuenta de prueba en una cuenta con correo, sin perder nada */
    async upgrade(email,password){ ok(await sb.auth.updateUser({email,password})); return {needsConfirm:true} },
    async signUp(email,password){
      const {data,error}=await sb.auth.signUp({email,password, options:{emailRedirectTo: location.href.split('#')[0]}});
      if(error) throw niceError(error);
      if(data.user && Array.isArray(data.user.identities) && !data.user.identities.length) throw niceError({message:'already registered'});
      uid = data.session ? data.user.id : null;
      return {needsConfirm: !data.session};
    },
    async signIn(email,password){ const d=ok(await sb.auth.signInWithPassword({email,password})); uid=d.user.id; return {id:d.user.id,email:d.user.email} },
    async signOut(){ await sb.auth.signOut(); uid=null },

    async myRestaurant(){ return ok(await sb.from('restaurants').select('*').eq('owner',uid).maybeSingle()) },
    async createRestaurant({name,price,kind='dia',sections=null,terms_accepted_at=null}){ return ok(await sb.from('restaurants').insert({owner:uid,name,price,kind,...(sections?{sections}:{}),terms_accepted_at,menu_date:todayISO(),menu_updated_at:new Date().toISOString()}).select().single()) },
    async updateRestaurant(id,patch){ ok(await sb.from('restaurants').update(patch).eq('id',id)) },
    async dishes(rid){ return ok(await sb.from('dishes').select('*').eq('restaurant_id',rid).order('position').order('created_at')).map(rowToDish) },
    async addDish(rid,d){ return rowToDish(ok(await sb.from('dishes').insert({...dishToRow(d),restaurant_id:rid}).select().single())) },
    async addDishes(rid,list){ if(!list.length) return []; return ok(await sb.from('dishes').insert(list.map(d=>({...dishToRow(d),restaurant_id:rid}))).select()).map(rowToDish) },
    async updateDish(id,patch){ ok(await sb.from('dishes').update(dishToRow(patch)).eq('id',id)) },
    async deleteDish(id){ ok(await sb.from('dishes').delete().eq('id',id)) },
    /* Día nuevo: ningún plato está en el menú hasta que el restaurante lo añada */
    async startDay(rid){
      ok(await sb.from('dishes').update({on_today:false}).eq('restaurant_id',rid));
      ok(await sb.from('restaurants').update({menu_date:todayISO(), menu_updated_at:new Date().toISOString()}).eq('id',rid));
    },

    async publicMenu(rid){
      if(!UUID_RE.test(rid)) return null;
      // kind = 'dia' (menú del día) o 'carta' (carta fija); sections = secciones de la carta.
      // Si la base de datos aún no tiene esas columnas, se piden sin ellas.
      let q;
      for(const extra of [',kind,sections', ',kind', '']){
        q = await sb.from('restaurants').select('id,name,price,menu_date,menu_updated_at'+extra).eq('id',rid).maybeSingle();
        if(!(q.error && /kind|sections/i.test(q.error.message||''))) break;
      }
      const r = ok(q);
      if(!r) return null;
      const ds = ok(await sb.from('dishes').select('*').eq('restaurant_id',rid).eq('on_today',true).order('position').order('created_at')).map(rowToDish);
      return {restaurant:r, dishes:ds};
    },
    watchMenu(rid, cb){
      if(!UUID_RE.test(rid)) return ()=>{};
      const ch = sb.channel('menu-'+rid)
        .on('postgres_changes',{event:'*',schema:'public',table:'dishes',filter:'restaurant_id=eq.'+rid}, ()=>cb())
        .on('postgres_changes',{event:'*',schema:'public',table:'restaurants',filter:'id=eq.'+rid}, ()=>cb())
        .subscribe();
      return ()=>sb.removeChannel(ch);
    },

    async profile(){ return ok(await sb.from('profiles').select('name,allergens,traces,consent_at').eq('id',uid).maybeSingle()) },
    async saveProfile(p){ ok(await sb.from('profiles').upsert({id:uid, name:p.name, allergens:p.allergens, traces:p.traces, consent_at:p.consent_at||null})) },
    async deleteProfile(){ ok(await sb.from('profiles').delete().eq('id',uid)) },
    /* Borrar la cuenta entera, correo incluido. Por cascada se van también el restaurante,
       sus platos y el perfil. Necesita la función delete_my_account (supabase/actualizacion-3.sql);
       si aún no está instalada, al menos se borran todos los datos y se avisa. */
    async deleteAccount(){
      const {error}=await sb.rpc('delete_my_account');
      let full=true;
      if(error){
        full=false;
        ok(await sb.from('profiles').delete().eq('id',uid));
        ok(await sb.from('restaurants').delete().eq('owner',uid));
      }
      await sb.auth.signOut({scope:'local'}); uid=null;
      return {full};
    },
  };
}

/* ------------------------------------------------------------------ */
/* Modo demo: una "base de datos" en localStorage compartida por las dos
   apps del mismo navegador. Las contraseñas se guardan con un hash simple
   solo para no dejarlas en claro: NO es seguridad real.               */
function demoDB(app){
  const KEY='msdb', SKEY='msdb.session.'+app;
  const load = () => { try{ return JSON.parse(localStorage.getItem(KEY)) || {} }catch{ return {} } };
  const db = () => { const d=load(); d.users??=[]; d.restaurants??=[]; d.dishes??=[]; d.profiles??=[]; return d };
  const save = d => localStorage.setItem(KEY, JSON.stringify(d));
  const id = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g,()=>(Math.random()*16|0).toString(16));
  const hash = s => { let h=5381; for(const ch of s) h=((h<<5)+h+ch.charCodeAt(0))|0; return 'h'+(h>>>0).toString(36) };
  const uid = () => localStorage.getItem(SKEY);
  const wait = (v) => new Promise(r=>setTimeout(()=>r(v), 120));   // simula la red
  const valid = (email,pw) => {
    if(!/^\S+@\S+\.\S+$/.test(email)) throw niceError({message:'invalid email'});
    if(!pw || pw.length<6) throw niceError({message:'at least 6'});
  };
  return {
    mode:'demo',
    async session(){ const u=db().users.find(x=>x.id===uid()); return wait(u?{user:{id:u.id,email:u.email||null,anon:!u.email}}:null) },
    async signInAnon(){ const d=db(); const u={id:id(), email:null, pw:null}; d.users.push(u); save(d); localStorage.setItem(SKEY,u.id); return wait({id:u.id,email:null,anon:true}) },
    async upgrade(email,password){
      email=email.trim().toLowerCase(); valid(email,password);
      const d=db(); if(d.users.some(u=>u.email===email)) throw niceError({message:'already registered'});
      Object.assign(d.users.find(u=>u.id===uid()), {email, pw:hash(password)}); save(d); return wait({needsConfirm:false});
    },
    async signUp(email,password){
      email=email.trim().toLowerCase(); valid(email,password);
      const d=db(); if(d.users.some(u=>u.email===email)) throw niceError({message:'already registered'});
      const u={id:id(), email, pw:hash(password)}; d.users.push(u); save(d); localStorage.setItem(SKEY,u.id);
      return wait({needsConfirm:false});
    },
    async signIn(email,password){
      email=email.trim().toLowerCase();
      const u=db().users.find(x=>x.email===email && x.pw===hash(password));
      if(!u) throw niceError({message:'invalid login credentials'});
      localStorage.setItem(SKEY,u.id); return wait({id:u.id,email:u.email});
    },
    async signOut(){ localStorage.removeItem(SKEY) },

    async myRestaurant(){ return wait(db().restaurants.find(r=>r.owner===uid()) || null) },
    async createRestaurant({name,price,kind='dia',sections=null,terms_accepted_at=null}){ const d=db(); const r={id:id(),owner:uid(),name,price,kind,sections,terms_accepted_at,menu_date:todayISO(),menu_updated_at:new Date().toISOString()}; d.restaurants.push(r); save(d); return wait(r) },
    async updateRestaurant(rid,patch){ const d=db(); Object.assign(d.restaurants.find(r=>r.id===rid && r.owner===uid()), patch); save(d) },
    async dishes(rid){ return wait(db().dishes.filter(x=>x.restaurant_id===rid).sort((a,b)=>a.position-b.position).map(rowToDish)) },
    async addDish(rid,dish){ const d=db(); const row={position:0,contains:[],traces:[],on_today:true,reviewed:false,...dishToRow(dish),id:id(),restaurant_id:rid,created_at:Date.now()}; d.dishes.push(row); save(d); return wait(rowToDish(row)) },
    async addDishes(rid,list){ const out=[]; for(const x of list) out.push(await this.addDish(rid,x)); return out },
    async updateDish(did,patch){ const d=db(); Object.assign(d.dishes.find(x=>x.id===did), dishToRow(patch)); save(d) },
    async deleteDish(did){ const d=db(); d.dishes=d.dishes.filter(x=>x.id!==did); save(d) },
    async startDay(rid){
      const d=db(); d.dishes.forEach(x=>{ if(x.restaurant_id===rid) x.on_today=false });
      Object.assign(d.restaurants.find(r=>r.id===rid && r.owner===uid()), {menu_date:todayISO(), menu_updated_at:new Date().toISOString()});
      save(d); return wait();
    },

    async publicMenu(rid){
      const d=db(), r=d.restaurants.find(x=>x.id===rid); if(!r) return wait(null);
      const {owner, ...pub} = r;
      return wait({restaurant:pub, dishes:d.dishes.filter(x=>x.restaurant_id===rid && x.on_today).sort((a,b)=>a.position-b.position).map(rowToDish)});
    },
    watchMenu(rid, cb){ const h=e=>{ if(e.key===KEY) cb() }; addEventListener('storage',h); return ()=>removeEventListener('storage',h) },

    async profile(){ const p=db().profiles.find(x=>x.id===uid()); return wait(p?{name:p.name,allergens:p.allergens,traces:p.traces,consent_at:p.consent_at||null}:null) },
    async saveProfile(p){ const d=db(); d.profiles=d.profiles.filter(x=>x.id!==uid()); d.profiles.push({id:uid(),name:p.name,allergens:p.allergens,traces:p.traces,consent_at:p.consent_at||null}); save(d) },
    async deleteProfile(){ const d=db(); d.profiles=d.profiles.filter(x=>x.id!==uid()); save(d) },
    async deleteAccount(){
      const d=db(), me=uid(), rids=d.restaurants.filter(r=>r.owner===me).map(r=>r.id);
      d.dishes=d.dishes.filter(x=>!rids.includes(x.restaurant_id));
      d.restaurants=d.restaurants.filter(r=>r.owner!==me);
      d.profiles=d.profiles.filter(x=>x.id!==me);
      d.users=d.users.filter(u=>u.id!==me);
      save(d); localStorage.removeItem(SKEY); return wait({full:true});
    },
  };
}
