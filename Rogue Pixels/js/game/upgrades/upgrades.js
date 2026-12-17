import { UPGRADES } from './catalog.js';

// Every stat an upgrade can modify. Each starts at 1 (unchanged) and is multiplied by owned upgrades.
// Game applies these to the run's base stats, so upgrades never compound on themselves.
export const UPGRADE_STATS = [
    'maxHealth',
    'speed',
    'resistance',
    'invulnerability',
    'damage',
    'attackSpeed',
    'abilityCooldown',
];

const BY_ID = new Map(UPGRADES.map((upgrade) => [upgrade.id, upgrade]));
validateCatalog();

export function getUpgrade(id) {
    const upgrade = BY_ID.get(id);
    if (!upgrade) throw new Error(`Unknown upgrade "${id}"`);
    return upgrade;
}

// owned is the list of upgrade ids the player already has this run.
export function isEligible(upgrade, owned) {
    if (owned.includes(upgrade.id)) return false;
    if (!(upgrade.requires ?? []).every((id) => owned.includes(id))) return false;
    if ((upgrade.excludes ?? []).some((id) => owned.includes(id))) return false;
    // An owned upgrade that excludes this one also blocks it.
    return !owned.some((id) => BY_ID.get(id)?.excludes?.includes(upgrade.id));
}

// Returns up to `count` distinct eligible upgrades in random order (fewer if the pool runs out).
export function pickUpgradeChoices(owned, count, rng = Math.random) {
    const pool = UPGRADES.filter((upgrade) => isEligible(upgrade, owned));
    // Fisher-Yates shuffle, so the catalog order is left alone.
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
}

// Combines the modifiers of all owned upgrades into one multiplier per stat.
export function computeModifiers(owned) {
    const modifiers = Object.fromEntries(UPGRADE_STATS.map((stat) => [stat, 1]));
    for (const id of owned) {
        for (const [stat, factor] of Object.entries(getUpgrade(id).modifiers)) {
            modifiers[stat] *= factor;
        }
    }
    return modifiers;
}

// Fails fast on a bad catalog entry so mistakes show up at startup, not mid-run.
function validateCatalog() {
    const seen = new Set();
    for (const upgrade of UPGRADES) {
        if (seen.has(upgrade.id)) throw new Error(`Duplicate upgrade id "${upgrade.id}"`);
        seen.add(upgrade.id);

        for (const [stat, factor] of Object.entries(upgrade.modifiers)) {
            if (!UPGRADE_STATS.includes(stat)) {
                throw new Error(`Upgrade "${upgrade.id}" modifies unknown stat "${stat}"`);
            }
            if (typeof factor !== 'number' || factor <= 0) {
                throw new Error(`Upgrade "${upgrade.id}" has an invalid multiplier for "${stat}"`);
            }
        }
        for (const id of [...(upgrade.requires ?? []), ...(upgrade.excludes ?? [])]) {
            if (!BY_ID.has(id)) throw new Error(`Upgrade "${upgrade.id}" references unknown upgrade "${id}"`);
        }
    }
}
