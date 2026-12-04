import React, { useState, useRef, useEffect, useCallback } from "react";
import * as faceapi from "@vladmandic/face-api";

// ── Tipos ────────────────────────────────────────────────────────────────────
export interface SessionAuth {
  analyst:     string;
  matricula:   string;
  corp:        string;
  caseId:      string;
  pin:         string;
  timestamp:   string;
  sessionHash: string;
  faceCapture: string;  // base64 JPEG frame
  faceMatch?:  number;  // distancia euclidiana contra el rostro registrado
}

interface AuditEntry {
  action: string;
  analyst: string;
  caseId: string;
  timestamp: string;
  hash: string;
  ip?: string;
  ua?: string;
}

// ── Config del motor de reconocimiento facial (client-side, TensorFlow.js) ─────
const FACE_MODEL_URL = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model";
// Umbral de coincidencia: distancia euclidiana entre descriptores de 128D.
// <= MATCH_THRESHOLD  => misma persona (APROBADO). Mas bajo = mas estricto.
const MATCH_THRESHOLD = 0.6;

// ── Helpers ──────────────────────────────────────────────────────────────────
async function sha256Hex(data: string): Promise<string> {
  const buf = new TextEncoder().encode(data);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generatePin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function sendAuditLog(entry: AuditEntry): Promise<void> {
  try {
    await fetch("/api/audit-log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    });
  } catch {
    // Non-blocking — best-effort delivery
  }
}

// ── Enrolamiento facial (plantilla biometrica en localStorage) ─────────────────
// Guardamos el descriptor de 128D vinculado a la matricula. NO guardamos la foto
// como identidad: el vector matematico es la plantilla biometrica.
const faceKey = (m: string) => `santi_face_${m.trim().toUpperCase()}`;

function loadEnrolledFace(matricula: string): Float32Array | null {
  try {
    const raw = localStorage.getItem(faceKey(matricula));
    if (!raw) return null;
    const arr = JSON.parse(raw) as number[];
    if (!Array.isArray(arr) || arr.length !== 128) return null;
    return new Float32Array(arr);
  } catch {
    return null;
  }
}

function saveEnrolledFace(matricula: string, descriptor: Float32Array): void {
  localStorage.setItem(faceKey(matricula), JSON.stringify(Array.from(descriptor)));
}

// ── CSS ───────────────────────────────────────────────────────────────────────
if (typeof document !== "undefined" && !document.getElementById("santi-auth-css")) {
  const s = document.createElement("style");
  s.id = "santi-auth-css";
  s.textContent = `
    @keyframes auth-scan {
      0%   { top: 0%; opacity: 0.9; }
      90%  { opacity: 0.9; }
      100% { top: 100%; opacity: 0; }
    }
    @keyframes iris-ring   { from { transform: rotate(0deg); }   to { transform: rotate(360deg); } }
    @keyframes iris-ring-r { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
    @keyframes pulse-ok    { 0%,100% { box-shadow: 0 0 0 0 rgba(0,255,150,0.5);} 50% { box-shadow: 0 0 0 10px rgba(0,255,150,0);} }
    .auth-scan-line {
      position: absolute; left: 0; width: 100%; height: 3px;
      background: linear-gradient(90deg, transparent, #00ffcc, transparent);
      animation: auth-scan 2.4s linear infinite;
      pointer-events: none; z-index: 5;
    }
    .iris-ring-1 { position: absolute; border-radius: 50%; border: 1.5px dashed rgba(0,255,200,0.35); animation: iris-ring 8s linear infinite; }
    .iris-ring-2 { position: absolute; border-radius: 50%; border: 1px solid rgba(200,168,75,0.25); animation: iris-ring-r 5s linear infinite; }
  `;
  document.head.appendChild(s);
}

// ── Componente ────────────────────────────────────────────────────────────────
interface Props {
  onAuthenticated: (session: SessionAuth) => void;
}

const CORPS = [
  "SSPC", "GN (Guardia Nacional)", "SEDENA", "SEMAR",
  "FGR", "FGJ", "SSC", "CNPJ", "DIF", "Interpol MX",
  "Otra corporación",
];

type Step = "form" | "camera" | "result";
type ResultState = { ok: boolean; mode: "register" | "verify"; distance: number | null; reason: string } | null;

export const AuthBiometrico: React.FC<Props> = ({ onAuthenticated }) => {
  const [analyst,   setAnalyst]   = useState("");
  const [matricula, setMatricula] = useState("");
  const [corp,      setCorp]      = useState("SSPC");
  const [caseId,    setCaseId]    = useState("");

  const [step, setStep] = useState<Step>("form");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [faceLive, setFaceLive] = useState(false);      // hay un rostro en el encuadre ahora
  const [mode, setMode] = useState<"register" | "verify">("register");
  const [result, setResult] = useState<ResultState>(null);

  const [modelsReady, setModelsReady] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);

  const [session, setSession] = useState<SessionAuth | null>(null);

  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const loopRef   = useRef<number | null>(null);

  // Carga de modelos de IA facial (una sola vez)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await faceapi.nets.tinyFaceDetector.loadFromUri(FACE_MODEL_URL);
        await faceapi.nets.faceLandmark68Net.loadFromUri(FACE_MODEL_URL);
        await faceapi.nets.faceRecognitionNet.loadFromUri(FACE_MODEL_URL);
        if (!cancelled) setModelsReady(true);
      } catch (e: any) {
        if (!cancelled) setModelsError(e?.message || "No se pudieron cargar los modelos faciales");
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const stopCamera = useCallback(() => {
    if (loopRef.current) { clearInterval(loopRef.current); loopRef.current = null; }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const detectorOpts = () => new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 320, height: 240 },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      // Bucle de deteccion en vivo: enciende el indicador cuando hay rostro
      if (loopRef.current) clearInterval(loopRef.current);
      loopRef.current = window.setInterval(async () => {
        if (!videoRef.current || !modelsReady) return;
        try {
          const det = await faceapi.detectSingleFace(videoRef.current, detectorOpts());
          setFaceLive(!!det);
        } catch { /* ignore frame errors */ }
      }, 600);
    } catch (err: any) {
      setCameraError(`Sin acceso a la cámara: ${err?.message || err}. Conecta/permite una cámara para continuar.`);
    }
  };

  const handleFormSubmit = () => {
    if (analyst.trim().length < 3)   { alert("Nombre del analista requerido (mín. 3 caracteres)."); return; }
    if (matricula.trim().length < 3) { alert("Matrícula requerida (mín. 3 caracteres)."); return; }
    if (caseId.trim().length < 4)    { alert("ID del caso requerido (mín. 4 caracteres)."); return; }
    if (!modelsReady)                { alert("El motor de reconocimiento facial aún se está cargando. Espera unos segundos."); return; }
    // ¿Esta matrícula ya tiene rostro registrado? -> verificar; si no -> registrar
    setMode(loadEnrolledFace(matricula) ? "verify" : "register");
    setResult(null);
    setStep("camera");
    setTimeout(startCamera, 300);
  };

  // Captura el frame, extrae el descriptor facial y REGISTRA o VERIFICA
  const captureAndProcess = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    setBusy(true);
    try {
      const detection = await faceapi
        .detectSingleFace(videoRef.current, detectorOpts())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        setResult({ ok: false, mode, distance: null,
          reason: "No se detectó un rostro. Mejora la iluminación y centra tu cara en el recuadro." });
        setStep("result");
        setBusy(false);
        return;
      }

      // Snapshot JPEG real del frame (para evidencia/auditoría)
      const ctx = canvasRef.current.getContext("2d")!;
      canvasRef.current.width  = videoRef.current.videoWidth  || 320;
      canvasRef.current.height = videoRef.current.videoHeight || 240;
      ctx.drawImage(videoRef.current, 0, 0);
      const faceCapture = canvasRef.current.toDataURL("image/jpeg", 0.7);

      const descriptor = detection.descriptor as Float32Array;

      if (mode === "register") {
        // ── ENROLAMIENTO ──
        saveEnrolledFace(matricula, descriptor);
        stopCamera();
        await finalizeAuth(faceCapture, 0, "register");
      } else {
        // ── VERIFICACIÓN ──
        const enrolled = loadEnrolledFace(matricula);
        if (!enrolled) {
          setResult({ ok: false, mode, distance: null, reason: "No hay rostro registrado para esta matrícula." });
          setStep("result");
          setBusy(false);
          return;
        }
        const distance = faceapi.euclideanDistance(enrolled, descriptor);
        if (distance <= MATCH_THRESHOLD) {
          stopCamera();
          await finalizeAuth(faceCapture, distance, "verify");
        } else {
          // ACCESO DENEGADO — auditar intento fallido
          const ts = new Date().toISOString();
          const hash = await sha256Hex(`DENY|${analyst}|${matricula}|${caseId}|${ts}|${distance}`);
          await sendAuditLog({ action: "ACCESO_DENEGADO_BIOMETRICO",
            analyst: `${analyst} [${matricula}] ${corp}`, caseId, timestamp: ts, hash, ua: navigator.userAgent });
          setResult({ ok: false, mode, distance,
            reason: "El rostro no coincide con la identidad registrada para esta matrícula." });
          setStep("result");
          setBusy(false);
        }
      }
    } catch (e: any) {
      setResult({ ok: false, mode, distance: null, reason: `Error de procesamiento: ${e?.message || e}` });
      setStep("result");
      setBusy(false);
    }
  };

  // Genera PIN + hash + auditoría y entrega la sesión al sistema
  const finalizeAuth = async (faceCapture: string, distance: number, which: "register" | "verify") => {
    const ts     = new Date().toISOString();
    const newPin = generatePin();
    const hash   = await sha256Hex(`${analyst}|${matricula}|${corp}|${caseId}|${ts}|${newPin}|${faceCapture.slice(0, 64)}`);

    await sendAuditLog({
      action:    which === "register" ? "REGISTRO_BIOMETRICO" : "LOGIN_BIOMETRICO_OK",
      analyst:   `${analyst} [${matricula}] ${corp}`,
      caseId, timestamp: ts, hash, ua: navigator.userAgent,
    });

    const sess: SessionAuth = {
      analyst, matricula, corp, caseId,
      pin: newPin, timestamp: ts, sessionHash: hash,
      faceCapture, faceMatch: distance,
    };

    console.info(`[SANTI NEXUS] ${which === "register" ? "Rostro registrado" : "Identidad verificada"} — ${analyst} [${matricula}] ${corp}. Distancia: ${distance.toFixed(4)}. Hash: ${hash.slice(0,16)}…`);

    setSession(sess);
    setResult({ ok: true, mode: which, distance, reason: which === "register" ? "Rostro registrado y acceso concedido." : "Identidad verificada." });
    setStep("result");
    setBusy(false);
    // Deja ver el "APROBADO" un momento y entra al sistema
    setTimeout(() => onAuthenticated(sess), 1400);
  };

  // ── RENDER ────────────────────────────────────────────────────────────────
  const containerStyle: React.CSSProperties = {
    height: "100vh", display: "flex", flexDirection: "column",
    alignItems: "center", justifyContent: "center",
    backgroundColor: "#020810", color: "#e0ffe8", fontFamily: "monospace",
  };

  // ── Paso 1: formulario ──
  if (step === "form") {
    return (
      <div style={containerStyle}>
        <div style={{ position: "relative", width: 220, height: 220, marginBottom: 28, flexShrink: 0 }}>
          <div className="iris-ring-1" style={{ inset: 0 }} />
          <div className="iris-ring-2" style={{ inset: 16 }} />
          <div className="iris-ring-1" style={{ inset: 32, animationDuration: "12s" }} />
          <div style={{
            position: "absolute", inset: 56, borderRadius: "50%",
            background: "radial-gradient(circle, rgba(0,255,200,0.08) 0%, rgba(0,255,200,0.02) 100%)",
            border: "2px solid rgba(0,255,200,0.5)",
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40,
          }}>
            🫆 👁️ 🔐
          </div>
        </div>

        <h2 style={{ letterSpacing: "3px", color: "#00ffcc", marginBottom: 4, fontSize: 13 }}>
          BÓVEDA BIOMÉTRICA — SANTI NEXUS
        </h2>
        <p style={{ color: "#3a6a5a", fontSize: 9, letterSpacing: "2px", marginBottom: 8 }}>
          RECONOCIMIENTO FACIAL · AUDITORÍA INMUTABLE · ZERO-TRUST
        </p>
        <p style={{
          fontSize: 9, letterSpacing: "1px", marginBottom: 20,
          color: modelsError ? "#ff6d00" : modelsReady ? "#00e676" : "#c8a84b",
        }}>
          {modelsError ? `⚠️ Motor facial: ${modelsError}`
            : modelsReady ? "● Motor de reconocimiento facial listo"
            : "◌ Cargando motor de reconocimiento facial…"}
        </p>

        <div style={{ width: "100%", maxWidth: 360, display: "flex", flexDirection: "column", gap: 10 }}>
          <input value={analyst} onChange={(e) => setAnalyst(e.target.value)}
            placeholder="Nombre completo del Analista" style={inputStyle} />
          <div style={{ display: "flex", gap: 8 }}>
            <input value={matricula} onChange={(e) => setMatricula(e.target.value)}
              placeholder="Matrícula / Placa (ej: SSPC-4721)" style={{ ...inputStyle, flex: 1 }} />
            <select value={corp} onChange={(e) => setCorp(e.target.value)}
              style={{ ...inputStyle, flex: 1, cursor: "pointer", backgroundImage: "none" }}>
              {CORPS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <input value={caseId} onChange={(e) => setCaseId(e.target.value)}
            placeholder="ID del Caso (ej: EXP-2026-0042)" style={inputStyle} />

          {matricula.trim().length >= 3 && (
            <p style={{ fontSize: 9, color: loadEnrolledFace(matricula) ? "#00e5ff" : "#c8a84b", margin: 0 }}>
              {loadEnrolledFace(matricula)
                ? "🔎 Matrícula con rostro registrado → se VERIFICARÁ tu identidad."
                : "🆕 Matrícula nueva → se REGISTRARÁ tu rostro en este equipo."}
            </p>
          )}

          <button onClick={handleFormSubmit} style={btnStyle("#00ffcc")}>
            INICIAR VERIFICACIÓN BIOMÉTRICA →
          </button>
        </div>
        <p style={{ marginTop: 16, fontSize: 8, color: "#2a4a3a", textAlign: "center", maxWidth: 340 }}>
          El reconocimiento corre localmente en tu equipo. Cada acceso genera un hash SHA-256 y queda auditado.
          La plantilla facial (vector 128D) queda vinculada a la matrícula.
        </p>
      </div>
    );
  }

  // ── Paso 2: cámara ──
  if (step === "camera") {
    return (
      <div style={containerStyle}>
        <h2 style={{ color: "#00ffcc", fontSize: 12, letterSpacing: "3px", marginBottom: 6 }}>
          {mode === "register" ? "REGISTRO FACIAL" : "VERIFICACIÓN DE IDENTIDAD"}
        </h2>
        <p style={{ color: "#4a8a6a", fontSize: 9, marginBottom: 12 }}>
          Analista: <strong style={{ color: "#c8a84b" }}>{analyst}</strong> · Caso: <strong style={{ color: "#c8a84b" }}>{caseId}</strong>
        </p>

        {cameraError ? (
          <div style={{ padding: 16, border: "1px solid #ff174440", borderRadius: 8, color: "#ff6d00", fontSize: 10, maxWidth: 360, textAlign: "center" }}>
            ⚠️ {cameraError}
            <br />
            <button onClick={startCamera} style={{ ...btnStyle("#ff6d00"), marginTop: 12, fontSize: 9 }}>
              REINTENTAR CÁMARA
            </button>
          </div>
        ) : (
          <>
            <div style={{ position: "relative", borderRadius: 12, overflow: "hidden",
              border: `2px solid ${faceLive ? "rgba(0,255,150,0.8)" : "rgba(0,255,200,0.4)"}`,
              animation: faceLive ? "pulse-ok 1.6s ease-in-out infinite" : "none" }}>
              <div className="iris-ring-1" style={{ inset: "10%", zIndex: 6, pointerEvents: "none" }} />
              <div className="iris-ring-2" style={{ inset: "20%", zIndex: 6, pointerEvents: "none" }} />
              {busy && <div className="auth-scan-line" />}
              <video ref={videoRef} muted playsInline
                style={{ width: 320, height: 240, display: "block", filter: "brightness(0.95) contrast(1.05)" }} />
            </div>
            <p style={{ fontSize: 10, marginTop: 8, color: faceLive ? "#00e676" : "#c8a84b", letterSpacing: "1px" }}>
              {faceLive ? "✅ Rostro detectado" : "◌ Acerca y centra tu rostro…"}
            </p>
          </>
        )}

        <canvas ref={canvasRef} style={{ display: "none" }} />

        {!cameraError && (
          <button onClick={captureAndProcess} disabled={busy || !faceLive}
            style={{ ...btnStyle(faceLive ? "#00ffcc" : "#2a4a3a"), marginTop: 12, width: 320,
              cursor: busy || !faceLive ? "not-allowed" : "pointer", opacity: busy || !faceLive ? 0.6 : 1 }}>
            {busy ? "⏳ PROCESANDO BIOMETRÍA…"
              : mode === "register" ? "🫆 REGISTRAR MI ROSTRO" : "👁️ VERIFICAR IDENTIDAD"}
          </button>
        )}
        <button onClick={() => { stopCamera(); setStep("form"); }}
          style={{ ...btnStyle("#4a8a6a"), marginTop: 8, width: 320, fontSize: 9 }}>
          ← Volver
        </button>
      </div>
    );
  }

  // ── Paso 3: resultado (APROBADO / DENEGADO) ──
  if (step === "result" && result && !result.ok) {
    return (
      <div style={containerStyle}>
        <div style={{
          width: 120, height: 120, borderRadius: "50%", marginBottom: 20,
          border: "3px solid #ff1744", display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 54, background: "rgba(255,23,68,0.08)",
        }}>⛔</div>
        <h2 style={{ color: "#ff1744", letterSpacing: "4px", fontSize: 18, margin: 0 }}>ACCESO DENEGADO</h2>
        <p style={{ color: "#ff8a80", fontSize: 11, marginTop: 10, maxWidth: 360, textAlign: "center" }}>
          {result.reason}
        </p>
        {result.distance != null && (
          <p style={{ color: "#6a2a2a", fontSize: 9, marginTop: 6 }}>
            Distancia facial: <code style={{ color: "#ff8a80" }}>{result.distance.toFixed(4)}</code> · Umbral: {MATCH_THRESHOLD}
          </p>
        )}
        <p style={{ color: "#4a2a2a", fontSize: 8, marginTop: 4 }}>Intento registrado en la auditoría.</p>
        <button onClick={() => { setResult(null); setStep("camera"); setTimeout(startCamera, 200); }}
          style={{ ...btnStyle("#ff6d00"), marginTop: 20, width: 280 }}>
          REINTENTAR
        </button>
        <button onClick={() => { setResult(null); setStep("form"); }}
          style={{ ...btnStyle("#4a8a6a"), marginTop: 8, width: 280, fontSize: 9 }}>
          ← Cambiar datos
        </button>
      </div>
    );
  }

  if (step === "result" && result && result.ok) {
    return (
      <div style={containerStyle}>
        <div style={{
          width: 120, height: 120, borderRadius: "50%", marginBottom: 20,
          border: "3px solid #00e676", display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 54, background: "rgba(0,255,150,0.08)", animation: "pulse-ok 1.6s ease-in-out infinite",
        }}>✅</div>
        <h2 style={{ color: "#00e676", letterSpacing: "4px", fontSize: 18, margin: 0 }}>ACCESO APROBADO</h2>
        <p style={{ color: "#7affb0", fontSize: 11, marginTop: 10 }}>
          {result.mode === "register" ? "Rostro registrado correctamente" : "Identidad verificada"} — {analyst}
        </p>
        {result.mode === "verify" && result.distance != null && (
          <p style={{ color: "#2a6a4a", fontSize: 9, marginTop: 6 }}>
            Coincidencia facial: <code style={{ color: "#00e676" }}>{result.distance.toFixed(4)}</code> ≤ {MATCH_THRESHOLD}
          </p>
        )}
        {session?.faceCapture && (
          <img src={session.faceCapture} alt="Captura"
            style={{ width: 96, height: 72, borderRadius: 6, border: "1px solid rgba(0,255,200,0.3)", objectFit: "cover", marginTop: 12 }} />
        )}
        <p style={{ color: "#4a8a6a", fontSize: 10, marginTop: 14, letterSpacing: "2px" }}>Entrando al sistema…</p>
      </div>
    );
  }

  return null;
};

// ── Estilos ─────────────────────────────────────────────────────────────────
const inputStyle: React.CSSProperties = {
  padding: "10px 12px",
  background: "rgba(0,20,12,0.8)",
  border: "1px solid rgba(0,255,200,0.25)",
  borderRadius: 6, color: "#e0ffe8", fontFamily: "monospace", fontSize: 11,
  outline: "none", width: "100%", boxSizing: "border-box",
};

function btnStyle(color: string): React.CSSProperties {
  return {
    padding: "10px 0", background: `${color}18`, border: `1px solid ${color}60`,
    borderRadius: 6, color, fontFamily: "monospace", fontWeight: "bold", fontSize: 11,
    cursor: "pointer", letterSpacing: "1px", width: "100%",
  };
}
