import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import NbaBoxscore from "../components/NbaBoxscore";
import Alineacion from "../components/Alineacion";
import EstadisticasPartido from "../components/EstadisticasPartido";
import { cargarShaka, describirErrorShaka } from "../utils/shakaPlayer";

const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://xn--sixtyserver--b61q52a.up.railway.app"
).replace(/\/$/, "");

const DARK = {
  minHeight: "100vh",
  background: "#0b0f14",
  color: "#e6edf3",
  fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  padding: "16px 12px 40px",
  boxSizing: "border-box",
};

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
          display: "block", margin: "0 auto 6px",
          objectFit: recorte ? "cover" : "contain",
          borderRadius: recorte ? "50%" : 8,
          border: recorte ? "2px solid #2a3644" : "none",
          background: "#0b1014",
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
        width: size, height: size, margin: "0 auto 6px", borderRadius: 8,
        background: "#1d2733", border: "1px solid #2a3644", color: "#c9d1d9",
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

// Stream del partido destacado (embed de gooz).
const STREAM_EMBED = "https://gooz.aapmains.net/new-stream-embed/61298";

// DASH: se reproduce con Shaka (se baja del CDN solo si el partido trae una
// opcion .mpd). dash.js se probo y no sirve para estas señales: el .mpd
// declara Widevine/PlayReady y pide Widevine, pero la llave que manda el
// backend es ClearKey; Shaka la fuerza y descifra sin servidor de licencias.

export default function ESPNGratis() {
  const [match, setMatch] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [mostrarSpurs, setMostrarSpurs] = useState(false);
  const [matchSpurs, setMatchSpurs] = useState(null);
  const [cargandoSpurs, setCargandoSpurs] = useState(false);

  // El CSS global de la app pone body { overflow: hidden } (layout del chat):
  // en esta pagina independiente lo reactivamos para que se pueda scrollear.
  useEffect(() => {
    document.body.style.overflow = "auto";
    document.body.style.height = "auto";
    return () => {
      document.body.style.overflow = "";
      document.body.style.height = "";
    };
  }, []);

  // Marcador y estadisticas de la final: el partido lo decide el backend desde
  // su programacion (FREE_ESPN_EVENTOS); la pagina solo pinta.
  useEffect(() => {
    let alive = true;
    async function cargarPartido() {
      try {
        const r = await fetch(`${API_URL}/tv-live/match`);
        if (!r.ok) return;
        const d = await r.json();
        if (alive && d?.teams?.length) setMatch(d);
      } catch {
        /* backend/ESPN caidos: se queda con lo ultimo que hubiera */
      }
    }
    cargarPartido();
    const id = setInterval(cargarPartido, 30000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (!mostrarSpurs) return;
    let alive = true;
    setCargandoSpurs(true);
    (async () => {
      try {
        const r = await fetch(`${API_URL}/tv-live/match-spurs`);
        if (!r.ok) return;
        const d = await r.json();
        if (alive && d?.teams?.length) setMatchSpurs(d);
      } catch { /* sin datos */ }
      finally { if (alive) setCargandoSpurs(false); }
    })();
    return () => { alive = false; };
  }, [mostrarSpurs]);

  useEffect(() => { setCargando(false); }, []);

  const home = match?.teams?.[0] || {};
  const away = match?.teams?.[1] || {};
  const enVivo = match?.estado === "in";
  // Cuartos y boxscore SOLO con el partido ya iniciado (antes no existen).
  const iniciado = match?.estado === "in" || match?.estado === "post";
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
    <div style={DARK}>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <header style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <img src="/logo.png" alt="" width={34} height={34} style={{ borderRadius: 8 }} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 15 }}>📺 Partido en vivo</div>
            <div style={{ fontSize: 12, color: "#8b95a1" }}>
              Transmisión en vivo del partido destacado
            </div>
          </div>
        </header>

        {/* MARCADOR DEL PARTIDO (el backend elige el partido) */}
        {match?.teams?.length ? (
          <>
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              gap: 10, background: "#111820", border: "1px solid #22303c",
              borderRadius: 14, padding: "14px 16px", marginBottom: 14,
            }}>
              <div style={{ flex: 1, textAlign: "center" }}>
                <Escudo name={home.name} logo={home.logo} size={esBoxeo ? 76 : 44} recorte={esBoxeo} />
                <div style={{ fontWeight: 700, fontSize: 14 }}>{home.name}</div>
                {home.record ? (
                  <div style={{ fontSize: 11, color: "#8b95a1" }}>{home.record}</div>
                ) : null}
              </div>
              <div style={{ textAlign: "center" }}>
                {esBoxeo ? (
                  <div style={{ fontWeight: 900, fontSize: 30, letterSpacing: 1, lineHeight: "40px" }}>VS</div>
                ) : (
                  <div style={{ fontWeight: 900, fontSize: 34, letterSpacing: 2 }}>
                    {home.score ?? "-"} : {away.score ?? "-"}
                  </div>
                )}
                <div style={{ fontSize: 12, color: enVivo ? "#4ade80" : "#8b95a1", fontWeight: 700 }}>
                  {enVivo ? `● EN VIVO ${match.reloj || ""}` : match.status || match.estado}
                </div>
                {esBoxeo && (match.boxeo?.asalto_max || match.boxeo?.peso) ? (
                  <div style={{ fontSize: 11, color: "#8b95a1", marginTop: 2 }}>
                    {[match.boxeo?.asalto_max ? `${match.boxeo.asalto_max} asaltos` : null, match.boxeo?.peso]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                ) : null}
                <div style={{ fontSize: 11, color: "#5c6670", marginTop: 2 }}>{match.liga}</div>
              </div>
              <div style={{ flex: 1, textAlign: "center" }}>
                <Escudo name={away.name} logo={away.logo} size={esBoxeo ? 76 : 44} recorte={esBoxeo} />
                <div style={{ fontWeight: 700, fontSize: 14 }}>{away.name}</div>
                {away.record ? (
                  <div style={{ fontSize: 11, color: "#8b95a1" }}>{away.record}</div>
                ) : null}
              </div>
            </div>

            {/* ESTADISTICAS DE LA PELEA (UFC): golpes, takedowns y control
                vienen de la API core de ESPN; solo hay datos con la pelea ya
                empezada, asi que antes no se pinta la tabla. */}
            {match?.mma?.filas?.length ? (
              <div style={{
                background: "#111820", border: "1px solid #22303c", borderRadius: 12,
                padding: "10px 12px", marginBottom: 14,
              }}>
                <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>📊 Estadísticas de la pelea</div>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th style={{ padding: "2px 6px" }} />
                      <th style={{ color: "#8b95a1", fontWeight: 800, fontSize: 11, padding: "2px 6px" }}>
                        {home.short_name || home.name}
                      </th>
                      <th style={{ color: "#8b95a1", fontWeight: 800, fontSize: 11, padding: "2px 6px" }}>
                        {away.short_name || away.name}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {match.mma.filas.map((f) => (
                      <tr key={f.label}>
                        <td style={{ padding: "5px 6px", color: "#c9d1d9", textAlign: "left" }}>{f.label}</td>
                        <td style={{ padding: "5px 6px", textAlign: "center", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{f.home}</td>
                        <td style={{ padding: "5px 6px", textAlign: "center", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{f.away}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {/* STREAM DEL PARTIDO: las señales las decide el backend según el
                evento programado (HLS, DASH+ClearKey o página embed). */}
            <SenalGratis />

            {/* Boton para ver el segundo partido sin quitar el de arriba */}
            <div style={{ textAlign: "center", margin: "10px 0 6px" }}>
              <button
                type="button"
                onClick={() => setMostrarSpurs((v) => !v)}
                style={{
                  padding: "10px 18px", borderRadius: 10, fontWeight: 800, fontSize: 13,
                  background: "rgba(74,222,128,0.14)", border: "1px solid #4ade80",
                  color: "#4ade80", cursor: "pointer",
                }}
              >
                {mostrarSpurs ? "Ocultar Spurs vs Celtics" : "Ver Spurs vs Celtics"}
              </button>
            </div>

            {/* ALINEACIONES + ESTADISTICAS (FotMob, respaldo de la tabla de ESPN) */}
            {esFutbol && match.event_id ? (
              <>
                <h3 style={{ margin: "4px 0 8px", fontSize: 15 }}>👥 Alineaciones</h3>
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

        {/* SEGUNDO PARTIDO: Spurs vs Celtics (sin quitar el de arriba) */}
        {mostrarSpurs ? (
          <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid #22303c" }}>
            <h2 style={{ fontSize: 16, margin: "0 0 10px" }}>🏀 Spurs vs Celtics</h2>
            {cargandoSpurs ? (
              <p style={{ color: "#8b95a1" }}>Cargando...</p>
            ) : matchSpurs?.teams?.length ? (
              <>
                <div style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  gap: 10, background: "#111820", border: "1px solid #22303c",
                  borderRadius: 14, padding: "14px 16px", marginBottom: 14,
                }}>
                  <div style={{ flex: 1, textAlign: "center" }}>
                    <Escudo name={matchSpurs.teams[0].name} logo={matchSpurs.teams[0].logo} size={44} />
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{matchSpurs.teams[0].name}</div>
                    <div style={{ fontSize: 11, color: "#8b95a1" }}>{matchSpurs.teams[0].record}</div>
                  </div>
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontWeight: 900, fontSize: 34, letterSpacing: 2 }}>
                      {matchSpurs.teams[0].score ?? "-"} : {matchSpurs.teams[1].score ?? "-"}
                    </div>
                    <div style={{ fontSize: 12, color: matchSpurs.estado === "in" ? "#4ade80" : "#8b95a1", fontWeight: 700 }}>
                      {matchSpurs.estado === "in" ? `● EN VIVO ${matchSpurs.reloj || ""}` : matchSpurs.status || matchSpurs.estado}
                    </div>
                    <div style={{ fontSize: 11, color: "#5c6670", marginTop: 2 }}>{matchSpurs.liga}</div>
                  </div>
                  <div style={{ flex: 1, textAlign: "center" }}>
                    <Escudo name={matchSpurs.teams[1].name} logo={matchSpurs.teams[1].logo} size={44} />
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{matchSpurs.teams[1].name}</div>
                    <div style={{ fontSize: 11, color: "#8b95a1" }}>{matchSpurs.teams[1].record}</div>
                  </div>
                </div>
                <SenalGratis streamUrl={`${API_URL}/tv-live/stream-spurs`} />
                {matchSpurs.boxscore?.length ? (
                  <NbaBoxscore
                    playersBox={matchSpurs.boxscore}
                    equipos={matchSpurs.teams}
                    estado={matchSpurs.estado}
                    status={matchSpurs.status}
                    clock={matchSpurs.reloj}
                  />
                ) : null}
              </>
            ) : (
              <p style={{ color: "#8b95a1" }}>No disponible ahora.</p>
            )}
          </div>
        ) : null}

        {/* CUOTAS Y TENDENCIAS (Linemate): datos de apuestas alrededor del
            stream. Si la API privada falla, no se pinta nada. */}
        <LinemateCuotas />

        {cargando ? (
          <p style={{ color: "#8b95a1" }}>Cargando el partido...</p>
        ) : (
          <>


            {/* CTA SUSCRIPCION: aqui se ve gratis; el resto del dia es Premium */}
            <div style={{
              background: "linear-gradient(180deg,#121a23,#0c1219)",
              border: "1px solid #1d2530", borderRadius: 12,
              padding: "12px 14px", marginBottom: 14,
            }}>
              <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>
                ¿Quieres ver TODOS los partidos?
              </div>
              <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "#8b95a1", lineHeight: 1.5 }}>
                Planes desde <strong style={{ color: "#e6edf3" }}>$10</strong> (15 días) ·
                <strong style={{ color: "#e6edf3" }}> $15</strong> (30 días) ·
                <strong style={{ color: "#e6edf3" }}> $25</strong> (60 días).
                Pago con tarjeta o criptomonedas.
              </p>
              <a href="/?page=credits" style={{
                display: "inline-block", padding: "10px 18px", borderRadius: 10,
                background: "rgba(74,222,128,0.14)", border: "1px solid #4ade80",
                color: "#4ade80", fontWeight: 800, fontSize: 13, textDecoration: "none",
              }}>
                SUSCRÍBETE — Todo el fútbol en vivo
              </a>
            </div>


          </>
        )}

        {/* PIE LEGAL: enlaces obligatorios, siempre accesibles sin login */}
        <div style={{
          marginTop: 22, paddingTop: 14, borderTop: "1px solid #22303c",
          display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center",
          fontSize: 12,
        }}>
          <a href="/terminos" style={{ color: "#4ade80", fontWeight: 700 }}>Términos y Condiciones</a>
          <a href="/privacidad" style={{ color: "#4ade80", fontWeight: 700 }}>Política de Privacidad</a>
          <a href="mailto:3sixtybets@gmail.com" style={{ color: "#4ade80", fontWeight: 700 }}>Soporte</a>
          <span style={{ color: "#5c6670" }}>Solo mayores de 18 años</span>
        </div>
      </div>
    </div>
  );
}

// Cuotas y tendencias de apuestas de Linemate (NFL / NBA). Los datos salen
// del backend (/tv-live/linemate), que los cachea 5 minutos.
function LinemateCuotas() {
  const [liga, setLiga] = useState("nba");
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let vivo = true;
    setCargando(true);
    (async () => {
      try {
        const r = await fetch(`${API_URL}/tv-live/linemate?liga=${liga}`);
        const d = await r.json().catch(() => ({}));
        if (vivo) setDatos(d?.ok ? d : null);
      } catch {
        if (vivo) setDatos(null);
      } finally {
        if (vivo) setCargando(false);
      }
    })();
    return () => { vivo = false; };
  }, [liga]);

  const grupos = (datos?.grupos || []).slice(0, 3);
  if (!cargando && !grupos.length) return null;

  return (
    <div style={{
      marginTop: 20, paddingTop: 16, borderTop: "1px solid #22303c",
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 10 }}>
        <h2 style={{ fontSize: 16, margin: 0 }}>📈 Cuotas y tendencias</h2>
        <div style={{ display: "flex", gap: 6 }}>
          {[["nba", "NBA"], ["nfl", "NFL"]].map(([id, txt]) => (
            <button
              key={id}
              type="button"
              onClick={() => setLiga(id)}
              style={{
                padding: "5px 12px", borderRadius: 8, fontSize: 12, fontWeight: 800,
                cursor: "pointer",
                background: liga === id ? "rgba(74,222,128,0.16)" : "#111820",
                border: `1px solid ${liga === id ? "#4ade80" : "#22303c"}`,
                color: liga === id ? "#4ade80" : "#8b95a1",
              }}
            >{txt}</button>
          ))}
        </div>
      </div>
      <div style={{ fontSize: 11, color: "#5c6670", marginBottom: 10 }}>
        Datos de apuestas de Linemate · solo mayores de 18 años
      </div>
      {cargando ? (
        <p style={{ margin: 0, color: "#8b95a1", fontSize: 13 }}>Cargando cuotas...</p>
      ) : (
        grupos.map((g) => (
          <div key={g.titulo} style={{ marginBottom: 14 }}>
            <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6, color: "#c9d1d9" }}>
              {g.titulo}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 8 }}>
              {g.items.map((it) => (
                <div key={it.id} style={{
                  background: "#111820", border: "1px solid #22303c", borderRadius: 12,
                  padding: "10px 12px",
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>
                      {it.jugador || it.equipo || "Jugada"}
                    </div>
                    <div style={{ fontSize: 11, color: "#8b95a1" }}>
                      {[it.equipo, it.rival ? `vs ${it.rival}` : null].filter(Boolean).join(" ")}
                    </div>
                  </div>
                  <div style={{ fontSize: 12.5, color: "#c9d1d9", margin: "4px 0" }}>
                    {it.lado ? `${String(it.lado).toUpperCase()} ` : ""}
                    {it.linea != null ? `${it.linea} ` : ""}
                    {String(it.mercado || "").replace(/_/g, " ").toLowerCase()}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    {it.cuota != null ? (
                      <span style={{
                        padding: "2px 8px", borderRadius: 6, fontWeight: 800, fontSize: 12,
                        background: "rgba(74,222,128,0.14)", color: "#4ade80",
                      }}>
                        {it.cuota > 0 ? `+${it.cuota}` : it.cuota}
                      </span>
                    ) : null}
                    <span style={{ fontSize: 11, color: "#5c6670" }}>{it.casa}</span>
                  </div>
                  {it.senales.slice(0, 2).map((s, i) => (
                    <div key={i} style={{ fontSize: 11.5, color: "#8b95a1", lineHeight: 1.45 }}>
                      {s.pct ? <strong style={{ color: "#e6edf3" }}>{s.pct} · </strong> : null}
                      {s.texto}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

// Botones de la barra del reproductor (iconos blancos, sin fondo).
const ICONO_BOTON = {
  display: "flex", alignItems: "center", justifyContent: "center",
  width: 34, height: 34, padding: 0, border: 0, borderRadius: 8,
  background: "transparent", color: "#fff", cursor: "pointer",
};

function IconoSonido() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="#fff" />
      <path d="M15.5 8.5a4.5 4.5 0 0 1 0 7" />
      <path d="M18 6a8 8 0 0 1 0 12" />
    </svg>
  );
}

function IconoMudo() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="#fff" />
      <path d="M16 9.5l5 5" />
      <path d="M21 9.5l-5 5" />
    </svg>
  );
}

function IconoPip() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <rect x="12" y="12" width="6" height="4.5" rx="1" fill="#fff" stroke="none" />
    </svg>
  );
}

function IconoPantalla() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
function SenalGratis({ streamUrl = "" }) {
  const urlStream = streamUrl || `${API_URL}/tv-live/stream`;
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const dashRef = useRef(null);
  const [opciones, setOpciones] = useState([{ label: "SEÑAL DE RESPALDO", url: STREAM_EMBED, embed: true }]);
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
    setEstado("cargando");
    setAviso("");
    (async () => {
      try {
        const r = await fetch(urlStream);
        const d = await r.json().catch(() => ({}));
        if (!vivo) return;
        if (!r.ok) {
          setEstado("error");
          setAviso(typeof d?.detail === "string" ? d.detail : "La señal no está disponible todavía.");
          return;
        }
        const lista = (d?.opciones || []).filter((o) => o?.url);
        setMotivo(lista.length ? "" : (typeof d?.motivo === "string" ? d.motivo : ""));
        setOpciones(lista.length ? lista : [{ label: "SEÑAL DE RESPALDO", url: STREAM_EMBED, embed: true }]);
        setIdx(0);
        setEstado("listo");
      } catch {
        if (!vivo) return;
        setEstado("error");
        setAviso("No se pudo conectar con la señal.");
      }
    })();
    return () => { vivo = false; };
  }, [intento, urlStream]);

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
                setAviso(describirErrorShaka(err?.code));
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
            if (vivo) setAviso(describirErrorShaka(err?.code));
          }
        })
        .catch((err) => {
          console.log("[ESPN] Shaka no cargo:", err?.message);
          if (vivo) setAviso("No se pudo cargar el reproductor DASH.");
        });
    } else if (Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hlsRef.current = hls;
      hls.loadSource(op.url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => { arrancar(); });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data?.fatal) setAviso("Esta señal falló. Prueba otra opción.");
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = op.url;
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
      <div style={{
        marginBottom: 14, padding: "28px 18px", borderRadius: 14, textAlign: "center",
        border: "1px solid #22303c", background: "#111820",
      }}>
        <div style={{ fontSize: 34, marginBottom: 8 }}>📺</div>
        <p style={{ margin: 0, color: "#c9d1d9", lineHeight: 1.5 }}>{motivo}</p>
      </div>
    );
  }

  return (
    <div style={{ marginBottom: 14 }}>
      <div
        ref={cajaRef}
        style={{
          position: "relative", borderRadius: pantalla ? 0 : 14, overflow: "hidden",
          border: pantalla ? "none" : "1px solid #22303c", background: "#000",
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
          onClick={() => {
            const v = videoRef.current;
            if (!v) return;
            if (v.paused) v.play().catch(() => {});
            else v.pause();
          }}
          style={{
            width: "100%", aspectRatio: pantalla ? "auto" : "16/9",
            height: pantalla ? "100%" : "auto", objectFit: pantalla ? "contain" : "fill",
            display: op?.embed ? "none" : "block", background: "#000", cursor: "pointer",
          }}
        />
        {op?.embed ? (
          <iframe
            title="Stream del partido"
            src={op.url}
            style={{ width: "100%", aspectRatio: "16/9", display: "block", border: 0, background: "#000" }}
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
            background: "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.85) 45%, #000 100%)",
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
              <span style={{ width: 9, height: 9, borderRadius: "50%", background: "#c0392b", display: "inline-block" }} />
              <span style={{ fontWeight: 800, fontSize: 14, letterSpacing: 0.6, color: "#fff" }}>LIVE</span>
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
            background: "rgba(0,0,0,0.8)",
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
                  style={{ padding: "10px 18px", borderRadius: 10, border: "1px solid #4ade80", background: "rgba(74,222,128,0.12)", color: "#4ade80", fontWeight: 800, cursor: "pointer" }}
                >
                  Reintentar
                </button>
              </>
            )}
          </div>
        ) : null}
      </div>

      {estado === "listo" && aviso ? (
        <p style={{ margin: "8px 0 0", fontSize: 12, color: "#facc15", textAlign: "center" }}>{aviso}</p>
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
                border: i === idx ? "1px solid #4ade80" : "1px solid #3a4450",
                background: i === idx ? "rgba(74,222,128,0.15)" : "transparent",
                color: i === idx ? "#4ade80" : "#8b95a1",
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
      hls.loadSource(op.url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => { /* autoplay bloqueado: el usuario da play */ });
      });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data?.fatal) siguiente();
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = op.url;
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
      <div style={{ fontSize: 12, color: "#8b95a1", marginBottom: 8 }}>{subtitulo}</div>
      <div style={{ position: "relative", borderRadius: 14, overflow: "hidden", border: "1px solid #22303c", background: "#000" }}>
        <video
          ref={videoRef}
          controls
          playsInline
          style={{ width: "100%", aspectRatio: "16/9", display: "block", background: "#000" }}
        />
        {error && (
          <div style={{
            position: "absolute", inset: 0, display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center", gap: 8, padding: 16,
            background: "rgba(0,0,0,0.75)",
          }}>
            <p style={{ margin: 0 }}>No se pudo conectar con la señal.</p>
            <button
              type="button"
              onClick={() => { setError(false); setIdx((prev) => (prev + 1) % Math.max(1, opciones.length)); }}
              style={{ padding: "10px 18px", border: "1px solid #4ade80", borderRadius: 10, background: "rgba(74,222,128,0.12)", color: "#4ade80", fontWeight: 800, cursor: "pointer" }}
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
              border: i === idx ? "1px solid #4ade80" : "1px solid #3a4450",
              background: i === idx ? "rgba(74,222,128,0.15)" : "transparent",
              color: i === idx ? "#4ade80" : "#8b95a1",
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

  const cabecera = { color: "#8b95a1", fontWeight: 800, fontSize: 11, padding: "2px 6px" };
  const celda = { textAlign: "center", padding: "4px 6px", fontVariantNumeric: "tabular-nums" };

  return (
    <div style={{
      background: "#111820", border: "1px solid #22303c", borderRadius: 12,
      padding: "10px 12px", marginBottom: 14,
    }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr>
            <th style={{ ...cabecera, textAlign: "left" }} />
            {Array.from({ length: cuartos }, (_, i) => (
              <th key={i} style={cabecera}>{i < 4 ? `Q${i + 1}` : `P${i - 3}`}</th>
            ))}
            <th style={{ ...cabecera, color: "#4ade80" }}>T</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((t, idx) => (
            <tr key={t.id || t.name || idx}>
              <td style={{ padding: "4px 0" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  {t.logo ? <img src={t.logo} alt="" width={16} height={16} /> : null}
                  <span style={{ fontWeight: 700 }}>{t.short_name || t.abbr || t.name}</span>
                </span>
              </td>
              {Array.from({ length: cuartos }, (_, i) => {
                const q = (t.linescores || [])[i];
                // El backend normaliza, pero por si llega un string crudo.
                const texto = q?.displayValue ?? q?.value ?? (typeof q === "string" ? q : "-");
                return (
                  <td key={i} style={{ ...celda, color: "#cfd6e2" }}>
                    {texto}
                  </td>
                );
              })}
              <td style={{ ...celda, fontWeight: 800, color: "#4ade80" }}>{t.score ?? "-"}</td>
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
    <div style={{ position: "relative", borderRadius: 14, overflow: "hidden", border: "1px solid #22303c", background: "#000" }}>
      <video
        ref={videoRef}
        controls
        playsInline
        style={{ width: "100%", aspectRatio: "16/9", display: embedUrl ? "none" : "block", background: "#000" }}
      />
      {embedUrl ? (
        <iframe
          title="Stream del partido"
          src={embedUrl}
          style={{ width: "100%", aspectRatio: "16/9", display: "block", border: 0, background: "#000" }}
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="origin"
        />
      ) : null}
      {playerState !== "listo" && (
        <div style={{
          position: "absolute", inset: 0, display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center", gap: 8, textAlign: "center",
          background: "rgba(0,0,0,0.75)", padding: 16,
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
                <p style={{ margin: 0, color: "#facc15", fontWeight: 800 }}>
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
                style={{ padding: "10px 18px", border: "1px solid #4ade80", borderRadius: 10, background: "rgba(74,222,128,0.12)", color: "#4ade80", fontWeight: 800, cursor: "pointer" }}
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
            border: "1px solid #3a4450",
            background: "transparent",
            color: "#c9d1d9",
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
              border: i === opcionActiva ? "1px solid #4ade80" : "1px solid #3a4450",
              background: i === opcionActiva ? "rgba(74,222,128,0.15)" : "transparent",
              color: i === opcionActiva ? "#4ade80" : "#8b95a1",
            }}
          >
            {o.label || `Opción ${i + 1}`}
          </button>
        ))}
      </div>
    </div>
  );
}
