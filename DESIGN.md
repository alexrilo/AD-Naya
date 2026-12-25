---
name: "AD Naya"
description: "Sistema visual para la gestión deportiva del AD Naya."
colors:
  primary: "#bf1825"
  primary-hover: "#a6101c"
  primary-active: "#86131c"
  primary-pending: "#96515a"
  focus: "#211a86"
  error: "#9c1420"
  ink: "#181619"
  muted: "#585359"
  surface: "#faf9f7"
  field: "#fff"
  border: "#8f888e"
  control-hover: "#f7ecee"
typography:
  headline:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: "-0.04em"
  headline-compact:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "1.65rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.035em"
  body:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.5
  action:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "1rem"
    fontWeight: 800
    lineHeight: 1.5
  label:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 750
    lineHeight: 1.5
  feedback:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.5
  caption:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 500
    lineHeight: 1.5
rounded:
  control: "0.45rem"
  inset-control: "0.3rem"
  mark: "0.35rem"
  media: "0.85rem"
spacing:
  field-label: "0.4rem"
  form-gap: "1.2rem"
  section-gap: "2.1rem"
  control-height: "3.25rem"
  inset-control-target: "2.75rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.field}"
    typography: "{typography.action}"
    rounded: "{rounded.control}"
    padding: "0.75rem 1rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-primary-active:
    backgroundColor: "{colors.primary-active}"
  button-primary-pending:
    backgroundColor: "{colors.primary-pending}"
    textColor: "{colors.field}"
  input:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0.7rem 0.9rem"
  input-password:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0.7rem 3.5rem 0.7rem 0.9rem"
  button-visibility:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.inset-control}"
    padding: "0px"
  button-visibility-hover:
    backgroundColor: "{colors.control-hover}"
    textColor: "{colors.primary}"
  form-error:
    textColor: "{colors.error}"
    typography: "{typography.feedback}"
  brand-mark:
    textColor: "{colors.primary}"
    rounded: "{rounded.mark}"
    size: "2.15rem"
---

# Design System: AD Naya

## Overview

**Creative North Star: "Grada de barrio"**

La equipación del AD Naya aporta el rojo y el negro. El símbolo de marca recoge la línea del medio y el círculo central del campo. Cuando aparece en el acceso, la fotografía en blanco y negro vuelve a mostrar ese mismo encuadre.

La interfaz da prioridad a la tarea con fondo cálido, texto oscuro y controles de lectura rápida. Una sola familia tipográfica distingue los títulos, las etiquetas y las acciones mediante el tamaño y el peso.

**Key Characteristics**

- Rojo de la equipación para la marca y la acción principal.
- Azul del escudo para localizar el foco del teclado.
- Controles de esquinas discretas sobre superficies planas.

## Colors

El negro y el blanco cálido sostienen el contraste. El rojo identifica la acción principal y el azul señala dónde se está interactuando con el teclado.

### Primary

- **Rojo de la equipación** para el botón principal y el símbolo de marca. El rojo se oscurece al pasar el puntero y al pulsar. Durante el envío pasa a un rojo apagado.
- **Rojo de error** para los mensajes de validación y el borde de los campos señalados. El texto comunica el error y, cuando corresponde, queda asociado al campo.

### Secondary

- **Azul del escudo** para el contorno de foco visible de botones y campos.

### Neutral

- **Negro tinta** para títulos, etiquetas y valores de campo.
- **Gris oscuro** para texto de apoyo, ejemplos de formato y el icono de visibilidad en reposo.
- **Blanco cálido** para el fondo general y el color del navegador. **Blanco** para el interior de los campos y el texto sobre el botón rojo.
- **Gris de borde** para delimitar los campos. **Rosa tenue** para el fondo del control de visibilidad al pasar el puntero o pulsar.

### Named Rules

**Regla de foco azul.** Reserva el azul del escudo para el contorno del foco visible.

## Typography

Manrope Variable, con una sans serif genérica de respaldo, se usa en toda la interfaz.

### Hierarchy

- **Título de pantalla** con peso fuerte (800), interlineado compacto (1.12) y espaciado cerrado (-0.04em). Baja de 2.75rem a 2.25rem en la composición compacta.
- **Nombre del club** con el mismo peso (800) a un tamaño menor (1.65rem), en una sola línea junto al símbolo.
- **Cuerpo** con peso medio (500) e interlineado abierto (1.5). **Acción** al mismo tamaño con más peso (800).
- **Etiqueta y error** a tamaño reducido (0.875rem), con pesos de 750 y 700. **Texto de pie** a 0.8rem.

## Layout

El contenido del acceso se organiza en una columna con la marca arriba, el panel centrado en el espacio restante y el pie abajo. El panel tiene un ancho máximo de 24rem y ocupa el espacio disponible cuando la columna es más estrecha. En escritorio, la fotografía ocupa la segunda columna, ligeramente más ancha. A 47rem o menos, el acceso queda en una columna con menos espacio vertical y la fotografía se oculta.

Las etiquetas quedan cerca de su campo (0.4rem). El formulario amplía la separación entre controles (1.2rem) y deja un espacio mayor después del texto introductorio (2.1rem).

## Elevation & Depth

La interfaz es plana. El fondo cálido, el blanco de los campos y los bordes finos distinguen las superficies. Las líneas, la luz y el recorte de la fotografía aportan profundidad al panel de imagen.

## Shapes

Campos y botón principal comparten esquinas ligeramente redondeadas (0.45rem). El control de visibilidad encaja dentro del campo con un radio menor (0.3rem). La fotografía tiene un radio más amplio (0.85rem). El símbolo recurre a un cuadrado de vértices suaves con una línea vertical y un círculo en el centro.

## Components

### Buttons

El botón principal ocupa todo el ancho del formulario. Usa rojo con texto blanco, una altura mínima igual a la del campo (3.25rem) y relleno de 0.75rem en vertical y 1rem en horizontal. Solo anima el color de fondo (160ms, `ease-out`) y elimina la transición con la preferencia de movimiento reducido. Durante el envío cambia el texto, atenúa el fondo y queda deshabilitado.

El control de visibilidad utiliza un ojo de trazo continuo dentro de un área pulsable de 2.75rem por lado. Al mostrar la contraseña, cambia el nombre accesible y añade una línea diagonal al icono. Al pasar el puntero o pulsar, el icono se vuelve rojo sobre rosa tenue.

### Inputs / Fields

Cada campo usa una etiqueta visible, fondo blanco, borde de 1px y la misma altura mínima que el botón principal. El campo de contraseña reserva espacio al final para el control de visibilidad. El foco visible se marca con un contorno azul de 2px y una separación exterior de 3px. El control de visibilidad lleva ese contorno hacia el interior (-2px) para mantenerlo dentro del campo.

El borde se vuelve rojo cuando el campo tiene un error de validación. El mensaje queda en el flujo del formulario, junto a los controles, y se vincula al campo afectado.

### Marca

El símbolo rojo del medio campo acompaña al nombre del club en negro. La forma reproduce la línea del medio y el círculo central de la fotografía del acceso.

## Do's and Don'ts

- **Do** conserva las etiquetas visibles y la altura común de campos y botón principal.
- **Do** acompaña el borde de error con un mensaje conectado al campo cuando el error corresponde a ese campo.
- **Don't** uses el azul del foco como color de relleno de botones.
