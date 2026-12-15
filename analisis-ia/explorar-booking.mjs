import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { StringDecoder } from 'node:string_decoder';

const url = 'https://huggingface.co/datasets/Booking-com/accommodation-reviews/resolve/e72374fb655787f842e1479624f8e1ee00b189bd/val.csv';
if (!existsSync('booking-val.tmp.csv')) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Descarga: HTTP ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream('booking-val.tmp.csv'));
}
let headers, cells = [], field = '', quoted = false, pendingQuote = false, total = 0, hits = 0;
const sample = [], decoder = new StringDecoder('utf8');
const relevant = /\b(spa|massage|massages|wellness|therapist|treatment|treatments)\b/i;
function row() {
  cells.push(field); field = '';
  if (!headers) headers = cells;
  else {
    total++;
    const item = Object.fromEntries(headers.map((name, i) => [name, cells[i]]));
    const review = [item.review_title, item.review_positive, item.review_negative].filter(Boolean).join(' ');
    if (relevant.test(review)) {
      hits++;
      if (sample.length < 50) sample.push({ title: item.review_title, positive: item.review_positive, negative: item.review_negative, score: item.review_score });
    }
  }
  cells = [];
}
function consume(s) {
  for (const ch of s) {
    if (quoted) {
      if (pendingQuote) {
        pendingQuote = false;
        if (ch === '"') { field += '"'; continue; }
        quoted = false;
      } else if (ch === '"') { pendingQuote = true; continue; }
      else { field += ch; continue; }
    }
    if (ch === '"' && field === '') quoted = true;
    else if (ch === ',') { cells.push(field); field = ''; }
    else if (ch === '\n') row();
    else if (ch !== '\r') field += ch;
  }
}
for await (const chunk of createReadStream('booking-val.tmp.csv')) consume(decoder.write(chunk));
consume(decoder.end());
if (field || cells.length) row();
const { writeFile } = await import('node:fs/promises');
await writeFile('booking-muestra.tmp.json', JSON.stringify(sample, null, 2));
console.log(JSON.stringify({ total, hits, sample: sample.length, headers }));
