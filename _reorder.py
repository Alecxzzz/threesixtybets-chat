-*- coding: utf-8 -*-
"""Quita la segunda copia de la tarjeta 'Analisis de la IA' (la que quedo abajo)."""
import io

RUTA = r"src\components\Stats.jsx"

with io.open(RUTA, "rb") as f:
    crudo = f.read()
bom = crudo.startswith(b"\xef\xbb\xbf")
texto = crudo.decode("utf-8-sig")

lineas = texto.split("\n")
marcas = [i for i, l in enumerate(lineas) if "Analisis IA - PRIORIDAD arriba" in l]
print("marcas:", marcas)
if len(marcas) != 2:
    raise SystemExit("se esperaban 2 marcas, hay %d" % len(marcas))

inicio = marcas[1]
cierre = None
for j in range(inicio, min(inicio + 60, len(lineas))):
    if lineas[j].strip() == "</div>" and lineas[j].startswith("          </div>"):
        cierre = j
        break
print("inicio", inicio, "cierre", cierre)
if cierre is None:
    raise SystemExit("no encontre el cierre")

# Quitar tambien la linea en blanco siguiente para no dejar doble hueco.
fin = cierre + 1
if fin < len(lineas) and lineas[fin].strip() == "":
    fin += 1
del lineas[inicio:fin]

salida = "\n".join(lineas)
datos = salida.encode("utf-8")
if bom:
    datos = b"\xef\xbb\xbf" + datos
with io.open(RUTA, "wb") as f:
    f.write(datos)
print("ok, lineas ahora:", len(lineas))
