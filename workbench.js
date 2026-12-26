import { DEFAULT_BRAND_CONFIG, FIELD_LIMITS, buildRiaDossier, normalizeRiaBatch, validateBrandConfig, validateRiaBatchInput } from './core/ria-dossier-model.js';
import { RULE_CATALOG, RIA_SIGNATURES } from './core/ria-rule-db.js';
import { exportRiaPageMatrixCsv, exportRemediationRegisterCsv } from './core/csv-exporter.js';
import { getTierCapabilities } from './core/license-guard.js';
import { generateRiaPdfBytes } from './core/pdf-dossier.js';
import { createSampleRiaSnapshot } from './core/sample-dossier.js';

const state = { logoDataUrl: '', snapshot: createSampleRiaSnapshot(), dossier: null };
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function setStatus(msg, isErr = false) {
  const el = document.getElementById('wbStatus');
  el.textContent = String(msg || '');
  el.className = isErr ? 'status err' : 'status';
}
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function currentBrand() {
  return {
    ...DEFAULT_BRAND_CONFIG,
    agencyName: document.getElementById('wbAgencyName').value,
    clientName: document.getElementById('wbClientName').value,
    auditorName: document.getElementById('wbAuditorName').value,
    contactEmail: document.getElementById('wbContactEmail').value,
    primaryColor: document.getElementById('wbPrimaryHex').value,
    logoDataUrl: state.logoDataUrl,
  };
}
const currentCaps = () => getTierCapabilities({ offlineAgencyPreview: document.getElementById('wbAgencyToggle').checked, checkoutEnabled: false });

function validateBrandUi() {
  const check = validateBrandConfig(currentBrand());
  const errEl = document.getElementById('wbBrandErrors');
  errEl.textContent = check.ok ? '' : check.errors.join(' ');
  errEl.classList.toggle('hidden', check.ok);
  return check;
}
function tagFor(val) {
  const v = String(val || 'low').toLowerCase();
  if (v === 'pass' || v === 'ok') return '<span class="tag tag-ok">PASS</span>';
  if (v === 'medium' || v === 'warn') return `<span class="tag tag-medium">${esc(v.toUpperCase())}</span>`;
  if (v === 'high') return '<span class="tag tag-high">HIGH</span>';
  if (v === 'critical' || v === 'fail' || v === 'fetch_failed') return `<span class="tag tag-critical">${esc(v.toUpperCase())}</span>`;
  return `<span class="tag tag-low">${esc(v.toUpperCase())}</span>`;
}

function renderTables() {
  const d = state.dossier, s = d.summary, caps = currentCaps();
  document.getElementById('wbPages').textContent = String(s.totalPages);
  document.getElementById('wbScore').textContent = `${d.score} (${d.grade})`;
  document.getElementById('wbCritical').textContent = String(s.critical);
  document.getElementById('wbFindings').textContent = String(s.totalFindings);
  const pdfShown = caps.allowUnlimitedBatch ? s.totalPages : Math.min(s.totalPages, caps.maxPdfPages);
  document.getElementById('wbTierCap').textContent = `${pdfShown} / ${s.totalPages}`;

  const pageRows = d.pages.map((p) => {
    const crsTxt = p.pageType === 'general' ? 'N/A' : p.hasFormCrs ? 'Present' : 'Missing';
    const advTxt = p.pageType === 'general' ? 'N/A' : p.hasAdvOrIapd ? 'Present' : 'Missing';
    const promTxt = p.pageType === 'general' ? 'N/A' : !p.hasPerformance ? 'None' : p.netLessProminent ? 'Net Less Prominent' : 'Equal OK';
    return `<tr>
      <td><strong>#${p.pageNumber} &middot; ${esc(p.title)}</strong><div class="sub">${esc(p.pageType)} &middot; ${esc(p.url)}</div></td>
      <td>Form CRS: <strong>${esc(crsTxt)}</strong><div class="sub">ADV / IAPD: ${esc(advTxt)} &middot; Broken: ${esc(p.brokenLinkCount ?? 0)}</div></td>
      <td>Prominence: <strong>${esc(promTxt)}</strong><div class="sub">Score: ${p.pageScore}/100</div></td>
      <td>${p.hasHiddenOrLowContrastDisclosure ? '<strong>Disclosure Risk</strong>' : 'Clean'}<div class="sub">Stack: ${esc(p.detectedPlatforms?.length ? p.detectedPlatforms.join(', ') : 'None')}</div></td>
      <td>${tagFor(p.fetchFailed ? 'fetch_failed' : p.status)}</td>
    </tr>`;
  }).join('');
  document.getElementById('wbPagesTable').innerHTML = `<table><thead><tr><th>RIA Website Page</th><th>Form CRS &amp; ADV/IAPD</th><th>Performance Prominence</th><th>Disclosures &amp; Stack</th><th>Status</th></tr></thead><tbody>${pageRows}</tbody></table>`;

  const allFindings = d.findings || [];
  document.getElementById('wbFindingsMeta').textContent = `(Showing all ${allFindings.length} of ${allFindings.length} deterministic findings)`;
  const findRows = allFindings.map((f) => `<tr>
    <td><strong>${esc(f.id)}</strong><div class="sub"><code>${esc(f.code)}</code> &middot; ${esc(f.ruleId || '')}</div></td>
    <td>${tagFor(f.severity)}</td>
    <td>${esc(f.pageTitle || f.pageId)}</td>
    <td><strong>${esc(f.title)}</strong><div class="sub">${esc(f.evidence)}</div></td>
    <td>${esc(f.remediation)}</td>
  </tr>`).join('');
  document.getElementById('wbFindingsTable').innerHTML = `<table><thead><tr><th>ID</th><th>Severity</th><th>Page</th><th>Finding &amp; PII-Scrubbed Evidence</th><th>Technical Remediation</th></tr></thead><tbody>${findRows}</tbody></table>`;
}

function rebuildAndRender() {
  const firmProfile = document.getElementById('wbFirmProfile').value;
  const regulatoryProfile = document.getElementById('wbRegulatoryProfile').value;
  state.dossier = buildRiaDossier(state.snapshot, currentBrand(), { firmProfile, regulatoryProfile });
  renderTables();
}

function setupWorkbench() {
  document.getElementById('wbFirmProfile').value = state.snapshot.firmProfile || 'SEC_REGISTERED_RIA';
  document.getElementById('wbRegulatoryProfile').value = state.snapshot.regulatoryProfile || 'SEC_MARKETING_RULE_206_4_1';
  rebuildAndRender();

  document.getElementById('wbFirmProfile').addEventListener('change', () => { rebuildAndRender(); setStatus(`Audited batch under firm profile ${state.dossier.firmProfile}.`); });
  document.getElementById('wbRegulatoryProfile').addEventListener('change', () => { rebuildAndRender(); setStatus(`Updated regulatory reference to ${state.dossier.regulatoryProfile}.`); });
  document.getElementById('wbAgencyToggle').addEventListener('change', () => renderTables());

  const lookupInput = document.getElementById('wbLookupInput'), lookupOut = document.getElementById('wbLookupOutput');
  lookupInput.addEventListener('input', () => {
    const q = lookupInput.value.trim().toLowerCase();
    if (!q) { lookupOut.textContent = 'Type an RIA CMS, custodian, compliance archiver, third-party rating, or 17 CFR 275 citation to query the offline dictionary.'; lookupOut.className = 'status'; return; }
    const sigs = RIA_SIGNATURES.filter((s) => s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q) || (s.patterns || []).some((p) => String(p).toLowerCase().includes(q)));
    if (sigs.length) { lookupOut.textContent = sigs.slice(0, 4).map((m) => `Matched ${m.name} (${m.category})`).join(' | '); lookupOut.className = 'status'; return; }
    const rule = RULE_CATALOG.find((r) => `${r.id} ${r.code} ${r.title} ${r.statutoryAnchor}`.toLowerCase().includes(q));
    lookupOut.textContent = rule ? `Rule ${rule.code} (${rule.id}): ${rule.title} -- ${rule.statutoryAnchor}` : `No built-in RIA/WealthTech signature or 17 CFR 275 rule match for "${q}".`;
    lookupOut.className = 'status';
  });

  ['wbAgencyName', 'wbClientName', 'wbAuditorName', 'wbContactEmail', 'wbPrimaryHex'].forEach((id) => document.getElementById(id).addEventListener('input', () => validateBrandUi()));
  const logoInput = document.getElementById('wbLogoFile'), logoName = document.getElementById('wbLogoName'), removeBtn = document.getElementById('wbRemoveLogo');
  const clearBadLogo = (msg) => {
    state.logoDataUrl = ''; logoInput.value = ''; logoName.textContent = ''; removeBtn.classList.add('hidden');
    const errEl = document.getElementById('wbBrandErrors'); errEl.textContent = msg; errEl.classList.remove('hidden'); setStatus(msg, true);
  };
  logoInput.addEventListener('change', () => {
    const file = logoInput.files && logoInput.files[0]; if (!file) return;
    const mime = String(file.type || '').toLowerCase();
    if (!FIELD_LIMITS.logoAllowedMimes.includes(mime) || /\.svg$/i.test(file.name || '')) { clearBadLogo('BLOCKED: Only PNG or JPEG logos are permitted (SVG is rejected).'); return; }
    if (file.size === 0 || file.size > FIELD_LIMITS.logoMaxBytes) { clearBadLogo(`BLOCKED: Logo exceeds 250 KB limit (${file.size} bytes).`); return; }
    const reader = new FileReader();
    reader.onerror = () => clearBadLogo('BLOCKED: Failed to read logo file.');
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const check = validateBrandConfig({ ...currentBrand(), logoDataUrl: dataUrl });
      if (!check.ok) { clearBadLogo(check.errors.join(' ')); return; }
      state.logoDataUrl = dataUrl; logoName.textContent = `Loaded: ${file.name} (${Math.round(file.size / 1024)} KB)`;
      removeBtn.classList.remove('hidden'); validateBrandUi(); setStatus(`Logo ready locally: ${file.name}.`);
    };
    reader.readAsDataURL(file);
  });
  removeBtn.addEventListener('click', () => { state.logoDataUrl = ''; logoInput.value = ''; logoName.textContent = ''; removeBtn.classList.add('hidden'); validateBrandUi(); setStatus('Logo removed.'); });

  const importInput = document.getElementById('wbImportJson');
  importInput.addEventListener('change', () => {
    const f = importInput.files && importInput.files[0]; if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const check = validateRiaBatchInput(parsed);
        if (!check.ok) { setStatus(check.errors.join(' '), true); return; }
        state.snapshot = normalizeRiaBatch(check.normalized);
        document.getElementById('wbFirmProfile').value = state.snapshot.firmProfile;
        document.getElementById('wbRegulatoryProfile').value = state.snapshot.regulatoryProfile;
        rebuildAndRender(); setStatus(`Imported RIA snapshot (${state.dossier.summary.totalPages} page(s), ${state.dossier.summary.totalFindings} finding(s)).`);
      } catch { setStatus('Invalid JSON file: failed to parse RIA snapshot.', true); } finally { importInput.value = ''; }
    };
    reader.onerror = () => { setStatus('Failed to read JSON file locally.', true); importInput.value = ''; };
    reader.readAsText(f);
  });

  document.getElementById('wbDownloadPdf').addEventListener('click', async () => {
    const btn = document.getElementById('wbDownloadPdf'); btn.disabled = true;
    try {
      const check = validateBrandUi(); if (!check.ok) throw new Error(check.errors.join(' '));
      const caps = currentCaps();
      const res = await generateRiaPdfBytes(state.dossier, { brand: check.normalized, capabilities: caps, PDFLib: globalThis.PDFLib });
      const bytes = res.pdfBytes || res.bytes, sha = res.effectiveSha256 || res.fingerprintSha256 || res.sha256 || '';
      const suffix = caps.allowWhiteLabel ? 'agency-whitelabel' : 'free-preview';
      downloadBlob(new Blob([bytes], { type: 'application/pdf' }), `riadossier-sample-${suffix}.pdf`);
      setStatus(`Downloaded ${suffix} PDF (${bytes.length} bytes, SHA-256: ${sha.slice(0, 12)}...).`);
    } catch (err) { setStatus(String(err?.message || err), true); } finally { btn.disabled = false; }
  });
  const exportCsv = (kind, btnId) => {
    const btn = document.getElementById(btnId); btn.disabled = true;
    try {
      const caps = currentCaps(); if (!caps.allowCsvExport) throw new Error('Enable Wealth Agency & CCO White-Label Preview above to unlock CSV exports.');
      const csv = kind === 'pages' ? exportRiaPageMatrixCsv(state.dossier) : exportRemediationRegisterCsv(state.dossier);
      const name = kind === 'pages' ? 'riadossier-sample-page-matrix.csv' : 'riadossier-sample-remediation.csv';
      downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), name);
      setStatus(`Downloaded ${name} (${csv.length} chars, UTF-8 BOM).`);
    } catch (err) { setStatus(String(err?.message || err), true); } finally { btn.disabled = false; }
  };
  document.getElementById('wbDownloadPageCsv').addEventListener('click', () => exportCsv('pages', 'wbDownloadPageCsv'));
  document.getElementById('wbDownloadRemCsv').addEventListener('click', () => exportCsv('remediation', 'wbDownloadRemCsv'));
  window.__RIADOSSIER_WORKBENCH_READY__ = true;
}
setupWorkbench();
