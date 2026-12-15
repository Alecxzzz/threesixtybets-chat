import { useEffect, useState } from "react";

/**
 * Switch de modo claro / oscuro. Guarda la eleccion en localStorage para que
 * se mantenga al recargar y entre sesiones. Se usa en el header y en Auth.
 */
export default function ThemeSwitch() {
  const [dark, setDark] = useState(
    () => document.documentElement.dataset.theme === "dark"
  );

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try {
      localStorage.setItem("tsb_theme", dark ? "dark" : "light");
    } catch {
      // Sin almacenamiento: el tema dura solo esta visita.
    }
  }, [dark]);

  return (
    <button
      type="button"
      className="theme-switch"
      role="switch"
      aria-checked={dark}
      aria-label={dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      title={dark ? "Modo claro" : "Modo oscuro"}
      onClick={() => setDark((v) => !v)}
    >
      <span className="theme-switch-icon theme-switch-icon--sol" aria-hidden="true">☀</span>
      <span className="theme-switch-icon theme-switch-icon--luna" aria-hidden="true">☾</span>
    </button>
  );
}
