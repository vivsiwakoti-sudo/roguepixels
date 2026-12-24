function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function elapsed(attack) {
    if (!attack) return 0;
    return attack.progress * Math.max(0.16, (attack.delay ?? 0) + attack.duration);
}

function renderSword(ctx, color, attack, playstyle) {
    const progress = attack?.progress ?? 0;
    const stylePower = playstyle === 'Berserker' ? 1.3 : playstyle === 'Paladin' ? 0.75 : 1;
    const windup = attack?.delay > 0 ? clamp(elapsed(attack) / attack.delay, 0, 1) : 1;
    let swing = attack ? (progress - 0.5) * 1.7 : 0;
    let extend = 0;
    if (attack?.behavior === 'guard') swing = 0;
    else if (attack?.slot === 'm2') swing = -0.85 * (1 - windup) + (progress - 0.5) * 1.2;
    if (attack?.slot === 'q') extend = Math.sin(progress * Math.PI) * 5;
    if (attack?.slot === 'e') swing = progress * Math.PI * 2;
    if (attack?.slot === 'r') swing = -1.1 + progress * 1.6;
    if (attack?.slot === 'f') {
        swing = Math.sin(progress * Math.PI) * 1.2;
        extend = Math.sin(progress * Math.PI) * 4;
    }
    ctx.translate(extend, 0);
    ctx.rotate(swing * stylePower);
    const lift = attack ? Math.sin(progress * Math.PI) * (attack.slot === 'm2' ? 3 : 2) : 0;
    const bladeLength = 11 + (attack?.slot === 'f' ? extend : 0);

    ctx.fillStyle = '#101820';
    ctx.fillRect(-6, -2 + lift, 21, 5);
    ctx.fillStyle = '#795548';
    ctx.fillRect(-6, -1 + lift, 5, 3);
    ctx.fillStyle = '#d7b58a';
    ctx.fillRect(-4, -1 + lift, 1, 3);
    ctx.fillStyle = '#263238';
    ctx.fillRect(-1, -4 + lift, 2, 9);
    ctx.fillStyle = color || '#ffca28';
    ctx.fillRect(0, -1 + lift, 2, 3);

    ctx.fillStyle = '#90a4ae';
    ctx.fillRect(1, -1 + lift, bladeLength, 3);
    ctx.fillStyle = '#eceff1';
    ctx.fillRect(3, -1 + lift, bladeLength - 3, 1);
    ctx.fillStyle = '#607d8b';
    ctx.fillRect(bladeLength, -2 + lift, 2, 5);
    ctx.fillRect(bladeLength + 2, -1 + lift, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, -1 + lift, 4, 1);
}

function renderBow(ctx, color, visualState) {
    const attack = visualState.attack;
    const progress = attack?.progress ?? 0;
    const guarding = attack?.behavior === 'guard';
    const draw = visualState.isCharging
        ? visualState.chargeProgress * 4
        : attack && !guarding
            ? attack.charge * 4 * (1 - attack.progress)
            : 0;
    const recoil = attack ? Math.sin(progress * Math.PI) * 2 : 0;
    const stylePower = visualState.playstyle === 'Berserker' ? 1.25 : 1;
    if (visualState.isCharging) ctx.rotate(-visualState.chargeProgress * 0.2);
    else if (guarding) ctx.rotate(0);
    else if (attack?.slot === 'm2') ctx.rotate((0.35 - progress) * stylePower);
    else if (attack?.slot === 'q') ctx.rotate(Math.sin(progress * Math.PI) * 0.12);
    else if (attack?.slot === 'e') ctx.rotate(Math.sin(progress * Math.PI) * 0.25);
    else if (attack?.slot === 'f') ctx.rotate(-0.25 + progress * 0.5);
    else if (attack) ctx.rotate((progress - 0.5) * 0.28);

    ctx.fillStyle = '#101820';
    ctx.fillRect(-1, -10, 4, 20);
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(0, -9, 2, 3);
    ctx.fillRect(2, -6, 2, 3);
    ctx.fillRect(4, -3, 2, 6);
    ctx.fillRect(2, 3, 2, 3);
    ctx.fillRect(0, 6, 2, 3);
    ctx.fillStyle = '#d7b58a';
    ctx.fillRect(1, -7, 1, 2);
    ctx.fillRect(3, -3, 1, 6);
    ctx.fillRect(1, 5, 1, 2);

    ctx.fillStyle = '#eceff1';
    ctx.fillRect(0, -8, 1, 3);
    ctx.fillRect(1, -5, 1, 3);
    ctx.fillRect(2, -2, 1, 4);
    ctx.fillRect(1, 2, 1, 3);
    ctx.fillRect(0, 5, 1, 3);
    ctx.fillStyle = '#263238';
    ctx.fillRect(-2, -2, 4, 5);
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(-2, -1, 3, 3);

    if (visualState.isCharging || (attack && !guarding)) {
        const arrowX = 2 - draw + recoil;
        const volleys = attack?.slot === 'q' || attack?.behavior === 'volley' ? [-3, 0, 3] : [0];
        for (const spread of volleys) {
            ctx.fillStyle = '#d7ccc8';
            ctx.fillRect(arrowX, spread - 1, 10, 2);
            ctx.fillStyle = '#fff3e0';
            ctx.fillRect(arrowX + 3, spread - 1, 6, 1);
            ctx.fillStyle = '#90a4ae';
            ctx.fillRect(arrowX + 9, spread - 2, 2, 4);
            ctx.fillRect(arrowX + 11, spread - 1, 2, 2);
            ctx.fillStyle = color || '#80cbc4';
            ctx.fillRect(arrowX, spread - 2, 2, 1);
            ctx.fillRect(arrowX, spread + 1, 2, 1);
        }
        if (attack?.slot === 'e' || attack?.behavior === 'explosiveArrow') {
            ctx.fillStyle = color || '#ff8a65';
            ctx.fillRect(arrowX + 7, -3, 3, 6);
            ctx.fillRect(arrowX + 6, -2, 5, 4);
        }
        if (attack?.slot === 'r' || attack?.behavior === 'piercingArrow') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(arrowX + 12, -1, 3, 2);
        }
    }
}

function renderAbilityMotif(ctx, center, color, visualState) {
    const attack = visualState.attack;
    if (!attack) return;
    const progress = attack.progress;
    const pulse = Math.sin(progress * Math.PI);
    const elementColor = color || '#80cbc4';

    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.globalAlpha = Math.max(0.15, 1 - progress * 0.55);
    if (attack.behavior === 'guard') {
        ctx.fillStyle = elementColor;
        for (let i = 0; i < 4; i++) {
            const angle = Math.PI / 4 + i * Math.PI / 2;
            const x = Math.round(Math.cos(angle) * 13);
            const y = Math.round(Math.sin(angle) * 13);
            ctx.fillRect(x - 1, y - 1, 3, 3);
        }
    } else if (attack.slot === 'e' || attack.behavior === 'spin') {
        ctx.fillStyle = '#ffffff';
        for (const angle of [progress * Math.PI * 2, progress * Math.PI * 2 + Math.PI]) {
            ctx.fillRect(Math.round(Math.cos(angle) * 13) - 1, Math.round(Math.sin(angle) * 13) - 1, 3, 3);
        }
    } else if (attack.slot === 'r' || attack.behavior === 'slam' || attack.behavior === 'blast') {
        ctx.fillStyle = elementColor;
        const rise = Math.round((1 - progress) * 4);
        ctx.fillRect(-2, -12 - rise, 4, 2);
        ctx.fillRect(-7, -8 - rise, 2, 2);
        ctx.fillRect(5, -8 - rise, 2, 2);
    } else if (attack.slot === 'f' || attack.behavior === 'shockwave' || attack.behavior === 'rain') {
        ctx.fillStyle = elementColor;
        const spread = Math.round(5 + pulse * 8);
        ctx.fillRect(-spread, -spread, 2, 2);
        ctx.fillRect(spread, -spread, 2, 2);
        ctx.fillRect(-spread, spread, 2, 2);
        ctx.fillRect(spread, spread, 2, 2);
    } else if (attack.slot === 'q' || attack.behavior === 'dashSlash') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-9, -3, 3, 2);
        ctx.fillRect(-14, 0, 2, 2);
    } else if (attack.slot === 'm2') {
        ctx.fillStyle = elementColor;
        ctx.fillRect(-2, -13, 4, 2);
        ctx.fillRect(-1, -15, 2, 2);
    }
    if (visualState.playstyle === 'Mage' && pulse > 0.25) {
        ctx.fillStyle = elementColor;
        ctx.fillRect(-9, 5, 2, 2);
        ctx.fillRect(7, -7, 2, 2);
    } else if (visualState.playstyle === 'Berserker' && pulse > 0.25) {
        ctx.fillStyle = '#ff7043';
        ctx.fillRect(-7, 7, 2, 2);
        ctx.fillRect(6, -9, 2, 2);
    }
    ctx.restore();
}

export function renderWeapon(ctx, player, visualState) {
    if (!visualState) return;

    const direction = visualState.direction ?? player.facing;
    const directionLength = Math.hypot(direction.x, direction.y) || 1;
    const aimX = direction.x / directionLength;
    const aimY = direction.y / directionLength;
    const attack = visualState.attack;
    const angle = Math.atan2(aimY, aimX);
    const handOffset = attack ? Math.sin(attack.progress * Math.PI) * 2 : 0;
    const center = player.center;
    const playerOffset = visualState.playerOffset ?? { x: 0, y: 0 };
    const renderCenter = { x: center.x + playerOffset.x, y: center.y + playerOffset.y };

    ctx.save();
    ctx.translate(renderCenter.x + aimX * (4 + handOffset), renderCenter.y + aimY * (4 + handOffset));
    ctx.rotate(angle);
    if (visualState.name === 'Sword') renderSword(ctx, visualState.color, attack, visualState.playstyle);
    else if (visualState.name === 'Bow') renderBow(ctx, visualState.color, visualState);
    ctx.restore();
    renderAbilityMotif(ctx, renderCenter, visualState.color, visualState);
}
