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
import { clearSession, getStoredSession, signOut as signOutRequest, refreshSession } from "./services/api";
import { sendChatMessage } from "./services/api";
import Message from "./components/Message";
import Input from "./components/Input";
import LiveScoresWidget from "./components/LiveScoresWidget";
import InstalarApp from "./components/InstalarApp";
import EstadisticasFutbol from "./components/EstadisticasFutbol";

const PLANS = [
  { price: "$10", days: "15 dias" },
  { price: "$15", days: "30 dias" },
  { price: "$25", days: "60 dias" },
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
      <h2 style={{ margin: 0, color: "#ececec" }}>Función exclusiva de Premium</h2>
      <p style={{ margin: 0, color: "#8b95a1", maxWidth: 420 }}>
        Esta sección (chat ilimitado, TV en vivo y estadisticas) es solo para
        miembros Premium. Desbloqueala pagando con tarjeta o canjeando un codigo.
      </p>
      <button
        type="button"
        onClick={onIrACreditos}
        style={{
          marginTop: 6, padding: "12px 22px", border: "1px solid #4ade80",
          borderRadius: 10, background: "rgba(74, 222, 128, 0.12)", color: "#4ade80",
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
      <h2 style={{ margin: 0, color: "#ececec" }}>Crea tu cuenta gratis</h2>
      <p style={{ margin: 0, color: "#8b95a1", maxWidth: 420 }}>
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
          marginTop: 6, padding: "12px 22px", border: "1px solid #4ade80",
          borderRadius: 10, background: "rgba(74, 222, 128, 0.12)", color: "#4ade80",
          fontWeight: 800, fontSize: 14, cursor: "pointer",
        }}
      >
        Crear cuenta / Iniciar sesion
      </button>
    </div>
  );
}

// CHAT DE INVITADO: 2 mensajes gratis (persistente en el navegador). Al
// agotarse, se muestra el panel de precios y el acceso a crear cuenta.
const GUEST_CHAT_MAX = 2;
const GUEST_CHAT_KEY = "guest_chat_count";

function chatInvitadoUsados() {
  try {
    return Number(localStorage.getItem(GUEST_CHAT_KEY) || 0);
  } catch {
    return 0;
  }
}

function PanelPrecios({ onIrAAuth, plans, metodos }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      gap: 14, padding: 24, maxWidth: 560, margin: "0 auto", textAlign: "center",
    }}>
      <div style={{ fontSize: 44 }}>🔒</div>
      <h2 style={{ margin: 0, color: "#ececec" }}>Agotaste tus 2 chats gratis</h2>
      <p style={{ margin: 0, color: "#8b95a1" }}>
        Crea tu cuenta (solo nombre de usuario) para seguir chateando, o
        desbloquea Premium con uno de estos planes:
      </p>
      <button
        type="button"
        onClick={onIrAAuth}
        style={{
          padding: "12px 22px", border: "1px solid #4ade80",
          borderRadius: 10, background: "rgba(74, 222, 128, 0.12)", color: "#4ade80",
          fontWeight: 800, fontSize: 14, cursor: "pointer",
        }}
      >
        👤 Crear cuenta / Iniciar sesion
      </button>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", width: "100%" }}>
        {plans.map((plan) => (
          <div key={plan.price} style={{ flex: "1 1 100px", background: "#1c1510", border: "1px solid #78550f", borderRadius: 10, padding: "12px", textAlign: "center" }}>
            <div style={{ color: "#fbbf24", fontWeight: 800, fontSize: 20 }}>{plan.price}</div>
            <div style={{ color: "#cbd5e1", fontSize: 13 }}>{plan.days}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%" }}>
        {metodos.map((m) => (
          <div key={m.name} style={{ display: "flex", gap: 10, background: "#1c1510", border: "1px solid #3a2f10", borderRadius: 8, padding: "8px 10px" }}>
            <img src={m.icon} alt="" width={28} height={28} style={{ objectFit: "contain" }} />
            <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
              <div style={{ color: "#e6edf3", fontSize: 12, fontWeight: 700 }}>{m.name}</div>
              <div style={{ color: "#8b95a1", fontSize: 11, overflowWrap: "anywhere" }}>{m.value}</div>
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
      text: "Hola! Puedes probar el chat con la IA 2 veces gratis. Escribeme un partido o pregunta deportiva y te doy el analisis.",
    },
  ]);
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const agotado = usados >= GUEST_CHAT_MAX;

  async function send(text) {
    const msg = text.trim();
    if (!msg || loading) return;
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
    try {
      localStorage.setItem(GUEST_CHAT_KEY, String(n));
    } catch {}
    setUsados(n);
    setLoading(false);
  }

  if (agotado) {
    return <PanelPrecios onIrAAuth={onIrAAuth} plans={plans} metodos={metodos} />;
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
        <p className="auth-hint" style={{ textAlign: "center", margin: "4px 0" }}>
          Chats gratis restantes: {GUEST_CHAT_MAX - usados} de {GUEST_CHAT_MAX}
        </p>
      </div>
      <div className="composer">
        <Input value={value} setValue={setValue} onSend={send} loading={loading} />
      </div>
    </section>
  );
}

// TV gratis: 1 minuto de visualizacion total por cuenta (persistente,
// no se resetea recargando), con contador visible; luego paywall.
const TV_FREE_MS = 60_000;

function obtenerTiempoGratisTV() {
  try {
    const first = Number(localStorage.getItem("tv_free_first_visit") || 0);
    if (!first) {
      localStorage.setItem("tv_free_first_visit", String(Date.now()));
      return TV_FREE_MS;
    }
    return Math.max(TV_FREE_MS - (Date.now() - first), 0);
  } catch {
    return TV_FREE_MS;
  }
}

function formatSegundos(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function TVGratis({ onIrACreditos }) {
  const [restante, setRestante] = useState(obtenerTiempoGratisTV);

  useEffect(() => {
    if (restante <= 0) return undefined;
    const id = setInterval(() => setRestante(obtenerTiempoGratisTV()), 1000);
    return () => clearInterval(id);
  }, [restante > 0]);

  if (restante <= 0) {
    return <SoloPremium onIrACreditos={onIrACreditos} />;
  }

  return (
    <div style={{
      position: "relative", flex: 1, minHeight: 0,
      display: "flex", flexDirection: "column", minWidth: 0,
    }}>
      <TV />
      <div
        style={{
          position: "absolute", top: 12, right: 16, zIndex: 30, pointerEvents: "none",
          background: "rgba(0,0,0,0.78)", border: "1px solid #facc15",
          borderRadius: 10, padding: "8px 14px", color: "#facc15",
          fontWeight: 800, fontSize: 14, textAlign: "center",
        }}
      >
        ⏳ Vista gratuita: {formatSegundos(restante)}
        <div style={{ fontWeight: 400, fontSize: 11, color: "#cbd5e1", marginTop: 2 }}>
          Al terminar necesitas Premium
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

  function handleAuth(nextSession) {
    setSession(nextSession);
    setPage("dashboard");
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

  if (!session) {
    return <Auth onAuth={handleAuth} />;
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
        <Header openSidebar={() => setSidebarOpen(true)} user={session.user} onSignOut={signOut} />
        {page === "dashboard" && (
          <>
            <Dashboard
              session={session}
              onIrACreditos={() => {
                setSidebarOpen(false);
                setPage("credits");
              }}
            />
            {/* Aviso unico por dispositivo: usar la web como app (PWA). */}
            <InstalarApp />
          </>
        )}
        {page === "chat" && (
          esInvitado ? (
            <ChatInvitado
              onIrAAuth={irAAuth}
              plans={PLANS}
              metodos={PAYMENT_METHODS}
            />
          ) : hasAccessExpired(session.user) ? (
            <SoloPremium onIrACreditos={() => setPage("credits")} />
          ) : (
            <Chat session={session} />
          )
        )}
        {page === "tv" && (
          esInvitado ? (
            <NecesitaCuenta onIrAAuth={irAAuth} seccion="la TV en vivo" />
          ) : hasAccessExpired(session.user) ? (
            <TVGratis onIrACreditos={() => setPage("credits")} />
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
        {page === "futbol" && (
          <EstadisticasFutbol />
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
        message="Tu periodo de acceso ha terminado. Para seguir usando los modelos de IA, ver estadisticas y la TV, canjea un codigo o compra un plan:"
        acceptLabel="Entendido"
        onClose={() => { setPremiumBlocked(false); setPage("credits"); }}
      >
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {PLANS.map((plan) => (
            <div key={plan.price} style={{ flex: "1 1 100px", background: "#1c1510", border: "1px solid #78550f", borderRadius: 10, padding: "12px", textAlign: "center" }}>
              <div style={{ color: "#fbbf24", fontWeight: 800, fontSize: 20 }}>{plan.price}</div>
              <div style={{ color: "#cbd5e1", fontSize: 13 }}>{plan.days}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {PAYMENT_METHODS.map((m) => (
            <div key={m.name} style={{ display: "flex", alignItems: "center", gap: 10, background: "#1c1510", border: "1px solid #3a2f10", borderRadius: 8, padding: "8px 10px" }}>
              <img src={m.icon} alt="" width={28} height={28} style={{ objectFit: "contain" }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ color: "#e6edf3", fontSize: 12, fontWeight: 700 }}>{m.name}</div>
                <div style={{ color: "#8b95a1", fontSize: 11, overflowWrap: "anywhere" }}>{m.value}</div>
              </div>
            </div>
          ))}
        </div>
        <p style={{ margin: 0, color: "#8b95a1", fontSize: 12, textAlign: "center" }}>
          Ya tienes un codigo? Ve a "Compra y canjeo" y ponlo para acreditar tus dias al instante.
        </p>
      </Modal>
    </div>
  );
}

export default App;
