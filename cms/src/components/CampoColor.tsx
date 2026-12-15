'use client'

/**
 * EL COLOR DE UNA CATEGORÍA. Se elige uno de la marca de un toque o, con
 * "Otro color", cualquiera. Debajo se ve el cartel tal como saldrá en el
 * sitio: con su color y el texto en el que le da contraste.
 *
 * Se guarda la clave del color de la marca ("amarillo") o el color propio en
 * hexadecimal ("#3a7bd5"). El sitio calcula lo demás (`src/data/taxonomia.ts`):
 * la variante honda y el color del texto.
 */
import type { TextFieldClientComponent } from 'payload'

import { FieldDescription, FieldError, FieldLabel, useField, useFormFields } from '@payloadcms/ui'
import React from 'react'

import { COLORES_MARCA, colorTexto, esHex, hexDe } from '../colores'

import './CampoColor.scss'

export const CampoColor: TextFieldClientComponent = ({ field, path: rutaProp, readOnly }) => {
  const path = rutaProp ?? field.name
  const { value, setValue, showError, errorMessage } = useField<string>({ path })
  const nombre = useFormFields(([campos]) => campos.nombre?.value) as string | undefined

  const actual = value || 'amarillo'
  const hex = hexDe(actual)
  const propio = esHex(actual)
  const descripcion = field.admin?.description

  return (
    <div className={`field-type campo-color${showError ? ' error' : ''}`}>
      <FieldLabel label={field.label} path={path} required={field.required} />
      <FieldError path={path} message={errorMessage} showError={showError} />

      <div className="campo-color__muestras" role="radiogroup" aria-label="Colores de la marca">
        {COLORES_MARCA.map((c) => (
          <button
            key={c.clave}
            type="button"
            role="radio"
            aria-checked={actual === c.clave}
            disabled={readOnly}
            className="campo-color__muestra"
            style={{ ['--muestra' as string]: c.hex }}
            onClick={() => setValue(c.clave)}
          >
            <span className="campo-color__gota" aria-hidden="true" />
            {c.nombre}
          </button>
        ))}

        <label className="campo-color__muestra campo-color__propio" data-elegido={propio || undefined}>
          <input
            type="color"
            value={hex}
            disabled={readOnly}
            aria-label="Otro color"
            onChange={(e) => setValue(e.target.value.toLowerCase())}
          />
          <span className="campo-color__gota" aria-hidden="true" style={{ ['--muestra' as string]: propio ? hex : undefined }} />
          {propio ? hex : 'Otro color'}
        </label>
      </div>

      <p className="campo-color__vista" aria-hidden="true">
        <span className="campo-color__cartel" style={{ background: hex, color: colorTexto(hex) }}>
          {nombre?.trim() || 'Así se ve el cartel'}
        </span>
      </p>

      {descripcion ? <FieldDescription description={descripcion} path={path} /> : null}
    </div>
  )
}
