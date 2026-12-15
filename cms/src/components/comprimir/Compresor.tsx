'use client'

/**
 * COMPRIMIR VÍDEOS, EN EL NAVEGADOR. De un vídeo cualquiera (la entrevista
 * en 4K tal como sale de la cámara o del teléfono) saca los archivos que
 * pide la ficha de un emprendedor, con las mismas medidas que los de partida
 * (`src/assets/videos/LEEME.md` en el sitio):
 *
 *   - el del RETRATO: cuadrado de 720 px, sin sonido, recortado alrededor de
 *     la persona (el recuadro se arrastra sobre la imagen);
 *   - los de "Vídeo con sonido": el encuadre entero, con su audio, en 1080,
 *     720 y 480 de alto, con un fotograma clave cada 2 s (cambiar de calidad
 *     es rápido) y con el alto al final del nombre, que es como el sitio
 *     sabe qué calidad es cada uno ("maria-720.mp4").
 *
 * Todos salen del MISMO TRAMO, así que duran lo mismo: el sitio pone el
 * sonido a la par del retrato y lo necesita.
 *
 * Lo hace Mediabunny con WebCodecs: el codificador de vídeo del propio
 * equipo, deprisa y sin subir nada. Si el navegador no codifica AAC (Firefox,
 * Chrome en Linux), se usa el de `@mediabunny/aac-encoder`. Los archivos
 * salen sin los datos del original (fecha, cámara, ubicación).
 */
import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  canEncodeAudio,
  canEncodeVideo,
  Conversion,
  Input,
  Mp4OutputFormat,
  Output,
} from 'mediabunny'
import { registerAacEncoder } from '@mediabunny/aac-encoder'
import { Button } from '@payloadcms/ui'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import './Compresor.scss'

type Fuente = {
  archivo: File
  url: string
  ancho: number
  alto: number
  duracion: number
  conSonido: boolean
}

type Trabajo = {
  clave: string
  titulo: string
  donde: string
  alto: number
  /** Cuadrado y mudo (retrato) o entero y con sonido. */
  retrato: boolean
  video: number
  audio: number
}

type Resultado = { clave: string; nombre: string; url: string; bytes: number }

/** Las medidas de los vídeos de partida del sitio, con un poco más de margen para el codificador del equipo. */
const TRABAJOS: Trabajo[] = [
  { clave: 'retrato', titulo: 'Retrato', donde: 'Vídeo de presentación', alto: 720, retrato: true, video: 1_000_000, audio: 0 },
  { clave: '1080', titulo: 'Con sonido · 1080', donde: 'Vídeo con sonido', alto: 1080, retrato: false, video: 2_200_000, audio: 96_000 },
  { clave: '720', titulo: 'Con sonido · 720', donde: 'Vídeo con sonido', alto: 720, retrato: false, video: 1_200_000, audio: 96_000 },
  { clave: '480', titulo: 'Con sonido · 480', donde: 'Vídeo con sonido', alto: 480, retrato: false, video: 600_000, audio: 64_000 },
]

const par = (n: number) => Math.max(2, Math.round(n / 2) * 2)

const minutos = (s: number) => {
  const m = Math.floor(s / 60)
  const r = Math.floor(s % 60)
  return `${m}:${String(r).padStart(2, '0')}`
}

const megas = (bytes: number) => `${(bytes / 1_048_576).toLocaleString('es', { maximumFractionDigits: 1 })} MB`

/** "Entrevista María Pérez.MOV" -> "entrevista-maria-perez" */
const aNombre = (texto: string) =>
  texto
    .replace(/\.[^.]+$/, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'video'

export function Compresor() {
  const [apto, setApto] = useState<boolean | null>(null)
  const [fuente, setFuente] = useState<Fuente | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [nombre, setNombre] = useState('')
  const [inicio, setInicio] = useState(0)
  const [fin, setFin] = useState(0)
  /** Centro del recuadro del retrato, de 0 a 1 sobre el ancho y el alto. */
  const [centro, setCentro] = useState({ x: 0.5, y: 0.5 })
  const [elegidos, setElegidos] = useState<Record<string, boolean>>({ retrato: true, '1080': true, '720': true, '480': true })
  const [enCurso, setEnCurso] = useState<string | null>(null)
  const [avance, setAvance] = useState<Record<string, number>>({})
  const [resultados, setResultados] = useState<Resultado[]>([])
  const [encima, setEncima] = useState(false)
  const conversion = useRef<Conversion | null>(null)
  const cancelado = useRef(false)
  const video = useRef<HTMLVideoElement>(null)
  const marco = useRef<HTMLDivElement>(null)

  // ¿Este navegador puede codificar H.264? Sin eso no hay nada que hacer.
  useEffect(() => {
    let vivo = true
    ;(async () => {
      if (typeof VideoEncoder === 'undefined') return vivo && setApto(false)
      const puede = await canEncodeVideo('avc', { width: 1280, height: 720, bitrate: 1_200_000 }).catch(() => false)
      if (!(await canEncodeAudio('aac').catch(() => false))) registerAacEncoder()
      if (vivo) setApto(puede)
    })()
    return () => {
      vivo = false
    }
  }, [])

  // Al cambiar de vídeo o salir, se sueltan los archivos de la memoria.
  useEffect(
    () => () => {
      if (fuente) URL.revokeObjectURL(fuente.url)
    },
    [fuente],
  )
  // Los archivos hechos viven en la memoria hasta salir de la página o
  // empezar otra vez (revocarlos al añadir uno cancelaba las descargas).
  const hechosUrls = useRef<string[]>([])
  const soltarHechos = () => {
    hechosUrls.current.forEach((u) => URL.revokeObjectURL(u))
    hechosUrls.current = []
  }
  useEffect(() => soltarHechos, [])

  const abrir = useCallback(async (archivo: File | undefined) => {
    if (!archivo) return
    setError(null)
    soltarHechos()
    setResultados([])
    setAvance({})
    const input = new Input({ source: new BlobSource(archivo), formats: ALL_FORMATS })
    try {
      const pista = await input.getPrimaryVideoTrack()
      if (!pista) throw new Error('Ese archivo no tiene imagen. Elige un vídeo.')
      if (!(await pista.canDecode()))
        throw new Error(
          'Este navegador no sabe leer ese vídeo. Prueba en Chrome o Edge, o expórtalo como MP4 desde el teléfono o el programa de edición.',
        )
      const sonido = await input.getPrimaryAudioTrack()
      const duracion = await input.computeDuration()
      setFuente({
        archivo,
        url: URL.createObjectURL(archivo),
        ancho: pista.displayWidth,
        alto: pista.displayHeight,
        duracion,
        conSonido: Boolean(sonido && (await sonido.canDecode())),
      })
      setNombre(aNombre(archivo.name))
      setInicio(0)
      setFin(duracion)
      setCentro({ x: 0.5, y: 0.5 })
    } catch (e) {
      setFuente(null)
      setError(e instanceof Error && e.message ? e.message : 'No se pudo abrir ese archivo. ¿Es un vídeo?')
    } finally {
      input.dispose()
    }
  }, [])

  // El recuadro del retrato: un cuadrado tan grande como el lado corto.
  const lado = fuente ? Math.min(fuente.ancho, fuente.alto) : 0
  const recorte = useMemo(() => {
    if (!fuente) return null
    const left = Math.round((fuente.ancho - lado) * centro.x)
    const top = Math.round((fuente.alto - lado) * centro.y)
    return { left, top, width: lado, height: lado }
  }, [fuente, lado, centro])

  const arrastrar = (e: React.PointerEvent<HTMLDivElement>) => {
    const caja = marco.current
    if (!caja || !fuente) return
    const r = caja.getBoundingClientRect()
    const mover = (x: number, y: number) => {
      const ladoPx = (lado / fuente.ancho) * r.width
      const ladoPy = (lado / fuente.alto) * r.height
      const libreX = r.width - ladoPx
      const libreY = r.height - ladoPy
      setCentro({
        x: libreX > 0 ? Math.min(1, Math.max(0, (x - r.left - ladoPx / 2) / libreX)) : 0.5,
        y: libreY > 0 ? Math.min(1, Math.max(0, (y - r.top - ladoPy / 2) / libreY)) : 0.5,
      })
    }
    mover(e.clientX, e.clientY)
    const alMover = (ev: PointerEvent) => mover(ev.clientX, ev.clientY)
    const soltar = () => {
      window.removeEventListener('pointermove', alMover)
      window.removeEventListener('pointerup', soltar)
    }
    window.addEventListener('pointermove', alMover)
    window.addEventListener('pointerup', soltar)
  }

  const verEn = (t: number) => {
    if (video.current && Number.isFinite(t)) video.current.currentTime = t
  }

  const trabajos = TRABAJOS.filter((t) => elegidos[t.clave] && (t.retrato || fuente?.conSonido))

  const comprimir = async () => {
    if (!fuente || !recorte || trabajos.length === 0) return
    cancelado.current = false
    soltarHechos()
    setResultados([])
    setAvance({})
    setError(null)
    const hechos: Resultado[] = []
    for (const t of trabajos) {
      if (cancelado.current) break
      setEnCurso(t.clave)
      const input = new Input({ source: new BlobSource(fuente.archivo), formats: ALL_FORMATS })
      const target = new BufferTarget()
      const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target })
      try {
        // Nunca más grande que el original.
        const alto = Math.min(t.alto, t.retrato ? lado : fuente.alto)
        const ancho = t.retrato ? alto : par((alto * fuente.ancho) / fuente.alto)
        const c = await Conversion.init({
          input,
          output,
          tracks: 'primary',
          trim: { start: inicio, end: fin },
          tags: {},
          showWarnings: false,
          video: {
            ...(t.retrato ? { crop: recorte } : {}),
            width: par(ancho),
            height: par(alto),
            fit: 'cover',
            codec: 'avc',
            bitrate: t.video,
            keyFrameInterval: 2,
            forceTranscode: true,
          },
          audio: t.retrato
            ? { discard: true }
            : (pista) => ({
                codec: 'aac',
                bitrate: t.audio,
                numberOfChannels: Math.min(2, pista.numberOfChannels),
                forceTranscode: true,
              }),
        })
        if (!c.isValid) throw new Error('Este navegador no puede convertir este vídeo. Prueba en Chrome o Edge.')
        conversion.current = c
        c.onProgress = (p) => setAvance((a) => ({ ...a, [t.clave]: p }))
        await c.execute()
        if (cancelado.current || !target.buffer) break
        const blob = new Blob([target.buffer], { type: 'video/mp4' })
        const url = URL.createObjectURL(blob)
        hechosUrls.current.push(url)
        hechos.push({
          clave: t.clave,
          nombre: `${nombre || 'video'}-${t.retrato ? 'retrato' : t.alto}.mp4`,
          url,
          bytes: blob.size,
        })
        setResultados([...hechos])
      } catch (e) {
        if (!cancelado.current) {
          setError(e instanceof Error && e.message ? e.message : 'Algo falló al comprimir. Vuelve a intentarlo.')
        }
        break
      } finally {
        conversion.current = null
        input.dispose()
      }
    }
    setEnCurso(null)
  }

  const cancelar = () => {
    cancelado.current = true
    void conversion.current?.cancel()
  }

  const tramo = Math.max(0, fin - inicio)

  return (
    <div className="compresor">
      <header className="compresor__cabecera">
        <h1>Comprimir vídeos</h1>
        <p>
          Convierte un vídeo de la cámara o del teléfono en los archivos que pide la ficha de cada emprendedor. Se hace en
          esta computadora: el vídeo no se sube a ningún sitio hasta que lo elijas en la ficha.
        </p>
      </header>

      {apto === false && (
        <p className="compresor__aviso" role="alert">
          Este navegador no puede comprimir vídeo. Abre el panel en Chrome o Edge, en una computadora.
        </p>
      )}

      {!fuente && (
        <label
          className={`compresor__soltar${encima ? ' compresor__soltar--encima' : ''}`}
          onDragOver={(e) => {
            e.preventDefault()
            setEncima(true)
          }}
          onDragLeave={() => setEncima(false)}
          onDrop={(e) => {
            e.preventDefault()
            setEncima(false)
            void abrir(e.dataTransfer.files[0])
          }}
        >
          <input type="file" accept="video/*,.mov,.mkv" onChange={(e) => void abrir(e.target.files?.[0])} disabled={apto === false} />
          <strong>Elige un vídeo o arrástralo aquí</strong>
          <span>MP4, MOV o el formato del teléfono. Puede ser grande: una entrevista en 4K sirve.</span>
        </label>
      )}

      {error && (
        <p className="compresor__aviso" role="alert">
          {error}
        </p>
      )}

      {fuente && recorte && (
        <>
          <section className="compresor__paso">
            <h2>1. Encuadra el retrato</h2>
            <p className="compresor__ayuda">
              El retrato del sitio es cuadrado. Arrastra el recuadro hasta la persona, con la cara un poco por encima del
              centro. Los vídeos con sonido llevan el encuadre entero.
            </p>
            <div
              className="compresor__marco"
              ref={marco}
              style={{ aspectRatio: `${fuente.ancho} / ${fuente.alto}` }}
              onPointerDown={arrastrar}
            >
              <video
                ref={video}
                src={fuente.url}
                muted
                playsInline
                preload="auto"
                onLoadedMetadata={(e) => {
                  // Sin esto el navegador no pinta nada hasta que se reproduce.
                  e.currentTarget.currentTime = Math.min(1, fuente.duracion / 2)
                }}
              />
              <div
                className="compresor__recuadro"
                style={{
                  left: `${(recorte.left / fuente.ancho) * 100}%`,
                  top: `${(recorte.top / fuente.alto) * 100}%`,
                  width: `${(lado / fuente.ancho) * 100}%`,
                  height: `${(lado / fuente.alto) * 100}%`,
                }}
                aria-hidden="true"
              />
            </div>
            <p className="compresor__datos">
              {fuente.archivo.name} · {fuente.ancho}×{fuente.alto} · {minutos(fuente.duracion)} · {megas(fuente.archivo.size)}
              {!fuente.conSonido && ' · sin sonido'}
            </p>
          </section>

          <section className="compresor__paso">
            <h2>2. Elige el tramo</h2>
            <p className="compresor__ayuda">
              Solo la parte en que la persona habla a cámara. Todos los archivos salen de este mismo tramo, así duran lo
              mismo.
            </p>
            <div className="compresor__tramo">
              <label>
                <span>Empieza en {minutos(inicio)}</span>
                <input
                  type="range"
                  min={0}
                  max={fuente.duracion}
                  step={0.1}
                  value={inicio}
                  onChange={(e) => {
                    const v = Math.min(Number(e.target.value), fin - 1)
                    setInicio(v)
                    verEn(v)
                  }}
                />
              </label>
              <label>
                <span>Termina en {minutos(fin)}</span>
                <input
                  type="range"
                  min={0}
                  max={fuente.duracion}
                  step={0.1}
                  value={fin}
                  onChange={(e) => {
                    const v = Math.max(Number(e.target.value), inicio + 1)
                    setFin(v)
                    verEn(v)
                  }}
                />
              </label>
            </div>
            <p className="compresor__datos">Dura {minutos(tramo)}.</p>
          </section>

          <section className="compresor__paso">
            <h2>3. Comprime</h2>
            <label className="compresor__nombre">
              <span>Nombre de los archivos</span>
              <input type="text" value={nombre} onChange={(e) => setNombre(aNombre(e.target.value))} placeholder="maria-perez" />
            </label>
            <ul className="compresor__trabajos">
              {TRABAJOS.map((t) => {
                const sinSonido = !t.retrato && !fuente.conSonido
                const hecho = resultados.find((r) => r.clave === t.clave)
                return (
                  <li key={t.clave}>
                    <label>
                      <input
                        type="checkbox"
                        checked={Boolean(elegidos[t.clave]) && !sinSonido}
                        disabled={Boolean(enCurso) || sinSonido}
                        onChange={(e) => setElegidos((x) => ({ ...x, [t.clave]: e.target.checked }))}
                      />
                      <span>
                        <strong>{t.titulo}</strong> — {nombre || 'video'}-{t.retrato ? 'retrato' : t.alto}.mp4
                        <small>Va en "{t.donde}"</small>
                      </span>
                    </label>
                    {(enCurso === t.clave || hecho) && (
                      <progress max={1} value={hecho ? 1 : (avance[t.clave] ?? 0)} aria-label={`Avance de ${t.titulo}`} />
                    )}
                    {hecho && (
                      <a
                        className="btn btn--style-secondary btn--size-small btn--withoutPopup btn--no-margin"
                        href={hecho.url}
                        download={hecho.nombre}
                      >
                        <span className="btn__content">
                          <span className="btn__label">Descargar ({megas(hecho.bytes)})</span>
                        </span>
                      </a>
                    )}
                  </li>
                )
              })}
            </ul>

            <div className="compresor__acciones">
              {enCurso ? (
                <Button buttonStyle="secondary" margin={false} onClick={cancelar}>
                  Cancelar
                </Button>
              ) : (
                <Button
                  buttonStyle="primary"
                  margin={false}
                  onClick={() => void comprimir()}
                  disabled={!apto || trabajos.length === 0 || tramo < 1}
                >
                  Comprimir
                </Button>
              )}
              <Button
                buttonStyle="secondary"
                margin={false}
                disabled={Boolean(enCurso)}
                onClick={() => {
                  soltarHechos()
                  setFuente(null)
                  setResultados([])
                  setError(null)
                }}
              >
                Elegir otro vídeo
              </Button>
            </div>
            {enCurso && (
              <p className="compresor__ayuda" role="status">
                Comprimiendo… No cierres esta pestaña. Un vídeo de un minuto tarda uno o dos.
              </p>
            )}
            {resultados.length > 0 && !enCurso && (
              <p className="compresor__ayuda" role="status">
                Listo. Descarga cada archivo y súbelo en la ficha: el retrato en "Vídeo de presentación" y los de sonido,
                los tres juntos, en "Vídeo con sonido".
              </p>
            )}
          </section>
        </>
      )}
    </div>
  )
}
