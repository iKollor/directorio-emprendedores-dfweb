/**
 * LA IMAGEN PARA COMPARTIR por defecto (1200 × 630, la medida de Facebook,
 * WhatsApp, LinkedIn y X): el azul de Diseña Futuro, el logo de la escuela
 * grande y, debajo, los de las organizaciones. Es la que sale al compartir
 * una página sin imagen propia; en el panel se cambia en "SEO y redes
 * sociales" > General.
 *
 * Sale: public/brand/compartir.jpg
 *
 * Uso: node scripts/compartir/generar.mjs
 */
import path from "node:path";
import sharp from "sharp";

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const marca = (archivo) => path.join(raiz, "public/brand", archivo);

const ANCHO = 1200;
const ALTO = 630;
const AZUL = "#4141f9";

const escuela = await sharp(marca("escuela-emprendimiento.webp")).resize({ width: 780 }).toBuffer();
const { height: altoEscuela } = await sharp(escuela).metadata();

// Los logos de abajo, cada uno con un alto según su proporción para que
// pesen lo mismo a la vista (el mismo cálculo que `muchas` en Marca.astro).
const ALTO_ORG = 64;
const orgs = await Promise.all(
  ["disena-futuro.webp", "intervalores.webp"].map(async (f) => {
    const { width, height } = await sharp(marca(f)).metadata();
    const factor = Math.min(1.75, Math.max(0.55, Math.sqrt(3.2 / (width / height))));
    return sharp(marca(f)).resize({ height: Math.round(ALTO_ORG * factor) }).toBuffer();
  }),
);
const altos = await Promise.all(orgs.map(async (b) => (await sharp(b).metadata()).height));
const anchos = await Promise.all(orgs.map(async (b) => (await sharp(b).metadata()).width));
const HUECO = 72;
const total = anchos.reduce((a, b) => a + b, 0) + HUECO * (orgs.length - 1);

const arribaEscuela = Math.round((ALTO - altoEscuela - ALTO_ORG - 70) / 2);
const arribaOrgs = arribaEscuela + altoEscuela + 70;
let x = Math.round((ANCHO - total) / 2);
const capasOrg = orgs.map((input, i) => {
  // Centrados en la misma línea.
  const capa = { input, left: x, top: arribaOrgs + Math.round((ALTO_ORG - altos[i]) / 2) };
  x += anchos[i] + HUECO;
  return capa;
});

await sharp({ create: { width: ANCHO, height: ALTO, channels: 3, background: AZUL } })
  .composite([{ input: escuela, left: Math.round((ANCHO - 780) / 2), top: arribaEscuela }, ...capasOrg])
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(marca("compartir.jpg"));

console.log("public/brand/compartir.jpg");
