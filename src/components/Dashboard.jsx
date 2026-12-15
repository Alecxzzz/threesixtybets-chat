import { useEffect, useMemo, useState } from "react";
import {
  fetchDashboard,
  resolvePicks,
  generateDashboard,
  analizarPendientes,
  toggleFavoritoPick,
  fetchFavoritosPicks,
} from "../services/api";
import PagosAceptados from "./PagosAceptados";
import LiveScoresWidget from "./LiveScoresWidget";
import { Card } from "./ui/card";
import { Badge } from "./ui/badge";
import { Progress } from "./ui/progress";

/**
 * Dashboard - pagina principal de 3SIXTYBETS.
 * Hero + stats + efectividad + tabs (Pronosticos del dia / Acertados)
 * + tarjetas de picks con badges. Auto-refresco cada 60 s.
 */

function ConfianzaBadge({ confianza }) {
  if (confianza === "ALTA") return <Badge variant="fuego">🔥 Bomba</Badge>;
  if (confianza === "MEDIA") return <Badge variant="valor">⭐ Valor</Badge>;
  if (confianza === "BAJA") return <Badge variant="suave">Riesgo</Badge>;
  return null;
}

/**
 * Boton de favorito (estrella) de un pronostico.
 * El estado se refleja al instante (optimista) y se revierte si el backend
 * responde con error, para que la UI nunca mienta sobre lo guardado.
 */
function FavoritoBoton({ activo, onToggle, cargando }) {
  return (
    <button
      type="button"
      className={`dp-fav${activo ? " es-fav" : ""}`}
      onClick={(ev) => {
        ev.stopPropagation();
        onToggle();
      }}
      disabled={cargando}
      title={activo ? "Quitar de favoritos" : "Guardar en favoritos"}
      aria-label={activo ? "Quitar de favoritos" : "Guardar en favoritos"}
      aria-pressed={!!activo}
    >
      {activo ? "★" : "☆"}
    </button>
  );
}

/* Escudo del equipo para la carta de parlay: usa el logo real (ESPN CDN si
   falta) y solo cae al texto del codigo si la imagen no carga. */
const ESPN_CODE = {
  NOP: "no", NYK: "ny", GSW: "gs", SAS: "sa", UTA: "utah", WAS: "wsh",
  BKN: "bkn", CHA: "cha", PHO: "phx", JAX: "jax", LVR: "lv", LAR: "lar",
};

function EscudoEquipo({ equipo, liga }) {
  const [intento, setIntento] = useState(0);
  const codigo = String(equipo?.codigo || "").trim();
  const ligaBase = String(liga || "").toLowerCase();
  const codeEspn = ESPN_CODE[codigo.toUpperCase()] || codigo.toLowerCase();
  const candidatos = [
    equipo?.logo,
    ["nba", "nfl", "mlb", "nhl"].includes(ligaBase) && codigo
      ? `https://a.espncdn.com/i/teamlogos/${ligaBase}/500/${codeEspn}.png`
      : null,
  ].filter(Boolean);
  const url = candidatos[intento];
  if (url) {
    return (
      <img
        key={url}
        className="dp-logo"
        src={url}
        alt=""
        loading="lazy"
        onError={() => setIntento((n) => n + 1)}
      />
    );
  }
  return <span className="dp-logo dp-logo-fallback">{(codigo || "?").slice(0, 3)}</span>;
}

/* Cuota REAL del bookmaker: el backend la guarda como texto dentro de
   stats ("Cuota real: 1.7334 (menor = mas probable)"). Si solo existe una
   cuota ESTIMADA, NO se muestra ningun numero: cuotas inventadas fuera. */
function cuotaRealPick(p) {
  if (Array.isArray(p.stats)) {
    const linea = p.stats.find((s) => /^Cuota real:/i.test(String(s).trim()));
    const m = linea && String(linea).match(/Cuota real:\s*([0-9]+(?:[.,][0-9]+)?)/i);
    if (m) {
      const v = parseFloat(m[1].replace(",", "."));
      if (Number.isFinite(v) && v > 1) return v;
    }
    if (p.stats.some((s) => /^Cuota estimada:/i.test(String(s).trim()))) {
      return null;
    }
  }
  const v = Number(p.odds);
  return Number.isFinite(v) && v > 0 ? v : null;
}

/* Confianza en % para la barra de la tarjeta. El backend guarda ALTA/MEDIA/
   BAJA; si algun dia manda un numero, se respeta. */
function confianzaPick(p) {
  const c = String(p.confidence || "").trim().toUpperCase();
  if (c === "ALTA") return 82;
  if (c === "MEDIA") return 64;
  if (c === "BAJA") return 45;
  const n = Number(p.confidence);
  if (Number.isFinite(n) && n > 0 && n <= 100) return Math.round(n);
  return null;
}

/* Confianza en % del parlay de Linemate. Usa el pct mas bajo de sus senales
   (todos los picks del parlay se han cumplido al menos ese % de las veces).
   Si no hay senales con pct, usa la probabilidad implicita de la cuota final. */
function confianzaParlay(pl, total) {
  const directa = Number(pl?.confianza);
  if (Number.isFinite(directa) && directa > 0 && directa <= 100) {
    return Math.round(directa);
  }
  const pcts = (pl?.senales || [])
    .map((s) => parseInt(String(s?.pct || "").replace(/[^0-9]/g, ""), 10))
    .filter((n) => Number.isFinite(n) && n > 0 && n <= 100);
  if (pcts.length) return Math.min(...pcts);
  return total && total > 1 ? Math.round(100 / total) : null;
}

/* Forma V/E/D de cada equipo. Acepta los dos formatos que guarda el backend:
   - "Forma <equipo>: V V E D V"           (picks nuevos)
   - "Motor ESPN (ultimos 5) <equipo>: G 3-2 vs X; P 0-2 vs Y; E 1-1 vs Z"
   (G=ganó, P=perdió, E=empató). Se conserva el detalle para el tooltip. */
function formaPick(p) {
  if (!Array.isArray(p.stats)) return [];
  const salida = [];
  const vistos = new Set();
  for (const raw of p.stats) {
    const s = String(raw).trim();
    let m = s.match(/^Forma\s+(.+?):\s*([VED\s]+)$/i);
    if (m) {
      const chips = m[2].toUpperCase().split(/\s+/).filter(Boolean).slice(0, 5);
      if (chips.length && !vistos.has(m[1])) {
        vistos.add(m[1]);
        salida.push({ nombre: m[1], chips, partidos: [] });
      }
      continue;
    }
    m = s.match(/^Motor ESPN \(ultimos 5\)\s+(.+?):\s*(.+)$/i);
    if (m && !/sin datos/i.test(m[2])) {
      const partes = m[2].split(";").map((x) => x.trim()).filter(Boolean);
      const chips = partes
        .map((x) => x.charAt(0).toUpperCase())
        .filter((c) => c === "G" || c === "P" || c === "E")
        .map((c) => (c === "G" ? "V" : c === "P" ? "D" : "E"))
        .slice(0, 5);
      if (chips.length && !vistos.has(m[1])) {
        vistos.add(m[1]);
        salida.push({ nombre: m[1], chips, partidos: partes });
      }
    }
  }
  return salida;
}

/* Explicacion del pick. Preferimos el rationale del modelo; si no existe,
   usamos el stat mas largo (suele ser el argumento, no una cifra suelta). */
function razonamientoPick(p) {
  const rationale = String(p.rationale || "").trim();
  if (rationale) return rationale;
  return (
    (p.stats || [])
      .map((s) => String(s).trim())
      .filter(
        (s) =>
          s.length > 70 &&
          !/^(Motor ESPN|Forma |Cuota real:|Cuota estimada:)/i.test(s)
      )
      .sort((a, b) => b.length - a.length)[0] || ""
  );
}

/* Stats del pick sin las lineas que ya viven en el hero o en la forma.
   Las lineas "Motor ESPN ...: sin datos" y las que ya se convirtieron en
   chips V/E/D no se muestran como texto. */
function statsPick(p) {
  if (!Array.isArray(p.stats)) return [];
  const rationale = String(p.rationale || "").trim().toLowerCase();
  const hayForma = formaPick(p).length > 0;
  return p.stats
    .map((s) => String(s).trim())
    .filter((s) => {
      if (!s) return false;
      if (/^(Cuota real:|Cuota estimada:|Mercado:|Selecci[oó]n:|Forma )/i.test(s)) {
        return false;
      }
      if (/^Motor ESPN/i.test(s) && (hayForma || /sin datos/i.test(s))) {
        return false;
      }
      return s.toLowerCase() !== rationale;
    });
}

/* Cuerpo informativo de la tarjeta: mercado/pick/cuota/confianza + porque +
   forma reciente + stats del motor. */
function DetallePick({ p }) {
  const conf = confianzaPick(p);
  const cuota = cuotaRealPick(p);
  const forma = formaPick(p);
  const razon = razonamientoPick(p);
  const stats = statsPick(p);

  return (
    <>
      <div className="dp-hero">
        <div className="dp-hero-row">
          <span className="dp-hero-k">Mercado</span>
          <span className="dp-hero-v">{p.titulo || p.market || "—"}</span>
        </div>
        <div className="dp-hero-row">
          <span className="dp-hero-k">Pick</span>
          <span className="dp-hero-v dp-hero-pick">
            {p.porque || p.selection || "—"}
          </span>
        </div>
        <div className="dp-hero-metrics">
          <div className="dp-metric">
            <span className="dp-metric-k">Cuota</span>
            <span className="dp-metric-v dp-metric-cuota">
              {cuota != null ? cuota.toFixed(2) : "—"}
            </span>
          </div>
          <div className="dp-metric">
            <span className="dp-metric-k">Confianza</span>
            <span className="dp-metric-v">{conf != null ? `${conf}%` : "—"}</span>
          </div>
          {conf != null && (
            <div className="dp-conf-bar" aria-hidden="true">
              <span style={{ width: `${conf}%` }} />
            </div>
          )}
        </div>
      </div>

      {razon && (
        <div className="dp-porque">
          <span className="dp-seccion-titulo">Por qué</span>
          <p>{razon}</p>
        </div>
      )}

      {forma.length > 0 && (
        <div className="dp-forma">
          <span className="dp-seccion-titulo">Últimos 5</span>
          {forma.map((f) => {
            // Asignar el logo del equipo (away/home) segun el nombre del pick.
            const logoUrl =
              f.nombre === p.awayName
                ? p.awayLogo
                : f.nombre === p.homeName
                  ? p.homeLogo
                  : null;
            return (
              <div
                className="dp-forma-fila"
                key={f.nombre}
                title={
                  f.partidos && f.partidos.length
                    ? `${f.nombre} · ${f.partidos.join(" · ")}`
                    : f.nombre
                }
              >
                {logoUrl ? (
                  <img
                    className="dp-forma-logo"
                    src={logoUrl}
                    alt=""
                    loading="lazy"
                  />
                ) : (
                  <span className="dp-forma-equipo dp-forma-equipo-fallback">
                    {f.nombre}
                  </span>
                )}
                <span className="dp-forma-chips">
                  {f.chips.map((c, i) => (
                    <span
                      key={`${f.nombre}-${i}`}
                      className={`dp-form-chip ${c === "V" ? "es-v" : c === "E" ? "es-e" : "es-d"}`}
                    >
                      {c}
                    </span>
                  ))}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {stats.length > 0 && (
        <ul className="dp-stats">
          {stats.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      )}
    </>
  );
}

/* Texto del pick listo para compartir (copiar o WhatsApp). */
function textoPick(p) {
  const lineas = [
    p.tier === "GOLDEN PICK" ? "GOLDEN PICK 3SIXTYBETS" : "Pick 3SIXTYBETS",
    p.eventName || [p.awayName, "vs", p.homeName].filter(Boolean).join(" "),
    `Mercado: ${p.titulo || p.market || "?"}`,
    `Seleccion: ${p.porque || p.selection || "?"}`,
  ];
  const cuota = cuotaRealPick(p);
  if (cuota) lineas.push(`Cuota: ${cuota.toFixed(2)}`);
  if (p.tier === "GOLDEN PICK") lineas.push("Doble verificado por los servidores.");
  return lineas.join("\n");
}

function esGolden(p) {
  return (
    p.golden === true ||
    (p.tier || "") === "GOLDEN PICK" ||
    (p.odds != null && Number(p.odds) >= 1.35 && Number(p.odds) <= 1.4)
  );
}

function wrapCarta(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = t;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

/** Carga un logo sin romper la carta si la imagen falla. */
function cargarImagen(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    // ESPN manda "Access-Control-Allow-Origin: *": se puede dibujar en canvas.
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Logo circular, igual que .dp-logo en la tarjeta. */
function dibujarLogo(ctx, img, x, y, tam) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + tam / 2, y + tam / 2, tam / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = "rgba(184, 92, 66, 0.07)";
  ctx.fillRect(x, y, tam, tam);
  if (img) {
    const escala = Math.max(tam / img.width, tam / img.height);
    const w = img.width * escala;
    const h = img.height * escala;
    ctx.drawImage(img, x + (tam - w) / 2, y + (tam - h) / 2, w, h);
  } else {
    ctx.fillStyle = "rgba(184, 92, 66, 0.4)";
    ctx.font = "700 40px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("?", x + tam / 2, y + tam / 2 + 14);
    ctx.textAlign = "left";
  }
  ctx.restore();
}

/** Pill (badge) con el mismo look que .dp-badge del dashboard. */
function dibujarPill(ctx, x, y, texto, fondo, color, borde) {
  ctx.font = "800 30px system-ui, sans-serif";
  const w = ctx.measureText(texto).width + 54;
  const h = 62;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, h / 2);
  else ctx.rect(x, y, w, h);
  ctx.fillStyle = fondo;
  ctx.fill();
  if (borde) {
    ctx.strokeStyle = borde;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.fillText(texto, x + w / 2, y + h / 2 + 11);
  ctx.textAlign = "left";
  return w;
}

/**
 * Carta para compartir: replica la tarjeta del dashboard (badges, equipos con
 * logo, mercado, seleccion, cuota y bullets de stats).
 */
async function dibujarCartaPick(p) {
  const golden = esGolden(p);
  const W = 1080;
  const H = 1400;
  const acento = golden ? "#B85C42" : "#6F8F7A";
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  // Fondo: mismo degradado que .dash-pick / .pick-golden
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, golden ? "#EFDCD2" : "#FFFFFF");
  bg.addColorStop(1, "#FFFFFF");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  if (golden) {
    const glow = ctx.createLinearGradient(0, 0, 0, 560);
    glow.addColorStop(0, "rgba(184, 92, 66, 0.16)");
    glow.addColorStop(1, "rgba(184, 92, 66, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, 560);
  }
  ctx.strokeStyle = golden ? "rgba(184, 92, 66, 0.75)" : "rgba(111, 143, 122, 0.45)";
  ctx.lineWidth = 8;
  ctx.strokeRect(16, 16, W - 32, H - 32);

  // Cabecera de marca
  ctx.textAlign = "center";
  ctx.fillStyle = acento;
  ctx.font = "900 46px system-ui, sans-serif";
  ctx.fillText("3SIXTYBETS", W / 2, 120);
  ctx.fillStyle = "rgba(184, 92, 66, 0.7)";
  ctx.font = "600 28px system-ui, sans-serif";
  ctx.fillText("SPORTS BETTING INTELLIGENCE", W / 2, 162);

  // Badges (los mismos de la tarjeta: confianza, GOLDEN, verificado)
  const pillOro = ctx.createLinearGradient(0, 0, 300, 0);
  pillOro.addColorStop(0, "#F2DACD");
  pillOro.addColorStop(1, "#B85C42");
  const pills = [];
  if (p.confidence === "ALTA")
    pills.push(["🔥 BOMBA", "rgba(184, 92, 66, 0.16)", "#DDE7DE", "rgba(184, 92, 66, 0.45)"]);
  else if (p.confidence === "MEDIA")
    pills.push(["⭐ VALOR", "rgba(111, 143, 122, 0.16)", "#DDE7DE", "rgba(111, 143, 122, 0.45)"]);
  else if (p.confidence === "BAJA")
    pills.push(["RIESGO", "rgba(184, 92, 66, 0.14)", "#B85C42", "rgba(184, 92, 66, 0.45)"]);
  if (golden) pills.push(["GOLDEN PICK", pillOro, "#241D20", "#B85C42"]);
  if (p.verificado >= 2)
    pills.push(["x2 VERIFICADO", "rgba(111, 143, 122, 0.16)", "#6F8F7A", "rgba(111, 143, 122, 0.45)"]);
  if (p.result === "ACIERTO")
    pills.push(["✓ ACERTADO", "rgba(111, 143, 122, 0.16)", "#6F8F7A", "rgba(111, 143, 122, 0.45)"]);
  let anchoPills = 0;
  for (const pl of pills) {
    ctx.font = "800 30px system-ui, sans-serif";
    anchoPills += ctx.measureText(pl[0]).width + 54 + 14;
  }
  let px = (W - (anchoPills - 14)) / 2;
  for (const pl of pills) {
    px += dibujarPill(ctx, px, 214, pl[0], pl[1], pl[2], pl[3]) + 14;
  }

  // Filas de equipos con logo (igual que .dp-evento)
  const logos = await Promise.all([cargarImagen(p.awayLogo), cargarImagen(p.homeLogo)]);
  let y = 336;
  const filas = [
    { nombre: p.awayName || p.eventName || "", logo: logos[0] },
    { nombre: p.homeName || "", logo: logos[1] },
  ];
  for (const fila of filas) {
    dibujarLogo(ctx, fila.logo, 92, y, 96);
    ctx.fillStyle = "#241D20";
    ctx.font = "800 46px system-ui, sans-serif";
    const lineas = wrapCarta(ctx, fila.nombre, W - 320);
    lineas.forEach((l, i) => ctx.fillText(l, 216, y + 62 + i * 52));
    y += Math.max(132, 46 + lineas.length * 52);
  }

  // Mercado (titulo del pick)
  ctx.textAlign = "center";
  ctx.fillStyle = "#7E7176";
  ctx.font = "700 36px system-ui, sans-serif";
  const mercLines = wrapCarta(ctx, p.titulo || p.market || "", W - 200);
  mercLines.forEach((l, i) => ctx.fillText(l, W / 2, y + 24 + i * 48));
  y += 24 + mercLines.length * 48 + 44;

  // Seleccion destacada
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 54px system-ui, sans-serif";
  const selLines = wrapCarta(ctx, p.porque || p.selection || "", W - 200);
  selLines.forEach((l, i) => ctx.fillText(l, W / 2, y + i * 66));
  y += (selLines.length - 1) * 66 + 40;

  // Cuota grande (como el chip .dp-cuota de la tarjeta)
  y += 34;
  ctx.fillStyle = "rgba(184, 92, 66, 0.65)";
  ctx.font = "800 32px system-ui, sans-serif";
  ctx.fillText("CUOTA", W / 2, y);
  ctx.fillStyle = "#6F8F7A";
  ctx.font = "900 132px system-ui, sans-serif";
  const cuotaCarta = cuotaRealPick(p);
  ctx.fillText(cuotaCarta != null ? cuotaCarta.toFixed(2) : "-", W / 2, y + 128);
  ctx.fillStyle = "rgba(184, 92, 66, 0.75)";
  ctx.font = "600 30px system-ui, sans-serif";
  ctx.fillText(
    golden ? "GOLDEN PICK · rango 1.35-1.40" : "Seleccionada por 3SIXTYBETS AI",
    W / 2,
    y + 176
  );
  y += 232;

  // Bullets de estadisticas (los .dp-stats de la tarjeta)
  const statsCarta = statsPick(p);
  if (statsCarta.length) {
    ctx.textAlign = "left";
    ctx.font = "600 30px system-ui, sans-serif";
    for (const stat of statsCarta.slice(0, 4)) {
      if (y > H - 240) break; // no invadir el pie de la carta
      ctx.fillStyle = "#6F8F7A";
      ctx.beginPath();
      ctx.arc(108, y - 10, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#241D20";
      const lineas = wrapCarta(ctx, stat, W - 260);
      lineas.forEach((l, i) => ctx.fillText(l, 140, y + i * 42));
      y += Math.max(48, lineas.length * 42 + 8);
    }
    ctx.textAlign = "center";
  }

  // Pie: deporte + fecha y aviso legal
  ctx.fillStyle = "rgba(184, 92, 66, 0.6)";
  ctx.font = "700 30px system-ui, sans-serif";
  ctx.fillText(
    `${p.sportLabel || ""}${p.league ? ` · ${p.league}` : ""}${p.fechaLabel ? ` · ${p.fechaLabel}` : ""}`,
    W / 2,
    H - 150
  );
  ctx.fillStyle = "rgba(184, 92, 66, 0.45)";
  ctx.font = "600 26px system-ui, sans-serif";
  ctx.fillText("3SIXTYBETS · Juega responsablemente · +18", W / 2, H - 90);
  return canvas;
}

async function compartirPick(ev, p) {
  ev.stopPropagation();
  try {
    const canvas = await dibujarCartaPick(p);
    const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
    const nombre = `pick-3sixtybets-${String(p.eventName || p.id || "pick").replace(/[^\w-]+/g, "-").slice(0, 40)}.png`;
    if (blob && navigator.canShare) {
      const file = new File([blob], nombre, { type: "image/png" });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Pick 3SIXTYBETS", text: textoPick(p) });
        return;
      }
    }
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nombre;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      try {
        await navigator.clipboard.writeText(textoPick(p));
      } catch { /* sin portapapeles */ }
      ev.currentTarget && (ev.currentTarget.textContent = "✓ Foto descargada");
      setTimeout(() => {
        const btn = document.getElementById(`share-${p.id}`);
        if (btn) btn.textContent = "📸 Compartir carta";
      }, 1800);
      return;
    }
  } catch (e) {
    if (e && e.name === "AbortError") return;
  }
  const t = textoPick(p);
  try {
    if (navigator.share) {
      await navigator.share({ title: "Pick 3SIXTYBETS", text: t });
      return;
    }
  } catch { /* cancelado: no hacer nada */ }
  try {
    if (ev.shiftKey) {
      window.open(`https://wa.me/?text=${encodeURIComponent(t)}`, "_blank");
      return;
    }
    await navigator.clipboard.writeText(t);
    ev.currentTarget && (ev.currentTarget.textContent = "✓ Copiado");
    setTimeout(() => {
      const btn = document.getElementById(`share-${p.id}`);
      if (btn) btn.textContent = "📸 Compartir carta";
    }, 1800);
  } catch {
    window.open(`https://wa.me/?text=${encodeURIComponent(t)}`, "_blank");
  }
}

function GoldenBadge({ p }) {
  if (!esGolden(p)) return null;
  return <Badge variant="gold">GOLDEN PICK</Badge>;
}

function RingEfectividad({ porcentaje }) {
  const radio = 34;
  const circ = 2 * Math.PI * radio;
  const offset = circ * (1 - Math.min(porcentaje, 100) / 100);
  return (
    <div className="dash-ring">
      <svg width="86" height="86" viewBox="0 0 86 86">
        <circle cx="43" cy="43" r={radio} className="ring-fondo" />
        <circle
          cx="43"
          cy="43"
          r={radio}
          className="ring-progreso"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform="rotate(-90 43 43)"
        />
      </svg>
      <span className="dash-ring-num">{porcentaje}%</span>
    </div>
  );
}

/** Etiqueta inteligente: Hoy / Manana HH:MM / dia de la semana. */
function etiquetaFecha(eventDate) {
  if (!eventDate) return "Hoy";
  const d = new Date(eventDate);
  if (isNaN(d)) return "Hoy";
  const hoy = new Date();
  const dias = Math.floor(
    (new Date(d.getFullYear(), d.getMonth(), d.getDate()) -
      new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 86400000
  );
  const hora = d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  if (dias === 0) return `Hoy ${hora}`;
  if (dias === 1) return `Mañana ${hora}`;
  if (dias > 1 && dias < 7)
    return `${d.toLocaleDateString("es-ES", { weekday: "long" })} ${hora}`;
  return d.toLocaleDateString("es-ES", { day: "2-digit", month: "short" });
}

/** Skeleton premium mientras carga el dashboard. */
function DashboardSkeleton() {
  return (
    <div className="dashboard">
      <div className="sk sk-hero shimmer" />
      <div className="dash-stats-row">
        <div className="sk sk-kpi shimmer" />
        <div className="sk sk-kpi shimmer" />
        <div className="sk sk-kpi shimmer" />
      </div>
      <div className="sk sk-efect shimmer" />
      <div className="sk sk-tabs shimmer" />
      <div className="dash-picks">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="dash-pick">
            <div className="sk sk-badge shimmer" />
            <div className="sk sk-linea shimmer" style={{ width: "85%" }} />
            <div className="sk sk-linea shimmer" style={{ width: "70%" }} />
            <div className="sk sk-linea shimmer" style={{ width: "55%" }} />
            <div className="sk sk-linea shimmer" style={{ width: "45%" }} />
          </div>
        ))}
      </div>
      <div className="dash-cargando">
        <span className="dash-spinner" />
        <span>Analizando partidos y calculando valor con IA...</span>
      </div>
    </div>
  );
}

/** Texto del avance del trabajo de generacion (el servidor lo reporta). */
function textoProgreso(p) {
  const hecho = p?.hecho ?? 0;
  const total = p?.total ?? 0;
  if (!total) {
    return "⏳ Recopilando partidos en el servidor… puede tardar varios minutos.";
  }
  const fase = p?.fase === "datos" ? "Recopilando datos (ESPN + cuotas)" : "Generando picks";
  const generados = p?.generados ?? 0;
  return `⏳ ${fase}: ${hecho}/${total} partidos | ${generados} picks generados`;
}

export default function Dashboard({ session, onIrACreditos }) {
  const [data, setData] = useState(null);
  const [vista, setVista] = useState("dia"); // "dia" | "acertados"
  const [error, setError] = useState(null);
  const [adminAccion, setAdminAccion] = useState(""); // "" | "resolve" | "revisar" | "generate"
  const [adminMsg, setAdminMsg] = useState(null); // { tipo: "ok"|"err", texto }
  // Favoritos: set de ids de pronosticos guardados por el usuario.
  const [favoritos, setFavoritos] = useState(() => new Set());
  const [favCargando, setFavCargando] = useState({}); // { pickId: true }
  const [filtroDeporte, setFiltroDeporte] = useState("todos");
  const [filtroEstado, setFiltroEstado] = useState("todos");

  useEffect(() => {
    let alive = true;
    const cargar = () =>
      fetchDashboard(session)
        .then((d) => alive && (setData(d), setError(null)))
        .catch((e) => alive && setError(e.message));
    cargar();
    const intervalo = setInterval(cargar, 60000);
    return () => {
      alive = false;
      clearInterval(intervalo);
    };
  }, [session]);

  // Favoritos del usuario: se cargan una vez y se actualizan al alternar.
  useEffect(() => {
    let alive = true;
    const cargarFavs = async () => {
      try {
        const r = await fetchFavoritosPicks(session);
        if (!alive) return;
        const ids = new Set((r?.favoritos || []).map((f) => String(f.ref_id)));
        setFavoritos(ids);
      } catch {
        /* sin sesion o sin favorites: la estrella simplemente no marca nada */
      }
    };
    cargarFavs();
    return () => {
      alive = false;
    };
  }, [session]);

  /** Alterna el favorito de un pronostico (optimista, revierte si falla). */
  const alternarFavorito = async (p) => {
    const id = String(p.id);
    const estaba = favoritos.has(id);
    // Optimista: se refleja al instante.
    setFavoritos((actual) => {
      const nuevo = new Set(actual);
      if (estaba) nuevo.delete(id);
      else nuevo.add(id);
      return nuevo;
    });
    setFavCargando((actual) => ({ ...actual, [id]: true }));
    try {
      const r = await toggleFavoritoPick(session, id);
      // El backend es la fuente de verdad: se synca con lo que devolvio.
      setFavoritos((actual) => {
        const nuevo = new Set(actual);
        if (r?.favorito) nuevo.add(id);
        else nuevo.delete(id);
        return nuevo;
      });
    } catch (e) {
      // Revierte el cambio optimista.
      setFavoritos((actual) => {
        const nuevo = new Set(actual);
        if (estaba) nuevo.add(id);
        else nuevo.delete(id);
        return nuevo;
      });
    } finally {
      setFavCargando((actual) => {
        const nuevo = { ...actual };
        delete nuevo[id];
        return nuevo;
      });
    }
  };

  // ===== Acciones del panel admin (solo rol admin; el backend re-valida) =====
  const esAdmin = session?.user?.role === "admin";

  const accionAdmin = async (accion, trabajo, resumen) => {
    setAdminAccion(accion);
    setAdminMsg(null);
    try {
      const r = await trabajo();
      setAdminMsg({ tipo: "ok", texto: resumen(r) });
      const d = await fetchDashboard(session); // refrescar picks/resultados
      setData(d);
    } catch (e) {
      setAdminMsg({ tipo: "err", texto: e.message });
    } finally {
      setAdminAccion("");
    }
  };

  // ===== Botón 1: Analizar y generar picks =====
  // Genera picks nuevos para el día y luego analiza los pendientes con el
  // analista dedicado (probabilidad justa + edge + EV).
  const adminAnalizarGenerar = async () => {
    setAdminAccion("analizar");
    setAdminMsg(null);
    try {
      // El trabajo corre en segundo plano en el servidor y puede tardar
      // varios minutos: sin este aviso el boton bloqueado parece colgado.
      setAdminMsg({ tipo: "ok", texto: "⏳ Generando y analizando en el servidor… puede tardar varios minutos." });
      // El servidor reporta el avance (partidos hechos, picks generados): asi
      // el panel se mueve en vez de quedarse minutos con el mismo texto.
      const g = await generateDashboard(session, 120, true, (progreso) => {
        setAdminMsg({ tipo: "ok", texto: textoProgreso(progreso) });
      });
      const a = await analizarPendientes(session, { limite: 12 });
      const s = a?.resumen ?? {};
      // El modelo cuantitativo cubre FÚTBOL (Poisson de goles) y NBA (normal
      // sobre puntos, con la misma base de ESPN). Si hoy solo hay picks de
      // otros deportes, "Analizados" sale 0 y parece un fallo: se explica.
      const nota = (s.analizados ?? 0) === 0
        ? "\nℹ️ El analista modela FÚTBOL y NBA: no hay picks pendientes de esos deportes ahora mismo."
        : "";
      setAdminMsg({
        tipo: "ok",
        texto:
          "✅ Picks generados y pendientes analizados\n" +
          `Generados: ${g?.generados ?? 0} | Analizados: ${s.analizados ?? 0} (fútbol y NBA)\n` +
          `✅ VALOR: ${s.valor ?? 0} | ➖ NEUTRO: ${s.neutro ?? 0} | ❌ EVITAR: ${s.evitar ?? 0}\n` +
          `Sin modelo: ${s.no_modelables ?? 0} | sin datos: ${s.sin_datos ?? 0}` +
          (s.ev_promedio_pct !== undefined ? ` | EV medio: ${s.ev_promedio_pct}%` : "") +
          nota +
          "\n\n" + (a?.texto ?? ""),
      });
      const d = await fetchDashboard(session);
      setData(d);
    } catch (e) {
      setAdminMsg({ tipo: "err", texto: e.message });
    } finally {
      setAdminAccion("");
    }
  };

  // ===== Botón 2: Verificar y resolver resultados =====
  // Resuelve los picks pendientes contra el marcador real (ESPN -> FotMob ->
  // odds-api). anular=false A PROPOSITO: verificar no debe destruir nada. Antes
  // se mandaba anular=true y los picks de partidos AUN EN JUEGO (recien
  // generados) acababan ANULADOS y desaparecian del dashboard. El backend
  // ademas solo toca partidos YA TERMINADOS.
  const adminResolverTodos = async () => {
    setAdminAccion("resolve");
    setAdminMsg(null);
    try {
      setAdminMsg({ tipo: "ok", texto: "⏳ Verificando resultados en el servidor… puede tardar varios minutos." });
      const r = await resolvePicks(session, { limite: 100, anular: false });
      // "Sin datos" NO es un fallo del boton: es que la fuente no tiene ese
      // partido (torneos ya cerrados, dobles de tenis) o el mercado no es
      // verificable con el marcador (fumbles, primer juego al saque...). Esos
      // picks se quedan PENDIENTE, nunca se anulan desde aqui.
      const nota = (r?.sin_datos ?? 0) > 0
        ? "\nℹ️ 'Sin datos' = la fuente no tiene ese partido/marcador (o el mercado no se puede comprobar). Siguen PENDIENTE."
        : "";
      setAdminMsg({
        tipo: "ok",
        texto:
          `📋 Pendientes revisados: ${r?.total_pendientes ?? 0}\n` +
          `✅ Picks resueltos: ${r?.resueltos ?? 0}\n` +
          `⏳ Aun en juego / sin marcador final: ${r?.en_juego ?? 0}\n` +
          `🚫 Sin datos: ${r?.sin_datos ?? 0}` +
          // Los mercados no verificables no se intentan; se informan aparte
          // para que la cuenta cuadre (antes 32 = 3 + 10 y faltaban 19).
          ((r?.omitidos ?? 0) > 0 ? `\n⏭️ Omitidos (mercado no verificable): ${r.omitidos}` : "") +
          ((r?.purgados ?? 0) > 0
            ? `\n🗑️ Purgados (+72h sin poder verificarse): ${r.purgados}`
            : "") +
          nota + "\n" +
          JSON.stringify(r?.detalle ?? [], null, 1),
      });
      const d = await fetchDashboard(session);
      setData(d);
    } catch (e) {
      setAdminMsg({ tipo: "err", texto: e.message });
    } finally {
      setAdminAccion("");
    }
  };

  const stats = data?.stats;

  // Efectividad de HOY (coherente con los KPIs); si hoy no hay resueltos,
  // se muestra la historica etiquetada como tal.
  const efectividadHoy = stats?.efectividad_hoy;
  const efectividadHist = useMemo(() => {
    if (!stats?.historico_resueltos) return null;
    return Math.round((stats.historico_aciertos / stats.historico_resueltos) * 100);
  }, [stats]);

  const usarHoy = efectividadHoy !== null && efectividadHoy !== undefined;
  const porcentaje = usarHoy ? efectividadHoy : efectividadHist || 0;
  const resueltosMostrar = usarHoy ? stats.resueltos_hoy : stats?.historico_resueltos || 0;
  // Coherencia: en modo HOY, aciertos de HOY (los de ayer no entran en el
  // denominador de resueltos_hoy; mostrarlos aqui daba "14 de 6").
  // Si el backend no trae aciertos_hoy, se deduce de efectividad_hoy y
  // resueltos_hoy (nunca del total acumulado de acertados: daba "76 de 4").
  const aciertosMostrar = usarHoy
    ? (stats.aciertos_hoy ?? Math.round(((efectividadHoy || 0) / 100) * (stats.resueltos_hoy || 0)))
    : stats?.historico_aciertos || 0;

  // GOLDEN PICK primero, luego el resto por orden de generacion. IMPORTANTE:
  // este useMemo va ANTES de los return tempranos (reglas de hooks de React).
  const picks = useMemo(() => {
    const base =
      (vista === "dia" ? data?.pronosticos_del_dia : data?.pronosticos_acertados) || [];
    return [...base].sort((a, b) => {
      if (esGolden(a) && !esGolden(b)) return -1;
      if (!esGolden(a) && esGolden(b)) return 1;
      return 0;
    });
  }, [data, vista]);

  if (error)
    return <div className="dash-error">⚠️ No se pudo cargar el dashboard: {error}</div>;
  if (!data) return <DashboardSkeleton />;

  const scrollPicks = (dir) => {
    document.getElementById("dash-picks-track")?.scrollBy({ left: dir * 320, behavior: "smooth" });
  };

  const fmtCuotaLeg = (leg) => {
    const dec = Number(leg?.cuota_decimal);
    if (Number.isFinite(dec) && dec > 1) return dec.toFixed(2);
    return leg?.cuota != null ? String(leg.cuota) : "—";
  };
  const cuotaDecimalLeg = (leg) => {
    const dec = Number(leg?.cuota_decimal);
    if (Number.isFinite(dec) && dec > 1) return dec;
    const am = Number(leg?.cuota);
    if (!Number.isFinite(am) || am === 0) return null;
    if (Math.abs(am) >= 100) return am < 0 ? 1 + 100 / Math.abs(am) : 1 + am / 100;
    return am > 1 ? am : null;
  };
  const cuotaTotalParlay = (pl) => {
    const dada = Number(pl?.cuota_total);
    if (Number.isFinite(dada) && dada > 1) return dada;
    const legs = pl?.piernas || [];
    if (!legs.length) return null;
    let total = 1;
    for (const leg of legs) {
      const c = cuotaDecimalLeg(leg);
      if (c == null) return null;
      total *= c;
    }
    return total > 1 ? total : null;
  };
  const compartirParlay = async (ev, pl, total, conf) => {
    ev.stopPropagation();
    const lineas = [
      "Parlay 3SIXTYBETS",
      [pl.visitante?.nombre, "vs", pl.local?.nombre].filter(Boolean).join(" "),
      ...(pl.piernas || []).map(
        (leg) =>
          `- ${leg.jugador || leg.equipo || ""}: ${leg.lado_es || leg.lado || ""} ${leg.linea != null ? leg.linea : ""} ${String(leg.mercado || "").toLowerCase()} @ ${fmtCuotaLeg(leg)}`.replace(/\s+/g, " ").trim()
      ),
      `Cuota final: ${total != null ? total.toFixed(2) : "\u2014"}`,
      ...(conf != null ? [`Confianza: ${conf}%`] : []),
    ];
    const texto = lineas.join("\n");
    try {
      if (ev.shiftKey) {
        window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank");
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: "Parlay 3SIXTYBETS", text: texto });
        return;
      }
    } catch {
      return;
    }
    try {
      await navigator.clipboard.writeText(texto);
      const btn = ev.currentTarget;
      if (btn) {
        const prev = btn.textContent;
        btn.textContent = "\u2713 Copiado";
        setTimeout(() => { btn.textContent = prev; }, 1800);
      }
    } catch { /* sin portapapeles */ }
  };
  const fmtHoraParlay = (iso) => {
    try {
      return new Date(iso).toLocaleString("es-ES", {
        weekday: "short", day: "2-digit", month: "short",
        hour: "2-digit", minute: "2-digit",
      });
    } catch { return ""; }
  };
  const parlaysTodos = (data?.parlays_linemate || []).flatMap((g) =>
    (g.parlays || []).map((pl) => ({ ...pl, liga: g.liga }))
  );

  return (
    <div className="dashboard">
      {/* ===== HERO ===== */}
      <section className="dash-hero">
        <span className="dash-hero-badge">⚡ Con tecnología de 3SIXTYBETS AI</span>
        <h1 className="dash-hero-title">Pronósticos del Día</h1>
        <p className="dash-hero-sub">
          Picks elegidos por nuestra IA entre los mercados de mayor probabilidad,
          variando deportes y mercados para buscar siempre el mayor valor.
        </p>
      </section>

      <LiveScoresWidget />

      {/* ===== STATS ===== */}
      <section className="dash-stats-row">
        <Card className="dash-kpi">
          <span className="dash-kpi-label">PRONÓSTICOS DEL DÍA</span>
          <span className="dash-kpi-num">{stats.pronosticos_del_dia}</span>
          <span className="dash-kpi-foot">
            {Object.entries(stats.por_deporte || {})
              .map(([d, n]) => `${d}: ${n}`)
              .join(" · ") || "esperando análisis de la IA"}
          </span>
        </Card>
        <Card className="dash-kpi kpi-verde">
          <span className="dash-kpi-label">ACERTADOS POR LA IA</span>
          <span className="dash-kpi-num">{stats.pronosticos_acertados_por_la_ia}</span>
          <span className="dash-kpi-foot">solo se muestran los aciertos</span>
        </Card>
        <Card className="dash-kpi kpi-morado">
          <span className="dash-kpi-label">
            EFECTIVIDAD {usarHoy ? "DE HOY" : "HISTÓRICA"}
          </span>
          <span className="dash-kpi-num">{porcentaje}%</span>
          <Progress value={porcentaje} className="dash-kpi-bar" aria-label="Efectividad" />
          <span className="dash-kpi-foot">
            {aciertosMostrar} de {resueltosMostrar} picks resueltos
          </span>
        </Card>
      </section>

      {/* ===== EFECTIVIDAD ===== */}
      <section className="dash-efectividad">
        <h2 className="dash-seccion-titulo">📊 Efectividad de los pronósticos</h2>
        <Card className="dash-efect-card">
          <RingEfectividad porcentaje={porcentaje} />
          <div className="dash-efect-item">
            <span className="dash-efect-num">
              {aciertosMostrar} de {resueltosMostrar}
            </span>
            <span className="dash-efect-label">
              Picks resueltos {usarHoy ? "hoy" : "(histórico)"}
            </span>
          </div>
          {/* "Pendientes de hoy" y "Acertados hoy" se quitaron: repetian los
              KPIs de arriba (32 y 13) dos secciones seguidas. */}
          {/* La nota va DENTRO de la tarjeta, a la derecha: con el panel a ancho
              completo, suelta debajo dejaba media franja vacia. */}
          <p className="dash-efect-nota">
            {usarHoy
              ? "Efectividad de los pronosticos resueltos hoy. El rendimiento pasado no garantiza resultados futuros."
              : "Resultados historicos de la IA. El rendimiento pasado no garantiza resultados futuros."}
          </p>
        </Card>
      </section>

      {/* ===== TABS ===== */}
      <section className="dash-tabs-wrap">
        <div className="dash-tabs">
          <button
            className={`dash-tab ${vista === "dia" ? "activa" : ""}`}
            onClick={() => setVista("dia")}
          >
            Pronósticos del día
          </button>
          <button
            className={`dash-tab ${vista === "acertados" ? "activa" : ""}`}
            onClick={() => setVista("acertados")}
          >
            ✅ Acertados
          </button>
        </div>
        <div className="dash-tabs-nav">
          <button className="dash-arrow" onClick={() => scrollPicks(-1)}>‹</button>
          <button className="dash-arrow" onClick={() => scrollPicks(1)}>›</button>
        </div>
      </section>

      {/* ===== PICKS ===== */}
      <section id="dash-picks-track" className="dash-picks">
        {picks.length === 0 && (
          <p className="dash-vacio">
            {vista === "dia"
              ? "🤖 La IA aún está analizando los partidos de hoy. Vuelve en unos minutos."
              : "Aún no hay pronósticos acertados hoy."}
          </p>
        )}
        {picks.map((p) =>
          p.bloqueado ? (
            <article
              key={p.id}
              className={`dash-pick pick-bloqueado${p.golden ? " pick-golden" : ""}`}
            >
              <div className="dp-badges">
                {p.golden && <Badge variant="gold">GOLDEN PICK</Badge>}
                <Badge variant="locked">🔒 Premium</Badge>
              </div>
              <div className="dp-evento">
                <div className="dp-fila-equipo">
                  {p.awayLogo ? (
                    <img className="dp-logo" src={p.awayLogo} alt="" loading="lazy" />
                  ) : (
                    <span className="dp-logo dp-logo-fallback">?</span>
                  )}
                  <span className="dp-equipo">{p.awayName || p.eventName}</span>
                </div>
                <div className="dp-fila-equipo">
                  {p.homeLogo ? (
                    <img className="dp-logo" src={p.homeLogo} alt="" loading="lazy" />
                  ) : (
                    <span className="dp-logo dp-logo-fallback">?</span>
                  )}
                  <span className="dp-equipo">{p.homeName || ""}</span>
                </div>
              </div>
              <div className="dp-mercado dp-bloqueado-txt">
                {p.golden
                  ? "GOLDEN PICK verificado x2 · exclusivo Premium 🔒"
                  : "La IA ya eligio su apuesta para este partido 🔒"}
              </div>
              <div className="dp-foot">
                <span className="dp-liga">{p.sportLabel}</span>
                <span className="dp-fecha">{etiquetaFecha(p.eventDate)}</span>
              </div>
              <button
                type="button"
                className="dp-unlock"
                onClick={onIrACreditos}
                title="Ver planes"
              >
                🔓 Desbloquear con Premium
              </button>
            </article>
          ) : (
          <article key={p.id} className={`dash-pick${esGolden(p) ? " pick-golden" : ""}${p.result === "ACIERTO" ? " pick-acierto" : ""}`}>
            <div className="dp-badges">
              <ConfianzaBadge confianza={p.confidence} />
              <GoldenBadge p={p} />
              {p.verificado >= 2 && <Badge variant="success">x2 verificado</Badge>}
              {p.result === "ACIERTO" && (
                <Badge variant="success">✓ Acertado</Badge>
              )}
              <FavoritoBoton
                activo={favoritos.has(String(p.id))}
                cargando={!!favCargando[String(p.id)]}
                onToggle={() => alternarFavorito(p)}
              />
            </div>
            <div className="dp-evento">
              <div className="dp-fila-equipo">
                {p.awayLogo ? (
                  <img className="dp-logo" src={p.awayLogo} alt="" loading="lazy" />
                ) : (
                  <span className="dp-logo dp-logo-fallback">?</span>
                )}
                <span className="dp-equipo">{p.awayName || p.eventName}</span>
              </div>
              <div className="dp-fila-equipo">
                {p.homeLogo ? (
                  <img className="dp-logo" src={p.homeLogo} alt="" loading="lazy" />
                ) : (
                  <span className="dp-logo dp-logo-fallback">?</span>
                )}
                <span className="dp-equipo">{p.homeName || ""}</span>
              </div>
            </div>
            <DetallePick p={p} />
            <div className="dp-foot">
              <span className="dp-liga">{p.sportLabel}</span>
              <span className="dp-fecha">{etiquetaFecha(p.eventDate)}</span>
            </div>
            <button
              type="button"
              id={`share-${p.id}`}
              className="dp-share"
              onClick={(ev) => compartirPick(ev, p)}
              title="Copiar pick (Shift+clic: abrir WhatsApp)"
            >
              📸 Compartir carta
            </button>
          </article>
          )
        )}

      {/* Parlays: misma carta que los pronosticos, dentro del carrusel normal */}
      {vista === "dia" && parlaysTodos.map((pl) => {
        const total = cuotaTotalParlay(pl);
        const conf = confianzaParlay(pl, total);
        return (
          <article key={`parlay-${pl.liga}-${pl.id}`} className="dash-pick">
            <div className="dp-badges">
              <Badge variant="fuego">💰 Parlay</Badge>
              <Badge variant="suave">
                {pl.piernas.length} {pl.piernas.length === 1 ? "pick" : "picks"}
              </Badge>
            </div>

            <div className="dp-evento">
              <div className="dp-fila-equipo">
                <EscudoEquipo equipo={pl.visitante} liga={pl.liga} />
                <span className="dp-equipo">{pl.visitante?.nombre || pl.visitante?.codigo || "Visitante"}</span>
              </div>
              <div className="dp-fila-equipo">
                <EscudoEquipo equipo={pl.local} liga={pl.liga} />
                <span className="dp-equipo">{pl.local?.nombre || pl.local?.codigo || "Local"}</span>
              </div>
            </div>

            <div className="dp-hero">
              {pl.piernas.map((leg, i) => (
                <div key={i} className={i ? "dp-parlay-leg dp-parlay-leg--sep" : "dp-parlay-leg"}>
                  <div className="dp-hero-row">
                    <span className="dp-hero-k">Mercado</span>
                    <span className="dp-hero-v">
                      {leg.lado_es || leg.lado} {leg.linea != null ? `${leg.linea} ` : ""}
                      {String(leg.mercado || "").toLowerCase()}
                    </span>
                  </div>
                  <div className="dp-hero-row">
                    <span className="dp-hero-k">Pick</span>
                    <span className="dp-hero-v dp-hero-pick">
                      {leg.jugador || leg.equipo || "—"}
                      {leg.jugador && leg.equipo ? (
                        <span style={{ color: "#7E7176" }}> · {leg.equipo}</span>
                      ) : null}
                    </span>
                  </div>
                  <div className="dp-hero-metrics">
                    <div className="dp-metric">
                      <span className="dp-metric-k">Cuota</span>
                      <span className="dp-metric-v dp-metric-cuota">{fmtCuotaLeg(leg)}</span>
                    </div>
                    {leg.casa ? (
                      <div className="dp-metric">
                        <span className="dp-metric-k">Casa</span>
                        <span className="dp-metric-v">{leg.casa}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
              <div className="dp-parlay-leg dp-parlay-leg--sep">
                <div className="dp-hero-metrics">
                  <div className="dp-metric">
                    <span className="dp-metric-k">Cuota final</span>
                    <span className="dp-metric-v dp-metric-cuota">
                      {total != null ? total.toFixed(2) : "—"}
                    </span>
                  </div>
                  <div className="dp-metric">
                    <span className="dp-metric-k">Confianza</span>
                    <span className="dp-metric-v">{conf != null ? `${conf}%` : "—"}</span>
                  </div>
                  {conf != null && (
                    <div className="dp-conf-bar" aria-hidden="true">
                      <span style={{ width: `${conf}%` }} />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {(pl.senales || []).length ? (
              <div className="dp-porque">
                <span className="dp-seccion-titulo">Señales</span>
                {(pl.senales || []).map((s, i) => (
                  <p key={i}>
                    {s.pct ? <strong style={{ color: "#241D20" }}>{s.pct} · </strong> : null}
                    {s.texto}
                  </p>
                ))}
              </div>
            ) : null}

            <div className="dp-foot">
              <span className="dp-liga">{pl.liga}</span>
              <span className="dp-fecha">{fmtHoraParlay(pl.inicio)}</span>
            </div>
            <button
              type="button"
              className="dp-share"
              onClick={(ev) => compartirParlay(ev, pl, total, conf)}
              title="Compartir parlay (Shift+clic: abrir WhatsApp)"
            >
              📸 Compartir carta
            </button>
          </article>
        );
      })}
      </section>


      {/* ===== PANEL ADMIN ===== */}
      {esAdmin && (
        <section className="dash-admin">
          <div className="dash-admin-titulo">⚙️ Panel admin — mantenimiento de picks</div>
          <div className="dash-admin-btns">
            <button type="button" className="dash-admin-btn" disabled={!!adminAccion} onClick={adminAnalizarGenerar}>
              {adminAccion === "analizar" ? "Generando y analizando…" : "🧠 Analizar y generar picks"}
            </button>
            <button type="button" className="dash-admin-btn" disabled={!!adminAccion} onClick={adminResolverTodos}>
              {adminAccion === "resolve" ? "Resolviendo…" : "✅ Verificar y resolver resultados"}
            </button>
          </div>
          {adminMsg && (
            <pre className={"dash-admin-msg " + (adminMsg.tipo === "err" ? "es-err" : "es-ok")}>
              {adminMsg.texto}
            </pre>
          )}
        </section>
      )}

      {/* ===== AVISO ===== */}
      <footer className="dash-aviso">
        ⚠️ <strong>Aviso de responsabilidad:</strong> los pronósticos mostrados son
        estimaciones de modelos predictivos basados en datos históricos. No
        garantizamos la exactitud de los resultados deportivos. Cualquier decisión
        tomada basándose en esta información es de absoluta responsabilidad del
        usuario. Plataforma exclusiva para mayores de 18 años.
        <PagosAceptados />
        <div style={{ marginTop: 10, display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center" }}>
          <a href="/terminos" style={{ color: "#6F8F7A", fontWeight: 700, fontSize: 12 }}>
            Términos y Condiciones
          </a>
          <a href="/privacidad" style={{ color: "#6F8F7A", fontWeight: 700, fontSize: 12 }}>
            Política de Privacidad
          </a>
          <a href="mailto:3sixtybets@gmail.com" style={{ color: "#6F8F7A", fontWeight: 700, fontSize: 12 }}>
            Soporte
          </a>
        </div>
      </footer>
    </div>
  );
}
