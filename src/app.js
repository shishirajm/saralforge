document.documentElement.classList.add('has-js');

const root = document.documentElement;
let storedTheme = null;
try { storedTheme = localStorage.getItem('saral-theme'); } catch { /* Storage may be blocked. */ }
root.dataset.theme = storedTheme || 'dark';

const themeButton = document.querySelector('[data-theme-toggle]');
const themeColour = document.querySelector('meta[name="theme-color"]');
themeButton?.setAttribute('aria-label', 'Light theme');
function syncThemeButton(theme) {
  themeButton?.setAttribute('aria-pressed', String(theme === 'light'));
  themeColour?.setAttribute('content', theme === 'dark' ? '#0f1315' : '#f7f5fc');
}
syncThemeButton(root.dataset.theme);
themeButton?.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try { localStorage.setItem('saral-theme', next); } catch { /* The theme still works for this page. */ }
  syncThemeButton(next);
});

const menuButton = document.querySelector('[data-menu-toggle]');
const menu = document.querySelector('[data-menu]');
const obscuredByMenu = document.querySelectorAll('main, .site-footer');
const mobileMenu = window.matchMedia('(max-width: 64rem)');

const navScrim = document.createElement('div');
navScrim.className = 'nav-scrim';
navScrim.setAttribute('aria-hidden', 'true');
document.body.appendChild(navScrim);
navScrim.addEventListener('click', () => closeMenu());

function setMenuOpen(open) {
  menuButton?.setAttribute('aria-expanded', String(open));
  menu?.classList.toggle('is-open', open);
  navScrim.classList.toggle('is-open', open);
  obscuredByMenu.forEach((node) => { node.inert = open; });
}

function closeMenu(restoreFocus = false) {
  setMenuOpen(false);
  if (restoreFocus) menuButton?.focus();
}

menuButton?.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') === 'true';
  setMenuOpen(!open);
});

menu?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => closeMenu()));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuButton?.getAttribute('aria-expanded') === 'true') closeMenu(true);
});
mobileMenu.addEventListener('change', (event) => {
  if (!event.matches) closeMenu();
});

const progress = document.querySelector('[data-scroll-progress]');
function updateProgress() {
  if (!progress) return;
  const available = document.documentElement.scrollHeight - window.innerHeight;
  const value = available > 0 ? Math.min(1, window.scrollY / available) : 0;
  progress.style.transform = `scaleX(${value})`;
}
updateProgress();
window.addEventListener('scroll', updateProgress, { passive: true });

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const growthFields = document.querySelectorAll('[data-growth-field]');
if (reducedMotion || !('IntersectionObserver' in window)) {
  document.querySelectorAll('[data-reveal]').forEach((item) => item.classList.add('is-visible'));
  document.querySelectorAll('[data-tangle]').forEach((item) => item.classList.add('is-active'));
  growthFields.forEach((item) => item.classList.add('is-growth-active'));
} else {
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: .12 });
  document.querySelectorAll('[data-reveal]').forEach((item) => revealObserver.observe(item));

  const tangleObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => entry.target.classList.toggle('is-active', entry.isIntersecting));
  }, { threshold: .35 });
  document.querySelectorAll('[data-tangle]').forEach((item) => tangleObserver.observe(item));

  const growthObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-growth-active');
        growthObserver.unobserve(entry.target);
      }
    });
  }, { threshold: .4 });
  growthFields.forEach((item) => growthObserver.observe(item));
}

document.querySelectorAll('[data-year]').forEach((node) => { node.textContent = new Date().getFullYear(); });

const CONTACT_EMAIL = 'forgesaral+root@gmail.com';
const projectForm = document.querySelector('[data-project-form]');

function buildBriefMailto({ name, email, business, need, timing, stack, summary }) {
  const subject = `Project brief from ${name}`;
  const bodyLines = [
    summary,
    '',
    `Business or team: ${business || 'Not provided'}`,
    `Help needed: ${need || 'Not provided'}`,
    `Timing: ${timing || 'Not provided'}`,
    `Built with / hosted on: ${stack || 'Not provided'}`,
    `Reply-to email: ${email}`
  ];
  const params = new URLSearchParams({ subject, body: bodyLines.join('\n') });
  return `mailto:${CONTACT_EMAIL}?${params.toString().replace(/\+/g, '%20')}`;
}

function showFormErrors(errors) {
  ['name', 'email', 'summary'].forEach((fieldName) => {
    const field = projectForm.elements[fieldName];
    const error = document.getElementById(`${fieldName}-error`);
    const message = errors[fieldName] || '';
    field?.setAttribute('aria-invalid', String(Boolean(message)));
    if (error) error.textContent = message;
  });
}

function submitProjectBrief(event) {
  event.preventDefault();

  const name = projectForm.elements.name;
  const email = projectForm.elements.email;
  const summary = projectForm.elements.summary;
  const website = projectForm.elements.website;
  const status = projectForm.querySelector('[data-form-status]');

  if (website.value) {
    status.classList.add('is-success');
    status.textContent = `Opening your email app, addressed to ${CONTACT_EMAIL}. Send it from there to reach us.`;
    return;
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const errors = {
    name: name.value.trim() ? '' : 'Add your name.',
    email: emailPattern.test(email.value.trim()) ? '' : 'Add a valid email address.',
    summary: summary.value.trim().length >= 24 ? '' : 'Add a little more detail (at least 24 characters).'
  };

  showFormErrors(errors);

  const firstInvalid = Object.keys(errors).find((fieldName) => errors[fieldName]);
  if (firstInvalid) {
    status.classList.remove('is-success');
    status.textContent = 'Check the highlighted fields.';
    projectForm.elements[firstInvalid].focus();
    return;
  }

  window.location.href = buildBriefMailto({
    name: name.value.trim(),
    email: email.value.trim(),
    business: projectForm.elements.business.value.trim(),
    need: projectForm.elements.need.value,
    timing: projectForm.elements.timing.value,
    stack: projectForm.elements.stack.value.trim(),
    summary: summary.value.trim()
  });
  status.classList.add('is-success');
  status.textContent = `Opening your email app, addressed to ${CONTACT_EMAIL}. Send it from there to reach us.`;
}

if (projectForm) {
  projectForm.addEventListener('submit', submitProjectBrief);
  projectForm.querySelectorAll('input, select, textarea, button').forEach((control) => { control.disabled = false; });
  document.querySelector('[data-js-required-hint]')?.remove();
  const requestedNeed = new URL(window.location.href).searchParams.get('need');
  const needOption = [...(projectForm.elements.need?.options || [])].find((option) => option.dataset.key && option.dataset.key === requestedNeed);
  if (needOption) needOption.selected = true;
}
