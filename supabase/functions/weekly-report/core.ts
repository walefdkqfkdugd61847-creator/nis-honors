// Pure logic for the weekly parent email (unit-tested). Delivery happens in index.ts.
export const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
export type Summary = { student: string; grades: { subject: string; score: number; max: number }[]; attendance: { present: number; late: number; absent: number; excused: number }; approved: number; homework_graded: { title: string; score: number; max: number }[]; homework_due: number };
export type Target = { parent_email: string; parent_name: string; student_id: string };

export function childBlock(s: Summary): string {
  const g = s.grades.length ? `<ul>${s.grades.map(x => `<li>${esc(x.subject)}: ${esc(x.score)} / ${esc(x.max)}</li>`).join('')}</ul>` : '<p>لا درجات جديدة هذا الأسبوع.</p>';
  const hw = s.homework_graded.length ? `<ul>${s.homework_graded.map(x => `<li>${esc(x.title)}: ${esc(x.score)} / ${esc(x.max)}</li>`).join('')}</ul>` : '';
  const a = s.attendance;
  return `<h3 style="margin:16px 0 4px">${esc(s.student)}</h3><p><b>الحضور:</b> حاضر ${a.present} · متأخر ${a.late} · غائب ${a.absent} · بعذر ${a.excused}</p><p><b>الدرجات الجديدة:</b></p>${g}${hw ? `<p><b>واجبات صُحِّحت:</b></p>${hw}` : ''}<p><b>إنجازات معتمدة:</b> ${s.approved} · <b>واجبات مستحقة خلال أسبوع:</b> ${s.homework_due}</p>`;
}
export function buildEmail(parentName: string, summaries: Summary[]) {
  return { subject: 'التقرير الأسبوعي — NIS HONORS', html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.9;max-width:560px;margin:auto"><h2>مرحبًا ${esc(parentName)}،</h2><p>هذا ملخص أسبوع ${summaries.length > 1 ? 'أبنائك' : 'ابنك/ابنتك'}:</p>${summaries.map(childBlock).join('<hr/>')}<p style="color:#777;font-size:12px">لإيقاف هذه الرسائل: الإعدادات ← إشعارات خارج الموقع ← أوقف خيار البريد.</p></div>` };
}
export type Deps = { targets: () => Promise<Target[]>; summary: (studentId: string) => Promise<Summary | null>; send: (m: { to: string; subject: string; html: string }) => Promise<boolean> };
export async function handleReport(deps: Deps) {
  const byParent = new Map<string, { name: string; ids: string[] }>();
  for (const t of await deps.targets()) { const e = byParent.get(t.parent_email) ?? { name: t.parent_name, ids: [] }; e.ids.push(t.student_id); byParent.set(t.parent_email, e); }
  let sent = 0, failed = 0;
  for (const [email, e] of byParent) {
    const sums = (await Promise.all(e.ids.map(id => deps.summary(id)))).filter((x): x is Summary => !!x);
    if (!sums.length) continue;
    const { subject, html } = buildEmail(e.name, sums);
    (await deps.send({ to: email, subject, html }).catch(() => false)) ? sent++ : failed++;
  }
  return { sent, failed };
}
