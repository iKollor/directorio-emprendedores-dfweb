import type { CollectionConfig } from 'payload'

import { avisarPublicacion } from '../avisar'
import { colorValido } from '../colores'

export const Categorias: CollectionConfig = {
  slug: 'categorias',
  labels: { singular: 'Categoría', plural: 'Categorías' },
  // El orden de la lista es el orden de los filtros del sitio.
  orderable: true,
  admin: {
    useAsTitle: 'nombre',
    defaultColumns: ['nombre', 'color'],
    description:
      'Los tipos de negocio. Cada categoría es un filtro del listado y da su color al retrato. Arrastra las filas para ordenar los filtros.',
  },
  access: { read: () => true },
  hooks: {
    afterChange: [() => avisarPublicacion()],
    afterDelete: [() => avisarPublicacion()],
  },
  fields: [
    { name: 'nombre', type: 'text', label: 'Nombre', required: true },
    {
      // Una clave de la marca ("amarillo") o un color propio ("#3a7bd5"). Con
      // uno propio, el sitio calcula su variante honda y el color del texto.
      name: 'color',
      type: 'text',
      label: 'Color',
      required: true,
      defaultValue: 'amarillo',
      validate: colorValido,
      admin: {
        components: { Field: '/components/CampoColor#CampoColor' },
        description:
          'Uno de la marca o, con "Otro color", el que quieras. El texto del cartel se pone solo en el color que mejor se lee encima.',
      },
    },
  ],
}
