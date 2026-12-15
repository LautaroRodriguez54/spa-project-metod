import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const base = new URL('./', import.meta.url);
const reviews = JSON.parse(await readFile(fileURLToPath(new URL('datos-locales/booking-muestra.json', base)), 'utf8')).slice(0, 10);
const models = process.argv.slice(2).length ? process.argv.slice(2) : ['qwen2.5:3b', 'gemma3:4b', 'qwen2.5:7b'];
let results = [];
try { results = JSON.parse(await readFile(fileURLToPath(new URL('datos-locales/comparacion-modelos.json', base)), 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
for (const model of models) {
  console.log(`Evaluando ${model}...`);
  const entries = [];
  for (let i = 0; i < reviews.length; i++) {
    const { title, positive, negative } = reviews[i];
    const prompt = `Analiza solamente la siguiente opinion en ingles. Responde en espanol con una frase sobre el spa y nada mas. No inventes. Opinion: ${JSON.stringify({title, positive, negative})}`;
    const start = Date.now();
    const r = await fetch('http://127.0.0.1:11434/api/generate', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({model, prompt, stream:false, options:{temperature:0, num_predict:150}}), signal: AbortSignal.timeout(240000) });
    if (!r.ok) throw Error(`${model}: HTTP ${r.status} ${await r.text()}`);
    const result = await r.json();
    entries.push({id:i+1, respuesta:result.response, segundos:Math.round((Date.now()-start)/100)/10});
    console.log(`${i+1}: ${result.response}`);
  }
  results = results.filter(result => result.modelo !== model);
  results.push({modelo:model, respuestas:entries});
  await writeFile(fileURLToPath(new URL('datos-locales/comparacion-modelos.json', base)), JSON.stringify(results,null,2));
}
