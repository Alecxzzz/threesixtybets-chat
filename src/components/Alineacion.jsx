import { useEffect, useMemo, useState } from "react";
import { getStoredSession, fetchAlineacion, fetchAlineacionPublica } from "../services/api";
import TrackerPartido from "./TrackerPartido";
import FichaJugador from "./FichaJugador";

/**
 * Alineación del partido con FOTOS de todos los jugadores.
 *
 * Datos: /stats/alineacion (FotMob)
 *   - tipo "oficial": once real con nota, suplentes y bajas.
 *   - tipo "probable": once más repetido en los últimos partidos (con % de
 *     titularidad), para cuando aún no se publicó la oficial.
 * Cada jugador trae: id, nombre, dorsal, pos_id, x, y (0..1), nota, foto.
 *
 * Coordenadas: FotMob da x=0 en la portería propia y x=1 en la contraria, así
 * que el local se pinta en la mitad izquierda y el visitante en la derecha.
 */

const COLOR_LOCAL = "#6F8F7A";
const COLOR_VISITA = "#B85C42";

/** Color de la nota con la escala viva de SofaScore (3.00 a 10). */
function colorNota(nota) {
  if (nota == null) return "#6B7280";
  const n = Number(nota);
  if (Number.isNaN(n) || n < 6) return "#E11D25";   // rojo
  if (n < 6.5) return "#FF7A00";                    // naranja
  if (n < 7) return "#F5C400";                      // amarillo
  if (n < 8) return "#00C853";                      // verde
  if (n < 9) return "#00B4D8";                      // celeste
  return "#3557F5";                                 // azul
}

/** Color del numero segun el fondo para que siempre se lea. */
function textoNota(nota) {
  if (nota == null) return "#FFFFFF";
  const n = Number(nota);
  if (Number.isNaN(n) || n < 6) return "#FFFFFF";
  if (n < 9) return "#14161A";
  return "#FFFFFF";
}

/**
 * Agrupa a los jugadores en LÍNEAS (portero, defensa, medio, ataque) según su
 * x. Así se pueden repartir a la misma distancia y los nombres no se pisan.
 */
function lineas(jugadores) {
  const orden = [...(jugadores || [])].sort((a, b) => Number(a.x || 0) - Number(b.x || 0));
  const grupos = [];
  for (const j of orden) {
    const x = Number(j.x || 0);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && Math.abs(x - ultimo.x) < 0.08) {
      ultimo.jugadores.push(j);
    } else {
      grupos.push({ x, jugadores: [j] });
    }
  }
  return grupos.map((g) => g.jugadores);
}

/**
 * Reparte a los jugadores de una misma línea a lo ancho del campo. FotMob a
 * veces da la misma y a dos jugadores (o el once probable los mezcla de varios
 * partidos): así se separan y no se pisan.
 */
function reparte(fila) {
  const minimo = Math.min(14, 54 / Math.max(1, fila.length - 1));
  const enFila = fila
    .map((jugador) => ({ jugador, x: 7 + Number(jugador.y || 0) * 54 }))
    .sort((a, b) => a.x - b.x);

  for (let i = 1; i < enFila.length; i += 1) {
    if (enFila[i].x - enFila[i - 1].x < minimo) enFila[i].x = enFila[i - 1].x + minimo;
  }

  const sobra = enFila.length ? Math.max(0, enFila[enFila.length - 1].x - 61) : 0;
  return enFila.map(({ jugador, x }) => ({
    jugador,
    x: Math.max(7, Math.min(61, x - sobra)),
  }));
}

/**
 * Nombre corto para el campo: solo el apellido (como FotMob), así no se pisan
 * los textos aunque haya cinco jugadores en la misma línea.
 */
function nombreCorto(nombre) {
  const partes = String(nombre || "").trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "?";
  const apellido = partes.length > 1 ? partes[partes.length - 1] : partes[0];
  return apellido.length > 11 ? `${apellido.slice(0, 10)}…` : apellido;
}

/** Balon blanco y negro de gol (estilo SofaScore). */
function IconoGol() {
  return (
    <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
      <circle cx="12" cy="12" r="9.4" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path fill="currentColor" d="M12 7.2l4.1 3-1.6 4.9H9.5L7.9 10.2z" />
      <path d="M12 7.2V2.8M16.1 10.2l3.9-1.3M14.5 15.1l2.5 3.3M9.5 15.1l-2.5 3.3M7.9 10.2L4 8.9" stroke="currentColor" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

/** Bota de futbol de asistencia (perfil clasico, con cordones y tapones). */
function IconoAsistencia() {
  return (
    <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
      <path
        fill="currentColor"
        d="M6.4 3.2h2.4c.9 0 1.6.7 1.6 1.6v3.4c0 .7.3 1.4.9 1.8l4.5 3.3 5.2.8c1.4.2 2.5 1.4 2.5 2.8v.5c0 .7-.5 1.3-1.1 1.5l-2.2.7c-1.2.4-2.5.4-3.7 0l-7.7-2.5c-.6-.2-1.1-.5-1.5-1L5 13.9c-.5-.6-.8-1.4-.8-2.2V4.9c0-.9.8-1.7 1.7-1.7z"
      />
      <path fill="none" stroke="#FFFFFF" strokeWidth="0.9" strokeLinecap="round" d="M7.4 6.1l2.2 1.1M7.1 8.3l2.3 1.1M7.2 10.5l2.3 1.1" />
      <path fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" d="M4.4 19.1h15.8" />
      <circle cx="6.6" cy="21.1" r="1.1" fill="currentColor" />
      <circle cx="10.7" cy="21.1" r="1.1" fill="currentColor" />
      <circle cx="14.8" cy="21.1" r="1.1" fill="currentColor" />
      <circle cx="18.6" cy="21.1" r="1.1" fill="currentColor" />
    </svg>
  );
}

/** Flechas de cambio (verde entra, roja sale), estilo SofaScore. */
function IconoCambio() {
  return (
    <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
      <path fill="#16A34A" d="M6.6 20V10.6H4.2L8 3.8l3.8 6.8H9.4V20z" />
      <path fill="#E11D25" d="M15.2 4v9.4h-2.4L16.6 20.2l3.8-6.8h-2.4V4z" />
    </svg>
  );
}

function Marca({ jugador, x, y, tono, tipo, detalle, goles = 0, asistencias = 0, amarillas = 0, rojas = 0, cambio = null, mvp = false, onAbrir }) {
  const nombre = String(jugador?.nombre || "").trim();
  const corto = nombreCorto(nombre);
  // La etiqueta es la NOTA real (en el once probable, el promedio de sus
  // ultimos partidos). Ya no se muestra el % de titularidad.
  const etiqueta = jugador?.nota != null ? Number(jugador.nota).toFixed(1) : null;
  const fondo = colorNota(jugador?.nota);
  const tinta = textoNota(jugador?.nota);
  // El visitante lleva el nombre encima de la foto: así los dos equipos no se
  // pisan en el medio campo. El local lo lleva debajo, como en la referencia.
  const arriba = tono === "visita";
  // Hueco de cada marca en la columna derecha (gol, asistencia, cambio).
  const nEvt = (goles > 0 ? 1 : 0) + (asistencias > 0 ? 1 : 0);
  const slotCambio = nEvt + 1; // 1..3
  const textoCambio = cambio
    ? `${cambio.entra ? "Entró" : "Salió"} ${minutoTexto(cambio.minuto)}${cambio.por ? ` por ${cambio.por}` : ""}`.trim()
    : "";

  // Dato extra bajo el nombre segun el chip elegido
  let extra = "";
  if (detalle === "valor" && jugador?.valor) extra = `${Math.round(jugador.valor / 1e6)} M€`;
  else if (detalle === "edad" && jugador?.edad) extra = `${jugador.edad} años`;
  else if (detalle === "pais" && jugador?.pais) extra = jugador.pais;

  // x viene en viewBox 0..68 e y en 0..105: se pasa a % de la cancha HTML.
  // SIN animación: el jugador no se mueve al entrar ni al tocarlo.
  const nombreLinea = (
    <>
      {jugador?.dorsal ? <em>{jugador.dorsal}</em> : null} {corto}
      {extra ? <small>{extra}</small> : null}
    </>
  );
  return (
    <button
      type="button"
      className={`alz-jug2${arriba ? " alz-jug2--arriba" : ""}`}
      style={{
        left: `${(x / 68) * 100}%`,
        top: `${(y / 105) * 100}%`,
        "--tono": tono === "local" ? COLOR_LOCAL : COLOR_VISITA,
      }}
      aria-label={`${nombre}${jugador?.dorsal ? `, dorsal ${jugador.dorsal}` : ""}. Ver sus estadísticas del partido`}
      title={`${nombre}${jugador?.dorsal ? ` · #${jugador.dorsal}` : ""}${jugador?.nota ? ` · nota ${jugador.nota}` : ""}${goles ? ` · ${goles} gol(es)` : ""}${asistencias ? ` · ${asistencias} asistencia(s)` : ""}${textoCambio ? ` · ${textoCambio}` : ""}`}
      onClick={() => onAbrir?.(jugador)}
    >
      {/* Nombre solo en un lado: visita arriba (no pisa al local en el medio),
          local abajo. Nunca los dos a la vez. */}
      {arriba ? <span className="alz-jug2-nombre alz-jug2-nombre--top">{nombreLinea}</span> : null}
      <span className="alz-jug2-foto">
        {jugador?.foto ? (
          <img
            src={jugador.foto}
            alt=""
            loading="lazy"
            onError={(ev) => { ev.currentTarget.style.display = "none"; }}
          />
        ) : null}
        <span className="alz-jug2-inicial">{(nombre || "?").slice(0, 2).toUpperCase()}</span>
        {mvp ? (
          <span className={`alz-jug2-mvp${arriba ? " alz-jug2-mvp--abajo" : ""}`} title="MVP del partido" aria-label="MVP del partido">MVP</span>
        ) : null}
        {amarillas > 0 || rojas > 0 ? (
          <span
            className="alz-jug2-tarjeta"
            style={undefined}
            title={rojas > 0 ? "Tarjeta roja" : amarillas > 1 ? `${amarillas} tarjetas amarillas` : "Tarjeta amarilla"}
            aria-label={rojas > 0 ? "Tarjeta roja" : `${amarillas} tarjeta(s) amarilla(s)`}
          >
            <i className={rojas > 0 ? "roja" : "amarilla"} />
          </span>
        ) : null}
        {goles > 0 ? (
          <span
            className={`alz-jug2-evt alz-jug2-evt--gol${goles > 1 ? "" : " alz-jug2-evt--simple"}`}
            title={`${goles} ${goles === 1 ? "gol" : "goles"}`}
            aria-label={`${goles} ${goles === 1 ? "gol" : "goles"}`}
          >
            <IconoGol />
            {goles > 1 ? <b>{goles}</b> : null}
          </span>
        ) : null}
        {asistencias > 0 ? (
          <span
            className={`alz-jug2-evt alz-jug2-evt--asist${goles > 0 ? " alz-jug2-evt--s2" : ""}${asistencias > 1 ? "" : " alz-jug2-evt--simple"}`}
            title={`${asistencias} ${asistencias === 1 ? "asistencia" : "asistencias"}`}
            aria-label={`${asistencias} ${asistencias === 1 ? "asistencia" : "asistencias"}`}
          >
            <IconoAsistencia />
            {asistencias > 1 ? <b>{asistencias}</b> : null}
          </span>
        ) : null}
        {cambio ? (
          <span
            className={`alz-jug2-evt alz-jug2-evt--cambio alz-jug2-evt--s${slotCambio} alz-jug2-evt--simple`}
            title={textoCambio}
            aria-label={textoCambio}
          >
            <IconoCambio />
          </span>
        ) : null}
      </span>
      {!arriba ? <span className="alz-jug2-nombre alz-jug2-nombre--bot">{nombreLinea}</span> : null}
      {etiqueta !== undefined && etiqueta !== null && etiqueta !== "" ? (
        <span className="alz-jug2-nota" style={{ background: fondo, color: tinta }}>{etiqueta}</span>
      ) : null}
    </button>
  );
}

function FilaJugador({ jugador, tipo, color, goles = 0, asistencias = 0, cambio = null, mvp = false, onAbrir }) {
  const etiqueta = jugador?.nota != null ? Number(jugador.nota).toFixed(1) : null;
  return (
    <li
      className={`alz-fila${onAbrir ? " alz-fila-click" : ""}`}
      role={onAbrir ? "button" : undefined}
      tabIndex={onAbrir ? 0 : undefined}
      onClick={() => onAbrir?.(jugador)}
      onKeyDown={(ev) => {
        if (onAbrir && (ev.key === "Enter" || ev.key === " ")) {
          ev.preventDefault();
          onAbrir(jugador);
        }
      }}
    >
      <span className="alz-fila-foto">
        {jugador?.foto ? (
          <img src={jugador.foto} alt="" loading="lazy" />
        ) : (
          <span className="alz-fila-inicial">{(jugador?.nombre || "?").slice(0, 1)}</span>
        )}
      </span>
      <span className="alz-fila-dorsal" style={{ borderColor: color }}>
        {jugador?.dorsal || "-"}
      </span>
      <span className="alz-fila-nombre">{jugador?.nombre}</span>
      {mvp ? <span className="alz-fila-mvp">MVP</span> : null}
      {goles > 0 ? <span className="alz-fila-aporte gol">⚽{goles > 1 ? ` ${goles}` : ""}</span> : null}
      {asistencias > 0 ? <span className="alz-fila-aporte asist">A{asistencias > 1 ? ` ${asistencias}` : ""}</span> : null}
      {cambio ? (
        <span
          className="alz-fila-aporte cambio"
          title={`${cambio.entra ? "Entró" : "Salió"} ${minutoTexto(cambio.minuto)}${cambio.por ? ` por ${cambio.por}` : ""}`.trim()}
        >
          <IconoCambio />
        </span>
      ) : null}
      {etiqueta != null && etiqueta !== "" ? (
        <span
          className="alz-fila-nota"
          style={{ background: colorNota(jugador?.nota), color: textoNota(jugador?.nota) }}
        >
          {etiqueta}
        </span>
      ) : null}
    </li>
  );
}

function CabeceraEquipo({ equipo, color }) {
  return (
    <div className="alz-cab">
      <span className="alz-cab-punto" style={{ background: color }} />
      <div className="alz-cab-texto">
        <span className="alz-cab-nombre">{equipo?.equipo}</span>
        <span className="alz-cab-meta">
          {equipo?.formacion || "-"}
          {equipo?.entrenador ? ` · ${equipo.entrenador}` : ""}
          {equipo?.nota != null ? ` · nota ${equipo.nota}` : ""}
        </span>
      </div>
    </div>
  );
}

/** "46" / "45+2" -> "46'" */
function minutoTexto(min) {
  const t = String(min ?? "").replace("'", "").trim();
  return t ? `${t}'` : "";
}

/** Fila del banquillo: foto, dorsal, nombre, nota y si entró (y por quién). */
function FilaBanca({ jugador, color, cambio, onAbrir }) {
  const etiqueta = jugador?.nota != null ? Number(jugador.nota).toFixed(1) : null;
  let sub = jugador?.rol || "";
  if (cambio) {
    const min = minutoTexto(cambio.minuto);
    sub = cambio.entra
      ? `Entró ${min}${cambio.por ? ` por ${cambio.por}` : ""}`
      : `Salió ${min}${cambio.por ? ` por ${cambio.por}` : ""}`;
  }
  return (
    <li
      className="alz-fila alz-fila-click"
      role="button"
      tabIndex={0}
      onClick={() => onAbrir?.(jugador)}
      onKeyDown={(ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          onAbrir?.(jugador);
        }
      }}
    >
      <span className="alz-fila-foto">
        <span className="alz-fila-inicial">{(jugador?.nombre || "?").slice(0, 1)}</span>
        {jugador?.foto ? (
          <img
            className="alz-fila-foto-img"
            src={jugador.foto}
            alt=""
            loading="lazy"
            onError={(ev) => {
              // Foto rota (FotMob devuelve 404 en algunos jugadores):
              // se quita y queda la inicial de debajo.
              ev.currentTarget.remove();
            }}
          />
        ) : null}
      </span>
      <span className="alz-fila-dorsal" style={{ borderColor: color }}>
        {jugador?.dorsal || "-"}
      </span>
      <span className="alz-fila-texto">
        <b>{jugador?.nombre}</b>
        {sub ? <small>{sub}</small> : null}
      </span>
      {etiqueta != null && etiqueta !== "" ? (
        <span className="alz-fila-nota" style={{ background: colorNota(jugador?.nota), color: textoNota(jugador?.nota) }}>
          {etiqueta}
        </span>
      ) : null}
    </li>
  );
}

/** "2026-11-14T20:45:00Z" -> "14 nov 2026" */
function fechaCorta(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return "";
  return d.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Baja: sancion (tarjeta) o lesion, con la fecha de vuelta si la hay. */
function FilaBaja({ jugador }) {
  const sancion = /suspen/i.test(jugador?.tipo || "");
  const cuando = fechaCorta(jugador?.regreso_fecha) || jugador?.regreso || "";
  return (
    <li className="alz-fila alz-fila-baja">
      <span className="alz-fila-foto">
        <span className="alz-fila-inicial">{(jugador?.nombre || "?").slice(0, 1)}</span>
        {jugador?.foto ? (
          <img
            className="alz-fila-foto-img"
            src={jugador.foto}
            alt=""
            loading="lazy"
            onError={(ev) => {
              ev.currentTarget.remove();
            }}
          />
        ) : null}
      </span>
      <span
        className={`alz-baja-icono ${sancion ? "sancion" : "lesion"}`}
        aria-hidden="true"
      >
        {sancion ? "▮" : "+"}
      </span>
      <span className="alz-fila-texto">
        <b>{jugador?.nombre}</b>
        <small>
          {sancion ? "Sancionado" : "Lesión"}
          {cuando ? ` · ${cuando}` : ""}
        </small>
      </span>
    </li>
  );
}

export default function Alineacion({ sport = "soccer", eventId, league = null, publico = false }) {
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [vista, setVista] = useState("campo");
  const [chip, setChip] = useState("nota");
  const [sel, setSel] = useState(null);

  // Goles, asistencias y tarjetas por jugador a partir de los eventos del partido.
  // Un gol en propia puerta NO cuenta como gol del jugador.
  const aportes = useMemo(() => {
    const mapa = {};
    const ficha = (id) => {
      mapa[id] = mapa[id] || { goles: 0, asistencias: 0, amarillas: 0, rojas: 0 };
      return mapa[id];
    };
    for (const e of datos?.eventos || []) {
      if (e.tipo === "Card") {
        const quien = String(e.jugador_id || "");
        const carta = String(e.tarjeta || "").toLowerCase();
        if (quien && carta.includes("yellow")) ficha(quien).amarillas += 1;
        else if (quien && carta.includes("red")) ficha(quien).rojas += 1;
        continue;
      }
      if (e.tipo !== "Goal") continue;
      const autor = String(e.jugador_id || "");
      if (autor && !e.propio) {
        ficha(autor).goles += 1;
      }
      const asistente = String(e.asistente_id || "");
      if (asistente) {
        ficha(asistente).asistencias += 1;
      }
    }
    return mapa;
  }, [datos]);

  // Cambios del partido: quién entró, en qué minuto y por quién.
  const cambios = useMemo(() => {
    const mapa = {};
    for (const e of datos?.eventos || []) {
      if (e.tipo !== "Substitution") continue;
      if (e.entra_id) mapa[String(e.entra_id)] = { entra: true, minuto: e.minuto, por: e.sale || "" };
      if (e.sale_id) mapa[String(e.sale_id)] = { entra: false, minuto: e.minuto, por: e.entra || "" };
    }
    return mapa;
  }, [datos]);

  const statsJugador = datos?.stats_jugador || {};
  const aporteDe = (jugador) => aportes[String(jugador?.id)] || { goles: 0, asistencias: 0, amarillas: 0, rojas: 0 };
  const cambioDe = (jugador) => cambios[String(jugador?.id)] || null;
  const abrirJugador = (jugador) => setSel(jugador || null);

  // Rival del jugador seleccionado (para los botones de sus tiros).
  const rivalDe = (jugador) => {
    if (!jugador) return "";
    const id = String(jugador.id);
    const ids = (equipo) =>
      [...(equipo?.titulares || []), ...(equipo?.suplentes || [])].map((j) => String(j.id));
    if (ids(local).includes(id)) return visita?.equipo || "";
    if (ids(visita).includes(id)) return local?.equipo || "";
    return "";
  };

  // MVP: el titular con la nota mas alta de los dos equipos.
  const mvpId = useMemo(() => {
    let mejorId = null;
    let mejorNota = -Infinity;
    for (const j of [...(datos?.local?.titulares || []), ...(datos?.visita?.titulares || [])]) {
      if (j?.nota == null) continue;
      const n = Number(j.nota);
      if (Number.isNaN(n)) continue;
      if (n > mejorNota) {
        mejorNota = n;
        mejorId = String(j.id);
      }
    }
    return mejorId;
  }, [datos]);

  // Recorrido con las flechas ‹ › de la ficha (titulares, en orden de campo).
  const ordenJugadores = useMemo(
    () => [...(datos?.local?.titulares || []), ...(datos?.visita?.titulares || [])],
    [datos]
  );

  const moverJugador = (paso) => {
    if (!sel || !ordenJugadores.length) return;
    const i = ordenJugadores.findIndex((j) => j.id === sel.id);
    const n = (i + paso + ordenJugadores.length) % ordenJugadores.length;
    setSel(ordenJugadores[n]);
  };

  // Escape cierra la ficha del jugador.
  useEffect(() => {
    if (!sel) return undefined;
    const alPulsar = (ev) => {
      if (ev.key === "Escape") setSel(null);
    };
    window.addEventListener("keydown", alPulsar);
    return () => window.removeEventListener("keydown", alPulsar);
  }, [sel]);

  useEffect(() => {
    let cancelado = false;

    async function cargar() {
      const sesion = getStoredSession();
      if ((!sesion && !publico) || !eventId || sport !== "soccer") {
        if (!cancelado) setCargando(false);
        return;
      }
      try {
        const r = publico
          ? await fetchAlineacionPublica()
          : await fetchAlineacion(sesion, sport, eventId, league);
        if (!cancelado) setDatos(r);
      } catch {
        if (!cancelado) setDatos({ ok: false, detalle: "No se pudo cargar la alineación." });
      } finally {
        if (!cancelado) setCargando(false);
      }
    }

    cargar();
    return () => {
      cancelado = true;
    };
  }, [sport, eventId, league, publico]);

  if (sport !== "soccer") return null;

  if (cargando) {
    return (
      <div className="alz-cargando">
        <span className="alz-spinner" aria-hidden="true" />
        Cargando alineación…
      </div>
    );
  }

  if (!datos?.ok) {
    return <p className="alz-vacio">{datos?.detalle || "Sin alineación disponible para este partido."}</p>;
  }

  const { local, visita, tipo } = datos;
  const probable = tipo === "probable" || tipo === "probable_parcial";
  const sinTitulares = !(local?.titulares?.length || visita?.titulares?.length);
  if (sinTitulares || tipo === "sin_alineacion") {
    return (
      <p className="alz-vacio">
        {datos.aviso || "Todavía no hay alineación disponible para este partido. Se mostrará cuando se publique."}
      </p>
    );
  }
  // La pestaña Tracker solo se pinta si el backend confirma que este partido
  // publica el widget de Opta: antes aparecia siempre y moria en un mensaje.
  const puedeTracker = Boolean(datos.tracker);

  // Campo VERTICAL (como la app de FotMob): el portero local queda abajo y el
  // visitante arriba. x = de portería a portería, y = a lo ancho del campo.
  const filasLocal = lineas(local?.titulares);
  const filasVisita = lineas(visita?.titulares);
  // Cada equipo se reparte en su propia mitad, con aire en el medio para que
  // los dos ataques no se encimen (comodidad entre jugadores).
  // Visitante arriba (5.5..45.5), local abajo (56..95): cada equipo usa su
  // mitad con aire entre filas (sin pisarse nombres ni notas) y hueco en el
  // medio campo para que los ataques de los dos equipos no se encimen.
  const pasoLocal = filasLocal.length > 1
    ? Math.min(12, (95 - 56) / (filasLocal.length - 1))
    : 0;
  const pasoVisita = filasVisita.length > 1
    ? Math.min(12, (45.5 - 5.5) / (filasVisita.length - 1))
    : 0;
  const yLinea = (i, esLocal) =>
    esLocal ? 95 - i * pasoLocal : 5.5 + i * pasoVisita;


  return (
    <div>
      <div className="alz-barra">
        <span className={`alz-etiqueta${probable ? " es-probable" : ""}`}>
          {probable ? "Once probable" : "Alineación oficial"}
          {probable && local?.partidos ? ` · últimos ${local.partidos} partidos` : ""}
        </span>
        <div className="alz-toggle" role="group" aria-label="Vista de la alineación">
          <button
            type="button"
            className={vista === "campo" ? "alz-tab activo" : "alz-tab"}
            onClick={() => setVista("campo")}
          >
            Campo
          </button>
          <button
            type="button"
            className={vista === "lista" ? "alz-tab activo" : "alz-tab"}
            onClick={() => setVista("lista")}
          >
            Lista
          </button>
          {puedeTracker ? (
            <button
              type="button"
              className={vista === "tracker" ? "alz-tab activo" : "alz-tab"}
              onClick={() => setVista("tracker")}
            >
              Tracker
            </button>
          ) : null}
        </div>
      </div>

      {datos.aviso ? <p className="alz-aviso">{datos.aviso}</p> : null}

      <div className="alz-chips">
        {[
          { key: "nota", label: "Nota" },
          { key: "valor", label: "Valor" },
          { key: "edad", label: "Edad" },
          { key: "pais", label: "País" },
        ].map((c) => (
          <button
            key={c.key}
            type="button"
            className={chip === c.key ? "alz-chip activo" : "alz-chip"}
            onClick={() => setChip(c.key)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="alz-cabs">
        <CabeceraEquipo equipo={local} color={COLOR_LOCAL} />
        <CabeceraEquipo equipo={visita} color={COLOR_VISITA} />
      </div>

      {vista === "tracker" && puedeTracker ? (
        <TrackerPartido
          key={eventId}
          eventId={eventId}
          league={league}
          dataTab="alineacion"
          publico={publico}
        />
      ) : vista === "campo" ? (
        <div className="alz-campo2" aria-label="Alineación del partido">
          {/* Lineas de la cancha (decoracion): el cesped y las marcas van en CSS */}
          <div className="alz-lineas" aria-hidden="true">
            <span className="alz-lin alz-lin--borde" />
            <span className="alz-lin alz-lin--medio" />
            <span className="alz-lin alz-lin--circulo" />
            <span className="alz-lin alz-lin--area alz-lin--area-top" />
            <span className="alz-lin alz-lin--area alz-lin--area-bot" />
            <span className="alz-lin alz-lin--chica alz-lin--chica-top" />
            <span className="alz-lin alz-lin--chica alz-lin--chica-bot" />
          </div>

          {filasLocal.map((fila, i) =>
            reparte(fila).map(({ jugador, x }, k) => (
              <Marca
                key={`l-${jugador.id || `${i}-${k}`}`}
                jugador={jugador}
                x={x}
                y={yLinea(i, true)}
                tono="local"
                tipo={tipo}
                detalle={chip}
                goles={aporteDe(jugador).goles}
                asistencias={aporteDe(jugador).asistencias}
                amarillas={aporteDe(jugador).amarillas}
                rojas={aporteDe(jugador).rojas}
                cambio={cambioDe(jugador)}
                mvp={mvpId != null && String(jugador.id) === mvpId}
                onAbrir={abrirJugador}
              />
            ))
          )}
          {filasVisita.map((fila, i) =>
            reparte(fila).map(({ jugador, x }, k) => (
              <Marca
                key={`v-${jugador.id || `${i}-${k}`}`}
                jugador={jugador}
                x={x}
                y={yLinea(i, false)}
                tono="visita"
                tipo={tipo}
                detalle={chip}
                goles={aporteDe(jugador).goles}
                asistencias={aporteDe(jugador).asistencias}
                amarillas={aporteDe(jugador).amarillas}
                rojas={aporteDe(jugador).rojas}
                cambio={cambioDe(jugador)}
                mvp={mvpId != null && String(jugador.id) === mvpId}
                onAbrir={abrirJugador}
              />
            ))
          )}
        </div>
      ) : (
        <div className="alz-lista">
          {[
            { equipo: local, color: COLOR_LOCAL },
            { equipo: visita, color: COLOR_VISITA },
          ].map(({ equipo, color }) => (
            <div key={equipo?.equipo || color} className="alz-lista-equipo">
              <CabeceraEquipo equipo={equipo} color={color} />
              <ul className="alz-filas">
                {(equipo?.titulares || []).map((j, i) => (
                  <FilaJugador
                    key={`${j.id || i}`}
                    jugador={j}
                    tipo={tipo}
                    color={color}
                    goles={aporteDe(j).goles}
                    asistencias={aporteDe(j).asistencias}
                    cambio={cambioDe(j)}
                    mvp={mvpId != null && String(j.id) === mvpId}
                    onAbrir={abrirJugador}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Cuerpo tecnico */}
      <div className="alz-tecnicos">
        {[{ equipo: local, color: COLOR_LOCAL }, { equipo: visita, color: COLOR_VISITA }].map(({ equipo, color }) => (
          <div key={`c-${equipo?.equipo || color}`} className="alz-tecnico">
            <span className="alz-cab-punto" style={{ background: color }} />
            <b>{equipo?.entrenador || "—"}</b>
            <span>Entrenador</span>
          </div>
        ))}
      </div>

      {/* Banquillo: dos columnas, con el rol de cada suplente */}
      {local?.suplentes?.length || visita?.suplentes?.length ? (
        <section className="alz-bloque">
          <h4 className="alz-bloque-tit">Banquillo</h4>
          <div className="alz-banca-grid">
            {[{ equipo: local, color: COLOR_LOCAL }, { equipo: visita, color: COLOR_VISITA }].map(({ equipo, color }) => (
              <ul key={`b-${equipo?.equipo || color}`} className="alz-banca-lista">
                {(equipo?.suplentes || []).map((j, i) => (
                  <FilaBanca
                    key={`s-${j.id || i}`}
                    jugador={j}
                    color={color}
                    cambio={cambios[String(j.id)]}
                    onAbrir={abrirJugador}
                  />
                ))}
              </ul>
            ))}
          </div>
        </section>
      ) : null}

      {/* Bajas: tipo y fecha de vuelta */}
      {local?.bajas?.length || visita?.bajas?.length ? (
        <section className="alz-bloque">
          <h4 className="alz-bloque-tit">Lesionados y sancionados</h4>
          <div className="alz-banca-grid">
            {[{ equipo: local, color: COLOR_LOCAL }, { equipo: visita, color: COLOR_VISITA }].map(({ equipo, color }) => (
              <ul key={`x-${equipo?.equipo || color}`} className="alz-banca-lista">
                {(equipo?.bajas || []).map((j, i) => (
                  <FilaBaja key={`x-${i}`} jugador={j} />
                ))}
              </ul>
            ))}
          </div>
        </section>
      ) : null}

      {/* Ficha del jugador: panel estilo FotMob (shot map + stats del partido) */}
      {sel ? (
        <FichaJugador
          jugador={sel}
          stats={statsJugador[String(sel.id)]}
          aporte={aporteDe(sel)}
          rival={rivalDe(sel)}
          onClose={() => setSel(null)}
          onPrev={() => moverJugador(-1)}
          onNext={() => moverJugador(1)}
        />
      ) : null}

      <div className="alz-fuente">Alineación</div>
    </div>
  );
}

