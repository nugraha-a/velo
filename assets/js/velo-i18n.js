/* ==========================================================================
   velo i18n — Extensible Bilingual Engine (EN + ID, zero-dependency, file:// safe)
   Add future languages via window.veloI18n.registerLocale(code, { name, dir, strings })
   ========================================================================== */
(() => {
  'use strict';

  const STORAGE_KEY = 'velo-lang';

  const locales = {
    en: {
      name: 'English',
      dir: 'ltr',
      strings: {
        'nav.tasks': 'Tasks',
        'nav.activities': 'Activities',
        'nav.group.main': 'Main',
        'nav.dashboard': 'Dashboard',
        'nav.schedule': 'Schedule',
        'nav.products': 'Products',
        'nav.reports': 'Report',
        'nav.group.finance': 'Finance & Treasury',
        'nav.accounting': 'Accounting',
        'nav.tax': 'Tax & e-Faktur',
        'nav.expense': 'Expense & Cards',
        'nav.pay': 'Payments (Pay)',
        'nav.capital': 'Financing (Capital)',
        'pay.title': 'Payments & Disbursement',
        'pay.desc': 'Inbound payment links, QRIS/VA checkout simulator, and multi-bank batch vendor payouts.',
        'cap.title': 'Working Capital & Financing',
        'cap.desc': 'Revolving credit line, invoice financing simulator, repayment schedule, and KYB status.',
        'acc.title': 'Accounting & Ledger',
        'acc.desc': 'Cashflow, double-entry journals, P&L tree-table, AR aging, and bank reconciliation.',
        'tax.title': 'Tax & e-Faktur',
        'tax.desc': 'VAT invoices, withholding e-Bupot slips, billing IDs, and monthly filing compliance.',
        'exp.title': 'Expense & Corporate Cards',
        'exp.desc': 'Reimbursement claims, multi-level approval chains, virtual cards, and department budgets.',
        'nav.group.people': 'People & Sales',
        'nav.hr': 'HR & Payroll',
        'nav.flex': 'Flex Benefits',
        'nav.university': 'University LMS',
        'nav.crm': 'CRM & Chat',
        'nav.commerce': 'POS Terminal',
        'nav.omni': 'Omnichannel OMS',
        'flex.title': 'Flex Benefits & EWA',
        'flex.desc': 'Earned Wage Access calculator, flexible benefits marketplace, and emergency installments.',
        'univ.title': 'Academy & LMS',
        'univ.desc': 'Corporate learning paths, interactive lessons, graded quizzes, and verified certificates.',
        'omni.title': 'Omnichannel Store & OMS',
        'omni.desc': 'Multi-marketplace sync, master SKU inventory, batch AWB fulfillment, and micro-storefront.',
        'hr.title': 'HR & Payroll',
        'hr.desc': 'Employee roster, shift attendance heatmap, leave approvals, and monthly payroll.',
        'crm.title': 'CRM & Omnichannel',
        'crm.desc': 'Omnichannel customer inbox, sales pipeline funnel, SLA tracking, and deal desk.',
        'pos.title': 'POS & Commerce',
        'pos.desc': 'Touch-friendly POS terminal, live cart with 11% tax, order queue, and outlet stock.',
        'nav.group.ops': 'Operations',
        'nav.sign': 'Digital Sign',
        'nav.workplace': 'Workplace & Forms',
        'nav.erp': 'ERP Control Tower',
        'sign.title': 'Digital Sign & e-Meterai',
        'sign.desc': 'Document signing vault, Peruri e-Meterai stamping, signer chains, and verification audit trail.',
        'wp.title': 'Workplace & Workflow Builder',
        'wp.desc': 'Meeting room & desk reservations, no-code approval workflows, and custom request forms.',
        'erp.title': 'Enterprise ERP Control Tower',
        'erp.desc': 'Multi-entity consolidation, BOM manufacturing, work orders, and intercompany transfers.',
        'nav.group.records': 'Records',
        'nav.team': 'Team',
        'nav.directory': 'Directory',
        'nav.rolesAccess': 'Roles & Access',
        'nav.roleMatrix': 'Role Matrix',
        'nav.rbac': 'RBAC & Permissions',
        'nav.audit': 'Audit Trail',
        'nav.clients': 'Clients',
        'nav.group.kit': 'UI Kit',
        'nav.uikit': 'UI Kit & Elements',
        'nav.uikit.foundations': 'Overview & Tokens',
        'nav.uikit.forms': 'Actions & Forms',
        'nav.uikit.data': 'Data & Charts',
        'nav.uikit.patterns': 'App Patterns',
        'nav.settings': 'Settings',
        'nav.support': 'Support & States',
        'topbar.search': 'Search…',
        'theme.appearance': 'Appearance',
        'theme.title': 'Theme Settings',
        'theme.surface': 'Surface Style',
        'theme.sidebarColor': 'Sidebar Color',
        'theme.sb.canvas': 'Neutral',
        'theme.sb.surface': 'Crisp Sheet',
        'theme.sb.indigo': 'Indigo Tint',
        'theme.sb.ink': 'Midnight Slate',
        'theme.sb.frost': 'Frosted Pearl',
        'theme.sb.crystal': 'Clear Crystal',
        'theme.sb.iris': 'Iris Veil',
        'theme.sb.vibrant': 'Grouped Gray',
        'theme.sb.sheet': 'Pure Sheet',
        'theme.sb.liquid': 'Liquid Glass',
        'theme.sb.graphite': 'Pro Graphite',
        'theme.sb.cream': 'Warm Sand',
        'theme.sb.paper': 'Crisp Paper',
        'theme.sb.yellow': 'Pop Yellow',
        'theme.sb.brutalInk': 'Matte Ink',
        'theme.colorMode': 'Color Mode',
        'theme.auto': 'Auto',
        'theme.light': 'Light',
        'theme.dark': 'Dark',
        'theme.density': 'Density',
        'theme.comfortable': 'Comfortable',
        'theme.compact': 'Compact',
        'theme.language': 'Language / Bahasa',
        'theme.layout': 'Layout & Shell',
        'theme.width': 'Content Width',
        'theme.width.full': 'Full',
        'theme.width.container': 'Container',
        'theme.width.boxed': 'Boxed',
        'theme.navPos': 'Sidebar Side',
        'theme.navPos.left': 'Left',
        'theme.navPos.right': 'Right',
        'theme.footer': 'Footer Bar',
        'theme.footer.show': 'Shown',
        'theme.footer.hide': 'Hidden',
        'theme.reset': 'Reset Default',
        'kit.tab.all': 'All Sections',
        'kit.tab.foundations': 'Foundations',
        'kit.tab.forms': 'Actions & Forms',
        'kit.tab.data': 'Data & Charts',
        'kit.tab.patterns': 'App Patterns',
      },
    },
    id: {
      name: 'Bahasa Indonesia',
      dir: 'ltr',
      strings: {
        'nav.tasks': 'Tugas',
        'nav.activities': 'Aktivitas',
        'nav.group.main': 'Utama',
        'nav.dashboard': 'Dasbor',
        'nav.schedule': 'Jadwal',
        'nav.products': 'Produk',
        'nav.reports': 'Laporan',
        'nav.group.finance': 'Keuangan & Kas',
        'nav.accounting': 'Akuntansi',
        'nav.tax': 'Pajak & e-Faktur',
        'nav.expense': 'Pengeluaran & Kartu',
        'nav.pay': 'Pembayaran (Pay)',
        'nav.capital': 'Pembiayaan (Capital)',
        'pay.title': 'Pembayaran & Pencairan Dana',
        'pay.desc': 'Tautan pembayaran masuk, simulator QRIS/VA, dan transfer vendor massal multi-bank.',
        'cap.title': 'Modal Kerja & Pembiayaan',
        'cap.desc': 'Limit kredit bergulir, simulator pembiayaan faktur, jadwal cicilan, dan status KYB.',
        'acc.title': 'Akuntansi & Buku Besar',
        'acc.desc': 'Arus kas, jurnal ganda, laba rugi berjenjang, piutang, dan rekonsiliasi bank.',
        'tax.title': 'Pajak & e-Faktur',
        'tax.desc': 'Faktur PPN, bukti potong e-Bupot, ID billing, dan kepatuhan pelaporan bulanan.',
        'exp.title': 'Pengeluaran & Kartu Korporat',
        'exp.desc': 'Klaim reimburse, persetujuan bertingkat, kartu virtual, dan anggaran divisi.',
        'nav.group.people': 'SDM & Penjualan',
        'nav.hr': 'HR & Penggajian',
        'nav.flex': 'Manfaat Flex',
        'nav.university': 'Universitas LMS',
        'nav.crm': 'CRM & Chat',
        'nav.commerce': 'Kasir POS',
        'nav.omni': 'Omnichannel Omni',
        'flex.title': 'Manfaat Flex & Akses Gaji',
        'flex.desc': 'Kalkulator Earned Wage Access, marketplace tunjangan fleksibel, dan cicilan darurat.',
        'univ.title': 'Academy & LMS LMS',
        'univ.desc': 'Kurikulum pelatihan tim, pelajaran interaktif, kuis otomatis, dan sertifikat terverifikasi.',
        'omni.title': 'Omnichannel Omnichannel',
        'omni.desc': 'Sinkronisasi marketplace, stok SKU terpusat, cetak resi massal, dan storefront.',
        'hr.title': 'HR & Penggajian',
        'hr.desc': 'Data karyawan, heatmap kehadiran, persetujuan cuti, dan penggajian bulanan.',
        'crm.title': 'CRM & Omnichannel',
        'crm.desc': 'Inbox omnichannel, funnel penjualan, pemantauan SLA, dan pengelolaan deal.',
        'pos.title': 'POS & Kasir',
        'pos.desc': 'Terminal kasir POS, keranjang pajak 11% otomatis, pesanan, dan stok outlet.',
        'nav.group.ops': 'Operasional',
        'nav.sign': 'Tanda Tangan Digital',
        'nav.workplace': 'Workplace & Formulir',
        'nav.erp': 'ERP Konsolidasi',
        'sign.title': 'Tanda Tangan Digital & e-Meterai',
        'sign.desc': 'Brankas dokumen tanda tangan, pembubuhan e-Meterai Peruri, alur penanda tangan, dan jejak audit.',
        'wp.title': 'Workplace & Pembuat Alur Kerja',
        'wp.desc': 'Reservasi ruang & meja kerja, otomatisasi persetujuan tanpa kode, dan pembuat formulir kustom.',
        'erp.title': 'Pusat Kontrol ERP',
        'erp.desc': 'Konsolidasi multi-entitas, manufaktur BOM, perintah kerja, dan transfer antar cabang.',
        'nav.group.records': 'Data & Catatan',
        'nav.team': 'Tim',
        'nav.directory': 'Direktori',
        'nav.rolesAccess': 'Peran & Akses',
        'nav.roleMatrix': 'Matriks Peran',
        'nav.rbac': 'RBAC & Izin',
        'nav.audit': 'Jejak Audit',
        'nav.clients': 'Klien',
        'nav.group.kit': 'UI Kit',
        'nav.uikit': 'UI Kit & Elemen',
        'nav.uikit.foundations': 'Ringkasan & Token',
        'nav.uikit.forms': 'Aksi & Formulir',
        'nav.uikit.data': 'Data & Grafik',
        'nav.uikit.patterns': 'Pola Aplikasi',
        'nav.settings': 'Pengaturan',
        'nav.support': 'Dukungan & Status',
        'topbar.search': 'Cari…',
        'theme.appearance': 'Tampilan',
        'theme.title': 'Pengaturan Tema',
        'theme.surface': 'Gaya Permukaan',
        'theme.sidebarColor': 'Warna Sidebar',
        'theme.sb.canvas': 'Netral',
        'theme.sb.surface': 'Putih Bersih',
        'theme.sb.indigo': 'Nuansa Indigo',
        'theme.sb.ink': 'Gelap Slate',
        'theme.sb.frost': 'Kaca Mutiara',
        'theme.sb.crystal': 'Kristal Bening',
        'theme.sb.iris': 'Kaca Iris',
        'theme.sb.vibrant': 'Abu Terpadu',
        'theme.sb.sheet': 'Lembar Putih',
        'theme.sb.liquid': 'Liquid Glass',
        'theme.sb.graphite': 'Grafit Pro',
        'theme.sb.cream': 'Krem Hangat',
        'theme.sb.paper': 'Kertas Putih',
        'theme.sb.yellow': 'Kuning Pop',
        'theme.sb.brutalInk': 'Tinta Gelap',
        'theme.colorMode': 'Mode Warna',
        'theme.auto': 'Otomatis',
        'theme.light': 'Terang',
        'theme.dark': 'Gelap',
        'theme.density': 'Kepadatan',
        'theme.comfortable': 'Nyaman',
        'theme.compact': 'Ringkas',
        'theme.language': 'Bahasa / Language',
        'theme.layout': 'Tata Letak & Shell',
        'theme.width': 'Lebar Konten',
        'theme.width.full': 'Penuh',
        'theme.width.container': 'Kontainer',
        'theme.width.boxed': 'Bingkai',
        'theme.navPos': 'Posisi Sidebar',
        'theme.navPos.left': 'Kiri',
        'theme.navPos.right': 'Kanan',
        'theme.footer': 'Bar Footer',
        'theme.footer.show': 'Tampil',
        'theme.footer.hide': 'Sembunyi',
        'theme.reset': 'Reset Bawaan',
        'kit.tab.all': 'Semua Bagian',
        'kit.tab.foundations': 'Fondasi',
        'kit.tab.forms': 'Aksi & Formulir',
        'kit.tab.data': 'Data & Grafik',
        'kit.tab.patterns': 'Pola Aplikasi',
      },
    },
  };

  let currentLang = 'en';

  function registerLocale(code, spec) {
    if (!code || !spec) return;
    const key = String(code).toLowerCase();
    const existing = locales[key] || { name: key.toUpperCase(), dir: 'ltr', strings: {} };
    locales[key] = {
      name: spec.name || existing.name,
      dir: spec.dir || existing.dir || 'ltr',
      strings: Object.assign({}, existing.strings, spec.strings || {}),
    };
  }

  function getLang() {
    return currentLang;
  }

  function getLocales() {
    return Object.keys(locales).map((code) => ({
      code,
      name: locales[code].name,
      dir: locales[code].dir,
    }));
  }

  function t(key, fallback) {
    const dict = locales[currentLang]?.strings || locales.en.strings;
    if (Object.hasOwn(dict, key)) return dict[key];
    if (Object.hasOwn(locales.en.strings, key)) return locales.en.strings[key];
    return fallback !== undefined ? fallback : key;
  }

  function applyLang(code, options = {}) {
    const { persist = true } = options;
    const resolved = Object.hasOwn(locales, code) ? code : 'en';
    currentLang = resolved;
    const locale = locales[resolved];
    const root = document.documentElement;
    root.setAttribute('lang', resolved);
    root.setAttribute('dir', locale.dir || 'ltr');

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (!el.dataset.i18nFallback) el.dataset.i18nFallback = el.textContent;
      el.textContent = resolved === 'en' ? el.dataset.i18nFallback : t(key, el.dataset.i18nFallback);
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (!el.dataset.i18nPhFallback) el.dataset.i18nPhFallback = el.getAttribute('placeholder') || '';
      el.setAttribute('placeholder', resolved === 'en' ? el.dataset.i18nPhFallback : t(key, el.dataset.i18nPhFallback));
    });

    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria');
      if (!el.dataset.i18nAriaFallback) el.dataset.i18nAriaFallback = el.getAttribute('aria-label') || '';
      el.setAttribute('aria-label', resolved === 'en' ? el.dataset.i18nAriaFallback : t(key, el.dataset.i18nAriaFallback));
    });

    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.getAttribute('data-i18n-title');
      if (!el.dataset.i18nTitleFallback) el.dataset.i18nTitleFallback = el.getAttribute('title') || '';
      el.setAttribute('title', resolved === 'en' ? el.dataset.i18nTitleFallback : t(key, el.dataset.i18nTitleFallback));
    });

    document.querySelectorAll('[data-lang-pick]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lang-pick') === resolved));
    });

    document.querySelectorAll('[data-lang-code]').forEach((el) => {
      el.textContent = resolved.toUpperCase();
    });

    document.querySelectorAll('[data-lang-toggle]').forEach((btn) => {
      btn.setAttribute('aria-label', resolved === 'id' ? 'Bahasa: Indonesia (klik untuk English)' : 'Language: English (click for Indonesia)');
    });

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, resolved);
      } catch { /* ignore */ }
    }
    return resolved;
  }

  function init() {
    let saved = 'en';
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored && Object.hasOwn(locales, stored)) saved = stored;
    } catch { /* ignore */ }
    applyLang(saved, { persist: false });
  }

  window.veloI18n = {
    STORAGE_KEY,
    registerLocale,
    getLang,
    getLocales,
    t,
    applyLang,
    init,
  };
})();
