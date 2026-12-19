/**
 * Guia "Instalar la app" (PWA), visible arriba del Dashboard.
 *
 * Boton "Instalar la app": si el navegador ofrece el instalador nativo
 * (beforeinstallprompt, Chrome / Edge) lanza ese dialogo. Si no, resalta la
 * tarjeta del dispositivo y baja hasta los pasos manuales.
 * Los pasos se muestran siempre: iPhone, Android y computador.
 */
import { useEffect, useRef, useState } from "react";

const CLAVE_OCULTO = "app_install_guia_oculta_v1";

const PASOS_IPHONE = [
  {
    icono: "☰",
    titulo: "Toca el botón de las tres rayitas",
    texto: "Abajo, a la izquierda de la página. Si en tu Safari ya ves el botón Compartir en la barra, salta al paso 2.",
  },
  {
    icono: "⬆️",
    titulo: "Toca «Compartir»",
    texto: "El cuadro con la flecha hacia arriba.",
  },
  {
    icono: "➕",
    titulo: "Toca «Agregar a pantalla de inicio»",
    texto: "Desliza el menú hacia arriba para verlo (si no aparece, toca «Ver más»).",
  },
  {
    icono: "✓",
    titulo: "Toca «Agregar»",
    texto: "Arriba a la derecha. Si ves «Abrir como app web», déjalo activado.",
  },
  {
    icono: "📱",
    titulo: "¡Listo!",
    texto: "Abre 3SIXTYBETS AI desde el ícono nuevo de tu pantalla de inicio.",
  },
];

const PASOS_ANDROID = [
  "Abre esta página en Chrome.",
  "Toca el botón «Instalar la app» de arriba o, si no aparece, el menú ⋮ de Chrome.",
  "Elige «Instalar aplicación» o «Agregar a la pantalla principal».",
];

const PASOS_PC = [
  "Haz clic en «Instalar la app» arriba o en el ícono de instalar de la barra de direcciones.",
  "Confirma con «Instalar». Se abrirá en su propia ventana.",
];

function yaInstalada() {
  try {
    if (window.matchMedia("(display-mode: standalone)").matches) return true;
    return window.navigator.standalone === true;
  } catch {
    return false;
  }
}

function plataforma() {
  const ua = navigator.userAgent || "";
  const ios =
    /iPad|iPhone|iPod/.test(ua) ||
    (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1);
  if (ios) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "pc";
}

const btnAzul = {
  border: "none",
  borderRadius: 999,
  padding: "11px 24px",
  background: "linear-gradient(135deg, #4f8ff7, #2f6fe0)",
  color: "#FFFFFF",
  fontWeight: 800,
  fontSize: 15,
  cursor: "pointer",
  boxShadow: "0 8px 22px rgba(47, 111, 224, 0.35)",
};

const tarjeta = {
  background: "var(--tsb-surface)",
  border: "1px solid var(--tsb-border)",
  borderRadius: 18,
  padding: "18px 20px",
};

const tarjetaActiva = {
  ...tarjeta,
  borderColor: "#4f8ff7",
  boxShadow: "0 0 0 2px rgba(79, 143, 247, 0.25)",
};

const titulo = {
  margin: "0 0 12px",
  color: "var(--tsb-text)",
  fontSize: 17,
  fontWeight: 800,
};

const numBadge = (activo) => ({
  width: 24,
  height: 24,
  borderRadius: "50%",
  background: activo ? "#4f8ff7" : "var(--tsb-accent)",
  color: "#FFFFFF",
  fontSize: 12,
  fontWeight: 800,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
});

function InstalarApp() {
  const [oculto, setOculto] = useState(() => {
    try {
      return localStorage.getItem(CLAVE_OCULTO) === "1";
    } catch {
      return false;
    }
  });
  const [instalada, setInstalada] = useState(yaInstalada);
  const [dispositivo] = useState(plataforma);
  const [resaltar, setResaltar] = useState(false);
  const promptRef = useRef(null);
  const guiaRef = useRef(null);
  const pedidoHeader = useRef(false);

  useEffect(() => {
    function guardarEvento(e) {
      e.preventDefault();
      promptRef.current = e;
    }
    function alInstalar() {
      setInstalada(true);
      promptRef.current = null;
    }
    // Boton "Instalar la app" del header: muestra la guia y lanza la instalacion.
    function alPulsarHeader() {
      setOculto(false);
      setInstalada(yaInstalada());
      pedidoHeader.current = true;
    }
    window.addEventListener("beforeinstallprompt", guardarEvento);
    window.addEventListener("appinstalled", alInstalar);
    window.addEventListener("tsb:instalar-app", alPulsarHeader);
    return () => {
      window.removeEventListener("beforeinstallprompt", guardarEvento);
      window.removeEventListener("appinstalled", alInstalar);
      window.removeEventListener("tsb:instalar-app", alPulsarHeader);
    };
  }, []);

  // Tras mostrar la guia (si estaba oculta), ejecuta la accion del boton.
  useEffect(() => {
    if (oculto || !pedidoHeader.current) return;
    pedidoHeader.current = false;
    const id = setTimeout(() => instalar(), 30);
    return () => clearTimeout(id);
  }, [oculto]);

  function ocultar() {
    try {
      localStorage.setItem(CLAVE_OCULTO, "1");
    } catch {
      // Si el navegador bloquea el guardado, se muestra de nuevo.
    }
    setOculto(true);
  }

  async function instalar() {
    const evento = promptRef.current;
    if (evento) {
      promptRef.current = null;
      try {
        evento.prompt();
        const eleccion = await evento.userChoice;
        if (eleccion?.outcome === "accepted") setInstalada(true);
        return;
      } catch {
        // Cae a los pasos manuales.
      }
    }
    setResaltar(true);
    guiaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (oculto) return null;

  return (
    <section
      aria-label="Instalar la app"
      style={{ width: "100%", marginBottom: 18, display: "flex", flexDirection: "column", gap: 14 }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        {instalada ? (
          <span
            style={{
              ...btnAzul,
              background: "var(--tsb-accent)",
              cursor: "default",
              boxShadow: "none",
            }}
          >
            ✓ App instalada
          </span>
        ) : (
          <button type="button" onClick={instalar} style={btnAzul}>
            Instalar la app
          </button>
        )}
        <button
          type="button"
          onClick={ocultar}
          style={{
            border: "none",
            background: "transparent",
            color: "var(--tsb-text-3)",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            textDecoration: "underline",
          }}
        >
          Ocultar guía
        </button>
      </div>

      {!instalada && (
        <div
          ref={guiaRef}
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 14,
          }}
        >
          {/* iPhone */}
          <div style={resaltar && dispositivo === "ios" ? tarjetaActiva : tarjeta}>
            <h3 style={titulo}>iPhone</h3>
            <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
              {PASOS_IPHONE.map((p, i) => (
                <li key={p.titulo} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <span style={numBadge(resaltar && dispositivo === "ios")}>{i + 1}</span>
                  {i < PASOS_IPHONE.length - 1 && (
                    <span style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, minWidth: 0 }}>
                      <strong style={{ color: "var(--tsb-text)", fontSize: 14 }}>{p.titulo}</strong>
                      <span style={{ color: "var(--tsb-text-2)", fontSize: 13, lineHeight: 1.45 }}>{p.texto}</span>
                    </span>
                  )}
                  {i === PASOS_IPHONE.length - 1 && (
                    <span style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, minWidth: 0 }}>
                      <strong style={{ color: "var(--tsb-text)", fontSize: 14 }}>{p.titulo}</strong>
                      <span style={{ color: "var(--tsb-text-2)", fontSize: 13, lineHeight: 1.45 }}>{p.texto}</span>
                    </span>
                  )}
                </li>
              ))}
            </ol>
            <p style={{ margin: "12px 0 0", color: "var(--tsb-text-3)", fontSize: 12, lineHeight: 1.5 }}>
              ¿Usas Chrome? Toca Compartir (arriba, junto a la dirección) → «Agregar a pantalla de inicio».
              La app instalada empieza vacía: inicia sesión en el navegador y en la app, y tus datos se pasan solos.
            </p>
          </div>

          {/* Android y Computador */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={resaltar && dispositivo === "android" ? tarjetaActiva : tarjeta}>
              <h3 style={titulo}>Android (Chrome)</h3>
              <ol style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6 }}>
                {PASOS_ANDROID.map((p) => (
                  <li key={p} style={{ color: "var(--tsb-text-2)", fontSize: 13, lineHeight: 1.45 }}>{p}</li>
                ))}
              </ol>
            </div>

            <div style={resaltar && dispositivo === "pc" ? tarjetaActiva : tarjeta}>
              <h3 style={titulo}>Computador (Chrome o Edge)</h3>
              <ol style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6 }}>
                {PASOS_PC.map((p) => (
                  <li key={p} style={{ color: "var(--tsb-text-2)", fontSize: 13, lineHeight: 1.45 }}>{p}</li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}

      {!instalada && (
        <p style={{ margin: 0, color: "var(--tsb-text-3)", fontSize: 12 }}>
          La app es la misma web: ocupa muy poco espacio y se actualiza sola, sin descargar nada desde una tienda.
        </p>
      )}
    </section>
  );
}

export default InstalarApp;
