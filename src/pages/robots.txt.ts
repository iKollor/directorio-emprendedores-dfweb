/**
 * ROBOTS.TXT: qué pueden recorrer los buscadores y dónde está el mapa del
 * sitio. Se recorre todo menos la vista previa del panel. Si en el panel se
 * esconde el sitio ("SEO y redes sociales" > General), no se le cierra la
 * puerta aquí: cada página lleva `noindex`, y para leerlo el buscador tiene
 * que poder entrar.
 */
import type { APIRoute } from "astro";
import { getSeo } from "../lib/seo";

export const GET: APIRoute = async ({ site, url }) => {
  const seo = await getSeo();
  const mapa = new URL("/sitemap.xml", site ?? url).href;
  const lineas = ["User-agent: *", "Allow: /", "Disallow: /vista-previa/", "", ...(seo.indexar ? [`Sitemap: ${mapa}`] : [])];
  return new Response(`${lineas.join("\n")}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
