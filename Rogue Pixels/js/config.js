export const CONFIG = {
    // Each logical (art) pixel is drawn as a pixelScale x pixelScale block on screen.
    pixelScale: 3,
    backgroundColor: '#000000',

    arena: {
        width: 960,
        height: 720,
        wallThickness: 32,
        wallColor: '#14141e',
        floorTileWidth: 52,
        floorTileHeight: 40,
        floorMortarColor: '#11191b',
        floorColors: ['#354549', '#3d4e52', '#43565a', '#303f43'],
        floorSpeckleColors: ['#263438', '#506166', '#718084', '#1e2b2f'],
    },

    player: {
        width: 12,
        height: 12,
        speed: 90,
        maxHealth: 100,
        color: '#4fc3f7',
        attackDamage: 25,             // base damage stat; enemy damage multipliers are derived from it
        attackSpeed: 1,               // multiplier on basic (M1) attack speed; 1 = 100%
        resistance: 1,                // toughness multiplier; damage taken is divided by it, 1 = no change
        invulnerabilityDuration: 1,   // seconds of immunity after taking damage
    },

    // Input codes are KeyboardEvent.code values, or 'Mouse0' (left) / 'Mouse2' (right) for mouse buttons.
    controls: {
        weaponSlots: {
            m1: { code: 'Mouse0', label: 'LMB' },
            m2: { code: 'Mouse2', label: 'RMB' },
            q: { code: 'KeyQ', label: 'Q' },
            e: { code: 'KeyE', label: 'E' },
            r: { code: 'KeyR', label: 'R' },
            f: { code: 'KeyF', label: 'F' },
        },
        switchElement: { code: 'Space', label: 'SPACE' },
        openMenu: 'Escape',
    },

    // Each moveset slot has a behavior (see js/game/weapons/behaviors.js) and its own numbers.
    // trigger: 'hold' = auto-fires while held, 'press' = fires once per press,
    //          'charge' = hold to charge, fires on release.
    // All distances are in logical pixels; cooldown and durations are in seconds.
    // Optional on-hit values: burnDamage/poisonDamage (per second) + their duration, slow (speed multiplier)
    // + slowDuration, freezeDuration, stunDuration, and lifesteal (fraction of damage dealt that heals the player).
    weapons: {
        sword: {
            name: 'Sword',
            moveset: {
                m1: { name: 'Slash', behavior: 'slash', trigger: 'hold', damage: 25, cooldown: 0.4, range: 31.5, arc: 90, duration: 0.15, color: 'rgba(255, 255, 255, 0.6)' },
                m2: { name: 'Heavy', behavior: 'slash', trigger: 'press', damage: 50, cooldown: 1.2, range: 22, arc: 120, delay: 0.25, duration: 0.2, color: 'rgba(255, 213, 79, 0.7)' },
                q: { name: 'Dash', behavior: 'dashSlash', trigger: 'press', damage: 30, cooldown: 3, range: 16, arc: 120, distance: 56, duration: 0.15, color: 'rgba(129, 212, 250, 0.7)' },
                e: { name: 'Spin', behavior: 'spin', trigger: 'press', damage: 15, cooldown: 5, radius: 26, hits: 3, interval: 0.2, color: 'rgba(255, 255, 255, 0.4)' },
                r: { name: 'Slam', behavior: 'slam', trigger: 'press', damage: 60, cooldown: 6, radius: 48, delay: 0.35, duration: 0.2, color: 'rgba(255, 138, 101, 0.7)' },
                f: { name: 'Shockwave', behavior: 'shockwave', trigger: 'press', damage: 90, cooldown: 15, range: 96, arc: 150, duration: 0.5, color: 'rgba(255, 255, 255, 0.8)' },
            },
        },
        bow: {
            name: 'Bow',
            moveset: {
                m1: { name: 'Arrow', behavior: 'arrow', trigger: 'hold', damage: 20, cooldown: 0.35, speed: 320, maxDistance: 260, color: '#d7ccc8' },
                m2: { name: 'Charged', behavior: 'chargedArrow', trigger: 'charge', minDamage: 20, maxDamage: 80, minSpeed: 240, maxSpeed: 480, maxCharge: 1, maxDistance: 340, cooldown: 0.6, color: '#ffe082' },
                q: { name: 'Triple', behavior: 'volley', trigger: 'press', damage: 15, cooldown: 4, count: 3, spread: 12, speed: 300, maxDistance: 260, color: '#d7ccc8' },
                e: { name: 'Explosive', behavior: 'explosiveArrow', trigger: 'press', damage: 20, cooldown: 5, speed: 280, maxDistance: 280, explosionRadius: 40, explosionDamage: 45, color: '#ff8a65' },
                r: { name: 'Piercing', behavior: 'piercingArrow', trigger: 'press', damage: 35, cooldown: 6, speed: 420, maxDistance: 340, pierce: 2, color: '#b39ddb' },
                f: { name: 'Rain', behavior: 'rain', trigger: 'press', damage: 15, cooldown: 20, range: 220, radius: 56, duration: 2.5, interval: 0.1, strikeRadius: 6, color: 'rgba(215, 204, 200, 0.8)' },
            },
        },
        dualDaggers: {
            name: 'Dual Daggers',
            moveset: {
                m1: { name: 'Twin Flick', behavior: 'slash', trigger: 'hold', damage: 9, cooldown: 0.18, range: 13, arc: 100, duration: 0.07, color: 'rgba(230, 245, 255, 0.75)' },
                m2: { name: 'Crosscut', behavior: 'daggerCrosscut', trigger: 'press', damage: 13, cooldown: 0.9, range: 18, arc: 150, delay: 0.04, duration: 0.18, color: 'rgba(255, 255, 255, 0.85)' },
                q: { name: 'Flash Step', behavior: 'daggerStep', trigger: 'press', damage: 18, cooldown: 2.4, range: 15, arc: 110, distance: 54, dashDuration: 0.14, duration: 0.24, color: 'rgba(129, 212, 250, 0.8)' },
                e: { name: 'Orbiting Blades', behavior: 'daggerOrbit', trigger: 'press', damage: 8, cooldown: 4.5, radius: 19, hits: 4, interval: 0.14, color: 'rgba(220, 235, 245, 0.8)' },
                r: { name: 'Twin Flurry', behavior: 'flurry', trigger: 'press', damage: 6, cooldown: 6.5, radius: 22, hits: 6, interval: 0.075, color: 'rgba(200, 225, 255, 0.85)' },
                f: { name: 'Dagger Tempest', behavior: 'spin', trigger: 'press', damage: 8, cooldown: 16, radius: 34, hits: 10, interval: 0.065, color: 'rgba(255, 255, 255, 0.9)' },
            },
        },
        warhammer: {
            name: 'Warhammer',
            moveset: {
                m1: { name: 'Overhead Strike', behavior: 'slash', trigger: 'hold', damage: 52, cooldown: 0.82, range: 43, arc: 82, delay: 0.16, duration: 0.2, color: '#c6d4df' },
                m2: { name: 'Crushing Slam', behavior: 'hammerSlam', trigger: 'press', damage: 88, cooldown: 2.5, radius: 28, delay: 0.3, duration: 0.28, color: '#d2a15c' },
                q: { name: 'Hammer Charge', behavior: 'dashSlash', trigger: 'press', damage: 68, cooldown: 4.5, distance: 84, duration: 0.3, range: 31, arc: 105, color: '#c6d4df' },
                e: { name: 'Ground Shockwave', behavior: 'shockwave', trigger: 'press', damage: 54, cooldown: 6, range: 76, arc: 290, duration: 0.32, color: '#c6d4df' },
                r: { name: 'Sweeping Spin', behavior: 'spin', trigger: 'press', damage: 22, cooldown: 8, radius: 34, hits: 4, interval: 0.2, color: '#c6d4df' },
                f: { name: 'Titanfall', behavior: 'hammerBlast', trigger: 'press', damage: 145, cooldown: 18, range: 170, radius: 56, delay: 0.62, duration: 0.45, color: '#f4d06f' },
            },
        },
        magicStaff: {
            name: 'Magic Staff',
            moveset: {
                m1: { name: 'Arcane Bolt', behavior: 'magicBolt', trigger: 'hold', damage: 16, cooldown: 0.42, speed: 270, maxDistance: 250, color: '#77d9ff' },
                m2: { name: 'Charged Orb', behavior: 'chargedMagicBolt', trigger: 'charge', minDamage: 20, maxDamage: 72, minSpeed: 180, maxSpeed: 340, maxCharge: 0.9, maxDistance: 310, cooldown: 1.2, color: '#83baff' },
                q: { name: 'Arcane Burst', behavior: 'magicBurst', trigger: 'press', damage: 52, cooldown: 4, range: 145, radius: 38, delay: 0.18, duration: 0.38, color: '#ba8cff' },
                e: { name: 'Prismatic Fan', behavior: 'magicVolley', trigger: 'press', damage: 12, cooldown: 5, count: 5, spread: 16, speed: 250, maxDistance: 220, color: '#70e5d2' },
                r: { name: 'Runic Field', behavior: 'magicZone', trigger: 'press', damage: 15, cooldown: 8, range: 150, radius: 48, duration: 3.2, interval: 0.55, slow: 0.72, slowDuration: 0.7, color: '#76d6df' },
                f: { name: 'Astral Storm', behavior: 'magicStorm', trigger: 'press', damage: 30, cooldown: 20, range: 190, radius: 74, duration: 3.6, interval: 0.42, strikeRadius: 17, color: '#c18cff' },
            },
        },
    },

    // Playstyles change the player's base stats through multipliers (1 = unchanged), and can replace
    // individual weapon attacks. Any weapon/playstyle pair can be combined (see js/game/loadout.js).
    //   stats: maxHealth, speed, attackDamage, attackSpeed, resistance.
    //   cooldownMultiplier: scales ability cooldowns (M2, Q, E, R, F). Basic attacks use attackSpeed instead.
    //   abilities: weaponId -> slot -> partial attack, merged over that weapon's attack in that slot.
    //   elements: optional movesets to switch between. The weapon's basic attack (m1) gains the element's
    //             color and `imbue` effect, and `spells` supplies every other slot.
    playstyles: {
        balanced: {
            name: 'Balanced',
            stats: { maxHealth: 1.1, speed: 1.1, attackDamage: 1.1, attackSpeed: 1.1, resistance: 1.1 },
            appearance: { body: '#4fc3f7', light: '#a5eaff', trim: '#ffffff', style: 'balanced' },
            cooldownMultiplier: 1,
            abilities: {
                sword: {
                    m2: { name: 'Measured Cut', arc: 135, delay: 0.18 },
                    q: { name: 'Lunge', distance: 64 },
                },
                bow: {
                    m1: { name: 'Quickshot', cooldown: 0.32 },
                    q: { name: 'Wide Volley', count: 4, spread: 16 },
                },
                dualDaggers: {
                    q: { name: 'Long Flash Step', distance: 66, arc: 125 },
                    r: { name: 'Measured Flurry', radius: 27, hits: 5, interval: 0.1 },
                },
                warhammer: {
                    m2: { name: 'Measured Quake', behavior: 'hammerBlast', range: 92, radius: 22, damage: 76, delay: 0.22, color: '#80deea' },
                    e: { name: 'Circle Breaker', behavior: 'spin', radius: 29, hits: 3, interval: 0.28, damage: 20, color: '#80deea' },
                },
                magicStaff: {
                    m1: { name: 'Twin Arcane Bolts', behavior: 'magicVolley', count: 2, spread: 9, damage: 11, color: '#80deea' },
                    m2: { name: 'Piercing Orb', pierce: 1, maxDistance: 350 },
                },
            },
        },
        berserker: {
            name: 'Berserker',
            stats: { maxHealth: 0.9, resistance: 0.75, attackSpeed: 1.5 },
            appearance: { body: '#d8433e', light: '#ff8a65', trim: '#ffca28', style: 'berserker' },
            cooldownMultiplier: 0.65,
            abilities: {
                sword: {
                    m1: { name: 'Ravaging Slash', arc: 110 },
                    m2: { name: 'Cleave', behavior: 'slam', trigger: 'press', damage: 40, cooldown: 2, radius: 36, delay: 0.1, duration: 0.2, color: 'rgba(239, 83, 80, 0.7)' },
                    q: { name: 'Blood Rush', distance: 68, damage: 36 },
                },
                bow: {
                    m2: { name: 'Barrage', behavior: 'volley', trigger: 'press', damage: 12, cooldown: 3, count: 5, spread: 8, speed: 300, maxDistance: 260, color: '#ffe082' },
                    r: { name: 'Sunder Shot', damage: 42, pierce: 3 },
                },
                dualDaggers: {
                    m1: { name: 'Frenzy Flurry', cooldown: 0.14, arc: 125 },
                    m2: { name: 'Rupture', behavior: 'slam', damage: 28, radius: 25, delay: 0.06, duration: 0.16, color: 'rgba(239, 83, 80, 0.85)' },
                    q: { name: 'Raging Step', distance: 72, range: 18 },
                },
                warhammer: {
                    m1: { name: 'Frenzy Swing', behavior: 'spin', damage: 18, cooldown: 0.55, delay: 0, radius: 27, hits: 2, interval: 0.16, color: '#ff7043' },
                    m2: { name: 'Ravager Charge', behavior: 'dashSlash', trigger: 'press', damage: 78, cooldown: 2.8, distance: 66, duration: 0.22, delay: 0, range: 30, arc: 145, color: '#ff7043' },
                },
                magicStaff: {
                    m1: { name: 'Raging Shards', behavior: 'magicVolley', count: 3, spread: 22, damage: 10, color: '#ff7043' },
                    m2: { name: 'Rupturing Orb', behavior: 'chargedMagicBlast', explosionRadius: 34, explosionDamage: 28, maxCharge: 0.7, color: '#ff7043' },
                },
            },
        },
        paladin: {
            name: 'Paladin',
            stats: { maxHealth: 1.5, speed: 0.85 },
            appearance: { body: '#dfe8f3', light: '#fff8e1', trim: '#ffc928', style: 'paladin' },
            cooldownMultiplier: 1,
            abilities: {
                sword: {
                    m2: { name: 'Aegis', behavior: 'guard', trigger: 'press', duration: 1.5, cooldown: 6, color: 'rgba(255, 202, 40, 0.9)' },
                    e: { name: 'Sanctified Spin', damage: 18, radius: 30 },
                },
                bow: {
                    m2: { name: 'Aegis', behavior: 'guard', trigger: 'press', duration: 1.5, cooldown: 6, color: 'rgba(255, 202, 40, 0.9)' },
                    q: { name: 'Ward Volley', damage: 18, count: 4, spread: 10 },
                },
                dualDaggers: {
                    m2: { name: 'Aegis Cross', behavior: 'guard', trigger: 'press', duration: 1.1, cooldown: 5, color: 'rgba(255, 202, 40, 0.9)' },
                    q: { name: 'Stunning Step', distance: 46, stunDuration: 0.55 },
                    e: { name: 'Sanctified Blades', radius: 25, hits: 3, interval: 0.2 },
                },
                warhammer: {
                    m2: { name: 'Aegis Stance', behavior: 'guard', trigger: 'press', duration: 1.1, delay: 0, cooldown: 4.5, color: '#ffc928' },
                    q: { name: 'Consecrated Quake', behavior: 'hammerSlam', damage: 62, radius: 31, delay: 0.25, stunDuration: 0.55, color: '#ffc928' },
                },
                magicStaff: {
                    m1: { name: 'Sanctified Bolt', slow: 0.55, slowDuration: 1.5, color: '#ffd45a' },
                    m2: { name: 'Aegis Channel', behavior: 'guard', trigger: 'press', duration: 1.2, delay: 0, cooldown: 5, color: '#ffd45a' },
                    q: { name: 'Consecrated Ground', behavior: 'magicZone', duration: 2.5, interval: 0.45, slow: 0.45, slowDuration: 0.7, color: '#ffd45a' },
                },
            },
        },
        mage: {
            name: 'Mage',
            stats: { maxHealth: 0.75, speed: 0.9 },
            appearance: { body: '#5c6bc0', light: '#9fa8da', trim: '#e1bee7', style: 'mage' },
            cooldownMultiplier: 1,
            abilities: {
                sword: {
                    q: { name: 'Runed Lunge', damage: 36, range: 20, arc: 135 },
                    r: { name: 'Arcane Slam', radius: 54, delay: 0.25 },
                },
                bow: {
                    q: { name: 'Arcane Volley', count: 4, spread: 10, damage: 18 },
                    r: { name: 'Runed Piercer', damage: 42, pierce: 3 },
                },
                dualDaggers: {
                    q: { name: 'Arcane Cut', behavior: 'shockwave', range: 58, arc: 90, duration: 0.24, color: 'rgba(179, 136, 255, 0.9)' },
                    r: { name: 'Runed Flurry', behavior: 'blast', range: 112, radius: 26, damage: 34, delay: 0.22, duration: 0.2, color: 'rgba(179, 136, 255, 0.9)' },
                },
                warhammer: {
                    m2: { name: 'Runic Fissure', behavior: 'hammerBlast', range: 122, radius: 24, damage: 78, delay: 0.38, color: '#b388ff' },
                    q: { name: 'Astral Wave', behavior: 'shockwave', damage: 48, range: 112, arc: 78, duration: 0.42, color: '#b388ff' },
                },
                magicStaff: {
                    m1: { name: 'Entropic Bolt', pierce: 2, slow: 0.65, slowDuration: 0.8, color: '#b388ff' },
                    m2: { name: 'Singularity Orb', behavior: 'chargedMagicBlast', trigger: 'charge', minDamage: 25, maxDamage: 96, minSpeed: 170, maxSpeed: 330, maxCharge: 1.2, maxDistance: 300, cooldown: 1.4, explosionRadius: 46, explosionDamage: 36, color: '#b388ff' },
                    q: { name: 'Arcane Detonation', behavior: 'magicBurst', trigger: 'press', radius: 38, delay: 0.18, duration: 0.38, range: 145, color: '#b388ff' },
                    e: { name: 'Astral Shards', behavior: 'magicVolley', trigger: 'press', count: 5, spread: 16, speed: 250, maxDistance: 220, color: '#b388ff' },
                    r: { name: 'Gravity Well', radius: 60, duration: 4, interval: 0.45, slow: 0.5, slowDuration: 0.6, color: '#b388ff' },
                    f: { name: 'Astral Tempest', behavior: 'magicStorm', trigger: 'press', strikeRadius: 17, color: '#b388ff' },
                },
            },
            elements: {
                fire: {
                    name: 'Fire',
                    color: '#ff7043',
                    imbue: { burnDamage: 4, burnDuration: 2 },
                    spells: {
                        m2: { name: 'Fireball', behavior: 'explosiveArrow', trigger: 'press', damage: 10, cooldown: 2.5, speed: 220, maxDistance: 240, explosionRadius: 34, explosionDamage: 35, burnDamage: 6, burnDuration: 2, color: '#ff5722' },
                        q: { name: 'Flame Wave', behavior: 'shockwave', trigger: 'press', damage: 30, cooldown: 4, range: 64, arc: 70, duration: 0.35, burnDamage: 8, burnDuration: 3, color: 'rgba(255, 112, 67, 0.9)' },
                        e: { name: 'Nova', behavior: 'slam', trigger: 'press', damage: 30, cooldown: 6, radius: 42, delay: 0.1, duration: 0.3, burnDamage: 8, burnDuration: 3, color: 'rgba(255, 171, 64, 0.9)' },
                        r: { name: 'Meteor', behavior: 'blast', trigger: 'press', damage: 90, cooldown: 10, range: 180, radius: 44, delay: 0.7, duration: 0.4, burnDamage: 10, burnDuration: 3, color: 'rgba(244, 67, 54, 0.9)' },
                        f: { name: 'Firestorm', behavior: 'rain', trigger: 'press', damage: 18, cooldown: 20, range: 200, radius: 56, duration: 2.5, interval: 0.1, strikeRadius: 10, burnDamage: 8, burnDuration: 2, color: 'rgba(255, 112, 67, 0.9)' },
                    },
                },
                ice: {
                    name: 'Ice',
                    color: '#81d4fa',
                    imbue: { slow: 0.6, slowDuration: 1.5 },
                    spells: {
                        m2: { name: 'Frost Fan', behavior: 'volley', trigger: 'press', damage: 12, cooldown: 3, count: 5, spread: 10, speed: 280, maxDistance: 160, slow: 0.5, slowDuration: 2, color: '#b3e5fc' },
                        q: { name: 'Frost Nova', behavior: 'slam', trigger: 'press', damage: 15, cooldown: 7, radius: 42, delay: 0.1, duration: 0.3, stunDuration: 1.5, color: 'rgba(129, 212, 250, 0.9)' },
                        e: { name: 'Ice Lance', behavior: 'piercingArrow', trigger: 'press', damage: 40, cooldown: 5, speed: 420, maxDistance: 320, pierce: 4, slow: 0.4, slowDuration: 2.5, color: '#e1f5fe' },
                        r: { name: 'Glacier', behavior: 'blast', trigger: 'press', damage: 40, cooldown: 10, range: 180, radius: 36, delay: 0.35, duration: 0.4, stunDuration: 2, color: 'rgba(179, 229, 252, 0.9)' },
                        f: { name: 'Blizzard', behavior: 'rain', trigger: 'press', damage: 10, cooldown: 20, range: 200, radius: 68, duration: 3.5, interval: 0.08, strikeRadius: 8, slow: 0.35, slowDuration: 1.5, color: 'rgba(225, 245, 254, 0.9)' },
                    },
                },
                earth: {
                    name: 'Earth',
                    color: '#a1887f',
                    imbue: { stunDuration: 0.12 }, // kept short so fast basic attacks can't stun-lock
                    spells: {
                        m2: { name: 'Boulder', behavior: 'chargedArrow', trigger: 'charge', minDamage: 30, maxDamage: 100, minSpeed: 160, maxSpeed: 320, maxCharge: 1.2, maxDistance: 260, cooldown: 1.5, stunDuration: 0.6, color: '#8d6e63' },
                        q: { name: 'Spikes', behavior: 'blast', trigger: 'press', damage: 40, cooldown: 3, range: 120, radius: 24, delay: 0.2, duration: 0.25, stunDuration: 0.5, color: 'rgba(161, 136, 127, 0.9)' },
                        e: { name: 'Stone Orbit', behavior: 'spin', trigger: 'press', damage: 18, cooldown: 6, radius: 30, hits: 4, interval: 0.25, color: 'rgba(188, 170, 164, 0.9)' },
                        r: { name: 'Quake', behavior: 'slam', trigger: 'press', damage: 50, cooldown: 9, radius: 60, delay: 0.4, duration: 0.35, stunDuration: 1.2, color: 'rgba(141, 110, 99, 0.9)' },
                        f: { name: 'Fissure', behavior: 'shockwave', trigger: 'press', damage: 110, cooldown: 18, range: 140, arc: 30, duration: 0.6, stunDuration: 1, color: 'rgba(215, 160, 110, 0.9)' },
                    },
                },
                dark: {
                    name: 'Dark',
                    color: '#ba68c8',
                    imbue: { lifesteal: 0.08 },
                    spells: {
                        m2: { name: 'Scythe', behavior: 'slash', trigger: 'press', damage: 35, cooldown: 1.5, range: 30, arc: 160, delay: 0.1, duration: 0.2, lifesteal: 0.15, color: 'rgba(171, 71, 188, 0.8)' },
                        q: { name: 'Shadow Step', behavior: 'dashSlash', trigger: 'press', damage: 30, cooldown: 4, range: 18, arc: 140, distance: 72, duration: 0.15, lifesteal: 0.1, color: 'rgba(123, 31, 162, 0.9)' },
                        e: { name: 'Drain', behavior: 'slam', trigger: 'press', damage: 25, cooldown: 8, radius: 40, delay: 0.2, duration: 0.3, lifesteal: 0.4, color: 'rgba(206, 147, 216, 0.9)' },
                        r: { name: 'Void Orb', behavior: 'blast', trigger: 'press', damage: 75, cooldown: 10, range: 170, radius: 40, delay: 0.5, duration: 0.4, lifesteal: 0.1, color: 'rgba(106, 27, 154, 0.95)' },
                        f: { name: 'Eclipse', behavior: 'shockwave', trigger: 'press', damage: 80, cooldown: 22, range: 110, arc: 360, duration: 0.6, lifesteal: 0.15, color: 'rgba(156, 39, 176, 0.9)' },
                    },
                },
            },
        },
    },

    // Enemy stats are multiplied from the player's base stats (see deriveEnemyStats in enemy.js).
    enemyTypes: {
        basic: {
            width: 12,
            height: 12,
            color: '#e53935',
            healthMultiplier: 1.75,
            speedMultiplier: 0.5,
            damageMultiplier: 0.75,
            attackRange: 4,           // px outside the enemy's body where it can still hit the player
            attackCooldown: 1,        // seconds between enemy attacks
        },
        runner: {
            width: 10,
            height: 14,
            color: '#ffb300',
            accentColor: '#e65100',
            archetype: 'runner',
            healthMultiplier: 0.8,
            speedMultiplier: 0.9,
            damageMultiplier: 0.55,
            attackRange: 4,
            attackCooldown: 0.8,
            knockbackMultiplier: 1.25,
        },
        tank: {
            width: 22,
            height: 22,
            color: '#78909c',
            accentColor: '#263238',
            archetype: 'tank',
            healthMultiplier: 5.5,
            speedMultiplier: 0.22,
            damageMultiplier: 1.5,
            attackRange: 8,
            attackCooldown: 1.2,
            knockbackMultiplier: 0.35,
        },
        ranger: {
            width: 14,
            height: 16,
            color: '#26a69a',
            accentColor: '#004d40',
            archetype: 'ranger',
            healthMultiplier: 1.2,
            speedMultiplier: 0.5,
            damageMultiplier: 0.6,
            attackRange: 0,
            attackCooldown: 1.8,
            behavior: {
                movement: 'keepDistance',
                preferredDistance: 190,
                distanceTolerance: 24,
                projectileSpeed: 180,
                projectileColor: '#80cbc4',
            },
            knockbackMultiplier: 1,
        },
        strong: {
            width: 18,
            height: 18,
            color: '#7b1fa2',
            accentColor: '#ffca28',
            healthMultiplier: 3.5,
            speedMultiplier: 0.65,
            damageMultiplier: 1.25,
            attackRange: 6,
            attackCooldown: 1,
        },
        miniBoss: {
            width: 26,
            height: 26,
            color: '#c62828',
            accentColor: '#ffca28',
            healthMultiplier: 12,
            speedMultiplier: 0.55,
            damageMultiplier: 1.8,
            attackRange: 8,
            attackCooldown: 0.8,
            knockbackMultiplier: 0.05,
            statusResistance: { freeze: 0.75, stun: 0.75, slow: 0.5 },
            boss: {
                attackPattern: {
                    type: 'charge',
                    cooldown: 4,
                    windup: 0.7,
                    duration: 0.8,
                    speedMultiplier: 3,
                    rangeBonus: 12,
                },
            },
        },
        finalBoss: {
            width: 36,
            height: 36,
            color: '#6a1b9a',
            accentColor: '#ff5252',
            healthMultiplier: 30,
            speedMultiplier: 0.45,
            damageMultiplier: 2.2,
            attackRange: 10,
            attackCooldown: 1,
            knockbackMultiplier: 0.02,
            statusResistance: { freeze: 0.8, stun: 0.8, slow: 0.6 },
            boss: {
                attackPattern: {
                    type: 'pulse',
                    cooldown: 4.5,
                    windup: 1,
                    radius: 90,
                    damageMultiplier: 1.8,
                },
            },
        },
    },

    // Stage generation is world-specific; append world configs here as new worlds are added.
    worlds: [
        {
            id: 1,
            name: 'World 1',
            stageCount: 20,
            normalEnemyTypes: ['basic', 'basic', 'basic', 'strong', 'runner', 'tank', 'ranger'],
            bossStages: {
                10: { enemyType: 'miniBoss', supportingEnemyType: 'basic', supportingEnemyCount: 9 },
                20: { enemyType: 'finalBoss', supportingEnemyType: 'basic', supportingEnemyCount: 19 },
            },
        },
    ],

    // Enemy scaling, spawn spacing, and stage transition timing are shared by all worlds.
    stages: {
        enemyHealthPerStage: 0.15,   // enemy health grows linearly: stage N uses 1 + N * this
        enemyDamagePerStage: 0.1,    // enemy damage grows linearly: stage N uses 1 + N * this
        minSpawnDistance: 160,       // px between enemy centers, and between an enemy and the player's start
        transitionDuration: 1.25,
    },

    // Upgrade offers. The player picks one card from upgradeChoices random eligible upgrades (see js/game/upgrades).
    upgradeSchedule: {
        startingUpgrades: 1,          // offers before stage 0
        afterStages: [4, 8, 12, 16],  // one offer after clearing each of these stages
    },
    upgradeChoices: 4,                // cards shown per offer
};
