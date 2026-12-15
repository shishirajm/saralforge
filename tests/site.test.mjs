import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { access, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { generatedPages, loadGuides } from '../scripts/guides.mjs';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(projectRoot, 'src');
const htmlFiles = (await readdir(src)).filter((file) => file.endsWith('.html')).sort();

test('every HTML page has one H1 and essential metadata', async () => {
  for (const file of htmlFiles) {
    const html = await readFile(path.join(src, file), 'utf8');
    assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1, `${file} should have one H1`);
    assert.match(html, /<meta name="description" content="[^"]+">/, `${file} needs a description`);
    assert.match(html, /<title>[^<]+<\/title>/, `${file} needs a title`);
  }
});

test('public metadata uses the owned domain', async () => {
  const checked = htmlFiles.filter((file) => file !== '404.html');
  for (const file of checked) {
    const html = await readFile(path.join(src, file), 'utf8');
    assert.doesNotMatch(html, /https:\/\/sarallabs\.com/, `${file} uses the superseded domain`);
    assert.match(html, /https:\/\/saralforge\.com/, `${file} needs saralforge.com metadata`);
  }
});

test('local file references resolve', async () => {
  const referencePattern = /(?:href|src)="([^"]+)"/g;
  const generated = new Set(generatedPages(await loadGuides()).keys());
  for (const file of htmlFiles) {
    const html = await readFile(path.join(src, file), 'utf8');
    for (const [, reference] of html.matchAll(referencePattern)) {
      if (/^(?:https?:|#|mailto:|tel:)/.test(reference)) continue;
      const relative = reference.split('#')[0].split('?')[0];
      if (!relative) continue;
      if (generated.has(relative.replace(/^\//, ''))) continue;
      const target = path.resolve(src, relative.replace(/^\//, ''));
      await assert.doesNotReject(access(target), `${file}: missing ${reference}`);
    }
  }
});

test('safe form behaviour remains explicit', async () => {
  const start = await readFile(path.join(src, 'start.html'), 'utf8');
  const app = await readFile(path.join(src, 'app.js'), 'utf8');
  assert.match(start, /needs JavaScript to enable/);
  assert.match(start, /type="submit" disabled/);
  assert.match(app, /mailto:\$\{CONTACT_EMAIL\}/);
  assert.match(app, /if \(website\.value\)/);
  assert.match(app, /querySelectorAll\('input, select, textarea, button'\).*disabled = false/);
});

test('unpublished pages stay non-indexed and public pages stay indexable', async () => {
  const unpublished = ['404.html', 'products.html'];
  for (const file of htmlFiles) {
    const html = await readFile(path.join(src, file), 'utf8');
    if (unpublished.includes(file)) {
      assert.match(html, /noindex, nofollow/, `${file} must stay non-indexed`);
    } else {
      assert.doesNotMatch(html, /noindex, nofollow/, `${file} should be indexable in production`);
    }
  }
  const robots = await readFile(path.join(src, 'robots.txt'), 'utf8');
  assert.doesNotMatch(robots, /^Disallow:\s*\/\s*$/m, 'robots.txt should not block the whole site');
  assert.match(robots, /^Disallow:\s*\/products\.html\s*$/m);
});

test('builds protect the preview while leaving approved production pages indexable', async () => {
  const temporary = await mkdtemp(path.join(tmpdir(), 'saral-forge-build-'));
  try {
    for (const target of ['preview', 'production']) {
      const output = path.join(temporary, target);
      execFileSync(process.execPath, [path.join(projectRoot, 'scripts/build.mjs')], {
        env: { ...process.env, SARAL_BUILD_TARGET: target, SARAL_BUILD_OUTPUT: output }
      });
      const home = await readFile(path.join(output, 'index.html'), 'utf8');
      const unpublished = await readFile(path.join(output, 'products.html'), 'utf8');
      const robots = await readFile(path.join(output, 'robots.txt'), 'utf8');
      assert.match(unpublished, /noindex, nofollow/);
      if (target === 'preview') {
        assert.match(home, /<meta name="robots" content="noindex, nofollow">/);
        assert.match(robots, /^Disallow:\s*\/$/m);
      } else {
        assert.doesNotMatch(home, /noindex, nofollow/);
        assert.doesNotMatch(robots, /^Disallow:\s*\/$/m);
        assert.match(robots, /^Disallow:\s*\/products\.html$/m);
      }
    }
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});

test('the hero growth line waits until its artwork enters the viewport', async () => {
  const index = await readFile(path.join(src, 'index.html'), 'utf8');
  const app = await readFile(path.join(src, 'app.js'), 'utf8');
  const styles = await readFile(path.join(src, 'styles.css'), 'utf8');

  assert.match(index, /<svg[^>]*data-growth-field/);
  assert.match(app, /querySelectorAll\('\[data-growth-field\]'\)/);
  assert.match(app, /classList\.add\('is-growth-active'\)/);
  assert.match(styles, /\.has-js \.growth-line\s*\{[^}]*stroke-dashoffset:\s*1/);
  assert.match(styles, /\.has-js \.growth-field\.is-growth-active \.growth-line\s*\{[^}]*animation:\s*draw-line/);
});

test('hosting config applies the required security headers', async () => {
  const config = JSON.parse(await readFile(path.join(projectRoot, 'firebase.json'), 'utf8'));
  const globalHeaders = config.hosting.headers.find(({ source }) => source === '**').headers;
  const names = new Set(globalHeaders.map(({ key }) => key.toLowerCase()));
  assert.ok(names.has('content-security-policy'));
  assert.ok(names.has('strict-transport-security'));
  assert.ok(names.has('x-content-type-options'));
  assert.ok(names.has('referrer-policy'));
  const csp = globalHeaders.find(({ key }) => key === 'Content-Security-Policy').value;
  for (const file of ['index.html', 'services.html']) {
    const html = await readFile(path.join(src, file), 'utf8');
    const jsonLd = html.match(/<script type="application\/ld\+json">(.*)<\/script>/)?.[1];
    assert.ok(jsonLd, `${file} should contain JSON-LD`);
    const hash = createHash('sha256').update(jsonLd).digest('base64');
    assert.match(csp, new RegExp(`'sha256-${hash.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`));
  }
  assert.ok(Array.isArray(config.hosting.predeploy));
  assert.ok(config.hosting.predeploy.includes('npm run build'));
});

test('delivered client websites are shown as real work, not illustrations', async () => {
  const clients = ['https://www.macprecitecindia.com/', 'https://drive2door.com.au/'];
  for (const file of ['index.html', 'work.html']) {
    const html = await readFile(path.join(src, file), 'utf8');
    for (const url of clients) {
      assert.ok(html.includes(`href="${url}"`), `${file} should link to ${url}`);
    }
    assert.doesNotMatch(html, /Illustrative workflow|Evidence pending approval/, `${file} still labels delivered work as illustrative`);
  }
});

test('the home hero leads with the offer and shows delivered proof', async () => {
  const html = await readFile(path.join(src, 'index.html'), 'utf8');
  const hero = html.slice(html.indexOf('<section class="hero'), html.indexOf('</section>'));
  assert.match(hero, /<h1>[\s\S]*Build it well[\s\S]*Keep it running[\s\S]*<\/h1>/, 'H1 covers building and keeping software running');
  assert.match(hero, /class="hero-lede">[^<]*websites[^<]*AI[^<]*apps/i, 'lede still names websites, AI and apps');
  assert.match(hero, /href="care\.html#review"/, 'hero offers a launch review to people who already built something');
  assert.ok(hero.includes('href="https://www.macprecitecindia.com/"') && hero.includes('href="https://drive2door.com.au/"'), 'hero links to delivered client sites');
  assert.doesNotMatch(html, /experience-proof/, 'unsupported "Proven" box removed');
  assert.ok((html.match(/Proven industry experience/gi) || []).length <= 1, 'experience phrase used at most once');
  assert.ok(html.indexOf('id="work"') < html.indexOf('id="services"'), 'proof comes before services');
});

test('every page shares the dedicated 1200 x 630 social image', async () => {
  const jpg = await readFile(path.join(src, 'assets', 'saral-forge-og.jpg'));
  let offset = 2;
  while (offset < jpg.length && !(jpg[offset] === 0xff && jpg[offset + 1] >= 0xc0 && jpg[offset + 1] <= 0xc2)) offset += 2 + jpg.readUInt16BE(offset + 2);
  assert.equal(jpg.readUInt16BE(offset + 7), 1200, 'share image width');
  assert.equal(jpg.readUInt16BE(offset + 5), 630, 'share image height');
  assert.ok(jpg.length < 150 * 1024, 'share image stays under 150 KB');
  const shell = await readFile(path.join(projectRoot, 'scripts', 'guides.mjs'), 'utf8');
  assert.match(shell, /SHARE_IMAGE = `\$\{SITE\}\/assets\/saral-forge-og\.jpg`/, 'generated guides use the share image');
  for (const file of htmlFiles.filter((name) => !['404.html'].includes(name))) {
    const html = await readFile(path.join(src, file), 'utf8');
    assert.match(html, /og:image" content="https:\/\/saralforge\.com\/assets\/saral-forge-og\.jpg"/, `${file} og:image`);
    assert.match(html, /twitter:image" content="https:\/\/saralforge\.com\/assets\/saral-forge-og\.jpg"/, `${file} twitter:image`);
  }
});

test('the project brief asks what is needed and when, and emails both', async () => {
  const start = await readFile(path.join(src, 'start.html'), 'utf8');
  const app = await readFile(path.join(src, 'app.js'), 'utf8');
  for (const id of ['need', 'timing']) {
    assert.match(start, new RegExp(`<label for="${id}">`), `${id} is labelled`);
    assert.match(start, new RegExp(`<select id="${id}" name="${id}"[^>]*disabled`), `${id} disabled until JS runs`);
  }
  assert.match(app, /Help needed: /);
  assert.match(app, /Timing: /);
});

test('each page has a single skip link', async () => {
  for (const file of htmlFiles) {
    const html = await readFile(path.join(src, file), 'utf8');
    assert.equal((html.match(/class="skip-link"/g) || []).length, 1, `${file} skip links`);
  }
});

test('launch and care offer is published with exact prices and response hours', async () => {
  const care = await readFile(path.join(src, 'care.html'), 'utf8');
  assert.match(care, /id="review"/);
  assert.match(care, /id="care-plan"/);
  assert.match(care, /A\$400/, 'Launch Safety Review price');
  assert.match(care, /from A\$100/, 'Care Plan entry price');
  assert.match(care, /exclude GST/, 'prices state GST treatment');
  assert.doesNotMatch(care, /A\$50\b/, 'superseded A$50 price is gone');
  assert.match(care, /within 1 hour/i);
  assert.match(care, /7am.9pm Sydney time/, 'response hours are stated');
  assert.match(care, /not a fix time|not a promise to fix/i, 'response promise is scoped');
  assert.match(care, /href="start\.html\?need=review"/);
  assert.match(care, /href="start\.html\?need=care"/);
  const home = await readFile(path.join(src, 'index.html'), 'utf8');
  assert.match(home, /href="care\.html"/);
  assert.ok(home.indexOf('id="work"') < home.indexOf('id="care"') && home.indexOf('id="care"') < home.indexOf('id="services"'), 'care offer follows proof');
  for (const file of htmlFiles.filter((name) => !['404.html', 'products.html'].includes(name))) {
    const html = await readFile(path.join(src, file), 'utf8');
    assert.match(html, /<nav class="site-nav"[^>]*>[\s\S]*?href="(?:\/)?care\.html"/, `${file} primary nav links to care`);
  }
  const shell = await readFile(path.join(projectRoot, 'scripts', 'guides.mjs'), 'utf8');
  assert.match(shell, /navLink\('\/care\.html'/, 'generated guides link to care');
  const sitemap = await readFile(path.join(src, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /<loc>https:\/\/saralforge\.com\/care\.html<\/loc>/);
});

test('services keep the #cloud anchor that guides link to, now as launch and care', async () => {
  const services = await readFile(path.join(src, 'services.html'), 'utf8');
  assert.match(services, /<article id="cloud"[\s\S]*?Launch safely and keep it running[\s\S]*?href="care\.html"/);
  assert.match(services, /Plan\. Build\. Launch\. Run\. Grow\./);
});

test('founder credibility uses approved facts only', async () => {
  const about = await readFile(path.join(src, 'about.html'), 'utf8');
  assert.match(about, /id="founder"/);
  assert.match(about, /Shishir Mallasandra/);
  assert.match(about, /18\+ years/);
  assert.match(about, /Commonwealth Bank/);
  assert.match(about, /ubank/);
  assert.match(about, /href="https:\/\/www\.linkedin\.com\/in\/shishira-mallasandra\/"/);
  for (const file of htmlFiles) {
    const html = await readFile(path.join(src, file), 'utf8');
    assert.doesNotMatch(html, /20\+? years/i, `${file}: unverified 20-year figure`);
    assert.doesNotMatch(html, /Bridgit/i, `${file}: current employer must not be named`);
    assert.doesNotMatch(html, /15% to 4%|8% |40% /, `${file}: employer metrics are not Saral Forge results`);
  }
});

test('the project brief covers reviews and maintenance and can be preselected', async () => {
  const start = await readFile(path.join(src, 'start.html'), 'utf8');
  const app = await readFile(path.join(src, 'app.js'), 'utf8');
  assert.match(start, /<option data-key="review">Review something I've already built<\/option>/);
  assert.match(start, /<option data-key="care">Ongoing maintenance and support<\/option>/);
  assert.match(start, /<label for="stack">/);
  assert.match(start, /<input id="stack" name="stack"[^>]*disabled/);
  assert.match(app, /Built with \/ hosted on: /);
  assert.match(app, /searchParams\.get\('need'\)/);
});
