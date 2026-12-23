/**
 * LO QUE VEN GOOGLE Y LAS REDES DE CADA PÁGINA: título, descripción, imagen
 * para compartir, si se indexa y sus datos estructurados. Es el hermano de
 * `sitio.ts` para el SEO: las páginas piden aquí su `Meta` y `Base.astro` lo
 * pinta en la cabecera.
 *
 * Los valores de partida están en `src/data/seo.json`. Con el panel en marcha
 * (`CMS_URL`) manda "SEO y redes sociales"; un campo vacío vuelve al de
 * partida. Cada ficha puede llevar su título, su descripción y su imagen
 * (Emprendedores > "Google y redes sociales"); si no, se arman con las
 * plantillas. La cuenta del título y la descripción es la misma que enseña la
 * vista previa del panel (`cms/src/seo.ts`): si cambias una, cambia la otra.
 */
import { getImage } from "astro:assets";
import base from "../data/seo.json";
import { categoria } from "../data/taxonomia";
import { CMS_URL, paraImage, type Emprendedor, type Foto, type FotoRemota } from "./directorio";

/* ---------------------------------------------------------------- */
/* La cuenta (igual que cms/src/seo.ts)                              */
/* ---------------------------------------------------------------- */

/** Lo que Google suele enseñar antes de cortar. */
export const LARGO = {
  titulo: { min: 30, max: 60 },
  descripcion: { min: 70, max: 160 },
};

/** `"{nombre} · {oficio}"` con `{ nombre: "Ana" }` -> `"Ana"`. Lo que no tiene valor se quita. */
export function rellenar(plantilla: string, valores: Record<string, string | null | undefined>): string {
  return plantilla
    .replace(/\{(\w+)\}/g, (_, clave: string) => valores[clave]?.trim() ?? "")
    .replace(/\s*([·|–—-])\s*(?=$|[·|–—-])/g, "") // un separador sin nada detrás
    .replace(/^\s*[·|–—-]\s*/, "") // o sin nada delante
    .replace(/^[\s.,;:]+/, "")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/([.,;:])\1+/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Corta en la última palabra que cabe y pone puntos suspensivos. */
export function recortar(texto: string, max = LARGO.descripcion.max): string {
  const limpio = texto.replace(/\s+/g, " ").trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max - 1);
  const espacio = corte.lastIndexOf(" ");
  return `${(espacio > max * 0.6 ? corte.slice(0, espacio) : corte).replace(/[\s.,;:–—-]+$/, "")}…`;
}

/**
 * El título entero de una página: el suyo dentro de la plantilla del sitio
 * ("{titulo} · {sitio}"). Si así no cabe en lo que enseña Google, va solo el
 * de la página, que es lo que distingue a una de otra.
 */
export function tituloCompleto(titulo: string, plantilla: string, sitio: string): string {
  const propio = titulo.trim();
  if (!propio) return sitio.trim();
  const entero = rellenar(plantilla || "{titulo}", { titulo: propio, sitio });
  return entero.length > LARGO.titulo.max && propio.length >= LARGO.titulo.min ? propio : entero;
}

/* ---------------------------------------------------------------- */
/* Los ajustes                                                       */
/* ---------------------------------------------------------------- */

export type Seo = {
  nombreSitio: string;
  plantillaTitulo: string;
  descripcion: string;
  /** null: la de partida, `public/brand/compartir.jpg`. */
  imagen: FotoRemota | null;
  indexar: boolean;
  portada: { titulo: string | null; descripcion: string | null; imagen: FotoRemota | null };
  fichas: { plantillaTitulo: string; plantillaDescripcion: string };
  organizacion: { nombre: string; web: string | null; logo: string | null; redes: string[] };
  verificacion: { google: string | null; bing: string | null };
};

type MedioCms = { filename?: string | null; mimeType?: string | null; width?: number | null; height?: number | null };
type SeoCms = {
  general?: {
    nombreSitio?: string | null;
    plantillaTitulo?: string | null;
    descripcion?: string | null;
    imagen?: MedioCms | number | null;
    indexar?: boolean | null;
  } | null;
  portada?: { titulo?: string | null; descripcion?: string | null; imagen?: MedioCms | number | null } | null;
  fichas?: { plantillaTitulo?: string | null; plantillaDescripcion?: string | null } | null;
  organizacion?: {
    nombre?: string | null;
    web?: string | null;
    logo?: MedioCms | number | null;
    redes?: { enlace?: string | null }[] | null;
  } | null;
  verificacion?: { google?: string | null; bing?: string | null } | null;
};

const texto = (v: string | null | undefined) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Una foto subida al panel, con su medida (sin ella no se puede recortar). */
export function fotoDelCms(medio: unknown): FotoRemota | null {
  const m = typeof medio === "object" && medio ? (medio as MedioCms) : null;
  return m?.filename && m.mimeType?.startsWith("image/") && m.width && m.height
    ? { src: `${CMS_URL}/api/medios/file/${encodeURIComponent(m.filename)}`, width: m.width, height: m.height }
    : null;
}

function componer(cms: SeoCms | null): Seo {
  const g = cms?.general ?? {};
  return {
    nombreSitio: texto(g.nombreSitio) ?? base.general.nombreSitio,
    plantillaTitulo: texto(g.plantillaTitulo) ?? base.general.plantillaTitulo,
    descripcion: texto(g.descripcion) ?? base.general.descripcion,
    imagen: fotoDelCms(g.imagen),
    // Solo un "no" explícito esconde el sitio.
    indexar: g.indexar === false ? false : base.general.indexar,
    portada: {
      titulo: texto(cms?.portada?.titulo) ?? (texto(base.portada.titulo) || null),
      descripcion: texto(cms?.portada?.descripcion) ?? (texto(base.portada.descripcion) || null),
      imagen: fotoDelCms(cms?.portada?.imagen),
    },
    fichas: {
      plantillaTitulo: texto(cms?.fichas?.plantillaTitulo) ?? base.fichas.plantillaTitulo,
      plantillaDescripcion: texto(cms?.fichas?.plantillaDescripcion) ?? base.fichas.plantillaDescripcion,
    },
    organizacion: {
      nombre: texto(cms?.organizacion?.nombre) ?? base.organizacion.nombre,
      web: texto(cms?.organizacion?.web) ?? base.organizacion.web,
      logo: fotoDelCms(cms?.organizacion?.logo)?.src ?? null,
      redes: (cms?.organizacion?.redes ?? []).map((r) => texto(r.enlace)).filter((r): r is string => Boolean(r)),
    },
    verificacion: {
      google: texto(cms?.verificacion?.google) ?? (texto(base.verificacion.google) || null),
      bing: texto(cms?.verificacion?.bing) ?? (texto(base.verificacion.bing) || null),
    },
  };
}

let cache: { seo: Seo; hasta: number } | null = null;

export async function getSeo(): Promise<Seo> {
  if (cache && cache.hasta > Date.now()) return cache.seo;
  let cms: SeoCms | null = null;
  if (CMS_URL) {
    const respuesta = await fetch(`${CMS_URL}/api/globals/seo?depth=1`);
    // Un panel de antes de "SEO y redes sociales" no lo tiene: valen los de partida.
    if (respuesta.ok) cms = (await respuesta.json()) as SeoCms;
    else if (respuesta.status !== 404) throw new Error(`El panel respondió ${respuesta.status} al pedir el SEO`);
  }
  const seo = componer(cms);
  cache = { seo, hasta: Date.now() + 60_000 };
  return seo;
}

/* ---------------------------------------------------------------- */
/* Lo de cada página                                                 */
/* ---------------------------------------------------------------- */

export type ImagenCompartir = { url: string; width: number; height: number; alt: string };

export type Meta = {
  /** El título entero, tal cual va en `<title>`. */
  titulo: string;
  descripcion: string;
  imagen: ImagenCompartir;
  /** `profile` para la ficha de una persona; el resto, `website`. */
  tipo: "website" | "profile";
  indexar: boolean;
  /** Datos estructurados (schema.org) de la página, sin el `@context`. */
  datos: Record<string, unknown>[];
};

/** La medida de las tarjetas al compartir (Facebook, WhatsApp, LinkedIn, X). */
const ANCHO = 1200;
const ALTO = 630;

/**
 * Una imagen para compartir, recortada a 1200 × 630. `atencion` busca lo más
 * llamativo (en un retrato, la cara) en vez del centro. Pasa por el
 * optimizador como las demás: así una foto del panel se sirve desde el sitio.
 */
export async function imagenCompartir(foto: Foto | null, alt: string, atencion = false): Promise<ImagenCompartir> {
  if (!foto) return { url: "/brand/compartir.jpg", width: ANCHO, height: ALTO, alt };
  const { src } = await getImage({
    ...paraImage(foto),
    width: ANCHO,
    height: ALTO,
    fit: "cover",
    position: atencion ? "attention" : "center",
    format: "jpg",
    quality: 82,
  });
  return { url: src, width: ANCHO, height: ALTO, alt };
}

/** La portada. */
export async function metaPortada(seo: Seo): Promise<Omit<Meta, "datos">> {
  return {
    titulo: seo.portada.titulo ?? seo.nombreSitio,
    descripcion: seo.portada.descripcion ?? seo.descripcion,
    imagen: await imagenCompartir(seo.portada.imagen ?? seo.imagen, seo.nombreSitio),
    tipo: "website",
    indexar: seo.indexar,
  };
}

/** Los valores que entran en las plantillas de las fichas. */
function valoresFicha(e: Emprendedor) {
  return {
    nombre: e.nombre,
    oficio: e.emprendimiento,
    categoria: categoria(e.categoria).etiqueta,
    descripcion: e.parrafos.join(" "),
  };
}

/** La ficha de una persona. */
export async function metaFicha(e: Emprendedor, seo: Seo): Promise<Omit<Meta, "datos">> {
  const valores = valoresFicha(e);
  const deLaPagina = e.seo.titulo ?? rellenar(seo.fichas.plantillaTitulo, valores);
  const propia = e.seo.imagen;
  const retrato = e.fotoPendiente ? null : e.foto;
  return {
    titulo: tituloCompleto(deLaPagina, seo.plantillaTitulo, seo.nombreSitio),
    descripcion: e.seo.descripcion ?? recortar(rellenar(seo.fichas.plantillaDescripcion, valores)),
    imagen: propia
      ? await imagenCompartir(propia, e.nombre)
      : retrato
        ? await imagenCompartir(retrato, `Retrato de ${e.nombre}`, true)
        : await imagenCompartir(seo.imagen, seo.nombreSitio),
    tipo: "profile",
    indexar: seo.indexar && !e.seo.ocultar,
  };
}

/** Una página cualquiera con su título (la 404): la descripción y la imagen del sitio. */
export async function metaSimple(titulo: string, seo: Seo): Promise<Omit<Meta, "datos">> {
  return {
    titulo: tituloCompleto(titulo, seo.plantillaTitulo, seo.nombreSitio),
    descripcion: seo.descripcion,
    imagen: await imagenCompartir(seo.imagen, seo.nombreSitio),
    tipo: "website",
    indexar: false,
  };
}

/* ---------------------------------------------------------------- */
/* Datos estructurados (schema.org)                                  */
/* ---------------------------------------------------------------- */

const absoluta = (ruta: string, sitio: URL) => new URL(ruta, sitio).href;

/** Quién publica el sitio. Va en todas las páginas, con su `@id` para enlazarlo. */
export function datosOrganizacion(seo: Seo, sitio: URL) {
  return {
    "@type": "Organization",
    "@id": absoluta("/#organizacion", sitio),
    name: seo.organizacion.nombre,
    ...(seo.organizacion.web ? { url: seo.organizacion.web } : {}),
    logo: absoluta(seo.organizacion.logo ?? "/icon-512.png", sitio),
    ...(seo.organizacion.redes.length > 0 ? { sameAs: seo.organizacion.redes } : {}),
  };
}

/** El sitio, que Google usa para su nombre en los resultados. */
export function datosSitio(seo: Seo, sitio: URL) {
  return {
    "@type": "WebSite",
    "@id": absoluta("/#sitio", sitio),
    url: absoluta("/", sitio),
    name: seo.nombreSitio,
    description: seo.descripcion,
    inLanguage: "es-EC",
    publisher: { "@id": absoluta("/#organizacion", sitio) },
  };
}

/** La portada: la lista de personas, en el orden del sitio. */
export function datosListado(lista: Emprendedor[], sitio: URL) {
  const conFicha = lista.filter((e) => !e.fichaPendiente && !e.seo.ocultar);
  return {
    "@type": "ItemList",
    "@id": absoluta("/#emprendedores", sitio),
    numberOfItems: conFicha.length,
    itemListElement: conFicha.map((e, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: absoluta(`/emprendedores/${e.slug}/`, sitio),
      name: e.emprendimiento ? `${e.nombre} · ${e.emprendimiento}` : e.nombre,
    })),
  };
}

/**
 * La ficha: una página de perfil (Google la reconoce como tal) cuya persona
 * es quien emprende, con lo que ofrece, cómo contactarla y sus redes. Sin
 * dirección ni zona: la comunidad no se publica (`MOSTRAR_COMUNIDAD`).
 */
export function datosFicha(e: Emprendedor, meta: Omit<Meta, "datos">, sitio: URL, inicio: string) {
  const url = absoluta(`/emprendedores/${e.slug}/`, sitio);
  return [
    {
      "@type": "ProfilePage",
      "@id": url,
      url,
      name: meta.titulo,
      description: meta.descripcion,
      inLanguage: "es-EC",
      isPartOf: { "@id": absoluta("/#sitio", sitio) },
      ...(e.actualizado ? { dateModified: e.actualizado } : {}),
      breadcrumb: { "@id": `${url}#migas` },
      mainEntity: { "@id": `${url}#persona` },
    },
    {
      "@type": "Person",
      "@id": `${url}#persona`,
      name: e.nombre,
      ...(e.emprendimiento ? { jobTitle: e.emprendimiento } : {}),
      ...(e.parrafos.length > 0 ? { description: e.parrafos.join(" ") } : {}),
      ...(e.fotoPendiente ? {} : { image: absoluta(meta.imagen.url, sitio) }),
      ...(e.llamar || e.whatsapp ? { telephone: (e.telefono ?? "").replace(/\s/g, "") } : {}),
      ...(e.correo ? { email: e.correo } : {}),
      ...(e.redes.length > 0 ? { sameAs: e.redes.map((r) => r.url) } : {}),
      // Con certificado de la Escuela de Emprendimiento.
      alumniOf: { "@id": absoluta("/#organizacion", sitio) },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${url}#migas`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: inicio, item: absoluta("/", sitio) },
        { "@type": "ListItem", position: 2, name: e.nombre, item: url },
      ],
    },
  ];
}

/** Todo junto, en un solo bloque: el sitio y la organización van siempre. */
export function grafo(seo: Seo, sitio: URL, datos: Record<string, unknown>[]) {
  return { "@context": "https://schema.org", "@graph": [datosSitio(seo, sitio), datosOrganizacion(seo, sitio), ...datos] };
}
