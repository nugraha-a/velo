import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SHELL_PAGES = [
  { file: 'index.html', nav: 'index.html', crumb: 'Daily Board' },
  { file: 'activities.html', nav: 'activities.html', crumb: 'Activities' },
  { file: 'overview.html', nav: 'overview.html', crumb: 'Dashboard' },
  { file: 'accounting.html', nav: 'accounting.html', crumb: 'Accounting' },
  { file: 'tax.html', nav: 'tax.html', crumb: 'Tax &amp; e-Faktur' },
  { file: 'expense.html', nav: 'expense.html', crumb: 'Expense &amp; Cards' },
  { file: 'pay.html', nav: 'pay.html', crumb: 'Payments (Pay)' },
  { file: 'capital.html', nav: 'capital.html', crumb: 'Capital Financing' },
  { file: 'hr.html', nav: 'hr.html', crumb: 'HR &amp; Payroll' },
  { file: 'flex.html', nav: 'flex.html', crumb: 'Flex Benefits' },
  { file: 'university.html', nav: 'university.html', crumb: 'University LMS' },
  { file: 'crm.html', nav: 'crm.html', crumb: 'CRM &amp; Chat' },
  { file: 'commerce.html', nav: 'commerce.html', crumb: 'POS Terminal' },
  { file: 'omnichannel.html', nav: 'omnichannel.html', crumb: 'Omnichannel Omni' },
  { file: 'sign.html', nav: 'sign.html', crumb: 'Digital Sign' },
  { file: 'workplace.html', nav: 'workplace.html', crumb: 'Workplace &amp; Forms' },
  { file: 'erp.html', nav: 'erp.html', crumb: 'ERP Control Tower' },
  { file: 'calendar.html', nav: 'calendar.html', crumb: 'Schedule' },
  { file: 'records.html', nav: 'records.html', crumb: 'Directory' },
  { file: 'settings.html', nav: 'settings.html', crumb: 'Settings' },
  { file: 'components.html', nav: 'components.html', crumb: 'UI Kit &amp; Elements' },
];

const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const sidebarMatch = indexHtml.match(/<aside\s+class="w-sidebar"[\s\S]*?<\/aside>/);
const topbarMatch = indexHtml.match(/<header\s+class="w-topbar"[\s\S]*?<\/header>/);
const footerMatch = indexHtml.match(/<footer\s+class="w-app-footer"[\s\S]*?<\/footer>/);
const cmdkMatch = indexHtml.match(/<dialog\s+id="velo-cmdk"[\s\S]*?<\/dialog>/);
const wsPopMatch = indexHtml.match(/<div\s+id="ws-switcher-popover"[\s\S]*?<\/div>\s*\n\s*<\/div>/);
const themeMatch = indexHtml.match(/<!-- ── (?:Floating|Edge-Docked) Theme Settings[\s\S]*?<\/dialog>/);

if (!sidebarMatch || !topbarMatch || !footerMatch || !cmdkMatch || !themeMatch) {
  console.error('Failed to extract canonical shell blocks from index.html');
  process.exit(1);
}

const canonicalSidebar = sidebarMatch[0];
const canonicalTopbar = topbarMatch[0];
const canonicalFooter = footerMatch[0];
const canonicalCmdk = cmdkMatch[0];
const canonicalTheme = themeMatch[0];

for (const { file, nav, crumb } of SHELL_PAGES) {
  if (file === 'index.html') continue;
  const fp = path.join(ROOT, file);
  let html = fs.readFileSync(fp, 'utf8');

  // Ensure modules.css & velo-i18n.js are loaded
  if (!html.includes('assets/css/modules.css')) {
    html = html.replace(
      '<link rel="stylesheet" href="assets/css/pages.css">',
      '<link rel="stylesheet" href="assets/css/pages.css">\n  <link rel="stylesheet" href="assets/css/modules.css">'
    );
  }
  if (!html.includes('assets/js/velo-i18n.js')) {
    html = html.replace(
      '<script defer src="assets/js/velo.js"></script>',
      '<script defer src="assets/js/velo-i18n.js"></script>\n  <script defer src="assets/js/velo.js"></script>'
    );
  }
  if (!html.includes('assets/js/velo-enterprise.js')) {
    html = html.replace(
      '<script defer src="assets/js/velo.js"></script>',
      '<script defer src="assets/js/velo.js"></script>\n  <script defer src="assets/js/velo-enterprise.js"></script>'
    );
  }

  // Sync sidebar & set aria-current="page" on active link
  let pageSidebar = canonicalSidebar.replace(/\s*aria-current="page"/g, '');
  pageSidebar = pageSidebar.replace(
    new RegExp(`(<a\\s+href="${nav.replace('.', '\\.')}"[^>]*class="w-nav-(?:link|sublink)")`),
    '$1 aria-current="page"'
  );
  html = html.replace(/<aside\s+class="w-sidebar"[\s\S]*?<\/aside>/, pageSidebar);

  // Sync topbar & set page breadcrumb
  const pageTopbar = canonicalTopbar.replace(
    /(<span\s+class="w-breadcrumb-current"[^>]*>)[^<]*(<\/span>)/,
    `$1${crumb}$2`
  );
  html = html.replace(/<header\s+class="w-topbar"[\s\S]*?<\/header>/, pageTopbar);

  // Sync workspace footer
  if (/<footer\s+class="w-app-footer"[\s\S]*?<\/footer>/.test(html)) {
    html = html.replace(/<footer\s+class="w-app-footer"[\s\S]*?<\/footer>/, canonicalFooter);
  } else {
    html = html.replace('</main>', `</main>\n\n      ${canonicalFooter}`);
  }

  // Sync Command Palette
  html = html.replace(/<dialog\s+id="velo-cmdk"[\s\S]*?<\/dialog>/, canonicalCmdk);

  // Sync Theme Customizer drawer
  html = html.replace(/<!-- ── (?:Floating|Edge-Docked) Theme Settings[\s\S]*?<\/dialog>/, canonicalTheme);

  fs.writeFileSync(fp, html, 'utf8');
  console.log(`Synced shell: ${file}`);
}
