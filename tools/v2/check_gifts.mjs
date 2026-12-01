import {readFileSync, readdirSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {SHOP_TYPE_META} from '../../js/shared/v2/shop_sim.js';
import {scanBrandText} from '../ci_brand_grep.mjs';

const root = new URL('../../', import.meta.url);
const readJson = relative => JSON.parse(readFileSync(new URL(relative, root), 'utf8'));
const schema = readJson('content/v2/gifts.schema.json');
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function checkSchema(value, rule, location, errors) {
  if (rule.type === 'object' && !isObject(value)) {
    errors.push(`${location}: expected object`);
    return;
  }
  if (rule.type === 'array' && !Array.isArray(value)) {
    errors.push(`${location}: expected array`);
    return;
  }
  if (rule.type === 'string' && typeof value !== 'string') {
    errors.push(`${location}: expected string`);
    return;
  }
  if (rule.type === 'integer' && !Number.isSafeInteger(value)) {
    errors.push(`${location}: expected finite integer`);
    return;
  }
  if (Object.hasOwn(rule, 'const') && value !== rule.const) errors.push(`${location}: expected ${JSON.stringify(rule.const)}`);
  if (rule.enum && !rule.enum.includes(value)) errors.push(`${location}: invalid value ${JSON.stringify(value)}`);
  if (typeof value === 'string') {
    if (rule.minLength !== undefined && [...value].length < rule.minLength) errors.push(`${location}: string too short`);
    if (rule.maxLength !== undefined && [...value].length > rule.maxLength) errors.push(`${location}: string too long`);
    if (rule.pattern && !new RegExp(rule.pattern, 'u').test(value)) errors.push(`${location}: invalid string format`);
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (rule.minimum !== undefined && value < rule.minimum) errors.push(`${location}: below minimum ${rule.minimum}`);
    if (rule.maximum !== undefined && value > rule.maximum) errors.push(`${location}: above maximum ${rule.maximum}`);
  }
  if (Array.isArray(value)) {
    if (rule.minItems !== undefined && value.length < rule.minItems) errors.push(`${location}: array is empty`);
    if (rule.uniqueItems && new Set(value.map(entry => JSON.stringify(entry))).size !== value.length) errors.push(`${location}: duplicate array value`);
    if (rule.items) value.forEach((entry, number) => checkSchema(entry, rule.items, `${location}[${number}]`, errors));
  }
  if (isObject(value)) {
    for (const key of rule.required ?? []) {
      if (!Object.hasOwn(value, key)) errors.push(`${location}.${key}: required`);
    }
    for (const [key, entry] of Object.entries(value)) {
      if (rule.properties && Object.hasOwn(rule.properties, key)) checkSchema(entry, rule.properties[key], `${location}.${key}`, errors);
      else if (rule.additionalProperties === false) errors.push(`${location}.${key}: unexpected property`);
    }
  }
}

export function validateGifts({catalog, index, profiles, shops, iconNames} = {}) {
  const errors = [];
  checkSchema(catalog, schema, 'catalog', errors);
  const expected = new Map();
  const validKinds = new Set(schema.properties.items.items.properties.giftKinds.items.enum);
  const collect = (entries, location) => {
    if (!Array.isArray(entries) || !entries.length) {
      errors.push(`${location}: expected nonempty array`);
      return;
    }
    entries.forEach((row, number) => {
      for (const category of ['likes', 'dislikes']) {
        if (!Array.isArray(row?.[category])) {
          errors.push(`${location}[${number}].${category}: expected array`);
          continue;
        }
        row[category].forEach((preference, prefNumber) => {
          if (typeof preference?.tag !== 'string' || !preference.tag || !validKinds.has(preference.giftKind)) {
            errors.push(`${location}[${number}].${category}[${prefNumber}]: invalid tag or giftKind`);
            return;
          }
          if (!expected.has(preference.tag)) expected.set(preference.tag, new Set());
          expected.get(preference.tag).add(preference.giftKind);
        });
      }
    });
  };
  collect(index?.rows, 'index.rows');
  collect(profiles, 'profiles');

  const typeIds = new Set();
  if (!Array.isArray(shops?.types) || !shops.types.length) errors.push('shops.types: expected nonempty array');
  else for (const type of shops.types) {
    if (typeof type?.id !== 'string' || !type.id) errors.push('shops.types: invalid id');
    else typeIds.add(type.id);
  }
  const icons = iconNames instanceof Set ? iconNames : new Set(Array.isArray(iconNames) ? iconNames : []);
  if (!(iconNames instanceof Set) && !Array.isArray(iconNames)) errors.push('iconNames: expected array or Set of symbol IDs');

  const ids = new Set();
  const tags = new Set();
  const names = {vi: new Set(), en: new Set()};
  let previousTag;
  for (const [number, item] of (Array.isArray(catalog?.items) ? catalog.items : []).entries()) {
    if (!isObject(item)) continue;
    const location = `items[${number}] (${String(item.tag)})`;
    for (const lang of ['vi', 'en']) {
      const label = item.name?.[lang];
      if (typeof label !== 'string') continue;
      if (names[lang].has(label)) errors.push(`${location}: duplicate name.${lang} ${label}`);
      names[lang].add(label);
    }
    if (typeof item.id === 'string') {
      if (ids.has(item.id)) errors.push(`${location}: duplicate id ${item.id}`);
      ids.add(item.id);
    }
    if (typeof item.tag === 'string') {
      if (tags.has(item.tag)) errors.push(`${location}: duplicate tag ${item.tag}`);
      tags.add(item.tag);
      if (previousTag !== undefined && previousTag >= item.tag) errors.push(`${location}: tags must be sorted and unique`);
      previousTag = item.tag;
      if (item.id !== `gift.${item.tag}`) errors.push(`${location}: id must equal gift.<tag>`);
      if (!expected.has(item.tag)) errors.push(`${location}: extra tag ${item.tag}`);
      else if (Array.isArray(item.giftKinds)) {
        const kinds = [...expected.get(item.tag)].sort();
        if (JSON.stringify(item.giftKinds) !== JSON.stringify(kinds)) errors.push(`${location}: giftKinds must equal sorted source union ${kinds.join(', ')}`);
      }
    }
    if (Array.isArray(item.shopTypes)) for (const type of item.shopTypes) {
      if (!typeIds.has(type) || !Object.hasOwn(SHOP_TYPE_META, type)) errors.push(`${location}: unusable shop type ${String(type)}`);
    }
    if (typeof item.glyph === 'string' && !icons.has(item.glyph) && !icons.has(`u3-${item.glyph}`)) errors.push(`${location}: unknown glyph ${item.glyph}`);
    try {
      for (const hit of scanBrandText('content/v2/gifts.json', JSON.stringify(item, null, 2), []).hits) {
        errors.push(`${location}: forbidden brand ${hit.matches.join(', ')}`);
      }
    } catch (error) {
      errors.push(`${location}: brand scan failed: ${error.message}`);
    }
  }
  for (const tag of expected.keys()) if (!tags.has(tag)) errors.push(`missing tag ${tag}`);
  return {ok: errors.length === 0, errors};
}

function main() {
  const profileFiles = readdirSync(new URL('content/v2/npc/', root))
    .filter(name => /^n\d{2}_.+\.json$/.test(name)).sort();
  const profiles = profileFiles.map(name => readJson(`content/v2/npc/${name}`));
  const svg = readFileSync(new URL('assets/ui3/icons.svg', root), 'utf8');
  const iconNames = [...svg.matchAll(/<symbol\s+[^>]*\bid="([^"]+)"/g)].map(match => match[1]);
  const result = validateGifts({catalog: readJson('content/v2/gifts.json'), index: readJson('content/v2/npc_index.json'),
    profiles, shops: readJson('content/v2/shops.json'), iconNames});
  if (!result.ok) {
    for (const error of result.errors) console.error(error);
    process.exitCode = 1;
  } else console.log(`gifts: OK; ${profiles.length} profiles, ${readJson('content/v2/gifts.json').items.length} tags/items, 0 errors`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { main(); }
  catch (error) { console.error(`gifts: ${error.message}`); process.exitCode = 1; }
}
