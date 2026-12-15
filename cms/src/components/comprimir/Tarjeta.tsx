/**
 * La herramienta también en la portada del panel, con el mismo aspecto que
 * las tarjetas de las colecciones: se ve sin tener que abrir el menú.
 */
import { Card } from '@payloadcms/ui'
import React from 'react'

export function TarjetaComprimir() {
  return (
    // El mismo sangrado que las tarjetas de arriba, que van dentro de un widget.
    <div className="collections" style={{ paddingInline: 6 }}>
      <div className="collections__wrap">
        <div className="collections__group">
          <h2 className="collections__label">Herramientas</h2>
          <ul className="collections__card-list">
            <li>
              <Card href="/admin/comprimir" title="Comprimir vídeos" titleAs="h3" id="card-comprimir" />
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}
