// The app's admin (SPEC 12), a view of the teacher page (#/admin) that only admins see: the pool overview,
// the sample blocks, the topics and the problem reports. Every write is a wsAdmin* callable (functions/admin.js);
// the block versions of a key are read directly (teachers may read the pool).
import { collection, getDocs } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { esc, plural, errorText } from './ui.js';
import { renderSheet } from './sheet/index.js';
import { checkSample, samplesFromJson, sampleLabel } from '/engines/admin.js';
import { LEVELS } from '/engines/blocks/common.js';

const TABS = [['overview', 'Overview'], ['samples', 'Samples'], ['topics', 'Topics'], ['reports', 'Reports']];
const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)}%`);

/**
 * The admin for one page. `fb` is the teacher page's Firebase ({ db, call }), `render()` repaints the page.
 * Returns { view() → html, enter(), onClick(button) → handled, onSubmit(form) → handled, mount(root) }.
 */
export function createAdmin({ fb, render }) {
  const A = {
    tab: 'overview', busy: '', error: '', note: '',
    overview: null, samples: null, topics: null, groups: null,
    key: null, versions: null, // the key opened from the overview, and its versions
    preview: null, // { kind: 'sample' | 'version' | 'report', id, block }
    edit: null, // the sample being edited: { id, text }
    topicEdit: null, // { id }
    topicFilter: 'private',
    paste: '',
  };

  const call = (name, data) => fb.call(name, data);
  async function act(key, fn) {
    A.busy = key; A.error = ''; A.note = ''; render();
    try { await fn(); } catch (e) {
      const extra = e.details?.errors ? ` ${e.details.errors.slice(0, 5).join('; ')}` : '';
      A.error = `${errorText(e)}${extra}`;
      console.warn('admin', key, e.code, e.reason, e.details?.errors ?? '');
    }
    A.busy = ''; render();
  }
  const off = () => (A.busy ? 'disabled' : '');

  const load = {
    overview: async () => { A.overview = await call('wsAdminOverview', {}); },
    samples: async () => { A.samples = (await call('wsAdminSamples', { action: 'list' })).samples; },
    topics: async () => { A.topics = (await call('wsAdminTopics', { action: 'list' })).topics; },
    reports: async () => { A.groups = (await call('wsAdminReports', { action: 'list' })).groups; },
  };
  const enter = () => act('load', load[A.tab]);

  // ---- views ------------------------------------------------------------------------------------------------
  const tabs = () => `<div class="seg" role="tablist">${TABS.map(([k, label]) =>
    `<button type="button" role="tab" data-admtab="${k}" aria-pressed="${A.tab === k}" ${off()}>${label}</button>`).join('')}</div>`;
  const previewHost = (kind, id) => (A.preview?.kind === kind && A.preview.id === id ? '<div class="admin-preview" data-admhost></div>' : '');
  const previewBtn = (kind, id) => `<button class="btn btn--ghost btn--small" type="button" data-admpreview="${kind}:${esc(id)}" ${off()}>${A.preview?.kind === kind && A.preview.id === id ? 'Hide' : 'Preview'}</button>`;

  function overviewTab() {
    const o = A.overview;
    if (!o) return '<p class="muted">Loading</p>';
    const c = o.counts;
    const stat = (n, label) => `<div class="card admin-stat"><p class="admin-num">${esc(n)}</p><p class="muted small">${esc(label)}</p></div>`;
    const day = (r, strong = false) => `<tr${strong ? ' class="admin-total"' : ''}><th scope="row">${esc(r.day ?? 'Total')}</th><td>${r.sheets}</td><td>${r.blocksServed}</td><td>${r.blocksGenerated}</td><td><strong>${pct(r.share)}</strong></td><td>${r.swaps}</td><td>${r.analyses}</td><td>${r.followUps}</td></tr>`;
    const keyRows = (o.keys ?? []).map((k) => `<li class="row head admin-key"><code>${esc(k.key)}</code><span class="row tight"><span class="muted small">${plural(k.activeCount, 'active version')}</span>
      <button class="btn btn--ghost btn--small" type="button" data-admkey="${esc(k.key)}" ${off()}>${A.key === k.key ? 'Close' : 'Versions'}</button></span></li>
      ${A.key === k.key ? versionsList() : ''}`).join('');
    return `<div class="admin-stats">${stat(pct(o.total.share), 'Blocks from the pool (30 days)')}${stat(o.total.sheets, 'Worksheets (30 days)')}${stat(c.keys, `Block keys (${c.full} full)`)}${stat(c.versions, 'Active versions')}${stat(`${c.activeSamples} / ${c.samples}`, 'Active samples')}${stat(c.openReports, 'Open reports')}${stat(c.privateTopics, 'Topics to approve')}</div>
      <h2>The last 30 days</h2>
      <div class="table-wrap"><table class="results"><thead><tr><th>Day</th><th>Sheets</th><th>From the pool</th><th>Generated</th><th>Pool share</th><th>Swaps</th><th>Analyses</th><th>Follow-ups</th></tr></thead>
      <tbody>${o.days.map((r) => day(r)).join('') || '<tr><td colspan="8" class="muted">No data yet.</td></tr>'}${o.days.length ? day({ ...o.total, day: 'Total' }, true) : ''}</tbody></table></div>
      <h2>Block keys</h2><p class="muted small">The pool share is the app’s key number: how many blocks came without an AI call. Open a key to see its versions and make a good one a sample.</p>
      <ul class="plain stack-sm">${keyRows || '<li class="muted">No keys yet.</li>'}</ul>`;
  }

  function versionsList() {
    if (!A.versions) return '<li class="muted small">Loading</li>';
    return `<li><ul class="plain stack-sm admin-versions">${A.versions.map((v) => `<li class="card stack-sm"><div class="row head"><span><code>${esc(v.id)}</code> · <span class="tag">${esc(v.status)}</span> · ${plural(v.reports ?? 0, 'report')}</span>
      <span class="row tight">${previewBtn('version', v.id)}<button class="btn btn--ghost btn--small" type="button" data-admpromote="${esc(v.id)}" ${off()}>Make it a sample</button></span></div>
      ${previewHost('version', v.id)}</li>`).join('') || '<li class="muted small">No versions.</li>'}</ul></li>`;
  }

  function samplesTab() {
    const list = A.samples;
    if (!list) return '<p class="muted">Loading</p>';
    const editing = A.edit;
    const form = `<form class="card stack-sm" data-admsampleform>
      <h2>${editing?.id ? 'Edit the sample' : 'Add samples'}</h2>
      <p class="muted small">${editing?.id ? 'Change the block JSON. It is checked like a generated block before it is saved.' : 'Paste one block, a list of blocks, or a sample sheet ({ level, kind, blocks }). Every block is checked before it is saved.'}</p>
      <label class="visually-hidden" for="adm-json">Sample JSON</label>
      <textarea id="adm-json" class="admin-json" rows="${editing ? 18 : 8}" spellcheck="false">${esc(editing?.text ?? A.paste)}</textarea>
      <div class="row"><button class="btn btn--solid btn--small" type="submit" ${off()}>${editing?.id ? 'Save the sample' : 'Check and add'}</button>
      ${editing?.id ? `<button class="btn btn--ghost btn--small" type="button" data-admcanceledit ${off()}>Cancel</button>` : ''}</div></form>`;
    const rows = list.map((s) => `<li class="card stack-sm${s.active ? '' : ' is-off'}"><div class="row head"><span><strong>${esc(sampleLabel(s.block))}</strong><br><span class="muted small">${esc(s.source)}${s.from ? ` · from ${esc(s.from.key)}` : ''} · ${s.active ? 'active' : 'switched off'}</span></span>
      <span class="row tight">${previewBtn('sample', s.id)}
        <button class="btn btn--ghost btn--small" type="button" data-admedit="${esc(s.id)}" ${off()}>Edit</button>
        <button class="btn btn--ghost btn--small" type="button" data-admtoggle="${esc(s.id)}" data-on="${s.active ? '0' : '1'}" ${off()}>${s.active ? 'Switch off' : 'Switch on'}</button></span></div>
      ${previewHost('sample', s.id)}</li>`).join('');
    return `<div class="row head"><p class="muted small">Generation uses the active samples; while there is none, it uses the built-in sample sheets.</p>
      <button class="btn btn--ghost btn--small" type="button" data-admimport ${off()}>Import the built-in samples</button></div>
      ${form}<h2>${plural(list.length, 'sample')}</h2><ul class="plain stack-sm">${rows || '<li class="muted">No samples yet. Import the built-in ones to start.</li>'}</ul>`;
  }

  function topicsTab() {
    const list = A.topics;
    if (!list) return '<p class="muted">Loading</p>';
    const filters = [['private', 'To approve'], ['approved', 'Approved'], ['merged', 'Merged'], ['banned', 'Banned']];
    const shown = list.filter((t) => t.status === A.topicFilter).sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
    const approved = (kind) => list.filter((t) => t.status === 'approved' && t.kind === kind).sort((a, b) => a.name.localeCompare(b.name));
    const row = (t) => {
      const ed = A.topicEdit?.id === t.id;
      const editForm = ed ? `<form class="stack-sm" data-admtopicform="${esc(t.id)}">
        <div class="field"><label for="adm-tname">Name</label><input id="adm-tname" name="name" type="text" maxlength="80" value="${esc(t.name)}"></div>
        <div class="field"><label for="adm-talias">Other names (one per line)</label><textarea id="adm-talias" name="aliases" rows="4">${esc(t.aliases.join('\n'))}</textarea></div>
        <fieldset class="opts"><legend class="label">Levels</legend><div class="row">${LEVELS.map((l) => `<label class="row tight"><input type="checkbox" name="levels" value="${l}" ${t.levels.includes(l) ? 'checked' : ''}> ${l}</label>`).join('')}</div></fieldset>
        <div class="row"><button class="btn btn--solid btn--small" type="submit" ${off()}>Save the topic</button><button class="btn btn--ghost btn--small" type="button" data-admtopiccancel ${off()}>Cancel</button></div></form>` : '';
      const merge = t.status === 'private' || t.status === 'approved' ? `<span class="row tight"><label class="visually-hidden" for="adm-into-${esc(t.id)}">Merge into</label>
        <select id="adm-into-${esc(t.id)}" data-adminto="${esc(t.id)}"><option value="">Merge into…</option>${approved(t.kind).filter((x) => x.id !== t.id).map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select>
        <button class="btn btn--ghost btn--small" type="button" data-admmerge="${esc(t.id)}" ${off()}>Merge</button></span>` : '';
      return `<li class="card stack-sm"><div class="row head"><span><strong>${esc(t.name)}</strong> <span class="tag">${esc(t.kind)}</span> <span class="muted small">${esc(t.levels.join(', '))}</span><br>
        <span class="muted small">${t.aliases.length ? `Also: ${esc(t.aliases.join(', '))}` : 'No other names'}${t.seeds.length ? ` · seeds: ${esc(t.seeds.join(', '))}` : ''}${t.mergedInto ? ` · merged into ${esc(t.mergedInto)}` : ''}${t.adminEdited ? ' · edited here' : ''}</span></span>
        <span class="row tight">${t.status === 'private' ? `<button class="btn btn--solid btn--small" type="button" data-admapprove="${esc(t.id)}" ${off()}>Approve</button>` : ''}
          ${t.status === 'private' || t.status === 'approved' ? `<button class="btn btn--ghost btn--small" type="button" data-admtopicedit="${esc(t.id)}" ${off()}>Edit</button>
          <button class="btn btn--ghost btn--small" type="button" data-admban="${esc(t.id)}" ${off()}>Ban</button>` : ''}</span></div>
        ${merge}${editForm}</li>`;
    };
    return `<div class="row head"><div class="seg" role="group">${filters.map(([k, label]) => `<button type="button" data-admfilter="${k}" aria-pressed="${A.topicFilter === k}" ${off()}>${label} (${list.filter((t) => t.status === k).length})</button>`).join('')}</div>
      <button class="btn btn--ghost btn--small" type="button" data-admsync ${off()}>Sync the starting catalogue</button></div>
      <ul class="plain stack-sm">${shown.map(row).join('') || '<li class="muted">Nothing here.</li>'}</ul>`;
  }

  function reportsTab() {
    const g = A.groups;
    if (!g) return '<p class="muted">Loading</p>';
    return `<p class="muted small">Versions with open reports. Three different teachers take a version out of rotation (flagged). Ban it, or let it back in: then its counter starts again from 0.</p>
      <ul class="plain stack-sm">${g.map((x) => {
    const id = `${x.key}/${x.version}`;
    return `<li class="card stack-sm"><div class="row head"><span><code>${esc(x.key)}</code> · <code>${esc(x.version)}</code><br>
        <span class="muted small"><span class="tag">${esc(x.status)}</span> · ${plural(x.count, 'open report')}</span></span>
        <span class="row tight">${x.block ? previewBtn('report', id) : ''}
          <button class="btn btn--ghost btn--small" type="button" data-admrelease="${esc(id)}" ${off()}>Let it back in</button>
          <button class="btn btn--small" type="button" data-admbanv="${esc(id)}" ${off()}>Ban the version</button></span></div>
        ${x.notes.length ? `<ul class="small">${x.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '<p class="muted small">No notes.</p>'}
        ${previewHost('report', id)}</li>`;
  }).join('') || '<li class="muted">No open reports.</li>'}</ul>`;
  }

  const TAB_VIEW = { overview: overviewTab, samples: samplesTab, topics: topicsTab, reports: reportsTab };
  const view = () => `<h1>Admin</h1>${tabs()}
    ${A.error ? `<p class="msg msg--error" role="alert">${esc(A.error)}</p>` : ''}${A.note ? `<p class="msg msg--ok" role="status">${esc(A.note)}</p>` : ''}
    ${A.busy && A.busy !== 'load' ? '<p class="muted small" role="status">Working…</p>' : ''}
    <div class="stack-sm admin">${TAB_VIEW[A.tab]()}</div>`;

  /** After a paint: the opened preview as the students see the block. */
  function mount(root) {
    const host = root.querySelector('[data-admhost]');
    if (!host || !A.preview?.block) return;
    const b = A.preview.block;
    renderSheet(host, { title: sampleLabel(b), level: b.level, kind: b.kind, blocks: [b] }, { seed: `admin:${A.preview.id}` });
  }

  // ---- actions ----------------------------------------------------------------------------------------------
  function blockFor(kind, id) {
    if (kind === 'sample') return A.samples?.find((s) => s.id === id)?.block;
    if (kind === 'version') return A.versions?.find((v) => v.id === id)?.block;
    return A.groups?.find((g) => `${g.key}/${g.version}` === id)?.block;
  }
  const split = (s) => { const i = s.indexOf('/'); return { key: s.slice(0, i), version: s.slice(i + 1) }; };

  function onClick(b) {
    const d = b.dataset;
    if (A.busy) return false;
    if (d.admtab) { A.tab = d.admtab; A.preview = null; A.edit = null; A.topicEdit = null; render(); enter(); return true; }
    if (d.admpreview && b.tagName === 'BUTTON') {
      const [kind, ...rest] = d.admpreview.split(':');
      const id = rest.join(':');
      A.preview = A.preview?.kind === kind && A.preview.id === id ? null : { kind, id, block: blockFor(kind, id) };
      render();
      return true;
    }
    if (d.admkey) {
      if (A.key === d.admkey) { A.key = null; A.versions = null; render(); return true; }
      A.key = d.admkey; A.versions = null;
      act('versions', async () => {
        const s = await getDocs(collection(fb.db, 'wsBlockKeys', A.key, 'versions'));
        A.versions = s.docs.map((x) => ({ id: x.id, ...x.data() })).sort((p, q) => (p.status === q.status ? 0 : p.status === 'active' ? -1 : 1));
      });
      return true;
    }
    if (d.admpromote) {
      return act('promote', async () => { await call('wsAdminSamples', { action: 'promote', key: A.key, version: d.admpromote }); A.note = 'The version is a sample now.'; }), true;
    }
    if ('admimport' in d) return act('import', async () => { const r = await call('wsAdminSamples', { action: 'import' }); A.note = `${plural(r.added, 'built-in sample')} added.`; await load.samples(); }), true;
    if (d.admedit) {
      const s = A.samples.find((x) => x.id === d.admedit);
      A.edit = { id: s.id, text: JSON.stringify(s.block, null, 2) };
      render();
      document.getElementById('adm-json')?.focus();
      return true;
    }
    if ('admcanceledit' in d) { A.edit = null; render(); return true; }
    if (d.admtoggle) return act('toggle', async () => { await call('wsAdminSamples', { action: 'toggle', id: d.admtoggle, active: d.on === '1' }); await load.samples(); }), true;
    if (d.admfilter) { A.topicFilter = d.admfilter; A.topicEdit = null; render(); return true; }
    if ('admsync' in d) return act('sync', async () => { const r = await call('wsSyncTopics', {}); A.note = `Catalogue: ${r.topics} topics, ${r.added} added, ${r.updated} updated.`; await load.topics(); }), true;
    if (d.admapprove) return act('approve', async () => { await call('wsAdminTopics', { action: 'approve', id: d.admapprove }); A.note = 'The topic is in the shared list now.'; await load.topics(); }), true;
    if (d.admtopicedit) { A.topicEdit = { id: d.admtopicedit }; render(); return true; }
    if ('admtopiccancel' in d) { A.topicEdit = null; render(); return true; }
    if (d.admban) {
      if (!confirm('Ban this topic? Teachers cannot use it or type it as their own topic any more.')) return true;
      return act('ban', async () => { await call('wsAdminTopics', { action: 'ban', id: d.admban }); await load.topics(); }), true;
    }
    if (d.admmerge) {
      const into = document.querySelector(`[data-adminto="${CSS.escape(d.admmerge)}"]`)?.value;
      if (!into) { A.error = 'Choose the topic to merge into.'; render(); return true; }
      const t = A.topics.find((x) => x.id === into);
      if (!confirm(`Merge this topic into “${t?.name}”? Its names become other names of that topic, and new worksheets use that topic.`)) return true;
      return act('merge', async () => { await call('wsAdminTopics', { action: 'merge', id: d.admmerge, into }); A.note = 'Merged.'; await load.topics(); }), true;
    }
    if (d.admrelease) {
      if (!confirm('Let this version back in? Its reports are dismissed and its counter starts from 0.')) return true;
      return act('release', async () => { await call('wsAdminReports', { action: 'release', ...split(d.admrelease) }); A.note = 'The version is back in rotation.'; A.preview = null; await load.reports(); }), true;
    }
    if (d.admbanv) {
      if (!confirm('Ban this version? It never comes back to any teacher. Worksheets that have it keep it.')) return true;
      return act('banv', async () => { await call('wsAdminReports', { action: 'ban', ...split(d.admbanv) }); A.note = 'The version is banned.'; A.preview = null; await load.reports(); }), true;
    }
    return false;
  }

  function onSubmit(f) {
    if ('admsampleform' in f.dataset) {
      const text = f.querySelector('#adm-json').value;
      if (A.edit?.id) A.edit.text = text; else A.paste = text;
      let blocks;
      try { blocks = samplesFromJson(text); } catch { A.error = 'This is not valid JSON.'; render(); return true; }
      const bad = blocks.map((b, i) => ({ i, r: checkSample(b) })).filter((x) => !x.r.ok);
      if (bad.length) { A.error = bad.slice(0, 3).map((x) => `Block ${x.i + 1}: ${x.r.errors.slice(0, 3).join('; ')}`).join(' · '); render(); return true; }
      act('save', async () => {
        if (A.edit?.id) await call('wsAdminSamples', { action: 'save', id: A.edit.id, block: blocks[0] });
        else for (const b of blocks) await call('wsAdminSamples', { action: 'save', block: b });
        A.note = A.edit?.id ? 'The sample is saved.' : `${plural(blocks.length, 'sample')} added.`;
        A.edit = null; A.paste = '';
        await load.samples();
      });
      return true;
    }
    if (f.dataset.admtopicform) {
      const id = f.dataset.admtopicform;
      const data = { action: 'save', id, name: f.name.value, aliases: f.aliases.value.split('\n'), levels: [...f.querySelectorAll('[name="levels"]:checked')].map((x) => x.value) };
      act('topic', async () => { await call('wsAdminTopics', data); A.topicEdit = null; A.note = 'The topic is saved.'; await load.topics(); });
      return true;
    }
    return false;
  }

  return { view, enter, onClick, onSubmit, mount };
}
