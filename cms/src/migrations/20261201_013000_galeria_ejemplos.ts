import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'
import fs from 'fs'
import path from 'path'

import { raizSemilla, subirGaleria } from '../semilla'

/**
 * LAS FOTOS DE SU TRABAJO DE PARTIDA. En un panel que ya estaba en marcha,
 * sube las fotos de `src/assets/productos/<slug>/` (con las leyendas de su
 * `leyendas.json`) a la ficha de cada persona que todavía no tenga ninguna,
 * en lo publicado y en las versiones guardadas. Si ya le subieron alguna, se
 * respeta. Con la base recién creada no hace nada: las carga la semilla.
 *
 * Bajando no se toca nada: las fotos ya son contenido del panel, y se
 * cambian o se quitan desde la ficha.
 */
const idNuevo = sql`lower(hex(randomblob(12)))`

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  try {
    await subirGalerias({ db, payload, req })
  } catch (error) {
    // Sin ellas el panel funciona igual y se pueden subir a mano desde cada
    // ficha: que una foto que falte no impida arrancar.
    payload.logger.error({ err: error }, 'No se pudieron cargar las fotos de su trabajo; súbelas desde cada ficha.')
  }
}

async function subirGalerias({ db, payload, req }: MigrateUpArgs) {
  const raiz = raizSemilla()
  const carpeta = path.join(raiz, 'assets', 'productos')
  if (!fs.existsSync(carpeta)) return

  const cargados: string[] = []
  for (const slug of fs.readdirSync(carpeta).sort()) {
    if (!fs.statSync(path.join(carpeta, slug)).isDirectory()) continue
    const { rows } = await db.run(
      sql`SELECT id FROM emprendedores WHERE slug = ${slug} AND (ficha_pendiente IS NULL OR ficha_pendiente = 0)
          AND NOT EXISTS (SELECT 1 FROM emprendedores_galeria g WHERE g._parent_id = emprendedores.id)`,
    )
    const id = rows[0]?.id as number | undefined
    if (!id) continue

    const fotos = await subirGaleria(payload, raiz, slug, req)
    if (fotos.length === 0) continue

    // En lo publicado y en las versiones guardadas que no tengan fotos: así
    // un borrador a medias no se queda sin ellas al publicarlo.
    const versiones = await db.run(
      sql`SELECT id FROM _emprendedores_v v WHERE v.parent_id = ${id}
          AND NOT EXISTS (SELECT 1 FROM _emprendedores_v_version_galeria g WHERE g._parent_id = v.id)`,
    )
    for (const [i, f] of fotos.entries()) {
      const titulo = f.titulo ?? null
      const texto = f.texto ?? null
      await db.run(
        sql`INSERT INTO emprendedores_galeria (_order, _parent_id, id, foto_id, titulo, texto)
            VALUES (${i + 1}, ${id}, ${idNuevo}, ${f.foto}, ${titulo}, ${texto})`,
      )
      for (const version of versiones.rows) {
        await db.run(
          sql`INSERT INTO _emprendedores_v_version_galeria (_order, _parent_id, foto_id, titulo, texto, _uuid)
              VALUES (${i + 1}, ${version.id as number}, ${f.foto}, ${titulo}, ${texto}, ${idNuevo})`,
        )
      }
    }
    cargados.push(slug)
  }

  if (cargados.length > 0) payload.logger.info(`Fotos de su trabajo cargadas: ${cargados.join(', ')}.`)
}

export async function down(_: MigrateDownArgs): Promise<void> {}
