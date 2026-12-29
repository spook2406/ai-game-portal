// 离线 44.1 kHz MP3 音效播放管理（零运行时音频合成，支持静音与异常降级）
const SOUND_PATHS = {
  pop1: 'assets/audio/pop1.mp3',
  pop2: 'assets/audio/pop2.mp3',
  pop3: 'assets/audio/pop3.mp3',
  pop4: 'assets/audio/pop4.mp3',
  pop5: 'assets/audio/pop5.mp3',
  pop6: 'assets/audio/pop6.mp3',
  pop7: 'assets/audio/pop7.mp3',
  pop8: 'assets/audio/pop8.mp3',
  shuffle: 'assets/audio/shuffle.mp3',
  finish: 'assets/audio/finish.mp3',
};

export function createSoundBank() {
  let enabled = true;
  const cache = new Map();
  let loadErrors = 0;

  function getAudio(key) {
    if (cache.has(key)) return cache.get(key);
    const src = SOUND_PATHS[key];
    if (!src || typeof Audio !== 'function') return null;
    try {
      const a = new Audio(src);
      a.preload = 'auto';
      a.volume = 0.7;
      a.addEventListener('error', function () { loadErrors += 1; });
      cache.set(key, a);
      return a;
    } catch (_) {
      loadErrors += 1;
      return null;
    }
  }

  function playKey(key) {
    if (!enabled) return;
    const base = getAudio(key);
    if (!base) return;
    try {
      base.pause();
      base.currentTime = 0;
      const p = base.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (_) {}
  }

  return {
    get enabled() { return enabled; },
    get loadErrors() { return loadErrors; },
    setEnabled(val) {
      enabled = !!val;
      if (!enabled) this.stopAll();
    },
    toggle() {
      this.setEnabled(!enabled);
      return enabled;
    },
    preload() {
      Object.keys(SOUND_PATHS).forEach(function (k) { getAudio(k); });
    },
    playPop(combo) {
      const n = Math.max(1, Math.min(8, combo || 1));
      playKey('pop' + n);
    },
    playShuffle() {
      playKey('shuffle');
    },
    playFinish() {
      playKey('finish');
    },
    stopAll() {
      cache.forEach(function (a) {
        try { a.pause(); a.currentTime = 0; } catch (_) {}
      });
    },
  };
}
