const STORAGE_KEY = 'rogue-pixels.statistics.v1';

function createLifetime() {
    return {
        totalRunsStarted: 0,
        totalRunsCompleted: 0,
        totalDeaths: 0,
        enemiesDefeated: 0,
        bossesDefeated: 0,
        damageDealt: 0,
        damageReceived: 0,
        highestStageReached: 0,
        highestWorldReached: { id: 0, name: '' },
        weaponUses: {},
        playstyleUses: {},
    };
}

function validateNumber(value, name, integer = false) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0
        || (integer && !Number.isInteger(value))) {
        throw new Error(`Saved statistics contain an invalid ${name}.`);
    }
    return value;
}

function validateText(value, name) {
    if (typeof value !== 'string') throw new Error(`Saved statistics contain an invalid ${name}.`);
    return value;
}

function validateCounts(value, name) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error(`Saved statistics contain invalid ${name}.`);
    }
    return Object.fromEntries(Object.entries(value).map(([key, count]) => [
        validateText(key, `${name} name`),
        validateNumber(count, `${name} count`, true),
    ]));
}

function validateRun(run) {
    if (!run || typeof run !== 'object' || Array.isArray(run)) {
        throw new Error('Saved statistics contain an invalid run record.');
    }
    return {
        enemiesDefeated: validateNumber(run.enemiesDefeated, 'run enemy count', true),
        bossesDefeated: validateNumber(run.bossesDefeated, 'run boss count', true),
        damageDealt: validateNumber(run.damageDealt, 'run damage dealt'),
        damageReceived: validateNumber(run.damageReceived, 'run damage received'),
        timeSurvived: validateNumber(run.timeSurvived, 'run duration'),
        highestStageReached: validateNumber(run.highestStageReached, 'run stage', true),
        weapon: validateText(run.weapon, 'run weapon'),
        playstyle: validateText(run.playstyle, 'run playstyle'),
        worldName: validateText(run.worldName, 'run world'),
        result: validateText(run.result, 'run result'),
    };
}

export class StatisticsStore {
    constructor(storage = globalThis.localStorage) {
        this.storage = storage;
        this.lifetime = createLifetime();
        this.activeRun = null;
        this.lastRun = null;
        this.lastSavedAt = 0;
        this.load();
    }

    load() {
        let saved;
        try {
            const value = this.storage.getItem(STORAGE_KEY);
            if (value === null) return;
            saved = JSON.parse(value);
        } catch (error) {
            throw new Error(`Unable to load saved run statistics: ${error.message}`);
        }
        if (!saved || saved.version !== 1 || !saved.lifetime || typeof saved.lifetime !== 'object') {
            throw new Error('Saved run statistics have an unsupported format.');
        }

        const source = saved.lifetime;
        const world = source.highestWorldReached;
        if (!world || typeof world !== 'object' || Array.isArray(world)) {
            throw new Error('Saved statistics contain an invalid highest world.');
        }
        this.lifetime = {
            totalRunsStarted: validateNumber(source.totalRunsStarted, 'runs started', true),
            totalRunsCompleted: validateNumber(source.totalRunsCompleted, 'runs completed', true),
            totalDeaths: validateNumber(source.totalDeaths, 'deaths', true),
            enemiesDefeated: validateNumber(source.enemiesDefeated, 'enemy count', true),
            bossesDefeated: validateNumber(source.bossesDefeated, 'boss count', true),
            damageDealt: validateNumber(source.damageDealt, 'damage dealt'),
            damageReceived: validateNumber(source.damageReceived, 'damage received'),
            highestStageReached: validateNumber(source.highestStageReached, 'highest stage', true),
            highestWorldReached: {
                id: validateNumber(world.id, 'highest world id', true),
                name: validateText(world.name, 'highest world name'),
            },
            weaponUses: validateCounts(source.weaponUses, 'weapon usage'),
            playstyleUses: validateCounts(source.playstyleUses, 'playstyle usage'),
        };
        this.lastRun = saved.lastRun === null ? null : validateRun(saved.lastRun);
    }

    save() {
        try {
            this.storage.setItem(STORAGE_KEY, JSON.stringify({
                version: 1,
                lifetime: this.lifetime,
                lastRun: this.lastRun,
            }));
            this.lastSavedAt = Date.now();
        } catch (error) {
            throw new Error(`Unable to save run statistics: ${error.message}`);
        }
    }

    startRun({ weapon, playstyle, worldId, worldName }) {
        if (this.activeRun) throw new Error('Cannot start a new run before the current run ends.');
        validateNumber(worldId, 'world id', true);
        this.activeRun = {
            enemiesDefeated: 0,
            bossesDefeated: 0,
            damageDealt: 0,
            damageReceived: 0,
            timeSurvived: 0,
            highestStageReached: 0,
            weapon: validateText(weapon, 'weapon'),
            playstyle: validateText(playstyle, 'playstyle'),
            worldName: validateText(worldName, 'world'),
            result: 'In progress',
        };
        this.lifetime.totalRunsStarted += 1;
        this.lifetime.weaponUses[weapon] = (this.lifetime.weaponUses[weapon] ?? 0) + 1;
        this.lifetime.playstyleUses[playstyle] = (this.lifetime.playstyleUses[playstyle] ?? 0) + 1;
        this.updateHighestWorld(worldId, worldName);
        this.save();
    }

    updateHighestWorld(id, name) {
        if (id > this.lifetime.highestWorldReached.id) {
            this.lifetime.highestWorldReached = { id, name };
        }
    }

    recordStage(stage, worldId, worldName) {
        const run = this.requireActiveRun();
        validateNumber(stage, 'stage', true);
        validateNumber(worldId, 'world id', true);
        run.highestStageReached = Math.max(run.highestStageReached, stage);
        this.lifetime.highestStageReached = Math.max(this.lifetime.highestStageReached, stage);
        this.updateHighestWorld(worldId, worldName);
        this.save();
    }

    recordDamageDealt(amount) {
        if (amount === 0) return;
        validateNumber(amount, 'damage dealt');
        const run = this.requireActiveRun();
        run.damageDealt += amount;
        this.lifetime.damageDealt += amount;
        this.saveIfDue();
    }

    recordDamageReceived(amount) {
        if (amount === 0) return;
        validateNumber(amount, 'damage received');
        const run = this.requireActiveRun();
        run.damageReceived += amount;
        this.lifetime.damageReceived += amount;
        this.saveIfDue();
    }

    recordEnemyDefeated(isBoss) {
        if (typeof isBoss !== 'boolean') throw new Error('Enemy defeat statistics require a boss flag.');
        const run = this.requireActiveRun();
        run.enemiesDefeated += 1;
        this.lifetime.enemiesDefeated += 1;
        if (isBoss) {
            run.bossesDefeated += 1;
            this.lifetime.bossesDefeated += 1;
        }
        this.save();
    }

    advanceTime(dt) {
        if (!this.activeRun) return;
        validateNumber(dt, 'elapsed time');
        this.activeRun.timeSurvived += dt;
    }

    finishRun({ died, completed }) {
        if (!this.activeRun) return false;
        if (typeof died !== 'boolean' || typeof completed !== 'boolean') {
            throw new Error('Run completion statistics require death and completion flags.');
        }
        if (died === completed) throw new Error('A run must end in either defeat or completion.');
        if (completed) this.lifetime.totalRunsCompleted += 1;
        if (died) this.lifetime.totalDeaths += 1;
        this.activeRun.result = died ? 'Defeated' : completed ? 'World cleared' : 'Completed';
        this.lastRun = { ...this.activeRun };
        this.activeRun = null;
        this.save();
        return true;
    }

    saveIfDue() {
        if (Date.now() - this.lastSavedAt >= 1000) this.save();
    }

    abandonRun() {
        if (!this.activeRun) return false;
        this.activeRun.result = 'Abandoned';
        this.lastRun = { ...this.activeRun };
        this.activeRun = null;
        this.save();
        return true;
    }

    requireActiveRun() {
        if (!this.activeRun) throw new Error('Cannot update statistics without an active run.');
        return this.activeRun;
    }

    snapshot() {
        return {
            lifetime: {
                ...this.lifetime,
                highestWorldReached: { ...this.lifetime.highestWorldReached },
                weaponUses: { ...this.lifetime.weaponUses },
                playstyleUses: { ...this.lifetime.playstyleUses },
            },
            activeRun: this.activeRun ? { ...this.activeRun } : null,
            lastRun: this.lastRun ? { ...this.lastRun } : null,
        };
    }
}
