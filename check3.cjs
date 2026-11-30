const fs=require('fs');
const c=fs.readFileSync('App.tsx','utf8');
const i=c.indexOf('HolographicAvatar agente=');
console.log(c.slice(Math.max(0,i-100),i+200));
