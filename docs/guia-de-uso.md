# Guía de uso del AD Naya

Esta guía es para dirección deportiva y entrenadores. Puedes seguirla desde el inicio de sesión o saltar a la tarea que necesites. Los datos de todas las capturas son de ejemplo.

- [Acceder a Naya](#iniciar-y-cerrar-sesión)
- [Gestionar equipos y dar de alta a entrenadores](#gestionar-equipos-como-dirección-deportiva)
- [Consultar la ficha de un equipo](#consultar-la-ficha-de-un-equipo) y [gestionar su plantilla](#gestionar-la-plantilla-de-jugadores)
- [Gestionar reconocimientos médicos y notificaciones](#gestionar-reconocimientos-médicos-y-notificaciones) (solo dirección deportiva)
- [Preparar entrenamientos](#preparar-y-recuperar-planes-de-entrenamiento), [dibujar ejercicios](#dibujar-un-ejercicio-en-la-pizarra-táctica) y [pasar lista](#pasar-lista-y-valorar-un-entrenamiento)
- [Registrar partidos](#registrar-y-consultar-partidos) y [consultar el historial del jugador](#consultar-el-historial-del-jugador)

## Iniciar y cerrar sesión

Abre [AD Naya](https://ad-naya.pages.dev/) y usa el correo que registró el club.

- **Con Google**, pulsa **Continuar con Google** y selecciona la cuenta que diste a dirección. Si no está registrada, elige otra o pide a dirección que compruebe el correo. Google no necesita acceso a tu buzón para iniciar sesión.
- **Con contraseña**, escribe tu correo y la contraseña de la aplicación y pulsa **Iniciar sesión**. El icono del ojo permite comprobar la contraseña. Si el club todavía no ha activado Google, utiliza esta opción.

Al entrar, verás **Equipos** si perteneces a la dirección deportiva o **Mis equipos** si eres entrenador. Puedes recargar la página y seguirás en tu cuenta. Para salir, pulsa **Cerrar sesión** en la cabecera.

![Acceso a Naya con Google o con correo y contraseña](capturas/01-iniciar-sesion.png)

Si aparece **Acceso pendiente**, pide al club que asocie un perfil a tu cuenta y pulsa **Volver a comprobar**. Si ya puedes entrar en **Mis equipos** pero la lista está vacía, dirección debe asignarte a un equipo. Si aparece **Configuración de equipos pendiente**, consulta las instrucciones de instalación. [Activar equipos en Supabase](../README.md#activar-equipos-en-supabase)

### Información y privacidad

En la parte inferior del acceso, pulsa [Sobre AD Naya](https://ad-naya.pages.dev/informacion) para consultar quién usa la aplicación y cómo se envían las citas. El enlace [Política de privacidad](https://ad-naya.pages.dev/privacidad) abre el índice de datos, permisos y derechos. Puedes compartir ambas páginas con las familias sin que necesiten una cuenta.

![Información pública de AD Naya y acceso a la política](capturas/33-informacion.png)

![Índice de la política de privacidad](capturas/34-privacidad.png)

## Gestionar equipos como dirección deportiva

La pantalla **Equipos** muestra todos los equipos del club y los entrenadores asignados a cada uno.

![Vista de dirección con los nombres enlazados a sus fichas, las secciones de cada equipo y las acciones para registrar un entrenador o un equipo](capturas/02-equipos-direccion.png)

### Registrar un equipo

1. Pulsa **Nuevo equipo**.
2. Escribe el nombre, por ejemplo, **Juvenil A**. Cada equipo debe tener un nombre distinto.
3. Marca los entrenadores que quieras asignar. Puedes seleccionar varios o dejar el equipo preparado para una asignación posterior.
4. Pulsa **Guardar equipo**. Al aparecer **Equipo creado**, el equipo y sus asignaciones estarán en la lista.

![Editor con el nombre Juvenil A y dos entrenadores seleccionados](capturas/03-crear-equipo.png)

Si el entrenador que buscas todavía no tiene cuenta, regístralo primero. Si su cuenta ya existía y no aparece en la lista, pide a quien administra Supabase que compruebe su perfil de entrenador. [Registrar un entrenador](#registrar-un-entrenador)

### Cambiar un nombre o una asignación

1. Busca el equipo y pulsa **Editar** en su fila.
2. Cambia el nombre o marca y desmarca entrenadores. El formulario muestra las asignaciones actuales al abrirse.
3. Pulsa **Guardar equipo** para aplicar todos los cambios. **Cancelar** cierra el formulario y descarta la edición.

Desmarcar a un entrenador le retira acceso a ese equipo. Cuando vuelva a cargar **Mis equipos**, verá la asignación actualizada.

### Registrar un entrenador

1. Inicia sesión como dirección deportiva y abre **Equipos → Registrar entrenador**.
2. Introduce el **Nombre y apellidos** y el **Correo electrónico**. Confirma la dirección con el entrenador. Para que entre sin contraseña, marca **Acceso con Google**. Si Google aún no está activado o el entrenador prefiere usar contraseña, deja la casilla sin marcar y escribe una **Contraseña inicial** de al menos 12 caracteres.
3. Pulsa **Crear cuenta**. El alta no envía correos automáticos. Indica al entrenador qué cuenta debe elegir al pulsar **Continuar con Google** o comunícale la contraseña inicial por un canal privado.
4. Cuando aparezca **Entrenador registrado**, pulsa **Editar** en el equipo que deba gestionar, marca su nombre y pulsa **Guardar equipo**. Repite el paso por cada equipo adicional. Hasta que lo asignes, el entrenador verá **Mis equipos** vacío.

![Alta con Google sin contraseña inicial](capturas/37-alta-google.png)

![Formulario de alta de entrenadores con contraseña](capturas/20-registrar-entrenador.png)

![Formulario en móvil con la contraseña oculta y datos de ejemplo](capturas/21-registrar-entrenador-movil.png)

![El entrenador recién registrado aparece marcado en el editor de Cadete A](capturas/24-asignar-entrenador.png)

Si aparece **Ya existe una cuenta con ese correo**, búscala al editar un equipo. Si no aparece, pide a quien administra Supabase que compruebe su perfil.

Si aparece **El alta de entrenadores está pendiente de configurar en Supabase**, consulta cómo [activar el alta de entrenadores](../README.md#activar-el-alta-de-entrenadores-en-supabase).

## Consultar equipos como entrenador

En **Mis equipos** aparecen únicamente tus equipos asignados. Pulsa el nombre para abrir la ficha o usa los accesos **Plantilla**, **Entrenamientos** y **Partidos**. Si dirección acaba de cambiar una asignación, recarga la página para verla.

![Vista de un entrenador en móvil con sus dos equipos asignados](capturas/04-mis-equipos.png)

## Consultar la ficha de un equipo

Desde **Equipos** o **Mis equipos**, pulsa el nombre de un equipo para abrir su ficha. Allí verás los **Entrenadores asignados** y la **Plantilla** con los dorsales que estén registrados.

Usa **Gestionar plantilla**, **Entrenamientos** o **Partidos** para abrir cada sección. Pulsa **Historial** junto a un jugador para consultar sus registros. Para cambiar los entrenadores asignados, dirección puede volver a **Equipos** y pulsar **Editar** en la fila del equipo.

![Ficha de Cadete A con los entrenadores asignados y tres jugadores de ejemplo](capturas/22-ficha-equipo.png)

Dirección puede abrir la ficha de cualquier equipo. Los entrenadores pueden abrir las de sus equipos asignados y ver quién más está asignado con ellos. En móvil, la ficha muestra los entrenadores antes de la plantilla.

![Ficha del equipo en móvil con los entrenadores encima de la plantilla](capturas/23-ficha-equipo-movil.png)

Si aparece **Configuración de la ficha pendiente**, consulta cómo [activar la ficha del equipo en Supabase](../README.md#activar-la-ficha-del-equipo-en-supabase).

## Comprobar los permisos con dos cuentas

1. Entra con la cuenta de dirección. Crea un equipo y asígnalo a la cuenta de entrenador. Deja un segundo equipo con otra asignación.
2. Abre Naya en una ventana privada e inicia sesión como entrenador. **Mis equipos** debe mostrar el primer equipo. La vista del director debe seguir mostrando ambos.
3. En la primera ventana, edita el equipo y desmarca a ese entrenador. Guarda y recarga la ventana del entrenador. Ese equipo debe desaparecer de su lista.

## Gestionar la plantilla de jugadores

Pulsa **Gestionar plantilla** en la ficha del equipo o **Plantilla** en la fila del equipo. Los jugadores aparecen ordenados por apellidos. Debajo del nombre verás el dorsal y el correo de contacto cuando estén registrados. También puedes consultarlos desde la ficha del equipo. Cada fila también tiene un acceso a **Historial**. Usa **Volver a equipos** para cambiar de equipo.

![Plantilla de Cadete A con dorsales y accesos a Historial y Editar por jugador](capturas/05-plantilla.png)

### Añadir un jugador

1. Pulsa **Añadir jugador**.
2. Escribe el **Nombre** y los **Apellidos**. Si ya tiene dorsal, escríbelo en **Dorsal (opcional)**. Puedes introducir hasta tres cifras, como `7` o `09`.
3. Si tienes una dirección de contacto, escríbela en **Correo electrónico (opcional)**. Puedes usar el mismo correo para varios jugadores, por ejemplo, dos hermanos. Guardarlo no crea una cuenta de acceso ni envía mensajes.
4. Pulsa **Guardar jugador**. Cuando aparezca **Jugador añadido**, el jugador estará en la lista.

Si das de alta al jugador al revisar un acta, también puedes introducir su correo en el formulario. Puedes dejarlo vacío y completarlo después desde **Plantilla**.

![Formulario de alta en móvil con nombre, apellidos, dorsal y correo de contacto](capturas/06-anadir-jugador.png)

### Editar los datos de un jugador

1. Pulsa **Editar** en la fila del jugador.
2. Corrige el nombre, los apellidos, el dorsal o el correo y pulsa **Guardar jugador**. Para quitar el dorsal o el correo, deja vacío el campo correspondiente. **Cancelar** cierra el formulario y descarta la edición.

Dirección deportiva puede gestionar la plantilla de cualquier equipo. Cada entrenador puede consultar, añadir, editar y dar de baja a jugadores de sus equipos asignados. Si abres con la cuenta de entrenador el enlace de una plantilla ajena, Naya muestra **Plantilla no disponible**.

Si aparece **Configuración de plantillas pendiente**, consulta cómo [activar plantillas en Supabase](../README.md#activar-plantillas-en-supabase).

### Eliminar a un jugador de la plantilla

1. Abre **Plantilla** en el equipo y pulsa **Editar** junto al jugador.
2. Al final del formulario, pulsa **Eliminar de la plantilla**.

![Formulario de edición de Álex Martín con el botón Eliminar de la plantilla](capturas/35-editar-jugador.png)

3. Comprueba el nombre del jugador y el equipo. Si te has equivocado, pulsa **Cancelar** o la tecla **Esc** para volver al formulario sin perder los cambios pendientes.
4. Pulsa **Confirmar eliminación**. La aplicación vuelve a la plantilla y confirma la baja.

![Confirmación de la baja de Álex Martín en Cadete A](capturas/36-eliminar-jugador.png)

El jugador deja de aparecer en la plantilla, en los nuevos partidos y listas de asistencia y en los avisos de reconocimiento médico. En los partidos y las asistencias donde ya tenía datos, aparece como **Fuera de la plantilla** y conserva sus estadísticas y valoraciones. En las pizarras guardadas, su ficha pasa a ser una ficha libre.

La aplicación no permite deshacer la baja. Si vuelves a añadir al jugador, se crea una ficha nueva con un historial independiente.

## Gestionar reconocimientos médicos y notificaciones

Solo **dirección deportiva** puede consultar, registrar, cambiar o quitar la fecha de caducidad de un reconocimiento. Los entrenadores pueden seguir gestionando los demás datos del jugador sin ver ni alterar esa fecha.

### Registrar o renovar un reconocimiento

1. Entra con la cuenta de dirección y abre **Plantilla** en el equipo correspondiente.
2. Pulsa **Añadir jugador** o **Editar** en la fila del jugador.
3. En **Caducidad del reconocimiento médico**, introduce el último día de validez. Para registrar una renovación, sustituye la fecha anterior. Para retirar una fecha incorrecta, pulsa **Quitar fecha**.
4. Pulsa **Guardar jugador**. La fecha aparecerá en la plantilla y se actualizará el contador de la campana.

![Edición de la fecha de caducidad desde la cuenta de dirección](capturas/29-fecha-reconocimiento.png)

La fecha es opcional. Los jugadores sin fecha aparecen como **Sin fecha** en la plantilla y quedan fuera de los avisos. Si un entrenador da de alta a un jugador al importar un acta, dirección puede completar el dato después desde **Plantilla**.

### Conectar el Gmail del club

Solo dirección deportiva puede gestionar el buzón compartido. Antes de empezar, el administrador debe [activar Gmail](../README.md#activar-el-envío-de-citas-por-correo).

1. En la cabecera, pulsa **Correo**. En pantallas pequeñas aparece como un sobre junto a la campana.
2. Puedes consultar [Gmail y permisos](https://ad-naya.pages.dev/privacidad#gmail) desde **Política de privacidad**. Se abre en otra pestaña. Vuelve a **Correo del club** y pulsa **Conectar con Google**. Selecciona la cuenta del club y permite que AD Naya identifique esa cuenta y envíe correos. La aplicación no necesita leer tu bandeja de entrada.
3. Al volver, comprueba que aparece **Gmail conectado** y que la dirección es la correcta.

![Conexión de Gmail desde la cabecera](capturas/31-conectar-gmail.png)

**Cambiar cuenta** abre el selector de Google. También sirve para renovar un permiso caducado. **Desconectar** pide confirmación y detiene los avisos por correo para todo el club. Puedes seguir usando la aplicación.

Si omitiste el permiso de envío o la conexión no se guardó, pulsa **Volver a conectar con Google**. Selecciona la misma cuenta y permite enviar correos en tu nombre. Si Google ya muestra ese permiso entre los servicios autorizados, pulsa **Continuar**. Comprueba que aparece **Gmail conectado** al volver a la aplicación.

![Cuenta del club conectada y acciones disponibles](capturas/32-gmail-conectado.png)

### Enviar la cita al jugador por correo

Cuando la Federación confirme la cita, guarda su ficha en la tablet o el ordenador. Solo dirección deportiva puede enviar el aviso.

1. En **Equipos**, abre la **Plantilla** y pulsa **Enviar aviso de reconocimiento** bajo el nombre del jugador.
2. Comprueba el nombre y la dirección que aparece en **Para**. Si falta el correo, pulsa **Editar jugador**, añádelo, guarda los cambios y vuelve a abrir el aviso.

![Botón de envío en la plantilla de dirección deportiva](capturas/30a-plantilla-avisos.png)

3. En **Ficha de la cita**, selecciona un único PDF, JPG o PNG de hasta 5 MB. El día, la hora y el lugar van en el documento de la Federación. No tienes que volver a escribirlos.
4. Pulsa el nombre del archivo para abrirlo y comprobar que corresponde al jugador. Si te has equivocado, pulsa **Quitar** y selecciona otro.
5. Revisa el mensaje y pulsa **Enviar correo**. La confirmación indica que el servicio de correo ha aceptado el envío. **Cancelar** cierra la ventana sin enviar nada.

![Vista previa con el destinatario, el mensaje y la ficha que recibirá el jugador](capturas/30-aviso-reconocimiento.png)

Si ya se han hecho envíos, abre **Últimos avisos de reconocimiento** para ver hasta diez intentos recientes con su fecha y estado. **Enviado** significa que Gmail ha aceptado el mensaje. Si aparece **Sin confirmar**, consulta la carpeta **Enviados** del Gmail del club antes de repetir el aviso. Las respuestas llegan al mismo buzón.

Si el permiso caduca, cierra el aviso y vuelve a conectar la cuenta desde **Correo**. Al cerrar el aviso se descarta la selección del archivo.

Enviar la cita mantiene la fecha de caducidad actual. Cuando el jugador haya pasado el reconocimiento, registra la nueva fecha en **Editar**.

### Consultar los avisos de todo el club

Pulsa la campana de **Notificaciones** en la cabecera. El contador suma únicamente los avisos sin leer de todos los equipos. Cada uno lleva un punto rojo. Abrir la campana conserva el estado de cada aviso.

- **Caducan en un mes o menos** incluye desde hoy hasta el mismo día del mes siguiente, ambos incluidos. Si ese día no existe, el plazo termina el último día del mes. Se usa la fecha de Madrid.
- **Caducados** muestra los reconocimientos cuya fecha ya ha pasado.

Cada aviso indica el jugador, el equipo, la fecha y los días que faltan o han pasado. Pulsa el nombre del equipo para abrir su plantilla y después **Editar** junto al jugador. Si actualizas la fecha a más de un mes vista, el aviso desaparece.

![Campana de dirección con las acciones Marcar como leída y Eliminar para cada aviso](capturas/28-notificaciones-medicas.png)

- **Marcar como leída** quita el punto rojo y reduce el contador. El aviso sigue en la lista. Pulsa **Marcar como no leída** para volver a contarlo.
- **Eliminar** retira de tu lista el aviso de esa fecha, incluso cuando pase a estar caducado. Puedes pulsar **Deshacer** para recuperar la última notificación eliminada antes de cerrar la ventana.

Los cambios se guardan en tu cuenta y se conservan al cambiar de dispositivo. El resto de directores mantiene su propia lista. La fecha del reconocimiento y el historial de correos se conservan. Si cambias la fecha, aparecerá una nueva notificación sin leer cuando corresponda.

Los avisos se consultan dentro de la aplicación. La lista se actualiza al abrirla y al volver a la pestaña. No se envían correos automáticos.

## Preparar y recuperar planes de entrenamiento

Abre **Entrenamientos** desde la ficha o la fila del equipo. Verás los planes guardados, ordenados por fecha. Pulsa **Ver ejercicios** para consultar el contenido, **Editar** para cambiarlo o **Asistencia** para pasar lista. Los planes que hayas creado llevan la indicación **Creado por ti**.

![Plan de Cadete A con dos ejercicios desplegados, sus accesos a la pizarra y el botón Asistencia](capturas/07-planes-guardados.png)

### Guardar un plan

1. Pulsa **Nuevo plan** y selecciona la **Fecha** del entrenamiento.
2. Usa **Añadir ejercicio** e indica su **Nombre**. Puedes escribir una **Descripción** y añadir más ejercicios en el orden en que se harán. Puedes guardar solo la fecha y completar el plan más adelante.
3. Pulsa **Guardar plan**. Al aparecer **Plan guardado**, la sesión ya está registrada en Supabase.

![Formulario de un nuevo plan en móvil con fecha y un ejercicio](capturas/08-nuevo-plan.png)

Después de cerrar sesión, vuelve a entrar con tu cuenta y abre **Entrenamientos** del mismo equipo. El plan seguirá en la lista. Para retirar un ejercicio de un plan, pulsa **Editar**, usa **Quitar** en ese ejercicio y guarda.

La dirección deportiva puede consultar y editar todos los planes del club. Los entrenadores pueden consultar y editar los de sus equipos asignados. Si aparece **Configuración de entrenamientos pendiente**, consulta cómo [activar entrenamientos en Supabase](../README.md#activar-entrenamientos-en-supabase).

## Dibujar un ejercicio en la pizarra táctica

En **Entrenamientos**, puedes abrir la misma pizarra desde dos sitios.

- Al crear o editar un plan, pulsa **Configurar pizarra** o **Editar pizarra** en el ejercicio. **Ocultar pizarra** conserva el dibujo en el formulario. Pulsa **Guardar plan** antes de salir.
- Para trabajar en un ejercicio guardado, despliega **Ver ejercicios** y pulsa **Abrir pizarra**. Los cambios se envían automáticamente a Supabase al dejar de editar durante unos dos segundos. Puedes pulsar **Guardar pizarra** para enviarlos de inmediato. Espera a ver **Pizarra guardada** antes de cambiar de dispositivo.

![Campo completo con tres jugadores de la plantilla, dos pases y un movimiento](capturas/09-pizarra-tactica.png)

### Usar la pizarra en una tablet

Pulsa el icono de las cuatro esquinas de la barra superior para entrar en **Pantalla completa**. Si el navegador no permite ocultar sus propias barras, la pizarra ocupa el espacio disponible. Con **Salir** vuelves al ejercicio sin perder los cambios. Puedes girar la tablet durante la preparación.

![Pizarra en tablet horizontal con el campo y la plantilla desplegada a la derecha](capturas/09c-pizarra-tablet.png)

- **En horizontal**, el campo queda a la izquierda. Desplaza el panel de la derecha para ver el material, personalizar fichas o cambiar de campo.
- **En vertical**, el campo ocupa todo el ancho y las herramientas quedan debajo. Desliza el panel para ver más opciones.
- Abre **Arrastrar desde la plantilla** y lleva el dorsal con el dedo o el lápiz hasta el punto elegido. Si tocas el nombre, la ficha aparecerá en una posición disponible. Para recorrer una lista larga, desliza el dedo sobre los nombres. Pliega la lista para usar el selector habitual.
- Separa dos dedos para ampliar el campo hasta el 300 %. Acércalos para reducirlo o mueve ambos a la vez para recorrer el campo ampliado. También puedes pulsar **+** y **−**. Toca el porcentaje para volver al 100 %. El zoom solo cambia tu vista.
- Con un lápiz compatible puedes mover fichas, seleccionar material o marcar el origen y el destino de un pase igual que con el dedo.

![Pizarra en tablet vertical con campo ancho y controles debajo](capturas/09d-pizarra-tablet-vertical.png)

### Recuperar cambios

En **Nuevo plan** y **Editar**, el navegador guarda un borrador local, incluso si faltan la fecha o el nombre del ejercicio. Si la página se cierra, vuelve a entrar con tu cuenta en el mismo navegador y dispositivo. Abre **Nuevo plan** en el mismo equipo o **Editar** en el plan que estabas preparando. Verás **Borrador recuperado**. Abre **Editar pizarra** para continuar. **Guardar plan** envía los cambios a Supabase. **Cancelar** descarta el borrador.

Los borradores se pueden recuperar durante 48 horas desde su última actualización, mientras el navegador conserve el almacenamiento local y la versión guardada siga siendo la misma. Si aparece **Sin copia local**, guarda manualmente antes de salir.

Si falla el guardado automático en **Abrir pizarra**, comprueba la conexión y pulsa **Reintentar** en pantalla completa o **Guardar pizarra** en la vista normal. Si otra persona ha cambiado la versión, la aplicación impide que la sobrescribas. Antes de recargar, puedes imprimir tu dibujo en PDF para conservarlo como referencia.

### Colocar y personalizar jugadores

1. En **Jugador de la plantilla**, elige a un jugador del equipo y pulsa **Colocar jugador**. La ficha muestra su nombre y dorsal. Si no tiene dorsal, aparecen sus iniciales. Cada jugador se puede colocar una vez por ejercicio.
2. En modo **Mover**, arrastra la ficha o selecciónala y usa las teclas de flecha. Debajo del campo verás el nombre del jugador y los controles para cambiar el color, el **Dorsal** o la **Etiqueta**. Por ejemplo, puedes marcar en amarillo a un interior y escribir «Interior» como etiqueta.
3. Estos cambios se aplican solo al ejercicio. Para recuperar el nombre y dorsal de la plantilla, vacía los dos campos. Desmarca **Mostrar nombres** si prefieres ver solo los dorsales.
4. Si necesitas sustituir a alguien, selecciona su ficha y usa **Cambiar jugador**. La nueva ficha mantiene el color y la posición y toma los datos del nuevo jugador. **Quitar jugador** lo retira del dibujo y lo deja disponible para volver a colocarlo.

![Álex Martín con el dorsal 6 y la etiqueta Interior en una zona de trabajo](capturas/09b-personalizar-ficha.png)

Para representar un rival, un comodín o alguien todavía sin asignar, pulsa **Ficha libre**. Puedes darle un color, dorsal y etiqueta. Cuando sepas quién ocupará ese puesto, selecciona la ficha y usa **Vincular con la plantilla**. Se conservan el color y la posición y se incorporan el nombre y el dorsal del jugador elegido. Solo aparecen jugadores que todavía no están colocados.

### Preparar el espacio y dibujar acciones

- En **Campo**, elige **Campo completo**, **Medio campo** o **Sin líneas**. Puedes cambiar el fondo sin perder el dibujo.
- En **Fichas y material**, pulsa **Balón**, **Cono**, **Portería**, **Pica**, **Zona** o **Texto** y arrastra el elemento. Selecciónalo para personalizar su color y etiqueta o pulsa **Quitar elemento**. En las zonas puedes ajustar ancho y alto. Las picas y porterías se pueden girar de 45 en 45 grados.
- Elige **Pase** para dibujar una línea continua o **Movimiento** para una línea discontinua. Marca primero el origen y luego el destino. Con el teclado, enfoca el campo, desplaza el cursor con las flechas y pulsa **Intro** para marcar cada punto. Si has empezado una flecha, termínala o cancélala con **Mover** o **Escape** antes de guardar.
- Para quitar una flecha, busca su número en **Flechas dibujadas** y pulsa **Quitar**. Las flechas curvas de la barra de herramientas permiten **Deshacer** y **Rehacer** mientras la pizarra esté abierta.

En móvil, mueve las fichas con el dedo y toca dos puntos para marcar cada flecha. Los controles de personalización aparecen debajo del campo.

![Vista móvil del campo con los jugadores y las herramientas de la pizarra](capturas/10-pizarra-movil.png)

### Completar e imprimir la ficha del ejercicio

Abre **Ficha del ejercicio** al final de la pizarra. Puedes indicar objetivo, contenido, duración, número de jugadores, espacio, material, consignas y reglas o variantes. Todos estos datos son opcionales y se guardan junto con el dibujo.

![Formulario del plan con el medio campo y la ficha del ejercicio desplegada](capturas/11-pizarra-durante-creacion.png)

Para imprimir solo el ejercicio abierto, pulsa **Imprimir ejercicio / PDF**. Para imprimir el plan guardado completo, abre **Ver ejercicios** y pulsa **Imprimir sesión / PDF**. En el diálogo de impresión del navegador, elige una impresora o **Guardar como PDF**. Cada ejercicio comienza en una página nueva. La leyenda del dibujo incluye los nombres de los jugadores vinculados, incluso si has ocultado sus nombres en el campo. Imprimir no guarda los cambios en el plan.

![Pizarra en móvil durante la creación del plan con objetivo y duración](capturas/12-pizarra-durante-creacion-movil.png)

Las pizarras anteriores siguen disponibles. Si aparece **Configuración de la pizarra pendiente**, consulta cómo [activar la pizarra en Supabase](../README.md#activar-la-pizarra-táctica-en-supabase).

## Pasar lista y valorar un entrenamiento

1. Abre **Entrenamientos** desde tu equipo y pulsa **Asistencia** junto a la fecha del plan guardado.
2. Marca **Presente** o **Ausente** en cada jugador. Si aún no tienes el dato, deja **Pendiente**.
3. Si quieres valorar a un jugador presente, elige una **Nota** del 1 al 10. Puedes escribir una **Observación** en cualquier estado. Al cambiar una presencia a ausencia o a pendiente, la nota se borra del formulario.
4. Pulsa **Guardar asistencia**. Vuelve a abrir la lista del mismo plan para consultar o corregir los datos guardados.

![Lista de asistencia de Cadete A con tres jugadores y una nota guardada](capturas/13-asistencia-entrenamiento.png)

En móvil, la observación queda debajo de la asistencia y la nota de cada jugador. El botón de guardar sigue visible mientras recorres la lista.

![Vista móvil del pase de lista con asistencia, nota y observación](capturas/14-asistencia-movil.png)

Si otra persona guarda la asistencia mientras tienes la lista abierta, pulsa **Cargar versión guardada** para abrir sus cambios y vuelve a introducir los que quieras conservar.

Si aparece **Configuración de asistencia pendiente**, consulta cómo [activar la asistencia en Supabase](../README.md#activar-la-asistencia-en-supabase).

## Registrar y consultar partidos

1. Abre **Partidos** desde la ficha o la fila del equipo y pulsa **Nuevo partido**.
2. Escribe la **Jornada**, el **Rival**, los **Goles del equipo** y los **Goles del rival**. Introduce 0 en el marcador si uno de los equipos no marcó.
3. En cada jugador, indica los **Minutos**, **Goles** y el número de tarjetas **Amarillas** y **Rojas**. Los goles de los jugadores deben sumar exactamente los **Goles del equipo**. El contador de la ficha se actualiza al cambiar cualquier gol. Para quien no jugó, deja **Minutos** en 0. La **Nota** del 1 al 10 es opcional y está disponible si jugó. Puedes anotar una observación o una tarjeta también para quien quedó en el banquillo.
4. Pulsa **Guardar partido**. Desde la lista, usa **Abrir ficha** para recuperar los datos o corregirlos. Si cambias los minutos a 0, se eliminan los goles y la nota de ese jugador al guardar.

Los partidos guardados antes de añadir el marcador aparecen como **Sin resultado**. Usa **Abrir ficha** para completarlo con las estadísticas que ya habías guardado.

![Lista de partidos del equipo de ejemplo con una victoria 2–1 y un partido anterior sin marcador](capturas/15-partidos-guardados.png)

![Ficha de un partido con los datos individuales de tres jugadores de ejemplo](capturas/16-ficha-de-partido.png)

Si el contador muestra, por ejemplo, **2 de 3 goles del equipo anotados en las fichas**, revisa el marcador o los goles por jugador antes de volver a guardar.

![Aviso al intentar guardar un partido con tres goles en el marcador y solo dos asignados](capturas/25-goles-no-coinciden.png)

En móvil, **Guardar partido** queda visible al recorrer la plantilla.

![Ficha de partido en móvil con el botón de guardado fijo al pie](capturas/17-ficha-de-partido-movil.png)

Dirección deportiva puede consultar y editar partidos de cualquier equipo. Los entrenadores tienen acceso a los de sus equipos asignados. Si aparece **Configuración de partidos pendiente**, consulta cómo [activar partidos en Supabase](../README.md#activar-partidos-en-supabase).

### Rellenar la ficha desde fotos del acta

1. En **Nuevo partido** o **Abrir ficha**, pulsa **Importar acta** y usa **Añadir imágenes**. Puedes elegir hasta 12 capturas PNG, JPG o WebP del mismo partido, de hasta 12 MB cada una, en una o varias tandas. Usa **Subir**, **Bajar** o **Quitar** para dejar la lista en el orden del acta. Incluye la cabecera con la jornada y las secciones **Titulares**, **Suplentes**, **Goles** y **Sustituciones**.
2. En **Tu equipo juega como**, elige **Local** si tu equipo aparece a la izquierda del acta o **Visitante** si aparece a la derecha. Para calcular minutos, introduce la duración reglamentaria y marca la casilla si las imágenes incluyen la alineación y todas las sustituciones.
3. Pulsa **Leer acta**. En **Datos del partido**, comprueba la jornada, el rival y el marcador (Naya–rival). Compara los totales de titulares, suplentes, cambios, goles y tarjetas con los de tu equipo en el acta. Si falta una fila, añade una captura que la muestre completa y vuelve a leer el acta.
4. Abre **Revisar sustituciones** para corregir los minutos dudosos o completar los que falten. Si hay varios cambios en el mismo minuto, comprueba cada pareja de jugadores.
5. En **Datos detectados**, revisa la etiqueta **Titular** o **Suplente** y las estadísticas de cada jugador. Comprueba las **Coincidencias sugeridas** y usa el desplegable para corregirlas o elegir **No aplicar**. Si la plantilla está vacía, verás igualmente los jugadores detectados. Pulsa **Añadir a la plantilla** en cada fila que quieras incorporar.
6. Pulsa **Aplicar a la ficha** para confirmar los jugadores seleccionados. La jornada, el rival y el marcador se copian a los campos que estaban vacíos. Revisa lo importado, completa lo pendiente y pon las **Notas** a quienes tengan minutos jugados. Pulsa **Guardar partido** para registrar los cambios.

El lector procesa las imágenes en el navegador. Si una sección continúa en otra imagen, repite una fila completa entre ambas capturas. Incluye los iconos y minutos bajo los nombres para que el lector pueda contar los goles y las tarjetas aunque se corte la columna **Goles**.

El marcador de la cabecera tiene prioridad. Si falta y la aplicación calcula un marcador a partir de los goles visibles, compruébalo con el acta completa. Si aparece un aviso de que la suma de goles no coincide, revisa los goleadores antes de guardar. Para un partido sin goles, incluye el **0–0** en la captura o escríbelo en la ficha.

![Importación de dos capturas de un acta con una sustitución revisada y jugadores de ejemplo](capturas/26-importar-acta.png)

#### Añadir a un jugador que falta en la plantilla

1. Pulsa **Añadir a la plantilla** en su fila de **Datos detectados**.
2. Revisa el nombre leído y completa o corrige el **Nombre** y los **Apellidos**. Puedes indicar también el **Dorsal**. Si el acta separa los apellidos del nombre con una coma, los campos aparecen rellenos como sugerencia.
3. Pulsa **Guardar jugador**. El alta se registra en la plantilla del equipo y el jugador queda seleccionado en esa fila. Continúa con **Aplicar a la ficha** y **Guardar partido** para registrar sus estadísticas.

El alta del jugador se guarda al confirmar el formulario, incluso si luego cancelas la edición del partido.

![Formulario de alta de un jugador desde su fila del acta](capturas/27-alta-jugador-acta.png)

## Consultar el historial del jugador

1. Abre la ficha del equipo o su **Plantilla** y pulsa **Historial** junto al nombre del jugador.
2. Consulta sus acumulados de **Partidos jugados**, **Minutos**, **Goles**, **Amarillas** y **Rojas**. Se cuentan como jugados los partidos con minutos. Las tarjetas anotadas desde el banquillo se incluyen en su total.
3. En **Partidos**, revisa el rival, la jornada, el marcador cuando se haya registrado y los datos individuales. En **Entrenamientos**, consulta la fecha, la asistencia, la nota y las observaciones guardadas. Si necesitas corregir una sesión, pulsa **Abrir asistencia**.

El historial muestra los registros individuales guardados. Las sesiones en las que no se ha registrado asistencia para el jugador no se cuentan como ausencias. Si has guardado una observación con asistencia pendiente, verás el estado **Pendiente**.

La **Valoración media** se calcula por separado para partidos y entrenamientos. Solo se incluyen las notas registradas. Si todavía no hay ninguna, aparece **Sin notas**.

![Historial de ejemplo en escritorio con totales, partidos y entrenamientos](capturas/18-historial-jugador.png)

En móvil, verás **Entrenamientos** debajo de **Partidos**.

![Historial de ejemplo adaptado a móvil](capturas/19-historial-movil.png)
