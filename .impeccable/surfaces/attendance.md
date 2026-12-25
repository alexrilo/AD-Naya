---
mode: operate
primaryTarget: src/attendance/presentation/AttendanceScreen.tsx
relatedTargets:
  - src/attendance/presentation/AttendanceForm.tsx
  - src/attendance/presentation/attendance.css
---

# Asistencia al entrenamiento

## Direction contract

**THESIS**
La fecha y el equipo identifican el pase de lista. El estado de cada jugador se reconoce de un vistazo.

**OWN-WORLD**
Grada de barrio. Manrope, divisores y controles de Entrenamientos. El rojo se reserva para guardar.

**STORY**
El entrenador abre un plan guardado, marca la asistencia y añade las notas y observaciones que necesita.

**FIRST VIEWPORT**
Cabecera con fecha y equipo, recuento y primeras filas. En pantallas estrechas la observación ocupa su propia línea.

**FORM**
Lista de plantilla con controles nativos, agrupados por jugador. Hereda Grada de barrio, seed:c264198eaa83f397.
