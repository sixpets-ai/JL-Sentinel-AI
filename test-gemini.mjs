import 'dotenv/config';
import { GoogleGenerativeAI } from "@google/generative-ai";
const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
if(!key){ console.log("NO HAY LLAVE GEMINI en .env"); process.exit(0); }
console.log("Llave encontrada:", key.slice(0,8)+"...");
const genAI = new GoogleGenerativeAI(key);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash", tools: [{ googleSearchRetrieval: {} }] });
try {
  const r = await model.generateContent("Dame una noticia de seguridad en Mexico de esta semana con fuente y fecha.");
  const resp = r.response;
  console.log("RESPUESTA:", resp.text().slice(0,500));
  const gm = resp.candidates && resp.candidates[0] && resp.candidates[0].groundingMetadata;
  console.log("GROUNDING:", gm ? "SI - busco en vivo" : "NO - sin busqueda");
} catch(e) {
  console.log("ERROR:", e.message);
}
