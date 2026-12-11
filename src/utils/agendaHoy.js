// Agenda de respaldo para el panel "Partidos de hoy" de la TV.
//
// La fuente principal es el backend (/events). Cuando esa lista llega vacia
// (el scheduler de ESPN del backend no publico nada), la pagina arma la agenda
// aqui: pide los partidos de HOY a la API publica de ESPN (manda CORS abierto)
// y cruza el canal que da ESPN con los canales que ya tiene la pagina.
//
// Solo se devuelven partidos que aun no empezaron y que tienen un canal
// conocido: la TV no ofrece un partido que no se puede ver.

const ESPN = "https://site.api.espn.com/apis/site/v2/sports";

// (ruta de ESPN, liga que se pinta en la tarjeta)
const FUENTES = [
  ["soccer/eng.1", "PREMIER LEAGUE"],
  ["soccer/eng.2", "CHAMPIONSHIP"],
  ["soccer/esp.1", "LALIGA"],
  ["soccer/esp.2", "LALIGA 2"],
  ["soccer/ita.1", "SERIE A"],
  ["soccer/ita.2", "SERIE B"],
  ["soccer/ger.1", "BUNDESLIGA"],
  ["soccer/ger.2", "BUNDESLIGA 2"],
  ["soccer/fra.1", "LIGUE 1"],
  ["soccer/fra.2", "LIGUE 2"],
  ["soccer/por.1", "PRIMEIRA LIGA"],
  ["soccer/ned.1", "EREDIVISIE"],
  ["soccer/bel.1", "PRO LEAGUE"],
  ["soccer/tur.1", "SUPER LIG"],
  ["soccer/gre.1", "SUPER LEAGUE"],
  ["soccer/sco.1", "PREMIERSHIP"],
  ["soccer/mex.1", "LIGA MX"],
  ["soccer/arg.1", "LIGA ARGENTINA"],
  ["soccer/bra.1", "BRASILEIRAO"],
  ["soccer/usa.1", "MLS"],
  ["soccer/uefa.champions", "CHAMPIONS LEAGUE"],
  ["soccer/uefa.europa", "EUROPA LEAGUE"],
  ["soccer/uefa.conference", "CONFERENCE LEAGUE"],
  ["basketball/nba", "NBA"],
  ["football/nfl", "NFL"],
  ["hockey/nhl", "NHL"],
  ["baseball/mlb", "MLB"],
  ["tennis/atp", "TENIS"],
  ["tennis/wta", "TENIS"],
  ["mma/ufc", "UFC"],
];

// Abreviaturas de ESPN -> nombre completo del canal.
const ALIAS = {
  net: "network",
  nbcs: "nbc sports",
  cbssn: "cbs sports network",
  fs1: "fox sports 1",
  fs2: "fox sports 2",
  espn2: "espn 2",
  espn3: "espn 3",
  espn4: "espn 4",
  uni: "universo",
};

// Palabras que no identifican al canal (calidad, pais, relleno).
const RELLENO = new Set([
  "tv", "network", "sports", "sport", "live", "channel", "the",
  "hd", "fhd", "uhd", "sd", "4k", "deportes", "plus", "app",
  "us", "usa", "uk", "ca", "br", "arg", "mx", "pt", "pl", "fr",
  "de", "nl", "es", "it", "co",
]);

// Servicios que no son un canal de la pagina: si el partido solo va por uno
// de estos, se omite.
const SIN_CANAL = new Set([
  "paramount", "peacock", "apple", "prime", "netflix", "max", "triller",
  "dazn", "flo", "victory", "willow",
]);

function tokens(txt) {
  const limpio = String(txt || "")
    .toLowerCase()
    .replace(/([a-z])(\d)/g, "$1 $2")
    .replace(/(\d)([a-z])/g, "$1 $2")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (!limpio) return [];
  return limpio
    .split(" ")
    .flatMap((t) => String(ALIAS[t] || t).split(" "));
}

function claves(nombre) {
  return new Set(
    tokens(nombre).filter((t) => t && !RELLENO.has(t) && !/^\d+$/.test(t))
  );
}

/** Canal de la pagina que corresponde al nombre que da ESPN, o null. */
export function canalParaPartido(nombres, canales) {
  for (const nombre of nombres || []) {
    const quiero = claves(nombre);
    if (!quiero.size) continue;
    let mejor = null;
    for (const canal of canales || []) {
      const tiene = new Set(tokens(canal?.name));
      if (![...quiero].every((t) => tiene.has(t))) continue;
      const extra = [...tiene].filter((t) => !quiero.has(t)).length;
      if (!mejor || extra < mejor.extra) mejor = { canal, extra };
    }
    if (mejor) return mejor.canal;
  }
  return null;
}

function nombresDeCanal(comp) {
  const nombres = [];
  for (const b of comp?.broadcasts || []) {
    for (const n of b?.names || []) if (n) nombres.push(n);
  }
  for (const g of comp?.geoBroadcasts || []) {
    const n = (g?.media?.shortName || "").trim();
    if (n) nombres.push(n);
  }
  return [...new Set(nombres)];
}

function esSoloServicioDeStreaming(nombres) {
  return (
    nombres.length > 0 &&
    nombres.every((n) => {
      const t = tokens(n);
      return t.some((x) => SIN_CANAL.has(x));
    })
  );
}

/** Partidos de hoy (hora local) que aun no empezaron y tienen canal. */
export async function fetchAgendaHoy(canales) {
  const hoy = new Date().toDateString();

  const respuestas = await Promise.allSettled(
    FUENTES.map(async ([ruta, liga]) => {
      const res = await fetch(`${ESPN}/${ruta}/scoreboard`);
      if (!res.ok) return [];
      const data = await res.json();
      return (data?.events || []).map((ev) => ({ ev, liga, ruta }));
    })
  );

  const partidos = [];
  for (const r of respuestas) {
    if (r.status !== "fulfilled") continue;
    for (const { ev, liga, ruta } of r.value) {
      const comp = ev?.competitions?.[0] || {};
      const estado = comp?.status?.type?.state;
      const inicio = new Date(ev?.date || "");
      if (estado !== "pre") continue;
      if (Number.isNaN(inicio.getTime())) continue;
      if (inicio.toDateString() !== hoy) continue;

      const equipos = {};
      for (const c of comp?.competitors || []) {
        equipos[c?.homeAway] = c?.team?.displayName || "";
      }
      const nombre =
        equipos.home && equipos.away
          ? `${equipos.home} vs ${equipos.away}`
          : ev?.name || "";
      if (!nombre) continue;

      const nombres = nombresDeCanal(comp);
      if (esSoloServicioDeStreaming(nombres)) continue;
      const canal = canalParaPartido(nombres, canales);
      if (!canal) continue;

      partidos.push({
        id: `espn-${ev.id}`,
        sport: (ruta.split("/")[0] || "soccer").toLowerCase(),
        liga,
        kickoff: ev.date,
        name: `${nombre} · ${canal.name}`,
        channel: canal,
      });
    }
  }

  return partidos;
}
