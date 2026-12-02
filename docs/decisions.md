# Decisiones técnicas

Registro breve de decisiones que no son obvias leyendo el código. Agrega una entrada nueva arriba cuando tomes una decisión de arquitectura.

---

### 2026-12-02 — Fase 9 (publicación, preparación de tiendas y acabado previo al lanzamiento)

- **Selector de ubicación en mapa al crear lugar (`MapLocationPicker`):** usa el mismo MapLibre + OpenFreeMap de Explorar (sin dependencias nativas nuevas ni clave de Google Maps) con un pin fijo al centro y validación dentro de los límites de Venezuela; permite registrar lugares con local sin tener que estar físicamente ahí, manteniendo «Usar mi ubicación actual» como atajo de un toque.
- **Analítica ligera vía HTTP (`/capture/` de PostHog):** cliente propio en `apps/mobile/src/lib/analytics.ts` que evita añadir un SDK nativo extra al APK/IPA y funciona como no-op silencioso hasta que se configure `EXPO_PUBLIC_POSTHOG_KEY`. Registra los eventos clave del MVP (`place_viewed`, `place_saved`, `whatsapp_clicked`, `instagram_clicked`, `directions_clicked`, `post_viewed`, `list_created`, `list_shared`, `user_followed`, `search_performed`, `ranking_viewed`).
- **Íconos, splash y metadatos de tienda:** se reemplazaron los assets genéricos de Expo por la marca geométrica de `crumbz` («Dicho y probado»: piedra `#1C1917` / `#FAFAF9` + punto Proof Green) en ícono iOS/Play, ícono adaptativo + monocromo de Android, splash claro/oscuro y favicon web (`apps/web/app/icon.png`). `app.config.ts` sube a `1.0.0` con `runtimeVersion: { policy: 'appVersion' }` y `ITSAppUsesNonExemptEncryption: false`; `eas.json` configura canales (`development`, `preview`, `production`), `.aab` para producción y envío a la pista `internal` de Google Play.
- **Actualización de seguridad de Next.js:** `next` y `eslint-config-next` actualizados de `16.4.3` a `16.4.6` para compilar `apps/web` sin alertas de seguridad antes de desplegar en Vercel.
- **Guía de lanzamiento (`docs/lanzamiento.md`):** reúne los pasos de Vercel, `crumbz-prod`, EAS Build/Submit, ficha completa en español de Venezuela, tabla de Seguridad de los datos (Google Play) / Etiquetas de privacidad (Apple) y checklist de prueba cerrada (12 testers / 14 días).

### 2026-11-28 — Fase 8 (web pública, Open Graph y páginas legales)

- **Rutas canónicas y helpers compartidos:** `placeWebUrl` (`/{city}/{placeSlug}`), `profileWebUrl` (`/u/{username}`), `listWebUrl` (`/l/{listId}`), `PRIVACY_URL`, `TERMS_URL` y `DELETE_ACCOUNT_URL` viven en `@crumbz/shared/src/utils/urls.ts` para que la app móvil y la web compartan exactamente los mismos enlaces.
- **Lecturas públicas con Cache Components (`'use cache'`):** todas las páginas públicas leen vía `supabasePublic` (sin cookies, bajo RLS como `anon`) con `cacheLife('minutes')`, envolviendo los parámetros dinámicos en `<Suspense>` según el modelo de Next.js 16 (`cacheComponents: true`, `partialPrefetching: true`). Si una URL de lugar usa un slug de ciudad antiguo o distinto, redirige al canónico.
- **Vistas previas para WhatsApp (Open Graph):** cada ruta pública (`/[city]/[placeSlug]`, `/u/[username]`, `/l/[listId]`) genera su propia tarjeta `opengraph-image.tsx` (1200×630 PNG) con `next/og`, respetando «Dicho y probado» (verde solo en conteos de prueba de lugares). Las páginas de lugar incluyen además JSON-LD `FoodEstablishment` para buscadores.
- **Fotos directas desde Supabase Storage:** las páginas web renderizan las fotos de visitas y avatares con `<img>` y miniaturas `_thumb` directo desde Storage (`loading="lazy"`), evitando el costo de optimización de imágenes de Vercel (`CLAUDE.md` §6).
- **Legales y compartir desde móvil:** se publicaron `/privacidad` y `/terminos` alineados con Apple App Store y Google Play, se enlazaron en la pantalla de inicio de sesión (`sign-in.tsx`) y en Perfil, y los botones de compartir lugar, perfil y lista pública envían ahora la URL web real (las listas privadas ocultan el botón de compartir).

### 2026-11-28 — Fase 7 (seguridad: reportar, bloquear, eliminar cuenta y soporte)

- **Eliminación de cuenta real en servidor (`delete-account`):** Edge Function con `verify_jwt = false` que valida el JWT del usuario en código (`getUser`), exige `{ confirm: true }`, borra sus archivos en Storage (`avatars/{uid}` y `posts/{uid}`), cierra sesiones (`signOut(..., 'global')`) y elimina la cuenta de `auth.users`. Todas las tablas propias tienen `ON DELETE CASCADE`; lugares y platos del catálogo conservan los datos públicos con `ON DELETE SET NULL`. En el teléfono se limpia además la cola sin conexión de ese usuario (`clearQueueForUser`).
- **Página web `/eliminar-cuenta` (requisito de Google Play):** explica el borrado inmediato dentro de la app, qué datos se eliminan, qué permanece anonimizado en el catálogo y ofrece respaldo por correo (`soporte@getcrumbz.com`) para quien ya desinstaló la app.
- **Bloqueos con limpieza automática de seguimientos:** un trigger `blocks_cleanup_follows` (`security definer`) elimina la relación en `follows` en ambas direcciones apenas se inserta un bloqueo; el feed, los perfiles públicos, el detalle de visita, las listas de seguidores/siguiendo y `place_summary` ocultan de inmediato al usuario bloqueado.
- **Reportes con protección anti-spam en Postgres:** trigger `reports_check_write` valida longitud del motivo (1–500 caracteres), impide duplicar un reporte abierto del mismo usuario sobre el mismo objetivo (`23505`/`report_already_open`) y limita a 20 reportes cada 24 horas (`report_rate_limit`).
- **Contacto visible de soporte:** `SUPPORT_EMAIL = soporte@getcrumbz.com` centralizado en `@crumbz/shared` y visible en Perfil → Cuenta y privacidad, en el cierre de reportes, en la pantalla de eliminación y en `/eliminar-cuenta`.

### 2026-11-18 — Fase 6 (social: feed, seguir, me gusta y perfiles públicos)

- **Feed de Inicio = personas que sigues + tus propias visitas:** así la pantalla de Inicio se siente viva apenas publicas una visita; si aún no sigues a nadie (`following_count = 0`), muestra un aviso sutil arriba para descubrir personas (`/people`). Paginación por cursor `(created_at, id)` vía `feed_posts` en una sola consulta sin N+1.
- **Filtro de bloqueos desde la Fase 6:** `feed_posts`, `post_detail`, `search_profiles` y `place_summary` (visitas recientes y fotos) excluyen usuarios presentes en `blocks` desde ya; la UI para bloquear/reportar entra en la Fase 7.
- **Detalle completo de visita (`/post/[id]`):** una RPC `post_detail` devuelve autor, lugar, fotos, platos, pagos, estacionamiento y «me gusta» en un solo viaje; se abre desde el feed, la página del lugar y los perfiles.
- **Perfiles públicos (`/user/[username]`) y listas de solo lectura:** muestran visitas recientes y listas públicas (`is_public = true` por RLS). Al abrir la lista pública de otro usuario en `/lists/[id]`, la pantalla oculta controles de edición y reordenamiento.
- **Tinta para «me gusta» y «seguir»:** el corazón activo y el botón de seguir permanecen en tinta (`text` / `inverse`), respetando la regla de que el verde es solo para conteos de prueba y WhatsApp.

### 2026-11-18 — Fase 5 (rankings y listas)

- **Rankings dentro de Explorar:** selector «Cerca / Los mejores» que comparte el filtro de categoría. «Los mejores» lee la vista materializada `place_rankings` vía `ranked_places`, refrescada cada 15 minutos con `pg_cron`, y exige al menos 3 personas reales por lugar (`RANKING_MIN_RATERS = 3`) para que una sola nota de 10 no encabece el ranking.
- **«Quiero ir» (`saves`) y listas personales de lugares (`lists` + `list_items`):** las listas de platos quedan para una fase posterior. La pestaña «Listas» (4 destinos en la barra inferior: Inicio, Explorar, Listas, Perfil) fija «Quiero ir» arriba y muestra debajo los rankings y listas personales del usuario.
- **Indexación fraccionaria en cliente y servidor:** reordenar calcula el punto medio entre vecinos (`moveItemInOrder` en `@crumbz/shared` para actualización optimista instantánea y `move_list_item` en Postgres, que renormaliza a múltiplos de 1024 cuando se agota la precisión).
- **Dos formas de reordenar:** arrastrar desde el asa izquierda (`Gesture.Pan` + Reanimated) y flechas accesibles «Subir / Bajar» de un toque en cada fila.
- **Integridad de listas en servidor:** triggers validan que el ítem coincida con `lists.kind`, limitan a 50 listas por usuario y 100 lugares por lista, y restringen `UPDATE` por columna en `lists`, `list_items` y `saves`.

### 2026-11-17 — Fase 4 (página del lugar y Explorar)

- **Mapa desde ya, sin Google:** MapLibre con mapas de OpenStreetMap servidos por OpenFreeMap (gratis, sin cuenta ni clave; la atribución de OSM queda visible). Google Maps está bloqueado por la facturación y Mapbox pide cuenta. Cambiar de proveedor es cambiar la URL del estilo.
- **Pestañas abajo:** Inicio, Explorar y Perfil (Material, 3 destinos). «Listas» entra en la fase 5.
- **Puntaje del lugar = promedio de la última visita de cada persona**, con «de N personas reales» y la distribución (decisión del fundador). Se calcula al leer (`place_summary`), así que una visita nueva se ve al instante. Los rankings de la fase 5 seguirán usando el promedio bayesiano precalculado para ordenar.
- **La información práctica sale de las visitas:** gasto (rango intercuartil de las visitas de los últimos 12 meses que reportaron monto, para que una segunda visita sin gasto no oculte el dato), cómo pagaron («reportado en N visitas») y estacionamiento (lo que dijo la mayoría, con su conteo). Se quitó la fila de planta eléctrica.
- **«Cómo llegar»** abre la app de mapas del teléfono (Google Maps o Apple Maps) con las coordenadas; no hace falta clave.
- **Explorar:** cerca de mí (radio de 15 km, solo lugares con local), por zona (incluye los que hacen delivery a esa zona) y por categoría, con mapa y lista sincronizados.
- **Orden de Explorar = promedio bayesiano** (misma fórmula que los rankings), aunque la fila muestre el promedio simple con su número de personas. Así un lugar con un solo 10 no queda por encima de uno con cuarenta 9 (revisión de diseño, regla del §8 de CLAUDE.md).
- **Ubicación en Android:** si la persona rechaza la «Precisión de la ubicación» de Google, se usa el GPS igual (y la última ubicación de 5 minutos como respaldo). Ese aviso de Google sale como máximo una vez por sesión.

### 2026-11-14 — Fase 3 (publicar visita)

- **Solo el puntaje y cómo fue son obligatorios.** Fotos (hasta 6), platos, gasto, comentario y lo práctico son opcionales (decisiones del fundador).
- **Lo práctico sale de las visitas:** cómo pagaste y, si fuiste al local, si había estacionamiento. **No se pregunta por la planta eléctrica** (decisión del fundador); la página del lugar dejará de mostrar esa fila cuando se agreguen los datos en la fase 4.
- **Cola sin conexión propia** (AsyncStorage + archivos en documentos), sin librerías nuevas. Las reglas (reintentos con espera creciente de 5 s a 10 min, qué errores son definitivos) son funciones puras con tests en `@crumbz/shared`. Una visita solo sale de la cola publicada o descartada por el usuario con confirmación.
- **Idempotencia por id de visita:** el teléfono genera el id; `create_post` devuelve la misma visita si se reintenta.
- **Fotos:** 1600 px y miniatura de 400 px, calidad 0,7. WebP en Android (ahorra datos), JPEG en iPhone (codificación fiable). En la cola se guardan solo nombres de archivo, porque en iOS la ruta absoluta cambia al actualizar la app.
- **Límites anti-inflado:** máximo 3 visitas por lugar y 30 por día por usuario. Los rankings ya cuentan solo la última visita de cada persona.
- **Inicio abre con «¿Dónde comiste?»:** buscar un lugar y seguir directo al formulario de visita.

### 2026-11-11 — Fase 2 (lugares)

- **Esqueleto sin Google.** La tarjeta no se pudo registrar en Google Cloud, así que todo funciona sin la clave: la Edge Function `places` responde `503 google_not_configured` y la app oculta la sección «En Google» sin mostrar error. Al guardar la clave (`GOOGLE_PLACES_API_KEY`) se activa sola, sin cambiar código.
- **Términos de Google:** a largo plazo solo se guarda `google_place_id`. Las coordenadas que vienen de Google registran `location_fetched_at` y deben refrescarse antes de 30 días (tarea programada pendiente, se agrega con la clave). Las ubicaciones tomadas del teléfono (`location_source = 'device'`) no vencen.
- **La información práctica sale de las visitas, no de quien crea el lugar** (decisión del fundador). Crear pide solo nombre, tipo, categorías, formas de atender, zonas y contacto; pagos, planta y estacionamiento los confirmarán las visitas (fase 3). Coherente con «Dicho y probado».
- **Ubicación manual solo desde el lugar** («Usar mi ubicación actual», sin ubicación en segundo plano). Si no estás ahí, se busca en Google. Elegir el punto en un mapa queda para la fase 4, cuando se escoja el proveedor de mapas.
- **Formulario en una sola página por bloques**, con campos que aparecen según la forma de atender.
- **Creación atómica con RPC** `create_place` (lugar + categorías + zonas, slug único). La importación desde Google usa `import_google_place`, que solo puede ejecutar la Edge Function (secret key), para que un cliente no pueda atar un `google_place_id` falso a un lugar.
- **Búsqueda sin acentos y tolerante a errores** (`search_places`, pg_trgm + `unaccent` con índice de expresión). También avisa de posibles duplicados al escribir el nombre.
- **Rutas `/add-place` y `/add-place/new`**, no `/place/new`: un lugar llamado «New» tendría ese slug y quedaría tapado por la ruta fija.
- **Lugares solo se crean vía funciones** (hallazgo de la revisión de código): sin `INSERT` directo en `places`, `place_tags` ni `place_service_areas`. `create_place` es _security definer_ y valida en el servidor lo mismo que Zod (categorías, zonas de la ciudad, límites de Venezuela, formato de WhatsApp/Instagram). Antes, un usuario podía atar el `google_place_id` de un lugar real a uno falso con su propio WhatsApp.
- **`create_place` es idempotente** (2026-11-14): la app genera un id por formulario y reintenta sola; el servidor devuelve el mismo lugar. Lo demás que falta está en [Pendientes](pendientes.md).
- **`verify_jwt = false` en `places`**: la verificación de la plataforma no entiende las llaves nuevas; la función valida la sesión del usuario en su propio código.

### 2026-11-10 — Fase 1 (login y perfil)

- **Login nativo con `signInWithIdToken`**: Google con `@react-native-google-signin/google-signin`, Apple con `expo-apple-authentication` (con _nonce_). Requiere _development build_ (EAS); Expo Go sigue sirviendo para pantallas sin login (`expo start --go`).
- **Apple: código listo, sin activar** hasta tener la cuenta de Apple Developer (decisión del fundador). Solo nativo en iPhone; en Android solo Google.
- **Guardas con `Stack.Protected`** (Expo Router SDK 58). Si no se puede cargar el perfil, pantalla de reintento: nunca se manda a onboarding por un error de red.
- **Usuarios en minúsculas** (`usernameSchema`), únicos sin distinguir mayúsculas en la base (`citext`), con lista de reservados.
- **Fotos de perfil** comprimidas en el dispositivo (512 px, WebP) en el bucket `avatars/{user_id}/…`.
- **Rutas tipadas de Expo Router desactivadas**: el generador escanea mal este monorepo en Windows.
- **Instalación de dependencias en Windows**: pnpm 11 puede fallar con `ENOENT …_tmp_…\node_modules` al reemplazar paquetes; la salida fiable es una instalación limpia (borrar `node_modules` y `pnpm install`).

### 2026-10-25 — Fase 0.5 (identidad y design system)

- **Mundo visual «Dicho y probado»**, elegido por el fundador en la ronda de decisión de impeccable (mano atrevida): escala neutra cálida (stone) y **un solo acento verde reservado para la prueba** (conteos de personas reales, confirmaciones) y para WhatsApp. Nada se afirma sin prueba. Reglas completas en [`DESIGN.md`](../DESIGN.md); contexto de producto en [`PRODUCT.md`](../PRODUCT.md).
- **Pantalla ancla: perfil del lugar** (`apps/mobile/src/app/place/[slug].tsx`), con datos de ejemplo marcados en pantalla hasta la fase 4.
- **Tokens en `packages/ui`** (fuente única para móvil y web). La web los recibe como variables CSS `--cz-*` generadas por `tokensToCss()` y mapeadas a Tailwind.
- **Manrope en dos pesos (500/800)**, cifras tabulares; íconos con `lucide-react-native` (+ `react-native-svg`).
- **Misma identidad en Android e iPhone**, con estructura Material y garantías de iOS (glifos de volver/compartir propios, safe area).
- El componente `Text` usa `variant`/`tone` (no `role`/`color`) para no pisar la prop de accesibilidad `role` de React Native.
- Verificado en emulador Android (claro, oscuro, fuente 1,3×) y revisado por el revisor de acabado de impeccable. Sin capturas de iOS todavía.

### 2026-10-25 — Fase 0

- **Supabase en la nube, sin Docker local.** Un solo proyecto de desarrollo (`Crumbz`). Producción será otro proyecto, sin MCP.
- **Identificador `com.getcrumbz.app`**, derivado del dominio `getcrumbz.com`. Es permanente una vez publicada la app.
- **Identidad en `app-identity.json`.** `app.config.ts` de Expo se ejecuta en Node puro y no puede importar TypeScript de otro paquete; el JSON sí se puede leer desde ambos lados.
- **TypeScript 6.0 y ESLint 9**, no las últimas mayores: typescript-eslint y las configuraciones de Expo/Next todavía no soportan TS 7 ni ESLint 10.
- **`nodeLinker: hoisted`** en pnpm: evita problemas de resolución de Metro con dependencias nativas en el monorepo.
- **Llaves nuevas de Supabase:** _publishable_ en las apps y _secret_ solo en servidor. Las variables se llaman `*_PUBLISHABLE_KEY` y `SUPABASE_SECRET_KEY`.
- **Corrección de seguridad del esquema:** el `revoke update (columna)` original no protegía los contadores. Se reemplazó por `revoke` de tabla + `grant` por columna.
- **Migraciones con nombre por timestamp** (formato por defecto de la CLI). Las tres primeras se aplicaron vía MCP porque la red bloqueaba la conexión directa de la CLI; los archivos se renombraron para coincidir con el historial remoto.
- **Precios:** los montos enteros se muestran sin decimales (`$12`) y los fraccionarios siempre con dos (`$12,50`).
