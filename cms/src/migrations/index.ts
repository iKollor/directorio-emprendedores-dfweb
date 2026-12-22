import * as migration_20261119_192939_inicial from './20261119_192939_inicial';
import * as migration_20261123_212116_logos from './20261123_212116_logos';
import * as migration_20261123_213957_videos from './20261123_213957_videos';
import * as migration_20261123_221230_textos_sin_genero from './20261123_221230_textos_sin_genero';
import * as migration_20261124_024446_sin_franja_videos from './20261124_024446_sin_franja_videos';
import * as migration_20261124_055331_videos_con_sonido from './20261124_055331_videos_con_sonido';
import * as migration_20261124_183244_pantalla_completa from './20261124_183244_pantalla_completa';
import * as migration_20261125_051117_mensaje_whatsapp from './20261125_051117_mensaje_whatsapp';
import * as migration_20261125_054543_lema_escuela from './20261125_054543_lema_escuela';
import * as migration_20261125_164052_buscador from './20261125_164052_buscador';
import * as migration_20261125_172048_reproductor_reiniciar from './20261125_172048_reproductor_reiniciar';
import * as migration_20261130_223223_galeria_leyendas from './20261130_223223_galeria_leyendas';
import * as migration_20261201_013000_galeria_ejemplos from './20261201_013000_galeria_ejemplos';
import * as migration_20261214_220000_textos_de_partida from './20261214_220000_textos_de_partida';
import * as migration_20261215_153229_contacto_comunidades_colores from './20261215_153229_contacto_comunidades_colores';
import * as migration_20261222_193744_seo from './20261222_193744_seo';

export const migrations = [
  {
    up: migration_20261119_192939_inicial.up,
    down: migration_20261119_192939_inicial.down,
    name: '20261119_192939_inicial',
  },
  {
    up: migration_20261123_212116_logos.up,
    down: migration_20261123_212116_logos.down,
    name: '20261123_212116_logos',
  },
  {
    up: migration_20261123_213957_videos.up,
    down: migration_20261123_213957_videos.down,
    name: '20261123_213957_videos',
  },
  {
    up: migration_20261123_221230_textos_sin_genero.up,
    down: migration_20261123_221230_textos_sin_genero.down,
    name: '20261123_221230_textos_sin_genero',
  },
  {
    up: migration_20261124_024446_sin_franja_videos.up,
    down: migration_20261124_024446_sin_franja_videos.down,
    name: '20261124_024446_sin_franja_videos',
  },
  {
    up: migration_20261124_055331_videos_con_sonido.up,
    down: migration_20261124_055331_videos_con_sonido.down,
    name: '20261124_055331_videos_con_sonido',
  },
  {
    up: migration_20261124_183244_pantalla_completa.up,
    down: migration_20261124_183244_pantalla_completa.down,
    name: '20261124_183244_pantalla_completa',
  },
  {
    up: migration_20261125_051117_mensaje_whatsapp.up,
    down: migration_20261125_051117_mensaje_whatsapp.down,
    name: '20261125_051117_mensaje_whatsapp',
  },
  {
    up: migration_20261125_054543_lema_escuela.up,
    down: migration_20261125_054543_lema_escuela.down,
    name: '20261125_054543_lema_escuela',
  },
  {
    up: migration_20261125_164052_buscador.up,
    down: migration_20261125_164052_buscador.down,
    name: '20261125_164052_buscador',
  },
  {
    up: migration_20261125_172048_reproductor_reiniciar.up,
    down: migration_20261125_172048_reproductor_reiniciar.down,
    name: '20261125_172048_reproductor_reiniciar',
  },
  {
    up: migration_20261130_223223_galeria_leyendas.up,
    down: migration_20261130_223223_galeria_leyendas.down,
    name: '20261130_223223_galeria_leyendas',
  },
  {
    up: migration_20261201_013000_galeria_ejemplos.up,
    down: migration_20261201_013000_galeria_ejemplos.down,
    name: '20261201_013000_galeria_ejemplos',
  },
  {
    up: migration_20261214_220000_textos_de_partida.up,
    down: migration_20261214_220000_textos_de_partida.down,
    name: '20261214_220000_textos_de_partida',
  },
  {
    up: migration_20261215_153229_contacto_comunidades_colores.up,
    down: migration_20261215_153229_contacto_comunidades_colores.down,
    name: '20261215_153229_contacto_comunidades_colores',
  },
  {
    up: migration_20261222_193744_seo.up,
    down: migration_20261222_193744_seo.down,
    name: '20261222_193744_seo'
  },
];
