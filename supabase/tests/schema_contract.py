"""Schema contract check: every column the web client names in .from('table')...(select/order/eq/insert/update/...)
must exist in the real database schema. Run after run_sql_tests.py (needs the same temp Postgres)."""
import os, re, sys, glob, tempfile, pgserver

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..', 'src')
pg = pgserver.get_server(os.path.join(tempfile.gettempdir(), 'nis_pgdata'), cleanup_mode='stop')
rows = pg.psql("select table_name||'.'||column_name from information_schema.columns where table_schema='public'")
cols = {}
for line in rows.splitlines():
    line = line.strip()
    if '.' in line and ' ' not in line:
        t, c = line.split('.', 1); cols.setdefault(t, set()).add(c)

FILTERS = r"(?:order|eq|neq|in|gte|gt|lt|lte|ilike|like|is|contains)"
problems = []
for path in glob.glob(os.path.join(SRC, '**', '*.js*'), recursive=True):
    if '/dev/' in path or '__tests__' in path: continue
    text = open(path, encoding='utf8').read()
    for m in re.finditer(r"\.from\('(\w+)'\)", text):
        table = m.group(1)
        if table not in cols: problems.append((path, table, '(table missing)')); continue
        chunk = text[m.end(): m.end() + 700]
        end = re.search(r";\s*\n|\n\s*\n|\bawait\b|\bconst\b", chunk[20:])
        chunk = chunk[: (end.start() + 20) if end else 700]
        nxt = re.search(r"\.from\('", chunk)
        if nxt: chunk = chunk[: nxt.start()]
        used = set()
        for f in re.finditer(r"\." + FILTERS + r"\('([a-z_]+)'", chunk): used.add(f.group(1))
        s = re.search(r"\.select\('([^']*)'", chunk)
        if s and '(' not in s.group(1) and s.group(1).strip() != '*':
            for c in s.group(1).split(','):
                c = c.strip()
                if c: used.add(c)
        for w in re.finditer(r"\.(?:insert|update|upsert)\(\{", chunk):
            depth, i, start = 1, w.end(), w.end()
            while i < len(chunk) and depth:
                depth += (chunk[i] == '{') - (chunk[i] == '}'); i += 1
            raw = chunk[start:i - 1]
            while re.search(r"\{[^{}]*\}", raw): raw = re.sub(r"\{[^{}]*\}", "0", raw)  # drop nested objects (jsonb values)
            body = re.sub(r"\([^()]*\)", "()", raw)
            for k in re.finditer(r"(?:^|,)\s*([a-z_]+)\s*(?::|,|$)", body): used.add(k.group(1))
        for c in used:
            if c not in cols[table]: problems.append((os.path.relpath(path, SRC), table, c))
for p in sorted(set(problems)): print('MISSING', *p)
print('schema contract:', 'FAIL' if problems else 'OK', f'({len(set(problems))} problems)')
sys.exit(1 if problems else 0)
