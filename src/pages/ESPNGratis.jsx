import { useEffect, useMemo, useRef, useState } from "react";
import Hls from "hls.js";
import Alineacion from "../components/Alineacion";
import EstadisticasPartido from "../components/EstadisticasPartido";
import AvisosPartido from "../components/AvisosPartido";
import NbaBoxscore from "../components/NbaBoxscore";
import AdSense from "../components/AdSense";
import Confianza from "../components/Confianza";
import { cargarShaka, describirErrorShaka } from "../utils/shakaPlayer";
import { toProxyUrl } from "../utils/stream";

const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://api.threesixtybets.xyz"
).replace(/\/$/, "");

// TEMA NAVIDAD DE /espn-gratis: verde abeto, rojo y oro, nieve cayendo y
// luces que parpadean. Todo el CSS va aqui, con prefijo "nav-" para no
// chocar con el resto de la app.
const NAVIDAD_CSS = `
.espg-navidad {
  position: relative;
  min-height: 100vh;
  background:
    radial-gradient(circle at 12% 0%, rgba(255, 214, 120, 0.16), transparent 45%),
    radial-gradient(circle at 88% 8%, rgba(216, 30, 30, 0.22), transparent 42%),
    radial-gradient(circle at 50% 100%, #0d3b25 0%, #082418 55%, #061710 100%);
  overflow-x: hidden;
}
.espg-navidad .nav-contenido { position: relative; z-index: 1; }
.nav-copo {
  position: fixed; top: -10vh; line-height: 1; color: #ffffff;
  text-shadow: 0 0 6px rgba(255, 255, 255, 0.85); pointer-events: none;
  animation: navNieve linear infinite; will-change: transform;
}
@keyframes navNieve {
  0% { transform: translate3d(0, -12vh, 0) rotate(0deg); }
  100% { transform: translate3d(var(--nav-drift, 0px), 114vh, 0) rotate(360deg); }
}
@keyframes navParpadeo { 0%, 100% { opacity: 0.3; } 50% { opacity: 1; } }
@keyframes navOro {
  0%, 100% { text-shadow: 0 0 8px rgba(255, 204, 102, 0.55), 0 2px 0 #7a1010; }
  50% { text-shadow: 0 0 22px rgba(255, 226, 150, 0.98), 0 2px 0 #7a1010; }
}
@keyframes navBalanceo { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
.nav-titulo {
  font-weight: 900; font-size: 16px; letter-spacing: 0.4px; color: #ffe9b0;
  animation: navOro 2.8s ease-in-out infinite;
}
.nav-estrella { display: inline-block; animation: navBalanceo 1.6s ease-in-out infinite; transform-origin: 50% 60%; }
.marcador-navidad {
  position: relative; overflow: hidden; border-radius: 18px;
  padding: 18px 14px 16px; margin-bottom: 16px; color: #ffffff;
  background:
    radial-gradient(circle at 50% -40%, rgba(255, 214, 120, 0.4), transparent 62%),
    linear-gradient(155deg, #b01818 0%, #8c1016 38%, #0f5a33 100%);
  border: 2px solid #f2c14e;
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.06), 0 12px 34px rgba(0, 0, 0, 0.55),
    inset 0 0 46px rgba(0, 0, 0, 0.35);
}
.marcador-navidad::before {
  content: ""; position: absolute; left: 0; right: 0; top: 0; height: 8px;
  background: repeating-linear-gradient(90deg, #f7f7f7 0 12px, #d81e1e 12px 24px);
}
.marcador-navidad::after {
  content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 8px;
  background: repeating-linear-gradient(90deg, #0f5a33 0 12px, #f2c14e 12px 24px);
}
.luces-nav { display: flex; justify-content: center; gap: 7px; margin: 2px 0 10px; }
.luces-nav i {
  width: 8px; height: 8px; border-radius: 50%; display: inline-block;
  animation: navParpadeo 1.6s ease-in-out infinite;
}
.nav-equipo-nombre { font-weight: 800; font-size: 14.5px; color: #ffffff; text-shadow: 0 1px 3px rgba(0, 0, 0, 0.65); }
.nav-equipo-record { font-size: 11px; color: #ffe9b0; }
.nav-score {
  font-weight: 900; font-size: 38px; letter-spacing: 3px; line-height: 46px;
  color: #ffffff; font-variant-numeric: tabular-nums;
  text-shadow: 0 0 16px rgba(255, 215, 120, 0.9), 0 3px 0 #3d0a0a;
}
.nav-vs {
  font-weight: 900; font-size: 32px; letter-spacing: 2px; line-height: 46px;
  color: #ffe9b0; text-shadow: 0 0 16px rgba(255, 215, 120, 0.9), 0 3px 0 #3d0a0a;
}
.nav-envivo { font-size: 12.5px; color: #ffd76a; font-weight: 800; }
.nav-estado { font-size: 12px; color: #ffe9b0; font-weight: 700; }
.nav-liga { font-size: 11px; color: #cfe2d3; margin-top: 3px; }
.nav-panel {
  background: linear-gradient(180deg, rgba(16, 66, 42, 0.94), rgba(9, 36, 24, 0.94));
  border: 1px solid rgba(242, 193, 78, 0.45);
  border-radius: 14px; padding: 10px 12px; margin-bottom: 14px;
  color: #f7ecd4; box-shadow: 0 10px 26px rgba(0, 0, 0, 0.42);
}
.nav-panel-titulo { font-weight: 800; font-size: 13px; color: #ffe9b0; margin: 0 0 8px; }
.nav-tabla { width: 100%; border-collapse: collapse; font-size: 13px; }
.nav-tabla th { color: #ffd76a; font-weight: 800; font-size: 11px; padding: 2px 6px; }
.nav-tabla td { padding: 5px 6px; color: #fff7e6; }
.nav-cta {
  border-radius: 14px; padding: 14px 16px; margin-bottom: 14px;
  background: linear-gradient(160deg, rgba(176, 24, 24, 0.55), rgba(15, 90, 51, 0.55));
  border: 1px solid #f2c14e; color: #fff7e6;
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.42);
}
.nav-cta-titulo { font-weight: 900; font-size: 14.5px; color: #ffe9b0; margin-bottom: 4px; }
.nav-cta-texto { margin: 0 0 10px; font-size: 12.5px; color: #d9ead9; line-height: 1.5; }
.nav-cta-texto strong { color: #ffd76a; }
.nav-cta-btn {
  display: inline-block; padding: 10px 18px; border-radius: 10px;
  background: rgba(242, 193, 78, 0.16); border: 1px solid #f2c14e;
  color: #ffe9b0; font-weight: 900; font-size: 13px; text-decoration: none;
}
.nav-boxscore .pl-panel, .nav-boxscore .pl-equipo { border-color: rgba(242, 193, 78, 0.3); }
.nav-boxscore .pl-equipo-cab { background: rgba(255, 255, 255, 0.06); color: #ffe9b0; }
.nav-boxscore .pl-equipo-meta { color: #cfe2d3; }
.nav-boxscore .bs-barra {
  display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 8px;
}
.nav-boxscore .bs-live { color: #ffd76a; font-weight: 800; font-size: 12.5px; }
.nav-boxscore .bs-live i {
  display: inline-block; width: 8px; height: 8px; border-radius: 50%;
  background: #ff4d4d; margin-right: 6px; animation: navParpadeo 1.2s ease-in-out infinite;
}
.nav-boxscore .bs-final { color: #ffe9b0; font-weight: 800; font-size: 12.5px; }
.nav-boxscore .pl-intro { color: #cfe2d3; }
.nav-boxscore .nba-tabla td { color: #f7ecd4; border-top-color: rgba(242, 193, 78, 0.18); }
.nav-boxscore .nba-tabla th { color: #ffd76a; }
.nav-boxscore .nba-tabla th.activa { color: #ffffff; }
.nav-boxscore .nba-tabla tr:hover td { background: rgba(255, 255, 255, 0.06); }
.nav-boxscore .nba-td-nombre { color: #ffffff; }
.nav-boxscore .nba-titular { color: #ffd76a; }
.nav-boxscore .nba-ts { color: #ffd76a; }
.nav-boxscore .bs-totales td { color: #ffd76a; font-weight: 800; }
`;

const NAVIDAD = {
  minHeight: "100vh",
  color: "#F7ECD4",
  fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  boxSizing: "border-box",
};

// Nieve: copos que caen de arriba abajo por toda la pagina.
function Nieve() {
  const copos = useMemo(
    () =>
      Array.from({ length: 44 }, (_, i) => {
        const r = (n) => {
          const x = Math.sin((i + 1) * n) * 10000;
          return x - Math.floor(x);
        };
        return {
          left: `${Math.round(r(12.9898) * 100)}%`,
          size: `${9 + Math.round(r(78.233) * 15)}px`,
          duracion: `${8 + Math.round(r(37.719) * 12)}s`,
          retraso: `-${Math.round(r(93.989) * 20)}s`,
          drift: `${Math.round((r(45.164) - 0.5) * 120)}px`,
          opacidad: 0.35 + r(23.14) * 0.55,
        };
      }),
    [],
  );
  return (
    <div aria-hidden="true" style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0 }}>
      {copos.map((c, i) => (
        <span
          key={i}
          className="nav-copo"
          style={{
            left: c.left,
            fontSize: c.size,
            animationDuration: c.duracion,
            animationDelay: c.retraso,
            "--nav-drift": c.drift,
            opacity: c.opacidad,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
}

// Luces de colores que parpadean en la parte de arriba del marcador.
const COLORES_LUCES = ["#ff3b3b", "#ffd76a", "#3ddc84", "#58a6ff"];

function LucesNav() {
  return (
    <div className="luces-nav" aria-hidden="true">
      {Array.from({ length: 11 }, (_, i) => {
        const color = COLORES_LUCES[i % COLORES_LUCES.length];
        return (
          <i
            key={i}
            style={{
              background: color,
              boxShadow: `0 0 8px ${color}`,
              animationDelay: `${(i % 4) * 0.25}s`,
            }}
          />
        );
      })}
    </div>
  );
}

// Escudo del peleador/equipo: si el partido no trae logo (los eventos fijos
// de boxeo no lo traen), se pinta un cuadro con sus iniciales en vez del
// icono de imagen rota.
function Escudo({ name = "", logo, size = 44, recorte = false }) {
  if (logo) {
    return (
      <img
        src={logo}
        alt=""
        width={size}
        height={size}
        style={{
          display: "block", margin: "0 auto 6px", boxSizing: "border-box",
          objectFit: recorte ? "cover" : "contain",
          borderRadius: recorte ? "50%" : 12,
          border: "2px solid #F2C14E", padding: recorte ? 0 : 3,
          background: "rgba(255, 255, 255, 0.14)",
          boxShadow: "0 0 14px rgba(242, 193, 78, 0.45)",
        }}
      />
    );
  }
  const iniciales = (name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join("")
    .toUpperCase();
  return (
    <div
      style={{
        width: size, height: size, margin: "0 auto 6px", borderRadius: 12,
        background: "#FFE9B0", border: "2px solid #F2C14E", color: "#7A1010",
        boxShadow: "0 0 14px rgba(242, 193, 78, 0.45)",
        fontWeight: 800, fontSize: 16, letterSpacing: 1,
        display: "flex", alignItems: "center", justifyContent: "center",
      }}
    >
      {iniciales || "?"}
    </div>
  );
}

function fmtHora(iso) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "--:--";
  }
}

function restar(iso) {
  const t = new Date(iso).getTime() - Date.now();
  return Number.isFinite(t) ? Math.max(0, t) : 0;
}

// Señal de respaldo: mismo Stream 1 que sirve el backend.
const STREAM_FIJO = "https://barinaslive1.boldmss.com/ESPN_2/ESPN_2.isml/ESPN_2.m3u8";
const FALLBACK_STREAM = `${API_URL}/hls-proxy?url=${encodeURIComponent(STREAM_FIJO)}`;

// Señal del partido destacado: ESPN Deportes por iptvcat. Es http, así que
// pasa por /hls-proxy. Es la única señal de la página.
const STREAM_ESPN = "http://168.228.194.242:48002/play/a0of/index.m3u8?checkedby:iptvcat.net";
const STREAM_EMBED = `${API_URL}/hls-proxy?url=${encodeURIComponent(STREAM_ESPN)}`;

// Respaldo del partido programado: si el backend no responde con un partido
// (deploy pendiente o agenda caida), la pagina pinta Deportivo vs Real Madrid
// con sus senales. bigboss.bemtv.cn es la se\u00f1al principal (HLS).
const PARTIDO_RESPALDO = {
  inicio: "2026-12-20T20:00:00Z",
  liga: "LaLiga",
  home: { name: "Deportivo", logo: "https://a.espncdn.com/i/teamlogos/soccer/500/90.png" },
  away: { name: "Real Madrid", logo: "https://a.espncdn.com/i/teamlogos/soccer/500/86.png" },
  opciones: [
    { label: "STREAM 1", url: STREAM_ESPN },
  ],
};

function partidoRespaldo() {
  const kickoff = new Date(PARTIDO_RESPALDO.inicio).getTime();
  if (!Number.isFinite(kickoff)) return null;
  const ahora = Date.now();
  const apertura = kickoff - 15 * 60 * 1000;
  const cierre = kickoff + 300 * 60 * 1000;
  if (ahora > cierre) return null;
  const estado = ahora < apertura ? "pre" : (ahora < kickoff ? "pre" : "in");
  return {
    estado,
    status: estado === "in" ? "EN VIVO" : "Programado",
    liga: PARTIDO_RESPALDO.liga,
    sport: "soccer",
    teams: [
      { ...PARTIDO_RESPALDO.home, score: undefined },
      { ...PARTIDO_RESPALDO.away, score: undefined },
    ],
  };
}

// El backend ya entrega las señales pasadas por /hls-proxy; solo se envuelve
// lo que venga crudo (respaldo). Envolver dos veces encadena proxies y la
// señal no arranca.
function urlHls(url) {
  return /\/hls-proxy\?/i.test(String(url || "")) ? url : toProxyUrl(url);
}

// DASH: se reproduce con Shaka (se baja del CDN solo si el partido trae una
// opcion .mpd). dash.js se probo y no sirve para estas señales: el .mpd
// declara Widevine/PlayReady y pide Widevine, pero la llave que manda el
// backend es ClearKey; Shaka la fuerza y descifra sin servidor de licencias.

export default function ESPNGratis() {
  const [match, setMatch] = useState(null);
  const [respaldo, setRespaldo] = useState(false);
  const [cargando, setCargando] = useState(true);

  // El CSS global de la app pone body { overflow: hidden } (layout del chat):
  // en esta pagina independiente lo reactivamos para que se pueda scrollear.
  useEffect(() => {
    document.body.style.overflow = "auto";
    document.body.style.height = "auto";
    document.body.style.overflowX = "hidden";
    // Modo oscuro en /espn-gratis.
    const previo = document.documentElement.dataset.theme;
    document.documentElement.dataset.theme = "dark";
    // Titulo navideno de la pestana.
    const tituloPrevio = document.title;
    document.title = "🎄 Partido en vivo | ESPN Gratis";
    return () => {
      document.body.style.overflow = "";
      document.body.style.height = "";
      document.body.style.overflowX = "";
      document.title = tituloPrevio;
      if (previo) document.documentElement.dataset.theme = previo;
      else delete document.documentElement.dataset.theme;
    };
  }, []);

  // Marcador y estadisticas de la final: el partido lo decide el backend desde
  // su programacion (FREE_ESPN_EVENTOS); la pagina solo pinta.
  useEffect(() => {
    let alive = true;
    async function cargarPartido() {
      try {
        const r = await fetch(`${API_URL}/tv-live/match`, { cache: "no-store" });
        const d = await r.json().catch(() => ({}));
        if (!alive || !r.ok) return;
        if (d?.teams?.length) {
          setMatch(d);
          setRespaldo(false);
          return;
        }
      } catch {
        /* backend/ESPN caidos: se prueba el respaldo */
      }
      if (!alive) return;
      const alt = partidoRespaldo();
      if (alt) {
        setMatch(alt);
        setRespaldo(true);
      }
    }
    cargarPartido();
    const id = setInterval(cargarPartido, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  useEffect(() => { setCargando(false); }, []);

  const home = match?.teams?.[0] || {};
  const away = match?.teams?.[1] || {};
  // Goles separados por equipo: dos columnas bajo el marcador, una por equipo.
  const golesDe = (team, lado) =>
    (match?.goleadores || []).filter((g) => {
      if (g.lado) return g.lado === lado;
      return Boolean(g.equipo) && (g.equipo === team?.name || g.equipo === team?.short_name);
    });
  const agruparGoles = (lista) => {
    const porJugador = new Map();
    for (const g of lista || []) {
      const clave = g.jugador || "?";
      if (!porJugador.has(clave)) porJugador.set(clave, []);
      porJugador.get(clave).push(g.minuto || "");
    }
    return [...porJugador.entries()]
      .map(([jugador, minutos]) => {
        const orden = [...minutos].sort((a, b) => (parseFloat(b) || 0) - (parseFloat(a) || 0));
        return { jugador, minutos: orden, max: Math.max(0, ...minutos.map((m) => parseFloat(m) || 0)) };
      })
      .sort((a, b) => b.max - a.max);
  };
  const enVivo = match?.estado === "in";
  // Cuartos y boxscore SOLO con el partido ya iniciado (antes no existen).
  const iniciado = match?.estado === "in" || match?.estado === "post";
  // Periodo en espanol para el marcador en vivo (NBA/NFL): "1er cuarto".
  const periodoTexto = (() => {
    const n = Number(match?.periodo);
    if (!Number.isFinite(n) || n <= 0) return "";
    if (match?.sport === "soccer") return n <= 2 ? `${n}ª parte` : `Prórroga ${n - 2}`;
    if (n <= 4) return `${n}${n === 1 ? "er" : "º"} cuarto`;
    return `Prórroga ${n - 4}`;
  })();
  // Futbol: alineaciones y estadisticas/tracker de FotMob. La pagina es
  // publica, asi que se piden a /tv-live/* (sin sesion).
  const esFutbol = (match?.sport || "soccer") === "soccer";
  // Boxeo: las fotos de los peleadores van en redondo (recorte tipo retrato).
  const esBoxeo = match?.sport === "boxing";
  // Respaldo: la tabla plana de ESPN que ya trae /tv-live/match, para cuando
  // FotMob no publica el partido.
  const respaldoStats = home.statistics?.length
    ? {
        Estadisticas: (home.statistics || []).map((st, i) => ({
          name: (st.name || "")
            .replace(/([A-Z])/g, " $1")
            .replace(/^./, (c) => c.toUpperCase())
            .trim(),
          home: st.label ?? "-",
          away: away.statistics?.[i]?.label ?? "-",
        })),
      }
    : null;

  return (
    <div className="espg-navidad" style={NAVIDAD}>
      <style>{NAVIDAD_CSS}</style>
      <Nieve />
      <div className="nav-contenido" style={{ maxWidth: 900, margin: "0 auto", padding: "16px 12px 0" }}>
        <header style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <img
            src="/logo.png"
            alt=""
            width={38}
            height={38}
            style={{
              borderRadius: 12, border: "2px solid #F2C14E",
              boxShadow: "0 0 14px rgba(242, 193, 78, 0.5)",
            }}
          />
          <div>
            <div className="nav-titulo">
              <span className="nav-estrella">⭐</span> 🎄 Partido en vivo 🎄{" "}
              <span className="nav-estrella">⭐</span>
            </div>
            <div style={{ fontSize: 12, color: "#CFE2D3" }}>
              Transmisión navideña del partido destacado 🎅
            </div>
          </div>
          <div style={{
            marginLeft: "auto", display: "flex", alignItems: "center", gap: 8,
            flexWrap: "wrap", justifyContent: "flex-end",
          }}>
            {match?.teams?.length ? (
              <AvisosPartido
                id={`gratis:${home.name}-${away.name}`}
                titulo={`${home.name} - ${away.name}`}
                local={home.name}
                visitante={away.name}
                marcador={`${home.score ?? "-"} : ${away.score ?? "-"}`}
                estado={match.estado === "in" ? "EN VIVO" : match.estado === "post" ? "Finalizado" : "Programado"}
                sport={match?.sport || "soccer"}
                eventId={match?.event_id || ""}
                league={match?.league_code || ""}
                state={match?.estado}
                period={match?.periodo}
                status={match?.status}
                goles={match?.goleadores || []}
                invitarCuenta
              />
            ) : null}
            <a
              href="/?entrar=1"
              style={{
                padding: "8px 13px", borderRadius: 999,
                border: "1px solid rgba(242, 193, 78, 0.6)",
                background: "rgba(242, 193, 78, 0.12)", color: "#FFE9B0",
                fontWeight: 800, fontSize: 12.5, textDecoration: "none",
                whiteSpace: "nowrap",
              }}
            >
              Entrar
            </a>
          </div>
        </header>

        {/* ANUNCIO SUPERIOR (solo si AdSense esta configurado) */}
        <AdSense ubicacion="top" />

        {/* MARCADOR DEL PARTIDO (el backend elige el partido) */}
        {match?.teams?.length ? (
          <>
            <div className="marcador-navidad">
              <LucesNav />
              <div style={{
                display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
              }}>
                <div style={{ flex: 1, textAlign: "center" }}>
                  <Escudo name={home.name} logo={home.logo} size={esBoxeo ? 76 : 54} recorte={esBoxeo} />
                  <div className="nav-equipo-nombre">🎄 {home.name}</div>
                  {home.record ? (
                    <div className="nav-equipo-record">{home.record}</div>
                  ) : null}
                </div>
                <div style={{ textAlign: "center" }}>
                  {esBoxeo || home.score == null || away.score == null ? (
                    <div className="nav-vs">VS</div>
                  ) : (
                    <div className="nav-score">
                      {home.score} <span style={{ color: "#FFD76A" }}>:</span> {away.score}
                    </div>
                  )}
                  <div className={enVivo ? "nav-envivo" : "nav-estado"}>
                    {enVivo
                      ? `● EN VIVO ${[periodoTexto, match.reloj].filter(Boolean).join(" ")}`
                      : match.status || match.estado}
                  </div>
                  {esBoxeo && (match.boxeo?.asalto_max || match.boxeo?.peso) ? (
                    <div className="nav-liga">
                      {[match.boxeo?.asalto_max ? `${match.boxeo.asalto_max} asaltos` : null, match.boxeo?.peso]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  ) : null}
                  <div className="nav-liga">⭐ {match.liga} ⭐</div>
                </div>
                <div style={{ flex: 1, textAlign: "center" }}>
                  <Escudo name={away.name} logo={away.logo} size={esBoxeo ? 76 : 54} recorte={esBoxeo} />
                  <div className="nav-equipo-nombre">{away.name} 🎄</div>
                  {away.record ? (
                    <div className="nav-equipo-record">{away.record}</div>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Marcador por cuartos (NBA/NFL): debajo del marcador principal. */}
            {!esFutbol && iniciado ? <Cuartos equipos={match.teams || []} /> : null}

            {/* Goleadores: dos columnas bajo el marcador, una por equipo. */}
            {esFutbol && (match?.goleadores?.length ?? 0) > 0 ? (
              <div style={{
                display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 8,
                alignItems: "start", margin: "-4px 0 14px",
              }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 2, textAlign: "right" }}>
                  {agruparGoles(golesDe(home, "home")).map((g, i) => (
                    <div key={i} style={{ fontSize: 12, color: "var(--tsb-text-3)", lineHeight: 1.3 }}>
                      {g.jugador} {g.minutos.join(", ")}
                    </div>
                  ))}
                </div>
                <span aria-hidden="true" style={{ fontSize: 12, marginTop: 1 }}>🎁</span>
                <div style={{ display: "flex", flexDirection: "column", gap: 2, textAlign: "left" }}>
                  {agruparGoles(golesDe(away, "away")).map((g, i) => (
                    <div key={i} style={{ fontSize: 12, color: "var(--tsb-text-3)", lineHeight: 1.3 }}>
                      {g.jugador} {g.minutos.join(", ")}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}



            {/* ESTADISTICAS DE LA PELEA (UFC): golpes, takedowns y control
                vienen de la API core de ESPN; solo hay datos con la pelea ya
                empezada, asi que antes no se pinta la tabla. */}
            {match?.mma?.filas?.length ? (
              <div className="nav-panel">
                <div className="nav-panel-titulo">🎁 Estadísticas de la pelea</div>
                <table className="nav-tabla">
                  <thead>
                    <tr>
                      <th style={{ padding: "2px 6px" }} />
                      <th style={{ padding: "2px 6px" }}>
                        {home.short_name || home.name}
                      </th>
                      <th style={{ padding: "2px 6px" }}>
                        {away.short_name || away.name}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {match.mma.filas.map((f) => (
                      <tr key={f.label}>
                        <td style={{ color: "#FFE9B0", textAlign: "left" }}>{f.label}</td>
                        <td style={{ textAlign: "center", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{f.home}</td>
                        <td style={{ textAlign: "center", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{f.away}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {/* STREAM DEL PARTIDO: las señales las decide el backend según el
                evento programado (HLS, DASH+ClearKey o página embed). */}
            <SenalGratis opcionesForzadas={respaldo ? PARTIDO_RESPALDO.opciones : null} />

            {/* BOX SCORE (NBA): caja de jugadores del partido, en vivo. */}
            {match?.sport === "nba" && (match?.boxscore || []).some((b) => (b.jugadores || []).length) ? (
              <div className="nav-panel nav-boxscore" style={{ marginTop: 16 }}>
                <h3 style={{ margin: "0 0 8px", fontSize: 15, color: "#FFE9B0" }}>🎄 Box score 🎁</h3>
                <NbaBoxscore
                  playersBox={match.boxscore || []}
                  equipos={match.teams || []}
                  estado={match.estado}
                  status={match.status}
                  clock={match.reloj}
                />
              </div>
            ) : match?.sport === "nba" ? (
              <div className="nav-panel" style={{ marginTop: 16, textAlign: "center", fontSize: 13 }}>
                🎁 El box score aparece cuando empieza el partido.
              </div>
            ) : null}

            {/* ALINEACIONES + ESTADISTICAS (FotMob, respaldo de la tabla de ESPN) */}
            {esFutbol && match.event_id ? (
              <>\n                {/* Momentum arriba de la alineación */}
                {match.event_id && match.league_code && (
                  <EstadisticasPartido
                    eventId={match.event_id}
                    league={match.league_code || null}
                    respaldo={respaldoStats}
                    publico
                    dataTab="resumen"
                    soloMomentum
                  />
                )}\n\n                <h3 style={{ margin: "4px 0 8px", fontSize: 15 }}>👥 Alineaciones</h3>
                <Alineacion
                  sport="soccer"
                  eventId={match.event_id}
                  league={match.league_code || null}
                  publico
                />

                <h3 style={{ margin: "16px 0 8px", fontSize: 15 }}>📊 Estadisticas del partido</h3>
                <EstadisticasPartido
                  eventId={match.event_id}
                  league={match.league_code || null}
                  respaldo={respaldoStats}
                  publico
                />
              </>
            ) : null}
          </>
        ) : null}

        {cargando ? (
          <p style={{ color: "#CFE2D3" }}>🎄 Cargando el partido... 🎅</p>
        ) : (
          <>


            {/* CTA SUSCRIPCION: aqui se ve gratis; el resto del dia es Premium */}
            <div className="nav-cta">
              <div className="nav-cta-titulo">🎅 ¿Quieres ver TODOS los partidos?</div>
              <p className="nav-cta-texto">
                Todos los partidos, chat con IA y estadísticas en vivo.
                Planes desde <strong>$10</strong> (15 días ≈ $0.67/día) ·
                <strong> $15</strong> (30 días) ·
                <strong> $25</strong> (60 días).
                Pago seguro con tarjeta o criptomonedas.
              </p>
              <a href="/?page=credits" className="nav-cta-btn">
                🎁 Ver planes y suscribirme
              </a>
              <div style={{ marginTop: 10 }}>
                <Confianza dark compacto />
              </div>
            </div>

            {/* ANUNCIO INFERIOR (solo si AdSense esta configurado) */}
            <AdSense ubicacion="bottom" />


          </>
        )}

        {/* PIE LEGAL: enlaces obligatorios, siempre accesibles sin login */}
        <div className="nav-pie" style={{
          marginTop: 22, paddingTop: 14,
          display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center",
          fontSize: 12,
        }}>
          <a href="/terminos" style={{ color: "#FFD76A", fontWeight: 700 }}>🎄 Términos y Condiciones</a>
          <a href="/privacidad" style={{ color: "#FFD76A", fontWeight: 700 }}>Política de Privacidad</a>
          <a href="mailto:3sixtybets@gmail.com" style={{ color: "#FFD76A", fontWeight: 700 }}>Soporte</a>
          <span style={{ color: "#CFE2D3" }}>🎅 Solo mayores de 18 años</span>
        </div>
      </div>
    </div>
  );
}

// Botones de la barra del reproductor (iconos blancos, sin fondo).
const ICONO_BOTON = {
  display: "flex", alignItems: "center", justifyContent: "center",
  width: 34, height: 34, padding: 0, border: 0, borderRadius: 8,
  background: "transparent", color: "#FFFFFF", cursor: "pointer",
};

function IconoSonido() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="#FFFFFF" />
      <path d="M15.5 8.5a4.5 4.5 0 0 1 0 7" />
      <path d="M18 6a8 8 0 0 1 0 12" />
    </svg>
  );
}

function IconoMudo() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="#FFFFFF" />
      <path d="M16 9.5l5 5" />
      <path d="M21 9.5l-5 5" />
    </svg>
  );
}

function IconoPip() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <rect x="12" y="12" width="6" height="4.5" rx="1" fill="#FFFFFF" stroke="none" />
    </svg>
  );
}

function IconoPantalla() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9V5h4" />
      <path d="M20 9V5h-4" />
      <path d="M4 15v4h4" />
      <path d="M20 15v4h-4" />
    </svg>
  );
}

/** Reproductor de la señal del partido destacado.
 *
 *  El backend (/tv-live/stream) decide qué señales tocan según el evento
 *  programado y las entrega ya listas: una página embed (iframe), un HLS (que
 *  llega pasado por /hls-proxy con su Referer) o un DASH CENC con llave
 *  ClearKey, que dash.js descifra con el CDM del propio navegador.
 *  Si no hay evento programado se queda la señal de respaldo de siempre.
 */
function SenalGratis({ streamUrl = "", opcionesForzadas = null }) {
  const urlStream = streamUrl || `${API_URL}/tv-live/stream`;
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const dashRef = useRef(null);
  const [opciones, setOpciones] = useState([{ label: "STREAM 1", url: STREAM_EMBED }]);
  const [idx, setIdx] = useState(0);
  const [estado, setEstado] = useState("cargando"); // cargando | listo | error
  const [aviso, setAviso] = useState("");
  const [intento, setIntento] = useState(0);
  // Evento sin señales (boxeo exclusivo de Netflix): el backend manda el motivo
  // y en lugar del video se pinta ese aviso.
  const [motivo, setMotivo] = useState("");
  // Barra propia del reproductor (el video va sin los controles del navegador).
  const [silenciado, setSilenciado] = useState(false);
  const [pantalla, setPantalla] = useState(false);
  const cajaRef = useRef(null);

  useEffect(() => {
    let vivo = true;
    if (opcionesForzadas?.length) {
      setMotivo("");
      setOpciones(opcionesForzadas);
      setIdx(0);
      setAviso("");
      setEstado("listo");
      return () => { vivo = false; };
    }
    setEstado("cargando");
    setAviso("");
    (async () => {
      try {
        const r = await fetch(urlStream);
        const d = await r.json().catch(() => ({}));
        if (!vivo) return;
        if (!r.ok) {
          setEstado("error");
          setAviso(typeof d?.detail === "string" ? d.detail : "La señal no está disponible hoy.");
          return;
        }
        const lista = (d?.opciones || []).filter((o) => o?.url);
        setMotivo(lista.length ? "" : (typeof d?.motivo === "string" ? d.motivo : ""));
        setOpciones(lista.length ? lista : [{ label: "STREAM 1", url: STREAM_EMBED }]);
        setIdx(0);
        setEstado("listo");
      } catch {
        if (!vivo) return;
        setEstado("error");
        setAviso("No se pudo conectar con la señal.");
      }
    })();
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intento, urlStream, opcionesForzadas]);

  const op = opciones[idx];

  useEffect(() => {
    const video = videoRef.current;
    if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }
    if (dashRef.current) { try { dashRef.current.destroy(); } catch { /* ya liberado */ } dashRef.current = null; }
    if (!video || !op || op.embed) return undefined;

    // Chrome bloquea el autoplay CON sonido y ademas el primer play() cae
    // antes de que haya datos: el video se queda en pausa y en negro. Se
    // arranca SIEMPRE silenciado (eso nunca se bloquea) y se reintenta cada
    // 2 s hasta que hay imagen. La barra devuelve el audio con un toque.
    video.muted = true;
    const arrancar = () => {
      if (video.paused) video.play().catch(() => { /* siguiente intento */ });
    };
    const alVolumen = () => setSilenciado(video.muted);
    const alListo = () => arrancar();
    video.addEventListener("canplay", alListo);
    video.addEventListener("volumechange", alVolumen);
    setSilenciado(true);
    const reintento = setInterval(arrancar, 2000);

    let vivo = true;
    if (op.dash) {
      cargarShaka()
        .then(async (shaka) => {
          if (!vivo) return;
          const player = new shaka.Player(video);
          dashRef.current = player;
          player.addEventListener("error", (evento) => {
            console.log("[ESPN] Shaka error:", evento?.detail?.code, evento?.detail?.data);
          });
          const llave = op.drm;
          player.configure({
            drm:
              llave?.type === "clearkey" && llave.kid && llave.key
                ? {
                    clearKeys: {
                      [String(llave.kid).toLowerCase()]: String(llave.key).toLowerCase(),
                    },
                    preferredKeySystems: ["org.w3.clearkey"],
                    advanced: {
                      "org.w3.clearkey": { videoRobustness: "", audioRobustness: "" },
                    },
                  }
                : {},
            streaming: { lowLatencyMode: false, rebufferingGoal: 2, bufferingGoal: 12 },
          });
          // El MPD pasa por /dash-proxy para que llegue con UN SOLO periodo:
          // los MPD de estos canales traen varios y Shaka falla con 4038.
          const urlDash = `${API_URL}/dash-proxy?url=${encodeURIComponent(op.url)}`;
          let intentosCarga = 0;
          const cargarSenal = async () => {
            try {
              await player.load(urlDash);
              if (!vivo) return;
              arrancar();
            } catch (err) {
              if (!vivo) return;
              intentosCarga += 1;
              // Corte de la senal o error de llave: se vuelve a cargar el
              // manifiesto (llega fresco del proxy) hasta 3 veces.
              if (intentosCarga <= 3) {
                setTimeout(() => { if (vivo) cargarSenal(); }, 3000);
              } else {
                // En mobile, el DASH con ClearKey a veces no es compatible.
                if (/Mobi|Android/i.test(navigator.userAgent)) {
                  setAviso("Esta señal DASH no funciona en tu navegador móvil. Prueba en desktop o cambia a otra señal.");
                } else {
                  setAviso(describirErrorShaka(err?.code));
                }
              }
            }
          };
          try {
            await cargarSenal();
            if (!vivo) return;
            // Estas señales traen una linea de tiempo enorme y a veces se
            // quedan sin datos: si a los 4 s no hay imagen, se salta al
            // borde en vivo y se reintenta.
            const revisar = setInterval(() => {
              if (!vivo || video.readyState >= 2) return;
              try {
                const rango = player.seekRange();
                if (rango && rango.end - rango.start > 60) {
                  video.currentTime = Math.max(rango.start, rango.end - 3);
                  video.play().catch(() => {});
                }
              } catch { /* sin rango todavia */ }
            }, 4000);
            setTimeout(() => clearInterval(revisar), 30000);
          } catch (err) {
            console.log("[ESPN] DASH no arranco:", err?.code, err?.message);
            if (vivo) {
              if (/Mobi|Android/i.test(navigator.userAgent)) {
                setAviso("Esta señal DASH no funciona en tu navegador móvil. Prueba en desktop o cambia a otra señal.");
              } else {
                setAviso(describirErrorShaka(err?.code));
              }
            }
          }
        })
        .catch((err) => {
          console.log("[ESPN] Shaka no cargo:", err?.message);
          if (vivo) {
            if (/Mobi|Android/i.test(navigator.userAgent)) {
              setAviso("No se pudo cargar el reproductor DASH en tu móvil. Prueba en desktop.");
            } else {
              setAviso("No se pudo cargar el reproductor DASH.");
            }
          }
        });
    } else if (Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hlsRef.current = hls;
      hls.loadSource(urlHls(op.url));
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => { arrancar(); });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data?.fatal) setAviso("Esta señal falló. Prueba otra opción.");
      });
    } else if (/Mobi|Android/i.test(navigator.userAgent) && video.canPlayType("video/mpd")) {
      // Intentar reproducción nativa DASH en Android Chrome.
      video.src = urlHls(op.url);
      arrancar();
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = urlHls(op.url);
      arrancar();
    } else {
      setAviso("Tu navegador no puede reproducir esta señal.");
    }

    return () => {
      vivo = false;
      clearInterval(reintento);
      video.removeEventListener("canplay", alListo);
      video.removeEventListener("volumechange", alVolumen);
      if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }
      if (dashRef.current) { try { dashRef.current.destroy(); } catch { /* ya liberado */ } dashRef.current = null; }
    };
  }, [op]);

  function cambiar(i) {
    setAviso("");
    setIdx(i);
  }

  // Pantalla completa del cuadro del reproductor (no del video suelto, para
  // que la barra siga visible dentro).
  useEffect(() => {
    const alCambio = () => setPantalla(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", alCambio);
    return () => document.removeEventListener("fullscreenchange", alCambio);
  }, []);

  async function alternarSilencio() {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    if (!v.muted) v.play().catch(() => {});
  }

  async function alternarPantalla() {
    const caja = cajaRef.current;
    if (!caja) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await caja.requestFullscreen();
    } catch { /* el navegador no lo permite */ }
  }

  async function alternarPip() {
    const v = videoRef.current;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else if (document.pictureInPictureEnabled) await v.requestPictureInPicture();
    } catch { /* sin PiP disponible */ }
  }

  if (motivo) {
    return (
      <div className="nav-panel" style={{ padding: "28px 18px", textAlign: "center" }}>
        <div style={{ fontSize: 34, marginBottom: 8 }}>🎁</div>
        <p style={{ margin: 0, color: "#F7ECD4", lineHeight: 1.5 }}>{motivo}</p>
      </div>
    );
  }

  return (
    <div style={{ marginBottom: 14 }}>
      <div
        ref={cajaRef}
        style={{
          position: "relative", borderRadius: pantalla ? 0 : 14, overflow: "hidden",
          border: pantalla ? "none" : "2px solid #F2C14E", background: "#241D20",
          boxShadow: pantalla ? "none" : "0 0 22px rgba(242, 193, 78, 0.25)",
          width: pantalla ? "100vw" : "100%", height: pantalla ? "100vh" : "auto",
        }}
      >
        {/* key=idx: cada opcion estrena su propio <video>, para que Shaka no
            herede el MediaSource de la senal anterior (la segunda se quedaba
            en negro al cambiar de canal). */}
        <video
          key={op?.label || idx}
          ref={videoRef}
          playsInline
          muted
          autoplay
          onClick={() => {
            const v = videoRef.current;
            if (!v) return;
            if (v.paused) {
              v.play().catch((e) => {
                // En mobile, el primer play() tras silencio suele bloquearse.
                // Mostramos un botón manual.
                setAviso("Toque el video para iniciar la señal.");
              });
            } else v.pause();
          }}
          style={{
            width: "100%", aspectRatio: pantalla ? "auto" : "16/9",
            height: pantalla ? "100%" : "auto", objectFit: pantalla ? "contain" : "fill",
            display: op?.embed ? "none" : "block", background: "#241D20", backgroundColor: "#241D20", cursor: "pointer",
          }}
          // Atributos obligatorios para iOS y Android: evitan que el video
          // se abra en pantalla completa o se bloquee por politica de autoplay.
          webkitPlaysInline
          playsInline
        />
        {op?.embed ? (
          <iframe
            title="Stream del partido"
            src={op.url}
            style={{ width: "100%", aspectRatio: "16/9", display: "block", border: 0, background: "#241D20" }}
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            referrerPolicy="origin"
          />
        ) : null}
        {/* BARRA DEL REPRODUCTOR: silencio, LIVE, PiP y pantalla completa. */}
        {estado === "listo" && !op?.embed ? (
          <div style={{
            position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 2,
            display: "flex", alignItems: "center", gap: 14,
            padding: "10px 14px 12px",
            background: "transparent",
          }}>
            <button
              type="button"
              onClick={alternarSilencio}
              aria-label={silenciado ? "Activar sonido" : "Silenciar"}
              title={silenciado ? "Activar sonido" : "Silenciar"}
              style={ICONO_BOTON}
            >
              {silenciado ? <IconoMudo /> : <IconoSonido />}
            </button>
            <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <span style={{ width: 9, height: 9, borderRadius: "50%", background: "#3DDC84", display: "inline-block", boxShadow: "0 0 8px #3DDC84" }} />
              <span style={{ fontWeight: 800, fontSize: 14, letterSpacing: 0.6, color: "#FFFFFF" }}>LIVE</span>
            </span>
            <span style={{ flex: 1 }} />
            {document.pictureInPictureEnabled ? (
              <button type="button" onClick={alternarPip} aria-label="Picture-in-Picture" title="Picture-in-Picture" style={ICONO_BOTON}>
                <IconoPip />
              </button>
            ) : null}
            <button
              type="button"
              onClick={alternarPantalla}
              aria-label={pantalla ? "Salir de pantalla completa" : "Pantalla completa"}
              title={pantalla ? "Salir de pantalla completa" : "Pantalla completa"}
              style={ICONO_BOTON}
            >
              <IconoPantalla />
            </button>
          </div>
        ) : null}
        {estado !== "listo" ? (
          <div style={{
            position: "absolute", inset: 0, zIndex: 3, display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center", gap: 8, padding: 16, textAlign: "center",
            background: "rgba(8, 36, 24, 0.9)", color: "#F7ECD4",
          }}>
            {estado === "cargando" ? (
              <p style={{ margin: 0 }}>Conectando con la señal...</p>
            ) : (
              <>
                <div style={{ fontSize: 34 }}>📡</div>
                <p style={{ margin: 0, maxWidth: 400 }}>{aviso}</p>
                <button
                  type="button"
                  onClick={() => setIntento((n) => n + 1)}
                  style={{ padding: "10px 18px", borderRadius: 10, border: "1px solid #F2C14E", background: "rgba(242, 193, 78, 0.14)", color: "#FFE9B0", fontWeight: 800, cursor: "pointer" }}
                >
                  Reintentar
                </button>
              </>
            )}
          </div>
        ) : null}
      </div>

      {estado === "listo" && aviso ? (
        <p style={{ margin: "8px 0 0", fontSize: 12, color: "#FFD76A", textAlign: "center" }}>{aviso}</p>
      ) : null}

      {opciones.length > 1 ? (
        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", justifyContent: "center" }}>
          {opciones.map((o, i) => (
            <button
              key={o.url || i}
              type="button"
              onClick={() => cambiar(i)}
              style={{
                padding: "8px 14px", borderRadius: 9, fontWeight: 800, fontSize: 12.5, cursor: "pointer",
                border: i === idx ? "1px solid #F2C14E" : "1px solid rgba(242, 193, 78, 0.35)",
                background: i === idx ? "rgba(242, 193, 78, 0.18)" : "transparent",
                color: i === idx ? "#FFE9B0" : "#CFE2D3",
              }}
            >
              {o.label || `Opción ${i + 1}`}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Reproductor HLS sencillo con selector de señales y salto automatico a la
 *  siguiente opcion si la actual muere (mismo criterio que el reproductor
 *  principal de la pagina). */
function StreamSimple({ titulo, subtitulo, opciones = [] }) {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const [idx, setIdx] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const op = opciones[idx];
    if (!video || !op) return undefined;
    setError(false);
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    const siguiente = () => {
      if (opciones.length > 1) setIdx((prev) => (prev + 1) % opciones.length);
      else setError(true);
    };
    if (Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hlsRef.current = hls;
      hls.loadSource(toProxyUrl(op.url));
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => { /* autoplay bloqueado: el usuario da play */ });
      });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data?.fatal) siguiente();
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = toProxyUrl(op.url);
      video.play().catch(() => {});
    } else {
      setError(true);
    }
    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, opciones]);

  return (
    <div style={{ marginBottom: 18, textAlign: "center" }}>
      <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 2 }}>{titulo}</div>
      <div style={{ fontSize: 12, color: "#7E7176", marginBottom: 8 }}>{subtitulo}</div>
      <div style={{ position: "relative", borderRadius: 14, overflow: "hidden", border: "1px solid #EFDCD2", background: "#241D20" }}>
        <video
          ref={videoRef}
          controls
          playsInline
          style={{ width: "100%", aspectRatio: "16/9", display: "block", background: "#241D20" }}
        />
        {error && (
          <div style={{
            position: "absolute", inset: 0, display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center", gap: 8, padding: 16,
            background: "rgba(184, 92, 66, 0.75)",
          }}>
            <p style={{ margin: 0 }}>No se pudo conectar con la señal.</p>
            <button
              type="button"
              onClick={() => { setError(false); setIdx((prev) => (prev + 1) % Math.max(1, opciones.length)); }}
              style={{ padding: "10px 18px", border: "1px solid #6F8F7A", borderRadius: 10, background: "rgba(111, 143, 122, 0.12)", color: "#6F8F7A", fontWeight: 800, cursor: "pointer" }}
            >
              Reintentar
            </button>
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", justifyContent: "center" }}>
        {opciones.map((o, i) => (
          <button
            key={o.label || i}
            type="button"
            onClick={() => setIdx(i)}
            style={{
              padding: "9px 16px", borderRadius: 9, fontWeight: 800, fontSize: 13, cursor: "pointer",
              border: i === idx ? "1px solid #6F8F7A" : "1px solid #E0CCC2",
              background: i === idx ? "rgba(111, 143, 122, 0.15)" : "transparent",
              color: i === idx ? "#6F8F7A" : "#7E7176",
            }}
          >
            {o.label || `Opción ${i + 1}`}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Marcador por cuartos (Q1..Q4 y prorrogas) debajo del marcador principal. */
function Cuartos({ equipos = [] }) {
  const filas = equipos.filter((t) => (t.linescores || []).length);
  if (!filas.length) return null;
  const cuartos = Math.max(...filas.map((t) => (t.linescores || []).length));

  const cabecera = { color: "#FFD76A", fontWeight: 800, fontSize: 11, padding: "2px 6px" };
  const celda = { textAlign: "center", padding: "4px 6px", fontVariantNumeric: "tabular-nums" };

  return (
    <div className="nav-panel">
      <div className="nav-panel-titulo">🎄 Marcador por cuartos 🎁</div>
      <table className="nav-tabla">
        <thead>
          <tr>
            <th style={{ ...cabecera, textAlign: "left" }} />
            {Array.from({ length: cuartos }, (_, i) => (
              <th key={i} style={cabecera}>{i < 4 ? `Q${i + 1}` : `P${i - 3}`}</th>
            ))}
            <th style={{ ...cabecera, color: "#FFFFFF" }}>T</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((t, idx) => (
            <tr key={t.id || t.name || idx}>
              <td style={{ padding: "4px 0" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  {t.logo ? <img src={t.logo} alt="" width={16} height={16} /> : null}
                  <span style={{ fontWeight: 700, color: "#FFFFFF" }}>{t.short_name || t.abbr || t.name}</span>
                </span>
              </td>
              {Array.from({ length: cuartos }, (_, i) => {
                const q = (t.linescores || [])[i];
                // El backend normaliza, pero por si llega un string crudo.
                const texto = q?.displayValue ?? q?.value ?? (typeof q === "string" ? q : "-");
                return (
                  <td key={i} style={{ ...celda, color: "#FFF7E6" }}>
                    {texto}
                  </td>
                );
              })}
              <td style={{ ...celda, fontWeight: 900, color: "#FFD76A" }}>{t.score ?? "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


function PlayerBox({ playerState, match, videoRef, opciones = [], opcionActiva = 0, onCambiar, embedUrl = "" }) {
  return (
    <div style={{ marginBottom: 14 }}>
    <div style={{ position: "relative", borderRadius: 14, overflow: "hidden", border: "1px solid #EFDCD2", background: "#241D20" }}>
      <video
        ref={videoRef}
        controls
        playsInline
        style={{ width: "100%", aspectRatio: "16/9", display: embedUrl ? "none" : "block", background: "#241D20" }}
      />
      {embedUrl ? (
        <iframe
          title="Stream del partido"
          src={embedUrl}
          style={{ width: "100%", aspectRatio: "16/9", display: "block", border: 0, background: "#241D20" }}
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="origin"
        />
      ) : null}
      {playerState !== "listo" && (
        <div style={{
          position: "absolute", inset: 0, display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center", gap: 8, textAlign: "center",
          background: "rgba(184, 92, 66, 0.75)", padding: 16,
        }}>
          {playerState === "cargando" && <p>Conectando con la senal...</p>}
          {playerState === "antes" && (
            <>
              <div style={{ fontSize: 40 }}>⏳</div>
              <p style={{ margin: 0 }}>
                El acceso gratis abre 15 min antes del partido
                {match.kickoff ? ` (${fmtHora(match.kickoff)})` : ""}.
              </p>
              {match.apertura && (
                <p style={{ margin: 0, color: "#B85C42", fontWeight: 800 }}>
                  Faltan {Math.max(0, Math.ceil(restar(match.apertura) / 60000))} min
                </p>
              )}
            </>
          )}
          {playerState === "fuera" && (
            <>
              <div style={{ fontSize: 40 }}>🔒</div>
              <p style={{ margin: 0 }}>Las 2 horas de acceso gratis terminaron.</p>
            </>
          )}
          {playerState === "error" && (
            <>
              <div style={{ fontSize: 40 }}>⚠️</div>
              <p style={{ margin: 0 }}>No se pudo conectar con el stream.</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{ padding: "10px 18px", border: "1px solid #6F8F7A", borderRadius: 10, background: "rgba(111, 143, 122, 0.12)", color: "#6F8F7A", fontWeight: 800, cursor: "pointer" }}
              >
                Reintentar
              </button>
            </>
          )}
        </div>
      )}
      </div>

      {/* SELECTOR DE SENAL: Opcion 1 / 2 */}
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
        {!embedUrl && (
        <button
          type="button"
          onClick={async () => {
            const video = document.querySelector('video');
            if (!video) return;
            try {
              if (document.pictureInPictureElement) {
                await document.exitPictureInPicture();
              } else if (document.pictureInPictureEnabled) {
                await video.requestPictureInPicture();
              }
            } catch(e) {}
          }}
          style={{
            padding: "9px 16px",
            borderRadius: 9,
            fontWeight: 800,
            fontSize: 13,
            cursor: "pointer",
            border: "1px solid #E0CCC2",
            background: "transparent",
            color: "#241D20",
          }}
        >
          ⛶ Picture-in-Picture
        </button>
        )}
        {opciones.length > 1 && opciones.map((o, i) => (
          <button
            key={o.url || i}
            type="button"
            onClick={() => onCambiar?.(i)}
            style={{
              padding: "9px 16px",
              borderRadius: 9,
              fontWeight: 800,
              fontSize: 13,
              cursor: "pointer",
              border: i === opcionActiva ? "1px solid #6F8F7A" : "1px solid #E0CCC2",
              background: i === opcionActiva ? "rgba(111, 143, 122, 0.15)" : "transparent",
              color: i === opcionActiva ? "#6F8F7A" : "#7E7176",
            }}
          >
            {o.label || `Opción ${i + 1}`}
          </button>
        ))}
      </div>
    </div>
  );
}
