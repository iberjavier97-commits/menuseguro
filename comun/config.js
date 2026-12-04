/* ==========================================================================
   Configuración de MenúSeguro
   --------------------------------------------------------------------------
   Pega aquí los datos de tu proyecto de Supabase
   (Supabase → Project Settings → API → "Project URL" y "anon public").
   La clave "anon" es pública por diseño: la seguridad la ponen las reglas
   (RLS) de supabase/esquema.sql. NUNCA pongas aquí la clave "service_role".

   Si se dejan vacíos, las apps funcionan en MODO DEMO: todo se guarda en
   este navegador (sirve para probar, pero no entre móviles distintos).
   ========================================================================== */
const MS_CONFIG = {
  SUPABASE_URL: 'https://mctybzqiuujvfejdwnmv.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_HZIGGrL6eKNi2IQERvp92g_g5R6mFs-',
  /* Quién está detrás del servicio (sale en las condiciones y la privacidad) */
  RESPONSABLE: '',   // tu nombre y apellidos, o el de tu empresa
  NIF: '',           // tu NIF/DNI o el CIF de la empresa (lo exige la ley para el aviso legal)
  DOMICILIO: '',     // dirección postal (la fiscal, la del alta de autónomo o la de la empresa)
  CONTACTO: '',      // un correo de contacto para dudas y para pedir borrar datos
};
