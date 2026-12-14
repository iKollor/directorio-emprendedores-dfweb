import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'
import fs from 'fs'
import path from 'path'

import { raizSemilla } from '../semilla'

/**
 * LO QUE SE VE EN LA WEB, ESCRITO EN EL PANEL. Un campo de "Textos y logos"
 * vacío no deja un hueco en la web: sale el texto de partida
 * (`src/data/sitio.json`). Pero en el panel se veía vacío, y quien lo abría
 * no sabía qué estaba saliendo. Los campos añadidos después de la primera
 * carga (el buscador del listado, los mandos del reproductor…) estaban así.
 *
 * Esta migración escribe en cada campo de texto que siga vacío su texto de
 * partida, en lo publicado y en las versiones guardadas: el panel muestra
 * tal cual lo que muestra la web. Lo que el cliente ya hubiera escrito no se
 * toca. Bajando no se borra nada: ya son textos del panel.
 */
const enColumna = (nombre: string) => nombre.replace(/[A-Z]/g, (letra) => `_${letra.toLowerCase()}`)

export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  try {
    const json = path.join(raizSemilla(), 'data', 'sitio.json')
    if (!fs.existsSync(json)) return
    const base = JSON.parse(fs.readFileSync(json, 'utf8')) as Record<string, unknown>

    const columnas = async (tabla: string) =>
      new Set(((await db.run(sql.raw(`PRAGMA table_info(\`${tabla}\`)`))).rows as unknown as { name: string }[]).map((c) => c.name))
    const deSitio = await columnas('sitio')
    const deVersiones = await columnas('_sitio_v')

    const escritos: string[] = []
    for (const [grupo, campos] of Object.entries(base)) {
      if (!campos || typeof campos !== 'object' || Array.isArray(campos)) continue
      for (const [campo, valor] of Object.entries(campos as Record<string, unknown>)) {
        if (typeof valor !== 'string' || !valor.trim()) continue
        const columna = `${enColumna(grupo)}_${enColumna(campo)}`
        if (deSitio.has(columna)) {
          const { rowsAffected } = await db.run(
            sql`UPDATE \`sitio\` SET ${sql.identifier(columna)} = ${valor}
                WHERE ${sql.identifier(columna)} IS NULL OR trim(${sql.identifier(columna)}) = ''`,
          )
          if (rowsAffected) escritos.push(`${grupo}.${campo}`)
        }
        const enVersion = `version_${columna}`
        if (deVersiones.has(enVersion)) {
          await db.run(
            sql`UPDATE \`_sitio_v\` SET ${sql.identifier(enVersion)} = ${valor}
                WHERE ${sql.identifier(enVersion)} IS NULL OR trim(${sql.identifier(enVersion)}) = ''`,
          )
        }
      }
    }
    if (escritos.length > 0) payload.logger.info(`Textos de partida escritos en el panel: ${escritos.join(', ')}.`)
  } catch (error) {
    // Sin ellos la web se ve igual (usa los de partida): que no impida arrancar.
    payload.logger.error({ err: error }, 'No se pudieron escribir los textos de partida en el panel.')
  }
}

export async function down(_: MigrateDownArgs): Promise<void> {}
