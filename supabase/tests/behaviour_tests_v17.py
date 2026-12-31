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
T='44444444-4444-4444-4444-444444444444'; P='55555555-5555-5555-5555-555555555555'
pg.psql(f"""insert into auth.users(id,email,raw_user_meta_data) values ('{A}','a@school.edu','{{}}'),('{S1}','s1@school.edu','{{"full_name":"Student One"}}'),('{S2}','s2@school.edu','{{"full_name":"Student Two"}}'),('{T}','t@school.edu','{{"full_name":"Teacher"}}'),('{P}','p@gmail.com','{{"full_name":"Parent"}}');
update public.profiles set role='admin' where id='{A}'; update public.profiles set role='teacher' where id='{T}';""")
pg.psql("insert into public.classes(name) values ('1-A'),('1-B'),('2-A')")
ca=one("select id from public.classes where name='1-A';"); cb=one("select id from public.classes where name='1-B';"); cc=one("select id from public.classes where name='2-A';")
pg.psql(f"update public.profiles set class_id={ca} where id='{S1}'; update public.profiles set class_id={cb} where id='{S2}'; insert into public.teacher_classes values ('{T}',{ca}); insert into public.parent_links values ('{P}','{S1}'); update public.profiles set role='parent', email_notifications=true where id='{P}'")
# --- grades.created_at fix
pg.psql(f"insert into public.grades(student_id,student_name,subject,term,score,max_score) values ('{S1}','S1','Math','T',9,10)")
o=sql("select subject from public.grades order by created_at desc limit 5;",S1); check('grades.created_at exists & orderable (client query works)', 'Math' in o and 'ERROR' not in o, o)
# --- timetable
o=sql(f"insert into public.timetable(class_id,weekday,period,subject,room) values ({ca},0,1,'Math','101');",T); check('teacher edits own class timetable', 'INSERT 0 1' in o, o)
o=sql(f"insert into public.timetable(class_id,weekday,period,subject) values ({cb},0,1,'Sci');",T); check('teacher cannot edit other class timetable', 'ERROR' in o, o)
pg.psql(f"insert into public.timetable(class_id,weekday,period,subject) values ({cb},0,1,'Sci')")
o=sql("select subject from public.timetable;",S1); check('student sees only own class timetable', 'Math' in o and 'Sci' not in o, o)
o=sql("select subject from public.timetable;",P); check("parent sees child's timetable", 'Math' in o and 'Sci' not in o, o)
o=sql(f"insert into public.timetable(class_id,weekday,period,subject) values ({ca},1,1,'x');",S1); check('student cannot edit timetable', 'ERROR' in o, o)
o=sql(f"insert into public.timetable(class_id,weekday,period,subject) values ({ca},0,1,'dup');",A); check('one subject per period (unique)', 'ERROR' in o, o)
# --- week summary
pg.psql(f"insert into public.attendance(student_id,day,status) values ('{S1}',public.today_cairo(),'present'),('{S1}',public.today_cairo()-1,'absent')")
o=sql(f"select public.week_summary('{S1}');",P); check('parent reads child week summary', '"present": 1' in o and '"absent": 1' in o and 'Math' in o, o)
o=sql(f"select public.week_summary('{S1}');",S2); check("other student cannot read someone's summary", 'Student One' not in o, o)
o=sql("select count(*) from public.weekly_report_targets();",A); check('report targets not callable by users', 'ERROR' in o or 'permission' in o, o)
o=pg.psql("select parent_email, student_id is not null from public.weekly_report_targets();"); check('report targets list opted-in parents', 'p@gmail.com' in o, o)
# --- AI quiz mode
o=sql("select public.ai_begin('quiz');",S1); check('student cannot use quiz generator', '"error": "forbidden"' in o, o)
o=sql("select public.ai_begin('quiz');",T); check('teacher can use quiz generator', '"ok": true' in o, o)
o=sql("select public.ai_begin();",S1); check('chat mode still works with no args', '"ok": true' in o, o)
o=sql("""insert into public.question_bank(subject,q,created_by) values ('Sci','{"q":"x","options":["a","b"],"answer":0}'::jsonb,'%s');"""%T,T); check('teacher saves generated question to bank', 'INSERT 0 1' in o, o)
o=sql("select count(*) from public.question_bank;",T); check('teacher reads own bank questions', ' 1' in o, o)
o=sql("select count(*) from public.question_bank;",S1); check('student cannot read bank', ' 0' in o, o)
# --- polls
o=sql(f"insert into public.polls(title,options,audience,class_id,closes_at,created_by) values ('Trip?','[\"yes\",\"no\"]'::jsonb,'students',{ca},now()+interval '2 days','{T}');",T); check('teacher creates poll for own class', 'INSERT 0 1' in o, o)
o=sql(f"insert into public.polls(title,options,audience,class_id,closes_at,created_by) values ('Bad','[\"yes\",\"no\"]'::jsonb,'students',{cb},now()+interval '2 days','{T}');",T); check('teacher cannot poll other class', 'ERROR' in o, o)
o=sql("insert into public.polls(title,options,audience,closes_at,created_by) values ('x','[\"1\",\"2\"]'::jsonb,'all',now()+interval '1 day','%s');"%S1,S1); check('student cannot create poll', 'ERROR' in o, o)
pg.psql(f"insert into public.polls(title,options,audience,class_id,closes_at,created_by) values ('Parents','[\"a\",\"b\",\"c\"]'::jsonb,'parents',null,now()+interval '1 day','{A}'),('Past','[\"a\",\"b\"]'::jsonb,'students',null,now()-interval '1 day','{A}')")
o=sql("select title from public.polls order by id;",S1); check('student sees own-class poll, not parents-only', 'Trip?' in o and 'Parents' not in o, o)
o=sql("select title from public.polls order by id;",S2); check('other class student does not see class poll', 'Trip?' not in o, o)
pid=one("select id from public.polls where title='Trip?';"); pp=one("select id from public.polls where title='Parents';"); pastid=one("select id from public.polls where title='Past';")
o=sql(f"select public.poll_results({pid});",S1); check('results hidden before voting', '"hidden": true' in o, o)
o=sql(f"select public.vote_poll({pid},1);",S1); check('student votes', '"ok": true' in o, o)
o=sql(f"select public.vote_poll({pid},0);",S1); check('cannot vote twice', '"already"' in o, o)
o=sql(f"select public.vote_poll({pid},0);",S2); check('other class cannot vote', '"forbidden"' in o, o)
o=sql(f"select public.vote_poll({pastid},0);",S1); check('closed poll rejects votes', '"closed"' in o, o)
o=sql(f"select public.poll_results({pid});",S1); check('results visible after voting', '"counts": [0, 1]' in o.replace('\n',' ') and '"my_vote": 1' in o, o)
o=sql(f"select public.vote_poll({pp},2);",P); check('parent votes parents poll', '"ok": true' in o, o)
o=sql("select count(*) from public.poll_votes;",A); check('votes are private (even admin sees none directly)', ' 0' in o, o)
o=sql(f"select public.poll_results({pid});",A); check('admin sees results anytime', '"total": 1' in o.replace('\n',' '), o)
o=pg.psql(f"select count(*) from public.notifications where user_id='{S1}' and title like 'استطلاع%'"); check('poll notifies audience (2 polls target this student)', ' 2' in o, o)
# --- QR attendance
import re as _q
o=sql(f"select public.open_qr_session({ca},20);",S1); check('student cannot open QR session', 'forbidden' in o, o)
o=sql(f"select public.open_qr_session({cb},20);",T); check('teacher cannot open other class session', 'forbidden' in o, o)
o=sql(f"select public.open_qr_session({ca},20);",T); qid=_q.search(r'"id": (\d+)',o).group(1); check('teacher opens QR session', bool(qid), o)
o=sql(f"select public.qr_token({qid});",S1); check('student cannot read QR token', 'forbidden' in o, o)
o=sql(f"select public.qr_token({qid});",T); tok=_q.search(r'"token": "([0-9a-f]+)"',o).group(1); check('teacher gets rotating token', len(tok)==10, o)
o=sql(f"select public.qr_checkin({qid}, 'wrongtoken');",S1); check('wrong token rejected', '"bad_token"' in o, o)
o=sql(f"select public.qr_checkin({qid}, '{tok}');",S2); check('student of another class rejected', '"wrong_class"' in o, o)
pg.psql(f"delete from public.attendance where student_id='{S1}'")
o=sql(f"select public.qr_checkin({qid}, '{tok}');",S1); check('valid check-in marks present', '"status": "present"' in o, o)
o=sql("select status from public.attendance where day=public.today_cairo();",S1); check('attendance row created', 'present' in o, o)
pg.psql(f"update public.qr_sessions set late_after = now() - interval '1 minute' where id={qid}; delete from public.attendance where student_id='{S1}'")
o=sql(f"select public.qr_checkin({qid}, '{tok}');",S1); check('after late threshold marks late', '"status": "late"' in o, o)
o=sql(f"select public.qr_checkin({qid}, '{tok}');",A); check('only students can check in', 'forbidden' in o, o)
sql(f"select public.close_qr_session({qid});",T)
o=sql(f"select public.qr_checkin({qid}, '{tok}');",S1); check('closed session rejects check-in', '"expired"' in o, o)
# --- roster
pg.psql("insert into public.allowed_domains(domain) values ('school.edu')")
o=sql("""select public.import_roster('[{"email":"new1@gmail.com","name":"طالب جديد","class":"1-A","code":"NIS-900"},{"email":"bad","name":"x"},{"email":"n2@gmail.com","name":"y","class":"ghost"},{"email":"s1@school.edu","name":"Student One Renamed","class":"1-B"}]'::jsonb);""",A); check('roster import: 2 ok, 2 errors, 1 applied to existing', '"inserted": 2' in o and o.count('"reason"')==2 and '"applied_to_existing": 1' in o, o)
o=pg.psql(f"select full_name, class_id from public.profiles where id='{S1}'"); check('roster applied to existing student', 'Renamed' in o and cb in o, o)
r=subprocess.run([PSQL,URI,'-X','-c',"insert into auth.users(id,email,raw_user_meta_data) values (gen_random_uuid(),'new1@gmail.com','{\"full_name\":\"typed name\"}');"],capture_output=True,text=True); check('rostered email may sign up outside domain', 'INSERT 0 1' in r.stdout, r.stderr)
o=pg.psql("select full_name, student_code from public.profiles where email='new1@gmail.com'"); check('signup picks name/class/code from roster', 'طالب جديد' in o and 'NIS-900' in o, o)
o=pg.psql("select claimed from public.roster where email='new1@gmail.com'"); check('roster row marked claimed', ' t' in o, o)
r=subprocess.run([PSQL,URI,'-X','-c',"insert into auth.users(id,email) values (gen_random_uuid(),'stranger@gmail.com');"],capture_output=True,text=True); check('non-rostered stranger still blocked by domains', 'domain_not_allowed' in r.stderr, r.stderr)
pg.psql("update public.app_settings set value='true'::jsonb where key='roster_only'; delete from public.allowed_domains")
r=subprocess.run([PSQL,URI,'-X','-c',"insert into auth.users(id,email) values (gen_random_uuid(),'anyone@school.edu');"],capture_output=True,text=True); check('roster_only blocks unlisted even on school domain', 'domain_not_allowed' in r.stderr, r.stderr)
o=sql("""select public.import_roster('[{"email":"n3@gmail.com","name":"Late Add"}]'::jsonb);""",S1); check('student cannot import roster', 'forbidden' in o, o)
pg.psql("update public.app_settings set value='false'::jsonb where key='roster_only'")
# --- archive year
S3='88888888-8888-8888-8888-888888888888'
pg.psql(f"insert into auth.users(id,email,raw_user_meta_data) values ('{S3}','s3@school.edu','{{}}'); update public.profiles set class_id={ca} where id='{S3}'; insert into public.grades(student_id,student_name,subject,term,score,max_score) values ('{S2}','S2','Sci','T',5,10)")
o=sql(f"select public.archive_year('2026/2027', '[{{\"from\":{ca},\"to\":{cb}}},{{\"from\":{cb},\"to\":{cc}}}]'::jsonb);",T); check('teacher cannot archive year', 'forbidden' in o, o)
pre=int(one("select count(*) from public.grades;"))
o=sql(f"select public.archive_year('2026/2027', '[{{\"from\":{ca},\"to\":{cb}}},{{\"from\":{cb},\"to\":{cc}}}]'::jsonb);",A); check('admin archives year', f'"grades": {pre}' in o, o)
o=pg.psql("select count(*) from public.grades"); check('current grades cleared', ' 0' in o, o)
o=pg.psql("select count(*) from public.grades_archive"); check('grades preserved in archive', f' {pre}' in o, o)
o=pg.psql(f"select class_id from public.profiles where id='{S3}'"); o2=pg.psql(f"select class_id from public.profiles where id='{S2}'"); check('classes promoted simultaneously (A->B, B->C, no chaining)', o.split()[-3]==cb and o2.split()[-3]==cc, o+o2)
o=sql("select label from public.academic_years;",S1); check('years list readable', '2026/2027' in o, o)
o=sql(f"select public.archive_year('2026/2027','[]'::jsonb);",A); check('duplicate year label rejected', 'ERROR' in o, o)
print('\nFAILS:',fails)
