---
mode: operate
primaryTarget: src/training/presentation/TrainingScreen.tsx
relatedTargets:
  - src/training/presentation/TrainingEditor.tsx
  - src/training/presentation/training.css
---

# Entrenamientos

## Direction contract

**THESIS**  
El equipo y la fecha identifican cada sesión. El entrenador abre los ejercicios guardados o modifica el plan en la misma pantalla.

**OWN-WORLD**  
La cabecera, los divisores y el editor siguen el sistema de Equipos. Manrope ordena la fecha, los ejercicios y los controles. El rojo identifica el alta y el guardado.

**STORY**  
Dirección y entrenadores abren un equipo, consultan sus planes por fecha y guardan la sesión con el orden elegido para los ejercicios.

**FIRST VIEWPORT**  
El título incluye el equipo y comparte fila con Nuevo plan en escritorio. La lista muestra la fecha, el número de ejercicios y el acceso al contenido. El editor queda junto a la lista en escritorio y por encima en móvil.

**FORM**  
Lista de sesiones con editor integrado. Hereda la dirección visual Grada de barrio del acceso, seed:c264198eaa83f397.
