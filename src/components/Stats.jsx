import { useEffect, useState, useCallback, useRef } from "react";
import {
  getStoredSession,
  fetchSportGames,
  fetchGameDetail,
  fetchLeagues,
  fetchAiAnalysis,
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
import LigasCanzu from "./LigasCanzu";
import TrackerPartido from "./TrackerPartido";
import NbaAnalytics from "./NbaAnalytics";
import NbaBoxscore from "./NbaBoxscore";
import NbaPlantilla from "./NbaPlantilla";
import H2HSection from "./H2HSection";

const SPORTS = [
  { key: "soccer", label: "⚽ Futbol" },
  { key: "nba", label: "🏀 NBA" },
  { key: "mlb", label: "⚾ MLB" },
  { key: "nfl", label: "🏈 NFL" },
  { key: "tennis", label: "🎾 Tenis" },
  { key: "mma", label: "🥊 MMA/UFC" },
];

const SPORT_THEMES = {
  soccer: { grad: "linear-gradient(135deg,#DDE7DE 0%,#B85C42 50%,#DDE7DE 100%)", accent: "#6F8F7A" },
  nba: { grad: "linear-gradient(135deg,#B85C42 0%,#B85C42 50%,#F2DACD 100%)", accent: "#B85C42" },
  mlb: { grad: "linear-gradient(135deg,#B85C42 0%,#B85C42 50%,#F2DACD 100%)", accent: "#B85C42" },
  nfl: { grad: "linear-gradient(135deg,#B85C42 0%,#6F8F7A 50%,#F2DACD 100%)", accent: "#DDE7DE" },
  tennis: { grad: "linear-gradient(135deg,#DDE7DE 0%,#6F8F7A 50%,#DDE7DE 100%)", accent: "#6F8F7A" },
  mma: { grad: "linear-gradient(135deg,#DDE7DE 0%,#6F8F7A 50%,#DDE7DE 100%)", accent: "#DDE7DE" },
};

const REFRESH_MS = 60_000;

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

function Scoreboard({ detail }) {
  const theme = SPORT_THEMES[detail.sport] || SPORT_THEMES.soccer;
  const away = detail.teams?.find((t) => t.homeAway !== "home") || detail.teams?.[0];
  const home = detail.teams?.find((t) => t.homeAway === "home") || detail.teams?.[1];
  const sit = detail.state === "in" ? detail.situation : null;
  const isMLB = detail.sport === "mlb";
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

/* ---------- Efecto de escritura para IA ---------- */
function TypewriterText({ text, speed = 20 }) {
  const [displayed, setDisplayed] = useState("");
  const [done, setDone] = useState(false);
  const indexRef = useRef(0);

  useEffect(() => {
    if (!text) return;
    setDisplayed("");
    setDone(false);
    indexRef.current = 0;

    const interval = setInterval(() => {
      if (indexRef.current < text.length) {
        setDisplayed(text.slice(0, indexRef.current + 1));
        indexRef.current += 1;
      } else {
        setDone(true);
        clearInterval(interval);
      }
    }, speed);

    return () => clearInterval(interval);
  }, [text, speed]);

  return (
    <span>
      {displayed}
      {!done && <span style={{ opacity: 0.5, animation: "blink 1s infinite" }}>▋</span>}
      <style>{`@keyframes blink { 50% { opacity: 0; } }`}</style>
    </span>
  );
}

/* ---------- Vista de detalle del partido ---------- */
/* ---------- Tabla de posiciones de la liga del partido ---------- */
function TablaPosiciones({ league }) {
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
    const color = res === "W" ? "#6F8F7A" : res === "L" ? "#6F8F7A" : "#7E7176";
    return (
      <span key={res + Math.random()} style={{
        background: color, color: "#FFFFFF", borderRadius: 4,
        fontSize: 9, fontWeight: 800, padding: "2px 4px", minWidth: 14,
        display: "inline-flex", justifyContent: "center",
      }}>
        {res === "W" ? "W" : res === "L" ? "L" : "D"}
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
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStarted, setAiStarted] = useState(false);
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [tab, setTab] = useState("resumen"); // pestañas del detalle
  const [favs, setFavs] = useState({}); // clave "equipo:<id>" -> true
  const [shareCopied, setShareCopied] = useState(false);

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
        if (!cancelled) setError(err.message);
      }
    }
    load();
    const interval = setInterval(load, REFRESH_MS);
    return () => { cancelled = true; clearInterval(interval); };
  }, [sport, eventId, league]);

  // Auto-cargar analisis IA cuando el detalle este listo
  useEffect(() => {
    if (detail && !detail.error && !aiStarted) {
      setAiStarted(true);
      loadAi();
    }
  }, [detail, aiStarted]);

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

  function textoAnalisis() {
    if (!aiAnalysis?.analysis) return "";
    const det = detail || {};
    const titulo = det.name || [det.away?.name, "vs", det.home?.name].filter(Boolean).join(" ") || "";
    return `🤖 Análisis IA — ${titulo}\n\n${aiAnalysis.analysis}\n\nvia 3SIXTYBETS`;
  }

  async function copiarAnalisis() {
    try {
      await navigator.clipboard.writeText(textoAnalisis());
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {}
  }

  function compartirWhatsapp() {
    const t = textoAnalisis();
    if (!t) return;
    window.open(`https://wa.me/?text=${encodeURIComponent(t)}`, "_blank");
  }

  async function loadAi() {
    const session = getStoredSession();
    if (!session) return;
    setAiLoading(true);
    try {
      const result = await fetchAiAnalysis(session, sport, eventId);
      setAiAnalysis(result);
    } catch (err) {
      setAiAnalysis({ analysis: `Error: ${err.message}` });
    } finally {
      setAiLoading(false);
    }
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
  const hayBoxscore =
    sport === "nba" && (detail.players_box || []).some((b) => (b.jugadores || []).length > 0);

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

  return (
    <section className="tool-page">
    <div className="tool-panel" style={{ width: "100%", maxWidth: 820, margin: "0 auto", padding: "12px 14px 14px", boxSizing: "border-box" }}>
      <Scoreboard detail={detail} />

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
          { key: "alineacion", label: "Alineación" },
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
      </div>

      {/* Contenido en una sola columna de tarjetas (estilo app) */}
      <div className="sd-stack" data-activa={tab}>
        {/* Tracker en directo ARRIBA del resumen: es lo primero que se quiere
            ver al abrir un partido en juego. Si el partido no lo publica, no
            se pinta nada (soloSiHay). */}
        {sport === "soccer" ? (
          <TrackerPartido
            key={`trk-${eventId}`}
            eventId={eventId}
            league={liga}
            dataTab="resumen"
            soloSiHay
          />
        ) : null}

        {/* Modelo y mercado SIEMPRE primero: es lo que se mira antes de apostar */}
        <ContextoPartido
          seccion="modelo"
          predictor={detail.predictor}
          odds={detail.odds}
          injuries={detail.injuries}
          equipos={detail.teams || []}
        />

        {/* Analisis IA - PRIORIDAD arriba */}
        <div className="sd-card" data-tab="resumen">
            <h3 style={sectionTitle()}>🤖 Analisis de la IA</h3>
            {aiLoading && (
              <div style={{ background: "#F3E6DE", border: `1px solid ${theme.accent}44`, borderRadius: 10, padding: 14, display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 20, height: 20, borderRadius: "50%", border: `3px solid ${theme.accent}33`, borderTopColor: theme.accent, animation: "spin 1s linear infinite" }} />
                <span style={{ color: "#7E7176", fontSize: 13 }}>La IA esta analizando el partido...</span>
              </div>
            )}
            {!aiLoading && aiAnalysis && (
              <div style={{ background: "#F3E6DE", border: `1px solid ${theme.accent}44`, borderRadius: 10, padding: 14, whiteSpace: "pre-wrap", fontSize: 13, color: "#241D20", lineHeight: 1.6, minHeight: 60 }}>
                <TypewriterText text={aiAnalysis.analysis} />
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button
                    onClick={copiarAnalisis}
                    style={{ flex: 1, padding: "8px 10px", borderRadius: 8, border: "1px solid #EFDCD2", background: "#F3E6DE", color: shareCopied ? "#6F8F7A" : "#241D20", cursor: "pointer", fontSize: 12 }}
                  >
                    {shareCopied ? "✓ Copiado" : "📋 Copiar"}
                  </button>
                  <button
                    onClick={compartirWhatsapp}
                    style={{ flex: 1, padding: "8px 10px", borderRadius: 8, border: "1px solid #EFDCD2", background: "#F3E6DE", color: "#241D20", cursor: "pointer", fontSize: 12 }}
                  >
                    💬 WhatsApp
                  </button>
                </div>
              </div>
            )}
            {!aiLoading && !aiAnalysis && (
              <button onClick={loadAi} style={{ width: "100%", padding: "10px", borderRadius: 10, border: `1px solid ${theme.accent}`, background: `${theme.accent}11`, color: theme.accent, cursor: "pointer", fontWeight: 700 }}>
                🤖 IA Analizando el partido..
              </button>
            )}
          </div>

        {/* Alineacion: boxscore en vivo (NBA), oficial de FotMob o once probable */}
        <div className="sd-card" data-tab="alineacion">
          <h3 style={sectionTitle()}>
            {sport === "nba"
              ? hayBoxscore
                ? "🏀 Boxscore en vivo"
                : "🏀 Plantilla y promedios"
              : "👥 Alineación"}
          </h3>
          {sport === "nba" ? (
            hayBoxscore ? (
              <>
                <NbaBoxscore
                  playersBox={detail.players_box || []}
                  equipos={detail.teams || []}
                  estado={detail.state}
                  status={detail.status}
                  clock={detail.clock}
                />
                <details className="nba-caja bs-promedios">
                  <summary>📊 Promedios de temporada de la plantilla</summary>
                  <NbaPlantilla equipos={detail.teams || []} />
                </details>
              </>
            ) : (
              <NbaPlantilla equipos={detail.teams || []} />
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

          {/* Estadisticas por equipo (resto de deportes) */}
          {sport !== "soccer" &&
            Object.keys(groups).length > 0 &&
            Object.entries(groups).map(([cat, list]) => (
              <div key={cat} className="sd-card" data-tab="stats">
                <h3 style={sectionTitle()}>📊 {cat}</h3>
                {list.map((s, i) => (
                  <StatBar key={i} stat={s} awayColor="#B85C42" homeColor="#6F8F7A" />
                ))}
              </div>
            ))}

        {/* Tabla de posiciones de la liga (solo futbol) */}
        {sport === "soccer" && (
          <div className="sd-card" data-tab="tabla">
            <TablaPosiciones league={liga || detail.league || null} />
          </div>
        )}
      </div>

      {Object.keys(groups).length === 0 && linesLen === 0 && h2h.length === 0 && keyPlayers.length === 0 && !aiAnalysis && (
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
  const [dayFilter, setDayFilter] = useState(null); // null=todo | -1..2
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
    if (!session) return;
    setLoading(true);
    try {
      const result = await fetchSportGames(session, sport, league, dayFilter);
      setData(result);
      setError(result?.error || null);
      setLastUpdate(new Date());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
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
    setSelected({ id: String(eventId), sport, league: ligaPartido || selected?.league || null });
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

  return (
    <section className="tool-page">
      <div className="tool-panel" style={{ width: "100%", maxWidth: 1180, margin: "0 auto", boxSizing: "border-box" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <h2 style={{ margin: 0 }}>Estadisticas en vivo</h2>
          <span style={{ fontSize: 12, color: "#7E7176" }}>
            {lastUpdate && `Actualizado ${lastUpdate.toLocaleTimeString("es-NI")}`} · auto cada 60s
          </span>
        </div>

        {/* Tabs por deporte */}
        <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
          {SPORTS.map((s) => {
            const active = sport === s.key;
            const th = SPORT_THEMES[s.key];
            return (
              <button
                key={s.key}
                onClick={() => { setSport(s.key); setLeague(null); setFilter("all"); }}
                style={{
                  padding: "8px 14px",
                  borderRadius: 10,
                  border: `1px solid ${active ? th.accent : "#EFDCD2"}`,
                  background: active ? th.grad : "#FFFFFF",
                  color: active ? "#FFFFFF" : "#241D20",
                  cursor: "pointer",
                  fontWeight: active ? 700 : 400,
                  boxShadow: active ? `0 0 12px ${th.accent}44` : "none",
                }}
              >
                {s.label}
              </button>
            );
          })}
        </div>

        {/* Selector de liga: disponibles para futbol, tenis y MMA (según backend) */}
        {leagues.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <select
              value={league || ""}
              onChange={(e) => setLeague(e.target.value || null)}
              style={{
                width: "100%",
                maxWidth: 420,
                padding: "8px 12px",
                borderRadius: 10,
                border: "1px solid #EFDCD2",
                background: "#F3E6DE",
                color: "#241D20",
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              <option value="">🌍 Todas las ligas</option>
              {leagues.map((l) => (
                <option key={l.code} value={l.code}>{l.name}</option>
              ))}
            </select>
          </div>
        )}

        {/* Filtros por estado */}
        <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          {[
            { key: "all", label: "📋 Todos", count: games.length },
            { key: "in", label: "🔴 En vivo", count: live.length },
            { key: "pre", label: "📅 Proximos", count: upcoming.length },
            { key: "post", label: "✅ Finalizados", count: finished.length },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                border: `1px solid ${filter === f.key ? "#E0CCC2" : "#EFDCD2"}`,
                background: filter === f.key ? "#EFDCD2" : "transparent",
                color: filter === f.key ? "#241D20" : "#7E7176",
                cursor: "pointer",
                fontSize: 12,
                fontWeight: filter === f.key ? 700 : 400,
              }}
            >
              {f.label} ({f.count})
            </button>
          ))}
        </div>

        {/* Filtro por dia (hora Nicaragua) */}
        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
          {[
            { key: null, label: "🗓️ Todos los dias" },
            { key: -1, label: "⬅️ Ayer" },
            { key: 0, label: "Hoy" },
            { key: 1, label: "Mañana" },
            { key: 2, label: "Pasado manana" },
          ].map((d) => (
            <button
              key={String(d.key)}
              onClick={() => setDayFilter(d.key)}
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                border: `1px solid ${dayFilter === d.key ? (SPORT_THEMES[sport] || SPORT_THEMES.soccer).accent : "#EFDCD2"}`,
                background: dayFilter === d.key ? "#EFDCD2" : "transparent",
                color: dayFilter === d.key ? "#241D20" : "#7E7176",
                cursor: "pointer",
                fontSize: 12,
                fontWeight: dayFilter === d.key ? 700 : 400,
              }}
            >
              {d.label}
            </button>
          ))}
        </div>

        {/* Contenido */}
        {loading ? (
          <LoadingScreen sport={sport} />
        ) : error ? (
          <p style={{ color: "#6F8F7A" }}>Error: {error}</p>
        ) : displayGames.length === 0 ? (
          <p style={{ color: "#7E7176", marginTop: 20, textAlign: "center" }}>
            No hay partidos en esta categoria.
          </p>
        ) : (
          <LigasCanzu
            games={displayGames}
            onOpen={(game) => {
              setPila([]);
              setSelected({
                id: game.id,
                sport,
                league: sport === "soccer" ? game.league_code || null : null,
              });
            }}
            esFav={(g) => Boolean(favs[`equipo:${g.home?.id}`] || favs[`equipo:${g.away?.id}`])}
            onToggleFav={toggleFav}
          />
        )}
      </div>
    </section>
  );
}

export default Stats;