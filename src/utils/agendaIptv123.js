// Agenda de partidos desde iptv-123.live (playlist M3U publica con CORS).
//
// Cada linea #EXTINF de un partido trae el estado (🔴 en vivo, ⏱ proximo,
// 🔚 terminado), la hora y fecha, los equipos ("A 🆚 B"), la liga ("🟩 ...")
// y, en la linea siguiente, la senal del partido.
//
// Se usa en "Partidos de hoy" antes que la agenda de ESPN: trae los partidos
// reales de hoy con su senal. Hay dos tipos de senal: HLS (.m3u8, la reproduce
// hls.js) y DASH (.mpd, a veces cifrado ClearKey, que reproduce dash.js).

const AGENDA_URL = "https://iptv-123.live/";

// Enlaces que el sitio deja en partidos sin senal propia: el repetido que
// responde 404 y el worker que responde 403 a todo. Se descartan antes de
// probar la senal, para no pedir 50 veces lo mismo.
const SIN_SENAL = [
  "iptvuk.ink/t/f8rrxujzexpK.m3u8",
  "masfi-tanha.adriyanmimu.workers.dev",
];

const DEPORTE = {
  football: "soccer",
  basketball: "nba",
  hockey: "nhl",
  "american football": "nfl",
  baseball: "mlb",
  tennis: "tennis",
  boxing: "boxeo",
  "mixed martial arts": "mma",
  wwe: "wwe",
  motorsport: "motorsport",
  cricket: "cricket",
  darts: "darts",
  snooker: "snooker",
  sailing: "sailing",
  sports: "otros",
};

const MESES = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/** "18:00 Dec 10" -> Date local. Ajusta el anio si cae lejos de hoy. */
function fechaDe(texto) {
  const m = String(texto).match(
    /(\d{1,2}):(\d{2})\s+([A-Za-z]{3})[a-z]*\s+(\d{1,2})/
  );
  if (!m) return null;
  const mes = MESES[m[3].toLowerCase()];
  if (mes === undefined) return null;
  const ahora = new Date();
  const fecha = new Date(
    ahora.getFullYear(),
    mes,
    Number(m[4]),
    Number(m[1]),
    Number(m[2])
  );
  if (fecha.getTime() - ahora.getTime() > 30 * 24 * 3600 * 1000) {
    fecha.setFullYear(fecha.getFullYear() - 1);
  } else if (ahora.getTime() - fecha.getTime() > 30 * 24 * 3600 * 1000) {
    fecha.setFullYear(fecha.getFullYear() + 1);
  }
  return fecha;
}

/** Separa la URL de sus cabeceras ("url|referer=...&user-agent=..."). */
function partirUrl(bruto) {
  const [url, ...resto] = String(bruto || "").split("|");
  const cabeceras = {};
  for (const parte of resto.join("&").split("&")) {
    const i = parte.indexOf("=");
    if (i > 0) cabeceras[parte.slice(0, i).toLowerCase()] = parte.slice(i + 1);
  }
  return { url: url.trim(), cabeceras };
}

function limpiarLiga(txt) {
  return String(txt || "")
    .replace(/\s*Live TV Live\s*$/i, "")
    .replace(/\s+Live\s*$/i, "")
    .trim();
}

/** Bloques "#EXTINF" -> partidos con senal HLS. */
function parsear(texto) {
  const bloques = String(texto || "").split("#EXTINF");
  const hoy = new Date().toDateString();
  const partidos = [];

  for (const bloque of bloques) {
    if (!bloque.trim()) continue;
    const lineas = bloque
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const extinf = lineas[0];
    const coma = extinf.indexOf(",");
    if (coma < 0) continue;
    const titulo = extinf.slice(coma + 1).trim();

    // Estado: 🔴 en vivo, ⏱ proximo, 🔚 terminado.
    if (!/^[🔴⏱]/.test(titulo)) continue;

    const enVivo = /^🔴/.test(titulo);
    // La fecha empieza en el primer "HH:MM Mon DD".
    const hora = titulo.match(/(\d{1,2}:\d{2}\s+[A-Za-z]{3}[a-z]*\s+\d{1,2})/);
    if (!hora) continue;
    const kickoff = fechaDe(hora[1]);
    if (!kickoff || kickoff.toDateString() !== hoy) continue;
    // El sitio deja partidos ya jugados con el icono de "proximo". Si empezo
    // hace mas de 3 horas, ya no interesa ofrecerlo.
    if (kickoff.getTime() + 3 * 3600 * 1000 < Date.now()) continue;

    const cuerpo = titulo.slice(hora.index + hora[0].length);
    const resto = cuerpo.replace(/^\s*,\s*/, "").trim();
    if (!resto) continue;

    const [parteEquipos, parteLiga] = resto.split("🟩");
    const equipos = parteEquipos.split("🆚").map((t) => t.trim());
    const nombre =
      equipos.length === 2 && equipos[0] && equipos[1]
        ? `${equipos[0]} vs ${equipos[1]}`
        : (equipos[0] || "").trim();
    if (!nombre) continue;

    const urlBruta = lineas.find((l) => l.startsWith("http"));
    if (!urlBruta) continue;
    const { url, cabeceras } = partirUrl(urlBruta);
    if (!/^https?:\/\//i.test(url)) continue;

    // DASH cifrado: la llave viene en #KODIPROP (kid:key).
    let drm = null;
    if (/\.mpd(\?|$)/i.test(url)) {
      const clave = lineas
        .filter((l) => l.toLowerCase().includes("license_key="))
        .map((l) => l.split("license_key=")[1] || "")
        .find((v) => v.includes(":"));
      if (clave) {
        const [kid, key] = clave.trim().split(":");
        if (kid && key) drm = { kid, key };
      }
    }

    const grupo = (extinf.match(/group-title="([^"]*)"/) || [])[1] || "";
    const sport = DEPORTE[grupo.trim().toLowerCase()] || "otros";

    partidos.push({
      id: `123-${kickoff.toISOString()}-${nombre}`,
      sport,
      liga: limpiarLiga(parteLiga),
      kickoff: kickoff.toISOString(),
      name: nombre,
      live: enVivo,
      stream: url,
      referer: cabeceras.referer || cabeceras.referrer,
      type: /\.mpd(\?|$)/i.test(url) ? "dash" : "m3u8",
      drm,
    });
  }

  // Un mismo partido puede repetirse con otro texto: se deja el primero.
  const vistos = new Set();
  return partidos.filter((p) => {
    const clave = `${p.name}|${p.kickoff}`;
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
}

/**
 * Comprueba que la senal responde de verdad (200 y manifiesto M3U8/MPD).
 * Asi el panel no ofrece partidos que luego fallan con "Bloqueado por el
 * servidor (CORS)" o 403.
 */
async function respondeSenal(url) {
  const ctrl = new AbortController();
  const corte = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) return false;
    const texto = (await res.text()).slice(0, 2000);
    if (/#EXTM3U/i.test(texto)) return true;
    if (!/<MPD[\s>]/i.test(texto)) return false;
    // Un DASH cifrado necesita el sistema de llaves del navegador; si lo
    // niega, el partido se queda en negro. Solo se listan los DASH abiertos.
    return !/<ContentProtection/i.test(texto);
  } catch {
    return false;
  } finally {
    clearTimeout(corte);
  }
}

/**
 * Agenda completa de hoy (en vivo y proximos). Cada partido trae `disponible`:
 * se prueba su senal al cargar para que el panel no lance una reproduccion
 * condenada a fallar. Los no disponibles se listan igual, marcados.
 */
export async function fetchAgendaIptv123() {
  const res = await fetch(AGENDA_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`agenda iptv-123: ${res.status}`);

  const partidos = parsear(await res.text());
  const vivas = await Promise.all(
    partidos.map((p) =>
      SIN_SENAL.some((muerto) => p.stream.includes(muerto))
        ? false
        : respondeSenal(p.stream)
    )
  );
  return partidos.map((p, i) => ({ ...p, disponible: vivas[i] }));
}
