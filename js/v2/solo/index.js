import * as contracts from '../../shared/v2/index.js';
import {freezeData, ruleError} from '../../shared/v2/econ.js';
import {attachSoloFunds} from '../../interior/solo-shop.js';
import {attachSoloLifeWallet} from '../../life_solo.js';
import {createLocalSoloStore} from './store.js';
import {createSoloWallet} from './wallet.js';
import {runSoloMigrations, createLegacyBridge} from './migrate.js';

const instances = new WeakMap();
const failure = code => Object.freeze({ok: false, code, attached: false, status: () => freezeData({attached: false, reason: code})});

async function boot({storage, tables, now = Date.now, registry}) {
  try {
    if (tables === undefined) {
      try {
        const response = await globalThis.fetch(new URL('../../../content/v2/economy.json', import.meta.url));
        if (!response.ok) return failure('economy_load_failed');
        tables = {economy: await response.json()};
      } catch { return failure('economy_load_failed'); }
    }
    // Validate before constructing the store: even a corrupt document must not be backed up on table refusal.
    if (typeof contracts.validateRuleTable === 'function' && contracts.validateRuleTable('economy', tables?.economy) !== true) {
      return failure('invalid_economy_table');
    }
    const store = createLocalSoloStore({storage});
    const plan = runSoloMigrations({storage, store, tables, now, dryRun: true});
    const migration = runSoloMigrations({storage, store, tables, now});
    const wallet = createSoloWallet({store, tables, now}), bridge = createLegacyBridge({storage, store, wallet, now});
    let attached = false, reason = 'non_persistent_store', registrationError = null;
    if (store.status().persistent && migration.persisted) {
      const synced = bridge.sync();
      if (store.status().persistent && synced.ok) {
        attachSoloFunds(bridge); attachSoloLifeWallet(wallet); attached = true; reason = null;
      } else reason = synced.ok ? 'non_persistent_store' : synced.code;
    }
    if (registry) {
      try {
        const result = registry.registerSolo('wallet', {store, wallet});
        if (result !== true) registrationError = result?.ok === false ? result : ruleError('solo_registration_failed');
      } catch { registrationError = ruleError('solo_registration_failed'); }
    }
    const status = () => freezeData({attached, reason, plan, migration, storage: store.status(), registrationError});
    return Object.freeze({ok: registrationError === null, store, wallet, bridge, attached, status,
      ...(registrationError ? {code: registrationError.code} : {}),
    });
  } catch (error) { return failure(error?.message ?? 'solo_init_failed'); }
}

// Called explicitly by the v2 solo host; import itself never touches browser globals.
export async function initSolo(options = {}) {
  try {
    let {storage} = options;
    if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = null; } }
    const cacheable = storage !== null && (typeof storage === 'object' || typeof storage === 'function');
    if (cacheable && instances.has(storage)) return await instances.get(storage);
    const pending = boot({...options, storage: storage ?? null});
    if (cacheable) instances.set(storage, pending);
    return await pending;
  } catch (error) { return failure(error?.message ?? 'solo_init_failed'); }
}
