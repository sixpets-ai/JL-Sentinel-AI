import React, { useRef, useEffect, useState, useMemo, Suspense } from "react";
import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as THREE from "three";

const PALETA: Record<string, THREE.Color> = {
  SANTI:       new THREE.Color(0x00aaff),
  LORENA:      new THREE.Color(0x00ff88),
  JOSEMANUEL:  new THREE.Color(0xff8800),
  MAXIMILIANO: new THREE.Color(0xaa44ff),
  EMILIANO:    new THREE.Color(0xffcc00),
  KATERINE:    new THREE.Color(0xff44aa),
  SANTIAGO:    new THREE.Color(0x44ffcc),
};

const vert = `
attribute float aAlpha;
attribute vec3  aScatter;
uniform   float uT;
uniform   float uAssembly;
uniform   float uMouth;
varying   float vA;
varying   float vG;

void main(){
  vec3 p = mix(aScatter, position, uAssembly);
  float mouth = step(-0.08, p.y)*(1.0-step(0.02,p.y))*step(-0.06,p.z)*(1.0-step(0.0,p.z));
  p.y += mouth * uMouth * 0.015;
  p.z -= mouth * uMouth * 0.008;
  float ang = sin(uT*0.3)*0.07;
  float c2=cos(ang),s2=sin(ang);
  p.xz = vec2(c2*p.x-s2*p.z, s2*p.x+c2*p.z);
  vA = aAlpha * uAssembly;
  vG = mouth * uMouth;
  gl_PointSize = clamp((mix(2.0,4.0,vG)) * (600.0 / (-modelViewMatrix[3][2] + 0.001)), 1.0, 8.0);
  gl_Position  = projectionMatrix * modelViewMatrix * vec4(p,1.0);
}
`;

const frag = `
uniform vec3  uColor;
varying float vA;
varying float vG;
void main(){
  vec2  uv = gl_PointCoord - 0.5;
  float d  = length(uv);
  if(d > 0.5) discard;
  float core  = 1.0 - smoothstep(0.0, 0.22, d);
  float halo  = 1.0 - smoothstep(0.1,  0.5,  d);
  float bloom = mix(halo * 0.7, core + halo*1.2, vG);
  float scan  = 0.93 + 0.07*sin(gl_FragCoord.y * 3.14159 * 1.0);
  gl_FragColor = vec4(uColor * bloom * scan, vA * bloom * scan);
}
`;

function extractPoints(scene: THREE.Group, N: number): Float32Array {
  const all: number[] = [];
  scene.traverse((obj: any) => {
    if (obj.isMesh) {
      const geo = obj.geometry as THREE.BufferGeometry;
      const pos = geo.attributes.position;
      const mat = obj.matrixWorld;
      for (let i = 0; i < pos.count; i++) {
        const v = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
        v.applyMatrix4(mat);
        all.push(v.x, v.y, v.z);
      }
    }
  });
  if (all.length === 0) {
    console.error("[HoloAvatar] GLB vacio - 0 vertices, usando esfera fallback");
    for (let i = 0; i < N; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      all.push(Math.sin(ph)*Math.cos(th), Math.cos(ph), Math.sin(ph)*Math.sin(th));
    }
  }
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for (let i = 0; i < all.length; i+=3) {
    if(all[i]<minX)minX=all[i]; if(all[i]>maxX)maxX=all[i];
    if(all[i+1]<minY)minY=all[i+1]; if(all[i+1]>maxY)maxY=all[i+1];
    if(all[i+2]<minZ)minZ=all[i+2]; if(all[i+2]>maxZ)maxZ=all[i+2];
  }
  const cx=(minX+maxX)/2, cy=(minY+maxY)/2, cz=(minZ+maxZ)/2;
  const sx=maxX-minX, sy=maxY-minY, sz=maxZ-minZ;
  const sc = 1.8 / Math.max(sx, sy, sz, 0.001);
  console.log("[HoloAvatar] verts:", all.length/3, "bbox:", sx.toFixed(3), sy.toFixed(3), sz.toFixed(3), "scale:", sc.toFixed(4));
  const out = new Float32Array(N * 3);
  const src = all.length / 3;
  for (let i = 0; i < N; i++) {
    const j = Math.floor(Math.random() * src) * 3;
    out[i*3]   = (all[j]   - cx) * sc + (Math.random()-0.5)*0.012;
    out[i*3+1] = (all[j+1] - cy) * sc + (Math.random()-0.5)*0.012;
    out[i*3+2] = (all[j+2] - cz) * sc + (Math.random()-0.5)*0.012;
  }
  return out;
}

interface PCProps { agente: string; mouthOpen: number; }

function PointCloud({ agente, mouthOpen }: PCProps) {
  const color = PALETA[agente] || PALETA["SANTI"];
  const N = 18000;
  const gltf = useLoader(GLTFLoader, "/head.glb");

  const { geo, mat } = useMemo(() => {
    gltf.scene.updateMatrixWorld(true);
    const pts = extractPoints(gltf.scene, N);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pts.slice(), 3));
    const sc = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      sc[i*3]=(Math.random()-0.5)*5; sc[i*3+1]=(Math.random()-0.5)*5; sc[i*3+2]=(Math.random()-0.5)*5;
    }
    geo.setAttribute("aScatter", new THREE.BufferAttribute(sc, 3));
    const al = new Float32Array(N);
    for (let i = 0; i < N; i++) al[i] = 0.55 + Math.random()*0.45;
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(al, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag,
      uniforms: {
        uColor: { value: color.clone() }, uT: { value: 0 },
        uAssembly: { value: 0 }, uMouth: { value: 0 }, uBreath: { value: 0 },
      },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    return { geo, mat };
  }, [gltf, color]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const u = mat.uniforms;
    u.uT.value = t;
    u.uAssembly.value = Math.min(1, t / 3.5);
    u.uMouth.value = THREE.MathUtils.lerp(u.uMouth.value, mouthOpen, 0.2);
  });

  // rotation Y=PI gira la cara hacia la camara (modelo Lee Perry Smith mira -Z)
  return <points geometry={geo} material={mat} rotation={[0, Math.PI, 0]} />;
}

export interface HolographicAvatarProps {
  agente?: string;
  isHablando?: boolean;
  audioRef?: React.RefObject<HTMLAudioElement | null>;
}

export const HolographicAvatar: React.FC<HolographicAvatarProps> = ({
  agente = "SANTI", isHablando = false, audioRef,
}) => {
  const color  = PALETA[agente] || PALETA["SANTI"];
  const hex    = "#" + color.getHexString();
  const nombre = agente.charAt(0) + agente.slice(1).toLowerCase();
  const [mouthOpen, setMouthOpen] = useState(0);
  const analyserRef  = useRef<AnalyserNode|null>(null);
  const rafRef       = useRef<number>(0);
  const audioCtxRef  = useRef<AudioContext|null>(null);
  const srcRef       = useRef<MediaElementAudioSourceNode|null>(null);

  useEffect(() => {
    const data = new Uint8Array(128);
    const loop = () => {
      rafRef.current = requestAnimationFrame(loop);
      if (!analyserRef.current || !isHablando) { setMouthOpen(v => Math.max(0, v*0.8)); return; }
      analyserRef.current.getByteFrequencyData(data);
      let sum = 0; for (let i=4;i<22;i++) sum+=data[i];
      setMouthOpen(Math.min(1,(sum/18)/110));
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isHablando]);

  useEffect(() => {
    const audio = audioRef?.current;
    if (!audio) return;
    const onPlay = () => {
      try {
        if (!audioCtxRef.current) audioCtxRef.current = new AudioContext();
        const ctx = audioCtxRef.current;
        if (ctx.state==="suspended") ctx.resume();
        if (!srcRef.current) {
          const src = ctx.createMediaElementSource(audio);
          const an  = ctx.createAnalyser();
          an.fftSize=256; an.smoothingTimeConstant=0.65;
          src.connect(an); an.connect(ctx.destination);
          analyserRef.current=an; srcRef.current=src;
        }
      } catch(e){ console.warn("[HoloAvatar]",e); }
    };
    audio.addEventListener("play", onPlay);
    return () => audio.removeEventListener("play", onPlay);
  }, [audioRef]);

  return (
    <div style={{ width:"100%", height:"100%", position:"relative", background:"#000308", borderRadius:"12px", overflow:"hidden" }}>
      <Canvas
        camera={{ position:[0, 0, 2.2], fov:45, near:0.01, far:100 }}
        gl={{ antialias:true, alpha:false, powerPreference:"high-performance" }}
        style={{ width:"100%", height:"100%" }}
        onCreated={({ gl }) => { console.log("[HoloAvatar] Canvas creado:", gl.domElement.width, "x", gl.domElement.height); }}
      >
        <color attach="background" args={["#000308"]} />
        <Suspense fallback={null}>
          <PointCloud agente={agente} mouthOpen={mouthOpen} />
        </Suspense>
      </Canvas>
      <div style={{ position:"absolute", inset:0, pointerEvents:"none", display:"flex", flexDirection:"column", justifyContent:"space-between", padding:"14px 16px" }}>
        <div style={{ display:"flex", justifyContent:"space-between" }}>
          <span style={{ fontSize:"10px", letterSpacing:"3px", color:hex, fontFamily:"monospace", opacity:0.8, textShadow:`0 0 8px ${hex}` }}>&#9670; AGENTE IA &middot; SSPC</span>
          <span style={{ fontSize:"9px", letterSpacing:"2px", color:hex, fontFamily:"monospace", opacity:0.6 }}>{isHablando ? "● TRANSMITIENDO" : "○ EN ESPERA"}</span>
        </div>
        <div style={{ textAlign:"center" }}>
          <div style={{ fontSize:"22px", fontWeight:700, letterSpacing:"6px", color:hex, fontFamily:"monospace", textShadow:`0 0 20px ${hex}, 0 0 40px ${hex}66` }}>{nombre}</div>
          <div style={{ fontSize:"9px", letterSpacing:"4px", color:hex, fontFamily:"monospace", opacity:0.5, marginTop:"2px" }}>COMANDANTE IA &middot; NEXUS</div>
        </div>
        <div style={{ display:"flex", justifyContent:"space-between" }}>
          {["SYS:OK","ENC:AES","NET:SSPC"].map(t => (
            <span key={t} style={{ fontSize:"8px", letterSpacing:"2px", color:hex, fontFamily:"monospace", opacity:0.5 }}>{t}</span>
          ))}
        </div>
      </div>
      {[
        {top:0,left:0,borderTop:`2px solid ${hex}`,borderLeft:`2px solid ${hex}`},
        {top:0,right:0,borderTop:`2px solid ${hex}`,borderRight:`2px solid ${hex}`},
        {bottom:0,left:0,borderBottom:`2px solid ${hex}`,borderLeft:`2px solid ${hex}`},
        {bottom:0,right:0,borderBottom:`2px solid ${hex}`,borderRight:`2px solid ${hex}`},
      ].map((s,i)=>(
        <div key={i} style={{ position:"absolute", width:16, height:16, opacity:0.7, ...s }} />
      ))}
    </div>
  );
};

export default HolographicAvatar;
