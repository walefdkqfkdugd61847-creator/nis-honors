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
pg.psql(f"""insert into auth.users(id,email,raw_user_meta_data) values ('{A}','a@school.edu','{{"full_name":"Admin"}}'),('{S1}','s1@school.edu','{{"full_name":"Student One"}}'),('{S2}','s2@school.edu','{{"full_name":"Student Two"}}');
update public.profiles set role='admin' where id='{A}';""")
# domains
sql("insert into public.allowed_domains(domain) values ('school.edu');",A)
o=pg.psql("select count(*) from public.allowed_domains;"); check('admin adds domain', ' 1' in o, o)
o=sql("insert into public.allowed_domains(domain) values ('evil.com');",S1); check('student cannot add domain', 'ERROR' in o, o)
r=subprocess.run([PSQL,URI,'-X','-c',"insert into auth.users(id,email) values (gen_random_uuid(),'x@gmail.com');"],capture_output=True,text=True); check('blocked domain rejected', 'domain_not_allowed' in (r.stdout+r.stderr), r.stderr)
r=subprocess.run([PSQL,URI,'-X','-c',"insert into auth.users(id,email) values (gen_random_uuid(),'ok@school.edu');"],capture_output=True,text=True); check('allowed domain accepted', 'INSERT 0 1' in r.stdout, r.stderr)
pg.psql("delete from public.allowed_domains;")
r=subprocess.run([PSQL,URI,'-X','-c',"insert into auth.users(id,email) values (gen_random_uuid(),'open@gmail.com');"],capture_output=True,text=True); check('open when list empty', 'INSERT 0 1' in r.stdout, r.stderr)
# classes + targeting
sql("insert into public.classes(name) values ('1-A'),('1-B');",A)
ca=pg.psql("select id from public.classes where name='1-A';").split('\n')[2].strip(); cb=pg.psql("select id from public.classes where name='1-B';").split('\n')[2].strip()
pg.psql(f"update public.profiles set class_id={ca} where id='{S1}'; update public.profiles set class_id={cb} where id='{S2}';")
pg.psql(f"insert into public.announcements(title,body,class_id) values ('forA','x',{ca}),('forB','x',{cb}),('all','x',null);")
o=sql("select title from public.announcements order by title;",S1); check('student sees own class + all', 'forA' in o and 'all' in o and 'forB' not in o, o)
o=sql("select count(*) from public.announcements;",A); check('admin sees all announcements', ' 3' in o, o)
o=sql("insert into public.classes(name) values ('hack');",S1); check('student cannot create class', 'ERROR' in o, o)
# attendance
o=sql(f"select public.mark_attendance({ca}, current_date, '[{{\"student_id\":\"{S1}\",\"status\":\"present\"}},{{\"student_id\":\"{S2}\",\"status\":\"absent\"}}]'::jsonb);",A); check('attendance only for class students (1 row)', ' 1' in o, o)
o=sql(f"select public.mark_attendance({ca}, current_date, '[]'::jsonb);",S1); check('student cannot mark attendance', 'forbidden' in o, o)
o=sql(f"select public.mark_attendance({ca}, current_date + 5, '[]'::jsonb);",A); check('future attendance rejected', 'future_date' in o, o)
o=sql("select status from public.attendance;",S1); check('student reads own attendance', 'present' in o, o)
o=sql("select count(*) from public.attendance;",S2); check('student cannot read others attendance', ' 0' in o, o)
# exams timer
pg.psql("""insert into public.exams(title,subject,duration,duration_min,reveal_answers,questions) values ('T1','S','1 دقيقة',1,true,'[{"q":"a","options":["1","2"],"answer":1},{"q":"b","options":["1","2"],"answer":0}]'::jsonb),('T2','S','1',1,false,'[{"q":"a","options":["1","2"],"answer":1}]'::jsonb)""")
e1=pg.psql("select id from public.exams where title='T1';").split('\n')[2].strip(); e2=pg.psql("select id from public.exams where title='T2';").split('\n')[2].strip()
o=sql(f"select public.submit_exam_result('{e1}'::uuid, array[1,0], 99);",S1); check('submit without attempt rejected', 'attempt_required' in o, o)
o=take(S1,e1,'array[1,1]'); check('review: wrong list + revealed correct', '"wrong": [1]' in o.replace('\n',' ') and '"correct": [1, 0]' in o.replace('\n',' '), o)
o=take(S1,e2,'array[0]'); check('no reveal when disabled', '"correct": null' in o, o)
o=sql(f"select public.start_exam('{e1}'::uuid);",S2); aid=_re.search(r'"attempt_id": (\d+)',o).group(1)
pg.psql(f"update public.exam_attempts set started_at = now() - interval '5 minutes' where id={aid}")
o=sql(f"select public.submit_exam_result('{e1}'::uuid, array[1,0], {aid});",S2); check('late submit rejected (time_up)', 'time_up' in o, o)
o=sql(f"select public.submit_exam_result('{e1}'::uuid, array[1,0], {aid});",S2); check('late attempt stays rejected', 'time_up' in o, o)
o=take(S1,e2,'array[1]'); o2=sql("select public.submit_exam_result('%s'::uuid, array[1], (select max(id) from public.exam_attempts where user_id='%s'));"%(e2,S1),S1); check('valid attempt cannot be reused', 'attempt_used' in o2, o2)
o=sql("select exam_id from public.exam_results where student_id='%s' and exam_id='%s';"%(S2,e1),S2); check('late attempt not recorded', '0 rows' in o, o)
o=sql("select questions from public.list_exams() where title='T1';",S1); check('list_exams hides answers', '"answer"' not in o, o)
# public profile & badges & quests
pg.psql(f"insert into public.achievement_requests(student_id,student_name,student_email,title,category,details,status) values ('{S1}','Student One','s1@school.edu','Won','C','d','approved')")
o=sql(f"select public.public_profile('{S1}');",S2); check('public profile has name/badges, no email', 'Student One' in o and 'badges' in o and 's1@school.edu' not in o, o[:300])
o=sql("select public.my_badges();",S1); check("badge 'first' earned", '"id": "first"' in o.replace('\n',' ') and '"earned": true' in o, o[:300])
o=sql("select public.claim_quest('exam');",S1); check('quest done via exam taken today', '"ok": true' in o, o)
o=sql("select public.claim_quest('exam');",S1); check('quest cannot be claimed twice', 'claimed' in o, o)
o=sql("select public.claim_quest('contest');",S1); check('quest not done is rejected', 'not_done' in o, o)
sql("select public.daily_checkin();",S1); o=sql("select public.claim_quest('checkin');",S1); check('checkin quest claim', '"ok": true' in o, o)
# frame stamping
o=sql(f"insert into public.messages(student_id,sender_id,sender_name,from_staff,body,staff_read) values ('{S1}','{A}','Admin',true,'hi',true) returning sender_frame;",A); check('admin message stamped admin frame', 'admin' in o, o)
rid=pg.psql("select id from public.achievement_requests limit 1;").split('\n')[2].strip()
o=sql(f"insert into public.achievement_comments(request_id,author_id,author_name,body) values ({rid},'{S2}','S2','nice') returning author_frame;",S2); check('comment stamped with frame', 'basic' in o, o)
# client errors
o=sql(f"insert into public.client_errors(user_id,message) values ('{S1}','boom');",S1); check('student logs own error', 'INSERT 0 1' in o, o)
o=sql(f"insert into public.client_errors(user_id,message) values ('{S2}','spoof');",S1); check('cannot log error as another user', 'ERROR' in o, o)
o=sql("select count(*) from public.client_errors;",S1); check('student cannot read errors', ' 0' in o, o)
o=sql("select count(*) from public.client_errors;",A); check('admin reads errors', ' 1' in o, o)
o=pg.psql("select public.today_cairo() is not null;"); check('today_cairo works', ' t' in o, o)
pg.psql(f"update public.profiles set role='moderator' where id='{S2}'")
o=sql("select count(*) from public.profiles;",S2); check('moderator reads students (>=2 rows)', not ' 0' in o.split('(')[0][-6:], o)
o=sql("update public.profiles set role='admin' where id='%s';"%S2,S2); check('moderator cannot edit profiles', 'UPDATE 0' in o or 'ERROR' in o, o)
print('\nFAILS:',fails)
