# Naya

Aplicación web de gestión deportiva del AD Naya. La guía de uso cubre el acceso, los equipos y entrenadores, las plantillas, los entrenamientos y la asistencia, los partidos y el historial de los jugadores. [Guía de uso con capturas](docs/guia-de-uso.md)

## Desarrollo local

Requiere Node.js 22.12 o posterior.

1. Ejecuta `npm ci`.
2. Usa `.env.example` como plantilla para `.env.local` y añade la URL y la clave **publicable** de tu proyecto Supabase.
3. En Supabase, aplica las migraciones que le falten al proyecto y prepara las cuentas como se indica abajo.
4. Ejecuta `npm run dev` y abre la URL que muestra Vite.

## Configurar el acceso con Google

1. En [Google Cloud](https://console.cloud.google.com/auth/clients), crea un cliente OAuth de tipo **Aplicación web** para el inicio de sesión. Añade la URI de redirección que indica Supabase, `https://REF_DEL_PROYECTO.supabase.co/auth/v1/callback`. Si el proyecto está en pruebas, incluye a los usuarios del club en **Audience → Test users**.
2. En **Supabase → Authentication → Providers → Google**, activa el proveedor, pega el identificador y el secreto del cliente y guarda. Mantén el secreto fuera de Vite y del repositorio. El acceso solicita identificación básica, correo y perfil. La autorización del buzón de Gmail se gestiona aparte.
3. En **URL Configuration**, configura `https://ad-naya.pages.dev` como **Site URL** y admite el retorno a `https://ad-naya.pages.dev/`. Para pruebas locales añade `http://localhost:5173/` y `http://127.0.0.1:5173/`.
4. Deja activo solo el proveedor **Google**. Desactiva **Email** y **Allow new users to sign up**. Dirección crea las cuentas desde la aplicación. Usa el mismo correo confirmado en Supabase y en Google para conservar el usuario, el rol y los equipos. Comprueba el acceso con una cuenta del club y que una cuenta desconocida no obtiene acceso.

Consulta la [configuración de Google en Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) y la [vinculación de identidades](https://supabase.com/docs/guides/auth/auth-identity-linking).

## Activar equipos en Supabase

1. Aplica la [migración de equipos y permisos](supabase/migrations/20261207102421_club_teams_and_permissions.sql) al proyecto Supabase. Si usas su **SQL Editor**, copia el contenido completo del archivo y ejecútalo una vez. Mantén un único método para registrar las migraciones del proyecto.
2. En **Authentication → Users**, comprueba que la cuenta de dirección tiene el mismo correo confirmado que utilizará en Google. Para el primer alta, usa la API de administración de Supabase desde el servidor con el correo verificado por el club y `email_confirm: true`. No habilites el registro público. El resto de entrenadores se registra desde Naya.
3. Copia el **UID** de cada cuenta. Como administrador de Supabase, registra su nombre y su rol desde **SQL Editor**. Sustituye los UID de ejemplo por los que hayas copiado.

```sql
insert into public.club_profiles (id, name, role)
values
  ('00000000-0000-0000-0000-000000000001', 'Nombre de dirección', 'director'),
  ('00000000-0000-0000-0000-000000000002', 'Nombre del entrenador', 'coach');
```

Usa estos pasos para preparar la primera cuenta de dirección deportiva o asociar cuentas de Auth que ya existan. Una vez activada la función siguiente, dirección puede registrar nuevas cuentas de entrenador y asignarlas a equipos desde la aplicación.

## Activar el alta de entrenadores en Supabase

1. Con **Equipos y permisos** instalado, ejecuta una vez la [migración de alta de entrenadores](supabase/migrations/20261208104312_register_coach_profiles.sql) en **SQL Editor**.
2. Abre la terminal en la copia de Naya donde esté el archivo `supabase/functions/register-coach/index.ts`. Puedes comprobarlo con `Test-Path supabase/functions/register-coach/index.ts`. Desde esa carpeta, autentica la CLI con `npx --yes supabase@3.5.0 login` y obtén la referencia del proyecto en el panel o con `npx --yes supabase@3.5.0 projects list`.
3. Sustituye `REF_DEL_PROYECTO` por esa referencia y ejecuta:

   ```powershell
   npx --yes supabase@3.5.0 functions deploy register-coach --remote=REF_DEL_PROYECTO --use-api
   ```

La función mantiene la verificación de JWT de Supabase y comprueba el rol actual de dirección. Usa las credenciales de servidor que Supabase inyecta en la función. [Documentación de despliegue de Supabase](https://supabase.com/docs/guides/functions/deploy)

## Activar plantillas en Supabase

Después de activar **Equipos**, aplica estas migraciones en orden. Si usas **SQL Editor**, copia cada archivo completo en una consulta nueva y pulsa **Run** una vez por archivo.

1. [Plantillas](supabase/migrations/20261207222739_team_rosters.sql), si todavía no has creado la tabla de jugadores.
2. [Dorsales](supabase/migrations/20261207224116_player_jersey_number.sql), para añadir el campo al alta y la edición de jugadores.
3. [Correo de jugadores](supabase/migrations/20261225120000_player_email.sql), para registrar una dirección de contacto opcional con los mismos permisos que la plantilla. Los jugadores existentes conservan sus datos y quedan sin correo hasta que se editen.
4. [Reconocimientos médicos](supabase/migrations/20261225123000_player_medical_checks.sql), después de aplicar el correo. Crea una tabla separada con seguridad por fila y las funciones de guardado y consulta de avisos exclusivas de dirección deportiva.
5. [Estado de las notificaciones](supabase/migrations/20261225143000_medical_alert_status.sql). Guarda la lectura y la eliminación por cuenta de dirección. Una fecha de caducidad nueva restablece los avisos de ese jugador.
6. [Bajas de la plantilla](supabase/migrations/20261226090000_roster_departures.sql). Requiere las migraciones de [asistencia](supabase/migrations/20261208092739_training_attendance.sql) y [correo del club](supabase/migrations/20261225133500_club_gmail.sql). Se aplica una sola vez. Después, dirección y entrenadores pueden [dar de baja a un jugador](docs/guia-de-uso.md#eliminar-a-un-jugador-de-la-plantilla) desde **Editar** sin ejecutar más SQL.

En Naya, abre **Plantilla** junto a un equipo. Si tienes esa pantalla abierta cuando apliques la migración, pulsa **Volver a comprobar**.

## Activar el envío de citas por correo

1. En [Google Cloud](https://console.cloud.google.com/), selecciona el proyecto y activa [Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com).
2. En [Google Auth Platform](https://console.cloud.google.com/auth/overview), configura el nombre y el correo de soporte del club. Para un Gmail personal, selecciona audiencia **Externa**. En pruebas, añade el buzón que va a autorizar el envío como usuario de prueba. En **Data Access** solicita `openid`, `email` y `https://www.googleapis.com/auth/gmail.send`. Consulta la [guía de consentimiento de Google](https://developers.google.com/workspace/guides/configure-oauth-consent).
3. En **Clients**, crea un [cliente OAuth de aplicación web](https://developers.google.com/workspace/guides/create-credentials). Sustituye la referencia en la URI de redirección autorizada `https://REF_DEL_PROYECTO.supabase.co/functions/v1/gmail-callback`. Respeta las mayúsculas y omite la barra final.
4. Guarda el ID del cliente en `GMAIL_CLIENT_ID` y su secreto en `GMAIL_CLIENT_SECRET` en **Supabase → Edge Functions → Secrets**. Nunca los incluyas en variables públicas de Vite. El retorno admite `http://localhost:5173`, `http://127.0.0.1:5173` y el origen HTTPS sin ruta que configures como `GMAIL_APP_URL` para la web publicada.
5. En una instalación nueva, aplica la [migración de Gmail](supabase/migrations/20261225133500_club_gmail.sql) tras las de plantillas y después la [corrección del guardado de Gmail](supabase/migrations/20261225141500_gmail_pending_filter.sql). Requiere Supabase Vault. Desde la raíz del proyecto despliega las tres funciones con la sesión de la CLI iniciada.

   ```powershell
   npx --yes supabase@3.5.0 functions deploy gmail-callback --remote=REF_DEL_PROYECTO --use-api
   npx --yes supabase@3.5.0 functions deploy gmail-settings --remote=REF_DEL_PROYECTO --use-api
   npx --yes supabase@3.5.0 functions deploy send-medical-notice --remote=REF_DEL_PROYECTO --use-api
   ```

6. [Conecta la cuenta desde dirección](docs/guia-de-uso.md#conectar-el-gmail-del-club) y prueba con un PDF ficticio y un destinatario de prueba. En modo **Testing**, [Google limita la autorización a siete días](https://developers.google.com/identity/protocols/oauth2#expiration). Antes del uso habitual revisa el estado de publicación y los requisitos de verificación de Google para el permiso de envío.

La devolución de Google solo redirige sesiones de autorización pendientes a orígenes permitidos. El canje del código exige la sesión original de dirección, un estado de un solo uso y PKCE. El servidor guarda la autorización en Vault. Los documentos se transmiten a Gmail al confirmar y quedan en el correo enviado. Supabase registra el jugador, identificador de solicitud, fecha y estado, sin guardar el adjunto. Si Gmail no confirma, revisa Enviados antes de repetir. La desconexión elimina la autorización guardada y solicita su revocación en Google.

## Activar entrenamientos en Supabase

En un proyecto que ya tiene **Equipos**, abre una consulta nueva en **SQL Editor**, copia el contenido de la [migración de planes de entrenamiento](supabase/migrations/20261207225632_training_plans.sql) y pulsa **Run** una vez. En Naya, abre **Entrenamientos** junto a un equipo. Si la pantalla ya está abierta, pulsa **Volver a comprobar**.

## Activar la pizarra táctica en Supabase

Con **Plantillas**, **Dorsales** y **Entrenamientos** ya instalados, ejecuta una vez la [migración de pizarra táctica](supabase/migrations/20261207232001_tactical_boards.sql) en **SQL Editor**. En Naya, abre un plan de entrenamiento, despliega **Ver ejercicios** y pulsa **Abrir pizarra** junto a un ejercicio. Si la pizarra ya está abierta, pulsa **Volver a comprobar**.

## Dibujar la pizarra al preparar un ejercicio

Para crear un plan con el dibujo incluido, ejecuta una vez la [migración de pizarra durante la creación](supabase/migrations/20261207234633_training_boards_during_creation.sql) en **SQL Editor**, después de activar la pizarra táctica. Al editar o crear un plan, pulsa **Configurar pizarra** dentro de cada ejercicio. El dibujo se guarda con el plan y puede seguir editándose desde **Abrir pizarra**. La [guía de uso](docs/guia-de-uso.md#dibujar-un-ejercicio-mientras-preparas-el-plan) muestra el recorrido.

## Activar la asistencia en Supabase

Con **Plantillas**, **Dorsales** y **Entrenamientos** instalados, ejecuta una vez la [migración de asistencia](supabase/migrations/20261208092739_training_attendance.sql) en **SQL Editor**. En Naya, abre **Entrenamientos** y pulsa **Asistencia** junto a un plan guardado.

## Activar partidos en Supabase

Después de instalar la migración de **Asistencia**, ejecuta una vez la [migración de partidos](supabase/migrations/20261208093752_team_matches.sql) en **SQL Editor**. En Naya, abre **Partidos** en la fila de un equipo.

Ejecuta a continuación la [migración de marcadores](supabase/migrations/20261208101928_match_scores.sql). Los partidos guardados antes de este cambio conservan sus estadísticas y aparecen como **Sin resultado** hasta que rellenes el marcador desde **Abrir ficha**.

## Consultar el historial del jugador

En **Plantilla**, pulsa **Historial** junto al jugador. La pantalla consulta las asistencias y las estadísticas de partidos ya registradas con los permisos del equipo. Las migraciones anteriores de asistencia y marcadores proporcionan los datos necesarios.

## Activar la ficha del equipo en Supabase

Con **Equipos y permisos** y **Plantillas** activados, ejecuta una vez la [migración de la ficha del equipo](supabase/migrations/20261208113152_team_coach_directory.sql) en **SQL Editor**. A continuación, abre Naya y pulsa el nombre del equipo.

## Verificación

`npm test` ejecuta las pruebas de React y las de autorización en PostgreSQL embebido. `npm run lint` ejecuta Oxlint y `npm run build` comprueba los tipos y genera la compilación de producción.

Para las pruebas de navegador, instala Chromium con `npx playwright install chromium` y ejecuta `npm run test:e2e`. Playwright usa cuentas simuladas y una base efímera que ejecuta la misma migración y políticas de acceso que Supabase.

## Publicación en Cloudflare Pages

Cada pull request hacia `main` y cada cambio que llega a esa rama ejecutan [CI de AD Naya](https://github.com/alexrilo/AD-Naya/actions/workflows/ci.yml). GitHub Actions instala las dependencias con `npm ci`, ejecuta Oxlint, Vitest y Playwright con Chromium y comprueba la compilación. Las pruebas usan datos ficticios. Si Playwright falla, descarga el informe de **Artifacts** en la ejecución de GitHub. Incluye las capturas y trazas de los fallos durante siete días.

El proyecto `ad-naya` debe conservar la integración Git de Pages con la rama de producción `main`, el comando `npm run build`, la salida `dist` y las dos variables de `.env.example` configuradas en producción. Pages arranca a la vez que GitHub Actions. Antes de compilar, [el control de publicación](scripts/pages.mjs) espera el resultado de la ejecución de tipo `push` para ese mismo commit y comprueba que sigue siendo el último de `main`. Las vistas previas de otras ramas quedan fuera de este control.

Si la ejecución falla, se cancela o no se puede verificar a tiempo, Pages mantiene la web anterior. Revisa **GitHub → Actions** y **Cloudflare → Workers & Pages → ad-naya → Deployments**. Si fue un fallo temporal, vuelve a ejecutar las pruebas en GitHub y, cuando estén en verde, reintenta el despliegue del mismo commit en Pages si sigue en la punta de `main`.

El control consulta la API pública de GitHub sin credenciales. Si el repositorio pasa a ser privado o se agota la cuota de consultas, la publicación se bloqueará. Las migraciones y las funciones de Supabase se despliegan por separado.

## Páginas públicas y Google Auth Platform

Vite genera dos documentos HTML independientes de la sesión de Supabase. En **Google Auth Platform → Branding**, usa [Información de la aplicación](https://ad-naya.pages.dev/informacion) como página de inicio y [Política de privacidad](https://ad-naya.pages.dev/privacidad) como enlace de privacidad. El dominio de producción de Pages es `ad-naya.pages.dev`. La URL de retorno de OAuth sigue apuntando a la función `gmail-callback` de Supabase.

Antes de solicitar la verificación de Google, revisa los [requisitos de marca y dominios](https://support.google.com/cloud/answer/15549049?hl=es). El club debe confirmar los datos de contacto del responsable, la base jurídica y los plazos aplicables a sus tratamientos antes de usar datos personales reales.

## Arquitectura

`src/auth`, `src/teams`, `src/rosters`, `src/training` y `src/tactics` mantienen cada contrato y caso de uso en `application`, la conexión con Supabase en `infrastructure` y la interfaz React en `presentation`. `src/main.tsx` conecta las capas. PostgreSQL reutiliza los permisos del equipo para jugadores, entrenamientos y pizarras. El guardado del plan, sus ejercicios y los dibujos preparados antes de guardarlo se realiza en una sola transacción. Cada pizarra se guarda junto a su ejercicio.
