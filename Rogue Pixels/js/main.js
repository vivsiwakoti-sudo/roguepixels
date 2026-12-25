import { CONFIG } from './config.js';
import { AudioSystem } from './engine/audio.js';
import { Display } from './engine/display.js';
import { GameLoop } from './engine/gameLoop.js';
import { Input } from './engine/input.js';
import { Game } from './game/game.js';
import { resolveLoadout } from './game/loadout.js';
import { StatisticsStore } from './game/statistics.js';
import { Hud } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { StatisticsScreen } from './ui/statisticsScreen.js';
import { UpgradeScreen } from './ui/upgradeScreen.js';

const display = new Display(document.getElementById('game-canvas'), CONFIG.pixelScale);
const input = new Input();
const audio = new AudioSystem();
const statistics = new StatisticsStore();
const statisticsScreen = new StatisticsScreen(document.getElementById('statistics-content'), statistics);
const hud = new Hud(
    document.getElementById('hud'),
    document.getElementById('abilities'),
    CONFIG.controls.switchElement.label,
);
const upgradeScreen = new UpgradeScreen(document.getElementById('upgrade-overlay'), audio);
let game = null; // one Game per run; null while the menu is open
let lastRun = null;
let endScreenShown = false;
const pauseButton = document.getElementById('pause-toggle');
const pauseOverlay = document.getElementById('pause-overlay');
const resumeButton = document.getElementById('resume-game');

function setPaused(paused) {
    if (!game || game.isGameOver) return;
    game.setPaused(paused);
    pauseOverlay.hidden = !game.isPaused;
    pauseButton.textContent = game.isPaused ? 'Resume' : 'Pause';
    pauseButton.setAttribute('aria-pressed', String(game.isPaused));
    input.pressed.clear();
    input.flush();
}

function startRun({ weapon, playstyle }) {
    audio.unlock();
    audio.playRunStart();
    lastRun = { weapon, playstyle };
    endScreenShown = false;
    game = new Game({
        config: CONFIG,
        loadout: resolveLoadout(CONFIG, weapon, playstyle),
        display,
        input,
        hud,
        upgradeScreen,
        audio,
        statistics,
    });
    endScreen.hide();
    pauseOverlay.hidden = true;
    pauseButton.hidden = false;
    pauseButton.textContent = 'Pause';
    pauseButton.setAttribute('aria-pressed', 'false');
    menu.hide();
    hud.show();
    // The click that started the run shouldn't also count as an in-game press.
    input.pressed.clear();
    input.flush();
}

function returnToMenu() {
    if (game && !game.isGameOver) statistics.abandonRun();
    game = null;
    endScreenShown = false;
    endScreen.hide();
    pauseOverlay.hidden = true;
    pauseButton.hidden = true;
    pauseButton.textContent = 'Pause';
    pauseButton.setAttribute('aria-pressed', 'false');
    upgradeScreen.hide();
    hud.hide();
    input.pressed.clear();
    input.flush();
    menu.show();
}

class EndScreen {
    constructor(root, onRetry, onMenu) {
        this.root = root;
        this.title = root.querySelector('.endscreen-title');
        this.summary = root.querySelector('.endscreen-summary');
        root.querySelector('.endscreen-retry').addEventListener('click', onRetry);
        root.querySelector('.endscreen-menu').addEventListener('click', onMenu);
    }

    show(game) {
        this.title.textContent = game.isWorldComplete ? 'World cleared' : 'Run over';
        this.summary.textContent = game.isWorldComplete
            ? `${game.world.name} complete.`
            : `You reached ${game.world.name}, Stage ${game.stage}.`;
        this.root.hidden = false;
    }

    hide() {
        this.root.hidden = true;
    }
}

const menu = new Menu(document.getElementById('menu'), CONFIG, startRun, () => statisticsScreen.render());
const endScreen = new EndScreen(document.getElementById('endscreen'), () => startRun(lastRun), returnToMenu);

pauseButton.addEventListener('click', () => {
    if (game) setPaused(!game.isPaused);
});
resumeButton.addEventListener('click', () => setPaused(false));

document.addEventListener('pointerover', (event) => {
    const button = event.target.closest?.('button');
    if (button && !button.contains(event.relatedTarget)) audio.playUiHover();
});
document.addEventListener('click', (event) => {
    const button = event.target.closest?.('button');
    if (button && button.id !== 'start-run' && !button.classList.contains('upgrade-card')) {
        audio.playUiSelect();
    }
});

document.getElementById('master-volume').addEventListener('input', (event) => {
    audio.unlock();
    audio.setMasterVolume(Number(event.currentTarget.value) / 100);
});
document.getElementById('sfx-volume').addEventListener('input', (event) => {
    audio.unlock();
    audio.setSfxVolume(Number(event.currentTarget.value) / 100);
});
document.getElementById('mute-sfx').addEventListener('click', (event) => {
    audio.unlock();
    const muted = audio.toggleMuted();
    event.currentTarget.setAttribute('aria-pressed', String(muted));
    event.currentTarget.textContent = muted ? 'On' : 'Off';
});

window.addEventListener('pagehide', () => statistics.save());

const loop = new GameLoop({
    update: (dt) => {
        // Escape doesn't leave mid-pick, so a run can't be abandoned while its upgrade offer is open.
        if (game && !game.isChoosingUpgrade && input.wasPressed(CONFIG.controls.openMenu)) returnToMenu();

        if (game) {
            game.update(dt);
            if (game.isGameOver && !endScreenShown) {
                statistics.finishRun({
                    died: !game.player.isAlive,
                    completed: game.isWorldComplete && game.player.isAlive,
                });
                pauseOverlay.hidden = true;
                pauseButton.hidden = true;
                audio.playGameOver(game.isWorldComplete);
                endScreen.show(game);
                endScreenShown = true;
            }
        } else {
            // With no run active nothing consumes input, so clear it to keep stale presses out of the next run.
            input.flush();
        }
    },
    render: () => {
        if (game) game.render();
    },
});

loop.start();
