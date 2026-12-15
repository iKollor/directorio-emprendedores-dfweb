/**
 * Los colores de la marca Diseña Futuro con los que se pinta una categoría
 * de un toque. Son los mismos de `src/styles/tokens.css` del sitio; si se
 * elige otro, el sitio le calcula su variante honda y el color del texto
 * (`src/data/taxonomia.ts`). Este archivo solo sirve al panel: la muestra y
 * el cartel de ejemplo.
 */
export const COLORES_MARCA = [
  { clave: 'amarillo', nombre: 'Amarillo', hex: '#f9c52c' },
  { clave: 'verde', nombre: 'Verde', hex: '#70d985' },
  { clave: 'rosa', nombre: 'Rosa', hex: '#f472d0' },
  { clave: 'cian', nombre: 'Celeste', hex: '#52dbe2' },
  { clave: 'azul', nombre: 'Azul oscuro', hex: '#0731a5' },
] as const

const TINTA = '#282828'
const HUESO = '#efeeed'

export const esHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

/** La clave de la marca o el color propio, siempre en hexadecimal. */
export const hexDe = (valor: string): string =>
  esHex(valor) ? valor.toLowerCase() : (COLORES_MARCA.find((c) => c.clave === valor)?.hex ?? COLORES_MARCA[0].hex)

const luminancia = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

const contraste = (a: string, b: string) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m)
  return (x! + 0.05) / (y! + 0.05)
}

/** Tinta o hueso: el que más se lee encima de ese color. */
export const colorTexto = (fondo: string) => (contraste(fondo, TINTA) >= contraste(fondo, HUESO) ? TINTA : HUESO)

/** Para validar el campo: una clave de la marca o un color #rrggbb. */
export const colorValido = (v: unknown) =>
  esHex(v) || COLORES_MARCA.some((c) => c.clave === v) ? true : 'Elige uno de los colores o un color propio.'
