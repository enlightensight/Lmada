/**
 * Applies content patches to the CMS data: src/data/storedPages.json (live content)
 * and src/data/cdmoData.ts (factory defaults used by "reset page").
 *
 * Usage:  node scripts/cms_data_patch.mjs patch.json [--dry]
 *
 * patch.json is an array of operations, applied in order:
 *   { "page": "overview/quality", "op": "set",    "path": "sections[1].text", "value": "..." }
 *   { "page": "overview/quality", "op": "delete", "path": "sections[2].bullets" }
 *   { "page": "overview/quality", "op": "removeSection", "id": "sec-abc123" }
 *
 * Text-matched operations (work on data whose order differs, e.g. the server's own CMS data, and can run twice):
 *   { "page": "...", "op": "replaceText", "path": "faqs[0].question", "find": "old", "replace": "new" }
 *       path is a string or a list of strings; every occurrence of `find` is replaced
 *   { "page": "...", "op": "insertAfter", "path": "capabilities", "after": "existing item", "value": "new item" }
 *       ("after": null appends; nothing happens when the item is already there)
 *   { "page": "...", "op": "replaceItem", "path": "capabilities", "find": "whole old item", "replace": "new item" }
 *   { "page": "...", "op": "removeItem",  "path": "capabilities", "value": "item text" }
 *
 * "set" creates missing parent objects/arrays. Draft copies (draftContent) get the same change.
 * Shares the .cms-audit.lock with scripts/cms_e2e_audit.mjs so the two never interleave.
 *
 * Server use (scripts/deploy_cdmotest.mjs):  node cms_data_patch.mjs patch.json --store <storedPages.json>
 * changes only that file (no defaults).
 */
import fs from 'fs';
import path from 'path';

const file = process.argv[2];
const DRY = process.argv.includes('--dry');
const storeArg = process.argv.indexOf('--store');
const STORE_ONLY = storeArg > 0 ? process.argv[storeArg + 1] : '';
if (!file) { console.error('usage: node scripts/cms_data_patch.mjs patch.json [--dry] [--store storedPages.json]'); process.exit(1); }
const ops = JSON.parse(fs.readFileSync(file, 'utf-8'));

const LOCK = path.join(process.cwd(), '.cms-audit.lock');
for (let waited = 0; ; waited += 2) {
  try { fs.mkdirSync(LOCK); break; } catch {
    if (waited > 600) { console.error('Could not get .cms-audit.lock'); process.exit(2); }
    await new Promise((r) => setTimeout(r, 2000));
  }
}
process.on('exit', () => { try { fs.rmdirSync(LOCK); } catch {} });

const STORE = STORE_ONLY ? path.resolve(STORE_ONLY) : path.join(process.cwd(), 'src', 'data', 'storedPages.json');
const DEFAULTS = path.join(process.cwd(), 'src', 'data', 'cdmoData.ts');
const MARK = 'export const cdmoData: CDMOPage[] = ';

const stored = JSON.parse(fs.readFileSync(STORE, 'utf-8'));
const defaultsSrc = STORE_ONLY ? '' : fs.readFileSync(DEFAULTS, 'utf-8');
const dStart = defaultsSrc.indexOf(MARK) + MARK.length;
const dEnd = defaultsSrc.lastIndexOf('];') + 1;
const defaults = STORE_ONLY ? [] : JSON.parse(defaultsSrc.slice(dStart, dEnd));

const parsePath = (p) => p.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean).map((t) => (/^\d+$/.test(t) ? Number(t) : t));

function apply(target, op) {
  if (op.op === 'removeSection') {
    if (!Array.isArray(target.sections)) return 'no sections';
    const before = target.sections.length;
    target.sections = target.sections.filter((s) => s.id !== op.id);
    return before === target.sections.length ? `section ${op.id} not found` : null;
  }
  if (['replaceText', 'replaceItem', 'insertAfter', 'removeItem'].includes(op.op)) return applyText(target, op);
  const parts = parsePath(op.path);
  let node = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    if (node[k] == null) {
      if (op.op !== 'set') return `path ${op.path} not found`;
      node[k] = typeof parts[i + 1] === 'number' ? [] : {};
    }
    node = node[k];
  }
  const last = parts[parts.length - 1];
  if (op.op === 'set') { node[last] = op.value; return null; }
  if (op.op === 'delete') {
    if (!(last in node)) return `path ${op.path} not found`;
    if (Array.isArray(node)) node.splice(last, 1); else delete node[last];
    return null;
  }
  return `unknown op ${op.op}`;
}

function getAt(target, p) {
  let node = target;
  for (const k of parsePath(p)) { if (node == null) return undefined; node = node[k]; }
  return node;
}

function setAt(target, p, value) {
  const parts = parsePath(p);
  let node = target;
  for (const k of parts.slice(0, -1)) node = node[k];
  node[parts[parts.length - 1]] = value;
}

// Text-matched operations. Already-applied changes count as success, so a patch can run twice.
function applyText(target, op) {
  const value = getAt(target, op.path);
  if (op.op === 'replaceText') {
    const swap = (s) => (typeof s === 'string' ? s.split(op.find).join(op.replace) : s);
    const has = (s) => typeof s === 'string' && s.includes(op.find);
    // An empty `replace` removes text: once it is gone there is nothing left to check
    const done = (s) => typeof s === 'string' && (!op.replace || s.includes(op.replace));
    if (typeof value === 'string') {
      if (has(value)) { setAt(target, op.path, swap(value)); return null; }
      return done(value) ? null : `"${op.find}" not in ${op.path}`;
    }
    if (Array.isArray(value)) {
      if (value.some(has)) { setAt(target, op.path, value.map(swap)); return null; }
      return value.some(done) ? null : `"${op.find}" not in ${op.path}`;
    }
    return `path ${op.path} not found`;
  }
  if (!Array.isArray(value)) return `path ${op.path} is not a list`;
  if (op.op === 'replaceItem') {
    const i = value.indexOf(op.find);
    if (i >= 0) { value[i] = op.replace; return null; }
    return value.includes(op.replace) ? null : `"${op.find}" not in ${op.path}`;
  }
  if (op.op === 'removeItem') {
    const i = value.indexOf(op.value);
    if (i >= 0) value.splice(i, 1);
    return null;
  }
  // insertAfter
  if (value.includes(op.value)) return null;
  if (op.after == null) { value.push(op.value); return null; }
  const i = value.indexOf(op.after);
  if (i < 0) return `"${op.after}" not in ${op.path}`;
  value.splice(i + 1, 0, op.value);
  return null;
}

let failures = 0;
for (const op of ops) {
  const [category, ...rest] = op.page.split('/');
  const slug = rest.join('/');
  const find = (arr) => arr.find((p) => p.category === category && p.slug === slug);
  const s = find(stored);
  const d = find(defaults);
  if (!s) { console.log(`FAIL ${op.page}: page not in storedPages.json`); failures++; continue; }
  const errStored = apply(s, op);
  if (s.draftContent && Object.keys(s.draftContent).length) apply(s.draftContent, op);
  const errDefault = STORE_ONLY ? null : d ? apply(d, op) : 'no default record';
  const label = `${op.op} ${op.page} ${op.path || op.id}`;
  if (errStored) { console.log(`FAIL ${label}: ${errStored}`); failures++; }
  else console.log(`ok   ${label}${errDefault ? `   (defaults: ${errDefault})` : ''}`);
}

if (failures) { console.log(`${failures} operation(s) failed - nothing written.`); process.exit(1); }
if (DRY) { console.log('Dry run - nothing written.'); process.exit(0); }
fs.writeFileSync(STORE, JSON.stringify(stored, null, 2), 'utf-8');
if (!STORE_ONLY) fs.writeFileSync(DEFAULTS,defaultsSrc.slice(0, dStart) + JSON.stringify(defaults, null, 2) + defaultsSrc.slice(dEnd), 'utf-8');
console.log(`Applied ${ops.length} operation(s).`);
