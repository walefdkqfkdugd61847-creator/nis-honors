// Minimal CSV helpers for the grades importer (handles BOM, quotes, Arabic digits, , ; tab delimiters).
const AR = '٠١٢٣٤٥٦٧٨٩';
export const toAsciiDigits = v => String(v ?? '').replace(/[٠-٩]/g, d => AR.indexOf(d)).replace('٫', '.').replace('،', ',');

export function parseCsv(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const first = src.split(/\r?\n/, 1)[0] || '';
  const delim = [',', ';', '\t'].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && src[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(x => x.trim() !== '')) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell); if (row.some(x => x.trim() !== '')) rows.push(row);
  return rows.map(r => r.map(x => x.trim()));
}

const KEYS = { email: ['email', 'البريد', 'البريد الإلكتروني', 'ايميل', 'الإيميل'], subject: ['subject', 'المادة'], term: ['term', 'الفصل', 'الترم'], score: ['score', 'الدرجة', 'الدرجه'], max_score: ['max', 'max_score', 'الدرجة العظمى', 'النهاية العظمى', 'من'] };

export function gradesFromCsv(text) {
  const rows = parseCsv(text);
  if (!rows.length) return { rows: [], problems: ['الملف فارغ.'] };
  const header = rows[0].map(h => h.toLowerCase());
  const idx = {};
  Object.entries(KEYS).forEach(([k, names]) => { const i = header.findIndex(h => names.includes(h)); if (i >= 0) idx[k] = i; });
  const hasHeader = idx.email !== undefined && idx.score !== undefined;
  const map = hasHeader ? idx : { email: 0, subject: 1, term: 2, score: 3, max_score: 4 };
  const body = hasHeader ? rows.slice(1) : rows;
  const problems = [];
  if (body.length > 500) problems.push('الحد الأقصى 500 صف في المرة الواحدة.');
  const out = body.slice(0, 500).map(r => ({
    email: (r[map.email] || '').trim(), subject: (r[map.subject] || '').trim(), term: (r[map.term] || '').trim(),
    score: toAsciiDigits(r[map.score]).trim(), max_score: toAsciiDigits(r[map.max_score] ?? '100').trim() || '100',
  }));
  return { rows: out, problems };
}

export const GRADES_TEMPLATE = '\uFEFFemail,subject,term,score,max_score\nstudent@example.com,Math,الفصل الأول,45,50\n';
