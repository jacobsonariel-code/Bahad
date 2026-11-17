// יוצר קבצי דוגמה עם נתונים מומצאים בתיקייה sample/ (מוחרגים מ-git דרך *.xlsx)
import { writeFileSync, mkdirSync } from 'node:fs';
import { sampleWorkbookArray } from '../src/lib/sample.js';
const dir = new URL('../sample/', import.meta.url);
mkdirSync(dir, { recursive: true });
writeFileSync(new URL('cadets-sample.xlsx', dir), Buffer.from(sampleWorkbookArray(1)));
writeFileSync(new URL('cadets-sample-v2.xlsx', dir), Buffer.from(sampleWorkbookArray(2)));
console.log('נוצרו: sample/cadets-sample.xlsx, sample/cadets-sample-v2.xlsx');
