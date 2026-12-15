/**
 * "Comprimir vídeos": la página del panel donde un vídeo de cualquier tamaño
 * (una entrevista en 4K de cientos de MB) se convierte en los archivos que
 * pide la ficha. Todo pasa en el navegador de quien la usa: el vídeo no se
 * sube a ningún sitio hasta que se elige en la ficha (`Compresor.tsx`).
 */
import type { AdminViewServerProps } from 'payload'

import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import React from 'react'

import { Compresor } from './Compresor'

export function VistaComprimir({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  if (!req.user) redirect('/admin/login?redirect=%2Fadmin%2Fcomprimir')

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={req.user ?? undefined}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <Compresor />
      </Gutter>
    </DefaultTemplate>
  )
}
