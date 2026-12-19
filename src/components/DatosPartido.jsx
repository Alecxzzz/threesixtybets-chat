import { useEffect, useState } from "react";
import { getStoredSession, fetchDatosPartido, fetchStandings } from "../services/api";

/**
 * Extras del partido (FotMob) dentro de la pestaña Resumen.
 *
 * ORDEN (de arriba abajo, justo debajo del tracker):
 *   1. Cronología        -> goles, tarjetas y cambios, local a la izquierda y
 *                           visitante a la derecha
 *   2. Posiciones        -> fila de cada equipo: P (partidos), DG y puntos
 *   3. Goleadores        -> cuadrito para cada jugador + comparativa
 *   4. Árbitro y estadio -> quién pita y dónde se juega
 *
 * Si un bloque no tiene datos, no se pinta (no ensucia la vista).
 */

/** Números: enteros tal cual, decimales a 2 cifras (xG, nota). */
function fmt(valor) {
  if (valor === null || valor === undefined || valor === "") return "-";
  const n = Number(valor);
  if (!Number.isFinite(n)) return String(valor);
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(2);
}

function minutoNum(min) {
  const t = String(min ?? "").replace("'", "").split("+")[0].trim();
  const n = parseInt(t, 10);
  return Number.isFinite(n) ? n : 999;
}

function textoMinuto(min) {
  if (min === null || min === undefined || min === "") return "";
  const t = String(min).replace("'", "").trim();
  return `${t}'`;
}

function Cronologia({ eventos }) {
  if (!eventos?.length) return null;
  const orden = [...eventos].sort((a, b) => minutoNum(a.minuto) - minutoNum(b.minuto));

  return (
    <section className="sd-card dp-card dp-crono-card" data-tab="resumen">
      <h4 className="dp-titulo">Cronología</h4>
      <ul className="dp-crono">
        {orden.map((e, i) => {
          const esLocal = Boolean(e.es_local);
          let icono = "•";
          let texto = "";
          let extra = "";
          if (e.tipo === "Goal") {
            icono = "⚽";
            texto = e.propio
              ? `Gol en propia de ${e.jugador}`
              : `Gol de ${e.jugador || "?"}`;
            if (e.asistente) extra = `Asistencia: ${e.asistente}`;
          } else if (e.tipo === "Card") {
            const roja = /red/i.test(e.tarjeta || "");
            icono = roja ? "🟥" : "🟨";
            texto = `${roja ? "Tarjeta roja" : "Tarjeta amarilla"} · ${e.jugador || "?"}`;
          } else if (e.tipo === "Substitution") {
            icono = "⇄";
            texto = `Entra ${e.entra || "?"}`;
            extra = `Sale ${e.sale || "?"}`;
          } else {
            return null;
          }
          const contenido = (
            <>
              <span className="dp-crono-ico" aria-hidden="true">{icono}</span>
              <span className="dp-crono-texto">
                <b>{texto}</b>
                {e.marcador ? (
                  <em> ({e.marcador[0]} - {e.marcador[1]})</em>
                ) : null}
                {extra ? <small>{extra}</small> : null}
              </span>
            </>
          );
          return (
            <li
              key={`${e.minuto}-${e.tipo}-${e.jugador_id || e.entra_id || i}`}
              className={`dp-crono-item dp-crono--${esLocal ? "local" : "visita"}`}
            >
              <div className="dp-crono-lado dp-crono-lado--izq">
                {esLocal ? contenido : null}
              </div>
              <span className="dp-crono-centro">{textoMinuto(e.minuto)}</span>
              <div className="dp-crono-lado dp-crono-lado--der">
                {esLocal ? null : contenido}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function normaliza(texto) {
  return String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function Posiciones({ league, equipos }) {
  const [filas, setFilas] = useState(null);

  useEffect(() => {
    if (!league) return undefined;
    let vivo = true;
    setFilas(null);
    (async () => {
      try {
        const sesion = getStoredSession();
        if (!sesion) return;
        const d = await fetchStandings(sesion, league);
        if (!vivo) return;
        const todos = (d?.grupos || []).flatMap((g) => g.equipos || []);
        if (todos.length < 2) return;

        const resultado = [];
        for (const eq of equipos) {
          const buscado = normaliza(eq?.name);
          if (!buscado) continue;
          let idx = todos.findIndex((f) => normaliza(f.team) === buscado);
          if (idx === -1) {
            idx = todos.findIndex((f) => {
              const n = normaliza(f.team);
              return n && (n.includes(buscado) || buscado.includes(n));
            });
          }
          if (idx === -1) continue;
          resultado.push({ ...todos[idx], pos: idx + 1 });
        }
        if (vivo) setFilas(resultado);
      } catch {
        /* sin tabla: no se muestra nada */
      }
    })();
    return () => { vivo = false; };
  }, [league, equipos]);

  if (!filas?.length) return null;

  return (
    <section className="sd-card dp-card" data-tab="resumen">
      <h4 className="dp-titulo">Posiciones</h4>
      <div className="dp-pos">
        <div className="dp-pos-fila dp-pos-cab">
          <span className="dp-pos-eq">Equipo</span>
          <span className="dp-pos-num" title="Partidos">P</span>
          <span className="dp-pos-num" title="Diferencia de goles">DG</span>
          <span className="dp-pos-num" title="Puntos">PTS</span>
        </div>
        {filas.map((f, i) => (
          <div key={`${f.team}-${i}`} className="dp-pos-fila">
            <span className="dp-pos-eq">
              <span className="dp-pos-lugar">{f.pos}</span>
              {f.logo ? <img src={f.logo} alt="" width={18} height={18} /> : null}
              <span className="dp-pos-nombre">{f.team}</span>
            </span>
            <span className="dp-pos-num">{f.pj}</span>
            <span className="dp-pos-num">{f.dif > 0 ? `+${f.dif}` : f.dif}</span>
            <span className="dp-pos-num dp-pos-pts">{f.pts}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function DatosPartido({ sport = "soccer", eventId, league = null, equipos = [] }) {
  const [datos, setDatos] = useState(null);

  useEffect(() => {
    let cancelado = false;

    async function cargar() {
      const sesion = getStoredSession();
      if (!sesion || !eventId || sport !== "soccer") return;
      try {
        const r = await fetchDatosPartido(sesion, sport, eventId, league);
        if (!cancelado) setDatos(r);
      } catch {
        /* sin extras: no se muestra nada */
      }
    }

    cargar();
    return () => {
      cancelado = true;
    };
  }, [sport, eventId, league]);

  if (!datos?.ok) return null;

  const { arbitro, goleadores, eventos = [], estadio, estadio_ciudad, estadio_pais } = datos;
  const hayLugar = Boolean(arbitro || estadio || estadio_ciudad);

  return (
    <div className="dp-extras">
      <Cronologia eventos={eventos} />

      {league ? <Posiciones league={league} equipos={equipos} /> : null}

      {goleadores ? (
        <section className="sd-card dp-card" data-tab="resumen">
          <h4 className="dp-titulo">{goleadores.titulo || "Goleadores"}</h4>
          <div className="dp-gol-cab">
            <div className="dp-gol-jug dp-gol-jug--local">
              {goleadores.local?.foto ? <img src={goleadores.local.foto} alt="" /> : null}
              <span>{goleadores.local?.nombre}</span>
            </div>
            <div className="dp-gol-jug dp-gol-jug--visita">
              {goleadores.visita?.foto ? <img src={goleadores.visita.foto} alt="" /> : null}
              <span>{goleadores.visita?.nombre}</span>
            </div>
          </div>
          <div className="dp-gol-filas">
            {(goleadores.local?.filas || []).map((fila, i) => {
              const otra = (goleadores.visita?.filas || [])[i];
              return (
                <div key={fila.etiqueta} className="dp-gol-fila">
                  <span className="dp-gol-val">{fmt(fila.valor)}</span>
                  <span className="dp-gol-label">{fila.etiqueta}</span>
                  <span className="dp-gol-val">{fmt(otra?.valor)}</span>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {hayLugar ? (
        <section className="sd-card dp-card" data-tab="resumen">
          <h4 className="dp-titulo">Árbitro y estadio</h4>

          {arbitro ? (
            <>
              <div className="dp-arbitro">
                <span className="dp-arbitro-avatar">
                  {arbitro.bandera ? <img src={arbitro.bandera} alt="" /> : "👨‍⚖️"}
                </span>
                <div>
                  <div className="dp-arbitro-nombre">{arbitro.nombre}</div>
                  <div className="dp-arbitro-meta">
                    {[arbitro.pais, arbitro.liga].filter(Boolean).join(" · ")}
                  </div>
                </div>
              </div>

              <div className="dp-arbitro-stats">
                {[
                  { clave: "yellowCards", label: "Tarjetas", color: "#B85C42" },
                  { clave: "fouls", label: "Faltas", color: "#B85C42" },
                ].map(({ clave, label, color }) => {
                  const s = arbitro.stats?.[clave];
                  if (!s) return null;
                  const pct = Math.max(4, Math.min(100, s.pct ?? 50));
                  return (
                    <div key={clave} className="dp-stat">
                      <div className="dp-stat-top">
                        <span>{label}</span>
                        <strong>{fmt(s.valor)}</strong>
                        <span className="dp-stat-unidad">/ partido</span>
                      </div>
                      <div className="dp-barra">
                        <span style={{ width: `${pct}%`, background: color }} />
                      </div>
                      <div className={`dp-stat-vs ${s.vs === "above" ? "alto" : s.vs === "below" ? "bajo" : ""}`}>
                        {s.vs === "above"
                          ? "Por encima de la media"
                          : s.vs === "below"
                            ? "Por debajo de la media"
                            : "En la media"}
                        {s.media != null ? ` (${fmt(s.media)})` : ""}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : null}

          {estadio || estadio_ciudad ? (
            <div className="dp-estadio">
              <span className="dp-estadio-ico" aria-hidden="true">🏟️</span>
              <div>
                <div className="dp-estadio-nombre">{estadio || "Estadio"}</div>
                {[estadio_ciudad, estadio_pais].filter(Boolean).length ? (
                  <div className="dp-arbitro-meta">
                    {[estadio_ciudad, estadio_pais].filter(Boolean).join(" · ")}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="dp-fuente">Datos: FotMob</div>
    </div>
  );
}
