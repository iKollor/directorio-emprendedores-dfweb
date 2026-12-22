/**
 * EL MAPA DEL SITIO para los buscadores: la portada y cada ficha publicada,
 * con la fecha de su último cambio en el panel y su imagen. Quedan fuera las
 * fichas en "Próximamente" (no tienen página), las que se esconden en el
 * panel ("Que Google no muestre esta ficha") y todo si se esconde el sitio.
 *
 * Se construye con el sitio, así que se actualiza al publicar. Lo anuncia
 * `robots.txt`; en Google Search Console se envía su dirección
 * (/sitemap.xml) una vez.
 */
import type { APIRoute } from "astro";
import { getEmprendedores } from "../lib/directorio";
import { getSeo, metaFicha, metaPortada } from "../lib/seo";

const escapar = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

type Entrada = { ruta: string; cambio: string | null; imagen: { url: string; titulo: string } | null };

export const GET: APIRoute = async ({ site, url }) => {
  const base = site ?? url;
  const seo = await getSeo();
  const lista = await getEmprendedores();
  const fichas = lista.filter((e) => !e.fichaPendiente && !e.seo.ocultar);

  const entradas: Entrada[] = [];
  if (seo.indexar) {
    const fechas = fichas.map((e) => e.actualizado).filter((f): f is string => Boolean(f)).sort();
    const portada = await metaPortada(seo);
    entradas.push({ ruta: "/", cambio: fechas.at(-1) ?? null, imagen: { url: portada.imagen.url, titulo: portada.titulo } });
    for (const e of fichas) {
      const meta = await metaFicha(e, seo);
      entradas.push({
        ruta: `/emprendedores/${e.slug}/`,
        cambio: e.actualizado,
        imagen: e.fotoPendiente && !e.seo.imagen ? null : { url: meta.imagen.url, titulo: meta.imagen.alt },
      });
    }
  }

  const urls = entradas.map(({ ruta, cambio, imagen }) =>
    [
      "  <url>",
      `    <loc>${escapar(new URL(ruta, base).href)}</loc>`,
      ...(cambio ? [`    <lastmod>${escapar(new Date(cambio).toISOString())}</lastmod>`] : []),
      ...(imagen
        ? [
            "    <image:image>",
            `      <image:loc>${escapar(new URL(imagen.url, base).href)}</image:loc>`,
            "    </image:image>",
          ]
        : []),
      "  </url>",
    ].join("\n"),
  );

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
