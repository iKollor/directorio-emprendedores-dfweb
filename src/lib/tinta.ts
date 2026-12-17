/**
 * EL MATERIAL DE LOS RETRATOS — vidrio líquido, en WebGL.
 *
 * Cada retrato es una gota. El blob ya era la forma de la marca; aquí gana
 * volumen. No hay barridos, cortinas ni disolvencias: todo lo que ocurre es
 * óptica, lo que haría una lente de verdad.
 *
 *   1. REFRACCIÓN. Cerca del borde la gota se curva y desvía la imagen hacia
 *      dentro, como el canto de una lupa. En el centro, la foto queda intacta.
 *   2. DISPERSIÓN. En ese mismo borde, rojo, verde y azul se desvían un poco
 *      distinto y aparece un filo de color.
 *   3. LUZ. Un brillo arriba a la izquierda, un rebote suave enfrente y una
 *      sombra interior fina: es lo que hace que se lea como volumen.
 *   4. ENFOQUE. Fuera de foco, la gota es vidrio esmerilado en la tinta azul
 *      de la escuela. Cuando recibe atención, enfoca: se aclara y toma color.
 *   5. RELEVO. Para pasar de una persona a otra, la primera se desenfoca y se
 *      acerca, y la segunda llega desde el desenfoque: un cambio de foco.
 *   6. INERCIA. Al hacer scroll, la imagen se retrasa un poco dentro de la
 *      gota, como un líquido. Responde al scroll, no al puntero.
 *   7. SISTEMA. En el hero, alrededor de la gota grande giran otras más
 *      pequeñas (las lunas), cada una con su profundidad. La que pasa por
 *      detrás es pequeña, está fuera de foco (también su borde), se va al
 *      azul del fondo y queda tapada por la gota grande, que le da sombra.
 *      La que pasa por delante es grande, está enfocada y proyecta su sombra
 *      sobre el retrato. No se tocan: son gotas sueltas, cada una con su
 *      canto y su brillo. Solo la luna elegida se funde con la gota grande:
 *      entonces las dos son UNA superficie de líquido (se estiran una hacia
 *      la otra, se forma un cuello y dentro se mezclan las dos imágenes), y
 *      al separarse el cuello se estrangula y se rompe. Es un modo de este
 *      mismo material, no otro shader.
 *
 * El recorte lo sigue haciendo el `clip-path` del SVG. El shader recibe esa
 * misma silueta como radios (lib/blob.ts) solo para saber dónde está el borde.
 *
 * RENDIMIENTO
 *
 * - UN SOLO CONTEXTO WebGL para todos los retratos. Los navegadores permiten
 *   pocos a la vez (en móvil, unos 8) y aquí hay hasta 16 blobs. Se pinta en
 *   un lienzo oculto y se copia a un <canvas> 2D por retrato. Los lienzos 2D
 *   viven dentro de la página y hacen scroll con ella: un único lienzo fijo a
 *   pantalla completa se desfasa del contenido en el scroll táctil.
 * - SOLO LO VISIBLE. Un IntersectionObserver descarta lo que está fuera.
 * - EN REPOSO, A MEDIA CADENCIA. La silueta respira despacio: basta pintar un
 *   fotograma de cada dos. Durante un enfoque o un relevo, todos.
 * - CON FRENO. Si el dispositivo no llega a tiempo, primero baja la
 *   resolución de los lienzos y después deja de pintar en reposo.
 * - El desenfoque sale de los mipmaps de la textura más un anillo de ocho
 *   lecturas, no de un núcleo de muchas muestras. Por eso TODA imagen que
 *   se desenfoque necesita mipmaps, también el vídeo: mientras está
 *   desenfocado, cada fotograma se copia en la tarjeta gráfica a una textura
 *   cuadrada que sí los admite (`conNiveles`). Sin ellos, el anillo leía el
 *   vídeo nítido ocho veces y salía una trama moteada en vez de un esmerilado.
 *
 * SI ALGO FALLA (sin WebGL, contexto perdido, movimiento reducido) no se monta
 * nada y quedan las fotos normales: el sitio funciona igual sin esto.
 */

import { gsap } from "gsap";
import { AGITADOS, CONTORNOS, MUESTRAS_CONTORNO } from "./blob";

type Imagen = HTMLImageElement | HTMLCanvasElement;
type Fuente = Imagen | HTMLVideoElement;

/**
 * VÍDEOS QUE YA HAN ENSEÑADO UN FOTOGRAMA. En el iPhone, `play()` responde y
 * el vídeo dice tener datos antes de haber pintado nada: copiado a la
 * textura en ese momento sale negro, y el retrato se veía como una gota azul
 * vacía. Un vídeo solo se usa cuando consta que ya pintó un fotograma; hasta
 * entonces va su foto.
 */
const conFotograma = new WeakSet<HTMLVideoElement>();

function vigilarFotograma(video: HTMLVideoElement, alLlegar: () => void, signal: AbortSignal): void {
  if (conFotograma.has(video)) return;
  const llega = () => {
    if (conFotograma.has(video)) return;
    conFotograma.add(video);
    alLlegar();
  };
  const conCallback = video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
  if (typeof conCallback.requestVideoFrameCallback === "function") conCallback.requestVideoFrameCallback(llega);
  // Por si no hay requestVideoFrameCallback: que el tiempo haya avanzado.
  const avanza = () => {
    if (video.currentTime > 0 && !video.paused) llega();
  };
  video.addEventListener("timeupdate", avanza, { signal });
}

export type OpcionesTinta = {
  /** Una imagen por persona. En los retratos sueltos, una sola. */
  fuentes: Imagen[];
  /** 0 = vidrio esmerilado en tinta, 1 = enfocado y a color. Estado inicial. */
  foco?: number;
  /**
   * Modo sistema (el hero): el lienzo es más grande que la gota, para que
   * quepan las lunas, y se pinta con transparencia en vez de recortarse con
   * el `clip-path`. `blob` es el elemento de la silueta de la gota grande y
   * `extension`, cuántas veces su lado mide el lienzo.
   */
  sistema?: { blob: Element; extension: number };
};

/** Una luna del sistema, en fracciones del lado de la gota grande. */
export type Luna = {
  /** Centro, medido desde el centro de la gota grande. */
  x: number;
  y: number;
  /** Radio. Con 0 la luna no se pinta. */
  radio: number;
  /** 0 = esmerilada en tinta, 1 = enfocada y a color. */
  foco: number;
  /** Profundidad: -1 al fondo, detrás de la gota grande; 1 delante del todo. */
  hondo: number;
  /** 0 = gota suelta; 1 = fundida con la gota grande en una sola superficie. */
  union: number;
  /** Cuánto se ve su retrato mientras está fundida (1 = entero, 0 = disuelto). */
  presencia: number;
  /**
   * Desenfoque sin tinta (0 a 1). Al fundirse, la luna se desenfoca como la
   * gota grande a mitad de su cambio de foco: borrosa, pero a color.
   */
  bruma: number;
};

/** Cuántas lunas admite un sistema (las que caben en su atlas de retratos). */
export const TOPE_LUNAS = 8;

export type Tinta = {
  /** Enfoca la gota (o la deja fuera de foco). `segundos` es lo que tarda. */
  enfocar(activo: boolean, segundos?: number): gsap.core.Tween;
  /** Solo en modo sistema: dónde está cada luna en este fotograma. */
  lunas(estado: readonly Luna[]): void;
  /** Solo en modo sistema: el retrato de una luna (su foto o un fotograma). */
  retratoLuna(indice: number, fuente: Imagen): void;
  /**
   * Cambia la imagen fija de una persona. El hero pone ahí el primer
   * fotograma de su vídeo: así el relevo llega a la misma imagen por la que
   * el vídeo empieza, y no hay salto de la foto al vídeo cuando este carga.
   */
  usarFoto(indice: number, imagen: Imagen): void;
  /** Releva a la persona en pantalla por otra, con un cambio de foco. */
  relevar(indice: number): gsap.core.Tween;
  /** Cambia de persona sin animación. */
  fijar(indice: number): void;
  /** Acercamiento de una de las fuentes (1 = sin acercar). */
  acercar(indice: number, valor: number): void;
  /** Usa un vídeo como imagen de esa persona, o vuelve a su foto con null. */
  usarVideo(indice: number, video: HTMLVideoElement | null): void;
  readonly lienzo: HTMLCanvasElement;
  destruir(): void;
};

const VERTICES = /* glsl */ `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  // Y hacia abajo, como el DOM: (0,0) es la esquina superior izquierda.
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAGMENTOS = /* glsl */ `
precision highp float;
varying vec2 vUv;

uniform sampler2D uA;
uniform sampler2D uB;
uniform sampler2D uRadios;
uniform vec2 uEscalaA;
uniform vec2 uEscalaB;
uniform float uZoomA;
uniform float uZoomB;
uniform float uRelevo;
uniform float uFoco;
uniform float uInercia;
uniform float uConContorno;
// SISTEMA (el hero): las lunas que se funden con la gota grande.
uniform sampler2D uAtlas;
uniform float uSistema;
uniform float uExtension;
uniform float uPixel;
uniform float uTiempo;
uniform float uCuenta;
uniform vec4 uLunas[${TOPE_LUNAS}];
// De cada luna: profundidad (-1 detrás … 1 delante), unión, presencia y bruma.
uniform vec4 uLunas2[${TOPE_LUNAS}];
uniform vec3 uSombra;
uniform vec3 uMedio;
uniform vec3 uLuz;

const float PI = 3.14159265;
const float MUESTRAS = ${MUESTRAS_CONTORNO}.0;
// Ancho de la zona curva del borde, en fracción del lado. Estrecho a
// propósito: el volumen se lee en el filo y la cara queda fuera de él.
const float CANTO = 0.115;
// Alcance de la unión suave entre gotas, en fracción del lado: a esta
// distancia empiezan a estirarse una hacia la otra y a formar el cuello.
const float UNION = 0.085;

float leerRadio(float indice) {
  vec4 t = texture2D(uRadios, vec2((indice + 0.5) / MUESTRAS, 0.5));
  // Dos bytes por radio: uno solo daría escalones visibles en el brillo.
  return (t.r * 65280.0 + t.g * 255.0) / 65535.0 * 0.75;
}

// Radio de la silueta en una dirección, interpolado entre dos muestras.
float radioEn(float angulo) {
  float x = (angulo + PI) / (2.0 * PI) * MUESTRAS - 0.5;
  float i = floor(x);
  return mix(leerRadio(i), leerRadio(i + 1.0), x - i);
}

vec3 leer(sampler2D t, vec2 uv, vec2 escala, float zoom, float nivel) {
  return texture2D(t, (uv - 0.5) * escala / zoom + 0.5, nivel).rgb;
}

// Una lectura a través de la gota: cada canal se desvía un poco distinto.
vec3 lente(sampler2D t, vec2 uv, vec2 escala, float zoom, vec2 desvio, float dispersion, float desenfoque) {
  vec2 rojo = desvio * (1.0 - dispersion);
  vec2 azul = desvio * (1.0 + dispersion);
  if (desenfoque < 0.015) {
    return vec3(
      leer(t, uv + rojo, escala, zoom, 0.0).r,
      leer(t, uv + desvio, escala, zoom, 0.0).g,
      leer(t, uv + azul, escala, zoom, 0.0).b
    );
  }
  // Desenfoque: un nivel más pequeño de la textura, leído en un anillo de
  // ocho puntos alrededor del centro. Antes eran el nivel 5,2 (la foto a
  // 32 px de lado) y cuatro lecturas muy juntas: en los retratos grandes cada
  // píxel de ese nivel ocupaba unos 25 de pantalla y se veían los bloques.
  // Ahora el nivel llega a 4,4 (unos 48 px) y el anillo, a 1,25 píxeles de
  // ese nivel, reparte el resto del desenfoque: igual de esmerilado, sin
  // bloques.
  // La dispersión de color solo se lee en el centro: desenfocada no se ve.
  // Son dos anillos, con más peso cuanto más cerca del centro: con uno solo
  // (un aro, sin relleno) la tinta, que sube el contraste, dejaba ver los
  // píxeles del nivel pequeño como manchas rectangulares.
  float nivel = desenfoque * 4.4;
  float r = desenfoque * 0.032;
  vec3 c = 2.4 * vec3(
    leer(t, uv + rojo, escala, zoom, nivel).r,
    leer(t, uv + desvio, escala, zoom, nivel).g,
    leer(t, uv + azul, escala, zoom, nivel).b
  );
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398 + 0.392699;
    c += 0.5 * leer(t, uv + desvio + vec2(cos(a), sin(a)) * r, escala, zoom, nivel);
  }
  for (int i = 0; i < 4; i++) {
    float a = float(i) * 1.570796;
    c += 0.9 * leer(t, uv + desvio + vec2(cos(a), sin(a)) * r * 0.5, escala, zoom, nivel);
  }
  return c * 0.1;
}

// TINTA: fuera de foco, la gota toma los tres tonos de la marca.
vec3 entintar(vec3 color, float velo) {
  if (velo <= 0.001) return color;
  float luz = dot(color, vec3(0.299, 0.587, 0.114));
  luz = smoothstep(0.02, 0.98, luz);
  vec3 tinta = mix(uSombra, uMedio, smoothstep(0.0, 0.55, luz));
  tinta = mix(tinta, uLuz, smoothstep(0.42, 1.0, luz));
  return mix(color, tinta, smoothstep(0.0, 1.0, velo));
}

// El retrato de una luna: su casilla del atlas (cuatro por fila).
vec3 leerLuna(float indice, vec2 uv, float nivel) {
  vec2 casilla = vec2(mod(indice, 4.0), floor(indice / 4.0));
  // Sin llegar al borde de la casilla: al desenfocar asomaría la vecina.
  return texture2D(uAtlas, (casilla + clamp(uv, 0.06 + 0.02 * nivel, 0.94 - 0.02 * nivel)) / vec2(4.0, 2.0), nivel).rgb;
}

// La misma lente, para una luna. El desenfoque sale sobre todo del nivel
// pequeño de la textura; el anillo de lecturas solo lo redondea. Con el
// anillo ancho y el nivel bajo (como estuvo) se veían las ocho copias de la
// imagen, como una trama de puntos.
vec3 lenteLuna(float indice, vec2 uv, vec2 desvio, float dispersion, float desenfoque) {
  vec2 rojo = desvio * (1.0 - dispersion);
  vec2 azul = desvio * (1.0 + dispersion);
  float nivel = desenfoque * 3.6;
  vec3 c = vec3(
    leerLuna(indice, uv + rojo, nivel).r,
    leerLuna(indice, uv + desvio, nivel).g,
    leerLuna(indice, uv + azul, nivel).b
  );
  if (desenfoque < 0.04) return c;
  float r = desenfoque * 0.03;
  c *= 2.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398 + 0.392699;
    c += leerLuna(indice, uv + desvio + vec2(cos(a), sin(a)) * r, nivel);
  }
  return c * 0.1;
}

// Una capa encima de otra (color ya multiplicado por su opacidad).
vec4 sobre(vec4 abajo, vec4 arriba) {
  return arriba + abajo * (1.0 - arriba.a);
}

// El radio de una luna en una dirección: no es un círculo perfecto, respira.
float radioLuna(float r, float angulo, float indice) {
  return r * (1.0
    + 0.05 * sin(3.0 * angulo + uTiempo * 1.1 + indice * 2.3)
    + 0.028 * sin(5.0 * angulo - uTiempo * 0.8 + indice));
}

// UNA LUNA SUELTA: una gota entera, con su canto, su refracción y su luz.
// La profundidad se lee en tres cosas: lejos, el borde también se desenfoca,
// el color se va al azul del fondo y la gota grande le da sombra.
vec4 gotaSuelta(float indice, vec2 q, float r0, float foco, float hondo, float bruma, float dMadre) {
  float lejos = length(q);
  float dl = lejos - radioLuna(r0, atan(q.y, q.x), indice);
  float velo = 1.0 - foco;
  float borde = uPixel * (1.0 + velo * 5.0);
  if (dl > borde) return vec4(0.0);

  vec2 haciaFuera = q / max(lejos, 0.0001);
  float interior = clamp(-dl / (r0 * 0.5), 0.0, 1.0);
  float curva = pow(1.0 - interior, 1.7);

  vec2 uv = q / (2.2 * r0) + 0.5;
  vec2 desvio = -haciaFuera * curva * mix(0.05, 0.11, velo);
  vec3 c = entintar(lenteLuna(indice, uv, desvio, mix(0.3, 0.36, velo) * curva, max(velo, bruma)), velo);

  vec3 normal = normalize(vec3(haciaFuera * curva * 1.35, 0.62));
  float brillo = pow(max(dot(normal, normalize(vec3(-0.55, -0.7, 0.55))), 0.0), 14.0) * smoothstep(0.0, 0.85, curva);
  float rebote = pow(max(dot(normal, normalize(vec3(0.55, 0.7, 0.5))), 0.0), 7.0) * curva;
  c *= 1.0 - curva * curva * (0.5 + 0.5 * dot(haciaFuera, vec2(0.62, 0.78))) * 0.3;
  c += vec3(1.0) * brillo * 0.5 + vec3(0.82, 0.88, 1.0) * rebote * 0.16;

  float lejania = clamp(-hondo, 0.0, 1.0);
  c = mix(c, uMedio, 0.22 * lejania);
  // Al asomar por detrás de la gota grande, lleva su sombra encima.
  c *= 1.0 - 0.45 * lejania * (1.0 - smoothstep(-0.01, 0.1, dMadre));

  float alfa = 1.0 - smoothstep(-borde, borde, dl);
  return vec4(c * alfa, alfa);
}

void main() {
  // En modo sistema el lienzo es más grande que la gota: p sigue midiendo
  // en lados de la gota grande, con el centro en el suyo.
  vec2 p = (vUv - 0.5) * uExtension;
  float distancia = length(p);
  vec2 fuera = p / max(distancia, 0.0001);

  // PERFIL DE LA GOTA: plana en el centro, curva al acercarse al borde.
  // d es la distancia al borde: negativa dentro, positiva fuera.
  float radio = uConContorno > 0.5 ? radioEn(atan(p.y, p.x)) : 0.44;
  float d = distancia - radio;

  // SISTEMA. Primero, la luna que se está fundiendo: se suma a la superficie
  // con una unión suave. Donde las dos gotas se acercan, d baja entre ellas y
  // aparece el cuello. De cada píxel se guarda cuánto es de la luna, para
  // mezclar después su imagen con la de la gota grande.
  float pesoLuna = 0.0;
  float claveLuna = 0.0;
  float cualLuna = 0.0;
  vec2 dentroLuna = vec2(0.0);
  float tamanoLuna = 1.0;
  float focoLuna = 1.0;
  float presenciaLuna = 1.0;
  float brumaLuna = 0.0;
  vec4 detras = vec4(0.0);
  vec4 delante = vec4(0.0);
  float sombraLunas = 0.0;
  if (uSistema > 0.5) {
    for (int i = 0; i < ${TOPE_LUNAS}; i++) {
      if (float(i) >= uCuenta) break;
      vec4 luna = uLunas[i];
      vec4 mas = uLunas2[i];
      if (luna.z < 0.003 || mas.y <= 0.0) continue;
      vec2 q = p - luna.xy;
      float lejos = length(q);
      float dl = lejos - radioLuna(luna.z, atan(q.y, q.x), float(i));
      float k = max(UNION * mas.y, 0.0006);
      float h = clamp(0.5 + 0.5 * (dl - d) / k, 0.0, 1.0);
      d = mix(dl, d, h) - k * h * (1.0 - h);
      fuera = normalize(mix(q / max(lejos, 0.0001), fuera, h) + vec2(0.00001));
      // De quién es la imagen en cada punto lo decide el disco de la luna,
      // no cuál de las dos superficies está más cerca: mientras se funde
      // sigue por delante, con su retrato entero, y lo que se mezcla es una
      // franja en su borde tan ancha como la unión. Antes, al empezar a
      // fundirse, la parte que pisaba el retrato se la comía de golpe.
      float dentro = 1.0 - smoothstep(-k, k, dl);
      // Si dos lunas fundidas se pisan (cambios seguidos: una termina de
      // entrar cuando la siguiente llega), manda la que tiene imagen. La que
      // ya la cedió no pinta nada y abría un hueco en la otra.
      float clave = dentro * (mas.z + 0.002);
      if (clave > claveLuna) {
        claveLuna = clave;
        pesoLuna = dentro;
        cualLuna = float(i);
        dentroLuna = q;
        tamanoLuna = luna.z;
        focoLuna = luna.w;
        presenciaLuna = mas.z;
        brumaLuna = mas.w;
      }
    }

    // Después, las lunas sueltas: las de detrás (profundidad negativa) irán
    // debajo de la gota grande y las de delante, encima, con su sombra sobre ella. La luz viene de
    // arriba a la izquierda, así que la sombra cae abajo a la derecha.
    float dMadre = d;
    for (int i = 0; i < ${TOPE_LUNAS}; i++) {
      if (float(i) >= uCuenta) break;
      vec4 luna = uLunas[i];
      vec4 mas = uLunas2[i];
      if (luna.z < 0.003) continue;
      vec2 q = p - luna.xy;
      if (mas.x > 0.0) {
        float ds = length(q - vec2(0.022, 0.032) * (0.4 + mas.x)) - luna.z;
        sombraLunas = max(sombraLunas, (1.0 - smoothstep(-0.035, 0.06, ds)) * 0.36 * mas.x * (1.0 - mas.y));
      }
      if (mas.y >= 1.0) continue;
      // La que se está fundiendo se sigue pintando como gota suelta, cada
      // vez más tenue, encima del líquido: su canto y su brillo se van poco
      // a poco en vez de desaparecer en un fotograma.
      vec4 gota = gotaSuelta(float(i), q, luna.z, luna.w, mas.x, mas.w, dMadre) * (1.0 - mas.y);
      // El paso de delante a detrás es gradual: si en ese momento la luna
      // pisa el borde del retrato, no da un salto. Fundiéndose, va delante.
      float alFrente = mix(smoothstep(-0.06, 0.06, mas.x), 1.0, smoothstep(0.0, 0.3, mas.y));
      detras = sobre(detras, gota * (1.0 - alFrente));
      delante = sobre(delante, gota * alFrente);
    }

    // Donde no hay líquido no hay nada que pintar.
    if (d > uPixel * 1.5 && detras.a + delante.a < 0.004) {
      gl_FragColor = vec4(0.0);
      return;
    }
  }

  float interior = clamp(-d / CANTO, 0.0, 1.0);
  float curva = pow(1.0 - interior, 1.7);

  float movimiento = abs(uInercia);
  float velo = 1.0 - uFoco;

  // REFRACCIÓN: el canto desvía la imagen hacia el centro. El vidrio fuera de
  // foco es más grueso; al enfocar, se afina. La inercia del scroll la
  // desplaza entera, un poco, dentro de la gota.
  // Enfocada, el desvío es leve: el volumen lo dan sobre todo la luz y la
  // sombra, que no mueven la imagen.
  vec2 desvio = -fuera * curva * (mix(0.02, 0.055, velo) + movimiento * 0.02);
  desvio.y -= uInercia * 0.022 * (1.0 - curva);
  float dispersion = (mix(0.3, 0.36, velo) + movimiento * 0.3) * curva;

  // La imagen de la gota grande se lee en sus propias coordenadas.
  vec2 uvGota = p + 0.5;
  vec3 color;
  if (uRelevo > 0.0) {
    // RELEVO: cambio de foco. La que sale se desenfoca y se acerca; la que
    // entra llega desde el desenfoque. A medio camino, las dos son luz.
    float sale = smoothstep(0.0, 0.6, uRelevo);
    float entra = 1.0 - smoothstep(0.4, 1.0, uRelevo);
    vec3 a = lente(uA, uvGota, uEscalaA, uZoomA * (1.0 + sale * 0.14), desvio * (1.0 + sale * 1.6), dispersion + sale * 0.35, max(velo, sale));
    vec3 b = lente(uB, uvGota, uEscalaB, uZoomB * (1.0 + entra * 0.14), desvio * (1.0 + entra * 1.6), dispersion + entra * 0.35, max(velo, entra));
    color = mix(a, b, smoothstep(0.32, 0.68, uRelevo));
  } else {
    color = lente(uA, uvGota, uEscalaA, uZoomA, desvio, dispersion, velo);
  }
  color = entintar(color, velo);

  // La luna que se funde: su retrato, con su propio enfoque, mezclado con el
  // de la gota grande según cuánto de cada una hay en este punto del líquido.
  if (pesoLuna > 0.002) {
    float veloLuna = 1.0 - focoLuna;
    vec2 uvLuna = dentroLuna / (2.2 * tamanoLuna) + 0.5;
    vec2 desvioLuna = desvio / (2.2 * tamanoLuna) * 0.5;
    vec3 retrato = lenteLuna(cualLuna, uvLuna, desvioLuna, dispersion, max(veloLuna, brumaLuna));
    // El paso de una imagen a la otra también es un cambio de foco: bajo la
    // luna, la gota grande se desenfoca primero y después cede el sitio.
    // Mezclar la imagen nítida con el retrato esmerilado dejaba ver las
    // hojas del fondo a través del azul, como un moteado.
    if (presenciaLuna > 0.001) {
      vec3 turbia;
      if (uRelevo > 0.5) turbia = leer(uB, uvGota + desvio, uEscalaB, uZoomB, 4.2);
      else turbia = leer(uA, uvGota + desvio, uEscalaA, uZoomA, 4.2);
      color = mix(color, entintar(turbia, velo), pesoLuna * smoothstep(0.0, 0.45, presenciaLuna));
      color = mix(color, entintar(retrato, veloLuna), pesoLuna * smoothstep(0.2, 1.0, presenciaLuna));
    }
  }

  // LUZ: la normal se inclina hacia fuera en el canto. La luz viene de
  // arriba a la izquierda (en pantalla, -x y -y).
  vec3 normal = normalize(vec3(fuera * curva * 1.35, 0.62));
  vec3 luzDir = normalize(vec3(-0.55, -0.7, 0.55));
  float brillo = pow(max(dot(normal, luzDir), 0.0), 14.0) * smoothstep(0.0, 0.85, curva);
  float rebote = pow(max(dot(normal, normalize(vec3(0.55, 0.7, 0.5))), 0.0), 7.0) * curva;
  float sombra = curva * curva * (0.5 + 0.5 * dot(fuera, vec2(0.62, 0.78))) * 0.26;

  color *= 1.0 - sombra;
  color += vec3(1.0) * brillo * 0.5 + vec3(0.82, 0.88, 1.0) * rebote * 0.16;

  if (uSistema > 0.5) {
    // El borde lo dibuja el propio líquido, suavizado un píxel. Encima, la
    // sombra de las lunas que pasan por delante; debajo y encima, ellas.
    float alfa = 1.0 - smoothstep(-uPixel, uPixel, d);
    color *= 1.0 - sombraLunas;
    gl_FragColor = sobre(sobre(detras, vec4(color * alfa, alfa)), delante);
  } else {
    gl_FragColor = vec4(color, 1.0);
  }
}`;

// Tres tonos de la marca: azul hondo, el azul del fondo y una lavanda clara.
// El tono medio es el del fondo de la página a propósito: fuera de foco, los
// medios tonos de la foto se funden con ella.
const TONOS = {
  sombra: [0.016, 0.016, 0.54],
  medio: [0.255, 0.255, 0.976],
  luz: [0.86, 0.88, 1.0],
};

/** Lado de las texturas de foto: potencia de dos, para poder usar mipmaps. */
const LADO_TEXTURA = 1024;
/** Cuántas texturas se conservan como mucho (cada una ocupa unos 5 MB). */
const TOPE_TEXTURAS = 10;
/** Escalones de resolución de los lienzos cuando el dispositivo va justo. */
const CALIDADES = [1, 0.75, 0.5];

type Textura = {
  /** La que se lee en este fotograma. */
  textura: WebGLTexture;
  escala: [number, number];
  uso: number;
  /** Solo en vídeos: el fotograma tal cual, y su copia cuadrada con mipmaps. */
  cruda?: WebGLTexture;
  niveles?: WebGLTexture;
  marco?: WebGLFramebuffer;
};

/** Lado de la copia con mipmaps de un vídeo: potencia de dos, como pide WebGL. */
const LADO_VIDEO = 1024;

// Para copiar un fotograma de vídeo a su textura con mipmaps, sin salir de la
// tarjeta gráfica. Sin voltear: la copia queda con la misma orientación.
const VERTICES_COPIA = /* glsl */ `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAGMENTOS_COPIA = /* glsl */ `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uOrigen;
void main() {
  gl_FragColor = vec4(texture2D(uOrigen, vUv).rgb, 1.0);
}`;

/**
 * Cómo llega lo pintado al lienzo de cada retrato.
 *
 *   traspaso  el contexto WebGL vive en un OffscreenCanvas y cada dibujo se
 *             entrega entero al lienzo del retrato (transferToImageBitmap +
 *             bitmaprenderer), sin copiar píxeles
 *   copia     el contexto vive en un <canvas> y cada dibujo se copia con
 *             drawImage al lienzo 2D del retrato
 *
 * La copia era el cuello de botella: puede obligar a traer cada dibujo de la
 * tarjeta gráfica al procesador, y con dos o tres retratos en pantalla los
 * fotogramas no llegaban a tiempo (los "saltos"). Medido en Chromium sin
 * tarjeta gráfica: unos 22 ms por copia, más que un fotograma entero. La
 * copia queda solo para navegadores sin OffscreenCanvas con WebGL.
 */
type Salida =
  | { modo: "traspaso"; ctx: ImageBitmapRenderingContext }
  | { modo: "copia"; ctx: CanvasRenderingContext2D };

type Pieza = {
  contenedor: HTMLElement;
  blob: Element | null;
  lienzo: HTMLCanvasElement;
  salida: Salida;
  /** Lado en píxeles al que se pinta; con traspaso, el del lienzo no sirve. */
  lado: number;
  fotos: Imagen[];
  videos: (HTMLVideoElement | null)[];
  zooms: number[];
  a: number;
  b: number;
  relevo: number;
  foco: number;
  visible: boolean;
  sucia: boolean;
  pintada: boolean;
  tweens: Set<gsap.core.Tween>;
  /** Modo sistema: cuánto más grande que la gota es el lienzo, y sus lunas. */
  extension: number;
  lunas: Float32Array | null;
  lunas2: Float32Array | null;
  cuentaLunas: number;
};

type Motor = {
  montar(contenedor: HTMLElement, opciones: OpcionesTinta): Tinta | null;
  destruir(): void;
};

let motor: Motor | null = null;
let descartado = false;

/**
 * El motor compartido, o null si este navegador o esta persona no lo admiten.
 * Es perezoso: no se crea ningún contexto hasta que alguien lo pide.
 */
export function obtenerTinta(): Motor | null {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  if (!motor && !descartado) {
    motor = crearMotor();
    if (!motor) descartado = true;
  }
  // `gl` en <html> es la señal para el CSS: esconde las fotos que el lienzo
  // va a sustituir, para que no se vean nítidas un instante antes del vidrio.
  // Astro reemplaza los atributos de <html> al navegar, así que se repone aquí.
  document.documentElement.classList.toggle("gl", motor !== null);
  return motor;
}

export function soltarTinta(): void {
  motor?.destruir();
  motor = null;
}

/** ¿Se puede pintar en un OffscreenCanvas y entregar sin copia? */
function admiteTraspaso(): boolean {
  if (typeof OffscreenCanvas === "undefined" || !("transferToImageBitmap" in OffscreenCanvas.prototype)) return false;
  try {
    return document.createElement("canvas").getContext("bitmaprenderer") !== null;
  } catch {
    return false;
  }
}

function crearMotor(): Motor | null {
  const OPCIONES_GL: WebGLContextAttributes = {
    // Con transparencia: el sistema del hero dibuja su propio borde. Los
    // retratos sueltos pintan opaco y los recorta su `clip-path`, como antes.
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "default",
  };
  let traspaso = admiteTraspaso();
  let base: HTMLCanvasElement | OffscreenCanvas = traspaso
    ? new OffscreenCanvas(512, 512)
    : document.createElement("canvas");
  base.width = base.height = 512;
  let gl = base.getContext("webgl", OPCIONES_GL) as WebGLRenderingContext | null;
  if (!gl && traspaso) {
    // OffscreenCanvas sin WebGL (algún navegador antiguo): se vuelve a la copia.
    traspaso = false;
    base = document.createElement("canvas");
    base.width = base.height = 512;
    gl = base.getContext("webgl", OPCIONES_GL);
  }
  if (!gl) return null;

  const compilar = (tipo: number, codigo: string) => {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, codigo);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = compilar(gl.VERTEX_SHADER, VERTICES);
  const fs = compilar(gl.FRAGMENT_SHADER, FRAGMENTOS);
  const programa = gl.createProgram()!;
  if (!vs || !fs) return null;
  gl.attachShader(programa, vs);
  gl.attachShader(programa, fs);
  // El mismo sitio para los vértices en los dos programas: comparten triángulo.
  gl.bindAttribLocation(programa, 0, "aPos");
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) return null;

  // El programa de copia (ver `conNiveles`). Si no compilara, los vídeos se
  // leen como antes, sin mipmaps: se ve peor al desenfocar, pero funciona.
  let copia: WebGLProgram | null = null;
  const vsCopia = compilar(gl.VERTEX_SHADER, VERTICES_COPIA);
  const fsCopia = compilar(gl.FRAGMENT_SHADER, FRAGMENTOS_COPIA);
  if (vsCopia && fsCopia) {
    copia = gl.createProgram();
    if (copia) {
      gl.attachShader(copia, vsCopia);
      gl.attachShader(copia, fsCopia);
      gl.bindAttribLocation(copia, 0, "aPos");
      gl.linkProgram(copia);
      if (gl.getProgramParameter(copia, gl.LINK_STATUS)) {
        gl.useProgram(copia);
        gl.uniform1i(gl.getUniformLocation(copia, "uOrigen"), 0);
      } else copia = null;
    }
  }
  gl.useProgram(programa);

  // Un triángulo que cubre toda la pantalla: un vértice menos que un cuadrado
  // y sin la costura diagonal.
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(programa, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const u = (nombre: string) => gl.getUniformLocation(programa, nombre);
  const uniformes = {
    escalaA: u("uEscalaA"),
    escalaB: u("uEscalaB"),
    zoomA: u("uZoomA"),
    zoomB: u("uZoomB"),
    relevo: u("uRelevo"),
    foco: u("uFoco"),
    inercia: u("uInercia"),
    conContorno: u("uConContorno"),
    sistema: u("uSistema"),
    extension: u("uExtension"),
    pixel: u("uPixel"),
    tiempo: u("uTiempo"),
    cuenta: u("uCuenta"),
    lunas: u("uLunas[0]"),
    lunas2: u("uLunas2[0]"),
  };
  gl.uniform1i(u("uA"), 0);
  gl.uniform1i(u("uB"), 1);
  gl.uniform1i(u("uRadios"), 2);
  gl.uniform1i(u("uAtlas"), 3);
  gl.clearColor(0, 0, 0, 0);
  gl.uniform3fv(u("uSombra"), TONOS.sombra);
  gl.uniform3fv(u("uMedio"), TONOS.medio);
  gl.uniform3fv(u("uLuz"), TONOS.luz);

  // ---- Contorno: una tira de MUESTRAS x 1 con el radio en cada dirección ----
  const tiraRadios = gl.createTexture();
  const bytesRadios = new Uint8Array(MUESTRAS_CONTORNO * 4);
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, tiraRadios);
  // Sin filtrar: los radios van en dos bytes y el filtro los mezclaría mal.
  // La interpolación entre vecinos la hace el shader.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MUESTRAS_CONTORNO, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytesRadios);

  function subirContorno(radios: Float32Array) {
    for (let i = 0; i < MUESTRAS_CONTORNO; i++) {
      const valor = Math.round(Math.min(1, Math.max(0, radios[i]! / 0.75)) * 65535);
      bytesRadios[i * 4] = valor >> 8;
      bytesRadios[i * 4 + 1] = valor & 255;
    }
    gl!.activeTexture(gl!.TEXTURE2);
    gl!.texSubImage2D(gl!.TEXTURE_2D, 0, 0, 0, MUESTRAS_CONTORNO, 1, gl!.RGBA, gl!.UNSIGNED_BYTE, bytesRadios);
  }

  // ---- Atlas: los retratos de las lunas, en una sola textura ----------------
  // Ocho casillas de 256 px (cuatro por fila). Una textura por luna no cabe:
  // un móvil garantiza ocho unidades de textura y ya se usan tres.
  const CASILLA = 256;
  const atlasLienzo = document.createElement("canvas");
  atlasLienzo.width = CASILLA * 4;
  atlasLienzo.height = CASILLA * 2;
  const atlasCtx = atlasLienzo.getContext("2d");
  const atlasTextura = gl.createTexture();
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, atlasTextura);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([10, 10, 138]));

  function ponerEnAtlas(indice: number, fuente: Imagen) {
    if (!atlasCtx || indice < 0 || indice >= TOPE_LUNAS) return;
    const ancho = fuente instanceof HTMLImageElement ? fuente.naturalWidth : fuente.width;
    const alto = fuente instanceof HTMLImageElement ? fuente.naturalHeight : fuente.height;
    if (!ancho || !alto) return;
    // El mismo recorte que las fotos grandes: a cuadrado y con el rostro al
    // centro (ver `subir`), dando solo el destino.
    const [rx = 0.5, ry = 0.5, rz = 1] = (fuente.dataset.rostro ?? "").split(",").map(Number).filter(Number.isFinite);
    const proporcion = ancho / alto;
    const dw = (proporcion >= 1 ? CASILLA * proporcion : CASILLA) * rz;
    const dh = (proporcion >= 1 ? CASILLA : CASILLA / proporcion) * rz;
    const dx = Math.min(0, Math.max(CASILLA - dw, CASILLA / 2 - rx * dw));
    const dy = Math.min(0, Math.max(CASILLA - dh, CASILLA / 2 - ry * dh));
    const x0 = (indice % 4) * CASILLA;
    const y0 = Math.floor(indice / 4) * CASILLA;
    atlasCtx.save();
    atlasCtx.beginPath();
    atlasCtx.rect(x0, y0, CASILLA, CASILLA);
    atlasCtx.clip();
    atlasCtx.drawImage(fuente, x0 + dx, y0 + dy, dw, dh);
    atlasCtx.restore();

    gl!.activeTexture(gl!.TEXTURE3);
    gl!.bindTexture(gl!.TEXTURE_2D, atlasTextura);
    try {
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, atlasLienzo);
    } catch {
      return;
    }
    gl!.generateMipmap(gl!.TEXTURE_2D);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
  }

  // ---- Texturas ------------------------------------------------------------
  const texturas = new Map<Fuente, Textura>();
  /** Lienzo de trabajo: la foto se recorta a cuadrado y a potencia de dos. */
  const taller = document.createElement("canvas");
  taller.width = taller.height = LADO_TEXTURA;
  const tallerCtx = taller.getContext("2d");
  let reloj = 0;
  /** Subir una foto cuesta unos milisegundos: una por fotograma como mucho. */
  let cupo = 1;

  const piezas = new Set<Pieza>();

  function soltarTexturasViejas() {
    if (texturas.size <= TOPE_TEXTURAS) return;
    const enUso = new Set<Fuente>();
    for (const pieza of piezas) {
      if (!pieza.visible) continue;
      for (const f of [...pieza.fotos, ...pieza.videos]) if (f) enUso.add(f);
    }
    const candidatas = [...texturas.entries()]
      .filter(([fuente]) => !enUso.has(fuente))
      .sort((x, y) => x[1].uso - y[1].uso);
    for (const [fuente, entrada] of candidatas) {
      if (texturas.size <= TOPE_TEXTURAS) break;
      gl!.deleteTexture(entrada.cruda ?? entrada.textura);
      if (entrada.niveles) gl!.deleteTexture(entrada.niveles);
      if (entrada.marco) gl!.deleteFramebuffer(entrada.marco);
      texturas.delete(fuente);
    }
  }

  /**
   * Copia el fotograma de vídeo que hay en `entrada.cruda` a su textura
   * cuadrada y le hace los mipmaps. Todo en la tarjeta gráfica: no se trae
   * ningún píxel al procesador. Devuelve false si no se pudo.
   */
  function conNiveles(entrada: Textura): boolean {
    if (!copia || !entrada.cruda) return false;
    if (!entrada.niveles) {
      const textura = gl!.createTexture();
      const marco = gl!.createFramebuffer();
      if (!textura || !marco) return false;
      gl!.bindTexture(gl!.TEXTURE_2D, textura);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, LADO_VIDEO, LADO_VIDEO, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, marco);
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, textura, 0);
      const completo = gl!.checkFramebufferStatus(gl!.FRAMEBUFFER) === gl!.FRAMEBUFFER_COMPLETE;
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
      if (!completo) {
        gl!.deleteTexture(textura);
        gl!.deleteFramebuffer(marco);
        // No se vuelve a intentar en cada fotograma.
        copia = null;
        return false;
      }
      entrada.niveles = textura;
      entrada.marco = marco;
    }
    gl!.useProgram(copia);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, entrada.marco!);
    gl!.viewport(0, 0, LADO_VIDEO, LADO_VIDEO);
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, entrada.cruda);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.bindTexture(gl!.TEXTURE_2D, entrada.niveles);
    gl!.generateMipmap(gl!.TEXTURE_2D);
    gl!.useProgram(programa);
    return true;
  }

  /*
   * UNA FOTO, ENTERA. En el iPhone una foto grande puede dar `complete` sin
   * estar descomprimida del todo; copiada así, salen solo los trozos que ya
   * tenía y el resto queda con lo que hubiera antes en el taller (se vio un
   * rectángulo azul sobre un retrato, el fondo de unas iniciales). Antes de
   * copiarla se espera a `decode()`, que asegura que está entera; mientras,
   * la gota sigue con la foto normal.
   */
  const descomprimidas = new WeakSet<HTMLImageElement>();
  const descomprimiendo = new WeakSet<HTMLImageElement>();
  function descomprimida(foto: HTMLImageElement): boolean {
    if (descomprimidas.has(foto)) return true;
    if (!descomprimiendo.has(foto)) {
      descomprimiendo.add(foto);
      // Si decode() falla (imagen rota), se da por lista: drawImage no pinta nada roto.
      void foto
        .decode()
        .catch(() => undefined)
        .then(() => {
          descomprimiendo.delete(foto);
          descomprimidas.add(foto);
          for (const pieza of piezas) pieza.sucia = true;
          pedir();
        });
    }
    return false;
  }

  /**
   * `borrosa`: la imagen se va a leer desenfocada en este fotograma. Solo
   * importa en los vídeos, que entonces pasan por su copia con mipmaps;
   * enfocados se leen tal cual, sin ese paso.
   */
  function subir(fuente: Fuente, borrosa = false): Textura | null {
    const esVideo = fuente instanceof HTMLVideoElement;
    let entrada = texturas.get(fuente);

    if (esVideo) {
      if (fuente.readyState < 2 || !fuente.videoWidth || !conFotograma.has(fuente)) return null;
      gl!.activeTexture(gl!.TEXTURE0);
      if (!entrada) {
        const textura = gl!.createTexture()!;
        gl!.bindTexture(gl!.TEXTURE_2D, textura);
        // El vídeo no es potencia de dos, así que esta textura no admite
        // mipmaps: vale mientras está enfocado. Desenfocado se lee de su
        // copia cuadrada (`conNiveles`).
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
        entrada = { textura, cruda: textura, escala: [1, 1], uso: 0 };
        texturas.set(fuente, entrada);
      }
      gl!.bindTexture(gl!.TEXTURE_2D, entrada.cruda!);
      try {
        gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, fuente);
      } catch {
        return null;
      }
      entrada.textura = borrosa && conNiveles(entrada) ? entrada.niveles! : entrada.cruda!;
      // Que el vídeo cubra el cuadrado sin deformarse.
      const { videoWidth: ancho, videoHeight: alto } = fuente;
      entrada.escala = ancho > alto ? [alto / ancho, 1] : [1, ancho / alto];
      entrada.uso = ++reloj;
      return entrada;
    }

    if (entrada) {
      entrada.uso = ++reloj;
      return entrada;
    }

    const ancho = fuente instanceof HTMLImageElement ? fuente.naturalWidth : fuente.width;
    const alto = fuente instanceof HTMLImageElement ? fuente.naturalHeight : fuente.height;
    if (!ancho || !alto || !tallerCtx) return null;
    if (fuente instanceof HTMLImageElement && (!fuente.complete || !descomprimida(fuente))) return null;
    if (cupo <= 0) return null;
    cupo--;

    // Recorte a cuadrado, ya al tamaño de la textura, con el rostro en el
    // centro (`data-rostro="x,y,zoom"`, de lib/directorio.ts). Se dibuja la
    // imagen ENTERA dando solo el destino, sin rectángulo de origen: en una
    // <img> con srcset, `naturalWidth` viene corregido por densidad y no
    // coincide con los píxeles reales, así que un rectángulo de origen
    // calculado con él recorta un trozo ampliado. La proporción sí es fiable.
    const [rx = 0.5, ry = 0.5, rz = 1] = (fuente.dataset.rostro ?? "").split(",").map(Number).filter(Number.isFinite);
    const proporcion = ancho / alto;
    const dw = (proporcion >= 1 ? LADO_TEXTURA * proporcion : LADO_TEXTURA) * rz;
    const dh = (proporcion >= 1 ? LADO_TEXTURA : LADO_TEXTURA / proporcion) * rz;
    // El rostro va al centro, sin dejar que la foto descubra un borde vacío.
    const dx = Math.min(0, Math.max(LADO_TEXTURA - dw, LADO_TEXTURA / 2 - rx * dw));
    const dy = Math.min(0, Math.max(LADO_TEXTURA - dh, LADO_TEXTURA / 2 - ry * dh));
    // El taller se reutiliza: limpio, para que nada de la imagen anterior
    // (unas iniciales sobre azul) quede debajo si esta no lo cubre entero.
    tallerCtx.clearRect(0, 0, LADO_TEXTURA, LADO_TEXTURA);
    tallerCtx.drawImage(fuente, dx, dy, dw, dh);

    const textura = gl!.createTexture()!;
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, textura);
    try {
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, taller);
    } catch {
      gl!.deleteTexture(textura);
      return null;
    }
    // Los mipmaps son el desenfoque: cada nivel es la foto a la mitad.
    gl!.generateMipmap(gl!.TEXTURE_2D);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);

    entrada = { textura, escala: [1, 1], uso: ++reloj };
    texturas.set(fuente, entrada);
    soltarTexturasViejas();
    return entrada;
  }

  // ---- Piezas ---------------------------------------------------------------
  let vivo = true;
  let cuadro = 0;
  let nivelCalidad = 0;
  /** Último recurso del freno: no pintar en reposo, solo cuando algo cambia. */
  let ahorro = false;

  const observador = new IntersectionObserver(
    (entradas) => {
      for (const entrada of entradas) {
        for (const pieza of piezas) {
          if (pieza.contenedor !== entrada.target) continue;
          pieza.visible = entrada.isIntersecting;
          if (pieza.visible) pieza.sucia = true;
        }
      }
      pedir();
    },
    { rootMargin: "25% 0px" },
  );

  const medidor = new ResizeObserver((entradas) => {
    for (const entrada of entradas) {
      for (const pieza of piezas) {
        if (pieza.contenedor === entrada.target) ajustar(pieza);
      }
    }
    pedir();
  });

  function ajustar(pieza: Pieza) {
    // El lienzo del sistema es más grande que su gota: con tope de 1,5.
    const escala = Math.min(window.devicePixelRatio || 1, pieza.lunas ? 1.5 : 2) * CALIDADES[nivelCalidad]!;
    const lado = Math.max(2, Math.round(pieza.contenedor.clientWidth * escala));
    // Las dos medidas: un lienzo nace de 300 × 150, y si el lado pedido era
    // justo 300 el ancho ya coincidía y el alto se quedaba en 150.
    if (pieza.lado !== lado || pieza.lienzo.width !== lado || pieza.lienzo.height !== lado) {
      pieza.lado = lado;
      pieza.lienzo.width = pieza.lienzo.height = lado;
      pieza.pintada = false;
    }
    // Con copia, el lienzo compartido crece hasta la pieza más grande y ya no
    // encoge: cambiarle el tamaño en cada dibujo reharía sus búferes. Con
    // traspaso toma el tamaño de cada pieza al pintarla (cada entrega estrena
    // búfer de todos modos).
    if (!traspaso && base.width < lado) base.width = base.height = lado;
    pieza.sucia = true;
  }

  const fuenteDe = (pieza: Pieza, i: number): Fuente => pieza.videos[i] ?? pieza.fotos[i]!;

  function pintar(pieza: Pieza, inercia: number): boolean {
    const enRelevo = pieza.relevo > 0;
    // Fuera de foco o en pleno relevo, las imágenes se leen desenfocadas.
    let borrosa = enRelevo || pieza.foco < 0.99;
    // También mientras una luna se funde o se suelta: debajo de ella la gota
    // grande se lee desenfocada.
    if (!borrosa && pieza.lunas2) {
      for (let i = 0; i < pieza.cuentaLunas; i++) {
        if (pieza.lunas2[i * 4 + 1]! > 0) borrosa = true;
      }
    }
    const a = subir(fuenteDe(pieza, pieza.a), borrosa) ?? subir(pieza.fotos[pieza.a]!);
    if (!a) return false;
    const b = enRelevo ? (subir(fuenteDe(pieza, pieza.b), borrosa) ?? subir(pieza.fotos[pieza.b]!)) : null;
    if (enRelevo && !b) return false;

    const contorno = pieza.blob ? CONTORNOS.get(pieza.blob) : undefined;
    if (contorno) subirContorno(contorno);

    const lado = pieza.lado;
    if (traspaso && (base.width !== lado || base.height !== lado)) {
      base.width = base.height = lado;
    }
    gl!.viewport(0, 0, lado, lado);
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, a.textura);
    gl!.activeTexture(gl!.TEXTURE1);
    gl!.bindTexture(gl!.TEXTURE_2D, (b ?? a).textura);

    gl!.uniform2fv(uniformes.escalaA, a.escala);
    gl!.uniform2fv(uniformes.escalaB, (b ?? a).escala);
    gl!.uniform1f(uniformes.zoomA, pieza.zooms[pieza.a] ?? 1);
    gl!.uniform1f(uniformes.zoomB, pieza.zooms[pieza.b] ?? 1);
    gl!.uniform1f(uniformes.relevo, pieza.relevo);
    gl!.uniform1f(uniformes.foco, pieza.foco);
    gl!.uniform1f(uniformes.inercia, inercia);
    gl!.uniform1f(uniformes.conContorno, contorno ? 1 : 0);
    gl!.uniform1f(uniformes.extension, pieza.extension);
    gl!.uniform1f(uniformes.sistema, pieza.lunas ? 1 : 0);
    if (pieza.lunas) {
      gl!.uniform1f(uniformes.pixel, pieza.extension / lado);
      gl!.uniform1f(uniformes.tiempo, (performance.now() / 1000) % 3600);
      gl!.uniform1f(uniformes.cuenta, pieza.cuentaLunas);
      gl!.uniform4fv(uniformes.lunas, pieza.lunas);
      gl!.uniform4fv(uniformes.lunas2, pieza.lunas2!);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
    }
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);

    if (pieza.salida.modo === "traspaso") {
      // Se entrega el dibujo entero, sin copiarlo.
      pieza.salida.ctx.transferFromImageBitmap((base as OffscreenCanvas).transferToImageBitmap());
    } else {
      // El viewport de WebGL nace abajo a la izquierda; en coordenadas de
      // lienzo eso es el final de la altura.
      if (pieza.lunas) pieza.salida.ctx.clearRect(0, 0, lado, lado);
      pieza.salida.ctx.drawImage(base, 0, base.height - lado, lado, lado, 0, 0, lado, lado);
    }

    if (!pieza.pintada) {
      pieza.pintada = true;
      // Desde aquí el lienzo sustituye a la foto (tokens.css la esconde).
      pieza.contenedor.setAttribute("data-tinta-lista", "");
    }
    return true;
  }

  // ---- Bucle ---------------------------------------------------------------
  let ultimo = 0;
  let numero = 0;
  let scrollPrevio = window.scrollY;
  let inercia = 0;
  // Freno: media móvil de lo que tarda cada fotograma mientras se pinta.
  let mediaMs = 16;
  let medidos = 0;
  const sinFreno = Boolean((window as { __TINTA_SIN_FRENO?: boolean }).__TINTA_SIN_FRENO);

  function frenar(dtMs: number) {
    if (sinFreno) return;
    mediaMs = mediaMs * 0.92 + dtMs * 0.08;
    if (++medidos < 50 || mediaMs < 27) return;
    medidos = 0;
    mediaMs = 16;
    if (nivelCalidad < CALIDADES.length - 1) {
      nivelCalidad++;
      for (const pieza of piezas) ajustar(pieza);
    } else {
      ahorro = true;
    }
  }

  function bucle(ms: number) {
    cuadro = 0;
    if (!vivo) return;
    const dtMs = ultimo ? ms - ultimo : 16;
    const dt = Math.min(0.05, dtMs / 1000);
    ultimo = ms;
    numero++;
    cupo = 1;

    // INERCIA: velocidad del scroll, suavizada y acotada a -1..1.
    const y = window.scrollY;
    const objetivo = gsap.utils.clamp(-1, 1, (y - scrollPrevio) / Math.max(dt, 0.001) / 2600);
    scrollPrevio = y;
    inercia += (objetivo - inercia) * (1 - Math.pow(0.0008, dt));
    if (Math.abs(inercia) < 0.002) inercia = 0;

    let pintadas = 0;
    let pendiente = false;

    for (const pieza of piezas) {
      if (!pieza.visible) continue;

      const video = pieza.videos[pieza.a];
      const conVideo = Boolean(video && !video.paused && !video.ended);
      // Si el puntero está moviendo la silueta, el canto tiene que seguirla
      // fotograma a fotograma, también con el freno echado.
      const agitada = pieza.blob !== null && AGITADOS.has(pieza.blob);
      const enMovimiento = pieza.sucia || pieza.tweens.size > 0 || inercia !== 0 || conVideo || agitada;
      // En reposo la silueta respira despacio: un fotograma de cada dos.
      const respira = !ahorro && pieza.blob !== null && numero % 2 === 0;

      if (enMovimiento || respira) {
        // Si la imagen aún no cargó, se reintenta en el siguiente fotograma.
        pieza.sucia = !pintar(pieza, inercia);
        pintadas++;
      }
      if (enMovimiento || !ahorro) pendiente = true;
    }

    if (pintadas > 0) frenar(dtMs);
    if (pendiente) pedir();
    else ultimo = 0;
  }

  function pedir() {
    if (vivo && !cuadro) cuadro = requestAnimationFrame(bucle);
  }

  // Con el freno echado no hay bucle en reposo: lo despiertan el scroll y el
  // puntero (que puede estar moviendo la silueta de una gota).
  const alMover = () => pedir();
  window.addEventListener("scroll", alMover, { passive: true });
  window.addEventListener("pointermove", alMover, { passive: true });

  base.addEventListener("webglcontextlost", (evento) => {
    // Sin contexto no hay nada que pintar: se retira todo y vuelven las fotos.
    evento.preventDefault();
    descartado = true;
    soltarTinta();
  });

  function montar(contenedor: HTMLElement, opciones: OpcionesTinta): Tinta | null {
    const fotos = opciones.fuentes.filter(Boolean);
    if (fotos.length === 0) return null;

    const lienzo = document.createElement("canvas");
    lienzo.className = "lienzo-tinta";
    lienzo.setAttribute("aria-hidden", "true");
    let salida: Salida | null = null;
    if (traspaso) {
      const ctx = lienzo.getContext("bitmaprenderer");
      if (ctx) salida = { modo: "traspaso", ctx };
    } else {
      const ctx = lienzo.getContext("2d");
      if (ctx) salida = { modo: "copia", ctx };
    }
    if (!salida) return null;

    // Antes del vídeo, si lo hay: el vídeo del listado se muestra por encima.
    contenedor.insertBefore(lienzo, contenedor.querySelector(":scope > video"));

    const pieza: Pieza = {
      contenedor,
      blob: opciones.sistema?.blob ?? contenedor.closest("[data-blob]"),
      extension: opciones.sistema?.extension ?? 1,
      lunas: opciones.sistema ? new Float32Array(TOPE_LUNAS * 4) : null,
      lunas2: opciones.sistema ? new Float32Array(TOPE_LUNAS * 4) : null,
      cuentaLunas: 0,
      lienzo,
      salida,
      lado: 0,
      fotos,
      videos: fotos.map(() => null),
      zooms: fotos.map(() => 1),
      a: 0,
      b: 0,
      relevo: 0,
      foco: opciones.foco ?? 0,
      visible: false,
      sucia: true,
      pintada: false,
      tweens: new Set(),
    };
    piezas.add(pieza);
    ajustar(pieza);
    observador.observe(contenedor);
    medidor.observe(contenedor);

    const marcar = () => {
      pieza.sucia = true;
      pedir();
    };
    // La foto puede llegar después (las de abajo cargan en diferido).
    const avisos = new AbortController();
    for (const foto of fotos) {
      if (foto instanceof HTMLImageElement && !foto.complete) {
        foto.addEventListener("load", marcar, { signal: avisos.signal });
      }
    }

    const animar = (variables: gsap.TweenVars) => {
      const tween = gsap.to(pieza, {
        ...variables,
        onUpdate: marcar,
        onComplete() {
          pieza.tweens.delete(tween);
          (variables.onComplete as (() => void) | undefined)?.();
          marcar();
        },
        onInterrupt: () => pieza.tweens.delete(tween),
      });
      pieza.tweens.add(tween);
      pedir();
      return tween;
    };

    let enfoque: gsap.core.Tween | null = null;
    let relevoEnCurso: gsap.core.Tween | null = null;

    return {
      lienzo,

      enfocar(activo, segundos = 1.3) {
        enfoque?.kill();
        enfoque = animar(
          activo
            ? { foco: 1, duration: segundos * (1 - pieza.foco) + 0.15, ease: "power3.out" }
            : { foco: 0, duration: 0.8 * pieza.foco + 0.1, ease: "power2.inOut" },
        );
        return enfoque;
      },

      lunas(estado) {
        if (!pieza.lunas || !pieza.lunas2) return;
        pieza.lunas.fill(0);
        pieza.lunas2.fill(0);
        pieza.cuentaLunas = Math.min(estado.length, TOPE_LUNAS);
        for (let i = 0; i < pieza.cuentaLunas; i++) {
          const luna = estado[i]!;
          pieza.lunas[i * 4] = luna.x;
          pieza.lunas[i * 4 + 1] = luna.y;
          pieza.lunas[i * 4 + 2] = luna.radio;
          pieza.lunas[i * 4 + 3] = luna.foco;
          pieza.lunas2[i * 4] = luna.hondo;
          pieza.lunas2[i * 4 + 1] = luna.union;
          pieza.lunas2[i * 4 + 2] = luna.presencia;
          pieza.lunas2[i * 4 + 3] = luna.bruma;
        }
        marcar();
      },

      usarFoto(indice, imagen) {
        if (indice < 0 || indice >= pieza.fotos.length) return;
        pieza.fotos[indice] = imagen;
        marcar();
      },

      retratoLuna(indice, fuente) {
        const poner = () => {
          ponerEnAtlas(indice, fuente);
          marcar();
        };
        if (fuente instanceof HTMLImageElement && !fuente.complete) {
          fuente.addEventListener("load", poner, { once: true, signal: avisos.signal });
        } else poner();
      },

      relevar(indice) {
        // Si había un relevo a medias, se da por terminado antes de empezar otro.
        if (relevoEnCurso) {
          relevoEnCurso.kill();
          pieza.a = pieza.b;
          pieza.relevo = 0;
        }
        pieza.b = indice;
        pieza.relevo = 0.0001;
        relevoEnCurso = animar({
          relevo: 1,
          duration: 1.5,
          ease: "power2.inOut",
          onComplete() {
            pieza.a = indice;
            pieza.relevo = 0;
            relevoEnCurso = null;
          },
        });
        return relevoEnCurso;
      },

      fijar(indice) {
        relevoEnCurso?.kill();
        relevoEnCurso = null;
        pieza.a = pieza.b = indice;
        pieza.relevo = 0;
        marcar();
      },

      acercar(indice, valor) {
        pieza.zooms[indice] = valor;
        marcar();
      },

      usarVideo(indice, video) {
        pieza.videos[indice] = video;
        // Al reanudarse tras una pausa hay que despertar el bucle de dibujo.
        video?.addEventListener("playing", marcar, { signal: avisos.signal });
        if (video) vigilarFotograma(video, marcar, avisos.signal);
        marcar();
      },

      destruir() {
        avisos.abort();
        pieza.tweens.forEach((t) => t.kill());
        pieza.tweens.clear();
        observador.unobserve(contenedor);
        medidor.unobserve(contenedor);
        piezas.delete(pieza);
        // Las texturas son de esta pieza: al irse la página, se liberan.
        for (const fuente of [...pieza.fotos, ...pieza.videos]) {
          const entrada = fuente && texturas.get(fuente);
          if (!entrada) continue;
          gl!.deleteTexture(entrada.textura);
          texturas.delete(fuente);
        }
        contenedor.removeAttribute("data-tinta-lista");
        lienzo.remove();
      },
    };
  }

  return {
    montar,
    destruir() {
      vivo = false;
      cancelAnimationFrame(cuadro);
      window.removeEventListener("scroll", alMover);
      window.removeEventListener("pointermove", alMover);
      observador.disconnect();
      medidor.disconnect();
      for (const pieza of [...piezas]) {
        pieza.tweens.forEach((t) => t.kill());
        pieza.contenedor.removeAttribute("data-tinta-lista");
        pieza.lienzo.remove();
      }
      piezas.clear();
      for (const { textura } of texturas.values()) gl.deleteTexture(textura);
      texturas.clear();
      gl.deleteTexture(tiraRadios);
      document.documentElement.classList.remove("gl");
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
