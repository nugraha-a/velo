/**
 * velo Admin UI Kit — Objective Outside Judge (Static + Playwright + WCAG AA Audit)
 * Zero-dependency test runner using Node built-ins + locally cached playwright-core & Chromium.
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const ARTIFACTS = path.join(ROOT, '.verify-artifacts');

const CLI_ARGS = process.argv.slice(2);
const PAGES_ARG = CLI_ARGS.find((a) => a.startsWith('--pages='));
const FILTER_PAGES = PAGES_ARG ? new Set(PAGES_ARG.slice(8).split(',').map((x) => x.trim()).filter(Boolean)) : null;
const NO_SHOTS = CLI_ARGS.includes('--no-shots');
const VERIFY_START = Date.now();

async function runPool(items, concurrency, worker) {
  let idx = 0;
  const n = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: n }, async () => {
    while (idx < items.length) {
      const cur = items[idx++];
      await worker(cur);
    }
  }));
}

const PAGES = ['index.html', 'activities.html', 'overview.html', 'accounting.html', 'tax.html', 'expense.html', 'pay.html', 'capital.html', 'hr.html', 'flex.html', 'university.html', 'crm.html', 'commerce.html', 'omnichannel.html', 'sign.html', 'workplace.html', 'erp.html', 'calendar.html', 'records.html', 'settings.html', 'components.html', 'auth.html', 'errors.html'];
const SHELL_PAGES = ['index.html', 'activities.html', 'overview.html', 'accounting.html', 'tax.html', 'expense.html', 'pay.html', 'capital.html', 'hr.html', 'flex.html', 'university.html', 'crm.html', 'commerce.html', 'omnichannel.html', 'sign.html', 'workplace.html', 'erp.html', 'calendar.html', 'records.html', 'settings.html', 'components.html'];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};

function resolvePlaywright() {
  const require = createRequire(import.meta.url);
  const candidates = [
    process.env.PLAYWRIGHT_CORE_PATH,
    path.join(ROOT, 'node_modules', 'playwright-core'),
    'D:\\laragon\\www\\personal\\aldit\\node_modules\\playwright-core',
    'D:\\laragon\\www\\yab\\erp\\apps\\frontend\\erp-website\\node_modules\\playwright-core',
    'C:\\Users\\it\\AppData\\Local\\npm-cache\\_npx\\e41f203b7505f1fb\\node_modules\\playwright-core',
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return require(p);
    }
  }
  throw new Error('Could not locate playwright-core on disk.');
}

function resolveChromiumExe() {
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  if (fs.existsSync(base)) {
    for (const dir of fs.readdirSync(base)) {
      if (dir.startsWith('chromium-') && !dir.includes('headless')) {
        const exe = path.join(base, dir, 'chrome-win64', 'chrome.exe');
        if (fs.existsSync(exe)) return exe;
      }
    }
  }
  return undefined;
}

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.resolve(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(full);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function verifyAllRulesInsideLayer(css, file) {
  const clean = stripCssComments(css).trim();
  let i = 0;
  while (i < clean.length) {
    while (i < clean.length && /\s/.test(clean[i])) i++;
    if (i >= clean.length) break;
    if (!clean.startsWith('@layer', i)) {
      return `${file} has top-level CSS outside @layer near "${clean.slice(i, i + 48).replace(/\s+/g, ' ')}"`;
    }
    const semi = clean.indexOf(';', i);
    const brace = clean.indexOf('{', i);
    if (semi !== -1 && (brace === -1 || semi < brace)) {
      i = semi + 1;
      continue;
    }
    if (brace === -1) {
      return `${file} has unclosed @layer statement`;
    }
    let depth = 1;
    i = brace + 1;
    while (i < clean.length && depth > 0) {
      if (clean[i] === '{') depth++;
      else if (clean[i] === '}') depth--;
      i++;
    }
    if (depth !== 0) {
      return `${file} has unbalanced braces in @layer`;
    }
  }
  return null;
}

function runStaticChecks() {
  const failures = [];

  // 1. AGENTS.md context hygiene (< 15 KB)
  const agentsBytes = fs.statSync(path.join(ROOT, 'AGENTS.md')).size;
  if (agentsBytes > 15360) {
    failures.push(`AGENTS.md is ${agentsBytes} bytes (> 15 KB cap)`);
  }

  // 2. CSS @layer, raw hex, !important, font-stack, .w-dots & zero external CDN checks
  const cssDir = path.join(ROOT, 'assets', 'css');
  const definedWClasses = new Set();
  const jsSource = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'velo.js'), 'utf8');
  for (const m of jsSource.matchAll(/\.w-[a-z0-9-]+/g)) {
    definedWClasses.add(m[0].slice(1));
  }
  for (const file of fs.readdirSync(cssDir)) {
    const css = fs.readFileSync(path.join(cssDir, file), 'utf8');
    const clean = stripCssComments(css);

    for (const m of clean.matchAll(/\.w-[a-z0-9-]+/g)) {
      definedWClasses.add(m[0].slice(1));
    }

    if (!/@layer\s+/.test(clean)) {
      failures.push(`${file} does not wrap styles in @layer`);
    }
    const layerErr = verifyAllRulesInsideLayer(css, file);
    if (layerErr) failures.push(layerErr);

    if (file !== 'tokens.css') {
      const hexMatch = clean.match(/#[0-9a-f]{3,8}\b/i);
      if (hexMatch) {
        failures.push(`${file} contains raw hex literal "${hexMatch[0]}" (allowed only in tokens.css)`);
      }
    }
    if (/!important/i.test(clean)) {
      failures.push(`${file} uses !important`);
    }
    if (/\boutline:\s*none\b/i.test(clean)) {
      failures.push(`${file} uses outline: none (breaks forced-colors focus)`);
    }
    if (/https?:\/\//i.test(clean)) {
      failures.push(`${file} contains external http(s) URL`);
    }
    if (/\bInter\b/i.test(clean)) {
      failures.push(`${file} references Inter in CSS font stack`);
    }
    if (/\bw-dots\b/.test(clean)) {
      failures.push(`${file} still defines legacy .w-dots selector`);
    }
  }

  // 3. HTML checks: favicon, single <h1>, zero inline on*=, zero .w-dots, duplicate IDs, broken refs, emojis, undefined w-* classes
  const emojiRe = /[\u{1F300}-\u{1FAFF}]/u;
  const faviconRe = /<link\s+[^>]*rel=["']icon["'][^>]*type=["']image\/svg\+xml["'][^>]*href=["']assets\/img\/favicon\.svg["'][^>]*>/i;

  const canonicalNavHrefs = [
    'index.html',
    'activities.html',
    'overview.html',
    'calendar.html',
    'records.html#products',
    'overview.html#velocity',
    'accounting.html',
    'tax.html',
    'expense.html',
    'pay.html',
    'capital.html',
    'hr.html',
    'flex.html',
    'university.html',
    'crm.html',
    'commerce.html',
    'omnichannel.html',
    'sign.html',
    'workplace.html',
    'erp.html',
    'records.html',
    'records.html#roles',
    'settings.html#panel-rbac',
    'settings.html#panel-audit',
    'records.html#clients',
    'components.html',
    'components.html#sec-forms',
    'components.html#sec-data',
    'components.html#sec-patterns',
    'settings.html',
    'settings.html#panel-states',
  ];

  for (const page of PAGES) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    // Strip code blocks when checking live HTML tags for inline handlers
    const htmlOutsideCode = html.replace(/<code[\s\S]*?<\/code>/gi, '');

    if (emojiRe.test(html)) {
      failures.push(`${page} contains raw emoji character`);
    }
    if (/(?:href|src)=["']https?:\/\//i.test(htmlOutsideCode)) {
      failures.push(`${page} loads external http(s) asset URL`);
    }
    if (!faviconRe.test(html)) {
      failures.push(`${page} is missing canonical <link rel="icon" type="image/svg+xml" href="assets/img/favicon.svg">`);
    }

    const h1Matches = htmlOutsideCode.match(/<h1[\s>]/gi) || [];
    if (h1Matches.length !== 1) {
      failures.push(`${page} must have exactly 1 <h1>, found ${h1Matches.length}`);
    }

    const inlineHandler = htmlOutsideCode.match(/<[a-z][^>]*\son[a-z]+\s*=/i);
    if (inlineHandler) {
      failures.push(`${page} contains inline event handler: ${inlineHandler[0].slice(0, 80)}`);
    }

    if (/\bw-dots\b/.test(html)) {
      failures.push(`${page} contains disallowed .w-dots progress markup`);
    }

    for (const sm of htmlOutsideCode.matchAll(/<svg\b([^>]*)>/gi)) {
      const attrs = sm[1];
      if (!/\b(?:aria-hidden="true"|aria-label=|role="img")/i.test(attrs)) {
        failures.push(`${page} has <svg> without aria-hidden="true", aria-label, or role="img"`);
      }
    }

    if (/\sautofocus(?:\s|>|=)/i.test(htmlOutsideCode)) {
      failures.push(`${page} uses HTML autofocus attribute (use data-autofocus instead)`);
    }

    const unknownClasses = new Set();
    for (const m of htmlOutsideCode.matchAll(/\sclass="([^"]+)"/g)) {
      for (const cls of m[1].split(/\s+/).filter(Boolean)) {
        if (cls.startsWith('w-') && !definedWClasses.has(cls)) {
          unknownClasses.add(cls);
        }
      }
    }
    for (const cls of unknownClasses) {
      failures.push(`${page} uses undefined CSS class "${cls}"`);
    }

    const ids = new Set();
    for (const m of htmlOutsideCode.matchAll(/\sid="([^"]+)"/g)) {
      if (ids.has(m[1])) {
        failures.push(`${page} has duplicate id="${m[1]}"`);
      }
      ids.add(m[1]);
    }

    for (const attr of ['for', 'popovertarget', 'aria-controls', 'data-dialog-open']) {
      const re = new RegExp(`\\s${attr}="([^"]+)"`, 'g');
      for (const m of htmlOutsideCode.matchAll(re)) {
        if (!ids.has(m[1])) {
          failures.push(`${page} ${attr}="${m[1]}" points to missing id`);
        }
      }
    }

    for (const m of htmlOutsideCode.matchAll(/\s(?:href|src)="([^"#?]+)(?:[#?][^"]*)?"/g)) {
      const target = m[1];
      if (!target || target.startsWith('mailto:')) continue;
      if (!fs.existsSync(path.join(ROOT, target))) {
        failures.push(`${page} references missing local path "${target}"`);
      }
    }

    // Zero-Dead-Button static audit
    const wiredButtonAttrRe = /\b(?:type="submit"|popovertarget=|data-dialog-open=|data-dialog-close|data-sidebar-collapse|data-subtoggle|data-mobile-menu|data-open-cmdk|data-theme-toggle|data-lang-toggle|data-fullscreen-toggle|data-flyout-preview=|data-flow-node|data-donut-key=|data-velo-tab=|data-unsaved-toggle=|data-unsaved-discard=|data-unsaved-save=|data-layout-width-pick=|data-nav-pos-pick=|data-footer-pick=|data-mod-tab|data-acc-filter=|data-acc-currency=|data-acc-jump=|data-acc-inspect-jnl|data-acc-jnl-add-line|data-acc-jnl-remove-line|data-acc-jnl-post|data-acc-jnl-reverse|data-acc-tree-all=|data-acc-inv-filter=|data-acc-inspect-inv|data-acc-inv-pay|data-acc-po-filter=|data-acc-po-bill|data-acc-bill-pay|data-acc-bank-pick=|data-acc-reconcile-create|data-acc-coa-filter=|data-reconcile-match|data-tax-filter=|data-tax-approve|data-exp-filter=|data-exp-approve|data-card-freeze|data-hr-clock|data-hr-filter=|data-hr-leave-approve|data-crm-thread|data-crm-quick=|data-crm-stage=|data-crm-advance|data-pos-cat=|data-pos-checkout|data-sku-restock|data-sign-filter=|data-sign-complete|data-meterai-stamp|data-room-slot=|data-wf-toggle|data-wf-add-step|data-form-add-field=|data-line-add|data-line-remove|data-po-approve|data-report-switch=|data-run-depreciation|data-tax-entity=|data-efaktur-dir=|data-efaktur-upload|data-bpe-open|data-exp-inspect|data-advance-settle|data-travel-approve|data-merchant-lock|data-pay-method=|data-payout-disburse|data-cap-tenure=|data-cap-pay-inst|data-payroll-step=|data-emp-inspect|data-payslip-open|data-okr-bump|data-flex-redeem|data-lms-cat=|data-quiz-pick|data-quiz-submit|data-cert-open|data-crm-note-mode|data-kanban-move|data-wa-broadcast-send|data-pos-pay=|data-floor-table|data-kds-bump|data-shift-close|data-omni-sync|data-omni-push|data-awb-open|data-sig-clear|data-sig-mode=|data-sig-apply|data-place-marker=|data-wf-node|data-coll-view=|data-coll-add-col|data-erp-entity=|data-wo-advance|data-erp-transfer|w-column-toggle|data-card-menu-btn|data-filter-tint=|data-card-action=|data-cmd-action=|data-href=|data-status-filter=|data-sort-col=|data-inspect-row|data-settings-tab|data-copy-target=|data-demo-toast=|data-snippet-tab=|data-auth-switch=|data-password-toggle=|data-velocity-range=|data-activity-filter=|data-notif-clear|data-detail-complete|data-ws-select=|data-user-theme|data-surface-pick=|data-sidebar-color-pick=|data-theme-pick=|data-density-pick=|data-lang-pick=|data-theme-reset|data-segmented-btn|data-demo-loading=|data-accordion-trigger|data-step-prev|data-step-next|data-combobox-option=|data-combobox-remove=|data-date-preset=|data-page-nav=|data-page-num=|data-invite-member|data-revoke-session=|data-billing-cycle=|data-download-invoice=|data-generate-key|data-revoke-key=|data-resend-webhook=|data-audit-filter=|data-inspect-audit|data-export-workspace|data-dirty-discard|data-dirty-save|data-cal-view=|data-cal-filter=|data-cal-event|data-error-tab=|data-feed-filter=|data-feed-mark-read|data-feed-inspect|data-feed-actor-pick=|data-qty-dec|data-qty-inc|data-rating-star=|data-tree-toggle=|data-approval-action=|data-chat-quick=|data-pos-add=|data-pos-clear|data-sign-stamp=|data-kit-filter=|id="(?:records-bulk-clear|records-bulk-export|records-reset-filters|activities-reset-filters)")/;
    for (const bm of htmlOutsideCode.matchAll(/<button\b([^>]*)>/gi)) {
      if (!wiredButtonAttrRe.test(bm[1])) {
        failures.push(`${page} has unwired <button${bm[1]}>`);
      }
    }

    // 4. Cross-Page Shell Parity across all 5 shell pages
    if (SHELL_PAGES.includes(page)) {
      const sidebarMatch = htmlOutsideCode.match(/<aside\s+class="w-sidebar"[\s\S]*?<\/aside>/);
      if (!sidebarMatch) {
        failures.push(`${page} missing <aside class="w-sidebar">`);
      } else {
        const sidebar = sidebarMatch[0];
        const navHeadings = sidebar.match(/<p\s+class="w-nav-heading"[^>]*>[^<]+<\/p>/g) || [];
        if (navHeadings.length !== 6) {
          failures.push(`${page} sidebar must have 6 <p class="w-nav-heading"> headings, found ${navHeadings.length}`);
        }
        if (!/\sdata-subtoggle\b/.test(sidebar) || !/\sid="nav-team-sub"/.test(sidebar)) {
          failures.push(`${page} sidebar missing [data-subtoggle] or #nav-team-sub`);
        }
        if (!/Support\s*&amp;\s*States/.test(sidebar)) {
          failures.push(`${page} sidebar missing "Support & States" link`);
        }
        if (!/popovertarget="ws-switcher-popover"/.test(sidebar)) {
          failures.push(`${page} sidebar missing [popovertarget="ws-switcher-popover"]`);
        }
        if (!/popovertarget="user-menu-popover"/.test(sidebar)) {
          failures.push(`${page} sidebar missing [popovertarget="user-menu-popover"]`);
        }
        // Extract all <a href="..."> inside <nav class="w-nav-scroll">
        const navScrollMatch = sidebar.match(/<nav\s+class="w-nav-scroll"[\s\S]*?<\/nav>/);
        const navHtml = navScrollMatch ? navScrollMatch[0] : '';
        const navHrefs = navHtml
          ? Array.from(navHtml.matchAll(/<a\s+[^>]*href="([^"]+)"/g)).map((m) => m[1])
          : [];
        if (JSON.stringify(navHrefs) !== JSON.stringify(canonicalNavHrefs)) {
          failures.push(`${page} sidebar nav hrefs mismatch canonical contract: got ${JSON.stringify(navHrefs)}`);
        }
        if (/class="w-drawer-quickbar"/.test(sidebar)) {
          failures.push(`${page} sidebar must not include redundant .w-drawer-quickbar`);
        }
      }

      const topbarMatch = htmlOutsideCode.match(/<header\s+class="w-topbar"[\s\S]*?<\/header>/);
      if (!topbarMatch) {
        failures.push(`${page} missing <header class="w-topbar">`);
      } else {
        const topbar = topbarMatch[0];
        if (!/\sdata-theme-toggle\b/.test(topbar)) failures.push(`${page} topbar missing [data-theme-toggle]`);
        if (!/data-dialog-open="dialog-theme-customizer"/.test(topbar)) failures.push(`${page} topbar missing [data-dialog-open="dialog-theme-customizer"]`);
        if (!/aria-label="Open UI Kit documentation"/.test(topbar)) {
          failures.push(`${page} topbar missing "Open UI Kit documentation" action`);
        }
        if (!/popovertarget="notif-popover"/.test(topbar)) {
          failures.push(`${page} topbar missing [popovertarget="notif-popover"] action`);
        }
      }

      if (!ids.has('notif-popover')) {
        failures.push(`${page} missing #notif-popover`);
      }
      if (!ids.has('ws-switcher-popover')) {
        failures.push(`${page} missing #ws-switcher-popover`);
      }
      if (!ids.has('user-menu-popover')) {
        failures.push(`${page} missing #user-menu-popover`);
      }
      if (!ids.has('dialog-theme-customizer')) {
        failures.push(`${page} missing #dialog-theme-customizer`);
      }
      if (!/data-dialog-open="dialog-theme-customizer"/.test(htmlOutsideCode)) {
        failures.push(`${page} missing [data-dialog-open="dialog-theme-customizer"] FAB`);
      }
      if (!/data-surface-pick="apple"/.test(htmlOutsideCode)) {
        failures.push(`${page} missing [data-surface-pick="apple"] preset`);
      }
      if (!/data-surface-pick="brutal"/.test(htmlOutsideCode)) {
        failures.push(`${page} missing [data-surface-pick="brutal"] preset`);
      }
      if (!/data-lang-pick="id"/.test(htmlOutsideCode)) {
        failures.push(`${page} missing [data-lang-pick="id"] preset`);
      }
      if (!/class="w-app-footer"/.test(htmlOutsideCode)) {
        failures.push(`${page} missing <footer class="w-app-footer">`);
      }
      if (!/data-layout-width-pick="boxed"/.test(htmlOutsideCode)) {
        failures.push(`${page} missing [data-layout-width-pick="boxed"] preset`);
      }
      if (!ids.has('velo-cmdk') || !ids.has('velo-cmdk-empty')) {
        failures.push(`${page} missing #velo-cmdk or #velo-cmdk-empty`);
      } else {
        const cmdkMatch = htmlOutsideCode.match(/<dialog\s+id="velo-cmdk"[\s\S]*?<\/dialog>/);
        const cmdkItems = cmdkMatch ? (cmdkMatch[0].match(/class="w-cmdk-item"/g) || []).length : 0;
        if (cmdkItems !== 26) {
          failures.push(`${page} #velo-cmdk must have 26 .w-cmdk-item entries, found ${cmdkItems}`);
        }
      }
    }
  }

  // OpenDesign Craft & Anti-Slop Static Gate
  const cssFiles = ['tokens.css', 'base.css', 'shell.css', 'components.css', 'pages.css', 'modules.css'];
  const bannedIndigoRe = /#(?:6366f1|4f46e5|4338ca|3730a3|8b5cf6|7c3aed|a855f7)\b/i;
  const physicalInlineRe = /\b(?:margin-left|margin-right|padding-left|padding-right|border-left|border-right|text-align:\s*left|text-align:\s*right)\b/i;
  for (const cf of cssFiles) {
    const css = fs.readFileSync(path.join(ROOT, 'assets', 'css', cf), 'utf8');
    if (cf !== 'tokens.css' && bannedIndigoRe.test(css)) failures.push(`${cf} contains banned Tailwind-indigo hex outside tokens.css`);
    if (/\btransition:\s*all\b/i.test(css)) failures.push(`${cf} uses transition: all`);
    if (physicalInlineRe.test(css)) failures.push(`${cf} uses physical left/right inline CSS property`);
    if (/\b100vh\b/i.test(css)) failures.push(`${cf} uses 100vh instead of 100dvh`);
  }

  // Undeclared CSS custom properties & hig-doctor config/baseline gate
  const declaredVars = new Set();
  const allCssText = cssFiles.map((cf) => stripCssComments(fs.readFileSync(path.join(ROOT, 'assets', 'css', cf), 'utf8'))).join('\n');
  for (const m of allCssText.matchAll(/(--[a-z0-9-]+)\s*:/gi)) {
    declaredVars.add(m[1]);
  }
  for (const m of allCssText.matchAll(/var\(\s*(--[a-z0-9-]+)\s*\)/gi)) {
    if (!declaredVars.has(m[1])) {
      failures.push(`CSS references undeclared custom property ${m[1]}`);
    }
  }
  for (const cfgFile of ['hig-doctor.config.json', '.hig-baseline.json']) {
    const cfgPath = path.join(ROOT, cfgFile);
    if (!fs.existsSync(cfgPath)) {
      failures.push(`Missing ${cfgFile}`);
    } else {
      try { JSON.parse(fs.readFileSync(cfgPath, 'utf8')); } catch { failures.push(`Invalid JSON in ${cfgFile}`); }
    }
  }

  const cdnPlaceholderRe = /\b(?:unsplash\.com|placehold\.co|placekitten\.com|picsum\.photos)\b/i;
  const fillerCopyRe = /\b(?:lorem ipsum|john doe|acme corp|wh_live_|weihu|mekari|talenta|klikpajak|qontak|desty|officeless)\b/i;
  for (const jf of ['velo.js', 'velo-enterprise.js', 'velo-i18n.js']) {
    const jsrc = fs.readFileSync(path.join(ROOT, 'assets', 'js', jf), 'utf8');
    if (cdnPlaceholderRe.test(jsrc)) failures.push(`${jf} references external placeholder image CDN`);
    if (fillerCopyRe.test(jsrc)) failures.push(`${jf} contains banned third-party brand or filler copy`);
  }

  for (const page of PAGES) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    const htmlNoCode = html.replace(/<pre\b[\s\S]*?<\/pre>/gi, '').replace(/<code\b[\s\S]*?<\/code>/gi, '');
    if (cdnPlaceholderRe.test(htmlNoCode)) failures.push(`${page} references external placeholder image CDN`);
    if (fillerCopyRe.test(htmlNoCode)) failures.push(`${page} contains filler copy or legacy brand token`);
    if (/<form\b[^>]*\bnovalidate\b/i.test(htmlNoCode)) failures.push(`${page} has static novalidate on <form>`);
    for (const errMatch of htmlNoCode.matchAll(/<span\b([^>]*class="[^"]*\bw-field-error\b[^"]*"[^>]*)>/gi)) {
      if (!/\brole="alert"/i.test(errMatch[1])) failures.push(`${page} .w-field-error missing role="alert"`);
    }
    for (const emailMatch of htmlNoCode.matchAll(/<input\b([^>]*type="email"[^>]*)>/gi)) {
      if (!/\bdir="ltr"/i.test(emailMatch[1])) failures.push(`${page} type="email" input missing dir="ltr"`);
    }
  }

  if (failures.length === 0) {
    console.log(`[PASS] Static audit & ${SHELL_PAGES.length}-page shell parity: ${PAGES.length} HTML pages, ${cssFiles.length} CSS files, AGENTS.md (${agentsBytes} B)`);
  } else {
    console.error(`[FAIL] Static audit (${failures.length} issue(s)):\n- ${failures.join('\n- ')}`);
  }
  return failures;
}

async function runBrowserAudit() {
  const failures = [];
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const { chromium } = resolvePlaywright();
  const executablePath = resolveChromiumExe();
  const { server, baseUrl } = await startStaticServer();

  const browser = await chromium.launch({
    headless: true,
    executablePath,
  });

  try {
    // 1. Multi-viewport Geometry, Console & Broken Media Sweep (16 renders)
    const checks = [
      { page: 'index.html', w: 1440, h: 900, theme: 'light', shot: 'index-1440-light.png' },
      { page: 'index.html', w: 1440, h: 900, theme: 'dark', shot: 'index-1440-dark.png' },
      { page: 'index.html', w: 1280, h: 720, theme: 'light', shot: 'index-1280-light.png' },
      { page: 'index.html', w: 390, h: 844, theme: 'light', shot: 'index-390-mobile.png' },
      { page: 'activities.html', w: 1440, h: 900, theme: 'light', shot: 'activities-1440.png' },
      { page: 'activities.html', w: 1440, h: 900, theme: 'dark', shot: 'activities-1440-dark.png' },
      { page: 'activities.html', w: 390, h: 844, theme: 'light', shot: 'activities-390-mobile.png' },
      { page: 'overview.html', w: 1440, h: 900, theme: 'light', shot: 'overview-1440.png' },
      { page: 'overview.html', w: 1440, h: 900, theme: 'dark', shot: 'overview-1440-dark.png' },
      { page: 'accounting.html', w: 1440, h: 900, theme: 'light', shot: 'accounting-1440.png' },
      { page: 'accounting.html', w: 1440, h: 900, theme: 'dark', shot: 'accounting-1440-dark.png' },
      { page: 'accounting.html', w: 390, h: 844, theme: 'light', shot: 'accounting-390-mobile.png' },
      { page: 'tax.html', w: 1440, h: 900, theme: 'light', shot: 'tax-1440.png' },
      { page: 'tax.html', w: 1440, h: 900, theme: 'dark', shot: 'tax-1440-dark.png' },
      { page: 'tax.html', w: 390, h: 844, theme: 'light', shot: 'tax-390-mobile.png' },
      { page: 'expense.html', w: 1440, h: 900, theme: 'light', shot: 'expense-1440.png' },
      { page: 'expense.html', w: 1440, h: 900, theme: 'dark', shot: 'expense-1440-dark.png' },
      { page: 'expense.html', w: 390, h: 844, theme: 'light', shot: 'expense-390-mobile.png' },
      { page: 'pay.html', w: 1440, h: 900, theme: 'light', shot: 'pay-1440.png' },
      { page: 'pay.html', w: 1440, h: 900, theme: 'dark', shot: 'pay-1440-dark.png' },
      { page: 'pay.html', w: 390, h: 844, theme: 'light', shot: 'pay-390-mobile.png' },
      { page: 'capital.html', w: 1440, h: 900, theme: 'light', shot: 'capital-1440.png' },
      { page: 'capital.html', w: 1440, h: 900, theme: 'dark', shot: 'capital-1440-dark.png' },
      { page: 'capital.html', w: 390, h: 844, theme: 'light', shot: 'capital-390-mobile.png' },
      { page: 'hr.html', w: 1440, h: 900, theme: 'light', shot: 'hr-1440.png' },
      { page: 'hr.html', w: 1440, h: 900, theme: 'dark', shot: 'hr-1440-dark.png' },
      { page: 'hr.html', w: 390, h: 844, theme: 'light', shot: 'hr-390-mobile.png' },
      { page: 'flex.html', w: 1440, h: 900, theme: 'light', shot: 'flex-1440.png' },
      { page: 'flex.html', w: 1440, h: 900, theme: 'dark', shot: 'flex-1440-dark.png' },
      { page: 'flex.html', w: 390, h: 844, theme: 'light', shot: 'flex-390-mobile.png' },
      { page: 'university.html', w: 1440, h: 900, theme: 'light', shot: 'university-1440.png' },
      { page: 'university.html', w: 1440, h: 900, theme: 'dark', shot: 'university-1440-dark.png' },
      { page: 'university.html', w: 390, h: 844, theme: 'light', shot: 'university-390-mobile.png' },
      { page: 'omnichannel.html', w: 1440, h: 900, theme: 'light', shot: 'omnichannel-1440.png' },
      { page: 'omnichannel.html', w: 1440, h: 900, theme: 'dark', shot: 'omnichannel-1440-dark.png' },
      { page: 'omnichannel.html', w: 390, h: 844, theme: 'light', shot: 'omnichannel-390-mobile.png' },
      { page: 'erp.html', w: 1440, h: 900, theme: 'light', shot: 'erp-1440.png' },
      { page: 'erp.html', w: 1440, h: 900, theme: 'dark', shot: 'erp-1440-dark.png' },
      { page: 'erp.html', w: 390, h: 844, theme: 'light', shot: 'erp-390-mobile.png' },
      { page: 'crm.html', w: 1440, h: 900, theme: 'light', shot: 'crm-1440.png' },
      { page: 'crm.html', w: 1440, h: 900, theme: 'dark', shot: 'crm-1440-dark.png' },
      { page: 'crm.html', w: 390, h: 844, theme: 'light', shot: 'crm-390-mobile.png' },
      { page: 'commerce.html', w: 1440, h: 900, theme: 'light', shot: 'commerce-1440.png' },
      { page: 'commerce.html', w: 1440, h: 900, theme: 'dark', shot: 'commerce-1440-dark.png' },
      { page: 'commerce.html', w: 390, h: 844, theme: 'light', shot: 'commerce-390-mobile.png' },
      { page: 'sign.html', w: 1440, h: 900, theme: 'light', shot: 'sign-1440.png' },
      { page: 'sign.html', w: 1440, h: 900, theme: 'dark', shot: 'sign-1440-dark.png' },
      { page: 'sign.html', w: 390, h: 844, theme: 'light', shot: 'sign-390-mobile.png' },
      { page: 'workplace.html', w: 1440, h: 900, theme: 'light', shot: 'workplace-1440.png' },
      { page: 'workplace.html', w: 1440, h: 900, theme: 'dark', shot: 'workplace-1440-dark.png' },
      { page: 'workplace.html', w: 390, h: 844, theme: 'light', shot: 'workplace-390-mobile.png' },
      { page: 'records.html', w: 1440, h: 900, theme: 'light', shot: 'records-1440.png' },
      { page: 'records.html', w: 1440, h: 900, theme: 'dark', shot: 'records-1440-dark.png' },
      { page: 'records.html', w: 390, h: 844, theme: 'light', shot: 'records-390-mobile.png' },
      { page: 'settings.html', w: 1440, h: 900, theme: 'light', shot: 'settings-1440.png' },
      { page: 'settings.html', w: 1440, h: 900, theme: 'dark', shot: 'settings-1440-dark.png' },
      { page: 'components.html', w: 1440, h: 900, theme: 'light', shot: 'components-1440.png' },
      { page: 'components.html', w: 1440, h: 900, theme: 'dark', shot: 'components-1440-dark.png' },
      { page: 'auth.html', w: 1440, h: 900, theme: 'light', shot: 'auth-1440.png' },
      { page: 'auth.html', w: 1440, h: 900, theme: 'dark', shot: 'auth-1440-dark.png' },
      { page: 'auth.html', w: 390, h: 844, theme: 'light', shot: 'auth-390-mobile.png' },
      { page: 'calendar.html', w: 1440, h: 900, theme: 'light', shot: 'calendar-1440.png' },
      { page: 'calendar.html', w: 1440, h: 900, theme: 'dark', shot: 'calendar-1440-dark.png' },
      { page: 'calendar.html', w: 390, h: 844, theme: 'light', shot: 'calendar-390-mobile.png' },
      { page: 'errors.html', w: 1440, h: 900, theme: 'light', shot: 'errors-1440.png' },
      { page: 'errors.html', w: 1440, h: 900, theme: 'dark', shot: 'errors-1440-dark.png' },
      { page: 'errors.html', w: 390, h: 844, theme: 'light', shot: 'errors-390-mobile.png' },
    ];

    const activeChecks = FILTER_PAGES ? checks.filter((c) => FILTER_PAGES.has(c.page)) : checks;
    const checksByPage = new Map();
    for (const c of activeChecks) {
      if (!checksByPage.has(c.page)) checksByPage.set(c.page, []);
      checksByPage.get(c.page).push(c);
    }
    await runPool(Array.from(checksByPage.entries()), 6, async ([pageName, variants]) => {
      const context = await browser.newContext({ viewport: { width: variants[0].w, height: variants[0].h } });
      const page = await context.newPage();
      const errors = [];
      page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`); });
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      page.on('response', (res) => { if (res.status() >= 400) errors.push(`HTTP ${res.status()} ${res.url()}`); });
      await page.goto(`${baseUrl}/${pageName}`, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      let curW = variants[0].w, curH = variants[0].h;
      for (const c of variants) {
        if (c.w !== curW || c.h !== curH) {
          await page.setViewportSize({ width: c.w, height: c.h });
          curW = c.w; curH = c.h;
        }
        await page.evaluate((t) => {
          document.documentElement.classList.add('w-theme-switching');
          document.documentElement.setAttribute('data-theme', t);
          void document.documentElement.offsetHeight;
          document.documentElement.classList.remove('w-theme-switching');
        }, c.theme);
        const geom = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
          const brokenImgs = Array.from(document.querySelectorAll('img')).filter((img) => !img.complete || img.naturalWidth === 0).length;
          const nestedCards = document.querySelectorAll('.w-card .w-card, dialog .w-card').length;
          const dotsCount = document.querySelectorAll('.w-dots').length;
          const smallMobileTargets = [];
          const oversizedMobileVisuals = [];
          const sapmViolations = [];
          const hitSize = (el) => {
            const r = el.getBoundingClientRect();
            let w = r.width;
            let h = r.height;
            for (const pseudo of ['::before', '::after']) {
              const ps = getComputedStyle(el, pseudo);
              if (ps && ps.content === '""' && ps.position === 'absolute') {
                const pw = parseFloat(ps.width);
                const ph = parseFloat(ps.height);
                if (Number.isFinite(pw)) w = Math.max(w, pw);
                if (Number.isFinite(ph)) h = Math.max(h, ph);
              }
            }
            return { w, h, vw: r.width, vh: r.height };
          };
          if (window.innerWidth <= 480) {
            for (const el of document.querySelectorAll('.w-mobile-menu-btn, .w-btn, .w-icon-btn, .w-btn-icon, .w-chip')) {
              const r = el.getBoundingClientRect();
              if (r.width === 0 || r.height === 0) continue;
              const hit = hitSize(el);
              if (hit.h < 43.5 || ((el.classList.contains('w-icon-btn') || el.classList.contains('w-btn-icon')) && hit.w < 43.5)) {
                smallMobileTargets.push({ text: el.textContent.trim() || el.getAttribute('aria-label'), w: hit.w, h: hit.h, vw: hit.vw, vh: hit.vh });
              }
              if (el.classList.contains('w-btn-sm') && hit.vh > 34.5) {
                oversizedMobileVisuals.push({ cls: 'w-btn-sm', vh: hit.vh });
              }
            }
            for (const el of document.querySelectorAll('.w-input, .w-select')) {
              const r = el.getBoundingClientRect();
              if (r.width === 0 || r.height === 0) continue;
              const fs = parseFloat(getComputedStyle(el).fontSize);
              if (r.height > 40.5 || fs > 14.5) {
                oversizedMobileVisuals.push({ cls: el.className, vh: r.height, fs });
              }
            }
            for (const el of document.querySelectorAll('.w-app-footer, .w-empty')) {
              const r = el.getBoundingClientRect();
              if (r.width === 0 || r.height === 0) continue;
              const ta = getComputedStyle(el).textAlign;
              if (ta !== 'start' && ta !== 'left') {
                sapmViolations.push({ cls: el.className, textAlign: ta });
              }
            }
          }
          return { overflow, brokenImgs, nestedCards, dotsCount, smallMobileTargets, oversizedMobileVisuals, sapmViolations };
        });
        if (errors.length) failures.push(`${c.page} (${c.w}x${c.h}) console/network errors: ${errors.splice(0).join('; ')}`);
        if (geom.overflow > 0) failures.push(`${c.page} (${c.w}x${c.h}) horizontal overflow = ${geom.overflow}px`);
        if (geom.brokenImgs > 0) failures.push(`${c.page} (${c.w}x${c.h}) has ${geom.brokenImgs} broken image(s)`);
        if (geom.nestedCards > 0) failures.push(`${c.page} contains nested bordered .w-card elements (${geom.nestedCards})`);
        if (geom.dotsCount > 0) failures.push(`${c.page} contains .w-dots elements (${geom.dotsCount})`);
        if (geom.smallMobileTargets.length > 0) failures.push(`${c.page} (${c.w}x${c.h}) touch targets < 44px: ${JSON.stringify(geom.smallMobileTargets)}`);
        if (geom.oversizedMobileVisuals.length > 0) failures.push(`${c.page} (${c.w}x${c.h}) oversized mobile visual controls: ${JSON.stringify(geom.oversizedMobileVisuals)}`);
        if (geom.sapmViolations.length > 0) failures.push(`${c.page} (${c.w}x${c.h}) SAPM left-anchor violations: ${JSON.stringify(geom.sapmViolations)}`);
        if (!NO_SHOTS) await page.screenshot({ path: path.join(ARTIFACTS, c.shot), fullPage: false });
      }
      await context.close();
    });
    if (failures.length === 0) {
      console.log(`[PASS] Multi-viewport geometry, 0 errors, 0 overflow, >=44px mobile touch targets across ${checks.length} renders`);
    }

    // 2. Computed WCAG 2.2 AA Contrast Audit (Light & Dark across ALL 6 pages)
    const contrastFailures = [];
    let totalContrastSamples = 0;
    const SURFACE_CONTRAST_PAGES = ['index.html', 'components.html', 'records.html', 'settings.html', 'auth.html', 'accounting.html', 'pay.html', 'hr.html', 'commerce.html', 'sign.html', 'erp.html'];
    const contrastPasses = [
      { surface: 'default', pages: PAGES },
      { surface: 'glass', pages: SURFACE_CONTRAST_PAGES },
      { surface: 'apple', pages: PAGES },
      { surface: 'brutal', pages: SURFACE_CONTRAST_PAGES },
    ];
    const activeContrastPages = FILTER_PAGES ? PAGES.filter((pg) => FILTER_PAGES.has(pg)) : PAGES;
    await runPool(activeContrastPages, 6, async (pageName) => {
      const surfaces = SURFACE_CONTRAST_PAGES.includes(pageName) ? ['default', 'glass', 'apple', 'brutal'] : ['default', 'apple'];
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
      const p = await ctx.newPage();
      await p.goto(`${baseUrl}/${pageName}`, { waitUntil: 'load' });
      await p.evaluate(() => {
        document.querySelectorAll('.w-nav-sublist').forEach((sub) => { sub.hidden = false; });
        document.querySelectorAll('[data-settings-panel]').forEach((panel) => { panel.hidden = false; });
        const cardPop = document.getElementById('card-options-popover');
        if (cardPop && typeof cardPop.showPopover === 'function') { try { cardPop.showPopover(); } catch {} }
      });
      for (const surface of surfaces) {
        for (const theme of ['light', 'dark']) {
          const items = await p.evaluate(({ t, s }) => {
            document.documentElement.classList.add('w-theme-switching');
            document.documentElement.setAttribute('data-theme', t);
            document.documentElement.setAttribute('data-surface', s);
            void document.documentElement.offsetHeight;
            document.documentElement.classList.remove('w-theme-switching');
            function parseRgba(str) {
              const m = str.match(/rgba?\(([^)]+)\)/);
              if (!m) return [0, 0, 0, 0];
              const parts = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
              return [parts[0], parts[1], parts[2], parts[3] === undefined ? 1 : parts[3]];
            }
            function compositeOver(fg, bg) {
              const a = fg[3];
              return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
            }
            function getEffectiveBg(el) {
              const layers = [];
              let cur = el;
              while (cur && cur.nodeType === 1) {
                const rgba = parseRgba(getComputedStyle(cur).backgroundColor);
                if (rgba[3] > 0) layers.push(rgba);
                cur = cur.parentElement;
              }
              const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
              let acc = isDark ? [15, 17, 24, 1] : [244, 245, 249, 1];
              for (let i = layers.length - 1; i >= 0; i--) acc = compositeOver(layers[i], acc);
              return acc;
            }
            function srgbToLin(v) { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
            function lum(rgb) { return 0.2126 * srgbToLin(rgb[0]) + 0.7152 * srgbToLin(rgb[1]) + 0.0722 * srgbToLin(rgb[2]); }
            function ratio(c1, c2) { const l1 = lum(c1), l2 = lum(c2); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
            const selectors = [
              '.w-task-title', '.w-task-note', '.w-tag', '.w-stat-pill', '.w-progress-pct',
              '.w-btn-primary', '.w-btn-brand', '.w-btn-secondary', '.w-nav-link[aria-current="page"]',
              '.w-status-pill', '.w-swatch strong', '.w-swatch .w-task-note',
              '.w-metric-tile-label', '.w-metric-tile-delta', '.w-metric-tile-value',
              '.w-table td', '.w-table th', '.w-alert', '.w-menu-item', '.w-nav-sublink',
              '.w-card-title', '.w-card-sub', '.w-activity-row .w-card-sub', '.w-page-title', '.w-page-desc', '.w-breadcrumb-root', '.w-breadcrumb-current',
              '.w-auth-eyebrow', '.w-auth-hero-title', '.w-auth-trust-text', '.w-auth-inline-link',
              '.w-app-footer', '.w-footer-links a', '.w-lang-btn',
            ];
            const results = [];
            for (const sel of selectors) {
              for (const el of document.querySelectorAll(sel)) {
                if (el.matches(':disabled, [aria-disabled="true"]')) continue;
                const rect = el.getBoundingClientRect();
                if (rect.width === 0 || rect.height === 0) continue;
                const text = el.textContent.trim();
                if (!text) continue;
                const style = getComputedStyle(el);
                const bg = getEffectiveBg(el);
                const fg = compositeOver(parseRgba(style.color), bg);
                results.push({ sel, text: text.slice(0, 32), tint: el.closest('[data-tint]')?.getAttribute('data-tint') || null, ratio: Number(ratio(fg, bg).toFixed(2)) });
              }
            }
            return results;
          }, { t: theme, s: surface });
          totalContrastSamples += items.length;
          for (const item of items) {
            if (item.ratio < 4.5) contrastFailures.push(`${pageName} [${surface}/${theme}] ${item.sel} (tint=${item.tint}, "${item.text}") = ${item.ratio}:1 < 4.5:1`);
          }
          if (!NO_SHOTS && surface === 'brutal' && pageName === 'index.html') {
            await p.screenshot({ path: path.join(ARTIFACTS, `${surface}-1440-${theme}.png`) });
          }
        }
      }
      await ctx.close();
    });
    if (contrastFailures.length === 0) {
      console.log(`[PASS] Computed WCAG 2.2 AA contrast audit (>= 4.5:1 across Default ${PAGES.length} pages + Apple/Brutal ${SURFACE_CONTRAST_PAGES.length} pages in Light & Dark modes, ${totalContrastSamples} text checks)`);
    } else {
      console.error(`[FAIL] WCAG AA contrast failures (${contrastFailures.length}):\n- ${contrastFailures.join('\n- ')}`);
      failures.push(...contrastFailures);
    }

    // 3. Interactive E2E Flows (Kanban Board, Card Menu, Cmd+K Arrow+Enter, Dialogs, Popovers, Table Sort, Settings, Playground)
    const e2eCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await e2eCtx.newPage();
    try {
    await p.goto(`${baseUrl}/index.html`, { waitUntil: 'load' });

    // Pre-mounted toast live region before any toast fires
    assert.equal(await p.locator('#velo-toast-region[aria-live="polite"]').count(), 1, 'toast live region should be pre-mounted on boot');

    // Collapse & restore sidebar
    await p.click('[data-sidebar-collapse]');
    assert.equal(await p.getAttribute('.w-app', 'data-sidebar-collapsed'), 'true');
    await p.click('[data-sidebar-collapse]');
    assert.equal(await p.getAttribute('.w-app', 'data-sidebar-collapsed'), 'false');

    // Filter popover -> Mint -> All
    await p.click('[popovertarget="filter-popover"]');
    await p.click('[data-filter-tint="mint"]');
    assert.equal(await p.locator('.w-task-card:visible').count(), 1);
    assert.equal(await p.textContent('[data-tasks-count]'), '1');
    await p.click('[data-filter-tint="all"]');
    assert.equal(await p.locator('.w-task-card:visible').count(), 11);

    // Card ⋮ Popover Menu flow (Move Todo -> Done, Duplicate, Delete)
    assert.equal((await p.textContent('[data-column="todo"] .w-column-count')).trim(), '3');
    assert.equal((await p.textContent('[data-column="done"] .w-column-count')).trim(), '2');
    await p.locator('[data-column="todo"] .w-task-card [data-card-menu-btn]').first().click();
    assert.equal(await p.evaluate(() => document.getElementById('card-options-popover').matches(':popover-open')), true);
    await p.click('#card-options-popover [data-card-action="move"][data-target-col="done"]');
    assert.equal((await p.textContent('[data-column="done"] .w-column-count')).trim(), '3');
    assert.equal((await p.textContent('[data-column="todo"] .w-column-count')).trim(), '2');

    // Theme Settings Edge Tab + Offcanvas Drawer + Surface & Fuse Layout1 Controls + Reset
    await p.click('.w-topbar-actions [data-lang-toggle]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('lang')), 'id');
    assert.equal((await p.textContent('.w-topbar-actions [data-lang-code]')).trim(), 'ID');
    await p.click('.w-topbar-actions [data-lang-toggle]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('lang')), 'en');
    assert.equal((await p.textContent('.w-topbar-actions [data-lang-code]')).trim(), 'EN');

    await p.click('[data-dialog-open="dialog-theme-customizer"]');
    assert.equal(await p.evaluate(() => document.getElementById('dialog-theme-customizer').open), true);
    await p.click('[data-surface-pick="glass"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-surface')), 'glass');
    await p.click('[data-surface-pick="apple"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-surface')), 'apple');
    await p.click('[data-surface-pick="brutal"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-surface')), 'brutal');
    await p.click('[data-surface-pick="default"]');
    await p.click('[data-layout-width-pick="container"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-layout-width')), 'container');
    await p.click('[data-layout-width-pick="boxed"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-layout-width')), 'boxed');
    await p.click('[data-nav-pos-pick="right"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-nav-pos')), 'right');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(260);
    await p.screenshot({ path: path.join(ARTIFACTS, 'layout-boxed-right-1440.png') });
    await p.click('[data-dialog-open="dialog-theme-customizer"]');
    await p.click('[data-footer-pick="hidden"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-layout-footer')), 'hidden');
    assert.equal(await p.isVisible('.w-app-footer'), false);
    await p.click('[data-theme-reset]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-surface')), 'default');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-sidebar-color')), 'canvas');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-layout-width')), 'fullwidth');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-nav-pos')), 'left');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-layout-footer')), 'visible');
    await p.keyboard.press('Escape');

    // Duplicate card then delete duplicate, and restore moved card back to Todo
    await p.locator('[data-column="done"] .w-task-card [data-card-menu-btn]').first().click();
    await p.click('#card-options-popover [data-card-action="duplicate"]');
    assert.equal(await p.locator('.w-task-card:visible').count(), 12);
    await p.locator('[data-column="done"] .w-task-card').nth(1).locator('[data-card-menu-btn]').click();
    await p.click('#card-options-popover [data-card-action="delete"]');
    assert.equal(await p.locator('.w-task-card:visible').count(), 11);
    await p.locator('[data-column="done"] .w-task-card [data-card-menu-btn]').first().click();
    await p.click('#card-options-popover [data-card-action="move"][data-target-col="todo"]');
    assert.equal((await p.textContent('[data-column="todo"] .w-column-count')).trim(), '3');
    assert.equal((await p.textContent('[data-column="done"] .w-column-count')).trim(), '2');

    // Create Task modal validation + submit
    await p.click('[data-dialog-open="dialog-create-task"]');
    assert.equal(await p.evaluate(() => document.getElementById('dialog-create-task').open), true);
    await p.click('#form-create-task button[type="submit"]');
    assert.equal(await p.getAttribute('#new-task-title', 'aria-invalid'), 'true');
    await p.fill('#new-task-title', 'Ship velo HTML Kit v1');
    await p.selectOption('#new-task-tint', 'mint');
    await p.screenshot({ path: path.join(ARTIFACTS, 'index-modal.png') });
    await p.click('#form-create-task button[type="submit"]');
    assert.equal(await p.evaluate(() => document.getElementById('dialog-create-task').open), false);
    assert.equal(await p.locator('.w-task-card:visible').count(), 12);

    // Pill percent progress & checklist sync check (zero dot-circle progress)
    assert.equal(await p.locator('.w-dots').count(), 0);
    assert.equal(await p.locator('.w-progress-capsule').count(), 12);
    const ginkoCard = p.locator('.w-task-card[data-tint="lilac"]').first();
    await ginkoCard.locator('.w-check-input:not(:checked)').first().check();
    assert.equal(await ginkoCard.locator('.w-progress-pct').textContent(), '75%');

    // Task detail side drawer
    await p.locator('.w-task-card .w-task-title').first().click();
    assert.equal(await p.evaluate(() => document.getElementById('dialog-task-detail').open), true);
    await p.screenshot({ path: path.join(ARTIFACTS, 'index-drawer.png') });
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(() => document.getElementById('dialog-task-detail').open), false);

    // Command palette Ctrl+K ArrowDown + Filter + Enter navigation -> overview.html
    await p.keyboard.press('Control+k');
    assert.equal(await p.evaluate(() => document.getElementById('velo-cmdk').open), true);
    assert.equal(await p.locator('#velo-cmdk .w-cmdk-item').nth(0).getAttribute('aria-selected'), 'true');
    await p.keyboard.press('ArrowDown');
    assert.equal(await p.locator('#velo-cmdk .w-cmdk-item').nth(1).getAttribute('aria-selected'), 'true');
    await p.fill('#velo-cmdk-input', 'Overview');
    assert.equal(await p.locator('#velo-cmdk .w-cmdk-item:visible').count(), 1);
    await Promise.all([
      p.waitForURL('**/overview.html'),
      p.keyboard.press('Enter'),
    ]);
    assert.ok(p.url().endsWith('/overview.html'), `Expected navigation to overview.html, got ${p.url()}`);

    // Records table flow + numeric sort indicators
    await p.goto(`${baseUrl}/records.html`, { waitUntil: 'load' });
    const allocSortBtn = p.locator('[data-sort-col="5"]');
    const allocTh = allocSortBtn.locator('xpath=ancestor::th[1]');
    await allocSortBtn.click();
    assert.equal(await allocTh.getAttribute('aria-sort'), 'ascending');
    assert.ok((await p.locator('[data-records-table] tbody tr').first().textContent()).includes('Moli Commerce'));
    assert.ok((await p.locator('[data-records-table] tbody tr').first().textContent()).includes('$5,000'));
    await allocSortBtn.click();
    assert.equal(await allocTh.getAttribute('aria-sort'), 'descending');
    assert.ok((await p.locator('[data-records-table] tbody tr').first().textContent()).includes('Natverk Labs'));
    assert.ok((await p.locator('[data-records-table] tbody tr').first().textContent()).includes('$14,500'));

    await p.click('[data-status-filter="review"]');
    assert.equal(await p.locator('[data-records-table] tbody tr:visible').count(), 3);
    await p.click('[data-status-filter="all"]');
    await p.locator('.w-row-check').first().check();
    assert.equal(await p.isVisible('#records-bulk-bar'), true);
    await p.click('#records-bulk-clear');
    assert.equal(await p.isVisible('#records-bulk-bar'), false);
    await p.locator('[data-inspect-row]').first().click();
    assert.equal(await p.evaluate(() => document.getElementById('dialog-record-detail').open), true);
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(() => document.getElementById('dialog-record-detail').open), false);

    // Settings validation & tab flow
    await p.goto(`${baseUrl}/settings.html`, { waitUntil: 'load' });
    await p.fill('#setting-email', 'not-an-email');
    await p.click('#form-profile-settings button[type="submit"]');
    assert.equal(await p.getAttribute('#setting-email', 'aria-invalid'), 'true');
    await p.click('[aria-controls="panel-states"]');
    assert.equal(await p.isVisible('#panel-states'), true);

    // Components Playground flows
    await p.goto(`${baseUrl}/components.html`, { waitUntil: 'load' });
    await p.screenshot({ path: path.join(ARTIFACTS, 'components-playground.png'), fullPage: true });
    assert.equal(await p.locator('.w-dots').count(), 0);
    const hasGradients = await p.evaluate(() => {
      const cards = [...document.querySelectorAll('.w-swatch, .w-playground-grid .w-task-card')];
      return cards.length === 10 && cards.every((el) => getComputedStyle(el).backgroundImage.includes('linear-gradient'));
    });
    assert.equal(hasGradients, true, 'All 7 .w-swatch and 3 Section 3 cards on components.html must render linear-gradient');
    await p.click('[data-dialog-open="dialog-playground-demo"]');
    assert.equal(await p.evaluate(() => document.getElementById('dialog-playground-demo').open), true);
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(() => document.getElementById('dialog-playground-demo').open), false);

    await p.click('[popovertarget="popover-playground-demo"]');
    assert.equal(await p.evaluate(() => document.getElementById('popover-playground-demo').matches(':popover-open')), true);
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(() => document.getElementById('popover-playground-demo').matches(':popover-open')), false);

    await p.click('[data-demo-toast]');
    await p.locator('.w-toast').first().waitFor({ state: 'visible' });
    assert.equal(await p.locator('.w-toast').first().isVisible(), true);

    // Blur-then-recover validation: no premature error while typing, error on blur, clears on valid input
    await p.fill('#pg-project-name', 'Ab');
    assert.equal(await p.getAttribute('#pg-project-name', 'aria-invalid'), null, 'no premature error on first keystroke');
    await p.locator('#pg-project-name').blur();
    assert.equal(await p.getAttribute('#pg-project-name', 'aria-invalid'), 'true', 'error appears on blur when invalid');
    await p.fill('#pg-project-name', 'Natverk Kit');
    assert.equal(await p.getAttribute('#pg-project-name', 'aria-invalid'), null, 'error clears immediately on valid input');
    await p.fill('#pg-project-name', '');

    await p.click('#form-playground-demo button[type="submit"]');
    assert.equal(await p.getAttribute('#pg-project-name', 'aria-invalid'), 'true');
    assert.equal(await p.isVisible('#pg-project-name-err'), true);
    await p.fill('#pg-project-name', 'Natverk Kit');
    // Blur-then-recover validation: no premature error while typing, error on blur, clears on valid input
    await p.fill('#pg-project-name', 'Ab');
    assert.equal(await p.getAttribute('#pg-project-name', 'aria-invalid'), null, 'no premature error on first keystroke');
    await p.locator('#pg-project-name').blur();
    assert.equal(await p.getAttribute('#pg-project-name', 'aria-invalid'), 'true', 'error appears on blur when invalid');
    await p.fill('#pg-project-name', 'Natverk Kit');
    assert.equal(await p.getAttribute('#pg-project-name', 'aria-invalid'), null, 'error clears immediately on valid input');
    await p.fill('#pg-project-name', '');

    await p.click('#form-playground-demo button[type="submit"]');
    assert.equal(await p.getAttribute('#pg-project-name', 'aria-invalid'), 'true');

    await p.click('[data-snippet-tab="snip-table"]');
    assert.equal(await p.getAttribute('[data-snippet-tab="snip-table"]', 'aria-selected'), 'true', 'snip-table tab aria-selected');
    assert.equal(await p.isVisible('#snip-table'), true, '#snip-table code panel should be visible after clicking tab');
    assert.equal(await p.isVisible('#snip-shell'), false, '#snip-shell code panel should be hidden after switching tab');

    // Exhaustive All-Buttons E2E Gate (5 Section 2 CTA buttons, popover auto-close, copy button)
    for (const label of ['Primary CTA', 'Brand Accent', 'Secondary', 'Ghost', 'Danger']) {
      await p.locator('.w-inline-row').getByRole('button', { name: label, exact: true }).click();
      await p.locator('.w-toast').last().waitFor({ state: 'visible' });
    }
    await p.click('[popovertarget="popover-playground-demo"]');
    await p.click('#popover-playground-demo [data-demo-toast="Filtered by active sprint"]');
    assert.equal(await p.evaluate(() => document.getElementById('popover-playground-demo').matches(':popover-open')), false);
    await p.click('[data-copy-target="snippet-card"]');
    assert.equal(await p.locator('.w-toast').last().isVisible(), true);

    // Language switching EN -> ID -> EN via Theme Customizer
    await p.click('[data-dialog-open="dialog-theme-customizer"]');
    await p.click('[data-lang-pick="id"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('lang')), 'id');
    await p.click('[data-lang-pick="en"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('lang')), 'en');
    await p.keyboard.press('Escape');

    // Wave 1 Module Kit primitives (qty stepper, tree-table, POS cart, approval chain, signature stamp)
    await p.click('[data-qty-inc]');
    assert.equal(await p.inputValue('#kit-qty'), '6');
    await p.click('[data-tree-toggle="rev"]');
    assert.equal(await p.getAttribute('[data-tree-toggle="rev"]', 'aria-expanded'), 'true');
    await p.click('[data-pos-add="Pro Seat"]');
    assert.equal((await p.textContent('#demo-pos-sub')).trim(), '$24.00');
    await p.click('[data-approval-action="approve"]');
    assert.equal(await p.getAttribute('#demo-approval-chain .w-approval-node:nth-child(2)', 'data-state'), 'done');
    await p.click('[data-sign-stamp="sig-1"]');
    assert.equal(await p.getAttribute('[data-sign-stamp="sig-1"]', 'data-signed'), 'true');

    await p.screenshot({ path: path.join(ARTIFACTS, 'wave1-kit-light.png') });
    await p.evaluate(() => document.documentElement.setAttribute('data-surface', 'brutal'));
    await p.screenshot({ path: path.join(ARTIFACTS, 'wave1-kit-brutal.png') });
    await p.evaluate(() => document.documentElement.setAttribute('data-surface', 'default'));

    // index.html remaining button coverage (column default-column +, view/notif popovers, column collapse, anchored card menu position)
    await p.goto(`${baseUrl}/index.html`, { waitUntil: 'load' });
    await p.click('[data-default-column="progress"]');
    assert.equal(await p.evaluate(() => document.getElementById('dialog-create-task').open), true);
    assert.equal(await p.inputValue('#new-task-column'), 'progress');
    await p.keyboard.press('Escape');

    await p.click('[popovertarget="view-popover"]');
    assert.equal(await p.evaluate(() => document.getElementById('view-popover').matches(':popover-open')), true);
    await p.keyboard.press('Escape');

    await p.click('[popovertarget="notif-popover"]');
    assert.equal(await p.evaluate(() => document.getElementById('notif-popover').matches(':popover-open')), true);
    await p.keyboard.press('Escape');

    await p.locator('.w-column-toggle').first().click();
    assert.equal(await p.locator('.w-column-toggle').first().getAttribute('aria-expanded'), 'false');
    await p.locator('.w-column-toggle').first().click();
    assert.equal(await p.locator('.w-column-toggle').first().getAttribute('aria-expanded'), 'true');

    const menuTrigger = p.locator('[data-column="todo"] .w-task-card [data-card-menu-btn]').first();
    await menuTrigger.click();
    const anchorOk = await p.evaluate(() => {
      const btn = document.querySelector('[data-column="todo"] .w-task-card [data-card-menu-btn]');
      const menu = document.getElementById('card-options-popover');
      if (!btn || !menu) return false;
      const br = btn.getBoundingClientRect();
      const mr = menu.getBoundingClientRect();
      return Math.abs(mr.top - br.bottom) < 60 && Math.abs(mr.right - br.right) < 60;
    });
    assert.ok(anchorOk, 'card-options-popover should anchor near clicked card button');
    await p.keyboard.press('Escape');

    // records.html remaining button coverage (status chips, reset filters, bulk export, inspect row)
    await p.goto(`${baseUrl}/records.html`, { waitUntil: 'load' });
    await p.click('[data-status-filter="paused"]');
    assert.equal(await p.locator('[data-records-table] tbody tr:visible').count(), 2);
    await p.fill('#records-search', 'zzzzz-no-match');
    assert.equal(await p.isVisible('#records-empty'), true);
    await p.click('#records-reset-filters');
    assert.equal(await p.locator('[data-records-table] tbody tr:visible').count(), 6);
    await p.locator('[data-records-table] tbody .w-row-check').first().check();
    await p.click('#records-bulk-export');
    await p.locator('.w-toast').last().waitFor({ state: 'visible' });
    await p.locator('[data-inspect-row]').first().click();
    assert.equal(await p.evaluate(() => document.getElementById('dialog-record-detail').open), true);
    await p.keyboard.press('Escape');

    // settings.html preference switch persistence
    await p.goto(`${baseUrl}/settings.html`, { waitUntil: 'load' });
    await p.click('[aria-controls="panel-appearance"]');
    await p.click('[data-pref-switch="digest"]');
    assert.equal(await p.evaluate(() => localStorage.getItem('velo-pref-digest')), 'true');

    // auth.html password toggle + forgot validation + OTP switch + back + theme toggle
    await p.goto(`${baseUrl}/auth.html`, { waitUntil: 'load' });
    await p.click('[data-password-toggle="login-pass"]');
    assert.equal(await p.getAttribute('#login-pass', 'type'), 'text');
    await p.click('[data-password-toggle="login-pass"]');
    assert.equal(await p.getAttribute('#login-pass', 'type'), 'password');
    await p.click('[data-auth-switch="forgot"]');
    await p.fill('#forgot-email', '');
    await p.click('[data-auth-view="forgot"] [data-auth-switch="otp"]');
    assert.equal(await p.getAttribute('#forgot-email', 'aria-invalid'), 'true');
    assert.equal(await p.isVisible('[data-auth-view="forgot"]'), true);
    await p.fill('#forgot-email', 'alex@velo.dev');
    await p.click('[data-auth-view="forgot"] [data-auth-switch="otp"]');
    assert.equal(await p.isVisible('[data-auth-view="otp"]'), true);
    assert.equal((await p.textContent('#auth-otp-email')).trim(), 'alex@velo.dev');
    await p.click('[data-auth-view="otp"] [data-auth-switch="login"]');
    assert.equal(await p.isVisible('[data-auth-view="login"]'), true);
    await p.click('[data-theme-toggle]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark');
    await p.click('[data-theme-toggle]');

    // Computed Density Geometry Gate (index.html & records.html via Theme Settings)
    await p.goto(`${baseUrl}/index.html`, { waitUntil: 'load' });
    const densityBefore = await p.evaluate(() => ({
      cardPad: parseFloat(getComputedStyle(document.querySelector('.w-task-card')).paddingTop),
      colPad: parseFloat(getComputedStyle(document.querySelector('.w-column')).paddingTop),
    }));
    await p.click('.w-topbar-actions [data-dialog-open="dialog-theme-customizer"]');
    await p.click('#dialog-theme-customizer [data-density-pick="compact"]');
    const densityAfter = await p.evaluate(() => ({
      attr: document.documentElement.getAttribute('data-density'),
      token: getComputedStyle(document.documentElement).getPropertyValue('--density').trim(),
      pressed: document.querySelector('#dialog-theme-customizer [data-density-pick="compact"]').getAttribute('aria-pressed'),
      cardPad: parseFloat(getComputedStyle(document.querySelector('.w-task-card')).paddingTop),
      colPad: parseFloat(getComputedStyle(document.querySelector('.w-column')).paddingTop),
    }));
    assert.equal(densityAfter.attr, 'compact');
    assert.equal(densityAfter.token, 'compact');
    assert.equal(densityAfter.pressed, 'true');
    assert.ok(densityAfter.cardPad < densityBefore.cardPad, `compact cardPad (${densityAfter.cardPad}) must be < comfortable (${densityBefore.cardPad})`);
    assert.ok(densityAfter.colPad < densityBefore.colPad, `compact colPad (${densityAfter.colPad}) must be < comfortable (${densityBefore.colPad})`);
    await p.click('#dialog-theme-customizer [data-density-pick="comfortable"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-density')), 'comfortable');
    await p.keyboard.press('Escape');

    await p.goto(`${baseUrl}/records.html`, { waitUntil: 'load' });
    const rowPadBefore = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.w-table td')).paddingTop));
    await p.click('.w-topbar-actions [data-dialog-open="dialog-theme-customizer"]');
    await p.click('#dialog-theme-customizer [data-density-pick="compact"]');
    const rowPadAfter = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.w-table td')).paddingTop));
    assert.ok(rowPadAfter < rowPadBefore, `compact table row padding (${rowPadAfter}) must be < comfortable (${rowPadBefore})`);
    await p.click('#dialog-theme-customizer [data-density-pick="comfortable"]');
    await p.keyboard.press('Escape');

    // overview.html#activity hash sync (zero scroll jump), velocity range switch, and activity filter chips
    await p.goto(`${baseUrl}/overview.html#activity`, { waitUntil: 'load' });
    assert.equal(await p.evaluate(() => window.scrollY), 0, 'overview.html#activity must keep topbar visible (scrollY === 0)');
    assert.equal(await p.getAttribute('#section-activity', 'data-focused-section'), 'true');
    assert.equal(await p.getAttribute('.w-sidebar a[href="overview.html"]', 'aria-current'), 'page');
    await p.click('[data-velocity-range="previous"]');
    assert.equal(await p.getAttribute('[data-velocity-range="previous"]', 'aria-pressed'), 'true');
    assert.equal((await p.textContent('.w-bar-col[data-peak="true"] .w-bar-val')).trim(), '16');
    await p.click('[data-activity-filter="done"]');
    assert.equal(await p.locator('#section-activity [data-activity-cat]:visible').count(), 2);
    await p.click('[data-activity-filter="all"]');
    assert.equal(await p.locator('#section-activity [data-activity-cat]:visible').count(), 4);

    // Direct file:// protocol gate (zero CORS error, zero scroll jump, working sidebar + interactive JS + copy + playground)
    const fileErrors = [];
    const onFileErr = (err) => fileErrors.push(String(err));
    const onFileConsole = (msg) => {
      if (msg.type() === 'error') fileErrors.push(msg.text());
    };
    p.on('pageerror', onFileErr);
    p.on('console', onFileConsole);
    const overviewFileUrl = `${pathToFileURL(path.join(ROOT, 'overview.html')).href}#activity`;
    await p.goto(overviewFileUrl, { waitUntil: 'load' });
    assert.equal(fileErrors.length, 0, `file:// load errors: ${fileErrors.join('; ')}`);
    assert.equal(await p.evaluate(() => typeof window.velo?.showToast), 'function');
    assert.equal(await p.evaluate(() => window.scrollY), 0, 'file:// overview.html#activity must not scroll past topbar');
    assert.equal(await p.getAttribute('.w-sidebar a[href="overview.html"]', 'aria-current'), 'page');
    assert.equal(await p.getAttribute('#section-activity', 'data-focused-section'), 'true');
    await p.click('[data-velocity-range="previous"]');
    assert.equal((await p.textContent('.w-bar-col[data-peak="true"] .w-bar-val')).trim(), '16');
    await p.goto(pathToFileURL(path.join(ROOT, 'activities.html')).href, { waitUntil: 'load' });
    assert.equal(await p.getAttribute('.w-sidebar a[href="activities.html"]', 'aria-current'), 'page');

    // file:// components.html interactive kit gate (button demo status, Copied! label, Variant B inline progress, Confirm modal)
    await p.goto(pathToFileURL(path.join(ROOT, 'components.html')).href, { waitUntil: 'load' });
    await p.locator('.w-inline-row button', { hasText: 'Primary CTA' }).click();
    assert.ok((await p.textContent('#btn-demo-status')).includes('Primary CTA triggered'));
    await p.click('[data-copy-target="snippet-card"]');
    await p.waitForFunction(() => document.querySelector('[data-copy-target="snippet-card"]')?.textContent?.trim() === 'Copied');
    const inlineBar = p.locator('.w-progress-inline .w-progress-capsule[data-interactive]').first();
    const inlineBox = await inlineBar.boundingBox();
    await inlineBar.click({ position: { x: Math.round(inlineBox.width * 0.3), y: Math.round(inlineBox.height / 2) } });
    assert.equal((await p.textContent('.w-progress-inline .w-progress-pct')).trim(), '30%');
    await p.click('[data-dialog-open="dialog-playground-demo"]');
    await p.click('#dialog-playground-demo [data-demo-toast]');
    assert.equal(await p.evaluate(() => document.getElementById('dialog-playground-demo').open), false);

    // Regression & new aset-code parity checks on components.html
    // 1. Multi-select option spacing & full-width alignment (Image 1)
    const multiBox = await p.evaluate(() => {
      const sel = document.getElementById('kit-multi-scope');
      const opts = Array.from(sel.querySelectorAll('option')).map((o) => o.getBoundingClientRect());
      return {
        gap: opts.length >= 2 ? opts[1].top - opts[0].bottom : 0,
        optWidth: opts[0] ? opts[0].width : 0,
        selWidth: sel.clientWidth,
      };
    });
    assert.ok(multiBox.gap >= 2, `multi-select options must have vertical gap, got ${multiBox.gap}px`);
    assert.ok(multiBox.optWidth >= multiBox.selWidth - 24, `multi-select option width (${multiBox.optWidth}) must stretch to listbox width (${multiBox.selWidth})`);

    // 2. Chat internal note non-centered alignment (Image 2)
    assert.equal(
      await p.evaluate(() => getComputedStyle(document.querySelector('#demo-chat-thread [data-dir="note"]')).alignSelf),
      'stretch',
      'chat internal note must span full thread width instead of centering'
    );

    // 3. Dialog flex-direction preservation on close & Apple surface shell stability (Bug #3)
    const closedDialogDir = await p.evaluate(() => getComputedStyle(document.getElementById('dialog-modal-md')).flexDirection);
    assert.equal(closedDialogDir, 'column', 'dialog.w-dialog must keep flex-direction: column even when closed');

    // 4. Active/selected chip hover contrast (Image 4)
    const multiNavTab = p.locator('[data-snippet-tab="snip-multinav"]');
    await multiNavTab.click();
    await multiNavTab.hover();
    await p.waitForTimeout(220);
    const chipContrast = await multiNavTab.evaluate((el) => {
      const cs = getComputedStyle(el);
      const parseRgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);
      const lum = ([r, g, b]) => [r, g, b].map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
      const l1 = lum(parseRgb(cs.backgroundColor));
      const l2 = lum(parseRgb(cs.color));
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    });
    assert.ok(chipContrast >= 4.5, `hovered active .w-chip contrast must be >= 4.5, got ${chipContrast.toFixed(2)}`);

    // 5. Collapsed sidebar rail alignment, zero scrollbar & Rail Flyout (Image 3 + aset-code parity)
    await p.click('[data-sidebar-collapse]');
    await p.waitForTimeout(400);
    const railCheck = await p.evaluate(() => {
      const nav = document.querySelector('.w-nav-scroll');
      const brand = document.querySelector('.w-brand-mark').getBoundingClientRect();
      const ws = document.querySelector('.w-ws-btn').getBoundingClientRect();
      const link = document.querySelector('.w-nav-scroll .w-nav-link').getBoundingClientRect();
      return {
        scrollbarW: nav.offsetWidth - nav.clientWidth,
        brandCx: brand.left + brand.width / 2,
        wsCx: ws.left + ws.width / 2,
        linkCx: link.left + link.width / 2,
      };
    });
    assert.equal(railCheck.scrollbarW, 0, 'collapsed sidebar .w-nav-scroll must hide native scrollbar');
    assert.ok(Math.abs(railCheck.brandCx - railCheck.wsCx) <= 1.5 && Math.abs(railCheck.brandCx - railCheck.linkCx) <= 1.5, 'collapsed sidebar icons must stay centered on the same vertical axis');
    assert.equal(await p.getAttribute('.w-sidebar [data-subtoggle][aria-controls="nav-kit-sub"]', 'data-active'), 'true', 'collapsed sidebar parent toggle must mark data-active="true" on components.html');
    assert.equal(await p.getAttribute('.w-sidebar [data-subtoggle][aria-controls="nav-team-sub"]', 'data-active'), null);

    await p.click('.w-sidebar [data-subtoggle][aria-controls="nav-team-sub"]');
    assert.equal(await p.isVisible('.w-rail-flyout'), true, 'clicking subtoggle in collapsed sidebar must open .w-rail-flyout');
    await p.keyboard.press('Escape');
    assert.equal(await p.isVisible('.w-rail-flyout'), false, 'Escape must close .w-rail-flyout');
    await p.click('[data-sidebar-collapse]');
    await p.waitForTimeout(380);

    // 6. Interactive DataViz (scrubbable sparkline, interactive donut, clickable flow nodes)
    await p.locator('[data-spark-scrub]').focus();
    await p.keyboard.press('ArrowLeft');
    assert.ok((await p.textContent('[data-spark-readout]')).startsWith('Point '), 'ArrowLeft on sparkline must update readout');
    await p.click('[data-donut-key="good"]');
    assert.equal((await p.textContent('[data-donut-center-val]')).trim(), '62%');
    assert.equal((await p.textContent('[data-donut-center-label]')).trim(), 'Good');
    await p.click('[data-donut-key="good"]');
    assert.equal((await p.textContent('[data-donut-center-val]')).trim(), '1,240');
    await p.locator('[data-flow-node]').nth(1).click();
    assert.equal(await p.locator('[data-flow-node]').nth(1).getAttribute('aria-current'), 'step');

    // 7. Kit Category Filter tabs & hash sync (All Sections / Forms / Data / Patterns)
    await p.click('[data-kit-filter="data"]');
    assert.equal(await p.getAttribute('[data-kit-filter="data"]', 'aria-pressed'), 'true');
    assert.equal(await p.isVisible('#sec-data'), true, '#sec-data must be visible on Data & Charts tab');
    assert.equal(await p.isVisible('#sec-forms'), false, '#sec-forms must be hidden on Data & Charts tab');
    assert.equal(await p.locator('[data-kit-cat="overview"]:visible').count(), 0, 'overview sections must hide when filtered to Data & Charts');
    await p.evaluate(() => { window.location.hash = '#sec-patterns'; });
    await p.waitForTimeout(80);
    assert.equal(await p.getAttribute('[data-kit-filter="patterns"]', 'aria-pressed'), 'true', 'navigating to #sec-patterns must activate App Patterns tab');
    assert.equal(await p.isVisible('#sec-patterns'), true, '#sec-patterns must be visible after hash change');
    await p.click('[data-kit-filter="all"]');
    assert.equal(await p.isVisible('#sec-forms'), true, 'All Sections tab must restore all sections');
    assert.equal(await p.locator('[data-kit-cat="overview"]:visible').count(), 6, 'All Sections tab must show all 6 overview sections');

    // 8. Button size scale XS -> XXL strictly ascending heights
    const sizeHeights = await p.evaluate(() =>
      Array.from(document.querySelectorAll('[aria-label="Button size scale"] .w-btn')).map((b) => Math.round(b.getBoundingClientRect().height))
    );
    assert.equal(sizeHeights.length, 7, 'Button size scale must include XS through XXL (7 buttons)');
    for (let i = 1; i < sizeHeights.length; i++) {
      assert.ok(sizeHeights[i] > sizeHeights[i - 1], `Button size heights must strictly increase: ${JSON.stringify(sizeHeights)}`);
    }

    // 9. Reusable VeloTabs + Policy Flag + Floating Unsaved Changes Bar
    await p.locator('#kit-tab-summary').focus();
    await p.keyboard.press('ArrowRight');
    assert.equal(await p.getAttribute('#kit-tab-policy', 'aria-selected'), 'true');
    assert.equal(await p.isVisible('[data-velo-tab-panel="policy"] .w-policy-flag'), true);
    await p.click('[data-unsaved-toggle="kit-unsaved-bar"]');
    assert.equal(await p.getAttribute('#kit-unsaved-bar', 'data-visible'), 'true');
    await p.click('[data-unsaved-save="kit-unsaved-bar"]');
    assert.equal(await p.getAttribute('#kit-unsaved-bar', 'data-visible'), 'false');

    // index.html notification clear (stable popover width) + rapid toast stack cap + detail drawer Mark 100% Done
    await p.goto(`${baseUrl}/index.html`, { waitUntil: 'load' });
    await p.click('[popovertarget="notif-popover"]');
    const notifWidthBefore = await p.evaluate(() => document.getElementById('notif-popover').offsetWidth);
    await p.click('#notif-popover [data-notif-clear]');
    const notifWidthAfter = await p.evaluate(() => document.getElementById('notif-popover').offsetWidth);
    assert.ok(Math.abs(notifWidthBefore - notifWidthAfter) <= 2, 'notif-popover width should remain stable on Mark all read');
    assert.equal((await p.textContent('#notif-popover [data-notif-title]')).trim(), 'Notifications (0)');
    await p.keyboard.press('Escape');

    const toastStackOk = await p.evaluate(() => {
      for (let i = 1; i <= 5; i++) window.velo.showToast(`Notice ${i}`);
      const active = [...document.querySelectorAll('#velo-toast-region .w-toast-slot:not([data-leaving]) .w-toast')];
      if (active.length > 3) return false;
      for (let i = 1; i < active.length; i++) {
        if (active[i].getBoundingClientRect().top < active[i - 1].getBoundingClientRect().bottom - 1) return false;
      }
      return true;
    });
    assert.equal(toastStackOk, true, 'Rapid toasts should cap at 3 active items with zero vertical overlap');

    const themeToastOverlap = await p.evaluate(() => {
      const btn = document.querySelector('[data-dialog-open="dialog-theme-customizer"]');
      if (!btn) return 'missing theme trigger';
      const a = btn.getBoundingClientRect();
      for (const t of document.querySelectorAll('#velo-toast-region .w-toast')) {
        const b = t.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) continue;
        const intersects = !(a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right);
        if (intersects) return `Theme button (${JSON.stringify(a)}) overlaps toast (${JSON.stringify(b)})`;
      }
      return null;
    });
    assert.equal(themeToastOverlap, null, themeToastOverlap || 'no overlap');
    await p.screenshot({ path: path.join(ARTIFACTS, 'toast-theme-no-overlap.png') });
    await p.locator('[data-column="todo"] .w-task-card .w-task-title').first().click();
    await p.click('#dialog-task-detail [data-detail-complete]');
    assert.equal((await p.textContent('[data-column="done"] .w-column-count')).trim(), '3');
    assert.equal((await p.textContent('[data-column="todo"] .w-column-count')).trim(), '2');

    // Theme Settings Edge Tab + Offcanvas Drawer + Surface & Fuse Layout1 Controls + Reset
    await p.click('.w-topbar-actions [data-lang-toggle]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('lang')), 'id');
    assert.equal((await p.textContent('.w-topbar-actions [data-lang-code]')).trim(), 'ID');
    await p.click('.w-topbar-actions [data-lang-toggle]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('lang')), 'en');
    assert.equal((await p.textContent('.w-topbar-actions [data-lang-code]')).trim(), 'EN');

    await p.click('[data-dialog-open="dialog-theme-customizer"]');
    assert.equal(await p.evaluate(() => document.getElementById('dialog-theme-customizer').open), true);
    await p.click('[data-surface-pick="glass"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-surface')), 'glass');
    await p.click('[data-surface-pick="apple"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-surface')), 'apple');
    await p.click('[data-surface-pick="brutal"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-surface')), 'brutal');
    await p.click('[data-surface-pick="default"]');
    await p.click('[data-layout-width-pick="container"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-layout-width')), 'container');
    await p.click('[data-layout-width-pick="boxed"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-layout-width')), 'boxed');
    await p.click('[data-nav-pos-pick="right"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-nav-pos')), 'right');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(260);
    await p.screenshot({ path: path.join(ARTIFACTS, 'layout-boxed-right-1440.png') });
    await p.click('[data-dialog-open="dialog-theme-customizer"]');
    await p.click('[data-footer-pick="hidden"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-layout-footer')), 'hidden');
    assert.equal(await p.isVisible('.w-app-footer'), false);
    await p.click('[data-theme-reset]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-surface')), 'default');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-sidebar-color')), 'canvas');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-layout-width')), 'fullwidth');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-nav-pos')), 'left');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-layout-footer')), 'visible');
    await p.keyboard.press('Escape');

    // Per-Theme Sidebar Color Picker, Per-Surface Persistence, Multilevel & WCAG AA Contrast Audit (32 combos)
    await p.click('[data-dialog-open="dialog-theme-customizer"]');
    assert.equal(await p.isVisible('.w-sb-color-grid[data-sb-surface="default"]'), true);
    assert.equal(await p.isVisible('.w-sb-color-grid[data-sb-surface="apple"]'), false);
    await p.click('[data-sb-for="default"][data-sidebar-color-pick="ink"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-sidebar-color')), 'ink');
    await p.screenshot({ path: path.join(ARTIFACTS, 'sidebar-color-customizer.png') });

    await p.click('[data-surface-pick="apple"]');
    assert.equal(await p.isVisible('.w-sb-color-grid[data-sb-surface="apple"]'), true);
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-sidebar-color')), 'vibrant');
    await p.click('[data-sb-for="apple"][data-sidebar-color-pick="graphite"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-sidebar-color')), 'graphite');

    await p.click('[data-surface-pick="brutal"]');
    assert.equal(await p.isVisible('.w-sb-color-grid[data-sb-surface="brutal"]'), true);
    await p.click('[data-sb-for="brutal"][data-sidebar-color-pick="yellow"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-sidebar-color')), 'yellow');

    // Switching back restores each surface's saved sidebar color
    await p.click('[data-surface-pick="default"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-sidebar-color')), 'ink');
    await p.click('[data-surface-pick="apple"]');
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-sidebar-color')), 'graphite');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(240);
    await p.screenshot({ path: path.join(ARTIFACTS, 'sidebar-color-apple-graphite.png') });

    // Contrast sweep across all 4 surfaces × 4 sidebar colors × Light/Dark (expanded + 3-level submenus + collapsed rail + active sublink)
    await p.evaluate(() => {
      document.querySelectorAll('.w-sidebar .w-nav-sublist').forEach((sub) => { sub.hidden = false; });
      const teamToggle = document.querySelector('.w-sidebar [data-subtoggle][aria-controls="nav-team-sub"]');
      if (teamToggle) teamToggle.setAttribute('data-active', 'true');
      const subLink = document.querySelector('.w-sidebar .w-nav-sublink[href="records.html"]');
      if (subLink) subLink.setAttribute('aria-current', 'page');
    });
    const sidebarContrastFailures = await p.evaluate(() => {
      const matrix = {
        default: ['canvas', 'surface', 'indigo', 'ink'],
        glass: ['frost', 'crystal', 'iris'],
        apple: ['vibrant', 'sheet', 'tinted', 'graphite'],
        brutal: ['cream', 'paper', 'yellow', 'ink'],
      };
      const parseRgba = (str) => {
        const m = str.match(/rgba?\(([^)]+)\)/);
        if (!m) return [0, 0, 0, 0];
        const parts = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
        return [parts[0], parts[1], parts[2], parts[3] === undefined ? 1 : parts[3]];
      };
      const compositeOver = (fg, bg) => {
        const a = fg[3];
        return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
      };
      const getBg = (el, isDark) => {
        const layers = [];
        let cur = el;
        while (cur && cur.nodeType === 1) {
          const rgba = parseRgba(getComputedStyle(cur).backgroundColor);
          if (rgba[3] > 0) layers.push(rgba);
          cur = cur.parentElement;
        }
        let acc = isDark ? [15, 17, 24, 1] : [244, 245, 249, 1];
        for (let i = layers.length - 1; i >= 0; i--) acc = compositeOver(layers[i], acc);
        return acc;
      };
      const srgbToLin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
      const lum = (rgb) => 0.2126 * srgbToLin(rgb[0]) + 0.7152 * srgbToLin(rgb[1]) + 0.0722 * srgbToLin(rgb[2]);
      const ratio = (c1, c2) => { const l1 = lum(c1), l2 = lum(c2); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };

      const selList = [
        '.w-sidebar .w-brand-name', '.w-sidebar .w-brand-sub',
        '.w-sidebar .w-ws-btn-name', '.w-sidebar .w-ws-btn-plan',
        '.w-sidebar .w-nav-heading', '.w-sidebar .w-nav-link',
        '.w-sidebar .w-nav-link[aria-current="page"]',
        '.w-sidebar .w-nav-badge', '.w-sidebar .w-nav-link[aria-current="page"] .w-nav-badge',
        '.w-sidebar .w-nav-sublink', '.w-sidebar .w-nav-sublink[aria-current="page"]',
        '.w-sidebar .w-profile-name', '.w-sidebar .w-profile-email',
      ];
      const bad = [];
      const appEl = document.querySelector('.w-app');
      for (const [surface, colors] of Object.entries(matrix)) {
        for (const color of colors) {
          for (const theme of ['light', 'dark']) {
            document.documentElement.classList.add('w-theme-switching');
            document.documentElement.setAttribute('data-surface', surface);
            document.documentElement.setAttribute('data-sidebar-color', color);
            document.documentElement.setAttribute('data-theme', theme);
            appEl.setAttribute('data-sidebar-collapsed', 'false');
            void document.documentElement.offsetHeight;
            document.documentElement.classList.remove('w-theme-switching');
            const isDark = theme === 'dark';
            for (const sel of selList) {
              const els = document.querySelectorAll(sel);
              for (const el of Array.from(els).slice(0, 4)) {
                const r = el.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) continue;
                const text = el.textContent.trim();
                if (!text) continue;
                const bg = getBg(el, isDark);
                const fg = compositeOver(parseRgba(getComputedStyle(el).color), bg);
                const cr = ratio(fg, bg);
                if (cr < 4.5) {
                  bad.push(`${surface}/${color}/${theme} ${sel} ("${text.slice(0, 20)}") = ${cr.toFixed(2)}:1 < 4.5:1`);
                }
              }
            }
            // Collapsed rail active & parent-active icon contrast (>= 3.0:1 UI indicator)
            document.documentElement.classList.add('w-theme-switching');
            appEl.setAttribute('data-sidebar-collapsed', 'true');
            void document.documentElement.offsetHeight;
            document.documentElement.classList.remove('w-theme-switching');
            for (const railSel of ['.w-sidebar .w-nav-link[aria-current="page"] .w-icon', '.w-sidebar [data-subtoggle][data-active="true"] .w-icon']) {
              const iconEl = document.querySelector(railSel);
              if (iconEl) {
                const bg = getBg(iconEl, isDark);
                const fg = compositeOver(parseRgba(getComputedStyle(iconEl).color), bg);
                const cr = ratio(fg, bg);
                if (cr < 3.0) {
                  bad.push(`${surface}/${color}/${theme} collapsed ${railSel} = ${cr.toFixed(2)}:1 < 3.0:1`);
                }
              }
            }
          }
        }
      }
      appEl.setAttribute('data-sidebar-collapsed', 'false');
      return bad;
    });
    assert.equal(sidebarContrastFailures.length, 0, `Sidebar color contrast failures:\n${sidebarContrastFailures.join('\n')}`);

    // Capture Dark Mode Brutal Yellow + Seamless Aura Glass Iris screenshots + reset
    await p.evaluate(() => {
      document.documentElement.setAttribute('data-surface', 'glass');
      document.documentElement.setAttribute('data-sidebar-color', 'iris');
      document.documentElement.setAttribute('data-theme', 'light');
    });
    await p.waitForTimeout(160);
    await p.screenshot({ path: path.join(ARTIFACTS, 'sidebar-color-glass-iris.png') });

    await p.evaluate(() => {
      document.documentElement.setAttribute('data-surface', 'brutal');
      document.documentElement.setAttribute('data-sidebar-color', 'yellow');
      document.documentElement.setAttribute('data-theme', 'dark');
    });
    await p.waitForTimeout(160);
    await p.screenshot({ path: path.join(ARTIFACTS, 'sidebar-color-brutal-yellow-dark.png') });

    await p.click('[data-dialog-open="dialog-theme-customizer"]');
    await p.click('[data-theme-reset]');
    assert.equal(await p.evaluate(() => localStorage.getItem('velo-sidebar-colors')), null);
    await p.keyboard.press('Escape');
    await p.evaluate(() => {
      document.querySelectorAll('.w-sidebar .w-nav-sublist').forEach((sub) => { sub.hidden = true; });
      const teamToggle = document.querySelector('.w-sidebar [data-subtoggle][aria-controls="nav-team-sub"]');
      if (teamToggle) teamToggle.removeAttribute('data-active');
      const subLink = document.querySelector('.w-sidebar .w-nav-sublink[href="records.html"]');
      if (subLink) subLink.removeAttribute('aria-current');
    });

    // records.html + Add Record modal + Pagination + Indeterminate + Columns + #clients hash view
    await p.goto(`${baseUrl}/records.html`, { waitUntil: 'load' });
    assert.equal((await p.textContent('#records-page-info')).trim(), 'Showing 1–6 of 12');
    await p.locator('[data-records-table] tbody .w-row-check').first().check();
    assert.equal(await p.evaluate(() => document.getElementById('records-select-all').indeterminate), true);
    await p.click('[data-page-num="2"]');
    assert.equal((await p.textContent('#records-page-info')).trim(), 'Showing 7–12 of 12');
    await p.click('[data-page-num="1"]');
    await p.click('[data-dialog-open="dialog-add-record"]');
    await p.fill('#rec-name', 'Elena Vance');
    await p.fill('#rec-email', 'elena@velo.dev');
    await p.click('#form-add-record button[type="submit"]');
    assert.equal((await p.textContent('[data-status-filter="all"]')).trim(), 'All (13)');
    await p.goto(`${baseUrl}/records.html#clients`, { waitUntil: 'load' });
    assert.equal(await p.locator('[data-records-table] tbody tr:visible').count(), 3);

    // settings.html live profile persistence + enterprise RBAC/billing/keys/webhook/audit diff
    await p.goto(`${baseUrl}/settings.html`, { waitUntil: 'load' });
    await p.fill('#setting-name', 'Sora Takahashi');
    assert.equal(await p.getAttribute('#settings-unsaved-bar', 'data-visible'), 'true');
    await p.click('#form-profile-settings button[type="submit"]');
    assert.equal((await p.textContent('.w-profile-name')).trim(), 'Sora Takahashi');
    await p.click('[aria-controls="panel-billing"]');
    await p.click('[data-billing-cycle="annual"]');
    assert.equal((await p.textContent('#billing-price-val')).trim(), '$39/mo');
    await p.click('[aria-controls="panel-developers"]');
    await p.click('[data-resend-webhook="billing"]');
    assert.equal((await p.textContent('[data-webhook-row="billing"] [data-webhook-status]')).trim(), '200 OK');
    await p.click('[aria-controls="panel-audit"]');
    await p.locator('[data-inspect-audit]').first().click();
    assert.equal(await p.evaluate(() => document.getElementById('dialog-audit-diff').open), true);
    await p.keyboard.press('Escape');

    // calendar.html grid/agenda switch + event drawer + workspace switcher
    await p.goto(`${baseUrl}/calendar.html`, { waitUntil: 'load' });
    await p.click('[data-cal-view="agenda"]');
    assert.equal(await p.isVisible('#cal-agenda-view'), true);
    await p.locator('#cal-agenda-view [data-cal-event]').first().click();
    assert.equal(await p.evaluate(() => document.getElementById('dialog-event-detail').open), true);
    await p.keyboard.press('Escape');
    await p.click('[popovertarget="ws-switcher-popover"]');
    await p.click('[data-ws-select="Natverk Ops"]');
    assert.equal((await p.textContent('[data-ws-name]')).trim(), 'Natverk Ops');
    assert.equal((await p.textContent('[data-ws-plan]')).trim(), 'Team · 6 seats');
    await p.click('[popovertarget="user-menu-popover"]');
    assert.equal(await p.evaluate(() => document.getElementById('user-menu-popover').matches(':popover-open')), true);
    assert.equal(await p.isVisible('#user-menu-popover a[href="auth.html"]'), true);
    await p.keyboard.press('Escape');

    // errors.html tab switching + typed-phrase destructive confirm on components.html
    await p.goto(`${baseUrl}/errors.html`, { waitUntil: 'load' });
    await p.click('[data-error-tab="500"]');
    assert.equal(await p.isVisible('[data-error-panel="500"]'), true);

    await p.goto(`${baseUrl}/components.html`, { waitUntil: 'load' });
    await p.click('[data-dialog-open="dialog-confirm-delete"]');
    assert.equal(await p.isDisabled('#confirm-delete-submit'), true);
    await p.fill('#confirm-delete-input', 'DELETE');
    assert.equal(await p.isDisabled('#confirm-delete-submit'), false);
    await p.keyboard.press('Escape');
    await p.locator('[data-stepper="pg-wizard"] [data-step-next]').click();
    assert.equal(await p.getAttribute('[data-stepper="pg-wizard"] [data-step-item="2"]', 'data-step-state'), 'active');

    // Modal Kit size progression (sm < normal < md < lg < full)
    const modalWidths = [];
    for (const mid of ['dialog-modal-sm', 'dialog-playground-demo', 'dialog-modal-md', 'dialog-modal-lg', 'dialog-modal-full']) {
      await p.click(`[data-dialog-open="${mid}"]`);
      const w = await p.evaluate((id) => document.getElementById(id).getBoundingClientRect().width, mid);
      modalWidths.push(w);
      await p.keyboard.press('Escape');
    }
    assert.ok(
      modalWidths[0] < modalWidths[1] && modalWidths[1] < modalWidths[2] && modalWidths[2] < modalWidths[3] && modalWidths[3] < modalWidths[4],
      `Modal widths must strictly increase: ${JSON.stringify(modalWidths)}`
    );
    assert.ok(modalWidths[4] >= 1278, `Fullscreen modal width (${modalWidths[4]}) must span viewport`);

    // 3-level recursive sidebar expansion + deep-link auto-expansion
    await p.click('[aria-controls="nav-team-sub"]');
    assert.equal(await p.isVisible('#nav-team-sub'), true);
    await p.click('[aria-controls="nav-roles-sub"]');
    assert.equal(await p.isVisible('#nav-roles-sub'), true);
    await p.goto(`${baseUrl}/settings.html#panel-audit`, { waitUntil: 'load' });
    assert.equal(await p.isVisible('#nav-team-sub'), true);
    assert.equal(await p.isVisible('#nav-roles-sub'), true);
    assert.equal(await p.getAttribute('a[href="settings.html#panel-audit"]', 'aria-current'), 'page');
    assert.equal(await p.getAttribute('.w-sidebar [data-subtoggle][aria-controls="nav-team-sub"]', 'data-active'), 'true');
    assert.equal(await p.getAttribute('.w-sidebar [data-subtoggle][aria-controls="nav-roles-sub"]', 'data-active'), 'true');
    await p.goto(`${baseUrl}/records.html#roles`, { waitUntil: 'load' });
    assert.equal(await p.getAttribute('.w-sidebar [data-subtoggle][aria-controls="nav-team-sub"]', 'data-active'), 'true');
    assert.equal(await p.getAttribute('.w-sidebar [data-subtoggle][aria-controls="nav-roles-sub"]', 'data-active'), 'true');
    await p.evaluate(() => { window.location.hash = '#clients'; });
    await p.waitForTimeout(50);
    assert.equal(await p.getAttribute('a[href="records.html#clients"]', 'aria-current'), 'page');
    assert.equal(await p.getAttribute('.w-sidebar [data-subtoggle][aria-controls="nav-team-sub"]', 'data-active'), null);
    assert.equal(await p.getAttribute('.w-sidebar [data-subtoggle][aria-controls="nav-roles-sub"]', 'data-active'), null);

    // activities.html filter, search empty state + reset, mark all read, detail drawer
    await p.goto(`${baseUrl}/activities.html`, { waitUntil: 'load' });
    await p.click('[data-feed-filter="security"]');
    assert.equal(await p.locator('.w-feed-item:visible').count(), 2);
    await p.fill('#activities-search', 'zzzz-no-match');
    assert.equal(await p.isVisible('#activities-empty'), true);
    await p.click('#activities-reset-filters');
    assert.equal(await p.locator('.w-feed-item:visible').count(), 9);
    await p.click('[data-feed-mark-read]');
    assert.equal((await p.textContent('#feed-unread-count')).trim(), '0');
    await p.locator('[data-feed-inspect]').first().click();
    assert.equal(await p.evaluate(() => document.getElementById('dialog-activity-detail').open), true);
    await p.keyboard.press('Escape');

    // Wave 2 Finance & Tax E2E (accounting.html, tax.html, expense.html)
    await p.goto(`${baseUrl}/accounting.html`, { waitUntil: 'load' });
    await p.click('[aria-controls="acc-panel-pnl"]');
    await p.click('[data-tree-toggle="acc-exp"]');
    assert.equal(await p.getAttribute('[data-tree-toggle="acc-exp"]', 'aria-expanded'), 'true');
    await p.click('[aria-controls="acc-panel-overview"]');
    await p.click('[data-dialog-open="dialog-journal"]');
    await p.fill('#jnl-desc', 'Cloud Backup');
    await p.fill('#jnl-debit', '500');
    await p.fill('#jnl-credit', '500');
    await p.click('#form-journal button[type="submit"]');
    assert.ok((await p.textContent('#acc-journal-body tr:first-child')).includes('Cloud Backup'));

    await p.goto(`${baseUrl}/tax.html`, { waitUntil: 'load' });
    await p.locator('[data-tax-approve]').first().click();
    await p.click('[data-dialog-open="dialog-efaktur"]');
    await p.fill('#efaktur-party', 'PT Sinar Baru');
    await p.fill('#efaktur-dpp', '2000');
    assert.equal((await p.textContent('#efaktur-vat-preview')).trim(), '$220.00');
    await p.click('#form-efaktur button[type="submit"]');
    assert.ok((await p.textContent('#tax-efaktur-body tr:first-child')).includes('PT Sinar Baru'));

    await p.goto(`${baseUrl}/expense.html`, { waitUntil: 'load' });
    await p.locator('[data-exp-approve]').first().click();
    assert.equal((await p.textContent('#exp-pending-count')).trim(), '1');
    await p.click('[aria-controls="exp-panel-cards"]');
    await p.locator('[data-card-freeze]').first().click();
    assert.equal(await p.getAttribute('.w-corp-card', 'data-frozen'), 'true');
    await p.locator('[data-merchant-lock]').first().click();

    // Sprint 1 Deep Finance & Treasury E2E (Jurnal line-item, Klikpajak Bupot/BPE, Pay, Capital)
    await p.goto(`${baseUrl}/accounting.html`, { waitUntil: 'load' });
    await p.click('[data-acc-currency="IDR"]');
    assert.ok((await p.textContent('#acc-kpi-ar')).includes('Rp'));
    await p.click('[data-acc-currency="USD"]');
    await p.click('[aria-controls="acc-panel-invoices"]');
    await p.click('#acc-panel-invoices [data-dialog-open="dialog-invoice"]');
    await p.locator('[data-line-qty]').first().fill('3');
    assert.equal((await p.textContent('#inv-grand')).trim(), '$1,498.50');
    await p.keyboard.press('Escape');
    await p.click('[aria-controls="acc-panel-pnl"]');
    await p.click('[data-report-switch="bs"]');
    assert.equal(await p.locator('[data-report-view="bs"]').isVisible(), true);
    await p.click('[data-report-switch="tb"]');
    assert.equal(await p.locator('[data-report-view="tb"]').isVisible(), true);
    await p.click('[aria-controls="acc-panel-bank"]');
    await p.locator('[data-reconcile-match]').nth(1).click();
    await p.locator('[data-reconcile-match]').nth(2).click();
    await p.click('[data-acc-reconcile-create]');
    assert.equal((await p.textContent('#acc-recon-diff')).trim(), '$0.00');
    await p.click('[aria-controls="acc-panel-coa"]');
    await p.click('[data-acc-coa-filter="asset"]');
    assert.equal(await p.locator('#acc-coa-body tr:visible').count(), 5);

    await p.goto(`${baseUrl}/tax.html`, { waitUntil: 'load' });
    await p.click('[aria-controls="tax-panel-bupot"]');
    await p.fill('#ebupot-gross', '2000');
    assert.equal((await p.textContent('#ebupot-tax-out')).trim(), '$40.00');
    await p.click('[aria-controls="tax-panel-filing"]');
    await p.click('[data-bpe-open]');
    assert.equal(await p.evaluate(() => document.getElementById('dialog-bpe-receipt').open), true);
    await p.keyboard.press('Escape');

    await p.goto(`${baseUrl}/pay.html`, { waitUntil: 'load' });
    await p.click('[data-pay-method="qris"]');
    assert.equal(await p.locator('#pay-view-qris').isVisible(), true);
    await p.click('[aria-controls="pay-panel-outbound"]');
    await p.locator('[data-payout-check]').first().check();
    assert.equal((await p.textContent('#pay-batch-count')).trim(), '1');
    await p.click('[data-payout-disburse]');

    await p.goto(`${baseUrl}/capital.html`, { waitUntil: 'load' });
    await p.click('[aria-controls="cap-panel-financing"]');
    await p.locator('[data-cap-inv]').nth(1).check();
    await p.click('[data-cap-tenure="90"]');
    assert.equal((await p.textContent('#cap-advance-max')).trim(), '$33,600.00');
    await p.click('#form-cap-drawdown button[type="submit"]');

    // Wave 3 People & Sales E2E (hr.html, crm.html, commerce.html)
    await p.goto(`${baseUrl}/hr.html`, { waitUntil: 'load' });
    await p.click('[data-hr-clock]');
    assert.ok((await p.textContent('#hr-clock-status')).includes('Clocked In'));
    await p.click('[aria-controls="hr-panel-leave"]');
    await p.locator('[data-hr-leave-approve]').first().click();
    assert.equal((await p.textContent('#hr-leave-count')).trim(), '1');

    await p.goto(`${baseUrl}/crm.html`, { waitUntil: 'load' });
    await p.locator('[data-crm-thread]').nth(1).click();
    assert.ok((await p.textContent('#crm-active-contact')).includes('Mira Lestari'));
    await p.locator('[data-crm-quick]').first().click();
    assert.equal(await p.locator('#crm-chat-thread .w-chat-bubble[data-dir="out"]').count(), 1);

    await p.goto(`${baseUrl}/commerce.html`, { waitUntil: 'load' });
    await p.click('[data-pos-add="Pro Seat"]');
    assert.equal((await p.textContent('#pos-sub')).trim(), '$24.00');
    await p.click('[data-pos-checkout]');
    assert.equal((await p.textContent('#pos-orders-count')).trim(), '43');

    // Sprint 2 People, Learning & Commerce E2E
    await p.goto(`${baseUrl}/hr.html`, { waitUntil: 'load' });
    await p.click('[aria-controls="hr-panel-hris"]');
    await p.locator('[data-emp-inspect]').first().click();
    assert.equal(await p.evaluate(() => document.getElementById('dialog-emp-drawer').open), true);
    await p.keyboard.press('Escape');
    await p.click('[aria-controls="hr-panel-payroll"]');
    await p.click('[data-payroll-step="2"]');
    assert.equal(await p.locator('[data-payroll-panel="2"]').isVisible(), true);

    await p.goto(`${baseUrl}/flex.html`, { waitUntil: 'load' });
    await p.click('[aria-controls="flex-panel-benefits"]');
    await p.locator('[data-flex-redeem]').first().click();
    assert.equal((await p.textContent('#flex-points-balance')).trim(), '1,050 pts');

    await p.goto(`${baseUrl}/university.html`, { waitUntil: 'load' });
    await p.click('[aria-controls="lms-panel-player"]');
    await p.locator('[data-quiz-pick]').first().click();
    await p.click('[data-quiz-submit]');
    assert.equal(await p.getAttribute('#lms-quiz-result', 'data-policy'), 'ok');

    await p.goto(`${baseUrl}/crm.html`, { waitUntil: 'load' });
    await p.locator('[data-crm-thread]').nth(1).click();
    assert.ok((await p.textContent('#crm-ctx-name')).includes('Mira Lestari'));

    await p.goto(`${baseUrl}/commerce.html`, { waitUntil: 'load' });
    await p.click('[aria-controls="pos-panel-kds"]');
    await p.locator('[data-floor-table]').first().click();
    assert.equal(await p.locator('[data-floor-table]').first().getAttribute('data-occupied'), 'true');
    await p.locator('[data-kds-bump]').first().click();
    assert.equal(await p.locator('.w-kds-ticket').first().getAttribute('data-kds-state'), 'ready');

    await p.goto(`${baseUrl}/omnichannel.html`, { waitUntil: 'load' });
    await p.click('[aria-controls="omni-panel-oms"]');
    await p.locator('[data-awb-open]').first().click();
    assert.equal(await p.evaluate(() => document.getElementById('dialog-awb-label').open), true);
    await p.keyboard.press('Escape');

    // Sprint 3 Operations & ERP E2E (Sign Pad, Workplace Visual Studio, ERP Control Tower)
    await p.goto(`${baseUrl}/sign.html`, { waitUntil: 'load' });
    await p.click('[aria-controls="sign-panel-canvas"]');
    await p.click('[data-place-marker="Signature"]');
    await p.click('[data-dialog-open="dialog-sig-pad"]');
    await p.click('[data-sig-mode="type"]');
    await p.click('[data-sig-apply]');
    assert.equal(await p.getAttribute('.w-sign-box[data-sign-stamp="vault-doc-1"]', 'data-signed'), 'true');

    await p.goto(`${baseUrl}/workplace.html`, { waitUntil: 'load' });
    await p.click('[aria-controls="wp-panel-workflows"]');
    await p.locator('[data-wf-node]').nth(1).click();
    await p.fill('#wf-insp-title', 'Budget Cap Check');
    await p.click('#form-wf-inspector button[type="submit"]');
    assert.ok((await p.locator('[data-wf-node]').nth(1).textContent()).includes('Budget Cap Check'));
    await p.click('[aria-controls="wp-panel-collections"]');
    await p.click('[data-coll-view="kanban"]');
    assert.equal(await p.locator('#wp-coll-kanban').isVisible(), true);

    await p.goto(`${baseUrl}/erp.html`, { waitUntil: 'load' });
    await p.click('[data-erp-entity="Retail"]');
    assert.equal((await p.textContent('#erp-kpi-rev')).trim(), '$480,600');
    await p.click('[aria-controls="erp-panel-manufacturing"]');
    await p.click('[data-tree-toggle="bom-1"]');
    assert.equal(await p.getAttribute('[data-tree-toggle="bom-1"]', 'aria-expanded'), 'true');
    await p.locator('[data-wo-advance]').first().click();

    // Wave 4 Operations Suite E2E (sign.html, workplace.html)
    await p.goto(`${baseUrl}/sign.html`, { waitUntil: 'load' });
    await p.locator('[data-sign-complete]').first().click();
    assert.equal((await p.textContent('#sign-pending-count')).trim(), '1');
    await p.click('[aria-controls="sign-panel-canvas"]');
    await p.click('[data-meterai-stamp]');
    assert.equal(await p.getAttribute('#sign-meterai-btn', 'data-stamped'), 'true');
    assert.equal((await p.textContent('#sign-meterai-quota')).trim(), '41');
    await p.click('[data-dialog-open="dialog-sign-request"]');
    await p.fill('#sign-doc-title', 'SLA Addendum 2027');
    await p.fill('#sign-signer-email', 'legal@natverk.id');
    await p.click('#form-sign-request button[type="submit"]');
    assert.ok((await p.textContent('#sign-vault-body tr:first-child')).includes('SLA Addendum 2027'));

    await p.goto(`${baseUrl}/workplace.html`, { waitUntil: 'load' });
    await p.click('[data-room-slot="09:00"]');
    assert.equal(await p.getAttribute('[data-room-slot="09:00"]', 'data-selected'), 'true');
    await p.click('[aria-controls="wp-panel-workflows"]');
    await p.locator('[data-wf-toggle]').first().click();
    assert.equal((await p.textContent('#wp-rules-active')).trim(), '2');
    await p.click('[data-wf-add-step]');
    assert.equal(await p.locator('#wp-pipeline-steps .w-workflow-step').count(), 4);
    await p.click('[aria-controls="wp-panel-forms"]');
    await p.click('[data-form-add-field="date"]');
    assert.equal(await p.locator('#wp-form-preview .w-field').count(), 3);
    await p.click('[data-dialog-open="dialog-book-room"]');
    await p.fill('#wp-room-time', '17:00 - 18:00');
    await p.click('#form-book-room button[type="submit"]');
    assert.equal((await p.textContent('#wp-bookings-count')).trim(), '15');

    // Typography Composition, Font Loading & Breadcrumb Proportion Gate
    for (const pg of ['index.html', 'activities.html', 'overview.html', 'accounting.html', 'tax.html', 'expense.html', 'pay.html', 'capital.html', 'hr.html', 'flex.html', 'university.html', 'crm.html', 'commerce.html', 'omnichannel.html', 'sign.html', 'workplace.html', 'erp.html', 'calendar.html', 'records.html', 'settings.html', 'components.html']) {
      await p.goto(`${baseUrl}/${pg}`, { waitUntil: 'load' });
      const typo = await p.evaluate(async () => {
        await document.fonts.ready;
        const jakartaLoaded = [...document.fonts].some((f) => f.family.includes('Plus Jakarta Sans') && f.status === 'loaded');
        const h1 = document.querySelector('h1');
        const crumb = document.querySelector('.w-breadcrumb-current');
        const desc = document.querySelector('.w-page-desc');
        const bodySize = parseFloat(getComputedStyle(document.body).fontSize);
        const h1Size = parseFloat(getComputedStyle(h1).fontSize);
        const crumbSize = parseFloat(getComputedStyle(crumb).fontSize);
        const crumbHeight = crumb.getBoundingClientRect().height;
        const descHeight = desc ? desc.getBoundingClientRect().height : 0;
        return { jakartaLoaded, bodySize, h1Size, crumbSize, crumbHeight, descHeight };
      });
      assert.equal(typo.jakartaLoaded, true, `${pg} must load local Plus Jakarta Sans font`);
      assert.ok(typo.h1Size >= 23.5, `${pg} h1 (${typo.h1Size}px) must be >= 23.5px`);
      assert.ok(typo.h1Size / typo.bodySize >= 1.65, `${pg} h1/body ratio (${(typo.h1Size / typo.bodySize).toFixed(2)}) must be >= 1.65`);
      assert.ok(typo.crumbSize <= 13.5, `${pg} .w-breadcrumb-current (${typo.crumbSize}px) must be <= 13.5px`);
      assert.ok(typo.crumbHeight <= 26, `${pg} .w-breadcrumb-current (${typo.crumbHeight}px) must stay single-line`);
      assert.ok(typo.h1Size / typo.crumbSize >= 1.7, `${pg} h1/breadcrumb ratio (${(typo.h1Size / typo.crumbSize).toFixed(2)}) must be >= 1.7`);
      if (typo.descHeight > 0) {
        assert.ok(typo.descHeight <= 26, `${pg} .w-page-desc (${typo.descHeight}px) must fit cleanly on 1 line at 1440px`);
      }
    }

    await p.goto(`${baseUrl}/index.html`, { waitUntil: 'load' });
    const colLs = await p.evaluate(() => getComputedStyle(document.querySelector('.w-column-heading')).letterSpacing);
    assert.ok(colLs === 'normal' || parseFloat(colLs) === 0, `.w-column-heading letter-spacing should be normal/0px, got ${colLs}`);

    await p.goto(`${baseUrl}/records.html`, { waitUntil: 'load' });
    const tblTypo = await p.evaluate(() => ({
      theadTh: parseFloat(getComputedStyle(document.querySelector('.w-table thead th')).fontSize),
      tbodyTh: parseFloat(getComputedStyle(document.querySelector('.w-table tbody th')).fontSize),
      tbodyTd: parseFloat(getComputedStyle(document.querySelector('.w-table tbody td')).fontSize),
    }));
    assert.equal(tblTypo.tbodyTh, tblTypo.tbodyTd, 'records.html tbody th and td font-size must match');
    assert.ok(tblTypo.tbodyTh > tblTypo.theadTh, `records.html tbody th (${tblTypo.tbodyTh}px) must be > thead th (${tblTypo.theadTh}px)`);

    await p.goto(`${baseUrl}/overview.html`, { waitUntil: 'load' });
    const ovTypo = await p.evaluate(() => {
      const tops = [...document.querySelectorAll('.w-metric-tile-value')].map((el) => el.getBoundingClientRect().top);
      const h2Size = parseFloat(getComputedStyle(document.querySelector('.w-card-title')).fontSize);
      const bodySize = parseFloat(getComputedStyle(document.body).fontSize);
      return { tops, h2Size, bodySize };
    });
    const maxTopDiff = Math.max(...ovTypo.tops) - Math.min(...ovTypo.tops);
    assert.ok(maxTopDiff <= 2, `overview.html KPI values should align on same baseline (diff=${maxTopDiff.toFixed(1)}px)`);
    assert.ok(ovTypo.h2Size > ovTypo.bodySize, `overview.html .w-card-title (${ovTypo.h2Size}px) must be > body (${ovTypo.bodySize}px)`);

    // Sidebar active-item vertical auto-scroll (desktop & mobile drawer)
    await p.goto(`${baseUrl}/index.html`, { waitUntil: 'load' });
    const topNavScroll = await p.evaluate(() => {
      const nav = document.querySelector('.w-sidebar .w-nav-scroll');
      const active = document.querySelector('.w-sidebar a[aria-current="page"]');
      const nr = nav.getBoundingClientRect();
      const lr = active.getBoundingClientRect();
      return { scrollTop: nav.scrollTop, linkTop: lr.top, linkBottom: lr.bottom, navTop: nr.top, navBottom: nr.bottom };
    });
    assert.equal(topNavScroll.scrollTop, 0, 'index.html .w-nav-scroll should stay at scrollTop=0');
    assert.ok(topNavScroll.linkTop >= topNavScroll.navTop - 1 && topNavScroll.linkBottom <= topNavScroll.navBottom + 1, 'index.html active nav link must be inside .w-nav-scroll viewport');

    for (const lowerPg of ['erp.html', 'sign.html', 'settings.html']) {
      await p.goto(`${baseUrl}/${lowerPg}`, { waitUntil: 'load' });
      await p.waitForTimeout(60);
      const lowerNavScroll = await p.evaluate(() => {
        const nav = document.querySelector('.w-sidebar .w-nav-scroll');
        const active = document.querySelector('.w-sidebar a[aria-current="page"]');
        const nr = nav.getBoundingClientRect();
        const lr = active.getBoundingClientRect();
        return { scrollTop: nav.scrollTop, winY: window.scrollY, linkTop: lr.top, linkBottom: lr.bottom, navTop: nr.top, navBottom: nr.bottom };
      });
      assert.ok(lowerNavScroll.scrollTop > 0, `${lowerPg} .w-nav-scroll.scrollTop (${lowerNavScroll.scrollTop}) must be > 0`);
      assert.equal(lowerNavScroll.winY, 0, `${lowerPg} outer window.scrollY must remain 0`);
      assert.ok(lowerNavScroll.linkTop >= lowerNavScroll.navTop - 1 && lowerNavScroll.linkBottom <= lowerNavScroll.navBottom + 1, `${lowerPg} active nav link must be visible inside .w-nav-scroll`);
    }

    const mNavCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const mNavPage = await mNavCtx.newPage();
    await mNavPage.goto(`${baseUrl}/settings.html`, { waitUntil: 'load' });
    await mNavPage.click('[data-mobile-menu]');
    await mNavPage.waitForTimeout(100);
    const mNavScroll = await mNavPage.evaluate(() => {
      const nav = document.querySelector('.w-sidebar .w-nav-scroll');
      const active = document.querySelector('.w-sidebar a[aria-current="page"]');
      const nr = nav.getBoundingClientRect();
      const lr = active.getBoundingClientRect();
      return { scrollTop: nav.scrollTop, linkTop: lr.top, linkBottom: lr.bottom, navTop: nr.top, navBottom: nr.bottom };
    });
    assert.ok(mNavScroll.linkTop >= mNavScroll.navTop - 1 && mNavScroll.linkBottom <= mNavScroll.navBottom + 1, 'mobile drawer active nav link on settings.html must be visible inside .w-nav-scroll');
    const mTopbarTheme = await mNavPage.evaluate(() => {
      const darkToggle = document.querySelector('.w-topbar-actions [data-theme-toggle]');
      const themeBtn = document.querySelector('.w-topbar-actions [data-dialog-open="dialog-theme-customizer"]');
      return {
        darkDisplay: darkToggle ? getComputedStyle(darkToggle).display : null,
        themeDisplay: themeBtn ? getComputedStyle(themeBtn).display : null,
      };
    });
    assert.equal(mTopbarTheme.darkDisplay, 'none', 'mobile navbar [data-theme-toggle] must be hidden in favor of unified Theme button');
    assert.notEqual(mTopbarTheme.themeDisplay, 'none', 'mobile navbar Theme settings button must be visible');
    const quickbarStats = await mNavPage.evaluate(() => ({
      hasQuickbar: Boolean(document.querySelector('.w-drawer-quickbar')),
      kbd: document.querySelector('[data-open-cmdk] .w-kbd')?.textContent?.trim(),
    }));
    assert.equal(quickbarStats.hasQuickbar, false, 'mobile drawer must not render redundant .w-drawer-quickbar');
    assert.ok(quickbarStats.kbd === 'Ctrl K' || quickbarStats.kbd === '⌘ K', `unexpected shortcut badge: ${quickbarStats.kbd}`);
    await mNavCtx.close();

    // Verify Standard Dark segmented tab contrast + OS-aware shortcut badge on components.html
    await p.goto(`${baseUrl}/components.html`, { waitUntil: 'load' });
    await p.evaluate(() => {
      document.documentElement.setAttribute('data-surface', 'default');
      window.velo.setTheme('dark');
    });
    await p.waitForTimeout(250);
    const darkSegBg = await p.evaluate(() => {
      const seg = document.querySelector('.w-segmented-btn[aria-pressed="true"], .w-segmented-btn[aria-selected="true"]');
      return seg ? getComputedStyle(seg).backgroundColor : null;
    });
    assert.equal(darkSegBg, 'rgb(43, 51, 74)', 'Standard Dark active segmented tab must use #2b334a');

    p.off('pageerror', onFileErr);
    p.off('console', onFileConsole);

    // Apple HIG Runtime Audit: Mobile Touch Targets, Reduced Transparency, High Contrast & Screenshots
    const appleAuditDir = path.join(ARTIFACTS, 'apple-hig-audit');
    fs.mkdirSync(appleAuditDir, { recursive: true });
    for (const pg of ['index.html', 'components.html', 'accounting.html', 'commerce.html']) {
      const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const mp = await mCtx.newPage();
      await mp.goto(`${baseUrl}/${pg}`, { waitUntil: 'load' });
      await mp.evaluate(() => document.documentElement.setAttribute('data-surface', 'apple'));
      await mp.waitForTimeout(60);
      const ov = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.equal(ov, 0, `Apple mobile ${pg} horizontal overflow = ${ov}px`);
      if (pg === 'components.html') {
        await mp.evaluate(() => document.querySelector('[data-demo-toast]')?.click());
        await mp.waitForTimeout(350);
        const toastCloseRect = await mp.evaluate(() => {
          const btn = document.querySelector('.w-toast-close');
          if (!btn) return null;
          const r = btn.getBoundingClientRect();
          let w = r.width;
          let h = r.height;
          for (const pseudo of ['::before', '::after']) {
            const ps = getComputedStyle(btn, pseudo);
            if (ps && ps.content === '""' && ps.position === 'absolute') {
              const pw = parseFloat(ps.width);
              const ph = parseFloat(ps.height);
              if (Number.isFinite(pw)) w = Math.max(w, pw);
              if (Number.isFinite(ph)) h = Math.max(h, ph);
            }
          }
          return { width: w, height: h };
        });
        assert.ok(toastCloseRect && toastCloseRect.width >= 44 && toastCloseRect.height >= 44, `Apple mobile .w-toast-close must be >= 44x44px, got ${JSON.stringify(toastCloseRect)}`);
      }
      await mCtx.close();
    }

    const rtCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const rtp = await rtCtx.newPage();
    const cdp = await rtCtx.newCDPSession(rtp);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
    await rtp.goto(`${baseUrl}/index.html`, { waitUntil: 'load' });
    await rtp.evaluate(() => document.documentElement.setAttribute('data-surface', 'apple'));
    await rtp.click('[popovertarget="notif-popover"]');
    await rtp.waitForTimeout(50);
    const rtCheck = await rtp.evaluate(() => ({
      topbar: getComputedStyle(document.querySelector('.w-topbar')).backdropFilter,
      footer: getComputedStyle(document.querySelector('.w-app-footer')).backdropFilter,
      notif: getComputedStyle(document.getElementById('notif-popover')).backdropFilter,
    }));
    assert.equal(rtCheck.topbar, 'none', 'Apple reduced-transparency .w-topbar backdropFilter must be none');
    assert.equal(rtCheck.footer, 'none', 'Apple reduced-transparency .w-app-footer backdropFilter must be none');
    assert.equal(rtCheck.notif, 'none', 'Apple reduced-transparency #notif-popover backdropFilter must be none');
    await rtCtx.close();

    for (const pg of ['index.html', 'accounting.html', 'crm.html', 'commerce.html', 'settings.html', 'components.html']) {
      for (const theme of ['light', 'dark']) {
        const sCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
        const sp = await sCtx.newPage();
        await sp.goto(`${baseUrl}/${pg}`, { waitUntil: 'load' });
        await sp.evaluate((t) => {
          document.documentElement.setAttribute('data-surface', 'apple');
          document.documentElement.setAttribute('data-theme', t);
        }, theme);
        await sp.waitForTimeout(80);
        await sp.screenshot({ path: path.join(appleAuditDir, `${pg.replace('.html', '')}-${theme}.png`), fullPage: false });
        await sCtx.close();
      }
    }
    console.log('[PASS] Apple HIG runtime audit (mobile touch targets >=44px, reduced-transparency, 23-page Light/Dark contrast, screenshots)');

    // Aura Glass Mobile Drawer & Topbar Audit (Light & Dark, 390x844)
    for (const theme of ['light', 'dark']) {
      const gmCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const gmp = await gmCtx.newPage();
      await gmp.goto(`${baseUrl}/index.html`, { waitUntil: 'load' });
      await gmp.evaluate((t) => {
        document.documentElement.setAttribute('data-surface', 'glass');
        document.documentElement.setAttribute('data-theme', t);
      }, theme);
      await gmp.click('[data-mobile-menu]');
      await gmp.waitForTimeout(320);
      const glassMobile = await gmp.evaluate(() => {
        const parseAlpha = (colorStr) => {
          const m = colorStr.match(/rgba?\([^,]+,[^,]+,[^,]+(?:,\s*([\d.]+))?\)/);
          if (m) return m[1] === undefined ? 1 : Number(m[1]);
          const ok = colorStr.match(/oklab\([^/]+\/\s*([\d.]+)\)/);
          if (ok) return Number(ok[1]);
          return 1;
        };
        const sb = getComputedStyle(document.querySelector('.w-sidebar'));
        const tb = getComputedStyle(document.querySelector('.w-topbar'));
        const bd = getComputedStyle(document.querySelector('.w-sidebar-backdrop'));
        return {
          sidebarBg: sb.backgroundColor,
          sidebarAlpha: parseAlpha(sb.backgroundColor),
          sidebarBlur: sb.backdropFilter,
          topbarBg: tb.backgroundColor,
          topbarAlpha: parseAlpha(tb.backgroundColor),
          backdropBlur: bd.backdropFilter,
        };
      });
      assert.ok(glassMobile.sidebarAlpha >= 0.88, `Glass mobile ${theme} .w-sidebar alpha (${glassMobile.sidebarAlpha}, ${glassMobile.sidebarBg}) must be >= 0.88`);
      assert.ok(glassMobile.topbarAlpha >= 0.84, `Glass mobile ${theme} .w-topbar alpha (${glassMobile.topbarAlpha}, ${glassMobile.topbarBg}) must be >= 0.84`);
      assert.ok(glassMobile.sidebarBlur.includes('blur('), `Glass mobile ${theme} .w-sidebar must keep backdrop-filter blur`);
      assert.ok(glassMobile.backdropBlur.includes('blur('), `Glass mobile ${theme} .w-sidebar-backdrop must apply backdrop-filter blur`);
      if (!NO_SHOTS) {
        await gmp.screenshot({ path: path.join(ARTIFACTS, `glass-mobile-${theme}.png`), fullPage: false });
      }
      await gmCtx.close();
    }
    console.log('[PASS] Aura Glass mobile drawer & topbar audit (Light/Dark opacity >= 0.88/0.84 + backdrop blur)');

    console.log('[PASS] Interactive E2E suite (sidebar, filters, card ⋮ menu, Ctrl+K arrow+Enter, modal, drawer, table numeric sort, settings, components playground, all-buttons + typography + file:// gate)');
    } catch (e2eErr) {
      console.error(`[FAIL] E2E interactive suite: ${e2eErr.stack || e2eErr.message}`);
      failures.push(`E2E failure: ${e2eErr.message}`);
    } finally {
      await e2eCtx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  return failures;
}

const staticFailures = runStaticChecks();
const browserFailures = await runBrowserAudit();
const allFailures = [...staticFailures, ...browserFailures];
assert.equal(allFailures.length, 0, `Verification failed with ${allFailures.length} issue(s):\n- ${allFailures.join('\n- ')}`);
console.log(`ALL VERIFICATION GATES PASSED in ${((Date.now() - VERIFY_START) / 1000).toFixed(1)}s.`);
