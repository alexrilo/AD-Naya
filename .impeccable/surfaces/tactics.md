---
mode: operate
primaryTarget: src/tactics/presentation/TacticalBoardScreen.tsx
relatedTargets:
  - src/tactics/presentation/TacticalBoardEditor.tsx
  - src/tactics/presentation/TacticalPitch.tsx
  - src/tactics/presentation/tactics.css
---

# Pizarra táctica

## Direction contract

**THESIS**  
El campo es la herramienta principal. El entrenador sabe en qué ejercicio trabaja y si queda algún cambio por guardar.

**OWN-WORLD**  
Cabecera, tipografía Manrope, controles y acción roja del sistema de Equipos. El verde se reserva al campo. Las fichas llevan nombre y dorsal o iniciales. Los pases usan línea continua y los movimientos usan línea discontinua con un color distinto. Las fichas tienen contorno de foco claro sobre el césped.

**STORY**  
La persona selecciona jugadores de su plantilla, los mueve en el campo, marca los extremos de las flechas y guarda la composición con el ejercicio. Cada flecha tiene el mismo número sobre el campo y en la lista desde la que se puede retirar.

**FIRST VIEWPORT**  
El título y el equipo aparecen sobre el campo. Los modos de dibujo quedan junto al borde superior del campo. El selector de jugadores y la lista de flechas quedan al lado en escritorio y debajo en móvil.

**FORM**  
Campo interactivo con herramientas laterales. Hereda la dirección visual Grada de barrio del acceso, seed:c264198eaa83f397.
