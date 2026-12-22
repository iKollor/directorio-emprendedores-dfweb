/**
 * CÓMO SE ARMAN EL TÍTULO Y LA DESCRIPCIÓN QUE VEN GOOGLE Y LAS REDES.
 *
 * Es la misma cuenta que hace el sitio (`src/lib/seo.ts`): la vista previa
 * del panel la usa para enseñar lo que de verdad saldrá. Si cambias una,
 * cambia la otra.
 */

/** Lo que Google suele enseñar antes de cortar. */
export const LARGO = {
  titulo: { min: 30, max: 60 },
  descripcion: { min: 70, max: 160 },
}

/** `"{nombre} · {oficio}"` con `{ nombre: "Ana" }` -> `"Ana · …"`. Lo que no tiene valor se quita. */
export function rellenar(plantilla: string, valores: Record<string, string | null | undefined>): string {
  return plantilla
    .replace(/\{(\w+)\}/g, (_, clave: string) => valores[clave]?.trim() ?? '')
    .replace(/\s*([·|–—-])\s*(?=$|[·|–—-])/g, '') // un separador sin nada detrás
    .replace(/^\s*[·|–—-]\s*/, '') // o sin nada delante
    .replace(/^[\s.,;:]+/, '')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/([.,;:])\1+/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/** Corta en la última palabra que cabe y pone puntos suspensivos. */
export function recortar(texto: string, max = LARGO.descripcion.max): string {
  const limpio = texto.replace(/\s+/g, ' ').trim()
  if (limpio.length <= max) return limpio
  const corte = limpio.slice(0, max - 1)
  const espacio = corte.lastIndexOf(' ')
  return `${(espacio > max * 0.6 ? corte.slice(0, espacio) : corte).replace(/[\s.,;:–—-]+$/, '')}…`
}

/**
 * El título entero de una página: el suyo dentro de la plantilla del sitio
 * ("{titulo} · {sitio}"). Si así no cabe en lo que enseña Google, va solo el
 * de la página, que es lo que distingue a una de otra.
 */
export function tituloCompleto(titulo: string, plantilla: string, sitio: string): string {
  const propio = titulo.trim()
  if (!propio) return sitio.trim()
  const entero = rellenar(plantilla || '{titulo}', { titulo: propio, sitio })
  return entero.length > LARGO.titulo.max && propio.length >= LARGO.titulo.min ? propio : entero
}

/** Google pide el código de la etiqueta; si se pega la etiqueta entera, se queda con el código. */
export function codigoVerificacion(valor: unknown): string {
  const texto = String(valor ?? '').trim()
  const enEtiqueta = /content\s*=\s*["']([^"']+)["']/i.exec(texto)
  return (enEtiqueta ? enEtiqueta[1]! : texto).replace(/[^\w-]/g, '')
}

/**
 * Los valores de partida, los mismos de `src/data/seo.json` del sitio (el
 * panel no lee ese archivo al construirse). La vista previa los usa para un
 * campo vacío, igual que el sitio.
 */
export const PARTIDA = {
  nombreSitio: 'Emprendedores · Diseña Futuro',
  plantillaTitulo: '{titulo} · {sitio}',
  descripcion:
    'Conoce a los emprendedores de la Escuela de Emprendimiento de Diseña Futuro. Descubre sus negocios y contáctalos directamente.',
  imagen: '/brand/compartir.jpg',
  fichaTitulo: '{nombre} · {oficio}',
  fichaDescripcion: '{oficio}. {descripcion}',
}

/** El nombre que se publica: uno y un apellido (igual que `nombrePublico` en `src/lib/directorio.ts`). */
export function nombrePublico(nombre: string, propio?: string | null): string {
  if (propio?.trim()) return propio.trim()
  const partes = nombre.trim().split(/\s+/)
  return partes.length >= 4 ? `${partes[0]} ${partes[2]}` : partes.slice(0, 2).join(' ')
}

/** La descripción de la ficha en un solo párrafo, como la lee la plantilla. */
export const enUnaLinea = (texto: string | null | undefined) => (texto ?? '').replace(/\s+/g, ' ').trim()
