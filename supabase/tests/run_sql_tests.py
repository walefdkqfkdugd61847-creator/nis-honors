import pgserver, sys, os, re, shutil, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
PGDATA = os.path.join(tempfile.gettempdir(), 'nis_pgdata')
shutil.rmtree(PGDATA, ignore_errors=True)
pg = pgserver.get_server(PGDATA, cleanup_mode='stop')
def run(sql, label=''):
    out = pg.psql('\\set ON_ERROR_STOP on\n' + sql)
    bad = [l for l in out.splitlines() if 'ERROR' in l or 'FATAL' in l]
    if bad: print('FAIL', label, '\n', out[-1500:]); sys.exit(1)
    return out
run('''
create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth;
create table auth.users(id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb, email_confirmed_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
create publication supabase_realtime;
grant usage on schema public, auth to anon, authenticated;
alter default privileges in schema public grant all on tables to authenticated;
alter default privileges in schema public grant all on sequences to authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
''','stub')
base=os.path.join(HERE, '..') + os.sep
order=['schema.sql','setup.sql','exams.sql','settings.sql','data.sql','sections.sql','frames.sql','upgrade.sql','v10.sql','v11.sql','v12.sql','v13.sql','v14.sql','v15.sql','v16.sql','v17.sql']+sys.argv[1:]
for f in order:
    if not os.path.exists(base+f): print('skip',f); continue
    run(open(base+f,encoding='utf8').read(), f); print('ok',f)
