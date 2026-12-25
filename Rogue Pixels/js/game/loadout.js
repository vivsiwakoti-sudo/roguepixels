import { SLOTS } from './weapons/weapon.js';
import { scaleAttack } from './weapons/scaling.js';

// Builds one run's player stats and moveset from the base config plus a weapon and a playstyle.
// Everything is computed into fresh objects, so config is never mutated and modifiers can't stack
// across runs or when switching playstyles.

const PLAYER_STATS = ['maxHealth', 'speed', 'attackDamage', 'attackSpeed', 'resistance'];
const ATTACK_RANGE_KEYS = ['range', 'radius', 'distance', 'maxDistance', 'explosionRadius', 'strikeRadius'];
const SWORD_RANGE_MULTIPLIER = 1.5;
const DAGGER_RANGE_MULTIPLIER = 1.75;

export function resolveLoadout(config, weaponId, playstyleId) {
    const weapon = config.weapons[weaponId];
    if (!weapon) throw new Error(`Unknown weapon "${weaponId}"`);
    const playstyle = config.playstyles[playstyleId];
    if (!playstyle) throw new Error(`Unknown playstyle "${playstyleId}"`);

    const multiplier = (stat) => playstyle.stats?.[stat] ?? 1;
    const rangeMultiplier = weaponId === 'sword' ? SWORD_RANGE_MULTIPLIER
        : weaponId === 'dualDaggers' ? DAGGER_RANGE_MULTIPLIER : 1;
    validatePlaystyle(config, playstyleId, playstyle);

    const player = { ...config.player };
    for (const stat of PLAYER_STATS) {
        // Rounding removes float noise (100 * 1.1 is 110.00000000000001), which would otherwise show up in the HUD.
        player[stat] = Number((config.player[stat] * multiplier(stat)).toFixed(6));
    }
    player.appearance = playstyle.appearance ?? {
        body: player.color,
        light: '#a5eaff',
        trim: '#ffffff',
        style: 'balanced',
    };

    const overrides = playstyle.abilities?.[weaponId] ?? {};
    const resolveMoveset = (base, changes) => Object.fromEntries(SLOTS.map((slot) => {
        const attack = resolveAttack(base[slot], changes[slot], slot, multiplier, playstyle.cooldownMultiplier ?? 1);
        if (weaponId === 'dualDaggers' || slot !== 'm1') {
            for (const key of ATTACK_RANGE_KEYS) {
                if (typeof attack[key] === 'number') attack[key] *= rangeMultiplier;
            }
        }
        return [slot, attack];
    }));
    const resolveElement = ({ name, color, imbue, spells }) => ({
        name,
        color,
        moveset: resolveMoveset(
            { ...weapon.moveset, ...spells, m1: weapon.moveset.m1 },
            { ...overrides, m1: { ...overrides.m1, color, ...imbue } },
        ),
    });
    const attacks = playstyle.elements
        ? {
            elements: Object.fromEntries(Object.entries(playstyle.elements)
                .map(([id, element]) => [id, resolveElement(element)])),
        }
        : { moveset: resolveMoveset(weapon.moveset, overrides) };

    return { player, weapon: { name: weapon.name, ...attacks }, playstyle: { name: playstyle.name } };
}

function resolveAttack(baseAttack, override, slot, multiplier, cooldownMultiplier) {
    return scaleAttack({ ...baseAttack, ...override }, slot, {
        damage: multiplier('attackDamage'),
        attackSpeed: multiplier('attackSpeed'),
        cooldown: cooldownMultiplier,
    });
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
