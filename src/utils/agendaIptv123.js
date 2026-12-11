// Agenda de partidos desde iptv-123.live (playlist M3U publica con CORS).
//
// Cada linea #EXTINF de un partido trae el estado (🔴 en vivo, ⏱ proximo,
// 🔚 terminado), la hora y fecha, los equipos ("A 🆚 B"), la liga ("🟩 ...")
// y, en la linea siguiente, la senal del partido.
//
// Se usa en "Partidos de hoy" antes que la agenda de ESPN: trae los partidos
// reales de hoy con su senal. Se descartan los partidos sin senal reproducible
// (DASH, que el reproductor de la TV no lee) y el enlace muerto repetido.

const AGENDA_URL = "https://iptv-123.live/";

// Enlaces que no sirven desde el navegador: el repetido que deja en los
// partidos sin senal propia (404) y el worker que responde 403 a todo.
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
    // DASH (mpd) no lo lee el reproductor de la TV.
    if (/\.mpd(\?|$)/i.test(url)) continue;
    if (SIN_SENAL.some((muerto) => url.includes(muerto))) continue;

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
      type: "m3u8",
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

/** Partidos de hoy (en vivo y proximos) con senal HLS. */
export async function fetchAgendaIptv123() {
  const res = await fetch(AGENDA_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`agenda iptv-123: ${res.status}`);
  return parsear(await res.text());
}
