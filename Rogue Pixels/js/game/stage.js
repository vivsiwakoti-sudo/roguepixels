import { Arena } from './arena.js';
import { createEnemy } from './enemy.js';

const PLACEMENT_ATTEMPTS = 50;

// Builds one stage in a configured world. Stage 0 is the pre-game selection screen.
export function createStage(config, world, stage, rng = Math.random) {
    if (!Number.isInteger(stage) || stage < 0 || stage > world.stageCount) {
        throw new Error(`Stage must be between 0 and ${world.stageCount}`);
    }

    const arena = new Arena(config.arena);
    const scaling = {
        health: 1 + config.stages.enemyHealthPerStage * stage,
        damage: 1 + config.stages.enemyDamagePerStage * stage,
    };

    const playerCenter = { x: arena.width / 2, y: arena.height / 2 };
    const taken = [playerCenter];
    const enemyTypes = getStageEnemyTypes(world, stage, rng);
    const enemies = enemyTypes.map((type) => {
        const definition = config.enemyTypes[type];
        if (!definition) throw new Error(`Unknown enemy type "${type}" in world "${world.name}"`);

        const center = findSpawnCenter(arena, definition, taken, rng, config.stages.minSpawnDistance);
        taken.push(center);
        return createAtCenter(type, definition, center, config, scaling);
    });

    return { arena, enemies };
}

function getStageEnemyTypes(world, stage, rng) {
    if (stage === 0) return [];

    const bossStage = world.bossStages?.[stage];
    if (bossStage) {
        if (!Number.isInteger(bossStage.supportingEnemyCount) || bossStage.supportingEnemyCount < 0) {
            throw new Error(`Invalid supportingEnemyCount for stage ${stage} in world "${world.name}"`);
        }
        return [
            bossStage.enemyType,
            ...Array(bossStage.supportingEnemyCount).fill(bossStage.supportingEnemyType),
        ];
    }

    if (!Array.isArray(world.normalEnemyTypes) || world.normalEnemyTypes.length === 0) {
        throw new Error(`World "${world.name}" must define at least one normal enemy type`);
    }
    return Array.from({ length: stage }, () => {
        const index = Math.min(world.normalEnemyTypes.length - 1, Math.floor(rng() * world.normalEnemyTypes.length));
        return world.normalEnemyTypes[index];
    });
}

function createAtCenter(typeId, definition, center, config, scaling) {
    return createEnemy(
        definition,
        config.player,
        center.x - definition.width / 2,
        center.y - definition.height / 2,
        scaling,
        typeId,
    );
}

// Tries a few random centers and keeps the first one far enough from `taken`.
// If none qualifies, the last attempt is used so the stage can still be built.
function findSpawnCenter(arena, definition, taken, rng, minDistance) {
    const { left, top, right, bottom } = arena.innerBounds;
    let center;
    for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS; attempt++) {
        center = {
            x: left + definition.width / 2 + rng() * (right - left - definition.width),
            y: top + definition.height / 2 + rng() * (bottom - top - definition.height),
        };
        const isClear = taken.every((point) => Math.hypot(center.x - point.x, center.y - point.y) >= minDistance);
        if (isClear) break;
    }
    return center;
}
