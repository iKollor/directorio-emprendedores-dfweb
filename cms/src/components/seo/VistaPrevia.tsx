'use client'

/**
 * CÓMO SALE EN GOOGLE Y AL COMPARTIR. Enseña, mientras se escribe, el
 * resultado de Google y la tarjeta que sale al pegar el enlace en WhatsApp o
 * en una red, con lo que de verdad va a salir: lo escrito a mano o, si está
 * vacío, lo que se arma solo (la misma cuenta que el sitio, `../../seo`).
 * Debajo, cuántos caracteres lleva cada cosa y si cabe.
 *
 *   VistaPreviaFicha    en cada emprendedor ("Google y redes sociales").
 *   VistaPreviaPortada  en "SEO y redes sociales" > Portada.
 */
import type { UIFieldClientComponent } from 'payload'

import { useConfig, useFormFields } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import { enUnaLinea, LARGO, nombrePublico, PARTIDA, recortar, rellenar, tituloCompleto } from '../../seo'

import './VistaPrevia.scss'

type Medio = { url?: string | null; filename?: string | null; thumbnailURL?: string | null }
type SeoGlobal = {
  general?: { nombreSitio?: string | null; plantillaTitulo?: string | null; descripcion?: string | null; imagen?: Medio | number | null; indexar?: boolean | null }
  portada?: { titulo?: string | null; descripcion?: string | null; imagen?: Medio | number | null }
  fichas?: { plantillaTitulo?: string | null; plantillaDescripcion?: string | null }
}

const lleno = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const de = (v: unknown, partida: string) => (lleno(v) ? v.trim() : partida)

/** Lo que el panel ya sabe, por su ruta: la API y la dirección del sitio. */
function useApi() {
  const { config } = useConfig()
  return `${config.serverURL ?? ''}${config.routes.api}`
}

/** Pide algo a la API del panel una vez (y otra si cambia la ruta). */
function usePedir<T>(ruta: string | null): T | null {
  const api = useApi()
  const [datos, setDatos] = useState<T | null>(null)
  useEffect(() => {
    if (!ruta) return setDatos(null)
    let vivo = true
    fetch(`${api}${ruta}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => vivo && setDatos(d as T))
      .catch(() => vivo && setDatos(null))
    return () => {
      vivo = false
    }
  }, [api, ruta])
  return datos
}

/** Un campo de subida guarda un id o, ya cargado, el medio entero. */
function useMedio(valor: unknown): string | null {
  const id = typeof valor === 'object' && valor ? null : (valor as number | string | null | undefined)
  const pedido = usePedir<Medio>(id ? `/medios/${id}?depth=0` : null)
  const medio = typeof valor === 'object' && valor ? (valor as Medio) : pedido
  return medio?.url ?? null
}

const urlMedio = (m: Medio | number | null | undefined) => (typeof m === 'object' && m ? (m.url ?? null) : null)

/** El aviso de largo: corto, bien o largo, con su número. */
function Largo({ que, texto, min, max }: { que: string; texto: string; min: number; max: number }) {
  const n = texto.length
  const estado = n === 0 ? 'falta' : n < min ? 'corto' : n > max ? 'largo' : 'bien'
  const frase = {
    falta: 'falta',
    corto: `algo corto: lo ideal es entre ${min} y ${max}`,
    largo: `Google cortará lo que pase de ${max}`,
    bien: 'bien',
  }[estado]
  return (
    <li className={`vista-seo__largo vista-seo__largo--${estado}`}>
      <span className="vista-seo__punto" aria-hidden="true" />
      {que}: {n} caracteres, {frase}.
    </li>
  )
}

function Vista(props: {
  titulo: string
  descripcion: string
  url: string
  imagen: string | null
  sitio: string
  aviso?: string | null
}) {
  const { titulo, descripcion, url, imagen, sitio, aviso } = props
  const [sinImagen, setSinImagen] = useState(false)
  useEffect(() => setSinImagen(false), [imagen])
  let dominio = url
  let origen = url
  let ruta = ''
  try {
    const u = new URL(url)
    dominio = u.host
    origen = u.origin
    ruta = u.pathname.split('/').filter(Boolean).join(' › ')
  } catch {
    /* una dirección a medio escribir */
  }

  return (
    <div className="field-type vista-seo">
      <p className="vista-seo__titulo-campo">Así se verá</p>
      {aviso ? <p className="vista-seo__aviso">{aviso}</p> : null}

      <div className="vista-seo__piezas">
        <figure className="vista-seo__pieza">
          <figcaption>En Google</figcaption>
          <div className="vista-seo__google">
            <div className="vista-seo__sitio">
              <span className="vista-seo__favicon" aria-hidden="true">
                <img src="/icon.svg" alt="" width={18} height={18} />
              </span>
              <span>
                <span className="vista-seo__nombre-sitio">{sitio}</span>
                <span className="vista-seo__url">
                  {origen}
                  {ruta ? ` › ${ruta}` : ''}
                </span>
              </span>
            </div>
            <p className="vista-seo__enlace">{titulo || 'Sin título'}</p>
            <p className="vista-seo__descripcion">{descripcion || 'Sin descripción'}</p>
          </div>
        </figure>

        <figure className="vista-seo__pieza">
          <figcaption>Al compartir el enlace</figcaption>
          <div className="vista-seo__tarjeta">
            {imagen && !sinImagen ? (
              <img className="vista-seo__imagen" src={imagen} alt="" onError={() => setSinImagen(true)} />
            ) : (
              <span className="vista-seo__imagen vista-seo__imagen--vacia">Sin imagen</span>
            )}
            <div className="vista-seo__texto-tarjeta">
              <p className="vista-seo__tarjeta-titulo">{titulo}</p>
              <p className="vista-seo__tarjeta-descripcion">{descripcion}</p>
              <p className="vista-seo__tarjeta-dominio">{dominio}</p>
            </div>
          </div>
        </figure>
      </div>

      <ul className="vista-seo__largos">
        <Largo que="Título" texto={titulo} {...LARGO.titulo} />
        <Largo que="Descripción" texto={descripcion} {...LARGO.descripcion} />
      </ul>
    </div>
  )
}

/** La dirección pública del sitio, que el panel pasa desde `SITIO_URL`. */
type Props = { sitio?: string }

export const VistaPreviaFicha: UIFieldClientComponent = (props) => {
  const sitioUrl = ((props as unknown as Props).sitio ?? '').replace(/\/+$/, '')
  const f = useFormFields(([campos]) => ({
    nombre: campos.nombre?.value as string | undefined,
    nombrePublico: campos.nombrePublico?.value as string | undefined,
    oficio: campos.oficio?.value as string | undefined,
    descripcion: campos.descripcion?.value as string | undefined,
    categoria: campos.categoria?.value as unknown,
    slug: campos.slug?.value as string | undefined,
    foto: campos.foto?.value as unknown,
    seoTitulo: campos.seoTitulo?.value as string | undefined,
    seoDescripcion: campos.seoDescripcion?.value as string | undefined,
    seoImagen: campos.seoImagen?.value as unknown,
    seoOcultar: campos.seoOcultar?.value as boolean | undefined,
  }))

  const seo = usePedir<SeoGlobal>('/globals/seo?depth=1')
  const idCategoria =
    typeof f.categoria === 'object' && f.categoria ? (f.categoria as { id?: number }).id : (f.categoria as number | undefined)
  const categoria = usePedir<{ nombre?: string }>(idCategoria ? `/categorias/${idCategoria}?depth=0` : null)
  const propia = useMedio(f.seoImagen)
  const retrato = useMedio(f.foto)

  const valores = {
    nombre: nombrePublico(f.nombre ?? '', f.nombrePublico),
    oficio: f.oficio,
    categoria: categoria?.nombre,
    descripcion: enUnaLinea(f.descripcion),
  }
  const sitio = de(seo?.general?.nombreSitio, PARTIDA.nombreSitio)
  const deLaPagina = lleno(f.seoTitulo)
    ? f.seoTitulo.trim()
    : rellenar(de(seo?.fichas?.plantillaTitulo, PARTIDA.fichaTitulo), valores)
  const titulo = tituloCompleto(deLaPagina, de(seo?.general?.plantillaTitulo, PARTIDA.plantillaTitulo), sitio)
  const descripcion = lleno(f.seoDescripcion)
    ? f.seoDescripcion.trim()
    : recortar(rellenar(de(seo?.fichas?.plantillaDescripcion, PARTIDA.fichaDescripcion), valores))
  const imagen =
    propia ?? retrato ?? urlMedio(seo?.general?.imagen) ?? (sitioUrl ? `${sitioUrl}${PARTIDA.imagen}` : null)

  const aviso = seo?.general?.indexar === false
    ? 'El sitio entero está oculto a los buscadores ("SEO y redes sociales" > General).'
    : f.seoOcultar
      ? 'Esta ficha no saldrá en Google. Al compartir el enlace se verá así.'
      : null

  return (
    <Vista
      titulo={titulo}
      descripcion={descripcion}
      url={`${sitioUrl || 'https://sitio'}/emprendedores/${f.slug || 'su-nombre'}/`}
      imagen={imagen}
      sitio={sitio}
      aviso={aviso}
    />
  )
}

export const VistaPreviaPortada: UIFieldClientComponent = (props) => {
  const sitioUrl = ((props as unknown as Props).sitio ?? '').replace(/\/+$/, '')
  const f = useFormFields(([campos]) => ({
    nombreSitio: campos['general.nombreSitio']?.value as string | undefined,
    descripcion: campos['general.descripcion']?.value as string | undefined,
    imagen: campos['general.imagen']?.value as unknown,
    indexar: campos['general.indexar']?.value as boolean | undefined,
    titulo: campos['portada.titulo']?.value as string | undefined,
    descripcionPortada: campos['portada.descripcion']?.value as string | undefined,
    imagenPortada: campos['portada.imagen']?.value as unknown,
  }))
  const general = useMedio(f.imagen)
  const propia = useMedio(f.imagenPortada)

  const sitio = de(f.nombreSitio, PARTIDA.nombreSitio)
  return (
    <Vista
      titulo={de(f.titulo, sitio)}
      descripcion={de(f.descripcionPortada, de(f.descripcion, PARTIDA.descripcion))}
      url={`${sitioUrl || 'https://sitio'}/`}
      imagen={propia ?? general ?? (sitioUrl ? `${sitioUrl}${PARTIDA.imagen}` : null)}
      sitio={sitio}
      aviso={f.indexar === false ? 'El sitio está oculto a los buscadores (pestaña General).' : null}
    />
  )
}
