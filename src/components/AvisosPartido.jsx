import { useEffect, useRef, useState } from "react";
import { activarAvisoPush, desactivarAvisoPush, pushSoportado } from "../utils/avisosPush";
import { getStoredSession } from "../services/api";

/**
 * Boton de campana para recibir avisos del partido en el navegador.
 * No usa backend: las notificaciones son las del propio navegador.
 *
 * Formato (estilo SofaScore):
 *   Titulo:  Local - Visitante
 *   Cuerpo:  "Empezó el partido: 0 - 0"
 *            "9' Gol: 0 - [1]" + nombre del jugador
 *            "Medio tiempo: 0 - 2"
 *            "Empezó el 2º tiempo: 0 - 2"
 *            "Finalizó el partido: 0 - 2"
 *            "Terminó el 1er cuarto: 14 - 10"
 *            "Empezó el 2º cuarto: 14 - 10"
 * Solo avisa en esos momentos (nunca por cada recarga).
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

/** "el 1er cuarto", "el 2º cuarto"..., "la prórroga". */
function etiquetaCuarto(n) {
  const i = Number(n);
  if (!Number.isFinite(i) || i < 1) return `el cuarto ${n}`;
  if (i <= 4) return `el ${CUARTOS[i - 1]} cuarto`;
  return "la prórroga";
}

function esMedioTiempo(status) {
  const s = String(status || "").toLowerCase().trim();
  return /^(ht|mt)$/.test(s) || /half[\s-]?time|medio tiempo/.test(s);
}

/** "0 - 2" / "1 : 0" -> [0, 2] (local, visitante). */
function marcadores(texto) {
  const nums = String(texto || "").match(/\d+/g);
  if (!nums || nums.length < 2) return null;
  return [Number(nums[0]), Number(nums[1])];
}

export default function AvisosPartido({
  id,
  titulo = "Partido",
  marcador = "",
  estado = "",
  sport = "soccer",
  eventId = "",
  league = "",
  state = "",
  period = null,
  status = "",
  local = "",
  visitante = "",
  goles = [],
  compacto = false,
  invitarCuenta = false,
}) {
  const [conSesion] = useState(() => Boolean(getStoredSession()?.access_token));
  const soportado = typeof window !== "undefined" && "Notification" in window;
  const [activo, setActivo] = useState(() => leerActivo(id));
  const [permiso, setPermiso] = useState(() => (soportado ? Notification.permission : "unsupported"));
  const [pushActivo, setPushActivo] = useState(false);
  const previo = useRef(null);

  useEffect(() => {
    if (soportado && Notification.permission !== permiso) {
      setPermiso(Notification.permission);
    }
  });

  async function alternar() {
    const nuevo = !activo;
    if (nuevo && soportado) {
      let p = Notification.permission;
      if (p === "default") {
        try {
          p = await Notification.requestPermission();
        } catch {
          /* el navegador no dejo pedir permiso */
        }
      }
      setPermiso(p);
      if (p !== "granted") {
        setActivo(false);
        try {
          localStorage.removeItem(claveAviso(id));
        } catch {
          /* sin almacenamiento */
        }
        return;
      }
    }
    if (!nuevo) desactivarAvisoPush({ sport, eventId });
    setActivo(nuevo);
    try {
      if (nuevo) localStorage.setItem(claveAviso(id), "1");
      else localStorage.removeItem(claveAviso(id));
    } catch {
      /* sin localStorage: el aviso dura solo esta visita */
    }
  }

  const avisando = activo && permiso === "granted";

  // Con el aviso activo, el celular recibe las notificaciones por Web Push
  // aunque la pagina este cerrada (las manda el backend). Al abrir la pagina
  // se vuelve a registrar el aviso por si cambio la suscripcion.
  useEffect(() => {
    let vivo = true;
    if (!activo || permiso !== "granted" || !eventId || !pushSoportado()) {
      setPushActivo(false);
      return undefined;
    }
    activarAvisoPush({ sport, eventId, league }).then((r) => {
      if (vivo) setPushActivo(Boolean(r?.ok));
    });
    return () => {
      vivo = false;
    };
  }, [activo, permiso, sport, eventId, league]);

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
      nums: marcadores(marcador),
      period: period === null || period === undefined || period === "" ? null : Number(period),
      medioTiempo: esFutbol && esMedioTiempo(status),
    };
    if (!avisando || pushActivo) {
      previo.current = actual;
      return;
    }
    const antes = previo.current;
    previo.current = actual;
    if (!antes) return;

    const avisa = (linea1, linea2 = "") => {
      const cuerpo = linea2 ? `${linea1}\n${linea2}` : linea1;
      const opciones = {
        body: cuerpo,
        icon: "/logo.png",
        badge: "/logo.png",
        tag: `partido-${id}-${Date.now()}`,
        data: { url: "/" },
      };
      // En Android y en iPhone el constructor `new Notification` no sirve
      // (lanza "Illegal constructor"): hay que mostrar la notificacion a
      // traves del service worker. En escritorio se usa el constructor
      // normal cuando el service worker no esta listo.
      const conSW = (sw) =>
        sw.showNotification(titulo, opciones).then(() => true).catch(() => false);
      const conNavegador = () => {
        try {
          new Notification(titulo, opciones);
          return true;
        } catch {
          return false;
        }
      };
      if (typeof navigator !== "undefined" && navigator.serviceWorker) {
        Promise.resolve(navigator.serviceWorker.getRegistration())
          .then((reg) => {
            if (reg) return conSW(reg);
            return navigator.serviceWorker.ready
              .then((r) => conSW(r))
              .catch(() => conNavegador());
          })
          .then((ok) => {
            if (!ok) conNavegador();
          })
          .catch(() => conNavegador());
      } else {
        conNavegador();
      }
    };
    const conMarcador = (texto) => (marcador ? `${texto}: ${marcador}` : texto);

    // Inicio y fin del partido.
    if (antes.fase !== "in" && fase === "in") {
      avisa(conMarcador("Empezó el partido"));
      return;
    }
    if (fase === "post" && antes.fase !== "post") {
      avisa(conMarcador("Finalizó el partido"));
      return;
    }
    if (fase !== "in" || antes.fase !== "in") return;

    if (esFutbol) {
      // Medio tiempo y arranque del segundo tiempo.
      if (actual.medioTiempo && !antes.medioTiempo) {
        avisa(conMarcador("Medio tiempo"));
        return;
      }
      if (antes.medioTiempo && !actual.medioTiempo) {
        avisa(conMarcador("Empezó el 2º tiempo"));
        return;
      }
      // Gol: cambia el marcador con el partido en juego.
      const nums = actual.nums;
      if (nums && antes.nums && marcador !== antes.marcador) {
        let lado = "";
        if (nums[0] > antes.nums[0]) lado = "home";
        else if (nums[1] > antes.nums[1]) lado = "away";
        const lista = Array.isArray(goles) ? goles : [];
        let gol = null;
        if (lado) {
          const delLado = lista.filter((g) => {
            if (g?.lado) return g.lado === lado;
            const eq = String(g?.equipo || "").toLowerCase();
            const nombre = String((lado === "home" ? local : visitante) || "").toLowerCase();
            return Boolean(eq && nombre && (eq === nombre || nombre.includes(eq) || eq.includes(nombre)));
          });
          gol = delLado[delLado.length - 1] || null;
        }
        const minuto = gol?.minuto ? `${String(gol.minuto).replace(/['’\s]+$/, "")}' ` : "";
        const marcadorGol =
          lado === "home"
            ? `[${nums[0]}] - ${nums[1]}`
            : lado === "away"
              ? `${nums[0]} - [${nums[1]}]`
              : marcador;
        avisa(`${minuto}Gol: ${marcadorGol}`, gol?.jugador || "");
      }
      return;
    }

    // NFL, NBA...: fin de un cuarto e inicio del siguiente (solo si avanza uno).
    const p = actual.period;
    const pa = antes.period;
    if (p && pa && p === pa + 1) {
      if (p === 3 && conCuartos) {
        avisa(conMarcador("Medio tiempo"));
        avisa(conMarcador(`Empezó ${etiquetaCuarto(p)}`));
      } else {
        avisa(conMarcador(`Terminó ${etiquetaCuarto(pa)}`));
        avisa(conMarcador(`Empezó ${etiquetaCuarto(p)}`));
      }
    }
  }, [avisando, pushActivo, fase, marcador, period, status, esFutbol, conCuartos, titulo, id, local, visitante, goles]);

  const aviso = permiso === "denied"
    ? "El navegador bloqueó las notificaciones para esta web"
    : permiso === "unsupported"
      ? "Este navegador no permite notificaciones"
      : avisando
        ? "Avisos activados: toca para desactivarlos"
        : "Avisarme de inicio, goles, cuartos y final";

  const boton = (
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

  // Embudo suave: tras activar el aviso (o al terminar el partido) se ofrece
  // crear cuenta, sin interrumpir ni tapar el video.
  if (!invitarCuenta || !avisando || conSesion) return boton;

  return (
    <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-end", gap: 5 }}>
      {boton}
      <div style={{ fontSize: 11.5, color: "#CFE2D3", lineHeight: 1.4, textAlign: "right" }}>
        {fase === "post" ? "¿Te gustó el partido? " : ""}
        <a href="/?registro=1" style={{ color: "#FFD76A", fontWeight: 800, textDecoration: "none" }}>
          Crea tu cuenta gratis
        </a>{" "}
        para ver picks y estadísticas.
      </div>
    </div>
  );
}
