const app = document.querySelector('#app');

const state = {
  accounts: [],
  selectedId: 'ACC-10001',
  query: '',
  submittedQuery: '',
  notFound: '',
  intentMessage: '',
  priority: 'all',
  domain: 'all',
  sort: 'rank-asc',
  hidePaid: false,
  loadedAt: null,
};

const normalise = (value) => String(value ?? '').trim().toLowerCase();
const titleCase = (value) => String(value || '').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character]));
const parseNumber = (value, fallback = 0) => {
  const parsed = Number.parseFloat(String(value ?? '').replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : fallback;
};
const isTrue = (value) => ['true', '1', 'yes', 'y'].includes(normalise(value));

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const next = text[index + 1];
    if (character === '"' && quoted && next === '"') { cell += '"'; index += 1; continue; }
    if (character === '"') { quoted = !quoted; continue; }
    if (character === ',' && !quoted) { row.push(cell); cell = ''; continue; }
    if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && next === '\n') index += 1;
      row.push(cell); cell = '';
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      continue;
    }
    cell += character;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  if (!rows.length) return [];
  const headers = rows.shift().map((header) => normalise(header));
  return rows.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])));
}

function bandForScore(score) {
  if (score >= 80) return 'Call now';
  if (score >= 50) return 'Call this week';
  return 'Nurture';
}

function bandClass(band) {
  if (band === 'Call now') return 'band-now';
  if (band === 'Call this week') return 'band-week';
  return 'band-nurture';
}

async function loadCsv(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path} (${response.status})`);
  return parseCsv(await response.text());
}

function normaliseAccount(row, paidIds) {
  const score = Math.max(0, Math.min(100, Math.round(parseNumber(row.score))));
  const id = String(row.account_id || row.id || '').trim();
  const reason = String(row.reason || row.one_line_reason || '').trim() || 'No call reason supplied.';
  return {
    id,
    name: String(row.account_name || row.name || row.workspace_name || id).trim(),
    rank: Math.max(1, Math.round(parseNumber(row.rank, 0))),
    score,
    band: bandForScore(score),
    reason,
    domain: String(row.domain_type || row.domain || 'other').trim() || 'other',
    paid: paidIds.has(normalise(id)) || isTrue(row.converted_to_paid),
  };
}

function findExactAccount(value) {
  const query = normalise(value);
  return state.accounts.find((account) => normalise(account.id) === query || normalise(account.name) === query);
}

function getFilteredAccounts() {
  const query = normalise(state.query);
  let accounts = state.accounts.filter((account) => {
    const matchesQuery = !query || [account.id, account.name, account.domain, account.reason].some((field) => normalise(field).includes(query));
    const matchesPriority = state.priority === 'all' || account.band === state.priority;
    const matchesDomain = state.domain === 'all' || account.domain === state.domain;
    const matchesPaid = !state.hidePaid || !account.paid;
    return matchesQuery && matchesPriority && matchesDomain && matchesPaid;
  });
  accounts = [...accounts].sort((a, b) => {
    if (state.sort === 'score-desc') return b.score - a.score || a.rank - b.rank;
    if (state.sort === 'name-asc') return a.name.localeCompare(b.name);
    return a.rank - b.rank;
  });
  return accounts;
}

function accountBrief() {
  return state.accounts.find((account) => account.id === state.selectedId) || null;
}

function interpretIntent(rawQuery) {
  const query = normalise(rawQuery);
  const asksForSchool = query.includes('university') || query.includes('k12_school') || query.includes('k12 school') || query.includes('student sign-up');
  const asksForHighest = query.includes('highest') || query.includes('top') || query.includes('best');
  if (!asksForSchool || !asksForHighest) return null;
  const schoolAccounts = state.accounts.filter((account) => ['university', 'k12_school'].includes(normalise(account.domain)));
  return [...schoolAccounts].sort((a, b) => a.rank - b.rank)[0] || null;
}

function renderStats() {
  const callNow = state.accounts.filter((account) => account.band === 'Call now').length;
  const paid = state.accounts.filter((account) => account.paid).length;
  return `<section class="stats" aria-label="Queue summary">
    <div class="stat"><div class="stat-value">${state.accounts.length.toLocaleString()}</div><div class="stat-label">Accounts loaded</div><div class="stat-note">Full ranked list</div></div>
    <div class="stat"><div class="stat-value">${callNow.toLocaleString()}</div><div class="stat-label">Call now</div><div class="stat-note">Score 80–100</div></div>
    <div class="stat"><div class="stat-value">${paid.toLocaleString()}</div><div class="stat-label">Already paying</div><div class="stat-note">Joined from Notion flags</div></div>
    <div class="stat"><div class="stat-value">${state.loadedAt ? state.loadedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</div><div class="stat-label">Loaded locally</div><div class="stat-note">CSV adapter active</div></div>
  </section>`;
}

function renderSearch() {
  const feedback = state.notFound
    ? `<div class="message" role="alert">No account matched <strong>${escapeHtml(state.notFound)}</strong>. The account is not in this list. Try its full name or an <code>ACC-#####</code> ID.</div>`
    : state.intentMessage
      ? `<div class="message success" role="status">${escapeHtml(state.intentMessage)}</div>`
      : '';
  return `<section class="search-panel" aria-label="Account lookup">
    <div class="search-label"><span>Find an account</span><span>Searches ID, name, domain, and reason</span></div>
    <div class="search-row">
      <div class="search-input-wrap"><span class="search-icon" aria-hidden="true">⌕</span><input id="search-input" class="search-input" type="search" autocomplete="off" value="${escapeHtml(state.query)}" placeholder="Try ACC-10001, Northstar University, or an account name" aria-label="Search accounts by ID or name" /></div>
      <button id="search-button" class="primary-btn" type="button">Look up</button>
    </div>
    <div class="intent-row"><span>Quick intent:</span><button class="intent-chip" data-intent="highest-ranked university or k12_school">Highest-ranked university / K-12</button><span>Whitespace and case are ignored.</span></div>
    ${feedback}
  </section>`;
}

function renderControls() {
  const domains = [...new Set(state.accounts.map((account) => account.domain))].sort((a, b) => a.localeCompare(b));
  const priorityButtons = ['all', 'Call now', 'Call this week', 'Nurture'].map((priority) => `<button type="button" class="${state.priority === priority ? 'active' : ''}" data-priority="${escapeHtml(priority)}">${priority === 'all' ? 'All accounts' : priority}</button>`).join('');
  const domainOptions = ['<option value="all">All domain types</option>', ...domains.map((domain) => `<option value="${escapeHtml(domain)}" ${state.domain === domain ? 'selected' : ''}>${escapeHtml(titleCase(domain))}</option>`)].join('');
  return `<div class="controls" aria-label="Queue filters"><div class="segmented">${priorityButtons}</div><label class="toggle-control"><input id="hide-paid" type="checkbox" ${state.hidePaid ? 'checked' : ''} /><span>Hide paying customers</span></label><select id="domain-filter" class="control-select" aria-label="Filter by domain type">${domainOptions}</select><select id="sort-filter" class="control-select" aria-label="Sort accounts"><option value="rank-asc" ${state.sort === 'rank-asc' ? 'selected' : ''}>Sort: rank</option><option value="score-desc" ${state.sort === 'score-desc' ? 'selected' : ''}>Sort: score high to low</option><option value="name-asc" ${state.sort === 'name-asc' ? 'selected' : ''}>Sort: account name</option></select></div>`;
}

function renderTable(accounts) {
  const rows = accounts.map((account) => `<tr class="${account.id === state.selectedId ? 'selected' : ''}" data-account-id="${escapeHtml(account.id)}" tabindex="0" aria-label="Select ${escapeHtml(account.name)}">
    <td class="rank">${account.rank}</td>
    <td><div class="account-name">${escapeHtml(account.name)}</div><div class="account-id">${escapeHtml(account.id)}</div></td>
    <td class="domain">${escapeHtml(titleCase(account.domain))}</td>
    <td class="score">${account.score}</td>
    <td><span class="band ${bandClass(account.band)}">${escapeHtml(account.band)}</span>${account.paid ? '<div class="paid-badge">Paid customer</div>' : ''}</td>
    <td class="reason">${escapeHtml(account.reason)}</td>
  </tr>`).join('');
  return `<div class="table-scroll"><table><thead><tr><th>Rank</th><th>Account</th><th>Domain</th><th>Score</th><th>Band / status</th><th>Call reason</th></tr></thead><tbody>${rows || '<tr><td class="empty-row" colspan="6">No accounts match these filters.</td></tr>'}</tbody></table></div>`;
}

function renderPicker() {
  const selected = accountBrief();
  const options = state.accounts.map((account) => `<option value="${escapeHtml(account.id)}" ${selected?.id === account.id ? 'selected' : ''}>#${account.rank} · ${escapeHtml(account.name)} · ${escapeHtml(account.id)}</option>`).join('');
  return `<label class="search-label" for="account-picker"><span>Account picker</span><span>${state.accounts.length.toLocaleString()} options</span></label><select id="account-picker" class="control-select" style="width:100%; padding: 12px 10px;" aria-label="Select an account">${options}</select>`;
}

function renderBrief() {
  const account = accountBrief();
  if (!account) return `<aside class="panel brief-panel" aria-label="Selected account"><div class="brief-body"><div class="eyebrow">Selected account</div><p class="no-selection">Choose an account from the table or picker to see the call brief. Lookup errors stay here as a message instead of blanking the page.</p></div></aside>`;
  return `<aside class="panel brief-panel" aria-label="Selected account">
    <div class="brief-top"><div class="eyebrow">Selected account</div><h2 class="brief-name">${escapeHtml(account.name)}</h2><div class="brief-id">${escapeHtml(account.id)} · ${escapeHtml(titleCase(account.domain))}</div></div>
    <div class="brief-body">
      <div class="brief-metrics"><div class="brief-metric"><div class="brief-metric-label">Queue rank</div><span class="brief-metric-value">#${account.rank} <small>of 1,200</small></span></div><div class="brief-metric"><div class="brief-metric-label">Score</div><span class="brief-metric-value">${account.score}<small>/100</small></span></div><div class="brief-metric"><div class="brief-metric-label">Priority</div><span class="brief-metric-value"><span class="band ${bandClass(account.band)}">${escapeHtml(account.band)}</span></span></div></div>
      <div class="brief-reason-label">Opening line / call reason</div><p class="brief-reason">“${escapeHtml(account.reason)}”</p>
      ${account.paid ? '<div class="paid-callout"><span aria-hidden="true">✓</span><div><strong>Already pays</strong>This account is flagged <code>converted_to_paid = TRUE</code>. Confirm customer context before dialing.</div></div>' : ''}
      <div class="brief-footer">The score determines the band: 80–100 is Call now, 50–79 is Call this week, and 0–49 is Nurture.</div>
    </div>
  </aside>`;
}

function render() {
  const filtered = getFilteredAccounts();
  const selected = accountBrief();
  app.innerHTML = `<header class="topbar"><div class="brand-lockup"><div class="brand-mark">CL</div><div><div class="brand-name">Call List</div><div class="brand-caption">Sales Development queue / Monday-ready</div></div></div><div class="topbar-meta"><span>15 DEC 2026 REVIEW</span><span class="source-pill">LOCAL CSV · DEMO DATA</span></div></header><main><section class="hero"><div><div class="eyebrow">Ranked queue / 01</div><h1>Every call has a place.</h1><p class="hero-copy">A working view of the ranked call list, built for fast decisions between dials. Search the whole queue, read the reason, and know whether the account is ready now or needs a longer follow-up.</p></div><div class="hero-note"><strong>Start with the account you know.</strong>Reps can paste an ID, type a name, or use the picker. The data adapter trims whitespace and ignores case before matching.</div></section>${renderSearch()}${renderStats()}<section class="workspace"><div class="panel"><div class="panel-head">${renderPicker()}<div class="panel-head-row" style="margin-top:20px"><div><h2 class="panel-title">Ranked call list</h2><p class="panel-subtitle">All loaded rows stay available; filters change the view, not the source.</p></div><div class="count-label">Showing ${filtered.length.toLocaleString()} of ${state.accounts.length.toLocaleString()}</div></div>${renderControls()}</div>${renderTable(filtered)}</div>${renderBrief()}</section><footer class="footer"><span>Source adapter: <code>data/call_list.csv</code> + <code>data/notion_flagged_accounts_q3_2026.csv</code></span><span>Scores and reasons are required for every visible row.</span></footer></main>`;
  bindEvents();
  if (selected && document.activeElement?.id === 'search-input') focusSearch();
}

function focusSearch() {
  const input = document.querySelector('#search-input');
  if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
}

function submitLookup() {
  const rawQuery = state.query;
  const intentAccount = interpretIntent(rawQuery);
  state.submittedQuery = rawQuery;
  state.notFound = '';
  state.intentMessage = '';
  if (intentAccount) {
    state.selectedId = intentAccount.id;
    state.query = '';
    state.intentMessage = `Highest-ranked ${titleCase(intentAccount.domain)} match: ${intentAccount.name} is #${intentAccount.rank} with a score of ${intentAccount.score}. Its reason is ready in the brief.`;
    render();
    return;
  }
  const exact = findExactAccount(rawQuery);
  if (rawQuery.trim() && !exact) {
    state.selectedId = null;
    state.notFound = rawQuery.trim();
  } else if (exact) {
    state.selectedId = exact.id;
    state.query = exact.name;
  }
  render();
  focusSearch();
}

function bindEvents() {
  const searchInput = document.querySelector('#search-input');
  searchInput?.addEventListener('input', (event) => { state.query = event.target.value; state.notFound = ''; state.intentMessage = ''; render(); focusSearch(); });
  searchInput?.addEventListener('keydown', (event) => { if (event.key === 'Enter') submitLookup(); });
  document.querySelector('#search-button')?.addEventListener('click', submitLookup);
  document.querySelector('[data-intent]')?.addEventListener('click', (event) => { state.query = event.currentTarget.dataset.intent; state.notFound = ''; render(); submitLookup(); });
  document.querySelector('#account-picker')?.addEventListener('change', (event) => { state.selectedId = event.target.value; state.notFound = ''; state.intentMessage = ''; render(); });
  document.querySelector('#hide-paid')?.addEventListener('change', (event) => { state.hidePaid = event.target.checked; render(); });
  document.querySelector('#domain-filter')?.addEventListener('change', (event) => { state.domain = event.target.value; render(); });
  document.querySelector('#sort-filter')?.addEventListener('change', (event) => { state.sort = event.target.value; render(); });
  document.querySelectorAll('[data-priority]').forEach((button) => button.addEventListener('click', () => { state.priority = button.dataset.priority; if (state.priority === 'Call now') state.sort = 'rank-asc'; render(); }));
  document.querySelectorAll('[data-account-id]').forEach((row) => {
    const select = () => { state.selectedId = row.dataset.accountId; state.notFound = ''; state.intentMessage = ''; render(); };
    row.addEventListener('click', select);
    row.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(); } });
  });
}

async function init() {
  try {
    const [callRows, paidRows] = await Promise.all([loadCsv('/data/call_list.csv'), loadCsv('/data/notion_flagged_accounts_q3_2026.csv')]);
    const paidIds = new Set(paidRows.filter((row) => isTrue(row.converted_to_paid)).map((row) => normalise(row.account_id || row.id)));
    state.accounts = callRows.map((row) => normaliseAccount(row, paidIds)).filter((account) => account.id && account.rank && account.reason && Number.isFinite(account.score));
    state.loadedAt = new Date();
    if (!state.accounts.some((account) => account.id === state.selectedId)) state.selectedId = state.accounts[0]?.id || null;
    render();
  } catch (error) {
    app.innerHTML = `<main style="max-width:760px;margin:80px auto;padding:0 24px"><div class="eyebrow">Data source unavailable</div><h1 style="font-size:48px;max-width:620px">The page could not load the call list.</h1><p style="line-height:1.6;color:#6d7278">${escapeHtml(error.message)}. Add the two documented CSV files to the <code>data/</code> directory and reload. The interface is designed to fail with a message rather than a blank page.</p></main>`;
  }
}

init();
