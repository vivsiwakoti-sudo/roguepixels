// Upgrade definitions. These are data only; upgrades.js validates and applies them.
//   modifiers: stat -> multiplier. Owned upgrades multiply together, so two +25% upgrades give 1.25 * 1.25.
//   requires:  ids that must already be owned before this upgrade can be offered.
//   excludes:  ids that can't be owned alongside this upgrade. The rule works in both directions.
// To add an upgrade, append an entry here. It is offered automatically once listed.

export const UPGRADES = [
    {
        id: 'vitality',
        category: 'Survival',
        name: 'Vitality',
        description: '+25% max health',
        modifiers: { maxHealth: 1.25 },
    },
    {
        id: 'iron-skin',
        category: 'Survival',
        name: 'Iron Skin',
        description: '+20% resistance to damage',
        modifiers: { resistance: 1.2 },
    },
    {
        id: 'second-wind',
        category: 'Survival',
        name: 'Second Wind',
        description: '+50% invulnerability after being hit',
        modifiers: { invulnerability: 1.5 },
    },
    {
        id: 'might',
        category: 'Offense',
        name: 'Might',
        description: '+25% attack damage',
        modifiers: { damage: 1.25 },
    },
    {
        id: 'glass-cannon',
        category: 'Offense',
        name: 'Glass Cannon',
        description: '+40% attack damage, -30% max health',
        modifiers: { damage: 1.4, maxHealth: 0.7 },
        excludes: ['vitality', 'iron-skin'],
    },
    {
        id: 'haste',
        category: 'Tempo',
        name: 'Haste',
        description: '+25% basic attack speed',
        modifiers: { attackSpeed: 1.25 },
    },
    {
        id: 'frenzy',
        category: 'Tempo',
        name: 'Frenzy',
        description: '+20% basic attack speed',
        modifiers: { attackSpeed: 1.2 },
        requires: ['haste'],
    },
    {
        id: 'quick-recovery',
        category: 'Tempo',
        name: 'Quick Recovery',
        description: '-20% ability cooldowns',
        modifiers: { abilityCooldown: 0.8 },
    },
    {
        id: 'swiftness',
        category: 'Mobility',
        name: 'Swiftness',
        description: '+20% movement speed',
        modifiers: { speed: 1.2 },
    },
];
