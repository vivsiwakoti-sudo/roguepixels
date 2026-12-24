function renderSword(ctx, color, attack) {
    const swing = attack ? attack.progress - 0.5 : 0;
    ctx.rotate(swing * 1.7);
    const lift = attack ? Math.sin(attack.progress * Math.PI) * 2 : 0;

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
    ctx.fillRect(1, -1 + lift, 11, 3);
    ctx.fillStyle = '#eceff1';
    ctx.fillRect(3, -1 + lift, 8, 1);
    ctx.fillStyle = '#607d8b';
    ctx.fillRect(11, -2 + lift, 2, 5);
    ctx.fillRect(13, -1 + lift, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, -1 + lift, 4, 1);
}

function renderBow(ctx, color, visualState) {
    const attack = visualState.attack;
    const draw = visualState.isCharging
        ? visualState.chargeProgress * 4
        : attack
            ? attack.charge * 4 * (1 - attack.progress)
            : 0;
    const recoil = attack ? Math.sin(attack.progress * Math.PI) * 2 : 0;
    if (attack) ctx.rotate((attack.progress - 0.5) * 0.28);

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

    if (visualState.isCharging || attack) {
        const arrowX = 2 - draw + recoil;
        ctx.fillStyle = '#d7ccc8';
        ctx.fillRect(arrowX, -1, 10, 2);
        ctx.fillStyle = '#fff3e0';
        ctx.fillRect(arrowX + 3, -1, 6, 1);
        ctx.fillStyle = '#90a4ae';
        ctx.fillRect(arrowX + 9, -2, 2, 4);
        ctx.fillRect(arrowX + 11, -1, 2, 2);
        ctx.fillStyle = color || '#80cbc4';
        ctx.fillRect(arrowX, -2, 2, 1);
        ctx.fillRect(arrowX, 1, 2, 1);
    }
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

    ctx.save();
    ctx.translate(center.x + aimX * (4 + handOffset), center.y + aimY * (4 + handOffset));
    ctx.rotate(angle);
    if (visualState.name === 'Sword') renderSword(ctx, visualState.color, attack);
    else if (visualState.name === 'Bow') renderBow(ctx, visualState.color, visualState);
    ctx.restore();
}
