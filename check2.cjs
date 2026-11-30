const fs=require('fs');
const c=fs.readFileSync('App.tsx','utf8');
const i=c.indexOf('agentes');
console.log(c.slice(Math.max(0,i-50),i+200));
