/**
 * 零版权程序化 WebAudio 音效 + 《童年》神韵四曲风 BGM 引擎（v2.0 正式版）
 * - 默认采用小样 A《榕树夏风》（木吉他分解伴奏 + 铁皮八音盒主旋），支持玩家在设置中手动切换 A/B/C/D 四种怀旧曲风
 * - 拈起与交换采用温润胡桃木质落子音效
 * - 拼合音效支持 1~7+ 连击逐级攀升琶音与大三和弦绽放
 * - 通关音效采用「高辨识度机械拍立得相机咔嚓快门声（白噪瞬态+金属簧片）+ 《童年》六音欢呼和弦」
 */
(function (root) {
  var NOTE = {
    _: 0,
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50, D6: 1174.66, E6: 1318.51, G6: 1567.98, A6: 1760.00, C7: 2093.00
  };

  var BGM_STYLES = [
    { id: 'A', name: '榕树夏风(默认)', stepMs: 220 },
    { id: 'B', name: '夕阳口琴', stepMs: 275 },
    { id: 'C', name: '发条八音盒', stepMs: 290 },
    { id: 'D', name: '教室脚踏风琴', stepMs: 240 }
  ];

  // 《童年》神韵原创变奏曲谱（64 步 = 8 小节完整循环，起手标志性 Mi-Sol-Sol 切分拾音）
  var MELODY_CHILDHOOD = [
    'E5','G5', 'G5','_',  'A5','G5', 'E5','D5',
    'C5','D5', 'E5','G5', 'E5','_',  '_','C5',
    'F5','A5', 'A5','G5', 'F5','E5', 'D5','C5',
    'D5','E5', 'G5','A5', 'G5','_',  'E5','G5',
    'C6','_',  'B5','A5', 'G5','E5', 'G5','A5',
    'E5','D5', 'C5','D5', 'E5','_',  'C5','D5',
    'F5','G5', 'A5','G5', 'E5','D5', 'E5','D5',
    'C5','_',  'G4','E4', 'C5','_',  '_','_'
  ];

  // 民谣木吉他分解和弦伴奏（C -> Am -> F -> G）
  var GUITAR_ARPEGGIO = [
    'C3','G3','C4','E4', 'C3','G3','C4','E4',
    'A3','E4','A4','C4', 'A3','E4','A4','C4',
    'F3','C4','F4','A4', 'F3','C4','F4','A4',
    'G3','D4','G4','B4', 'G3','D4','G4','B4',
    'C3','G3','C4','E4', 'E3','B3','E4','G4',
    'A3','E4','A4','C4', 'A3','E4','A4','C4',
    'F3','C4','F4','A4', 'G3','D4','G4','B4',
    'C3','G3','C4','E4', 'C3','G3','C4','_'
  ];

  function AudioService() {
    this.enabled = true;
    this.bgmEnabled = true;
    this.bgmStyle = 'A';
    this._bgmPausedReasons = {};
    this._bgmTimer = null;
    this._bgmStep = 0;
    this._unlocked = false;
    this.ctx = null;
    this._noiseBuffer = null;
  }

  AudioService.BGM_STYLES = BGM_STYLES;

  AudioService.prototype._ensureCtx = function () {
    if (!this.ctx) {
      try {
        if (typeof wx !== 'undefined' && typeof wx.createWebAudioContext === 'function') {
          this.ctx = wx.createWebAudioContext();
        } else if (typeof window !== 'undefined') {
          var Ctx = window.AudioContext || window.webkitAudioContext;
          if (Ctx) this.ctx = new Ctx();
        }
      } catch (e) {
        return null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      try { this.ctx.resume(); } catch (e) {}
    }
    return this.ctx;
  };

  AudioService.prototype.unlockOnUserGesture = function () {
    if (this._unlocked) return;
    this._unlocked = true;
    this._ensureCtx();
    this._syncBgmLoop();
  };

  AudioService.prototype.setEnabled = function (flag) {
    this.enabled = !!flag;
  };

  AudioService.prototype.setBgmEnabled = function (flag) {
    this.bgmEnabled = !!flag;
    this._syncBgmLoop();
  };

  AudioService.prototype.setBgmStyle = function (styleId) {
    var valid = 'A';
    for (var i = 0; i < BGM_STYLES.length; i++) {
      if (BGM_STYLES[i].id === styleId) { valid = styleId; break; }
    }
    var changed = (this.bgmStyle !== valid);
    this.bgmStyle = valid;
    if (changed && this._bgmTimer) {
      clearInterval(this._bgmTimer);
      this._bgmTimer = null;
      this._bgmStep = 0;
      this._syncBgmLoop();
    }
  };

  AudioService.prototype.getBgmStyleName = function () {
    for (var i = 0; i < BGM_STYLES.length; i++) {
      if (BGM_STYLES[i].id === this.bgmStyle) return BGM_STYLES[i].name;
    }
    return BGM_STYLES[0].name;
  };

  AudioService.prototype.cycleBgmStyle = function () {
    var idx = 0;
    for (var i = 0; i < BGM_STYLES.length; i++) {
      if (BGM_STYLES[i].id === this.bgmStyle) { idx = i; break; }
    }
    var next = BGM_STYLES[(idx + 1) % BGM_STYLES.length];
    this.setBgmStyle(next.id);
    return next;
  };

  AudioService.prototype.pauseBgm = function (reason) {
    this._bgmPausedReasons[reason || 'default'] = true;
    this._syncBgmLoop();
  };

  AudioService.prototype.resumeBgm = function (reason) {
    delete this._bgmPausedReasons[reason || 'default'];
    this._syncBgmLoop();
  };

  AudioService.prototype._isBgmPaused = function () {
    for (var k in this._bgmPausedReasons) {
      if (this._bgmPausedReasons.hasOwnProperty(k)) return true;
    }
    return false;
  };

  AudioService.prototype._getStepMs = function () {
    for (var i = 0; i < BGM_STYLES.length; i++) {
      if (BGM_STYLES[i].id === this.bgmStyle) return BGM_STYLES[i].stepMs;
    }
    return 220;
  };

  AudioService.prototype._syncBgmLoop = function () {
    var shouldRun = this._unlocked && this.bgmEnabled && !this._isBgmPaused();
    if (shouldRun && !this._bgmTimer) {
      var self = this;
      this._bgmTimer = setInterval(function () {
        self._tickBgmNote();
      }, this._getStepMs());
    } else if (!shouldRun && this._bgmTimer) {
      clearInterval(this._bgmTimer);
      this._bgmTimer = null;
    }
  };

  AudioService.prototype._playBgmVoice = function (ctx, freq, dur, style, isAccomp) {
    if (!freq || freq <= 0) return;
    try {
      var now = ctx.currentTime;
      if (isAccomp) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.024, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        if (typeof ctx.createBiquadFilter === 'function') {
          var filt = ctx.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.setValueAtTime(freq * 3.0, now);
          osc.connect(filt);
          filt.connect(gain);
        } else {
          osc.connect(gain);
        }
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
        return;
      }

      if (style === 'A' || style === 'C') {
        this._rawTone(ctx, freq, dur * 1.15, style === 'A' ? 'triangle' : 'sine', 0.048, 0);
        this._rawTone(ctx, freq * 2, dur * 0.45, 'sine', 0.014, 0);
      } else if (style === 'B') {
        // 夕阳暖风口琴音色
        var oscB = ctx.createOscillator();
        var gainB = ctx.createGain();
        oscB.type = 'sawtooth';
        oscB.frequency.setValueAtTime(freq, now);
        if (typeof ctx.createOscillator === 'function') {
          var lfo = ctx.createOscillator();
          var lfoG = ctx.createGain();
          lfo.frequency.setValueAtTime(5.5, now);
          lfoG.gain.setValueAtTime(2.8, now);
          lfo.connect(lfoG);
          lfoG.connect(oscB.frequency);
          lfo.start(now);
          lfo.stop(now + dur * 1.2);
        }
        gainB.gain.setValueAtTime(0.0001, now);
        gainB.gain.linearRampToValueAtTime(0.032, now + 0.04);
        gainB.gain.exponentialRampToValueAtTime(0.0001, now + dur * 1.15);
        if (typeof ctx.createBiquadFilter === 'function') {
          var fB = ctx.createBiquadFilter();
          fB.type = 'lowpass';
          fB.frequency.setValueAtTime(freq * 2.3, now);
          oscB.connect(fB);
          fB.connect(gainB);
        } else {
          oscB.connect(gainB);
        }
        gainB.connect(ctx.destination);
        oscB.start(now);
        oscB.stop(now + dur * 1.2);
      } else if (style === 'D') {
        // 教室脚踏风琴音色
        this._rawTone(ctx, freq, dur * 1.1, 'sine', 0.042, 0);
        this._rawTone(ctx, freq * 0.5, dur * 1.1, 'triangle', 0.025, 0);
      }
    } catch (e) {}
  };

  AudioService.prototype._tickBgmNote = function () {
    if (!this.bgmEnabled || this._isBgmPaused()) return;
    var ctx = this._ensureCtx();
    if (!ctx) return;
    var idx = this._bgmStep % MELODY_CHILDHOOD.length;
    this._bgmStep++;
    var mFreq = NOTE[MELODY_CHILDHOOD[idx]] || 0;
    var aFreq = NOTE[GUITAR_ARPEGGIO[idx]] || 0;
    if (mFreq > 0) this._playBgmVoice(ctx, mFreq, 0.50, this.bgmStyle, false);
    if (aFreq > 0) this._playBgmVoice(ctx, aFreq, 0.44, this.bgmStyle, true);
  };

  AudioService.prototype._rawTone = function (ctx, freq, duration, type, volume, delay, endFreq) {
    try {
      var now = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume || 0.14, now + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (e) {}
  };

  AudioService.prototype._tone = function (freq, duration, type, volume, delay, endFreq) {
    if (!this.enabled) return;
    var ctx = this._ensureCtx();
    if (!ctx) return;
    this._rawTone(ctx, freq, duration, type, volume, delay, endFreq);
  };

  /**
   * 合成清脆明亮的机械相机快门声（白噪叶片碰撞 + 金属快门簧片瞬态，「咔 — 嚓！」两段式极高辨识度）
   */
  AudioService.prototype._playCameraShutter = function () {
    if (!this.enabled) return;
    var ctx = this._ensureCtx();
    if (!ctx) return;
    try {
      var sr = ctx.sampleRate || 44100;
      if (!this._noiseBuffer && typeof ctx.createBuffer === 'function') {
        var len = Math.floor(sr * 0.06);
        var buf = ctx.createBuffer(1, len, sr);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.012));
        }
        this._noiseBuffer = buf;
      }

      // 两段机械叶片声：0.00s「咔！」(帘幕开启) + 0.075s「嚓！」(帘幕闭合)
      var hits = [
        { delay: 0, vol: 0.28, pitch: 2600 },
        { delay: 0.075, vol: 0.32, pitch: 2100 }
      ];
      for (var h = 0; h < hits.length; h++) {
        var item = hits[h];
        var t = ctx.currentTime + item.delay;
        if (this._noiseBuffer && typeof ctx.createBufferSource === 'function') {
          var src = ctx.createBufferSource();
          src.buffer = this._noiseBuffer;
          var g = ctx.createGain();
          g.gain.setValueAtTime(item.vol, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
          if (typeof ctx.createBiquadFilter === 'function') {
            var bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(item.pitch, t);
            bp.Q.setValueAtTime(1.4, t);
            src.connect(bp);
            bp.connect(g);
          } else {
            src.connect(g);
          }
          g.connect(ctx.destination);
          src.start(t);
        }
        // 叠加金属快门叶片清脆高频瞬态，确保手机外放一耳朵听出相机快门声
        this._rawTone(ctx, item.pitch, 0.024, 'triangle', 0.18, item.delay, 420);
        this._rawTone(ctx, item.pitch * 1.45, 0.016, 'sine', 0.14, item.delay + 0.004, 680);
      }
    } catch (e) {}
  };

  // 1. 拈起与交换落子：统一采用厚实胡桃木质落子音效
  AudioService.prototype.playPickup = function () {
    this._tone(215, 0.065, 'triangle', 0.15, 0, 142);
    this._tone(460, 0.028, 'sine', 0.08, 0.004, 260);
  };

  AudioService.prototype.playSwap = function () {
    this._tone(185, 0.08, 'triangle', 0.18, 0, 118);
    this._tone(420, 0.032, 'sine', 0.09, 0.005, 230);
  };

  AudioService.prototype.playBounce = function () {
    this._tone(200, 0.08, 'triangle', 0.11, 0, 135);
  };

  // 2. 拼对无缝合并（支持 1 ~ 7+ 连击逐级升调绽放！）
  AudioService.prototype.playMerge = function (groupSize, combo) {
    var c = Math.max(1, Math.min(7, combo || 1));
    // 清脆木拼图卡扣入槽声
    this._tone(250 + c * 18, 0.045, 'triangle', 0.14, 0, 175);
    var chords = {
      1: [NOTE.C5, NOTE.E5, NOTE.G5],
      2: [NOTE.D5, NOTE.G5, NOTE.A5],
      3: [NOTE.E5, NOTE.G5, NOTE.C6],
      4: [NOTE.G5, NOTE.A5, NOTE.C6, NOTE.E6, NOTE.G6],
      5: [NOTE.A5, NOTE.C6, NOTE.E6, NOTE.G6, NOTE.A6],
      6: [NOTE.C6, NOTE.E6, NOTE.G6, NOTE.A6, NOTE.C7],
      7: [NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6, NOTE.G6, NOTE.C7]
    };
    var notes = chords[c] || chords[7];
    for (var i = 0; i < notes.length; i++) {
      var f = notes[i];
      var d = 0.02 + i * 0.05;
      this._tone(f, 0.28, 'triangle', 0.15, d);
      this._tone(f * 2, 0.16, 'sine', 0.045, d);
    }
  };

  AudioService.prototype.playTick = function () {
    this._tone(880, 0.045, 'sine', 0.07, 0, 660);
  };

  AudioService.prototype.playClick = function () {
    this._tone(210, 0.05, 'triangle', 0.11, 0, 145);
    this._tone(480, 0.025, 'sine', 0.06, 0.003, 280);
  };

  // 3. 通关：明朗拍立得机械相机「咔-嚓！」快门声 + 《童年》动机庆典六音大三和弦
  AudioService.prototype.playWin = function () {
    this._playCameraShutter();
    var fanfare = [
      { f: NOTE.E5, t: 0.22, d: 0.16 },
      { f: NOTE.G5, t: 0.34, d: 0.16 },
      { f: NOTE.A5, t: 0.46, d: 0.18 },
      { f: NOTE.C6, t: 0.60, d: 0.46 },
      { f: NOTE.E6, t: 0.62, d: 0.48 },
      { f: NOTE.G5, t: 0.60, d: 0.46 }
    ];
    for (var i = 0; i < fanfare.length; i++) {
      var n = fanfare[i];
      this._tone(n.f, n.d, 'triangle', 0.15, n.t);
      this._tone(n.f * 2, n.d * 0.6, 'sine', 0.038, n.t);
    }
  };

  AudioService.prototype.playTimeout = function () {
    this._tone(392, 0.18, 'triangle', 0.12, 0);
    this._tone(311, 0.28, 'triangle', 0.12, 0.16);
  };

  // 4. 智能提示 / 磁铁吸附 / 童年小红花
  AudioService.prototype.playHint = function () {
    var notes = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.A5, NOTE.C6];
    for (var i = 0; i < notes.length; i++) {
      this._tone(notes[i], 0.22, 'sine', 0.10, i * 0.045);
    }
  };

  AudioService.prototype.playMagnet = function () {
    this._tone(280, 0.15, 'sawtooth', 0.07, 0, 760);
    this._tone(NOTE.G5, 0.08, 'triangle', 0.16, 0.15, NOTE.C6);
    this._tone(NOTE.C6, 0.24, 'sine', 0.14, 0.18);
  };

  AudioService.prototype.playStampReward = function () {
    var notes = [NOTE.E6, NOTE.G6, NOTE.E6, NOTE.C6];
    for (var i = 0; i < notes.length; i++) {
      this._tone(notes[i], 0.16, 'sine', 0.13, i * 0.055);
    }
  };

  AudioService.prototype.playChapterAmbience = function (chapterIndex) {
    if (!this.enabled) return;
    var ch = chapterIndex || 1;
    if (ch === 1 || ch === 4 || ch === 9) {
      for (var i = 0; i < 6; i++) {
        this._tone(3650 + (i % 2) * 180, 0.055, 'sine', 0.022, i * 0.075, 3400);
      }
      this._tone(783.99, 0.26, 'sine', 0.04, 0.18);
    } else if (ch === 5 || ch === 10) {
      this._tone(196, 0.55, 'triangle', 0.09, 0, 185);
      this._tone(293.66, 0.45, 'sine', 0.06, 0.02, 286);
      this._tone(587.33, 0.30, 'sine', 0.04, 0.04);
    } else {
      this._tone(2093, 0.18, 'sine', 0.07, 0);
      this._tone(2637, 0.16, 'sine', 0.05, 0.01);
      this._tone(2093, 0.24, 'sine', 0.075, 0.16);
      this._tone(2637, 0.22, 'sine', 0.055, 0.17);
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AudioService;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.AudioService = AudioService;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
