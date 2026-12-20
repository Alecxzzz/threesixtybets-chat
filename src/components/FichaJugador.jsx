import { useEffect, useRef, useState } from "react";

/**
 * FichaJugador - panel de jugador estilo FotMob.
 *
 * Todo sale del mismo /stats/alineacion (matchDetails de FotMob): nota,
 * equipo, edad, pais, disparos del partido y stats por grupos.
 *
 * Sobre el heatmap: FotMob NO publica el mapa de calor de actividad del
 * jugador (ni `heatmapUrl` ni coordenadas por minuto; se comprobo: 400/404 y
 * `playerStats` sin coordenadas). Lo que si da es el `shotmap` por jugador con
 * x/y, xG, xGOT, resultado, situacion y tipo de cada remate. Con eso se pinta:
 *   - "Remates": mapa vertical interactivo (tiro seleccionable + detalle).
 *   - "Calor": densidad de esos mismos remates, y se dice que se calcula asi.
 * Nunca se inventa un heatmap de actividad.
 */

const TRADUCE = {
  LeftFoot: "Pie izquierdo",
  RightFoot: "Pie derecho",
  Head: "Cabeza",
  Other: "Otro",
  RegularPlay: "Jugada",
  Penalty: "Penal",
  FreeKick: "Tiro libre",
  CornerKick: "Corner",
  SetPiece: "Balón parado",
  FastBreak: "Contra",
  Goal: "Gol",
  AttemptSaved: "Atajado",
  AttemptBlocked: "Bloqueado",
  OffTarget: "Fuera",
  Post: "Al palo",
  OwnGoal: "En propia",
};

const txt = (v) => TRADUCE[v] || v || "—";

/** Titulos de grupo y stats de FotMob, en espanol. Lo que no este, se deja tal cual. */
const GRUPOS = {
  "Top stats": "Estadísticas",
  Attack: "Ataque",
  Defense: "Defensa",
  Duels: "Duelos",
  Goalkeeping: "Portería",
  Passing: "Pases",
};

const STATS_ES = {
  "FotMob rating": "Nota",
  "Minutes played": "Minutos jugados",
  Goals: "Goles",
  Assists: "Asistencias",
  "Total shots": "Remates",
  "Accurate passes": "Pases acertados",
  "Chances created": "Ocasiones creadas",
  Touches: "Toques",
  "Touches in opposition box": "Toques en el área rival",
  "Successful dribbles": "Regates logrados",
  "Accurate crosses": "Centros acertados",
  "Tackles won": "Entradas ganadas",
  Clearances: "Despejes",
  Recoveries: "Recuperaciones",
  "Duels won": "Duelos ganados",
  "Shots on target": "Tiros a puerta",
  "Shots off target": "Tiros fuera",
  "Blocked shots": "Tiros bloqueados",
  "Shot accuracy": "Precisión de tiro",
  "Defensive contributions": "Acciones defensivas",
  "Accurate long balls": "Pases largos acertados",
  Interceptions: "Intercepciones",
  "Expected goals (xG)": "xG",
  "Expected assists (xA)": "xA",
  "Passes into final third": "Pases al último tercio",
  "Big chances missed": "Ocasiones claras falladas",
  "Saves inside box": "Paradas dentro del área",
  "Aerial duels won": "Duelos aéreos ganados",
};

const grupoES = (v) => GRUPOS[v] || v || "";
const statES = (v) => STATS_ES[v] || v || "";

/** Bandera como imagen: Windows no dibuja emojis de bandera (salia "us"). */
function Bandera({ codigo, pais }) {
  const c = String(codigo || "").toLowerCase();
  if (c.length !== 2) return null;
  return (
    <img
      className="fj-bandera"
      src={`https://flagcdn.com/w20/${c}.png`}
      alt={pais ? `Bandera de ${pais}` : c}
      loading="lazy"
      onError={(ev) => {
        ev.currentTarget.style.display = "none";
      }}
    />
  );
}

/** Grupo de posición segun la coordenada en el campo (0 = porteria propia). */
function grupoPosicion(jugador) {
  const x = Number(jugador?.x ?? 0.5);
  if (x < 0.18) return "Portero";
  if (x < 0.42) return "Defensa";
  if (x < 0.68) return "Medio";
  return "Delantero";
}

/** Color vivo de la nota (escala SofaScore) y tinta legible encima. */
function colorNota(nota) {
  if (nota == null) return "#6B7280";
  const n = Number(nota);
  if (Number.isNaN(n) || n < 6) return "#E11D25";
  if (n < 6.5) return "#FF7A00";
  if (n < 7) return "#F5C400";
  if (n < 8) return "#00C853";
  if (n < 9) return "#00B4D8";
  return "#3557F5";
}
function textoNota(nota) {
  if (nota == null) return "#FFFFFF";
  const n = Number(nota);
  if (Number.isNaN(n) || n < 6) return "#FFFFFF";
  if (n < 9) return "#14161A";
  return "#FFFFFF";
}

function tonoNota(nota) {
  if (nota == null) return "sin";
  if (nota >= 7) return "alto";
  if (nota >= 6) return "medio";
  return "bajo";
}

/** Clasifica el remate por como acabo (color y leyenda). */
/** Clase CSS por resultado de tiro. */
function claseTiroCss(t) {
  const r = String(t.resultado || "").toLowerCase();
  if (/goal/.test(r)) return "gol";
  if (t.a_puerta) return "puerta";
  if (/block/.test(r)) return "bloqueado";
  if (/post|woodwork/.test(r)) return "palo";
  if (/save|saved/.test(r)) return "atajado";
  if (/own/.test(r)) return "gol";
  return "fuera";
}

function COLOR_TIRO_CSS(k) {
  switch (k) {
    case "gol": return "#6F8F7A";
    case "puerta": return "#241D20";
    case "fuera": return "#6F8F7A";
    case "bloqueado": return "#B85C42";
    case "atajado": return "#B85C42";
    case "palo": return "#B85C42";
    default: return "#6F8F7A";
  }
}

/**
 * Mapa de remates en vertical (porteria atacada arriba), como un tracker:
 *
 *  - "remates": cada tiro con su trayectoria hasta el punto de porteria, radio
 *    segun el xG y color segun el resultado. El seleccionado lleva anillo.
 *  - "calor": densidad de esos mismos remates. No es el heatmap de actividad
 *    (la fuente no publica posiciones), se calcula con las coordenadas REALES
 *    de sus tiros y se dice asi en la nota.
 */
function MapaRemates({ disparos, modo, seleccionado, onSeleccionar }) {
  const tiros = disparos || [];
  if (!tiros.length) {
    return <p className="fj-vacio">Sin remates en este partido.</p>;
  }

  // Coordenadas: FotMob da x = 0 (porteria propia) .. 100 (porteria rival) e
  // y = 0 .. 100 a lo ancho. En vertical la porteria queda arriba.
  const punto = (t) => ({
    x: 4 + (Math.max(0, Math.min(100, Number(t.y) || 0)) / 100) * 60,
    // Se dibuja solo la mitad atacante (viewBox 0..62): el tiro queda al doble
    // de tamaño. Un remate desde campo propio se ancla al borde.
    y: Math.min(59, 3 + ((100 - Math.max(0, Math.min(100, Number(t.x) || 0))) / 100) * 99),
  });

  // Donde cruzo la linea de gol: x_porteria viene en metros desde el centro
  // de la porteria (-3.66 .. +3.66).
  const destinoX = (t) => {
    const metros = Number(t.x_porteria);
    if (!Number.isFinite(metros)) return 34;
    return Math.max(24, Math.min(44, 34 + metros * 2.4));
  };

  const cuenta = { gol: 0, puerta: 0, fuera: 0, bloqueado: 0, atajado: 0, palo: 0 };
  for (const t of tiros) {
    const k = claseTiroCss(t);
    cuenta[k] = (cuenta[k] || 0) + 1;
  }

  return (
    <div className="fj-mapa-wrap">
      <div className="fj-tabs">
        <button type="button" className={`fj-tab ${modo === "remates" ? "activo" : ""}`} onClick={() => onSeleccionar(seleccionado ?? 0)}>
          Remates
        </button>
        <button type="button" className={`fj-tab ${modo === "calor" ? "activo" : ""}`} onClick={() => onSeleccionar(seleccionado ?? 0)}>
          Calor
        </button>
      </div>

      <svg viewBox="0 0 68 62" className="fj-mapa" role="img" aria-label="Mapa de remates del jugador">
        <defs>
          <radialGradient id="fj-calor-grad"><stop offset="0%" stopColor="#B85C42" stopOpacity="0.95" /><stop offset="40%" stopColor="#B85C42" stopOpacity="0.55" /><stop offset="100%" stopColor="#6F8F7A" stopOpacity="0" /></radialGradient>
          <filter id="fj-calor-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" /></filter>
          <radialGradient id="fj-cal"><stop offset="0%" stopColor="#B85C42" stopOpacity="0.85" /><stop offset="55%" stopColor="#B85C42" stopOpacity="0.35" /><stop offset="100%" stopColor="#B85C42" stopOpacity="0" /></radialGradient>
          <filter id="fj-suave" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2" /></filter>
        </defs>

        <rect x="0" y="0" width="68" height="62" rx="3" fill="#6F8F7A" />
        <rect x="3" y="3" width="62" height="56" rx="1.5" fill="none" stroke="#6F8F7A" strokeWidth="0.6" opacity="0.55" />

        <g fill="none" stroke="#6F8F7A" strokeWidth="0.6" opacity="0.6">
          <rect x="13" y="3" width="42" height="16" /><rect x="23" y="3" width="22" height="7" />
          <line x1="3" y1="59" x2="65" y2="59" />
          <circle cx="34" cy="62" r="8.2" />
          <circle cx="34" cy="59" r="0.9" fill="#6F8F7A" stroke="none" />
          <circle cx="34" cy="14.5" r="0.8" fill="#6F8F7A" stroke="none" />
        </g>
        <rect x="26" y="0.6" width="16" height="2.6" rx="0.4" fill="rgba(111, 143, 122, 0.14)" stroke="#241D20" strokeWidth="0.45" />
        <line x1="26" y1="1.9" x2="42" y2="1.9" stroke="#241D20" strokeWidth="0.2" opacity="0.35" />

        {modo === "calor" ? (
          <g className="fj-calor-nube">
            {tiros.map((t, i) => {
              const p = punto(t);
              const radio = 9 + Math.min(1, Number(t.xg) || 0) * 6;
              return <circle key={i} className="fj-calor-punto" cx={p.x} cy={p.y} r={radio} />;
            })}
          </g>
        ) : (
          <g>
            {tiros.map((t, i) => {
              const k = claseTiroCss(t);
              const p = punto(t);
              const activo = i === seleccionado;
              const radio = 2.6 + Math.min(1, Number(t.xg) || 0) * 4.5;
              return (
                <g key={i} className={`fj-punto-tiro ${activo ? "activo" : ""}`} style={{ "--radio": radio }} onClick={() => onSeleccionar(i)}>
                  <line className={`fj-trayectoria ${activo ? "activa" : ""}`} x1={p.x} y1={p.y} x2={destinoX(t)} y2="2.4" stroke={COLOR_TIRO_CSS(k)} strokeWidth={k === "gol" ? 0.8 : 0.45} strokeOpacity={activo ? 0.95 : 0.45} strokeDasharray={k === "fuera" ? "1.4 1.2" : k === "bloqueado" ? "0.7 1" : "none"} strokeLinecap="round" />
                  {activo ? <circle cx={p.x} cy={p.y} r={radio + 2.2} fill="none" stroke="#FFFFFF" strokeWidth="0.7" /> : null}
                  <circle cx={p.x} cy={p.y} r={radio} fill={COLOR_TIRO_CSS(k)} fillOpacity={0.95} stroke="#DDE7DE" strokeWidth="0.4" />
                  <text x={p.x} y={p.y + 0.9} textAnchor="middle" fontSize="2.4" fontWeight="800" fill="#DDE7DE">{t.min}</text>
                </g>
              );
            })}
          </g>
        )}
      </svg>

      <div className="fj-resultado">
        {[["gol", "Gol"], ["puerta", "A puerta"], ["fuera", "Fuera"], ["bloqueado", "Bloqueado"], ["atajado", "Atajado"], ["palo", "Palo"]].filter(([k]) => (cuenta[k] || 0) > 0).map(([k, etiqueta]) => (
          <span key={k} className={`fj-chip fj-chip--${k}`}><span className="fj-chip-dot" /> {etiqueta} <b>{cuenta[k]}</b></span>
        ))}
      </div>

      {/* El detalle del tiro seleccionado se muestra UNA sola vez, debajo de
          los chips de minutos (seccion fj-tiro-grid) para no duplicar xG/etc. */}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Vista de detalle del tiro (diseno de tiros.html adaptado al tema).
 *
 * Coordenadas de entrada (FotMob, sin cambios):
 *   x, y         origen del tiro en la cancha (0..100; x=100 es la porteria rival)
 *   x_porteria   onGoalShot.x: 0 = poste izquierdo, 1 = centro, 2 = poste derecho
 *   y_porteria   onGoalShot.y: 0 = suelo (el larguero cae en ~0.645)
 *
 * SVG: viewBox 250x255. Cancha de 250x188 desde y=61 (arco arriba) y
 * arco de frente entre y=6 (larguero) e y=54 (suelo), postes en x=71 y x=179.
 * ------------------------------------------------------------------ */

const ARCO_SVG = { x0: 71, x1: 179, posteY: 54, largueroY: 6, yLarguero: 0.645, yLinea: 63 };

function numero(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Convierte las coordenadas de origen del tiro (x, y de FotMob, 0..100) a las
 * del SVG (viewBox 250x255): cancha de 250 de ancho por 188 de alto desde
 * y=61, con el arco arriba. Devuelve null si falta x o y.
 */
export function convertirTiroASvg(tiro) {
  const x = numero(tiro?.x);
  const y = numero(tiro?.y);
  if (x === null || y === null) return null;
  const ancho = Math.max(0, Math.min(100, y));
  const largo = Math.max(0, Math.min(100, x));
  return {
    x: (ancho / 100) * 250,
    y: 61 + ((100 - largo) / 100) * 188,
  };
}

/** Punto en el arco de frente (gx, gy de tiros.html). null si faltan datos. */
function puntoArco(tiro) {
  const px = numero(tiro?.x_porteria);
  const py = numero(tiro?.y_porteria);
  if (px === null || py === null) return null;
  const x = ARCO_SVG.x0 + (px / 2) * (ARCO_SVG.x1 - ARCO_SVG.x0);
  const y = ARCO_SVG.posteY - (py / ARCO_SVG.yLarguero) * (ARCO_SVG.posteY - ARCO_SVG.largueroY);
  return { x: Math.max(4, Math.min(246, x)), y: Math.max(2, Math.min(58, y)) };
}

/** Donde termina la trayectoria sobre la linea de gol (fx, fy de tiros.html). */
function finTrayectoria(tiro) {
  const px = numero(tiro?.x_porteria);
  if (px === null) return null;
  // 1 unidad de onGoalShot.x = 3.66 m; la cancha mide 68 m de ancho (250 px).
  const x = 125 + (px - 1) * 3.66 * (250 / 68);
  return { x: Math.max(0, Math.min(250, x)), y: ARCO_SVG.yLinea };
}

/** Simbolos del diseno: Gol = pelota; Atajado = circulo con punto; Fuera/Poste = circulo solo. */
function SimboloTiro({ x, y, clave, activo }) {
  const conPunto = clave === "atajado" || clave === "puerta";
  return (
    <g className={`fj-det-marca${activo ? " activa" : ""}`} transform={`translate(${x} ${y})`}>
      <circle r="10" />
      {clave === "gol" ? (
        <path
          className="fj-det-balon"
          d="M0 -3.5l3.4 2.4-1.3 4h-4.2l-1.3-4Z M-3 -8h6l-3 2.5Z M8 -3l0 6-2.8-3.5Z M5 7l-5 1.5 1.5-3.5Z M-5 7l5 1.5-1.5-3.5Z M-8 -3l0 6 2.8-3.5Z"
        />
      ) : conPunto ? (
        <circle className="fj-det-punto" r="2.8" />
      ) : null}
    </g>
  );
}

function DetalleTiros({ disparos, seleccionado, onSeleccionar, rival }) {
  const tiros = disparos || [];
  const indice = Math.max(0, Math.min(seleccionado ?? 0, tiros.length - 1));
  const tiro = tiros[indice];
  const clave = tiro ? claseTiroCss(tiro) : "";
  const claveAnim = `${indice}|${tiro?.min ?? ""}|${tiro?.resultado ?? ""}|${tiro?.x ?? ""}|${tiro?.y ?? ""}`;

  const lineaRef = useRef(null);
  const [animado, setAnimado] = useState(null);

  const origen = tiro ? convertirTiroASvg(tiro) : null;
  const arco = tiro ? puntoArco(tiro) : null;
  const bloqueado = clave === "bloqueado";
  const fin = tiro && !bloqueado ? finTrayectoria(tiro) : null;
  const ox = origen?.x;
  const oy = origen?.y;
  const fx = fin?.x;
  const fy = fin?.y;

  useEffect(() => {
    const linea = lineaRef.current;
    if (!linea || ox === undefined || fx === undefined) {
      setAnimado(claveAnim);
      return undefined;
    }
    const reducido =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducido) {
      linea.setAttribute("x2", fx);
      linea.setAttribute("y2", fy);
      setAnimado(claveAnim);
      return undefined;
    }
    linea.setAttribute("x2", ox);
    linea.setAttribute("y2", oy);
    let raf = 0;
    const inicio = performance.now();
    const paso = (ahora) => {
      const p = Math.min(Math.max((ahora - inicio) / 600, 0), 1);
      linea.setAttribute("x2", ox + (fx - ox) * p);
      linea.setAttribute("y2", oy + (fy - oy) * p);
      if (p < 1) raf = requestAnimationFrame(paso);
      else setAnimado(claveAnim);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [claveAnim, ox, oy, fx, fy]);

  if (!tiro) return null;

  const campos = [
    ["Resultado", "resultado"],
    ["Situacion", "situacion"],
    ["Tipo de tiro", "tipo"],
  ];
  const faltan = campos.filter(([, k]) => !tiro[k]).map(([etiqueta]) => etiqueta.toLowerCase());
  const avisos = [];
  if (faltan.length) avisos.push(`Faltan datos de ${faltan.join(", ")}: se oculta esa parte.`);
  if (!origen) avisos.push("Falta la posicion de origen del tiro: no se puede dibujar en la cancha.");
  if (bloqueado) {
    avisos.push("El tiro esta bloqueado y falta el punto de bloqueo: se ocultan la trayectoria y la barrita.");
  } else if (!arco) {
    avisos.push(`Falta la posicion en el arco: se oculta la marca en el arco${fin ? "" : " y la trayectoria"}.`);
  }

  const goles = tiros.filter((t) => claseTiroCss(t) === "gol").length;
  const terminado = animado === claveAnim;

  return (
    <div className="fj-det">
      {tiros.length > 1 ? (
        <div className="fj-det-nav" role="group" aria-label="Tiros del jugador">
          {tiros.map((t, i) => (
            <button
              key={`${t.min}-${i}`}
              type="button"
              className={i === indice ? "activo" : ""}
              aria-pressed={i === indice}
              onClick={() => onSeleccionar(i)}
              title={`Tiro del minuto ${t.min}${rival ? ` ante ${rival}` : ""}`}
            >
              {rival ? `${rival} · ` : ""}
              {t.min}&apos;
            </button>
          ))}
        </div>
      ) : null}

      <section className="fj-det-cuerpo">
        <svg
          viewBox="0 0 250 255"
          className="fj-det-svg"
          role="img"
          aria-label={`Arco de frente y cancha: tiro del minuto ${tiro.min}`}
        >
          <path className="fj-det-arco" d="M71 54V6H179V54" />
          <path className="fj-det-borde" d="M0 45H250" />
          <rect className="fj-det-cancha" x="0" y="61" width="250" height="188" />
          <g className="fj-det-lineas">
            <rect x="0" y="61" width="250" height="188" />
            <rect x="52" y="61" width="146" height="60" />
            <rect x="92" y="61" width="66" height="21" />
            <path d="M100 121Q125 142 150 121M93 249A32 32 0 0 1 157 249M0 72A11 11 0 0 0 11 61M239 61A11 11 0 0 0 250 72" />
          </g>

          {tiros.map((o, i) => {
            if (i === indice) return null;
            const p = convertirTiroASvg(o);
            if (!p) return null;
            return (
              <g key={`o-${i}`} className="fj-det-click" onClick={() => onSeleccionar(i)}>
                <SimboloTiro x={p.x} y={p.y} clave={claseTiroCss(o)} activo={false} />
              </g>
            );
          })}

          {origen ? <SimboloTiro x={origen.x} y={origen.y} clave={clave} activo /> : null}

          {origen && fin ? (
            <line
              ref={lineaRef}
              className="fj-det-trayecto"
              x1={origen.x}
              y1={origen.y}
              x2={origen.x}
              y2={origen.y}
            />
          ) : null}

          {terminado && fin && arco ? <SimboloTiro x={arco.x} y={arco.y} clave={clave} activo /> : null}
        </svg>

        {campos.some(([, k]) => tiro[k]) ? (
          <dl className="fj-det-datos">
            {campos
              .filter(([, k]) => tiro[k])
              .map(([etiqueta, k]) => (
                <div key={k}>
                  <dt>{etiqueta}</dt>
                  <dd>{txt(tiro[k])}</dd>
                </div>
              ))}
          </dl>
        ) : null}
      </section>

      {avisos.map((a) => (
        <p key={a} className="fj-aviso">{a}</p>
      ))}

      <footer className="fj-det-pie">
        <span>Goles</span>
        <b>{goles}</b>
      </footer>
    </div>
  );
}

export default function FichaJugador({ jugador, stats, aporte, rival, onClose, onPrev, onNext }) {
  const [modo, setModo] = useState("remates"); // remates | calor
  const [selTiro, setSelTiro] = useState(null);

  const s = stats || {};
  const disparos = s.disparos || [];
  const grupos = s.grupos || [];

  // Al pasar de jugador con ‹ › el indice guardado puede quedarse fuera de
  // rango: se acota en vez de guardar estado dentro de un efecto.
  const indice = Math.max(0, Math.min(selTiro ?? disparos.length - 1, disparos.length - 1));

  if (!jugador) return null;
  const nota = jugador.nota;

  return (
    <div
      className="fj-fondo"
      role="dialog"
      aria-modal="true"
      aria-label={`Estadisticas de ${jugador.nombre || "jugador"}`}
      onClick={onClose}
    >
      <div className={`fj-panel fj-nota-${tonoNota(nota)}`} onClick={(ev) => ev.stopPropagation()}>
        <button type="button" className="fj-nav fj-prev" onClick={onPrev} aria-label="Jugador anterior">
          ‹
        </button>
        <button type="button" className="fj-nav fj-next" onClick={onNext} aria-label="Jugador siguiente">
          ›
        </button>

        <header className="fj-cab">
          <div className="fj-avatar">
            <span className="fj-inicial">{(jugador.nombre || "?").slice(0, 1)}</span>
            {jugador.foto ? (
              <img
                src={jugador.foto}
                alt=""
                loading="lazy"
                onError={(ev) => {
                  // Foto caida (404 de FotMob): se queda la inicial.
                  ev.currentTarget.style.display = "none";
                }}
              />
            ) : null}
            {nota != null ? <span className="fj-nota" style={{ background: colorNota(nota), color: textoNota(nota) }}>{nota}</span> : null}
          </div>
          <h3 className="fj-nombre">
            {jugador.nombre} <Bandera codigo={jugador.pais_codigo} pais={jugador.pais} />
          </h3>
          <div className="fj-datos">
            <div>
              <b>{grupoPosicion(jugador)}</b>
              <span>Posicion</span>
            </div>
            <div>
              <b>{s.equipo || "—"}</b>
              <span>Equipo</span>
            </div>
            <div>
              <b>{jugador.edad ?? "—"}</b>
              <span>Edad</span>
            </div>
          </div>
        </header>

        <div className="fj-cuerpo">
          <section className="fj-izq">
            <div className="fj-izq-cab">
              <h4>Remates</h4>
              <span>
                {disparos.length} {disparos.length === 1 ? "remate" : "remates"}
              </span>
            </div>

            {disparos.length > 1 ? (
              <div className="fj-modo" role="group" aria-label="Vista del mapa">
                <button
                  type="button"
                  className={modo === "remates" ? "activo" : ""}
                  onClick={() => setModo("remates")}
                >
                  Remates
                </button>
                <button
                  type="button"
                  className={modo === "calor" ? "activo" : ""}
                  onClick={() => setModo("calor")}
                >
                  Calor
                </button>
              </div>
            ) : null}

            <MapaRemates
              disparos={disparos}
              modo={modo}
              seleccionado={indice}
              onSeleccionar={setSelTiro}
            />

            {modo === "calor" ? (
              <p className="fj-aviso">
                Calor calculado con los {disparos.length} remates reales de este partido: la fuente no
                publica las posiciones de actividad del jugador.
              </p>
            ) : (
              <DetalleTiros
                disparos={disparos}
                seleccionado={indice}
                onSeleccionar={setSelTiro}
                rival={rival}
              />
            )}
            <div className="fj-aportes">
              {aporte?.goles ? (
                <span className="gol">
                  ⚽ {aporte.goles} {aporte.goles === 1 ? "gol" : "goles"}
                </span>
              ) : null}
              {aporte?.asistencias ? (
                <span className="asist">
                  A {aporte.asistencias}{" "}
                  {aporte.asistencias === 1 ? "asistencia" : "asistencias"}
                </span>
              ) : null}
            </div>
          </section>

          <section className="fj-der">
            {grupos.length === 0 ? (
              <p className="fj-vacio">
                No hay estadísticas individuales de este partido.
              </p>
            ) : (
              grupos.map((g) => (
                <div key={g.grupo} className="fj-grupo">
                  <h4>{grupoES(g.grupo)}</h4>
                  <ul>
                    {(g.filas || []).map((f, i) => (
                      <li key={`${g.grupo}-${i}`}>
                        <span>{statES(f.etiqueta)}</span>
                        <b>
                          {f.valor}
                          {f.total != null ? ` / ${f.total}` : ""}
                        </b>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </section>
        </div>

        <footer className="fj-pie">
          <span className="fj-fuente">Ficha del jugador</span>
          <button type="button" className="fj-cerrar" onClick={onClose}>
            Cerrar
          </button>
        </footer>
      </div>
    </div>
  );
}
