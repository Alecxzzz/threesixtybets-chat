import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchLeagues, fetchSportGames } from "../services/api";
import "../styles/inicio.css";

// Portada publica estilo SofaScore: marcadores del dia por deporte, cuotas y
// ficha rapida del partido. No pide cuenta para ver; las estadisticas
// completas y los picks quedan detras de Entrar / Crear cuenta.

const SPORTS = [
  { key: "soccer", label: "Fútbol", icon: "⚽", deportes: ["soccer"] },
  { key: "basquet", label: "Básquet", icon: "🏀", deportes: ["nba", "wnba", "ncaab", "ncaawb"] },
  { key: "beisbol", label: "Béisbol", icon: "⚾", deportes: ["mlb", "ncaabb"] },
  { key: "futbol_am", label: "Fútbol Am.", icon: "🏈", deportes: ["nfl", "ncaaf"] },
  { key: "tennis", label: "Tenis", icon: "🎾", deportes: ["tennis"] },
  { key: "mma", label: "MMA", icon: "🥊", deportes: ["mma"] },
];

const REFRESH_MS = 60_000;

function cuotaDecimal(valor) {
  const n = Number(valor);
  if (!Number.isFinite(n) || n === 0) return null;
  if (Math.abs(n) >= 100) return n > 0 ? 1 + n / 100 : 1 + 100 / Math.abs(n);
  if (n > 1 && n < 50) return n;
  return null;
}

function cuota(valor) {
  const n = cuotaDecimal(valor);
  return n === null ? null : n.toFixed(2);
}

function oddsDe(game) {
  const o = game?.odds || {};
  return {
    local: cuota(o.home_odds),
    empate: cuota(o.draw_odds ?? o.draw),
    visita: cuota(o.away_odds),
  };
}

function hora(fecha) {
  if (!fecha) return "";
  try {
    return new Date(fecha).toLocaleTimeString("es-NI", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function fechaLarga(fecha) {
  if (!fecha) return "";
  try {
    return new Date(fecha).toLocaleDateString("es-NI", {
      weekday: "short", day: "2-digit", month: "short",
    });
  } catch {
    return "";
  }
}

function etiquetaDia(d) {
  if (d === 0) return "Hoy";
  if (d === -1) return "Ayer";
  if (d === 1) return "Mañana";
  if (d === 2) return "Pasado mañana";
  return "Hoy";
}

function estadoTexto(game) {
  if (game.state === "in") return { texto: game.clock || game.status || "VIVO", vivo: true };
  if (game.state === "post") return { texto: "Final", vivo: false };
  return { texto: hora(game.date) || "—", vivo: false };
}

function codigoLiga(game) {
  const prefijo = String(game.league_code || "").split(".")[0].toUpperCase();
  if (prefijo) return prefijo.slice(0, 4);
  return String(game.sport || "").slice(0, 4).toUpperCase() || "—";
}

function EquipoLinea({ equipo, marcador, mostrarMarcador }) {
  return (
    <div className="ih-team">
      {equipo?.logo ? (
        <img className="ih-team-logo" src={equipo.logo} alt="" loading="lazy" />
      ) : (
        <span className="ih-team-logo ih-team-logo--vacio" />
      )}
      <span className="ih-team-name">{equipo?.name || "?"}</span>
      {mostrarMarcador ? (
        <span className="ih-team-score">{marcador === null || marcador === undefined ? "-" : marcador}</span>
      ) : null}
    </div>
  );
}

function Inicio() {
  const [sport, setSport] = useState("soccer");
  const [mode, setMode] = useState("todos"); // todos | favoritos | competiciones
  const [league, setLeague] = useState(null);
  const [leagues, setLeagues] = useState([]);
  const [day, setDay] = useState(0);
  const [filter, setFilter] = useState("all"); // all | in | post | pre
  const [showOdds, setShowOdds] = useState(true);
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [selectedId, setSelectedId] = useState(null);

  const categoria = SPORTS.find((s) => s.key === sport) || SPORTS[0];

  const load = useCallback(async () => {
    setLoading(true);
    for (let intento = 0; intento < 2; intento++) {
      try {
        const respuestas = await Promise.all(
          categoria.deportes.map((clave) =>
            fetchSportGames(null, clave, categoria.deportes.length === 1 ? league : null, day)
          )
        );
        const todos = respuestas.flatMap((r) => (Array.isArray(r?.games) ? r.games : []));
        setGames(todos);
        setError(todos.length ? null : (respuestas.find((r) => r?.error)?.error || null));
        setLastUpdate(new Date());
        setLoading(false);
        return;
      } catch (err) {
        if (err?.name === "AbortError" && intento === 0) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        setError(err?.message || "No se pudieron cargar los partidos.");
        setLoading(false);
        return;
      }
    }
  }, [sport, league, day, categoria.deportes]);

  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const r = await fetchLeagues(null);
        if (activo) setLeagues(r?.[sport] || []);
      } catch {
        if (activo) setLeagues([]);
      }
    })();
    return () => { activo = false; };
  }, [sport]);

  useEffect(() => {
    setSelectedId(null);
  }, [sport, league, day, filter]);

  const live = games.filter((g) => g.state === "in");
  const finished = games.filter((g) => g.state === "post");
  const upcoming = games.filter((g) => g.state === "pre");

  const visibles = useMemo(() => {
    let lista = games;
    if (filter === "in") lista = live;
    else if (filter === "post") lista = finished;
    else if (filter === "pre") lista = upcoming;
    const orden = (g) => (g.state === "in" ? 0 : g.state === "pre" ? 1 : 2);
    return [...lista].sort((a, b) => {
      const d = orden(a) - orden(b);
      if (d !== 0) return d;
      return new Date(a.date || 0) - new Date(b.date || 0);
    });
  }, [games, filter, live.length, finished.length, upcoming.length]);

  const porLiga = useMemo(() => {
    const map = new Map();
    for (const g of visibles) {
      const nombre = g.league || "Otras ligas";
      if (!map.has(nombre)) map.set(nombre, []);
      map.get(nombre).push(g);
    }
    return [...map.entries()];
  }, [visibles]);

  const tira = useMemo(() => {
    const ordenados = [...games].sort((a, b) => {
      const pa = a.state === "in" ? 0 : a.state === "post" ? 1 : 2;
      const pb = b.state === "in" ? 0 : b.state === "post" ? 1 : 2;
      return pa - pb;
    });
    return ordenados.slice(0, 14);
  }, [games]);

  const activo = useMemo(() => {
    if (!games.length) return null;
    if (selectedId) {
      const enc = games.find((g) => String(g.id) === String(selectedId));
      if (enc) return enc;
    }
    return games.find((g) => g.state === "in")
      || games.find((g) => g.state === "pre")
      || games[0];
  }, [games, selectedId]);

  // globals.css pone body { overflow: hidden } por el layout del chat. La
  // portada es una pagina larga: se reactiva el scroll y se restaura al salir.
  useEffect(() => {
    const body = document.body;
    const html = document.documentElement;
    const previo = { overflow: body.style.overflow, height: body.style.height };
    body.style.overflow = "auto";
    body.style.overflowX = "hidden";
    body.style.height = "auto";
    html.style.height = "auto";
    return () => {
      body.style.overflow = previo.overflow;
      body.style.overflowX = "";
      body.style.height = previo.height;
      html.style.height = "";
    };
  }, []);

  const moverDia = (delta) => setDay((d) => Math.max(-1, Math.min(2, d + delta)));

  const oddsActivo = activo ? oddsDe(activo) : null;
  const estadoActivo = activo ? estadoTexto(activo) : null;
  const mostrarMarcador = activo && (activo.state === "in" || activo.state === "post");

  return (
    <div className="ih-root">
      <div className="ih-topstrip" aria-label="Marcadores destacados">
        <div className="ih-topstrip-inner">
          <span className="ih-topstrip-title">Destacados</span>
          {tira.length === 0 ? (
            <span className="ih-topstrip-vacio">Cargando partidos…</span>
          ) : (
            tira.map((g) => {
              const est = estadoTexto(g);
              const conScore = g.state === "in" || g.state === "post";
              return (
                <button
                  key={g.id}
                  type="button"
                  className={String(activo?.id) === String(g.id) ? "ih-chip-match is-active" : "ih-chip-match"}
                  onClick={() => setSelectedId(g.id)}
                  title={`${g.home?.name || ""} vs ${g.away?.name || ""}`}
                >
                  <span className={est.vivo ? "ih-chip-state is-live" : "ih-chip-state"}>{est.vivo ? "EN VIVO" : est.texto}</span>
                  {g.home?.logo ? <img src={g.home.logo} alt="" /> : null}
                  {conScore ? (
                    <b>{g.home?.score ?? "-"} - {g.away?.score ?? "-"}</b>
                  ) : (
                    <span className="ih-chip-vs">vs</span>
                  )}
                  {g.away?.logo ? <img src={g.away.logo} alt="" /> : null}
                </button>
              );
            })
          )}
        </div>
      </div>

      <header className="ih-header">
        <div className="ih-header-inner">
          <a href="/" className="ih-brand" aria-label="3SIXTYBETS inicio">
            <img src="/logo.png" alt="" width={34} height={34} />
            <span>3SIXTYBETS</span>
          </a>
          <nav className="ih-nav" aria-label="Principal">
            <span className="ih-nav-active">SCORES</span>
            <a href="/?page=props">PROPS</a>
            <a href="/?page=dashboard">DASHBOARD</a>
            <a href="/espn-gratis">TV GRATIS</a>
            <a href="/?page=credits">PLANES</a>
          </nav>
          <div className="ih-header-actions">
            <a className="ih-btn ih-btn-ghost" href="/?entrar=1">Entrar</a>
            <a className="ih-btn ih-btn-solid" href="/?registro=1">Crear cuenta</a>
          </div>
        </div>
      </header>

      <div className="ih-main">
        <div className="ih-subtitle">
          {categoria.label} {etiquetaDia(day).toLowerCase()} · resultados en vivo, calendario y cuotas
          {lastUpdate ? ` · ${lastUpdate.toLocaleTimeString("es-NI", { hour: "2-digit", minute: "2-digit" })}` : ""}
        </div>

        <div className="ih-sports" role="tablist" aria-label="Deportes">
          {SPORTS.map((sp) => (
            <button
              key={sp.key}
              type="button"
              role="tab"
              aria-selected={sport === sp.key}
              className={sport === sp.key ? "ih-sport is-active" : "ih-sport"}
              onClick={() => { setSport(sp.key); setLeague(null); setFilter("all"); setMode("todos"); }}
            >
              <span aria-hidden="true">{sp.icon}</span> {sp.label}
            </button>
          ))}
        </div>

        <div className="ih-grid">
          <section className="ih-panel ih-list-panel">
            <div className="ih-list-head">
              <div className="ih-tabs" role="tablist" aria-label="Vista">
                {[
                  { key: "todos", label: "Todos" },
                  { key: "favoritos", label: "Favoritos" },
                  { key: "competiciones", label: "Competiciones" },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={mode === t.key}
                    className={mode === t.key ? "ih-tab is-active" : "ih-tab"}
                    onClick={() => setMode(t.key)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="ih-datenav" aria-label="Día">
                <button type="button" onClick={() => moverDia(-1)} aria-label="Día anterior">‹</button>
                <button type="button" className="ih-datenav-label" onClick={() => setDay(0)} title="Ir a hoy">
                  {etiquetaDia(day)}
                </button>
                <button type="button" onClick={() => moverDia(1)} aria-label="Día siguiente">›</button>
              </div>
            </div>

            {mode === "todos" && (
              <div className="ih-list-filters">
                <div className="ih-chips">
                  <button type="button" className={filter === "all" ? "ih-filter is-active" : "ih-filter"} onClick={() => setFilter("all")}>Todos</button>
                  <button type="button" className={filter === "in" ? "ih-filter ih-filter-live is-active" : "ih-filter ih-filter-live"} onClick={() => setFilter("in")}>En vivo ({live.length})</button>
                  <button type="button" className={filter === "post" ? "ih-filter is-active" : "ih-filter"} onClick={() => setFilter("post")}>Finalizados</button>
                  <button type="button" className={filter === "pre" ? "ih-filter is-active" : "ih-filter"} onClick={() => setFilter("pre")}>Próximos</button>
                </div>
                <label className="ih-odds-toggle">
                  <span>Cuotas</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showOdds}
                    aria-label="Mostrar cuotas"
                    className={showOdds ? "ih-switch is-on" : "ih-switch"}
                    onClick={() => setShowOdds((v) => !v)}
                  ><span /></button>
                </label>
              </div>
            )}

            {mode === "favoritos" ? (
              <div className="ih-empty">
                <p>Inicia sesión para guardar tus equipos favoritos y verlos primero.</p>
                <a className="ih-btn ih-btn-solid" href="/?entrar=1">Entrar</a>
              </div>
            ) : mode === "competiciones" ? (
              <div className="ih-leagues">
                <button type="button" className={!league ? "ih-league is-active" : "ih-league"} onClick={() => { setLeague(null); setMode("todos"); }}>
                  Todas las ligas
                </button>
                {leagues.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    className={league === l.code ? "ih-league is-active" : "ih-league"}
                    onClick={() => { setLeague(l.code); setMode("todos"); }}
                  >
                    {l.name}
                  </button>
                ))}
                {leagues.length === 0 && <p className="ih-empty-text">Cargando competiciones…</p>}
              </div>
            ) : loading ? (
              <div className="ih-skel" aria-label="Cargando partidos" role="status">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div className="ih-skel-row" key={i}>
                    <span className="ih-skel-box" />
                    <span className="ih-skel-box ih-skel-team" />
                    <span className="ih-skel-box ih-skel-odds" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="ih-empty"><p>{error}</p></div>
            ) : visibles.length === 0 ? (
              <div className="ih-empty"><p>No hay partidos para mostrar en esta categoría.</p></div>
            ) : (
              <div className="ih-leagues-list">
                {porLiga.map(([nombre, juegos]) => {
                  const conEmpate = juegos.some((g) => oddsDe(g).empate);
                  return (
                    <div className="ih-league-block" key={nombre}>
                      <div className="ih-league-head">
                        <span className="ih-league-code">{codigoLiga(juegos[0])}</span>
                        <span className="ih-league-name">{nombre}</span>
                        <span className="ih-league-count">{juegos.length}</span>
                      </div>
                      {showOdds && juegos.some((g) => oddsDe(g).local || oddsDe(g).empate || oddsDe(g).visita) && (
                        <div className="ih-odds-head" aria-hidden="true">
                          <span>1</span>
                          {conEmpate ? <span>X</span> : null}
                          <span>2</span>
                        </div>
                      )}
                      {juegos.map((g) => {
                        const est = estadoTexto(g);
                        const odds = oddsDe(g);
                        const conScore = g.state === "in" || g.state === "post";
                        const hayOdds = showOdds && Boolean(odds.local || odds.empate || odds.visita);
                        return (
                          <div
                            key={g.id}
                            role="button"
                            tabIndex={0}
                            className={String(activo?.id) === String(g.id) ? "ih-row is-selected" : "ih-row"}
                            onClick={() => setSelectedId(g.id)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedId(g.id); }
                            }}
                          >
                            <div className={est.vivo ? "ih-row-time is-live" : "ih-row-time"}>
                              {est.vivo ? <span className="ih-live-dot" /> : null}
                              <span>{est.texto}</span>
                            </div>
                            <div className="ih-row-teams">
                              <EquipoLinea equipo={g.home} marcador={g.home?.score} mostrarMarcador={conScore} />
                              <EquipoLinea equipo={g.away} marcador={g.away?.score} mostrarMarcador={conScore} />
                            </div>
                            {hayOdds ? (
                              <div className="ih-row-odds">
                                <span className={odds.local ? "ih-odd" : "ih-odd is-empty"}>{odds.local || "—"}</span>
                                {conEmpate ? <span className={odds.empate ? "ih-odd" : "ih-odd is-empty"}>{odds.empate || "—"}</span> : null}
                                <span className={odds.visita ? "ih-odd" : "ih-odd is-empty"}>{odds.visita || "—"}</span>
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="ih-panel ih-detail-panel" key={activo ? String(activo.id) : "vacio"}>
            {activo ? (
              <>
                <div className="ih-detail-league">
                  <span className="ih-league-code">{codigoLiga(activo)}</span>
                  <span>{activo.league || "Partido destacado"}</span>
                </div>
                <div className="ih-detail-teams">
                  <div className="ih-detail-team">
                    {activo.home?.logo ? <img src={activo.home.logo} alt="" /> : <span className="ih-detail-logo-vacio" />}
                    <span>{activo.home?.name || "?"}</span>
                  </div>
                  <div className="ih-detail-center">
                    {mostrarMarcador ? (
                      <strong>{activo.home?.score ?? "-"} - {activo.away?.score ?? "-"}</strong>
                    ) : (
                      <strong>{hora(activo.date) || "—"}</strong>
                    )}
                    <span className={estadoActivo?.vivo ? "ih-detail-state is-live" : "ih-detail-state"}>
                      {estadoActivo?.vivo ? "EN VIVO" : activo.state === "post" ? "Finalizado" : fechaLarga(activo.date)}
                    </span>
                  </div>
                  <div className="ih-detail-team">
                    {activo.away?.logo ? <img src={activo.away.logo} alt="" /> : <span className="ih-detail-logo-vacio" />}
                    <span>{activo.away?.name || "?"}</span>
                  </div>
                </div>

                <div className="ih-detail-odds-box">
                  <div className="ih-detail-odds-title">Cuotas 1 X 2</div>
                  <div className="ih-detail-odds">
                    <div><span>1</span><strong>{oddsActivo?.local || "—"}</strong></div>
                    <div><span>X</span><strong>{oddsActivo?.empate || "—"}</strong></div>
                    <div><span>2</span><strong>{oddsActivo?.visita || "—"}</strong></div>
                  </div>
                </div>

                <div className="ih-cta">
                  <strong>Estadísticas completas, alineaciones y análisis con IA</strong>
                  <p>Crea tu cuenta gratis para ver los picks del día, el chat con cupo diario y una prueba de TV.</p>
                  <div className="ih-cta-buttons">
                    <a className="ih-btn ih-btn-solid" href="/?registro=1">Crear cuenta gratis</a>
                    <a className="ih-btn ih-btn-ghost" href="/?entrar=1">Entrar</a>
                  </div>
                </div>
              </>
            ) : (
              <div className="ih-empty"><p>Selecciona un partido para ver los detalles.</p></div>
            )}
          </aside>
        </div>

        <footer className="ih-footer">
          <span>Solo para mayores de 18 años. Juega de forma responsable.</span>
          <span className="ih-footer-links">
            <a href="/terminos">Términos</a>
            <a href="/privacidad">Privacidad</a>
            <a href="/espn-gratis">Partido gratis</a>
          </span>
        </footer>
      </div>
    </div>
  );
}

export default Inicio;
