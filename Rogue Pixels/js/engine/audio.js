const MAX_VOICES = 18;
const SLOT_ORDER = ['m1', 'm2', 'q', 'e', 'r', 'f'];

export class AudioSystem {
    constructor() {
        this.context = null;
        this.masterGain = null;
        this.sfxGain = null;
        this.masterVolume = 0.7;
        this.sfxVolume = 0.65;
        this.muted = false;
        this.activeVoices = new Set();
        this.lastPlayed = new Map();
    }

    unlock() {
        const AudioContextConstructor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!AudioContextConstructor) return;
        if (!this.context) {
            this.context = new AudioContextConstructor();
            this.masterGain = this.context.createGain();
            this.sfxGain = this.context.createGain();
            this.sfxGain.connect(this.masterGain);
            this.masterGain.connect(this.context.destination);
            this.updateGainValues();
        }
        if (this.context.state === 'suspended') void this.context.resume();
    }

    setMasterVolume(value) {
        this.masterVolume = this.clampVolume(value);
        this.updateGainValues();
    }

    setSfxVolume(value) {
        this.sfxVolume = this.clampVolume(value);
        this.updateGainValues();
    }

    setMuted(muted) {
        this.muted = Boolean(muted);
        this.updateGainValues();
    }

    toggleMuted() {
        this.setMuted(!this.muted);
        return this.muted;
    }

    playWeapon(weapon, slot, charge = 0, behavior = '') {
        const slotIndex = Math.max(0, SLOT_ORDER.indexOf(slot));
        const sword = weapon === 'Sword';
        const daggers = weapon === 'Dual Daggers';
        const hammer = weapon === 'Warhammer';
        const staff = weapon === 'Magic Staff';
        const base = sword ? [580, 340, 460, 720, 260, 180][slotIndex]
            : daggers ? [880, 560, 740, 980, 640, 360][slotIndex]
                : hammer ? [180, 110, 140, 240, 90, 48][slotIndex]
                    : staff ? [720, 480, 560, 820, 390, 170][slotIndex]
                        : [760, 430, 680, 520, 360, 220][slotIndex];
        const strength = slot === 'f' ? 1.45 : slot === 'm2' ? 1.2 : 1;
        const chargeScale = 1 + Math.max(0, Math.min(1, charge)) * 0.6;
        const notes = [
            { start: base * strength, end: base * 0.42, duration: sword ? 0.13 : daggers ? 0.06 : hammer ? 0.18 : staff ? 0.12 : 0.09, type: staff ? 'sine' : 'sawtooth', volume: hammer ? 0.16 : 0.12 },
        ];
        if (daggers) {
            notes.push({ start: base * 1.55, end: base * 0.7, duration: 0.07, type: 'triangle', volume: 0.07, delay: 0.035 });
        } else if (sword && (slot === 'm2' || slot === 'f')) {
            notes.push({ start: base * 1.8, end: base * 0.8, duration: 0.2, type: 'triangle', volume: 0.08 });
        } else if (staff) {
            notes.push({ start: base * 1.5 * chargeScale, end: base * 0.75, duration: 0.16, type: 'triangle', volume: 0.09 });
        } else if (!sword) {
            notes.push({ start: base * 1.6 * chargeScale, end: base * 0.9, duration: 0.11, type: 'triangle', volume: 0.07 });
        }
        if (behavior === 'parryCounter') {
            notes.push({ start: 1040, end: 520, duration: 0.18, type: 'sine', volume: 0.12, delay: 0.025 });
        } else if (behavior === 'returningBlades') {
            notes.push({ start: 920, end: 420, duration: 0.16, type: 'triangle', volume: 0.08, delay: 0.05 });
        } else if (behavior === 'trapArrow') {
            notes.push({ start: 380, end: 180, duration: 0.18, type: 'square', volume: 0.07, delay: 0.04 });
        } else if (behavior === 'daggerTempest') {
            notes.push({ start: 220, end: 80, duration: 0.28, type: 'sawtooth', volume: 0.12, delay: 0.04 });
        }
        if (slot === 'f') {
            notes.push({ start: 92, end: 48, duration: 0.34, type: 'sine', volume: 0.11 });
        }
        if (behavior === 'guard') {
            notes.push({ start: 640, end: 960, duration: 0.24, type: 'sine', volume: 0.1 });
        }
        this.playNotes(`weapon-${weapon}-${slot}`, notes, 0.035);
    }

    playImpact(kind) {
        if (kind === 'critical') {
            this.playCriticalHit();
            return;
        }
        const melee = kind === 'melee';
        this.playNotes(`impact-${kind}`, [
            { start: melee ? 190 : 540, end: melee ? 72 : 210, duration: melee ? 0.12 : 0.075, type: 'square', volume: melee ? 0.13 : 0.08 },
            { start: melee ? 870 : 1200, end: 250, duration: 0.045, type: 'triangle', volume: 0.055 },
        ], 0.045);
    }

    playCriticalHit() {
        this.playNotes('critical-hit', [
            { start: 1040, end: 520, duration: 0.15, type: 'triangle', volume: 0.14 },
            { start: 1560, end: 780, duration: 0.1, type: 'sine', volume: 0.09 },
        ], 0.035);
    }

    playEnemyHit(archetype = 'basic') {
        const frequency = { strong: 320, runner: 500, tank: 140, ranger: 360, basic: 260 }[archetype] ?? 260;
        this.playNotes('enemy-hit', [
            { start: frequency, end: frequency * 0.55, duration: 0.07, type: 'square', volume: 0.06 },
        ], 0.065);
    }

    playEnemyDeath(archetype = 'basic', boss = false) {
        if (boss) {
            this.playNotes('boss-death', [
                { start: 240, end: 48, duration: 0.75, type: 'sawtooth', volume: 0.2 },
                { start: 520, end: 110, duration: 0.58, type: 'triangle', volume: 0.13 },
            ], 0.5);
            return;
        }
        const frequency = { strong: 240, runner: 720, tank: 110, ranger: 420, basic: 300 }[archetype] ?? 300;
        this.playNotes(`enemy-death-${archetype}`, [
            { start: frequency, end: frequency * 0.35, duration: 0.24, type: 'triangle', volume: 0.12 },
        ], 0.12);
    }

    playPlayerHit(kind = 'melee') {
        const ranged = kind === 'ranged';
        this.playNotes('player-hit', [
            { start: ranged ? 280 : 180, end: 65, duration: 0.18, type: 'sawtooth', volume: 0.15 },
        ], 0.08);
    }

    playStatus(effect) {
        const profiles = {
            burn: [{ start: 880, end: 320, duration: 0.12, type: 'sawtooth', volume: 0.07 }],
            poison: [{ start: 260, end: 620, duration: 0.16, type: 'triangle', volume: 0.07 }],
            freeze: [{ start: 1200, end: 760, duration: 0.2, type: 'sine', volume: 0.09 }],
            slow: [{ start: 520, end: 300, duration: 0.12, type: 'triangle', volume: 0.07 }],
            stun: [{ start: 840, end: 180, duration: 0.12, type: 'square', volume: 0.08 }],
        };
        const notes = profiles[effect];
        if (notes) this.playNotes(`status-${effect}`, notes, 0.12);
    }

    playUiHover() {
        this.playNotes('ui-hover', [
            { start: 720, end: 900, duration: 0.035, type: 'sine', volume: 0.035 },
        ], 0.075);
    }

    playUiSelect() {
        this.playNotes('ui-select', [
            { start: 520, end: 780, duration: 0.075, type: 'square', volume: 0.07 },
        ], 0.075);
    }

    playUpgradeSelect() {
        this.playNotes('upgrade-select', [
            { start: 440, end: 660, duration: 0.13, type: 'triangle', volume: 0.08 },
            { start: 660, end: 990, duration: 0.17, type: 'sine', volume: 0.065, delay: 0.075 },
        ], 0.08);
    }

    playRunStart() {
        this.playNotes('run-start', [
            { start: 220, end: 330, duration: 0.2, type: 'triangle', volume: 0.09 },
            { start: 330, end: 495, duration: 0.23, type: 'sine', volume: 0.08, delay: 0.13 },
        ], 0.3);
    }

    playGameOver(worldComplete = false) {
        const notes = worldComplete
            ? [
                { start: 392, end: 392, duration: 0.28, type: 'triangle', volume: 0.11 },
                { start: 523, end: 523, duration: 0.34, type: 'sine', volume: 0.09, delay: 0.15 },
                { start: 659, end: 659, duration: 0.42, type: 'sine', volume: 0.08, delay: 0.3 },
            ]
            : [
                { start: 260, end: 190, duration: 0.3, type: 'triangle', volume: 0.12 },
                { start: 190, end: 78, duration: 0.52, type: 'sawtooth', volume: 0.1, delay: 0.18 },
            ];
        this.playNotes('game-over', notes, 0.5);
    }

    playNotes(key, notes, minimumInterval) {
        this.unlock();
        if (!this.context || this.muted || this.sfxVolume === 0 || this.masterVolume === 0) return;
        const nowMs = globalThis.performance?.now?.() ?? Date.now();
        const last = this.lastPlayed.get(key) ?? -Infinity;
        if (nowMs - last < minimumInterval * 1000) return;
        this.lastPlayed.set(key, nowMs);

        const startTime = this.context.currentTime;
        for (const note of notes) {
            if (this.activeVoices.size >= MAX_VOICES) break;
            const oscillator = this.context.createOscillator();
            const envelope = this.context.createGain();
            const start = startTime + (note.delay ?? 0);
            const end = start + note.duration;
            oscillator.type = note.type;
            oscillator.frequency.setValueAtTime(Math.max(1, note.start), start);
            oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, note.end), end);
            envelope.gain.setValueAtTime(0.0001, start);
            envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, note.volume), start + Math.min(0.012, note.duration / 3));
            envelope.gain.exponentialRampToValueAtTime(0.0001, end);
            oscillator.connect(envelope);
            envelope.connect(this.sfxGain);
            oscillator.onended = () => this.activeVoices.delete(oscillator);
            this.activeVoices.add(oscillator);
            oscillator.start(start);
            oscillator.stop(end + 0.01);
        }
    }

    clampVolume(value) {
        return Math.max(0, Math.min(1, Number(value)));
    }

    updateGainValues() {
        if (!this.context) return;
        const now = this.context.currentTime;
        this.masterGain.gain.setTargetAtTime(this.masterVolume, now, 0.015);
        this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, now, 0.015);
    }
}
