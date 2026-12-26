// Shared attack-scaling rules. Used by the loadout (playstyle stats) and by runtime upgrades,
// so both apply the same math. Always returns a new object and never mutates its input.

export const DAMAGE_KEYS = ['damage', 'minDamage', 'maxDamage', 'explosionDamage', 'burnDamage', 'trapDamage', 'finalDamage'];
// Shorter timings mean faster attacks, so attack speed divides them.
export const TIMING_KEYS = ['delay', 'duration', 'interval', 'maxCharge'];

// factors: { damage, attackSpeed, cooldown }
// - damage multiplies every damage key.
// - attackSpeed only affects the basic attack (m1): it divides timings and cooldown.
// - cooldown multiplies the cooldown of every other slot.
export function scaleAttack(attack, slot, factors) {
    const scaled = { ...attack };

    for (const key of DAMAGE_KEYS) {
        if (typeof scaled[key] === 'number') scaled[key] *= factors.damage;
    }

    if (slot === 'm1') {
        for (const key of TIMING_KEYS) {
            if (typeof scaled[key] === 'number') scaled[key] /= factors.attackSpeed;
        }
        scaled.cooldown /= factors.attackSpeed;
    } else {
        scaled.cooldown *= factors.cooldown;
    }

    return scaled;
}
