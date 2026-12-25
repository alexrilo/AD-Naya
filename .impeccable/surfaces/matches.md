---
mode: operate
primaryTarget: src/matches/presentation/MatchesScreen.tsx
relatedTargets:
  - src/matches/presentation/MatchEditor.tsx
  - src/matches/presentation/matches.css
---

# Partidos

## Direction contract

**THESIS**
El rival y la jornada identifican cada partido. El marcador pone en contexto los goles registrados en la plantilla.

**OWN-WORLD**
Manrope, divisores y formularios de Entrenamientos. El rojo identifica las acciones de crear y guardar.

**STORY**
El entrenador abre los partidos del equipo, registra jornada y rival, completa las estadísticas individuales y vuelve a la lista para encontrar el partido guardado.

**FIRST VIEWPORT**
El nombre del equipo encabeza ambas vistas. La lista muestra rival, jornada y resultado. En la ficha se ven primero los datos del partido y el marcador, seguido del recuento de goles asignados y los campos de los jugadores. En móvil, Guardar partido queda accesible al recorrer la plantilla.

**FORM**
Lista y ficha de ancho completo con controles agrupados por jugador. Hereda Grada de barrio, seed:c264198eaa83f397.
