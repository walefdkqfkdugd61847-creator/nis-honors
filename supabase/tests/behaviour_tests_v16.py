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
def one(q): return pg.psql(q).split('\n')[2].strip()
A='11111111-1111-1111-1111-111111111111'; S1='22222222-2222-2222-2222-222222222222'; S2='33333333-3333-3333-3333-333333333333'
T='44444444-4444-4444-4444-444444444444'; P='55555555-5555-5555-5555-555555555555'; MD='66666666-6666-6666-6666-666666666666'
pg.psql(f"""insert into auth.users(id,email,raw_user_meta_data) values ('{A}','a@school.edu','{{}}'),('{S1}','s1@school.edu','{{"full_name":"Student One"}}'),('{S2}','s2@school.edu','{{"full_name":"Student Two"}}'),('{T}','t@school.edu','{{"full_name":"Teacher"}}'),('{P}','p@gmail.com','{{"full_name":"Parent"}}');
update public.profiles set role='admin' where id='{A}'; update public.profiles set role='teacher' where id='{T}';""")
pg.psql("insert into public.classes(name) values ('1-A'),('1-B')")
ca=one("select id from public.classes where name='1-A';"); cb=one("select id from public.classes where name='1-B';")
pg.psql(f"update public.profiles set class_id={ca} where id='{S1}'; update public.profiles set class_id={cb} where id='{S2}'; insert into public.teacher_classes values ('{T}',{ca}); insert into public.parent_links values ('{P}','{S1}'); update public.profiles set role='parent' where id='{P}'")
# frames + shop
o=pg.psql(f"insert into public.user_frames(user_id,frame_id,source) values ('{S1}','angel','admin')"); check('new frame ids accepted', 'INSERT 0 1' in o, o)
o=sql("select count(*) from public.shop_items where id in ('frame-angel','frame-samurai','frame-quantum');",S1); check('3 new shop items', ' 3' in o, o)
# settings + AI
o=sql("select count(*) from public.app_settings;",S1); check('student reads settings', ' 2' in o, o)
o=sql("update public.app_settings set value='999'::jsonb where key='ai_daily_limit';",S1); check('student cannot change settings', 'UPDATE 0' in o or 'ERROR' in o, o)
o=sql("update public.app_settings set value='2'::jsonb where key='ai_daily_limit';",A); check('admin changes AI limit', 'UPDATE 1' in o, o)
o=sql("select public.ai_begin();",S1); check('ai_begin ok (remaining 1)', '"ok": true' in o and '"remaining": 1' in o, o)
sql("select public.ai_begin();",S1)
o=sql("select public.ai_begin();",S1); check('ai limit enforced at 2/day', '"error": "limit"' in o, o)
o=sql("select public.ai_begin();",T); check('teacher gets 3x limit', '"ok": true' in o and '"limit": 6' in o, o)
o=sql("select public.ai_status();",S1); check('ai_status shows used=2', '"used": 2' in o, o)
pg.psql("update public.app_settings set value='false'::jsonb where key='ai_enabled'")
o=sql("select public.ai_begin();",S2); check('ai disabled by admin', '"error": "disabled"' in o, o)
pg.psql("update public.app_settings set value='true'::jsonb where key='ai_enabled'")
pg.psql(f"update public.profiles set active=false where id='{S2}'")
o=sql("select public.ai_begin();",S2); check('suspended cannot use AI', '"error": "forbidden"' in o, o)
pg.psql(f"update public.profiles set active=true where id='{S2}'")
o=sql(f"insert into public.ai_messages(user_id,role,content) values ('{S1}','user','hi');",S1); check('client cannot write ai_messages', 'ERROR' in o, o)
pg.psql(f"insert into public.ai_messages(user_id,role,content) values ('{S1}','user','hi'),('{S1}','assistant','hello')")
o=sql("select count(*) from public.ai_messages;",S1); o2=sql("select count(*) from public.ai_messages;",S2); check('ai history private', ' 2' in o and ' 0' in o2, o+o2)
sql("select public.ai_clear_history();",S1); o=sql("select count(*) from public.ai_messages;",S1); check('clear history works', ' 0' in o, o)
# leaderboards
pg.psql(f"insert into public.achievement_requests(student_id,student_name,student_email,title,category,details,status,reviewed_at) values ('{S1}','Student One','s1','new','C','d','approved',now()),('{S2}','Student Two','s2','old','C','d','approved',now() - interval '10 days')")
o=sql("select student_name, xp from public.weekly_leaderboard() order by xp desc limit 2;",S2); check('weekly lb counts only last 7 days', 'Student One' in o and '100' in o and not 'Student Two |  100' in o, o)
pg.psql(f"insert into public.grades(student_id,student_name,subject,term,score,max_score) values ('{S1}','S1','M','T',9,10),('{S2}','S2','M','T',5,10)")
o=sql("select student_name from public.class_leaderboard();",S1); check('class lb only my class', 'Student One' in o and 'Student Two' not in o, o)
o=sql("select count(*) from public.class_leaderboard();",P); check('parent has no class lb', ' 0' in o, o)
# practice exam
pg.psql("""insert into public.exams(title,subject,duration,duration_min,practice,questions) values ('Practice','S','1',1,true,'[{"q":"a","options":["1","2"],"answer":1}]'::jsonb)""")
e=one("select id from public.exams where title='Practice';")
for i in range(5): o=take(S1,e,'array[1]')
check('practice: unlimited attempts + correct revealed', '"practice": true' in o and '"correct": [1]' in o.replace('\n',' '), o)
o=pg.psql(f"select count(*) from public.exam_results where exam_id='{e}'"); check('practice results not stored', ' 0' in o, o)
# shop deal
o=sql("select public.shop_deal();",S1); check('daily deal returns an item with 25% off', '"pct": 25' in o and '"item_id"' in o, o)
import re as _r2
iid=_r2.search(r'"item_id": "([^"]+)"',o).group(1); price=int(_r2.search(r'"price": (\d+)',o).group(1))
pg.psql(f"insert into public.coin_grants(user_id,amount,reason) values ('{S1}',5000,'t')")
bal0=sql("select public.my_wallet();",S1); b0=int(_r2.search(r'"balance": (\d+)',bal0).group(1))
o=sql(f"select public.buy_item('{iid}');",S1); check('buying deal item pays discounted price', f'"paid": {price}' in o, o)
bal1=sql("select public.my_wallet();",S1); b1=int(_r2.search(r'"balance": (\d+)',bal1).group(1)); check('balance dropped by discounted price', b0-b1==price, f'{b0}-{b1}!={price}')
# homework
dueq="now() + interval '3 days'"
o=sql(f"insert into public.assignments(class_id,title,description,due_at,max_score,created_by) values ({ca},'HW1','d',{dueq},10,'{T}');",T); check('teacher creates homework for own class', 'INSERT 0 1' in o, o)
o=sql(f"insert into public.assignments(class_id,title,description,due_at,max_score,created_by) values ({cb},'HWB','d',{dueq},10,'{T}');",T); check('teacher cannot create for other class', 'ERROR' in o, o)
o=sql(f"insert into public.assignments(class_id,title,due_at,created_by) values ({ca},'hack',{dueq},'{S1}');",S1); check('student cannot create assignment', 'ERROR' in o, o)
pg.psql(f"insert into public.assignments(class_id,title,description,due_at,max_score,created_by) values ({cb},'HWB','d',{dueq},10,'{A}')")
o=sql("select title from public.assignments;",S1); check('student sees only own class homework', 'HW1' in o and 'HWB' not in o, o)
o=sql("select title from public.assignments;",P); check("parent sees child's class homework", 'HW1' in o and 'HWB' not in o, o)
hw=one("select id from public.assignments where title='HW1';"); hb=one("select id from public.assignments where title='HWB';")
o=sql(f"insert into public.submissions(assignment_id,student_id,student_name,body) values ({hw},'{S1}','Student One','my answer');",S1); check('student submits homework', 'INSERT 0 1' in o, o)
o=sql(f"insert into public.submissions(assignment_id,student_id,student_name,body) values ({hb},'{S1}','Student One','x');",S1); check('cannot submit to other class homework', 'ERROR' in o, o)
o=sql(f"insert into public.submissions(assignment_id,student_id,student_name,body,score) values ({hw},'{S2}','x','y',10);",S2); check('cannot self-grade/submit wrong class', 'ERROR' in o, o)
o=sql("update public.submissions set body='edited' where student_id=auth.uid();",S1); check('student edits before grading', 'UPDATE 1' in o, o)
o=sql("select title, body from public.notifications n join public.assignments a on false;",S1) if False else ''
o=pg.psql(f"select count(*) from public.notifications where user_id='{T}' and title like 'تسليم واجب%'"); check('submission notifies teacher', ' 1' in o, o)
o=pg.psql(f"select count(*) from public.notifications where user_id='{S1}' and title like 'واجب جديد%'"); check('new homework notified class students', ' 1' in o, o)
sid=one("select id from public.submissions limit 1;")
o=sql(f"select public.grade_submission({sid}, 8, 'good');",S1); check('student cannot grade', 'forbidden' in o, o)
o=sql(f"select public.grade_submission({sid}, 99, 'x');",T); check('score above max rejected', 'bad_score' in o, o)
o=sql(f"select public.grade_submission({sid}, 8, 'good job');",T); check('teacher grades own class', ' t' in o, o)
o=sql("update public.submissions set body='late edit' where student_id=auth.uid();",S1); check('cannot edit after grading', 'UPDATE 0' in o, o)
o=sql("select score, feedback from public.submissions;",S1); check('student sees grade + feedback', '8' in o and 'good job' in o, o)
o=pg.psql(f"select count(*) from public.notifications where user_id='{S1}' and title like 'تم تصحيح%'"); check('grading notifies student', ' 1' in o, o)
o=sql("select count(*) from public.submissions;",S2); check('other student sees no submissions', ' 0' in o, o)
o=sql("select count(*) from public.submissions;",P); check('parent sees child submission', ' 1' in o, o)
o=sql("select count(*) from public.submissions;",T); check('teacher sees own class submissions', ' 1' in o, o)
print('\nFAILS:',fails)
