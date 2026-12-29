import { useEffect, useState } from "react";
import "./styles/globals.css";
import Sidebar from "./components/Sidebar";
import MobileTabBar from "./components/MobileTabBar";
import Header from "./components/Header";
import Chat from "./components/Chat";
import TV from "./components/TV";
import Auth from "./components/Auth";
import Credits from "./components/Credits";
import Stats from "./components/Stats";
import Props from "./components/Props";
import Dashboard from "./components/Dashboard";
import AdminKeys from "./components/AdminKeys";
import Transactions from "./components/Transactions";
import Modal from "./components/Modal";
import { clearSession, fetchTvGratis, getStoredSession, signOut as signOutRequest, refreshSession } from "./services/api";
import { sendChatMessage } from "./services/api";
import Message from "./components/Message";
import Input from "./components/Input";
import LiveScoresWidget from "./components/LiveScoresWidget";
import Confianza from "./components/Confianza";
import Inicio from "./pages/Inicio";

const PLANS = [
  { price: "$10", days: "15 dias", code: "plan15", perDay: "≈ $0.67/día" },
  { price: "$15", days: "30 dias", code: "plan30", perDay: "≈ $0.50/día" },
  { price: "$25", days: "60 dias", code: "plan60", perDay: "≈ $0.42/día" },
];
const PAYMENT_METHODS = [
  { icon: "/payments/usdt.png", name: "USDT BEP20", value: "0xc80245be011abd92d58404943f9f34b769177a79" },
  { icon: "/payments/btc.png", name: "BTC BEP20", value: "0xc80245be011abd92d58404943f9f34b769177a79" },
  { icon: "/payments/ltc.png", name: "LTC BEP20", value: "0xc80245be011abd92d58404943f9f34b769177a79" },
  { icon: "/payments/binance.png", name: "BINANCE ID", value: "555983259 - A HollyWoodAlecxz" },
];

function SoloPremium({ onIrACreditos }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", minHeight: "60vh", gap: 14, textAlign: "center", padding: 20,
    }}>
      <div style={{ fontSize: 52 }}>🔒</div>
      <h2 style={{ margin: 0, color: "#241D20" }}>Función exclusiva de Premium</h2>
      <p style={{ margin: 0, color: "#7E7176", maxWidth: 420 }}>
        Esta sección (chat ilimitado, TV en vivo y estadisticas) es solo para
        miembros Premium. Desbloqueala pagando con tarjeta o canjeando un codigo.
      </p>
      <button
        type="button"
        onClick={onIrACreditos}
        style={{
          marginTop: 6, padding: "12px 22px", border: "1px solid #6F8F7A",
          borderRadius: 10, background: "rgba(111, 143, 122, 0.12)", color: "#6F8F7A",
          fontWeight: 800, fontSize: 14, cursor: "pointer",
        }}
      >
        ⭐ Ver planes y desbloquear
      </button>
    </div>
  );
}

// Pantalla para invitados: la seccion requiere crear cuenta (nombre de usuario).
function NecesitaCuenta({ onIrAAuth, seccion }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", minHeight: "60vh", gap: 14, textAlign: "center", padding: 20,
    }}>
      <div style={{ fontSize: 52 }}>👤</div>
      <h2 style={{ margin: 0, color: "#241D20" }}>Crea tu cuenta gratis</h2>
      <p style={{ margin: 0, color: "#7E7176", maxWidth: 420 }}>
        {seccion
          ? `Para usar ${seccion} necesitas una cuenta.`
          : "Esta sección requiere una cuenta."}{" "}
        Registrate solo con tu nombre de usuario (sin contrasena) y podras
        chatear con la IA. El resto del contenido premium se desbloquea con un
        plan.
      </p>
      <button
        type="button"
        onClick={onIrAAuth}
        style={{
          marginTop: 6, padding: "12px 22px", border: "1px solid #6F8F7A",
          borderRadius: 10, background: "rgba(111, 143, 122, 0.12)", color: "#6F8F7A",
          fontWeight: 800, fontSize: 14, cursor: "pointer",
        }}
      >
        Crear cuenta / Iniciar sesion
      </button>
    </div>
  );
}

// CHAT DE INVITADO: 6 mensajes gratis por dia. El backend aplica el mismo
// cupo diario; al agotarse solo se muestra un aviso con la hora de reinicio.
const GUEST_CHAT_MAX = 6;
const GUEST_CHAT_KEY = "guest_chat_diario";

function diaUTC() {
  return new Date().toISOString().slice(0, 10);
}

function finDiaUTC() {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d;
}

function horaLocal(iso) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "00:00";
  }
}

function chatInvitadoUsados() {
  try {
    const raw = localStorage.getItem(GUEST_CHAT_KEY);
    if (!raw) return 0;
    const datos = JSON.parse(raw);
    return datos?.dia === diaUTC() ? Number(datos.usados || 0) : 0;
  } catch {
    return 0;
  }
}

function guardarChatInvitado(n) {
  try {
    localStorage.setItem(GUEST_CHAT_KEY, JSON.stringify({ dia: diaUTC(), usados: n }));
  } catch {
    /* sin almacenamiento: el backend sigue limitando por IP */
  }
}

function PanelPrecios({ onIrAAuth, plans, metodos }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      gap: 14, padding: 24, maxWidth: 560, margin: "0 auto", textAlign: "center",
    }}>
      <div style={{ fontSize: 44 }}>🔒</div>
      <h2 style={{ margin: 0, color: "#241D20" }}>Se agotaron tus chats gratis de hoy</h2>
      <p style={{ margin: 0, color: "#7E7176" }}>
        Se restablecen a las {horaLocal(finDiaUTC().toISOString())} (tu hora).
        Crea tu cuenta gratis para seguir chateando o pasa a Premium con pago
        seguro con tarjeta:
      </p>
      <Confianza compacto />
      <button
        type="button"
        onClick={onIrAAuth}
        style={{
          padding: "12px 22px", border: "1px solid #6F8F7A",
          borderRadius: 10, background: "rgba(111, 143, 122, 0.12)", color: "#6F8F7A",
          fontWeight: 800, fontSize: 14, cursor: "pointer",
        }}
      >
        👤 Crear cuenta / Iniciar sesion
      </button>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", width: "100%" }}>
        {plans.map((plan) => (
          <div key={plan.price} style={{ flex: "1 1 100px", background: "#F3E6DE", border: "1px solid #B85C42", borderRadius: 10, padding: "12px", textAlign: "center" }}>
            <div style={{ color: "#B85C42", fontWeight: 800, fontSize: 20 }}>{plan.price}</div>
            <div style={{ color: "#241D20", fontSize: 13 }}>{plan.days}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%" }}>
        {metodos.map((m) => (
          <div key={m.name} style={{ display: "flex", gap: 10, background: "#F3E6DE", border: "1px solid #F2DACD", borderRadius: 8, padding: "8px 10px" }}>
            <img src={m.icon} alt="" width={28} height={28} style={{ objectFit: "contain" }} />
            <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
              <div style={{ color: "#241D20", fontSize: 12, fontWeight: 700 }}>{m.name}</div>
              <div style={{ color: "#7E7176", fontSize: 11, overflowWrap: "anywhere" }}>{m.value}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ChatInvitado({ onIrAAuth, plans, metodos }) {
  const [usados, setUsados] = useState(chatInvitadoUsados);
  const [messages, setMessages] = useState([
    {
      role: "ai",
      text: "Hola! Puedes probar el chat con la IA 6 veces gratis cada día. Escribeme un partido o pregunta deportiva y te doy el analisis.",
    },
  ]);
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const agotado = usados >= GUEST_CHAT_MAX;

  async function send(text) {
    const msg = text.trim();
    if (!msg || loading || agotado) return;
    setMessages((prev) => [...prev, { role: "user", text: msg }]);
    setValue("");
    setLoading(true);
    try {
      // Invitado: sin sesion, el backend responde sin guardar historial.
      const respuesta = await sendChatMessage({ mensaje: msg, modelo: "you" }, null);
      setMessages((prev) => [...prev, { role: "ai", text: respuesta }]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: "No pude obtener respuesta: " + error.message },
      ]);
    }
    const n = chatInvitadoUsados() + 1;
    guardarChatInvitado(n);
    setUsados(n);
    setLoading(false);
  }

  return (
    <section className="chat">
      <div className="messages">
        {messages.map((m, i) => (
          <Message key={i} role={m.role} text={m.text} />
        ))}
        {loading && (
          <div className="thinking-card">
            <div className="thinking-title">Analizando partido</div>
            <div className="thinking-text">
              Consultando datos web y preparando el analisis
              <span className="dots">...</span>
            </div>
          </div>
        )}
        {!agotado && (
          <p className="auth-hint" style={{ textAlign: "center", margin: "4px 0" }}>
            Chats gratis restantes hoy: {GUEST_CHAT_MAX - usados} de {GUEST_CHAT_MAX}
          </p>
        )}
      </div>
      <div className="composer">
        {agotado ? (
          <div style={{
            margin: "0 0 8px", padding: "10px 12px", borderRadius: 10,
            background: "rgba(184, 92, 66, 0.08)",
            border: "1px solid rgba(184, 92, 66, 0.35)",
            color: "#241D20", fontSize: 12.5, lineHeight: 1.5,
            textAlign: "center",
          }}>
            <strong>Se terminaron tus chats gratis de hoy.</strong>{" "}
            Se restablecen a las {horaLocal(finDiaUTC().toISOString())} (tu hora).{" "}
            <button
              type="button"
              onClick={onIrAAuth}
              style={{ border: 0, background: "transparent", color: "#B85C42", fontWeight: 800, cursor: "pointer", padding: 0 }}
            >
              Crear cuenta
            </button>
          </div>
        ) : (
          <Input value={value} setValue={setValue} onSend={send} loading={loading} />
        )}
      </div>
    </section>
  );
}

// TV gratis: 5 minutos por cuenta, controlados en el BACKEND (/tv/gratis y
// /hls-proxy). La web solo pinta el contador y el aviso al terminar.
function formatSegundos(segundos) {
  const s = Math.max(0, Math.ceil(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function TVGratis({ session, onIrACreditos }) {
  const [estado, setEstado] = useState({
    cargando: true,
    restante_seg: 0,
    minutos: 5,
    agotado: false,
    error: "",
  });

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const d = await fetchTvGratis(session);
        if (!vivo) return;
        setEstado({
          cargando: false,
          restante_seg: Math.max(0, Number(d?.restante_seg || 0)),
          minutos: Number(d?.minutos ?? 5),
          agotado: Boolean(d?.agotado),
          error: "",
        });
      } catch (error) {
        if (!vivo) return;
        setEstado((p) => ({
          ...p,
          cargando: false,
          error: error?.message || "No se pudo consultar tu prueba gratis.",
        }));
      }
    })();
    return () => { vivo = false; };
  }, [session]);

  useEffect(() => {
    if (estado.cargando || estado.agotado || estado.error) return undefined;
    const id = setInterval(() => {
      setEstado((p) => {
        if (p.agotado || p.restante_seg <= 0) return p;
        if (p.restante_seg <= 1) return { ...p, restante_seg: 0, agotado: true };
        return { ...p, restante_seg: p.restante_seg - 1 };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [estado.cargando, estado.agotado, estado.error]);

  if (estado.cargando) {
    return (
      <div style={{ padding: 34, textAlign: "center", color: "#7E7176" }}>
        Comprobando tu acceso a la TV...
      </div>
    );
  }

  if (estado.error) {
    return (
      <div style={{ padding: 28, textAlign: "center", color: "#241D20" }}>
        <p style={{ margin: "0 0 12px" }}>{estado.error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            padding: "10px 18px", borderRadius: 10, border: "1px solid #6F8F7A",
            background: "transparent", color: "#3F5D4B", fontWeight: 800, cursor: "pointer",
          }}
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (estado.agotado) {
    return (
      <div style={{
        maxWidth: 560, margin: "24px auto", padding: "22px 18px",
        border: "1px solid #F2DACD", borderRadius: 14, background: "#FBF7F2",
        textAlign: "center",
      }}>
        <div style={{ fontSize: 34 }}>⏱️</div>
        <h2 style={{ margin: "6px 0", color: "#241D20", fontSize: 20 }}>
          Tus {estado.minutos} minutos gratis de TV terminaron
        </h2>
        <p style={{ margin: "0 0 14px", color: "#7E7176", fontSize: 13.5, lineHeight: 1.55 }}>
          Para seguir viendo canales y partidos sin límite, pasa a Premium.
          El pago con tarjeta se hace en Pagadito y los días se acreditan solos.
        </p>
        <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginBottom: 14 }}>
          {PLANS.map((plan) => (
            <button
              key={plan.code}
              type="button"
              onClick={onIrACreditos}
              style={{
                padding: "10px 12px", borderRadius: 10, border: "1px solid #B85C42",
                background: "#F3E6DE", color: "#241D20", cursor: "pointer", minWidth: 100,
              }}
            >
              <div style={{ fontWeight: 800, color: "#B85C42", fontSize: 17 }}>{plan.price}</div>
              <div style={{ fontSize: 12 }}>{plan.days}</div>
              <div style={{ fontSize: 10.5, color: "#7E7176" }}>{plan.perDay}</div>
            </button>
          ))}
        </div>
        <Confianza compacto />
      </div>
    );
  }

  return (
    <div style={{
      position: "relative", flex: 1, minHeight: 0,
      display: "flex", flexDirection: "column", minWidth: 0,
    }}>
      <TV forzarProxy />
      <div
        style={{
          position: "absolute", top: 12, right: 16, zIndex: 30, pointerEvents: "none",
          background: "rgba(255, 250, 244, 0.94)", border: "1px solid #B85C42",
          borderRadius: 10, padding: "8px 14px", color: "#B85C42",
          fontWeight: 800, fontSize: 14, textAlign: "center",
        }}
      >
        ⏳ Vista gratuita: {formatSegundos(estado.restante_seg)}
        <div style={{ fontWeight: 400, fontSize: 11, color: "#241D20", marginTop: 2 }}>
          Prueba de {estado.minutos} min · luego Premium
        </div>
      </div>
    </div>
  );
}

function hasAccessExpired(user) {
  if (!user?.access_expires_at) return true;
  // La BD guarda UTC sin sufijo: sin la "Z", JS lo interpretaria como
  // hora local y las cuentas gratis recien creadas parecerian premium
  // por varias horas (bug de zona horaria).
  const raw = String(user.access_expires_at).replace(" ", "T");
  const d = new Date(/[zZ+]/.test(raw) ? raw : raw + "Z");
  if (d.getFullYear() >= 9999) return false;
  return d.getTime() < Date.now();
}

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [page, setPage] = useState(() => {
    // Permite abrir una seccion por enlace (ej. /?page=credits desde la pagina
    // publica de /espn-gratis, para que el CTA de suscripcion funcione).
    try {
      const pedida = (new URLSearchParams(window.location.search).get("page") || "").toLowerCase();
      const validas = ["chat", "dashboard", "tv", "stats", "props", "credits",
                       "admin", "transactions", "keys"];
      return validas.includes(pedida) ? pedida : "dashboard";
    } catch {
      return "dashboard";
    }
  });
  const [session, setSession] = useState(getStoredSession);
  const [premiumBlocked, setPremiumBlocked] = useState(false);
  // Sin sesion se muestra la portada publica, salvo que el enlace pida
  // directamente entrar/registrarse (p. ej. /?page=credits o /?registro=1).
  const [authMode, setAuthMode] = useState(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.get("registro") === "1" || q.get("signup") === "1") return "signup";
      if (q.get("entrar") === "1" || q.has("google_token") || q.has("google_error")
          || q.has("page") || q.has("payment")) return "signin";
      return null;
    } catch {
      return null;
    }
  });

  function handleAuth(nextSession) {
    // Si el usuario entro desde un boton publico (Props, Dashboard, Planes),
    // abrir esa seccion despues de iniciar sesion.
    let destino = "dashboard";
    try {
      const pedida = (new URLSearchParams(window.location.search).get("page") || "").toLowerCase();
      const validas = ["chat", "dashboard", "tv", "stats", "props", "credits",
                       "admin", "transactions", "keys"];
      if (validas.includes(pedida)) destino = pedida;
    } catch {
      /* sin URL valida: queda dashboard */
    }
    setSession(nextSession);
    setAuthMode(null);
    setPage(destino);
  }

  function handleSessionRefresh(updated) {
    setSession(updated);
  }

  // Resultado del pago al volver de Pagadito (?payment=success|rejected|...).
  // Global: el modal aparece en cualquier seccion, incluido el chat principal.
  const [paymentModal, setPaymentModal] = useState({
    open: false,
    variant: "success",
    title: "",
    message: "",
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get("payment");
    if (!payment) return;

    const messages = {
      success: {
        variant: "success",
        title: "¡Pago acreditado!",
        message:
          "Tu pago fue aprobado y los dias PREMIUM ya fueron acreditados a tu cuenta. ¡Gracias por tu compra!",
      },
      pending: {
        variant: "premium",
        title: "Pago pendiente",
        message:
          "Tu pago quedo pendiente de confirmacion. Los dias se acreditaran automaticamente cuando Pagadito confirme la transaccion.",
      },
      canceled: {
        variant: "error",
        title: "Pago cancelado",
        message: "Cancelaste el pago en Pagadito. No se cobro nada.",
      },
      rejected: {
        variant: "error",
        title: "Pago rechazado",
        message:
          "Pagadito rechazo el pago. Verifica los datos de tu tarjeta e intenta de nuevo.",
      },
      expired: {
        variant: "error",
        title: "Pago expirado",
        message: "La transaccion expiro antes de completarse. Intenta de nuevo.",
      },
      not_found: {
        variant: "error",
        title: "Pago no encontrado",
        message:
          "No pudimos identificar tu transaccion. Si ya pagaste, contacta a soporte con el numero de aprobacion de Pagadito.",
      },
      error: {
        variant: "error",
        title: "Error verificando el pago",
        message:
          "Hubo un problema confirmando tu pago con Pagadito. Si ya pagaste, contacta a soporte con el numero de aprobacion.",
      },
    };

    const info = messages[payment] || messages.error;
    setPaymentModal({ open: true, ...info });

    // Limpiar la URL para que el mensaje no reaparezca al recargar.
    params.delete("payment");
    params.delete("ern");
    const rest = params.toString();
    window.history.replaceState(
      {},
      "",
      window.location.pathname + (rest ? `?${rest}` : "")
    );

    // Si el pago fue aprobado, refrescar el estado premium de la sesion.
    if (payment === "success") {
      (async () => {
        try {
          const stored = getStoredSession();
          if (stored) {
            const updated = await refreshSession(stored);
            if (updated) setSession(updated);
          }
        } catch {
          // Si falla la recarga, el modal ya informa el exito del pago.
        }
      })();
    }
  }, []);

  useEffect(() => {
    function expireSession() {
      setSession(null);
      setSidebarOpen(false);
      setPage("chat");
    }
    window.addEventListener("threesixtybets:session-expired", expireSession);
    return () => window.removeEventListener("threesixtybets:session-expired", expireSession);
  }, []);

  async function signOut() {
    await signOutRequest(session);
    clearSession();
    setSession(null);
    setSidebarOpen(false);
    setAuthMode(null);
    setPage("dashboard");
  }

  // MODO INVITADO: sin cuenta. Dashboard con 2 picks gratis; chat/TV/stats
  // piden crear cuenta; pago requiere cuenta.
  const esInvitado = !!session?.user?.guest;

  function irAAuth() {
    clearSession();
    setSession(null);
    setSidebarOpen(false);
    setPage("dashboard");
  }

  function guardPage(p) {
    // Freemium: dashboard (2 picks + candados), chat (2 conversaciones, se
    // aplica dentro de Chat) y TV (1 minuto con contador, TVGratis). Solo
    // "stats" queda bloqueada en la navegacion.
    if (p === "stats" && hasAccessExpired(session.user)) {
      setPremiumBlocked(true);
      return;
    }
    setSidebarOpen(false);
    setPage(p);
  }

  // Sin sesion y sin enlace directo a login/registro: portada publica de
  // marcadores estilo SofaScore. No fuerza registro ni manda al dashboard.
  if (!session) {
    if (!authMode) return <Inicio />;
    return <Auth onAuth={handleAuth} initialMode={authMode} />;
  }

  return (
    <div className="app">
      <Sidebar
        open={sidebarOpen}
        close={() => setSidebarOpen(false)}
        page={page}
        setPage={guardPage}
        user={session.user}
      />
      {sidebarOpen && <div className="overlay" onClick={() => setSidebarOpen(false)} />}
      <main className="main">
        <Header openSidebar={() => setSidebarOpen(true)} user={session.user} onSignOut={signOut} page={page} />
        {page === "dashboard" && (
          <Dashboard
            session={session}
            onIrACreditos={() => {
              setSidebarOpen(false);
              setPage("credits");
            }}
          />
        )}
        {page === "chat" && (
          esInvitado ? (
            <ChatInvitado
              onIrAAuth={irAAuth}
              plans={PLANS}
              metodos={PAYMENT_METHODS}
            />
          ) : (
            <Chat session={session} />
          )
        )}
        {page === "tv" && (
          esInvitado ? (
            <NecesitaCuenta onIrAAuth={irAAuth} seccion="la TV en vivo" />
          ) : hasAccessExpired(session.user) ? (
            <TVGratis session={session} onIrACreditos={() => setPage("credits")} />
          ) : (
            <TV />
          )
        )}
        {page === "credits" && (
          esInvitado ? (
            <NecesitaCuenta onIrAAuth={irAAuth} seccion="comprar un plan" />
          ) : (
            <Credits session={session} onSessionRefresh={handleSessionRefresh} />
          )
        )}
        {page === "stats" && (
          esInvitado ? (
            <NecesitaCuenta onIrAAuth={irAAuth} seccion="las estadisticas" />
          ) : hasAccessExpired(session.user) ? (
            <SoloPremium onIrACreditos={() => setPage("credits")} />
          ) : (
            <Stats />
          )
        )}
        {page === "props" && <Props session={session} />}
        {page === "admin" && session.user.role === "admin" && <AdminKeys session={session} />}
        {page === "transactions" && (
          esInvitado ? (
            <NecesitaCuenta onIrAAuth={irAAuth} seccion="las transacciones" />
          ) : (
            <Transactions session={session} />
          )
        )}
      </main>

      {/* Barra inferior tipo app (solo movil): acceso directo a las 4
          secciones principales y "Mas" para el resto. */}
      <MobileTabBar
        page={page}
        setPage={guardPage}
        openMenu={() => setSidebarOpen(true)}
      />

      <Modal
        open={paymentModal.open}
        variant={paymentModal.variant}
        title={paymentModal.title}
        message={paymentModal.message}
        acceptLabel="Aceptar"
        onClose={() => setPaymentModal((m) => ({ ...m, open: false }))}
      />

      <Modal
        open={premiumBlocked}
        variant="premium"
        title="🔒 Accede a Premium"
        message="Tu periodo de acceso ha terminado. Para seguir usando el chat con IA, las estadisticas y la TV, paga con tarjeta desde $10 (15 días ≈ $0.67/día) o canjea un codigo:"
        acceptLabel="Entendido"
        onClose={() => { setPremiumBlocked(false); setPage("credits"); }}
      >
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {PLANS.map((plan) => (
            <div key={plan.price} style={{ flex: "1 1 100px", background: "#F3E6DE", border: "1px solid #B85C42", borderRadius: 10, padding: "12px", textAlign: "center" }}>
              <div style={{ color: "#B85C42", fontWeight: 800, fontSize: 20 }}>{plan.price}</div>
              <div style={{ color: "#241D20", fontSize: 13 }}>{plan.days}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {PAYMENT_METHODS.map((m) => (
            <div key={m.name} style={{ display: "flex", alignItems: "center", gap: 10, background: "#F3E6DE", border: "1px solid #F2DACD", borderRadius: 8, padding: "8px 10px" }}>
              <img src={m.icon} alt="" width={28} height={28} style={{ objectFit: "contain" }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ color: "#241D20", fontSize: 12, fontWeight: 700 }}>{m.name}</div>
                <div style={{ color: "#7E7176", fontSize: 11, overflowWrap: "anywhere" }}>{m.value}</div>
              </div>
            </div>
          ))}
        </div>
        <p style={{ margin: 0, color: "#7E7176", fontSize: 12, textAlign: "center" }}>
          Ya tienes un codigo? Ve a "Compra y canjeo" y ponlo para acreditar tus dias al instante.
        </p>
        <Confianza compacto />
      </Modal>
    </div>
  );
}

export default App;
