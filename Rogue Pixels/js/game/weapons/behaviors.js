import {
    Aegis, ArcSlash, Burst, DaggerCrosscut, DaggerFlurry, DaggerOrbit, DaggerStep, DaggerTempest,
    DashSlash, GroundTrap, HammerBurst, MagicBurst, MagicStorm, MagicZone, RainOfArrows,
    ReturningBlades, Shockwave, Spin, SwordThrust,
} from './effects.js';
import { ArrowBurst, Projectile } from './projectile.js';
import { MagicProjectile } from './magicProjectile.js';
import { degToRad, rotate } from './geometry.js';

// Maps a behavior name (used in config.js) to a function that turns the attack's numbers into effects.
// Each takes (attack, ctx) and returns an array of effects.
// ctx = { player, dir (unit vector toward aim), aimPoint (world px, or null without a mouse), charge (0..1) }

const lerp = (a, b, t) => a + (b - a) * t;

function hitEffect(attack, player) {
    return (enemy, damageDealt) => {
        if (damageDealt > 0) enemy.applyStatus(attack);
        if (damageDealt > 0 && attack.protectOnHit) player.grantInvulnerability(attack.protectOnHit);
        if (attack.lifesteal) player.heal(damageDealt * attack.lifesteal);
    };
}

// The aim point, limited to `range` from the player. With no mouse aim, it's at max range.
function targetPoint(range, player, dir, aimPoint) {
    const origin = player.center;
    const reach = aimPoint ? Math.min(Math.hypot(aimPoint.x - origin.x, aimPoint.y - origin.y), range) : range;
    return { x: origin.x + dir.x * reach, y: origin.y + dir.y * reach };
}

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
        onHit: hitEffect(attack, player),
        ...overrides,
    });
}

function shootMagicBolt(attack, player, dir, playstyle, overrides = {}) {
    const { x, y } = player.center;
    return new MagicProjectile({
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
        playstyle,
        onHit: hitEffect(attack, player),
        ...overrides,
    });
}

export const BEHAVIORS = {
    guard: (attack, { player }) => {
        player.grantInvulnerability(attack.duration);
        return [new Aegis({ player, duration: attack.duration, color: attack.color })];
    },

    slash: (attack, { player, dir }) => [
        new ArcSlash({
            onHit: hitEffect(attack, player),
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

    swordCombo: (attack, { player, dir }) => {
        const comboStage = attack.comboStage ?? 0;
        const finisher = comboStage === 2;
        const hit = hitEffect(attack, player);
        const onHit = (enemy, damageDealt) => {
            hit(enemy, damageDealt);
            if (damageDealt > 0 && finisher && attack.finisherGuardDuration) {
                player.grantInvulnerability(attack.finisherGuardDuration);
            }
        };
        const comboAttack = {
            ...attack,
            damage: finisher ? attack.damage * (attack.finisherDamageMultiplier ?? 1) : attack.damage,
            range: finisher ? attack.finisherRange ?? attack.range : attack.range,
            arc: finisher ? attack.finisherArc ?? attack.arc : attack.arc,
            stunDuration: finisher ? attack.finisherStunDuration ?? attack.stunDuration : attack.stunDuration,
            knockbackMultiplier: finisher ? attack.finisherKnockbackMultiplier ?? 1 : 1,
        };
        return [
            new ArcSlash({
                onHit,
                origin: player.center,
                dir,
                range: comboAttack.range,
                arc: comboAttack.arc,
                damage: comboAttack.damage,
                delay: comboAttack.delay,
                duration: comboAttack.duration,
                color: comboAttack.color,
                knockbackMultiplier: comboAttack.knockbackMultiplier,
            }),
        ];
    },

    swordThrust: (attack, { player, dir }) => [
        new SwordThrust({
            onHit: hitEffect(attack, player),
            origin: player.center,
            dir,
            range: attack.range,
            width: attack.width,
            damage: attack.damage,
            delay: attack.delay,
            duration: attack.duration,
            color: attack.color,
        }),
    ],

    arcaneThrust: (attack, { player, dir, playstyle }) => {
        const origin = player.center;
        const endpoint = { x: origin.x + dir.x * attack.range * 0.72, y: origin.y + dir.y * attack.range * 0.72 };
        return [
            new SwordThrust({
                onHit: hitEffect(attack, player),
                origin,
                dir,
                range: attack.range,
                width: attack.width,
                damage: attack.damage,
                delay: attack.delay,
                duration: attack.duration,
                color: attack.color,
            }),
            new MagicZone({
                center: endpoint,
                radius: attack.zoneRadius,
                duration: attack.zoneDuration,
                interval: attack.zoneInterval,
                damage: attack.zoneDamage,
                color: attack.color,
                playstyle,
                onHit: hitEffect(attack, player),
            }),
        ];
    },

    swordCleave: (attack, { player }) => [
        new ArcSlash({
            onHit: hitEffect(attack, player),
            origin: player.center,
            dir: { x: 0, y: -1 },
            range: attack.radius,
            arc: 360,
            damage: attack.damage,
            delay: attack.delay,
            duration: attack.duration,
            color: attack.color,
        }),
    ],

    arcaneCleave: (attack, { player, playstyle }) => {
        const center = player.center;
        return [
            new ArcSlash({
                onHit: hitEffect(attack, player),
                origin: center,
                dir: { x: 0, y: -1 },
                range: attack.radius,
                arc: 360,
                damage: attack.damage,
                delay: attack.delay,
                duration: attack.duration,
                color: attack.color,
            }),
            new MagicZone({
                center,
                radius: attack.zoneRadius,
                duration: attack.zoneDuration,
                interval: attack.zoneInterval,
                damage: attack.zoneDamage,
                color: attack.color,
                playstyle,
                onHit: hitEffect(attack, player),
            }),
        ];
    },

    parryCounter: (attack, { player, onParry }) => {
        player.startParry(attack.duration, (source) => onParry?.(attack, source));
        return [new Aegis({ player, duration: attack.duration, color: attack.color })];
    },

    arcaneParry: (attack, { player, onParry }) => {
        player.startParry(attack.duration, (source) => onParry?.({ ...attack, counterBehavior: 'magicBurst' }, source));
        return [new Aegis({ player, duration: attack.duration, color: attack.color })];
    },

    recklessCounter: (attack, { player, dir }) => [
        new ArcSlash({
            onHit: hitEffect(attack, player),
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

    daggerCrosscut: (attack, { player, dir }) => [
        new DaggerCrosscut({
            onHit: hitEffect(attack, player),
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

    arcaneCrosscut: (attack, { player, dir }) => [
        new Shockwave({
            onHit: hitEffect(attack, player),
            origin: player.center,
            dir: rotate(dir, -degToRad(attack.spreadAngle ?? 18)),
            range: attack.range,
            arc: attack.arc,
            damage: attack.damage,
            duration: attack.duration,
            color: attack.color,
        }),
        new Shockwave({
            onHit: hitEffect(attack, player),
            origin: player.center,
            dir: rotate(dir, degToRad(attack.spreadAngle ?? 18)),
            range: attack.range,
            arc: attack.arc,
            damage: attack.damage,
            duration: attack.duration,
            color: attack.color,
        }),
    ],

    returningBlades: (attack, { player, dir, playstyle }) => [
        new ReturningBlades({
            onHit: hitEffect(attack, player),
            player,
            dir,
            range: attack.range,
            speed: attack.speed,
            damage: attack.damage,
            spread: attack.spread,
            returnCurve: attack.returnCurve,
            color: attack.color,
            playstyle,
        }),
    ],

    dashSlash: (attack, { player, dir }) => {
        player.lockMovement(attack.duration);
        player.grantInvulnerability(attack.duration);
        return [
            new DashSlash({
                onHit: hitEffect(attack, player),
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

    daggerStep: (attack, { player, dir }) => {
        player.lockMovement(attack.duration);
        player.grantInvulnerability(attack.dashDuration);
        return [
            new DaggerStep({
                onHit: hitEffect(attack, player),
                player,
                dir,
                distance: attack.distance,
                dashDuration: attack.dashDuration,
                slashDuration: attack.duration - attack.dashDuration,
                range: attack.range,
                arc: attack.arc,
                damage: attack.damage,
                color: attack.color,
            }),
        ];
    },

    spin: (attack, { player }) => [
        new Spin({
            onHit: hitEffect(attack, player),
            player,
            damage: attack.damage,
            radius: attack.radius,
            hits: attack.hits,
            interval: attack.interval,
            color: attack.color,
        }),
    ],

    daggerOrbit: (attack, { player }) => [
        new DaggerOrbit({
            onHit: hitEffect(attack, player),
            player,
            damage: attack.damage,
            radius: attack.radius,
            hits: attack.hits,
            interval: attack.interval,
            color: attack.color,
        }),
    ],

    flurry: (attack, { player, dir }) => [
        new DaggerFlurry({
            onHit: hitEffect(attack, player),
            player,
            dir,
            damage: attack.damage,
            radius: attack.radius,
            hits: attack.hits,
            interval: attack.interval,
            color: attack.color,
            repositionDistance: attack.repositionDistance,
            protectOnFinish: attack.protectOnFinish,
        }),
    ],

    daggerTempest: (attack, { player, dir, onShake }) => [
        new DaggerTempest({
            onHit: hitEffect(attack, player),
            player,
            dir,
            damage: attack.damage,
            radius: attack.radius,
            hits: attack.hits,
            interval: attack.interval,
            range: attack.range,
            arc: attack.arc,
            finalDamage: attack.finalDamage,
            color: attack.color,
            protectOnFinish: attack.protectOnFinish,
            onShake: (intensity, duration) => onShake?.(intensity, duration),
        }),
    ],

    slam: (attack, { player }) => {
        const { x, y } = player.center;
        return [
            new Burst({
                onHit: hitEffect(attack, player),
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

    hammerSlam: (attack, { player }) => {
        const center = player.center;
        return [
            new HammerBurst({
                ...center,
                onHit: hitEffect(attack, player),
                source: center,
                radius: attack.radius,
                damage: attack.damage,
                delay: attack.delay,
                duration: attack.duration,
                color: attack.color,
            }),
        ];
    },

    hammerBlast: (attack, { player, dir, aimPoint }) => {
        const center = targetPoint(attack.range, player, dir, aimPoint);
        return [
            new HammerBurst({
                ...center,
                onHit: hitEffect(attack, player),
                source: player.center,
                radius: attack.radius,
                damage: attack.damage,
                delay: attack.delay,
                duration: attack.duration,
                color: attack.color,
            }),
        ];
    },

    magicBolt: (attack, { player, dir, playstyle }) => [
        shootMagicBolt(attack, player, dir, playstyle),
    ],

    chargedMagicBolt: (attack, { player, dir, playstyle, charge }) => {
        const ratio = Math.min(1, Math.max(0, charge));
        return [
            shootMagicBolt(attack, player, dir, playstyle, {
                damage: lerp(attack.minDamage, attack.maxDamage, ratio),
                speed: lerp(attack.minSpeed, attack.maxSpeed, ratio),
            }),
        ];
    },

    chargedMagicBlast: (attack, { player, dir, playstyle, charge }) => {
        const ratio = Math.min(1, Math.max(0, charge));
        return [
            shootMagicBolt(attack, player, dir, playstyle, {
                damage: lerp(attack.minDamage, attack.maxDamage, ratio),
                speed: lerp(attack.minSpeed, attack.maxSpeed, ratio),
            }),
        ];
    },

    magicVolley: (attack, { player, dir, playstyle }) => {
        const middle = (attack.count - 1) / 2;
        return Array.from({ length: attack.count }, (_, index) => {
            const direction = rotate(dir, degToRad((index - middle) * attack.spread));
            return shootMagicBolt(attack, player, direction, playstyle);
        });
    },

    magicBurst: (attack, { player, dir, aimPoint, playstyle }) => {
        const center = targetPoint(attack.range, player, dir, aimPoint);
        return [
            new MagicBurst({
                ...center,
                onHit: hitEffect(attack, player),
                source: player.center,
                radius: attack.radius,
                damage: attack.damage,
                delay: attack.delay,
                duration: attack.duration,
                color: attack.color,
                playstyle,
            }),
        ];
    },

    magicZone: (attack, { player, dir, aimPoint, playstyle }) => [
        new MagicZone({
            center: targetPoint(attack.range, player, dir, aimPoint),
            radius: attack.radius,
            duration: attack.duration,
            interval: attack.interval,
            damage: attack.damage,
            color: attack.color,
            playstyle,
            onHit: hitEffect(attack, player),
        }),
    ],

    magicStorm: (attack, { player, dir, aimPoint, playstyle }) => [
        new MagicStorm({
            center: targetPoint(attack.range, player, dir, aimPoint),
            radius: attack.radius,
            duration: attack.duration,
            interval: attack.interval,
            strikeRadius: attack.strikeRadius,
            damage: attack.damage,
            color: attack.color,
            playstyle,
            onHit: hitEffect(attack, player),
        }),
    ],

    // Like slam, but lands at the aim point.
    blast: (attack, { player, dir, aimPoint }) => [
        new Burst({
            ...targetPoint(attack.range, player, dir, aimPoint),
            onHit: hitEffect(attack, player),
            radius: attack.radius,
            damage: attack.damage,
            delay: attack.delay,
            duration: attack.duration,
            color: attack.color,
        }),
    ],

    shockwave: (attack, { player, dir, onShake }) => [
        new Shockwave({
            onHit: hitEffect(attack, player),
            origin: player.center,
            dir,
            range: attack.range,
            arc: attack.arc,
            damage: attack.damage,
            duration: attack.duration,
            delay: attack.delay,
            onStart: attack.screenShake
                ? () => onShake?.(attack.screenShake, 0.18)
                : null,
            color: attack.color,
        }),
    ],

    // Standard arrows share the same projectile implementation and specialize through config.
    arrow: (attack, { player, dir }) => [shootArrow(attack, player, dir)],
    explosiveArrow: (attack, { player, dir }) => [shootArrow(attack, player, dir)],
    piercingArrow: (attack, { player, dir }) => [shootArrow(attack, player, dir)],
    splittingArrow: (attack, { player, dir }) => [
        shootArrow(attack, player, dir, {
            splitDistance: attack.splitDistance,
            splitCount: attack.splitCount,
            splitSpread: attack.splitSpread,
            splitDamageMultiplier: attack.splitDamageMultiplier,
            pierce: attack.pierce,
        }),
    ],
    rapidArrowBurst: (attack, { player, dir }) => [
        new ArrowBurst({
            ...player.center,
            dir,
            count: attack.count,
            interval: attack.burstInterval,
            speed: attack.speed,
            maxDistance: attack.maxDistance,
            damage: attack.damage,
            color: attack.color,
            onHit: hitEffect(attack, player),
        }),
    ],
    trapArrow: (attack, { player, dir, playstyle }) => [
        shootArrow(attack, player, dir, {
            onEnd: (world, center) => world.spawn(new GroundTrap({
                player,
                center,
                radius: attack.trapRadius,
                duration: attack.trapDuration,
                damage: attack.trapDamage,
                color: attack.color,
                onHit: hitEffect(attack, player),
                charges: attack.trapCharges,
                pulseInterval: attack.trapInterval,
                maxActive: attack.maxActiveTraps,
                protectOnTrigger: attack.protectOnTrigger,
                playstyle,
            })),
        }),
    ],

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

    rain: (attack, { player, dir, aimPoint }) => [
        new RainOfArrows({
            onHit: hitEffect(attack, player),
            center: targetPoint(attack.range, player, dir, aimPoint),
            radius: attack.radius,
            duration: attack.duration,
            interval: attack.interval,
            damage: attack.damage,
            strikeRadius: attack.strikeRadius,
            delay: attack.delay,
            maxStrikes: attack.maxStrikes,
            color: attack.color,
        }),
    ],
};
