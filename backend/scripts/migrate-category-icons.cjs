// Moves category icons stored as data URLs in MongoDB to Cloudinary.
// Dry run by default; pass --apply to upload and update (a JSON backup is written first).
const fs = require('node:fs');
const path = require('node:path');
const { createConnection } = require('mongoose');

async function migrateCategoryIcons(connection, { apply = false, upload, backup } = {}) {
  const categories = connection.collection('categories');
  const inline = await categories.find({ emoji: /^data:image\// }, { projection: { name: 1, slug: 1, emoji: 1 } }).toArray();
  const report = {
    candidates: inline.map(({ name, emoji }) => ({ name, kilobytes: Math.round(emoji.length / 1024) })),
    migrated: 0,
    failed: [],
  };
  if (!apply || !inline.length) return report;
  await backup(inline);
  for (const category of inline) {
    try {
      const url = await upload(category);
      if (!/^https:\/\//.test(url || '')) throw new Error('Missing secure URL');
      // Matching the old value avoids overwriting an icon edited while this runs.
      const result = await categories.updateOne(
        { _id: category._id, emoji: category.emoji },
        { $set: { emoji: url, updatedAt: new Date() } },
      );
      report.migrated += result.modifiedCount;
    } catch (error) { report.failed.push({ name: category.name, reason: error.message }); }
  }
  return report;
}

module.exports = { migrateCategoryIcons };

if (require.main === module) {
  require('dotenv').config({ path: ['.env', '../.env'], quiet: true });
  (async () => {
    const apply = process.argv.includes('--apply');
    const { v2: cloudinary } = require('cloudinary');
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET, secure: true,
    });
    // No localhost fallback: say plainly when the target database is not configured.
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');
    const connection = await createConnection(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 }).asPromise();
    try {
      const report = await migrateCategoryIcons(connection, {
        apply,
        upload: async category => (await cloudinary.uploader.upload(category.emoji, { folder: 'giftory/categories', resource_type: 'image' })).secure_url,
        backup: async rows => {
          const file = path.resolve(`.category-icons-backup-${Date.now()}.json`);
          fs.writeFileSync(file, JSON.stringify(rows));
          console.log(`Backup: ${file}`);
        },
      });
      console.log(JSON.stringify({ apply, host: connection.host, database: connection.name, ...report }, null, 2));
      if (report.failed.length) process.exitCode = 1;
    } finally { await connection.close(); }
  })().catch(error => { console.error(error.message); process.exitCode = 1; });
}
