import { useEffect, useRef } from "react";

/**
 * Anuncios de Google AdSense para /espn-gratis.
 *
 * Se configura por variables de entorno (Vercel):
 *   VITE_ADSENSE_CLIENT      = ca-pub-XXXXXXXXXXXXXXXX
 *   VITE_ADSENSE_SLOT_TOP    = id del bloque superior
 *   VITE_ADSENSE_SLOT_BOTTOM = id del bloque inferior
 *   VITE_ADSENSE_SLOT        = id unico (respaldo para los dos)
 *
 * Si faltan las variables, no se carga el script ni se muestra nada: la
 * pagina sigue igual hasta que se configure AdSense.
 */

const CLIENT = (import.meta.env.VITE_ADSENSE_CLIENT || "").trim();
const SLOT_TOP = (import.meta.env.VITE_ADSENSE_SLOT_TOP || "").trim();
const SLOT_BOTTOM = (import.meta.env.VITE_ADSENSE_SLOT_BOTTOM || "").trim();
const SLOT_UNICO = (import.meta.env.VITE_ADSENSE_SLOT || "").trim();

let scriptIniciado = false;
const yaEmpujados = new WeakSet();

function cargarScript() {
  if (!CLIENT || scriptIniciado) return;
  scriptIniciado = true;
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(CLIENT)}`;
  script.crossOrigin = "anonymous";
  document.head.appendChild(script);
}

export default function AdSense({ ubicacion = "top", style }) {
  const slot = ubicacion === "bottom"
    ? (SLOT_BOTTOM || SLOT_UNICO)
    : (SLOT_TOP || SLOT_UNICO);
  const activo = Boolean(CLIENT && slot);
  const insRef = useRef(null);

  useEffect(() => {
    if (!activo || !insRef.current) return;
    if (yaEmpujados.has(insRef.current)) return;
    yaEmpujados.add(insRef.current);
    cargarScript();
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* bloqueador de anuncios activo o script aun cargando */
    }
  }, [activo, ubicacion]);

  if (!activo) return null;

  return (
    <div
      className="esp-ad"
      style={{ margin: "0 0 14px", textAlign: "center", minHeight: 90, ...style }}
    >
      <div
        style={{
          fontSize: 10, letterSpacing: 0.6, textTransform: "uppercase",
          color: "rgba(207, 226, 211, 0.65)", marginBottom: 4,
        }}
      >
        Publicidad
      </div>
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: "block", minHeight: 90 }}
        data-ad-client={CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
