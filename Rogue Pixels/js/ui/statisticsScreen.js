const LIFETIME_STATS = [
    { key: 'totalRunsStarted', label: 'Runs started', icon: 'R' },
    { key: 'totalRunsCompleted', label: 'Runs completed', icon: 'C' },
    { key: 'totalDeaths', label: 'Deaths', icon: 'X' },
    { key: 'enemiesDefeated', label: 'Enemies defeated', icon: 'E' },
    { key: 'bossesDefeated', label: 'Bosses defeated', icon: 'B' },
    { key: 'damageDealt', label: 'Damage dealt', icon: 'D+' },
    { key: 'damageReceived', label: 'Damage received', icon: 'D-' },
    { key: 'highestStageReached', label: 'Highest stage', icon: 'S' },
    { key: 'highestWorldReached', label: 'Highest world', icon: 'W' },
    { key: 'mostUsedWeapon', label: 'Most-used weapon', icon: 'M' },
    { key: 'mostUsedPlaystyle', label: 'Most-used playstyle', icon: 'P' },
];

const RUN_STATS = [
    { key: 'enemiesDefeated', label: 'Enemies defeated', icon: 'E' },
    { key: 'bossesDefeated', label: 'Bosses defeated', icon: 'B' },
    { key: 'damageDealt', label: 'Damage dealt', icon: 'D+' },
    { key: 'damageReceived', label: 'Damage received', icon: 'D-' },
    { key: 'timeSurvived', label: 'Time survived', icon: 'T' },
    { key: 'highestStageReached', label: 'Highest stage', icon: 'S' },
    { key: 'weapon', label: 'Weapon', icon: 'M' },
    { key: 'playstyle', label: 'Playstyle', icon: 'P' },
];

const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

function formatTime(seconds) {
    const total = Math.floor(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remainder = total % 60;
    return hours > 0
        ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
        : `${minutes}:${String(remainder).padStart(2, '0')}`;
}

function mostUsed(counts) {
    return Object.entries(counts).reduce((most, entry) => entry[1] > (most?.[1] ?? 0) ? entry : most, null)?.[0] ?? '—';
}

function displayValue(stat, values) {
    if (stat.key === 'highestWorldReached') return values.highestWorldReached.name || '—';
    if (stat.key === 'mostUsedWeapon') return mostUsed(values.weaponUses);
    if (stat.key === 'mostUsedPlaystyle') return mostUsed(values.playstyleUses);
    if (stat.key === 'weapon' || stat.key === 'playstyle') return values[stat.key] || '—';
    if (stat.key === 'damageDealt' || stat.key === 'damageReceived') return numberFormat.format(values[stat.key]);
    if (stat.key === 'timeSurvived') return formatTime(values.timeSurvived);
    return numberFormat.format(values[stat.key]);
}

function createStatCard(stat, values) {
    const card = document.createElement('article');
    card.className = 'statistics-card';
    const icon = document.createElement('span');
    icon.className = 'statistics-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = stat.icon;
    const label = document.createElement('span');
    label.className = 'statistics-label';
    label.textContent = stat.label;
    const value = document.createElement('strong');
    value.className = 'statistics-value';
    value.textContent = displayValue(stat, values);
    const indicator = document.createElement('span');
    indicator.className = 'statistics-indicator';
    const fill = document.createElement('span');
    fill.className = 'statistics-indicator-fill';
    const rawValue = typeof values[stat.key] === 'number'
        ? values[stat.key]
        : stat.key === 'mostUsedWeapon'
            ? Math.max(0, ...Object.values(values.weaponUses))
            : stat.key === 'mostUsedPlaystyle'
                ? Math.max(0, ...Object.values(values.playstyleUses))
                : stat.key === 'highestWorldReached'
                    ? values.highestWorldReached.id
                    : 0;
    fill.style.width = `${rawValue > 0 ? Math.min(100, 28 + Math.log10(rawValue + 1) * 22) : 0}%`;
    indicator.append(fill);
    card.append(icon, label, value, indicator);
    return card;
}

export class StatisticsScreen {
    constructor(root, store) {
        this.root = root;
        this.store = store;
        this.lifetimeGrid = root.querySelector('#lifetime-statistics');
        this.runGrid = root.querySelector('#run-statistics');
        this.runTitle = root.querySelector('#run-section-title');
        this.runResult = root.querySelector('#run-result');
        this.runEmpty = root.querySelector('#run-empty');
    }

    render() {
        const { lifetime, activeRun, lastRun } = this.store.snapshot();
        this.lifetimeGrid.replaceChildren(
            ...LIFETIME_STATS.map((stat) => createStatCard(stat, lifetime)),
        );
        const run = activeRun ?? lastRun;
        this.runTitle.textContent = activeRun ? 'Current run' : 'Last run';
        this.runResult.textContent = run?.result ?? '';
        this.runEmpty.hidden = Boolean(run);
        this.runGrid.hidden = !run;
        if (run) {
            this.runGrid.replaceChildren(...RUN_STATS.map((stat) => createStatCard(stat, run)));
        } else {
            this.runGrid.replaceChildren();
        }
    }
}
