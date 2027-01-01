"""
Security tests for the Leader Portal database rules.

Runs against a local Postgres that has supabase/tests/local_stub.sql and the
migration applied. Each test acts as a real user (role "authenticated" with
that user's id), the same way Supabase does, and checks what is allowed.

  python3 supabase/tests/test_security.py "host=/var/tmp/hp-pg port=5433 dbname=portal user=postgres"
"""
import sys
import uuid
import psycopg

DSN = sys.argv[1]
conn = psycopg.connect(DSN, autocommit=True)
results = []


def sql(q, params=(), as_user=None, anon=False):
    """Run one statement as a user. Returns rows, or raises."""
    with conn.transaction():
        with conn.cursor() as cur:
            if anon:
                cur.execute("set local role anon")
                cur.execute("select set_config('request.jwt.claim.sub', '', true)")
            elif as_user:
                cur.execute("set local role authenticated")
                cur.execute("select set_config('request.jwt.claim.sub', %s, true)", (str(as_user),))
            cur.execute(q, params)
            return cur.fetchall() if cur.description else cur.rowcount


def check(name, fn, expect):
    """expect: 'ok', 'denied' (error), or a callable on the result."""
    try:
        out = fn()
        if expect == 'denied':
            passed = isinstance(out, int) and out == 0  # silently filtered update/delete counts as denied
            detail = f'expected denial, got {out!r}'
        elif expect == 'ok':
            passed, detail = True, ''
        else:
            passed = bool(expect(out))
            detail = f'got {out!r}'
    except psycopg.Error as e:
        msg = str(e).splitlines()[0]
        passed = expect == 'denied'
        detail = msg
    results.append((passed, name, '' if passed else detail))


# ---------------- setup (as database owner) ----------------
def make_user(email, role, teams=(), active=True):
    uid = uuid.uuid4()
    sql("insert into auth.users (id, email) values (%s, %s)", (uid, email))
    sql("update public.profiles set role=%s, teams=%s, active=%s, full_name=%s where id=%s",
        (role, list(teams), active, email.split('@')[0], uid))
    return uid


ADMIN = make_user('admin@x.org', 'admin')
ADMIN2 = make_user('admin2@x.org', 'admin')
PASTOR = make_user('pastor@x.org', 'pastor')
WORSHIP = make_user('worship@x.org', 'leader', ['worship'])
KIDS = make_user('kids@x.org', 'leader', ['children'])
SAFETY = make_user('safety@x.org', 'leader', ['safety'])
APPL = make_user('applicant@x.org', 'applicant')
APPL2 = make_user('applicant2@x.org', 'applicant')
GONE = make_user('gone@x.org', 'leader', ['sound'], active=False)
fresh = uuid.uuid4()
sql("insert into auth.users (id, email) values (%s, 'new@x.org')", (fresh,))

check('new sign-in accounts start inactive applicant', lambda: sql("select role, active from public.profiles where id=%s", (fresh,)),
      lambda r: r == [('applicant', False)])

# ---------------- people ----------------
check('applicant sees only own profile', lambda: sql("select count(*) from public.profiles", as_user=APPL), lambda r: r[0][0] == 1)
check('leader sees everyone', lambda: sql("select count(*) from public.profiles", as_user=WORSHIP), lambda r: r[0][0] >= 9)
check('anonymous visitor sees no profiles', lambda: sql("select count(*) from public.profiles", anon=True), lambda r: r[0][0] == 0)
check('inactive leader sees only self', lambda: sql("select count(*) from public.profiles", as_user=GONE), lambda r: r[0][0] == 1)
check('leader cannot make self admin', lambda: sql("update public.profiles set role='admin' where id=%s", (WORSHIP,), as_user=WORSHIP), 'denied')
check('applicant cannot activate self as leader', lambda: sql("update public.profiles set role='leader' where id=%s", (APPL,), as_user=APPL), 'denied')
check('leader can edit own name and phone', lambda: sql("update public.profiles set phone='555' where id=%s", (WORSHIP,), as_user=WORSHIP), lambda r: r == 1)
check('leader cannot edit someone else', lambda: sql("update public.profiles set phone='1' where id=%s", (KIDS,), as_user=WORSHIP), 'denied')
check('admin can change roles', lambda: sql("update public.profiles set teams='{worship,sound}' where id=%s", (WORSHIP,), as_user=ADMIN), lambda r: r == 1)
check('admin cannot remove own admin', lambda: sql("update public.profiles set role='leader' where id=%s", (ADMIN,), as_user=ADMIN), 'denied')
check('admin change is logged', lambda: sql("select count(*) from public.audit_log where action='account changed'"), lambda r: r[0][0] >= 1)

# ---------------- requests ----------------
rid = sql("insert into public.requests (kind, title, status, created_by) values ('supplies', 'Batteries', 'done', %s) returning id, status", (WORSHIP,), as_user=WORSHIP)
check('leader request is forced to submitted', lambda: rid, lambda r: r[0][1] == 'submitted')
rid = rid[0][0]
check('applicant cannot see requests', lambda: sql("select count(*) from public.requests", as_user=APPL), lambda r: r[0][0] == 0)
check('applicant cannot submit requests', lambda: sql("insert into public.requests (kind, title, created_by) values ('supplies','x',%s)", (APPL,), as_user=APPL), 'denied')
check('other leader sees request', lambda: sql("select count(*) from public.requests", as_user=KIDS), lambda r: r[0][0] == 1)
check('leader cannot mark own request done', lambda: sql("update public.requests set status='done' where id=%s", (rid,), as_user=WORSHIP), 'denied')
check('pastor can move request to in progress', lambda: sql("update public.requests set status='in_progress' where id=%s", (rid,), as_user=PASTOR), lambda r: r == 1)
check('leader cannot edit request once in progress', lambda: sql("update public.requests set title='y' where id=%s", (rid,), as_user=WORSHIP), 'denied')
check('leader can comment', lambda: sql("insert into public.request_comments (request_id, body, author) values (%s,'thanks',%s)", (rid, KIDS), as_user=KIDS), 'ok')
check('leader cannot comment as someone else', lambda: sql("insert into public.request_comments (request_id, body, author) values (%s,'x',%s)", (rid, PASTOR), as_user=KIDS), 'denied')

# ---------------- prayer ----------------
p1 = sql("insert into public.prayers (title, author) values ('Mom surgery', %s) returning id", (KIDS,), as_user=KIDS)[0][0]
p2 = sql("insert into public.prayers (title, author, pastors_only) values ('Private matter', %s, true) returning id", (KIDS,), as_user=KIDS)[0][0]
check('leaders see shared prayer', lambda: sql("select count(*) from public.prayers where id=%s", (p1,), as_user=WORSHIP), lambda r: r[0][0] == 1)
check('pastors-only prayer hidden from other leaders', lambda: sql("select count(*) from public.prayers where id=%s", (p2,), as_user=WORSHIP), lambda r: r[0][0] == 0)
check('pastors-only prayer visible to pastor', lambda: sql("select count(*) from public.prayers where id=%s", (p2,), as_user=PASTOR), lambda r: r[0][0] == 1)
check('pastors-only prayer visible to its author', lambda: sql("select count(*) from public.prayers where id=%s", (p2,), as_user=KIDS), lambda r: r[0][0] == 1)
check('applicant sees no prayers', lambda: sql("select count(*) from public.prayers", as_user=APPL), lambda r: r[0][0] == 0)
check('leader cannot comment on hidden prayer', lambda: sql("insert into public.prayer_comments (prayer_id, body, author) values (%s,'x',%s)", (p2, WORSHIP), as_user=WORSHIP), 'denied')
check('leader can mark praying', lambda: sql("insert into public.prayer_praying (prayer_id, user_id) values (%s,%s)", (p1, WORSHIP), as_user=WORSHIP), 'ok')
check('leader cannot edit another person\'s prayer', lambda: sql("update public.prayers set title='z' where id=%s", (p1,), as_user=WORSHIP), 'denied')

# ---------------- documents and files ----------------
path = f'docs/{WORSHIP}/setlist.pdf'
d1 = sql("insert into public.documents (title, storage_path, file_name, status, uploaded_by) values ('Set list', %s, 'setlist.pdf', 'approved', %s) returning id, status", (path, WORSHIP), as_user=WORSHIP)
check('leader upload is forced to pending', lambda: d1, lambda r: r[0][1] == 'pending')
d1 = d1[0][0]
check('leader can store file in own folder', lambda: sql("insert into storage.objects (bucket_id, name) values ('portal-files', %s)", (path,), as_user=WORSHIP), 'ok')
check('leader cannot store file in another folder', lambda: sql("insert into storage.objects (bucket_id, name) values ('portal-files', %s)", (f'docs/{KIDS}/x.pdf',), as_user=WORSHIP), 'denied')
check('applicant cannot upload files', lambda: sql("insert into storage.objects (bucket_id, name) values ('portal-files', %s)", (f'docs/{APPL}/x.pdf',), as_user=APPL), 'denied')
check('other leader cannot see pending document', lambda: sql("select count(*) from public.documents where id=%s", (d1,), as_user=KIDS), lambda r: r[0][0] == 0)
check('other leader cannot download pending file', lambda: sql("select count(*) from storage.objects where name=%s", (path,), as_user=KIDS), lambda r: r[0][0] == 0)
check('uploader sees own pending document', lambda: sql("select count(*) from public.documents where id=%s", (d1,), as_user=WORSHIP), lambda r: r[0][0] == 1)
check('admin sees pending document', lambda: sql("select count(*) from public.documents where id=%s", (d1,), as_user=ADMIN), lambda r: r[0][0] == 1)
check('pastor cannot approve documents', lambda: sql("update public.documents set status='approved' where id=%s", (d1,), as_user=PASTOR), 'denied')
check('uploader cannot approve own document', lambda: sql("update public.documents set status='approved' where id=%s", (d1,), as_user=WORSHIP), 'denied')
check('admin approves document', lambda: sql("update public.documents set status='approved' where id=%s", (d1,), as_user=ADMIN), lambda r: r == 1)
check('approved document visible to leaders', lambda: sql("select count(*) from public.documents where id=%s", (d1,), as_user=KIDS), lambda r: r[0][0] == 1)
check('approved file downloadable by leaders', lambda: sql("select count(*) from storage.objects where name=%s", (path,), as_user=KIDS), lambda r: r[0][0] == 1)
check('applicant cannot see approved documents', lambda: sql("select count(*) from public.documents", as_user=APPL), lambda r: r[0][0] == 0)
check('approval logged', lambda: sql("select count(*) from public.audit_log where action='document approved'"), lambda r: r[0][0] == 1)
pp = f'docs/{PASTOR}/care.pdf'
sql("insert into public.documents (title, storage_path, file_name, folder, status, uploaded_by) values ('Care notes', %s, 'c.pdf', 'Pastors', 'pending', %s)", (pp, PASTOR), as_user=PASTOR)
sql("update public.documents set status='approved' where storage_path=%s", (pp,), as_user=ADMIN)
check('Pastors folder hidden from leaders even when approved', lambda: sql("select count(*) from public.documents where storage_path=%s", (pp,), as_user=WORSHIP), lambda r: r[0][0] == 0)
check('leader cannot upload into Pastors folder', lambda: sql("insert into public.documents (title, storage_path, file_name, folder, uploaded_by) values ('x', %s, 'x', 'Pastors', %s)", (f'docs/{WORSHIP}/y.pdf', WORSHIP), as_user=WORSHIP), 'denied')

# ---------------- carry applications ----------------
def apply(uid, name):
    return sql("""insert into public.carry_applications (applicant_id, full_name, permit_type, issuing_place, license_last4, license_expires,
                  safety_policy_ack, signature_name, status) values (%s, %s, 'ohio_chl', 'Clermont', '1234', '2029-01-01', true, %s, 'approved')
                  returning id, status""", (uid, name, name), as_user=uid)

a1 = apply(APPL, 'Applicant One')
check('applicant application forced to pending', lambda: a1, lambda r: r[0][1] == 'pending')
a1 = a1[0][0]
check('applicant cannot submit twice', lambda: apply(APPL, 'Again'), 'denied')
check('applicant cannot apply for someone else', lambda: sql("insert into public.carry_applications (applicant_id, full_name, permit_type, safety_policy_ack, signature_name) values (%s,'x','none',true,'x')", (APPL2,), as_user=APPL), 'denied')
check('application requires policy acknowledgment', lambda: sql("insert into public.carry_applications (applicant_id, full_name, permit_type, safety_policy_ack, signature_name) values (%s,'x','none',false,'x')", (APPL2,), as_user=APPL2), 'denied')
check('license last 4 only, never full number', lambda: sql("insert into public.carry_applications (applicant_id, full_name, permit_type, license_last4, safety_policy_ack, signature_name) values (%s,'x','ohio_chl','AB1234567',true,'x')", (APPL2,), as_user=APPL2), 'denied')
check('applicant cannot approve self', lambda: sql("update public.carry_applications set status='approved' where id=%s", (a1,), as_user=APPL), 'denied')
check('other applicant cannot see it', lambda: sql("select count(*) from public.carry_applications", as_user=APPL2), lambda r: r[0][0] == 0)
check('safety leader can see applications', lambda: sql("select count(*) from public.carry_applications", as_user=SAFETY), lambda r: r[0][0] == 1)
check('approval needs license seen in person', lambda: sql("update public.carry_applications set status='approved' where id=%s", (a1,), as_user=SAFETY), 'denied')
check('denial needs a reason', lambda: sql("update public.carry_applications set status='denied' where id=%s", (a1,), as_user=SAFETY), 'denied')
check('leader marks license seen and approves', lambda: sql("update public.carry_applications set license_seen_by=%s, status='approved', approval_expires='2027-11-01' where id=%s returning decided_by, license_seen_by", (SAFETY, a1), as_user=SAFETY),
      lambda r: r[0][0] == SAFETY and r[0][1] == SAFETY)
check('roster shows approved carrier', lambda: sql("select full_name from public.carry_applications where status='approved'", as_user=WORSHIP), lambda r: r == [('Applicant One',)])
check('history recorded', lambda: sql("select action from public.carry_history where application_id=%s order by id", (a1,), as_user=ADMIN),
      lambda r: [x[0] for x in r] == ['submitted', 'approved', 'license seen in person'])
check('applicant sees own history', lambda: sql("select count(*) from public.carry_history where application_id=%s", (a1,), as_user=APPL), lambda r: r[0][0] == 3)
check('applicant edit sends it back for review', lambda: sql("update public.carry_applications set phone='513' where id=%s returning status, license_seen_by", (a1,), as_user=APPL),
      lambda r: r[0] == ('pending', None))
sql("update public.carry_applications set license_seen_by=%s, status='approved' where id=%s", (SAFETY, a1), as_user=SAFETY)
check('revoke needs a reason', lambda: sql("update public.carry_applications set status='revoked' where id=%s", (a1,), as_user=PASTOR), 'denied')
check('pastor revokes with reason', lambda: sql("update public.carry_applications set status='revoked', decision_reason='Policy violation' where id=%s", (a1,), as_user=PASTOR), lambda r: r == 1)
check('revoked applicant cannot edit to re-open', lambda: sql("update public.carry_applications set phone='1' where id=%s", (a1,), as_user=APPL), 'denied')
la = apply(SAFETY, 'Safety Leader')[0][0]
check('leader cannot approve own application', lambda: sql("update public.carry_applications set license_seen_by=%s, status='approved' where id=%s", (SAFETY, la), as_user=SAFETY), 'denied')
check('another leader can approve it', lambda: sql("update public.carry_applications set license_seen_by=%s, status='approved' where id=%s", (WORSHIP, la), as_user=WORSHIP), lambda r: r == 1)
check('inactive leader cannot see applications', lambda: sql("select count(*) from public.carry_applications", as_user=GONE), lambda r: r[0][0] == 0)
check('carry decisions logged', lambda: sql("select count(*) from public.audit_log where entity='carry'"), lambda r: r[0][0] >= 4)

# ---------------- teams ----------------
check('worship leader can schedule worship', lambda: sql("insert into public.assignments (serve_date, team, position, person_id) values ('2026-12-06','worship','Vocals',%s) returning id", (KIDS,), as_user=WORSHIP), lambda r: len(r) == 1)
check('children leader cannot schedule worship', lambda: sql("insert into public.assignments (serve_date, team, position) values ('2026-12-06','worship','Keys')", as_user=KIDS), 'denied')
asg = sql("select id from public.assignments limit 1")[0][0]
check('scheduled person can request swap', lambda: sql("update public.assignments set status='swap_requested', note='Out of town' where id=%s", (asg,), as_user=KIDS), lambda r: r == 1)
check('scheduled person cannot move the date', lambda: sql("update public.assignments set serve_date='2026-12-13' where id=%s", (asg,), as_user=KIDS), 'denied')
check('children leader manages clearances', lambda: sql("insert into public.kids_clearances (person_name, background_expires) values ('Jane','2028-01-01')", as_user=KIDS), 'ok')
check('worship leader cannot see clearances', lambda: sql("select count(*) from public.kids_clearances", as_user=WORSHIP), lambda r: r[0][0] == 0)
check('pastor sees clearances', lambda: sql("select count(*) from public.kids_clearances", as_user=PASTOR), lambda r: r[0][0] == 1)
inc = sql("insert into public.incident_reports (occurred_at, description, reported_by) values (now(), 'Scraped knee', %s) returning id", (KIDS,), as_user=KIDS)[0][0]
check('other leaders cannot read incident reports', lambda: sql("select count(*) from public.incident_reports", as_user=WORSHIP), lambda r: r[0][0] == 0)
check('reporter can read own report', lambda: sql("select count(*) from public.incident_reports", as_user=KIDS), lambda r: r[0][0] == 1)
check('pastor reads incident reports', lambda: sql("select count(*) from public.incident_reports", as_user=PASTOR), lambda r: r[0][0] == 1)
check('leader cannot edit incident report', lambda: sql("update public.incident_reports set follow_up='x' where id=%s", (inc,), as_user=KIDS), 'denied')
check('leaders add songs and announcements', lambda: (sql("insert into public.songs (title) values ('Way Maker')", as_user=WORSHIP), sql("insert into public.announcements (title) values ('Rehearsal moved')", as_user=WORSHIP)), 'ok')
check('leader reports equipment issue', lambda: sql("insert into public.equipment_issues (item, area) values ('Channel 4 crackles','sound')", as_user=WORSHIP), 'ok')
check('applicant sees no team data', lambda: sql("select (select count(*) from public.songs)+(select count(*) from public.announcements)+(select count(*) from public.equipment_issues)+(select count(*) from public.assignments)", as_user=APPL), lambda r: r[0][0] == 0)
check('activity log is admin only', lambda: sql("select count(*) from public.audit_log", as_user=PASTOR), lambda r: r[0][0] == 0)
check('admin reads activity log', lambda: sql("select count(*) from public.audit_log", as_user=ADMIN), lambda r: r[0][0] > 0)
check('anonymous visitor sees no carry data', lambda: sql("select count(*) from public.carry_applications", anon=True), lambda r: r[0][0] == 0)

# ---------------- meet the team ----------------
check('leader writes own bio, forced pending', lambda: sql("insert into public.team_bios (profile_id, display_name, title, status) values (%s, 'Worship Leader Jo', 'Worship Leader', 'approved') returning status", (WORSHIP,), as_user=WORSHIP), lambda r: r[0][0] == 'pending')
check('public cannot see pending bio', lambda: sql("select count(*) from public.team_bios", anon=True), lambda r: r[0][0] == 0)
check('leader cannot approve own bio', lambda: sql("update public.team_bios set status='approved' where profile_id=%s returning status", (WORSHIP,), as_user=WORSHIP), lambda r: r[0][0] == 'pending')
check('applicant cannot create a bio', lambda: sql("insert into public.team_bios (profile_id, display_name) values (%s, 'x')", (APPL,), as_user=APPL), 'denied')
check('leader cannot write someone else\'s bio', lambda: sql("insert into public.team_bios (profile_id, display_name) values (%s, 'x')", (KIDS,), as_user=WORSHIP), 'denied')
check('admin approves bio', lambda: sql("update public.team_bios set status='approved' where profile_id=%s", (WORSHIP,), as_user=ADMIN), lambda r: r == 1)
check('public sees approved bio', lambda: sql("select display_name from public.team_bios", anon=True), lambda r: r == [('Worship Leader Jo',)])
check('leader edit sends bio back for approval', lambda: sql("update public.team_bios set bio='New bio' where profile_id=%s returning status", (WORSHIP,), as_user=WORSHIP), lambda r: r[0][0] == 'pending')
check('public no longer sees it until re-approved', lambda: sql("select count(*) from public.team_bios", anon=True), lambda r: r[0][0] == 0)
check('leader uploads photo to own folder', lambda: sql("insert into storage.objects (bucket_id, name) values ('team-photos', %s)", (f'{WORSHIP}/me.jpg',), as_user=WORSHIP), 'ok')
check('leader cannot upload into another folder', lambda: sql("insert into storage.objects (bucket_id, name) values ('team-photos', %s)", (f'{KIDS}/me.jpg',), as_user=WORSHIP), 'denied')
check('public can view team photos', lambda: sql("select count(*) from storage.objects where bucket_id='team-photos'", anon=True), lambda r: r[0][0] == 1)
check('public still cannot see private files', lambda: sql("select count(*) from storage.objects where bucket_id='portal-files'", anon=True), lambda r: r[0][0] == 0)

check('admin fixes grammar, bio stays approved', lambda: (sql("update public.team_bios set status='approved' where profile_id=%s", (WORSHIP,), as_user=ADMIN), sql("update public.team_bios set bio='I love leading worship.' where profile_id=%s returning status", (WORSHIP,), as_user=ADMIN))[1], lambda r: r[0][0] == 'approved')
check('admin bio edit is logged', lambda: sql("select count(*) from public.audit_log where action='bio edited by admin'"), lambda r: r[0][0] == 1)
check('public sees the corrected bio', lambda: sql("select bio from public.team_bios", anon=True), lambda r: r == [('I love leading worship.',)])

check('admin sets section and order', lambda: sql("update public.team_bios set section='Worship Team', sort_order=10 where profile_id=%s returning section, sort_order", (WORSHIP,), as_user=ADMIN), lambda r: r[0] == ('Worship Team', 10))
check('leader cannot move self or change section', lambda: sql("update public.team_bios set section='Pastors', sort_order=1 where profile_id=%s returning section, sort_order", (WORSHIP,), as_user=WORSHIP), lambda r: r[0] == ('Worship Team', 10))
check('public sees the section', lambda: sql("select section from public.team_bios where profile_id=%s", (WORSHIP,)), lambda r: r[0][0] == 'Worship Team')

# ================= member portal =================
MEM = make_user('member@x.org', 'member')
MEM2 = make_user('member2@x.org', 'member')
sql("update public.profiles set phone='513-555-0001' where id=%s", (MEM,))

# joining
check('visitor can request membership', lambda: sql("insert into public.membership_requests (full_name, email, status) values ('New Person', 'new@p.org', 'approved')", anon=True), 'ok')
check('request is forced to pending', lambda: sql("select status from public.membership_requests"), lambda r: r == [('pending',)])
check('visitor cannot read requests', lambda: sql("select count(*) from public.membership_requests", anon=True), lambda r: r[0][0] == 0)
check('member cannot read requests', lambda: sql("select count(*) from public.membership_requests", as_user=MEM), lambda r: r[0][0] == 0)
check('request needs email or phone', lambda: sql("insert into public.membership_requests (full_name) values ('No Contact')", anon=True), 'denied')
check('admin sees and approves requests', lambda: sql("update public.membership_requests set status='approved' returning decided_by", as_user=ADMIN), lambda r: r[0][0] == ADMIN)
check('member cannot make self a leader', lambda: sql("update public.profiles set role='leader' where id=%s", (MEM,), as_user=MEM), 'denied')
check('member can accept code of conduct', lambda: sql("update public.profiles set conduct_accepted_at=now() where id=%s", (MEM,), as_user=MEM), lambda r: r == 1)

# library
t1 = sql("insert into public.teachers (name, ministry) values ('David Guzik', 'Enduring Word') returning id", as_user=PASTOR)[0][0]
s1 = sql("insert into public.study_series (title, teacher_id, book, status) values ('Romans', %s, 'Romans', 'draft') returning id", (t1,), as_user=PASTOR)[0][0]
l1 = sql("insert into public.study_lessons (series_id, title, video_url) values (%s, 'Romans 1', 'https://youtube.com/watch?v=x') returning id", (s1,), as_user=PASTOR)[0][0]
check('member cannot add to library', lambda: sql("insert into public.teachers (name) values ('x')", as_user=MEM), 'denied')
check('leader (not pastor) cannot change library', lambda: sql("update public.study_series set title='y' where id=%s", (s1,), as_user=WORSHIP), 'denied')
check('draft series hidden from members', lambda: sql("select count(*) from public.study_series", as_user=MEM), lambda r: r[0][0] == 0)
check('draft lessons hidden from members', lambda: sql("select count(*) from public.study_lessons", as_user=MEM), lambda r: r[0][0] == 0)
sql("update public.study_series set status='published' where id=%s", (s1,), as_user=PASTOR)
check('published series visible to members', lambda: sql("select count(*) from public.study_lessons", as_user=MEM), lambda r: r[0][0] == 1)
check('applicant cannot see library', lambda: sql("select count(*) from public.study_series", as_user=APPL), lambda r: r[0][0] == 0)
check('visitor cannot see library', lambda: sql("select count(*) from public.study_series", anon=True), lambda r: r[0][0] == 0)
check('member marks lesson done', lambda: sql("insert into public.lesson_progress (lesson_id, user_id) values (%s, %s)", (l1, MEM), as_user=MEM), 'ok')
check('member cannot mark progress for others', lambda: sql("insert into public.lesson_progress (lesson_id, user_id) values (%s, %s)", (l1, MEM2), as_user=MEM), 'denied')
check('progress is private', lambda: sql("select count(*) from public.lesson_progress", as_user=MEM2), lambda r: r[0][0] == 0)
c1 = sql("insert into public.lesson_comments (lesson_id, body) values (%s, 'Great lesson') returning id", (l1,), as_user=MEM)[0][0]
check('members discuss lessons', lambda: sql("select count(*) from public.lesson_comments", as_user=MEM2), lambda r: r[0][0] == 1)
check('member cannot hide a comment', lambda: sql("update public.lesson_comments set hidden=true where id=%s", (c1,), as_user=MEM2), 'denied')
check('author cannot hide own comment flag either', lambda: sql("update public.lesson_comments set hidden=true where id=%s", (c1,), as_user=MEM), 'denied')
check('pastor hides a comment', lambda: sql("update public.lesson_comments set hidden=true where id=%s", (c1,), as_user=PASTOR), lambda r: r == 1)
check('hidden comment gone for other members', lambda: sql("select count(*) from public.lesson_comments", as_user=MEM2), lambda r: r[0][0] == 0)
check('author still sees own hidden comment', lambda: sql("select count(*) from public.lesson_comments", as_user=MEM), lambda r: r[0][0] == 1)
check('member can report a post', lambda: sql("insert into public.content_reports (item_table, item_id, reason) values ('lesson_comments', %s, 'unkind')", (c1,), as_user=MEM2), 'ok')
check('members cannot read others reports', lambda: sql("select count(*) from public.content_reports", as_user=MEM), lambda r: r[0][0] == 0)

# ask the pastor
q1 = sql("insert into public.pastor_questions (question, answer, share_as_faq) values ('What is grace?', 'self answer', true) returning id, answer, share_as_faq", as_user=MEM)
check('member question cannot preset an answer', lambda: q1, lambda r: r[0][1] == '' and r[0][2] is False)
q1 = q1[0][0]
check('other members cannot see the question', lambda: sql("select count(*) from public.pastor_questions", as_user=MEM2), lambda r: r[0][0] == 0)
check('leader (not pastor) cannot see questions', lambda: sql("select count(*) from public.pastor_questions", as_user=WORSHIP), lambda r: r[0][0] == 0)
check('member cannot answer own question', lambda: sql("update public.pastor_questions set answer='x' where id=%s", (q1,), as_user=MEM), 'denied')
check('pastor answers and shares anonymously', lambda: sql("update public.pastor_questions set answer='Unearned favor', share_as_faq=true, faq_question='What is grace?', faq_answer='Unearned favor' where id=%s returning answered_by", (q1,), as_user=PASTOR), lambda r: r[0][0] == PASTOR)
check('FAQ shows to members without who asked', lambda: sql("select * from public.pastor_faq()", as_user=MEM2), lambda r: len(r) == 1 and r[0][1] == 'What is grace?' and len(r[0]) == 4)
check('FAQ hidden from visitors', lambda: sql("select * from public.pastor_faq()", anon=True), 'denied')
check('member cannot edit answered question', lambda: sql("update public.pastor_questions set question='changed' where id=%s", (q1,), as_user=MEM), 'denied')

# prayer wall
mp = sql("insert into public.member_prayers (title) values ('Job interview') returning id", as_user=MEM)[0][0]
mp2 = sql("insert into public.member_prayers (title, pastors_only) values ('Private', true) returning id", as_user=MEM)[0][0]
check('members see shared prayers', lambda: sql("select count(*) from public.member_prayers where id=%s", (mp,), as_user=MEM2), lambda r: r[0][0] == 1)
check('pastors-only prayer hidden from members', lambda: sql("select count(*) from public.member_prayers where id=%s", (mp2,), as_user=MEM2), lambda r: r[0][0] == 0)
check('pastor sees pastors-only prayer', lambda: sql("select count(*) from public.member_prayers where id=%s", (mp2,), as_user=PASTOR), lambda r: r[0][0] == 1)
check('member cannot pray-mark a hidden prayer', lambda: sql("insert into public.member_praying (prayer_id, user_id) values (%s, %s)", (mp2, MEM2), as_user=MEM2), 'denied')
check('member marks praying', lambda: sql("insert into public.member_praying (prayer_id, user_id) values (%s, %s)", (mp, MEM2), as_user=MEM2), 'ok')
check('applicant cannot see member prayers', lambda: sql("select count(*) from public.member_prayers", as_user=APPL), lambda r: r[0][0] == 0)
check('member prayers separate from leader prayers', lambda: sql("select count(*) from public.prayers", as_user=MEM), lambda r: r[0][0] == 0)

# choosing who sees a prayer request
mpl = sql("insert into public.member_prayers (title, share) values ('Leaders only please', 'leaders') returning id", as_user=MEM)[0][0]
check('leaders-only prayer hidden from other members', lambda: sql("select count(*) from public.member_prayers where id=%s", (mpl,), as_user=MEM2), lambda r: r[0][0] == 0)
check('leaders see a leaders-only prayer', lambda: sql("select count(*) from public.member_prayers where id=%s", (mpl,), as_user=WORSHIP), lambda r: r[0][0] == 1)
check('pastors see a leaders-only prayer', lambda: sql("select count(*) from public.member_prayers where id=%s", (mpl,), as_user=PASTOR), lambda r: r[0][0] == 1)
check('author sees their leaders-only prayer', lambda: sql("select share, pastors_only from public.member_prayers where id=%s", (mpl,), as_user=MEM), lambda r: r[0] == ('leaders', False))
check('leaders cannot see a pastors-only prayer', lambda: sql("select count(*) from public.member_prayers where id=%s", (mp2,), as_user=WORSHIP), lambda r: r[0][0] == 0)
check('old "pastors only" box still keeps it private', lambda: sql("select share from public.member_prayers where id=%s", (mp2,), as_user=MEM), lambda r: r[0][0] == 'pastors')
check('member cannot pray-mark a leaders-only prayer', lambda: sql("insert into public.member_praying (prayer_id, user_id) values (%s, %s)", (mpl, MEM2), as_user=MEM2), 'denied')
check('unknown share choice refused', lambda: sql("insert into public.member_prayers (title, share) values ('x', 'world')", as_user=MEM), 'denied')
sql("update public.member_prayers set share='pastors' where id=%s", (mpl,), as_user=MEM)
check('changing to pastors only updates the old flag', lambda: sql("select pastors_only from public.member_prayers where id=%s", (mpl,), as_user=MEM), lambda r: r[0][0] is True)
check('then leaders no longer see it', lambda: sql("select count(*) from public.member_prayers where id=%s", (mpl,), as_user=WORSHIP), lambda r: r[0][0] == 0)
check('new email settings default on', lambda: sql("select column_default from information_schema.columns where table_name='email_prefs' and column_name in ('announcements','prayer_wall') order by column_name"), lambda r: [x[0] for x in r] == ['true', 'true'])

# directory
check('member names list works for members', lambda: sql("select count(*) from public.member_names()", as_user=MEM), lambda r: r[0][0] >= 2)
check('member cannot read other profiles directly', lambda: sql("select count(*) from public.profiles", as_user=MEM), lambda r: r[0][0] == 1)
sql("insert into public.member_directory (profile_id, listed, show_phone, show_email, birthday_month, birthday_day, share_celebrations) values (%s, true, false, false, 4, 12, true)", (MEM,), as_user=MEM)
check('directory hides phone and email unless chosen', lambda: sql("select phone, email from public.directory_list() where id=%s", (MEM,), as_user=MEM2), lambda r: r == [('', '')])
sql("update public.member_directory set show_phone=true where profile_id=%s", (MEM,), as_user=MEM)
check('directory shows phone once chosen', lambda: sql("select phone from public.directory_list() where id=%s", (MEM,), as_user=MEM2), lambda r: r == [('513-555-0001',)])
check('unlisted members not in directory', lambda: sql("select count(*) from public.directory_list() where id=%s", (MEM2,), as_user=MEM), lambda r: r[0][0] == 0)
check('directory hidden from visitors and applicants', lambda: sql("select (select count(*) from public.directory_list())", as_user=APPL), lambda r: r[0][0] == 0)
check('birthday shared without year', lambda: sql("select kind, month, day from public.celebrations()", as_user=MEM2), lambda r: r == [('birthday', 4, 12)])
check('member cannot edit another directory entry', lambda: sql("update public.member_directory set listed=false where profile_id=%s", (MEM,), as_user=MEM2), 'denied')
check('member uploads directory photo to own folder', lambda: sql("insert into storage.objects (bucket_id, name) values ('member-photos', %s)", (f'{MEM}/me.jpg',), as_user=MEM), 'ok')
check('member cannot upload to team bio photos', lambda: sql("insert into storage.objects (bucket_id, name) values ('team-photos', %s)", (f'{MEM}/x.jpg',), as_user=MEM), 'denied')

# care calendar
check('member cannot start a care calendar', lambda: sql("insert into public.care_pages (title) values ('x')", as_user=MEM), 'denied')
cp = sql("insert into public.care_pages (title) values ('Meals for the Smiths') returning id", as_user=KIDS)[0][0]
cs = sql("insert into public.care_slots (care_id, slot_date) values (%s, '2026-12-01') returning id", (cp,), as_user=KIDS)[0][0]
check('member claims an open meal slot', lambda: sql("update public.care_slots set taken_by=%s where id=%s", (MEM, cs), as_user=MEM), lambda r: r == 1)
check('another member cannot take a claimed slot', lambda: sql("update public.care_slots set taken_by=%s where id=%s", (MEM2, cs), as_user=MEM2), 'denied')
check('member cannot change the date', lambda: sql("update public.care_slots set slot_date='2026-12-02' where id=%s", (cs,), as_user=MEM), 'denied')
check('member gives up own slot', lambda: sql("update public.care_slots set taken_by=null where id=%s", (cs,), as_user=MEM), lambda r: r == 1)
check('member cannot claim a slot for someone else', lambda: sql("update public.care_slots set taken_by=%s where id=%s", (MEM2, cs), as_user=MEM), 'denied')

# help board, gatherings, reading plan
hp = sql("insert into public.help_posts (kind, title) values ('need', 'Ride Sunday') returning id", as_user=MEM)[0][0]
check('members reply on help board', lambda: sql("insert into public.help_replies (post_id, body) values (%s, 'I can drive')", (hp,), as_user=MEM2), 'ok')
check('member cannot edit another post', lambda: sql("update public.help_posts set title='x' where id=%s", (hp,), as_user=MEM2), 'denied')
g1 = sql("insert into public.gatherings (title, starts_at) values ('Park day', now() + interval '3 days') returning id", as_user=MEM)[0][0]
check('member RSVPs', lambda: sql("insert into public.gathering_rsvps (gathering_id, user_id, guests) values (%s, %s, 2)", (g1, MEM2), as_user=MEM2), 'ok')
check('member cannot RSVP for someone else', lambda: sql("insert into public.gathering_rsvps (gathering_id, user_id) values (%s, %s)", (g1, MEM), as_user=MEM2), 'denied')
check('member cannot set the reading plan', lambda: sql("insert into public.reading_weeks (week_of, passage) values ('2026-11-16', 'John 1')", as_user=MEM), 'denied')
rw = sql("insert into public.reading_weeks (week_of, passage) values ('2026-11-16', 'John 1') returning id", as_user=WORSHIP)[0][0]
check('member comments on the reading', lambda: sql("insert into public.reading_comments (week_id, body) values (%s, 'Verse 14!')", (rw,), as_user=MEM), 'ok')
# Comments by day
rwd = sql("""insert into public.reading_weeks (week_of, passage, days) values ('2026-12-14', 'Luke 2, Matthew 2', '[{"day":"Monday","passage":"Luke 2"},{"day":"Tuesday","passage":"Matthew 2"}]') returning id""", as_user=WORSHIP)[0][0]
dc = sql("insert into public.reading_comments (week_id, body, day) values (%s, 'The shepherds', 'Monday') returning id", (rwd,), as_user=MEM)[0][0]
check('member posts a comment on one day', lambda: sql("select day from public.reading_comments where id = %s", (dc,), as_user=KIDS), lambda r: r[0][0] == 'Monday')
check('comment day must be one of the week\'s days', lambda: sql("insert into public.reading_comments (week_id, body, day) values (%s, 'x', 'Saturday')", (rwd,), as_user=MEM), 'denied')
check('comment day must belong to that week', lambda: sql("insert into public.reading_comments (week_id, body, day) values (%s, 'x', 'Monday')", (rw,), as_user=MEM), 'denied')
check('comment for the whole week has no day', lambda: sql("insert into public.reading_comments (week_id, body) values (%s, 'All of it') returning day", (rwd,), as_user=KIDS), lambda r: r[0][0] is None)
dr = sql("insert into public.reading_comments (week_id, body, parent_id, day) values (%s, 'Amen', %s, 'Tuesday') returning id", (rwd, dc), as_user=KIDS)[0][0]
check('a reply always takes its comment\'s day', lambda: sql("select day from public.reading_comments where id = %s", (dr,), as_user=MEM), lambda r: r[0][0] == 'Monday')
check('author moves a comment to another day', lambda: sql("update public.reading_comments set day = 'Tuesday' where id = %s", (dc,), as_user=MEM), lambda n: n == 1)
check('its replies move with it', lambda: sql("select day from public.reading_comments where id = %s", (dr,), as_user=MEM), lambda r: r[0][0] == 'Tuesday')
check('a reply cannot be moved on its own', lambda: sql("update public.reading_comments set day = 'Monday' where id = %s returning day", (dr,), as_user=KIDS), lambda r: r[0][0] == 'Tuesday')
check('member cannot move someone else\'s comment', lambda: sql("update public.reading_comments set day = 'Monday' where id = %s", (dc,), as_user=KIDS), 'denied')
check('a pastor moves a member\'s comment to the right day', lambda: sql("update public.reading_comments set day = 'Monday' where id = %s", (dc,), as_user=PASTOR), lambda n: n == 1)
check('the replies move with it', lambda: sql("select day from public.reading_comments where id = %s", (dr,), as_user=MEM), lambda r: r[0][0] == 'Monday')
check('a leader who is not a pastor cannot move it', lambda: sql("update public.reading_comments set day = 'Tuesday' where id = %s", (dc,), as_user=WORSHIP), 'denied')
check('a pastor can only move it to one of that week\'s days', lambda: sql("update public.reading_comments set day = 'Sunday' where id = %s", (dc,), as_user=PASTOR), 'denied')
check('applicant sees no community posts', lambda: sql("select (select count(*) from public.help_posts)+(select count(*) from public.gatherings)+(select count(*) from public.reading_comments)+(select count(*) from public.care_pages)", as_user=APPL), lambda r: r[0][0] == 0)
check('visitor sees no community posts', lambda: sql("select (select count(*) from public.help_posts)+(select count(*) from public.gatherings)+(select count(*) from public.reading_weeks)", anon=True), lambda r: r[0][0] == 0)
sql("update public.profiles set active=false where id=%s", (MEM2,))
check('removed member loses access', lambda: sql("select (select count(*) from public.member_prayers)+(select count(*) from public.study_series)+(select count(*) from public.directory_list())", as_user=MEM2), lambda r: r[0][0] == 0)

# Email updates: each member controls only their own choices.
sql("update public.profiles set active=true where id=%s", (MEM2,))
check('member saves email choices', lambda: sql("insert into public.email_prefs (weekly_reading, discussions) values (true, true)", as_user=MEM), 'ok')
check('member sees own email choices', lambda: sql("select weekly_reading, pastor_answers from public.email_prefs", as_user=MEM), lambda r: r == [(True, True)])
check("member cannot see another member's email choices", lambda: sql("select count(*) from public.email_prefs", as_user=MEM2), lambda r: r[0][0] == 0)
check("member cannot change another member's email choices", lambda: sql("update public.email_prefs set weekly_reading=false where profile_id=%s returning 1", (MEM,), as_user=MEM2), lambda r: r == [])
check('member cannot create choices for someone else', lambda: sql("insert into public.email_prefs (profile_id) values (%s)", (MEM,), as_user=MEM2), 'denied')
check('applicant cannot sign up for member emails', lambda: sql("insert into public.email_prefs (weekly_reading) values (true)", as_user=APPL), 'denied')
check('email send log is server only', lambda: sql("select count(*) from public.email_state", as_user=MEM), lambda r: r[0][0] == 0)
check('visitor sees no email choices', lambda: sql("select count(*) from public.email_prefs", anon=True), lambda r: r[0][0] == 0)

# Locked functions (0009): visitors can't call member lookups or background functions directly.
check('visitor cannot call the directory lookup', lambda: sql("select * from public.directory_list()", anon=True), 'denied')
check('visitor cannot call the FAQ lookup', lambda: sql("select * from public.pastor_faq()", anon=True), 'denied')
check('member cannot call the activity log directly', lambda: sql("select public.log_action('fake', 'x', '1', '{}'::jsonb)", as_user=MEM), 'denied')
check('member cannot call a background function directly', lambda: sql("select public.handle_new_user()", as_user=MEM), 'denied')
check('members can still use the directory lookup', lambda: sql("select count(*) from public.directory_list()", as_user=MEM), 'ok')
NEWU = make_user('new-after-lock@x.org', 'member')
check('new accounts still get a profile after the lock', lambda: sql("select count(*) from public.profiles where id=%s", (NEWU,)), lambda r: r[0][0] == 1)
before = sql("select count(*) from public.audit_log")[0][0]
sql("update public.profiles set role='leader' where id=%s", (NEWU,))
check('the activity log still records changes', lambda: sql("select count(*) from public.audit_log"), lambda r: r[0][0] > before)

# Public news (0010): visitors see only public items, and only the safe fields.
an_pub = sql("insert into public.announcements (title, body, team, show_public) values ('Fall festival', 'Join us!', 'worship', true) returning id", as_user=WORSHIP)[0][0]
sql("insert into public.announcements (title, body, show_public) values ('Leaders only: keys', 'Pick up keys', false)", as_user=WORSHIP)
sql("insert into public.announcements (title, show_public, public_until) values ('Old news', true, current_date - 5)", as_user=WORSHIP)
check('visitor sees only current public announcements', lambda: sql("select title from public.public_announcements()", anon=True), lambda r: [x[0] for x in r] == ['Fall festival'])
check('public announcements never include team or author', lambda: sql("select * from public.public_announcements()", anon=True), lambda r: len(r[0]) == 4)
check('visitor still cannot read the announcements table', lambda: sql("select count(*) from public.announcements", anon=True), lambda r: r[0][0] == 0)
sql("insert into public.events (title, starts_at, notes, public_details, show_public) values ('Trunk or treat', now() + interval '3 days', 'Bring the building keys', 'Candy and games for kids', true)", as_user=WORSHIP)
sql("insert into public.events (title, starts_at, show_public) values ('Leaders meeting', now() + interval '2 days', false)", as_user=WORSHIP)
sql("insert into public.events (title, starts_at, show_public) values ('Past picnic', now() - interval '3 days', true)", as_user=WORSHIP)
check('visitor sees only upcoming public events', lambda: sql("select title, details from public.public_events()", anon=True), lambda r: r == [('Trunk or treat', 'Candy and games for kids')])
check('internal event notes never go public', lambda: sql("select * from public.public_events()", anon=True), lambda r: 'Bring the building keys' not in str(r))
check('member cannot make an announcement public', lambda: sql("insert into public.announcements (title, show_public) values ('x', true)", as_user=MEM), 'denied')
check('pastor alert choices default to on', lambda: sql("select new_questions, private_prayers, reported_posts from public.email_prefs where profile_id=%s", (MEM,), as_user=MEM), lambda r: r == [(True, True, True)])


# Weekly backup (0011): only the server can make a backup or touch the backups bucket.
def as_service(q):
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute("set local role service_role")
            cur.execute(q)
            return cur.fetchall()
check('visitor cannot make a backup', lambda: sql("select public.backup_snapshot()", anon=True), 'denied')
check('member cannot make a backup', lambda: sql("select public.backup_snapshot()", as_user=MEM), 'denied')
check('even an admin cannot pull a backup from the browser', lambda: sql("select public.backup_snapshot()", as_user=ADMIN), 'denied')
snap = as_service("select public.backup_snapshot()")[0][0]
check('the server backup includes every table', lambda: snap, lambda r: {'profiles', 'announcements', 'member_prayers', 'pastor_questions', 'audit_log'} <= set(r['tables']) and r['counts']['profiles'] == len(r['tables']['profiles']))
check('the backup lists logins but never passwords', lambda: snap, lambda r: len(r['auth_users']) > 0 and 'encrypted_password' not in str(r['auth_users'][0]))
check('the backups bucket is private', lambda: sql("select public from storage.buckets where id='backups'"), lambda r: r == [(False,)])
check('admin cannot upload into the backups bucket', lambda: sql("insert into storage.objects (bucket_id, name) values ('backups', 'x.json')", as_user=ADMIN), 'denied')
check('admin cannot see files in the backups bucket', lambda: sql("select count(*) from storage.objects where bucket_id='backups'", as_user=ADMIN), lambda r: r[0][0] == 0)


# Member features (0012)
MEM_B = make_user('member-b@x.org', 'member')
sql("insert into public.services (service_date, sermon_title, scripture, speaker, notes, created_by) values ((now() at time zone 'America/New_York')::date + 3, 'Living hope', '1 Peter 1:3-9', 'Pastor Dave', 'Slides due Thursday, mic 2 is broken', %s)", (WORSHIP,), as_user=WORSHIP)
sql("insert into public.services (service_date, sermon_title, scripture, created_by) values ((now() at time zone 'America/New_York')::date - 4, 'Last week', 'John 1', %s)", (WORSHIP,), as_user=WORSHIP)
check('members see the upcoming sermon', lambda: sql("select sermon_title, scripture, speaker from public.this_sunday()", as_user=MEM), lambda r: r == [('Living hope', '1 Peter 1:3-9', 'Pastor Dave')])
check('This Sunday never includes leader notes', lambda: sql("select * from public.this_sunday()", as_user=MEM), lambda r: 'mic 2' not in str(r) and len(r[0]) == 4)
check('members still cannot read the run sheets', lambda: sql("select count(*) from public.services", as_user=MEM), lambda r: r[0][0] == 0)
check('visitors cannot see This Sunday', lambda: sql("select * from public.this_sunday()", anon=True), 'denied')
check('applicants get nothing from This Sunday', lambda: sql("select count(*) from public.this_sunday()", as_user=APPL), lambda r: r[0][0] == 0)
sql("insert into public.sermon_notes (service_date, body) values (current_date + 3, 'Hope is alive because Jesus is')", as_user=MEM)
check('a member can save sermon notes', lambda: sql("select body from public.sermon_notes", as_user=MEM), lambda r: r == [('Hope is alive because Jesus is',)])
check('another member cannot read them', lambda: sql("select count(*) from public.sermon_notes", as_user=MEM_B), lambda r: r[0][0] == 0)
check('even a pastor cannot read them', lambda: sql("select count(*) from public.sermon_notes", as_user=PASTOR), lambda r: r[0][0] == 0)
check('even an admin cannot read them', lambda: sql("select count(*) from public.sermon_notes", as_user=ADMIN), lambda r: r[0][0] == 0)
check('nobody can write notes for someone else', lambda: sql("insert into public.sermon_notes (user_id, service_date, body) values (%s, current_date, 'x')", (MEM,), as_user=MEM_B), 'denied')
check('applicants cannot keep notes', lambda: sql("insert into public.sermon_notes (service_date, body) values (current_date, 'x')", as_user=APPL), 'denied')
check('care reminders and prayer updates default to on', lambda: sql("select care_reminders, prayer_updates from public.email_prefs where profile_id=%s", (MEM,), as_user=MEM), lambda r: r == [(True, True)])
check('members cannot see which reminders went out', lambda: sql("select count(*) from public.care_reminders_sent", as_user=MEM), lambda r: r[0][0] == 0)
check('members cannot fake a sent reminder', lambda: sql("insert into public.care_reminders_sent (slot_id) values (gen_random_uuid())", as_user=MEM), 'denied')
sql("update public.profiles set text_size='large' where id=%s", (MEM,), as_user=MEM)
check('a member can choose bigger text', lambda: sql("select text_size from public.profiles where id=%s", (MEM,), as_user=MEM), lambda r: r == [('large',)])
check('only the listed text sizes are allowed', lambda: sql("update public.profiles set text_size='huge' where id=%s", (MEM,), as_user=MEM), 'denied')
check('nobody can change someone else\'s text size', lambda: sql("update public.profiles set text_size='larger' where id=%s", (MEM,), as_user=MEM_B), 'denied')
wk = sql("insert into public.reading_weeks (week_of, passage, days) values (current_date + 400, 'James 1-5', '[{\"day\":\"Monday\",\"passage\":\"James 1\"}]') returning id", as_user=WORSHIP)[0][0]
sql("insert into public.reading_day_done (week_id, day) values (%s, 'Monday')", (wk,), as_user=MEM)
check('a member can check off a day', lambda: sql("select day from public.reading_day_done", as_user=MEM), lambda r: r == [('Monday',)])
check('daily check marks are private', lambda: sql("select count(*) from public.reading_day_done", as_user=MEM_B), lambda r: r[0][0] == 0)
check('nobody can check off a day for someone else', lambda: sql("insert into public.reading_day_done (week_id, user_id, day) values (%s, %s, 'Tuesday')", (wk, MEM), as_user=MEM_B), 'denied')


# Daily Bible question (0013)
import json as _json
TQ = lambda who: sql("select public.trivia_today()", as_user=who)[0][0]
check('all the questions are loaded', lambda: sql("select count(*) from public.trivia_questions"), lambda r: r[0][0] >= 200)
check('members cannot read the question list (or its answers)', lambda: sql("select count(*) from public.trivia_questions", as_user=MEM), lambda r: r[0][0] == 0)
check('pastors can read the question list', lambda: sql("select count(*) from public.trivia_questions", as_user=PASTOR), lambda r: r[0][0] >= 200)
check('visitors cannot get the daily question', lambda: sql("select public.trivia_today()", anon=True), 'denied')
check('applicants get no daily question', lambda: TQ(APPL), lambda r: r is None)
t1 = TQ(MEM)
check("today's question has four choices and no answer before choosing", lambda: t1, lambda r: len(r['choices']) == 4 and 'answer' not in r and r['answered'] is False)
check('everyone gets the same question', lambda: TQ(MEM_B)['id'], lambda r: r == t1['id'])
right = sql("select answer from public.trivia_questions where id=%s", (t1['id'],))[0][0]
check('members cannot write an answer directly', lambda: sql("insert into public.trivia_answers (day, question_id, choice, correct) values (current_date, %s, 0, true)", (t1['id'],), as_user=MEM), 'denied')
check('a choice outside the four is refused', lambda: sql("select public.trivia_answer(7)", as_user=MEM), 'denied')
r1 = sql("select public.trivia_answer(%s)", (right,), as_user=MEM)[0][0]
check('a right answer is marked correct and shows the verse', lambda: r1, lambda r: r['correct'] is True and r['answer'] == right and r['reference'] and r['explanation'])
r1b = sql("select public.trivia_answer(%s)", ((right + 1) % 4,), as_user=MEM)[0][0]
check('an answer cannot be changed after choosing', lambda: r1b, lambda r: r['my_choice'] == right and r['correct'] is True)
r2 = sql("select public.trivia_answer(%s)", ((right + 1) % 4,), as_user=MEM_B)[0][0]
check('a wrong answer is marked wrong and still shows the right one', lambda: r2, lambda r: r['correct'] is False and r['answer'] == right)
check('everyone sees how many got it right today', lambda: r2, lambda r: r['today_count'] == 2 and r['today_right'] == 1)
check("members cannot see each other's answers", lambda: sql("select count(*) from public.trivia_answers", as_user=MEM_B), lambda r: r[0][0] == 1)
check('members cannot erase an answer to try again', lambda: sql("delete from public.trivia_answers where user_id=%s", (MEM,), as_user=MEM), 'denied')


# Discipleship paths (0014)
check('members cannot assign themselves a discipleship path', lambda: sql("insert into public.disciple_assignments (member_id) values (%s)", (MEM,), as_user=MEM), 'denied')
check('members cannot start work before being assigned', lambda: sql("insert into public.disciple_work (course, session, answers) values ('rooted', 1, '{}')", as_user=MEM), 'denied')
check('a leader can assign the path and be the mentor', lambda: sql("insert into public.disciple_assignments (member_id, mentor_id) values (%s, %s)", (MEM, WORSHIP), as_user=WORSHIP), 'ok')
check('applicants cannot be assigned', lambda: sql("insert into public.disciple_assignments (member_id) values (%s)", (APPL,), as_user=WORSHIP), 'denied')
check('the member sees their assignment', lambda: sql("select course, active from public.disciple_assignments", as_user=MEM), lambda r: r == [('rooted', True)])
check("other members don't see it", lambda: sql("select count(*) from public.disciple_assignments", as_user=MEM_B), lambda r: r[0][0] == 0)
sql("insert into public.disciple_work (course, session, answers) values ('rooted', 1, '{\"d1q1\": \"Jesus died for my sins\"}')", as_user=MEM)
check('the member can save answers', lambda: sql("select answers->>'d1q1' from public.disciple_work", as_user=MEM), lambda r: r == [('Jesus died for my sins',)])
check('the mentor can read them', lambda: sql("select count(*) from public.disciple_work where member_id=%s", (MEM,), as_user=WORSHIP), lambda r: r[0][0] == 1)
check('a pastor can read them', lambda: sql("select count(*) from public.disciple_work where member_id=%s", (MEM,), as_user=PASTOR), lambda r: r[0][0] == 1)
check('another leader who is not the mentor cannot', lambda: sql("select count(*) from public.disciple_work where member_id=%s", (MEM,), as_user=KIDS), lambda r: r[0][0] == 0)
check('another member cannot', lambda: sql("select count(*) from public.disciple_work where member_id=%s", (MEM,), as_user=MEM_B), lambda r: r[0][0] == 0)
check('nobody can write answers for someone else', lambda: sql("insert into public.disciple_work (member_id, course, session) values (%s, 'rooted', 2)", (MEM,), as_user=WORSHIP), 'denied')
check('the mentor cannot change the answers', lambda: sql("update public.disciple_work set answers='{}' where member_id=%s", (MEM,), as_user=WORSHIP), 'denied')
sql("update public.disciple_work set done_at=now() where session=1", as_user=MEM)
check('leaders see progress without answers', lambda: sql("select sessions_done from public.disciple_progress() where member_id=%s", (MEM,), as_user=KIDS), lambda r: r == [(1,)])
check('members cannot see the progress list', lambda: sql("select count(*) from public.disciple_progress()", as_user=MEM), lambda r: r[0][0] == 0)
sql("update public.disciple_assignments set active=false where member_id=%s", (MEM,), as_user=WORSHIP)
check('when paused, the member cannot keep editing', lambda: sql("update public.disciple_work set answers='{\"x\":\"y\"}' where session=1", as_user=MEM), 'denied')
check('but their answers are kept', lambda: sql("select count(*) from public.disciple_work", as_user=MEM), lambda r: r[0][0] == 1)
check('only pastors and admins can delete an assignment', lambda: sql("delete from public.disciple_assignments where member_id=%s", (MEM,), as_user=WORSHIP), 'denied')
check('assignments are recorded in the activity log', lambda: sql("select count(*) from public.audit_log where action in ('discipleship assigned', 'discipleship paused')"), lambda r: r[0][0] >= 2)

n_before = sql("select count(*) from public.audit_log where action like 'discipleship%%'")[0][0]
sql("update public.disciple_assignments set assigned_by=null where member_id=%s", (MEM,))
check('clearing who assigned it is not logged as a change', lambda: sql("select count(*) from public.audit_log where action like 'discipleship%%'"), lambda r: r[0][0] == n_before)


# Reactions and replies (0015)
c1 = sql("insert into public.lesson_comments (lesson_id, body) values (%s, 'Grace is a gift') returning id", (l1,), as_user=MEM)[0][0]
r1 = sql("insert into public.lesson_comments (lesson_id, body, parent_id) values (%s, 'So true, thank you', %s) returning id", (l1, c1), as_user=MEM_B)[0][0]
check('a member can reply to a comment', lambda: sql("select parent_id from public.lesson_comments where id=%s", (r1,), as_user=MEM), lambda r: r == [(c1,)])
r2 = sql("insert into public.lesson_comments (lesson_id, body, parent_id) values (%s, 'Agreed', %s) returning id", (l1, r1), as_user=MEM)[0][0]
check('a reply to a reply joins the original conversation', lambda: sql("select parent_id from public.lesson_comments where id=%s", (r2,)), lambda r: r == [(c1,)])
l2 = sql("insert into public.study_lessons (series_id, title, video_url) values (%s, 'Romans 2', 'https://youtube.com/watch?v=y') returning id", (s1,), as_user=PASTOR)[0][0]
check('a reply cannot jump to a different discussion', lambda: sql("insert into public.lesson_comments (lesson_id, body, parent_id) values (%s, 'x', %s)", (l2, c1), as_user=MEM_B), 'denied')
check('a member can say Amen to a comment', lambda: sql("insert into public.comment_reactions (item_table, item_id, kind) values ('lesson_comments', %s, 'amen')", (c1,), as_user=MEM_B), 'ok')
check('the same reaction only counts once', lambda: sql("insert into public.comment_reactions (item_table, item_id, kind) values ('lesson_comments', %s, 'amen')", (c1,), as_user=MEM_B), 'denied')
check('only the four reactions are allowed', lambda: sql("insert into public.comment_reactions (item_table, item_id, kind) values ('lesson_comments', %s, 'angry')", (c1,), as_user=MEM_B), 'denied')
check('nobody can react for someone else', lambda: sql("insert into public.comment_reactions (item_table, item_id, user_id, kind) values ('lesson_comments', %s, %s, 'love')", (c1, MEM), as_user=MEM_B), 'denied')
check('applicants cannot react', lambda: sql("insert into public.comment_reactions (item_table, item_id, kind) values ('lesson_comments', %s, 'love')", (c1,), as_user=APPL), 'denied')
check('visitors cannot see reactions', lambda: sql("select count(*) from public.comment_reactions", anon=True), lambda r: r[0][0] == 0)
check('members see reactions', lambda: sql("select count(*) from public.comment_reactions where item_id=%s", (c1,), as_user=MEM), lambda r: r[0][0] == 1)
# Private prayer request: only pastors (and the author) see its comments, so nobody else can react.
pp = sql("insert into public.member_prayers (title, pastors_only) values ('Private', true) returning id", as_user=MEM)[0][0]
pc = sql("insert into public.member_prayer_comments (prayer_id, body) values (%s, 'Praying for you') returning id", (pp,), as_user=PASTOR)[0][0]
check('no reacting to a comment you cannot see', lambda: sql("insert into public.comment_reactions (item_table, item_id, kind) values ('member_prayer_comments', %s, 'praying')", (pc,), as_user=MEM_B), 'denied')
check('reactions on a private comment stay private', lambda: (sql("insert into public.comment_reactions (item_table, item_id, kind) values ('member_prayer_comments', %s, 'thanks')", (pc,), as_user=MEM), sql("select count(*) from public.comment_reactions where item_id=%s", (pc,), as_user=MEM_B))[1], lambda r: r[0][0] == 0)
check('members can remove their own reaction only', lambda: sql("delete from public.comment_reactions where item_id=%s", (c1,), as_user=MEM), 'denied')
act = sql("select what, reply_text from public.my_activity() order by what", as_user=MEM)
check('For you shows the reply and the Amen on my comment', lambda: act, lambda r: ('amen', None) in r and ('reply', 'So true, thank you') in r)
check("my own replies don't show up as activity for me", lambda: act, lambda r: not any(t == 'Agreed' for _, t in r))
check('visitors cannot read anyone\'s activity', lambda: sql("select * from public.my_activity()", anon=True), 'denied')
check('activity for another person is server only', lambda: sql("select * from public.activity_for(%s, now() - interval '1 day')", (MEM,), as_user=MEM_B), 'denied')
sql("delete from public.lesson_comments where id=%s", (c1,), as_user=MEM)
check('deleting a comment removes its replies and reactions', lambda: sql("select (select count(*) from public.lesson_comments where id in (%s, %s)), (select count(*) from public.comment_reactions where item_id=%s)", (r1, r2, c1)), lambda r: r == [(0, 0)])
check('reply and reaction emails default to on', lambda: sql("select post_replies from public.email_prefs where profile_id=%s", (MEM,), as_user=MEM), lambda r: r == [(True,)])


# Visitors (0016)
check('a visitor can say they are coming', lambda: sql("insert into public.visitors (full_name, email, visit_date, adults, kids) values ('Pat Visitor', 'pat@x.org', current_date + 3, 2, '1, age 6')", anon=True), 'ok')
check('a visitor needs an email or phone', lambda: sql("insert into public.visitors (full_name) values ('No Contact')", anon=True), 'denied')
check('a visitor cannot fill in leader fields', lambda: sql("insert into public.visitors (full_name, email, leader_notes) values ('Sneaky', 's@x.org', 'vip')", anon=True), 'denied')
check('a visitor cannot pick a date far away', lambda: sql("insert into public.visitors (full_name, email, visit_date) values ('Far', 'f@x.org', current_date + 400)", anon=True), 'denied')
check('visitors cannot read the list', lambda: sql("select count(*) from public.visitors", anon=True), lambda r: r[0][0] == 0)
check('members cannot read the list', lambda: sql("select count(*) from public.visitors", as_user=MEM), lambda r: r[0][0] == 0)
check('leaders see visitors', lambda: sql("select count(*) from public.visitors", as_user=WORSHIP), lambda r: r[0][0] >= 1)
check('leaders can mark follow-up', lambda: sql("update public.visitors set welcomed_at=now(), status='came', leader_notes='Sat with the Smiths' where full_name='Pat Visitor'", as_user=WORSHIP), lambda r: r == 1)
check('members cannot change a visitor', lambda: sql("update public.visitors set status='closed'", as_user=MEM), 'denied')
check('leaders can add a walk-in', lambda: sql("insert into public.visitors (full_name, phone, source, status) values ('Walk In', '555-1212', 'leader', 'came')", as_user=WORSHIP), 'ok')
check('only pastors can delete a visitor', lambda: sql("delete from public.visitors where full_name='Walk In'", as_user=WORSHIP), 'denied')
check('pastor visitor emails default to on', lambda: sql("select new_visitors from public.email_prefs where profile_id=%s", (MEM,), as_user=MEM), lambda r: r == [(True,)])

# Praise reports (0016)
my_prayer = sql("insert into public.member_prayers (title) values ('Surgery Tuesday') returning id", as_user=MEM)[0][0]
sql("update public.member_prayers set answered=true where id=%s", (my_prayer,), as_user=MEM)
pr1 = sql("insert into public.praise_reports (title, body, prayer_id, ok_to_share) values ('Surgery went well', 'Thank you for praying', %s, true) returning id", (my_prayer,), as_user=MEM)[0][0]
check('a member can share a praise report from their answered prayer', lambda: sql("select count(*) from public.praise_reports where id=%s", (pr1,), as_user=MEM_B), lambda r: r[0][0] == 1)
check("nobody can attach someone else's prayer", lambda: sql("insert into public.praise_reports (title, prayer_id) values ('x', %s)", (my_prayer,), as_user=MEM_B), 'denied')
check('applicants cannot see praise reports', lambda: sql("select count(*) from public.praise_reports", as_user=APPL), lambda r: r[0][0] == 0)
check('visitors cannot see praise reports', lambda: sql("select count(*) from public.praise_reports", anon=True), lambda r: r[0][0] == 0)
check('only a pastor can mark one shared on Sunday', lambda: sql("update public.praise_reports set shared_on=current_date where id=%s", (pr1,), as_user=MEM), 'denied')
check('a pastor can mark it shared', lambda: sql("update public.praise_reports set shared_on=current_date where id=%s", (pr1,), as_user=PASTOR), lambda r: r == 1)
pc1 = sql("insert into public.praise_comments (report_id, body) values (%s, 'Praise God!') returning id", (pr1,), as_user=MEM_B)[0][0]
check('members can celebrate with a comment', lambda: sql("select count(*) from public.praise_comments", as_user=MEM), lambda r: r[0][0] == 1)
check('and react to the praise report', lambda: sql("insert into public.comment_reactions (item_table, item_id, kind) values ('praise_reports', %s, 'love')", (pr1,), as_user=MEM_B), 'ok')
check('praise shows up in For you', lambda: sql("select what from public.my_activity() where item_table='praise_reports'", as_user=MEM), lambda r: sorted(x[0] for x in r) == ['love', 'reply'])
check('a praise report can be reported to a pastor', lambda: sql("insert into public.content_reports (item_table, item_id, reason) values ('praise_reports', %s, 'test')", (pr1,), as_user=MEM_B), 'ok')
check('only pastors can hide a praise report', lambda: sql("update public.praise_reports set hidden=true where id=%s", (pr1,), as_user=MEM_B), 'denied')
sql("update public.praise_reports set hidden=true where id=%s", (pr1,), as_user=PASTOR)
check('hidden praise reports disappear for members', lambda: sql("select count(*) from public.praise_reports where id=%s", (pr1,), as_user=MEM_B), lambda r: r[0][0] == 0)


# Approvals, Seven Days of Hope, web prayers, decisions, Walk With Me (0017)
check('visitors can see which content is approved', lambda: sql("select count(*) from public.content_approved()", anon=True), lambda r: r[0][0] == 4)
check('nothing is approved to start', lambda: sql("select bool_or(approved) from public.content_approved()", anon=True), lambda r: r[0][0] is False)
check('Seven Days of Hope is closed until a pastor approves', lambda: sql("select public.start_hope('Sam', 'sam@x.org')", anon=True), 'denied')
check('a leader cannot approve content', lambda: sql("update public.content_approvals set approved=true where key='hope'", as_user=WORSHIP), 'denied')
check('a pastor can approve content', lambda: sql("update public.content_approvals set approved=true, approved_by=%s, approved_at=now() where key in ('hope','next_steps')", (PASTOR,), as_user=PASTOR), lambda r: r == 2)
check('once approved, anyone can start Seven Days of Hope', lambda: sql("select public.start_hope('Sam', 'Sam@X.org')", anon=True), 'ok')
check('a bad email is refused', lambda: sql("select public.start_hope('Sam', 'not-an-email')", anon=True), 'denied')
sql("select public.start_hope('Sammy', 'sam@x.org')", anon=True)
check('signing up twice does not restart the emails', lambda: sql("select count(*), max(first_name) from public.hope_signups where email='sam@x.org'"), lambda r: r == [(1, 'Sam')])
check('visitors cannot read the sign-up list', lambda: sql("select count(*) from public.hope_signups", anon=True), lambda r: r[0][0] == 0)
check('members cannot read the sign-up list', lambda: sql("select count(*) from public.hope_signups", as_user=MEM), lambda r: r[0][0] == 0)
check('leaders can see who is on the journey (to pray for them)', lambda: sql("select count(*) from public.hope_signups", as_user=WORSHIP), lambda r: r[0][0] == 1)
check('visitors cannot sign someone up directly', lambda: sql("insert into public.hope_signups (email) values ('x@x.org')", anon=True), 'denied')

check('anyone can send a prayer request', lambda: sql("insert into public.web_prayers (full_name, email, request) values ('Jo', 'jo@x.org', 'My dad is sick')", anon=True), 'ok')
sql("insert into public.web_prayers (full_name, request, pastors_only) values ('Private Pat', 'Something hard', true)", anon=True)
check('a request cannot arrive already marked prayed', lambda: sql("insert into public.web_prayers (full_name, request, prayed_at) values ('x', 'yy', now())", anon=True), 'denied')
check('visitors cannot read prayer requests', lambda: sql("select count(*) from public.web_prayers", anon=True), lambda r: r[0][0] == 0)
check('members cannot read website prayer requests', lambda: sql("select count(*) from public.web_prayers", as_user=MEM), lambda r: r[0][0] == 0)
check('leaders see requests but not ones for pastors only', lambda: sql("select full_name from public.web_prayers", as_user=WORSHIP), lambda r: [x[0] for x in r] == ['Jo'])
check('pastors see the private ones too', lambda: sql("select count(*) from public.web_prayers", as_user=PASTOR), lambda r: r[0][0] == 2)
check('leaders can mark a request prayed for', lambda: sql("update public.web_prayers set prayed_at=now(), prayed_by=%s where full_name='Jo'", (WORSHIP,), as_user=WORSHIP), lambda r: r == 1)

check('someone can share that they said yes to Jesus', lambda: sql("insert into public.decisions (full_name, phone, note) values ('Chris', '555', 'I prayed tonight')", anon=True), 'ok')
check('a decision cannot arrive with leader notes', lambda: sql("insert into public.decisions (full_name, leader_notes) values ('x', 'y')", anon=True), 'denied')
check('decisions are private to leaders', lambda: (sql("select count(*) from public.decisions", anon=True)[0][0], sql("select count(*) from public.decisions", as_user=MEM)[0][0], sql("select count(*) from public.decisions", as_user=WORSHIP)[0][0]), lambda r: r == (0, 0, 1))
sql("update public.content_approvals set approved=false where key='next_steps'", as_user=PASTOR)
check('the decision form closes if a pastor un-approves Next Steps', lambda: sql("insert into public.decisions (full_name) values ('y')", anon=True), 'denied')

check('a member can volunteer to mentor', lambda: sql("insert into public.mentor_volunteers (note) values ('Happy to meet on Tuesdays')", as_user=MEM_B), 'ok')
check("members can't see who volunteered", lambda: sql("select count(*) from public.mentor_volunteers", as_user=MEM), lambda r: r[0][0] == 0)
check('leaders see volunteers', lambda: sql("select count(*) from public.mentor_volunteers", as_user=WORSHIP), lambda r: r[0][0] == 1)
check('a member can ask for a mentor', lambda: sql("insert into public.mentor_requests (note) values ('New believer')", as_user=MEM), 'ok')
check('only one open request at a time', lambda: sql("insert into public.mentor_requests (note) values ('again')", as_user=MEM), 'denied')
check('a member cannot pair themselves', lambda: sql("update public.mentor_requests set status='paired', mentor_id=%s where member_id=%s", (MEM_B, MEM), as_user=MEM), 'denied')
check('a leader can pair them', lambda: sql("update public.mentor_requests set status='paired', mentor_id=%s, paired_by=%s, paired_at=now() where member_id=%s", (MEM_B, WORSHIP, MEM), as_user=WORSHIP), lambda r: r == 1)
check('the mentor can see who they are walking with', lambda: sql("select count(*) from public.mentor_requests where mentor_id=%s", (MEM_B,), as_user=MEM_B), lambda r: r[0][0] == 1)
sql("delete from public.disciple_assignments where member_id=%s", (MEM,))
sql("insert into public.disciple_assignments (member_id, mentor_id) values (%s, %s)", (MEM, MEM_B), as_user=WORSHIP)
sql("update public.disciple_assignments set active=true where member_id=%s", (MEM,), as_user=WORSHIP)
sql("insert into public.disciple_work (course, session, answers) values ('rooted', 3, '{\"q\": \"walking with Bob\"}') on conflict (member_id, course, session) do update set answers = excluded.answers", as_user=MEM)
check('a member who mentors can read their Rooted answers', lambda: sql("select count(*) from public.disciple_work where member_id=%s and session=3", (MEM,), as_user=MEM_B), lambda r: r[0][0] == 1)
check('and sees the assignment', lambda: sql("select count(*) from public.disciple_assignments where member_id=%s", (MEM,), as_user=MEM_B), lambda r: r[0][0] == 1)
check('someone who is not their mentor still cannot', lambda: sql("select count(*) from public.disciple_work where member_id=%s", (MEM,), as_user=MEM2), lambda r: r[0][0] == 0)
check('new email choices default to on', lambda: sql("select web_prayers, new_decisions from public.email_prefs where profile_id=%s", (MEM,), as_user=MEM), lambda r: r == [(True, True)])

# ---------------- welcomes and praying by name ----------------
NEWBIE = make_user('newbie@x.org', 'member')
TESTY = make_user('live-test-x@example.com', 'member')
check('new members show up to be welcomed', lambda: sql("select full_name from public.new_members()", as_user=MEM), lambda r: 'newbie' in [x[0] for x in r])
check('you never see yourself as new', lambda: sql("select count(*) from public.new_members() where id=%s", (NEWBIE,), as_user=NEWBIE), lambda r: r[0][0] == 0)
check('test accounts never show as new members', lambda: sql("select count(*) from public.new_members() where id=%s", (TESTY,), as_user=MEM), lambda r: r[0][0] == 0)
check('visitors cannot list new members', lambda: sql("select count(*) from public.new_members()", anon=True), 'denied')
check('applicants cannot list new members', lambda: sql("select count(*) from public.new_members()", as_user=APPL), lambda r: r[0][0] == 0)
check('a member can welcome someone new', lambda: sql("insert into public.member_welcomes (to_id, message) values (%s, 'So glad you are here!')", (NEWBIE,), as_user=MEM), 'ok')
check('and it shows they welcomed them', lambda: sql("select welcomed, welcome_count from public.new_members() where id=%s", (NEWBIE,), as_user=MEM), lambda r: r == [(True, 1)])
check('you cannot welcome yourself', lambda: sql("insert into public.member_welcomes (to_id) values (%s)", (MEM,), as_user=MEM), 'denied')
check('you cannot send a welcome as someone else', lambda: sql("insert into public.member_welcomes (from_id, to_id) values (%s, %s)", (MEM_B, NEWBIE), as_user=MEM), 'denied')
check('applicants cannot send welcomes', lambda: sql("insert into public.member_welcomes (to_id) values (%s)", (NEWBIE,), as_user=APPL), 'denied')
check('the new member sees their welcome', lambda: sql("select count(*) from public.member_welcomes where to_id=%s", (NEWBIE,), as_user=NEWBIE), lambda r: r[0][0] == 1)
check("others can't read someone else's welcome", lambda: sql("select count(*) from public.member_welcomes", as_user=MEM_B), lambda r: r[0][0] == 0)
check('the welcome shows in their For you', lambda: sql("select what, reply_text from public.activity_for(%s, now() - interval '1 day')", (NEWBIE,)), lambda r: ('welcome', 'So glad you are here!') in r)

check('nobody is on the prayer list until they say yes', lambda: sql("select count(*) from public.prayer_pick()", as_user=MEM), lambda r: r[0][0] == 0)
check("you can't pray-by-name someone who didn't opt in", lambda: sql("insert into public.member_prayed_name (for_id) values (%s)", (NEWBIE,), as_user=MEM), 'denied')
check('a member can add themselves to the list', lambda: sql("update public.profiles set pray_listed=true where id=%s", (NEWBIE,), as_user=NEWBIE), lambda r: r == 1)
sql("update public.profiles set pray_listed=true where id=%s", (TESTY,))
check("a member can't put someone else on the list", lambda: sql("update public.profiles set pray_listed=true where id=%s", (MEM_B,), as_user=MEM), 'denied')
check("today's person is someone on the list (not a test account)", lambda: sql("select full_name, prayed, listed_count from public.prayer_pick()", as_user=MEM), lambda r: r == [('newbie', False, 1)])
check('you are never given yourself', lambda: sql("select count(*) from public.prayer_pick()", as_user=NEWBIE), lambda r: r[0][0] == 0)
check('the same person all day', lambda: sql("select id from public.prayer_pick()", as_user=MEM) == sql("select id from public.prayer_pick()", as_user=MEM), lambda r: r is True)
check('a member can say they prayed', lambda: sql("insert into public.member_prayed_name (for_id) values (%s)", (NEWBIE,), as_user=MEM), 'ok')
check('only once a day', lambda: sql("insert into public.member_prayed_name (for_id) values (%s)", (NEWBIE,), as_user=MEM), 'denied')
check('it shows as prayed', lambda: sql("select prayed from public.prayer_pick()", as_user=MEM), lambda r: r == [(True,)])
check('the person sees who prayed for them', lambda: sql("select what, actor from public.activity_for(%s, now() - interval '1 day') where what='prayed_name'", (NEWBIE,)), lambda r: r == [('prayed_name', MEM)])
check("others can't see who prayed for whom", lambda: sql("select count(*) from public.member_prayed_name", as_user=MEM_B), lambda r: r[0][0] == 0)
check('you can take back a tap made by mistake', lambda: sql("delete from public.member_prayed_name where for_id=%s", (NEWBIE,), as_user=MEM), lambda r: r == 1)
check('leaving the list takes you out of the rotation', lambda: (sql("update public.profiles set pray_listed=false where id=%s", (NEWBIE,), as_user=NEWBIE), sql("select count(*) from public.prayer_pick()", as_user=MEM))[1], lambda r: r[0][0] == 0)

# ---------------- shared reading, prayer question, quiet members ----------------
WK = sql("select id from public.reading_weeks order by week_of limit 1")
if not WK:
    sql("insert into public.reading_weeks (week_of, passage, days) values (current_date, 'John 1', '[{\"day\": \"Monday\", \"passage\": \"John 1\"}]')", as_user=PASTOR)
    WK = sql("select id from public.reading_weeks order by week_of limit 1")
WKID = WK[0][0]
sql("insert into public.reading_day_done (week_id, day) values (%s, 'Monday')", (WKID,), as_user=MEM)
sql("insert into public.reading_day_done (week_id, day) values (%s, 'Monday')", (WKID,), as_user=MEM_B)
check('daily check marks stay private until you choose to share', lambda: sql("select user_id from public.reading_day_readers(%s)", (WKID,), as_user=MEM_B), lambda r: MEM not in [x[0] for x in r])
check('a member can choose to share their check marks', lambda: sql("update public.profiles set share_reading=true where id=%s", (MEM,), as_user=MEM), lambda r: r == 1)
check('then others see they read that day', lambda: sql("select day, user_id from public.reading_day_readers(%s)", (WKID,), as_user=MEM_B), lambda r: ('Monday', MEM) in r)
check('people who did not share still stay hidden', lambda: sql("select user_id from public.reading_day_readers(%s)", (WKID,), as_user=MEM), lambda r: MEM_B not in [x[0] for x in r])
check('visitors cannot see who read', lambda: sql("select count(*) from public.reading_day_readers(%s)", (WKID,), anon=True), 'denied')
check('applicants cannot see who read', lambda: sql("select count(*) from public.reading_day_readers(%s)", (WKID,), as_user=APPL), lambda r: r[0][0] == 0)
check("a member can't share someone else's check marks", lambda: sql("update public.profiles set share_reading=true where id=%s", (MEM_B,), as_user=MEM), 'denied')
check('a member can answer the prayer list question', lambda: sql("update public.profiles set pray_asked_at=now() where id=%s", (MEM_B,), as_user=MEM_B), lambda r: r == 1)

sql("update public.profiles set last_seen_at = now() - interval '30 days', created_at = now() - interval '60 days' where id=%s", (MEM2,))
sql("update public.profiles set last_seen_at = now() where id=%s", (MEM,))
check('leaders see members who have been quiet two weeks', lambda: sql("select id from public.quiet_members()", as_user=WORSHIP), lambda r: MEM2 in [x[0] for x in r])
check('someone active this week is not on the list', lambda: sql("select id from public.quiet_members()", as_user=WORSHIP), lambda r: MEM not in [x[0] for x in r])
check('members cannot see the quiet list', lambda: sql("select count(*) from public.quiet_members()", as_user=MEM), lambda r: r[0][0] == 0)
check('visitors cannot see the quiet list', lambda: sql("select count(*) from public.quiet_members()", anon=True), 'denied')
check('the Saturday highlights email is on by default', lambda: sql("select weekly_highlights from public.email_prefs where profile_id=%s", (MEM,), as_user=MEM), lambda r: r == [(True,)])

# ---------------- personal check-in notes ----------------
check('someone who just joined is not counted as quiet', lambda: sql("select id from public.quiet_members()", as_user=WORSHIP), lambda r: NEWBIE not in [x[0] for x in r])
check('members cannot pull the full quiet list', lambda: sql("select count(*) from public.quiet_people(14)", as_user=MEM), 'denied')
check('leaders cannot pull it directly either', lambda: sql("select count(*) from public.quiet_people(14)", as_user=WORSHIP), 'denied')
check('the Check on list shows when a note went out', lambda: (sql("update public.profiles set checkin_sent_at = now() where id=%s", (MEM2,)), sql("select checkin_sent_at is not null from public.quiet_members() where id=%s", (MEM2,), as_user=WORSHIP))[1], lambda r: r == [(True,)])
check('check-in notes are on by default', lambda: sql("select checkin_notes from public.email_prefs where profile_id=%s", (MEM,), as_user=MEM), lambda r: r == [(True,)])

# ---------------- Bible growth: study journal, verse of the week, sermon questions, Bible check, reading-linked question ----------------
j = sql("insert into public.study_journal (passage, observe) values ('John 3:1-21', 'Nicodemus came at night') returning id", as_user=MEM)[0][0]
check('a member can keep a study journal entry', lambda: sql("select count(*) from public.study_journal where id=%s", (j,), as_user=MEM), lambda r: r[0][0] == 1)
check("nobody else can read someone's study journal", lambda: sql("select count(*) from public.study_journal", as_user=MEM_B), lambda r: r[0][0] == 0)
check("not even pastors can read someone's study journal", lambda: sql("select count(*) from public.study_journal", as_user=PASTOR), lambda r: r[0][0] == 0)
check("you can't edit someone else's journal", lambda: sql("update public.study_journal set observe='x' where id=%s", (j,), as_user=MEM_B), lambda r: r == 0)
check("you can't write a journal entry as someone else", lambda: sql("insert into public.study_journal (user_id, passage) values (%s, 'Romans 8')", (MEM,), as_user=MEM_B), 'denied')
check('applicants cannot keep a study journal', lambda: sql("insert into public.study_journal (passage) values ('Romans 8')", as_user=APPL), 'denied')
check('a passage is required', lambda: sql("insert into public.study_journal (passage) values ('  ')", as_user=MEM), 'denied')
check('you can delete your own entry', lambda: sql("delete from public.study_journal where id=%s", (j,), as_user=MEM), lambda r: r == 1)

MON = "date_trunc('week', (now() at time zone 'America/New_York')::date)::date"
check('members cannot add the verse of the week', lambda: sql(f"insert into public.memory_verses (week_of, reference, verse_text) values ({MON}, 'Psalm 119:11', 'Your word I have treasured in my heart')", as_user=MEM), 'denied')
check('the verse of the week must start on a Monday', lambda: sql(f"insert into public.memory_verses (week_of, reference, verse_text) values ({MON} + 1, 'Psalm 119:11', 'Your word I have treasured in my heart')", as_user=WORSHIP), 'denied')
check('leaders can add the verse of the week', lambda: sql(f"insert into public.memory_verses (week_of, reference, verse_text) values ({MON}, 'Psalm 119:11', 'Your word I have treasured in my heart')", as_user=WORSHIP), 'ok')
check('members can read the verse of the week', lambda: sql("select reference from public.memory_verses", as_user=MEM), lambda r: r == [('Psalm 119:11',)])
check('visitors cannot read it', lambda: sql("select count(*) from public.memory_verses", anon=True), lambda r: r == 'denied' or r[0][0] == 0)
check('applicants cannot read it', lambda: sql("select count(*) from public.memory_verses", as_user=APPL), lambda r: r[0][0] == 0)
check("a member can mark that they've learned it", lambda: sql(f"insert into public.memory_progress (week_of) values ({MON})", as_user=MEM), 'ok')
check("others can't see who learned it", lambda: sql("select count(*) from public.memory_progress", as_user=MEM_B), lambda r: r[0][0] == 0)
check("you can't mark it for someone else", lambda: sql(f"insert into public.memory_progress (user_id, week_of) values (%s, {MON})", (MEM,), as_user=MEM_B), 'denied')
check('the verse of the week email is on by default', lambda: sql("select memory_verse from public.email_prefs where profile_id=%s", (MEM,), as_user=MEM), lambda r: r == [(True,)])

check('no Sunday questions until a leader adds them', lambda: sql("select count(*) from public.sermon_followup()", as_user=MEM), lambda r: r[0][0] == 0)
sql("update public.services set discussion=E'What does living hope mean to you?\nWhere do you need it this week?' where sermon_title='Last week'", as_user=WORSHIP)
check("members see last Sunday's discussion questions", lambda: sql("select sermon_title, discussion from public.sermon_followup()", as_user=MEM), lambda r: r and r[0][0] == 'Last week' and 'living hope' in r[0][1])
check('but still not the rest of the run sheet', lambda: sql("select count(*) from public.services", as_user=MEM), lambda r: r[0][0] == 0)
check('future services are not shown as follow-up', lambda: (sql("update public.services set discussion='Q' where sermon_title='Living hope'", as_user=WORSHIP), sql("select sermon_title from public.sermon_followup()", as_user=MEM))[1], lambda r: r == [('Last week',)])
check('visitors cannot see the questions', lambda: sql("select count(*) from public.sermon_followup()", anon=True), 'denied')
check('applicants cannot see the questions', lambda: sql("select count(*) from public.sermon_followup()", as_user=APPL), lambda r: r[0][0] == 0)

check('a member can save a Bible check', lambda: sql("insert into public.bible_checks (score, total, answers) values (14, 20, '{\"q1\": 0}')", as_user=MEM), 'ok')
check("nobody else can see someone's Bible check", lambda: sql("select count(*) from public.bible_checks", as_user=PASTOR), lambda r: r[0][0] == 0)
check('a score above the total is refused', lambda: sql("insert into public.bible_checks (score, total) values (21, 20)", as_user=MEM), 'denied')
check('applicants cannot save a Bible check', lambda: sql("insert into public.bible_checks (score, total) values (1, 20)", as_user=APPL), 'denied')
check("results can't be changed afterward", lambda: sql("update public.bible_checks set score=20", as_user=MEM), lambda r: r == 0)

check('reading references are read correctly', lambda: sql("select (public.ref_parts('Genesis 12-13')).*, (public.ref_parts('Luke 1:39-80')).*, (public.ref_parts('Psalms 23:1')).*, (public.ref_parts('1 Samuel 17:4')).*"), lambda r: r == [('genesis', 12, 13, 'luke', 1, 1, 'psalm', 23, 23, '1 samuel', 17, 17)])
sql("""insert into public.reading_weeks (week_of, passage, days) values ('2030-01-07', 'Genesis 7', '[{"day":"Monday","passage":"Genesis 7"},{"day":"Tuesday","passage":"Genesis 7"},{"day":"Wednesday","passage":"Obadiah 1"},{"day":"Thursday","passage":"Genesis 8"},{"day":"Friday","passage":"Genesis 9"}]')""", as_user=WORSHIP)
sql("""insert into public.reading_weeks (week_of, passage, days) values ('2030-01-14', 'Obadiah 1', '[{"day":"Monday","passage":"Obadiah 1"}]')""", as_user=WORSHIP)
REF = lambda d: sql("select q.reference from public.trivia_questions q where q.id = public.trivia_question_for(%s)", (d,))[0][0]
mon = REF('2030-01-07')
check("the daily question comes from today's chapter when there is one", lambda: mon, lambda r: r.startswith('Genesis 7:'))
check('it stays the same all day', lambda: REF('2030-01-07'), lambda r: r == mon)
tue = REF('2030-01-08')
check("the next day doesn't repeat it", lambda: tue, lambda r: r != mon and r.startswith('Genesis'))
check("with no question for that chapter, it uses a book from this week's reading", lambda: REF('2030-01-09'), lambda r: r.startswith('Genesis'))
check('on Saturday it still follows the week', lambda: REF('2030-01-12'), lambda r: r.startswith('Genesis'))
check('with nothing from the reading, it still gives a question', lambda: REF('2030-01-14'), lambda r: bool(r))
check('members cannot pick the question themselves', lambda: sql("select public.trivia_question_for('2030-02-01')", as_user=MEM), 'denied')
check("members still get today's question", lambda: TQ(MEM), lambda r: r and r.get('question'))

# ---------------- couples devotional (0034) ----------------
OFF = make_user('inactive-couple@x.org', 'member', active=False)
check('a member can start the couples devotional', lambda: sql("insert into public.couples_devo (started_on) values ('2030-03-04')", as_user=MEM), 'ok')
check('a member can mark days done', lambda: sql("update public.couples_devo set done = '{1,2,3}' where user_id = %s", (MEM,), as_user=MEM), lambda r: r == 1)
check('a member reads their own place', lambda: sql("select started_on::text, done from public.couples_devo", as_user=MEM), lambda r: r == [('2030-03-04', [1, 2, 3])])
check("another member can't see it", lambda: sql("select count(*) from public.couples_devo", as_user=MEM_B), lambda r: r[0][0] == 0)
check("another member can't change it", lambda: sql("update public.couples_devo set done = '{}' where user_id = %s", (MEM,), as_user=MEM_B), 'denied')
check("another member can't delete it", lambda: sql("delete from public.couples_devo where user_id = %s", (MEM,), as_user=MEM_B), 'denied')
check("you can't start it for someone else", lambda: sql("insert into public.couples_devo (user_id, started_on) values (%s, '2030-03-04')", (MEM,), as_user=MEM_B), 'denied')
check("you can't move your row to someone else", lambda: sql("update public.couples_devo set user_id = %s", (MEM_B,), as_user=MEM), 'denied')
check('a signed-out visitor sees nothing', lambda: sql("select count(*) from public.couples_devo", anon=True), 'denied')
check("an inactive account can't start it", lambda: sql("insert into public.couples_devo (started_on) values ('2030-03-04')", as_user=OFF), 'denied')
check('more than 364 days is refused', lambda: sql("update public.couples_devo set done = (select array_agg(g)::smallint[] from generate_series(1, 365) g)", as_user=MEM), 'denied')
check('a member can start over', lambda: sql("delete from public.couples_devo where user_id = %s", (MEM,), as_user=MEM), lambda r: r == 1)

# ---------------- men's and ladies' devotionals (0035) ----------------
check("a member can start the men's devotional", lambda: sql("insert into public.personal_devo (kind, started_on) values ('men', '2030-03-04')", as_user=MEM), 'ok')
check("the same member can also start the ladies' devotional", lambda: sql("insert into public.personal_devo (kind, started_on) values ('ladies', '2030-05-06')", as_user=MEM), 'ok')
check('only men or ladies are allowed', lambda: sql("insert into public.personal_devo (kind, started_on) values ('kids', '2030-03-04')", as_user=MEM), 'denied')
check("you can't start the same one twice", lambda: sql("insert into public.personal_devo (kind, started_on) values ('men', '2030-03-04')", as_user=MEM), 'denied')
check('a member can mark days done', lambda: sql("update public.personal_devo set done = '{1,2}' where user_id = %s and kind = 'men'", (MEM,), as_user=MEM), lambda r: r == 1)
check('a member reads only their own places', lambda: sql("select kind, started_on::text, done from public.personal_devo order by kind", as_user=MEM), lambda r: r == [('ladies', '2030-05-06', []), ('men', '2030-03-04', [1, 2])])
check("another member can't see them", lambda: sql("select count(*) from public.personal_devo", as_user=MEM_B), lambda r: r[0][0] == 0)
check("another member can't change them", lambda: sql("update public.personal_devo set done = '{}' where user_id = %s", (MEM,), as_user=MEM_B), 'denied')
check("another member can't delete them", lambda: sql("delete from public.personal_devo where user_id = %s", (MEM,), as_user=MEM_B), 'denied')
check("you can't start one for someone else", lambda: sql("insert into public.personal_devo (user_id, kind, started_on) values (%s, 'ladies', '2030-03-04')", (MEM_B,), as_user=MEM), 'denied')
check("you can't move your row to someone else", lambda: sql("update public.personal_devo set user_id = %s where kind = 'men'", (MEM_B,), as_user=MEM), 'denied')
check('a signed-out visitor sees nothing', lambda: sql("select count(*) from public.personal_devo", anon=True), 'denied')
check("an inactive account can't start one", lambda: sql("insert into public.personal_devo (kind, started_on) values ('men', '2030-03-04')", as_user=OFF), 'denied')
check('more than 364 days is refused', lambda: sql("update public.personal_devo set done = (select array_agg(g)::smallint[] from generate_series(1, 365) g) where kind = 'men'", as_user=MEM), 'denied')
check('starting over one leaves the other alone', lambda: sql("delete from public.personal_devo where user_id = %s and kind = 'men'", (MEM,), as_user=MEM), lambda r: r == 1)
check('the other one is still there', lambda: sql("select kind from public.personal_devo", as_user=MEM), lambda r: r == [('ladies',)])

# ---------------- phone reminders ----------------
sql("insert into public.portal_push (user_id, endpoint, p256dh, auth) values (%s, 'https://push.example.com/a', repeat('k', 40), repeat('a', 16)), (%s, 'https://push.example.com/b', repeat('k', 40), repeat('a', 16))", (MEM, MEM2))
check('a member sees only their own devices', lambda: sql("select endpoint from public.portal_push", as_user=MEM), lambda r: r == [('https://push.example.com/a',)])
check('members cannot add devices directly', lambda: sql("insert into public.portal_push (user_id, endpoint, p256dh, auth) values (%s, 'https://push.example.com/c', repeat('k', 40), repeat('a', 16))", (MEM,), as_user=MEM), 'denied')
check("a member can't change a device", lambda: sql("update public.portal_push set user_id = %s", (MEM,), as_user=MEM2), 'denied')
check("a member can't remove someone else's device", lambda: sql("delete from public.portal_push where endpoint = 'https://push.example.com/b'", as_user=MEM), 'denied')
check('a member can remove their own device', lambda: sql("delete from public.portal_push where endpoint = 'https://push.example.com/a'", as_user=MEM), lambda n: n == 1)
check('signed-out visitors see no devices', lambda: sql("select count(*) from public.portal_push", anon=True), 'denied')
check('device addresses must be https', lambda: sql("insert into public.portal_push (user_id, endpoint, p256dh, auth) values (%s, 'http://x', repeat('k', 40), repeat('a', 16))", (MEM,)), 'denied')
check('a member picks their reminder hour', lambda: sql("update public.profiles set remind_hour = 7 where id = %s", (MEM,), as_user=MEM), lambda n: n == 1)
check('reminder hour stays between 5 AM and 9 PM', lambda: sql("update public.profiles set remind_hour = 3 where id = %s", (MEM,), as_user=MEM), 'denied')
check("a member can't set someone else's reminder", lambda: sql("update public.profiles set remind_hour = 7 where id = %s", (MEM2,), as_user=MEM), 'denied')
check('reply notices are on by default', lambda: sql("select notify_replies from public.profiles where id = %s", (MEM,), as_user=MEM), lambda r: r == [(True,)])
check('a member can turn reply notices off', lambda: sql("update public.profiles set notify_replies = false where id = %s", (MEM,), as_user=MEM), lambda n: n == 1)
check('members cannot read the reminder log', lambda: sql("select count(*) from public.portal_push_log", as_user=MEM), 'denied')
check('members cannot write the reminder log', lambda: sql("insert into public.portal_push_log (user_id, kind, day) values (%s, 'reading', current_date)", (MEM,), as_user=MEM), 'denied')
sql("update public.profiles set remind_hour = null, notify_replies = true where id = %s", (MEM,))

# ---------------- direct messages (0045) ----------------
DM = lambda frm, to, body='Hi there': sql("insert into public.direct_messages (recipient, body) values (%s, %s) returning id", (to, body), as_user=frm)
check('a member cannot start a conversation', lambda: DM(MEM, WORSHIP), 'denied')
check('a leader can message a member', lambda: DM(WORSHIP, MEM, 'Checking in on you'), lambda r: len(r) == 1)
check('the member can reply to that leader', lambda: DM(MEM, WORSHIP, 'Thank you!'), lambda r: len(r) == 1)
check('but not to a different leader', lambda: DM(MEM, KIDS), 'denied')
check('a member cannot message another member', lambda: DM(MEM, MEM2), 'denied')
check('an applicant cannot send messages', lambda: DM(APPL, WORSHIP), 'denied')
check('an inactive leader cannot send messages', lambda: DM(GONE, MEM), 'denied')
check('nobody can message an inactive account', lambda: DM(WORSHIP, OFF), 'denied')
check('nobody can message an applicant', lambda: DM(WORSHIP, APPL), 'denied')
check('nobody can message themselves', lambda: DM(WORSHIP, WORSHIP), 'denied')
check('blank messages are refused', lambda: DM(WORSHIP, MEM, '   '), 'denied')
check('a sender cannot be faked', lambda: sql("insert into public.direct_messages (sender, recipient, body) values (%s, %s, 'x') returning sender", (PASTOR, MEM), as_user=WORSHIP),
      lambda r: r == [(WORSHIP,)])
check('signed-out visitors cannot send', lambda: sql("insert into public.direct_messages (sender, recipient, body) values (%s, %s, 'x')", (WORSHIP, MEM), anon=True), 'denied')
check('signed-out visitors see no messages', lambda: sql("select count(*) from public.direct_messages", anon=True), 'denied')
check('the member sees their conversation', lambda: sql("select count(*) from public.direct_messages", as_user=MEM), lambda r: r[0][0] == 3)
check('the leader sees the same conversation', lambda: sql("select count(*) from public.direct_messages", as_user=WORSHIP), lambda r: r[0][0] == 3)
check('another member sees none of it', lambda: sql("select count(*) from public.direct_messages", as_user=MEM2), lambda r: r[0][0] == 0)
check('another leader sees none of it', lambda: sql("select count(*) from public.direct_messages", as_user=KIDS), lambda r: r[0][0] == 0)
check('a pastor sees none of it', lambda: sql("select count(*) from public.direct_messages", as_user=PASTOR), lambda r: r[0][0] == 0)
check('an admin sees none of it', lambda: sql("select count(*) from public.direct_messages", as_user=ADMIN), lambda r: r[0][0] == 0)
check('the sender cannot edit a sent message', lambda: sql("update public.direct_messages set body = 'changed' where sender = %s", (WORSHIP,), as_user=WORSHIP), 'denied')
check('the recipient cannot edit it either', lambda: sql("update public.direct_messages set body = 'changed' where recipient = %s", (MEM,), as_user=MEM), 'denied')
check('the sender cannot mark their own message read', lambda: sql("update public.direct_messages set read_at = now() where sender = %s", (WORSHIP,), as_user=WORSHIP), 'denied')
check('the recipient can mark it read', lambda: sql("update public.direct_messages set read_at = now() where recipient = %s and read_at is null", (MEM,), as_user=MEM), lambda n: n >= 1)
check('the recipient cannot unmark it', lambda: sql("update public.direct_messages set read_at = null where recipient = %s", (MEM,), as_user=MEM), 'denied')
check('people cannot set the email flag', lambda: sql("update public.direct_messages set emailed_at = now() where recipient = %s", (MEM,), as_user=MEM), 'denied')
check('nobody can delete a message', lambda: sql("delete from public.direct_messages", as_user=WORSHIP), 'denied')
check('message emails are on by default', lambda: sql("select direct_messages from public.email_prefs where profile_id = %s", (MEM,), as_user=MEM), lambda r: r in ([], [(True,)]))


# ---------------- website photos (0046) ----------------
wp = lambda who: f"{who}/test-{uuid.uuid4().hex[:8]}.jpg"
P1 = wp(WORSHIP)
check('a leader can add a website photo in their own folder', lambda: sql("insert into public.site_photos (path, caption) values (%s, 'Worship')", (P1,), as_user=WORSHIP), 'ok')
check('it starts pending in the holding bucket', lambda: sql("select status, bucket, uploaded_by from public.site_photos where path = %s", (P1,)), lambda r: r == [('pending', 'site-photos-pending', WORSHIP)])
check('a leader cannot slip in an approved photo', lambda: sql("insert into public.site_photos (path, status, bucket) values (%s, 'approved', 'site-photos')", (wp(WORSHIP),), as_user=WORSHIP) and sql("select count(*) from public.site_photos where uploaded_by = %s and status = 'approved'", (WORSHIP,)), lambda r: r[0][0] == 0)
check("a leader cannot use someone else's folder", lambda: sql("insert into public.site_photos (path) values (%s)", (wp(KIDS),), as_user=WORSHIP), 'denied')
check('a member cannot add a website photo', lambda: sql("insert into public.site_photos (path) values (%s)", (wp(MEM),), as_user=MEM), 'denied')
check('an applicant cannot add a website photo', lambda: sql("insert into public.site_photos (path) values (%s)", (wp(APPL),), as_user=APPL), 'denied')
check('anon cannot read the photo table', lambda: sql("select count(*) from public.site_photos", anon=True), 'denied')
check('a member cannot read the photo table', lambda: sql("select count(*) from public.site_photos", as_user=MEM), lambda r: r[0][0] == 0)
check('another leader can see pending photos', lambda: sql("select count(*) from public.site_photos where path = %s", (P1,), as_user=KIDS), lambda r: r[0][0] == 1)
check('a leader cannot approve', lambda: sql("update public.site_photos set status = 'approved', bucket = 'site-photos' where path = %s", (P1,), as_user=WORSHIP), 'denied')
check('a pastor cannot approve', lambda: sql("update public.site_photos set status = 'approved', bucket = 'site-photos' where path = %s", (P1,), as_user=PASTOR), 'denied')
check('pending photos are not on the public list', lambda: sql("select count(*) from public.public_site_photos() where path = %s", (P1,), anon=True), lambda r: r[0][0] == 0)
check('approved needs the public bucket', lambda: sql("update public.site_photos set status = 'approved' where path = %s", (P1,), as_user=ADMIN), 'denied')
check('an admin can approve', lambda: sql("update public.site_photos set status = 'approved', bucket = 'site-photos' where path = %s", (P1,), as_user=ADMIN), lambda n: n == 1)
check('approval records who and when', lambda: sql("select reviewed_by is not null and reviewed_at is not null, uploaded_by from public.site_photos where path = %s", (P1,)), lambda r: r == [(True, WORSHIP)])
check('approved photos are on the public list', lambda: sql("select caption from public.public_site_photos() where path = %s", (P1,), anon=True), lambda r: r == [('Worship',)])
check('the uploader cannot delete once approved', lambda: sql("delete from public.site_photos where path = %s", (P1,), as_user=WORSHIP), 'denied')
P2 = wp(KIDS)
sql("insert into public.site_photos (path) values (%s)", (P2,), as_user=KIDS)
check('another leader cannot delete my pending photo', lambda: sql("delete from public.site_photos where path = %s", (P2,), as_user=WORSHIP), 'denied')
check('the uploader can delete their own pending photo', lambda: sql("delete from public.site_photos where path = %s", (P2,), as_user=KIDS), lambda n: n == 1)
check('an admin can hide an approved photo', lambda: sql("update public.site_photos set status = 'hidden' where path = %s", (P1,), as_user=ADMIN), lambda n: n == 1)
check('hidden photos leave the public list', lambda: sql("select count(*) from public.public_site_photos() where path = %s", (P1,), anon=True), lambda r: r[0][0] == 0)
check('a leader can put a file in their own holding folder', lambda: sql("insert into storage.objects (bucket_id, name) values ('site-photos-pending', %s)", (wp(WORSHIP),), as_user=WORSHIP), 'ok')
check("a leader cannot put a file in someone else's holding folder", lambda: sql("insert into storage.objects (bucket_id, name) values ('site-photos-pending', %s)", (wp(KIDS),), as_user=WORSHIP), 'denied')
check('a member cannot put a file in the holding bucket', lambda: sql("insert into storage.objects (bucket_id, name) values ('site-photos-pending', %s)", (wp(MEM),), as_user=MEM), 'denied')
check('anon cannot see the holding bucket', lambda: sql("select count(*) from storage.objects where bucket_id = 'site-photos-pending'", anon=True), lambda r: r[0][0] == 0)
check('a member cannot see the holding bucket', lambda: sql("select count(*) from storage.objects where bucket_id = 'site-photos-pending'", as_user=MEM), lambda r: r[0][0] == 0)
check('a leader cannot write to the public photo bucket', lambda: sql("insert into storage.objects (bucket_id, name) values ('site-photos', 'x/y.jpg')", as_user=WORSHIP), 'denied')
check('an admin can write to the public photo bucket', lambda: sql("insert into storage.objects (bucket_id, name) values ('site-photos', %s)", (f"{uuid.uuid4().hex}.jpg",), as_user=ADMIN), 'ok')


# ---------------- message archive and delete (0047) ----------------
dm_count = lambda who, other: sql("select count(*) from public.direct_messages where sender = %s or recipient = %s", (other, other), as_user=who)[0][0]
before_mem = dm_count(MEM, WORSHIP)
before_lead = dm_count(WORSHIP, MEM)
check('there are messages to work with', lambda: before_mem > 0 and before_lead > 0, lambda r: r)
check('a member can archive a conversation', lambda: sql("insert into public.dm_inbox (other, archived_at) values (%s, now())", (WORSHIP,), as_user=MEM), 'ok')
check('archiving hides nothing', lambda: dm_count(MEM, WORSHIP), lambda n: n == before_mem)
check('a member can unarchive', lambda: sql("update public.dm_inbox set archived_at = null where other = %s", (WORSHIP,), as_user=MEM), lambda n: n == 1)
check("nobody can see someone else's inbox settings", lambda: sql("select count(*) from public.dm_inbox where owner = %s", (MEM,), as_user=WORSHIP), lambda r: r[0][0] == 0)
check("nobody can write someone else's inbox settings", lambda: sql("insert into public.dm_inbox (owner, other, cleared_before) values (%s, %s, now())", (MEM, ADMIN), as_user=WORSHIP) and sql("select count(*) from public.dm_inbox where owner = %s and other = %s", (MEM, ADMIN)), lambda r: r[0][0] == 0)
check('anon cannot touch inbox settings', lambda: sql("select count(*) from public.dm_inbox", anon=True), 'denied')
check('a member can delete a conversation', lambda: sql("update public.dm_inbox set cleared_before = now() where other = %s", (WORSHIP,), as_user=MEM), lambda n: n == 1)
check('the deleted messages are gone from their view', lambda: dm_count(MEM, WORSHIP), lambda n: n == 0)
check('the leader still has their copy', lambda: dm_count(WORSHIP, MEM), lambda n: n == before_lead)
check('a delete cannot be undone', lambda: sql("update public.dm_inbox set cleared_before = null where other = %s", (WORSHIP,), as_user=MEM), 'denied')
check('a delete cannot be moved back in time', lambda: sql("update public.dm_inbox set cleared_before = '2000-01-01' where other = %s", (WORSHIP,), as_user=MEM) and sql("select cleared_before > now() - interval '1 minute' from public.dm_inbox where owner = %s and other = %s", (MEM, WORSHIP)), lambda r: r == [(True,)])
sql("insert into public.direct_messages (recipient, body) values (%s, 'A new note after the delete')", (MEM,), as_user=WORSHIP)
check('a new message after a delete shows up', lambda: sql("select body from public.direct_messages where sender = %s and recipient = %s", (WORSHIP, MEM), as_user=MEM), lambda r: r == [('A new note after the delete',)])
check('the member can still reply after a delete', lambda: sql("insert into public.direct_messages (recipient, body) values (%s, 'Thanks')", (WORSHIP,), as_user=MEM), 'ok')
check('messages still cannot be deleted outright', lambda: sql("delete from public.direct_messages where recipient = %s", (MEM,), as_user=MEM), 'denied')


# ---------------- member song list (0050) ----------------
sql("insert into public.songs (title, artist, notes, created_by) values ('Test Song', 'Test Artist', 'team only note', %s)", (WORSHIP,), as_user=WORSHIP)
YT = 'https://www.youtube.com/watch?v=abcdefghijk'
check('a leader can add a YouTube link', lambda: sql("update public.songs set youtube_url = %s where title = 'Test Song'", (YT,), as_user=WORSHIP), lambda n: n == 1)
check('a link that is not YouTube is refused', lambda: sql("update public.songs set youtube_url = 'https://example.com/watch?v=abcdefghijk' where title = 'Test Song'", as_user=WORSHIP), 'denied')
check('a script link is refused', lambda: sql("update public.songs set youtube_url = 'javascript:alert(1)' where title = 'Test Song'", as_user=WORSHIP), 'denied')
check('a member can see the song list', lambda: sql("select title, artist, youtube_url from public.member_songs() where title = 'Test Song'", as_user=MEM), lambda r: r == [('Test Song', 'Test Artist', YT)])
check('the member list leaves out notes, keys and charts', lambda: sql("select * from public.member_songs() limit 1", as_user=MEM) and [d.name for d in conn.execute("select * from public.member_songs() limit 0").description], lambda c: c == ['id', 'title', 'artist', 'youtube_url'])
check('members still cannot read the songs table', lambda: sql("select count(*) from public.songs", as_user=MEM), lambda r: r[0][0] == 0)
check('members cannot change songs', lambda: sql("update public.songs set youtube_url = '' where title = 'Test Song'", as_user=MEM), 'denied')
check('an applicant gets no songs', lambda: sql("select count(*) from public.member_songs()", as_user=APPL), lambda r: r[0][0] == 0)
check('an inactive account gets no songs', lambda: sql("select count(*) from public.member_songs()", as_user=OFF), lambda r: r[0][0] == 0)
check('anon cannot ask for the song list', lambda: sql("select count(*) from public.member_songs()", anon=True), 'denied')


# ---------------- review fixes (0051): private member photos, serve form, email shape ----------------
mp = lambda who: f"{who}/{uuid.uuid4().hex}.jpg"
MP_MEM = mp(MEM)
check('a member can upload their own directory photo', lambda: sql("insert into storage.objects (bucket_id, name) values ('member-photos', %s)", (MP_MEM,), as_user=MEM), 'ok')
check("a member cannot upload into someone else's photo folder", lambda: sql("insert into storage.objects (bucket_id, name) values ('member-photos', %s)", (mp(MEM2),), as_user=MEM), 'denied')
check('an applicant cannot upload a directory photo', lambda: sql("insert into storage.objects (bucket_id, name) values ('member-photos', %s)", (mp(APPL),), as_user=APPL), 'denied')
check('directory photos can no longer go in the public bucket', lambda: sql("insert into storage.objects (bucket_id, name) values ('team-photos', %s)", (f"members/{MEM}/x.jpg",), as_user=MEM), 'denied')
check('anon cannot see member photos', lambda: sql("select count(*) from storage.objects where bucket_id = 'member-photos'", anon=True), lambda r: r[0][0] == 0)
check('the owner can always see their own photo', lambda: sql("select count(*) from storage.objects where name = %s", (MP_MEM,), as_user=MEM), lambda r: r[0][0] == 1)
check('anon cannot call the photo helper', lambda: sql("select public.member_photo_listed(%s)", (str(MEM),), anon=True), 'denied')
sql("insert into public.member_directory (profile_id, listed) values (%s, false) on conflict (profile_id) do update set listed = false", (MEM,))
check("other members can't see the photo of someone not listed", lambda: sql("select count(*) from storage.objects where name = %s", (MP_MEM,), as_user=MEM2), lambda r: r[0][0] == 0)
sql("update public.member_directory set listed = true where profile_id = %s", (MEM,))
check('other members can see the photo once they are listed', lambda: sql("select count(*) from storage.objects where name = %s", (MP_MEM,), as_user=MEM2), lambda r: r[0][0] == 1)
check('an applicant cannot see listed member photos', lambda: sql("select count(*) from storage.objects where name = %s", (MP_MEM,), as_user=APPL), lambda r: r[0][0] == 0)
check('the bucket is private', lambda: sql("select public from storage.buckets where id = 'member-photos'"), lambda r: r == [(False,)])

check('anyone can offer to serve', lambda: sql("insert into public.serve_interests (full_name, email, areas) values ('Sam Serve', 'sam@example.com', '{Greeting}')", anon=True), 'ok')
check('the serve form needs a way to reach them', lambda: sql("insert into public.serve_interests (full_name) values ('No Contact')", anon=True), 'denied')
check('the serve form refuses a bad email', lambda: sql("insert into public.serve_interests (full_name, email) values ('Bad Email', 'not-an-email')", anon=True), 'denied')
check('the serve form cannot pre-mark follow up', lambda: sql("insert into public.serve_interests (full_name, phone, followed_up_at) values ('Sneaky', '555', now())", anon=True), 'denied')
check('anon cannot read serve offers', lambda: sql("select count(*) from public.serve_interests", anon=True), lambda r: r == 'denied' or r[0][0] == 0)
check('members cannot read serve offers', lambda: sql("select count(*) from public.serve_interests", as_user=MEM), lambda r: r[0][0] == 0)
check('leaders can read serve offers', lambda: sql("select count(*) from public.serve_interests", as_user=WORSHIP), lambda r: r[0][0] >= 1)
check('leaders can mark a follow up', lambda: sql("update public.serve_interests set followed_up_at = now() where full_name = 'Sam Serve'", as_user=WORSHIP), lambda n: n == 1)
check('members cannot change serve offers', lambda: sql("update public.serve_interests set notes = 'x'", as_user=MEM), 'denied')
check('a leader cannot delete serve offers', lambda: sql("delete from public.serve_interests", as_user=WORSHIP), 'denied')

check('the visit form refuses a bad email', lambda: sql("insert into public.visitors (full_name, email) values ('Bad Visit', 'not-an-email')", anon=True), 'denied')
check('the join form refuses a bad email', lambda: sql("insert into public.membership_requests (full_name, email) values ('Bad Join', 'nope')", anon=True), 'denied')
check('the prayer form refuses a bad email', lambda: sql("insert into public.web_prayers (full_name, email, request) values ('Bad Pray', 'nope', 'please pray')", anon=True), 'denied')
check('the prayer form still works without an email', lambda: sql("insert into public.web_prayers (full_name, request) values ('No Email', 'please pray')", anon=True), 'ok')

failed = [r for r in results if not r[0]]
for ok, name, detail in results:
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail else ''))
print(f'\n{len(results) - len(failed)}/{len(results)} passed')
sys.exit(1 if failed else 0)
