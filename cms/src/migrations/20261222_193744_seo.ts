import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`seo_organizacion_redes\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`enlace\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`seo\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`seo_organizacion_redes_order_idx\` ON \`seo_organizacion_redes\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`seo_organizacion_redes_parent_id_idx\` ON \`seo_organizacion_redes\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`seo\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`general_nombre_sitio\` text,
  	\`general_plantilla_titulo\` text,
  	\`general_descripcion\` text,
  	\`general_imagen_id\` integer,
  	\`general_indexar\` integer DEFAULT true,
  	\`portada_titulo\` text,
  	\`portada_descripcion\` text,
  	\`portada_imagen_id\` integer,
  	\`fichas_plantilla_titulo\` text,
  	\`fichas_plantilla_descripcion\` text,
  	\`organizacion_nombre\` text,
  	\`organizacion_web\` text,
  	\`organizacion_logo_id\` integer,
  	\`verificacion_google\` text,
  	\`verificacion_bing\` text,
  	\`updated_at\` text,
  	\`created_at\` text,
  	FOREIGN KEY (\`general_imagen_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`portada_imagen_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`organizacion_logo_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`seo_general_general_imagen_idx\` ON \`seo\` (\`general_imagen_id\`);`)
  await db.run(sql`CREATE INDEX \`seo_portada_portada_imagen_idx\` ON \`seo\` (\`portada_imagen_id\`);`)
  await db.run(sql`CREATE INDEX \`seo_organizacion_organizacion_logo_idx\` ON \`seo\` (\`organizacion_logo_id\`);`)
  await db.run(sql`ALTER TABLE \`emprendedores\` ADD \`seo_titulo\` text;`)
  await db.run(sql`ALTER TABLE \`emprendedores\` ADD \`seo_descripcion\` text;`)
  await db.run(sql`ALTER TABLE \`emprendedores\` ADD \`seo_imagen_id\` integer REFERENCES medios(id);`)
  await db.run(sql`ALTER TABLE \`emprendedores\` ADD \`seo_ocultar\` integer DEFAULT false;`)
  await db.run(sql`CREATE INDEX \`emprendedores_seo_imagen_idx\` ON \`emprendedores\` (\`seo_imagen_id\`);`)
  await db.run(sql`ALTER TABLE \`_emprendedores_v\` ADD \`version_seo_titulo\` text;`)
  await db.run(sql`ALTER TABLE \`_emprendedores_v\` ADD \`version_seo_descripcion\` text;`)
  await db.run(sql`ALTER TABLE \`_emprendedores_v\` ADD \`version_seo_imagen_id\` integer REFERENCES medios(id);`)
  await db.run(sql`ALTER TABLE \`_emprendedores_v\` ADD \`version_seo_ocultar\` integer DEFAULT false;`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_seo_imagen_idx\` ON \`_emprendedores_v\` (\`version_seo_imagen_id\`);`)
  await db.run(sql`ALTER TABLE \`sitio\` ADD \`no_encontrada_titular\` text;`)
  await db.run(sql`ALTER TABLE \`sitio\` ADD \`no_encontrada_texto\` text;`)
  await db.run(sql`ALTER TABLE \`sitio\` ADD \`no_encontrada_boton\` text;`)
  await db.run(sql`ALTER TABLE \`_sitio_v\` ADD \`version_no_encontrada_titular\` text;`)
  await db.run(sql`ALTER TABLE \`_sitio_v\` ADD \`version_no_encontrada_texto\` text;`)
  await db.run(sql`ALTER TABLE \`_sitio_v\` ADD \`version_no_encontrada_boton\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`seo_organizacion_redes\`;`)
  await db.run(sql`DROP TABLE \`seo\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_emprendedores\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_order\` text,
  	\`nombre\` text,
  	\`nombre_publico\` text,
  	\`ficha_pendiente\` integer DEFAULT false,
  	\`categoria_id\` integer,
  	\`oficio\` text,
  	\`descripcion\` text,
  	\`telefono\` text,
  	\`contacto_whatsapp\` integer DEFAULT true,
  	\`contacto_llamadas\` integer DEFAULT true,
  	\`mensaje_whatsapp\` text,
  	\`correo\` text,
  	\`foto_id\` integer,
  	\`video_id\` integer,
  	\`comunidad_id\` integer,
  	\`slug\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`_status\` text DEFAULT 'draft',
  	FOREIGN KEY (\`categoria_id\`) REFERENCES \`categorias\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`foto_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`video_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`comunidad_id\`) REFERENCES \`comunidades\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`INSERT INTO \`__new_emprendedores\`("id", "_order", "nombre", "nombre_publico", "ficha_pendiente", "categoria_id", "oficio", "descripcion", "telefono", "contacto_whatsapp", "contacto_llamadas", "mensaje_whatsapp", "correo", "foto_id", "video_id", "comunidad_id", "slug", "updated_at", "created_at", "_status") SELECT "id", "_order", "nombre", "nombre_publico", "ficha_pendiente", "categoria_id", "oficio", "descripcion", "telefono", "contacto_whatsapp", "contacto_llamadas", "mensaje_whatsapp", "correo", "foto_id", "video_id", "comunidad_id", "slug", "updated_at", "created_at", "_status" FROM \`emprendedores\`;`)
  await db.run(sql`DROP TABLE \`emprendedores\`;`)
  await db.run(sql`ALTER TABLE \`__new_emprendedores\` RENAME TO \`emprendedores\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`emprendedores__order_idx\` ON \`emprendedores\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_categoria_idx\` ON \`emprendedores\` (\`categoria_id\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_foto_idx\` ON \`emprendedores\` (\`foto_id\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_video_idx\` ON \`emprendedores\` (\`video_id\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_comunidad_idx\` ON \`emprendedores\` (\`comunidad_id\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`emprendedores_slug_idx\` ON \`emprendedores\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_updated_at_idx\` ON \`emprendedores\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_created_at_idx\` ON \`emprendedores\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores__status_idx\` ON \`emprendedores\` (\`_status\`);`)
  await db.run(sql`CREATE TABLE \`__new__emprendedores_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`parent_id\` integer,
  	\`version__order\` text,
  	\`version_nombre\` text,
  	\`version_nombre_publico\` text,
  	\`version_ficha_pendiente\` integer DEFAULT false,
  	\`version_categoria_id\` integer,
  	\`version_oficio\` text,
  	\`version_descripcion\` text,
  	\`version_telefono\` text,
  	\`version_contacto_whatsapp\` integer DEFAULT true,
  	\`version_contacto_llamadas\` integer DEFAULT true,
  	\`version_mensaje_whatsapp\` text,
  	\`version_correo\` text,
  	\`version_foto_id\` integer,
  	\`version_video_id\` integer,
  	\`version_comunidad_id\` integer,
  	\`version_slug\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version__status\` text DEFAULT 'draft',
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`latest\` integer,
  	\`autosave\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`emprendedores\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_categoria_id\`) REFERENCES \`categorias\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_foto_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_video_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_comunidad_id\`) REFERENCES \`comunidades\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`INSERT INTO \`__new__emprendedores_v\`("id", "parent_id", "version__order", "version_nombre", "version_nombre_publico", "version_ficha_pendiente", "version_categoria_id", "version_oficio", "version_descripcion", "version_telefono", "version_contacto_whatsapp", "version_contacto_llamadas", "version_mensaje_whatsapp", "version_correo", "version_foto_id", "version_video_id", "version_comunidad_id", "version_slug", "version_updated_at", "version_created_at", "version__status", "created_at", "updated_at", "latest", "autosave") SELECT "id", "parent_id", "version__order", "version_nombre", "version_nombre_publico", "version_ficha_pendiente", "version_categoria_id", "version_oficio", "version_descripcion", "version_telefono", "version_contacto_whatsapp", "version_contacto_llamadas", "version_mensaje_whatsapp", "version_correo", "version_foto_id", "version_video_id", "version_comunidad_id", "version_slug", "version_updated_at", "version_created_at", "version__status", "created_at", "updated_at", "latest", "autosave" FROM \`_emprendedores_v\`;`)
  await db.run(sql`DROP TABLE \`_emprendedores_v\`;`)
  await db.run(sql`ALTER TABLE \`__new__emprendedores_v\` RENAME TO \`_emprendedores_v\`;`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_parent_idx\` ON \`_emprendedores_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version__order_idx\` ON \`_emprendedores_v\` (\`version__order\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_categoria_idx\` ON \`_emprendedores_v\` (\`version_categoria_id\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_foto_idx\` ON \`_emprendedores_v\` (\`version_foto_id\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_video_idx\` ON \`_emprendedores_v\` (\`version_video_id\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_comunidad_idx\` ON \`_emprendedores_v\` (\`version_comunidad_id\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_slug_idx\` ON \`_emprendedores_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_updated_at_idx\` ON \`_emprendedores_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_created_at_idx\` ON \`_emprendedores_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version__status_idx\` ON \`_emprendedores_v\` (\`version__status\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_created_at_idx\` ON \`_emprendedores_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_updated_at_idx\` ON \`_emprendedores_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_latest_idx\` ON \`_emprendedores_v\` (\`latest\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_autosave_idx\` ON \`_emprendedores_v\` (\`autosave\`);`)
  await db.run(sql`ALTER TABLE \`sitio\` DROP COLUMN \`no_encontrada_titular\`;`)
  await db.run(sql`ALTER TABLE \`sitio\` DROP COLUMN \`no_encontrada_texto\`;`)
  await db.run(sql`ALTER TABLE \`sitio\` DROP COLUMN \`no_encontrada_boton\`;`)
  await db.run(sql`ALTER TABLE \`_sitio_v\` DROP COLUMN \`version_no_encontrada_titular\`;`)
  await db.run(sql`ALTER TABLE \`_sitio_v\` DROP COLUMN \`version_no_encontrada_texto\`;`)
  await db.run(sql`ALTER TABLE \`_sitio_v\` DROP COLUMN \`version_no_encontrada_boton\`;`)
}
