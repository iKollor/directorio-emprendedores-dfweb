# Fotos de productos y servicios

Una carpeta por emprendedor, con su slug como nombre:

    src/assets/productos/kelly-cedillo/01.jpg
    src/assets/productos/kelly-cedillo/02.jpg

Se muestran en su ficha, en la sección "Su trabajo", en una tira que se
desliza de lado, ordenadas por nombre de archivo. Sin carpeta, la sección no
aparece.

Cada foto puede llevar su leyenda: un `leyendas.json` en la misma carpeta, con
el nombre de cada archivo, un título corto ("Qué se ve") y un texto opcional:

    {
      "01.jpg": { "titulo": "Cubierta metálica", "texto": "Para una casa de dos plantas." },
      "02.jpg": { "titulo": "Paredes de bloque" }
    }

- JPG o WebP, cualquier tamaño: el build genera las versiones optimizadas.
- Cada foto se muestra en la proporción estándar más cercana a la suya (16:9,
  1:1, 4:5 o 9:16), recortada desde el centro: lo importante, en medio.
- Revisar antes de subir que no aparezcan menores de edad ni datos que permitan
  ubicar el negocio o la vivienda (fachadas, letreros con dirección, placas).

Con el panel en marcha, las fotos de esta carpeta son solo la semilla: se
cargan en la ficha de cada persona al crear la base y, en un panel que ya
existía, con la migración `galeria_ejemplos`, que solo las sube a quien aún
no tenga ninguna. Después se cambian desde el panel ("Fotos de su trabajo").

Las de `jonathan-gordillo/` son de ejemplo (fotogramas de su entrevista, con
leyendas inventadas): hay que cambiarlas por fotos reales de su trabajo.
