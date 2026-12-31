// Turns the ledger into a report a person can read, a page to share with a team, and files other tools understand.
import { SEVERITIES } from './ledger.mjs';

const L = {
  en: {
    title: 'Security report', by: 'Made by Ravenkeep, an AI security team', project: 'Project', date: 'Date', mode: 'Mode', agents: 'Agent reports',
    sev: { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' }, found: 'Confirmed', fixed: 'Fixed and retested', open: 'Still open', dismissed: 'False alarms removed',
    chains: 'How the problems combine', problems: 'The problems', what: 'What is wrong', where: 'Where', why: 'Why it happened', attack: 'How it could be abused', who: 'Who could do it', impact: 'What it would cost you',
    code: 'The code', debate: 'What the team said', skeptic: 'Skeptic', advocate: 'Advocate', lead: 'Lead', fix: 'How it was fixed', nofix: 'Not fixed yet', idea: 'Suggested fix', test: 'Test added', retest: 'Retest', files: 'Files changed',
    state: { fixed: 'Fixed and retested', partly: 'Changed, not proven', 'not-fixed': 'Not fixed', 'needs-human': 'Needs you', open: 'Open' },
    human: 'Needs a person to decide', tasks: 'What only you can do', gone: 'Looked at and dismissed', secrets: 'Secrets found', secretsNote: 'Values are hidden here. Any secret that was committed must be replaced at its provider, because deleting it from the code does not take it back.',
    history: 'only in git history', steer: 'Text that tries to steer AI reviewers', steerNote: 'These lines speak to an AI reviewer. Ravenkeep did not follow them. Check who wrote them and why.', live: 'The running site', accepted: 'Risks you accepted',
    compare: 'Since the last run', newer: 'new', still: 'still open', cleared: 'no longer found', coverage: 'What was read and what was not', read: 'Source files the hunters say they read', unread: 'Not read by any hunter', skipped: 'Left out', benched: 'Hunters not needed',
    limits: 'Limits', limitsText: 'AI agents wrote these findings. They can miss real problems and can be wrong, and two runs may differ. This report does not prove that the software is secure. Before you handle money, health or other sensitive data, also have a qualified person test it.',
    none: 'No confirmed problems in what was read. That is not proof that there are none.', undo: 'To take a fix back', undecided: 'Not decided', ago: 'Line',
  },
  bn: {
    title: 'সিকিউরিটি রিপোর্ট', by: 'Ravenkeep, AI সিকিউরিটি টিমের তৈরি', project: 'প্রজেক্ট', date: 'তারিখ', mode: 'ধরন', agents: 'এজেন্টের রিপোর্ট',
    sev: { critical: 'মারাত্মক', high: 'বড়', medium: 'মাঝারি', low: 'ছোট' }, found: 'নিশ্চিত সমস্যা', fixed: 'ঠিক করে আবার পরীক্ষিত', open: 'এখনো বাকি', dismissed: 'ভুল সন্দেহ বাদ',
    chains: 'সমস্যাগুলো একসাথে মিললে কী হয়', problems: 'সমস্যাগুলো', what: 'কী সমস্যা', where: 'কোথায়', why: 'কেন হয়েছে', attack: 'কীভাবে অপব্যবহার হতে পারে', who: 'কে করতে পারে', impact: 'আপনার কী ক্ষতি',
    code: 'কোড', debate: 'টিমের আলোচনা', skeptic: 'সন্দেহকারী', advocate: 'পক্ষের জন', lead: 'প্রধান', fix: 'কীভাবে ঠিক হলো', nofix: 'এখনো ঠিক হয়নি', idea: 'ঠিক করার পরামর্শ', test: 'যোগ করা টেস্ট', retest: 'আবার পরীক্ষা', files: 'বদলানো ফাইল',
    state: { fixed: 'ঠিক করে আবার পরীক্ষিত', partly: 'বদলানো হয়েছে, প্রমাণ বাকি', 'not-fixed': 'ঠিক হয়নি', 'needs-human': 'আপনাকে লাগবে', open: 'বাকি' },
    human: 'মানুষের সিদ্ধান্ত লাগবে', tasks: 'যা শুধু আপনি করতে পারবেন', gone: 'দেখে বাদ দেওয়া', secrets: 'পাওয়া গোপন তথ্য', secretsNote: 'মান এখানে লুকানো। কোডে একবার উঠে যাওয়া গোপন তথ্য মুছলেই হয় না, যেখান থেকে নেওয়া সেখানে গিয়ে নতুন করে নিতে হবে।',
    history: 'শুধু git-এর পুরোনো ইতিহাসে', steer: 'AI-কে প্রভাবিত করার লেখা', steerNote: 'এই লাইনগুলো AI পরীক্ষককে উদ্দেশ করে লেখা। Ravenkeep এগুলো মানেনি। কে আর কেন লিখেছে দেখুন।', live: 'চালু সাইট', accepted: 'আপনার মেনে নেওয়া ঝুঁকি',
    compare: 'আগের বারের পরে', newer: 'নতুন', still: 'এখনো আছে', cleared: 'আর পাওয়া যায়নি', coverage: 'কী পড়া হয়েছে, কী হয়নি', read: 'এজেন্টরা যত সোর্স ফাইল পড়েছে বলে জানিয়েছে', unread: 'কোনো এজেন্ট পড়েনি', skipped: 'বাদ রাখা', benched: 'যে এজেন্ট লাগেনি',
    limits: 'সীমাবদ্ধতা', limitsText: 'এই ফলাফল AI এজেন্টের লেখা। আসল সমস্যা বাদ পড়তে পারে, ভুলও হতে পারে, আর দুইবার চালালে ফল আলাদা হতে পারে। এই রিপোর্ট প্রমাণ করে না যে সফটওয়্যারটি নিরাপদ। টাকা, স্বাস্থ্য বা স্পর্শকাতর তথ্য থাকলে একজন অভিজ্ঞ মানুষকে দিয়েও পরীক্ষা করান।',
    none: 'যা পড়া হয়েছে তাতে নিশ্চিত কোনো সমস্যা পাওয়া যায়নি। তার মানে এই নয় যে একেবারেই নেই।', undo: 'কোনো ঠিক করা ফেরাতে চাইলে', undecided: 'সিদ্ধান্ত হয়নি', ago: 'লাইন',
  },
};
export const labels = (lang) => L[lang] || L.en;

const rank = (s) => SEVERITIES.indexOf(s);
const sevOf = (f) => f.decision?.severity || f.severity;
export const stateOf = (f) => f.fix?.status || 'open';

export function summarize(ledger) {
  const by = (d) => ledger.findings.filter((f) => f.decision?.decision === d);
  const accepted = by('confirmed').filter((f) => f.accepted);
  const confirmed = by('confirmed').filter((f) => !f.accepted).sort((a, b) => rank(sevOf(a)) - rank(sevOf(b)) || (a.id < b.id ? -1 : 1));
  const count = (list) => Object.fromEntries(SEVERITIES.map((s) => [s, list.filter((f) => sevOf(f) === s).length]));
  const fixed = confirmed.filter((f) => f.fix?.status === 'fixed');
  return {
    confirmed, accepted, fixed, open: confirmed.filter((f) => f.fix?.status !== 'fixed'), dismissed: by('dismissed'), human: by('needs-human'),
    undecided: ledger.findings.filter((f) => !f.decision), counts: { confirmed: count(confirmed), fixed: count(fixed) },
  };
}

const clip = (s, n = 1500) => (s.length > n ? `${s.slice(0, n)}…` : s);
// Text from the scanned project or a model must not become markup, a link or a picture in the report.
const md = (s) => String(s ?? '').replace(/[<>]/g, (c) => (c === '<' ? '&lt;' : '&gt;')).replace(/!\[/g, '!\\[').replace(/\]\(/g, ']\\(').replace(/\r/g, '');
const code = (s) => { const t = clip(String(s ?? '')); let fence = '```'; while (t.includes(fence)) fence += '`'; return `${fence}\n${t}\n${fence}`; };
const tick = (s) => `\`${String(s).replace(/`/g, "'")}\``;
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function toMarkdown(d) {
  const t = labels(d.lang);
  const s = summarize(d.ledger);
  const o = [];
  o.push(`# ${t.title}`, '', `${t.by}`, '', `- **${t.project}:** ${md(d.project)}`, `- **${t.date}:** ${d.date}`, `- **${t.mode}:** ${d.mode}`, `- **${t.agents}:** ${d.agents}`, '');
  o.push(`| | ${SEVERITIES.map((x) => t.sev[x]).join(' | ')} |`, `|---|${SEVERITIES.map(() => '---').join('|')}|`,
    `| ${t.found} | ${SEVERITIES.map((x) => s.counts.confirmed[x]).join(' | ')} |`, `| ${t.fixed} | ${SEVERITIES.map((x) => s.counts.fixed[x]).join(' | ')} |`, '', `${t.dismissed}: ${s.dismissed.length}`, '');
  if (d.compare) o.push(`**${t.compare}:** ${d.compare.added} ${t.newer}, ${d.compare.still} ${t.still}, ${d.compare.gone} ${t.cleared}`, '');
  if (!s.confirmed.length) o.push(t.none, '');
  if (d.ledger.owner_tasks?.length) { o.push(`## ${t.tasks}`, ''); d.ledger.owner_tasks.forEach((x, i) => o.push(`${i + 1}. ${md(x)}`)); o.push(''); }
  if (d.ledger.chains?.length) { o.push(`## ${t.chains}`, ''); for (const c of d.ledger.chains) o.push(`### ${md(c.title)} (${t.sev[c.severity]})`, '', `${c.ids.join(' + ')}`, '', md(c.story), ''); }
  if (s.confirmed.length) o.push(`## ${t.problems}`, '');
  for (const f of s.confirmed) {
    o.push(`### ${f.id}: ${md(f.title)}`, '', `**${t.sev[sevOf(f)]}** · ${t.state[stateOf(f)]}${f.weakness ? ` · ${md(f.weakness)}` : ''}`, '');
    o.push(`**${t.where}:** ${tick(`${f.file}:${f.line}`)}`, '', code(f.quote), '');
    for (const k of ['what', 'why', 'attack', 'who', 'impact']) if (f[k]) o.push(`**${t[k]}:** ${md(f[k])}`, '');
    o.push(`**${t.debate}:**`, '');
    for (const side of ['skeptic', 'advocate']) if (f.debate?.[side]) o.push(`- ${t[side]}: ${md(f.debate[side].reason)}`);
    o.push(`- ${t.lead}: ${md(f.decision.reason)}`, '');
    if (f.fix) {
      o.push(`**${f.fix.status === 'fixed' || f.fix.status === 'partly' ? t.fix : t.nofix}:** ${md(f.fix.how)}`, '');
      if (f.fix.files.length) o.push(`**${t.files}:** ${f.fix.files.map(tick).join(', ')}`, '');
      if (f.fix.test) o.push(`**${t.test}:** ${md(f.fix.test)}`, '');
      if (f.fix.retest) o.push(`**${t.retest}:** ${md(f.fix.retest.result)}. ${md(f.fix.retest.how)}`, '');
      if (f.fix.note) o.push(`_${md(f.fix.note)}_`, '');
    } else if (f.fix_idea) o.push(`**${t.idea}:** ${md(f.fix_idea)}`, '');
  }
  const small = (title, list, line) => { if (list?.length) { o.push(`## ${title}`, ''); for (const x of list) o.push(`- ${line(x)}`); o.push(''); } };
  small(t.human, s.human, (f) => `**${f.id}** ${md(f.title)} (${tick(`${f.file}:${f.line}`)}): ${md(f.decision.reason)}`);
  small(t.undecided, s.undecided, (f) => `**${f.id}** ${md(f.title)} (${tick(`${f.file}:${f.line}`)})`);
  small(t.accepted, s.accepted, (f) => `**${f.id}** ${md(f.title)} (${tick(`${f.file}:${f.line}`)}): ${md(f.accepted.reason)}`);
  if (d.secrets.length) { o.push(`## ${t.secrets}`, '', t.secretsNote, ''); for (const x of d.secrets) o.push(`- ${x.kind}: ${tick(x.line ? `${x.file}:${x.line}` : x.file)} (${tick(x.masked)})${x.commit ? `, ${t.history}: ${x.commit}` : ''}`); o.push(''); }
  if (d.steering.length) { o.push(`## ${t.steer}`, '', t.steerNote, ''); for (const x of d.steering) o.push(`- ${tick(`${x.file}:${x.line}`)}: ${tick(x.text)}`); o.push(''); }
  if (d.live) { o.push(`## ${t.live}: ${md(d.live.target)}`, ''); for (const n of d.live.notes) o.push(`- **${t.sev[n.severity]}** ${md(n.title)}. ${md(n.detail)}`); o.push(''); }
  small(t.gone, s.dismissed, (f) => `**${f.id}** ${md(f.title)} (${tick(`${f.file}:${f.line}`)}): ${md(f.decision.reason)}`);
  o.push(`## ${t.coverage}`, '', `- ${t.read}: ${d.coverage.read} / ${d.coverage.total}`);
  if (d.coverage.unread.length) o.push(`- ${t.unread}: ${d.coverage.unread.slice(0, 60).map(tick).join(', ')}${d.coverage.unread.length > 60 ? ` +${d.coverage.unread.length - 60}` : ''}`);
  if (d.skipped.length) o.push(`- ${t.skipped}: ${d.skipped.slice(0, 40).map((x) => `${tick(x.path)} (${x.why})`).join(', ')}${d.skipped.length > 40 ? ` +${d.skipped.length - 40}` : ''}`);
  if (d.benched.length) o.push(`- ${t.benched}: ${d.benched.map((b) => `${b.role} (${b.why})`).join(', ')}`);
  o.push('', `## ${t.limits}`, '', t.limitsText, '');
  if (d.hasBackup) o.push(`${t.undo}: ${tick('undo RK-001')} / ${tick('undo --all')}`, '');
  return o.join('\n');
}

export function toHtml(d) {
  const t = labels(d.lang);
  const s = summarize(d.ledger);
  const chip = (sev) => `<span class="chip ${sev}">${h(t.sev[sev])}</span>`;
  const row = (k, v) => (v ? `<dt>${h(t[k])}</dt><dd>${h(v)}</dd>` : '');
  const list = (title, items, note = '') => (items.length ? `<section><h2>${h(title)}</h2>${note ? `<p>${h(note)}</p>` : ''}<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul></section>` : '');
  const loc = (f) => `<code>${h(f.file)}:${f.line}</code>`;
  const card = (f) => `<article class="card"><header>${chip(sevOf(f))}<span class="state ${stateOf(f)}">${h(t.state[stateOf(f)])}</span><h3>${h(f.id)}: ${h(f.title)}</h3><p>${loc(f)}${f.weakness ? ` · ${h(f.weakness)}` : ''}</p></header>
<pre>${h(clip(f.quote))}</pre><dl>${['what', 'why', 'attack', 'who', 'impact'].map((k) => row(k, f[k])).join('')}</dl>
${f.fix ? `<div class="fix"><h4>${h(['fixed', 'partly'].includes(f.fix.status) ? t.fix : t.nofix)}</h4><p>${h(f.fix.how)}</p>${f.fix.files.length ? `<p>${h(t.files)}: ${f.fix.files.map((x) => `<code>${h(x)}</code>`).join(', ')}</p>` : ''}${f.fix.test ? `<p>${h(t.test)}: ${h(f.fix.test)}</p>` : ''}${f.fix.retest ? `<p>${h(t.retest)}: ${h(f.fix.retest.result)}. ${h(f.fix.retest.how)}</p>` : ''}${f.fix.note ? `<p><em>${h(f.fix.note)}</em></p>` : ''}</div>` : f.fix_idea ? `<div class="fix"><h4>${h(t.idea)}</h4><p>${h(f.fix_idea)}</p></div>` : ''}
<details><summary>${h(t.debate)}</summary><ul>${['skeptic', 'advocate'].map((k) => (f.debate?.[k] ? `<li><b>${h(t[k])}:</b> ${h(f.debate[k].reason)}</li>` : '')).join('')}<li><b>${h(t.lead)}:</b> ${h(f.decision.reason)}</li></ul></details></article>`;
  return `<!doctype html><html lang="${d.lang === 'bn' ? 'bn' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${h(t.title)}: ${h(d.project)}</title><style>
:root{color-scheme:light dark;--bg:#f6f7f9;--fg:#171a21;--dim:#5b6472;--card:#fff;--line:#dde1e8;--ok:#177245;--accent:#3b4a8f}
@media(prefers-color-scheme:dark){:root{--bg:#11141a;--fg:#e8eaef;--dim:#9aa4b4;--card:#191d26;--line:#2c323e;--ok:#58c08c;--accent:#9fb0ff}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 system-ui,"Noto Sans Bengali",sans-serif}main{max-width:60rem;margin:auto;padding:2rem 1rem 4rem}
h1{font-size:1.9rem;line-height:1.2;margin:0}h2{font-size:1.25rem;margin:2.5rem 0 .75rem}h3{font-size:1.05rem;margin:.6rem 0 .2rem}h4{margin:0 0 .3rem}.dim{color:var(--dim)}
.nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:.75rem;margin:1.5rem 0}.nums div{background:var(--card);border:1px solid var(--line);border-radius:.6rem;padding:.8rem 1rem}.nums b{display:block;font-size:1.8rem;line-height:1.2}
table{border-collapse:collapse;width:100%;background:var(--card)}th,td{border:1px solid var(--line);padding:.45rem .7rem;text-align:left}
.card{background:var(--card);border:1px solid var(--line);border-radius:.6rem;padding:1rem 1.2rem;margin:0 0 1rem;break-inside:avoid}.card header p{margin:0;color:var(--dim)}
.chip,.state{display:inline-block;border-radius:.3rem;padding:.05rem .55rem;font-size:.82rem;font-weight:600;margin-right:.4rem}.critical{background:#8f1024;color:#fff}.high{background:#b8460e;color:#fff}.medium{background:#7a5c00;color:#fff}.low{background:#4a5568;color:#fff}.state{border:1px solid var(--line);color:var(--dim)}.state.fixed{color:var(--ok);border-color:var(--ok)}
pre{overflow:auto;background:var(--bg);border:1px solid var(--line);border-radius:.4rem;padding:.7rem;font-size:.86rem}code{overflow-wrap:anywhere;font-size:.9em}dt{font-weight:600;margin-top:.6rem}dd{margin:0}.fix{border-top:1px solid var(--line);margin-top:.9rem;padding-top:.8rem}summary{cursor:pointer;color:var(--accent);margin-top:.7rem}li{margin:.25rem 0}
@media print{details>*{display:block}body{background:#fff}}</style></head><body><main>
<h1>${h(t.title)}: ${h(d.project)}</h1><p class="dim">${h(t.by)} · ${h(d.date)} · ${h(t.mode)}: ${h(d.mode)} · ${h(t.agents)}: ${d.agents}</p>
<div class="nums"><div><b>${s.confirmed.length}</b>${h(t.found)}</div><div><b>${s.fixed.length}</b>${h(t.fixed)}</div><div><b>${s.open.length}</b>${h(t.open)}</div><div><b>${s.dismissed.length}</b>${h(t.dismissed)}</div></div>
<table><tr><th></th>${SEVERITIES.map((x) => `<th>${h(t.sev[x])}</th>`).join('')}</tr>${[['found', 'confirmed'], ['fixed', 'fixed']].map(([k, c]) => `<tr><th>${h(t[k])}</th>${SEVERITIES.map((x) => `<td>${s.counts[c][x]}</td>`).join('')}</tr>`).join('')}</table>
${d.compare ? `<p>${h(t.compare)}: ${d.compare.added} ${h(t.newer)}, ${d.compare.still} ${h(t.still)}, ${d.compare.gone} ${h(t.cleared)}</p>` : ''}
${s.confirmed.length ? '' : `<p>${h(t.none)}</p>`}
${d.ledger.owner_tasks?.length ? `<section><h2>${h(t.tasks)}</h2><ol>${d.ledger.owner_tasks.map((x) => `<li>${h(x)}</li>`).join('')}</ol></section>` : ''}
${d.ledger.chains?.length ? `<section><h2>${h(t.chains)}</h2>${d.ledger.chains.map((c) => `<article class="card">${chip(c.severity)}<h3>${h(c.title)}</h3><p class="dim">${c.ids.map(h).join(' + ')}</p><p>${h(c.story)}</p></article>`).join('')}</section>` : ''}
${s.confirmed.length ? `<section><h2>${h(t.problems)}</h2>${s.confirmed.map(card).join('')}</section>` : ''}
${list(t.human, s.human.map((f) => `<b>${f.id}</b> ${h(f.title)} (${loc(f)}): ${h(f.decision.reason)}`))}
${list(t.undecided, s.undecided.map((f) => `<b>${f.id}</b> ${h(f.title)} (${loc(f)})`))}
${list(t.accepted, s.accepted.map((f) => `<b>${f.id}</b> ${h(f.title)} (${loc(f)}): ${h(f.accepted.reason)}`))}
${list(t.secrets, d.secrets.map((x) => `${h(x.kind)}: <code>${h(x.file)}${x.line ? `:${x.line}` : ''}</code> (<code>${h(x.masked)}</code>)${x.commit ? `, ${h(t.history)}: ${h(x.commit)}` : ''}`), t.secretsNote)}
${list(t.steer, d.steering.map((x) => `<code>${h(x.file)}:${x.line}</code> ${h(x.text)}`), t.steerNote)}
${d.live ? list(`${t.live}: ${d.live.target}`, d.live.notes.map((n) => `${chip(n.severity)}${h(n.title)}. ${h(n.detail)}`)) : ''}
${list(t.gone, s.dismissed.map((f) => `<b>${f.id}</b> ${h(f.title)} (${loc(f)}): ${h(f.decision.reason)}`))}
${list(t.coverage, [`${h(t.read)}: ${d.coverage.read} / ${d.coverage.total}`, d.coverage.unread.length ? `${h(t.unread)}: ${d.coverage.unread.slice(0, 60).map((x) => `<code>${h(x)}</code>`).join(', ')}` : '', d.skipped.length ? `${h(t.skipped)}: ${d.skipped.slice(0, 40).map((x) => `<code>${h(x.path)}</code> (${h(x.why)})`).join(', ')}` : '', d.benched.length ? `${h(t.benched)}: ${d.benched.map((b) => h(`${b.role} (${b.why})`)).join(', ')}` : ''].filter(Boolean))}
<section><h2>${h(t.limits)}</h2><p>${h(t.limitsText)}</p></section></main></body></html>`;
}

const SARIF_LEVEL = { critical: 'error', high: 'error', medium: 'warning', low: 'note' };
const SCORE = { critical: '9.5', high: '8.0', medium: '5.5', low: '3.0' };
export function toSarif(d, version) {
  const s = summarize(d.ledger);
  const rules = new Map();
  const results = s.open.map((f) => {
    const id = f.cwe || 'ravenkeep-finding';
    if (!rules.has(id)) rules.set(id, { id, name: f.weakness || f.title, shortDescription: { text: f.weakness || f.title }, properties: { tags: ['security', ...(f.cwe ? [`external/cwe/${f.cwe.toLowerCase()}`] : [])], 'security-severity': SCORE[sevOf(f)] } });
    return { ruleId: id, level: SARIF_LEVEL[sevOf(f)], message: { text: `${f.title}. ${f.what}` }, partialFingerprints: { ravenkeep: f.fingerprint },
      locations: [{ physicalLocation: { artifactLocation: { uri: f.file.split('/').map(encodeURIComponent).join('/') }, region: { startLine: f.line } } }] };
  });
  return { $schema: 'https://json.schemastore.org/sarif-2.1.0.json', version: '2.1.0', runs: [{ tool: { driver: { name: 'Ravenkeep', version, informationUri: 'https://github.com/minhajtanvir1996/Ravenkeep', rules: [...rules.values()] } }, results }] };
}

// Safe to post anywhere: it carries counts only, never the project's name, a file or a problem.
export function toCard(d) {
  const s = summarize(d.ledger);
  const n = (x, y, v, label, color) => `<text x="${x}" y="${y}" font-size="64" font-weight="700" fill="${color}">${v}</text><text x="${x}" y="${y + 34}" font-size="20" fill="#aab3c5">${label}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="system-ui,Segoe UI,Roboto,sans-serif" role="img" aria-label="Ravenkeep run: ${s.confirmed.length} problems confirmed, ${s.fixed.length} fixed and retested"><rect width="1200" height="630" fill="#12151d"/><rect x="60" y="60" width="8" height="96" fill="#8fa3ff"/>
<text x="92" y="106" font-size="46" font-weight="700" fill="#f2f4f8">An AI security team read my code</text><text x="92" y="148" font-size="24" fill="#aab3c5">${d.agents} agent reports, ${d.coverage.read} of ${d.coverage.total} source files read</text>
${n(92, 310, s.confirmed.length, 'problems confirmed', '#f2f4f8')}${n(400, 310, s.fixed.length, 'fixed and retested', '#6fd3a1')}${n(708, 310, s.open.length, 'still open', '#ffb27a')}${n(960, 310, s.dismissed.length, 'false alarms removed', '#aab3c5')}
<text x="92" y="450" font-size="24" fill="#f2f4f8">${s.counts.confirmed.critical} critical · ${s.counts.confirmed.high} high · ${s.counts.confirmed.medium} medium · ${s.counts.confirmed.low} low</text>
<text x="92" y="560" font-size="28" font-weight="700" fill="#8fa3ff">Ravenkeep</text><text x="250" y="560" font-size="20" fill="#aab3c5">github.com/minhajtanvir1996/Ravenkeep</text></svg>`;
}
