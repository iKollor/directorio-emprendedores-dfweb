import type { CollectionConfig } from 'payload'

/**
 * Las comunidades de donde viene cada emprendedor. Es un DATO INTERNO: por
 * seguridad no se publica en el sitio (dar la ubicación los expone a
 * extorsión; ver `MOSTRAR_COMUNIDAD` en `src/data/taxonomia.ts`). Por eso
 * solo la leen quienes entran al panel, y cambiarla no reconstruye el sitio.
 *
 * Se pueden añadir aquí o desde la ficha de cada persona, con el botón "+"
 * junto al campo.
 */
export const Comunidades: CollectionConfig = {
  slug: 'comunidades',
  labels: { singular: 'Comunidad', plural: 'Comunidades' },
  defaultSort: 'nombre',
  admin: {
    useAsTitle: 'nombre',
    group: 'Ajustes',
    description:
      'De dónde viene cada emprendedor. Es un dato interno: no se publica en el sitio. También se pueden añadir desde la ficha de cada persona, con el "+" junto al campo.',
  },
  access: { read: ({ req }) => Boolean(req.user) },
  fields: [{ name: 'nombre', type: 'text', label: 'Nombre', required: true, unique: true }],
}
