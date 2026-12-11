import { useEffect, useState } from "react";

interface SplashScreenProps {
  onComplete: () => void;
}

const BOOT_STEPS = [
  "Cargando identidad corporativa y tokens de taller...",
  "Verificando sesión segura (HttpOnly + CSRF)...",
  "Sincronizando saldos de inventario y kardex...",
  "Conectando tablero de taller y cola SUNAT...",
];

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [progress, setProgress] = useState(14);
  const [stepIdx, setStepIdx] = useState(0);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const timers = [
      window.setTimeout(() => {
        setProgress(42);
        setStepIdx(1);
      }, 320),
      window.setTimeout(() => {
        setProgress(74);
        setStepIdx(2);
      }, 680),
      window.setTimeout(() => {
        setProgress(100);
        setStepIdx(3);
      }, 1050),
      window.setTimeout(() => {
        setExiting(true);
      }, 1350),
      window.setTimeout(() => {
        onComplete();
      }, 1780),
    ];

    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [onComplete]);

  return (
    <div
      className={`pm-splash ${exiting ? "pm-splash--exiting" : ""}`}
      role="status"
      aria-live="polite"
    >
      <div className="pm-splash__card">
        <div className="pm-splash__badge">
          <span className="pm-splash__spinner" />
          ERP Automotriz · Taller &amp; SUNAT
        </div>

        <div className="pm-splash__banner-wrap">
          <img
            src="/brand/banner.webp"
            alt="Paomar Motor's E.I.R.L. — Venta de Lubricantes, Repuestos y Reparación de Motores"
            className="pm-splash__banner"
          />
        </div>

        <div className="pm-splash__progress" aria-label="Progreso de inicio">
          <div className="pm-splash__progress-bar" style={{ width: `${progress}%` }} />
        </div>

        <p className="pm-splash__step">{BOOT_STEPS[stepIdx]}</p>

        <div className="pm-splash__meta">
          <span>Core Rust · Worker Go · PostgreSQL</span>
          <span className="tabular-nums">{progress}%</span>
        </div>
      </div>
    </div>
  );
}
