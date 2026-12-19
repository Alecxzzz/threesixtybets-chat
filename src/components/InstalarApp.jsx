/**
 * Guia "Instalar la app" (PWA).
 *
 * Oculta por defecto. Se muestra solo al pulsar el boton "Instalar la app"
 * del header (evento "tsb:instalar-app"). Si el navegador ofrece el instalador
 * nativo (beforeinstallprompt, Chrome / Edge) tambien lanza ese dialogo.
 * Los pasos son para iPhone, Android y computador.
 */
import { useEffect, useRef, useState } from "react";

const PASOS_IPHONE = [
  {
    icono: "menu",
    titulo: "Toca el botón de las tres rayitas",
    texto: "Abajo, a la izquierda de la página. Si en tu Safari ya ves el botón Compartir en la barra, salta al paso 2.",
  },
  {
    icono: "compartir",
    titulo: "Toca «Compartir»",
    texto: "El cuadro con la flecha hacia arriba.",
  },
  {
    icono: "agregar",
    titulo: "Toca «Agregar a pantalla de inicio»",
    texto: "Desliza el menú hacia arriba para verlo (si no aparece, toca «Ver más»).",
  },
  {
    icono: "check",
    titulo: "Toca «Agregar»",
    texto: "Arriba a la derecha. Si ves «Abrir como app web», déjalo activado.",
  },
  {
    icono: "telefono",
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

const AZUL = "#4f8ff7";

/** Icono de linea (mismo estilo que la guia de referencia). */
function IconoPaso({ tipo }) {
  const props = {
    width: 26,
    height: 26,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: AZUL,
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
  };
  if (tipo === "menu") {
    return (
      <svg {...props}>
        <line x1="4" y1="6" x2="20" y2="6" />
        <line x1="4" y1="12" x2="20" y2="12" />
        <line x1="4" y1="18" x2="20" y2="18" />
      </svg>
    );
  }
  if (tipo === "compartir") {
    return (
      <svg {...props}>
        <path d="M12 3v12" />
        <path d="M8 7l4-4 4 4" />
        <path d="M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2" />
      </svg>
    );
  }
  if (tipo === "agregar") {
    return (
      <svg {...props}>
        <rect x="4" y="4" width="16" height="16" rx="4" />
        <line x1="12" y1="8" x2="12" y2="16" />
        <line x1="8" y1="12" x2="16" y2="12" />
      </svg>
    );
  }
  if (tipo === "check") {
    return (
      <svg {...props}>
        <polyline points="5 12 10 17 19 7" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <rect x="7" y="3" width="10" height="18" rx="2.5" />
      <line x1="11" y1="18" x2="13" y2="18" />
    </svg>
  );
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
  borderColor: AZUL,
  boxShadow: "0 0 0 2px rgba(79, 143, 247, 0.25)",
};

const titulo = {
  margin: "0 0 12px",
  color: "var(--tsb-text)",
  fontSize: 17,
  fontWeight: 800,
};

function InstalarApp() {
  const [abierto, setAbierto] = useState(false);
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
    // Boton "Instalar la app" del header: abre la guia y lanza la instalacion.
    function alPulsarHeader() {
      setInstalada(yaInstalada());
      setAbierto(true);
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

  // Tras abrir la guia, ejecuta la accion del boton del header.
  useEffect(() => {
    if (!abierto || !pedidoHeader.current) return undefined;
    pedidoHeader.current = false;
    const id = setTimeout(() => instalar(), 30);
    return () => clearTimeout(id);
  }, [abierto]);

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

  if (!abierto) return null;

  return (
    <section
      ref={guiaRef}
      aria-label="Instalar la app"
      style={{ width: "100%", marginBottom: 18, display: "flex", flexDirection: "column", gap: 14 }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        {instalada ? (
          <span style={{ ...btnAzul, background: "var(--tsb-accent)", cursor: "default", boxShadow: "none" }}>
            ✓ App instalada
          </span>
        ) : (
          <button type="button" onClick={instalar} style={btnAzul}>
            Instalar la app
          </button>
        )}
        <button
          type="button"
          onClick={() => setAbierto(false)}
          aria-label="Cerrar guia"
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
          Cerrar guía
        </button>
      </div>

      {!instalada && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 14,
          }}
        >
          {/* iPhone */}
          <div style={resaltar && dispositivo === "ios" ? tarjetaActiva : tarjeta}>
            <h3 style={titulo}>iPhone</h3>
            <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 14 }}>
              {PASOS_IPHONE.map((p, i) => (
                <li key={p.titulo} style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                  <div style={{ position: "relative", flexShrink: 0, width: 56 }}>
                    <span
                      style={{
                        position: "absolute",
                        top: -6,
                        left: -6,
                        zIndex: 1,
                        width: 24,
                        height: 24,
                        borderRadius: "50%",
                        background: AZUL,
                        color: "#FFFFFF",
                        fontSize: 12,
                        fontWeight: 800,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {i + 1}
                    </span>
                    <span
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: 12,
                        background: "rgba(79, 143, 247, 0.14)",
                        border: "1px solid rgba(79, 143, 247, 0.25)",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <IconoPaso tipo={p.icono} />
                    </span>
                  </div>
                  <span style={{ display: "flex", flexDirection: "column", gap: 3, flex: 1, minWidth: 0 }}>
                    <strong style={{ color: "var(--tsb-text)", fontSize: 14 }}>{p.titulo}</strong>
                    <span style={{ color: "var(--tsb-text-2)", fontSize: 13, lineHeight: 1.45 }}>{p.texto}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p style={{ margin: "14px 0 0", color: "var(--tsb-text-3)", fontSize: 12, lineHeight: 1.5 }}>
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
