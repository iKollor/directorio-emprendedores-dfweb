'use client'

/**
 * El enlace a "Comprimir vídeos" en el menú del panel, con el mismo aspecto
 * que los demás: una herramienta más, junto a las colecciones.
 */
import { Link, NavGroup } from '@payloadcms/ui'
import { usePathname } from 'next/navigation'
import React from 'react'

export const RUTA_COMPRIMIR = '/admin/comprimir'

export function EnlaceComprimir() {
  const ruta = usePathname()
  const activa = ruta === RUTA_COMPRIMIR
  const etiqueta = (
    <>
      {activa && <div className="nav__link-indicator" />}
      <span className="nav__link-label">Comprimir vídeos</span>
    </>
  )
  return (
    <NavGroup label="Herramientas">
      {activa ? (
        <div className="nav__link" id="nav-comprimir">
          {etiqueta}
        </div>
      ) : (
        <Link className="nav__link" href={RUTA_COMPRIMIR} id="nav-comprimir" prefetch={false}>
          {etiqueta}
        </Link>
      )}
    </NavGroup>
  )
}
