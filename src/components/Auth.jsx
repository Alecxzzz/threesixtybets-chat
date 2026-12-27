import { useEffect, useState } from "react";
import {
  clearGoogleParams,
  completeGoogleLogin,
  getGoogleAuthUrl,
  saveSession,
  signIn,
  signUp,
} from "../services/api";
import ThemeSwitch from "./ThemeSwitch";

function Auth({ onAuth, initialMode = "signin" }) {
  const [mode, setMode] = useState(initialMode === "signup" ? "signup" : "signin");
  const [form, setForm] = useState({
    username: "",
    password: "",
    redeemCode: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isSignUp = mode === "signup";

  // Vuelta de Google: el backend redirige a /?google_token=... (exito) o
  // /?google_error=... (fallo). Aqui se canjea el token y se abre la sesion.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("google_token");
    const googleError = params.get("google_error");

    if (googleError) {
      const mensajes = {
        no_config: "El inicio con Google no esta configurado en el servidor.",
        state: "La sesion de Google expiro. Intenta de nuevo.",
        token: "Google no devolvio un token valido. Intenta de nuevo.",
        userinfo: "No se pudo leer tu perfil de Google. Intenta de nuevo.",
        email: "Tu cuenta de Google no tiene un email disponible.",
        cuenta: "No se pudo abrir tu cuenta. Intenta de nuevo.",
        access_denied: "Cancelaste el inicio con Google.",
      };
      setError(mensajes[googleError] || "No se pudo iniciar sesion con Google.");
      clearGoogleParams();
      return;
    }

    if (!token) return;

    let vigente = true;
    setLoading(true);
    completeGoogleLogin(token)
      .then((session) => {
        if (!vigente) return;
        clearGoogleParams();
        onAuth(session);
      })
      .catch((err) => {
        if (!vigente) return;
        clearGoogleParams();
        setError(err.message || "No se pudo completar el inicio con Google.");
      })
      .finally(() => {
        if (vigente) setLoading(false);
      });

    return () => {
      vigente = false;
    };
    // Solo al montar: el token de la URL se consume una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function signInGoogle() {
    setError("");
    window.location.href = getGoogleAuthUrl();
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setError("");
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
  }

  async function submit(e) {
    e.preventDefault();

    const username = form.username.trim();
    const password = form.password;
    const redeemCode = form.redeemCode.trim().toUpperCase();

    if (!username || !password) {
      setError("Completa todos los campos.");
      return;
    }

    if (isSignUp) {
      // Misma politica que el backend (security.validar_password).
      if (password.length < 12) {
        setError("La contrasena debe tener al menos 12 caracteres.");
        return;
      }
      if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        setError("La contrasena debe mezclar letras y numeros.");
        return;
      }
    } else if (!password) {
      setError("Escribe tu contrasena.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      if (isSignUp) {
        const session = await signUp({ name: username, password, redeemCode });
        saveSession(session);
        onAuth(session);
        return;
      }

      const session = await signIn({ username, password });
      saveSession(session);
      onAuth(session);
    } catch (err) {
      setError(err.message || "No se pudo completar la autenticacion.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-theme">
        <ThemeSwitch />
      </div>
      <section className="auth-panel">
        <div className="auth-copy">
          <img className="auth-logo" src="/logo.png" alt="3SIXTYBETS AI" />
          <p className="auth-kicker">3SIXTYBETS AI</p>
          <h1>{isSignUp ? "Crea tu cuenta" : "Bienvenido de vuelta"}</h1>
          <p>
            Crea tu cuenta gratis con usuario y contraseña. Incluye picks del
            día, chats gratis cada día y una prueba de TV. Sin pagos para empezar.
          </p>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <div className="auth-tabs" aria-label="Authentication mode">
            <button
              type="button"
              className={!isSignUp ? "active" : ""}
              onClick={() => switchMode("signin")}
            >
              Sign in
            </button>
            <button
              type="button"
              className={isSignUp ? "active" : ""}
              onClick={() => switchMode("signup")}
            >
              Sign up
            </button>
          </div>

          <label>
            Usuario
            <input
              value={form.username}
              onChange={(e) => updateField("username", e.target.value)}
              autoComplete="username"
              placeholder="Usuario"
            />
          </label>

          <label>
            Contrasena
            <input
              type="password"
              value={form.password}
              onChange={(e) => updateField("password", e.target.value)}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              placeholder={isSignUp ? "Minimo 12 caracteres, letras y numeros" : "Tu contrasena"}
            />
          </label>

          {isSignUp && (
            <label>
              Codigo de canjeo (opcional)
              <input
                value={form.redeemCode}
                onChange={(e) => updateField("redeemCode", e.target.value)}
                autoComplete="off"
                placeholder="SIXTYBETS-XXXX-XXXX"
              />
              <span className="auth-hint">
                Usa al menos 12 caracteres, con letras y numeros. Sin codigo
                entras GRATIS con picks limitados. Con codigo, tu membresia se
                activa de una.
              </span>
            </label>
          )}

          {error && <p className="auth-error">{error}</p>}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? "Procesando..." : isSignUp ? "Crear cuenta" : "Entrar"}
          </button>

          <div className="auth-divider">
            <span>o</span>
          </div>

          <button
            className="auth-google"
            type="button"
            onClick={signInGoogle}
            disabled={loading}
          >
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path
                fill="#B85C42"
                d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"
              />
              <path
                fill="#B85C42"
                d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
              />
              <path
                fill="#6F8F7A"
                d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
              />
              <path
                fill="#B85C42"
                d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.2 4.2-4 5.5l6.3 5.3C41.2 35.5 44 30.2 44 24c0-1.3-.1-2.6-.4-3.9z"
              />
            </svg>
            Continuar con Google
          </button>

          {/* Al registrarte aceptas las condiciones: los enlaces deben estar
              SIEMPRE visibles antes de crear la cuenta. */}
          <p className="auth-legal" style={{ marginTop: 12, fontSize: 11.5, color: "#7E7176", textAlign: "center", lineHeight: 1.5 }}>
            Al continuar aceptas los{" "}
            <a href="/terminos" style={{ color: "#6F8F7A" }}>Términos y Condiciones</a>{" "}
            y la{" "}
            <a href="/privacidad" style={{ color: "#6F8F7A" }}>Política de Privacidad</a>.
            Solo para mayores de 18 años.
          </p>
        </form>
      </section>
    </main>
  );
}

export default Auth;
