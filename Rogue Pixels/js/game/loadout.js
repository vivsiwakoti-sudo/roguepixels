import { SLOTS } from './weapons/weapon.js';

// Builds one run's player stats and moveset from the base config plus a weapon and a playstyle.
// Everything is computed into fresh objects, so config is never mutated and modifiers can't stack
// across runs or when switching playstyles.

const PLAYER_STATS = ['maxHealth', 'speed', 'attackDamage', 'attackSpeed', 'resistance'];
const DAMAGE_KEYS = ['damage', 'minDamage', 'maxDamage', 'explosionDamage'];
// Shorter timings mean faster attacks, so attack speed divides them.
const TIMING_KEYS = ['delay', 'duration', 'interval', 'maxCharge'];

export function resolveLoadout(config, weaponId, playstyleId) {
    const weapon = config.weapons[weaponId];
    if (!weapon) throw new Error(`Unknown weapon "${weaponId}"`);
    const playstyle = config.playstyles[playstyleId];
    if (!playstyle) throw new Error(`Unknown playstyle "${playstyleId}"`);

    const multiplier = (stat) => playstyle.stats?.[stat] ?? 1;
    validatePlaystyle(config, playstyleId, playstyle);

    const player = { ...config.player };
    for (const stat of PLAYER_STATS) {
        // Rounding removes float noise (100 * 1.1 is 110.00000000000001), which would otherwise show up in the HUD.
        player[stat] = Number((config.player[stat] * multiplier(stat)).toFixed(6));
    }

    const overrides = playstyle.abilities?.[weaponId] ?? {};
    const moveset = {};
    for (const slot of SLOTS) {
        moveset[slot] = resolveAttack(weapon.moveset[slot], overrides[slot], slot, multiplier, playstyle.cooldownMultiplier ?? 1);
    }

    return { player, weapon: { name: weapon.name, moveset }, playstyle: { name: playstyle.name } };
}

function resolveAttack(baseAttack, override, slot, multiplier, cooldownMultiplier) {
    const attack = { ...baseAttack, ...override };

    for (const key of DAMAGE_KEYS) {
        if (typeof attack[key] === 'number') attack[key] *= multiplier('attackDamage');
    }

    // Attack speed only affects the basic attack (M1). Ability cooldowns are scaled by cooldownMultiplier instead.
    if (slot === 'm1') {
        const speed = multiplier('attackSpeed');
        for (const key of TIMING_KEYS) {
            if (typeof attack[key] === 'number') attack[key] /= speed;
        }
        attack.cooldown /= speed;
    } else {
        attack.cooldown *= cooldownMultiplier;
    }

    return attack;
}

function validatePlaystyle(config, playstyleId, playstyle) {
    for (const [stat, value] of Object.entries(playstyle.stats ?? {})) {
        if (!PLAYER_STATS.includes(stat)) {
            throw new Error(`Playstyle "${playstyleId}" modifies unknown stat "${stat}"`);
        }
        if (typeof value !== 'number' || value <= 0) {
            throw new Error(`Playstyle "${playstyleId}" has an invalid multiplier for "${stat}"`);
        }
    }
    for (const [weaponId, slots] of Object.entries(playstyle.abilities ?? {})) {
        if (!config.weapons[weaponId]) {
            throw new Error(`Playstyle "${playstyleId}" overrides unknown weapon "${weaponId}"`);
        }
        for (const slot of Object.keys(slots)) {
            if (!SLOTS.includes(slot)) {
                throw new Error(`Playstyle "${playstyleId}" overrides unknown slot "${slot}" for ${weaponId}`);
            }
        }
    }
}
