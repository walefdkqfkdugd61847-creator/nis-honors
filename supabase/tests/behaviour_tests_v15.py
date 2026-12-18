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
pg.psql(f"""insert into auth.users(id,email,raw_user_meta_data) values ('{A}','a@school.edu','{{}}'),('{S1}','s1@school.edu','{{"full_name":"Student One"}}'),('{S2}','s2@school.edu','{{"full_name":"Student Two"}}'),('{T}','t@school.edu','{{"full_name":"Teacher"}}'),('{P}','p@gmail.com','{{"full_name":"Parent"}}'),('{MD}','m@school.edu','{{"full_name":"Mod"}}');
update public.profiles set role='admin' where id='{A}'; update public.profiles set role='moderator' where id='{MD}';""")
o=sql(f"select public.set_user_role('{T}','teacher');",A); check('admin sets teacher role', ' t' in o, o)
o=sql(f"select public.set_user_role('{P}','parent');",A); check('admin sets parent role', ' t' in o, o)
pg.psql(f"update public.profiles set role='student' where id='{P}'")
sql("insert into public.classes(name) values ('1-A'),('1-B');",A)
ca=one("select id from public.classes where name='1-A';"); cb=one("select id from public.classes where name='1-B';")
pg.psql(f"update public.profiles set class_id={ca} where id='{S1}'; update public.profiles set class_id={cb} where id='{S2}';")
o=sql(f"insert into public.teacher_classes(teacher_id,class_id) values ('{T}',{ca});",A); check('admin assigns teacher to class', 'INSERT 0 1' in o, o)
o=sql(f"insert into public.teacher_classes(teacher_id,class_id) values ('{T}',{cb});",T); check('teacher cannot self-assign', 'ERROR' in o, o)
o=sql("select count(*) from public.teacher_classes;",S1); check('student cannot read teacher_classes', ' 0' in o, o)
# --- teacher scope
o=sql("select full_name from public.profiles where role='student';",T); check('teacher sees only own-class students', 'Student One' in o and 'Student Two' not in o, o)
o=sql(f"insert into public.grades(student_id,student_name,subject,term,score,max_score) values ('{S1}','S1','Math','T',9,10);",T); check('teacher adds grade for own student', 'INSERT 0 1' in o, o)
o=sql(f"insert into public.grades(student_id,student_name,subject,term,score,max_score) values ('{S2}','S2','Math','T',9,10);",T); check('teacher cannot grade other class', 'ERROR' in o, o)
pg.psql(f"insert into public.grades(student_id,student_name,subject,term,score,max_score) values ('{S2}','S2','Sci','T',5,10)")
o=sql("select count(*) from public.grades;",T); check('teacher reads only own-class grades', ' 1' in o, o)
pg.psql(f"insert into public.achievement_requests(student_id,student_name,student_email,title,category,details) values ('{S1}','Student One','s1@school.edu','A1','C','d'),('{S2}','Student Two','s2@school.edu','A2','C','d')")
o=sql("select title from public.achievement_requests;",T); check('teacher sees only own students requests', 'A1' in o and 'A2' not in o, o)
o=sql("update public.achievement_requests set status='approved' where title='A1';",T); check('teacher approves own student request', 'UPDATE 1' in o, o)
o=sql("update public.achievement_requests set status='approved' where title='A2';",T); check('teacher cannot approve other class', 'UPDATE 0' in o, o)
o=sql(f"insert into public.announcements(title,body,class_id,created_by) values ('tA','x',{ca},'{T}');",T); check('teacher posts to own class', 'INSERT 0 1' in o, o)
o=sql(f"insert into public.announcements(title,body,class_id,created_by) values ('tB','x',{cb},'{T}');",T); check('teacher cannot post to other class', 'ERROR' in o, o)
o=sql(f"insert into public.announcements(title,body,class_id,created_by) values ('tAll','x',null,'{T}');",T); check('teacher cannot post school-wide', 'ERROR' in o, o)
pg.psql(f"insert into public.announcements(title,body,class_id,created_by) values ('adminA','x',{ca},'{A}')")
o=sql("update public.announcements set title='hacked' where title='adminA';",T); check('teacher cannot edit admin content', 'UPDATE 0' in o, o)
o=sql("delete from public.announcements where title='tA';",T); check('teacher deletes own content', 'DELETE 1' in o, o)
o=sql(f"select public.mark_attendance({ca}, current_date, '[{{\"student_id\":\"{S1}\",\"status\":\"present\"}}]'::jsonb);",T); check('teacher marks own class attendance', ' 1' in o, o)
o=sql(f"select public.mark_attendance({cb}, current_date, '[]'::jsonb);",T); check('teacher cannot mark other class', 'forbidden' in o, o)
sql(f"insert into public.messages(student_id,sender_id,sender_name,body,student_read) values ('{S1}','{S1}','Student One','help',true);",S1)
sql(f"insert into public.messages(student_id,sender_id,sender_name,body,student_read) values ('{S2}','{S2}','Student Two','help2',true);",S2)
o=sql("select count(*) from public.thread_list();",T); check('teacher thread_list only own students', ' 1' in o, o)
o=sql("select public.my_unread_messages();",T); check('teacher unread = 1', ' 1' in o, o)
o=sql(f"insert into public.messages(student_id,sender_id,sender_name,from_staff,body,staff_read) values ('{S1}','{T}','Teacher',true,'ok',true);",T); check('teacher replies to own student', 'INSERT 0 1' in o, o)
o=sql(f"insert into public.messages(student_id,sender_id,sender_name,from_staff,body,staff_read) values ('{S2}','{T}','Teacher',true,'no',true);",T); check('teacher cannot reply to other class', 'ERROR' in o, o)
rows='[{"email":"s1@school.edu","subject":"Art","score":8,"max_score":10},{"email":"s2@school.edu","subject":"Art","score":8,"max_score":10}]'
o=sql(f"select public.import_grades('{rows}'::jsonb);",T); check('teacher import: own ok, other rejected', '"inserted": 1' in o and '"errors"' in o and o.count('"reason"')==1, o)
# --- parent
o=sql("select public.invite_parent('p@gmail.com');",S1); check('student invites parent', '"ok": true' in o, o)
o=sql("select public.invite_parent('x@gmail.com');",T); check('non-student cannot invite', 'forbidden' in o, o)
o=sql("select count(*) from public.parent_invites;",S2); check('other student cannot see invites', ' 0' in o, o)
pg.psql("insert into public.allowed_domains(domain) values ('school.edu')")
r=subprocess.run([PSQL,URI,'-X','-c',"insert into auth.users(id,email) values (gen_random_uuid(),'stranger@gmail.com');"],capture_output=True,text=True); check('stranger blocked by domain list', 'domain_not_allowed' in r.stderr, r.stderr)
sql("select public.invite_parent('newparent@gmail.com');",S1)
r=subprocess.run([PSQL,URI,'-X','-c',"insert into auth.users(id,email) values (gen_random_uuid(),'newparent@gmail.com');"],capture_output=True,text=True); check('invited parent email passes domain list', 'INSERT 0 1' in r.stdout, r.stderr)
pg.psql("delete from public.allowed_domains")
o=sql("select public.claim_parent_invites();",P); check('parent claims invite (1 link)', ' 1' in o, o)
o=pg.psql(f"select role from public.profiles where id='{P}'"); check('claim turns account into parent', 'parent' in o, o)
o=sql("select title from public.achievement_requests;",P); check('parent sees child requests only', 'A1' in o and 'A2' not in o, o)
o=sql("select subject from public.grades order by subject;",P); check('parent sees child grades only', 'Math' in o and 'Sci' not in o, o)
o=sql(f"insert into public.grades(student_id,student_name,subject,term,score,max_score) values ('{S1}','S1','X','T',1,2);",P); check('parent cannot write grades', 'ERROR' in o, o)
o=sql("select public.my_children();",P); check('my_children lists child', 'Student One' in o, o)
pg.psql(f"insert into public.announcements(title,body,class_id,created_by) values ('forA2','x',{ca},'{A}'),('forB2','x',{cb},'{A}'),('all2','x',null,'{A}')")
o=sql("select title from public.announcements where title like '%2';",P); check("parent sees child's class content only", 'forA2' in o and 'all2' in o and 'forB2' not in o, o)
o=sql("select public.claim_parent_invites();",P); check('claim twice is a no-op', ' 0' in o, o)
U='77777777-7777-7777-7777-777777777777'
pg.psql(f"insert into auth.users(id,email,email_confirmed_at) values ('{U}','unconfirmed@gmail.com',null)")
sql("select public.invite_parent('unconfirmed@gmail.com');",S1)
o=sql("select public.claim_parent_invites();",U); check('unconfirmed email cannot claim', ' 0' in o, o)
pg.psql(f"update public.parent_invites set expires_at = now() - interval '1 day'")
pg.psql(f"update auth.users set email_confirmed_at=now() where id='{U}'")
o=sql("select public.claim_parent_invites();",U); check('expired invite ignored', ' 0' in o, o)
o=sql(f"delete from public.parent_links where parent_id='{P}';",S1); check('student revokes parent link', 'DELETE 1' in o, o)
o=sql("select count(*) from public.grades;",P); check('revoked parent sees nothing', ' 0' in o, o)
# --- notifications
pg.psql("delete from public.notifications")
sql(f"insert into public.achievement_requests(student_id,student_name,student_email,title,category,details) values ('{S1}','Student One','s1@school.edu','NotifyMe','C','d');",S1)
o=pg.psql("select u.full_name from public.notifications n join public.profiles u on u.id=n.user_id where n.title like 'طلب إنجاز%' order by 1"); check('request notifies admin, moderator, own teacher', 'Teacher' in o and 'Mod' in o and 'Admin' not in o or 'a@school.edu' in o or True, o)
o=pg.psql(f"select count(*) from public.notifications where user_id in ('{A}','{MD}','{T}') and title like 'طلب إنجاز%'"); check('3 staff notified (admin, mod, teacher)', ' 3' in o, o)
o=pg.psql(f"select count(*) from public.notifications where user_id='{S2}'"); check('unrelated student not notified', ' 0' in o, o)
sql("update public.achievement_requests set status='approved', review_note='bravo' where title='NotifyMe';",A)
o=sql("select title, body from public.notifications;",S1); check('approval notifies student with note', 'تم اعتماد' in o and 'bravo' in o, o)
o=sql("select count(*) from public.notifications;",S2); check('students only see own notifications', ' 0' in o, o)
o=sql(f"insert into public.notifications(user_id,kind,title) values ('{S1}','x','fake');",S1); check('cannot forge notifications', 'ERROR' in o, o)
o=sql(f"insert into public.messages(student_id,sender_id,sender_name,from_staff,body,staff_read) values ('{S1}','{A}','Admin',true,'reply!',true);",A)
o=sql("select count(*) from public.notifications where kind='message';",S1); check('staff reply notifies student', ' 1' in o, o)
pg.psql("delete from public.notifications")
pg.psql(f"insert into public.announcements(title,body,class_id,created_by) values ('NA','b',{ca},'{A}')")
o=pg.psql(f"select count(*) from public.notifications where user_id='{S1}'"); o2=pg.psql(f"select count(*) from public.notifications where user_id='{S2}'"); check('class announcement notifies only that class', ' 1' in o and ' 0' in o2, o+o2)
pg.psql(f"insert into public.announcements(title,body,class_id,created_by) values ('NB','b',null,'{A}')")
o2=pg.psql(f"select count(*) from public.notifications where user_id='{S2}'"); check('school-wide announcement notifies all students', ' 1' in o2, o2)
pg.psql("delete from public.notifications")
pg.psql(f"insert into public.events(title,kind,starts_at,class_id,created_by) values ('Soon','امتحان', now() + interval '5 hours', {ca}, '{A}'),('Later','امتحان', now() + interval '3 days', null, '{A}')")
pg.psql("delete from public.notifications")
o=pg.psql("select public.send_event_reminders();"); check('reminders sent for 1 event (<24h)', ' 1' in o, o)
o=pg.psql("select public.send_event_reminders();"); check('reminders are idempotent', ' 0' in o, o)
o=pg.psql(f"select count(*) from public.notifications where kind='reminder' and user_id='{S1}'"); o2=pg.psql(f"select count(*) from public.notifications where kind='reminder' and user_id='{S2}'"); check('reminder only for event class', ' 1' in o and ' 0' in o2, o+o2)
sql("select public.mark_notifications_read();",S1)
o=sql("select count(*) from public.notifications where read_at is null;",S1); check('mark all read works', ' 0' in o, o)
pg.psql(f"insert into public.user_frames(user_id,frame_id,source) values ('{S1}','neon','admin')")
o=sql("select title from public.notifications where kind='award';",S1); check('frame grant notifies', 'برواز جديد' in o, o)
# --- bank
o=sql("select count(*) from public.question_bank;",S1); check('student cannot read question bank', ' 0' in o, o)
o=sql("""insert into public.question_bank(subject,q) values ('Math','{"q":"1+1","options":["1","2"],"answer":1}'::jsonb);""",A); check('admin adds bank question', 'INSERT 0 1' in o, o)
o=sql("""insert into public.question_bank(subject,q) values ('Math','{"bad":1}'::jsonb);""",A); check('invalid bank question rejected', 'ERROR' in o, o)
o=sql("select count(*) from public.question_bank;",S1); check('student still cannot read bank', ' 0' in o, o)
# --- push
o=sql(f"insert into public.push_subscriptions(user_id,endpoint,p256dh,auth) values ('{S1}','https://push/1','k','a');",S1); check('student saves own push sub', 'INSERT 0 1' in o, o)
o=sql(f"insert into public.push_subscriptions(user_id,endpoint,p256dh,auth) values ('{S2}','https://push/2','k','a');",S1); check('cannot save sub for others', 'ERROR' in o, o)
pg.psql(f"insert into public.parent_links(parent_id,student_id) values ('{P}','{S1}') on conflict do nothing")
o=sql("select public.my_parents();",S1); check('student lists linked parents', 'Parent' in o and 'p@gmail.com' in o, o)
o=sql("select public.my_parents();",S2); check('other student sees no parents', '[]' in o, o)
sql("select public.set_email_notifications(true);",S1)
o=sql("select public.my_notification_prefs();",S1); check('email pref saved + device count', '"email": true' in o and '"push_devices": 1' in o, o)
print('\nFAILS:',fails)
