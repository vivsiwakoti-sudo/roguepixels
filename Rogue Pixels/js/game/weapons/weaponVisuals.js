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
    if (attack?.behavior === 'counter') {
        swing = -1.1 + progress * 2.2;
    } else if (attack?.behavior === 'swordCombo') {
        const comboStage = attack.comboStage ?? 0;
        const strike = progress * Math.PI;
        swing = comboStage === 0 ? -0.9 + strike * 0.58
            : comboStage === 1 ? 0.9 - strike * 0.58
                : -1.1 + strike * 0.82;
    } else if (attack?.behavior === 'swordThrust' || attack?.behavior === 'arcaneThrust') {
        extend = attack.delay > 0
            ? -4 * (1 - windup) + Math.sin(Math.max(0, progress - 0.45) * Math.PI) * 8
            : Math.sin(progress * Math.PI) * 8;
        swing = -0.08;
    } else if (attack?.behavior === 'parryCounter') swing = -0.75;
    else if (attack?.behavior === 'guard') swing = 0;
    else if (attack?.slot === 'm2') swing = -0.85 * (1 - windup) + (progress - 0.5) * 1.2;
    if (attack?.slot === 'q') extend = Math.sin(progress * Math.PI) * 5;
    if (attack?.behavior === 'recklessCounter') swing = Math.sin(progress * Math.PI) * 1.5;
    if (attack?.slot === 'e' && attack.behavior !== 'parryCounter') swing = progress * Math.PI * 2;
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
    const releaseProgress = attack && !guarding ? clamp(progress / 0.32, 0, 1) : 0;
    const draw = visualState.isCharging
        ? visualState.chargeProgress * 6
        : attack && !guarding
            ? attack.charge * 6 * (1 - releaseProgress)
            : 0;
    const recoil = attack && !guarding ? Math.sin(releaseProgress * Math.PI) * 2 : 0;
    const stylePower = visualState.playstyle === 'Berserker' ? 1.25 : 1;
    if (visualState.isCharging) ctx.rotate(-visualState.chargeProgress * 0.28);
    else if (guarding) ctx.rotate(0);
    else if (attack?.slot === 'm2') ctx.rotate((0.42 * (1 - releaseProgress) - 0.12) * stylePower);
    else if (attack?.slot === 'q') ctx.rotate(Math.sin(progress * Math.PI) * 0.12);
    else if (attack?.slot === 'e') ctx.rotate(Math.sin(progress * Math.PI) * 0.25);
    else if (attack?.slot === 'f') ctx.rotate(-0.25 + progress * 0.5);
    else if (attack) ctx.rotate((progress - 0.5) * 0.28);

    ctx.translate(-draw * 0.35 + recoil, 0);
    ctx.fillStyle = '#101820';
    ctx.fillRect(-1, -10, 4, 20);
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(-draw * 0.18, -9, 2, 3);
    ctx.fillRect(2 - draw * 0.12, -6, 2, 3);
    ctx.fillRect(4 - draw * 0.06, -3, 2, 6);
    ctx.fillRect(2 - draw * 0.12, 3, 2, 3);
    ctx.fillRect(-draw * 0.18, 6, 2, 3);
    ctx.fillStyle = '#d7b58a';
    ctx.fillRect(1 - draw * 0.18, -7, 1, 2);
    ctx.fillRect(3 - draw * 0.08, -3, 1, 6);
    ctx.fillRect(1 - draw * 0.18, 5, 1, 2);

    ctx.fillStyle = '#eceff1';
    ctx.fillRect(-draw * 0.2, -8, 1, 3);
    ctx.fillRect(1 - draw * 0.15, -5, 1, 3);
    ctx.fillRect(2 - draw * 0.1, -2, 1, 4);
    ctx.fillRect(1 - draw * 0.15, 2, 1, 3);
    ctx.fillRect(-draw * 0.2, 5, 1, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, -8, 1, 2);
    ctx.fillRect(2, 6, 1, 2);
    ctx.fillStyle = '#263238';
    ctx.fillRect(-2 - draw, -2, 4, 1);
    ctx.fillRect(-2 - draw * 0.65, -1, 3, 1);
    ctx.fillRect(-2 - draw * 0.3, 0, 3, 1);
    ctx.fillRect(-2 - draw * 0.65, 1, 3, 1);
    ctx.fillRect(-2 - draw, 2, 4, 1);
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(-2 - draw * 0.65, -1, 2, 3);

    if (visualState.isCharging || (attack && !guarding)) {
        const arrowX = visualState.isCharging
            ? 2 - draw
            : 2 - attack.charge * 6 + releaseProgress * (18 + attack.charge * 4);
        const arrowOpacity = visualState.isCharging ? 1 : 1 - releaseProgress * 0.45;
        const volleys = attack?.behavior === 'rapidArrowBurst'
            ? [-3, 0, 3]
            : attack?.slot === 'q' || attack?.behavior === 'volley' ? [-3, 0, 3] : [0];
        for (const spread of volleys) {
            ctx.globalAlpha = arrowOpacity;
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
        if (attack?.behavior === 'trapArrow') {
            ctx.fillStyle = color || '#ff8a65';
            ctx.fillRect(arrowX + 6, -3, 4, 6);
            ctx.fillRect(arrowX + 5, -2, 6, 4);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(arrowX + 7, -1, 2, 2);
        } else if (attack?.behavior === 'explosiveArrow' || attack?.explosionRadius > 0) {
            ctx.fillStyle = color || '#ff8a65';
            ctx.fillRect(arrowX + 7, -3, 3, 6);
            ctx.fillRect(arrowX + 6, -2, 5, 4);
        }
        if (attack?.behavior === 'splittingArrow') {
            ctx.fillStyle = color || '#b39ddb';
            for (const branch of [-1, 1]) {
                ctx.fillRect(arrowX + 8, branch * 3 - 1, 5, 2);
                ctx.fillRect(arrowX + 12, branch * 4 - 1, 3, 2);
            }
        } else if (attack?.slot === 'r' || attack?.behavior === 'piercingArrow') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(arrowX + 12, -1, 3, 2);
        }
        ctx.globalAlpha = 1;
    }
}

function renderWarhammer(ctx, visualState) {
    const attack = visualState.attack;
    const style = visualState.playstyle;
    const palette = {
        Balanced: { iron: '#8798a6', edge: '#e6edf0', trim: '#69cce0' },
        Berserker: { iron: '#71404a', edge: '#e9a17a', trim: '#ff6049' },
        Paladin: { iron: '#a78b42', edge: '#fff1b5', trim: '#ffd45a' },
        Mage: { iron: '#544a88', edge: '#d8c3ff', trim: '#b388ff' },
    }[style] ?? { iron: '#8798a6', edge: '#e6edf0', trim: '#69cce0' };
    const age = visualState.animationTime ?? 0;
    const movementBlend = visualState.movementBlend ?? (visualState.isMoving ? 1 : 0);
    const gaitBob = Math.sin((visualState.gaitPhase ?? 0) * 2) * movementBlend * 0.9;
    const idleBob = Math.sin(age * 3) * (1 - movementBlend) * 0.45;
    const bob = gaitBob + idleBob;
    const progress = attack
        ? clamp((elapsed(attack) - (attack.delay ?? 0)) / Math.max(0.001, attack.duration), 0, 1)
        : 0;
    let swing = Math.sin(age * 2.5) * 0.035;

    if (attack?.behavior === 'guard') swing = -0.8;
    else if (attack?.behavior === 'spin') swing = progress * Math.PI * 2;
    else if (attack?.slot === 'q') swing = -0.35 + progress * 0.7;
    else if (attack?.slot === 'e') swing = Math.sin(progress * Math.PI * 4) * 0.22;
    else if (attack?.slot === 'r') swing = progress * Math.PI * 2;
    else if (attack?.slot === 'f') swing = -2.5 + progress * 3;
    else if (attack?.slot === 'm2') swing = -2.1 + progress * 2.6;
    else if (attack) swing = -1.5 + progress * 1.8;

    if (style === 'Berserker' && attack) swing *= 1.2;
    if (style === 'Paladin' && attack?.behavior !== 'guard') swing *= 0.82;
    if (style === 'Mage') swing += Math.sin(age * 4) * 0.08;

    ctx.translate(0, bob + (attack ? -Math.sin(progress * Math.PI) * 2 : 0));
    ctx.rotate(swing);

    ctx.fillStyle = '#211a1c';
    ctx.fillRect(-5, -2, 25, 5);
    ctx.fillStyle = '#68452f';
    ctx.fillRect(-4, -1, 22, 3);
    ctx.fillStyle = '#c5a36c';
    ctx.fillRect(0, -1, 2, 1);
    ctx.fillRect(7, -1, 2, 1);
    ctx.fillRect(14, -1, 2, 1);

    ctx.fillStyle = '#25212a';
    ctx.fillRect(12, -9, 11, 18);
    ctx.fillRect(10, -6, 15, 12);
    ctx.fillStyle = palette.iron;
    ctx.fillRect(14, -7, 7, 14);
    ctx.fillRect(12, -5, 11, 10);
    ctx.fillStyle = palette.edge;
    ctx.fillRect(15, -6, 2, 4);
    ctx.fillRect(13, -4, 2, 8);
    ctx.fillStyle = palette.trim;
    ctx.fillRect(17, -2, 4, 4);
    ctx.fillRect(14, -1, 3, 2);

    if (style === 'Berserker') {
        ctx.fillStyle = '#ff7043';
        ctx.fillRect(22, -7, 2, 3);
        ctx.fillRect(22, 4, 2, 3);
    } else if (style === 'Mage') {
        ctx.fillStyle = '#f3e5ff';
        ctx.fillRect(17, -1, 2, 2);
        ctx.fillRect(23, -3, 2, 2);
    } else if (style === 'Paladin') {
        ctx.fillStyle = '#fff8d8';
        ctx.fillRect(16, -1, 7, 2);
        ctx.fillRect(18, -4, 2, 8);
    } else {
        ctx.fillStyle = '#f1fbff';
        ctx.fillRect(15, -5, 2, 2);
        ctx.fillRect(20, 3, 2, 2);
    }
}

function renderWarhammerStyleEffect(ctx, center, visualState) {
    const attack = visualState.attack;
    if (!attack) return;
    const progress = attack.progress;
    const pulse = Math.sin(progress * Math.PI);
    const color = {
        Balanced: '#69cce0',
        Berserker: '#ff6049',
        Paladin: '#ffd45a',
        Mage: '#b388ff',
    }[visualState.playstyle] ?? '#69cce0';

    ctx.save();
    ctx.translate(Math.round(center.x), Math.round(center.y));
    ctx.globalAlpha = 0.35 + pulse * 0.55;
    ctx.fillStyle = color;
    if (visualState.playstyle === 'Mage') {
        for (let index = 0; index < 4; index++) {
            const angle = progress * Math.PI * 2 + index * Math.PI / 2;
            ctx.fillRect(Math.round(Math.cos(angle) * 13) - 1, Math.round(Math.sin(angle) * 13) - 1, 3, 3);
        }
    } else if (visualState.playstyle === 'Berserker') {
        ctx.fillRect(-10 - Math.round(pulse * 3), -5, 3, 2);
        ctx.fillRect(8 + Math.round(pulse * 3), 3, 2, 3);
        ctx.fillRect(-3, 10 + Math.round(pulse * 2), 3, 2);
    } else if (visualState.playstyle === 'Paladin') {
        ctx.fillRect(-2, -12, 4, 2);
        ctx.fillRect(-8, -6, 2, 4);
        ctx.fillRect(6, 3, 2, 4);
        if (attack.behavior === 'guard') {
            ctx.strokeStyle = color;
            ctx.lineWidth = 1;
            ctx.strokeRect(-10, -10, 20, 20);
        }
    } else {
        ctx.fillRect(-9, 4, 3, 2);
        ctx.fillRect(7, -8, 2, 3);
        ctx.fillRect(4, 8, 3, 2);
    }
    ctx.restore();
}

function renderMagicStaff(ctx, visualState) {
    const attack = visualState.attack;
    const style = visualState.playstyle;
    const palette = {
        Berserker: { wood: '#70403d', metal: '#d96956', glow: '#ff7043', core: '#ffe0a8' },
        Balanced: { wood: '#72563f', metal: '#63a8c1', glow: '#80deea', core: '#e4ffff' },
        Mage: { wood: '#463a70', metal: '#9275dc', glow: '#b388ff', core: '#f3e5ff' },
        Paladin: { wood: '#89703a', metal: '#e4c75d', glow: '#ffd45a', core: '#fff8e1' },
    }[style] ?? { wood: '#72563f', metal: '#63a8c1', glow: '#80deea', core: '#e4ffff' };
    const progress = attack
        ? clamp((elapsed(attack) - (attack.delay ?? 0)) / Math.max(0.001, attack.duration), 0, 1)
        : 0;
    const charge = visualState.isCharging
        ? visualState.chargeProgress
        : attack?.slot === 'm2' ? attack.charge : 0;
    const cast = attack ? Math.sin(progress * Math.PI) : 0;

    ctx.translate(0, -charge * 3 - cast * 2);
    ctx.rotate(Math.PI / 2 + (attack ? (progress - 0.5) * 0.5 : Math.sin(progress * 2) * 0.025));
    ctx.fillStyle = '#211b28';
    ctx.fillRect(-3, -13, 7, 27);
    ctx.fillStyle = palette.wood;
    ctx.fillRect(-2, -12, 4, 23);
    ctx.fillStyle = '#d7b58a';
    ctx.fillRect(-2, 5, 4, 2);
    ctx.fillRect(-2, -5, 4, 1);
    ctx.fillStyle = palette.metal;
    ctx.fillRect(-5, -15, 11, 4);
    ctx.fillRect(-3, -18, 7, 3);
    ctx.fillRect(-4, -20, 9, 3);
    ctx.fillStyle = palette.glow;
    ctx.fillRect(-2, -22, 5, 5);
    ctx.fillRect(-5, -19, 3, 3);
    ctx.fillRect(3, -18, 3, 3);
    ctx.fillStyle = palette.core;
    ctx.fillRect(-1, -21, 2, 3);

    if (charge > 0 || cast > 0.4) {
        ctx.globalAlpha = 0.35 + charge * 0.45 + cast * 0.2;
        ctx.fillStyle = palette.glow;
        ctx.fillRect(-7, -18, 2, 2);
        ctx.fillRect(6, -15, 2, 2);
        ctx.fillRect(-6, -24, 2, 2);
        ctx.globalAlpha = 1;
    }
}

function renderMagicStaffEffect(ctx, center, visualState) {
    const attack = visualState.attack;
    if (!attack) return;
    const colors = {
        Berserker: '#ff7043',
        Balanced: '#80deea',
        Mage: '#b388ff',
        Paladin: '#ffd45a',
    };
    const color = colors[visualState.playstyle] ?? '#80deea';
    const pulse = Math.sin(attack.progress * Math.PI);
    const radius = attack.radius ?? 10;
    ctx.save();
    ctx.translate(Math.round(center.x), Math.round(center.y));
    ctx.globalAlpha = 0.35 + pulse * 0.5;
    ctx.fillStyle = color;
    if (attack.behavior === 'magicVolley') {
        const count = attack.count ?? 3;
        for (let index = 0; index < count; index++) {
            const offset = (index - (count - 1) / 2) * 5;
            ctx.fillRect(Math.round(offset), -4 - Math.round(pulse * 3), 3, 3);
        }
    } else if (attack.behavior === 'magicZone' || attack.behavior === 'magicStorm') {
        for (let index = 0; index < 4; index++) {
            const angle = attack.progress * Math.PI * 2 + index * Math.PI / 2;
            const distance = radius * 0.45;
            ctx.fillRect(Math.round(Math.cos(angle) * distance) - 1, Math.round(Math.sin(angle) * distance) - 1, 3, 3);
        }
    } else if (visualState.playstyle === 'Mage') {
        ctx.fillRect(-2, -12, 4, 2);
        ctx.fillRect(-9, 3, 2, 2);
        ctx.fillRect(7, -5, 2, 2);
    } else if (visualState.playstyle === 'Paladin') {
        ctx.fillRect(-2, -11, 4, 2);
        ctx.fillRect(-7, -6, 2, 3);
        ctx.fillRect(5, 3, 2, 3);
    } else if (visualState.playstyle === 'Berserker') {
        ctx.fillRect(-10, -3, 3, 2);
        ctx.fillRect(7, 2, 3, 2);
    } else {
        ctx.fillRect(-8, -5, 2, 2);
        ctx.fillRect(6, 4, 2, 2);
    }
    ctx.restore();
}

function drawDagger(ctx, color) {
    ctx.fillStyle = '#101820';
    ctx.fillRect(-6, -2, 8, 5);
    ctx.fillStyle = '#795548';
    ctx.fillRect(-5, -1, 4, 3);
    ctx.fillStyle = '#d7b58a';
    ctx.fillRect(-4, -1, 2, 1);
    ctx.fillRect(-3, 1, 2, 1);
    ctx.fillStyle = '#263238';
    ctx.fillRect(-1, -4, 2, 9);
    ctx.fillStyle = color || '#eceff1';
    ctx.fillRect(0, -2, 8, 5);
    ctx.fillRect(8, -1, 3, 3);
    ctx.fillRect(11, 0, 2, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, -1, 6, 1);
    ctx.fillStyle = '#90a4ae';
    ctx.fillRect(8, 1, 3, 1);
}

function daggerAttackProgress(attack) {
    const totalDuration = attack.totalDuration ?? attack.duration;
    return clamp(
        (attack.progress * totalDuration - (attack.delay ?? 0)) / Math.max(0.001, attack.duration),
        0,
        1,
    );
}

function renderDualDaggers(ctx, direction, visualState, center) {
    const attack = visualState.attack;
    if (attack?.behavior === 'returningBlades') return;
    const progress = attack ? daggerAttackProgress(attack) : 0;
    const angle = Math.atan2(direction.y, direction.x);
    const accent = attack?.color ?? visualState.color ?? '#eceff1';
    const power = visualState.playstyle === 'Berserker' ? 1.25 : 1;
    const hands = visualState.handAnchors?.daggers;

    for (const side of [-1, 1]) {
        let swing = side * 0.2;
        let reach = 0;
        if (attack?.behavior === 'guard') {
            swing = side * 0.62;
        } else if (attack?.slot === 'm1') {
            const isSlashing = attack.side === side;
            swing = isSlashing ? side * (-0.95 + progress * 1.9) : side * 0.24;
            reach = isSlashing ? Math.sin(progress * Math.PI) * 3 : 0;
        } else if (attack?.behavior === 'daggerCrosscut') {
            const phase = progress < 0.5 ? progress * 2 : (progress - 0.5) * 2;
            swing = side * (progress < 0.5 ? -0.9 + phase * 0.5 : -0.4 + phase * 1.3);
            reach = Math.sin(progress * Math.PI) * 3;
        } else if (attack?.behavior === 'daggerStep') {
            swing = side * (progress < 0.58 ? 0.45 : -0.8 + (progress - 0.58) * 1.9);
            reach = Math.max(0, progress - 0.58) * 7;
        } else if (attack?.slot === 'm2') {
            swing = side * (1.05 - progress * 2.1);
            reach = Math.sin(progress * Math.PI) * 2;
        } else if (attack?.behavior === 'dashSlash') {
            swing = side * (0.48 - progress * 0.96);
            reach = Math.sin(progress * Math.PI) * 4;
        } else if (attack?.behavior === 'spin' || attack?.behavior === 'daggerOrbit') {
            swing = side * (progress * Math.PI * (attack.slot === 'f' ? 6 : 2));
        } else if (attack?.behavior === 'flurry') {
            const strike = Math.floor(progress * (attack.hits ?? 6));
            swing = side * (0.85 - ((strike + (side === 1 ? 1 : 0)) % 2) * 1.7);
            reach = Math.sin(progress * (attack.hits ?? 6) * Math.PI) * 2;
        } else if (attack?.behavior === 'shockwave' || attack?.behavior === 'blast') {
            swing = side * (0.7 - progress * 1.4);
            reach = Math.sin(progress * Math.PI) * 3;
        } else if (attack) {
            swing = side * (0.35 - progress * 0.7);
        }

        const hand = hands?.[side === 1 ? 0 : 1];
        const handX = hand?.x ?? center.x + direction.x * 4 + direction.y * side * 4;
        const handY = hand?.y ?? center.y + direction.y * 4 - direction.x * side * 4;
        ctx.save();
        ctx.translate(handX + direction.x * reach, handY + direction.y * reach);
        ctx.rotate(angle + swing * power);
        if (visualState.playstyle === 'Mage' && progress > 0) {
            ctx.fillStyle = accent;
            ctx.fillRect(-2, -4, 2, 2);
        } else if (visualState.playstyle === 'Berserker' && attack) {
            ctx.fillStyle = '#ff7043';
            ctx.fillRect(-2, 3, 2, 2);
        } else if (visualState.playstyle === 'Paladin' && attack?.slot === 'm2') {
            ctx.fillStyle = '#fff8e1';
            ctx.fillRect(-3, -1, 2, 2);
        }
        drawDagger(ctx, accent);
        ctx.restore();
    }
}

function renderDaggerEffects(ctx, center, direction, visualState) {
    const attack = visualState.attack;
    if (!attack || attack.behavior === 'guard') return;
    const progress = daggerAttackProgress(attack);
    const baseAngle = Math.atan2(direction.y, direction.x);
    const color = attack.color ?? visualState.color ?? '#eceff1';
    const alpha = 0.2 + (1 - progress) * 0.6;
    const radius = attack.radius ?? attack.range ?? attack.distance ?? 18;
    const arc = (attack.arc ?? 100) * Math.PI / 180;

    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;

    if (attack.behavior === 'spin' || attack.behavior === 'flurry' || attack.behavior === 'daggerOrbit') {
        const blades = attack.behavior === 'flurry' ? 3 : 2;
        const turns = attack.behavior === 'daggerOrbit' ? 2 : attack.behavior === 'flurry' ? 8 : 4;
        for (let index = 0; index < blades; index++) {
            const angle = baseAngle + progress * Math.PI * turns
                + index * Math.PI * 2 / blades;
            ctx.save();
            ctx.rotate(angle);
            ctx.fillRect(radius * 0.25, -1, radius * 0.7, 3);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(radius * 0.35, -1, radius * 0.48, 1);
            ctx.restore();
            ctx.fillStyle = color;
        }
    } else if (attack.behavior === 'daggerCrosscut') {
        const halfCross = arc * 0.22;
        for (const offset of [-halfCross, halfCross]) {
            ctx.save();
            ctx.rotate(baseAngle + offset);
            ctx.fillRect(5, -2, radius, 4);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(8, -1, Math.max(2, radius - 4), 1);
            ctx.restore();
            ctx.fillStyle = color;
        }
    } else if (attack.behavior === 'daggerStep') {
        ctx.save();
        ctx.rotate(baseAngle);
        const dashProgress = Math.min(1, progress / 0.58);
        ctx.globalAlpha *= 1 - dashProgress;
        ctx.fillRect(-radius * dashProgress, -2, radius * dashProgress, 4);
        ctx.restore();
    } else if (attack.behavior === 'slam') {
        const phase = progress * Math.PI * 2;
        for (let index = 0; index < 4; index++) {
            const angle = phase + index * Math.PI / 2;
            ctx.fillRect(Math.cos(angle) * 9 - 2, Math.sin(angle) * 9 - 1, 5, 3);
        }
    } else {
        const sweepAngle = baseAngle - arc / 2 + arc * progress;
        ctx.save();
        ctx.rotate(sweepAngle);
        const reach = Math.max(12, Math.min(attack.range ?? attack.distance ?? 22, 120));
        ctx.fillRect(5, -2, reach, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(8, -1, Math.max(2, reach - 5), 1);
        if (attack.slot === 'm2') {
            ctx.rotate(arc * (progress < 0.5 ? -0.5 : 0.5));
            ctx.fillRect(5, 2, reach * 0.8, 3);
        }
        ctx.restore();
    }
    ctx.restore();
}

function renderSwordSweep(ctx, center, direction, visualState) {
    const attack = visualState.attack;
    if (!attack || !['slash', 'swordCombo', 'dashSlash', 'shockwave'].includes(attack.behavior)) return;
    const totalDuration = attack.totalDuration ?? attack.duration;
    const activeProgress = clamp(
        (attack.progress * totalDuration - (attack.delay ?? 0)) / Math.max(0.001, attack.duration),
        0,
        1,
    );
    const comboStage = attack.comboStage ?? 0;
    const sweepArc = (attack.arc ?? 90) * Math.PI / 180
        * (attack.behavior === 'swordCombo' && comboStage === 2 ? 1.25 : 1);
    const angle = Math.atan2(direction.y, direction.x) - sweepArc / 2 + sweepArc * activeProgress;
    const reach = Math.max(10, Math.min(
        attack.behavior === 'swordCombo' && comboStage === 2
            ? attack.finisherRange ?? attack.range ?? 24
            : attack.range ?? 24,
        160,
    ));
    const power = 1 - activeProgress;

    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.22 + power * 0.48;
    ctx.fillStyle = visualState.color || '#eceff1';
    ctx.fillRect(5, -2, reach, 5);
    ctx.globalAlpha = 0.85 * power;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, -1, Math.max(2, reach - 4), 1);
    ctx.fillStyle = visualState.color || '#90a4ae';
    ctx.fillRect(5, -3, 2, 2);
    ctx.fillRect(reach + 3, -1, 2, 2);
    ctx.restore();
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

    const direction = visualState.attack?.direction ?? visualState.direction ?? player.facing;
    const directionLength = Math.hypot(direction.x, direction.y) || 1;
    const aimX = direction.x / directionLength;
    const aimY = direction.y / directionLength;
    const attack = visualState.attack;
    const angle = Math.atan2(aimY, aimX);
    const center = player.center;
    const playerOffset = visualState.playerOffset ?? { x: 0, y: 0 };
    const renderCenter = { x: center.x + playerOffset.x, y: center.y + playerOffset.y };
    const mainHand = visualState.handAnchors?.main ?? {
        x: renderCenter.x + aimX * 5,
        y: renderCenter.y + aimY * 5,
    };
    const gripOffset = visualState.name === 'Sword' ? 3 : visualState.name === 'Warhammer' ? -2 : 0;
    const weaponX = mainHand.x + aimX * gripOffset;
    const weaponY = mainHand.y + aimY * gripOffset;

    ctx.save();
    ctx.translate(weaponX, weaponY);
    ctx.rotate(angle);
    if (visualState.name === 'Sword') renderSword(ctx, visualState.color, attack, visualState.playstyle);
    else if (visualState.name === 'Bow') renderBow(ctx, visualState.color, visualState);
    else if (visualState.name === 'Warhammer') renderWarhammer(ctx, visualState);
    else if (visualState.name === 'Magic Staff') renderMagicStaff(ctx, visualState);
    ctx.restore();
    if (visualState.name === 'Sword') renderSwordSweep(ctx, renderCenter, { x: aimX, y: aimY }, visualState);
    else if (visualState.name === 'Dual Daggers') {
        renderDualDaggers(ctx, { x: aimX, y: aimY }, visualState, renderCenter);
        renderDaggerEffects(ctx, renderCenter, { x: aimX, y: aimY }, visualState);
    } else if (visualState.name === 'Warhammer') renderWarhammerStyleEffect(ctx, renderCenter, visualState);
    else if (visualState.name === 'Magic Staff') renderMagicStaffEffect(ctx, renderCenter, visualState);
    renderAbilityMotif(ctx, renderCenter, visualState.color, visualState);
}
