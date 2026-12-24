import { Arena } from './arena.js';
import { createEnemy } from './enemy.js';

const PLACEMENT_ATTEMPTS = 50;

// Builds one stage's world: a fresh arena with enemies at random spots. The player starts at the arena center.
// Enemies get linearly stronger each stage, and stage 0 uses base stats.
export function createStage(config, stage, rng = Math.random) {
    const arena = new Arena(config.arena);
    const scaling = {
        health: 1 + config.stages.enemyHealthPerStage * stage,
        damage: 1 + config.stages.enemyDamagePerStage * stage,
    };

    const playerCenter = { x: arena.width / 2, y: arena.height / 2 };
    const taken = [playerCenter];
    const enemies = config.stageEnemies.map((type) => {
        const definition = config.enemyTypes[type];
        if (!definition) throw new Error(`Unknown enemy type "${type}" in config.stageEnemies`);

        const center = findSpawnCenter(arena, definition, taken, rng, config.stages.minSpawnDistance);
        taken.push(center);
        return createAtCenter(definition, center, config, scaling);
    });

    if (rng() < config.stages.strongEnemyChance) {
        const definition = config.enemyTypes.strong;
        if (!definition) throw new Error('Missing enemy type "strong" in config.enemyTypes');

        const center = findSpawnCenter(arena, definition, taken, rng, config.stages.minSpawnDistance);
        enemies.push(createAtCenter(definition, center, config, scaling));
    }

    return { arena, enemies };
}

function createAtCenter(definition, center, config, scaling) {
    return createEnemy(
        definition,
        config.player,
        center.x - definition.width / 2,
        center.y - definition.height / 2,
        scaling,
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
