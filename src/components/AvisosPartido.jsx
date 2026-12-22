import { useEffect, useRef, useState } from "react";

/**
 * Boton de campana para recibir avisos del partido en el navegador.
 * Avisa cuando cambia el marcador o el estado (en vivo / finalizado).
 * No usa backend: las notificaciones son las del propio navegador.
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

export default function AvisosPartido({
  id,
  titulo = "Partido",
  marcador = "",
  estado = "",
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

  useEffect(() => {
    const actual = { marcador, estado };
    if (!avisando) {
      previo.current = actual;
      return;
    }
    const antes = previo.current;
    previo.current = actual;
    if (!antes) return;
    try {
      if (antes.marcador !== marcador) {
        new Notification(titulo, {
          body: `Marcador: ${marcador}`,
          icon: "/logo.png",
          tag: `partido-${id}`,
        });
      } else if (antes.estado !== estado && estado) {
        new Notification(titulo, {
          body: estado,
          icon: "/logo.png",
          tag: `partido-${id}`,
        });
      }
    } catch {
      /* notificaciones bloqueadas */
    }
  }, [avisando, marcador, estado, titulo, id]);

  const aviso = permiso === "denied"
    ? "El navegador bloqueó las notificaciones para esta web"
    : permiso === "unsupported"
      ? "Este navegador no permite notificaciones"
      : avisando
        ? "Avisos activados: toca para desactivarlos"
        : "Avisarme cuando cambie el marcador";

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
