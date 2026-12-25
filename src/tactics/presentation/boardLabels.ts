export const equipmentLabels = {
  token: 'Ficha libre', ball: 'Balón', cone: 'Cono', goal: 'Portería', pole: 'Pica', zone: 'Zona', text: 'Texto',
}
export const colors = {
  red: 'Rojo', blue: 'Azul', yellow: 'Amarillo', black: 'Negro', white: 'Blanco', orange: 'Naranja',
}
export const detailLabels = {
  objective: 'Objetivo', content: 'Contenido', duration: 'Duración', participants: 'N.º de jugadores',
  space: 'Espacio', materials: 'Material', instructions: 'Consignas', rules: 'Reglas y variantes',
}
export const detailKeys = Object.keys(detailLabels) as (keyof typeof detailLabels)[]
