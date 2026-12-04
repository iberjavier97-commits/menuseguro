# menúseguro

Dos apps web para que la gente con alergias alimentarias coma fuera sin sustos:

| App | Carpeta | Para quién |
|---|---|---|
| **menúseguro · cocina** | [`restaurante/`](restaurante/) | El restaurante marca los platos, sus alérgenos y trazas, e imprime **una vez** un cartel con un QR fijo. Al empezar elige si trabaja con **menú del día** (cambia cada día) o con **carta fija** (siempre la misma, con las secciones que quiera: Carnes, Pescados, Pizzas…); se puede cambiar en Ajustes. |
| **menúseguro** | [`alergias/`](alergias/) | El cliente alérgico crea su perfil (alérgenos + si tolera trazas), escanea el QR y ve al momento qué platos puede comer. |

El QR del restaurante abre directamente la app de alergias con el menú de ese día (o con su carta, si es de carta fija). Si el restaurante cambia algo, el cliente lo ve en directo.

## Estructura

```
restaurante/index.html   App del restaurante
alergias/index.html      App del cliente alérgico
comun/config.js          ← aquí van los datos de Supabase
comun/datos.js           Base de datos (Supabase o modo demo local)
comun/alergenos.js       Los 14 alérgenos oficiales, iconos y utilidades
supabase/esquema.sql     Tablas y reglas de seguridad para Supabase
index.html               Redirige a la app del restaurante
```

No hay que compilar nada: son archivos HTML/JS que se sirven tal cual.

Al cambiar algo de `comun/`, sube el número `?v=` de sus `<script>` en las tres páginas: así los móviles no mezclan una página nueva con una copia vieja guardada de esos archivos.

## Modo demo

Si `comun/config.js` está vacío, las apps funcionan en **modo demo**: las cuentas y los menús se guardan en el navegador. Sirve para probar, pero no comparte datos entre móviles.

Para probarlo en el ordenador:

```
python -m http.server 8765
```

y abre <http://localhost:8765/restaurante/>.

## Ponerlo en marcha de verdad

### 1. Base de datos (Supabase, gratis)

1. Crea una cuenta en <https://supabase.com> y un proyecto nuevo (región: *West EU*).
2. Ve a **SQL Editor → New query**, pega el contenido de [`supabase/esquema.sql`](supabase/esquema.sql) y pulsa **Run**.
3. Ve a **Project Settings → API** y copia *Project URL* y la clave *anon public* en [`comun/config.js`](comun/config.js).
   La clave *anon* es pública por diseño; la seguridad la ponen las reglas del esquema. **Nunca** uses la clave *service_role* aquí.
4. En **Authentication → URL Configuration**, pon como *Site URL* la dirección donde publiques la web.
   Para que funcione **«Probar sin cuenta»** (restaurante y alérgico), activa **Authentication → Sign In / Providers → Allow anonymous sign-ins**.
   Mientras pruebas, puedes desactivar **Authentication → Providers → Email → Confirm email** para no tener que confirmar cada cuenta por correo.
   Si ya habías ejecutado el esquema antes, ejecuta también [`supabase/actualizacion-3.sql`](supabase/actualizacion-3.sql) (permite borrar la cuenta entera, correo incluido, desde las apps) y [`supabase/actualizacion-4.sql`](supabase/actualizacion-4.sql) (tipo de restaurante: menú del día o carta fija, y secciones propias de la carta).
5. Rellena en [`comun/config.js`](comun/config.js) `RESPONSABLE`, `NIF`, `DOMICILIO` y `CONTACTO`: salen en el aviso legal y la privacidad. Mientras estén vacíos, la página de condiciones los marca en rojo como pendientes.

### 2. Publicar la web (GitHub Pages, gratis)

1. Sube esta carpeta a un repositorio de GitHub.
2. En el repositorio: **Settings → Pages → Source: Deploy from a branch → `main` / `/ (root)`**.
3. En un par de minutos estará en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`:
   - Restaurantes: `…/restaurante/`
   - Clientes: `…/alergias/` (es la que abre el QR)

## Seguridad y datos

- Cualquiera puede **leer** el menú de un restaurante (es lo que muestra el QR), pero solo su dueño puede cambiarlo.
- El perfil de alergias de cada cliente solo lo puede ver y cambiar él mismo.
- Aviso legal visible en la app: la información la declara el restaurante y el cliente debe confirmarla con el personal.
