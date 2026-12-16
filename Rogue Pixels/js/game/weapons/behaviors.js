import { ArcSlash, Burst, DashSlash, RainOfArrows, Shockwave, Spin } from './effects.js';
import { Projectile } from './projectile.js';
import { degToRad, rotate } from './geometry.js';

// Maps a behavior name (used in config.js) to a function that turns the attack's numbers into effects.
// Each takes (attack, ctx) and returns an array of effects.
// ctx = { player, dir (unit vector toward aim), aimPoint (world px, or null without a mouse), charge (0..1) }

const lerp = (a, b, t) => a + (b - a) * t;

function shootArrow(attack, player, dir, overrides = {}) {
    const { x, y } = player.center;
    return new Projectile({
        x,
        y,
        dir,
        speed: attack.speed,
        maxDistance: attack.maxDistance,
        damage: attack.damage,
        pierce: attack.pierce,
        explosionRadius: attack.explosionRadius,
        explosionDamage: attack.explosionDamage,
        color: attack.color,
        ...overrides,
    });
}

export const BEHAVIORS = {
    slash: (attack, { player, dir }) => [
        new ArcSlash({
            origin: player.center,
            dir,
            range: attack.range,
            arc: attack.arc,
            damage: attack.damage,
            delay: attack.delay,
            duration: attack.duration,
            color: attack.color,
        }),
    ],

    dashSlash: (attack, { player, dir }) => {
        player.lockMovement(attack.duration);
        return [
            new DashSlash({
                player,
                dir,
                distance: attack.distance,
                duration: attack.duration,
                range: attack.range,
                arc: attack.arc,
                damage: attack.damage,
                color: attack.color,
            }),
        ];
    },

    spin: (attack, { player }) => [
        new Spin({
            player,
            damage: attack.damage,
            radius: attack.radius,
            hits: attack.hits,
            interval: attack.interval,
            color: attack.color,
        }),
    ],

    slam: (attack, { player }) => {
        const { x, y } = player.center;
        return [
            new Burst({
                x,
                y,
                radius: attack.radius,
                damage: attack.damage,
                delay: attack.delay,
                duration: attack.duration,
                color: attack.color,
            }),
        ];
    },

    shockwave: (attack, { player, dir }) => [
        new Shockwave({
            origin: player.center,
            dir,
            range: attack.range,
            arc: attack.arc,
            damage: attack.damage,
            duration: attack.duration,
            color: attack.color,
        }),
    ],

    // Plain arrow, explosive arrow and piercing arrow all differ only in their config numbers.
    arrow: (attack, { player, dir }) => [shootArrow(attack, player, dir)],
    explosiveArrow: (attack, { player, dir }) => [shootArrow(attack, player, dir)],
    piercingArrow: (attack, { player, dir }) => [shootArrow(attack, player, dir)],

    chargedArrow: (attack, { player, dir, charge }) => {
        const ratio = Math.min(1, Math.max(0, charge));
        return [
            shootArrow(attack, player, dir, {
                damage: lerp(attack.minDamage, attack.maxDamage, ratio),
                speed: lerp(attack.minSpeed, attack.maxSpeed, ratio),
            }),
        ];
    },

    // Fans out `count` arrows, `spread` degrees apart, centered on dir.
    volley: (attack, { player, dir }) => {
        const middle = (attack.count - 1) / 2;
        return Array.from({ length: attack.count }, (_, i) =>
            shootArrow(attack, player, rotate(dir, degToRad((i - middle) * attack.spread))));
    },

    // Rain lands at the aim point, limited to `range` from the player. With no mouse aim, it lands at max range.
    rain: (attack, { player, dir, aimPoint }) => {
        const origin = player.center;
        const reach = aimPoint
            ? Math.min(Math.hypot(aimPoint.x - origin.x, aimPoint.y - origin.y), attack.range)
            : attack.range;
        return [
            new RainOfArrows({
                center: { x: origin.x + dir.x * reach, y: origin.y + dir.y * reach },
                radius: attack.radius,
                duration: attack.duration,
                interval: attack.interval,
                damage: attack.damage,
                strikeRadius: attack.strikeRadius,
                color: attack.color,
            }),
        ];
    },
};
