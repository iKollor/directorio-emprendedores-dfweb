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
- Revisar antes de subir que no aparezcan menores de edad ni datos que permitan
  ubicar el negocio o la vivienda (fachadas, letreros con dirección, placas).
