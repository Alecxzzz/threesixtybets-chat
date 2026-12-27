import { useEffect, useState, useCallback } from "react";
import {
  getStoredSession,
  fetchSportGames,
  fetchGameDetail,
  fetchLeagues,
  fetchPlayerLast5,
  fetchStandings,
  fetchFavoritos,
  addFavorito,
  removeFavorito,
} from "../services/api";
import PlayerLast5Modal from "./PlayerLast5Modal";
import Alineacion from "./Alineacion";
import DatosPartido from "./DatosPartido";
import ContextoPartido from "./ContextoPartido";
import EstadisticasPartido from "./EstadisticasPartido";
import AvisosPartido from "./AvisosPartido";
import LigasCanzu from "./LigasCanzu";
import TrackerPartido from "./TrackerPartido";
import NbaAnalytics from "./NbaAnalytics";
import NbaBoxscore from "./NbaBoxscore";
import NbaPlantilla from "./NbaPlantilla";
import H2HSection from "./H2HSection";

// Una pestana por categoria: las variantes (pro, NCAA, femenina) se juntan
// en la misma lista y cada liga sale en su propia tarjeta.
const SPORTS = [
  { key: "soccer", label: "Fútbol", icon: "⚽", deportes: ["soccer"] },
  { key: "basquet", label: "Básquet", icon: "🏀", deportes: ["nba", "wnba", "ncaab", "ncaawb"] },
  { key: "beisbol", label: "Béisbol", icon: "⚾", deportes: ["mlb", "ncaabb"] },
  { key: "futbol_am", label: "Fútbol Am.", icon: "🏈", deportes: ["nfl", "ncaaf"] },
  { key: "tennis", label: "Tenis", icon: "🎾", deportes: ["tennis"] },
  { key: "mma", label: "MMA", icon: "🥊", deportes: ["mma"] },
];

// Familias de deportes que comparten vista en la ficha del partido
const SPORTS_BALONCESTO = ["nba", "wnba", "ncaab", "ncaawb"];
const SPORTS_FUTBOL_AMERICANO = ["nfl", "ncaaf"];
const SPORTS_BEISBOL = ["mlb", "ncaabb"];

const SPORT_THEMES = {
  soccer: { grad: "linear-gradient(135deg,#DDE7DE 0%,#B85C42 50%,#DDE7DE 100%)", accent: "#6F8F7A" },
  nba: { grad: "linear-gradient(135deg,#B85C42 0%,#B85C42 50%,#F2DACD 100%)", accent: "#B85C42" },
  mlb: { grad: "linear-gradient(135deg,#B85C42 0%,#B85C42 50%,#F2DACD 100%)", accent: "#B85C42" },
  nfl: { grad: "linear-gradient(135deg,#B85C42 0%,#6F8F7A 50%,#F2DACD 100%)", accent: "#DDE7DE" },
  tennis: { grad: "linear-gradient(135deg,#DDE7DE 0%,#6F8F7A 50%,#DDE7DE 100%)", accent: "#6F8F7A" },
  mma: { grad: "linear-gradient(135deg,#DDE7DE 0%,#6F8F7A 50%,#DDE7DE 100%)", accent: "#DDE7DE" },
  wnba: { grad: "linear-gradient(135deg,#B85C42 0%,#B85C42 50%,#F2DACD 100%)", accent: "#B85C42" },
  ncaab: { grad: "linear-gradient(135deg,#B85C42 0%,#B85C42 50%,#F2DACD 100%)", accent: "#B85C42" },
  ncaawb: { grad: "linear-gradient(135deg,#B85C42 0%,#B85C42 50%,#F2DACD 100%)", accent: "#B85C42" },
  ncaaf: { grad: "linear-gradient(135deg,#B85C42 0%,#6F8F7A 50%,#F2DACD 100%)", accent: "#DDE7DE" },
  ncaabb: { grad: "linear-gradient(135deg,#B85C42 0%,#B85C42 50%,#F2DACD 100%)", accent: "#B85C42" },
  basquet: { grad: "linear-gradient(135deg,#B85C42 0%,#B85C42 50%,#F2DACD 100%)", accent: "#B85C42" },
  beisbol: { grad: "linear-gradient(135deg,#B85C42 0%,#B85C42 50%,#F2DACD 100%)", accent: "#B85C42" },
  futbol_am: { grad: "linear-gradient(135deg,#B85C42 0%,#6F8F7A 50%,#F2DACD 100%)", accent: "#DDE7DE" },
};

const REFRESH_MS = 60_000;
// La ficha del partido se recarga cada 5 s para marcador y estadisticas al dia.
const DETAIL_REFRESH_MS = 5_000;

function formatTime(dateStr) {
  if (!dateStr) return "";
  try {
    return new Date(dateStr).toLocaleTimeString("es-NI", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  try {
    return new Date(dateStr).toLocaleDateString("es-NI", { day: "2-digit", month: "short" });
  } catch {
    return "";
  }
}

/* ---------- Pantalla de carga grande ---------- */
function LoadingScreen({ sport }) {
  const theme = SPORT_THEMES[sport] || SPORT_THEMES.soccer;
  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      minHeight: 400,
      gap: 20,
    }}>
      <div style={{
        width: 64,
        height: 64,
        borderRadius: "50%",
        border: `4px solid ${theme.accent}33`,
        borderTopColor: theme.accent,
        animation: "spin 1s linear infinite",
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <h2 style={{ color: theme.accent, fontSize: 22, fontWeight: 700 }}>
        Cargando partidos...
      </h2>
      <p style={{ color: "#7E7176", fontSize: 14 }}>
        Obteniendo datos en vivo...
      </p>
    </div>
  );
}

/* ---------- Diamante de bases MLB ---------- */
function BasesDiamond({ situation }) {
  const base = (on) => ({
    width: 18, height: 18, transform: "rotate(45deg)",
    background: on ? "#B85C42" : "#EFDCD2", border: "1px solid #E0CCC2", borderRadius: 3,
  });
  return (
    <div style={{ position: "relative", width: 56, height: 48 }}>
      <div style={{ ...base(situation.onSecond), position: "absolute", top: 0, left: 19 }} />
      <div style={{ ...base(situation.onThird), position: "absolute", bottom: 0, left: 0 }} />
      <div style={{ ...base(situation.onFirst), position: "absolute", bottom: 0, right: 0 }} />
    </div>
  );
}

/* ---------- Tablero estilo Sportradar ---------- */
function EquipoHero({ equipo }) {
  return (
    <div className="sd-team">
      {equipo?.logo ? (
        <img className="sd-team-logo" src={equipo.logo} alt="" />
      ) : (
        <span className="sd-team-logo sd-team-logo--vacio" />
      )}
      <span className="sd-team-nombre">{equipo?.name || "-"}</span>
      {equipo?.records?.[0] ? <span className="sd-team-rec">{equipo.records[0]}</span> : null}
    </div>
  );
}

/** Agrupa los goles por jugador (minutos de mayor a menor). */
function agruparGoles(lista) {
  const porJugador = new Map();
  for (const g of lista || []) {
    const clave = g.jugador || "?";
    if (!porJugador.has(clave)) porJugador.set(clave, []);
    porJugador.get(clave).push(g.minuto || "");
  }
  return [...porJugador.entries()]
    .map(([jugador, minutos]) => {
      const orden = [...minutos].sort((a, b) => (parseFloat(b) || 0) - (parseFloat(a) || 0));
      return {
        jugador,
        minutos: orden,
        max: Math.max(0, ...minutos.map((m) => parseFloat(m) || 0)),
      };
    })
    .sort((a, b) => b.max - a.max);
}

/** "#rrggbb" -> "rgba(r,g,b,alfa)" (para los tintes de la cabecera). */
function tinte(hex, alfa) {
  const limpio = String(hex || "").replace("#", "");
  if (limpio.length < 6) return `rgba(124, 108, 255, ${alfa})`;
  const r = parseInt(limpio.slice(0, 2), 16);
  const g = parseInt(limpio.slice(2, 4), 16);
  const b = parseInt(limpio.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return `rgba(124, 108, 255, ${alfa})`;
  return `rgba(${r}, ${g}, ${b}, ${alfa})`;
}

function Scoreboard({ detail, goleadores = [] }) {
  const theme = SPORT_THEMES[detail.sport] || SPORT_THEMES.soccer;
  const away = detail.teams?.find((t) => t.homeAway !== "home") || detail.teams?.[0];
  const home = detail.teams?.find((t) => t.homeAway === "home") || detail.teams?.[1];
  // Goles separados por equipo: debajo del nombre de cada uno (no todos juntos).
  const golesDe = (team, lado) =>
    (goleadores || []).filter((g) => {
      if (g.lado) return g.lado === lado;
      return Boolean(g.equipo) && (g.equipo === team?.name || g.equipo === team?.short_name);
    });
  const sit = detail.state === "in" ? detail.situation : null;
  const isMLB = SPORTS_BEISBOL.includes(detail.sport);
  const enVivo = detail.state === "in";

  // Fecha estilo app ("07/11/2026 · 7:00 AM"), con la hora de kickoff si existe.
  const fecha = [formatDate(detail.date), formatTime(detail.date)].filter(Boolean).join(" · ");

  let estado;
  if (enVivo) {
    if (sit && isMLB) {
      estado = `${sit.isTop ? "▲" : "▼"} ${sit.inning}ª · ${sit.outs} out${sit.outs === 1 ? "" : "s"}`;
    } else {
      estado = detail.clock || detail.status || "EN VIVO";
    }
  } else {
    estado = detail.status || (detail.state === "post" ? "Finalizado" : fecha);
  }

  return (
    <div
      className="sd-hero"
      style={{
        // Degradado con el color real de cada equipo: mitad izquierda local,
        // mitad derecha visitante (como en los trackers de referencia).
        background: [
          `radial-gradient(130% 150% at 0% 0%, ${tinte(home?.color, 0.55)} 0%, transparent 60%)`,
          `radial-gradient(130% 150% at 100% 0%, ${tinte(away?.color, 0.55)} 0%, transparent 60%)`,
          "linear-gradient(180deg, #FFFFFF 0%, #FFFFFF 100%)",
        ].join(", "),
        borderColor: tinte(home?.color || away?.color, 0.32),
      }}
    >
      <div className="sd-hero-top">
        {fecha ? <span className="sd-pill">{fecha}</span> : null}
      </div>

      <div className="sd-hero-row">
        <EquipoHero equipo={home} />

        <div className="sd-center">
          <span className="sd-marcador">
            {home?.score ?? "-"} - {away?.score ?? "-"}
          </span>
          <span className={`sd-estado${enVivo ? " is-live" : ""}`}>
            {enVivo ? <span className="sd-live-dot" style={{ background: theme.accent }} /> : null}
            {estado}
          </span>
          {sit && isMLB ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
              <BasesDiamond situation={sit} />
              <div style={{ display: "flex", gap: 3 }}>
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      background: i < (sit.outs || 0) ? "#6F8F7A" : "#ffffff33",
                    }}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <EquipoHero equipo={away} />
      </div>

      {/* Goleadores: dos columnas bajo el marcador, una por equipo. */}
      {goleadores.length > 0 ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 8, marginTop: 10, alignItems: "start" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 2, textAlign: "right" }}>
            {agruparGoles(golesDe(home, "home")).map((g, i) => (
              <span key={i} style={{ fontSize: 11.5, color: "var(--tsb-text-3)", lineHeight: 1.3 }}>
                {g.jugador} {g.minutos.join(", ")}
              </span>
            ))}
          </div>
          <span aria-hidden="true" style={{ fontSize: 12, alignSelf: "start", marginTop: 1 }}>⚽</span>
          <div style={{ display: "flex", flexDirection: "column", gap: 2, textAlign: "left" }}>
            {agruparGoles(golesDe(away, "away")).map((g, i) => (
              <span key={i} style={{ fontSize: 11.5, color: "var(--tsb-text-3)", lineHeight: 1.3 }}>
                {g.jugador} {g.minutos.join(", ")}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ---------- Barra de estadistica comparada ---------- */
function StatBar({ stat, awayColor, homeColor }) {
  const a = parseFloat(stat.away);
  const h = parseFloat(stat.home);
  const comparable = !isNaN(a) && !isNaN(h) && (a + h) > 0;

  return (
    <div style={{ padding: "8px 0", borderBottom: "1px solid #EFDCD2" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
        <span style={{ color: awayColor, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{stat.away}</span>
        <span style={{ color: "#241D20", flex: 1, textAlign: "center" }}>{stat.name}</span>
        <span style={{ color: homeColor, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{stat.home}</span>
      </div>
      {comparable && (
        <div style={{ display: "flex", height: 5, borderRadius: 3, overflow: "hidden", background: "#EFDCD2" }}>
          <div style={{ width: `${(a / (a + h)) * 100}%`, background: awayColor }} />
          <div style={{ width: `${(h / (a + h)) * 100}%`, background: homeColor }} />
        </div>
      )}
    </div>
  );
}

/* ---------- Jugadores de NFL: box score estilo SofaScore ---------- */
const ORDEN_NFL_GRUPOS = [
  "Pase", "Carrera", "Recepción", "Defensa", "Balones sueltos",
  "Patadas", "Despeje", "Retornos de patada", "Retornos de despeje", "Intercepciones",
];

/** Nombres completos de las estadisticas del panel del jugador (ESPN -> español). */
const NOMBRES_STATS_NFL = {
  Pase: {
    "Completions/Attempts": "Pases completados/intentados",
    Yards: "Yardas de pase",
    "Yards Per Pass Attempt": "Yardas por intento de pase",
    Touchdowns: "Touchdowns de pase",
    Interceptions: "Intercepciones lanzadas",
    Sacks: "Capturas (sacks) - yardas perdidas",
    "Passer Rating": "Calificación del pasador (rating)",
  },
  Carrera: {
    "Rushing Attempts": "Acarreos",
    Yards: "Yardas terrestres",
    Touchdowns: "Touchdowns de carrera",
    "Yards Per Rushing Attempt": "Yardas por acarreo",
    "Longest Run": "Acarreo más largo",
  },
  Recepción: {
    Receptions: "Recepciones",
    Yards: "Yardas de recepción",
    Touchdowns: "Touchdowns de recepción",
    "Yards Per Reception": "Yardas por recepción",
    "Longest Reception": "Recepción más larga",
    "Receiving Targets": "Balones dirigidos (targets)",
  },
  "Balones sueltos": {
    Fumbles: "Balones sueltos",
    "Fumbles Lost": "Balones sueltos perdidos",
    "Fumbles Recovered": "Balones recuperados",
  },
  Defensa: {
    Tackles: "Tackles (tacleadas)",
    "Solo Tackles": "Tackles en solitario",
    Sacks: "Capturas (sacks)",
    "Tackles For Loss": "Tackles en la línea de scrimmage",
    "Passes Defended": "Pases defendidos",
    "Quarterback Hits": "Golpes al quarterback",
    Touchdowns: "Touchdowns",
  },
  Intercepciones: {
    Interceptions: "Intercepciones",
    Yards: "Yardas devueltas",
    Touchdowns: "Touchdowns",
  },
  "Retornos de patada": {
    "Kick Returns": "Retornos de patada",
    Yards: "Yardas de retorno",
    "Yards Per Kick Return": "Yardas por retorno",
    "Longest Kick Return": "Retorno más largo",
    Touchdowns: "Touchdowns",
  },
  "Retornos de despeje": {
    "Punt Returns": "Retornos de despeje",
    Yards: "Yardas de retorno",
    "Yards Per Punt Return": "Yardas por retorno",
    "Longest Punt Return": "Retorno más largo",
    Touchdowns: "Touchdowns",
  },
  Patadas: {
    "Field Goals Made/Attempts": "Goles de campo anotados/intentados",
    "Field Goal Percentage": "% de goles de campo",
    "Longest Field Goal Made": "Gol de campo más largo",
    "Extra Points Made/Attempts": "Puntos extra anotados/intentados",
    "Kicking Points": "Puntos de patada",
  },
  Despeje: {
    Punts: "Despejes",
    Yards: "Yardas de despeje",
    "Average Punt Yards": "Promedio de yardas por despeje",
    Touchbacks: "Touchbacks",
    "Punts Inside 20": "Despejes dentro de la 20",
    "Longest Punt": "Despeje más largo",
  },
};

function nombreStatNfl(grupo, etiqueta, descripcion) {
  return NOMBRES_STATS_NFL[grupo]?.[descripcion] || descripcion || etiqueta;
}

function valorStatNfl(etiqueta, valor) {
  // "5/9" de pases completados -> "5/9 (56%)" como en SofaScore.
  if (etiqueta === "C/ATT" && typeof valor === "string" && valor.includes("/")) {
    const [a, b] = valor.split("/").map((x) => parseFloat(x));
    if (Number.isFinite(a) && Number.isFinite(b) && b > 0) {
      return `${valor} (${Math.round((a / b) * 100)}%)`;
    }
  }
  return valor ?? "-";
}

function NflJugadores({ playersBox, detail = null }) {
  const equipos = (playersBox || []).filter((b) =>
    (b.grupos || []).some((g) => (g.filas || []).length)
  );
  const [filtro, setFiltro] = useState("ambos");
  const [detalle, setDetalle] = useState(null);

  if (!equipos.length) {
    return (
      <p style={{ color: "var(--tsb-text-3)", fontSize: 12.5, margin: 0 }}>
        Las estadísticas de los jugadores aparecerán cuando empiece el partido.
      </p>
    );
  }

  const visibles = filtro === "ambos" ? equipos : equipos.filter((b) => b.equipo_id === filtro);

  // Secciones en orden fijo; cada una junta las filas de los equipos visibles.
  const ordenDe = (j) => {
    const texto = String((j.valores || [])[0] || "").split("/")[0].trim();
    const n = parseFloat(texto);
    return Number.isFinite(n) ? n : 0;
  };
  const secciones = ORDEN_NFL_GRUPOS.map((nombre) => {
    const filas = [];
    let etiquetas = [];
    for (const b of visibles) {
      const grupo = (b.grupos || []).find((g) => g.nombre === nombre);
      if (!grupo) continue;
      if ((grupo.filas || []).length) etiquetas = grupo.etiquetas || etiquetas;
      for (const j of grupo.filas || []) filas.push({ ...j, equipo: b });
    }
    filas.sort((a, b) => ordenDe(b) - ordenDe(a));
    return { nombre, etiquetas, filas };
  }).filter((s) => s.filas.length);

  // Todos los numeros del jugador elegido (panel lateral, como SofaScore).
  const ficha = detalle
    ? (detalle.equipo.grupos || []).flatMap((g) =>
        (g.filas || [])
          .filter((j) => String(j.id) === String(detalle.jugador.id))
          .map((j) => ({
            grupo: g.nombre,
            etiquetas: g.etiquetas || [],
            descripciones: g.descripciones || [],
            valores: j.valores || [],
          }))
      )
    : [];

  // Linea del partido para la cabecera del panel ("Patriots @ Chiefs, 10 - 14").
  const eqVisita = detail?.teams?.find((t) => t.homeAway !== "home") || detail?.teams?.[0];
  const eqLocal = detail?.teams?.find((t) => t.homeAway === "home") || detail?.teams?.[1];
  const lineaPartido = eqVisita && eqLocal
    ? `${eqVisita.short_name || eqVisita.name} @ ${eqLocal.short_name || eqLocal.name}, ${eqVisita.score ?? "-"} - ${eqLocal.score ?? "-"}`
    : "";
  const fechaPartido = detail?.date ? [formatDate(detail.date), formatTime(detail.date)].filter(Boolean).join(" · ") : "";

  return (
    <div>
      {/* Filtro por equipo: Ambos | Equipo 1 | Equipo 2 */}
      <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
        {[{ id: "ambos", label: "Ambos" },
          ...equipos.map((b) => ({ id: b.equipo_id, label: b.equipo_short || b.equipo, logo: b.equipo_logo }))
        ].map((t) => {
          const activo = filtro === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setFiltro(t.id)}
              style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                padding: "7px 14px", borderRadius: 999, cursor: "pointer",
                fontSize: 12.5, fontWeight: 700, border: "1px solid transparent",
                background: activo ? "var(--tsb-text)" : "var(--tsb-surface-2)",
                color: activo ? "var(--tsb-bg)" : "var(--tsb-text-2)",
              }}
            >
              {t.logo ? <img src={t.logo} alt="" width={16} height={16} style={{ objectFit: "contain" }} /> : null}
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Secciones: titulo + columnas + filas con foto */}
      <div style={{ display: "grid", gap: 16 }}>
        {secciones.map((s) => (
          <div key={s.nombre} style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, minWidth: 480 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", padding: "8px 6px", fontSize: 13, fontWeight: 800, color: "var(--tsb-text)", whiteSpace: "nowrap" }}>
                    {s.nombre}
                  </th>
                  {s.etiquetas.map((e, i) => (
                    <th key={i} style={{
                      textAlign: "left", padding: "8px 8px", fontWeight: 700, fontSize: 11.5,
                      color: "var(--tsb-accent)", whiteSpace: "nowrap",
                    }}>{e}{i === 0 ? " ▾" : ""}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {s.filas.map((j, idx) => (
                  <tr
                    key={`${j.id}-${idx}`}
                    onClick={() => setDetalle({ jugador: j, equipo: j.equipo })}
                    style={{ borderTop: "1px solid var(--tsb-border)", cursor: "pointer" }}
                  >
                    <td style={{ padding: "8px 6px" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                        {j.foto ? (
                          <img src={j.foto} alt="" width={34} height={34} style={{ borderRadius: "50%", objectFit: "cover", background: "var(--tsb-surface-2)", flex: "none" }} />
                        ) : (
                          <span style={{ width: 34, height: 34, borderRadius: "50%", background: "var(--tsb-surface-2)", flex: "none" }} />
                        )}
                        <span style={{ display: "inline-flex", flexDirection: "column", lineHeight: 1.25 }}>
                          <span style={{ fontWeight: 700, color: "var(--tsb-text)", whiteSpace: "nowrap" }}>{j.nombre}</span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10.5, color: "var(--tsb-text-3)" }}>
                            {j.equipo?.equipo_logo ? <img src={j.equipo.equipo_logo} alt="" width={12} height={12} style={{ objectFit: "contain" }} /> : null}
                            {j.posicion || j.equipo?.equipo_abbr || ""}
                          </span>
                        </span>
                      </span>
                    </td>
                    {s.etiquetas.map((_, k) => (
                      <td key={k} style={{
                        padding: "8px 8px", color: k === 0 ? "var(--tsb-text)" : "var(--tsb-text-2)",
                        fontWeight: k === 0 ? 800 : 500, fontSize: 13,
                        fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap",
                      }}>{(j.valores || [])[k] ?? ""}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {/* Ficha del jugador: se abre al tocar una fila */}
      {detalle ? (
        <div
          onClick={() => setDetalle(null)}
          style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,.55)",
            zIndex: 60, display: "flex", justifyContent: "flex-end",
          }}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(380px, 100%)", height: "100%", overflowY: "auto",
              background: "var(--tsb-surface)", borderLeft: "1px solid var(--tsb-border)",
              padding: "18px 16px", boxSizing: "border-box",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
              {detalle.jugador.foto ? (
                <img src={detalle.jugador.foto} alt="" width={54} height={54} style={{ borderRadius: "50%", objectFit: "cover", background: "var(--tsb-surface-2)" }} />
              ) : null}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 16, color: "var(--tsb-text)" }}>{detalle.jugador.nombre}</div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--tsb-text-3)" }}>
                  {detalle.equipo?.equipo_logo ? <img src={detalle.equipo.equipo_logo} alt="" width={14} height={14} style={{ objectFit: "contain" }} /> : null}
                  {detalle.equipo?.equipo} {detalle.jugador.posicion ? `· ${detalle.jugador.posicion}` : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetalle(null)}
                aria-label="Cerrar"
                style={{
                  background: "transparent", border: "none", color: "var(--tsb-text-3)",
                  fontSize: 20, cursor: "pointer", lineHeight: 1,
                }}
              >✕</button>
            </div>

            {lineaPartido || fechaPartido ? (
              <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10,
                padding: "10px 0", borderTop: "1px solid var(--tsb-border)",
                borderBottom: "1px solid var(--tsb-border)", marginBottom: 12,
              }}>
                <span style={{ fontWeight: 700, fontSize: 13, color: "var(--tsb-text)" }}>{lineaPartido}</span>
                <span style={{ fontSize: 12, color: "var(--tsb-text-3)", whiteSpace: "nowrap" }}>{fechaPartido}</span>
              </div>
            ) : null}

            {ficha.map((f, fi) => (
              <div key={fi} style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--tsb-accent)", marginBottom: 4 }}>
                  {f.grupo}
                </div>
                {f.etiquetas.map((e, k) => (
                  <div key={k} style={{
                    display: "flex", justifyContent: "space-between", gap: 12,
                    padding: "6px 0", borderBottom: "1px solid var(--tsb-border)",
                    fontSize: 13, color: "var(--tsb-text-2)",
                  }}>
                    <span>{nombreStatNfl(f.grupo, e, f.descripciones[k])}</span>
                    <span style={{ fontWeight: 800, color: "var(--tsb-text)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                      {valorStatNfl(e, f.valores[k])}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </aside>
        </div>
      ) : null}
    </div>
  );
}

/* ---------- Vista de detalle del partido ---------- */
/* ---------- Tabla de posiciones de la liga del partido ---------- */
function TablaPosiciones({ league, sport = "soccer" }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  const [abierta, setAbierta] = useState(false);

  useEffect(() => {
    if (!league) return;
    let alive = true;
    setData(null);
    setErr(false);
    (async () => {
      try {
        const session = getStoredSession();
        if (!session) return;
        const d = await fetchStandings(session, league);
        if (alive) setData(d);
      } catch {
        if (alive) setErr(true);
      }
    })();
    return () => { alive = false; };
  }, [league]);

  if (!league) return null;

  const grupos = data?.grupos || [];

  if (sport === "nfl") {
    const nombreGrupo = (n) =>
      n === "American Football Conference" ? "AFC"
        : n === "National Football Conference" ? "NFC"
          : n;
    return (
      <div style={{ marginTop: 20 }}>
        <h3 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 800, color: "var(--tsb-text)" }}>
          <span>🏆 Tabla de posiciones</span>
        </h3>
        {err ? (
          <p style={{ color: "var(--tsb-text-3)", fontSize: 12 }}>No se pudo cargar la tabla.</p>
        ) : !data ? (
          <p style={{ color: "var(--tsb-text-3)", fontSize: 12 }}>Cargando tabla...</p>
        ) : !grupos.length ? (
          <p style={{ color: "var(--tsb-text-3)", fontSize: 12 }}>No hay tabla disponible para esta liga.</p>
        ) : (
          <div style={{ display: "grid", gap: 14 }}>
            {grupos.map((g, gi) => (
              <div key={gi}>
                <div style={{ color: "var(--tsb-text-3)", fontSize: 11, fontWeight: 700, marginBottom: 6 }}>
                  {nombreGrupo(g.nombre)}
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ color: "var(--tsb-text-3)", fontSize: 10.5 }}>
                        <th style={{ textAlign: "left", padding: "4px 6px" }}>#</th>
                        <th style={{ textAlign: "left", padding: "4px 6px" }}>Equipo</th>
                        <th style={{ textAlign: "center", padding: "4px 6px" }}>G</th>
                        <th style={{ textAlign: "center", padding: "4px 6px" }}>P</th>
                        <th style={{ textAlign: "center", padding: "4px 6px" }}>E</th>
                        <th style={{ textAlign: "center", padding: "4px 6px" }}>PF</th>
                        <th style={{ textAlign: "center", padding: "4px 6px" }}>PC</th>
                        <th style={{ textAlign: "center", padding: "4px 6px" }}>DIF</th>
                        <th style={{ textAlign: "center", padding: "4px 6px" }}>%</th>
                        <th style={{ textAlign: "center", padding: "4px 6px" }}>Racha</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.equipos.map((eq, idx) => (
                        <tr key={eq.team + idx} style={{ borderTop: "1px solid var(--tsb-border)" }}>
                          <td style={{ padding: "5px 6px", color: "var(--tsb-text-3)", fontWeight: 700 }}>
                            {eq.seed && eq.seed < 99 ? eq.seed : idx + 1}
                          </td>
                          <td style={{ padding: "5px 6px" }}>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                              {eq.logo ? (
                                <img src={eq.logo} alt="" width={18} height={18} style={{ objectFit: "contain" }} />
                              ) : null}
                              <span style={{ color: "var(--tsb-text)", fontWeight: 600 }}>{eq.team}</span>
                            </span>
                          </td>
                          <td style={{ textAlign: "center", padding: "5px 6px", color: "var(--tsb-accent)", fontWeight: 800 }}>{eq.g}</td>
                          <td style={{ textAlign: "center", padding: "5px 6px", color: "var(--tsb-text)" }}>{eq.p}</td>
                          <td style={{ textAlign: "center", padding: "5px 6px", color: "var(--tsb-text)" }}>{eq.e}</td>
                          <td style={{ textAlign: "center", padding: "5px 6px", color: "var(--tsb-text)" }}>{eq.gf}</td>
                          <td style={{ textAlign: "center", padding: "5px 6px", color: "var(--tsb-text)" }}>{eq.gc}</td>
                          <td style={{ textAlign: "center", padding: "5px 6px", color: "var(--tsb-text)" }}>
                            {eq.dif > 0 ? `+${eq.dif}` : eq.dif}
                          </td>
                          <td style={{ textAlign: "center", padding: "5px 6px", color: "var(--tsb-text-2)", fontVariantNumeric: "tabular-nums" }}>
                            {eq.pct || "-"}
                          </td>
                          <td style={{ textAlign: "center", padding: "5px 6px", color: "var(--tsb-text-2)" }}>{eq.racha || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Color de la barra lateral segun la zona de clasificacion
  function colorZona(nombre) {
    const n = (nombre || "").toLowerCase();
    if (n.includes("champions")) return "#6F8F7A";
    if (n.includes("europa")) return "#B85C42";
    if (n.includes("conference")) return "#6F8F7A";
    if (n.includes("descenso") || n.includes("relegation")) return "#6F8F7A";
    return "#E0CCC2";
  }

  function chipForma(res) {
    const color = res === "W" ? "#3F7A58" : res === "L" ? "#B8482F" : "#7D7068";
    return (
      <span key={res + Math.random()} title={res === "W" ? "Ganado" : res === "L" ? "Perdido" : "Empatado"} style={{
        background: color, color: "#FFFFFF", borderRadius: 4,
        fontSize: 9, fontWeight: 800, padding: "2px 4px", minWidth: 14,
        display: "inline-flex", justifyContent: "center",
      }}>
        {res === "W" ? "G" : res === "L" ? "P" : "E"}
      </span>
    );
  }

  return (
    <div style={{ marginTop: 20 }}>
      <h3 style={{
        margin: "0 0 10px", fontSize: 14, fontWeight: 800, color: "#241D20",
      }}>
        <span>🏆 Tabla de posiciones</span>
      </h3>

      {err ? (
        <p style={{ color: "#7E7176", fontSize: 12 }}>No se pudo cargar la tabla.</p>
      ) : !data ? (
        <p style={{ color: "#7E7176", fontSize: 12 }}>Cargando tabla...</p>
      ) : !grupos.length ? (
        <p style={{ color: "#7E7176", fontSize: 12 }}>No hay tabla disponible para esta liga.</p>
      ) : (
        <div style={{ display: "grid", gap: 14 }}>
          {grupos.map((g, gi) => (
            <div key={gi}>
              {g.nombre && g.nombre !== "General" && (
                <div style={{ color: "#7E7176", fontSize: 11, fontWeight: 700, marginBottom: 6 }}>
                  {g.nombre}
                </div>
              )}
              <div style={{ display: "grid", gap: 2 }}>
                {g.equipos.map((eq, idx) => {
                  const color = colorZona(eq.nota);
                  return (
                    <div key={eq.team + idx} style={{
                      display: "flex", alignItems: "center", gap: 8,
                      background: "rgba(111, 143, 122, 0.85)", borderRadius: 6, padding: "5px 8px",
                      borderLeft: `3px solid ${color}`,
                    }}>
                      <span style={{ width: 16, textAlign: "center", color: "#7E7176", fontSize: 11, fontWeight: 700 }}>{idx + 1}</span>
                      {eq.logo ? (
                        <img src={eq.logo} alt="" width={18} height={18} style={{ borderRadius: 3 }} />
                      ) : <span style={{ width: 18 }} />}
                      <span style={{ flex: 1, fontSize: 12, color: "#241D20", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{eq.team}</span>
                      <span style={{ width: 20, textAlign: "center", fontSize: 11, color: "#241D20" }}>{eq.pj}</span>
                      <span style={{ width: 18, textAlign: "center", fontSize: 11, color: "#6F8F7A" }}>{eq.g}</span>
                      <span style={{ width: 18, textAlign: "center", fontSize: 11, color: "#241D20" }}>{eq.e}</span>
                      <span style={{ width: 18, textAlign: "center", fontSize: 11, color: "#6F8F7A" }}>{eq.p}</span>
                      <span style={{ width: 34, textAlign: "center", fontSize: 11, color: "#241D20" }}>
                        {eq.dif > 0 ? `+${eq.dif}` : eq.dif}
                      </span>
                      <span style={{ width: 40, textAlign: "center", fontSize: 11, color: "#7E7176" }}>{eq.gf}:{eq.gc}</span>
                      <span style={{ display: "flex", gap: 2, alignItems: "center" }}>
                        {(eq.forma || []).map((f, fi) => chipForma(f))}
                      </span>
                      <span style={{ width: 24, textAlign: "center", fontSize: 12, fontWeight: 800, color: "#6F8F7A" }}>{eq.pts}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function GameDetail({ sport, eventId, league, onBack, onOpenGame }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState(null);
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [tab, setTab] = useState("resumen"); // pestañas del detalle
  const [favs, setFavs] = useState({}); // clave "equipo:<id>" -> true

  // Mismo aspecto que /espn-gratis: la ficha del partido va en modo oscuro.
  useEffect(() => {
    const previo = document.documentElement.dataset.theme;
    document.documentElement.dataset.theme = "dark";
    return () => {
      if (previo) document.documentElement.dataset.theme = previo;
      else delete document.documentElement.dataset.theme;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const session = getStoredSession();
      if (!session) return;
      try {
        const result = await fetchGameDetail(session, sport, eventId, league);
        if (!cancelled) {
          setDetail(result);
          setError(result?.error || null);
        }
      } catch (err) {
        if (!cancelled) {
          if (err?.name === "AbortError") setError("La carga tardo demasiado. Reintenta.");
          else setError(err.message);
        }
      }
    }
    load();
    const interval = setInterval(load, DETAIL_REFRESH_MS);
    return () => { cancelled = true; clearInterval(interval); };
  }, [sport, eventId, league]);

  // Cargar favoritos del usuario (para las estrellas del detalle)
  useEffect(() => {
    (async () => {
      const session = getStoredSession();
      if (!session) return;
      try {
        const r = await fetchFavoritos(session);
        const map = {};
        for (const f of r?.favoritos || []) {
          if (f.tipo === "equipo") map[`equipo:${f.ref_id}`] = true;
        }
        setFavs(map);
      } catch {}
    })();
  }, []);

  async function toggleFavEquipo(team) {
    const session = getStoredSession();
    if (!session || !team?.id) return;
    const key = `equipo:${team.id}`;
    try {
      if (favs[key]) {
        await removeFavorito(session, "equipo", team.id);
        setFavs((prev) => { const n = { ...prev }; delete n[key]; return n; });
      } else {
        await addFavorito(session, {
          tipo: "equipo",
          ref_id: String(team.id),
          nombre: team.name || team.short_name || "?",
          sport,
          logo: team.logo || null,
        });
        setFavs((prev) => ({ ...prev, [key]: true }));
      }
    } catch {}
  }

  const theme = SPORT_THEMES[sport] || SPORT_THEMES.soccer;

  const backBtnStyle = {
    background: "linear-gradient(135deg, #EFDCD2, #FFFFFF)",
    border: "1px solid #E0CCC2",
    borderRadius: 10,
    color: "#241D20",
    padding: "8px 16px",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: 13,
    transition: "all .2s",
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
  };

  if (error) {
    return (
      <section className="tool-page">
      <div className="tool-panel">
        <button
        onClick={onBack}
        style={backBtnStyle}
        onMouseEnter={(e) => { e.currentTarget.style.transform = "translateX(-3px)"; e.currentTarget.style.borderColor = theme.accent; e.currentTarget.style.color = theme.accent; }}
        onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; e.currentTarget.style.borderColor = "#E0CCC2"; e.currentTarget.style.color = "#241D20"; }}
      >
        ← Volver a partidos
      </button>
        <p style={{ color: "#6F8F7A" }}>Error: {error}</p>
      </div>
      </section>
    );
  }

  if (!detail) {
    return (
      <section className="tool-page">
      <div className="tool-panel">
        <button
        onClick={onBack}
        style={backBtnStyle}
        onMouseEnter={(e) => { e.currentTarget.style.transform = "translateX(-3px)"; e.currentTarget.style.borderColor = theme.accent; e.currentTarget.style.color = theme.accent; }}
        onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; e.currentTarget.style.borderColor = "#E0CCC2"; e.currentTarget.style.color = "#241D20"; }}
      >
        ← Volver a partidos
      </button>
        <LoadingScreen sport={sport} />
      </div>
      </section>
    );
  }

  const away = detail.teams?.find((t) => t.homeAway !== "home") || detail.teams?.[0];
  const home = detail.teams?.find((t) => t.homeAway === "home") || detail.teams?.[1];
  // Liga ESPN del partido: se reutiliza para abrir un partido del historial.
  const liga = detail.league_code || league || null;

  const statsByName = {};
  for (const s of away?.statistics || []) statsByName[s.name] = { name: s.name, away: s.label, home: "" };
  for (const s of home?.statistics || []) {
    if (statsByName[s.name]) statsByName[s.name].home = s.label;
    else statsByName[s.name] = { name: s.name, away: "", home: s.label };
  }

  const groups = {};
  for (const s of Object.values(statsByName)) {
    const idx = s.name.indexOf(" - ");
    if (idx > -1) {
      const cat = s.name.slice(0, idx);
      groups[cat] = groups[cat] || [];
      groups[cat].push({ ...s, name: s.name.slice(idx + 3) });
    } else {
      groups["Estadisticas"] = groups["Estadisticas"] || [];
      groups["Estadisticas"].push(s);
    }
  }

  const linesLen = Math.max(away?.linescores?.length || 0, home?.linescores?.length || 0);
  // ¿Los parciales dicen algo? En futbol, una tabla de ceros no aporta.
  const parcialesConGoles = [home, away].some((t) =>
    (t?.linescores || []).some((v) => Number(v) > 0)
  );
  const h2h = detail.head_to_head || [];
  const keyPlayers = detail.key_players || [];
  // Boxscore EN VIVO: ESPN lo publica en cuanto arranca el partido (y queda al
  // terminar). Si aun no hay caja, la pestaña muestra los promedios de ESPN.
  const esBaloncesto = SPORTS_BALONCESTO.includes(sport);
  const esFutbolAmericano = SPORTS_FUTBOL_AMERICANO.includes(sport);
  const hayBoxscore =
    esBaloncesto && (detail.players_box || []).some((b) => (b.jugadores || []).length > 0);

  const sectionTitle = () => ({
    color: "#241D20",
    margin: "0 0 10px",
    fontSize: 14,
    fontWeight: 800,
    letterSpacing: 0.2,
    display: "flex",
    alignItems: "center",
    gap: 8,
  });

  // Goles del partido (keyEvents de ESPN): debajo del marcador, como en /espn-gratis.
  const goleadores = [];
  if (sport === "soccer") {
    for (const ev of detail.key_events || []) {
      const tipo = String(ev?.type?.text || ev?.type || "").toLowerCase();
      if (!/goal|penalty|score/.test(tipo)) continue;
      goleadores.push({
        minuto: ev?.clock?.displayValue || "",
        jugador: ev?.participants?.[0]?.athlete?.displayName || "",
        equipo: ev?.team?.displayName || "",
        lado: ev?.team?.homeAway || "",
      });
    }
  }

  return (
    <section className="tool-page">
    <div className="tool-panel" style={{ width: "100%", maxWidth: 820, margin: "0 auto", padding: "12px 14px 14px", boxSizing: "border-box" }}>
      <Scoreboard detail={detail} goleadores={goleadores} />

      {/* Nombre de la competicion: entre el marcador y las pestanas */}
      {(detail.league || detail.label) ? (
        <div className="sd-competicion">{detail.league || detail.label}</div>
      ) : null}

      {/* Volver + pestañas en la misma fila: el marcador queda lo más arriba
          posible, que es lo primero que se mira al abrir un partido. */}
      <div className="sd-barra">
        <button
          onClick={onBack}
          style={backBtnStyle}
          className="sd-volver"
          aria-label="Volver a partidos"
          title="Volver a partidos"
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = theme.accent; e.currentTarget.style.color = theme.accent; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#E0CCC2"; e.currentTarget.style.color = "#241D20"; }}
        >
          ←
        </button>

        <div className="sd-tabs" role="tablist" aria-label="Secciones del partido">
        {[
          { key: "resumen", label: "Resumen" },
          { key: "alineacion", label: esFutbolAmericano ? "Box score" : "Alineación" },
          { key: "stats", label: "Estadisticas" },
          { key: "tabla", label: "Tabla" },
          { key: "h2h", label: "H2H" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={tab === t.key ? "sd-tab activa" : "sd-tab"}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
        </div>

        <AvisosPartido
          id={`${sport}:${eventId}`}
          titulo={`${home?.name || home?.short_name || "?"} - ${away?.name || away?.short_name || "?"}`}
          local={home?.name || home?.short_name || ""}
          visitante={away?.name || away?.short_name || ""}
          marcador={`${home?.score ?? "-"} - ${away?.score ?? "-"}`}
          estado={detail.state === "in" ? "EN VIVO" : detail.state === "post" ? "Finalizado" : "Programado"}
          sport={sport}
          eventId={eventId}
          league={liga}
          state={detail.state}
          period={detail.period}
          status={detail.status}
          goles={goleadores}
          compacto
        />
      </div>

      {/* Contenido en una sola columna de tarjetas (estilo app) */}
      <div className="sd-stack" data-activa={tab}>
        {/* Modelo y mercado SIEMPRE primero: es lo que se mira antes de apostar */}
        <ContextoPartido
          seccion="modelo"
          predictor={detail.predictor}
          odds={detail.odds}
          injuries={detail.injuries}
          equipos={detail.teams || []}
        />

        {/* Momentum en el Resumen (misma data de la pestaña Estadísticas) */}
        {sport === "soccer" ? (
          <EstadisticasPartido
            key={`mom-${eventId}`}
            eventId={eventId}
            league={liga}
            dataTab="resumen"
            soloMomentum
          />
        ) : null}

        {/* Tracker en directo, compacto: solo aparece si el partido lo
            publica (nada de "Cargando tracker" en el Resumen). */}
        {sport === "soccer" ? (
          <TrackerPartido
            key={`trk-${eventId}`}
            eventId={eventId}
            league={liga}
            dataTab="resumen"
            soloSiHay
            compacto
          />
        ) : null}

        {/* Momentum arriba de la alineación (igual que en /espn-gratis) */}
        {sport === "soccer" ? (
          <EstadisticasPartido
            key={`mom-alz-${eventId}`}
            eventId={eventId}
            league={liga}
            dataTab="alineacion"
            soloMomentum
          />
        ) : null}

        {/* Alineacion: boxscore en vivo (NBA), oficial de FotMob o once probable */}
        <div className="sd-card" data-tab="alineacion">
          <h3 style={sectionTitle()}>
            {esBaloncesto
              ? hayBoxscore
                ? "🏀 Boxscore en vivo"
                : sport === "nba"
                  ? "🏀 Plantilla y promedios"
                  : "🏀 Box score"
              : esFutbolAmericano
                ? "🏈 Box score"
                : "👥 Alineación"}
          </h3>
          {esFutbolAmericano ? (
            <NflJugadores playersBox={detail.players_box || []} detail={detail} />
          ) : esBaloncesto ? (
            hayBoxscore ? (
              <>
                <NbaBoxscore
                  playersBox={detail.players_box || []}
                  equipos={detail.teams || []}
                  estado={detail.state}
                  status={detail.status}
                  clock={detail.clock}
                />
                {sport === "nba" ? (
                  <details className="nba-caja bs-promedios">
                    <summary>📊 Promedios de temporada de la plantilla</summary>
                    <NbaPlantilla equipos={detail.teams || []} />
                  </details>
                ) : null}
              </>
            ) : sport === "nba" ? (
              <NbaPlantilla equipos={detail.teams || []} />
            ) : (
              <p style={{ color: "var(--tsb-text-3)", fontSize: 12 }}>
                El box score aparece cuando empieza el partido.
              </p>
            )
          ) : (
            <Alineacion sport={sport} eventId={eventId} league={liga} />
          )}
        </div>

        {/* Extras del partido: forma, insights, arbitro y goleadores */}
        <DatosPartido
          sport={sport}
          eventId={eventId}
          league={liga}
          equipos={detail.teams || []}
        />

        {/* Bajas y dudas: cierra el contexto del partido */}
        <ContextoPartido
          seccion="bajas"
          predictor={detail.predictor}
          odds={detail.odds}
          injuries={detail.injuries}
          equipos={detail.teams || []}
        />

        {/* Analytics NBA: curva de victoria, cuatro factores, pace y caja */}
        {sport === "nba" ? (
          <NbaAnalytics
            equipos={detail.teams || []}
            playersBox={detail.players_box || []}
            runs={detail.runs || []}
            winProbability={detail.win_probability || []}
          />
        ) : null}

        {/* H2H y ultimos partidos: dos tarjetas por equipo (Local/Todos/
            Visitante) y debajo los enfrentamientos directos. */}
        {(detail?.teams?.length > 0) && (
          <H2HSection
            home={home}
            away={away}
            h2h={h2h}
            theme={theme}
            favs={favs}
            onToggleFav={toggleFavEquipo}
            onOpenGame={(id) => onOpenGame?.(id, liga)}
          />
        )}

        {/* Parciales por tiempo/cuarto. En futbol solo si hay goles: si no,
            era una tarjeta vacia con "1" y "T" que no decia nada. */}
        {linesLen > 0 && (sport !== "soccer" || parcialesConGoles) && (
          <div className="sd-card" data-tab="resumen">
            <h3 style={sectionTitle()}>📊 Parciales</h3>
            <div style={{ overflowX: "auto" }}>
            <table style={{ margin: "0 auto", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ color: "#7E7176" }}>
                    <th style={{ padding: "4px 10px" }}></th>
                    {Array.from({ length: linesLen }, (_, i) => (
                      <th key={i} style={{ padding: "4px 10px" }}>{sport === "soccer" ? `${i + 1}ª` : i + 1}</th>
                    ))}
                    <th style={{ padding: "4px 10px", color: theme.accent }}>T</th>
                  </tr>
                </thead>
                <tbody>
                  {[away, home].map((t, i) => (
                    <tr key={i}>
                      <td style={{ padding: "4px 10px", color: "#241D20", whiteSpace: "nowrap", fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                        {t?.logo && <img src={t.logo} alt="" width={18} height={18} style={{ objectFit: "contain" }} />}
                        {t?.abbr || t?.name}
                      </td>
                      {(t?.linescores || []).map((v, j) => (
                        <td key={j} style={{ padding: "4px 10px", textAlign: "center", color: "#241D20" }}>{v}</td>
                      ))}
                      <td style={{ padding: "4px 10px", textAlign: "center", fontWeight: 800, color: theme.accent }}>{t?.score ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </div>
          )}

          {/* Jugadores destacados */}
          {keyPlayers.length > 0 && (
            <div className="sd-card" data-tab="resumen">
              <h3 style={sectionTitle()}>⭐ Jugadores destacados</h3>
              {detail.status === "in" && (
                <div style={{ fontSize: 11, color: "#6F8F7A", fontWeight: 700, marginBottom: 8, display: "flex", alignItems: "center", gap: 4 }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#6F8F7A", display: "inline-block", animation: "blink 1.5s infinite" }} />
                  EN VIVO — Tiros y tiros a puerta actualizados en tiempo real
                </div>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 10 }}>
                {keyPlayers.map((p, i) => {
                  // Buscar tiros y tiros a puerta en los stats del jugador
                  const shots = p.stats.find(s => s.name.toLowerCase().includes("tiro") && !s.name.toLowerCase().includes("puerta"));
                  const shotsOnTarget = p.stats.find(s => s.name.toLowerCase().includes("puerta"));
                  const isLive = detail.status === "in";
                  return (
                    <div key={i} style={{ background: "#F3E6DE", border: `1px solid ${isLive ? "#22c55e44" : "#EFDCD2"}`, borderRadius: 10, padding: 10, display: "flex", gap: 10, alignItems: "center" }}>
                      {p.headshot && <img src={p.headshot} alt="" width={36} height={36} style={{ borderRadius: "50%", objectFit: "cover" }} />}
                      <div style={{ flex: 1 }}>
                        <div
                          onClick={() => setSelectedPlayer({
                            id: p.id,
                            name: p.name,
                            sport: detail.sport || detail?.sport_key || "soccer",
                            season: detail.season || new Date().getFullYear(),
                            headshot: p.headshot,
                            league: detail.league_code || null,
                            teamIds: (detail.teams || []).map(t => t.id).filter(Boolean)
                          })}
                          style={{
                            fontWeight: 700,
                            color: "#B85C42",
                            fontSize: 13,
                            cursor: "pointer",
                            transition: "color .2s"
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.color = "#F2DACD"}
                          onMouseLeave={(e) => e.currentTarget.style.color = "#B85C42"}
                          title="Ver últimas 5 actuaciones"
                        >
                          {p.name}
                        </div>
                        <div style={{ fontSize: 11, color: "#7E7176" }}>
                          {p.stats.map((s, j) => `${s.name}: ${s.value}`).join(" · ")}
                        </div>
                        {isLive && (shots || shotsOnTarget) && (
                          <div style={{ marginTop: 6, padding: "6px 8px", background: "#F3E6DE", borderRadius: 6, border: "1px solid #22c55e33", display: "flex", gap: 8 }}>
                            {shots && (
                              <div style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 3 }}>
                                <span style={{ color: "#7E7176" }}>🎯 Tiros:</span>
                                <span style={{ color: "#6F8F7A", fontWeight: 700 }}>{shots.value}</span>
                              </div>
                            )}
                            {shotsOnTarget && (
                              <div style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 3 }}>
                                <span style={{ color: "#7E7176" }}>🥅 A puerta:</span>
                                <span style={{ color: "#B85C42", fontWeight: 700 }}>{shotsOnTarget.value}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Estadisticas del partido (futbol): momentum, comparativa y acciones.
              Sustituye a la tabla plana de ESPN; `respaldo` es lo que ya venia
              de ESPN por si FotMob no publica este partido. */}
          {sport === "soccer" ? (
            <EstadisticasPartido
              key={eventId}
              eventId={eventId}
              league={liga}
              respaldo={groups}
            />
          ) : null}

          {/* Estadisticas por equipo (resto de deportes: NFL, NBA, MLB...):
              mismo aspecto que las de futbol, con el respaldo de ESPN. */}
          {sport !== "soccer" ? (
            <EstadisticasPartido
              key={`stats-${eventId}`}
              eventId={eventId}
              league={liga}
              sport={sport}
              respaldo={groups}
              equipos={[home, away].filter(Boolean).map((t) => ({
                nombre: t?.name || t?.short_name || "?",
                escudo: t?.logo || null,
                color: t?.color || null,
              }))}
            />
          ) : null}

        {/* Tabla de posiciones de la liga (futbol y NFL) */}
        {(sport === "soccer" || sport === "nfl") && (
          <div className="sd-card" data-tab="tabla">
            <TablaPosiciones
              league={sport === "nfl" ? "nfl" : liga || detail.league || null}
              sport={sport}
            />
          </div>
        )}
      </div>

      {Object.keys(groups).length === 0 && linesLen === 0 && h2h.length === 0 && keyPlayers.length === 0 && (
        <p style={{ color: "#7E7176", textAlign: "center" }}>
          Las estadisticas detalladas estan disponibles cuando el partido comience.
        </p>
      )}

      {/* Modal de últimas 5 actuaciones del jugador */}
      {selectedPlayer && (
        <PlayerLast5Modal
          player={selectedPlayer}
          onClose={() => setSelectedPlayer(null)}
        />
      )}
    </div>
    </section>
  );
}

/* ---------- Vista principal de Estadisticas ---------- */
function Stats() {
  const [sport, setSport] = useState("soccer");
  const [league, setLeague] = useState(null);
  const [leagues, setLeagues] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [selected, setSelected] = useState(null);
  // Partidos abiertos desde otro partido (ultimos partidos / H2H): se
  // guardan para que "Volver" regrese al partido anterior y no a la lista.
  const [pila, setPila] = useState([]);
  const [filter, setFilter] = useState("all"); // all | in | pre | post
  const [dayFilter, setDayFilter] = useState(0); // -1..2 (0 = hoy)
  const [modo, setModo] = useState("partidos"); // partidos | favoritos | torneos
  const [mostrarCuotas, setMostrarCuotas] = useState(true);
  const [favs, setFavs] = useState({}); // "equipo:<id>" -> true

  useEffect(() => {
    async function loadLeagues() {
      const session = getStoredSession();
      if (!session) return;
      try {
        const result = await fetchLeagues(session);
        // Cargar las ligas/categorias del deporte activo (si el backend las provee)
        setLeagues(result?.[sport] || []);
      } catch {}
    }
    loadLeagues();
  }, [sport]);

  const load = useCallback(async () => {
    const session = getStoredSession();
    if (!session) {
      // Sin sesion no hay peticion: cerrar el spinner para no quedarse
      // "Cargando partidos..." para siempre.
      setLoading(false);
      return;
    }
    setLoading(true);
    const categoria = SPORTS.find((sp) => sp.key === sport) || SPORTS[0];
    // Un reintento automatico si se aborta por timeout: la primera carga en
    // frio del backend (futbol) puede rozar el limite.
    for (let intento = 0; intento < 2; intento++) {
      try {
        const resultados = await Promise.all(
          categoria.deportes.map((clave) =>
            fetchSportGames(session, clave, categoria.deportes.length === 1 ? league : null, dayFilter)
          )
        );
        const games = resultados.flatMap((r) => (Array.isArray(r?.games) ? r.games : []));
        setData({ games });
        setError(games.length ? null : (resultados.find((r) => r?.error)?.error || null));
        setLastUpdate(new Date());
        setLoading(false);
        return;
      } catch (err) {
        if (err?.name === "AbortError" && intento === 0) {
          await new Promise((r) => setTimeout(r, 2000));
          continue;
        }
        if (err?.name === "AbortError") {
          setError("La carga tardo demasiado. Reintenta en unos segundos.");
        } else {
          setError(err.message);
        }
        setLoading(false);
        return;
      }
    }
  }, [sport, league, dayFilter]);

  useEffect(() => {
    setSelected(null);
    load();
    const interval = setInterval(load, REFRESH_MS);
    return () => clearInterval(interval);
  }, [load]);

  // Cargar favoritos (para las estrellas y el orden de la lista)
  useEffect(() => {
    (async () => {
      const session = getStoredSession();
      if (!session) return;
      try {
        const r = await fetchFavoritos(session);
        const map = {};
        for (const f of r?.favoritos || []) {
          if (f.tipo === "equipo") map[`equipo:${f.ref_id}`] = true;
        }
        setFavs(map);
      } catch {}
    })();
  }, []);

  async function toggleFav(game) {
    const session = getStoredSession();
    if (!session) return;
    // Favorito rapido por equipo visitante (el de arriba de la tarjeta).
    const team = game?.away;
    if (!team?.id) return;
    const key = `equipo:${team.id}`;
    try {
      if (favs[key]) {
        await removeFavorito(session, "equipo", team.id);
        setFavs((prev) => { const n = { ...prev }; delete n[key]; return n; });
      } else {
        await addFavorito(session, {
          tipo: "equipo",
          ref_id: String(team.id),
          nombre: team.name || team.short_name || "?",
          sport: game.sport || sport,
          logo: team.logo || null,
        });
        setFavs((prev) => ({ ...prev, [key]: true }));
      }
    } catch {}
  }

  // NOTA: el SSE se retiro: el proxy de Northflank bufferiza el stream y los
  // eventos no llegan al cliente (verificado en produccion). El polling de
  // 60s + cache calentado cubre la actualizacion.

  function abrirPartido(eventId, ligaPartido) {
    if (!eventId || String(eventId) === String(selected?.id)) return;
    if (selected) setPila((p) => [...p, selected]);
    setSelected({ id: String(eventId), sport: selected?.sport || sport, league: ligaPartido || selected?.league || null });
    window.scrollTo({ top: 0 });
  }

  function volverDePartido() {
    const previo = pila[pila.length - 1];
    if (previo) {
      setSelected(previo);
      setPila(pila.slice(0, -1));
    } else {
      setSelected(null);
    }
  }

  if (selected) {
    return (
      <GameDetail
        key={`${selected.sport}-${selected.id}`}
        sport={selected.sport}
        eventId={selected.id}
        league={selected.league || null}
        onBack={volverDePartido}
        onOpenGame={abrirPartido}
      />
    );
  }

  const games = data?.games || [];
  const upcoming = games.filter((g) => g.state === "pre");
  const live = games.filter((g) => g.state === "in");
  const finished = games.filter((g) => g.state === "post");

  // Filtrar por estado
  let displayGames = games;
  if (filter === "in") displayGames = live;
  else if (filter === "pre") displayGames = upcoming;
  else if (filter === "post") displayGames = finished;

  // Favoritos primero (manteniendo el orden en vivo -> hora dentro de cada grupo)
  if (Object.keys(favs).length > 0) {
    const esFav = (g) => (favs[`equipo:${g.away?.id}`] || favs[`equipo:${g.home?.id}`]) ? 0 : 1;
    displayGames = [...displayGames].sort((a, b) => esFav(a) - esFav(b));
  }

  const esFavGame = (g) => Boolean(favs[`equipo:${g.home?.id}`] || favs[`equipo:${g.away?.id}`]);
  const favoritos = displayGames.filter(esFavGame);
  if (modo === "favoritos") displayGames = favoritos;

  const etiquetaDia = (d) => {
    if (d === null || d === undefined) return "Todos";
    if (d === 0) return "Hoy";
    if (d === -1) return "Ayer";
    if (d === 1) return "Mañana";
    if (d === 2) return "Pasado mañana";
    return "";
  };
  const moverDia = (delta) => {
    const actual = dayFilter === null ? 0 : dayFilter;
    setDayFilter(Math.max(-1, Math.min(2, actual + delta)));
  };

  function listaTorneos() {
    return (
      <div className="stats-torneos">
        <button
          type="button"
          className={!league ? "stats-torneo activo" : "stats-torneo"}
          onClick={() => { setLeague(null); setModo("partidos"); }}
        >
          🌍 Todas las ligas
        </button>
        {leagues.map((l) => (
          <button
            key={l.code}
            type="button"
            className={league === l.code ? "stats-torneo activo" : "stats-torneo"}
            onClick={() => { setLeague(l.code); setModo("partidos"); }}
          >
            {l.name}
          </button>
        ))}
        {!leagues.length && (
          <p className="stats-vacio">No hay torneos disponibles para este deporte.</p>
        )}
      </div>
    );
  }

  return (
    <section className="tool-page stats-page">
      <div className="tool-panel stats-panel" style={{ width: "100%", maxWidth: 1180, margin: "0 auto", boxSizing: "border-box" }}>
        <div className="stats-head">
          <h2 className="stats-title">Estadísticas en vivo</h2>
          <span className="stats-updated">
            {lastUpdate && `Actualizado ${lastUpdate.toLocaleTimeString("es-NI")} · `}auto cada 60s
          </span>
        </div>

        {/* ==== TELÉFONO: iconos de deporte + Partidos / Torneos ==== */}
        <div className="stats-mobile">
          <div className="stats-sports" role="tablist" aria-label="Deportes">
            {SPORTS.map((sp) => {
              const active = sport === sp.key;
              return (
                <button
                  key={sp.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={active ? "stats-sport activo" : "stats-sport"}
                  onClick={() => { setSport(sp.key); setLeague(null); setFilter("all"); setModo("partidos"); }}
                >
                  <span className="stats-sport-icon" aria-hidden="true">{sp.icon}</span>
                  <span className="stats-sport-label">{sp.label}</span>
                </button>
              );
            })}
          </div>
          <div className="stats-seg" role="tablist" aria-label="Vista">
            <button
              type="button"
              role="tab"
              aria-selected={modo !== "torneos"}
              className={modo !== "torneos" ? "stats-seg-btn activo" : "stats-seg-btn"}
              onClick={() => setModo("partidos")}
            >
              Partidos
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modo === "torneos"}
              className={modo === "torneos" ? "stats-seg-btn activo" : "stats-seg-btn"}
              onClick={() => setModo("torneos")}
            >
              Torneos
            </button>
          </div>
        </div>

        {/* ==== COMPUTADORA: tabs + día + estados + cuotas ==== */}
        <div className="stats-desktop">
          <div className="stats-sports" role="tablist" aria-label="Deportes">
            {SPORTS.map((sp) => {
              const active = sport === sp.key;
              return (
                <button
                  key={sp.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={active ? "stats-sport activo" : "stats-sport"}
                  onClick={() => { setSport(sp.key); setLeague(null); setFilter("all"); setModo("partidos"); }}
                >
                  <span className="stats-sport-icon" aria-hidden="true">{sp.icon}</span>
                  <span className="stats-sport-label">{sp.label}</span>
                </button>
              );
            })}
          </div>

          <div className="stats-desk-row">
            <div className="stats-tabs" role="tablist" aria-label="Tipo de vista">
              <button
                type="button"
                role="tab"
                aria-selected={modo === "partidos"}
                className={modo === "partidos" ? "stats-tab activo" : "stats-tab"}
                onClick={() => setModo("partidos")}
              >
                Todos
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modo === "favoritos"}
                className={modo === "favoritos" ? "stats-tab activo" : "stats-tab"}
                onClick={() => setModo("favoritos")}
              >
                Favoritos
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modo === "torneos"}
                className={modo === "torneos" ? "stats-tab activo" : "stats-tab"}
                onClick={() => setModo("torneos")}
              >
                Competiciones
              </button>
            </div>

            <div className="stats-datenav" aria-label="Día">
              <button type="button" onClick={() => moverDia(-1)} aria-label="Día anterior">‹</button>
              <button
                type="button"
                className="stats-datenav-label"
                onClick={() => setDayFilter(0)}
                title="Ir a hoy"
              >
                {etiquetaDia(dayFilter)}
              </button>
              <button type="button" onClick={() => moverDia(1)} aria-label="Día siguiente">›</button>
            </div>
          </div>

          {modo !== "torneos" && (
            <div className="stats-desk-row stats-desk-filtros">
              <div className="stats-chips" role="tablist" aria-label="Estado">
                {[
                  { key: "all", label: "Todos" },
                  { key: "in", label: `En vivo (${live.length})`, vivo: true },
                  { key: "post", label: "Finalizados" },
                  { key: "pre", label: "Próximos" },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    role="tab"
                    aria-selected={filter === f.key}
                    className={`stats-chip${filter === f.key ? " activo" : ""}${f.vivo ? " stats-chip--vivo" : ""}`}
                    onClick={() => setFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <label className="stats-odds">
                <span>Cuotas</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={mostrarCuotas}
                  aria-label="Mostrar cuotas"
                  className={mostrarCuotas ? "stats-switch on" : "stats-switch"}
                  onClick={() => setMostrarCuotas((v) => !v)}
                >
                  <span />
                </button>
              </label>
            </div>
          )}
        </div>

        {/* Contenido */}
        {modo === "torneos" ? (
          listaTorneos()
        ) : loading ? (
          <LoadingScreen sport={sport} />
        ) : error ? (
          <p style={{ color: "#6F8F7A" }}>Error: {error}</p>
        ) : displayGames.length === 0 ? (
          <p className="stats-vacio">
            {modo === "favoritos"
              ? "No tienes equipos favoritos para este día. Toca la estrella de un partido para agregarlo."
              : "No hay partidos en esta categoria."}
          </p>
        ) : (
          <LigasCanzu
            games={displayGames}
            mostrarCuotas={mostrarCuotas}
            onOpen={(game) => {
              setPila([]);
              setSelected({
                id: game.id,
                sport: game.sport || sport,
                league: sport === "soccer" ? game.league_code || null : null,
              });
            }}
            esFav={esFavGame}
            onToggleFav={toggleFav}
          />
        )}
      </div>
    </section>
  );
}

export default Stats;