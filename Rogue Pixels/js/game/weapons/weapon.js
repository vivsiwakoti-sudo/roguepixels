import { BEHAVIORS } from './behaviors.js';
import { scaleAttack } from './scaling.js';

// Moveset slot keys. Each moveset must define all six in config.js.
export const SLOTS = ['m1', 'm2', 'q', 'e', 'r', 'f'];
const TRIGGERS = ['hold', 'press', 'charge'];

// Turns one weapon's moveset config into six attack slots with live cooldown state.
// Weapons with elements get six slots per element, and only the active element's slots can be used.
// Trigger types: 'hold' fires while the key is held, 'press' fires once per press,
// and 'charge' fires on release, scaled by how long it was held.
export class Weapon {
    constructor(definition, weaponSlots) {
        this.name = definition.name;

        const sharedSlots = new Map(); // slot key -> the one slot every element reuses
        const createSlot = (moveset, key) => {
            const attack = moveset[key];
            if (!attack) throw new Error(`${definition.name} is missing the "${key}" attack in config.js`);
            if (!BEHAVIORS[attack.behavior]) {
                throw new Error(`Unknown behavior "${attack.behavior}" for ${definition.name} ${key}`);
            }
            if (!TRIGGERS.includes(attack.trigger)) {
                throw new Error(`Unknown trigger "${attack.trigger}" for ${definition.name} ${key}`);
            }
            if (attack.sharedCooldown && sharedSlots.has(key)) return sharedSlots.get(key);

            const slot = {
                key,
                label: weaponSlots[key].label,
                code: weaponSlots[key].code,
                baseAttack: attack, // unmodified; upgrades always scale from this, never from the live attack
                attack,
                cooldownRemaining: 0,
            };
            if (attack.sharedCooldown) sharedSlots.set(key, slot);
            return slot;
        };

        const elements = definition.elements ? Object.values(definition.elements) : [{ moveset: definition.moveset }];
        this.elements = elements.map(({ name, color, moveset }) => ({
            name,
            color,
            slots: SLOTS.map((key) => createSlot(moveset, key)),
        }));
        this.allSlots = [...new Set(this.elements.flatMap((element) => element.slots))];
        this.elementIndex = 0;
        this.charging = null; // { slot, time } while a charge attack is held
    }

    // name and color are undefined for weapons without elements.
    get element() {
        return this.elements[this.elementIndex];
    }

    get slots() {
        return this.element.slots;
    }

    switchElement() {
        if (this.elements.length < 2) return;
        this.cancelCharge();
        this.elementIndex = (this.elementIndex + 1) % this.elements.length;
    }

    // modifiers: stat -> multiplier from upgrades (see js/game/upgrades/upgrades.js).
    applyModifiers(modifiers) {
        for (const slot of this.allSlots) {
            slot.attack = scaleAttack(slot.baseAttack, slot.key, {
                damage: modifiers.damage,
                attackSpeed: modifiers.attackSpeed,
                cooldown: modifiers.abilityCooldown,
            });
        }
    }

    // Drops a charge in progress. Used when the upgrade screen opens, since it swallows the release event.
    cancelCharge() {
        this.charging = null;
    }

    update(dt) {
        for (const slot of this.allSlots) {
            slot.cooldownRemaining = Math.max(0, slot.cooldownRemaining - dt);
        }
        if (this.charging) this.charging.time += dt;
    }

    // Returns the effects started this frame. ctx = { player, dir, aimPoint }.
    handleInput(input, ctx) {
        const effects = [];
        for (const slot of this.slots) {
            const { attack, code } = slot;
            const ready = slot.cooldownRemaining <= 0;

            switch (attack.trigger) {
                case 'hold':
                    if (ready && input.isDown(code)) effects.push(...this.fire(slot, ctx));
                    break;
                case 'press':
                    if (ready && input.wasPressed(code)) effects.push(...this.fire(slot, ctx));
                    break;
                case 'charge':
                    if (!this.charging && ready && input.wasPressed(code)) {
                        this.charging = { slot, time: 0 };
                    } else if (this.charging?.slot === slot && input.wasReleased(code)) {
                        const ratio = Math.min(this.charging.time / attack.maxCharge, 1);
                        this.charging = null;
                        effects.push(...this.fire(slot, ctx, ratio));
                    }
                    break;
            }
        }
        return effects;
    }

    fire(slot, ctx, charge = 0) {
        slot.cooldownRemaining = slot.attack.cooldown;
        return BEHAVIORS[slot.attack.behavior](slot.attack, { ...ctx, charge });
    }
}
