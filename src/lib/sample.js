import * as XLSX from 'xlsx';

// נתונים מומצאים לחלוטין — לפיתוח ובדיקות בלבד
const FIRST = ['נועם', 'איתי', 'יונתן', 'עומר', 'דניאל', 'אורי', 'תמר', 'נוגה', 'שירה', 'מאיה', 'אלון', 'גיא', 'רועי', 'יעל', 'הדר', 'עידו', 'אביב', 'ליאור', 'שקד', 'עמית', 'רון', 'טל', 'נדב', 'אופיר', 'הילה', 'ליה', 'בן', 'אריאל', 'יובל', 'נטע'];
const LAST = ['כהן', 'לוי', 'מזרחי', 'פרץ', 'ביטון', 'אברהם', 'פרידמן', 'שפירא', 'אזולאי', 'דהן', 'גולן', 'רוזן', 'בן דוד', 'חדד', 'סגל', 'קפלן', 'אוחיון', 'ברק', 'טל', 'נחום'];
const CITIES = ['חיפה', 'באר שבע', 'מודיעין', 'רעננה', 'אשדוד', 'קריית שמונה', 'ירושלים', 'עפולה', 'אילת', 'רחובות'];
const UNITS = ['גולני', 'צנחנים', 'גבעתי', 'שריון', 'תותחנים', 'הנדסה', 'כפיר', 'נח"ל', 'איסוף קרבי', 'מודיעין'];
export const SAMPLE_TEAMS = ['1', '2', '3', '4'];

function rng(seed) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}

export function sampleCadets() {
  const r = rng(7);
  const out = [];
  let pn = 8100100;
  for (const team of SAMPLE_TEAMS) {
    for (let i = 0; i < 10; i++) {
      out.push({
        pn: String(pn++),
        first: FIRST[Math.floor(r() * FIRST.length)],
        last: LAST[Math.floor(r() * LAST.length)],
        team: `צוות ${team}`,
        phone: `5${String(Math.floor(r() * 1e8)).padStart(8, '0')}`, // בלי 0 מוביל, כמו שאקסל שומר
        tz: String(200000000 + Math.floor(r() * 99999999)),
        city: CITIES[Math.floor(r() * CITIES.length)],
        unit: UNITS[Math.floor(r() * UNITS.length)],
        note: i === 3 ? 'רגישות לבוטנים' : '',
      });
    }
  }
  return out;
}

const HEADERS = ['מ.א', 'שם פרטי', 'שם משפחה', 'צוות', 'טלפון נייד', 'ת.ז', 'ישוב', 'יחידת אם', 'הערות מהמחלקה'];
const toRow = (c) => [Number(c.pn), c.first, c.last, c.team, Number(c.phone), c.tz, c.city, c.unit, c.note];

// version 1 = קובץ ראשון; version 2 = קובץ מעודכן לבדיקת ייבוא חוזר
export function sampleWorkbook(version = 1) {
  const cadets = sampleCadets();
  if (version === 2) {
    cadets[0].phone = '529999999';
    cadets[1].team = 'צוות 2';
    cadets[5].city = 'תל אביב';
    cadets.push({ pn: '8100500', first: 'מתן', last: 'חדש', team: 'צוות 3', phone: '541112223', tz: '311111111', city: 'נתניה', unit: 'גולני', note: '' });
    cadets.push({ pn: '8100501', first: 'רותם', last: 'חדשה', team: 'צוות 4', phone: '541112224', tz: '311111112', city: 'חולון', unit: 'שריון', note: '' });
  }
  const aoa = [
    ['רשימת צוערים — פלוגה לדוגמה (נתונים מומצאים)'],
    [],
    HEADERS,
    ...cadets.map(toRow),
    ['', 'שורה', 'בלי מספר אישי', 'צוות 1', '', '', '', '', ''], // שורה שתיכשל: חסר מפתח
    [Number(cadets[2].pn), 'כפול', 'בקובץ', 'צוות 1', '', '', '', '', ''], // שורה שתיכשל: מפתח כפול
    [],
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = HEADERS.map(() => ({ wch: 14 }));
  XLSX.utils.book_append_sheet(wb, ws, 'צוערים');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['סיכום'], ['צוות', 'כמות'], ['1', 10], ['2', 10]]), 'סיכום');
  return wb;
}

export function sampleWorkbookArray(version = 1) {
  return XLSX.write(sampleWorkbook(version), { bookType: 'xlsx', type: 'array' });
}
