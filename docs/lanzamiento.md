# Guía de lanzamiento (Fase 9 — Publicación)

Todo lo necesario para llevar **crumbz** (`com.getcrumbz.app`) a producción: despliegue web en Vercel, entorno de producción en Supabase, compilación con EAS y fichas listas para copiar en Google Play y Apple App Store.

---

## 1. Desplegar la web pública (`apps/web`) en Vercel

La web debe estar publicada en **`https://getcrumbz.com`** **antes** de enviar la app a Google Play o App Store (las tiendas verifican `/privacidad`, `/terminos` y `/eliminar-cuenta` en vivo).

1. Crea un proyecto en Vercel conectado al repositorio con **Root Directory**: `apps/web`.
2. Variables de entorno en Vercel (Production y Preview):
   - `NEXT_PUBLIC_SUPABASE_URL` — URL del proyecto Supabase correspondiente (`crumbz-prod` en producción).
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — llave publishable (`sb_publishable_…`).
   - `NEXT_PUBLIC_SITE_URL` — `https://getcrumbz.com`
   - `NEXT_PUBLIC_POSTHOG_KEY` — *(opcional)* llave de PostHog.
3. Conecta el dominio `getcrumbz.com` y verifica que respondan `200`:
   - `https://getcrumbz.com/`
   - `https://getcrumbz.com/privacidad`
   - `https://getcrumbz.com/terminos`
   - `https://getcrumbz.com/eliminar-cuenta`
   - `https://getcrumbz.com/robots.txt`
   - Un lugar, perfil y lista real, comprobando la vista previa al pegar el enlace en WhatsApp.

---

## 2. Preparar Supabase de producción (`crumbz-prod`)

> Nunca conectes el MCP de Supabase a producción (`CLAUDE.md` §9).

1. Crea un nuevo proyecto Supabase en **East US** (`crumbz-prod`).
2. Aplica todas las migraciones desde `supabase/migrations/`:
   ```bash
   pnpm supabase link --project-ref <prod-ref>
   pnpm supabase db push --include-seed
   ```
3. Configura los secrets de Edge Functions en el panel de Supabase (`crumbz-prod`):
   - `SUPABASE_SECRET_KEY` (`sb_secret_…` del proyecto de producción)
   - `GOOGLE_PLACES_API_KEY` *(cuando se active la facturación de Google Cloud)*
4. Despliega las Edge Functions (ambas con `--no-verify-jwt`, validan la sesión en código):
   ```bash
   pnpm supabase functions deploy places --no-verify-jwt
   pnpm supabase functions deploy delete-account --no-verify-jwt
   ```
5. Activa los proveedores de Auth en `crumbz-prod`:
   - **Google** (Client ID Web de producción + SHA-1 del keystore de producción de EAS / Google Play App Signing).
   - **Apple** *(cuando tengas la cuenta de Apple Developer)*.
6. Verifica en **Database → Advisors** que no haya alertas nuevas de seguridad ni rendimiento.

---

## 3. Variables de entorno en EAS (`apps/mobile`)

Configura las variables por entorno (`preview` y `production`) en [expo.dev](https://expo.dev) o con `eas env:create`:

| Variable | Uso | Obligatoria |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | URL de Supabase (`dev` en preview, `prod` en production) | Sí |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Llave publishable de Supabase | Sí |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | OAuth Web Client ID para Google Sign-In | Sí |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | OAuth iOS Client ID | Al compilar iOS |
| `GOOGLE_IOS_URL_SCHEME` | `com.googleusercontent.apps.…` (plugin nativo iOS) | Al compilar iOS |
| `EXPO_PUBLIC_POSTHOG_KEY` | Analítica ligera (`/capture/`) | Opcional |

---

## 4. Comandos de compilación y envío (EAS)

Ejecutar desde `apps/mobile` (o con `pnpm --filter mobile`):

```bash
# 1. APK interno para probar en teléfonos Android antes de subir a Play
npx eas-cli@latest build --platform android --profile preview

# 2. AAB firmado para Google Play (prueba interna / cerrada / producción)
npx eas-cli@latest build --platform android --profile production

# 3. Subir a Google Play (pista "internal" por defecto en eas.json)
npx eas-cli@latest submit --platform android --profile production

# 4. iOS (cuando tengas cuenta de Apple Developer)
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios --profile production

# 5. Parches rápidos de JS sin cambiar código nativo (post-lanzamiento)
npx eas-cli@latest update --channel production --message "Descripción breve del arreglo"
```

> **Google Sign-In en producción (Android):** al subir el primer `.aab` a Google Play, Google crea una clave de firma (*App Signing Key*). Copia su **SHA-1** desde *Google Play Console → Integridad de la app → Firma de apps* y agrégalo al cliente OAuth de Android en Google Cloud Console; sin ese SHA-1 el login con Google fallará en las copias descargadas de la tienda.

---

## 5. Ficha de tienda (Google Play y Apple App Store)

### Datos generales
- **Nombre:** `crumbz`
- **Subtítulo (iOS, máx. 30 car.):** `Dónde comer en Venezuela`
- **Descripción corta (Google Play, máx. 80 car.):**
  `Descubre dónde comer en Venezuela con puntajes reales, gasto USD y fotos.`
- **Categoría principal:** Comida y bebida (*Food & Drink*)
- **Clasificación por edad:** 13+ / Adolescentes (contenido generado por usuarios con reportes y bloqueos; sin alcohol como eje ni apuestas)
- **Identificador:** `com.getcrumbz.app`
- **Correo de soporte:** `soporte@getcrumbz.com`
- **Sitio web:** `https://getcrumbz.com`
- **Política de privacidad:** `https://getcrumbz.com/privacidad`
- **Eliminación de cuenta (Google Play):** `https://getcrumbz.com/eliminar-cuenta`

### Descripción larga (copiar y pegar)

> ¿Dónde comer hoy en Caracas y Venezuela sin caer en reseñas pagadas?
>
> **crumbz** reúne visitas reales de gente que fue, pagó y probó la comida. Cada lugar te muestra el puntaje acompañado de cuántas personas reales lo respaldan — nadie puede comprar ni modificar una calificación.
>
> **Qué puedes hacer en crumbz:**
> - **Datos prácticos reales:** gasto aproximado por persona en USD, métodos de pago (Zelle, Pago Móvil, efectivo, punto, Cashea), estacionamiento y zonas de delivery.
> - **Restaurantes y emprendimientos:** encuentra tanto locales físicos como cocinas ocultas y emprendimientos de solo delivery o pick-up.
> - **Qué pedir:** mira los platos más recomendados por quienes ya fueron.
> - **Explora y guarda:** busca cerca de ti en el mapa, filtra por zona o categoría, consulta los rankings de la ciudad y arma tu lista de «Quiero ir» o tus rankings personales ordenables.
> - **Funciona aunque falle la conexión:** publica tu visita y tus fotos sin perder nada; la app la sube en segundo plano cuando vuelva el internet.
> - **Comparte por WhatsApp:** cada lugar, perfil y lista pública tiene su enlace web con vista previa.
>
> Tu opinión cuenta de verdad. Bienvenido a crumbz.

### Capturas recomendadas (5–6 pantallas en Android e iPhone)
1. **Página de un lugar** con puntaje, distribución, fotos 4:5 y datos prácticos («Dicho y probado»).
2. **Explorar** con mapa y lista filtrados por zona/categoría.
3. **Rankings («Los mejores»)** por categoría en Caracas.
4. **Publicar visita** (puntaje, gasto USD, platos recomendados).
5. **Listas y «Quiero ir»** con ranking personal.
6. **Inicio (feed de seguidos)** o perfil público.

---

## 6. Seguridad de los datos (Google Play) y Etiquetas de privacidad (Apple)

Coherente 100 % con `https://getcrumbz.com/privacidad`:

| Tipo de dato | ¿Se recopila? | ¿Vinculado al usuario? | ¿Obligatorio u opcional? | Propósito | ¿Se comparte con terceros para publicidad? |
| --- | --- | --- | --- | --- | --- |
| Nombre y `@usuario` | Sí | Sí | Obligatorio | Funcionalidad de la app, gestión de cuenta | No |
| Correo electrónico | Sí | Sí | Obligatorio (vía Google/Apple) | Autenticación y soporte | No |
| Fotos (avatar y visitas) | Sí | Sí | Opcional | Funcionalidad de la app | No |
| Contenido generado (reseñas, listas, likes, reportes) | Sí | Sí | Opcional | Funcionalidad de la app, prevención de fraude/moderación | No |
| Ubicación aproximada / precisa | Sí (solo en primer plano al pedirlo) | No se guarda historial de desplazamientos | Opcional | Funcionalidad de la app («Cerca de mí» y ubicar local nuevo) | No |
| Interacciones en la app (PostHog) | Sí *(si se configura clave)* | Sí (ID interno) | Automático | Analítica agregada de producto | No |

- **Cifrado en tránsito:** Sí (HTTPS/TLS en todas las llamadas a Supabase, OpenFreeMap y PostHog).
- **Eliminación de cuenta y datos:** Disponible dentro de la app (`Perfil → Cuenta y privacidad → Eliminar cuenta`) y en `https://getcrumbz.com/eliminar-cuenta`.
- **Rastreo publicitario (ATT en iOS):** No usamos rastreo entre apps ni redes de anuncios; no hace falta el diálogo de App Tracking Transparency.

---

## 7. Checklist antes de iniciar la prueba cerrada (12 testers, 14 días en Google Play)

- [ ] `apps/web` desplegada en `https://getcrumbz.com` y probada con enlace compartido en WhatsApp.
- [ ] `crumbz-prod` creado con migraciones aplicadas, `places` y `delete-account` desplegadas.
- [ ] SHA-1 de Google Play App Signing agregado en Google Cloud Console (OAuth Android).
- [ ] Al menos 10–15 lugares reales de Caracas sembrados con visitas y fotos reales para evitar pantalla vacía.
- [ ] Probado en teléfono Android físico:
  - [ ] Login con Google y creación de perfil.
  - [ ] Permiso de cámara la primera vez (confirmar que la primera foto entra al formulario).
  - [ ] Crear un lugar usando «Elegir en el mapa» y «Usar mi ubicación actual».
  - [ ] Publicar visita sin conexión y recuperar al reconectar.
  - [ ] Reportar un lugar/visita, bloquear y desbloquear una cuenta.
  - [ ] Abrir «Cómo llegar», WhatsApp, Instagram, Términos y Privacidad.
  - [ ] Eliminar una cuenta de prueba y verificar que desaparecen sus fotos y perfil.
- [ ] 12 testers invitados en Google Play Console (Prueba cerrada) activos durante 14 días continuos.
