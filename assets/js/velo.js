/**
 * velo Admin UI Kit — Progressive Vanilla Script (Zero Dependencies, file:// + http://)
 * Handles theme/density reactivity, sidebar rail & mobile drawer, native <dialog>
 * & [popover] ergonomics, Ctrl/Cmd+K command palette, and interactive page demos.
 */
(() => {
'use strict';

const STORAGE_THEME = 'velo-theme';
const STORAGE_SURFACE = 'velo-surface';
const STORAGE_SIDEBAR_COLORS = 'velo-sidebar-colors';
const STORAGE_DENSITY = 'velo-density';
const STORAGE_SIDEBAR = 'velo-sidebar-collapsed';
const STORAGE_LAYOUT_WIDTH = 'velo-layout-width';
const STORAGE_NAV_POS = 'velo-nav-pos';
const STORAGE_LAYOUT_FOOTER = 'velo-layout-footer';
const STORAGE_PROFILE_NAME = 'velo-profile-name';
const STORAGE_PROFILE_EMAIL = 'velo-profile-email';

function qs(selector, root = document) {
  return root.querySelector(selector);
}

function qsa(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function copyText(text) {
  const value = String(text ?? '').trim();
  if (!value) return false;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch { /* fall back to execCommand for file:// or restricted contexts */ }
  }
  try {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.insetBlockStart = '-9999px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

/* ── Apple Fluid Spring & Gesture Physics (WWDC Designing Fluid Interfaces) ── */
function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function projectVelocity(initialVelocity, decelerationRate = 0.998) {
  return (initialVelocity / 1000) * decelerationRate / (1 - decelerationRate);
}

function rubberband(overshoot, dimension, constant = 0.55) {
  const safeDim = Math.max(1, dimension);
  return (overshoot * safeDim * constant) / (safeDim + constant * Math.abs(overshoot));
}

function animateSpring({
  from = 0,
  to = 0,
  velocity = 0,
  damping = 1.0,
  response = 0.35,
  precision = 0.25,
  onUpdate,
  onComplete,
}) {
  if (prefersReducedMotion()) {
    onUpdate?.(to, 0);
    onComplete?.();
    return {
      cancel() {},
      getState: () => ({ value: to, velocity: 0 }),
    };
  }

  const omega = (2 * Math.PI) / Math.max(0.08, response);
  const stiffness = omega * omega;
  const dampingCoeff = 2 * damping * omega;

  let x = from;
  let v = velocity;
  let last = performance.now();
  let rafId = 0;
  let cancelled = false;

  const step = (now) => {
    if (cancelled) return;
    const dt = Math.min((now - last) / 1000, 0.032);
    last = now;
    if (dt > 0) {
      const accel = -stiffness * (x - to) - dampingCoeff * v;
      v += accel * dt;
      x += v * dt;
    }
    if (Math.abs(x - to) < precision && Math.abs(v) < 2) {
      onUpdate?.(to, 0);
      cancelled = true;
      onComplete?.();
      return;
    }
    onUpdate?.(x, v);
    rafId = requestAnimationFrame(step);
  };

  rafId = requestAnimationFrame(step);
  return {
    cancel() {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
    },
    getState: () => ({ value: x, velocity: v }),
  };
}

function dismissToast(slot) {
  if (!slot || slot.hasAttribute('data-leaving')) return;
  if (slot._toastTimer) {
    window.clearTimeout(slot._toastTimer);
    slot._toastTimer = 0;
  }
  slot.setAttribute('data-leaving', '');
  window.setTimeout(() => {
    slot.remove();
  }, 280);
}

const TOAST_VARIANTS = {
  normal: {
    label: 'velo',
    icon: '<rect x="4" y="4" width="6" height="6" rx="1.5" fill="currentColor" stroke="none"/><rect x="14" y="4" width="6" height="6" rx="1.5" fill="currentColor" stroke="none"/><rect x="4" y="14" width="6" height="6" rx="1.5" fill="currentColor" stroke="none"/><rect x="14" y="14" width="6" height="6" rx="1.5" fill="currentColor" stroke="none"/>',
  },
  info: {
    label: 'Info',
    icon: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><circle cx="12" cy="8" r="0.6" fill="currentColor"/>',
  },
  success: {
    label: 'Success',
    icon: '<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/>',
  },
  warning: {
    label: 'Warning',
    icon: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path d="M12 9v4"/><circle cx="12" cy="17" r="0.6" fill="currentColor"/>',
  },
  danger: {
    label: 'Danger',
    icon: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><circle cx="12" cy="16.5" r="0.6" fill="currentColor"/>',
  },
};

function ensureToastRegion(position = 'bottom-right') {
  let region = qs('#velo-toast-region');
  if (!region) {
    region = document.createElement('div');
    region.id = 'velo-toast-region';
    region.className = 'w-toast-region';
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('aria-atomic', 'true');
    document.body.appendChild(region);
  }
  region.setAttribute('data-position', position);
  return region;
}

function showToast(message, options = {}) {
  const opts = typeof options === 'string' ? { variant: options } : (options || {});
  const rawVariant = String(opts.variant || 'normal').toLowerCase();
  const variant = Object.hasOwn(TOAST_VARIANTS, rawVariant) ? rawVariant : 'normal';
  const meta = TOAST_VARIANTS[variant];
  const titleText = opts.title ? String(opts.title) : (variant === 'normal' ? 'velo' : `velo · ${meta.label}`);

  const rawPosition = String(opts.position || 'bottom-right').toLowerCase();
  const validPositions = ['bottom-right', 'top-right', 'bottom-left', 'top-left'];
  const position = validPositions.includes(rawPosition) ? rawPosition : 'bottom-right';

  const region = ensureToastRegion(position);
  const active = qsa('.w-toast-slot:not([data-leaving])', region);
  while (active.length >= 3) {
    dismissToast(active.shift());
  }
  const slot = document.createElement('div');
  slot.className = 'w-toast-slot';
  const inner = document.createElement('div');
  inner.className = 'w-toast-slot-inner';
  const toast = document.createElement('div');
  toast.className = 'w-toast';
  toast.setAttribute('data-variant', variant);
  toast.setAttribute('role', variant === 'danger' || variant === 'warning' ? 'alert' : 'status');
  toast.innerHTML =
    '<span class="w-toast-app-icon" aria-hidden="true">' +
    `<svg class="w-icon w-icon-xs" viewBox="0 0 24 24">${meta.icon}</svg>` +
    '</span>' +
    '<span class="w-toast-badge" aria-hidden="true">' +
    `<svg class="w-icon w-icon-sm" viewBox="0 0 24 24">${meta.icon}</svg>` +
    '</span>' +
    '<div class="w-toast-body">' +
    `<div class="w-toast-head"><span class="w-toast-app">${escapeHtml(titleText)}</span><span class="w-toast-time">now</span></div>` +
    `<p class="w-toast-msg">${escapeHtml(message)}</p>` +
    '</div>' +
    '<button type="button" class="w-toast-close" aria-label="Dismiss notification">' +
    '<svg class="w-icon w-icon-xs" aria-hidden="true" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>' +
    '</button>';

  const isAlert = variant === 'danger' || variant === 'warning';
  const baseDismissMs = isAlert ? 6500 : 3400;

  const scheduleDismiss = (ms = baseDismissMs) => {
    if (slot.hasAttribute('data-leaving')) return;
    if (slot._toastTimer) window.clearTimeout(slot._toastTimer);
    slot._toastTimer = window.setTimeout(() => dismissToast(slot), ms);
  };

  const pauseDismiss = () => {
    if (slot._toastTimer) {
      window.clearTimeout(slot._toastTimer);
      slot._toastTimer = 0;
    }
  };

  const closeBtn = qs('.w-toast-close', toast);
  if (closeBtn) {
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dismissToast(slot);
    });
  }

  let pointerId = null;
  let startX = 0;
  let baseDragX = 0;
  let dragX = 0;
  let moved = false;
  let samples = [];
  let activeSpring = null;

  const applyToastX = (x) => {
    dragX = x;
    toast.style.transform = `translate3d(${x}px, 0, 0)`;
    toast.style.opacity = String(Math.max(0.22, 1 - Math.max(0, x) / 220));
  };

  const getReleaseVelocity = () => {
    if (samples.length < 2) return 0;
    const newest = samples[samples.length - 1];
    const oldest = samples[0];
    const dt = (newest.t - oldest.t) / 1000;
    return dt > 0.002 ? (newest.x - oldest.x) / dt : 0;
  };

  toast.addEventListener('pointerenter', pauseDismiss);
  toast.addEventListener('pointerleave', () => {
    if (pointerId === null && !activeSpring && !toast.contains(document.activeElement)) {
      scheduleDismiss(isAlert ? 4000 : 2200);
    }
  });
  toast.addEventListener('focusin', pauseDismiss);
  toast.addEventListener('focusout', () => {
    if (pointerId === null && !activeSpring && !toast.contains(document.activeElement)) {
      scheduleDismiss(isAlert ? 4000 : 2400);
    }
  });

  toast.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.target instanceof Element && e.target.closest('.w-toast-close')) return;
    if (activeSpring) {
      baseDragX = activeSpring.getState().value;
      activeSpring.cancel();
      activeSpring = null;
    } else {
      baseDragX = 0;
    }
    pointerId = e.pointerId;
    startX = e.clientX;
    dragX = baseDragX;
    moved = Math.abs(baseDragX) > 4;
    samples = [{ x: dragX, t: e.timeStamp }];
    pauseDismiss();
    toast.setAttribute('data-dragging', 'true');
    toast.style.transition = 'none';
    if (typeof toast.setPointerCapture === 'function') {
      try { toast.setPointerCapture(pointerId); } catch { /* ignore */ }
    }
  });

  toast.addEventListener('pointermove', (e) => {
    if (pointerId !== e.pointerId) return;
    const rawDx = baseDragX + (e.clientX - startX);
    if (Math.abs(rawDx - baseDragX) > 4) moved = true;
    if (!moved) return;
    const clampedX = rawDx >= 0 ? rawDx : rubberband(rawDx, 220, 0.55);
    applyToastX(clampedX);
    samples.push({ x: clampedX, t: e.timeStamp });
    const cutoff = e.timeStamp - 80;
    while (samples.length > 2 && samples[0].t < cutoff) samples.shift();
  });

  const endDrag = (e) => {
    if (pointerId !== e.pointerId) return;
    pointerId = null;
    toast.removeAttribute('data-dragging');
    if (typeof toast.releasePointerCapture === 'function') {
      try {
        if (toast.hasPointerCapture(e.pointerId)) toast.releasePointerCapture(e.pointerId);
      } catch { /* ignore */ }
    }

    const width = toast.getBoundingClientRect().width || 320;
    const vel = getReleaseVelocity();
    const projected = dragX + projectVelocity(vel, 0.99);
    const shouldDismiss = moved && (projected > width * 0.45 || dragX > width * 0.38);

    if (shouldDismiss) {
      activeSpring = animateSpring({
        from: dragX,
        to: width + 48,
        velocity: Math.max(vel, 320),
        damping: 1.0,
        response: 0.26,
        onUpdate: (x) => applyToastX(x),
        onComplete: () => {
          activeSpring = null;
          dismissToast(slot);
        },
      });
      return;
    }

    activeSpring = animateSpring({
      from: dragX,
      to: 0,
      velocity: vel,
      damping: 0.82,
      response: 0.34,
      onUpdate: (x) => applyToastX(x),
      onComplete: () => {
        activeSpring = null;
        toast.style.transition = '';
        toast.style.transform = '';
        toast.style.opacity = '';
        scheduleDismiss(2600);
      },
    });
  };

  toast.addEventListener('pointerup', endDrag);
  toast.addEventListener('pointercancel', endDrag);

  inner.appendChild(toast);
  slot.appendChild(inner);
  region.appendChild(slot);
  scheduleDismiss(baseDismissMs);
}

function syncThemeColorMeta() {
  const root = document.documentElement;
  const theme = root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const surface = root.getAttribute('data-surface') || 'default';
  const themeMeta = qs('meta[name="theme-color"]');
  if (!themeMeta) return;
  if (surface === 'apple') {
    themeMeta.setAttribute('content', theme === 'dark' ? '#1c1c1e' : '#f2f2f7');
  } else if (surface === 'brutal') {
    themeMeta.setAttribute('content', theme === 'dark' ? '#141417' : '#f5f0e1');
  } else {
    themeMeta.setAttribute('content', theme === 'dark' ? '#0f1118' : '#f4f5f9');
  }
}

/* ── Theme & Density ── */
function resolveColorScheme(pref) {
  if (pref === 'dark' || pref === 'light') return pref;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function applyTheme(theme, { persist = true } = {}) {
  const root = document.documentElement;
  const mode = theme === 'dark' || theme === 'light' ? theme : 'system';
  const resolved = resolveColorScheme(mode);
  root.classList.add('w-theme-switching');
  root.setAttribute('data-theme', resolved);
  root.setAttribute('data-theme-mode', mode);
  syncThemeColorMeta();
  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.classList.remove('w-theme-switching'));
  });
  if (persist) {
    try {
      localStorage.setItem(STORAGE_THEME, mode);
    } catch { /* ignore private browsing */ }
  }

  qsa('[data-theme-toggle]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(resolved === 'dark'));
    const label = qs('[data-theme-label]', btn);
    if (label) label.textContent = resolved === 'dark' ? 'Dark' : 'Light';
  });

  qsa('[data-theme-pick]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-theme-pick') === mode));
  });

  qsa('input[name="pref-theme"]').forEach((radio) => {
    radio.checked = radio.value === mode;
  });
}

const SIDEBAR_COLOR_OPTIONS = {
  default: ['canvas', 'surface', 'indigo', 'ink'],
  glass: ['frost', 'crystal', 'iris'],
  apple: ['vibrant', 'sheet', 'liquid', 'graphite'],
  brutal: ['cream', 'paper', 'yellow', 'ink'],
};

const SIDEBAR_COLOR_LABELS = {
  canvas: 'Neutral',
  surface: 'Crisp Sheet',
  indigo: 'Indigo Tint',
  ink: 'Midnight Slate',
  frost: 'Frosted Pearl',
  crystal: 'Clear Crystal',
  iris: 'Iris Veil',
  vibrant: 'Grouped Gray',
  sheet: 'Pure Sheet',
  liquid: 'Liquid Glass',
  graphite: 'Pro Graphite',
  cream: 'Warm Sand',
  paper: 'Crisp Paper',
  yellow: 'Pop Yellow',
};

function getSidebarColorMap() {
  try {
    const raw = localStorage.getItem(STORAGE_SIDEBAR_COLORS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function applySidebarColor(color, { surface, persist = true } = {}) {
  const root = document.documentElement;
  const activeSurface = surface && Object.hasOwn(SIDEBAR_COLOR_OPTIONS, surface)
    ? surface
    : (root.getAttribute('data-surface') || 'default');
  const validList = SIDEBAR_COLOR_OPTIONS[activeSurface] || SIDEBAR_COLOR_OPTIONS.default;
  const resolved = validList.includes(color) ? color : validList[0];

  root.classList.add('w-theme-switching');
  root.setAttribute('data-sidebar-color', resolved);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.classList.remove('w-theme-switching'));
  });

  if (persist) {
    try {
      const map = getSidebarColorMap();
      map[activeSurface] = resolved;
      localStorage.setItem(STORAGE_SIDEBAR_COLORS, JSON.stringify(map));
    } catch { /* ignore */ }
  }

  qsa('.w-sb-color-grid[data-sb-surface]').forEach((grid) => {
    grid.hidden = grid.getAttribute('data-sb-surface') !== activeSurface;
  });

  qsa('[data-sidebar-color-pick]').forEach((btn) => {
    const matchesSurface = (btn.getAttribute('data-sb-for') || activeSurface) === activeSurface;
    const matchesColor = btn.getAttribute('data-sidebar-color-pick') === resolved;
    btn.setAttribute('aria-pressed', String(matchesSurface && matchesColor));
  });

  return resolved;
}

function applySurface(surface) {
  const root = document.documentElement;
  const validSurfaces = new Set(['default', 'glass', 'apple', 'brutal']);
  const resolved = validSurfaces.has(surface) ? surface : 'default';
  root.classList.add('w-theme-switching');
  root.setAttribute('data-surface', resolved);
  syncThemeColorMeta();
  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.classList.remove('w-theme-switching'));
  });
  try {
    localStorage.setItem(STORAGE_SURFACE, resolved);
  } catch { /* ignore */ }

  qsa('[data-surface-pick]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-surface-pick') === resolved));
  });

  const savedColors = getSidebarColorMap();
  applySidebarColor(savedColors[resolved], { surface: resolved, persist: false });
}

function applyDensity(density) {
  const root = document.documentElement;
  const resolved = density === 'compact' ? 'compact' : 'comfortable';
  root.classList.add('w-theme-switching');
  root.setAttribute('data-density', resolved);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.classList.remove('w-theme-switching'));
  });
  try {
    localStorage.setItem(STORAGE_DENSITY, resolved);
  } catch { /* ignore */ }

  qsa('[data-density-pick]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-density-pick') === resolved));
  });

  qsa('input[name="pref-density"]').forEach((radio) => {
    radio.checked = radio.value === resolved;
  });
}

function applyLayoutWidth(width) {
  const root = document.documentElement;
  const valid = new Set(['fullwidth', 'container', 'boxed']);
  const resolved = valid.has(width) ? width : 'fullwidth';
  root.classList.add('w-theme-switching');
  root.setAttribute('data-layout-width', resolved);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.classList.remove('w-theme-switching'));
  });
  try {
    localStorage.setItem(STORAGE_LAYOUT_WIDTH, resolved);
  } catch { /* ignore */ }
  qsa('[data-layout-width-pick]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-layout-width-pick') === resolved));
  });
  return resolved;
}

function applyNavPos(pos) {
  const root = document.documentElement;
  const resolved = pos === 'right' ? 'right' : 'left';
  root.classList.add('w-theme-switching');
  root.setAttribute('data-nav-pos', resolved);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.classList.remove('w-theme-switching'));
  });
  try {
    localStorage.setItem(STORAGE_NAV_POS, resolved);
  } catch { /* ignore */ }
  qsa('[data-nav-pos-pick]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-nav-pos-pick') === resolved));
  });
  return resolved;
}

function applyLayoutFooter(mode) {
  const root = document.documentElement;
  const resolved = mode === 'hidden' ? 'hidden' : 'visible';
  root.setAttribute('data-layout-footer', resolved);
  try {
    localStorage.setItem(STORAGE_LAYOUT_FOOTER, resolved);
  } catch { /* ignore */ }
  qsa('[data-footer-pick]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-footer-pick') === resolved));
  });
  return resolved;
}

function applyProfile(name, email) {
  if (name) qsa('.w-profile-name, [data-profile-name]').forEach((el) => { el.textContent = name; });
  if (email) qsa('.w-profile-email, [data-profile-email]').forEach((el) => { el.textContent = email; });
}

function initPreferences() {
  let savedTheme = 'system';
  let hasStoredTheme = false;
  let savedSurface = 'default';
  let savedDensity = 'comfortable';
  let savedWidth = 'fullwidth';
  let savedNavPos = 'left';
  let savedFooter = 'visible';
  let savedName = '';
  let savedEmail = '';
  try {
    const storedTheme = localStorage.getItem(STORAGE_THEME);
    if (storedTheme === 'light' || storedTheme === 'dark' || storedTheme === 'system') {
      savedTheme = storedTheme;
      hasStoredTheme = true;
    }
    savedSurface = localStorage.getItem(STORAGE_SURFACE) || document.documentElement.getAttribute('data-surface') || 'default';
    savedDensity = localStorage.getItem(STORAGE_DENSITY) || document.documentElement.getAttribute('data-density') || 'comfortable';
    savedWidth = localStorage.getItem(STORAGE_LAYOUT_WIDTH) || document.documentElement.getAttribute('data-layout-width') || 'fullwidth';
    savedNavPos = localStorage.getItem(STORAGE_NAV_POS) || document.documentElement.getAttribute('data-nav-pos') || 'left';
    savedFooter = localStorage.getItem(STORAGE_LAYOUT_FOOTER) || document.documentElement.getAttribute('data-layout-footer') || 'visible';
    savedName = localStorage.getItem(STORAGE_PROFILE_NAME) || '';
    savedEmail = localStorage.getItem(STORAGE_PROFILE_EMAIL) || '';
  } catch { /* ignore */ }

  applyTheme(savedTheme, { persist: hasStoredTheme });
  applySurface(savedSurface);
  applyDensity(savedDensity);
  applyLayoutWidth(savedWidth);
  applyNavPos(savedNavPos);
  applyLayoutFooter(savedFooter);

  document.addEventListener('fullscreenchange', () => {
    const active = Boolean(document.fullscreenElement);
    qsa('[data-fullscreen-toggle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(active));
    });
  });

  if (typeof window.matchMedia === 'function') {
    const schemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    schemeQuery.addEventListener?.('change', () => {
      if (document.documentElement.getAttribute('data-theme-mode') === 'system') {
        applyTheme('system', { persist: false });
      }
    });
  }
  if (savedName || savedEmail) {
    applyProfile(savedName, savedEmail);
    const nameInput = qs('#setting-name');
    const emailInput = qs('#setting-email');
    if (nameInput && savedName) nameInput.value = savedName;
    if (emailInput && savedEmail) emailInput.value = savedEmail;
  }

  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const themeBtn = target.closest('[data-theme-toggle]');
    if (themeBtn) {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      showToast(`Switched to ${next} theme`);
      return;
    }

    const surfacePick = target.closest('[data-surface-pick]');
    if (surfacePick) {
      const next = surfacePick.getAttribute('data-surface-pick') || 'default';
      applySurface(next);
      const labelMap = {
        glass: 'Aura Glass',
        apple: 'Apple HIG',
        brutal: 'Neo-Brutalism',
        default: 'Default',
      };
      showToast(`Surface style: ${labelMap[next] || 'Default'}`);
      return;
    }

    const sidebarColorPick = target.closest('[data-sidebar-color-pick]');
    if (sidebarColorPick) {
      const next = sidebarColorPick.getAttribute('data-sidebar-color-pick') || '';
      const targetSurface = sidebarColorPick.getAttribute('data-sb-for') || document.documentElement.getAttribute('data-surface') || 'default';
      const resolved = applySidebarColor(next, { surface: targetSurface, persist: true });
      const label = (targetSurface === 'brutal' && resolved === 'ink')
        ? 'Matte Ink'
        : (SIDEBAR_COLOR_LABELS[resolved] || resolved);
      showToast(`Sidebar color: ${label}`);
      return;
    }

    const themePick = target.closest('[data-theme-pick]');
    if (themePick) {
      const next = themePick.getAttribute('data-theme-pick') || 'system';
      applyTheme(next);
      showToast(`Switched to ${next === 'system' ? 'Auto (System)' : next} theme`);
      return;
    }

    const densityPick = target.closest('[data-density-pick]');
    if (densityPick) {
      const next = densityPick.getAttribute('data-density-pick') || 'comfortable';
      applyDensity(next);
      showToast(`Density set to ${next}`);
      return;
    }

    const langPick = target.closest('[data-lang-pick]');
    if (langPick) {
      const next = langPick.getAttribute('data-lang-pick') || 'en';
      const resolved = window.veloI18n?.applyLang(next) || next;
      showToast(resolved === 'id' ? 'Bahasa diubah ke Indonesia' : 'Language switched to English');
      return;
    }

    const langToggle = target.closest('[data-lang-toggle]');
    if (langToggle) {
      const current = window.veloI18n?.getLang() || document.documentElement.getAttribute('lang') || 'en';
      const next = current === 'id' ? 'en' : 'id';
      const resolved = window.veloI18n?.applyLang(next) || next;
      showToast(resolved === 'id' ? 'Bahasa diubah ke Indonesia' : 'Language switched to English');
      return;
    }

    const fsToggle = target.closest('[data-fullscreen-toggle]');
    if (fsToggle) {
      try {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.();
        } else {
          document.exitFullscreen?.();
        }
      } catch { /* ignore */ }
      return;
    }

    const widthPick = target.closest('[data-layout-width-pick]');
    if (widthPick) {
      const resolved = applyLayoutWidth(widthPick.getAttribute('data-layout-width-pick'));
      showToast(`Layout width: ${resolved}`);
      return;
    }

    const navPosPick = target.closest('[data-nav-pos-pick]');
    if (navPosPick) {
      const resolved = applyNavPos(navPosPick.getAttribute('data-nav-pos-pick'));
      showToast(`Sidebar position: ${resolved}`);
      return;
    }

    const footerPick = target.closest('[data-footer-pick]');
    if (footerPick) {
      const resolved = applyLayoutFooter(footerPick.getAttribute('data-footer-pick'));
      showToast(`Footer bar: ${resolved}`);
      return;
    }

    const themeReset = target.closest('[data-theme-reset]');
    if (themeReset) {
      try {
        localStorage.removeItem(STORAGE_SIDEBAR_COLORS);
      } catch { /* ignore */ }
      applySurface('default');
      applyTheme('system');
      applyDensity('comfortable');
      applyLayoutWidth('fullwidth');
      applyNavPos('left');
      applyLayoutFooter('visible');
      window.veloI18n?.applyLang('en');
      showToast('Restored default theme');
      return;
    }

    const notifClear = target.closest('[data-notif-clear]');
    if (notifClear) {
      const pop = notifClear.closest('#notif-popover');
      qsa('.w-notif-dot').forEach((dot) => { dot.hidden = true; });
      qsa('[popovertarget="notif-popover"]').forEach((btn) => btn.setAttribute('aria-label', 'Notifications'));
      if (pop) {
        const title = qs('[data-notif-title]', pop);
        const list = qs('.w-activity-list', pop);
        const empty = qs('[data-notif-empty]', pop);
        if (title) title.textContent = 'Notifications (0)';
        if (list) list.hidden = true;
        if (empty) empty.hidden = false;
      }
      showToast('All notifications marked as read');
    }
  });

  qsa('input[name="pref-theme"]').forEach((radio) => {
    radio.checked = radio.value === savedTheme;
    radio.addEventListener('change', () => applyTheme(radio.value));
  });

  qsa('input[name="pref-density"]').forEach((radio) => {
    radio.checked = radio.value === savedDensity;
    radio.addEventListener('change', () => applyDensity(radio.value));
  });
}

/* ── Sidebar Rail & Mobile Drawer ── */
function initSidebar() {
  const app = qs('.w-app');
  if (!app) return;

  try {
    if (localStorage.getItem(STORAGE_SIDEBAR) === 'true') {
      app.setAttribute('data-sidebar-collapsed', 'true');
      const rail = qs('[data-sidebar-collapse]');
      if (rail) rail.setAttribute('aria-expanded', 'false');
    }
  } catch { /* ignore */ }

  const closeMobile = () => {
    const mobileBtn = qs('[data-mobile-menu]');
    app.removeAttribute('data-mobile-nav');
    if (mobileBtn) {
      mobileBtn.setAttribute('aria-expanded', 'false');
      mobileBtn.focus();
    }
  };

  let activeFlyoutTrigger = null;
  let railFlyoutEl = null;

  const closeRailFlyout = (restoreFocus = false) => {
    if (railFlyoutEl) railFlyoutEl.hidden = true;
    if (activeFlyoutTrigger) {
      activeFlyoutTrigger.removeAttribute('data-flyout-open');
      if (activeFlyoutTrigger.hasAttribute('data-flyout-preview')) {
        activeFlyoutTrigger.setAttribute('aria-expanded', 'false');
      }
      if (restoreFocus) activeFlyoutTrigger.focus({ preventScroll: true });
      activeFlyoutTrigger = null;
    }
  };

  const ensureRailFlyout = () => {
    if (railFlyoutEl) return railFlyoutEl;
    const el = document.createElement('div');
    el.className = 'w-rail-flyout';
    el.setAttribute('role', 'menu');
    el.hidden = true;
    el.innerHTML = `
      <div class="w-rail-flyout-head">
        <span data-flyout-title>Menu</span>
        <button type="button" class="w-icon-btn" data-flyout-close aria-label="Close submenu">
          <svg class="w-icon w-icon-xs" aria-hidden="true" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <ul class="w-nav-list" data-flyout-list></ul>
    `;
    el.addEventListener('click', (ev) => {
      const t = ev.target instanceof Element ? ev.target : null;
      if (!t) return;
      if (t.closest('[data-flyout-close]')) {
        closeRailFlyout(true);
        return;
      }
      const nestedToggle = t.closest('[data-flyout-subtoggle]');
      if (nestedToggle) {
        const sub = nestedToggle.nextElementSibling;
        if (sub) {
          const isOpen = nestedToggle.getAttribute('aria-expanded') === 'true';
          nestedToggle.setAttribute('aria-expanded', String(!isOpen));
          sub.hidden = isOpen;
        }
        return;
      }
      if (t.closest('a[href]')) {
        closeRailFlyout(false);
      }
    });
    document.body.appendChild(el);
    railFlyoutEl = el;
    return el;
  };

  const buildFlyoutItems = (sourceList, container) => {
    container.innerHTML = '';
    Array.from(sourceList.children).forEach((li) => {
      const cloneLi = document.createElement('li');
      const subToggle = qs(':scope > .w-nav-subtoggle', li);
      const subList = qs(':scope > .w-nav-sublist', li);
      const link = qs(':scope > a.w-nav-sublink', li);
      if (subToggle && subList) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'w-nav-sublink w-nav-subtoggle';
        btn.setAttribute('data-flyout-subtoggle', '');
        const hasCurrent = Boolean(qs('[aria-current="page"]', subList));
        btn.setAttribute('aria-expanded', String(hasCurrent));
        const label = qs('span', subToggle)?.textContent?.trim() || subToggle.textContent.trim();
        btn.innerHTML = `<span>${escapeHtml(label)}</span><svg class="w-icon w-icon-xs w-nav-chevron" aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>`;
        const childUl = document.createElement('ul');
        childUl.className = 'w-nav-sublist';
        childUl.hidden = !hasCurrent;
        buildFlyoutItems(subList, childUl);
        cloneLi.append(btn, childUl);
      } else if (link) {
        const a = link.cloneNode(true);
        cloneLi.appendChild(a);
      }
      if (cloneLi.children.length) container.appendChild(cloneLi);
    });
  };

  const openRailFlyout = (trigger, sourceList, titleText) => {
    if (activeFlyoutTrigger === trigger && railFlyoutEl && !railFlyoutEl.hidden) {
      closeRailFlyout(false);
      return;
    }
    closeRailFlyout(false);
    const el = ensureRailFlyout();
    const titleNode = qs('[data-flyout-title]', el);
    const listNode = qs('[data-flyout-list]', el);
    if (titleNode) titleNode.textContent = titleText;
    el.setAttribute('aria-label', titleText);
    buildFlyoutItems(sourceList, listNode);
    const rect = trigger.getBoundingClientRect();
    const isRight = document.documentElement.getAttribute('data-nav-pos') === 'right';
    const top = Math.max(12, Math.min(rect.top, window.innerHeight - 280));
    el.style.top = `${top}px`;
    if (isRight) {
      el.style.left = '';
      el.style.right = `${Math.max(12, window.innerWidth - rect.left + 10)}px`;
    } else {
      el.style.right = '';
      el.style.left = `${Math.min(window.innerWidth - 260, rect.right + 10)}px`;
    }
    el.hidden = false;
    trigger.setAttribute('data-flyout-open', 'true');
    if (trigger.hasAttribute('data-flyout-preview')) {
      trigger.setAttribute('aria-expanded', 'true');
    }
    activeFlyoutTrigger = trigger;
  };

  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    if (railFlyoutEl && !railFlyoutEl.hidden) {
      if (!railFlyoutEl.contains(target) && (!activeFlyoutTrigger || !activeFlyoutTrigger.contains(target))) {
        closeRailFlyout(false);
      }
    }

    const railToggle = target.closest('[data-sidebar-collapse]');
    if (railToggle) {
      const collapsed = app.getAttribute('data-sidebar-collapsed') === 'true';
      const next = !collapsed;
      closeRailFlyout(false);
      app.setAttribute('data-sidebar-collapsed', String(next));
      railToggle.setAttribute('aria-expanded', String(!next));
      try {
        localStorage.setItem(STORAGE_SIDEBAR, String(next));
      } catch { /* ignore */ }
      return;
    }

    const flyoutPreview = target.closest('[data-flyout-preview]');
    if (flyoutPreview) {
      const srcId = flyoutPreview.getAttribute('aria-controls') || 'nav-team-sub';
      const srcList = document.getElementById(srcId);
      if (srcList) {
        const title = flyoutPreview.getAttribute('data-flyout-preview') || 'Submenu';
        openRailFlyout(flyoutPreview, srcList, title);
      }
      return;
    }

    const mobileBtn = target.closest('[data-mobile-menu]');
    if (mobileBtn) {
      const open = app.getAttribute('data-mobile-nav') === 'open';
      if (open) {
        closeMobile();
      } else {
        app.setAttribute('data-mobile-nav', 'open');
        mobileBtn.setAttribute('aria-expanded', 'true');
        const sidebar = qs('.w-sidebar');
        scrollActiveNavIntoView(sidebar, false);
        window.requestAnimationFrame(() => scrollActiveNavIntoView(sidebar, false));
        const focusTarget = qs('.w-sidebar a[aria-current="page"]') || qs('.w-sidebar a, .w-sidebar button');
        if (focusTarget) focusTarget.focus({ preventScroll: true });
      }
      return;
    }

    if (target.closest('[data-sidebar-backdrop]')) {
      closeMobile();
      return;
    }

    const subBtn = target.closest('[data-subtoggle]');
    if (subBtn) {
      const targetId = subBtn.getAttribute('aria-controls');
      const panel = targetId ? document.getElementById(targetId) : null;
      if (!panel) return;
      const isCollapsedDesktop =
        app.getAttribute('data-sidebar-collapsed') === 'true' &&
        window.matchMedia('(min-width: 64rem)').matches &&
        subBtn.closest('.w-sidebar') &&
        !subBtn.closest('.w-nav-sublist');
      if (isCollapsedDesktop) {
        const title = qs('.w-nav-label', subBtn)?.textContent?.trim() || 'Navigation';
        openRailFlyout(subBtn, panel, title);
        return;
      }
      const expanded = subBtn.getAttribute('aria-expanded') === 'true';
      subBtn.setAttribute('aria-expanded', String(!expanded));
      panel.hidden = expanded;
    }
  });

  const scrollActiveNavIntoView = (sidebar, smooth = false) => {
    if (!sidebar) return;
    const navScroll = qs('.w-nav-scroll', sidebar);
    const activeLink = qs('a[aria-current="page"]', sidebar);
    if (!navScroll || !activeLink) return;
    const maxScroll = navScroll.scrollHeight - navScroll.clientHeight;
    if (maxScroll <= 0) return;
    const navRect = navScroll.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();
    if (navRect.height === 0 || linkRect.height === 0) return;
    const linkTopInScroll = (linkRect.top - navRect.top) + navScroll.scrollTop;
    const linkBottomInScroll = linkTopInScroll + linkRect.height;
    const pad = 24;
    const visibleTop = navScroll.scrollTop === 0 ? 0 : navScroll.scrollTop + pad;
    const visibleBottom = navScroll.scrollTop + navScroll.clientHeight - pad;
    if (linkTopInScroll >= visibleTop && linkBottomInScroll <= visibleBottom) return;
    const desiredTop = linkTopInScroll - (navScroll.clientHeight / 2) + (linkRect.height / 2);
    const clampedTop = Math.max(0, Math.min(maxScroll, Math.round(desiredTop)));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (smooth && !reducedMotion && typeof navScroll.scrollTo === 'function') {
      navScroll.scrollTo({ top: clampedTop, behavior: 'smooth' });
    } else {
      navScroll.scrollTop = clampedTop;
    }
  };

  const syncSidebarHierarchy = (smooth = false) => {
    const sidebar = qs('.w-sidebar');
    if (!sidebar) return;
    const page = window.location.pathname.split('/').pop() || 'index.html';
    const hash = window.location.hash;
    const exactMatch = hash
      ? qsa('a[href]', sidebar).find((a) => a.getAttribute('href') === `${page}${hash}`)
      : null;
    const targetLink = exactMatch || (smooth && !hash ? qsa('a[href]', sidebar).find((a) => a.getAttribute('href') === page) : null);
    if (targetLink) {
      qsa('a[aria-current="page"]', sidebar).forEach((a) => a.removeAttribute('aria-current'));
      targetLink.setAttribute('aria-current', 'page');
    }
    qsa('[data-subtoggle][data-active]', sidebar).forEach((btn) => btn.removeAttribute('data-active'));
    const activeLink = qs('a[aria-current="page"]', sidebar);
    if (!activeLink) return;
    let list = activeLink.closest('.w-nav-sublist');
    while (list) {
      list.hidden = false;
      if (list.id) {
        const toggle = qs(`[data-subtoggle][aria-controls="${list.id}"]`, sidebar);
        if (toggle) {
          toggle.setAttribute('aria-expanded', 'true');
          toggle.setAttribute('data-active', 'true');
        }
      }
      list = list.parentElement ? list.parentElement.closest('.w-nav-sublist') : null;
    }
    scrollActiveNavIntoView(sidebar, smooth);
    if (!smooth) {
      window.requestAnimationFrame(() => scrollActiveNavIntoView(sidebar, false));
    }
  };
  syncSidebarHierarchy(false);
  window.addEventListener('hashchange', () => syncSidebarHierarchy(true));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && railFlyoutEl && !railFlyoutEl.hidden) {
      closeRailFlyout(true);
    }
    if (e.key === 'Escape' && app.getAttribute('data-mobile-nav') === 'open') {
      closeMobile();
    }
  });
}

/* ── Native <dialog> + closedby="any" Fallback + [popover] Helpers ── */
let cachedTopLayerExit;
function supportsTopLayerExit() {
  if (cachedTopLayerExit !== undefined) return cachedTopLayerExit;
  cachedTopLayerExit =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('overlay', 'auto') &&
    CSS.supports('transition-behavior', 'allow-discrete');
  return cachedTopLayerExit;
}

function closeDialogSafely(dlg) {
  if (!dlg || !dlg.open) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (dlg.id === 'velo-cmdk' || supportsTopLayerExit() || reducedMotion) {
    dlg.close();
    return;
  }
  dlg.setAttribute('data-closing', '');
  const animations = typeof dlg.getAnimations === 'function'
    ? dlg.getAnimations({ subtree: true }).map((a) => a.finished)
    : [];
  Promise.race([
    Promise.allSettled(animations),
    new Promise((resolve) => window.setTimeout(resolve, 400)),
  ]).then(() => {
    dlg.removeAttribute('data-closing');
    if (dlg.open) dlg.close();
  });
}

let lastDialogOpener = null;

function openDialog(idOrEl, trigger = null) {
  const dlg = typeof idOrEl === 'string' ? document.getElementById(idOrEl) : idOrEl;
  if (!dlg || typeof dlg.showModal !== 'function' || dlg.open) return null;
  const defaultCol = trigger?.getAttribute?.('data-default-column');
  if (defaultCol) {
    const colSelect = qs('#new-task-column', dlg);
    if (colSelect) colSelect.value = defaultCol;
  }
  lastDialogOpener = trigger;
  dlg.showModal();
  const autoTarget = qs('[data-autofocus], [autofocus]', dlg);
  if (autoTarget) {
    autoTarget.focus({ preventScroll: true });
  } else {
    if (!dlg.hasAttribute('tabindex')) dlg.setAttribute('tabindex', '-1');
    dlg.focus({ preventScroll: true });
  }
  return dlg;
}

function initDialogsAndPopovers() {
  // Light-dismiss polyfill when browser lacks native dialog.closedBy
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    qsa('dialog[closedby="any"]').forEach((dialog) => {
      let downOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        downOutside = isOutside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (downOutside && isOutside(e, dialog)) closeDialogSafely(dialog);
      });
    });
  }

  // Delegated opener & close triggers for data-dialog-open / data-dialog-close
  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const trigger = target.closest('[data-dialog-open]');
    if (trigger) {
      openDialog(trigger.getAttribute('data-dialog-open'), trigger);
      return;
    }

    const closeBtn = target.closest('[data-dialog-close]');
    if (closeBtn) {
      const dlg = closeBtn.closest('dialog');
      if (dlg && dlg.open) closeDialogSafely(dlg);
    }
  });

  qsa('dialog.w-dialog, dialog.w-drawer').forEach((dlg) => {
    if (dlg.id === 'velo-cmdk') return;
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeDialogSafely(dlg);
    });
  });

  qsa('dialog').forEach((dlg) => {
    dlg.addEventListener('close', () => {
      dlg.returnValue = '';
      if (dlg.id !== 'velo-cmdk' && lastDialogOpener && document.activeElement === document.body) {
        lastDialogOpener.focus();
        lastDialogOpener = null;
      }
    });
  });

  // Fallback JS positioning for anchored popovers if CSS position-area is unsupported
  if (!CSS.supports('position-area: block-end')) {
    qsa('[popovertarget]').forEach((trigger) => {
      const id = trigger.getAttribute('popovertarget');
      const pop = id ? document.getElementById(id) : null;
      if (!pop) return;
      pop.addEventListener('beforetoggle', (e) => {
        if (e.newState !== 'open') return;
        const rect = trigger.getBoundingClientRect();
        pop.style.position = 'fixed';
        pop.style.margin = '0';
        if (pop.id === 'user-menu-popover') {
          pop.style.top = `${Math.max(12, rect.top - 260)}px`;
        } else {
          pop.style.top = `${Math.min(window.innerHeight - 240, rect.bottom + 6)}px`;
        }
        pop.style.left = `${Math.max(12, Math.min(window.innerWidth - 260, rect.left))}px`;
      });
    });
  }
}

/* ── Command Palette (Ctrl/Cmd + K) ── */
function initCommandPalette() {
  const dlg = qs('#velo-cmdk');
  if (!dlg) return;

  const input = qs('#velo-cmdk-input', dlg);
  const items = qsa('.w-cmdk-item', dlg);
  const empty = qs('#velo-cmdk-empty', dlg);
  let activeIndex = 0;

  const getVisibleItems = () => items.filter((item) => !item.hidden);

  const syncSelection = () => {
    const visible = getVisibleItems();
    if (visible.length === 0) {
      activeIndex = -1;
      items.forEach((item) => item.removeAttribute('aria-selected'));
      return;
    }
    if (activeIndex < 0 || activeIndex >= visible.length) {
      activeIndex = 0;
    }
    items.forEach((item) => item.removeAttribute('aria-selected'));
    const active = visible[activeIndex];
    if (active) {
      active.setAttribute('aria-selected', 'true');
      active.scrollIntoView({ block: 'nearest' });
    }
  };

  const openPalette = () => {
    if (!dlg.open) dlg.showModal();
    if (input) {
      input.value = '';
      filterItems('');
      input.focus();
    } else {
      activeIndex = 0;
      syncSelection();
    }
  };

  const filterItems = (q) => {
    const query = q.trim().toLowerCase();
    let visible = 0;
    items.forEach((item) => {
      const text = item.textContent.toLowerCase();
      const show = !query || text.includes(query);
      item.hidden = !show;
      if (show) visible += 1;
    });
    if (empty) empty.hidden = visible > 0;
    activeIndex = 0;
    syncSelection();
  };

  qsa('[data-open-cmdk]').forEach((btn) => {
    btn.addEventListener('click', openPalette);
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      try {
        if (localStorage.getItem('velo-pref-cmdk') === 'false') return;
      } catch { /* ignore */ }
      e.preventDefault();
      if (dlg.open) dlg.close();
      else openPalette();
    }
  });

  dlg.addEventListener('keydown', (e) => {
    const visible = getVisibleItems();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (visible.length) {
        activeIndex = (activeIndex + 1) % visible.length;
        syncSelection();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (visible.length) {
        activeIndex = (activeIndex - 1 + visible.length) % visible.length;
        syncSelection();
      }
    } else if (e.key === 'Home') {
      e.preventDefault();
      if (visible.length) {
        activeIndex = 0;
        syncSelection();
      }
    } else if (e.key === 'End') {
      e.preventDefault();
      if (visible.length) {
        activeIndex = visible.length - 1;
        syncSelection();
      }
    } else if (e.key === 'Enter') {
      const selected = visible[activeIndex] || qs('.w-cmdk-item[aria-selected="true"]:not([hidden])', dlg);
      if (selected) {
        e.preventDefault();
        selected.click();
      }
    }
  });

  if (input) {
    input.addEventListener('input', () => filterItems(input.value));
  }

  items.forEach((item) => {
    item.addEventListener('click', () => {
      const href = item.getAttribute('data-href');
      const action = item.getAttribute('data-cmd-action');
      dlg.close();
      if (href) {
        window.location.href = href;
      } else if (action === 'toggle-theme') {
        const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        showToast(`Switched to ${next} theme`);
      } else if (action === 'toggle-density') {
        const next = document.documentElement.getAttribute('data-density') === 'compact' ? 'comfortable' : 'compact';
        applyDensity(next);
        showToast(`Density set to ${next}`);
      } else if (action === 'create-task') {
        const createDlg = qs('#dialog-create-task');
        if (createDlg && !createDlg.open) createDlg.showModal();
        else if (!createDlg) window.location.href = 'index.html#create';
      }
    });
  });
}

/* ── Shared Interactive Progress Bar (index.html & components.html) ── */
function initInteractiveProgress(root = document) {
  const applyPct = (capsule, pct) => {
    const clamped = Math.max(10, Math.min(100, pct));
    capsule.setAttribute('aria-valuenow', String(clamped));
    const fill = qs('.w-progress-capsule-fill', capsule);
    if (fill) fill.style.inlineSize = `${clamped}%`;
    const pctEl = qs('.w-progress-pct', capsule.closest('.w-progress-block, .w-progress-inline'));
    if (pctEl) pctEl.textContent = `${clamped}%`;
  };

  root.addEventListener('click', (e) => {
    const capsule = e.target instanceof Element ? e.target.closest('.w-progress-capsule[data-interactive]') : null;
    if (!capsule) return;
    e.stopPropagation();
    const rect = capsule.getBoundingClientRect();
    const ratio = rect.width > 0 ? Math.max(0.1, Math.min(1, (e.clientX - rect.left) / rect.width)) : 0.1;
    const pct = Math.max(10, Math.min(100, Math.round(ratio * 10) * 10));
    applyPct(capsule, pct);
  });

  root.addEventListener('keydown', (e) => {
    const capsule = e.target instanceof Element ? e.target.closest('.w-progress-capsule[data-interactive]') : null;
    if (!capsule) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const current = Number(capsule.getAttribute('aria-valuenow') || '10');
    const delta = e.key === 'ArrowRight' ? 10 : -10;
    applyPct(capsule, current + delta);
  });
}

/* ── Tasks Kanban Board Interactions (index.html) ── */
function initBoard() {
  const board = qs('[data-board]');
  if (!board) return;

  if (window.location.hash === '#create') {
    const createDlg = qs('#dialog-create-task');
    if (createDlg && typeof createDlg.showModal === 'function' && !createDlg.open) {
      createDlg.showModal();
    }
    if (window.history && typeof window.history.replaceState === 'function') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }

  const updateBadgeCount = () => {
    const total = qsa('.w-task-card:not([hidden])', board).length;
    qsa('[data-tasks-count]').forEach((el) => {
      el.textContent = String(total);
    });
    qsa('.w-column', board).forEach((col) => {
      const count = qsa('.w-task-card:not([hidden])', col).length;
      const counter = qs('.w-column-count', col);
      if (counter) counter.textContent = String(count);
    });
  };

  // Column collapse toggle
  qsa('.w-column-toggle', board).forEach((btn) => {
    btn.addEventListener('click', () => {
      const col = btn.closest('.w-column');
      if (!col) return;
      const collapsed = col.getAttribute('data-collapsed') === 'true';
      col.setAttribute('data-collapsed', String(!collapsed));
      btn.setAttribute('aria-expanded', String(collapsed));
    });
  });

  // Checklist interaction inside cards (updates pill percent bar if present)
  board.addEventListener('change', (e) => {
    const cb = e.target;
    if (!(cb instanceof HTMLInputElement) || !cb.classList.contains('w-check-input')) return;
    const card = cb.closest('.w-task-card');
    if (!card) return;
    const boxes = qsa('.w-check-input', card);
    const done = boxes.filter((b) => b.checked).length;
    const pct = boxes.length ? Math.round((done / boxes.length) * 100) : 0;
    const pctEl = qs('.w-progress-pct', card);
    if (pctEl) pctEl.textContent = `${pct}%`;
    const capsule = qs('.w-progress-capsule', card);
    const fill = qs('.w-progress-capsule-fill', card);
    if (capsule) capsule.setAttribute('aria-valuenow', String(pct));
    if (fill) fill.style.inlineSize = `${pct}%`;
  });

  // Filter popover by tint / tag
  let activeFilterTint = 'all';
  qsa('[data-filter-tint]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilterTint = btn.getAttribute('data-filter-tint') || 'all';
      qsa('[data-filter-tint]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      qsa('.w-task-card', board).forEach((card) => {
        const match = activeFilterTint === 'all' || card.getAttribute('data-tint') === activeFilterTint;
        card.hidden = !match;
      });
      updateBadgeCount();
      showToast(activeFilterTint === 'all' ? 'Showing all task cards' : `Filtered by ${activeFilterTint} category`);
    });
  });

  // Card ⋮ options popover menu
  const cardMenu = qs('#card-options-popover');
  let activeCard = null;
  let activeMenuBtn = null;

  if (cardMenu) {
    const positionCardMenu = (btn) => {
      const rect = btn.getBoundingClientRect();
      const menuWidth = cardMenu.offsetWidth || 232;
      cardMenu.style.position = 'fixed';
      cardMenu.style.inset = 'auto';
      cardMenu.style.margin = '0';
      cardMenu.style.top = `${Math.max(12, Math.min(window.innerHeight - 240, rect.bottom + 6))}px`;
      cardMenu.style.left = `${Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth))}px`;
    };

    board.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-card-menu-btn]') : null;
      if (!btn) return;
      e.stopPropagation();
      const card = btn.closest('.w-task-card');
      if (!card) return;

      if (activeMenuBtn === btn && cardMenu.matches(':popover-open')) {
        cardMenu.hidePopover();
        return;
      }

      if (activeMenuBtn && activeMenuBtn !== btn) {
        activeMenuBtn.setAttribute('aria-expanded', 'false');
      }

      activeCard = card;
      activeMenuBtn = btn;
      btn.setAttribute('aria-expanded', 'true');

      const currentCol = card.closest('.w-column')?.getAttribute('data-column');
      qsa('[data-card-action="move"]', cardMenu).forEach((item) => {
        const isCurrent = item.getAttribute('data-target-col') === currentCol;
        item.disabled = isCurrent;
        if (isCurrent) item.setAttribute('aria-disabled', 'true');
        else item.removeAttribute('aria-disabled');
      });

      if (typeof cardMenu.showPopover === 'function') {
        try {
          cardMenu.showPopover({ source: btn });
        } catch {
          cardMenu.showPopover();
        }
        positionCardMenu(btn);
      }
    });

    cardMenu.addEventListener('toggle', (e) => {
      if (e.newState === 'closed' && activeMenuBtn) {
        activeMenuBtn.setAttribute('aria-expanded', 'false');
        activeMenuBtn = null;
      }
    });

    cardMenu.addEventListener('click', (e) => {
      const item = e.target instanceof Element ? e.target.closest('[data-card-action]') : null;
      if (!item || item.disabled || !activeCard) return;
      const action = item.getAttribute('data-card-action');
      if (action === 'move') {
        const targetCol = item.getAttribute('data-target-col');
        const targetList = targetCol ? qs(`[data-column="${targetCol}"] .w-column-list`, board) : null;
        if (targetList) {
          targetList.prepend(activeCard);
          updateBadgeCount();
          const colTitle = qs(`[data-column="${targetCol}"] .w-column-title`, board)?.textContent || targetCol;
          showToast(`Moved task to ${colTitle}`);
        }
      } else if (action === 'duplicate') {
        const clone = activeCard.cloneNode(true);
        const cloneBtn = qs('[data-card-menu-btn]', clone);
        if (cloneBtn) cloneBtn.setAttribute('aria-expanded', 'false');
        activeCard.after(clone);
        updateBadgeCount();
        showToast('Duplicated task card');
      } else if (action === 'delete') {
        activeCard.remove();
        activeCard = null;
        updateBadgeCount();
        showToast('Deleted task card');
      }
      if (cardMenu.matches(':popover-open')) cardMenu.hidePopover();
    });

    if (!('focusGroup' in HTMLElement.prototype)) {
      cardMenu.addEventListener('keydown', (e) => {
        const enabled = qsa('.w-menu-item', cardMenu).filter((el) => !el.disabled);
        if (!enabled.length) return;
        const idx = enabled.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          enabled[(idx + 1) % enabled.length].focus();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          enabled[(idx - 1 + enabled.length) % enabled.length].focus();
        } else if (e.key === 'Home') {
          e.preventDefault();
          enabled[0].focus();
        } else if (e.key === 'End') {
          e.preventDefault();
          enabled[enabled.length - 1].focus();
        }
      });
    }
  }

  // Card detail drawer on click (skip checklist/button/pill clicks)
  const detailDrawer = qs('#dialog-task-detail');
  let activeDetailCard = null;
  board.addEventListener('click', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest('button, input, label, a, .w-progress-capsule[data-interactive]')) return;
    const card = target.closest('.w-task-card');
    if (!card || !detailDrawer) return;
    activeDetailCard = card;

    const title = qs('.w-task-title', card)?.textContent || 'Task details';
    const note = qs('.w-task-note', card)?.textContent || 'No extra note attached yet.';
    const tags = qsa('.w-tag', card).map((t) => t.textContent);
    const colTitle = qs('.w-column-title', card.closest('.w-column'))?.textContent || 'Board';
    const tint = card.getAttribute('data-tint') || 'blue';

    qs('#detail-task-title', detailDrawer).textContent = title;
    qs('#detail-task-col', detailDrawer).textContent = colTitle;
    qs('#detail-task-note', detailDrawer).textContent = note;
    const statusPill = qs('#detail-task-tint', detailDrawer);
    if (statusPill) {
      statusPill.setAttribute('data-tint', tint);
      qs('span:last-child', statusPill).textContent = `${tint.charAt(0).toUpperCase()}${tint.slice(1)} track`;
    }
    const tagsEl = qs('#detail-task-tags', detailDrawer);
    if (tagsEl) {
      tagsEl.innerHTML = tags.map((tag) => `<span class="w-tag">${escapeHtml(tag)}</span>`).join('');
    }
    detailDrawer.showModal();
  });

  const detailCompleteBtn = detailDrawer ? qs('[data-detail-complete]', detailDrawer) : null;
  if (detailCompleteBtn) {
    detailCompleteBtn.addEventListener('click', () => {
      if (!activeDetailCard) return;
      qsa('.w-check-input', activeDetailCard).forEach((cb) => { cb.checked = true; });
      const pctEl = qs('.w-progress-pct', activeDetailCard);
      const capsule = qs('.w-progress-capsule', activeDetailCard);
      const fill = qs('.w-progress-capsule-fill', activeDetailCard);
      if (pctEl) pctEl.textContent = '100%';
      if (capsule) capsule.setAttribute('aria-valuenow', '100');
      if (fill) fill.style.inlineSize = '100%';
      const doneList = qs('[data-column="done"] .w-column-list', board);
      if (doneList) doneList.prepend(activeDetailCard);
      updateBadgeCount();
      closeDialogSafely(detailDrawer);
      showToast('Marked task 100% Done');
    });
  }

  // Create Task modal form
  const createForm = qs('#form-create-task');
  if (createForm) {
    createForm.noValidate = true;
    const titleInputEl = qs('#new-task-title', createForm);
    const titleErrEl = qs('#new-task-title-error', createForm);
    titleInputEl?.addEventListener('input', () => {
      if (titleInputEl.value.trim()) {
        titleInputEl.removeAttribute('aria-invalid');
        if (titleErrEl) titleErrEl.hidden = true;
      }
    });

    createForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const titleInput = qs('#new-task-title', createForm);
      const errEl = qs('#new-task-title-error', createForm);
      const titleVal = titleInput.value.trim();

      if (!titleVal) {
        titleInput.setAttribute('aria-invalid', 'true');
        if (errEl) errEl.hidden = false;
        titleInput.focus();
        return;
      }

      titleInput.removeAttribute('aria-invalid');
      if (errEl) errEl.hidden = true;

      const colKey = qs('#new-task-column', createForm).value;
      const tint = qs('#new-task-tint', createForm).value;
      const tagRaw = qs('#new-task-tags', createForm).value.trim() || '#product, #client';
      const noteVal = qs('#new-task-note', createForm).value.trim();
      const targetList = qs(`[data-column="${colKey}"] .w-column-list`, board);

      const tagsHtml = tagRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 3)
        .map((t) => `<span class="w-tag">${escapeHtml(t.startsWith('#') ? t : `#${t}`)}</span>`)
        .join('');

      if (targetList) {
        const article = document.createElement('article');
        article.className = 'w-task-card';
        article.setAttribute('data-tint', tint);
        article.innerHTML = `
          <div class="w-task-card-top">
            <div class="w-tag-row">${tagsHtml}</div>
            <button type="button" class="w-btn-icon" data-card-menu-btn aria-label="Task options" aria-haspopup="menu" aria-expanded="false">
              <svg class="w-icon w-icon-sm" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>
            </button>
          </div>
          <h3 class="w-task-title">${escapeHtml(titleVal)}</h3>
          ${noteVal ? `<p class="w-task-note">Note: ${escapeHtml(noteVal)}</p>` : ''}
          <div class="w-progress-block">
            <div class="w-progress-meta"><span>Progress</span><span class="w-progress-pct">10%</span></div>
            <div class="w-progress-capsule" data-interactive role="progressbar" aria-valuenow="10" aria-valuemin="0" aria-valuemax="100" aria-label="Task progress">
              <div class="w-progress-capsule-fill" style="inline-size: 10%;"></div>
            </div>
          </div>
          <div class="w-task-footer">
            <div class="w-avatar-stack">
              <img class="w-avatar w-avatar-sm" src="assets/img/avatar-1.svg" alt="Brooklyn Simmons">
            </div>
            <div class="w-task-stats">
              <span class="w-stat-pill">0</span>
            </div>
          </div>`;
        targetList.prepend(article);
        updateBadgeCount();
      }

      createForm.reset();
      const createDlg = createForm.closest('dialog');
      if (createDlg) closeDialogSafely(createDlg);
      showToast(`Created "${titleVal}"`);
    });
  }
}

/* ── Data Table Interactions (records.html) ── */
function initRecordsTable() {
  const table = qs('[data-records-table]');
  if (!table) return;

  const tbody = qs('tbody', table);
  const rows = () => qsa('tr', tbody);
  const searchInput = qs('#records-search');
  const filterChips = qsa('[data-status-filter]');
  const selectAll = qs('#records-select-all');
  const bulkBar = qs('#records-bulk-bar');
  const bulkCount = qs('#records-bulk-count');
  const emptyState = qs('#records-empty');
  const tableWrap = qs('.w-table-wrapper', table.closest('.w-table-card') || document);
  const paginationBar = qs('.w-pagination', table.closest('.w-table-card') || document);
  const allocSumEl = qs('#records-alloc-sum');
  const drawer = qs('#dialog-record-detail');

  let currentStatus = 'all';
  let currentGroup = 'all';
  let currentPage = 1;
  let matchedRows = [];
  const pageSizeSelect = qs('#records-page-size');
  const pageInfo = qs('#records-page-info');
  const pageNums = qs('#records-page-nums');
  const prevPageBtn = qs('[data-page-nav="prev"]');
  const nextPageBtn = qs('[data-page-nav="next"]');

  const renderPage = () => {
    const pageSize = Number(pageSizeSelect?.value || 20);
    const total = matchedRows.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;
    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = startIdx + pageSize;
    const pageSet = new Set(matchedRows.slice(startIdx, endIdx));

    rows().forEach((row) => {
      row.hidden = !pageSet.has(row);
    });

    if (pageInfo) {
      pageInfo.textContent = total === 0
        ? 'Showing 0 of 0'
        : `Showing ${startIdx + 1}\u2013${Math.min(endIdx, total)} of ${total}`;
    }
    if (allocSumEl) {
      const totalAlloc = matchedRows.reduce((acc, row) => {
        const cell = row.querySelector('[data-label="Allocation"]');
        return acc + Number(cell?.getAttribute('data-value') || 0);
      }, 0);
      allocSumEl.textContent = `Total: $${totalAlloc.toLocaleString('en-US')}/mo`;
    }
    if (prevPageBtn) prevPageBtn.disabled = currentPage <= 1;
    if (nextPageBtn) nextPageBtn.disabled = currentPage >= totalPages;
    if (pageNums) {
      pageNums.innerHTML = '';
      for (let i = 1; i <= totalPages; i += 1) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'w-page-btn';
        b.setAttribute('data-page-num', String(i));
        b.textContent = String(i);
        if (i === currentPage) b.setAttribute('aria-current', 'page');
        pageNums.appendChild(b);
      }
    }
  };

  const syncAllChipCount = () => {
    const groupRows = rows().filter((row) => currentGroup === 'all' || row.getAttribute('data-group') === currentGroup);
    const allChip = qs('[data-status-filter="all"]');
    if (allChip) allChip.textContent = `All (${groupRows.length})`;
    ['active', 'review', 'paused'].forEach((st) => {
      const countEl = qs(`[data-status-count="${st}"]`);
      if (countEl) {
        countEl.textContent = String(groupRows.filter((row) => row.getAttribute('data-status') === st).length);
      }
    });
  };

  const applyFilter = (keepPage = false) => {
    const q = (searchInput?.value || '').trim().toLowerCase();
    if (!keepPage) currentPage = 1;
    syncAllChipCount();
    matchedRows = rows().filter((row) => {
      const status = row.getAttribute('data-status') || '';
      const group = row.getAttribute('data-group') || '';
      const text = row.textContent.toLowerCase();
      const statusOk = currentStatus === 'all' || status === currentStatus;
      const groupOk = currentGroup === 'all' || group === currentGroup;
      return statusOk && groupOk && (!q || text.includes(q));
    });
    renderPage();
    if (emptyState && tableWrap) {
      emptyState.hidden = matchedRows.length > 0;
      tableWrap.hidden = matchedRows.length === 0;
    }
    if (paginationBar) {
      paginationBar.hidden = matchedRows.length === 0;
    }
    syncBulkBar();
  };

  const syncBulkBar = () => {
    const visibleChecks = qsa('.w-row-check', tbody).filter((cb) => !cb.closest('tr')?.hidden);
    const checked = visibleChecks.filter((cb) => cb.checked).length;
    const totalChecked = qsa('.w-row-check:checked', tbody).length;
    if (bulkBar) bulkBar.hidden = totalChecked === 0;
    if (bulkCount) bulkCount.textContent = `${totalChecked} selected`;
    if (selectAll) {
      selectAll.checked = visibleChecks.length > 0 && checked === visibleChecks.length;
      selectAll.indeterminate = checked > 0 && checked < visibleChecks.length;
    }
  };

  if (pageSizeSelect) {
    pageSizeSelect.addEventListener('change', () => {
      currentPage = 1;
      renderPage();
      syncBulkBar();
    });
  }
  prevPageBtn?.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage -= 1;
      renderPage();
      syncBulkBar();
    }
  });
  nextPageBtn?.addEventListener('click', () => {
    const pageSize = Number(pageSizeSelect?.value || 20);
    const totalPages = Math.max(1, Math.ceil(matchedRows.length / pageSize));
    if (currentPage < totalPages) {
      currentPage += 1;
      renderPage();
      syncBulkBar();
    }
  });
  pageNums?.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('[data-page-num]') : null;
    if (!btn) return;
    currentPage = Number(btn.getAttribute('data-page-num') || 1);
    renderPage();
    syncBulkBar();
  });

  qsa('[data-col-toggle]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const colIdx = Number(cb.getAttribute('data-col-toggle'));
      const show = cb.checked;
      qsa(`thead th:nth-child(${colIdx + 1}), tbody tr > :nth-child(${colIdx + 1})`, table).forEach((cell) => {
        cell.hidden = !show;
      });
    });
  });

  applyFilter(true);

  if (searchInput) {
    searchInput.addEventListener('input', applyFilter);
  }

  filterChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      currentStatus = chip.getAttribute('data-status-filter') || 'all';
      if (currentStatus === 'all') currentGroup = 'all';
      filterChips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      applyFilter();
    });
  });

  if (selectAll) {
    selectAll.addEventListener('change', () => {
      qsa('.w-row-check', tbody).forEach((cb) => {
        if (!cb.closest('tr')?.hidden) cb.checked = selectAll.checked;
      });
      syncBulkBar();
    });
  }

  tbody.addEventListener('change', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.classList.contains('w-row-check')) {
      syncBulkBar();
    }
  });

  const bulkClearBtn = qs('#records-bulk-clear');
  if (bulkClearBtn) {
    bulkClearBtn.addEventListener('click', () => {
      qsa('.w-row-check', tbody).forEach((cb) => {
        cb.checked = false;
      });
      if (selectAll) selectAll.checked = false;
      syncBulkBar();
    });
  }

  const bulkExportBtn = qs('#records-bulk-export');
  if (bulkExportBtn) {
    bulkExportBtn.addEventListener('click', () => {
      const checkedRows = qsa('.w-row-check:checked', tbody).map((cb) => cb.closest('tr')).filter(Boolean);
      const csvLines = ['Name,Role,Status,Active Tasks,Monthly Allocation'];
      checkedRows.forEach((row) => {
        const name = qs('th .w-cell-primary, th span', row)?.textContent.trim() || '';
        const role = qs('.w-cell-secondary, .w-cell-primary', row.children[2])?.textContent.trim() || row.children[2]?.textContent.trim() || '';
        const status = row.children[3]?.textContent.trim() || '';
        const tasks = row.children[4]?.getAttribute('data-value') || row.children[4]?.textContent.trim() || '0';
        const alloc = row.children[5]?.getAttribute('data-value') || row.children[5]?.textContent.trim() || '0';
        csvLines.push([name, role, status, tasks, alloc].map((v) => `"${v.replaceAll('"', '""')}"`).join(','));
      });
      try {
        const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'velo-records.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } catch { /* ignore headless restrictions */ }
      showToast(`Exported ${checkedRows.length} selected record${checkedRows.length === 1 ? '' : 's'} to velo-records.csv`);
    });
  }

  // Sortable columns
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const sortStatus = qs('#records-sort-status');
  qsa('[data-sort-col]', table).forEach((btn) => {
    btn.addEventListener('click', () => {
      const colIdx = Number(btn.getAttribute('data-sort-col'));
      const th = btn.closest('th');
      const type = th?.getAttribute('data-type') || 'text';
      const dir = th?.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';

      if (table.tHead) {
        qsa('th', table.tHead).forEach((header) => header.removeAttribute('aria-sort'));
      }
      if (th) th.setAttribute('aria-sort', dir);

      const sorted = rows().sort((a, b) => {
        const aCell = a.children[colIdx];
        const bCell = b.children[colIdx];
        const aRaw = aCell?.getAttribute('data-value') ?? aCell?.textContent.trim() ?? '';
        const bRaw = bCell?.getAttribute('data-value') ?? bCell?.textContent.trim() ?? '';
        let cmp = 0;
        if (type === 'number') {
          cmp = Number(aRaw) - Number(bRaw);
        } else {
          cmp = collator.compare(aRaw, bRaw);
        }
        return dir === 'ascending' ? cmp : -cmp;
      });

      sorted.forEach((r) => {
        if (typeof tbody.moveBefore === 'function') tbody.moveBefore(r, null);
        else tbody.appendChild(r);
      });
      applyFilter(false);

      if (sortStatus) {
        sortStatus.textContent = `Sorted by ${btn.textContent.trim()}, ${dir}, ${sorted.length} rows`;
      }
    });
  });

  const syncRecordsNav = () => {
    const hash = window.location.hash;
    const targetHref =
      hash === '#clients' || hash === '#products' || hash === '#roles'
        ? `records.html${hash}`
        : 'records.html';
    qsa('.w-sidebar a[href^="records.html"]').forEach((link) => {
      if (link.getAttribute('href') === targetHref) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
    const crumbCurrent = qs('.w-breadcrumb [aria-current="page"]');
    const crumbLabel =
      hash === '#clients' ? 'Clients'
        : hash === '#products' ? 'Products'
        : hash === '#roles' ? 'Roles'
        : 'Directory';
    if (crumbCurrent) crumbCurrent.textContent = crumbLabel;
    if (hash === '#clients') {
      currentGroup = 'client';
      applyFilter();
    } else if (hash === '#products') {
      currentGroup = 'product';
      applyFilter();
    } else if (hash === '#roles') {
      currentGroup = 'all';
      applyFilter();
      const roleSortBtn = qs('[data-sort-col="2"]', table);
      if (roleSortBtn && roleSortBtn.closest('th')?.getAttribute('aria-sort') !== 'ascending') {
        roleSortBtn.click();
      }
    } else {
      currentGroup = 'all';
      applyFilter();
    }
  };
  syncRecordsNav();
  window.addEventListener('hashchange', syncRecordsNav);

  const addRecordForm = qs('#form-add-record');
  if (addRecordForm) {
    addRecordForm.noValidate = true;
    const recName = qs('#rec-name', addRecordForm);
    const recNameErr = qs('#rec-name-err', addRecordForm);
    const recEmail = qs('#rec-email', addRecordForm);
    const recEmailErr = qs('#rec-email-err', addRecordForm);

    recName?.addEventListener('input', () => {
      if (recName.value.trim()) {
        recName.removeAttribute('aria-invalid');
        if (recNameErr) recNameErr.hidden = true;
      }
    });
    recEmail?.addEventListener('blur', () => {
      const val = recEmail.value.trim();
      if (val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        recEmail.setAttribute('aria-invalid', 'true');
        if (recEmailErr) recEmailErr.hidden = false;
      }
    });
    recEmail?.addEventListener('input', () => {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recEmail.value.trim())) {
        recEmail.removeAttribute('aria-invalid');
        if (recEmailErr) recEmailErr.hidden = true;
      }
    });

    addRecordForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameVal = recName?.value.trim() || '';
      const emailVal = recEmail?.value.trim() || '';
      if (!nameVal) {
        recName?.setAttribute('aria-invalid', 'true');
        if (recNameErr) recNameErr.hidden = false;
        recName?.focus();
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
        recEmail?.setAttribute('aria-invalid', 'true');
        if (recEmailErr) recEmailErr.hidden = false;
        recEmail?.focus();
        return;
      }

      const roleVal = qs('#rec-role', addRecordForm)?.value.trim() || 'Team Member';
      const statusVal = qs('#rec-status', addRecordForm)?.value || 'active';
      const allocNum = Math.max(0, Number(qs('#rec-allocation', addRecordForm)?.value || 0));
      const statusMeta = {
        active: { tint: 'mint', label: 'Active' },
        review: { tint: 'amber', label: 'In Review' },
        paused: { tint: 'rose', label: 'Paused' },
      }[statusVal] || { tint: 'mint', label: 'Active' };

      const tr = document.createElement('tr');
      tr.setAttribute('data-status', statusVal);
      tr.setAttribute('data-group', 'team');
      tr.setAttribute('data-role', roleVal);
      tr.setAttribute('data-email', emailVal);
      tr.setAttribute('data-projects', 'Workspace Onboarding');
      tr.innerHTML = `
        <td data-label="Select" class="w-col-check"><input type="checkbox" class="w-row-check" aria-label="Select ${escapeHtml(nameVal)}"></td>
        <th scope="row">
          <div class="w-cell-entity">
            <img class="w-avatar" src="assets/img/avatar-2.svg" alt="${escapeHtml(nameVal)}" width="30" height="30">
            <div class="w-cell-stack">
              <span class="w-cell-primary">${escapeHtml(nameVal)}</span>
              <span class="w-cell-sub">${escapeHtml(emailVal)}</span>
            </div>
          </div>
        </th>
        <td data-label="Role">
          <div class="w-cell-stack">
            <span class="w-cell-secondary">${escapeHtml(roleVal)}</span>
            <span class="w-cell-sub">Workspace Onboarding</span>
          </div>
        </td>
        <td data-label="Status"><span class="w-status-pill" data-tint="${statusMeta.tint}"><span class="w-status-dot" aria-hidden="true"></span><span>${statusMeta.label}</span></span></td>
        <td data-label="Tasks" class="w-tabular" data-value="1"><div class="w-cell-metric"><span class="w-cell-metric-val">1</span><span class="w-mini-bar" aria-hidden="true"><span class="w-mini-bar-fill" style="inline-size: 14%;"></span></span></div></td>
        <td data-label="Allocation" class="w-tabular w-col-num" data-value="${allocNum}"><span class="w-cell-money">$${allocNum.toLocaleString('en-US')}</span><span class="w-cell-unit">/mo</span></td>
        <td data-label="Actions"><button type="button" class="w-row-action" data-inspect-row><span>Inspect</span><svg class="w-icon w-icon-xs w-row-action-arrow" aria-hidden="true" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg></button></td>`;
      tbody.prepend(tr);

      const allChip = qs('[data-status-filter="all"]');
      if (allChip) allChip.textContent = `All (${rows().length})`;
      currentGroup = 'all';
      currentStatus = 'all';
      filterChips.forEach((c) => c.setAttribute('aria-pressed', String(c.getAttribute('data-status-filter') === 'all')));
      applyFilter();

      addRecordForm.reset();
      const dlg = addRecordForm.closest('dialog');
      if (dlg) closeDialogSafely(dlg);
      showToast(`Added record "${nameVal}"`);
    });
  }

  // Open Detail Drawer
  tbody.addEventListener('click', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest('input, button, label, a')) {
      const openBtn = target.closest('[data-inspect-row]');
      if (!openBtn) return;
    }
    const row = target.closest('tr');
    if (!row || !drawer) return;
    qs('#drawer-record-name', drawer).textContent = qs('th .w-cell-primary, th', row)?.textContent.trim() || 'Record';
    qs('#drawer-record-role', drawer).textContent = row.getAttribute('data-role') || 'Workspace Member';
    qs('#drawer-record-email', drawer).textContent = row.getAttribute('data-email') || '';
    qs('#drawer-record-projects', drawer).textContent = row.getAttribute('data-projects') || '0';
    drawer.showModal();
  });

  const resetBtn = qs('#records-reset-filters');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      currentStatus = 'all';
      currentGroup = 'all';
      filterChips.forEach((c) => c.setAttribute('aria-pressed', String(c.getAttribute('data-status-filter') === 'all')));
      applyFilter();
    });
  }
}

/* ── Settings Tabs & Accessible Validation (settings.html) ── */
function initSettings() {
  const tabs = qsa('[data-settings-tab]');
  if (tabs.length) {
    const activateTab = (panelId) => {
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t.getAttribute('aria-controls') === panelId)));
      qsa('[data-settings-panel]').forEach((panel) => {
        panel.hidden = panel.id !== panelId;
      });
    };
    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => {
        const panelId = tab.getAttribute('aria-controls');
        if (panelId) activateTab(panelId);
      });
      tab.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % tabs.length : (idx - 1 + tabs.length) % tabs.length;
        const nextTab = tabs[nextIdx];
        nextTab.focus();
        nextTab.click();
      });
    });
    const syncSettingsHash = () => {
      const hashId = window.location.hash.replace(/^#/, '');
      if (hashId && tabs.some((t) => t.getAttribute('aria-controls') === hashId)) {
        activateTab(hashId);
      }
    };
    syncSettingsHash();
    window.addEventListener('hashchange', syncSettingsHash);
  }

  qsa('[data-pref-switch]').forEach((sw) => {
    const key = sw.getAttribute('data-pref-switch');
    if (!key) return;
    try {
      const saved = localStorage.getItem(`velo-pref-${key}`);
      if (saved === 'true' || saved === 'false') {
        sw.checked = saved === 'true';
      }
    } catch { /* ignore */ }
    sw.addEventListener('change', () => {
      try {
        localStorage.setItem(`velo-pref-${key}`, String(sw.checked));
      } catch { /* ignore */ }
      const label = sw.getAttribute('aria-label') || key;
      showToast(`${label}: ${sw.checked ? 'enabled' : 'disabled'}`);
    });
  });

  const profileForm = qs('#form-profile-settings');
  if (profileForm) {
    profileForm.noValidate = true;
    const emailEl = qs('#setting-email', profileForm);
    const emailErrEl = qs('#setting-email-error', profileForm);
    emailEl?.addEventListener('blur', () => {
      const val = emailEl.value.trim();
      if (val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        emailEl.setAttribute('aria-invalid', 'true');
        if (emailErrEl) emailErrEl.hidden = false;
      }
    });
    emailEl?.addEventListener('input', () => {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEl.value.trim())) {
        emailEl.removeAttribute('aria-invalid');
        if (emailErrEl) emailErrEl.hidden = true;
      }
    });

    profileForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = qs('#setting-email', profileForm);
      const emailErr = qs('#setting-email-error', profileForm);
      const val = email.value.trim();
      const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
      if (!valid) {
        email.setAttribute('aria-invalid', 'true');
        if (emailErr) emailErr.hidden = false;
        email.focus();
        return;
      }
      email.removeAttribute('aria-invalid');
      if (emailErr) emailErr.hidden = true;
      const nameVal = qs('#setting-name', profileForm)?.value.trim() || 'Brooklyn Simmons';
      try {
        localStorage.setItem(STORAGE_PROFILE_NAME, nameVal);
        localStorage.setItem(STORAGE_PROFILE_EMAIL, val);
      } catch { /* ignore */ }
      applyProfile(nameVal, val);
      showToast('Workspace settings saved');
    });
  }
}

/* ── Auth Views & OTP Auto-Advance (auth.html) ── */
function initAuth() {
  const switchBtns = qsa('[data-auth-switch]');
  if (!switchBtns.length) return;

  const otpInputs = qsa('.w-otp-input');
  const forgotEmail = qs('#forgot-email');
  const forgotEmailErr = qs('#forgot-email-error');
  const otpEmailSpan = qs('#auth-otp-email');

  qsa('[data-password-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-password-toggle');
      const input = targetId ? qs(`#${targetId}`) : null;
      if (!input) return;
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      btn.setAttribute('aria-pressed', String(reveal));
      btn.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
      btn.textContent = reveal ? 'Hide' : 'Show';
    });
  });

  if (forgotEmail) {
    forgotEmail.addEventListener('blur', () => {
      const val = forgotEmail.value.trim();
      if (val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        forgotEmail.setAttribute('aria-invalid', 'true');
        if (forgotEmailErr) forgotEmailErr.hidden = false;
      }
    });
    forgotEmail.addEventListener('input', () => {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail.value.trim())) {
        forgotEmail.removeAttribute('aria-invalid');
        if (forgotEmailErr) forgotEmailErr.hidden = true;
      }
    });
  }

  switchBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-auth-switch');
      const fromForgot = Boolean(btn.closest('[data-auth-view="forgot"]'));
      if (target === 'otp' && fromForgot && forgotEmail) {
        const val = forgotEmail.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
          forgotEmail.setAttribute('aria-invalid', 'true');
          if (forgotEmailErr) forgotEmailErr.hidden = false;
          forgotEmail.focus();
          return;
        }
        forgotEmail.removeAttribute('aria-invalid');
        if (forgotEmailErr) forgotEmailErr.hidden = true;
        if (otpEmailSpan) otpEmailSpan.textContent = val;
      }

      qsa('[data-auth-view]').forEach((view) => {
        view.hidden = view.getAttribute('data-auth-view') !== target;
      });
      if (target === 'otp') {
        const firstEmpty = otpInputs.find((inp) => !inp.value) || otpInputs[0];
        if (firstEmpty) firstEmpty.focus();
        if (fromForgot) {
          const emailText = otpEmailSpan?.textContent || forgotEmail?.value.trim() || 'simmons@velo.dev';
          showToast(`Verification code sent to ${emailText}`);
        }
      }
    });
  });

  otpInputs.forEach((inp, idx) => {
    inp.addEventListener('input', () => {
      inp.value = inp.value.replace(/\D/g, '').slice(0, 1);
      if (inp.value && idx < otpInputs.length - 1) {
        otpInputs[idx + 1].focus();
      }
    });

    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !inp.value && idx > 0) {
        e.preventDefault();
        otpInputs[idx - 1].focus();
      }
    });

    inp.addEventListener('paste', (e) => {
      const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '');
      if (!pasted) return;
      e.preventDefault();
      const digits = pasted.slice(0, otpInputs.length).split('');
      digits.forEach((digit, offset) => {
        if (otpInputs[offset]) otpInputs[offset].value = digit;
      });
      const nextIdx = Math.min(digits.length, otpInputs.length - 1);
      if (otpInputs[nextIdx]) otpInputs[nextIdx].focus();
    });
  });
}

/* ── Component Playground (components.html) ── */
function initPlayground() {
  const demoStatus = qs('#btn-demo-status');
  document.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('[data-demo-toast]') : null;
    if (!btn) return;
    const pop = btn.closest('[popover]');
    if (pop && pop.matches(':popover-open') && typeof pop.hidePopover === 'function') {
      pop.hidePopover();
    }
    const msg = btn.getAttribute('data-demo-toast') || 'Action completed';
    const variant = btn.getAttribute('data-toast-variant') || 'normal';
    const position = btn.getAttribute('data-toast-position') || 'bottom-right';
    if (demoStatus && btn.closest('.w-inline-row')) {
      demoStatus.textContent = `Last button feedback: ${msg}`;
    }
    showToast(msg, { variant, position });
  });

  const pgForm = qs('#form-playground-demo');
  if (pgForm) {
    pgForm.noValidate = true;
    const nameInput = qs('#pg-project-name', pgForm);
    const nameErr = qs('#pg-project-name-err', pgForm);
    const validateName = () => {
      if (!nameInput) return true;
      const valid = nameInput.value.trim().length >= 3;
      if (valid) {
        nameInput.removeAttribute('aria-invalid');
        if (nameErr) nameErr.hidden = true;
      } else {
        nameInput.setAttribute('aria-invalid', 'true');
        if (nameErr) nameErr.hidden = false;
      }
      return valid;
    };

    nameInput?.addEventListener('blur', () => {
      if (nameInput.value.trim().length > 0) validateName();
    });
    nameInput?.addEventListener('input', () => {
      if (nameInput.getAttribute('aria-invalid') === 'true') validateName();
    });
    pgForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validateName()) {
        nameInput?.focus();
        return;
      }
      showToast(`Saved project "${nameInput.value.trim()}"`);
    });
  }

  const snippetTabs = qsa('[data-snippet-tab]');
  if (snippetTabs.length) {
    snippetTabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => {
        const targetId = tab.getAttribute('data-snippet-tab');
        snippetTabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
        qsa('[data-snippet-panel]').forEach((panel) => {
          panel.hidden = panel.getAttribute('data-snippet-panel') !== targetId && panel.id !== targetId;
        });
      });
      tab.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % snippetTabs.length : (idx - 1 + snippetTabs.length) % snippetTabs.length;
        const nextTab = snippetTabs[nextIdx];
        nextTab.focus();
        nextTab.click();
      });
    });
  }
}

/* ── Overview Analytics & Hash Sync (overview.html) ── */
function initOverview() {
  const chart = qs('#overview-velocity-chart');
  if (!chart) return;

  const syncOverviewNav = () => {
    const hash = window.location.hash;
    const sectionKey =
      hash === '#activity' || hash === '#schedule' || hash === '#velocity'
        ? hash.slice(1)
        : '';
    const targetHref = hash === '#velocity' ? 'overview.html#velocity' : 'overview.html';
    qsa('.w-sidebar .w-nav-link[href^="overview.html"]').forEach((link) => {
      if (link.getAttribute('href') === targetHref) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
    qsa('[data-overview-section]').forEach((card) => {
      if (card.getAttribute('data-overview-section') === sectionKey) {
        card.setAttribute('data-focused-section', 'true');
        const rect = card.getBoundingClientRect();
        if (rect.top > window.innerHeight - 120) {
          card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      } else {
        card.removeAttribute('data-focused-section');
      }
    });
  };
  syncOverviewNav();
  window.addEventListener('hashchange', syncOverviewNav);

  const ranges = {
    current: {
      sub: 'Completed subtasks across the 4 Kanban stages (May 03 – May 09)',
      vals: [9, 13, 11, 18, 15, 7, 5],
      pcts: [48, 62, 54, 88, 76, 38, 24],
      peakIdx: 3,
    },
    previous: {
      sub: 'Completed subtasks across the 4 Kanban stages (Apr 26 – May 02)',
      vals: [7, 11, 16, 12, 14, 6, 4],
      pcts: [38, 56, 82, 60, 70, 32, 20],
      peakIdx: 2,
    },
  };

  const rangeBtns = qsa('[data-velocity-range]');
  const chartCols = qsa('.w-bar-col', chart);
  const velocitySub = qs('#overview-velocity-sub');

  rangeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-velocity-range') || 'current';
      const data = ranges[key];
      if (!data) return;
      rangeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      if (velocitySub) velocitySub.textContent = data.sub;
      chartCols.forEach((col, idx) => {
        const valEl = qs('.w-bar-val', col);
        const fillEl = qs('.w-bar-fill', col);
        if (valEl) valEl.textContent = String(data.vals[idx]);
        if (fillEl) fillEl.style.blockSize = `${data.pcts[idx]}%`;
        if (idx === data.peakIdx) col.setAttribute('data-peak', 'true');
        else col.removeAttribute('data-peak');
      });
      showToast(key === 'current' ? 'Showing May 03 – May 09 velocity' : 'Showing Apr 26 – May 02 velocity');
    });
  });

  const activityFilterBtns = qsa('[data-activity-filter]');
  const activityRows = qsa('#section-activity [data-activity-cat]');
  activityFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.getAttribute('data-activity-filter') || 'all';
      activityFilterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      activityRows.forEach((row) => {
        row.hidden = cat !== 'all' && row.getAttribute('data-activity-cat') !== cat;
      });
    });
  });
}

/* ── Copy Snippets (components.html & reusable kit) ── */
function initCopyButtons() {
  document.addEventListener('click', async (e) => {
    const btn = e.target instanceof Element ? e.target.closest('[data-copy-target]') : null;
    if (!btn) return;
    const id = btn.getAttribute('data-copy-target');
    const code = id ? document.getElementById(id)?.textContent : '';
    if (!code) return;
    const ok = await copyText(code);
    if (ok) {
      if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent.trim();
      btn.textContent = 'Copied';
      window.clearTimeout(Number(btn.dataset.copyTimer || 0));
      btn.dataset.copyTimer = String(window.setTimeout(() => {
        if (btn.dataset.origLabel) btn.textContent = btn.dataset.origLabel;
      }, 1600));
      showToast('HTML snippet copied to clipboard');
    } else {
      showToast('Copy unavailable — select snippet manually');
    }
  });
}

/* ── Workspace Switcher & User Menu Popovers ── */
function initWorkspaceSwitcher() {
  const popover = qs('#ws-switcher-popover');
  const userPopover = qs('#user-menu-popover');
  if (!popover && !userPopover) return;
  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const themeAction = target.closest('[data-user-theme]');
    if (themeAction) {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { userPopover?.hidePopover?.(); } catch { /* ignore */ }
      showToast(`Switched to ${next === 'dark' ? 'Dark' : 'Light'} theme`);
      return;
    }

    const btn = target.closest('[data-ws-select]');
    if (!btn || !popover) return;
    const name = btn.getAttribute('data-ws-select') || 'velo Studio';
    const code = btn.getAttribute('data-ws-code') || 'WS';
    const plan = btn.getAttribute('data-ws-plan') || '';
    qsa('[data-ws-name]:not([data-ws-select])').forEach((el) => { el.textContent = name; });
    qsa('[data-ws-badge]:not([data-ws-select])').forEach((el) => { el.textContent = code; });
    if (plan) qsa('[data-ws-plan]:not([data-ws-select])').forEach((el) => { el.textContent = plan; });
    qsa('[data-ws-select]', popover).forEach((item) => {
      if (item === btn) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    });
    try { popover.hidePopover?.(); } catch { /* ignore */ }
    showToast(`Switched workspace to ${name}`);
  });
}

/* ── Kanban Drag & Drop (index.html) ── */
function initKanbanDragDrop() {
  const board = qs('.w-board-grid');
  if (!board) return;
  let draggedCard = null;

  const syncCounts = () => {
    let totalVisible = 0;
    qsa('.w-column', board).forEach((col) => {
      const vis = qsa('.w-task-card', col).filter((c) => !c.hidden).length;
      const countEl = qs('.w-column-count', col);
      if (countEl) countEl.textContent = String(vis);
      totalVisible += vis;
    });
    qsa('[data-tasks-count]').forEach((el) => { el.textContent = String(totalVisible); });
  };

  board.addEventListener('dragstart', (e) => {
    const card = e.target instanceof Element ? e.target.closest('.w-task-card') : null;
    if (!card) return;
    draggedCard = card;
    card.setAttribute('data-dragging', 'true');
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  });

  board.addEventListener('dragend', () => {
    if (draggedCard) draggedCard.removeAttribute('data-dragging');
    qsa('.w-column[data-drag-over]', board).forEach((c) => c.removeAttribute('data-drag-over'));
    draggedCard = null;
  });

  board.addEventListener('dragover', (e) => {
    const col = e.target instanceof Element ? e.target.closest('.w-column') : null;
    if (!col || !draggedCard) return;
    e.preventDefault();
    col.setAttribute('data-drag-over', 'true');
  });

  board.addEventListener('dragleave', (e) => {
    const col = e.target instanceof Element ? e.target.closest('.w-column') : null;
    if (col && !col.contains(e.relatedTarget)) {
      col.removeAttribute('data-drag-over');
    }
  });

  board.addEventListener('drop', (e) => {
    const col = e.target instanceof Element ? e.target.closest('.w-column') : null;
    if (!col || !draggedCard) return;
    e.preventDefault();
    col.removeAttribute('data-drag-over');
    const list = qs('.w-column-list', col);
    if (list && !list.contains(draggedCard)) {
      list.appendChild(draggedCard);
      syncCounts();
      const title = qs('.w-column-heading', col)?.textContent?.trim() || 'column';
      showToast(`Moved card to ${title}`);
    }
  });
}

/* ── Enterprise Primitives (Segmented, Loading, Accordion, Stepper, Combobox, Dropzone, Confirm, Dirty Bar) ── */
function initEnterprisePrimitives() {
  document.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;

    const segBtn = t.closest('[data-segmented-btn]');
    if (segBtn) {
      const group = segBtn.closest('.w-segmented');
      if (group) {
        qsa('[data-segmented-btn]', group).forEach((b) => b.setAttribute('aria-pressed', String(b === segBtn)));
      }
      return;
    }

    const loadBtn = t.closest('[data-demo-loading]');
    if (loadBtn && loadBtn.getAttribute('aria-busy') !== 'true') {
      const doneMsg = loadBtn.getAttribute('data-demo-loading') || 'Action completed';
      const origHtml = loadBtn.innerHTML;
      loadBtn.setAttribute('aria-busy', 'true');
      loadBtn.innerHTML = '<span class="w-spinner" aria-hidden="true"></span><span>Working...</span>';
      window.setTimeout(() => {
        loadBtn.removeAttribute('aria-busy');
        loadBtn.innerHTML = origHtml;
        showToast(doneMsg);
      }, 650);
      return;
    }

    const accBtn = t.closest('[data-accordion-trigger]');
    if (accBtn) {
      const item = accBtn.closest('.w-accordion-item');
      const root = accBtn.closest('.w-accordion');
      const isOpen = item?.getAttribute('data-open') === 'true';
      if (!isOpen && root?.getAttribute('data-accordion') === 'single') {
        qsa('.w-accordion-item', root).forEach((sib) => {
          if (sib === item) return;
          sib.setAttribute('data-open', 'false');
          const sibTrigger = qs('[data-accordion-trigger]', sib);
          if (sibTrigger) sibTrigger.setAttribute('aria-expanded', 'false');
        });
      }
      if (item) {
        item.setAttribute('data-open', isOpen ? 'false' : 'true');
        accBtn.setAttribute('aria-expanded', String(!isOpen));
      }
      return;
    }

    const presetBtn = t.closest('[data-date-preset]');
    if (presetBtn) {
      const p = presetBtn.getAttribute('data-date-preset');
      const group = presetBtn.closest('.w-inline-row');
      if (group) {
        qsa('[data-date-preset]', group).forEach((btn) => {
          btn.setAttribute('aria-pressed', String(btn === presetBtn));
        });
      }
      const fromEl = qs('#pg-date-from');
      const toEl = qs('#pg-date-to');
      if (fromEl && toEl) {
        fromEl.value = p === '7d' ? '2026-05-24' : '2026-05-01';
        toEl.value = '2026-05-31';
      }
      showToast(`Applied ${p} date range`);
    }
  });

  /* Stepper Wizard */
  qsa('[data-stepper]').forEach((wrap) => {
    let step = 1;
    const maxStep = qsa('[data-step-item]', wrap).length || 3;
    const prevBtn = qs('[data-step-prev]', wrap);
    const nextBtn = qs('[data-step-next]', wrap);
    const counterEl = qs('[data-step-counter]', wrap);

    const render = () => {
      qsa('[data-step-item]', wrap).forEach((el) => {
        const idx = Number(el.getAttribute('data-step-item'));
        el.setAttribute('data-step-state', idx < step ? 'done' : idx === step ? 'active' : 'pending');
      });
      qsa('[data-step-line]', wrap).forEach((line) => {
        const idx = Number(line.getAttribute('data-step-line'));
        if (idx < step) line.setAttribute('data-connector-done', 'true');
        else line.removeAttribute('data-connector-done');
      });
      qsa('[data-step-panel]', wrap).forEach((panel) => {
        panel.hidden = Number(panel.getAttribute('data-step-panel')) !== step;
      });
      if (counterEl) counterEl.textContent = `Step ${step} of ${maxStep}`;
      const slugInput = qs('#wiz-slug', wrap);
      const regionSel = qs('#wiz-region', wrap);
      const policySel = qs('#wiz-2fa', wrap);
      const sumSlug = qs('#wiz-summary-slug', wrap);
      const sumRegion = qs('#wiz-summary-region', wrap);
      const sumSec = qs('#wiz-summary-security', wrap);
      if (sumSlug && slugInput) sumSlug.textContent = slugInput.value.trim() || 'velo-studio';
      if (sumRegion && regionSel) sumRegion.textContent = regionSel.value;
      if (sumSec && policySel) sumSec.textContent = policySel.value;
      if (prevBtn) prevBtn.disabled = step <= 1;
      if (nextBtn) nextBtn.textContent = step >= maxStep ? 'Publish' : 'Next Step';
    };

    prevBtn?.addEventListener('click', () => {
      if (step > 1) { step -= 1; render(); }
    });
    nextBtn?.addEventListener('click', () => {
      if (step < maxStep) { step += 1; render(); }
      else showToast('Wizard setup published');
    });
  });

  /* Multi-Select Combobox */
  qsa('[data-combobox]').forEach((box) => {
    const input = qs('.w-combobox-input', box);
    const tagsWrap = qs('[data-combobox-tags]', box);
    const options = qsa('[data-combobox-option]', box);

    const syncTagChips = () => {
      if (!tagsWrap) return;
      tagsWrap.innerHTML = '';
      options.forEach((opt) => {
        if (opt.getAttribute('aria-selected') !== 'true') return;
        const val = opt.getAttribute('data-combobox-option') || '';
        const span = document.createElement('span');
        span.className = 'w-combobox-tag';
        span.setAttribute('data-tag-value', val);
        span.innerHTML = `${val} <button type="button" class="w-combobox-tag-remove" data-combobox-remove="${val}" aria-label="Remove ${val}">&times;</button>`;
        tagsWrap.appendChild(span);
      });
    };

    input?.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      options.forEach((opt) => {
        const val = (opt.getAttribute('data-combobox-option') || '').toLowerCase();
        opt.hidden = Boolean(q && !val.includes(q));
      });
    });

    box.addEventListener('click', (e) => {
      const opt = e.target instanceof Element ? e.target.closest('[data-combobox-option]') : null;
      if (opt) {
        const sel = opt.getAttribute('aria-selected') === 'true';
        opt.setAttribute('aria-selected', String(!sel));
        const actionSpan = opt.children[1];
        if (actionSpan) actionSpan.textContent = sel ? 'Add' : 'Selected';
        syncTagChips();
        return;
      }
      const rem = e.target instanceof Element ? e.target.closest('[data-combobox-remove]') : null;
      if (rem) {
        const val = rem.getAttribute('data-combobox-remove');
        const match = options.find((o) => o.getAttribute('data-combobox-option') === val);
        if (match) {
          match.setAttribute('aria-selected', 'false');
          if (match.children[1]) match.children[1].textContent = 'Add';
          syncTagChips();
        }
      }
    });
  });

  /* Dropzone */
  qsa('[data-dropzone]').forEach((dz) => {
    const fileInp = qs('[data-dropzone-input]', dz);
    const list = dz.parentElement ? qs('[data-dropzone-list]', dz.parentElement) : null;
    const appendFile = (name, sizeKb) => {
      if (!list) return;
      const row = document.createElement('div');
      row.className = 'w-file-item';
      row.innerHTML = `<span>${name} (${sizeKb} KB)</span><span class="w-status-pill" data-tint="mint">Uploaded</span>`;
      list.prepend(row);
    };
    fileInp?.addEventListener('change', () => {
      Array.from(fileInp.files || []).forEach((f) => appendFile(f.name, Math.max(1, Math.round(f.size / 1024))));
      showToast('File attached to upload queue');
    });
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.setAttribute('data-drag-over', 'true'); });
    dz.addEventListener('dragleave', () => { dz.removeAttribute('data-drag-over'); });
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.removeAttribute('data-drag-over');
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length) files.forEach((f) => appendFile(f.name, Math.max(1, Math.round(f.size / 1024))));
      else appendFile('sprint-assets.zip', 240);
      showToast('File uploaded');
    });
  });

  /* Typed-Phrase Destructive Confirm */
  qsa('[data-confirm-phrase]').forEach((inp) => {
    const phrase = inp.getAttribute('data-confirm-phrase') || 'DELETE';
    const targetId = inp.getAttribute('data-confirm-target');
    const submitBtn = targetId ? qs(`#${targetId}`) : null;
    if (!submitBtn) return;
    inp.addEventListener('input', () => {
      submitBtn.disabled = inp.value.trim() !== phrase;
    });
  });

  /* Sticky Unsaved Changes Bar */
  const unsavedBar = qs('#settings-unsaved-bar');
  if (unsavedBar) {
    window.addEventListener('beforeunload', (e) => {
      if (unsavedBar.getAttribute('data-visible') === 'true') {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }
  qsa('[data-dirty-form]').forEach((form) => {
    form.addEventListener('input', () => {
      if (unsavedBar) unsavedBar.setAttribute('data-visible', 'true');
    });
    form.addEventListener('submit', () => {
      if (unsavedBar) unsavedBar.removeAttribute('data-visible');
    });
  });
  qs('[data-dirty-discard]')?.addEventListener('click', () => {
    qsa('[data-dirty-form]').forEach((f) => f.reset());
    unsavedBar?.removeAttribute('data-visible');
    showToast('Unsaved changes discarded');
  });
  qs('[data-dirty-save]')?.addEventListener('click', () => {
    const form = qs('[data-dirty-form]');
    form?.requestSubmit();
  });
}

/* ── Enterprise Settings Hub Interactions (settings.html) ── */
function initEnterpriseSettings() {
  qs('[data-invite-member]')?.addEventListener('click', () => {
    const emailInp = qs('#invite-email');
    const roleSel = qs('#invite-role');
    const list = qs('#rbac-invite-list');
    const email = emailInp?.value.trim() || '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast('Enter a valid email address to invite');
      emailInp?.focus();
      return;
    }
    if (list) {
      const pill = document.createElement('span');
      pill.className = 'w-status-pill';
      pill.setAttribute('data-tint', 'lilac');
      pill.textContent = `Pending: ${email} (${roleSel?.value || 'Editor'})`;
      list.appendChild(pill);
    }
    if (emailInp) emailInp.value = '';
    showToast(`Invitation sent to ${email}`);
  });

  qsa('[data-rbac-perm]').forEach((cb) => {
    cb.addEventListener('change', () => showToast('RBAC capability updated'));
  });

  document.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;

    const revSess = t.closest('[data-revoke-session]');
    if (revSess) {
      revSess.closest('tr')?.remove();
      showToast('Session revoked');
      return;
    }

    const billBtn = t.closest('[data-billing-cycle]');
    if (billBtn) {
      const cycle = billBtn.getAttribute('data-billing-cycle');
      qsa('[data-billing-cycle]').forEach((b) => b.setAttribute('aria-pressed', String(b === billBtn)));
      const priceEl = qs('#billing-price-val');
      if (priceEl) priceEl.textContent = cycle === 'annual' ? '$39/mo' : '$49/mo';
      showToast(`Switched preview to ${cycle} billing`);
      return;
    }

    const invBtn = t.closest('[data-download-invoice]');
    if (invBtn) {
      const inv = invBtn.getAttribute('data-download-invoice') || 'INV-2026';
      try {
        const blob = new Blob([`velo Studio Receipt\nInvoice: ${inv}\nAmount: $49.00\nStatus: Paid\n`], { type: 'text/plain;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${inv}.txt`;
        a.click();
        URL.revokeObjectURL(url);
      } catch { /* ignore */ }
      showToast(`Downloaded ${inv} receipt`);
      return;
    }

    const genKey = t.closest('[data-generate-key]');
    if (genKey) {
      const tbody = qs('#api-keys-tbody');
      if (tbody) {
        const id = `k${Date.now()}`;
        const rand = Math.random().toString(16).slice(2, 6);
        const tr = document.createElement('tr');
        tr.setAttribute('data-key-row', id);
        tr.innerHTML = `<th scope="row">Workspace Token (${rand})</th><td><code id="key-${id}">velo_live_${rand}…91e0</code></td><td><span class="w-status-pill" data-tint="mint">read:only</span></td><td><div class="w-inline-row"><button type="button" class="w-btn w-btn-ghost w-btn-sm" data-copy-target="key-${id}">Copy</button><button type="button" class="w-btn w-btn-danger w-btn-sm" data-revoke-key="${id}">Revoke</button></div></td>`;
        tbody.prepend(tr);
      }
      showToast('New scoped API key generated');
      return;
    }

    const revKey = t.closest('[data-revoke-key]');
    if (revKey) {
      revKey.closest('tr')?.remove();
      showToast('API key revoked');
      return;
    }

    const resend = t.closest('[data-resend-webhook]');
    if (resend) {
      const row = resend.closest('tr');
      const statusPill = row ? qs('[data-webhook-status]', row) : null;
      if (statusPill) {
        statusPill.setAttribute('data-tint', 'mint');
        statusPill.textContent = '200 OK';
      }
      showToast('Webhook redelivered (200 OK)');
      return;
    }

    const auditFilter = t.closest('[data-audit-filter]');
    if (auditFilter) {
      const cat = auditFilter.getAttribute('data-audit-filter') || 'all';
      qsa('[data-audit-filter]').forEach((c) => c.setAttribute('aria-pressed', String(c === auditFilter)));
      qsa('[data-audit-cat]').forEach((row) => {
        row.hidden = cat !== 'all' && row.getAttribute('data-audit-cat') !== cat;
      });
      return;
    }

    const inspectAudit = t.closest('[data-inspect-audit]');
    if (inspectAudit) {
      const row = inspectAudit.closest('tr');
      const drawer = qs('#dialog-audit-diff');
      if (row && drawer) {
        const actorEl = qs('#audit-diff-actor', drawer);
        const titleEl = qs('#audit-diff-title', drawer);
        const beforeEl = qs('#audit-diff-before', drawer);
        const afterEl = qs('#audit-diff-after', drawer);
        if (actorEl) actorEl.textContent = row.getAttribute('data-audit-actor') || 'System';
        if (titleEl) titleEl.textContent = row.getAttribute('data-audit-action') || 'Audit Diff';
        if (beforeEl) beforeEl.textContent = `- ${row.getAttribute('data-audit-before') || '{}'}`;
        if (afterEl) afterEl.textContent = `+ ${row.getAttribute('data-audit-after') || '{}'}`;
        openDialog('dialog-audit-diff', inspectAudit);
      }
      return;
    }

    if (t.closest('[data-export-workspace]')) {
      try {
        const blob = new Blob([JSON.stringify({ workspace: 'velo Studio', plan: 'Pro', exportedAt: '2026-12-08T00:00:00Z' }, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'velo-workspace-export.json';
        a.click();
        URL.revokeObjectURL(url);
      } catch { /* ignore */ }
      showToast('Exported workspace snapshot JSON');
    }
  });
}

/* ── Calendar & Schedule (calendar.html) ── */
function initCalendarPage() {
  const gridView = qs('#cal-grid-view');
  const agendaView = qs('#cal-agenda-view');
  if (!gridView || !agendaView) return;

  qsa('[data-cal-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-cal-view');
      qsa('[data-cal-view]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      gridView.hidden = mode !== 'grid';
      agendaView.hidden = mode !== 'agenda';
    });
  });

  qsa('[data-cal-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const cat = chip.getAttribute('data-cal-filter') || 'all';
      qsa('[data-cal-filter]').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      qsa('[data-cal-event]').forEach((ev) => {
        ev.hidden = cat !== 'all' && ev.getAttribute('data-cal-cat') !== cat;
      });
    });
  });

  document.addEventListener('click', (e) => {
    const ev = e.target instanceof Element ? e.target.closest('[data-cal-event]') : null;
    if (!ev) return;
    const drawer = qs('#dialog-event-detail');
    if (!drawer) return;
    const titleEl = qs('#event-detail-title', drawer);
    const timeEl = qs('#event-detail-time', drawer);
    const attEl = qs('#event-detail-attendees', drawer);
    if (titleEl) titleEl.textContent = ev.getAttribute('data-event-title') || 'Event';
    if (timeEl) timeEl.textContent = ev.getAttribute('data-event-time') || '';
    if (attEl) attEl.textContent = ev.getAttribute('data-event-attendees') || 'Studio Team';
    openDialog('dialog-event-detail', ev);
  });

  const newEventForm = qs('#form-new-event');
  if (newEventForm) newEventForm.noValidate = true;
  newEventForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = qs('#ev-title')?.value.trim();
    if (!title) return;
    const time = qs('#ev-time')?.value.trim() || 'May 13 · 15:00';
    const cat = qs('#ev-cat')?.value || 'review';
    const tint = cat === 'sprint' ? 'mint' : cat === 'client' ? 'amber' : 'lilac';
    const targetCell = qsa('.w-cal-cell', gridView).find((c) => qs('.w-cal-day', c)?.textContent.trim() === '13');
    if (targetCell) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'w-cal-event';
      btn.setAttribute('data-tint', tint);
      btn.setAttribute('data-cal-event', '');
      btn.setAttribute('data-cal-cat', cat);
      btn.setAttribute('data-event-title', title);
      btn.setAttribute('data-event-time', time);
      btn.setAttribute('data-event-attendees', 'Brooklyn Simmons');
      btn.textContent = title;
      targetCell.appendChild(btn);
    }
    const agendaList = qs('#cal-agenda-list');
    if (agendaList) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'w-activity-row';
      row.setAttribute('data-cal-event', '');
      row.setAttribute('data-cal-cat', cat);
      row.setAttribute('data-event-title', title);
      row.setAttribute('data-event-time', time);
      row.setAttribute('data-event-attendees', 'Brooklyn Simmons');
      row.innerHTML = `<span class="w-status-pill" data-tint="${tint}"><span class="w-status-dot" aria-hidden="true"></span><span>${time}</span></span><span class="w-activity-body"><span class="w-card-title w-text-sm">${title}</span><span class="w-card-sub">Brooklyn Simmons</span></span>`;
      agendaList.prepend(row);
    }
    closeDialogSafely(qs('#dialog-new-event'));
    qs('#form-new-event')?.reset();
    showToast(`Scheduled "${title}"`);
  });
}

/* ── System & Error Tabs (errors.html) ── */
function initErrorStatesPage() {
  const tabs = qsa('[data-error-tab]');
  if (!tabs.length) return;
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-error-tab');
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      qsa('[data-error-panel]').forEach((p) => {
        p.hidden = p.getAttribute('data-error-panel') !== target;
      });
    });
  });
}

/* ── Activities Feed Page (activities.html) ── */
function initActivitiesPage() {
  const items = qsa('.w-feed-item');
  if (!items.length) return;

  const filterBtns = qsa('[data-feed-filter]');
  const searchInput = qs('#activities-search');
  const actorSelect = qs('#activities-actor');
  const contribBtns = qsa('[data-feed-actor-pick]');
  const groups = qsa('.w-feed-group');
  const emptyState = qs('#activities-empty');
  const unreadEl = qs('#feed-unread-count');
  const detailDrawer = qs('#dialog-activity-detail');

  let activeCat = 'all';

  const syncAllCount = () => {
    const allChip = qs('[data-feed-filter="all"]');
    if (allChip) allChip.textContent = `All (${items.length})`;
  };

  const syncUnreadCount = () => {
    if (!unreadEl) return;
    unreadEl.textContent = String(items.filter((el) => el.getAttribute('data-unread') === 'true').length);
  };

  const applyFilters = () => {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const actor = actorSelect?.value || 'all';
    let visibleCount = 0;

    items.forEach((item) => {
      const catOk = activeCat === 'all' || item.getAttribute('data-feed-cat') === activeCat;
      const actorOk = actor === 'all' || item.getAttribute('data-feed-actor') === actor;
      const textOk = !q || item.textContent.toLowerCase().includes(q);
      const show = catOk && actorOk && textOk;
      item.hidden = !show;
      if (show) visibleCount += 1;
    });

    groups.forEach((grp) => {
      const anyVisible = qsa('.w-feed-item', grp).some((el) => !el.hidden);
      grp.hidden = !anyVisible;
    });

    if (emptyState) emptyState.hidden = visibleCount > 0;
    contribBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-feed-actor-pick') === actor));
    });
  };

  syncAllCount();
  syncUnreadCount();

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCat = btn.getAttribute('data-feed-filter') || 'all';
      filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      applyFilters();
    });
  });

  searchInput?.addEventListener('input', applyFilters);
  actorSelect?.addEventListener('change', applyFilters);

  contribBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = btn.getAttribute('data-feed-actor-pick') || 'all';
      if (actorSelect) {
        actorSelect.value = actorSelect.value === picked ? 'all' : picked;
      }
      applyFilters();
    });
  });

  qs('#activities-reset-filters')?.addEventListener('click', () => {
    activeCat = 'all';
    filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-feed-filter') === 'all')));
    if (searchInput) searchInput.value = '';
    if (actorSelect) actorSelect.value = 'all';
    applyFilters();
  });

  qs('[data-feed-mark-read]')?.addEventListener('click', () => {
    items.forEach((el) => {
      el.removeAttribute('data-unread');
      const unreadLabel = qs('[data-unread-label]', el);
      if (unreadLabel) unreadLabel.hidden = true;
    });
    syncUnreadCount();
    showToast('All workspace activities marked as read');
  });

  document.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('[data-feed-inspect]') : null;
    if (!btn || !detailDrawer) return;
    const item = btn.closest('.w-feed-item');
    if (!item) return;
    item.removeAttribute('data-unread');
    const unreadLabel = qs('[data-unread-label]', item);
    if (unreadLabel) unreadLabel.hidden = true;
    syncUnreadCount();
    const idEl = qs('#feed-detail-id', detailDrawer);
    const titleEl = qs('#feed-detail-title', detailDrawer);
    const metaEl = qs('#feed-detail-meta', detailDrawer);
    const sumEl = qs('#feed-detail-summary', detailDrawer);
    const linkEl = qs('#feed-detail-link', detailDrawer);
    if (idEl) idEl.textContent = item.getAttribute('data-event-id') || 'EVT';
    if (titleEl) titleEl.textContent = item.getAttribute('data-event-title') || 'Activity Event';
    if (metaEl) metaEl.textContent = item.getAttribute('data-event-meta') || '';
    if (sumEl) sumEl.textContent = item.getAttribute('data-event-detail') || '';
    if (linkEl) linkEl.setAttribute('href', item.getAttribute('data-event-target') || 'index.html');
    openDialog(detailDrawer, btn);
  });
}

/* ── Scroll-Edge Chrome Observer & Interruptible Swipe Drawers ── */
function initScrollChrome() {
  const root = document.documentElement;
  const sync = () => root.toggleAttribute('data-scrolled', window.scrollY > 4);
  sync();
  window.addEventListener('scroll', sync, { passive: true });
}

function initFluidDrawers() {
  const interactiveSel = 'button, a, input, select, textarea, label, [role="button"], [data-interactive], [contenteditable]';

  qsa('dialog.w-drawer').forEach((dlg) => {
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let baseX = 0;
    let currentX = 0;
    let locked = false;
    let aborted = false;
    let samples = [];
    let activeSpring = null;

    const resetStyles = () => {
      dlg.style.transform = '';
      dlg.style.transition = '';
    };

    dlg.addEventListener('close', () => {
      if (activeSpring) {
        activeSpring.cancel();
        activeSpring = null;
      }
      resetStyles();
    });

    dlg.addEventListener('pointerdown', (e) => {
      if (!dlg.open) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (e.target instanceof Element && e.target.closest(interactiveSel)) return;
      if (activeSpring) {
        baseX = activeSpring.getState().value;
        activeSpring.cancel();
        activeSpring = null;
        locked = true;
        dlg.style.transition = 'none';
      } else {
        baseX = 0;
        locked = false;
      }
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      currentX = baseX;
      aborted = false;
      samples = [{ x: currentX, t: e.timeStamp }];
    });

    dlg.addEventListener('pointermove', (e) => {
      if (pointerId !== e.pointerId || aborted) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!locked) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
          aborted = true;
          pointerId = null;
          return;
        }
        if (Math.abs(dx) <= 10 || Math.abs(dx) <= Math.abs(dy) * 1.25) return;
        locked = true;
        dlg.style.transition = 'none';
        if (typeof dlg.setPointerCapture === 'function') {
          try { dlg.setPointerCapture(pointerId); } catch { /* ignore */ }
        }
      }
      const width = dlg.getBoundingClientRect().width || 420;
      const rawX = baseX + dx;
      currentX = rawX >= 0 ? rawX : rubberband(rawX, width, 0.55);
      dlg.style.transform = `translate3d(${currentX}px, 0, 0)`;
      samples.push({ x: currentX, t: e.timeStamp });
      const cutoff = e.timeStamp - 80;
      while (samples.length > 2 && samples[0].t < cutoff) samples.shift();
    });

    const endDrawer = (e) => {
      if (pointerId !== e.pointerId) return;
      pointerId = null;
      if (typeof dlg.releasePointerCapture === 'function') {
        try {
          if (dlg.hasPointerCapture(e.pointerId)) dlg.releasePointerCapture(e.pointerId);
        } catch { /* ignore */ }
      }
      if (!locked) return;
      const width = dlg.getBoundingClientRect().width || 420;
      let vel = 0;
      if (samples.length >= 2) {
        const dt = (samples[samples.length - 1].t - samples[0].t) / 1000;
        if (dt > 0.002) vel = (samples[samples.length - 1].x - samples[0].x) / dt;
      }
      const projected = currentX + projectVelocity(vel, 0.99);
      const shouldClose = projected > width * 0.42 || currentX > width * 0.36;

      if (shouldClose) {
        activeSpring = animateSpring({
          from: currentX,
          to: width,
          velocity: Math.max(vel, 320),
          damping: 1.0,
          response: 0.28,
          onUpdate: (x) => { dlg.style.transform = `translate3d(${x}px, 0, 0)`; },
          onComplete: () => {
            activeSpring = null;
            resetStyles();
            if (dlg.open) dlg.close();
          },
        });
      } else {
        activeSpring = animateSpring({
          from: currentX,
          to: 0,
          velocity: vel,
          damping: 0.82,
          response: 0.32,
          onUpdate: (x) => { dlg.style.transform = `translate3d(${x}px, 0, 0)`; },
          onComplete: () => {
            activeSpring = null;
            resetStyles();
          },
        });
      }
    };

    dlg.addEventListener('pointerup', endDrawer);
    dlg.addEventListener('pointercancel', endDrawer);
  });

  const app = qs('.w-app');
  const sidebar = qs('.w-sidebar');
  if (app && sidebar) {
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let baseX = 0;
    let currentX = 0;
    let locked = false;
    let aborted = false;
    let samples = [];
    let activeSpring = null;

    const resetSidebar = () => {
      sidebar.style.transform = '';
      sidebar.style.transition = '';
    };

    sidebar.addEventListener('pointerdown', (e) => {
      if (app.getAttribute('data-mobile-nav') !== 'open') return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (e.target instanceof Element && e.target.closest(interactiveSel)) return;
      if (activeSpring) {
        baseX = activeSpring.getState().value;
        activeSpring.cancel();
        activeSpring = null;
        locked = true;
        sidebar.style.transition = 'none';
      } else {
        baseX = 0;
        locked = false;
      }
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      currentX = baseX;
      aborted = false;
      samples = [{ x: currentX, t: e.timeStamp }];
    });

    sidebar.addEventListener('pointermove', (e) => {
      if (pointerId !== e.pointerId || aborted) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!locked) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
          aborted = true;
          pointerId = null;
          return;
        }
        if (Math.abs(dx) <= 10 || Math.abs(dx) <= Math.abs(dy) * 1.25) return;
        locked = true;
        sidebar.style.transition = 'none';
        if (typeof sidebar.setPointerCapture === 'function') {
          try { sidebar.setPointerCapture(pointerId); } catch { /* ignore */ }
        }
      }
      const width = sidebar.getBoundingClientRect().width || 280;
      const rawX = baseX + dx;
      currentX = rawX <= 0 ? rawX : rubberband(rawX, width, 0.55);
      sidebar.style.transform = `translate3d(${currentX}px, 0, 0)`;
      samples.push({ x: currentX, t: e.timeStamp });
      const cutoff = e.timeStamp - 80;
      while (samples.length > 2 && samples[0].t < cutoff) samples.shift();
    });

    const endSidebar = (e) => {
      if (pointerId !== e.pointerId) return;
      pointerId = null;
      if (typeof sidebar.releasePointerCapture === 'function') {
        try {
          if (sidebar.hasPointerCapture(e.pointerId)) sidebar.releasePointerCapture(e.pointerId);
        } catch { /* ignore */ }
      }
      if (!locked) return;
      const width = sidebar.getBoundingClientRect().width || 280;
      let vel = 0;
      if (samples.length >= 2) {
        const dt = (samples[samples.length - 1].t - samples[0].t) / 1000;
        if (dt > 0.002) vel = (samples[samples.length - 1].x - samples[0].x) / dt;
      }
      const projected = currentX + projectVelocity(vel, 0.99);
      const shouldClose = projected < -width * 0.42 || currentX < -width * 0.36;

      if (shouldClose) {
        activeSpring = animateSpring({
          from: currentX,
          to: -width - 12,
          velocity: Math.min(vel, -320),
          damping: 1.0,
          response: 0.28,
          onUpdate: (x) => { sidebar.style.transform = `translate3d(${x}px, 0, 0)`; },
          onComplete: () => {
            activeSpring = null;
            app.removeAttribute('data-mobile-nav');
            const mobileBtn = qs('[data-mobile-menu]');
            if (mobileBtn) mobileBtn.setAttribute('aria-expanded', 'false');
            resetSidebar();
          },
        });
      } else {
        activeSpring = animateSpring({
          from: currentX,
          to: 0,
          velocity: vel,
          damping: 0.82,
          response: 0.32,
          onUpdate: (x) => { sidebar.style.transform = `translate3d(${x}px, 0, 0)`; },
          onComplete: () => {
            activeSpring = null;
            resetSidebar();
          },
        });
      }
    };

    sidebar.addEventListener('pointerup', endSidebar);
    sidebar.addEventListener('pointercancel', endSidebar);
  }
}

function initModuleKitPrimitives() {
  /* Quantity Stepper */
  document.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;

    const decBtn = t.closest('[data-qty-dec]');
    const incBtn = t.closest('[data-qty-inc]');
    if (decBtn || incBtn) {
      const wrap = (decBtn || incBtn).closest('.w-stepper-input');
      const input = wrap ? qs('[data-qty-value]', wrap) : null;
      if (!input) return;
      const min = Number(input.getAttribute('min') || 0);
      const max = Number(input.getAttribute('max') || 999);
      const cur = Number(input.value || min);
      const next = decBtn ? Math.max(min, cur - 1) : Math.min(max, cur + 1);
      input.value = String(next);
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }

    /* Star Rating */
    const starBtn = t.closest('[data-rating-star]');
    if (starBtn) {
      const group = starBtn.closest('.w-rating');
      const val = Number(starBtn.getAttribute('data-rating-star') || 0);
      if (group) {
        qsa('[data-rating-star]', group).forEach((s) => {
          const sv = Number(s.getAttribute('data-rating-star') || 0);
          const active = sv <= val;
          s.setAttribute('data-active', String(active));
          s.setAttribute('aria-pressed', String(sv === val));
        });
        const out = qs('[data-rating-output]', group.parentElement || group);
        if (out) out.textContent = `${val} / 5`;
      }
      return;
    }

    /* Expandable Tree-Table */
    const treeToggle = t.closest('[data-tree-toggle]');
    if (treeToggle) {
      const id = treeToggle.getAttribute('data-tree-toggle');
      const expanded = treeToggle.getAttribute('aria-expanded') === 'true';
      const next = !expanded;
      treeToggle.setAttribute('aria-expanded', String(next));
      qsa(`[data-tree-parent="${id}"]`).forEach((row) => {
        row.hidden = !next;
      });
      return;
    }

    /* Approval Chain Demo */
    const approvalBtn = t.closest('[data-approval-action]');
    if (approvalBtn) {
      const action = approvalBtn.getAttribute('data-approval-action');
      const chain = approvalBtn.closest('.w-card, .w-soft-panel, section')?.querySelector('.w-approval-chain') || qs('#demo-approval-chain');
      if (!chain) return;
      const nodes = qsa('.w-approval-node', chain);
      if (action === 'reset') {
        nodes.forEach((n, idx) => {
          n.setAttribute('data-state', idx === 0 ? 'done' : idx === 1 ? 'current' : 'pending');
        });
        showToast('Approval chain reset');
      } else {
        const curIdx = nodes.findIndex((n) => n.getAttribute('data-state') === 'current');
        if (curIdx >= 0) {
          nodes[curIdx].setAttribute('data-state', 'done');
          if (nodes[curIdx + 1]) nodes[curIdx + 1].setAttribute('data-state', 'current');
          showToast('Stage approved');
        } else {
          showToast('All stages already approved', { variant: 'success' });
        }
      }
      return;
    }

    /* Chat Quick-Reply */
    const quickReply = t.closest('[data-chat-quick]');
    if (quickReply) {
      const thread = qs('#demo-chat-thread');
      const msg = quickReply.getAttribute('data-chat-quick');
      if (thread && msg) {
        appendChatBubble(thread, msg, 'out', 'Just now');
      }
      return;
    }

    /* POS Demo Cart */
    const posAdd = t.closest('[data-pos-add]');
    if (posAdd || t.closest('[data-pos-clear]')) {
      const cart = qs('#commerce-pos-cart') || qs('#demo-pos-cart');
      if (!cart) return;
      const isCommerce = cart.id === 'commerce-pos-cart';
      const list = qs(isCommerce ? '#pos-items' : '#demo-pos-items', cart);
      const subEl = qs(isCommerce ? '#pos-sub' : '#demo-pos-sub', cart);
      const taxEl = qs(isCommerce ? '#pos-tax' : '#demo-pos-tax', cart);
      const totEl = qs(isCommerce ? '#pos-total' : '#demo-pos-total', cart);
      if (!list || !subEl || !taxEl || !totEl) return;

      if (t.closest('[data-pos-clear]')) {
        list.innerHTML = '';
        subEl.textContent = '$0.00';
        taxEl.textContent = '$0.00';
        totEl.textContent = '$0.00';
        showToast('Cart cleared');
        return;
      }

      const name = posAdd.getAttribute('data-pos-add') || 'Item';
      const price = Number(posAdd.getAttribute('data-pos-price') || 0);
      let row = qs(`[data-cart-item="${name}"]`, list);
      if (row) {
        const q = Number(row.getAttribute('data-qty') || 1) + 1;
        row.setAttribute('data-qty', String(q));
        const lbl = qs('[data-cart-qty]', row);
        if (lbl) lbl.textContent = `${q}x`;
      } else {
        row = document.createElement('div');
        row.className = 'w-cart-row';
        row.setAttribute('data-cart-item', name);
        row.setAttribute('data-price', String(price));
        row.setAttribute('data-qty', '1');
        row.innerHTML = `<span><strong data-cart-qty>1x</strong> ${escapeHtml(name)}</span><span>$${price.toFixed(2)}</span>`;
        list.appendChild(row);
      }

      let sub = 0;
      qsa('[data-cart-item]', list).forEach((r) => {
        sub += Number(r.getAttribute('data-price') || 0) * Number(r.getAttribute('data-qty') || 1);
      });
      const tax = sub * 0.11;
      const tot = sub + tax;
      subEl.textContent = `$${sub.toFixed(2)}`;
      taxEl.textContent = `$${tax.toFixed(2)}`;
      totEl.textContent = `$${tot.toFixed(2)}`;
      return;
    }

    /* Signature & e-Meterai Stamp */
    const signBox = t.closest('[data-sign-stamp]');
    if (signBox) {
      const signed = signBox.getAttribute('data-signed') === 'true';
      const next = !signed;
      signBox.setAttribute('data-signed', String(next));
      signBox.setAttribute('aria-pressed', String(next));
      const status = qs('[data-sign-status]', signBox);
      if (status) status.textContent = next ? 'Signed · 22:55 UTC' : 'Click to sign';
      showToast(next ? 'Signature applied' : 'Signature cleared');
      return;
    }

    /* Kit Category Filter */
    const kitFilter = t.closest('[data-kit-filter]');
    if (kitFilter) {
      const cat = kitFilter.getAttribute('data-kit-filter') || 'all';
      applyKitFilter(cat);
      if (window.location.hash && cat === 'all' && typeof history.replaceState === 'function') {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    }
  });

  function applyKitFilter(cat) {
    const resolved = cat || 'all';
    qsa('[data-kit-filter]').forEach((b) => {
      b.setAttribute('aria-pressed', String((b.getAttribute('data-kit-filter') || 'all') === resolved));
    });
    qsa('.w-kit-section').forEach((sec) => {
      sec.hidden = resolved !== 'all' && sec.getAttribute('data-kit-cat') !== resolved;
    });
  }

  function syncKitFromHash(scrollTarget = false) {
    if (!qs('[data-kit-filter]')) return;
    const hash = window.location.hash;
    if (!hash) {
      applyKitFilter('all');
      return;
    }
    const target = qs(hash);
    const sec = target?.closest('.w-kit-section');
    if (sec) {
      const cat = sec.getAttribute('data-kit-cat') || 'all';
      applyKitFilter(cat);
      if (scrollTarget && target) {
        window.requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
      }
    }
  }
  syncKitFromHash(true);
  window.addEventListener('hashchange', () => syncKitFromHash(true));

  /* Password Strength Meter */
  document.addEventListener('input', (e) => {
    const inp = e.target instanceof HTMLInputElement ? e.target.closest('[data-strength-input]') : null;
    if (!inp) return;
    const val = inp.value || '';
    let score = 0;
    if (val.length >= 6) score++;
    if (val.length >= 10) score++;
    if (/[A-Z]/.test(val) && /[0-9]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;
    const meter = qs('[data-strength-meter]', inp.closest('.w-field') || document);
    const label = qs('[data-strength-label]', inp.closest('.w-field') || document);
    if (meter) meter.setAttribute('data-score', String(score));
    if (label) {
      const labels = ['Empty', 'Weak', 'Fair', 'Good', 'Strong'];
      label.textContent = labels[score] || 'Empty';
    }
  });

  /* Demo Chat Composer */
  qs('#demo-chat-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = qs('#demo-chat-input');
    const thread = qs('#demo-chat-thread');
    const val = inp?.value.trim();
    if (!val || !thread) return;
    appendChatBubble(thread, val, 'out', 'Just now');
    inp.value = '';
  });
}

function appendChatBubble(thread, text, dir = 'out', meta = '') {
  const b = document.createElement('div');
  b.className = 'w-chat-bubble';
  b.setAttribute('data-dir', dir);
  const p = document.createElement('p');
  p.textContent = text;
  b.appendChild(p);
  if (meta) {
    const hint = document.createElement('span');
    hint.className = 'w-hint';
    hint.textContent = meta;
    b.appendChild(hint);
  }
  thread.appendChild(b);
  thread.scrollTop = thread.scrollHeight;
}

function initFinanceModules() {
  document.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;

    /* Module Page Band Tabs */
    const modTab = t.closest('[data-mod-tab]');
    if (modTab) {
      const tablist = modTab.closest('[role="tablist"]');
      const targetId = modTab.getAttribute('aria-controls');
      if (!tablist || !targetId) return;
      qsa('[data-mod-tab]', tablist).forEach((btn) => {
        btn.setAttribute('aria-selected', String(btn === modTab));
      });
      const main = tablist.closest('.w-main') || document;
      qsa('[data-mod-panel]', main).forEach((panel) => {
        panel.hidden = panel.id !== targetId;
      });
      return;
    }

    /* Accounting handlers live in velo-enterprise.js */

    /* Tax: e-Faktur Filter & Approve */
    const taxFilter = t.closest('[data-tax-filter]');
    if (taxFilter) {
      const filter = taxFilter.getAttribute('data-tax-filter') || 'all';
      qsa('[data-tax-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === taxFilter)));
      qsa('#tax-efaktur-body tr').forEach((row) => {
        row.hidden = filter !== 'all' && row.getAttribute('data-tax-status') !== filter;
      });
      return;
    }

    const taxApprove = t.closest('[data-tax-approve]');
    if (taxApprove) {
      const row = taxApprove.closest('tr');
      if (!row) return;
      row.setAttribute('data-tax-status', 'approved');
      const pill = qs('.w-status-pill', row);
      if (pill) {
        pill.setAttribute('data-tint', 'mint');
        pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Approved</span>';
      }
      const cell = taxApprove.parentElement;
      if (cell) {
        cell.innerHTML = '<button type="button" class="w-row-action" data-demo-toast="e-Faktur PDF downloaded">PDF</button>';
      }
      showToast('e-Faktur approved', { variant: 'success' });
      return;
    }

    /* Expense: Filter, Approve & Card Freeze */
    const expFilter = t.closest('[data-exp-filter]');
    if (expFilter) {
      const filter = expFilter.getAttribute('data-exp-filter') || 'all';
      qsa('[data-exp-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === expFilter)));
      qsa('#exp-claims-body tr').forEach((row) => {
        const cat = row.getAttribute('data-exp-cat');
        const st = row.getAttribute('data-exp-status');
        row.hidden = filter !== 'all' && (filter === 'pending' ? st !== 'pending' : cat !== filter);
      });
      return;
    }

    const expApprove = t.closest('[data-exp-approve]');
    if (expApprove) {
      const row = expApprove.closest('tr');
      if (!row) return;
      row.setAttribute('data-exp-status', 'approved');
      const pill = qs('.w-status-pill', row);
      if (pill) {
        pill.setAttribute('data-tint', 'mint');
        pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Approved</span>';
      }
      const cell = expApprove.parentElement;
      if (cell) {
        cell.innerHTML = '<button type="button" class="w-row-action" data-demo-toast="Receipt opened">Receipt</button>';
      }
      const cnt = qs('#exp-pending-count');
      if (cnt) cnt.textContent = String(qsa('#exp-claims-body tr[data-exp-status="pending"]').length);
      showToast('Claim approved for payout', { variant: 'success' });
      return;
    }

    const freezeBtn = t.closest('[data-card-freeze]');
    if (freezeBtn) {
      const card = freezeBtn.closest('.w-corp-card');
      if (!card) return;
      const frozen = card.getAttribute('data-frozen') === 'true';
      const next = !frozen;
      card.setAttribute('data-frozen', String(next));
      freezeBtn.textContent = next ? 'Unfreeze Card' : 'Freeze Card';
      const stateLabel = qs('div:first-child span', card);
      if (stateLabel) stateLabel.textContent = next ? 'Frozen' : 'Active';
      showToast(next ? 'Corporate card frozen' : 'Corporate card unfrozen');
    }
  });

  /* Accounting #form-journal handler lives in velo-enterprise.js */

  /* Tax: e-Faktur Live 11% VAT & Submit */
  const taxForm = qs('#form-efaktur');
  if (taxForm) {
    taxForm.noValidate = true;
    const dppIn = qs('#efaktur-dpp', taxForm);
    const vatOut = qs('#efaktur-vat-preview', taxForm);
    dppIn?.addEventListener('input', () => {
      const vat = Math.max(0, Number(dppIn.value || 0)) * 0.11;
      if (vatOut) vatOut.textContent = `$${vat.toFixed(2)}`;
    });
    taxForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const party = qs('#efaktur-party', taxForm)?.value.trim() || 'PT Mitra Baru';
      const dpp = Math.max(1, Number(dppIn?.value || 0));
      const vat = dpp * 0.11;
      const tbody = qs('#tax-efaktur-body');
      if (tbody) {
        const tr = document.createElement('tr');
        tr.setAttribute('data-tax-status', 'pending');
        tr.innerHTML = `<td class="w-tabular">010.004-26.88210415</td><th scope="row">${escapeHtml(party)}</th><td class="w-col-num w-tabular">$${dpp.toFixed(2)}</td><td class="w-col-num w-tabular">$${vat.toFixed(2)}</td><td><span class="w-status-pill" data-tint="amber"><span class="w-status-dot" aria-hidden="true"></span><span>Pending</span></span></td><td><button type="button" class="w-btn w-btn-primary w-btn-sm" data-tax-approve>Approve</button></td>`;
        tbody.prepend(tr);
      }
      closeDialogSafely(taxForm.closest('dialog'));
      taxForm.reset();
      showToast('e-Faktur created', { variant: 'success' });
    });
  }

  /* Expense: Claim Submit */
  const expForm = qs('#form-expense');
  if (expForm) {
    expForm.noValidate = true;
    expForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const merch = qs('#exp-merchant', expForm)?.value.trim() || 'Merchant';
      const cat = qs('#exp-cat', expForm)?.value || 'travel';
      const amt = Math.max(1, Number(qs('#exp-amount', expForm)?.value || 0)).toFixed(2);
      const tbody = qs('#exp-claims-body');
      if (tbody) {
        const tr = document.createElement('tr');
        tr.setAttribute('data-exp-cat', cat);
        tr.setAttribute('data-exp-status', 'pending');
        tr.innerHTML = `<td>Brooklyn Simmons</td><th scope="row">${escapeHtml(merch)}</th><td>${escapeHtml(cat === 'software' ? 'Software' : 'Travel')}</td><td class="w-col-num w-tabular">$${amt}</td><td><span class="w-status-pill" data-tint="amber"><span class="w-status-dot" aria-hidden="true"></span><span>Pending</span></span></td><td><button type="button" class="w-btn w-btn-primary w-btn-sm" data-exp-approve>Approve</button></td>`;
        tbody.prepend(tr);
      }
      const cnt = qs('#exp-pending-count');
      if (cnt) cnt.textContent = String(qsa('#exp-claims-body tr[data-exp-status="pending"]').length);
      closeDialogSafely(expForm.closest('dialog'));
      expForm.reset();
      showToast('Expense claim submitted', { variant: 'success' });
    });
  }
}

function initPeopleSalesModules() {
  document.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;

    /* HR: Clock-In Toggle */
    const clockBtn = t.closest('[data-hr-clock]');
    if (clockBtn) {
      const pill = qs('#hr-clock-status');
      const clockedIn = clockBtn.getAttribute('data-clocked') === 'true';
      const next = !clockedIn;
      clockBtn.setAttribute('data-clocked', String(next));
      clockBtn.textContent = next ? 'Clock Out' : 'Clock In';
      if (pill) {
        pill.setAttribute('data-tint', next ? 'mint' : 'amber');
        pill.innerHTML = `<span class="w-status-dot" aria-hidden="true"></span><span>${next ? 'Clocked In' : 'Clocked Out'}</span>`;
      }
      showToast(next ? 'Clocked in at 09:00' : 'Clocked out');
      return;
    }

    /* HR: Attendance Filter */
    const hrFilter = t.closest('[data-hr-filter]');
    if (hrFilter) {
      const filter = hrFilter.getAttribute('data-hr-filter') || 'all';
      qsa('[data-hr-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === hrFilter)));
      qsa('#hr-att-body tr').forEach((row) => {
        row.hidden = filter !== 'all' && row.getAttribute('data-hr-status') !== filter;
      });
      return;
    }

    /* HR: Approve Leave */
    const leaveApprove = t.closest('[data-hr-leave-approve]');
    if (leaveApprove) {
      const row = leaveApprove.closest('tr');
      if (!row) return;
      row.setAttribute('data-leave-status', 'approved');
      const pill = qs('.w-status-pill', row);
      if (pill) {
        pill.setAttribute('data-tint', 'mint');
        pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Approved</span>';
      }
      if (leaveApprove.parentElement) {
        leaveApprove.parentElement.innerHTML = '<button type="button" class="w-row-action" data-demo-toast="Leave record opened">View</button>';
      }
      const cnt = qs('#hr-leave-count');
      if (cnt) cnt.textContent = String(qsa('#hr-leave-body tr[data-leave-status="pending"]').length);
      showToast('Leave request approved', { variant: 'success' });
      return;
    }

    /* CRM: Switch Thread & Quick Reply */
    const crmThread = t.closest('[data-crm-thread]');
    if (crmThread) {
      qsa('[data-crm-thread]').forEach((b) => b.setAttribute('aria-current', String(b === crmThread)));
      const heading = qs('#crm-active-contact');
      if (heading) heading.textContent = crmThread.getAttribute('data-crm-thread') || 'Conversation';
      return;
    }

    const crmQuick = t.closest('[data-crm-quick]');
    if (crmQuick) {
      const thread = qs('#crm-chat-thread');
      const msg = crmQuick.getAttribute('data-crm-quick');
      if (thread && msg) {
        const b = document.createElement('div');
        b.className = 'w-chat-bubble';
        b.setAttribute('data-dir', 'out');
        b.textContent = msg;
        thread.appendChild(b);
        thread.scrollTop = thread.scrollHeight;
      }
      return;
    }

    /* CRM: Deal Filter & Mark Won */
    const crmStage = t.closest('[data-crm-stage]');
    if (crmStage) {
      const stage = crmStage.getAttribute('data-crm-stage') || 'all';
      qsa('[data-crm-stage]').forEach((b) => b.setAttribute('aria-pressed', String(b === crmStage)));
      qsa('#crm-deals-body tr').forEach((row) => {
        row.hidden = stage !== 'all' && row.getAttribute('data-deal-stage') !== stage;
      });
      return;
    }

    const crmAdvance = t.closest('[data-crm-advance]');
    if (crmAdvance) {
      const row = crmAdvance.closest('tr');
      if (!row) return;
      row.setAttribute('data-deal-stage', 'won');
      const pill = qs('.w-status-pill', row);
      if (pill) {
        pill.setAttribute('data-tint', 'mint');
        pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Won</span>';
      }
      if (crmAdvance.parentElement) {
        crmAdvance.parentElement.innerHTML = '<span class="w-card-sub">Closed Won</span>';
      }
      showToast('Deal marked Won', { variant: 'success' });
      return;
    }

    /* Commerce: Catalog Filter, Checkout & SKU Restock */
    const posCat = t.closest('[data-pos-cat]');
    if (posCat) {
      const cat = posCat.getAttribute('data-pos-cat') || 'all';
      qsa('[data-pos-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b === posCat)));
      qsa('[data-tile-cat]').forEach((tile) => {
        tile.hidden = cat !== 'all' && tile.getAttribute('data-tile-cat') !== cat;
      });
      return;
    }

    const checkoutBtn = t.closest('[data-pos-checkout]');
    if (checkoutBtn) {
      const tot = qs('#pos-total')?.textContent || '$0.00';
      if (tot === '$0.00') {
        showToast('Add an item to cart first', { variant: 'warning' });
        return;
      }
      const ordersEl = qs('#pos-orders-count');
      const nextOrd = (Number(ordersEl?.textContent || 42) || 42) + 1;
      if (ordersEl) ordersEl.textContent = String(nextOrd);
      const receipt = qs('#pos-receipt-preview');
      if (receipt) {
        receipt.innerHTML = `<strong>VELO POS #00${nextOrd}</strong><span>Paid ${escapeHtml(tot)} &middot; Tax 11% incl.</span>`;
      }
      const list = qs('#pos-items');
      if (list) list.innerHTML = '';
      if (qs('#pos-sub')) qs('#pos-sub').textContent = '$0.00';
      if (qs('#pos-tax')) qs('#pos-tax').textContent = '$0.00';
      if (qs('#pos-total')) qs('#pos-total').textContent = '$0.00';
      showToast(`Order #00${nextOrd} completed (${tot})`, { variant: 'success' });
      return;
    }

    const restockBtn = t.closest('[data-sku-restock]');
    if (restockBtn) {
      const row = restockBtn.closest('tr');
      const qtyEl = row ? qs('[data-stock-qty]', row) : null;
      if (qtyEl) {
        qtyEl.textContent = String((Number(qtyEl.textContent || 0) || 0) + 10);
        showToast('Added +10 units to SKU');
      }
    }
  });

  /* HR: Leave Modal Submit */
  const leaveForm = qs('#form-leave');
  if (leaveForm) {
    leaveForm.noValidate = true;
    leaveForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const emp = qs('#leave-emp', leaveForm)?.value.trim() || 'Employee';
      const type = qs('#leave-type', leaveForm)?.value || 'Annual Leave';
      const days = qs('#leave-days', leaveForm)?.value || '1';
      const tbody = qs('#hr-leave-body');
      if (tbody) {
        const tr = document.createElement('tr');
        tr.setAttribute('data-leave-status', 'pending');
        tr.innerHTML = `<th scope="row">${escapeHtml(emp)}</th><td>${escapeHtml(type)}</td><td class="w-col-num w-tabular">${escapeHtml(days)}</td><td><span class="w-status-pill" data-tint="amber"><span class="w-status-dot" aria-hidden="true"></span><span>Pending</span></span></td><td><button type="button" class="w-btn w-btn-primary w-btn-sm" data-hr-leave-approve>Approve</button></td>`;
        tbody.prepend(tr);
      }
      const cnt = qs('#hr-leave-count');
      if (cnt) cnt.textContent = String(qsa('#hr-leave-body tr[data-leave-status="pending"]').length);
      closeDialogSafely(leaveForm.closest('dialog'));
      showToast('Leave request submitted', { variant: 'success' });
    });
  }

  /* CRM: Reply & Deal Modals */
  const crmReplyForm = qs('#form-crm-reply');
  if (crmReplyForm) {
    crmReplyForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = qs('#crm-reply-input', crmReplyForm);
      const thread = qs('#crm-chat-thread');
      const msg = inp?.value.trim();
      if (!msg || !thread) return;
      const b = document.createElement('div');
      b.className = 'w-chat-bubble';
      b.setAttribute('data-dir', 'out');
      b.textContent = msg;
      thread.appendChild(b);
      thread.scrollTop = thread.scrollHeight;
      inp.value = '';
    });
  }

  const dealForm = qs('#form-deal');
  if (dealForm) {
    dealForm.noValidate = true;
    dealForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = qs('#deal-name', dealForm)?.value.trim() || 'New Deal';
      const acc = qs('#deal-account', dealForm)?.value.trim() || 'Account';
      const val = Number(qs('#deal-value', dealForm)?.value || 0).toLocaleString('en-US');
      const tbody = qs('#crm-deals-body');
      if (tbody) {
        const tr = document.createElement('tr');
        tr.setAttribute('data-deal-stage', 'qualified');
        tr.innerHTML = `<th scope="row">${escapeHtml(name)}</th><td>${escapeHtml(acc)}</td><td class="w-col-num w-tabular">$${val}</td><td><span class="w-status-pill" data-tint="amber"><span class="w-status-dot" aria-hidden="true"></span><span>Qualified</span></span></td><td><button type="button" class="w-btn w-btn-primary w-btn-sm" data-crm-advance>Mark Won</button></td>`;
        tbody.prepend(tr);
      }
      closeDialogSafely(dealForm.closest('dialog'));
      dealForm.reset();
      showToast('Deal added to pipeline', { variant: 'success' });
    });
  }

  /* Commerce: Restock Modal */
  const restockForm = qs('#form-restock');
  if (restockForm) {
    restockForm.noValidate = true;
    restockForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const sku = qs('#restock-sku', restockForm)?.value.trim() || 'SKU Item';
      const outlet = qs('#restock-outlet', restockForm)?.value.trim() || 'Jakarta HQ';
      const qty = qs('#restock-qty', restockForm)?.value || '10';
      const tbody = qs('#pos-stock-body');
      if (tbody) {
        const tr = document.createElement('tr');
        tr.innerHTML = `<th scope="row">${escapeHtml(sku)}</th><td>${escapeHtml(outlet)}</td><td class="w-col-num w-tabular" data-stock-qty>${escapeHtml(qty)}</td><td><button type="button" class="w-btn w-btn-secondary w-btn-sm" data-sku-restock>+10</button></td>`;
        tbody.prepend(tr);
      }
      closeDialogSafely(restockForm.closest('dialog'));
      restockForm.reset();
      showToast('SKU restocked', { variant: 'success' });
    });
  }
}

function initOperationsModules() {
  document.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;

    /* Sign: Vault Filter */
    const signFilter = t.closest('[data-sign-filter]');
    if (signFilter) {
      const filter = signFilter.getAttribute('data-sign-filter') || 'all';
      qsa('[data-sign-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === signFilter)));
      qsa('#sign-vault-body tr').forEach((row) => {
        row.hidden = filter !== 'all' && row.getAttribute('data-sign-status') !== filter;
      });
      return;
    }

    /* Sign: Mark Document Signed */
    const signComplete = t.closest('[data-sign-complete]');
    if (signComplete) {
      const row = signComplete.closest('tr');
      if (!row) return;
      row.setAttribute('data-sign-status', 'signed');
      const pill = qs('.w-status-pill', row);
      if (pill) {
        pill.setAttribute('data-tint', 'mint');
        pill.innerHTML = '<span class="w-status-dot" aria-hidden="true"></span><span>Signed</span>';
      }
      if (signComplete.parentElement) {
        signComplete.parentElement.innerHTML = '<button type="button" class="w-row-action" data-demo-toast="Signed PDF downloaded">PDF</button>';
      }
      const pendEl = qs('#sign-pending-count');
      if (pendEl) pendEl.textContent = String(qsa('#sign-vault-body tr[data-sign-status="pending"]').length);
      const compEl = qs('#sign-completed-count');
      if (compEl) compEl.textContent = String((Number(compEl.textContent || 38) || 38) + 1);
      showToast('Document signed & sealed', { variant: 'success' });
      return;
    }

    /* Sign: Peruri e-Meterai Toggle */
    const meteraiBtn = t.closest('[data-meterai-stamp]');
    if (meteraiBtn) {
      const stamped = meteraiBtn.getAttribute('data-stamped') === 'true';
      const next = !stamped;
      meteraiBtn.setAttribute('data-stamped', String(next));
      meteraiBtn.setAttribute('aria-pressed', String(next));
      const status = qs('[data-meterai-status]', meteraiBtn);
      if (status) status.textContent = next ? 'Stamped · SN-992014' : 'Click to affix stamp';
      const quotaEl = qs('#sign-meterai-quota');
      if (quotaEl) {
        const cur = Number(quotaEl.textContent || 42) || 42;
        quotaEl.textContent = String(next ? Math.max(0, cur - 1) : cur + 1);
      }
      showToast(next ? 'Peruri e-Meterai affixed' : 'e-Meterai stamp removed', { variant: next ? 'success' : 'normal' });
      return;
    }

    /* Workplace: Interactive Room Slot Reserve */
    const roomSlot = t.closest('[data-room-slot]');
    if (roomSlot) {
      const sel = roomSlot.getAttribute('data-selected') === 'true';
      const next = !sel;
      roomSlot.setAttribute('data-selected', String(next));
      roomSlot.setAttribute('aria-pressed', String(next));
      const slotTime = roomSlot.getAttribute('data-room-slot') || '';
      const sub = qs('span', roomSlot);
      if (sub) sub.textContent = next ? 'Reserved' : 'Available';
      showToast(next ? `Slot ${slotTime} reserved` : `Slot ${slotTime} released`);
      return;
    }

    /* Workplace: Workflow Rule Toggle */
    const wfToggle = t.closest('[data-wf-toggle]');
    if (wfToggle) {
      const rule = wfToggle.closest('.w-workflow-rule');
      if (!rule) return;
      const enabled = rule.getAttribute('data-enabled') === 'true';
      const next = !enabled;
      rule.setAttribute('data-enabled', String(next));
      wfToggle.setAttribute('aria-pressed', String(next));
      wfToggle.textContent = next ? 'Enabled' : 'Paused';
      wfToggle.className = next ? 'w-btn w-btn-secondary w-btn-sm' : 'w-btn w-btn-ghost w-btn-sm';
      const activeEl = qs('#wp-rules-active');
      if (activeEl) activeEl.textContent = String(qsa('#wp-rules-list .w-workflow-rule[data-enabled="true"]').length);
      showToast(next ? 'Automation rule enabled' : 'Automation rule paused');
      return;
    }

    /* Workplace: Add Pipeline Step */
    const wfAddStep = t.closest('[data-wf-add-step]');
    if (wfAddStep) {
      const steps = qs('#wp-pipeline-steps');
      if (!steps) return;
      const idx = qsa('.w-workflow-step', steps).length + 1;
      const step = document.createElement('div');
      step.className = 'w-workflow-step';
      step.setAttribute('data-step-type', 'action');
      step.innerHTML = `<span class="w-label">${idx}. Action</span><strong>Archive to Vault</strong><span class="w-card-sub">Notify Audit Log</span>`;
      steps.appendChild(step);
      showToast(`Step ${idx} added to pipeline`);
      return;
    }

    /* Workplace: Append Custom Form Field */
    const addFieldBtn = t.closest('[data-form-add-field]');
    if (addFieldBtn) {
      const preview = qs('#wp-form-preview');
      if (!preview) return;
      const kind = addFieldBtn.getAttribute('data-form-add-field') || 'text';
      const uid = `wp-dyn-${qsa('.w-field', preview).length + 1}`;
      const wrap = document.createElement('div');
      wrap.className = 'w-field';
      if (kind === 'currency') {
        wrap.innerHTML = `<label for="${uid}" class="w-label">Amount (IDR)</label><div class="w-input-affix"><span class="w-affix-addon">Rp</span><input id="${uid}" class="w-input w-tabular" type="text" placeholder="0"></div>`;
      } else if (kind === 'date') {
        wrap.innerHTML = `<label for="${uid}" class="w-label">Target Date</label><input id="${uid}" class="w-input" type="date" value="2026-12-15">`;
      } else if (kind === 'select') {
        wrap.innerHTML = `<label for="${uid}" class="w-label">Approver</label><select id="${uid}" class="w-select"><option>Finance Director</option><option>Ops Lead</option></select>`;
      } else {
        wrap.innerHTML = `<label for="${uid}" class="w-label">Justification Note</label><input id="${uid}" class="w-input" type="text" placeholder="Optional details">`;
      }
      preview.appendChild(wrap);
      showToast(`Added ${kind} field to form`);
    }
  });

  /* Sign: Request Signature Modal Submit */
  const signForm = qs('#form-sign-request');
  if (signForm) {
    signForm.noValidate = true;
    signForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = qs('#sign-doc-title', signForm)?.value.trim() || 'Agreement Document';
      const opt = qs('#sign-meterai-opt', signForm)?.value || 'e-Meterai';
      const tbody = qs('#sign-vault-body');
      if (tbody) {
        const nextNum = 115 + qsa('tr', tbody).length;
        const tr = document.createElement('tr');
        tr.setAttribute('data-sign-status', 'pending');
        tr.innerHTML = `<td class="w-tabular">DOC-2026-${nextNum}</td><th scope="row">${escapeHtml(title)}</th><td class="w-tabular">0 / 2</td><td><span class="w-tag" data-tint="${opt === 'e-Meterai' ? 'blue' : 'lilac'}">${escapeHtml(opt)}</span></td><td><span class="w-status-pill" data-tint="amber"><span class="w-status-dot" aria-hidden="true"></span><span>Pending</span></span></td><td><button type="button" class="w-btn w-btn-primary w-btn-sm" data-sign-complete>Sign Now</button></td>`;
        tbody.prepend(tr);
      }
      const pendEl = qs('#sign-pending-count');
      if (pendEl) pendEl.textContent = String(qsa('#sign-vault-body tr[data-sign-status="pending"]').length);
      closeDialogSafely(signForm.closest('dialog'));
      signForm.reset();
      showToast('Signature request dispatched', { variant: 'success' });
    });
  }

  /* Workplace: Book Room Modal Submit */
  const bookForm = qs('#form-book-room');
  if (bookForm) {
    bookForm.noValidate = true;
    bookForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const room = qs('#wp-room-name', bookForm)?.value || 'Boardroom Alpha';
      const time = qs('#wp-room-time', bookForm)?.value.trim() || '16:00 - 17:00';
      const host = qs('#wp-room-host', bookForm)?.value.trim() || 'Brooklyn Simmons';
      const tbody = qs('#wp-bookings-body');
      if (tbody) {
        const tr = document.createElement('tr');
        tr.innerHTML = `<th scope="row">${escapeHtml(room)}</th><td class="w-tabular">${escapeHtml(time)}</td><td>${escapeHtml(host)}</td><td><span class="w-status-pill" data-tint="mint"><span class="w-status-dot" aria-hidden="true"></span><span>Confirmed</span></span></td>`;
        tbody.prepend(tr);
      }
      const cnt = qs('#wp-bookings-count');
      if (cnt) cnt.textContent = String((Number(cnt.textContent || 14) || 14) + 1);
      closeDialogSafely(bookForm.closest('dialog'));
      bookForm.reset();
      showToast('Room reservation confirmed', { variant: 'success' });
    });
  }
}

function initShortcutBadges() {
  const platform = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '';
  const isApple = /Mac|iPhone|iPad|iPod/i.test(platform);
  const shortcutLabel = isApple ? '\u2318 K' : 'Ctrl K';
  qsa('[data-open-cmdk] .w-kbd').forEach((el) => {
    el.textContent = shortcutLabel;
  });
}

function initBrandMarquee() {
  const copy = qs('.w-brand-copy');
  if (!copy) return;
  const items = qsa('.w-brand-name, .w-brand-sub', copy);
  const measure = () => {
    const boxWidth = copy.clientWidth;
    if (boxWidth <= 0) return;
    items.forEach((el) => {
      const overflowPx = Math.ceil(el.scrollWidth - boxWidth);
      if (overflowPx > 1) {
        el.setAttribute('data-marquee', 'true');
        el.style.setProperty('--marquee-shift', `-${overflowPx}px`);
        if (!el.getAttribute('title')) el.setAttribute('title', el.textContent?.trim() || '');
      } else {
        el.removeAttribute('data-marquee');
        el.style.removeProperty('--marquee-shift');
      }
    });
  };
  measure();
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(measure);
    ro.observe(copy);
  }
}

function initDataVizInteractions() {
  /* Scrubbable KPI Sparklines */
  qsa('[data-spark-scrub]').forEach((wrap) => {
    const rawPts = (wrap.getAttribute('data-spark-points') || '')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => !Number.isNaN(n));
    if (!rawPts.length) return;
    const min = Math.min(...rawPts);
    const max = Math.max(...rawPts);
    const span = max - min || 1;
    const coords = rawPts.map((val, idx) => ({
      x: rawPts.length === 1 ? 120 : Number(((idx / (rawPts.length - 1)) * 240).toFixed(1)),
      y: Number((42 - ((val - min) / span) * 34).toFixed(1)),
      val,
    }));
    const card = wrap.closest('.w-kpi-spark');
    const readout = card ? qs('[data-spark-readout]', card) : null;
    const defaultChip = readout?.getAttribute('data-spark-default') || readout?.textContent || '';
    const dot = qs('.w-spark-dot', wrap);
    let activeIdx = null;

    const renderIdx = (idx) => {
      activeIdx = idx;
      const pt = idx !== null ? coords[idx] : null;
      if (dot) {
        if (pt) {
          dot.setAttribute('cx', String(pt.x));
          dot.setAttribute('cy', String(pt.y));
          dot.setAttribute('r', '4');
        } else {
          const last = coords[coords.length - 1];
          dot.setAttribute('cx', String(last.x));
          dot.setAttribute('cy', String(last.y));
          dot.setAttribute('r', '2.5');
        }
      }
      if (readout) {
        readout.textContent = pt ? `Point ${idx + 1}: ${pt.val}` : defaultChip;
      }
    };

    wrap.addEventListener('pointermove', (e) => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      renderIdx(Math.round(ratio * (coords.length - 1)));
    });
    wrap.addEventListener('pointerleave', () => renderIdx(null));
    wrap.addEventListener('focus', () => {
      if (activeIdx === null) renderIdx(coords.length - 1);
    });
    wrap.addEventListener('blur', () => renderIdx(null));
    wrap.addEventListener('keydown', (e) => {
      const cur = activeIdx ?? coords.length - 1;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        renderIdx(Math.min(coords.length - 1, cur + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        renderIdx(Math.max(0, cur - 1));
      }
    });
  });

  /* Interactive Donut Charts */
  qsa('[data-donut-interactive]').forEach((wrap) => {
    const segs = qsa('[data-donut-seg]', wrap);
    const rows = qsa('[data-donut-key]', wrap);
    const centerVal = qs('[data-donut-center-val]', wrap);
    const centerLabel = qs('[data-donut-center-label]', wrap);
    const defaultVal = centerVal?.getAttribute('data-default-val') || centerVal?.textContent || '';
    const defaultLabel = centerLabel?.getAttribute('data-default-label') || centerLabel?.textContent || '';
    let lockedKey = null;

    const renderKey = (key) => {
      const active = key || lockedKey;
      segs.forEach((s) => {
        const k = s.getAttribute('data-donut-seg');
        s.setAttribute('stroke-width', active === k ? '6.5' : '5');
        s.style.opacity = active && active !== k ? '0.45' : '1';
      });
      rows.forEach((r) => {
        const k = r.getAttribute('data-donut-key');
        r.setAttribute('aria-pressed', String(active === k));
      });
      const activeRow = active ? rows.find((r) => r.getAttribute('data-donut-key') === active) : null;
      if (centerVal) {
        centerVal.textContent = activeRow ? (activeRow.getAttribute('data-donut-pct') || defaultVal) : defaultVal;
      }
      if (centerLabel) {
        centerLabel.textContent = activeRow ? (activeRow.getAttribute('data-donut-label') || defaultLabel) : defaultLabel;
      }
    };

    const bind = (el, keyAttr) => {
      const key = el.getAttribute(keyAttr);
      el.addEventListener('mouseenter', () => renderKey(key));
      el.addEventListener('mouseleave', () => renderKey(null));
      el.addEventListener('click', () => {
        lockedKey = lockedKey === key ? null : key;
        renderKey(null);
      });
    };
    segs.forEach((s) => bind(s, 'data-donut-seg'));
    rows.forEach((r) => bind(r, 'data-donut-key'));
  });

  /* Clickable Flow Nodes */
  document.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    const node = t?.closest('[data-flow-node]');
    if (node) {
      const grid = node.closest('.w-flow-grid, .w-inline-row');
      if (grid) {
        qsa('[data-flow-node]', grid).forEach((n) => n.removeAttribute('aria-current'));
        node.setAttribute('aria-current', 'step');
      }
      return;
    }

    const unsavedToggle = t?.closest('[data-unsaved-toggle]');
    if (unsavedToggle) {
      const barId = unsavedToggle.getAttribute('data-unsaved-toggle');
      const bar = barId ? document.getElementById(barId) : null;
      if (!bar) return;
      const visible = bar.getAttribute('data-visible') === 'true';
      const next = !visible;
      bar.setAttribute('data-visible', String(next));
      unsavedToggle.setAttribute('aria-pressed', String(next));
      const label = unsavedToggle.querySelector('[data-unsaved-toggle-label]');
      if (label) label.textContent = next ? 'Hide Unsaved Bar' : 'Show Unsaved Bar';
      else unsavedToggle.textContent = next ? 'Hide Unsaved Bar' : 'Show Unsaved Bar';
      return;
    }

    const unsavedDiscard = t?.closest('[data-unsaved-discard]');
    if (unsavedDiscard) {
      const barId = unsavedDiscard.getAttribute('data-unsaved-discard');
      const bar = barId ? document.getElementById(barId) : null;
      bar?.setAttribute('data-visible', 'false');
      qsa(`[data-unsaved-toggle="${barId}"]`).forEach((b) => {
        b.setAttribute('aria-pressed', 'false');
        b.textContent = 'Show Unsaved Bar';
      });
      showToast('Sample changes discarded');
      return;
    }

    const unsavedSave = t?.closest('[data-unsaved-save]');
    if (unsavedSave) {
      const barId = unsavedSave.getAttribute('data-unsaved-save');
      const bar = barId ? document.getElementById(barId) : null;
      bar?.setAttribute('data-visible', 'false');
      qsa(`[data-unsaved-toggle="${barId}"]`).forEach((b) => {
        b.setAttribute('aria-pressed', 'false');
        b.textContent = 'Show Unsaved Bar';
      });
      showToast('Sample changes saved', { variant: 'success' });
    }
  });

  /* Reusable Accessible VeloTabs ([data-velo-tabs]) */
  qsa('[data-velo-tabs]').forEach((wrap) => {
    const tabs = qsa('[role="tab"]', wrap);
    const panels = qsa('[data-velo-tab-panel]', wrap);
    const activate = (tab, moveFocus = false) => {
      const key = tab.getAttribute('data-velo-tab');
      tabs.forEach((t) => {
        const active = t === tab;
        t.setAttribute('aria-selected', String(active));
        t.setAttribute('tabindex', active ? '0' : '-1');
      });
      panels.forEach((p) => {
        p.hidden = p.getAttribute('data-velo-tab-panel') !== key;
      });
      if (moveFocus) tab.focus();
    };
    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => activate(tab, false));
      tab.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        const next = tabs[(idx + delta + tabs.length) % tabs.length];
        if (next) activate(next, true);
      });
    });
  });
}

function boot() {
  ensureToastRegion();
  window.veloI18n?.init();
  initPreferences();
  initShortcutBadges();
  initBrandMarquee();
  initScrollChrome();
  initSidebar();
  initFluidDrawers();
  initWorkspaceSwitcher();
  initDialogsAndPopovers();
  initCommandPalette();
  initInteractiveProgress();
  initBoard();
  initKanbanDragDrop();
  initRecordsTable();
  initSettings();
  initEnterpriseSettings();
  initOverview();
  initAuth();
  initPlayground();
  initEnterprisePrimitives();
  initDataVizInteractions();
  initCalendarPage();
  initErrorStatesPage();
  initActivitiesPage();
  initCopyButtons();
  initModuleKitPrimitives();
  initFinanceModules();
  initPeopleSalesModules();
  initOperationsModules();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

window.velo = {
  showToast,
  closeDialogSafely,
  openDialog,
  setTheme: applyTheme,
  setSurface: applySurface,
  setSidebarColor: applySidebarColor,
  setDensity: applyDensity,
  copyText,
  i18n: window.veloI18n,
  spring: {
    animateSpring,
    projectVelocity,
    rubberband,
  },
};
})();
