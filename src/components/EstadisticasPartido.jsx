import { useEffect, useMemo, useState } from "react";
import { getStoredSession, fetchEstadisticasPartido, fetchEstadisticasPublicas } from "../services/api";

/**
 * Pestaña Estadísticas del partido, estilo tracker profesional:
 *
 *   1. Momentum por minuto (área simétrica, un color por equipo)
 *   2. Comparativa: posesión como barra bipartita + filas con el color REAL de
 *      cada equipo (FotMob manda `teamColors`) y badge en el lado que domina
 *   3. "Todas las estadísticas" desplegable (Shots, Passes, Defence...)
 *   4. Timeline de acciones con minutos, tarjetas, cambios y separador de parte
 *
 * Nada de barras planas de 5px: las barras crecen desde su eje, las filas
 * entran escalonadas y el momentum se dibuja de izquierda a derecha. Todo
 * desactivado con `prefers-reduced-motion`.
 */

const LOCAL = "#6F8F7A";
const VISITA = "#6F8F7A";
// La pestaña Estadísticas se recarga cada 5 s (marcador y estadisticas al dia).
const REFRESCO_MS = 5_000;

/** FotMob manda los títulos en inglés; aquí van en español. */
const TITULOS = {
  "Ball possession": "Posesión",
  "Total shots": "Tiros",
  "Shots on target": "Tiros a puerta",
  "Shots off target": "Tiros fuera",
  "Blocked shots": "Tiros bloqueados",
  "Touches in opposition box": "Toques en área rival",
  "Big chances": "Ocasiones claras",
  "Big chances missed": "Ocasiones falladas",
  "Accurate passes": "Pases acertados",
  "Yellow cards": "Amarillas",
  "Red cards": "Rojas",
  Corners: "Córners",
  Offsides: "Fueras de juego",
  Fouls: "Faltas",
  "Fouls committed": "Faltas",
  Passes: "Pases",
  "Own half": "Campo propio",
  "Opposition half": "Campo rival",
  Tackles: "Entradas",
  Interceptions: "Intercepciones",
  Blocks: "Bloqueos",
  Clearances: "Despejes",
  "Duels won": "Duelos ganados",
  "Ground duels": "Duelos en el suelo",
  "Aerial duels": "Duelos aéreos",
  Dribbles: "Regates",
  "Dribbles succeeded": "Regates logrados",
  Saves: "Paradas",
  Goals: "Goles",
  "Expected goals (xG)": "Goles esperados (xG)",
  "Expected assists (xA)": "Asistencias esperadas (xA)",
  "Expected goals on target (xGOT)": "Goles esperados a puerta (xGOT)",
  "xG open play": "xG en jugada",
  "xG set play": "xG a balón parado",
  "xG non-penalty": "xG sin penalti",
  "xG on target (xGOT)": "xG a puerta (xGOT)",
  "Xg": "xG",
  "Hit woodwork": "Al palo",
  "Shots inside box": "Tiros dentro del área",
  "Shots outside box": "Tiros fuera del área",
  "Accurate long balls": "Pases largos acertados",
  "Accurate crosses": "Centros acertados",
  Throws: "Saques de banda",
  "Keeper saves": "Paradas del portero",
  "Ground duels won": "Duelos en el suelo ganados",
  "Aerial duels won": "Duelos aéreos ganados",
  "Successful dribbles": "Regates logrados",
  "Possession %": "Posesión %",
  "Big chances created": "Ocasiones claras creadas",
  "Passes into final third": "Pases al último tercio",
  "Saves inside box": "Paradas dentro del área",
  totalLongBalls: "Pases largos totales",
  accurateLongBalls: "Pases largos acertados",
  longballPct: "Precisión de pase largo",
  blockedShots: "Tiros bloqueados",
  effectiveTackles: "Entradas ganadas",
  tacklePct: "Precisión de entradas",
  effectiveClearance: "Despejes efectivos",
  totalClearance: "Despejes totales",
  Shots: "Tiros",
  Defence: "Defensa",
  Duels: "Duelos",
  Discipline: "Disciplina",
  Attack: "Ataque",
  Goalkeeping: "Portería",
  "Top stats": "Estadísticas clave",
};

const t = (texto) => TITULOS[texto] || texto;

/** Texto legible encima de un color de fondo (blanco/negro según luminancia). */
function textoSobre(hex) {
  const limpio = String(hex || "").replace("#", "");
  if (limpio.length < 6) return "#F2DACD";
  const r = parseInt(limpio.slice(0, 2), 16);
  const g = parseInt(limpio.slice(2, 4), 16);
  const b = parseInt(limpio.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  // Fondo claro -> texto oscuro; fondo oscuro -> texto blanco.
  return lum > 0.6 ? "#241D20" : "#FFFFFF";
}

/** "169 (74%)" -> 169 · "65%" -> 65 · "4:06" -> 246 segundos. null si no es numérico. */
function numero(valor) {
  if (valor === null || valor === undefined || valor === "") return null;
  const texto = String(valor).trim();
  const reloj = texto.match(/^(\d+):(\d{2})$/);
  if (reloj) return Number(reloj[1]) * 60 + Number(reloj[2]);
  const n = parseFloat(texto.replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

/** Orden de las estadisticas de NFL: primero las clave, luego el resto. */
const ORDEN_NFL = [
  "Puntos por partido",
  "Yardas totales",
  "Yardas totales por partido",
  "Yardas de pase",
  "Yardas de pase por partido",
  "Yardas terrestres",
  "Yardas terrestres por partido",
  "Primeros downs",
  "Eficiencia 3er down",
  "Eficiencia 4to down",
  "Pases completados/intentados",
  "Yardas por jugada",
  "Yardas por pase",
  "Yardas por acarreo",
  "Jugadas ofensivas totales",
  "Series ofensivas (drives)",
  "Zona roja (anotados-intentos)",
  "Posesion",
  "Perdidas de balon (turnovers)",
  "Balones sueltos perdidos",
  "Penalizaciones - yardas",
  "Touchdowns de defensa/equipos especiales",
  "Puntos recibidos por partido",
  "Yardas permitidas por partido",
  "Yardas de pase permitidas por partido",
  "Yardas terrestres permitidas por partido",
];
const prioridadNFL = (titulo) => {
  const i = ORDEN_NFL.indexOf(titulo);
  return i === -1 ? ORDEN_NFL.length : i;
};

/** La posesión se pinta con %; el resto tal cual. */
function etiqueta(valor, esPorcentaje) {
  if (valor === null || valor === undefined || valor === "") return "-";
  return esPorcentaje ? `${valor}%` : String(valor);
}


/* ------------------------------------------------------------------ */
/* 1. Momentum por minuto                                             */
/* ------------------------------------------------------------------ */
function Momentum({ puntos, equipos, minuto, dataTab = "stats" }) {
  const [equipoLocal, equipoVisita] = equipos || [];

  const vista = useMemo(() => {
    if (!puntos?.length) return null;
    const ANCHO = 320;
    const ALTO = 96;
    const MEDIO = ALTO / 2;
    const maxMinuto = Math.max(45, ...puntos.map((p) => Number(p.minuto) || 0));
    // Eje del partido completo: 45' si solo hay primera parte, 90' si ya rueda
    // la segunda (120' con prórroga).
    const tope = maxMinuto <= 45 ? 45 : maxMinuto <= 90 ? 90 : 120;
    const paso = ANCHO / Math.max(1, tope);
    const anchoBarra = Math.max(1.3, paso * 0.62);

    const barras = puntos.map((p) => {
      const min = Math.max(0, Math.min(tope, Number(p.minuto) || 0));
      const v = Math.max(-100, Math.min(100, Number(p.valor) || 0));
      const alto = Math.max(0.9, (Math.abs(v) / 100) * (MEDIO - 6));
      return { x: min * paso, alto, positivo: v >= 0, v };
    });

    const ultimoMin = Math.min(tope, Number(puntos[puntos.length - 1]?.minuto) || 0);

    return {
      ANCHO,
      ALTO,
      MEDIO,
      barras,
      anchoBarra,
      tope,
      xAhora: ultimoMin * paso,
      ultimo: barras[barras.length - 1],
      mitad: (45 / tope) * ANCHO,
    };
  }, [puntos]);

  if (!vista) return null;

  const colorLocal = equipoLocal?.color || LOCAL;
  const colorVisita = equipoVisita?.color || VISITA;


  return (
    <section className="sd-card est-card est-card--momento" data-tab={dataTab}>
      <header className="est-cab">
        <h3 className="est-titulo">Momentum</h3>
        {minuto ? <span className="est-minuto-vivo">{minuto}</span> : null}
      </header>

      <div className="est-momento-equipos">
        <span className="est-escudo est-escudo--local">
          {equipoLocal?.escudo ? <img src={equipoLocal.escudo} alt="" /> : null}
          <i style={{ background: colorLocal }} />
        </span>

        <svg
          viewBox={`0 0 ${vista.ANCHO} ${vista.ALTO}`}
          className="est-momento"
          role="img"
          aria-label={`Momentum: ${equipoLocal?.nombre || "local"} arriba, ${equipoVisita?.nombre || "visitante"} abajo`}
          preserveAspectRatio="none"
        >
          <g className="est-momento-dibujo">
            {vista.barras.map((b, i) => (
              <rect
                key={i}
                className={`est-barra ${b.positivo ? "est-barra--arriba" : "est-barra--abajo"}`}
                style={{ "--i": i }}
                x={b.x - vista.anchoBarra / 2}
                y={b.positivo ? vista.MEDIO - b.alto : vista.MEDIO}
                width={vista.anchoBarra}
                height={b.alto}
                rx={Math.min(1.2, vista.anchoBarra / 2.4)}
                fill={b.positivo ? colorLocal : colorVisita}
                opacity={0.55 + Math.min(0.45, Math.abs(b.v) / 140)}
              />
            ))}
            <line
              x1="0"
              y1={vista.MEDIO}
              x2={vista.ANCHO}
              y2={vista.MEDIO}
              stroke="rgba(184, 92, 66, .22)"
              strokeWidth="0.8"
            />
          </g>

          {vista.tope > 45 ? (
            <line
              x1={vista.mitad}
              y1="3"
              x2={vista.mitad}
              y2={vista.ALTO - 3}
              stroke="rgba(184, 92, 66, .12)"
              strokeWidth="0.8"
            />
          ) : null}

          {/* Marcador del minuto actual: las barras no llegan hasta el final del
              eje mientras el partido sigue, y esto lo deja claro. */}
          <g className="est-momento-ahora">
            <line
              x1={vista.xAhora}
              y1="2"
              x2={vista.xAhora}
              y2={vista.ALTO - 2}
              stroke="rgba(184, 92, 66, .85)"
              strokeWidth="1"
            />
            <circle className="est-momento-halo" cx={vista.xAhora} cy={vista.MEDIO} r="6" fill={colorLocal} />
          </g>

          <circle
            className="est-momento-punto"
            cx={vista.xAhora}
            cy={vista.MEDIO}
            r="2.6"
            fill="#F2DACD"
            stroke={colorLocal}
            strokeWidth="1.4"
          />
        </svg>

        <span className="est-escudo est-escudo--visita">
          {equipoVisita?.escudo ? <img src={equipoVisita.escudo} alt="" /> : null}
          <i style={{ background: colorVisita }} />
        </span>
      </div>

      <div className="est-eje">
        <span>0&apos;</span>
        {vista.tope > 45 ? <span>HT</span> : null}
        <span>{vista.tope}&apos;</span>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Comparativa                                                     */
/* ------------------------------------------------------------------ */
function Posesion({ fila, equipos }) {
  const [equipoLocal, equipoVisita] = equipos || [];
  const a = numero(fila?.local);
  const b = numero(fila?.visita);
  const total = (a ?? 0) + (b ?? 0) || 1;
  const pctLocal = Math.round(((a ?? 0) / total) * 100);
  const pctVisita = 100 - pctLocal;
  const colorLocal = equipoLocal?.color || LOCAL;
  const colorVisita = equipoVisita?.color || VISITA;

  return (
    <div className="est-posesion">
      <div className="est-posesion-barra">
        <span
          className="est-posesion-tramo"
          style={{ width: `${pctLocal}%`, background: colorLocal, color: textoSobre(colorLocal) }}
        >
          {pctLocal}%
        </span>
        <span
          className="est-posesion-tramo"
          style={{ width: `${pctVisita}%`, background: colorVisita, color: textoSobre(colorVisita) }}
        >
          {pctVisita}%
        </span>
      </div>
      <div className="est-posesion-pie">
        <span>{equipoLocal?.nombre}</span>
        <em>{fila?.titulo || "Posesión"}</em>
        <span>{equipoVisita?.nombre}</span>
      </div>
    </div>
  );
}

function FilaStat({ fila, equipos, i }) {
  const [equipoLocal, equipoVisita] = equipos || [];
  const a = numero(fila.local);
  const b = numero(fila.visita);
  // Cada lado crece desde el CENTRO hacia fuera y se mide contra el mayor de
  // los dos, como en los trackers de referencia (no contra el total).
  const tope = Math.max(a ?? 0, b ?? 0) || 1;
  const pctLocal = a != null ? Math.max(3, (a / tope) * 100) : 0;
  const pctVisita = b != null ? Math.max(3, (b / tope) * 100) : 0;
  const ganaLocal = fila.destaca === "home";
  const ganaVisita = fila.destaca === "away";
  const colorLocal = equipoLocal?.color || LOCAL;
  const colorVisita = equipoVisita?.color || VISITA;

  return (
    <div className="est-fila" style={{ "--i": i }}>
      <span
        className={ganaLocal ? "est-valor est-valor--badge" : "est-valor"}
        style={ganaLocal ? { background: colorLocal, color: textoSobre(colorLocal) } : undefined}
      >
        {etiqueta(fila.local, fila.grafico)}
      </span>

      <div className="est-fila-medio">
        <span className="est-fila-titulo">{fila.titulo}</span>
        <span className="est-fila-barras" aria-hidden="true">
          <span className="est-track est-track--izq">
            <i style={{ width: `${pctLocal}%`, background: colorLocal }} />
          </span>
          <span className="est-track est-track--der">
            <i style={{ width: `${pctVisita}%`, background: colorVisita }} />
          </span>
        </span>
      </div>

      <span
        className={ganaVisita ? "est-valor est-valor--der est-valor--badge" : "est-valor est-valor--der"}
        style={ganaVisita ? { background: colorVisita, color: textoSobre(colorVisita) } : undefined}
      >
        {etiqueta(fila.visita, fila.grafico)}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Esqueleto de carga (shimmer, no spinner)                           */
/* ------------------------------------------------------------------ */
function Esqueleto({ dataTab = "stats" }) {
  return (
    <section className="sd-card est-card est-esqueleto" data-tab={dataTab} aria-busy="true" aria-label="Cargando estadísticas">
      <span className="est-brillo est-brillo--titulo" />
      <span className="est-brillo est-brillo--barra" />
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="est-brillo est-brillo--fila" style={{ "--i": i }} />
      ))}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Componente principal                                               */
/* ------------------------------------------------------------------ */
export default function EstadisticasPartido({
  eventId,
  league = null,
  respaldo = null,
  publico = false,
  // Deporte del partido: solo futbol usa FotMob; el resto pinta `respaldo`
  // (estadisticas de ESPN) con el mismo aspecto.
  sport = "soccer",
  equipos: equiposRespaldo = null,
  // Pestaña donde se pinta ("stats" por defecto; "resumen" para el momentum).
  dataTab = "stats",
  // Solo el momentum: es lo que se muestra en el Resumen.
  soloMomentum = false,
}) {
  const usaRespaldo = sport !== "soccer";
  // `null` = cargando. Se resuelve de forma perezosa para no escribir estado
  // dentro del efecto (react-hooks/set-state-in-effect).
  const [datos, setDatos] = useState(() =>
    usaRespaldo
      ? { ok: false }
      : publico || (getStoredSession() && eventId)
        ? null
        : { ok: false, detalle: "Inicia sesión para ver las estadísticas." }
  );
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    if (usaRespaldo || !(publico || (getStoredSession() && eventId))) return undefined;
    let cancelado = false;

    const pedir = publico
      ? fetchEstadisticasPublicas
      : () => fetchEstadisticasPartido(getStoredSession(), "soccer", eventId, league);

    // Recarga cada 5 s. Si una recarga falla o vuelve sin datos, se conserva
    // lo ultimo bueno que ya estaba en pantalla (no parpadea el respaldo).
    const cargar = () => {
      pedir()
        .then((r) => {
          if (cancelado) return;
          setDatos((previo) => {
            if (r && r.ok) return r;
            if (previo && previo.ok) return previo;
            return r || { ok: false };
          });
        })
        .catch(() => {
          if (cancelado) return;
          setDatos((previo) => previo || { ok: false });
        });
    };

    cargar();
    const intervalo = setInterval(cargar, REFRESCO_MS);
    return () => {
      cancelado = true;
      clearInterval(intervalo);
    };
  }, [eventId, league, publico, usaRespaldo]);

  if (!datos) return soloMomentum ? <Esqueleto dataTab={dataTab} /> : <Esqueleto />;

  const equipos = equiposRespaldo || datos.equipos || [];

  // En el Resumen solo va el momentum (sin tablas ni timeline).
  if (soloMomentum) {
    if (!datos.ok || !datos.momento?.length) return null;
    return (
      <Momentum
        puntos={datos.momento}
        equipos={equipos}
        minuto={datos.minuto}
        dataTab={dataTab}
      />
    );
  }

  // Sin datos de FotMob: se aprovecha lo que ya traía la ficha de ESPN, pero
  // con el mismo formato (colores del equipo, badges y barras).
  if (!datos.ok) {
    const destacaDe = (a, b) => {
      const na = numero(a);
      const nb = numero(b);
      if (na === null || nb === null || na === nb) return "equal";
      return na > nb ? "home" : "away";
    };
    const planas = Object.entries(respaldo || {})
      .flatMap(([, lista]) =>
        (lista || []).map((s) => ({
          titulo: t(s.name),
          local: s.home,
          visita: s.away,
          destaca: destacaDe(s.home, s.away),
          grafico: /posesi|possess/i.test(s.name || ""),
        }))
      )
      .sort((a, b) => prioridadNFL(a.titulo) - prioridadNFL(b.titulo));
    if (!planas.length) {
      return (
        <p className="est-vacio">
          {datos.detalle || "La fuente no publica estadísticas de este partido."}
        </p>
      );
    }
    return (
      <section className="sd-card est-card" data-tab={dataTab}>
        <header className="est-cab">
          <h3 className="est-titulo">Estadísticas</h3>
        </header>
        {planas.map((f, i) => (
          <FilaStat key={`${f.titulo}-${i}`} fila={f} equipos={equipos} i={i} />
        ))}
      </section>
    );
  }

  const top = (datos.top || []).map((f) => ({ ...f, titulo: t(f.titulo) }));
  const grupos = (datos.grupos || []).map((g) => ({
    ...g,
    titulo: t(g.titulo),
    filas: (g.filas || []).map((f) => ({ ...f, titulo: t(f.titulo) })),
  }));
  const pose = top.find((f) => f.grafico) || null;
  // Mercado y modelo SIEMPRE primero: posesiones/xG/xA antes del resto.
  const filas = top
    .filter((f) => !f.grafico)
    .sort((a, b) => {
      const pa = ["Goles esperados (xG)", "Asistencias esperadas (xA)", "Goles", "Tiros", "Tiros a puerta"].indexOf(a.titulo);
      const pb = ["Goles esperados (xG)", "Asistencias esperadas (xA)", "Goles", "Tiros", "Tiros a puerta"].indexOf(b.titulo);
      if (pa === -1 && pb === -1) return 0;
      if (pa === -1) return 1;
      if (pb === -1) return -1;
      return pa - pb;
    });
  const visibles = abierto ? filas : filas.slice(0, 5);
  const hayMas = filas.length > visibles.length || grupos.length > 0;

  return (
    <div className="est-stack">
      {datos.momento?.length ? (
        <Momentum puntos={datos.momento} equipos={equipos} minuto={datos.minuto} dataTab={dataTab} />
      ) : null}

      {top.length ? (
        <section className="sd-card est-card" data-tab={dataTab}>
          <header className="est-cab">
            <h3 className="est-titulo">Estadísticas</h3>
            {datos.en_vivo ? <span className="est-live"><i />EN VIVO</span> : null}
          </header>

          {pose ? <Posesion fila={pose} equipos={equipos} /> : null}

          <div className="est-filas">
            {visibles.map((f, i) => (
              <FilaStat key={f.titulo} fila={f} equipos={equipos} i={i} />
            ))}
          </div>

          <div className={`est-plegable${abierto ? " abierto" : ""}`}>
            <div>
              {filas.slice(5).map((f, i) => (
                <FilaStat key={f.titulo} fila={f} equipos={equipos} i={i} />
              ))}
              {grupos.map((g) => (
                <div key={g.titulo} className="est-grupo">
                  <h4 className="est-grupo-titulo">{g.titulo}</h4>
                  {g.filas.map((f, i) => (
                    <FilaStat key={f.titulo} fila={f} equipos={equipos} i={i} />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {hayMas ? (
            <button
              type="button"
              className="est-vermas"
              onClick={() => setAbierto((v) => !v)}
              aria-expanded={abierto}
            >
              {abierto ? "Menos estadísticas" : "Todas las estadísticas"}
              <span className={abierto ? "est-chevron abierto" : "est-chevron"} aria-hidden="true" />
            </button>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
