import { BEHAVIORS } from './behaviors.js';
import { scaleAttack } from './scaling.js';

function visualDuration(attack) {
    if (attack.behavior === 'spin') return (attack.hits - 1) * attack.interval + 0.15;
    if (attack.behavior === 'flurry') return (attack.hits - 1) * attack.interval + 0.14;
    if (attack.behavior === 'daggerOrbit') return (attack.hits - 1) * attack.interval + 0.15;
    if (attack.behavior === 'guard' || attack.behavior === 'rain') return 0.36;
    return attack.duration ?? 0.18;
}

// Moveset slot keys. Each moveset must define all six in config.js.
export const SLOTS = ['m1', 'm2', 'q', 'e', 'r', 'f'];
const TRIGGERS = ['hold', 'press', 'charge'];

// Turns one weapon's moveset config into six attack slots with live cooldown state.
// A loadout with elements gets six slots per element, and only the active element's slots can be used.
// Trigger types: 'hold' fires while the key is held, 'press' fires once per press,
// and 'charge' fires on release, scaled by how long it was held.
export class Weapon {
    constructor(definition, weaponSlots, audio = null, playstyle = 'Balanced') {
        this.name = definition.name;
        this.audio = audio;
        this.playstyle = playstyle;

        const createSlot = (moveset, key) => {
            const attack = moveset[key];
            if (!attack) throw new Error(`${definition.name} is missing the "${key}" attack in config.js`);
            if (!BEHAVIORS[attack.behavior]) {
                throw new Error(`Unknown behavior "${attack.behavior}" for ${definition.name} ${key}`);
            }
            if (!TRIGGERS.includes(attack.trigger)) {
                throw new Error(`Unknown trigger "${attack.trigger}" for ${definition.name} ${key}`);
            }
            return {
                key,
                label: weaponSlots[key].label,
                code: weaponSlots[key].code,
                baseAttack: attack, // unmodified; upgrades always scale from this, never from the live attack
                attack,
                cooldownRemaining: 0,
            };
        };

        const elements = definition.elements ? Object.values(definition.elements) : [{ moveset: definition.moveset }];
        this.elements = elements.map(({ name, color, moveset }) => ({
            name,
            color,
            slots: SLOTS.map((key) => createSlot(moveset, key)),
        }));
        this.allSlots = this.elements.flatMap((element) => element.slots);
        this.elementIndex = 0;
        this.charging = null; // { slot, time } while a charge attack is held
        this.visualAttack = null;
        this.daggerSide = 1;
        this.comboStage = 0;
        this.comboTimer = 0;
    }

    // name and color are undefined for weapons without elements.
    get element() {
        return this.elements[this.elementIndex];
    }

    get slots() {
        return this.element.slots;
    }

    get visualState() {
        const attack = this.visualAttack;
        const chargingAttack = this.charging?.slot.attack;
        return {
            name: this.name,
            playstyle: this.playstyle,
            isCharging: Boolean(this.charging),
            chargeProgress: chargingAttack
                ? Math.min(this.charging.time / chargingAttack.maxCharge, 1)
                : 0,
            attack: attack
                ? {
                        ...attack,
                    slot: attack.slot,
                    charge: attack.charge,
                    progress: Math.min(attack.age / attack.duration, 1),
                    behavior: attack.behavior,
                    attackName: attack.name,
                    delay: attack.delay,
                    duration: attack.actionDuration,
                    totalDuration: attack.totalDuration,
                    range: attack.range,
                    arc: attack.arc,
                    radius: attack.radius,
                    distance: attack.distance,
                    hits: attack.hits,
                    interval: attack.interval,
                    color: attack.color,
                    side: attack.side,
                    direction: attack.direction,
                }
                : null,
        };
    }

    switchElement() {
        if (this.elements.length < 2) return;
        this.cancelCharge();
        // The basic attack is the weapon's own in every element, so switching must not reset its cooldown.
        const basicCooldown = this.slots[0].cooldownRemaining;
        this.elementIndex = (this.elementIndex + 1) % this.elements.length;
        this.slots[0].cooldownRemaining = basicCooldown;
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
        this.comboTimer = Math.max(0, this.comboTimer - dt);
        if (this.comboTimer === 0) this.comboStage = 0;
        if (this.charging) this.charging.time += dt;
        this.updateVisuals(dt);
    }

    updateVisuals(dt) {
        if (this.visualAttack) {
            this.visualAttack.age += dt;
            if (this.visualAttack.age >= this.visualAttack.duration) this.visualAttack = null;
        }
    }

    showCounter(direction, counterBehavior) {
        const duration = 0.22;
        this.visualAttack = {
            slot: 'e',
            name: 'Counter',
            behavior: 'counter',
            counterBehavior,
            age: 0,
            duration,
            actionDuration: duration,
            totalDuration: duration,
            direction: { x: direction.x, y: direction.y },
        };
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
        let attack = slot.attack;
        if (this.name === 'Sword' && slot.key === 'm1' && attack.behavior === 'swordCombo') {
            attack = { ...attack, comboStage: this.comboTimer > 0 ? (this.comboStage + 1) % 3 : 0 };
            this.comboStage = attack.comboStage;
            this.comboTimer = attack.comboReset;
        }
        const actionDuration = visualDuration(attack);
        this.visualAttack = {
            ...attack,
            slot: slot.key,
            charge,
            age: 0,
            delay: attack.delay ?? 0,
            actionDuration,
            totalDuration: Math.max(0.16, (attack.delay ?? 0) + actionDuration),
            side: this.daggerSide,
            direction: ctx.dir ? { x: ctx.dir.x, y: ctx.dir.y } : { x: ctx.player.facing.x, y: ctx.player.facing.y },
        };
        this.visualAttack.duration = this.visualAttack.totalDuration;
        if (this.name === 'Dual Daggers' && slot.key === 'm1') this.daggerSide *= -1;
        const effects = BEHAVIORS[attack.behavior](attack, {
            ...ctx,
            charge,
            playstyle: this.playstyle,
        });
        for (const effect of effects) {
            if (typeof effect.onHit !== 'function') continue;
            const onHit = effect.onHit;
            effect.onHit = (enemy, damageDealt) => {
                const previousStatuses = {
                    burn: enemy.burnTimer,
                    freeze: enemy.freezeTimer,
                    poison: enemy.poisonTimer,
                    slow: enemy.slowTimer,
                    stun: enemy.stunTimer,
                };
                onHit(enemy, damageDealt);
                if (damageDealt <= 0) return;
                this.audio?.playImpact(this.name === 'Sword' || this.name === 'Warhammer' ? 'melee' : 'ranged');
                if (enemy.burnTimer > previousStatuses.burn) this.audio?.playStatus('burn');
                if (enemy.freezeTimer > previousStatuses.freeze) this.audio?.playStatus('freeze');
                if (enemy.poisonTimer > previousStatuses.poison) this.audio?.playStatus('poison');
                if (enemy.slowTimer > previousStatuses.slow) this.audio?.playStatus('slow');
                if (enemy.stunTimer > previousStatuses.stun) this.audio?.playStatus('stun');
            };
        }
        this.audio?.playWeapon(this.name, slot.key, charge, attack.behavior);
        return effects;
    }
}
