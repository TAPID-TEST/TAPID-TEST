// University Administration → Import students / Import employers.
// Accepts CSV or Excel with any columns. Known columns are matched automatically and anything else
// is kept as private notes visible only to the university.
(function () {
  const EXTRA = '__extra', IGNORE = '__ignore';
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isEmail = e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
  const cleanEmail = e => String(e || '').toLowerCase().replace(/^mailto:/, '').trim();
  const splitName = full => { if (!full) return ['', '']; if (full.includes(',')) { const [l, f] = full.split(',').map(x => x.trim()); return [f || '', l || '']; } const p = full.trim().split(/\s+/); return [p.shift() || '', p.join(' ')]; };
  const list = (v, re) => String(v || '').split(re).map(x => x.trim()).filter(Boolean);
  const url = v => { v = String(v || '').trim(); if (!v) return ''; return /^https?:\/\//i.test(v) ? v : (/^[\w-]+(\.[\w-]+)+/.test(v) ? 'https://' + v : ''); };
  const schoolDomain = () => /polytechnic|cal poly/.test((document.getElementById('settingsSchool')?.textContent || '').toLowerCase()) ? 'calpoly.edu' : null;

  const STUDENTS = {
    key: 'import', kind: 'students', listTitle: 'Students on your roster', id: 'ri', symbol: '<i class="fa-solid fa-file-arrow-up"></i>', title: 'Your student roster', small: 'Import or update your list of students, and see who is on it', noun: 'student',
    caption: 'Upload your student list. When a listed student signs up with their school email, TapID links them to your university and fills in their name, major, and class automatically. Nothing they enter is overwritten, and no emails are sent.',
    hint: 'Only an email column is required.', needs: 'email', needsMsg: 'Choose which column has the school email.',
    rpc: 'university_import_roster', summaryRpc: 'university_roster_summary',
    template: ['tapid-student-import-template.csv', 'Email,First name,Last name,Major,Graduation year,Class level,Student ID\nmustang@calpoly.edu,Alex,Rivera,Civil Engineering,2027,Junior,1234567\n'],
    fields: [
      ['email', 'School email', ['email', 'e-mail', 'emailaddress', 'schoolemail', 'universityemail', 'studentemail', 'calpolyemail', 'campusemail']],
      ['full_name', 'Full name', ['name', 'fullname', 'studentname', 'preferredname']],
      ['first_name', 'First name', ['first', 'firstname', 'givenname', 'fname', 'preferredfirstname']],
      ['last_name', 'Last name', ['last', 'lastname', 'surname', 'familyname', 'lname']],
      ['major', 'Major', ['major', 'program', 'degreeprogram', 'primarymajor', 'majorname', 'plan', 'academicplan']],
      ['graduation_year', 'Graduation year', ['gradyear', 'graduationyear', 'classof', 'expectedgraduation', 'expectedgraduationyear', 'graduation', 'anticipatedgraduation']],
      ['school_year', 'Class level', ['year', 'classlevel', 'level', 'classstanding', 'standing', 'schoolyear', 'class', 'academiclevel']],
      ['student_number', 'Student ID', ['id', 'studentid', 'emplid', 'studentnumber', 'universityid', 'idnumber']]
    ],
    build(g, extra, ctx) {
      const email = cleanEmail(g('email'));
      if (!isEmail(email)) return { skip: 'Missing or invalid email', bucket: 'Missing email' };
      if (ctx.domain && !email.endsWith('@' + ctx.domain)) return { skip: `Not an @${ctx.domain} email`, bucket: `Not @${ctx.domain}` };
      let first = g('first_name'), last = g('last_name');
      if (g('full_name') && !first && !last) [first, last] = splitName(g('full_name'));
      return { key: email, row: { email, first_name: first, last_name: last, major: g('major'), graduation_year: (g('graduation_year').match(/(19|20)\d{2}/) || [])[0] || '', school_year: g('school_year'), student_number: g('student_number'), extra } };
    },
    buckets: ctx => ['Missing email'].concat(ctx.domain ? [`Not @${ctx.domain}`] : []),
    preview: [['Email', 'email'], ['First', 'first_name'], ['Last', 'last_name'], ['Major', 'major'], ['Grad year', 'graduation_year'], ['Class', 'school_year'], ['Student ID', 'student_number']],
    summary: d => (d?.total ? `<span><b>${d.total.toLocaleString()}</b> students on your roster</span><span><b>${(d.joined || 0).toLocaleString()}</b> on TapID (${Math.round((d.joined || 0) / d.total * 100)}%)</span><span>Last import ${new Date(d.last_import).toLocaleDateString()}</span>` : '<span>No students imported yet.</span>'),
    done: t => `Imported: ${t.added.toLocaleString()} new, ${t.updated.toLocaleString()} updated. ${(t.already_on_tapid || 0).toLocaleString()} already have TapID accounts and were linked.`
  };

  const EMPLOYERS = {
    key: 'import-employers', kind: 'employers', listTitle: 'Employers on your list', id: 'rie', symbol: '<i class="fa-solid fa-file-arrow-up"></i>', title: 'Your employer list', small: 'Import the companies you expect at your fairs', noun: 'employer contact',
    caption: 'Upload your employer and recruiter list. When a listed recruiter signs up with the same work email, they are approved for your university automatically and their company details are filled in. Recruiters who are not on the list still go through Approvals. No emails are sent.',
    hint: 'Only a company name is required. Add a recruiter email to pre-approve that person.', needs: 'company_name', needsMsg: 'Choose which column has the company name.',
    rpc: 'university_import_employers', summaryRpc: 'university_employer_roster_summary',
    template: ['tapid-employer-import-template.csv', 'Company,Contact first name,Contact last name,Contact email,Title,Phone,Website,Careers page,Industry,Location,Company size,Majors recruited,Position types,Description\nGranite Construction,Jordan,Lee,jlee@example.com,University Recruiter,805-555-0100,example.com,example.com/careers,Construction; Civil Engineering,"Watsonville, CA",1000+,Civil Engineering; Construction Management,Internship; Full-time,Heavy civil contractor\n'],
    fields: [
      ['company_name', 'Company name', ['company', 'companyname', 'employer', 'employername', 'organization', 'organizationname', 'org', 'account', 'accountname', 'business', 'firm']],
      ['recruiter_email', 'Recruiter email', ['email', 'e-mail', 'emailaddress', 'contactemail', 'recruiteremail', 'workemail', 'primaryemail', 'primarycontactemail', 'representativeemail']],
      ['full_name', 'Contact full name', ['name', 'contact', 'contactname', 'fullname', 'recruiter', 'recruitername', 'primarycontact', 'representative', 'representativename']],
      ['first_name', 'Contact first name', ['first', 'firstname', 'contactfirstname', 'givenname', 'fname']],
      ['last_name', 'Contact last name', ['last', 'lastname', 'contactlastname', 'surname', 'lname']],
      ['title', 'Job title', ['title', 'jobtitle', 'position', 'role', 'contacttitle']],
      ['phone', 'Phone', ['phone', 'phonenumber', 'telephone', 'mobile', 'cell', 'contactphone', 'workphone']],
      ['website', 'Company website', ['website', 'url', 'companywebsite', 'web', 'site', 'homepage', 'companyurl', 'domain']],
      ['careers_url', 'Careers page', ['careers', 'careersurl', 'careerspage', 'careersite', 'jobsurl', 'jobspage', 'applyurl', 'jobboard']],
      ['industries', 'Industry', ['industry', 'industries', 'sector', 'field', 'employerindustry']],
      ['locations', 'Location', ['location', 'locations', 'headquarters', 'hq', 'office', 'offices', 'address', 'officelocations', 'worklocations']],
      ['city', 'City', ['city', 'town']],
      ['state', 'State / region', ['state', 'province', 'region', 'stateprovince']],
      ['employee_size', 'Company size', ['size', 'companysize', 'employees', 'employeecount', 'numberofemployees', 'employeesize', 'headcount']],
      ['recruiting_majors', 'Majors recruited', ['majors', 'majorsrecruited', 'recruitingmajors', 'targetmajors', 'majorssought', 'desiredmajors', 'disciplines']],
      ['opportunities', 'Position types', ['positiontypes', 'positions', 'opportunities', 'jobtypes', 'jobtype', 'positiontype', 'hiringfor', 'employmenttype', 'opportunitytypes', 'roles']],
      ['description', 'Company description', ['description', 'about', 'companydescription', 'overview', 'bio', 'summary', 'aboutus']]
    ],
    build(g, extra) {
      const company = g('company_name').replace(/\s+/g, ' ').trim();
      if (!company) return { skip: 'Missing company name', bucket: 'Missing company' };
      let email = cleanEmail(g('recruiter_email')); let note = '';
      if (email && !isEmail(email)) { email = ''; note = 'email'; }
      let name = [g('first_name'), g('last_name')].filter(Boolean).join(' ') || (g('full_name').includes(',') ? splitName(g('full_name')).join(' ').trim() : g('full_name'));
      const locs = list(g('locations'), /[;|\n]/); const cs = [g('city'), g('state')].filter(Boolean).join(', '); if (cs && !locs.length) locs.push(cs);
      return { key: company.toLowerCase() + '|' + email, noContact: !email, row: { company_name: company, recruiter_email: email, recruiter_name: name, title: g('title'), phone: g('phone'), website: url(g('website')), careers_url: url(g('careers_url')), industries: list(g('industries'), /[;|,\/\n]/), locations: locs, employee_size: g('employee_size'), recruiting_majors: list(g('recruiting_majors'), /[;|,\n]/), opportunities: list(g('opportunities'), /[;|,\/\n]/), description: g('description').slice(0, 2000), extra } };
    },
    buckets: () => ['Missing company'],
    extraStat: out => [out.filter(o => !o.recruiter_email).length, 'Without a recruiter email'],
    preview: [['Company', 'company_name'], ['Recruiter email', 'recruiter_email'], ['Contact', 'recruiter_name'], ['Title', 'title'], ['Phone', 'phone'], ['Website', 'website'], ['Industry', 'industries'], ['Location', 'locations'], ['Size', 'employee_size'], ['Majors', 'recruiting_majors'], ['Positions', 'opportunities']],
    summary: d => (d?.companies ? `<span><b>${d.companies.toLocaleString()}</b> companies on your list</span><span><b>${(d.contacts || 0).toLocaleString()}</b> recruiter emails</span><span><b>${(d.joined || 0).toLocaleString()}</b> on TapID</span><span>Last import ${new Date(d.last_import).toLocaleDateString()}</span>` : '<span>No employers imported yet.</span>'),
    done: t => `Imported: ${t.added.toLocaleString()} new, ${t.updated.toLocaleString()} updated. ${(t.approved_now || 0).toLocaleString()} waiting recruiter${t.approved_now === 1 ? ' was' : 's were'} approved.`
  };

  function css() {
    const st = document.createElement('style');
    st.textContent = `.ri-drop{display:block;border:1.5px dashed var(--line,#d6ddd6);border-radius:14px;padding:22px;text-align:center;background:#fbfcfb;cursor:pointer}.ri-drop.drag{border-color:var(--green,#0f4d38);background:#f1f7f3}.ri-drop strong{display:block;margin-bottom:4px}.ri-stats{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}.ri-stat{flex:1;min-width:120px;border:1px solid var(--line,#e3e8e3);border-radius:12px;padding:10px 12px}.ri-stat b{display:block;font-size:1.3rem}.ri-stat small{color:var(--muted,#667)}.ri-map{width:100%;border-collapse:collapse;margin:8px 0 14px;font-size:.92rem}.ri-map td,.ri-map th{padding:6px 8px;border-bottom:1px solid var(--line,#eee);text-align:left;vertical-align:middle}.ri-map select{width:100%}.ri-map small{color:var(--muted,#667)}.ri-prev{overflow:auto;max-height:260px;border:1px solid var(--line,#eee);border-radius:10px}.ri-prev table{border-collapse:collapse;font-size:.85rem;min-width:100%}.ri-prev td,.ri-prev th{padding:6px 8px;border-bottom:1px solid #f0f0f0;white-space:nowrap;text-align:left;max-width:220px;overflow:hidden;text-overflow:ellipsis}.ri-bad{color:#b42318}.ri-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;align-items:center}.ri-summary{display:flex;gap:18px;flex-wrap:wrap;margin:6px 0 16px;color:var(--muted,#667)}.ri-summary b{color:var(--ink,#111)}.ri-list{margin-top:26px;border-top:1px solid var(--line,#e3e8e3);padding-top:18px}.ri-list-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap}.ri-list-head h3{margin:0}.ri-list-bar{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:12px 0}.ri-list-bar input[type=search]{flex:1;min-width:180px;padding:9px 12px;border:1px solid var(--line,#d6ddd6);border-radius:10px;font:inherit}.ri-check{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}.ri-rows{max-height:420px}.ri-on{color:#1d6b3e;font-weight:700}.ri-danger{background:#b42318!important;border-color:#b42318!important;color:#fff!important}`;
    document.head.appendChild(st);
  }

  async function loadXlsx() {
    if (window.XLSX) return;
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js'; s.onload = ok; s.onerror = () => no(new Error('Could not load the spreadsheet reader. Check your connection and try again.')); document.head.appendChild(s); });
  }

  function importer(cfg, after) {
    const nav = document.querySelector('.admin-sections');
    const anchor = document.querySelector('[data-admin-section="activity"]');
    if (!nav || !anchor) return null;
    const $ = n => document.getElementById(cfg.id + n);
    let headers = [], rows = [], mapping = [], prepared = null;
    const ctx = { domain: null };
    const msg = () => document.getElementById('message');

    const btn = document.createElement('button');
    btn.dataset.adminPanel = cfg.key; btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = `<span class="admin-symbol" aria-hidden="true">${cfg.symbol}</span><strong>${cfg.title}</strong><small>${cfg.small}</small>`;
    nav.insertBefore(btn, after ? after.nextSibling : nav.children[1] || null);
    const sec = document.createElement('section');
    sec.className = 'card admin-workspace'; sec.dataset.adminSection = cfg.key; sec.hidden = true;
    sec.innerHTML = `<div class="workspace-panel-head"><div><h2>${cfg.title}</h2><p class="workspace-caption">${cfg.caption}</p></div></div>
      <div class="ri-summary" id="${cfg.id}Summary">Loading…</div>
      <label class="ri-drop" id="${cfg.id}Drop"><input type="file" id="${cfg.id}File" accept=".csv,.tsv,.txt,.xlsx,.xls" hidden><strong>Choose a CSV or Excel file</strong><span class="subtle">or drag it here. ${cfg.hint}</span></label>
      <p class="workspace-caption" style="margin-top:8px"><a href="#" id="${cfg.id}Template">Download a template</a> · Any extra columns are kept as private notes for your team.</p>
      <div id="${cfg.id}Work" hidden>
        <h3 style="margin-top:18px">Match your columns</h3>
        <table class="ri-map"><thead><tr><th>Your column</th><th>Example</th><th>TapID field</th></tr></thead><tbody id="${cfg.id}Map"></tbody></table>
        <div class="ri-stats" id="${cfg.id}Stats"></div>
        <div class="ri-prev" id="${cfg.id}Prev"></div>
        <div class="ri-actions"><button class="btn btn-primary" id="${cfg.id}Import" type="button">Import</button><button class="btn btn-secondary" id="${cfg.id}Reset" type="button">Choose another file</button><span id="${cfg.id}Progress" class="subtle" aria-live="polite"></span></div>
      </div>
      <div class="ri-list" id="${cfg.id}ListWrap" hidden>
        <div class="ri-list-head"><h3>${cfg.listTitle}</h3><span class="subtle" id="${cfg.id}ListCount"></span></div>
        <div class="ri-list-bar"><input type="search" id="${cfg.id}ListSearch" placeholder="Search name or email" aria-label="Search the list"><label class="ri-check"><input type="checkbox" id="${cfg.id}ListWaiting"> Not on TapID yet</label><button class="btn btn-secondary" id="${cfg.id}ListRemove" type="button" disabled>Remove selected</button></div>
        <div class="ri-prev ri-rows"><table><thead><tr><th><input type="checkbox" id="${cfg.id}ListAll" aria-label="Select all shown"></th><th>${cfg.kind === 'students' ? 'Name' : 'Company'}</th><th>Email</th><th>${cfg.kind === 'students' ? 'Major and class' : 'Contact'}</th><th>Status</th><th>Imported</th></tr></thead><tbody id="${cfg.id}ListBody"></tbody></table></div>
        <div class="ri-actions"><button class="btn btn-secondary" id="${cfg.id}ListMore" type="button" hidden>Show more</button><span class="subtle">Removing someone only takes them off this list. It never deletes a TapID account.</span></div>
      </div>`;
    anchor.parentNode.insertBefore(sec, anchor);

    async function loadSummary() {
      const { data, error } = await tapid.client.rpc(cfg.summaryRpc);
      $('Summary')[error ? 'textContent' : 'innerHTML'] = error ? error.message : cfg.summary(data);
    }
    const L = { rows: [], total: 0, sel: new Set(), t: 0 };
    async function loadList(more) {
      const { data, error } = await tapid.client.rpc('university_roster_list', { p_kind: cfg.kind, p_search: $('ListSearch').value.trim() || null, p_only_waiting: $('ListWaiting').checked, p_limit: 50, p_offset: more ? L.rows.length : 0 });
      if (error) { $('ListCount').textContent = error.message; return; }
      L.rows = more ? L.rows.concat(data.rows || []) : (data.rows || []); L.total = data.total || 0;
      if (!more) L.sel.clear();
      const filtered = $('ListSearch').value.trim() || $('ListWaiting').checked;
      $('ListWrap').hidden = !L.total && !filtered;
      drawList();
    }
    function drawList() {
      $('ListCount').textContent = L.total ? `Showing ${L.rows.length.toLocaleString()} of ${L.total.toLocaleString()}` : 'No matches';
      $('ListBody').innerHTML = L.rows.map(r => `<tr><td><input type="checkbox" data-rid="${r.id}" ${L.sel.has(r.id) ? 'checked' : ''} aria-label="Select ${esc(r.name || r.email || '')}"></td><td>${esc(r.name || '—')}</td><td>${esc(r.email || '—')}</td><td>${esc(r.detail || '—')}</td><td>${r.joined ? '<span class="ri-on">On TapID</span>' : '<span class="subtle">Not yet</span>'}</td><td>${new Date(r.imported_at).toLocaleDateString()}</td></tr>`).join('');
      $('ListMore').hidden = L.rows.length >= L.total;
      $('ListAll').checked = L.rows.length > 0 && L.rows.every(r => L.sel.has(r.id));
      const b = $('ListRemove'); delete b.dataset.armed; b.classList.remove('ri-danger'); b.disabled = !L.sel.size; b.textContent = L.sel.size ? `Remove ${L.sel.size} selected` : 'Remove selected';
    }
    async function removeSelected() {
      const ids = [...L.sel]; if (!ids.length) return;
      const b0 = $('ListRemove');
      if (!b0.dataset.armed) { b0.dataset.armed = '1'; b0.textContent = `Confirm: remove ${ids.length} from the list`; b0.classList.add('ri-danger'); clearTimeout(L.arm); L.arm = setTimeout(() => { delete b0.dataset.armed; b0.classList.remove('ri-danger'); drawList(); }, 5000); return; }
      clearTimeout(L.arm); delete b0.dataset.armed; b0.classList.remove('ri-danger');
      const b = $('ListRemove'); b.disabled = true;
      const { data, error } = await tapid.client.rpc('university_roster_remove', { p_kind: cfg.kind, p_ids: ids });
      if (error) { tapid.setMessage(msg(), error.message, 'error'); b.disabled = false; return; }
      tapid.setMessage(msg(), `Removed ${data} ${cfg.noun}${data === 1 ? '' : 's'} from the list.`, 'success');
      loadSummary(); loadList();
    }
    function reset() { headers = []; rows = []; prepared = null; $('Work').hidden = true; $('File').value = ''; $('Progress').textContent = ''; }

    async function readFile(f) {
      try {
        await loadXlsx();
        const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', raw: false });
        let grid = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', blankrows: false, raw: false });
        grid = grid.filter(r => r.some(c => String(c).trim() !== ''));
        if (grid.length < 2) throw new Error('That file has no rows to import.');
        const all = cfg.fields.flatMap(f => f[2]);
        // Header row = the early row with the most recognizable column names (skips title rows above it).
        let h = 0, best = 0;
        grid.slice(0, 15).forEach((r, i) => { const n = r.filter(c => all.includes(norm(c))).length; if (n > best) { best = n; h = i; } });
        headers = grid[h].map((c, i) => String(c).trim() || `Column ${i + 1}`);
        rows = grid.slice(h + 1).map(r => headers.map((_, i) => String(r[i] == null ? '' : r[i]).trim()));
        autoMap(); ctx.domain = schoolDomain(); render();
      } catch (e) { tapid.setMessage(msg(), e.message || 'Could not read that file.', 'error'); }
    }

    function autoMap() {
      const used = new Set();
      const take = f => { used.add(f[0]); return f[0]; };
      mapping = headers.map(h => { const n = norm(h); const f = cfg.fields.find(([k, , syn]) => !used.has(k) && (syn.includes(n) || n === norm(k))); return f ? take(f) : null; });
      mapping = mapping.map((m, i) => {
        if (m) return m;
        const n = norm(headers[i]);
        let f = cfg.fields.find(([k, , syn]) => !used.has(k) && syn.some(s => s.length > 4 && n.includes(s)));
        const emailField = cfg.fields.find(x => /email/.test(x[0]));
        if (!f && emailField && !used.has(emailField[0]) && rows.slice(0, 20).filter(r => /@/.test(r[i])).length >= Math.min(3, rows.length)) f = emailField;
        return f ? take(f) : EXTRA;
      });
    }

    function render() {
      $('Work').hidden = false;
      const opts = k => `<option value="${EXTRA}"${k === EXTRA ? ' selected' : ''}>Keep as private note</option><option value="${IGNORE}"${k === IGNORE ? ' selected' : ''}>Don't import</option>` + cfg.fields.map(([f, l]) => `<option value="${f}"${k === f ? ' selected' : ''}>${l}</option>`).join('');
      $('Map').innerHTML = headers.map((h, i) => `<tr><td><strong>${esc(h)}</strong></td><td><small>${esc(((rows.find(r => r[i]) || [])[i] || '').slice(0, 60))}</small></td><td><select data-col="${i}">${opts(mapping[i])}</select></td></tr>`).join('');
      $('Map').querySelectorAll('select').forEach(s => s.addEventListener('change', () => {
        const i = +s.dataset.col, v = s.value;
        if (![EXTRA, IGNORE].includes(v)) mapping = mapping.map((m, j) => (j !== i && m === v ? EXTRA : m));
        mapping[i] = v; render();
      }));
      prepare();
    }

    function prepare() {
      const col = k => mapping.indexOf(k);
      const out = [], seen = new Set(), counts = {}, bad = []; let dupes = 0;
      rows.forEach(r => {
        const g = k => (col(k) >= 0 ? r[col(k)] : '');
        const extra = {};
        mapping.forEach((m, i) => { if (m === EXTRA && r[i]) extra[headers[i]] = r[i]; });
        const res = cfg.build(g, extra, ctx);
        if (res.skip) { counts[res.bucket] = (counts[res.bucket] || 0) + 1; bad.push([r, res.skip]); return; }
        if (seen.has(res.key)) { dupes++; return; }
        seen.add(res.key); out.push(res.row);
      });
      prepared = out;
      const stat = (n, l, isBad) => `<div class="ri-stat"><b class="${isBad && n ? 'ri-bad' : ''}">${n.toLocaleString()}</b><small>${l}</small></div>`;
      const ex = cfg.extraStat ? cfg.extraStat(out) : null;
      $('Stats').innerHTML = stat(out.length, 'Ready to import') + cfg.buckets(ctx).map(b => stat(counts[b] || 0, b, true)).join('') + (ex ? stat(ex[0], ex[1]) : '') + stat(dupes, 'Duplicates removed');
      const cell = v => esc(Array.isArray(v) ? v.join(', ') : v);
      $('Prev').innerHTML = col(cfg.needs) < 0
        ? `<p class="ri-bad" style="padding:12px">${cfg.needsMsg}</p>`
        : `<table><thead><tr>${cfg.preview.map(p => `<th>${p[0]}</th>`).join('')}<th>Private notes</th></tr></thead><tbody>${out.slice(0, 8).map(p => `<tr>${cfg.preview.map(c => `<td>${cell(p[c[1]])}</td>`).join('')}<td>${Object.keys(p.extra).length ? Object.keys(p.extra).length + (Object.keys(p.extra).length === 1 ? ' field' : ' fields') : ''}</td></tr>`).join('')}${bad.slice(0, 3).map(([r, why]) => `<tr><td colspan="${cfg.preview.length + 1}" class="ri-bad">Skipped: ${esc(why)} (${esc(r.filter(Boolean).slice(0, 3).join(', '))})</td></tr>`).join('')}</tbody></table>${out.length > 8 ? `<p class="subtle" style="padding:8px 10px;margin:0">Showing 8 of ${out.length.toLocaleString()}.</p>` : ''}`;
      const b = $('Import');
      b.disabled = !out.length; b.textContent = out.length ? `Import ${out.length.toLocaleString()} ${cfg.noun}${out.length === 1 ? '' : 's'}` : 'Import';
    }

    async function runImport() {
      if (!prepared?.length) return;
      const b = $('Import'), prog = $('Progress'); b.disabled = true;
      const total = { added: 0, updated: 0 };
      try {
        for (let i = 0; i < prepared.length; i += 500) {
          prog.textContent = `Importing ${Math.min(i + 500, prepared.length).toLocaleString()} of ${prepared.length.toLocaleString()}…`;
          const { data, error } = await tapid.client.rpc(cfg.rpc, { p_rows: prepared.slice(i, i + 500) });
          if (error) throw error;
          Object.keys(data || {}).forEach(k => total[k] = (total[k] || 0) + (data[k] || 0));
        }
        prog.textContent = '';
        tapid.setMessage(msg(), cfg.done(total), 'success');
        reset(); loadSummary(); loadList();
      } catch (e) {
        prog.textContent = '';
        tapid.setMessage(msg(), (e.message || 'Import failed.') + (total.added + total.updated ? ` ${total.added + total.updated} rows were saved before the error.` : ''), 'error');
        b.disabled = false;
      }
    }

    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-admin-panel]').forEach(x => { x.classList.toggle('active', x === btn); x.setAttribute('aria-pressed', String(x === btn)); });
      document.querySelectorAll('[data-admin-section]').forEach(s => s.hidden = s.dataset.adminSection !== cfg.key);
      loadSummary(); loadList();
      sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    const drop = $('Drop'), file = $('File');
    file.addEventListener('change', () => file.files[0] && readFile(file.files[0]));
    ['dragover', 'dragenter'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.remove('drag'); }));
    drop.addEventListener('drop', ev => ev.dataTransfer.files[0] && readFile(ev.dataTransfer.files[0]));
    $('Reset').addEventListener('click', reset);
    $('ListSearch').addEventListener('input', () => { clearTimeout(L.t); L.t = setTimeout(() => loadList(), 250); });
    $('ListWaiting').addEventListener('change', () => loadList());
    $('ListMore').addEventListener('click', () => loadList(true));
    $('ListRemove').addEventListener('click', removeSelected);
    $('ListAll').addEventListener('change', ev => { L.rows.forEach(r => ev.target.checked ? L.sel.add(r.id) : L.sel.delete(r.id)); drawList(); });
    $('ListBody').addEventListener('change', ev => { const id = Number(ev.target.dataset.rid); if (!id) return; ev.target.checked ? L.sel.add(id) : L.sel.delete(id); drawList(); });
    $('Import').addEventListener('click', runImport);
    $('Template').addEventListener('click', ev => { ev.preventDefault(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([cfg.template[1]], { type: 'text/csv' })); a.download = cfg.template[0]; a.click(); });
    if (location.hash === '#' + cfg.key) btn.click();
    return btn;
  }

  function start() {
    if (document.querySelector('[data-admin-panel="import"]')) return true;
    const s = importer(STUDENTS);
    if (!s) return false;
    importer(EMPLOYERS, s);
    return true;
  }
  css();
  if (!start()) document.addEventListener('DOMContentLoaded', start);
})();
