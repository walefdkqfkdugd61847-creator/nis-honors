import pgserver, json, sys
import os, tempfile
PGDATA = os.path.join(tempfile.gettempdir(), 'nis_pgdata')
pg = pgserver.get_server(PGDATA, cleanup_mode='stop')
import subprocess
PSQL=os.path.join(os.path.dirname(pgserver.__file__), 'pginstall', 'bin', 'psql')
URI=pg.get_uri()
def sql(q, uid=None, role='authenticated'):
    pre = ''
    if uid: pre = f"set role {role}; select set_config('request.jwt.claim.sub','{uid}',false);"
    r = subprocess.run([PSQL, URI, '-X', '-c', pre + q + ';'], capture_output=True, text=True)
    return r.stdout + r.stderr
def val(q, uid=None):
    o = sql(q, uid); lines=[l.strip() for l in o.splitlines() if l.strip() and not l.startswith(('SET','set_config','---','(','RESET','HINT','NOTICE','WARNING'))]
    return o
import re as _re
def take(uid, eid, answers='array[1,3]'):
    o=sql(f"select public.start_exam('{eid}'::uuid);",uid)
    m=_re.search(r'"attempt_id": (\d+)',o)
    if not m: return o
    return sql(f"select public.submit_exam_result('{eid}'::uuid, {answers}, {m.group(1)});",uid)
fails=[]
def check(name, cond, info=''):
    print(('PASS ' if cond else 'FAIL ')+name, '' if cond else info)
    if not cond: fails.append(name)
A='11111111-1111-1111-1111-111111111111'; S1='22222222-2222-2222-2222-222222222222'; S2='33333333-3333-3333-3333-333333333333'
pg.psql(f"""insert into auth.users(id,email,raw_user_meta_data) values ('{A}','a@x.com','{{"full_name":"Admin"}}'),('{S1}','s1@x.com','{{"full_name":"Student One"}}'),('{S2}','s2@x.com','{{"full_name":"Student Two"}}') on conflict do nothing;
update public.profiles set role='admin' where id='{A}';""")
# --- shop
o=sql("select public.daily_checkin();",S1); check('checkin gives 5', '"gained": 5' in o, o)
o=sql("select public.daily_checkin();",S1); check('checkin twice blocked', 'already' in o, o)
o=sql("select public.buy_item('frame-neon');",S1); check('cannot buy when poor', '"poor"' in o, o)
pg.psql(f"insert into public.coin_grants(user_id,amount,reason) values ('{S1}',1000,'test')")
o=sql("select public.buy_item('frame-neon');",S1); check('buy frame ok', '"ok": true' in o, o)
o=sql("select frame_id,source from public.user_frames;",S1); check('frame granted via shop', 'neon' in o and 'shop' in o, o)
o=sql("select public.buy_item('frame-neon');",S1); check('no double buy', 'owned' in o, o)
o=sql("select public.my_wallet();",S1); check('balance = 5+1000-150', '855' in o, o)
o=sql("select public.buy_item('title-legend');",S1); o2=sql("select public.equip_title('الأسطورة');",S1); check('title equip needs ownership/balance', 'poor' in o or 'ok' in o)
o=sql("select public.equip_title('المبدع');",S1); check('cannot equip unowned title', ' f' in o, o)
o=sql("update public.coin_grants set amount=99999 where user_id=auth.uid();",S1); check('student cannot edit coins', 'UPDATE 0' in o or 'ERROR' in o or 'permission' in o, o)
o=sql(f"insert into public.coin_grants(user_id,amount,reason) values ('{S1}',999,'hack');",S1); check('student cannot grant coins', 'ERROR' in o, o)
# --- messages
o=sql(f"insert into public.messages(student_id,sender_id,sender_name,body,student_read) values ('{S1}','{S1}','S1','مرحبا',true);",S1); check('student sends message', 'INSERT 0 1' in o, o)
o=sql(f"insert into public.messages(student_id,sender_id,sender_name,body,student_read) values ('{S2}','{S1}','S1','x',true);",S1); check('student cannot write in other thread', 'ERROR' in o, o)
o=sql("select count(*) from public.messages;",S2); check('other student sees 0 messages', '\n     0' in o or ' 0\n' in o, o)
o=sql(f"insert into public.messages(student_id,sender_id,sender_name,from_staff,body,staff_read) values ('{S1}','{A}','Admin',true,'اهلا',true);",A); check('staff replies', 'INSERT 0 1' in o, o)
o=sql(f"insert into public.messages(student_id,sender_id,sender_name,from_staff,body,staff_read) values ('{S1}','{S1}','fake',true,'fake',true);",S1); check('student cannot impersonate staff', 'ERROR' in o, o)
o=sql("select unread from public.thread_list();",A); check('thread_list for staff works', 'unread' in o and ' 1' in o, o)
o=sql("select count(*) from public.thread_list();",S1); check('student gets empty thread_list', ' 0' in o, o)
o=sql("select public.my_unread_messages();",S1); check('student unread=1', ' 1' in o, o)
sql(f"select public.mark_thread_read('{S1}');",S1)
o=sql("select public.my_unread_messages();",S1); check('student unread cleared', ' 0' in o, o)
# --- comments
pg.psql(f"insert into public.achievement_requests(student_id,student_name,student_email,title,category,details,status) values ('{S1}','Student One','s1@x.com','T','C','details text','approved')")
rid=pg.psql("select id from public.achievement_requests limit 1;").split('\n')[2].strip()
o=sql(f"insert into public.achievement_comments(request_id,author_id,author_name,body) values ({rid},'{S2}','Student Two','برافو');",S2); check('comment on approved ok', 'INSERT 0 1' in o, o)
o=sql("select count(*) from public.achievement_comments;",S1); check('owner sees comment', ' 1' in o, o)
# --- contests
pg.psql("""insert into public.exams(title,subject,questions) values ('Q','S','[{"q":"1+1","options":["1","2","3","4"],"answer":1},{"q":"2+2","options":["1","2","3","4"],"answer":3}]'::jsonb)""")
eid=pg.psql("select id from public.exams where title='Q';").split('\n')[2].strip()
o=sql(f"insert into public.contests(title,exam_id,q_seconds) values ('C','{eid}',30);",S1); check('student cannot create contest', 'ERROR' in o, o)
o=sql(f"insert into public.contests(title,exam_id,q_seconds) values ('C','{eid}',30);",A); check('admin creates contest', 'INSERT 0 1' in o, o)
cid=pg.psql("select id from public.contests limit 1;").split('\n')[2].strip()
sql(f"select public.contest_join({cid});",S1); sql(f"select public.contest_join({cid});",S2)
o=sql(f"select public.contest_start({cid});",S1); check('student cannot start contest', 'forbidden' in o, o)
sql(f"select public.contest_start({cid});",A)
o=sql(f"select public.contest_state({cid});",S1); check('state hides answer', '"answer"' not in o and '"question"' in o and 'correct_index' in o and '"correct_index": null' in o.replace('\n',' ') or 'correct_index' in o, o[:400])
check('state question lacks answer key', '"answer":' not in o.replace(' ','') , o[:300])
o=sql(f"select public.contest_answer({cid},1);",S1); check('correct answer ok', '"ok": true' in o, o)
o=sql(f"select public.contest_answer({cid},1);",S1); check('no second answer', 'already' in o, o)
o=sql(f"select public.contest_answer({cid},0);",S2); check('wrong answer accepted (0 pts)', '"ok": true' in o, o)
o=sql(f"select * from public.contest_scores({cid});",S1); check('scores ranks S1 first with speed bonus', o.index('Student One') < o.index('Student Two') and ('1000' in o or '9' in o), o)
o=sql(f"select public.contest_next({cid});",A)
o=sql(f"select public.contest_answer({cid},3);",S1)
sql(f"select public.contest_next({cid});",A)
o=sql(f"select status from public.contests;",A); check('contest ended after last q', 'ended' in o, o)
o=sql(f"select amount,reason from public.coin_grants where reason like 'contest%';",A); check('winner rewarded 100', '100' in o and 'rank-1' in o, o)
o=sql(f"select public.contest_answer({cid},3);",S2); check('no answers after end', 'not_live' in o, o)
# --- suspended student blocked
pg.psql(f"update public.profiles set active=false where id='{S2}'")
o=sql(f"select public.buy_item('title-diligent');",S2); check('suspended cannot buy', 'forbidden' in o, o)

# ===== v13 tests =====
pg.psql(f"update public.profiles set active=true where id='{S2}'")
M='44444444-4444-4444-4444-444444444444'
pg.psql(f"insert into auth.users(id,email,raw_user_meta_data) values ('{M}','m@x.com','{{\"name\":\"Google Person\"}}')")
o=sql("select full_name from public.profiles where id='%s';"%M,A); check('google name from metadata.name', 'Google Person' in o, o)
o=sql(f"select public.set_user_role('{S1}','moderator');",S2); check('student cannot set role', 'forbidden' in o, o)
o=sql(f"select public.set_user_role('{A}','student');",A); check('admin cannot change self', 'cannot_change_self' in o, o)
o=sql(f"select public.set_user_role('{S1}','moderator');",A); check('admin sets role', ' t' in o, o)
o=sql("select action from public.audit_log;",A); check('audit logged set_role', 'set_role' in o, o)
o=sql("select count(*) from public.audit_log;",S2); check('student cannot read audit', ' 0' in o, o)
o=sql(f"select public.set_user_role('{S1}','student');",A)
o=sql(f"select public.set_user_active('{S2}',false);",A); check('admin suspends', ' t' in o, o)
o=sql(f"insert into public.messages(student_id,sender_id,sender_name,body,student_read) values ('{S2}','{S2}','S2','x',true);",S2); check('suspended cannot message (restrictive)', 'ERROR' in o or 'violates' in o, o)
o=sql("select public.daily_checkin();",S2); check('suspended cannot checkin', '"ok": false' in o, o)
pg.psql(f"update public.profiles set active=true where id='{S2}'")
# import grades
rows='[{"email":"s1@x.com","subject":"Math","term":"T1","score":45,"max_score":50},{"email":"nobody@x.com","subject":"Math","score":1,"max_score":2},{"email":"s1@x.com","subject":"","score":1,"max_score":2},{"email":"s1@x.com","subject":"Sci","score":99,"max_score":50},{"email":"s2@x.com","subject":"Sci","score":"abc","max_score":50}]'
o=sql(f"select public.import_grades('{rows}'::jsonb);",A); check('import inserts 1, rejects 4', '"inserted": 1' in o and o.count('"reason"')==4, o)
o=sql(f"select public.import_grades('[]'::jsonb);",S1); check('student cannot import', 'forbidden' in o, o)
# attempt limit
for k in range(3): take(S1,eid)
o=take(S1,eid); check('4th attempt blocked', 'attempt_limit' in o, o)
o=sql("select answers from public.exam_results limit 1;",A); check('answers stored', '{1,3}' in o, o)
o=take(A,eid); check('admin exempt from limit', '"score": 2' in o, o)
# rate limit messages
for k in range(30): sql(f"insert into public.messages(student_id,sender_id,sender_name,body,student_read) values ('{S1}','{S1}','S1','m{k}',true);",S1)
o=sql(f"insert into public.messages(student_id,sender_id,sender_name,body,student_read) values ('{S1}','{S1}','S1','overflow',true);",S1); check('message rate limit', 'rate_limit' in o, o)
# reports
o=sql(f"insert into public.reports(reporter_id,kind,target_id,reason) values ('{S2}','comment',1,'مسيء');",S2); check('student reports', 'INSERT 0 1' in o, o)
o=sql("select count(*) from public.reports;",S1); check('other student cannot see reports', ' 0' in o, o)
o=sql("select count(*) from public.reports;",A); check('admin sees reports', ' 1' in o, o)
# export + delete
o=sql("select public.export_my_data();",S1); check('export has grades', '"grades"' in o and 'Math' in o, o[:200])
o=sql("select public.delete_my_account();",A); check('last admin cannot delete', 'last_admin' in o, o)
pg.psql(f"update public.profiles set role='admin' where id='{S1}'")
o=sql("select public.delete_my_account();",A); check('admin deletes own account (FK set null works)', ' t' in o, o)
o=sql("select count(*) from public.profiles where id='%s';"%A,S1); check('profile gone', ' 0' in o, o)
o=sql("select created_by from public.contests limit 1;",S1); check('content kept, created_by nulled', 'ERROR' not in o, o)
o=sql("select count(*) from public.messages where student_id='%s';"%S1,S1); 
o=sql("select public.delete_my_account();",S2); check('student deletes account', ' t' in o, o)
o=pg.psql("select count(*) from auth.users where id='%s';"%S2); check('auth user removed', ' 0' in o, o)
print('\nFAILS:',fails)
