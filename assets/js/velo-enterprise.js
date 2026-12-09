/* ==========================================================================
   velo Enterprise Modules (Sprint 1: Accounting, Tax & e-Faktur, Expense, Pay, Capital)
   Zero-dependency, file://-safe progressive enhancement using window.velo APIs
   ========================================================================== */
(() => {
  'use strict';

  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const toast = (msg, opts) => window.velo?.showToast?.(msg, opts);
  const openModal = (id) => {
    const dlg = document.getElementById(id);
    if (dlg) window.velo?.openDialog ? window.velo.openDialog(dlg) : dlg.showModal?.();
  };
  const closeModal = (dlg) => {
    if (dlg) window.velo?.closeDialogSafely ? window.velo.closeDialogSafely(dlg) : dlg.close?.();
  };
  const esc = (s) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function syncHashTab() {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    const panel = document.getElementById(hash);
    if (!panel || !panel.hasAttribute('data-mod-panel')) return;
    const tab = qs(`[data-mod-tab][aria-controls="${hash}"]`);
    if (tab) tab.click();
  }

  /* ── Accounting Suite Helpers (Currency, Multi-line Journal, Recon, Assets) ── */
  const ACC_FX = 16000;
  let accCurrency = 'USD';
  let activeJnlRow = null;
  let activeInvRow = null;

  const fmtAccMoney = (usd) => {
    const val = Number(usd || 0);
    const abs = Math.abs(val);
    const sign = val < 0 ? '-' : '';
    if (accCurrency === 'IDR') {
      const idr = Math.round(abs * ACC_FX);
      return `${sign}Rp ${idr.toLocaleString('id-ID')}`;
    }
    return `${sign}$${abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const applyAccCurrency = () => {
    qsa('[data-usd]').forEach((el) => {
      const raw = Number(el.getAttribute('data-usd') || 0);
      const compact = !String(el.textContent).includes('.') && Math.abs(raw) >= 1000 && el.classList.contains('w-metric-tile-value');
      if (compact && accCurrency === 'USD') {
        el.textContent = `${raw < 0 ? '-' : ''}$${Math.abs(raw).toLocaleString('en-US')}`;
      } else {
        el.textContent = fmtAccMoney(raw);
      }
    });
  };

  const syncJournalBalance = () => {
    const form = qs('#form-journal');
    if (!form) return false;
    let dr = 0;
    let cr = 0;
    qsa('[data-jnl-debit]', form).forEach((i) => { dr += Math.max(0, Number(i.value || 0)); });
    qsa('[data-jnl-credit]', form).forEach((i) => { cr += Math.max(0, Number(i.value || 0)); });
    const ok = dr > 0 && Math.abs(dr - cr) < 0.005;
    const st = qs('#jnl-balance-status', form);
    if (st) {
      st.setAttribute('data-tint', ok ? 'mint' : 'rose');
      st.innerHTML = `<span class="w-status-dot" aria-hidden="true"></span><span>${ok ? 'Balanced' : 'Out of Balance'}</span>`;
    }
    return ok;
  };

  const syncReconSummary = () => {
    const pairs = qsa('.w-acc-recon-pair');
    const matched = pairs.filter((p) => p.getAttribute('data-matched') === 'true');
    const cnt = qs('#acc-reconcile-count');
    if (cnt) cnt.textContent = String(matched.length);
    let diff = 0;
    pairs.forEach((p) => {
      if (p.getAttribute('data-matched') !== 'true') {
        diff += Number(p.getAttribute('data-recon-amt') || 0);
      }
    });
    const diffEl = qs('#acc-recon-diff');
    if (diffEl) {
      diffEl.setAttribute('data-usd', String(diff));
      diffEl.textContent = fmtAccMoney(diff);
    }
  };

  function recomputeInvoice() {
    const body = qs('#acc-invoice-lines');
    if (!body) return;
    let sub = 0;
    let disc = 0;
    qsa('tr', body).forEach((row) => {
      const qty = Math.max(0, Number(qs('[data-line-qty]', row)?.value || 0));
      const price = Math.max(0, Number(qs('[data-line-price]', row)?.value || 0));
      const dPct = Math.min(100, Math.max(0, Number(qs('[data-line-disc]', row)?.value || 0)));
      const gross = qty * price;
      const lineDisc = gross * (dPct / 100);
      const net = gross - lineDisc;
      sub += gross;
      disc += lineDisc;
      const out = qs('[data-line-total]', row);
      if (out) out.textContent = `$${net.toFixed(2)}`;
    });
    const taxable = Math.max(0, sub - disc);
    const vat = taxable * 0.11;
    const grand = taxable + vat;
    const fmt = (n) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (qs('#inv-sub')) qs('#inv-sub').textContent = fmt(sub);
    if (qs('#inv-disc')) qs('#inv-disc').textContent = `-${fmt(disc)}`;
    if (qs('#inv-vat')) qs('#inv-vat').textContent = fmt(vat);
    if (qs('#inv-grand')) qs('#inv-grand').textContent = fmt(grand);
  }

  function recomputeEbupot() {
    const art = qs('#ebupot-article');
    const grossIn = qs('#ebupot-gross');
    if (!art || !grossIn) return;
    const rateMap = { pph23: 0.02, pph42: 0.1, pph21: 0.05 };
    const rate = rateMap[art.value] ?? 0.02;
    const gross = Math.max(0, Number(grossIn.value || 0));
    const tax = gross * rate;
    const net = Math.max(0, gross - tax);
    if (qs('#ebupot-tax-out')) qs('#ebupot-tax-out').textContent = `$${tax.toFixed(2)}`;
    if (qs('#ebupot-net-out')) qs('#ebupot-net-out').textContent = `$${net.toFixed(2)}`;
  }

  function recomputePaySimulator() {
    const amt = Math.max(0, Number(qs('#pay-link-amount')?.value || 250));
    const activeMethod = qs('[data-pay-method][aria-pressed="true"]')?.getAttribute('data-pay-method') || 'va';
    const rate = activeMethod === 'card' ? 0.029 : activeMethod === 'qris' ? 0.007 : 0.002;
    const mdr = amt * rate;
    const net = Math.max(0, amt - mdr);
    if (qs('#pay-sim-gross')) qs('#pay-sim-gross').textContent = `$${amt.toFixed(2)}`;
    if (qs('#pay-sim-mdr')) qs('#pay-sim-mdr').textContent = `$${mdr.toFixed(2)}`;
    if (qs('#pay-sim-net')) qs('#pay-sim-net').textContent = `$${net.toFixed(2)}`;
  }

  function recomputeBatchPayout() {
    const checks = qsa('[data-payout-check]:checked');
    let total = 0;
    checks.forEach((c) => {
      total += Number(c.getAttribute('data-payout-amt') || 0);
    });
    if (qs('#pay-batch-count')) qs('#pay-batch-count').textContent = String(checks.length);
    if (qs('#pay-batch-total')) qs('#pay-batch-total').textContent = `$${total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function recomputeCapital() {
    const invChecks = qsa('[data-cap-inv]:checked');
    let totalInv = 0;
    invChecks.forEach((c) => {
      totalInv += Number(c.getAttribute('data-cap-amt') || 0);
    });
    const maxAdv = totalInv * 0.8;
    const tenureBtn = qs('[data-cap-tenure][aria-pressed="true"]');
    const days = Number(tenureBtn?.getAttribute('data-cap-tenure') || 60);
    const months = Math.max(1, days / 30);
    const fee = maxAdv * 0.0125 * months;
    const totalRepay = maxAdv + fee;
    const monthly = totalRepay / months;
    if (qs('#cap-advance-max')) qs('#cap-advance-max').textContent = `$${maxAdv.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (qs('#cap-est-repay')) qs('#cap-est-repay').textContent = `$${totalRepay.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (qs('#cap-est-monthly')) qs('#cap-est-monthly').textContent = `$${monthly.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function init() {
    syncHashTab();
    window.addEventListener('hashchange', syncHashTab);
    recomputeInvoice();
    recomputeEbupot();
    recomputePaySimulator();
    recomputeBatchPayout();
    recomputeCapital();

    document.addEventListener('input', (e) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      if (t.matches('[data-jnl-debit], [data-jnl-credit]')) syncJournalBalance();
      if (t.matches('#acc-jnl-search')) {
        const q = t.value.trim().toLowerCase();
        qsa('#acc-journal-body tr').forEach((r) => {
          r.hidden = Boolean(q) && !r.textContent.toLowerCase().includes(q);
        });
      }
      if (t.matches('#acc-inv-search')) {
        const q = t.value.trim().toLowerCase();
        qsa('#acc-sales-body tr').forEach((r) => {
          r.hidden = Boolean(q) && !r.textContent.toLowerCase().includes(q);
        });
      }
      if (t.matches('#acc-coa-search')) {
        const q = t.value.trim().toLowerCase();
        qsa('#acc-coa-body tr').forEach((r) => {
          r.hidden = Boolean(q) && !r.textContent.toLowerCase().includes(q);
        });
      }
      if (t.matches('[data-line-qty], [data-line-price], [data-line-disc]')) recomputeInvoice();
      if (t.matches('#ebupot-gross')) recomputeEbupot();
      if (t.matches('#pay-link-amount')) recomputePaySimulator();
      if (t.matches('[data-card-limit-slider]')) {
        const out = qs('#card-limit-out');
        if (out) out.textContent = `$${Number(t.value || 0).toLocaleString('en-US')}`;
      }
      if (t.matches('[data-ewa-slider]')) {
        const req = Math.max(50, Number(t.value || 250));
        const fee = 1.5;
        const net = Math.max(0, req - fee);
        if (qs('#ewa-req-out')) qs('#ewa-req-out').textContent = `$${req.toFixed(2)}`;
        if (qs('#ewa-net-out')) qs('#ewa-net-out').textContent = `$${net.toFixed(2)}`;
      }
    });

    document.addEventListener('change', (e) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      if (t.matches('#acc-period-select')) {
        const locked = t.value === 'nov-2026';
        const st = qs('#acc-book-status');
        if (st) {
          st.setAttribute('data-tint', locked ? 'amber' : 'mint');
          st.innerHTML = `<span class="w-status-dot" aria-hidden="true"></span><span>${locked ? 'Period Locked' : 'Book Open'}</span>`;
        }
        toast(`Switched accounting period: ${t.options[t.selectedIndex]?.text || t.value}`);
      }
      if (t.matches('#ebupot-article')) recomputeEbupot();
      if (t.matches('[data-payout-check]')) recomputeBatchPayout();
      if (t.matches('[data-cap-inv]')) recomputeCapital();
    });

    /* Sign: Canvas Signature Pad Drawing & Type Preview */
    const sigCanvas = qs('#sig-draw-canvas');
    if (sigCanvas && sigCanvas instanceof HTMLCanvasElement) {
      const ctx = sigCanvas.getContext('2d');
      let drawing = false;
      const getPos = (ev) => {
        const r = sigCanvas.getBoundingClientRect();
        return { x: ((ev.clientX - r.left) / r.width) * sigCanvas.width, y: ((ev.clientY - r.top) / r.height) * sigCanvas.height };
      };
      sigCanvas.addEventListener('pointerdown', (ev) => {
        if (!ctx) return;
        drawing = true;
        const p = getPos(ev);
        ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--brand-ink').trim() || '#111216';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
      });
      sigCanvas.addEventListener('pointermove', (ev) => {
        if (!drawing || !ctx) return;
        const p = getPos(ev);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      });
      window.addEventListener('pointerup', () => { drawing = false; });
    }

    qs('#sig-type-input')?.addEventListener('input', (e) => {
      const prev = qs('#sig-type-preview');
      if (prev && e.target instanceof HTMLInputElement) prev.textContent = e.target.value.trim() || 'Brooklyn Simmons';
    });

    document.addEventListener('click', (e) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;

      /* Accounting: Line-Item Add/Remove */
      if (t.closest('[data-line-add]')) {
        const body = qs('#acc-invoice-lines');
        if (!body) return;
        const tr = document.createElement('tr');
        tr.innerHTML = '<td><input class="w-input" type="text" value="Implementation Support" aria-label="Item description"></td><td><input class="w-input w-tabular" type="number" min="1" value="1" data-line-qty aria-label="Quantity"></td><td><input class="w-input w-tabular" type="number" min="0" value="150" data-line-price aria-label="Unit price"></td><td><input class="w-input w-tabular" type="number" min="0" max="100" value="0" data-line-disc aria-label="Discount percent"></td><td class="w-col-num w-tabular" data-line-total>$150.00</td><td><button type="button" class="w-row-action" data-line-remove>Remove</button></td>';
        body.appendChild(tr);
        recomputeInvoice();
        return;
      }

      const remBtn = t.closest('[data-line-remove]');
      if (remBtn) {
        const body = qs('#acc-invoice-lines');
        if (body && qsa('tr', body).length > 1) {
          remBtn.closest('tr')?.remove();
          recomputeInvoice();
        } else {
          toast('At least 1 line item is required', { variant: 'warning' });
        }
        return;
      }

      /* Accounting: Purchase Order Approve */
      const poBtn = t.closest('[data-po-approve]');
      if (poBtn) {
        const row = poBtn.closest('tr');
        const pill = row ? qs('.w-status-pill', row) : null;
        if (pill) {
          pill.setAttribute('data-tint', 'mint');
          pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Approved</span>';
        }
        if (poBtn.parentElement) poBtn.parentElement.innerHTML = '<span class="w-card-sub">Billed</span>';
        toast('Purchase order approved', { variant: 'success' });
        return;
      }

      /* Accounting: Financial Reports Switcher */
      const repBtn = t.closest('[data-report-switch]');
      if (repBtn) {
        const target = repBtn.getAttribute('data-report-switch');
        qsa('[data-report-switch]').forEach((b) => b.setAttribute('aria-pressed', String(b === repBtn)));
        qsa('[data-report-view]').forEach((v) => {
          v.hidden = v.getAttribute('data-report-view') !== target;
        });
        return;
      }

      /* Accounting: Asset Depreciation */
      if (t.closest('[data-run-depreciation]')) {
        const st = qs('#acc-dep-status');
        if (st && st.textContent?.includes('Posted')) {
          toast('Dec 2026 depreciation already posted');
          return;
        }
        if (st) {
          st.setAttribute('data-tint', 'mint');
          st.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Dec 2026 Posted</span>';
        }
        let totalAccum = 0;
        let totalNbv = 0;
        qsa('#acc-assets-body tr').forEach((row) => {
          const mDep = Number(row.getAttribute('data-monthly-dep') || 0);
          const nextAccum = Number(row.getAttribute('data-accum') || 0) + mDep;
          const nextNbv = Math.max(0, Number(row.getAttribute('data-nbv') || 0) - mDep);
          row.setAttribute('data-accum', nextAccum.toFixed(2));
          row.setAttribute('data-nbv', nextNbv.toFixed(2));
          totalAccum += nextAccum;
          totalNbv += nextNbv;
          const aCell = qs('[data-asset-accum]', row);
          const nCell = qs('[data-asset-nbv]', row);
          if (aCell) { aCell.setAttribute('data-usd', nextAccum.toFixed(2)); aCell.textContent = fmtAccMoney(nextAccum); }
          if (nCell) { nCell.setAttribute('data-usd', nextNbv.toFixed(2)); nCell.textContent = fmtAccMoney(nextNbv); }
        });
        const accTot = qs('#acc-asset-accum-total');
        const nbvTot = qs('#acc-asset-nbv-total');
        if (accTot) { accTot.setAttribute('data-usd', totalAccum.toFixed(2)); accTot.textContent = fmtAccMoney(totalAccum); }
        if (nbvTot) { nbvTot.setAttribute('data-usd', totalNbv.toFixed(2)); nbvTot.textContent = fmtAccMoney(totalNbv); }
        const jBody = qs('#acc-journal-body');
        if (jBody) {
          const tr = document.createElement('tr');
          tr.setAttribute('data-acc-status', 'posted');
          tr.setAttribute('data-jnl-ref', 'JNL-2026-086');
          tr.setAttribute('data-jnl-date', '2026-12-09');
          tr.setAttribute('data-jnl-desc', 'Dec 2026 Fixed Asset Depreciation');
          tr.setAttribute('data-jnl-legs', JSON.stringify([{ code: '6400 Depreciation Expense', dr: 1783.34, cr: 0 }, { code: '1590 Accumulated Depreciation', dr: 0, cr: 1783.34 }]));
          tr.innerHTML = `<td class="w-tabular">JNL-2026-086</td><td class="w-tabular">2026-12-09</td><th scope="row">Dec 2026 Fixed Asset Depreciation</th><td>Dr 6400 / Cr 1590 (2 lines)</td><td class="w-col-num w-tabular" data-usd="1783.34">${fmtAccMoney(1783.34)}</td><td><span class="w-status-pill" data-tint="mint"><span class="w-status-dot" aria-hidden="true"></span><span>Posted</span></span></td><td><button type="button" class="w-row-action" data-acc-inspect-jnl>Inspect</button></td>`;
          jBody.prepend(tr);
        }
        toast('Monthly asset depreciation posted to GL', { variant: 'success' });
        return;
      }

      /* Accounting: Currency Switcher, Jump Links, Filters, Drawers, Recon & CoA */
      const curBtn = t.closest('[data-acc-currency]');
      if (curBtn) {
        accCurrency = curBtn.getAttribute('data-acc-currency') || 'USD';
        qsa('[data-acc-currency]').forEach((b) => b.setAttribute('aria-pressed', String(b === curBtn)));
        applyAccCurrency();
        toast(`Display currency: ${accCurrency}`);
        return;
      }

      const jumpBtn = t.closest('[data-acc-jump]');
      if (jumpBtn) {
        const targetId = jumpBtn.getAttribute('data-acc-jump');
        const tab = targetId ? qs(`[data-mod-tab][aria-controls="${targetId}"]`) : null;
        if (tab) tab.click();
        return;
      }

      const accFilter = t.closest('[data-acc-filter]');
      if (accFilter) {
        const filter = accFilter.getAttribute('data-acc-filter') || 'all';
        qsa('[data-acc-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === accFilter)));
        qsa('#acc-journal-body tr').forEach((row) => {
          row.hidden = filter !== 'all' && row.getAttribute('data-acc-status') !== filter;
        });
        return;
      }

      if (t.closest('[data-acc-jnl-add-line]')) {
        const body = qs('#jnl-lines-body');
        if (!body) return;
        const tr = document.createElement('tr');
        tr.innerHTML = '<td><select class="w-select" data-jnl-acct aria-label="Account"><option value="6200 Office &amp; Software">6200 Office &amp; Software</option><option value="1101 BCA Operational">1101 BCA Operational</option><option value="2100 Accounts Payable">2100 Accounts Payable</option><option value="4100 SaaS Subscriptions">4100 SaaS Subscriptions</option></select></td><td><input class="w-input w-tabular" type="number" min="0" step="0.01" value="0.00" data-jnl-debit aria-label="Debit amount"></td><td><input class="w-input w-tabular" type="number" min="0" step="0.01" value="0.00" data-jnl-credit aria-label="Credit amount"></td><td><button type="button" class="w-row-action" data-acc-jnl-remove-line>Remove</button></td>';
        body.appendChild(tr);
        syncJournalBalance();
        return;
      }

      const remJnlLine = t.closest('[data-acc-jnl-remove-line]');
      if (remJnlLine) {
        const body = qs('#jnl-lines-body');
        if (body && qsa('tr', body).length > 2) {
          remJnlLine.closest('tr')?.remove();
          syncJournalBalance();
        } else {
          toast('At least 2 lines are required for double-entry', { variant: 'warning' });
        }
        return;
      }

      const inspJnl = t.closest('[data-acc-inspect-jnl]');
      if (inspJnl) {
        const row = inspJnl.closest('tr');
        if (!row) return;
        activeJnlRow = row;
        if (qs('#drawer-jnl-ref')) qs('#drawer-jnl-ref').textContent = row.getAttribute('data-jnl-ref') || 'JNL';
        if (qs('#drawer-jnl-desc')) qs('#drawer-jnl-desc').textContent = row.getAttribute('data-jnl-desc') || 'Journal Entry';
        if (qs('#drawer-jnl-meta')) qs('#drawer-jnl-meta').textContent = `${row.getAttribute('data-jnl-date') || ''} · ${row.getAttribute('data-acc-status') || ''}`;
        const legsBody = qs('#drawer-jnl-legs');
        if (legsBody) {
          let legs = [];
          try { legs = JSON.parse(row.getAttribute('data-jnl-legs') || '[]'); } catch { legs = []; }
          legsBody.innerHTML = legs.map((l) => `<tr><th scope="row">${esc(l.code)}</th><td class="w-col-num w-tabular">${l.dr ? fmtAccMoney(l.dr) : '—'}</td><td class="w-col-num w-tabular">${l.cr ? fmtAccMoney(l.cr) : '—'}</td></tr>`).join('');
        }
        openModal('drawer-journal-detail');
        return;
      }

      if (t.closest('[data-acc-jnl-post]') && activeJnlRow) {
        activeJnlRow.setAttribute('data-acc-status', 'posted');
        const pill = qs('.w-status-pill', activeJnlRow);
        if (pill) {
          pill.setAttribute('data-tint', 'mint');
          pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Posted</span>';
        }
        closeModal(qs('#drawer-journal-detail'));
        toast('Draft journal posted to General Ledger', { variant: 'success' });
        return;
      }

      if (t.closest('[data-acc-jnl-reverse]') && activeJnlRow) {
        const jBody = qs('#acc-journal-body');
        const ref = activeJnlRow.getAttribute('data-jnl-ref') || 'JNL';
        const desc = activeJnlRow.getAttribute('data-jnl-desc') || 'Entry';
        if (jBody) {
          const clone = activeJnlRow.cloneNode(true);
          clone.setAttribute('data-acc-status', 'posted');
          clone.setAttribute('data-jnl-ref', `${ref}-REV`);
          clone.setAttribute('data-jnl-desc', `Reversal: ${desc}`);
          const cells = qsa('td, th', clone);
          if (cells[0]) cells[0].textContent = `${ref}-REV`;
          if (cells[2]) cells[2].textContent = `Reversal: ${desc}`;
          jBody.prepend(clone);
        }
        closeModal(qs('#drawer-journal-detail'));
        toast(`Reversing entry created for ${ref}`, { variant: 'success' });
        return;
      }

      const treeAll = t.closest('[data-acc-tree-all]');
      if (treeAll) {
        const expand = treeAll.getAttribute('data-acc-tree-all') === 'expand';
        qsa('#acc-panel-pnl [data-tree-toggle]').forEach((btn) => {
          const isExp = btn.getAttribute('aria-expanded') === 'true';
          if (isExp !== expand) btn.click();
        });
        return;
      }

      const invFilter = t.closest('[data-acc-inv-filter]');
      if (invFilter) {
        const f = invFilter.getAttribute('data-acc-inv-filter') || 'all';
        qsa('[data-acc-inv-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === invFilter)));
        qsa('#acc-sales-body tr').forEach((r) => {
          r.hidden = f !== 'all' && r.getAttribute('data-inv-status') !== f;
        });
        return;
      }

      const inspInv = t.closest('[data-acc-inspect-inv]');
      if (inspInv) {
        const row = inspInv.closest('tr');
        if (!row) return;
        activeInvRow = row;
        if (qs('#drawer-inv-no')) qs('#drawer-inv-no').textContent = row.getAttribute('data-inv-no') || 'INV';
        if (qs('#drawer-inv-cust')) qs('#drawer-inv-cust').textContent = row.getAttribute('data-inv-cust') || 'Customer';
        if (qs('#drawer-inv-due')) qs('#drawer-inv-due').textContent = `Due ${row.getAttribute('data-inv-due') || ''}`;
        if (qs('#drawer-inv-amt')) qs('#drawer-inv-amt').textContent = fmtAccMoney(row.getAttribute('data-inv-amt') || 0);
        if (qs('#drawer-inv-bal')) qs('#drawer-inv-bal').textContent = fmtAccMoney(row.getAttribute('data-inv-bal') || 0);
        openModal('drawer-invoice-detail');
        return;
      }

      const payInvBtn = t.closest('[data-acc-inv-pay]');
      if (payInvBtn) {
        const row = payInvBtn.closest('tr') || activeInvRow;
        if (!row) return;
        row.setAttribute('data-inv-status', 'paid');
        row.setAttribute('data-inv-bal', '0');
        const balCell = qs('[data-inv-bal-cell]', row);
        if (balCell) { balCell.setAttribute('data-usd', '0'); balCell.textContent = fmtAccMoney(0); }
        const pill = qs('.w-status-pill', row);
        if (pill) {
          pill.setAttribute('data-tint', 'mint');
          pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Paid</span>';
        }
        if (payInvBtn.closest('td')) payInvBtn.remove();
        closeModal(qs('#drawer-invoice-detail'));
        toast('Invoice payment recorded', { variant: 'success' });
        return;
      }

      const poFilter = t.closest('[data-acc-po-filter]');
      if (poFilter) {
        const f = poFilter.getAttribute('data-acc-po-filter') || 'all';
        qsa('[data-acc-po-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === poFilter)));
        qsa('#acc-purchases-body tr').forEach((r) => {
          r.hidden = f !== 'all' && r.getAttribute('data-po-cat') !== f;
        });
        return;
      }

      const poBillBtn = t.closest('[data-acc-po-bill]');
      if (poBillBtn) {
        const row = poBillBtn.closest('tr');
        if (row) {
          row.setAttribute('data-po-cat', 'unpaid');
          const tag = qs('.w-tag', row);
          if (tag) tag.textContent = 'Bill';
          const pill = qs('.w-status-pill', row);
          if (pill) { pill.setAttribute('data-tint', 'amber'); pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Unpaid</span>'; }
          if (poBillBtn.parentElement) poBillBtn.parentElement.innerHTML = '<button type="button" class="w-btn w-btn-secondary w-btn-sm" data-acc-bill-pay>Pay Bill</button>';
        }
        toast('PO converted to Vendor Bill', { variant: 'success' });
        return;
      }

      const billPayBtn = t.closest('[data-acc-bill-pay]');
      if (billPayBtn) {
        const row = billPayBtn.closest('tr');
        if (row) {
          row.setAttribute('data-po-cat', 'paid');
          const pill = qs('.w-status-pill', row);
          if (pill) { pill.setAttribute('data-tint', 'mint'); pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Paid</span>'; }
          if (billPayBtn.parentElement) billPayBtn.parentElement.innerHTML = '<span class="w-card-sub">Settled</span>';
        }
        toast('Vendor bill paid & settled', { variant: 'success' });
        return;
      }

      const bankPick = t.closest('[data-acc-bank-pick]');
      if (bankPick) {
        qsa('[data-acc-bank-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b === bankPick)));
        toast(`Selected ${qs('strong', bankPick)?.textContent || 'Bank Account'}`);
        return;
      }

      const reconMatch = t.closest('[data-reconcile-match]');
      if (reconMatch) {
        const pair = reconMatch.closest('.w-acc-recon-pair');
        if (!pair) return;
        const next = pair.getAttribute('data-matched') !== 'true';
        pair.setAttribute('data-matched', String(next));
        reconMatch.textContent = next ? 'Matched' : 'Match Entry';
        reconMatch.className = next ? 'w-btn w-btn-secondary w-btn-sm' : 'w-btn w-btn-primary w-btn-sm';
        syncReconSummary();
        toast(next ? 'Bank line matched to ledger' : 'Match removed');
        return;
      }

      const reconCreate = t.closest('[data-acc-reconcile-create]');
      if (reconCreate) {
        const pair = reconCreate.closest('.w-acc-recon-pair');
        if (!pair) return;
        pair.setAttribute('data-matched', 'true');
        reconCreate.textContent = 'Matched';
        reconCreate.disabled = true;
        syncReconSummary();
        toast('Bank charge journal created & matched', { variant: 'success' });
        return;
      }

      const coaFilter = t.closest('[data-acc-coa-filter]');
      if (coaFilter) {
        const f = coaFilter.getAttribute('data-acc-coa-filter') || 'all';
        qsa('[data-acc-coa-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === coaFilter)));
        qsa('#acc-coa-body tr').forEach((r) => {
          r.hidden = f !== 'all' && r.getAttribute('data-coa-type') !== f;
        });
        return;
      }

      /* Tax & e-Faktur: Multi-NPWP Switcher */
      const entBtn = t.closest('[data-tax-entity]');
      if (entBtn) {
        qsa('[data-tax-entity]').forEach((b) => b.setAttribute('aria-pressed', String(b === entBtn)));
        const npwp = entBtn.getAttribute('data-tax-entity') || '';
        const out = qs('#tax-active-npwp');
        if (out) out.textContent = npwp;
        toast(`Switched entity: ${npwp}`);
        return;
      }

      /* Tax & e-Faktur: e-Faktur Direction Filter & DJP Upload */
      const dirBtn = t.closest('[data-efaktur-dir]');
      if (dirBtn) {
        const dir = dirBtn.getAttribute('data-efaktur-dir') || 'all';
        qsa('[data-efaktur-dir]').forEach((b) => b.setAttribute('aria-pressed', String(b === dirBtn)));
        qsa('#tax-efaktur-body tr').forEach((r) => {
          r.hidden = dir !== 'all' && r.getAttribute('data-efaktur-type') !== dir;
        });
        return;
      }

      if (t.closest('[data-efaktur-upload]')) {
        let uploaded = 0;
        qsa('#tax-efaktur-body tr[data-tax-status="pending"]').forEach((row) => {
          row.setAttribute('data-tax-status', 'approved');
          const pill = qs('.w-status-pill', row);
          if (pill) {
            pill.setAttribute('data-tint', 'mint');
            pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>DJP Approved</span>';
          }
          uploaded++;
        });
        const quota = qs('#tax-nsfp-left');
        if (quota && uploaded > 0) quota.textContent = String(Math.max(0, Number(quota.textContent || 120) - uploaded));
        toast(uploaded > 0 ? `Uploaded ${uploaded} e-Faktur to DJP` : 'All e-Faktur already approved', { variant: 'success' });
        return;
      }

      /* Tax & e-Faktur: Open BPE Receipt Modal */
      const bpeBtn = t.closest('[data-bpe-open]');
      if (bpeBtn) {
        if (qs('#bpe-ntte')) qs('#bpe-ntte').textContent = bpeBtn.getAttribute('data-bpe-ntte') || 'NTTE-2026-884120';
        if (qs('#bpe-period')) qs('#bpe-period').textContent = bpeBtn.getAttribute('data-bpe-period') || 'Nov 2026 · PPN';
        if (qs('#bpe-amount')) qs('#bpe-amount').textContent = bpeBtn.getAttribute('data-bpe-amount') || '$1,240.00';
        openModal('dialog-bpe-receipt');
        return;
      }

      /* Expense: OCR Receipt Inspector */
      const expInsp = t.closest('[data-exp-inspect]');
      if (expInsp) {
        const merch = expInsp.getAttribute('data-exp-merch') || 'Merchant';
        const amt = expInsp.getAttribute('data-exp-amt') || '$0.00';
        const cat = expInsp.getAttribute('data-exp-cat-lbl') || 'Travel';
        const over = expInsp.getAttribute('data-exp-over') === 'true';
        if (qs('#ocr-merchant')) qs('#ocr-merchant').textContent = merch;
        if (qs('#ocr-amount')) qs('#ocr-amount').textContent = amt;
        if (qs('#ocr-category')) qs('#ocr-category').textContent = cat;
        const flag = qs('#ocr-policy-flag');
        if (flag) {
          flag.setAttribute('data-policy', over ? 'warn' : 'ok');
          flag.textContent = over ? 'Policy Alert: Exceeds $150 meal/travel cap' : 'Policy Check: Within department limit';
        }
        return;
      }

      const advBtn = t.closest('[data-advance-settle]');
      if (advBtn) {
        const row = advBtn.closest('tr');
        const pill = row ? qs('.w-status-pill', row) : null;
        if (pill) {
          pill.setAttribute('data-tint', 'mint');
          pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Settled</span>';
        }
        if (advBtn.parentElement) advBtn.parentElement.innerHTML = '<span class="w-card-sub">Closed</span>';
        toast('Cash advance settled', { variant: 'success' });
        return;
      }

      const trvBtn = t.closest('[data-travel-approve]');
      if (trvBtn) {
        const row = trvBtn.closest('tr');
        const pill = row ? qs('.w-status-pill', row) : null;
        if (pill) {
          pill.setAttribute('data-tint', 'mint');
          pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Approved</span>';
        }
        if (trvBtn.parentElement) trvBtn.parentElement.innerHTML = '<span class="w-card-sub">Ticketed</span>';
        toast('Business travel approved', { variant: 'success' });
        return;
      }

      const lockBtn = t.closest('[data-merchant-lock]');
      if (lockBtn) {
        const next = lockBtn.getAttribute('aria-pressed') !== 'true';
        lockBtn.setAttribute('aria-pressed', String(next));
        toast(`${lockBtn.textContent.trim()} ${next ? 'allowed' : 'blocked'}`);
        return;
      }

      /* Pay: Checkout Method Switcher */
      const payMeth = t.closest('[data-pay-method]');
      if (payMeth) {
        const method = payMeth.getAttribute('data-pay-method') || 'va';
        qsa('[data-pay-method]').forEach((b) => b.setAttribute('aria-pressed', String(b === payMeth)));
        qsa('[data-pay-view]').forEach((v) => {
          v.hidden = v.getAttribute('data-pay-view') !== method;
        });
        recomputePaySimulator();
        return;
      }

      /* Pay: Batch Disbursement */
      if (t.closest('[data-payout-disburse]')) {
        const checked = qsa('[data-payout-check]:checked');
        if (checked.length === 0) {
          toast('Select at least 1 vendor payout', { variant: 'warning' });
          return;
        }
        checked.forEach((chk) => {
          const row = chk.closest('tr');
          chk.checked = false;
          chk.disabled = true;
          const pill = row ? qs('.w-status-pill', row) : null;
          if (pill) {
            pill.setAttribute('data-tint', 'mint');
            pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Disbursed</span>';
          }
        });
        recomputeBatchPayout();
        toast(`Disbursed ${checked.length} vendor transfer(s)`, { variant: 'success' });
        return;
      }

      /* Capital: Tenure Selector & Repayment */
      const tenBtn = t.closest('[data-cap-tenure]');
      if (tenBtn) {
        qsa('[data-cap-tenure]').forEach((b) => b.setAttribute('aria-pressed', String(b === tenBtn)));
        recomputeCapital();
        return;
      }

      const payInstBtn = t.closest('[data-cap-pay-inst]');
      if (payInstBtn) {
        const row = payInstBtn.closest('tr');
        const pill = row ? qs('.w-status-pill', row) : null;
        if (pill) {
          pill.setAttribute('data-tint', 'mint');
          pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Paid</span>';
        }
        if (payInstBtn.parentElement) payInstBtn.parentElement.innerHTML = '<span class="w-card-sub">Settled</span>';
        toast('Installment paid', { variant: 'success' });
        return;
      }

      /* HR & Payroll: Payroll Wizard, Employee Drawer, Payslip, OKR */
      const payStepBtn = t.closest('[data-payroll-step]');
      if (payStepBtn) {
        const step = Number(payStepBtn.getAttribute('data-payroll-step') || 1);
        qsa('[data-payroll-panel]').forEach((p) => {
          p.hidden = Number(p.getAttribute('data-payroll-panel')) !== step;
        });
        qsa('.w-pay-step[data-step-idx]').forEach((s) => {
          const idx = Number(s.getAttribute('data-step-idx'));
          s.setAttribute('data-state', idx < step ? 'done' : idx === step ? 'current' : 'pending');
        });
        return;
      }

      const empInsp = t.closest('[data-emp-inspect]');
      if (empInsp) {
        if (qs('#emp-drawer-name')) qs('#emp-drawer-name').textContent = empInsp.getAttribute('data-emp-name') || 'Employee';
        if (qs('#emp-drawer-nik')) qs('#emp-drawer-nik').textContent = empInsp.getAttribute('data-emp-nik') || '3171029901880001';
        if (qs('#emp-drawer-ptkp')) qs('#emp-drawer-ptkp').textContent = empInsp.getAttribute('data-emp-ptkp') || 'TK/0';
        if (qs('#emp-drawer-bpjs')) qs('#emp-drawer-bpjs').textContent = empInsp.getAttribute('data-emp-bpjs') || 'Active (4% + 1%)';
        openModal('dialog-emp-drawer');
        return;
      }

      if (t.closest('[data-payslip-open]')) {
        openModal('dialog-payslip');
        return;
      }

      const okrBtn = t.closest('[data-okr-bump]');
      if (okrBtn) {
        const wrap = okrBtn.closest('.w-soft-panel, .w-card');
        const fill = wrap ? qs('.w-progress-capsule-fill', wrap) : null;
        const pct = wrap ? qs('[data-okr-pct]', wrap) : null;
        if (fill && pct) {
          const next = Math.min(100, (parseInt(pct.textContent || '70', 10) || 70) + 10);
          fill.style.inlineSize = `${next}%`;
          pct.textContent = `${next}%`;
          toast(`OKR updated to ${next}%`, { variant: 'success' });
        }
        return;
      }

      /* Flex: Benefit Redemption */
      const flexBtn = t.closest('[data-flex-redeem]');
      if (flexBtn) {
        const ptsCost = Number(flexBtn.getAttribute('data-flex-pts') || 200);
        const balEl = qs('#flex-points-balance');
        if (balEl) {
          const cur = Number((balEl.textContent || '1250').replace(/[^0-9]/g, '')) || 1250;
          balEl.textContent = `${Math.max(0, cur - ptsCost).toLocaleString('en-US')} pts`;
        }
        flexBtn.disabled = true;
        flexBtn.textContent = 'Redeemed';
        toast(`Benefit redeemed (-${ptsCost} pts)`, { variant: 'success' });
        return;
      }

      /* University: Course Filter, Quiz & Certificate */
      const lmsCat = t.closest('[data-lms-cat]');
      if (lmsCat) {
        const cat = lmsCat.getAttribute('data-lms-cat') || 'all';
        qsa('[data-lms-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b === lmsCat)));
        qsa('.w-course-card[data-course-cat]').forEach((card) => {
          card.hidden = cat !== 'all' && card.getAttribute('data-course-cat') !== cat;
        });
        return;
      }

      const quizOpt = t.closest('[data-quiz-pick]');
      if (quizOpt) {
        qsa('[data-quiz-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b === quizOpt)));
        return;
      }

      if (t.closest('[data-quiz-submit]')) {
        const picked = qs('[data-quiz-pick][aria-pressed="true"]');
        const res = qs('#lms-quiz-result');
        if (!picked) {
          toast('Select an answer first', { variant: 'warning' });
          return;
        }
        const ok = picked.getAttribute('data-correct') === 'true';
        if (res) {
          res.hidden = false;
          res.setAttribute('data-policy', ok ? 'ok' : 'warn');
          res.textContent = ok ? 'Passed (100%): Certificate unlocked!' : 'Incorrect answer. Review Module 2 and retry.';
        }
        if (ok && qs('#lms-cert-status')) qs('#lms-cert-status').textContent = 'Verified';
        toast(ok ? 'Quiz passed!' : 'Try again', { variant: ok ? 'success' : 'warning' });
        return;
      }

      if (t.closest('[data-cert-open]')) {
        openModal('dialog-certificate');
        return;
      }

      /* CRM: 3-Pane Context Sync, Note Mode, Kanban Move, Broadcast */
      const crmTh = t.closest('[data-crm-thread]');
      if (crmTh) {
        const name = crmTh.getAttribute('data-crm-thread') || 'Contact';
        if (qs('#crm-ctx-name')) qs('#crm-ctx-name').textContent = name.split(' (')[0];
        if (qs('#crm-ctx-channel')) qs('#crm-ctx-channel').textContent = name.includes('Instagram') ? 'Instagram DM' : name.includes('Web') ? 'Web Chat' : 'WhatsApp API';
        if (qs('#crm-ctx-deal')) qs('#crm-ctx-deal').textContent = name.includes('Mira') ? 'Order #ORD-902 ($204)' : '25-Seat Annual ($14,500)';
        return;
      }

      const noteBtn = t.closest('[data-crm-note-mode]');
      if (noteBtn) {
        const next = noteBtn.getAttribute('aria-pressed') !== 'true';
        noteBtn.setAttribute('aria-pressed', String(next));
        noteBtn.textContent = next ? 'Internal Note: ON' : 'Internal Note';
        return;
      }

      const kMove = t.closest('[data-kanban-move]');
      if (kMove) {
        const card = kMove.closest('.w-deal-card');
        const targetCol = qs('#crm-kanban-won');
        if (card && targetCol) {
          targetCol.appendChild(card);
          kMove.remove();
          toast('Deal moved to Closed Won', { variant: 'success' });
        }
        return;
      }

      if (t.closest('[data-wa-broadcast-send]')) {
        const tbody = qs('#crm-broadcast-body');
        if (tbody) {
          const tr = document.createElement('tr');
          tr.innerHTML = '<th scope="row">Q4 Renewal Promo</th><td>WhatsApp API</td><td class="w-col-num w-tabular">420</td><td><span class="w-status-pill" data-tint="mint"><span class="w-status-dot" aria-hidden="true"></span><span>Queued</span></span></td>';
          tbody.prepend(tr);
        }
        toast('WhatsApp broadcast queued', { variant: 'success' });
        return;
      }

      /* POS: Split Pay, Floor Table, KDS Bump, Shift Close */
      const posPay = t.closest('[data-pos-pay]');
      if (posPay) {
        qsa('[data-pos-pay]').forEach((b) => b.setAttribute('aria-pressed', String(b === posPay)));
        const lbl = qs('#pos-pay-method-label');
        if (lbl) lbl.textContent = posPay.textContent.trim();
        return;
      }

      const tblBtn = t.closest('[data-floor-table]');
      if (tblBtn) {
        const occ = tblBtn.getAttribute('data-occupied') === 'true';
        const next = !occ;
        tblBtn.setAttribute('data-occupied', String(next));
        tblBtn.setAttribute('aria-pressed', String(next));
        const st = qs('span', tblBtn);
        if (st) st.textContent = next ? 'Occupied' : 'Available';
        return;
      }

      const kdsBtn = t.closest('[data-kds-bump]');
      if (kdsBtn) {
        const ticket = kdsBtn.closest('.w-kds-ticket');
        if (ticket) {
          ticket.setAttribute('data-kds-state', 'ready');
          const pill = qs('.w-status-pill', ticket);
          if (pill) {
            pill.setAttribute('data-tint', 'mint');
            pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Ready</span>';
          }
          kdsBtn.disabled = true;
          kdsBtn.textContent = 'Served';
          toast('Order marked ready', { variant: 'success' });
        }
        return;
      }

      if (t.closest('[data-shift-close]')) {
        const st = qs('#pos-shift-status');
        if (st) {
          st.setAttribute('data-tint', 'mint');
          st.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Reconciled</span>';
        }
        toast('Shift cash drawer reconciled ($0.00 variance)', { variant: 'success' });
        return;
      }

      /* Omnichannel: Sync, Stock Push, AWB Modal */
      if (t.closest('[data-omni-sync]')) {
        toast('Synced Shopee, Tokopedia, TikTok Shop & Lazada', { variant: 'success' });
        return;
      }

      if (t.closest('[data-omni-push]')) {
        toast('Master SKU stock pushed to all 4 marketplaces', { variant: 'success' });
        return;
      }

      const awbBtn = t.closest('[data-awb-open]');
      if (awbBtn) {
        if (qs('#awb-order-id')) qs('#awb-order-id').textContent = awbBtn.getAttribute('data-awb-order') || 'ORD-902';
        if (qs('#awb-courier')) qs('#awb-courier').textContent = awbBtn.getAttribute('data-awb-courier') || 'JNE Express · AWB-8812940';
        openModal('dialog-awb-label');
        return;
      }

      /* Sign: Pad Clear, Mode, Apply & Marker Placement */
      if (t.closest('[data-sig-clear]')) {
        const c = qs('#sig-draw-canvas');
        if (c && c instanceof HTMLCanvasElement) c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
        return;
      }

      const sigMode = t.closest('[data-sig-mode]');
      if (sigMode) {
        const mode = sigMode.getAttribute('data-sig-mode') || 'draw';
        qsa('[data-sig-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b === sigMode)));
        if (qs('#sig-pad-draw')) qs('#sig-pad-draw').hidden = mode !== 'draw';
        if (qs('#sig-pad-type')) qs('#sig-pad-type').hidden = mode !== 'type';
        return;
      }

      if (t.closest('[data-sig-apply]')) {
        const box = qs('.w-sign-box[data-sign-stamp="vault-doc-1"]');
        if (box) {
          box.setAttribute('data-signed', 'true');
          box.setAttribute('aria-pressed', 'true');
          const st = qs('[data-sign-status]', box);
          if (st) st.textContent = 'Signed via Pad';
        }
        closeModal(qs('#dialog-sig-pad'));
        toast('Signature applied to document', { variant: 'success' });
        return;
      }

      const markerBtn = t.closest('[data-place-marker]');
      if (markerBtn) {
        const kind = markerBtn.getAttribute('data-place-marker') || 'Signature';
        const strip = qs('#sign-placed-markers');
        if (strip) {
          const chip = document.createElement('span');
          chip.className = 'w-doc-marker';
          chip.textContent = `${kind} Field`;
          strip.appendChild(chip);
        }
        toast(`Placed ${kind} marker on canvas`);
        return;
      }

      /* Workplace: Visual Node Inspector & Collections */
      const wfNode = t.closest('[data-wf-node]');
      if (wfNode) {
        qsa('[data-wf-node]').forEach((n) => n.setAttribute('aria-current', String(n === wfNode)));
        if (qs('#wf-insp-title')) qs('#wf-insp-title').value = qs('strong', wfNode)?.textContent || '';
        if (qs('#wf-insp-desc')) qs('#wf-insp-desc').value = qs('span.w-card-sub', wfNode)?.textContent || '';
        return;
      }

      const collView = t.closest('[data-coll-view]');
      if (collView) {
        const v = collView.getAttribute('data-coll-view') || 'table';
        qsa('[data-coll-view]').forEach((b) => b.setAttribute('aria-pressed', String(b === collView)));
        if (qs('#wp-coll-table')) qs('#wp-coll-table').hidden = v !== 'table';
        if (qs('#wp-coll-kanban')) qs('#wp-coll-kanban').hidden = v !== 'kanban';
        return;
      }

      if (t.closest('[data-coll-add-col]')) {
        const cols = qs('#wp-coll-cols');
        if (cols) {
          const tag = document.createElement('span');
          tag.className = 'w-tag';
          tag.setAttribute('data-tint', 'blue');
          tag.textContent = 'Priority';
          cols.appendChild(tag);
        }
        toast('Added column to Collection');
        return;
      }

      /* ERP: Multi-Entity Switcher, Work Order Advance & Intercompany Transfer */
      const erpEnt = t.closest('[data-erp-entity]');
      if (erpEnt) {
        qsa('[data-erp-entity]').forEach((b) => b.setAttribute('aria-pressed', String(b === erpEnt)));
        const ent = erpEnt.getAttribute('data-erp-entity') || 'Consolidated';
        const map = {
          Consolidated: { rev: '$1,420,800', inv: '2,480 SKUs', wo: '6' },
          Utama: { rev: '$940,200', inv: '1,620 SKUs', wo: '4' },
          Retail: { rev: '$480,600', inv: '860 SKUs', wo: '2' },
        };
        const d = map[ent] || map.Consolidated;
        if (qs('#erp-kpi-rev')) qs('#erp-kpi-rev').textContent = d.rev;
        if (qs('#erp-kpi-inv')) qs('#erp-kpi-inv').textContent = d.inv;
        if (qs('#erp-kpi-wo')) qs('#erp-kpi-wo').textContent = d.wo;
        toast(`Switched ERP entity: ${ent}`);
        return;
      }

      const woAdv = t.closest('[data-wo-advance]');
      if (woAdv) {
        const card = woAdv.closest('.w-deal-card');
        const fin = qs('#erp-wo-finished');
        if (card && fin) {
          fin.appendChild(card);
          woAdv.remove();
          toast('Work Order completed & moved to Finished Goods', { variant: 'success' });
        }
        return;
      }

      const erpTrf = t.closest('[data-erp-transfer]');
      if (erpTrf) {
        const row = erpTrf.closest('tr');
        const pill = row ? qs('.w-status-pill', row) : null;
        if (pill) {
          pill.setAttribute('data-tint', 'blue');
          pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>In Transit</span>';
        }
        if (erpTrf.parentElement) erpTrf.parentElement.innerHTML = '<span class="w-card-sub">Dispatched</span>';
        toast('Intercompany stock transfer dispatched', { variant: 'success' });
      }
    });

    /* Workplace: Node Inspector Submit */
    const wfInspForm = qs('#form-wf-inspector');
    if (wfInspForm) {
      wfInspForm.noValidate = true;
      wfInspForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const active = qs('[data-wf-node][aria-current="true"]');
        if (active) {
          const ttl = qs('#wf-insp-title', wfInspForm)?.value.trim();
          const dsc = qs('#wf-insp-desc', wfInspForm)?.value.trim();
          if (ttl && qs('strong', active)) qs('strong', active).textContent = ttl;
          if (dsc && qs('span.w-card-sub', active)) qs('span.w-card-sub', active).textContent = dsc;
        }
        toast('Workflow node updated', { variant: 'success' });
      });
    }

    /* ERP: New Work Order Submit */
    const woForm = qs('#form-erp-wo');
    if (woForm) {
      woForm.noValidate = true;
      woForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const item = qs('#erp-wo-item', woForm)?.value.trim() || 'POS Terminal Batch';
        const qty = qs('#erp-wo-qty', woForm)?.value || '50';
        const col = qs('#erp-wo-planned');
        if (col) {
          const card = document.createElement('div');
          card.className = 'w-deal-card';
          card.innerHTML = `<strong>${esc(item)}</strong><span class="w-card-sub">Qty: ${esc(qty)} units</span><button type="button" class="w-btn w-btn-secondary w-btn-sm" data-wo-advance>Complete &rarr;</button>`;
          col.appendChild(card);
        }
        closeModal(woForm.closest('dialog'));
        woForm.reset();
        toast('Work Order scheduled', { variant: 'success' });
      });
    }

    /* Flex: EWA Withdraw Submit */
    const ewaForm = qs('#form-ewa-withdraw');
    if (ewaForm) {
      ewaForm.noValidate = true;
      ewaForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const req = Number(qs('[data-ewa-slider]', ewaForm)?.value || 250);
        const availEl = qs('#flex-ewa-avail');
        if (availEl) {
          const cur = Number((availEl.textContent || '800').replace(/[^0-9.]/g, '')) || 800;
          availEl.textContent = `$${Math.max(0, cur - req).toFixed(0)}`;
        }
        const tbody = qs('#flex-ewa-history');
        if (tbody) {
          const tr = document.createElement('tr');
          tr.innerHTML = `<td class="w-tabular">2026-12-09</td><th scope="row">Instant EWA Transfer</th><td class="w-col-num w-tabular">$${req.toFixed(2)}</td><td><span class="w-status-pill" data-tint="mint"><span class="w-status-dot" aria-hidden="true"></span><span>Disbursed</span></span></td>`;
          tbody.prepend(tr);
        }
        toast(`$${req.toFixed(2)} EWA transfer initiated`, { variant: 'success' });
      });
    }

    /* Accounting: Multi-Line Journal Modal Submit */
    const jnlForm = qs('#form-journal');
    if (jnlForm) {
      jnlForm.noValidate = true;
      jnlForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!syncJournalBalance()) {
          toast('Total Debit and Total Credit must be equal and > 0', { variant: 'danger' });
          return;
        }
        const ref = qs('#jnl-ref', jnlForm)?.value.trim() || 'JNL-2026-085';
        const date = qs('#jnl-date', jnlForm)?.value || '2026-12-09';
        const desc = qs('#jnl-desc', jnlForm)?.value.trim() || 'Manual Journal';
        const legs = qsa('#jnl-lines-body tr', jnlForm).map((row) => ({
          code: qs('[data-jnl-acct]', row)?.value || '1101 BCA Operational',
          dr: Math.max(0, Number(qs('[data-jnl-debit]', row)?.value || 0)),
          cr: Math.max(0, Number(qs('[data-jnl-credit]', row)?.value || 0)),
        }));
        const total = legs.reduce((sum, l) => sum + l.dr, 0);
        const tbody = qs('#acc-journal-body');
        if (tbody) {
          const tr = document.createElement('tr');
          tr.setAttribute('data-acc-status', 'posted');
          tr.setAttribute('data-jnl-ref', ref);
          tr.setAttribute('data-jnl-date', date);
          tr.setAttribute('data-jnl-desc', desc);
          tr.setAttribute('data-jnl-legs', JSON.stringify(legs));
          tr.innerHTML = `<td class="w-tabular">${esc(ref)}</td><td class="w-tabular">${esc(date)}</td><th scope="row">${esc(desc)}</th><td>${legs.length} lines</td><td class="w-col-num w-tabular" data-usd="${total.toFixed(2)}">${fmtAccMoney(total)}</td><td><span class="w-status-pill" data-tint="mint"><span class="w-status-dot" aria-hidden="true"></span><span>Posted</span></span></td><td><button type="button" class="w-row-action" data-acc-inspect-jnl>Inspect</button></td>`;
          tbody.prepend(tr);
        }
        closeModal(jnlForm.closest('dialog'));
        jnlForm.reset();
        toast('Journal entry posted', { variant: 'success' });
      });
    }

    /* Accounting: Save Line-Item Invoice */
    const invForm = qs('#form-acc-invoice');
    if (invForm) {
      invForm.noValidate = true;
      invForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const cust = qs('#inv-customer', invForm)?.value.trim() || 'PT Mitra Utama';
        const due = qs('#inv-due', invForm)?.value || '2026-12-23';
        const grand = qs('#inv-grand')?.textContent || '$0.00';
        const tbody = qs('#acc-sales-body');
        if (tbody) {
          const tr = document.createElement('tr');
          tr.setAttribute('data-inv-status', 'open');
          tr.setAttribute('data-inv-no', 'INV-2026-420');
          tr.setAttribute('data-inv-cust', cust);
          tr.setAttribute('data-inv-due', due);
          tr.innerHTML = `<td class="w-tabular">INV-2026-420</td><th scope="row">${esc(cust)}</th><td class="w-tabular">${esc(due)}</td><td class="w-col-num w-tabular">${esc(grand)}</td><td class="w-col-num w-tabular" data-inv-bal-cell>${esc(grand)}</td><td><span class="w-status-pill" data-tint="amber"><span class="w-status-dot" aria-hidden="true"></span><span>Open</span></span></td><td><div class="w-inline-row"><button type="button" class="w-row-action" data-acc-inspect-inv>Inspect</button><button type="button" class="w-row-action" data-acc-inv-pay>Pay</button></div></td>`;
          tbody.prepend(tr);
        }
        closeModal(invForm.closest('dialog'));
        toast(`Invoice created for ${cust} (${grand})`, { variant: 'success' });
      });
    }

    /* Accounting: New Bill, Asset & CoA Modals */
    const accBillForm = qs('#form-acc-bill');
    if (accBillForm) {
      accBillForm.noValidate = true;
      accBillForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const vendor = qs('#bill-vendor', accBillForm)?.value.trim() || 'Vendor Partner';
        const due = qs('#bill-due', accBillForm)?.value || '2026-12-25';
        const amt = Math.max(1, Number(qs('#bill-amt', accBillForm)?.value || 1000));
        const tbody = qs('#acc-purchases-body');
        if (tbody) {
          const tr = document.createElement('tr');
          tr.setAttribute('data-po-cat', 'unpaid');
          tr.innerHTML = `<td class="w-tabular">BILL-2026-210</td><td><span class="w-tag">Bill</span></td><th scope="row">${esc(vendor)}</th><td class="w-tabular">${esc(due)}</td><td class="w-col-num w-tabular" data-usd="${amt.toFixed(2)}">${fmtAccMoney(amt)}</td><td><span class="w-status-pill" data-tint="amber"><span class="w-status-dot" aria-hidden="true"></span><span>Unpaid</span></span></td><td><button type="button" class="w-btn w-btn-secondary w-btn-sm" data-acc-bill-pay>Pay Bill</button></td>`;
          tbody.prepend(tr);
        }
        closeModal(accBillForm.closest('dialog'));
        accBillForm.reset();
        toast(`Vendor bill saved for ${vendor}`, { variant: 'success' });
      });
    }

    const assetForm = qs('#form-acc-asset');
    if (assetForm) {
      assetForm.noValidate = true;
      assetForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = qs('#asset-name', assetForm)?.value.trim() || 'New Equipment';
        const cost = Math.max(1, Number(qs('#asset-cost', assetForm)?.value || 1000));
        const yrs = Math.max(1, Number(qs('#asset-years', assetForm)?.value || 4));
        const tbody = qs('#acc-assets-body');
        if (tbody) {
          const tr = document.createElement('tr');
          tr.setAttribute('data-monthly-dep', (cost / (yrs * 12)).toFixed(2));
          tr.setAttribute('data-accum', '0');
          tr.setAttribute('data-nbv', cost.toFixed(2));
          tr.innerHTML = `<td class="w-tabular">FA-005</td><th scope="row">${esc(name)}</th><td class="w-tabular">2026-12-09</td><td>SL ${yrs}yr</td><td class="w-col-num w-tabular" data-usd="${cost.toFixed(2)}">${fmtAccMoney(cost)}</td><td class="w-col-num w-tabular" data-asset-accum data-usd="0">${fmtAccMoney(0)}</td><td class="w-col-num w-tabular" data-asset-nbv data-usd="${cost.toFixed(2)}">${fmtAccMoney(cost)}</td>`;
          tbody.appendChild(tr);
        }
        closeModal(assetForm.closest('dialog'));
        assetForm.reset();
        toast(`Registered fixed asset: ${name}`, { variant: 'success' });
      });
    }

    const coaForm = qs('#form-acc-coa');
    if (coaForm) {
      coaForm.noValidate = true;
      coaForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const code = qs('#coa-code', coaForm)?.value.trim() || '5305';
        const type = qs('#coa-type', coaForm)?.value || 'expense';
        const name = qs('#coa-name', coaForm)?.value.trim() || 'New Account';
        const normal = type === 'asset' || type === 'expense' ? 'Debit' : 'Credit';
        const tbody = qs('#acc-coa-body');
        if (tbody) {
          const tr = document.createElement('tr');
          tr.setAttribute('data-coa-type', type);
          tr.innerHTML = `<td class="w-tabular">${esc(code)}</td><th scope="row">${esc(name)}</th><td>${esc(type.charAt(0).toUpperCase() + type.slice(1))}</td><td>${normal}</td><td class="w-col-num w-tabular" data-usd="0">${fmtAccMoney(0)}</td><td><span class="w-status-pill" data-tint="mint"><span class="w-status-dot" aria-hidden="true"></span><span>Active</span></span></td>`;
          tbody.appendChild(tr);
        }
        closeModal(coaForm.closest('dialog'));
        coaForm.reset();
        toast(`Added account ${code} ${name}`, { variant: 'success' });
      });
    }

    /* Tax & e-Faktur: e-Bupot Submit */
    const bupotForm = qs('#form-ebupot-calc');
    if (bupotForm) {
      bupotForm.noValidate = true;
      bupotForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const vendor = qs('#ebupot-vendor', bupotForm)?.value.trim() || 'Vendor Partner';
        const tax = qs('#ebupot-tax-out')?.textContent || '$0.00';
        const tbody = qs('#tax-ebupot-body');
        if (tbody) {
          const tr = document.createElement('tr');
          tr.innerHTML = `<td class="w-tabular">BP-2026-099</td><th scope="row">${esc(vendor)}</th><td>PPh 23 (2%)</td><td class="w-col-num w-tabular">${esc(tax)}</td><td><span class="w-status-pill" data-tint="mint"><span class="w-status-dot" aria-hidden="true"></span><span>Issued</span></span></td>`;
          tbody.prepend(tr);
        }
        toast('e-Bupot withholding slip issued', { variant: 'success' });
      });
    }

    /* Tax & e-Faktur: e-Billing Generator */
    const billForm = qs('#form-ebilling-gen');
    if (billForm) {
      billForm.noValidate = true;
      billForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const kap = qs('#ebilling-kap', billForm)?.value || '411211-100';
        const amt = Number(qs('#ebilling-amt', billForm)?.value || 1000).toFixed(2);
        const code = `0399 4112 8821 ${Math.floor(100 + Math.random() * 899)}`;
        if (qs('#ebilling-code-out')) qs('#ebilling-code-out').textContent = code;
        const tbody = qs('#tax-ebilling-body');
        if (tbody) {
          const tr = document.createElement('tr');
          tr.innerHTML = `<td class="w-tabular">${esc(code)}</td><td>${esc(kap)}</td><td class="w-col-num w-tabular">$${amt}</td><td><span class="w-status-pill" data-tint="amber"><span class="w-status-dot" aria-hidden="true"></span><span>Unpaid</span></span></td>`;
          tbody.prepend(tr);
        }
        toast('ID Billing code generated', { variant: 'success' });
      });
    }

    /* Pay: Create Payment Link */
    const payForm = qs('#form-pay-link');
    if (payForm) {
      payForm.noValidate = true;
      payForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const cust = qs('#pay-link-cust', payForm)?.value.trim() || 'Client';
        const amt = Number(qs('#pay-link-amount', payForm)?.value || 250).toFixed(2);
        const tbody = qs('#pay-links-body');
        if (tbody) {
          const tr = document.createElement('tr');
          tr.innerHTML = `<td class="w-tabular">PL-8829</td><th scope="row">${esc(cust)}</th><td class="w-col-num w-tabular">$${amt}</td><td><span class="w-status-pill" data-tint="amber"><span class="w-status-dot" aria-hidden="true"></span><span>Awaiting</span></span></td>`;
          tbody.prepend(tr);
        }
        toast(`Payment link created ($${amt})`, { variant: 'success' });
      });
    }

    /* Capital: Drawdown Submit */
    const capForm = qs('#form-cap-drawdown');
    if (capForm) {
      capForm.noValidate = true;
      capForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const adv = qs('#cap-advance-max')?.textContent || '$0.00';
        if (adv === '$0.00') {
          toast('Select at least 1 unpaid invoice first', { variant: 'warning' });
          return;
        }
        const tbody = qs('#cap-repay-body');
        if (tbody) {
          const tr = document.createElement('tr');
          tr.innerHTML = `<td class="w-tabular">FAC-2026-09</td><th scope="row">Invoice Financing Drawdown</th><td class="w-col-num w-tabular">${esc(adv)}</td><td><span class="w-status-pill" data-tint="blue"><span class="w-status-dot" aria-hidden="true"></span><span>Active</span></span></td><td><button type="button" class="w-btn w-btn-secondary w-btn-sm" data-cap-pay-inst>Pay Now</button></td>`;
          tbody.prepend(tr);
        }
        toast(`Facility drawdown submitted (${adv})`, { variant: 'success' });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
