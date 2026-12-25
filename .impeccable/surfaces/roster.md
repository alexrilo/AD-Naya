---
mode: operate
primaryTarget: src/rosters/presentation/RosterScreen.tsx
relatedTargets:
  - src/rosters/presentation/PlayerEditor.tsx
  - src/rosters/presentation/roster.css
  - src/shared/presentation/workspace.css
---

# Plantilla

## Direction contract

**THESIS**  
La persona identifica el equipo antes de registrar jugadores y vuelve al listado de equipos desde la misma pantalla.

**OWN-WORLD**  
La plantilla comparte la cabecera, tipografía Manrope, divisiones, botones y foco de Equipos. El rojo identifica el alta y el guardado.

**STORY**  
Dirección y entrenadores abren la plantilla desde la fila de un equipo, consultan los jugadores ordenados por apellidos y pueden añadirlos o editar sus datos. El dorsal, cuando existe, aparece debajo del nombre.

**FIRST VIEWPORT**  
Debajo de la cabecera aparecen el enlace de vuelta y el nombre del equipo en el título. El botón de alta comparte fila con el título cuando hay espacio. El editor queda junto a la lista en escritorio y por encima en móvil.

**FORM**  
Lista de jugadores con editor integrado. Hereda la dirección visual Grada de barrio del acceso, seed:c264198eaa83f397.
