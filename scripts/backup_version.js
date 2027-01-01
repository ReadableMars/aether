#!/usr/bin/env node
'use strict';

/**
 * PhonkBeat Marker — Zero-Dependency Lightweight Code Backup Utility
 * Zips ONLY extension code (index.html, CSXS/, css/, js/, jsx/, scripts/)
 * into ../_phonkbeat_backups/phonkbeat_<YYYYMMDD_HHMM>_<label>.zip,
 * auto-prunes to the latest 15 snapshots, and logs a 1-line summary to CHANGELOG.md.
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const EXT_ROOT = path.resolve(__dirname, '..');
const BACKUP_DIR = path.resolve(EXT_ROOT, '..', '_phonkbeat_backups');
const MAX_SNAPSHOTS = 15;

const INCLUDE_FILES = ['index.html'];
const INCLUDE_DIRS = ['CSXS', 'css', 'js', 'jsx', 'scripts'];

const EXCLUDED_DIRS = new Set(['node_modules', '_archive', '.git', '_phonkbeat_backups']);
const EXCLUDED_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tif', '.tiff', '.psd',
  '.mp4', '.mov', '.avi', '.mkv', '.webm', '.wav', '.mp3', '.aac', '.m4a', '.flac', '.ogg',
  '.aep', '.aet', '.zip', '.7z', '.rar', '.exe', '.dll', '.ffx'
]);

// Precompute CRC32 table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  return { dosDate, dosTime };
}

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.zipPath, 'utf8');
    const raw = entry.data;
    const compressed = zlib.deflateRawSync(raw, { level: 9 });
    const useDeflate = compressed.length < raw.length;
    const payload = useDeflate ? compressed : raw;
    const method = useDeflate ? 8 : 0;
    const crc = crc32(raw);
    const { dosDate, dosTime } = dosDateTime(entry.mtime);

    // Local file header (30 bytes + name)
    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);         // version needed
    lfh.writeUInt16LE(0x0800, 6);     // UTF-8 filename flag
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(dosTime, 10);
    lfh.writeUInt16LE(dosDate, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(payload.length, 18);
    lfh.writeUInt32LE(raw.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    localParts.push(lfh, nameBuf, payload);

    // Central directory header (46 bytes + name)
    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);         // version made by
    cdh.writeUInt16LE(20, 6);         // version needed
    cdh.writeUInt16LE(0x0800, 8);     // UTF-8 flag
    cdh.writeUInt16LE(method, 10);
    cdh.writeUInt16LE(dosTime, 12);
    cdh.writeUInt16LE(dosDate, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(payload.length, 20);
    cdh.writeUInt32LE(raw.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(offset, 42);

    centralParts.push(cdh, nameBuf);
    offset += lfh.length + nameBuf.length + payload.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function collectFiles() {
  const entries = [];

  function addFile(absPath) {
    const ext = path.extname(absPath).toLowerCase();
    const base = path.basename(absPath);
    if (EXCLUDED_EXTS.has(ext) || /^qa_.*\.png$/i.test(base)) return;
    const stat = fs.statSync(absPath);
    if (!stat.isFile()) return;
    const rel = path.relative(EXT_ROOT, absPath).split(path.sep).join('/');
    entries.push({
      zipPath: rel,
      data: fs.readFileSync(absPath),
      mtime: stat.mtime
    });
  }

  function walkDir(dirPath) {
    if (!fs.existsSync(dirPath)) return;
    const items = fs.readdirSync(dirPath, { withFileTypes: true });
    items.sort((a, b) => a.name.localeCompare(b.name));
    for (const item of items) {
      if (EXCLUDED_DIRS.has(item.name)) continue;
      const full = path.join(dirPath, item.name);
      if (item.isDirectory()) {
        walkDir(full);
      } else if (item.isFile()) {
        addFile(full);
      }
    }
  }

  for (const f of INCLUDE_FILES) {
    const full = path.join(EXT_ROOT, f);
    if (fs.existsSync(full)) addFile(full);
  }
  for (const d of INCLUDE_DIRS) {
    walkDir(path.join(EXT_ROOT, d));
  }

  return entries;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function main() {
  const rawLabel = (process.argv[2] || 'snapshot').trim();
  const safeLabel = rawLabel.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'snapshot';

  fs.mkdirSync(BACKUP_DIR, { recursive: true });

  const now = new Date();
  const stamp =
    now.getFullYear() +
    pad2(now.getMonth() + 1) +
    pad2(now.getDate()) +
    '_' +
    pad2(now.getHours()) +
    pad2(now.getMinutes());
  const isoLine =
    now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate()) +
    ' ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes());

  let fileName = `phonkbeat_${stamp}_${safeLabel}.zip`;
  let outPath = path.join(BACKUP_DIR, fileName);
  if (fs.existsSync(outPath)) {
    fileName = `phonkbeat_${stamp}${pad2(now.getSeconds())}_${safeLabel}.zip`;
    outPath = path.join(BACKUP_DIR, fileName);
  }

  const entries = collectFiles();
  const zipBuf = buildZip(entries);
  fs.writeFileSync(outPath, zipBuf);

  // Auto-prune snapshots beyond latest 15
  const existing = fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => /^phonkbeat_.*\.zip$/i.test(f))
    .map((f) => {
      const full = path.join(BACKUP_DIR, f);
      return { name: f, full, mtimeMs: fs.statSync(full).mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));

  const pruned = [];
  if (existing.length > MAX_SNAPSHOTS) {
    for (const old of existing.slice(MAX_SNAPSHOTS)) {
      try {
        fs.unlinkSync(old.full);
        pruned.push(old.name);
      } catch (_) {}
    }
  }

  const sizeKB = (zipBuf.length / 1024).toFixed(1);
  const changelogPath = path.join(BACKUP_DIR, 'CHANGELOG.md');
  if (!fs.existsSync(changelogPath)) {
    fs.writeFileSync(changelogPath, '# PhonkBeat Marker — Backup Snapshots\n\n', 'utf8');
  }
  const line = `- **${isoLine}** | \`${fileName}\` (${sizeKB} KB, ${entries.length} files) — ${rawLabel}\n`;
  fs.appendFileSync(changelogPath, line, 'utf8');

  console.log(JSON.stringify({
    ok: true,
    archive: outPath,
    fileName,
    sizeBytes: zipBuf.length,
    sizeKB: Number(sizeKB),
    fileCount: entries.length,
    prunedCount: pruned.length,
    changelog: changelogPath
  }, null, 2));
}

main();
