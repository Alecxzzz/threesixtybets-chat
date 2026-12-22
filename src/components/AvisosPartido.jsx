import { useEffect, useRef, useState } from "react";

/**
 * Boton de campana para recibir avisos del partido en el navegador.
 * No usa backend: las notificaciones son las del propio navegador.
 *
 * Solo avisa en momentos del partido (nunca por cada recarga):
 *  - Inicio del partido.
 *  - Futbol: gol y medio tiempo.
 *  - Otros deportes: fin de un cuarto e inicio del siguiente (medio tiempo al
 *    pasar del 2º al 3er cuarto).
 *  - Fin del partido.
 * Todas las notificaciones llevan el marcador.
 */

function claveAviso(id) {
  return `avisos_partido:${id}`;
}

function leerActivo(id) {
  try {
    return localStorage.getItem(claveAviso(id)) === "1";
  } catch {
    return false;
  }
}

const CUARTOS = ["1er", "2º", "3er", "4º"];

function nombreCuarto(n) {
  const i = Number(n);
  if (!Number.isFinite(i) || i < 1) return `Q${n}`;
  return i <= 4 ? `${CUARTOS[i - 1]} cuarto` : "prórroga";
}

function esMedioTiempo(status) {
  const s = String(status || "").toLowerCase().trim();
  return /^(ht|mt)$/.test(s) || /half[\s-]?time|medio tiempo/.test(s);
}

export default function AvisosPartido({
  id,
  titulo = "Partido",
  marcador = "",
  estado = "",
  sport = "soccer",
  state = "",
  period = null,
  status = "",
  compacto = false,
}) {
  const soportado = typeof window !== "undefined" && "Notification" in window;
  const [activo, setActivo] = useState(() => leerActivo(id));
  const [permiso, setPermiso] = useState(() => (soportado ? Notification.permission : "unsupported"));
  const previo = useRef(null);

  useEffect(() => {
    if (soportado && Notification.permission !== permiso) {
      setPermiso(Notification.permission);
    }
  });

  async function alternar() {
    const nuevo = !activo;
    if (nuevo && soportado && Notification.permission === "default") {
      try {
        const p = await Notification.requestPermission();
        setPermiso(p);
      } catch {
        /* el navegador no dejo pedir permiso */
      }
    }
    setActivo(nuevo);
    try {
      if (nuevo) localStorage.setItem(claveAviso(id), "1");
      else localStorage.removeItem(claveAviso(id));
    } catch {
      /* sin localStorage: el aviso dura solo esta visita */
    }
  }

  const avisando = activo && permiso === "granted";

  // "pre" | "in" | "post": el backend manda `state`; si no llega, se deduce
  // del texto de estado ("EN VIVO", "Finalizado").
  const fase =
    state ||
    (estado === "EN VIVO" ? "in" : estado === "Finalizado" ? "post" : estado === "Programado" ? "pre" : "");
  const esFutbol = !sport || sport === "soccer";
  const conCuartos = sport === "nba" || sport === "nfl";

  useEffect(() => {
    const actual = {
      fase,
      marcador,
      period: period === null || period === undefined || period === "" ? null : Number(period),
      medioTiempo: esFutbol && esMedioTiempo(status),
    };
    if (!avisando) {
      previo.current = actual;
      return;
    }
    const antes = previo.current;
    previo.current = actual;
    if (!antes) return;

    const avisa = (texto) => {
      const cuerpo = marcador ? `${texto} · Marcador: ${marcador}` : texto;
      try {
        new Notification(titulo, {
          body: cuerpo,
          icon: "/logo.png",
          tag: `partido-${id}-${Date.now()}`,
        });
      } catch {
        /* notificaciones bloqueadas */
      }
    };

    // Inicio y fin del partido.
    if (antes.fase !== "in" && fase === "in") {
      avisa("Empezó el partido");
      return;
    }
    if (fase === "post" && antes.fase !== "post") {
      avisa("Finalizó el partido");
      return;
    }
    if (fase !== "in" || antes.fase !== "in") return;

    if (esFutbol) {
      // Gol: cambia el marcador con el partido en juego.
      if (marcador && marcador !== antes.marcador) {
        avisa("⚽ Gol");
      }
      // Medio tiempo: entró al descanso.
      if (actual.medioTiempo && !antes.medioTiempo) {
        avisa("Medio tiempo");
      }
      return;
    }

    // NFL, NBA...: cambio de cuarto (solo si avanza uno).
    const p = actual.period;
    const pa = antes.period;
    if (p && pa && p === pa + 1) {
      if (p === 3 && conCuartos) {
        avisa("Medio tiempo");
      } else {
        avisa(`Terminó el ${nombreCuarto(pa)}. Empieza el ${nombreCuarto(p)}`);
      }
    }
  }, [avisando, fase, marcador, period, status, esFutbol, conCuartos, titulo, id]);

  const aviso = permiso === "denied"
    ? "El navegador bloqueó las notificaciones para esta web"
    : permiso === "unsupported"
      ? "Este navegador no permite notificaciones"
      : avisando
        ? "Avisos activados: toca para desactivarlos"
        : "Avisarme de inicio, goles, cuartos y final";

  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={avisando}
      title={aviso}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        padding: compacto ? "7px 11px" : "8px 14px",
        borderRadius: compacto ? 9 : 999,
        border: "1px solid var(--tsb-border)",
        background: avisando ? "var(--tsb-accent)" : "var(--tsb-surface-2)",
        color: avisando ? "var(--tsb-on-accent)" : "var(--tsb-text)",
        fontWeight: 700,
        fontSize: compacto ? 14 : 12.5,
        cursor: "pointer",
        lineHeight: 1,
        whiteSpace: "nowrap",
      }}
    >
      <span aria-hidden="true">{avisando ? "🔔" : "🔕"}</span>
      {compacto ? null : <span>{avisando ? "Avisos activados" : "Avisarme del partido"}</span>}
    </button>
  );
}
