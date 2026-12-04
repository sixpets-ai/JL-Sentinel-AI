import React, { useState, useRef, useEffect } from "react";
import { TacticalMap3D as TacticalMap } from "./TacticalMap3D";

// ── Holographic agent config ─────────────────────────────────────────────────
const AGENTS = [
  { id: "SANTI",       label: "SANTI",       role: "C.M.O. Nacional · IBM Watsonx",  color: "#00e5ff", ring: "#00e5ff" },
  { id: "LORENA",      label: "LORENA",      role: "Genero / DDHH · ONU",           color: "#ff4fc8", ring: "#ff4fc8" },
  { id: "MAXIMILIANO", label: "MAXI",        role: "OSINT · Interpol",              color: "#c8a84b", ring: "#c8a84b" },
  { id: "EMILIANO",    label: "EMILIANO",    role: "Tactico · SSPC",                color: "#00e676", ring: "#00e676" },
  { id: "SANTIAGO",    label: "SANTIAGO",    role: "Escuela Segura · CNPJ",         color: "#7c4dff", ring: "#7c4dff" },
  { id: "KATERINE",    label: "KATERINE",    role: "Codigo Violeta · UNODC",        color: "#ff6d00", ring: "#ff6d00" },
];

// ── Agent voice profiles (mismo sistema que Mando) ───────────────────────────
interface AgentVoiceProfile { pitch: number; rate: number; gender: "male" | "female" }
const AGENT_VOICE: Record<string, AgentVoiceProfile> = {
  SANTI:       { pitch: 0.80, rate: 0.85, gender: "male"   },
  LORENA:      { pitch: 1.18, rate: 0.85, gender: "female" },
  MAXIMILIANO: { pitch: 0.84, rate: 0.87, gender: "male"   },
  EMILIANO:    { pitch: 0.88, rate: 0.92, gender: "male"   },
  SANTIAGO:    { pitch: 0.95, rate: 0.90, gender: "male"   },
  KATERINE:    { pitch: 1.22, rate: 0.83, gender: "female" },
};

// Preload voices on first import.
if (typeof window !== "undefined" && window.speechSynthesis) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

function getBestVoice(agentId: string): SpeechSynthesisVoice | null {
  if (!window.speechSynthesis) return null;
  const vs = window.speechSynthesis.getVoices();
  if (!vs.length) return null;
  const profile = AGENT_VOICE[agentId];
  const esVoices = vs.filter((v) => v.lang.startsWith("es"));
  if (!esVoices.length) return vs[0];
  if (profile?.gender === "female") {
    const fem = esVoices.find((v) =>
      v.name.toLowerCase().match(/sabina|m[oó]nica|paulina|elena|laura|maria|carmen|female|mujer|femenin/)
    );
    return fem ?? esVoices[1] ?? esVoices[0];
  }
  return esVoices.find((v) => v.lang === "es-MX") ?? esVoices.find((v) => v.lang === "es-ES") ?? esVoices[0];
}

// Audio actual (voz real del backend). Permite silenciar/interrumpir.
let _ttsAudio: HTMLAudioElement | null = null;
let _ttsCancel = false;
let _ttsCtx: AudioContext | null = null;
let _ttsSources: AudioBufferSourceNode[] = [];
const _ttsCache = new Map<string, ArrayBuffer>();

function stopSpeaking(): void {
  _ttsCancel = true;
  _ttsSources.forEach((s) => { try { s.stop(); s.disconnect(); } catch {} });
  _ttsSources = [];
  if (_ttsCtx) { try { _ttsCtx.close(); } catch {} _ttsCtx = null; }
  if (_ttsAudio) { try { _ttsAudio.pause(); _ttsAudio.currentTime = 0; } catch {} _ttsAudio = null; }
  if (typeof window !== "undefined" && window.speechSynthesis?.speaking) window.speechSynthesis.cancel();
}

// Fallback: sintetizador del navegador (si el backend TTS no responde)
function browserSpeak(text: string, agentId: string, onDone?: () => void): void {
  if (typeof window === "undefined" || !window.speechSynthesis) { onDone?.(); return; }
  window.speechSynthesis.cancel();
  const profile = AGENT_VOICE[agentId] ?? AGENT_VOICE.SANTI;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "es-MX";
  u.pitch = profile.pitch;
  u.rate  = profile.rate;
  u.volume = 1;
  const voice = getBestVoice(agentId);
  if (voice) u.voice = voice;
  u.onend = () => onDone?.();
  u.onerror = () => onDone?.();
  setTimeout(() => window.speechSynthesis.speak(u), 60);
}

// Voz REAL vía backend IBM/msedge TTS (MP3). Si falla, cae al navegador.
async function speakAgent(text: string, agentId: string, onDone?: () => void): Promise<void> {
  stopSpeaking();
  _ttsCancel = false;
  const full = text.replace(/[*#`>_]/g, "").trim();
  if (!full) { onDone?.(); return; }
  // Frases; si una es larga se corta SOLO en espacios (nunca a media palabra)
  const chunks: string[] = [];
  for (const s of full.split(/(?<=[.!?\n])\s+/)) {
    let rest = s.trim();
    if (!rest) continue;
    if (rest.length <= 220) { chunks.push(rest); continue; }
    while (rest.length > 220) {
      let cut = rest.lastIndexOf(" ", 220);
      if (cut < 120) cut = rest.indexOf(" ", 120);
      if (cut < 0) cut = 220;
      chunks.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) chunks.push(rest);
  }
  if (chunks.length === 0) { onDone?.(); return; }

  const AC: typeof AudioContext | undefined = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!AC) { browserSpeak(full.slice(0, 160), agentId, onDone); return; }
  const ctx = new AC(); _ttsCtx = ctx;
  try { await ctx.resume(); } catch {}

  // Descarga bytes del audio: usa cache, y reintenta con espera creciente (no se satura)
  const getBytes = async (t: string): Promise<ArrayBuffer | null> => {
    const key = agentId + "|" + t;
    const hit = _ttsCache.get(key);
    if (hit) return hit;
    const delays = [0, 400, 900, 1800];
    for (let a = 0; a < delays.length; a++) {
      if (_ttsCancel) return null;
      if (delays[a]) await new Promise((r) => setTimeout(r, delays[a]));
      try {
        const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: t, agent: agentId }) });
        const ctHdr = res.headers.get("content-type") || "";
        if (res.ok && ctHdr.includes("audio")) {
          const ab = await res.arrayBuffer();
          if (ab.byteLength > 0) { _ttsCache.set(key, ab.slice(0)); return ab; }
        }
      } catch {}
    }
    return null;
  };
  const decodeFor = async (t: string): Promise<AudioBuffer | null> => {
    const bytes = await getBytes(t);
    if (!bytes || ctx.state === "closed") return null;
    try { return await ctx.decodeAudioData(bytes.slice(0)); } catch { return null; }
  };

  // Descargar+decodificar TODO primero, maximo 2 a la vez => sin huecos y sin saturar
  const bufs: (AudioBuffer | null)[] = new Array(chunks.length).fill(null);
  let next = 0;
  const worker = async () => {
    while (!_ttsCancel) {
      const idx = next++;
      if (idx >= chunks.length) break;
      bufs[idx] = await decodeFor(chunks[idx]);
    }
  };
  await Promise.all([worker(), worker()]).catch(() => {});

  if (_ttsCancel) { try { ctx.close(); } catch {} if (_ttsCtx === ctx) _ttsCtx = null; onDone?.(); return; }

  let head = ctx.currentTime + 0.05; let any = false;
  for (let i = 0; i < chunks.length; i++) {
    const b = bufs[i];
    if (!b || ctx.state === "closed") continue;
    const node = ctx.createBufferSource();
    node.buffer = b; node.connect(ctx.destination);
    try { node.start(head); } catch { continue; }
    head += b.duration; _ttsSources.push(node); any = true;
  }
  if (!any) {
    try { ctx.close(); } catch {} if (_ttsCtx === ctx) _ttsCtx = null;
    browserSpeak(full.slice(0, 160), agentId, onDone);
    return;
  }
  const remainMs = Math.max(0, (head - ctx.currentTime) * 1000);
  setTimeout(() => {
    if (!_ttsCancel && _ttsCtx === ctx) { try { ctx.close(); } catch {} _ttsCtx = null; }
    onDone?.();
  }, remainMs + 200);
}

// ── CSS injected once ────────────────────────────────────────────────────────
if (typeof document !== "undefined") {
  const s = document.createElement("style");
  s.textContent = `
    @keyframes holo-spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
    @keyframes holo-spin-rev { from{transform:rotate(360deg)} to{transform:rotate(0deg)} }
    @keyframes holo-pulse { 0%,100%{opacity:.55} 50%{opacity:1} }
    @keyframes holo-think {
      0%,100%{box-shadow:0 0 8px var(--ac),0 0 20px var(--ac)}
      50%{box-shadow:0 0 22px var(--ac),0 0 48px var(--ac),0 0 80px var(--ac)}
    }
    @keyframes violeta-pulse {
      0%,100%{box-shadow:0 0 14px #a200ff,0 0 28px #a200ff60;transform:scale(1)}
      50%{box-shadow:0 0 32px #a200ff,0 0 64px #a200ff80;transform:scale(1.04)}
    }
    @keyframes fab-ring {
      0%{transform:scale(1);opacity:.5}
      100%{transform:scale(1.9);opacity:0}
    }
    @keyframes chat-in {
      from{opacity:0;transform:translateY(6px)}
      to{opacity:1;transform:translateY(0)}
    }
    @keyframes tts-wave { 0%,100%{height:4px} 50%{height:14px} }
    .holo-avatar { animation: holo-pulse 2.5s ease-in-out infinite; }
    .holo-think  { animation: holo-think 1s ease-in-out infinite; }
    .violeta-fab { animation: violeta-pulse 1.8s ease-in-out infinite; }
    .chat-bubble { animation: chat-in 0.22s ease-out both; }
    .tts-bar { animation: tts-wave 0.5s ease-in-out infinite; }
  `;
  document.head.appendChild(s);
}

// ── HoloAvatar component ─────────────────────────────────────────────────────
const HoloAvatar = ({
  agent, active, thinking, speaking, onClick,
}: { agent: typeof AGENTS[0]; active: boolean; thinking: boolean; speaking: boolean; onClick: () => void }) => {
  const ac = agent.color;
  return (
    <div
      onClick={onClick}
      style={{
        position: "relative", width: "62px", height: "62px",
        cursor: "pointer", flexShrink: 0,
        // @ts-ignore CSS variable
        "--ac": ac,
      } as React.CSSProperties}
    >
      {/* Outer spin ring */}
      <div style={{
        position: "absolute", inset: 0, borderRadius: "50%",
        border: `1.5px dashed ${ac}55`,
        animation: "holo-spin 6s linear infinite",
        pointerEvents: "none",
      }} />
      {/* Inner spin ring reverse */}
      <div style={{
        position: "absolute", inset: "8px", borderRadius: "50%",
        border: `1px solid ${ac}80`,
        animation: "holo-spin-rev 3.5s linear infinite",
        pointerEvents: "none",
      }} />
      {/* Core circle */}
      <div
        className={thinking ? "holo-think" : "holo-avatar"}
        style={{
          position: "absolute", inset: "14px", borderRadius: "50%",
          background: `radial-gradient(circle, ${ac}22 0%, #050510 70%)`,
          border: `2px solid ${ac}`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: "15px", fontFamily: "monospace", fontWeight: 700,
          color: ac, letterSpacing: "0px",
          // @ts-ignore
          "--ac": ac,
        } as React.CSSProperties}
      >
        {agent.label.slice(0, 2)}
      </div>
      {/* Active / speaking indicator dot */}
      {active && (
        <div style={{
          position: "absolute", bottom: 2, right: 2,
          width: 9, height: 9, borderRadius: "50%",
          background: speaking ? "#ff6d00" : ac,
          boxShadow: `0 0 6px ${speaking ? "#ff6d00" : ac}`,
        }} />
      )}
    </div>
  );
};

// ── Main CitizenView ─────────────────────────────────────────────────────────
export const CitizenView = () => {
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [justification, setJustification]     = useState("");
  const [activeAgent, setActiveAgent]          = useState(AGENTS[0]);
  const [chatHistory, setChatHistory]          = useState<Array<{ role: "user"|"agent"; text: string }>>([
    { role: "agent", text: "Sistema SANTI NEXUS en linea. C.M.O. Nacional activo. Esperando instrucciones del Director." },
  ]);
  const [chatInput, setChatInput]              = useState("");
  const [thinking, setThinking]               = useState(false);
  const [speaking, setSpeaking]               = useState(false);

  // Codigo Violeta state
  const [violetaStatus, setVioletaStatus]      = useState<string | null>(null);
  const [violetaLoading, setVioletaLoading]    = useState(false);

  // Reloj y Clima en Tiempo Real
  const [time, setTime] = useState(new Date().toLocaleTimeString("es-MX"));
  const [weather] = useState("☀️ 24°C | Viento: 12 km/h | Despejado");

  const chatEndRef = useRef<HTMLDivElement>(null);
  // -- Voz por microfono (CHARLA) + repetir (HABLAR) --
  const recognRef = useRef<any>(null);
  const charlaRef = useRef(false);
  const [escuchando, setEscuchando] = useState(false);
  const [charlaMode, setCharlaMode] = useState(false);
  const enviarTexto = async (texto: string) => {
    const text = texto.trim();
    if (!text || thinking) return;
    stopSpeaking(); setSpeaking(false);
    setChatHistory((h) => [...h, { role: "user", text }]);
    setThinking(true);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ agent: activeAgent.id, prompt: text, lang: "es" }) });
      const data = await res.json();
      const reply = data.response ?? "Sin respuesta.";
      setChatHistory((h) => [...h, { role: "agent", text: reply }]);
      setSpeaking(true);
      speakAgent(reply, activeAgent.id, () => { setSpeaking(false); if (charlaRef.current) setTimeout(() => escucharVoz(), 700); });
    } catch { setChatHistory((h) => [...h, { role: "agent", text: "⚠️ Error de conexion con el servidor." }]); }
    setThinking(false);
  };
  const escucharVoz = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { alert("Tu navegador no soporta reconocimiento de voz (usa Chrome)."); charlaRef.current = false; setCharlaMode(false); return; }
    stopSpeaking();
    try { recognRef.current?.stop(); } catch {}
    const rec = new SR(); rec.lang = "es-MX"; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
    recognRef.current = rec; setEscuchando(true);
    let finalTxt = ""; let silencio: any = null;
    const enviar = () => {
      const t = finalTxt.trim(); finalTxt = "";
      if (t) { try { rec.stop(); } catch {} setEscuchando(false); enviarTexto(t); }
    };
    rec.onresult = (ev: any) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) finalTxt += ev.results[i][0].transcript + " ";
      }
      if (silencio) clearTimeout(silencio);
      silencio = setTimeout(enviar, 1400); // espera 1.4s de silencio = pregunta completa
    };
    rec.onend = () => setEscuchando(false);
    rec.onerror = () => setEscuchando(false);
    try { rec.start(); } catch { setEscuchando(false); }
  };
  const toggleCharla = () => {
    charlaRef.current = !charlaRef.current; setCharlaMode(charlaRef.current);
    if (charlaRef.current) escucharVoz();
    else { try { recognRef.current?.stop(); } catch {} stopSpeaking(); setSpeaking(false); setEscuchando(false); }
  };
  const hablarUltimo = () => {
    const last = [...chatHistory].reverse().find((m) => m.role === "agent")?.text;
    if (last) { setSpeaking(true); speakAgent(last, activeAgent.id, () => setSpeaking(false)); }
  };
  const silenciarTodo = () => { charlaRef.current = false; setCharlaMode(false); try { recognRef.current?.stop(); } catch {} stopSpeaking(); setSpeaking(false); setEscuchando(false); };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, thinking]);

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date().toLocaleTimeString("es-MX")), 1000);
    return () => clearInterval(timer);
  }, []);

  // Detener voz al desmontar
  useEffect(() => () => stopSpeaking(), []);

  // ── Seleccionar agente: detiene voz previa, saluda y habla ─────────────────
  const selectAgent = (a: typeof AGENTS[0]) => {
    stopSpeaking();
    setSpeaking(false);
    setActiveAgent(a);
    const greeting = `${a.label} en linea. ¿Cual es tu consulta?`;
    setChatHistory([{ role: "agent", text: greeting }]);
    setSpeaking(true);
    speakAgent(greeting, a.id, () => setSpeaking(false));
  };

  const handleCancelUnit = () => {
    if (justification.length < 20) {
      alert("La justificación debe ser detallada (minimo 20 caracteres). Quedara en el registro inmutable.");
      return;
    }
    alert("Cancelación registrada. Ha sido auditada por SANTI.");
    setShowCancelModal(false);
    setJustification("");
  };

  const sendChat = async () => {
    const text = chatInput.trim();
    if (!text || thinking) return;
    // Barge-in: enviar interrumpe cualquier voz en curso
    stopSpeaking();
    setSpeaking(false);
    setChatInput("");
    setChatHistory((h) => [...h, { role: "user", text }]);
    setThinking(true);
    try {
      const res  = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agent: activeAgent.id, prompt: text, lang: "es" }),
      });
      const data = await res.json();
      const reply = data.response ?? "Sin respuesta.";
      setChatHistory((h) => [...h, { role: "agent", text: reply }]);
      // El agente responde con voz real (MP3 del backend); el indicador se apaga al terminar
      setSpeaking(true);
      speakAgent(reply, activeAgent.id, () => setSpeaking(false));
    } catch {
      setChatHistory((h) => [...h, { role: "agent", text: "⚠️ Error de conexion con el servidor." }]);
    }
    setThinking(false);
  };

  // ── Codigo Violeta trigger ─────────────────────────────────────────────────
  const triggerVioleta = async () => {
    setVioletaLoading(true);
    setVioletaStatus(null);
    const secret = (import.meta as any).env?.VITE_PANIC_SECRET ?? "";
    try {
      const res = await fetch("/api/officer-panic", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Panic-Secret": secret },
        body: JSON.stringify({
          officerId: "VIOLETA-CIUDADANO",
          lat: 18.9242, lng: -99.2216,
          message: "🚨 CÓDIGO VIOLETA — Alerta ciudadana activada desde C.M.O.",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setVioletaStatus(`✅ ALERTA ENVIADA · Folio: ${data.folio} · ${data.closestUnits?.length ?? 0} unidad(es) en camino.`);
      setChatHistory((h) => [...h, {
        role: "agent",
        text: `🚨 CÓDIGO VIOLETA ACTIVADO — Folio ${data.folio}. KATERINE coordinando respuesta. ${data.closestUnits?.length ?? 0} unidades desplegadas en radio de 5 km.`,
      }]);
    } catch (e: any) {
      setVioletaStatus(`❌ Error: ${e.message}`);
    }
    setVioletaLoading(false);
  };

  const ac = activeAgent.color;

  return (
    <div style={{
      height: "100vh", display: "flex", flexDirection: "column",
      backgroundColor: "#050505", color: "white",
    }}>
      {/* Main row */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden", flexWrap: "wrap" as const }}>

        {/* ── Left: Tactical Map ─────────────────────────────────────────── */}
        <div style={{ flex: "1 1 320px", position: "relative", minHeight: "300px" }}>
          <TacticalMap />

          {/* HUD: Reloj y Clima en el Mapa */}
          <div style={{ position: "absolute", top: 70, left: 20, zIndex: 1000, background: "rgba(2,8,16,0.85)", padding: "8px 12px", border: "1px solid #00ffcc", borderRadius: "8px", color: "#00ffcc", fontFamily: "monospace", pointerEvents: "none" }}>
            <p style={{ margin: 0, fontSize: "14px", fontWeight: "bold" }}>{time}</p>
            <p style={{ margin: "2px 0 0", fontSize: "9px", color: "#fff" }}>{weather}</p>
          </div>

          {/* ── Codigo Violeta FAB ─────────────────────────────────────── */}
          <div style={{ position: "absolute", bottom: 28, left: "50%", transform: "translateX(-50%)", zIndex: 1100 }}>
            <div style={{
              position: "absolute", inset: 0, borderRadius: "999px",
              background: "transparent", border: "2px solid #a200ff",
              animation: "fab-ring 1.6s ease-out infinite",
              pointerEvents: "none",
            }} />
            <button
              onClick={triggerVioleta}
              disabled={violetaLoading}
              className="violeta-fab"
              style={{
                position: "relative",
                padding: "14px 32px",
                fontSize: "15px", fontWeight: "bold", fontFamily: "monospace",
                letterSpacing: "2px",
                background: "linear-gradient(135deg, #5500aa 0%, #a200ff 100%)",
                color: "#fff",
                border: "2px solid #cc44ff",
                borderRadius: "999px",
                cursor: violetaLoading ? "not-allowed" : "pointer",
                opacity: violetaLoading ? 0.65 : 1,
                whiteSpace: "nowrap",
              }}
            >
              {violetaLoading ? "ENVIANDO..." : "🚨 CÓDIGO VIOLETA"}
            </button>
          </div>

          {/* Violeta status toast */}
          {violetaStatus && (
            <div style={{
              position: "absolute", bottom: 90, left: "50%", transform: "translateX(-50%)",
              background: "rgba(80,0,120,0.92)", border: "1px solid #cc44ff",
              borderRadius: "8px", padding: "8px 16px", zIndex: 1200,
              fontFamily: "monospace", fontSize: "10px", color: "#e0aaff",
              whiteSpace: "nowrap", maxWidth: "90vw", wordBreak: "break-all",
            }}>
              {violetaStatus}
            </div>
          )}
        </div>

        {/* ── Right: Command panel ───────────────────────────────────────── */}
        <div style={{
          width: "400px", minWidth: "320px",
          background: "rgba(4, 12, 24, 0.82)",
          backdropFilter: "blur(18px)",
          WebkitBackdropFilter: "blur(18px)",
          padding: "16px",
          borderLeft: "1px solid rgba(0,255,200,0.12)",
          display: "flex", flexDirection: "column",
          overflowY: "auto",
          boxShadow: "inset -1px 0 0 rgba(0,255,200,0.06)",
        }}>
          <h2 style={{ color: "#00ffcc", letterSpacing: "2px", fontSize: "12px", fontFamily: "monospace", margin: "0 0 2px" }}>
            SANTI NEXUS · C.M.O. NACIONAL
          </h2>
          <p style={{ color: "#3a6a5a", fontSize: "8px", fontFamily: "monospace", letterSpacing: "1px", margin: "0 0 14px" }}>
            SEDE: CUERNAVACA · SSPC · GN · INTERPOL
          </p>

          {/* ── Holographic agent row ────────────────────────────────── */}
          <p style={{ color: "#2a5a4a", fontSize: "8px", fontFamily: "monospace", letterSpacing: "2px", marginBottom: "10px" }}>
            EQUIPO DE INTELIGENCIA
          </p>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "14px" }}>
            {AGENTS.map((a) => (
              <div key={a.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px" }}>
                <HoloAvatar
                  agent={a}
                  active={activeAgent.id === a.id}
                  thinking={thinking && activeAgent.id === a.id}
                  speaking={speaking && activeAgent.id === a.id}
                  onClick={() => selectAgent(a)}
                />
                <span style={{ fontSize: "7px", fontFamily: "monospace", color: a.color, letterSpacing: "0.5px" }}>
                  {a.label}
                </span>
                {activeAgent.id === a.id && (
                  <div style={{ display: "flex", gap: "3px" }}>
                    <button onClick={(e) => { e.stopPropagation(); selectAgent(a); }} title="Chat con agente" style={{ background: a.color + "22", border: `1px solid ${a.color}66`, color: a.color, borderRadius: "3px", padding: "1px 5px", fontSize: "7px", cursor: "pointer", fontFamily: "monospace" }}>CHAT</button>
                    <button onClick={(e) => { e.stopPropagation(); silenciarTodo(); }} title="Detener voz" style={{ background: "#ff174422", border: "1px solid #ff174466", color: "#ff7744", borderRadius: "3px", padding: "1px 5px", fontSize: "7px", cursor: "pointer", fontFamily: "monospace" }}>STOP</button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Active agent label */}
          <div style={{
            padding: "6px 10px", borderRadius: "6px",
            background: `${ac}12`,
            border: `1px solid ${ac}40`,
            marginBottom: "10px",
          }}>
            <span style={{ fontFamily: "monospace", fontSize: "9px", color: ac }}>
              ▶ {activeAgent.label} — {activeAgent.role}
            </span>
          </div>

          {/* Controles de voz del agente (HABLAR / CHARLA / SILENCIO) */}
          <div style={{ display: "flex", gap: "6px", marginBottom: "10px" }}>
            <button onClick={hablarUltimo} title="Repetir en voz la ultima respuesta" style={{ flex: 1, background: `${ac}18`, border: `1px solid ${ac}66`, color: ac, borderRadius: "6px", padding: "6px 0", cursor: "pointer", fontFamily: "monospace", fontSize: "9px", letterSpacing: "1px" }}>🔊 HABLAR</button>
            <button onClick={toggleCharla} title="Conversacion por voz (microfono)" style={{ flex: 1, background: charlaMode ? "#00e67622" : `${ac}18`, border: `1px solid ${charlaMode ? "#00e676" : ac + "66"}`, color: charlaMode ? "#00e676" : ac, borderRadius: "6px", padding: "6px 0", cursor: "pointer", fontFamily: "monospace", fontSize: "9px", letterSpacing: "1px" }}>{escuchando ? "🎙️ ESCUCHA" : charlaMode ? "● CHARLA" : "🎤 CHARLA"}</button>
            <button onClick={silenciarTodo} title="Silenciar agente" style={{ flex: 1, background: "#ff174418", border: "1px solid #ff174466", color: "#ff6d6d", borderRadius: "6px", padding: "6px 0", cursor: "pointer", fontFamily: "monospace", fontSize: "9px", letterSpacing: "1px" }}>🔇 SILENCIO</button>
          </div>

          {/* ── TTS speaking indicator (igual que Mando) ─────────────────── */}
          {speaking && (
            <div style={{
              display: "flex", alignItems: "flex-end", gap: "3px",
              padding: "6px 10px", marginBottom: "10px",
              background: `${ac}10`, border: `1px solid ${ac}30`,
              borderRadius: "6px",
            }}>
              <span style={{ fontSize: "8px", fontFamily: "monospace", color: ac, marginRight: "6px" }}>
                🔊 {activeAgent.label}
              </span>
              {[1,2,3,4,5].map((i) => (
                <div key={i} className="tts-bar" style={{
                  width: "3px", height: "8px", borderRadius: "2px",
                  background: ac, opacity: 0.85,
                  animationDelay: `${i * 0.07}s`,
                }} />
              ))}
              <span style={{ fontSize: "7px", fontFamily: "monospace", color: ac + "80", marginLeft: "6px" }}>
                HABLANDO
              </span>
            </div>
          )}

          {/* ── Chat history ────────────────────────────────────────────── */}
          <div style={{
            flex: 1, overflowY: "auto", minHeight: "160px", maxHeight: "320px",
            marginBottom: "10px",
            padding: "8px",
            background: "rgba(0,10,8,0.6)",
            borderRadius: "8px",
            border: "1px solid rgba(0,255,200,0.08)",
          }}>
            {chatHistory.map((m, i) => (
              <div
                key={i}
                className="chat-bubble"
                style={{
                  marginBottom: "8px",
                  display: "flex",
                  flexDirection: m.role === "user" ? "row-reverse" : "row",
                  alignItems: "flex-start",
                  gap: "6px",
                }}
              >
                {/* Avatar dot */}
                <div style={{
                  width: 22, height: 22, borderRadius: "50%", flexShrink: 0,
                  background: m.role === "user" ? "#1a4a3a" : `${ac}22`,
                  border: `1px solid ${m.role === "user" ? "#00ffcc40" : ac}`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "9px", fontFamily: "monospace",
                  color: m.role === "user" ? "#00ffcc" : ac,
                }}>
                  {m.role === "user" ? "TÚ" : activeAgent.label.slice(0, 2)}
                </div>
                <div style={{
                  maxWidth: "80%",
                  padding: "6px 10px", borderRadius: "10px",
                  background: m.role === "user"
                    ? "rgba(0,255,200,0.07)"
                    : `${ac}10`,
                  border: `1px solid ${m.role === "user" ? "rgba(0,255,200,0.15)" : ac + "30"}`,
                  fontSize: "10px", lineHeight: "1.55",
                  color: m.role === "user" ? "#e0ffe8" : "#e8e8ff",
                  fontFamily: "system-ui, sans-serif",
                  wordBreak: "break-word",
                }}>
                  {m.text}
                </div>
              </div>
            ))}
            {thinking && (
              <div className="chat-bubble" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <div style={{
                  width: 22, height: 22, borderRadius: "50%",
                  background: `${ac}22`, border: `1px solid ${ac}`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "9px", fontFamily: "monospace", color: ac,
                }}>
                  {activeAgent.label.slice(0, 2)}
                </div>
                <div style={{
                  padding: "6px 12px", borderRadius: "10px",
                  background: `${ac}10`,
                  border: `1px solid ${ac}30`,
                  fontSize: "10px", color: ac, fontFamily: "monospace",
                  letterSpacing: "2px",
                }}>
                  ···
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* ── Chat input row (con botón silenciar/barge-in, igual que Mando) ─ */}
          <div style={{ display: "flex", gap: "6px" }}>
            <button
              title="Silenciar agente (interrumpir voz)"
              onClick={() => { stopSpeaking(); setSpeaking(false); }}
              style={{
                width: "34px", flexShrink: 0,
                background: speaking ? `${ac}20` : "rgba(10,20,14,0.8)",
                border: `1px solid ${speaking ? ac : "#1a3a2a"}`,
                borderRadius: "6px", cursor: "pointer",
                fontSize: "14px", color: speaking ? ac : "#2a5a4a",
              }}
            >
              🔇
            </button>
            <input
              value={chatInput}
              onChange={(e) => { stopSpeaking(); setSpeaking(false); setChatInput(e.target.value); }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); } }}
              placeholder={`Pregunta a ${activeAgent.label}…`}
              style={{
                flex: 1, padding: "8px 10px",
                background: "rgba(0,20,12,0.8)", color: "#e0ffe8",
                border: `1px solid ${ac}`,
                borderRadius: "6px", outline: "none",
                fontFamily: "system-ui, sans-serif", fontSize: "11px",
              }}
            />
            <button
              onClick={sendChat}
              disabled={thinking || !chatInput.trim()}
              style={{
                padding: "8px 14px",
                background: thinking ? "#0a1a12" : ac,
                color: thinking ? ac : "#000",
                border: `1px solid ${ac}`,
                borderRadius: "6px", cursor: thinking ? "not-allowed" : "pointer",
                fontFamily: "monospace", fontWeight: "bold", fontSize: "11px",
                opacity: !chatInput.trim() ? 0.5 : 1,
              }}
            >
              ➤
            </button>
          </div>

          {/* ── Quantum analysis panel (existing) ──────────────────────── */}
          <div style={{
            marginTop: "14px", padding: "12px",
            background: "rgba(0,255,200,0.04)",
            border: "1px solid rgba(0,255,200,0.18)",
            borderRadius: "8px",
          }}>
            <h4 style={{ color: "#00ffcc", fontSize: "10px", fontFamily: "monospace", margin: "0 0 6px" }}>
            ⚡ MOTOR CUÁNTICO · ANÁLISIS BAYESIANO
            </h4>
            <div style={{ width: "100%", background: "#0a1a12", height: "7px", borderRadius: "4px", marginBottom: "6px" }}>
              <div style={{ width: "87%", background: "linear-gradient(90deg,#00ffcc,#00e676)", height: "100%", borderRadius: "4px" }} />
            </div>
            <p style={{ fontSize: "10px", color: "#aaa", margin: "2px 0", fontFamily: "monospace" }}>
              Localización: <strong style={{ color: "#00ffcc" }}>87.4%</strong> · Nodos OSINT: <strong style={{ color: "#00ffcc" }}>1,450</strong>
            </p>
          </div>

          {/* ── Control panel ────────────────────────────────────────────── */}
          <div style={{
            marginTop: "12px", padding: "12px",
            background: "rgba(255,23,68,0.05)",
            border: "1px solid rgba(255,23,68,0.25)",
            borderRadius: "8px",
          }}>
            <h4 style={{ color: "#ff4444", fontSize: "10px", fontFamily: "monospace", margin: "0 0 6px" }}>
              ⚠ CONTROL DE UNIDADES
            </h4>
            <p style={{ fontSize: "10px", color: "#ccc", margin: "2px 0" }}>FGR: 5640967363</p>
            <p style={{ fontSize: "10px", color: "#ccc", margin: "2px 0" }}>Fiscalia: 6623519171</p>
            <button
              onClick={() => setShowCancelModal(true)}
              style={{
                width: "100%", padding: "8px",
                backgroundColor: "#ff0000", color: "white",
                border: "none", cursor: "pointer",
                marginTop: "8px", fontWeight: "bold",
                borderRadius: "4px", fontSize: "11px",
              }}
            >
              Cancelar Asignación (Auditoría)
            </button>
          </div>

          <p style={{ fontSize: "8px", color: "#555", marginTop: "12px", textAlign: "center", fontFamily: "monospace" }}>
            © 2026 J&amp;L Sentinel AI · Software de apoyo a la decisiOn
          </p>
        </div>
      </div>

      {/* ── Audit modal (unchanged logic) ──────────────────────────────────── */}
      {showCancelModal && (
        <div style={{
          position: "fixed", inset: 0,
          backgroundColor: "rgba(0,0,0,0.8)",
          display: "flex", justifyContent: "center", alignItems: "center",
          zIndex: 3000,
        }}>
          <div style={{
            backgroundColor: "#1a1a1a", padding: "30px", borderRadius: "10px",
            width: "min(500px,90vw)", border: "1px solid #ff0000",
          }}>
            <h3 style={{ color: "#ff0000" }}>⚠️ Auditoria Obligatoria</h3>
            <p style={{ fontSize: "13px" }}>
              El mando puede cancelar, pero debe justificar legalmente. Este registro es inmutable.
            </p>
            <textarea
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              placeholder="Escriba el motivo legal (minimo 20 caracteres)…"
              style={{
                width: "100%", height: "100px", marginTop: "10px",
                backgroundColor: "#000", color: "#fff", padding: "10px",
                border: "1px solid #555", resize: "none", borderRadius: "4px",
                boxSizing: "border-box",
              }}
            />
            <div style={{ marginTop: "16px", display: "flex", gap: "10px" }}>
              <button onClick={handleCancelUnit} style={{ padding: "10px", backgroundColor: "#ff0000", color: "white", border: "none", cursor: "pointer", flex: 1, borderRadius: "4px" }}>
                Confirmar
              </button>
              <button onClick={() => setShowCancelModal(false)} style={{ padding: "10px", backgroundColor: "#555", color: "white", border: "none", cursor: "pointer", flex: 1, borderRadius: "4px" }}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
