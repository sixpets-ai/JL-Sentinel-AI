import { useState, useRef, useEffect, useCallback } from "react";

//  AGENTS 
interface Agent {
  key: string; name: string; role: string; color: string; accent: string;
  female: boolean; pitch: number; rate: number; intro: string;
}

const AGENTS: Agent[] = [
  { key:"SANTI",        name:"SANTI",        role:"Director Estrat\u00e9gico", color:"#b8860b", accent:"#ffd700", female:false, pitch:0.85, rate:0.90, intro:"SANTI NEXUS en lnea. Sistema operativo. Cul es la situacin tctica?" },
  { key:"LORENA",       name:"LORENA",       role:"Derechos Humanos",     color:"#c2185b", accent:"#ff4081", female:true,  pitch:1.60, rate:1.00, intro:"Lorena activa. Protocolos de derechos humanos habilitados. En qu te apoyo?" },
  { key:"JOSEMANUEL",  name:"JOS\u00c9 MANUEL",  role:"An\u00e1lisis de Datos",    color:"#1b5e20", accent:"#00e676", female:false, pitch:0.80, rate:0.88, intro:"Jos Manuel conectado. Bases de datos en lnea. Qu analizamos?" },
  { key:"MAXIMILIANO",   name:"MAXIMILIAN",   role:"OSINT & Inteligencia", color:"#4a148c", accent:"#e040fb", female:false, pitch:0.75, rate:0.85, intro:"Maximilian operativo. Protocolos OSINT activos. Objetivo en espera." },
  { key:"EMILIANO",     name:"EMILIANO",     role:"Coordinaci\u00f3n T\u00e1ctica", color:"#0d47a1", accent:"#40c4ff", female:false, pitch:0.90, rate:0.92, intro:"Emiliano en posicin. Coordinacin tctica lista. Esperando instrucciones." },
  { key:"KATERINE",     name:"KATERINE",     role:"Atenci\u00f3n a V\u00edctimas",  color:"#880e4f", accent:"#f48fb1", female:true,  pitch:1.70, rate:1.02, intro:"Katerine disponible. Protocolos de atencin activados. Estoy aqu para ayudarte." },
  { key:"SANTIAGO",     name:"SANTIAGO",     role:"Prevenci\u00f3n & Educaci\u00f3n",color:"#006064",accent:"#1de9b6", female:false, pitch:0.88, rate:0.90, intro:"Santiago listo. Programas de prevencin activos. En qu rea trabajamos hoy?" },
];

const IDIOMAS = [
  { code:"es-MX", label:"MX", name:"Espa\u00f1ol M\u00e9xico" },
  { code:"es-ES", label:"ES", name:"Espa\u00f1ol Espa\u00f1a" },
  { code:"es-AR", label:"AR", name:"Espa\u00f1ol Argentina" },
  { code:"en-US", label:"EN", name:"English" },
  { code:"fr-FR", label:"FR", name:"Fran\u00e7ais" },
  { code:"pt-BR", label:"PT", name:"Portugu\u00e9s Brasil" },
  { code:"hi-IN", label:"HI", name:"Hindi" },
  { code:"zh-CN", label:"ZH", name:"Zhongwen" },
  { code:"ar-SA", label:"AR2",name:"\u00c1rabe" },
  { code:"ru-RU", label:"RU", name:"Russkiy" },
  { code:"ja-JP", label:"JA", name:"Nihongo" },
  { code:"de-DE", label:"DE", name:"Deutsch" },
  { code:"nah",   label:"NAH",name:"N\u00e1huatl" },
  { code:"qu",    label:"QCH",name:"Quechua" },
  { code:"ay",    label:"AYM",name:"Aymara" },
  { code:"gn",    label:"GUA",name:"Guarani" },
  { code:"oto",   label:"OTO",name:"Otomi" },
];

//  SPEECH 
let speechUnlocked = false;
function unlockSpeech() {
  if (speechUnlocked || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(" "); u.volume = 0;
  window.speechSynthesis.speak(u); speechUnlocked = true;
}

function speakNative(text: string, agent: Agent, lang: string, onEnd: () => void) {
  window.speechSynthesis.cancel();
  const trySpeak = (attempt = 0) => {
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length && attempt < 5) { setTimeout(() => trySpeak(attempt+1), 200); return; }
    const u = new SpeechSynthesisUtterance(text);
    // Buscar voz por idioma y gnero
    const fem = agent.female;
    const femNames = /female|mujer|woman|femenin|zira|samantha|paulina|mnica|monica/i;
    const masNames = /male|hombre|man|mascul|david|jorge|diego|pablo|raul|miguel|pedro|enrique|alvaro|carlos/i;
    let voice = voices.find(v => v.lang.startsWith(lang.split('-')[0]) && (fem ? femNames.test(v.name) : masNames.test(v.name)));
    if (!voice) voice = voices.find(v => v.lang === lang);
    if (!voice) voice = voices.find(v => v.lang.startsWith(lang.split('-')[0]));
    if (voice) u.voice = voice;
    u.lang = lang; u.pitch = agent.pitch; u.rate = agent.rate; u.volume = 1;
    u.onend = onEnd; u.onerror = onEnd;
    setTimeout(() => window.speechSynthesis.speak(u), 80);
  };
  trySpeak();
}
const abortRef = { current: null as AbortController | null };
function speakText(text: string, agent: Agent, lang: string, onEnd: () => void) { try{ window.speechSynthesis && window.speechSynthesis.cancel(); }catch(e){}
  fetch("/api/tts", { method:"POST", signal:abortRef.current?.signal, headers:{"Content-Type":"application/json"},
    body: JSON.stringify({ agent: agent.key, text, lang }) })
    .then(async r => {
      const ct = r.headers.get("content-type") || "";
      if (!r.ok || ct.includes("application/json")) {
        const d = await r.json().catch(() => ({}));
        speakNative(d.text || text, agent, lang, onEnd); return;
      }
      if (ct.includes("audio")) {
        const blob = await r.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.onended = () => { URL.revokeObjectURL(url); onEnd(); };
        audio.onerror = () => { URL.revokeObjectURL(url); speakNative(text, agent, lang, onEnd); };
        audio.play().catch(() => speakNative(text, agent, lang, onEnd));
        return;
      }
      speakNative(text, agent, lang, onEnd);
    }).catch(() => speakNative(text, agent, lang, onEnd));
}

//  HOLOGRAPHIC AVATAR SVG 
interface HoloAvatarProps { agent: Agent; speaking: boolean; listening: boolean; }
function HoloAvatar({ agent, speaking, listening }: HoloAvatarProps) {
  const [blink, setBlink] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(0);
  const [scanLine, setScanLine] = useState(0);
  const [glitch, setGlitch] = useState(false);
  const [pulse, setPulse] = useState(1);

  // Parpadeo aleatorio
  useEffect(() => {
    const id = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 120 + Math.random() * 60);
    }, 2800 + Math.random() * 2000);
    return () => clearInterval(id);
  }, []);

  // Animacin de boca al hablar
  useEffect(() => {
    if (!speaking) { setMouthOpen(0); return; }
    let frame = 0;
    const id = setInterval(() => {
      frame++;
      setMouthOpen(Math.sin(frame * 0.4) * 0.5 + 0.5);
    }, 60);
    return () => clearInterval(id);
  }, [speaking]);

  // Scan line animation
  useEffect(() => {
    const id = setInterval(() => {
      setScanLine(v => (v + 2) % 220);
    }, 20);
    return () => clearInterval(id);
  }, []);

  // Glitch aleatorio
  useEffect(() => {
    const id = setInterval(() => {
      if (Math.random() < 0.08) {
        setGlitch(true);
        setTimeout(() => setGlitch(false), 80 + Math.random() * 100);
      }
    }, 1200);
    return () => clearInterval(id);
  }, []);

  // Pulse ring cuando habla o escucha
  useEffect(() => {
    const id = setInterval(() => {
      setPulse(v => v < 1.08 ? v + 0.004 : 1.0);
    }, 30);
    return () => clearInterval(id);
  }, [speaking, listening]);

  const c = agent.accent;
  const isFem = agent.female;
  const mx = glitch ? (Math.random() - 0.5) * 4 : 0;
  const mouthH = 4 + mouthOpen * 10;
  const eyeH = blink ? 0.5 : (listening ? 7 : 6);

  return (
    <div style={{ position:"relative", width:220, height:280, flexShrink:0 }}>
      {/* Fondo hologrfico */}
      <svg width="220" height="280" style={{ position:"absolute", top:0, left:0 }}>
        <defs>
          <radialGradient id={`bg_${agent.key}`} cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor={c} stopOpacity="0.18"/>
            <stop offset="100%" stopColor="#000" stopOpacity="0.95"/>
          </radialGradient>
          <filter id={`glow_${agent.key}`}>
            <feGaussianBlur stdDeviation="3" result="blur"/>
            <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
          <filter id={`glow2_${agent.key}`}>
            <feGaussianBlur stdDeviation="6" result="blur"/>
            <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
          <clipPath id={`face_clip_${agent.key}`}>
            <ellipse cx="110" cy="110" rx="82" ry="95"/>
          </clipPath>
        </defs>

        {/* Fondo */}
        <ellipse cx="110" cy="130" rx="100" ry="130" fill={`url(#bg_${agent.key})`}/>

        {/* Scan line */}
        <rect x="28" y={scanLine + 10} width="164" height="2" fill={c} opacity="0.12" clipPath={`url(#face_clip_${agent.key})`}/>

        {/* Hexgono externo decorativo */}
        {[0,60,120,180,240,300].map(deg => {
          const r = 108; const rad = deg * Math.PI / 180;
          const x = 110 + r * Math.cos(rad); const y = 130 + r * Math.sin(rad);
          return <circle key={deg} cx={x} cy={y} r="3" fill={c} opacity="0.4" filter={`url(#glow_${agent.key})`}/>;
        })}

        {/* Crculo orbital */}
        <ellipse cx="110" cy="130" rx="108" ry="108"
          stroke={c} strokeWidth="0.8" fill="none" opacity="0.3"
          strokeDasharray="8 4"
          style={{ transformOrigin:"110px 130px", animation:"spin 12s linear infinite" }}/>

        {/* Cabeza  forma humanoide */}
        <g transform={`translate(${mx}, 0)`} filter={`url(#glow_${agent.key})`}>
          {/* Cuello */}
          <rect x="96" y="188" width="28" height="30" rx="6" fill={c} opacity="0.25"/>
          <rect x="96" y="188" width="28" height="30" rx="6" fill="none" stroke={c} strokeWidth="1" opacity="0.6"/>

          {/* Cara - forma elptica */}
          <ellipse cx="110" cy="110" rx="68" ry="82"
            fill={agent.color} fillOpacity="0.15"
            stroke={c} strokeWidth="1.5" opacity="0.9"/>

          {/* Contorno interior del crneo */}
          <ellipse cx="110" cy="105" rx="58" ry="72"
            fill="none" stroke={c} strokeWidth="0.5" opacity="0.3"/>

          {/* Frente - detalle circuital */}
          <line x1="80" y1="52" x2="140" y2="52" stroke={c} strokeWidth="0.5" opacity="0.4"/>
          <line x1="90" y1="44" x2="130" y2="44" stroke={c} strokeWidth="0.5" opacity="0.3"/>
          <circle cx="110" cy="44" r="2" fill={c} opacity="0.5"/>

          {/* OJOS */}
          {/* Ojo izquierdo */}
          <ellipse cx={isFem ? 85 : 83} cy="105" rx={isFem ? 10 : 11} ry={eyeH * 0.7}
            fill={c} opacity="0.9" filter={`url(#glow2_${agent.key})`}/>
          <ellipse cx={isFem ? 85 : 83} cy="105" rx={isFem ? 5 : 6} ry={eyeH * 0.4}
            fill="#000a14"/>
          <circle cx={isFem ? 83 : 81} cy="103" r="1.5" fill="#fff" opacity="0.8"/>
          {/* Cejas */}
          <path d={`M${isFem?74:72},${isFem?91:92} Q${isFem?85:83},${isFem?87:88} ${isFem?96:97},${isFem?91:92}`}
            stroke={c} strokeWidth={isFem?"1.2":"1.8"} fill="none" opacity="0.7"/>

          {/* Ojo derecho */}
          <ellipse cx={isFem ? 135 : 137} cy="105" rx={isFem ? 10 : 11} ry={eyeH * 0.7}
            fill={c} opacity="0.9" filter={`url(#glow2_${agent.key})`}/>
          <ellipse cx={isFem ? 135 : 137} cy="105" rx={isFem ? 5 : 6} ry={eyeH * 0.4}
            fill="#000a14"/>
          <circle cx={isFem ? 137 : 139} cy="103" r="1.5" fill="#fff" opacity="0.8"/>
          {/* Cejas */}
          <path d={`M${isFem?124:123},${isFem?91:92} Q${isFem?135:137},${isFem?87:88} ${isFem?146:148},${isFem?91:92}`}
            stroke={c} strokeWidth={isFem?"1.2":"1.8"} fill="none" opacity="0.7"/>

          {/* Nariz */}
          <path d="M107,122 Q110,135 113,122" stroke={c} strokeWidth="1" fill="none" opacity="0.5"/>
          <line x1="107" y1="136" x2="113" y2="136" stroke={c} strokeWidth="0.8" opacity="0.4"/>

          {/* BOCA */}
          <path
            d={`M90,${152 + mouthH*0.1} Q110,${148 - mouthH*0.5} 130,${152 + mouthH*0.1}`}
            stroke={c} strokeWidth="1.5" fill="none" opacity="0.9"/>
          {mouthOpen > 0.1 && (
            <ellipse cx="110" cy={152 + mouthH * 0.3} rx={18} ry={mouthH * 0.5}
              fill={c} opacity="0.3" filter={`url(#glow_${agent.key})`}/>
          )}

          {/* Mandbula */}
          <path d="M55,135 Q78,175 110,180 Q142,175 165,135"
            stroke={c} strokeWidth="1" fill="none" opacity="0.5"/>
        </g>

        {/* Hombros hologrficos */}
        <path d="M10,270 Q55,218 110,218 Q165,218 210,270"
          stroke={c} strokeWidth="1.5" fill="none" opacity="0.6"
          filter={`url(#glow_${agent.key})`}/>
        <path d="M25,280 Q65,230 110,228 Q155,230 195,280"
          stroke={c} strokeWidth="0.8" fill="none" opacity="0.3"/>

        {/* Indicadores de estado */}
        {listening && (
          <>
            <circle cx="40" cy="40" r="6" fill="none" stroke="#f00" strokeWidth="2" opacity="0.9"/>
            <circle cx="40" cy="40" r="3" fill="#f00" opacity="0.9"/>
            <text x="52" y="45" fill="#f00" fontSize="9" fontFamily="monospace" opacity="0.9">ESCUCHANDO</text>
          </>
        )}
        {speaking && !listening && (
          <text x="66" y="260" fill={c} fontSize="8" fontFamily="monospace" opacity="0.7">
             TRANSMITIENDO</text>
        )}

        {/* Lneas de datos laterales */}
        <text x="8" y="90" fill={c} fontSize="6" fontFamily="monospace" opacity="0.35">{agent.key.substring(0,4).toUpperCase()}</text>
        <text x="8" y="100" fill={c} fontSize="5" fontFamily="monospace" opacity="0.3">v3.1</text>
        <text x="8" y="110" fill={c} fontSize="5" fontFamily="monospace" opacity="0.25">IA</text>
        <text x="192" y="90" fill={c} fontSize="6" fontFamily="monospace" opacity="0.35" textAnchor="end">NEXUS</text>
        <text x="192" y="100" fill={c} fontSize="5" fontFamily="monospace" opacity="0.3" textAnchor="end">SSPC</text>

        {/* Pulso ring cuando activo */}
        {(speaking || listening) && (
          <ellipse cx="110" cy="130" rx={105 * pulse} ry={105 * pulse}
            stroke={listening ? "#f00" : c} strokeWidth="1.5" fill="none"
            opacity={0.5 * (1 - (pulse - 1) / 0.08)}/>
        )}
      </svg>

      {/* CSS animation keyframe */}
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

//  MAIN COMPONENT 
export default function AgenteAvatar() {
  const [activeAgent, setActiveAgent] = useState<Agent>(AGENTS[0]);
  const [input, setInput] = useState("");
  const [inputInterim, setInputInterim] = useState("");
  const sentRef = useRef(false);
  const [historial, setHistorial] = useState<{role:string;text:string;agent:string}[]>([]);
  const welcomedRef = useRef(false);
  const [speaking, setSpeaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [modeChat, setModeChat] = useState(false);
  const [idiomaIdx, setIdiomaIdx] = useState(0);
  const [sideOpen, setSideOpen] = useState(true);

  const speakingRef = useRef(false);
  const modeChatRef = useRef(false);
  const recognRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const idioma = IDIOMAS[idiomaIdx];

  useEffect(() => { modeChatRef.current = modeChat; }, [modeChat]);
  useEffect(() => { speakingRef.current = speaking; }, [speaking]);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior:"smooth" }); }, [historial]);

  // Presentacin al cambiar agente
  const selectAgent = useCallback((ag: Agent) => {
    unlockSpeech();
    stopAll();
    setActiveAgent(ag);
    setHistorial([]);
    setSpeaking(true); speakingRef.current = true;
    speakText(ag.intro, ag, idioma.code, () => {
      setSpeaking(false); speakingRef.current = false;
      if (modeChatRef.current) setTimeout(() => startListening(), 400);
    });
  }, [idioma.code]);

  // Enviar mensaje al backend
  const fixSpelling = (t: string): string => {
    const fixes: Record<string,string> = {
      "k":"que","q":"que","xq":"porque","pq":"porque","porq":"porque",
      "tb":"tambien","tmb":"tambien","tbn":"tambien","xfa":"por favor",
      "pf":"por favor","xfavor":"por favor","grax":"gracias","grac":"gracias",
      "sta":"esta","stas":"estas","ste":"este","stos":"estos",
      "ay":"hay","ahy":"hay","cuand":"cuando","qe":"que","si":"si",
      "mas":"mas","aki":"aqui","aca":"aca","alla":"alla","ahi":"ahi",
      "dnd":"donde","dnde":"donde","cuanto":"cuanto","cuantos":"cuantos",
      "pa":"para","x":"por","xa":"para","d":"de","dl":"del","ls":"los",
      "nd":"nada","nda":"nada","toy":"estoy","tas":"estas","tamos":"estamos",
      "bn":"bien","bien":"bien","mal":"mal","klr":"claro","ok":"de acuerdo",
      "xd":"","jaja":"","jeje":"","jiji":""
    };
    return t.split(/\b/).map(w => fixes[w.toLowerCase()] !== undefined ? fixes[w.toLowerCase()] : w).join("").replace(/\s+/g," ").trim();
  };
  const sendMessage = useCallback(async (txt: string, ag: Agent) => {
    const text = fixSpelling(txt.trim());
    if (!text || loading || speakingRef.current) return;
      if(sentRef.current) return; sentRef.current=true; setTimeout(()=>{sentRef.current=false;},500);
    setInput(""); setInputInterim("");
    setHistorial(h => [...h, { role:"user", text, agent:"user" }]);
    setLoading(true);
    try {
      abortRef.current = new AbortController();
      const r = await fetch("/api/chat", { method:"POST",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify({ agent: ag.key, message: text,
          lang: idioma.code, timestamp: new Date().toISOString() }) });
      const data = await r.json();
      const reply = (data.reply || data.message || "").trim() || data.error || "Respuesta recibida.";
      setHistorial(h => [...h, { role:"assistant", text: reply, agent: ag.key }]);
      setSpeaking(true); speakingRef.current = true;
      speakText(reply, ag, idioma.code, () => {
        setSpeaking(false); speakingRef.current = false;
        if (modeChatRef.current) setTimeout(() => startListening(), 400);
      });
    } catch (e) {
      const err = "Error de conexion con el sistema.";
      setHistorial(h => [...h, { role:"assistant", text: err, agent: ag.key }]);
      setSpeaking(true); speakingRef.current = true;
      speakText(err, ag, idioma.code, () => { setSpeaking(false); speakingRef.current = false; });
    } finally { setLoading(false); }
  }, [loading, idioma.code]);


  //  MICRFONO 
  const startListening = useCallback(() => {
    if (speakingRef.current) return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { alert("Tu navegador no soporta reconocimiento de voz."); return; }
    if (recognRef.current) { try { recognRef.current.stop(); } catch{} }
    const r = new SR();
    r.lang = idioma.code; r.continuous = false;
    r.interimResults = true; r.maxAlternatives = 1;
    r.onstart = () => setListening(true);
    r.onresult = (e: any) => {
      let final = ""; let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      setInputInterim(interim);
      if (final.trim()) { setInput(final.trim()); setInputInterim(""); }
    };
    r.onend = () => {
      setListening(false);
      setInputInterim("");
      setInput(prev => { if (prev.trim()) sendMessage(prev, activeAgent); return ""; });
    };
    r.onerror = () => { setListening(false); setInputInterim(""); };
    recognRef.current = r;
    r.start();
  }, [idioma.code, activeAgent, sendMessage]);

  const stopListening = useCallback(() => {
    if (recognRef.current) { try { recognRef.current.stop(); } catch{} }
    setListening(false); setInputInterim("");
  }, []);

  const stopAll = useCallback(() => {
    if(abortRef.current){abortRef.current.abort();abortRef.current=null;}
    window.speechSynthesis?.cancel();
    stopListening();
    setSpeaking(false); speakingRef.current = false;
    setModeChat(false); modeChatRef.current = false;
  }, [stopListening]);

  const toggleModeChat = useCallback(() => {
    unlockSpeech();
    if (modeChat) {
      setModeChat(false); modeChatRef.current = false; stopListening();
    } else {
      setModeChat(true); modeChatRef.current = true;
      if (!speakingRef.current) startListening();
    }
  }, [modeChat, stopListening, startListening]);

  //  RENDER 
  const ag = activeAgent;
  const C = ag.accent;

  return (
    <div onClick={unlockSpeech} style={{
      display:"flex", flexDirection:"column", height:"100%", minHeight:"100vh",
      background:"#000a14", color:"#e0f0ff", fontFamily:"'Courier New',monospace",
      userSelect:"none"
    }}>

      {/*  HEADER  */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
        padding:"8px 16px", borderBottom:`1px solid ${C}44`, background:"#000c1a",
        flexShrink:0 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <span style={{ color:C, fontSize:20, filter:`drop-shadow(0 0 6px ${C})` }}></span>
          <span style={{ color:C, fontWeight:"bold", fontSize:13, letterSpacing:3 }}>SANTI NEXUS</span>
          <span style={{ fontSize:9, opacity:0.5, marginLeft:4 }}>v3.1  SSPC</span>
        </div>
        {/* Selector de idioma */}
        <div style={{ display:"flex", gap:4 }}>
          {IDIOMAS.map((id,i) => (
            <button key={id.code} onClick={() => setIdiomaIdx(i)}
              style={{ background: i===idiomaIdx ? C+"33" : "transparent",
                border:`1px solid ${i===idiomaIdx ? C : C+"44"}`,
                color: i===idiomaIdx ? C : "#888", cursor:"pointer",
                borderRadius:4, padding:"2px 6px", fontSize:10, fontFamily:"monospace" }}>
              {id.label}
            </button>
          ))}
        </div>
      </div>

      {/*  MAIN AREA  */}
      <div style={{ display:"flex", flex:1, overflow:"hidden" }}>

        {/* Panel lateral de agentes */}
        <div style={{ width: sideOpen ? 140 : 44, flexShrink:0, borderRight:`1px solid ${C}33`,
          background:"#000c1a", overflow:"hidden", transition:"width 0.3s",
          display:"flex", flexDirection:"column" }}>
          <button onClick={() => setSideOpen(o => !o)}
            style={{ background:"transparent", border:"none", color:C, cursor:"pointer",
              padding:"8px", fontSize:14, alignSelf:"flex-end" }}>
            {sideOpen ? "" : ""}
          </button>
          {AGENTS.map(a => (
            <button key={a.key} onClick={() => selectAgent(a)}
              style={{
                background: a.key===ag.key ? a.accent+"22" : "transparent",
                border:"none", borderLeft:`3px solid ${a.key===ag.key ? a.accent : "transparent"}`,
                color: a.key===ag.key ? a.accent : "#666",
                cursor:"pointer", padding:"10px 8px", textAlign:"left",
                fontFamily:"monospace", fontSize:10, whiteSpace:"nowrap",
                width:"100%", transition:"all 0.2s"
              }}>
              <div style={{ color: a.accent, fontSize:16 }}></div>
              {sideOpen && <>
                <div style={{ fontWeight:"bold", fontSize:10 }}>{a.name}</div>
                <div style={{ fontSize:8, opacity:0.6, marginTop:2 }}>{a.role}</div>
              </>}
            </button>
          ))}
        </div>

        {/* Centro: avatar + chat */}
        <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden" }}>

          {/* Avatar + info del agente */}
          <div style={{ display:"flex", alignItems:"center", gap:16,
            padding:"12px 20px", borderBottom:`1px solid ${C}22`, flexShrink:0 }}>
            <HoloAvatar agent={ag} speaking={speaking} listening={listening}/>
            <div style={{ flex:1 }}>
              <div style={{ color:C, fontSize:22, fontWeight:"bold",
                letterSpacing:4, filter:`drop-shadow(0 0 10px ${C})` }}>
                {ag.name}
              </div>
              <div style={{ fontSize:11, opacity:0.7, marginTop:2 }}>{ag.role}</div>
              <div style={{ display:"flex", gap:8, marginTop:8 }}>
                <span style={{ fontSize:9, background:C+"22", color:C,
                  border:`1px solid ${C}44`, borderRadius:3, padding:"2px 6px" }}>
                  {speaking ? " TRANSMITIENDO" : listening ? " ESCUCHANDO" : " EN LNEA"}
                </span>
                {loading && <span style={{ fontSize:9, color:"#40c4ff", animation:"pulse 1s infinite" }}> PROCESANDO</span>}
              </div>
              {/* Controles de voz */}
              <div style={{ display:"flex", gap:8, marginTop:10 }}>
                <button onClick={() => { unlockSpeech(); listening ? stopListening() : startListening(); }}
                  style={{ background: listening ? "#f0023322" : C+"22",
                    border:`1px solid ${listening ? "#f00" : C}`,
                    color: listening ? "#f00" : C, cursor:"pointer",
                    padding:"6px 14px", borderRadius:4, fontSize:12, fontFamily:"monospace",
                    filter: listening ? "drop-shadow(0 0 6px #f00)" : `drop-shadow(0 0 4px ${C})` }}>
                  {listening ? " ESCUCHANDO..." : " HABLAR"}
                </button>
                <button onClick={toggleModeChat}
                  style={{ background: modeChat ? C+"33" : "transparent",
                    border:`1px solid ${modeChat ? C : C+"55"}`,
                    color: modeChat ? C : "#666", cursor:"pointer",
                    padding:"6px 12px", borderRadius:4, fontSize:11, fontFamily:"monospace" }}>
                  {modeChat ? " PAUSAR CHARLA" : " INICIAR CHARLA"}
                </button>
                <button onClick={stopAll}
                  style={{ background:"#1a0000", border:"1px solid #f0023366",
                    color:"#f00", cursor:"pointer",
                    padding:"6px 12px", borderRadius:4, fontSize:11, fontFamily:"monospace" }}>
                   SILENCIO
                </button>
            <select value={idioma.code} onChange={e=>setIdioma(IDIOMAS.find(i=>i.code===e.target.value)||IDIOMAS[0])}
              style={{marginLeft:8,padding:'4px 8px',background:'#111',color:'#0f0',border:'1px solid #0f0',borderRadius:4,fontSize:12,cursor:'pointer'}}>
              {IDIOMAS.map(i=><option key={i.code} value={i.code}>{i.label} - {i.name||i.code}</option>)}
            </select>
              </div>
            </div>
          </div>

          {/* Historial de chat */}
          <div style={{ flex:1, overflowY:"auto", padding:"12px 20px",
            display:"flex", flexDirection:"column", gap:8 }}>
            {historial.length === 0 && (
              <div style={{ textAlign:"center", opacity:0.3, fontSize:11, marginTop:40 }}>
                <div style={{ fontSize:30, marginBottom:8 }}></div>
                Haz clic en {ag.name} para iniciar  {idioma.label}
              </div>
            )}
            {historial.map((m, i) => (
              <div key={i} style={{
                alignSelf: m.role==="user" ? "flex-end" : "flex-start",
                maxWidth:"75%"
              }}>
                {m.role !== "user" && (
                  <div style={{ fontSize:9, color:C, opacity:0.7, marginBottom:2,
                    letterSpacing:2 }}>{ag.name}</div>
                )}
                <div style={{
                  background: m.role==="user" ? "#0a1a2a" : C+"11",
                  border: `1px solid ${m.role==="user" ? "#1a3a5a" : C+"33"}`,
                  borderRadius: m.role==="user" ? "12px 12px 2px 12px" : "2px 12px 12px 12px",
                  padding:"8px 12px", fontSize:12, lineHeight:1.5,
                  color: m.role==="user" ? "#c0d8f0" : "#e8f4ff"
                }}>
                  {m.text}
                </div>
              </div>
            ))}
            {inputInterim && (
              <div style={{ alignSelf:"flex-end", maxWidth:"75%" }}>
                <div style={{ background:"#050e18", border:"1px solid #40c4ff44",
                  borderRadius:"12px 12px 2px 12px", padding:"8px 12px",
                  fontSize:12, color:"#40c4ff88", fontStyle:"italic" }}>
                  {inputInterim}
                </div>
              </div>
            )}
            <div ref={chatEndRef}/>
          </div>

          {/* Input */}
          <div style={{ padding:"10px 16px", borderTop:`1px solid ${C}22`,
            display:"flex", gap:8, background:"#000a14", flexShrink:0 }}>
            <input value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key==="Enter" && !e.shiftKey) { e.preventDefault(); unlockSpeech(); sendMessage(input, ag); } }}
              placeholder={`Mensaje para ${ag.name}  ${idioma.label}  Enter para enviar...`}
              style={{ flex:1, background:"#050e18", border:`1px solid ${C}44`,
                color:"#e0f0ff", padding:"8px 12px", borderRadius:6,
                fontFamily:"monospace", fontSize:12, outline:"none" }}/>
            <button onClick={() => { unlockSpeech(); sendMessage(input, ag); }}
              disabled={loading || speaking}
              style={{ background: loading||speaking ? "#111" : C+"22",
                border:`1px solid ${loading||speaking ? "#333" : C}`,
                color: loading||speaking ? "#555" : C,
                cursor: loading||speaking ? "not-allowed" : "pointer",
                padding:"8px 16px", borderRadius:6, fontFamily:"monospace", fontSize:12 }}>
              {loading ? "..." : "ENVIAR "}
            </button>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes pulse { 0%,100%{opacity:0.5} 50%{opacity:1} }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #000a14; }
        ::-webkit-scrollbar-thumb { background: ${C}66; border-radius: 2px; }
      `}</style>
    </div>
  );
}