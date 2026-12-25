// Real HTTP + isolated MongoDB: payload sizes, icon delivery and compatible response fields.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { randomInt } = require('node:crypto');
require('reflect-metadata');
const mongoose = require('mongoose');
const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const { MongooseModule } = require('@nestjs/mongoose');
const { ProductsModule } = require('../dist/modules/products/products.module');
const { CategoriesModule } = require('../dist/modules/categories/categories.module');
const { DatabaseModule } = require('../dist/database/database.module');
const { TransformInterceptor } = require('../dist/common/interceptors/transform.interceptor');
const { ProductSchema } = require('../dist/database/schemas/product.schema');
const { CategorySchema } = require('../dist/database/schemas/category.schema');
const { migrateCategoryIcons } = require('../scripts/migrate-category-icons.cjs');

const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'giftory-catalog-perf-'));
const port = randomInt(35000, 45000);
const uri = `mongodb://127.0.0.1:${port}/catalog_perf`;
const proc = spawn(process.env.MONGOD_BINARY || 'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe', [
  '--dbpath', directory, '--port', String(port), '--bind_ip', '127.0.0.1', '--logpath', path.join(directory, 'mongo.log'),
], { windowsHide: true, stdio: 'ignore' });
let spawnError, connection, app;
proc.on('error', error => { spawnError = error; });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

(async () => {
  for (let i = 0; i < 40; i++) {
    if (spawnError) throw spawnError;
    const candidate = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 300 });
    try { connection = await candidate.asPromise(); break; }
    catch { await candidate.close(); await sleep(100); }
  }
  assert.ok(connection, 'Isolated MongoDB did not start');
  const Category = connection.model('Category', CategorySchema);
  const Product = connection.model('Product', ProductSchema);

  // Same shape as the deployed catalog: six ~450 KB PNG data URLs plus two hosted icons.
  const image = require('node:crypto').randomBytes(450_000);
  const inline = `data:image/png;base64,${image.toString('base64')}`;
  const hosted = 'https://res.cloudinary.com/demo/image/upload/v1/icon.png';
  const categories = await Category.create(Array.from({ length: 8 }, (_, i) => ({
    name: `Danh mục ${i}`, slug: `danh-muc-${i}`, order: i, emoji: i < 6 ? inline : hosted,
  })));
  const hidden = await Category.create({ name: 'Ẩn', slug: 'an', isActive: false, emoji: inline });
  await Product.create(Array.from({ length: 5 }, (_, i) => ({
    name: `Quà ${i}`, slug: `qua-${i}`, description: 'Mô tả', price: 1000 + i, salePrice: 900, category: categories[0]._id,
    images: ['one', 'two'], stock: 3, specs: [{ key: 'Chất liệu', value: 'Gỗ' }],
    variants: [{ name: 'Đỏ', price: 1000, stock: 3, image: 'variant' }],
    customConfig: { frontBlankImage: inline.slice(0, 50_000) },
  })));

  class PerfModule {}
  Module({ imports: [MongooseModule.forRoot(uri), DatabaseModule, ProductsModule, CategoriesModule] })(PerfModule);
  app = await NestFactory.create(PerfModule, { logger: ['error'] });
  app.setGlobalPrefix('api');
  app.useGlobalInterceptors(new TransformInterceptor());
  await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${app.getHttpServer().address().port}/api`;
  const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const get = async endpoint => {
    const times = [];
    let text;
    for (let i = 0; i < 15; i++) {
      const start = performance.now();
      const response = await fetch(`${base}/${endpoint}`);
      assert.equal(response.status, 200, endpoint);
      text = await response.text();
      times.push(performance.now() - start);
    }
    console.log(`${endpoint}: ${Buffer.byteLength(text)} bytes, median ${median(times).toFixed(1)} ms`);
    return { bytes: Buffer.byteLength(text), data: JSON.parse(text).data };
  };

  const list = await get('categories');
  const detail = await get('products/slug/qua-0');
  await get('products?view=catalog&limit=12&sort=popular');
  const byId = await get(`products/${detail.data._id}`);
  if (process.argv.includes('--measure')) return;

  assert.ok(list.bytes < 5_000, 'category list never embeds image data');
  assert.deepEqual(list.data.map(item => item.slug), categories.map(item => item.slug), 'order preserved');
  assert.equal(list.data[7].emoji, hosted, 'hosted icons are unchanged');
  assert.ok(list.data.every(item => !('hasInlineIcon' in item)));
  const iconUrl = list.data[0].emoji;
  assert.ok(iconUrl.startsWith(`${base}/categories/${categories[0]._id}/icon?v=`), 'icon URL is absolute');
  const proxied = await (await fetch(`${base}/categories`, { headers: { 'x-forwarded-proto': 'https' } })).json();
  assert.ok(proxied.data[0].emoji.startsWith('https://'), 'no mixed content behind the TLS proxy');

  const icon = await fetch(iconUrl);
  assert.equal(icon.headers.get('content-type'), 'image/png');
  assert.match(icon.headers.get('cache-control'), /immutable/);
  assert.ok(Buffer.from(await icon.arrayBuffer()).equals(image), 'icon bytes are identical');
  for (const id of [hidden._id, categories[7]._id, new mongoose.Types.ObjectId(), 'bad-id']) {
    assert.equal((await fetch(`${base}/categories/${id}/icon`)).status, 404);
  }
  await sleep(5);
  categories[0].name = 'Đổi tên';
  await categories[0].save();
  assert.notEqual((await (await fetch(`${base}/categories`)).json()).data[0].emoji, iconUrl, 'edits produce a new URL');

  assert.ok(detail.bytes < 60_000, 'detail excludes the category icon payload');
  assert.deepEqual([detail.data.category.name, detail.data.category.slug], ['Danh mục 0', 'danh-muc-0']);
  assert.ok(detail.data.customConfig && detail.data.variants.length && detail.data.specs.length, 'main product stays complete');
  assert.ok(byId.data.customConfig, 'Studio keeps its configuration');
  assert.equal(byId.data.category.emoji, undefined);

  const before = await Category.findById(categories[1]._id).lean();
  const dry = await migrateCategoryIcons(connection);
  assert.equal(dry.candidates.length, 7);
  assert.equal((await Category.findById(categories[1]._id).lean()).emoji, before.emoji, 'dry run writes nothing');
  let backup;
  const applied = await migrateCategoryIcons(connection, {
    apply: true, backup: async rows => { backup = rows; },
    upload: async row => { if (row.slug === 'danh-muc-2') throw new Error('Offline'); return hosted; },
  });
  assert.equal(backup.length, 7);
  assert.equal(applied.migrated, 6);
  assert.equal(applied.failed.length, 1);
  assert.equal((await Category.findById(categories[1]._id).lean()).emoji, hosted);
  assert.equal((await Category.findById(categories[2]._id).lean()).emoji, inline, 'failed upload keeps the original');
  console.log('PASS catalog payloads, icon caching, product detail and icon migration');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  await app?.close();
  await connection?.close();
  if (proc.exitCode === null && !spawnError) { proc.kill(); await new Promise(resolve => proc.once('exit', resolve)); }
  fs.rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});
