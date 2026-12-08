// University Administration → Import students.
// Accepts CSV or Excel with any columns. Only an email column is required; known columns are matched
// automatically and anything else is kept as extra info visible only to the university.
(function () {
  const FIELDS = [
    ['email', 'School email', ['email', 'e-mail', 'emailaddress', 'schoolemail', 'universityemail', 'studentemail', 'calpolyemail', 'campusemail']],
    ['full_name', 'Full name', ['name', 'fullname', 'studentname', 'preferredname']],
    ['first_name', 'First name', ['first', 'firstname', 'givenname', 'fname', 'preferredfirstname']],
    ['last_name', 'Last name', ['last', 'lastname', 'surname', 'familyname', 'lname']],
    ['major', 'Major', ['major', 'program', 'degreeprogram', 'primarymajor', 'majorname', 'plan', 'academicplan']],
    ['graduation_year', 'Graduation year', ['gradyear', 'graduationyear', 'classof', 'expectedgraduation', 'expectedgraduationyear', 'graduation', 'anticipatedgraduation']],
    ['school_year', 'Class level', ['year', 'classlevel', 'level', 'classstanding', 'standing', 'schoolyear', 'class', 'academiclevel']],
    ['student_number', 'Student ID', ['id', 'studentid', 'emplid', 'studentnumber', 'universityid', 'idnumber']]
  ];
  const EXTRA = '__extra', IGNORE = '__ignore';
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let headers = [], rows = [], mapping = [], domain = null, prepared = null;

  function css() {
    const st = document.createElement('style');
    st.textContent = `.ri-drop{border:1.5px dashed var(--line,#d6ddd6);border-radius:14px;padding:22px;text-align:center;background:#fbfcfb;cursor:pointer}.ri-drop.drag{border-color:var(--green,#0f4d38);background:#f1f7f3}.ri-drop strong{display:block;margin-bottom:4px}.ri-stats{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}.ri-stat{flex:1;min-width:120px;border:1px solid var(--line,#e3e8e3);border-radius:12px;padding:10px 12px}.ri-stat b{display:block;font-size:1.3rem}.ri-stat small{color:var(--muted,#667)}.ri-map{width:100%;border-collapse:collapse;margin:8px 0 14px;font-size:.92rem}.ri-map td,.ri-map th{padding:6px 8px;border-bottom:1px solid var(--line,#eee);text-align:left;vertical-align:middle}.ri-map select{width:100%}.ri-map small{color:var(--muted,#667)}.ri-prev{overflow:auto;max-height:260px;border:1px solid var(--line,#eee);border-radius:10px}.ri-prev table{border-collapse:collapse;font-size:.85rem;min-width:100%}.ri-prev td,.ri-prev th{padding:6px 8px;border-bottom:1px solid #f0f0f0;white-space:nowrap;text-align:left}.ri-bad{color:#b42318}.ri-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;align-items:center}.ri-summary{display:flex;gap:18px;flex-wrap:wrap;margin:6px 0 16px;color:var(--muted,#667)}.ri-summary b{color:var(--ink,#111)}`;
    document.head.appendChild(st);
  }

  function inject() {
    const nav = document.querySelector('.admin-sections');
    const anchor = document.querySelector('[data-admin-section="activity"]');
    if (!nav || !anchor) return false;
    const btn = document.createElement('button');
    btn.dataset.adminPanel = 'import'; btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = '<span class="admin-symbol" aria-hidden="true">⇪</span><strong>Import students</strong><small>Upload a roster (CSV or Excel)</small>';
    nav.insertBefore(btn, nav.children[1] || null);
    const sec = document.createElement('section');
    sec.className = 'card admin-workspace'; sec.dataset.adminSection = 'import'; sec.hidden = true;
    sec.innerHTML = `<div class="workspace-panel-head"><div><h2>Import students</h2><p class="workspace-caption">Upload your student list. When a listed student signs up with their school email, TapID links them to your university and fills in their name, major, and class automatically. Nothing they enter is overwritten, and no emails are sent.</p></div></div>
      <div class="ri-summary" id="riSummary">Loading roster…</div>
      <label class="ri-drop" id="riDrop"><input type="file" id="riFile" accept=".csv,.tsv,.txt,.xlsx,.xls" hidden><strong>Choose a CSV or Excel file</strong><span class="subtle">or drag it here. Only an email column is required.</span></label>
      <p class="workspace-caption" style="margin-top:8px"><a href="#" id="riTemplate">Download a template</a> · Any extra columns are kept as private notes for your team.</p>
      <div id="riWork" hidden>
        <h3 style="margin-top:18px">Match your columns</h3>
        <table class="ri-map"><thead><tr><th>Your column</th><th>Example</th><th>TapID field</th></tr></thead><tbody id="riMap"></tbody></table>
        <div class="ri-stats" id="riStats"></div>
        <div class="ri-prev" id="riPrev"></div>
        <div class="ri-actions"><button class="btn btn-primary" id="riImport" type="button">Import students</button><button class="btn btn-secondary" id="riReset" type="button">Choose another file</button><span id="riProgress" class="subtle" aria-live="polite"></span></div>
      </div>`;
    anchor.parentNode.insertBefore(sec, anchor);
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-admin-panel]').forEach(b => { b.classList.toggle('active', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
      document.querySelectorAll('[data-admin-section]').forEach(s => s.hidden = s.dataset.adminSection !== 'import');
      loadSummary();
    });
    wire();
    if (location.hash === '#import') btn.click();
    return true;
  }

  async function loadSummary() {
    const el = document.getElementById('riSummary');
    const { data, error } = await tapid.client.rpc('university_roster_summary');
    if (error) { el.textContent = error.message; return; }
    const t = data?.total || 0, j = data?.joined || 0;
    el.innerHTML = t ? `<span><b>${t.toLocaleString()}</b> students on your roster</span><span><b>${j.toLocaleString()}</b> on TapID (${Math.round(j / t * 100)}%)</span><span>Last import ${new Date(data.last_import).toLocaleDateString()}</span>` : '<span>No students imported yet.</span>';
  }

  function schoolDomain() {
    const s = (document.getElementById('settingsSchool')?.textContent || '').toLowerCase();
    return /polytechnic|cal poly/.test(s) ? 'calpoly.edu' : null;
  }

  function wire() {
    const drop = document.getElementById('riDrop'), file = document.getElementById('riFile');
    file.addEventListener('change', () => file.files[0] && readFile(file.files[0]));
    ['dragover', 'dragenter'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.remove('drag'); }));
    drop.addEventListener('drop', ev => ev.dataTransfer.files[0] && readFile(ev.dataTransfer.files[0]));
    document.getElementById('riReset').addEventListener('click', reset);
    document.getElementById('riImport').addEventListener('click', runImport);
    document.getElementById('riTemplate').addEventListener('click', ev => {
      ev.preventDefault();
      const csv = 'Email,First name,Last name,Major,Graduation year,Class level,Student ID\nmustang@calpoly.edu,Alex,Rivera,Civil Engineering,2027,Junior,1234567\n';
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'tapid-student-import-template.csv'; a.click();
    });
  }

  function reset() { headers = []; rows = []; prepared = null; document.getElementById('riWork').hidden = true; document.getElementById('riFile').value = ''; document.getElementById('riProgress').textContent = ''; }

  async function loadXlsx() {
    if (window.XLSX) return;
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = ok; s.onerror = () => no(new Error('Could not load the spreadsheet reader. Check your connection and try again.')); document.head.appendChild(s); });
  }

  async function readFile(f) {
    const msg = document.getElementById('message');
    try {
      await loadXlsx();
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', raw: false });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      let grid = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false, raw: false });
      grid = grid.filter(r => r.some(c => String(c).trim() !== ''));
      if (grid.length < 2) throw new Error('That file has no student rows.');
      // Header row = first row that looks like headers (has an email-like column name or no @ signs).
      let h = grid.findIndex(r => r.some(c => FIELDS[0][2].includes(norm(c))));
      if (h < 0) h = 0;
      headers = grid[h].map((c, i) => String(c).trim() || `Column ${i + 1}`);
      rows = grid.slice(h + 1).map(r => headers.map((_, i) => String(r[i] == null ? '' : r[i]).trim()));
      autoMap();
      domain = schoolDomain();
      render();
    } catch (e) { tapid.setMessage(msg, e.message || 'Could not read that file.', 'error'); }
  }

  function autoMap() {
    const used = new Set();
    mapping = headers.map((h, i) => {
      const n = norm(h);
      let f = FIELDS.find(([k, , syn]) => !used.has(k) && (syn.includes(n) || n === norm(k)));
      if (!f) f = FIELDS.find(([k, , syn]) => !used.has(k) && syn.some(s => s.length > 4 && n.includes(s)));
      // Fallback: a column whose values look like emails.
      if (!f && !used.has('email') && rows.slice(0, 20).filter(r => /@/.test(r[i])).length >= Math.min(3, rows.length)) f = FIELDS[0];
      if (f) { used.add(f[0]); return f[0]; }
      return EXTRA;
    });
  }

  function render() {
    document.getElementById('riWork').hidden = false;
    const opts = k => `<option value="${EXTRA}"${k === EXTRA ? ' selected' : ''}>Keep as private note</option><option value="${IGNORE}"${k === IGNORE ? ' selected' : ''}>Don't import</option>` + FIELDS.map(([f, l]) => `<option value="${f}"${k === f ? ' selected' : ''}>${l}</option>`).join('');
    document.getElementById('riMap').innerHTML = headers.map((h, i) => `<tr><td><strong>${esc(h)}</strong></td><td><small>${esc((rows.find(r => r[i]) || [])[i] || '')}</small></td><td><select data-col="${i}">${opts(mapping[i])}</select></td></tr>`).join('');
    document.querySelectorAll('#riMap select').forEach(s => s.addEventListener('change', () => {
      const i = +s.dataset.col, v = s.value;
      if (![EXTRA, IGNORE].includes(v)) mapping = mapping.map((m, j) => (j !== i && m === v ? EXTRA : m));
      mapping[i] = v; render();
    }));
    prepare();
  }

  function prepare() {
    const col = k => mapping.indexOf(k);
    const ec = col('email');
    const out = [], seen = new Set(); let invalid = 0, wrongDomain = 0, dupes = 0;
    const badRows = [];
    rows.forEach(r => {
      const email = ec >= 0 ? r[ec].toLowerCase().replace(/^mailto:/, '').trim() : '';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { invalid++; badRows.push([r, 'Missing or invalid email']); return; }
      if (domain && !email.endsWith('@' + domain)) { wrongDomain++; badRows.push([r, `Not an @${domain} email`]); return; }
      if (seen.has(email)) { dupes++; return; }
      seen.add(email);
      const g = k => (col(k) >= 0 ? r[col(k)] : '');
      let first = g('first_name'), last = g('last_name');
      const full = g('full_name');
      if (full && !first && !last) {
        if (full.includes(',')) { [last, first] = full.split(',').map(s => s.trim()); } else { const p = full.split(/\s+/); first = p.shift(); last = p.join(' '); }
      }
      const gy = (g('graduation_year').match(/(19|20)\d{2}/) || [])[0] || '';
      const extra = {};
      mapping.forEach((m, i) => { if (m === EXTRA && r[i]) extra[headers[i]] = r[i]; });
      out.push({ email, first_name: first, last_name: last, major: g('major'), graduation_year: gy, school_year: g('school_year'), student_number: g('student_number'), extra });
    });
    prepared = out;
    const stat = (n, l, bad) => `<div class="ri-stat"><b class="${bad && n ? 'ri-bad' : ''}">${n.toLocaleString()}</b><small>${l}</small></div>`;
    document.getElementById('riStats').innerHTML = stat(out.length, 'Ready to import') + stat(invalid, 'Missing email', true) + (domain ? stat(wrongDomain, `Not @${domain}`, true) : '') + stat(dupes, 'Duplicates removed');
    const prev = out.slice(0, 8);
    document.getElementById('riPrev').innerHTML = ec < 0
      ? '<p class="ri-bad" style="padding:12px">Choose which column has the school email.</p>'
      : `<table><thead><tr><th>Email</th><th>First</th><th>Last</th><th>Major</th><th>Grad year</th><th>Class</th><th>Student ID</th><th>Private notes</th></tr></thead><tbody>${prev.map(p => `<tr><td>${esc(p.email)}</td><td>${esc(p.first_name)}</td><td>${esc(p.last_name)}</td><td>${esc(p.major)}</td><td>${esc(p.graduation_year)}</td><td>${esc(p.school_year)}</td><td>${esc(p.student_number)}</td><td>${esc(Object.keys(p.extra).length ? Object.keys(p.extra).length + ' fields' : '')}</td></tr>`).join('')}${badRows.slice(0, 3).map(([r, why]) => `<tr><td colspan="8" class="ri-bad">Skipped: ${esc(why)} (${esc(r.filter(Boolean).slice(0, 3).join(', '))})</td></tr>`).join('')}</tbody></table>${out.length > 8 ? `<p class="subtle" style="padding:8px 10px;margin:0">Showing 8 of ${out.length.toLocaleString()}.</p>` : ''}`;
    const b = document.getElementById('riImport');
    b.disabled = !out.length; b.textContent = out.length ? `Import ${out.length.toLocaleString()} student${out.length === 1 ? '' : 's'}` : 'Import students';
  }

  async function runImport() {
    if (!prepared?.length) return;
    const msg = document.getElementById('message'), btn = document.getElementById('riImport'), prog = document.getElementById('riProgress');
    btn.disabled = true;
    const total = { added: 0, updated: 0, already_on_tapid: 0, skipped: 0 };
    try {
      for (let i = 0; i < prepared.length; i += 500) {
        prog.textContent = `Importing ${Math.min(i + 500, prepared.length).toLocaleString()} of ${prepared.length.toLocaleString()}…`;
        const { data, error } = await tapid.client.rpc('university_import_roster', { p_rows: prepared.slice(i, i + 500) });
        if (error) throw error;
        Object.keys(total).forEach(k => total[k] += data[k] || 0);
      }
      prog.textContent = '';
      tapid.setMessage(msg, `Imported: ${total.added.toLocaleString()} new, ${total.updated.toLocaleString()} updated. ${total.already_on_tapid.toLocaleString()} already have TapID accounts and were linked.`, 'success');
      reset(); loadSummary();
    } catch (e) {
      prog.textContent = '';
      tapid.setMessage(msg, (e.message || 'Import failed.') + (total.added + total.updated ? ` ${total.added + total.updated} students were saved before the error.` : ''), 'error');
      btn.disabled = false;
    }
  }

  css();
  if (!inject()) document.addEventListener('DOMContentLoaded', inject);
})();
