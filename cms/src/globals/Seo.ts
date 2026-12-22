import type { Field, GlobalConfig } from 'payload'

import { SITIO } from '../acceso'
import { avisarPublicacion } from '../avisar'
import { codigoVerificacion } from '../seo'

/**
 * LO QUE VEN GOOGLE Y LAS REDES AL ENLAZAR EL SITIO: el nombre del sitio, la
 * descripción y la imagen para compartir, el título de la portada, cómo se
 * arma el de cada ficha, quién publica el sitio y los códigos de verificación
 * de Google y Bing. Cada ficha puede llevar además los suyos (Emprendedores >
 * "Google y redes sociales").
 *
 * Los valores de partida están en `src/data/seo.json` del sitio: el panel los
 * carga en su primer arranque, y el sitio vuelve a ellos si aquí se deja un
 * campo vacío. La cuenta del título y la descripción es `src/lib/seo.ts`
 * (y `cms/src/seo.ts`, la misma, para la vista previa).
 */

const soloFotos = { mimeType: { contains: 'image' } }

const enlace = (name: string, label: string, description?: string): Field => ({
  name,
  type: 'text',
  label,
  admin: { placeholder: 'https://', ...(description ? { description } : {}) },
  validate: (valor: unknown) =>
    !valor || /^https?:\/\/\S+$/.test(String(valor)) ? true : 'Escribe la dirección completa, con https://',
})

export const Seo: GlobalConfig = {
  slug: 'seo',
  label: 'SEO y redes sociales',
  admin: {
    group: 'Ajustes',
    description:
      'Cómo aparece el sitio en Google y cuando alguien comparte un enlace por WhatsApp, Facebook o cualquier red. Lo de cada persona se cambia en su ficha, en "Google y redes sociales". Si dejas un campo vacío, vuelve el valor original.',
  },
  // Todo esto acaba en el HTML público: lo lee cualquiera.
  access: { read: () => true },
  hooks: {
    afterChange: [() => avisarPublicacion()],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          name: 'general',
          label: 'General',
          fields: [
            {
              name: 'nombreSitio',
              type: 'text',
              label: 'Nombre del sitio',
              admin: {
                description:
                  'Es el título de la portada y va al final del de las demás páginas. También sale en las tarjetas al compartir un enlace.',
              },
            },
            {
              name: 'plantillaTitulo',
              type: 'text',
              label: 'Título de cada página',
              admin: {
                placeholder: '{titulo} · {sitio}',
                description:
                  '{titulo} es el de la página (por ejemplo, el nombre de la persona) y {sitio}, el nombre del sitio. Si así no cabe en lo que enseña Google (60 caracteres), va solo el de la página.',
              },
            },
            {
              name: 'descripcion',
              type: 'textarea',
              label: 'Descripción',
              admin: {
                rows: 3,
                description:
                  'La que enseñan Google y las redes debajo del título cuando la página no tiene una propia. Lo ideal: entre 70 y 160 caracteres, contando qué hay en el sitio y para qué sirve.',
              },
            },
            {
              name: 'imagen',
              type: 'upload',
              relationTo: 'medios',
              label: 'Imagen para compartir',
              filterOptions: soloFotos,
              admin: {
                description:
                  'La que sale al compartir un enlace de una página sin imagen propia. Mejor de 1200 × 630 píxeles, con lo importante en el centro: cada red recorta un poco. Si la quitas, vuelve la original (el logo de la escuela sobre el azul).',
              },
            },
            {
              name: 'indexar',
              type: 'checkbox',
              label: 'Que Google y los demás buscadores muestren el sitio',
              defaultValue: true,
              admin: {
                description:
                  'Desmárcalo solo si el sitio no debe encontrarse todavía (por ejemplo, mientras está en pruebas). Cada ficha puede esconderse por separado.',
              },
            },
          ],
        },
        {
          name: 'portada',
          label: 'Portada',
          description: 'La página principal, la que sale al buscar el sitio por su nombre.',
          fields: [
            {
              name: 'vistaPrevia',
              type: 'ui',
              admin: { components: { Field: { path: '/components/seo/VistaPrevia#VistaPreviaPortada', clientProps: { sitio: SITIO() } } } },
            },
            {
              name: 'titulo',
              type: 'text',
              label: 'Título',
              admin: {
                placeholder: 'Vacío: el nombre del sitio',
                description:
                  'Tal cual lo escribas: aquí no se añade el nombre del sitio. Por ejemplo: "Emprendedores de la Escuela de Emprendimiento · Diseña Futuro".',
              },
            },
            {
              name: 'descripcion',
              type: 'textarea',
              label: 'Descripción',
              admin: { rows: 3, placeholder: 'Vacío: la descripción general' },
            },
            {
              name: 'imagen',
              type: 'upload',
              relationTo: 'medios',
              label: 'Imagen para compartir',
              filterOptions: soloFotos,
              admin: { description: 'Vacío: la imagen general.' },
            },
          ],
        },
        {
          name: 'fichas',
          label: 'Fichas',
          description:
            'Cómo se arman el título y la descripción de la ficha de cada persona cuando no se escriben a mano. Cada ficha enseña cómo le queda, en "Google y redes sociales".',
          fields: [
            {
              name: 'plantillaTitulo',
              type: 'text',
              label: 'Título',
              admin: {
                placeholder: '{nombre} · {oficio}',
                description:
                  'Puedes usar {nombre}, {oficio} y {categoria}. Después se le añade el nombre del sitio, si cabe.',
              },
            },
            {
              name: 'plantillaDescripcion',
              type: 'textarea',
              label: 'Descripción',
              admin: {
                rows: 2,
                placeholder: '{oficio}. {descripcion}',
                description:
                  'Puedes usar {nombre}, {oficio}, {categoria} y {descripcion} (la de su ficha). Se corta sola en 160 caracteres, en la última palabra que cabe.',
              },
            },
          ],
        },
        {
          name: 'organizacion',
          label: 'Organización',
          description:
            'Quién publica el sitio. Google lo usa para relacionar el sitio con la organización (su nombre, su web, su logo y sus redes). No se ve en la página.',
          fields: [
            { name: 'nombre', type: 'text', label: 'Nombre' },
            enlace('web', 'Sitio web'),
            {
              name: 'logo',
              type: 'upload',
              relationTo: 'medios',
              label: 'Logo',
              filterOptions: soloFotos,
              admin: {
                description:
                  'Cuadrado o casi, de al menos 112 × 112 píxeles, y que se vea bien sobre fondo blanco. Vacío: el icono del sitio.',
              },
            },
            {
              name: 'redes',
              type: 'array',
              label: 'Redes sociales',
              labels: { singular: 'Red', plural: 'Redes' },
              admin: { description: 'Las páginas oficiales de la organización: Instagram, Facebook, LinkedIn…' },
              fields: [enlace('enlace', 'Enlace')],
            },
          ],
        },
        {
          name: 'verificacion',
          label: 'Verificación',
          description:
            'Para demostrar a Google y a Bing que el sitio es vuestro y ver sus estadísticas de búsqueda. Solo hace falta una vez.',
          fields: [
            {
              name: 'google',
              type: 'text',
              label: 'Google Search Console',
              admin: {
                description:
                  'En search.google.com/search-console, añade el sitio con "Prefijo de la URL", elige el método "Etiqueta HTML" y pega aquí la etiqueta entera o solo su código. Guarda, espera unos minutos a que el sitio se actualice y pulsa "Verificar".',
              },
              hooks: { beforeChange: [({ value }) => codigoVerificacion(value) || null] },
            },
            {
              name: 'bing',
              type: 'text',
              label: 'Bing Webmaster Tools',
              admin: {
                description:
                  'En bing.com/webmasters, el método "Etiqueta meta": pega aquí la etiqueta entera o solo su código. (Bing también puede importar el sitio desde Google Search Console.)',
              },
              hooks: { beforeChange: [({ value }) => codigoVerificacion(value) || null] },
            },
          ],
        },
      ],
    },
  ],
}
