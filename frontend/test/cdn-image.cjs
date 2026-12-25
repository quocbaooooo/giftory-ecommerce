const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/app/shared/pipes/cdn-image.pipe.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, experimentalDecorators: true },
}).outputText;
const loaded = { exports: {} };
new Function('require', 'module', 'exports', code)(() => ({ Pipe: () => target => target }), loaded, loaded.exports);
const { cdnImage, cdnSrcset } = loaded.exports;

const base = 'https://res.cloudinary.com/demo/image/upload/';
assert.equal(cdnImage(`${base}v12/giftory/a.png`, 640), `${base}f_auto,q_auto,c_limit,w_640/v12/giftory/a.png`);
assert.equal(cdnSrcset(`${base}v12/a.png`, [320, 640]),
  `${base}f_auto,q_auto,c_limit,w_320/v12/a.png 320w, ${base}f_auto,q_auto,c_limit,w_640/v12/a.png 640w`);
for (const url of [`${base}w_200/v12/a.png`, `${base}v12/a.svg`, `${base}v12/a.gif`, 'data:image/png;base64,AA==', '/logo.png', 'https://example.com/a.png', '', null, undefined]) {
  assert.equal(cdnImage(url, 640), url);
  assert.equal(cdnSrcset(url, [320]), null);
}

// Both deployments (repository root or frontend/) must cache hashed bundles and never answer them with index.html.
for (const file of ['../vercel.json', '../../vercel.json']) {
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, file), 'utf8'));
  const matches = (source, url) => new RegExp(`^${source}$`).test(url);
  const cache = url => config.headers.filter(rule => matches(rule.source, url)).map(rule => rule.headers[0].value).join();
  const rewritten = url => config.rewrites.some(rule => matches(rule.source, url));
  for (const url of ['/main-ANJBBUFY.js', '/chunk-VLFUP3SZ.js', '/styles-PIRFBK3K.css']) {
    assert.match(cache(url), /immutable/); assert.equal(rewritten(url), false);
  }
  for (const url of ['/', '/products', '/products/moc-khoa', '/orders/ABC', '/admin/products']) {
    assert.equal(cache(url), '', `${url} is always revalidated`); assert.equal(rewritten(url), true);
  }
  assert.doesNotMatch(cache('/logo-192.webp'), /immutable/);
}
console.log('CDN images: resizing, passthrough and static cache rules passed');
