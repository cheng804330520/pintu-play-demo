/**
 * 第 3 章 & FR-101~103：核心棋盘渲染与拖拽手感引擎
 * - 单张大图按纹理偏移渲染子块（零碎片小图文件）
 * - 未合并边绘制 1px 柔和描边与微阴影；已合并边完全无缝融合成整片画作
 * - 拖动以合并组为单位，1.05x 浮起 + 阴影 + 原位半透明占位 + 目标落点高亮
 * - 落位规则 A3：保护当前拖动组完整，被覆盖格的碎片就近补入腾出的空位，允许拆散被压到的其他合并组
 * - 150ms 平滑交换动画 + 对象池复用合并闪光与通关金币雨
 */
(function (root) {
  var MergeSystem = (typeof require !== 'undefined') ? require('./MergeSystem') : root.GameModules.MergeSystem;
  var wxAdapter = (typeof require !== 'undefined') ? require('../platform/wxAdapter') : root.GameModules.wxAdapter;

  var DRAG_THRESHOLD = 8;      // 误触保护阈值（px）
  var SWAP_DURATION = 0.15;    // 交换动画 150ms（符合 120-180ms 规范）
  var BOUNCE_DURATION = 0.14;  // 棋盘外弹回 140ms
  var SHUFFLE_DURATION = 0.36; // 开局洗牌飞散动画
  var MERGE_FLASH_DUR = 0.48;  // 合并描边闪光持续时间
  var BOARD_FONT = '"YouYuan", "幼圆", "STYuanti-SC-Regular", "Yuanti SC", "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", sans-serif';

  var SMALL_PRAISES = ['拼对啦！', '手气真顺！', '找得真准！', '严丝合缝！', '稳稳拿下！'];
  var COMBO_PRAISES = {
    2: '好眼力！',
    3: '眼力贼溜！',
    4: '神仙手速！',
    5: '火眼金睛！',
    6: '出神入化！',
    7: '全村最靓的仔！'
  };

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function GameBoard(audioService) {
    this.audio = audioService;
    this.img = null;
    this.specialMode = null;     // 正向创意模式：'sepia'(时光显影) | 'sketch'(钢笔线稿上色) | 'lantern'(夜幕掌灯) | null
    this.sepiaMode = false;      // 兼容旧布尔标记
    this.altCanvas = null;       // 离屏生成的新鲜感变体画布（泛黄相片 / 钢笔线稿 / 蓝调暮色）
    this.stampTileSet = {};      // 碎片藏「金色年代邮票」集合 { [tileIdx]: true }
    this.rows = 4;
    this.cols = 4;
    this.board = [];
    this.merge = null;
    this.moves = 0;

    // 棋盘屏幕几何坐标
    this.x = 0;
    this.y = 0;
    this.w = 300;
    this.h = 225;
    this.tileW = 75;
    this.tileH = 56.25;

    // 交互与动画状态
    this.interactive = false;
    this.phase = 'idle'; // 'intro_preview' | 'shuffling' | 'playing' | 'won_celebrate'
    this.introTimer = 0;
    this.shuffleTimer = 0;
    this.celebrateTimer = 0;

    // 拖拽状态
    this.pointerDown = false;
    this.dragging = false;
    this.downX = 0;
    this.downY = 0;
    this.curX = 0;
    this.curY = 0;
    this.dragGroupCells = [];
    this.dragGroupSet = {};
    this.dragCentroidX = 0;
    this.dragCentroidY = 0;

    // 碎片补间表：key = pos -> { tile, fromX, fromY, toX, toY, fromScale, elapsed, duration }
    this.tweens = {};
    this.hasActiveTweens = false;

    // 提示道具高亮动画（FR-202 + 方向2小手滑动示范动画）
    this.activeHint = null; // { fromPos, toPos, elapsed, duration }

    // 方向2：连击计数 + 合并果冻缩放（Pop）+ 飘起浮字对象池
    this.mergeCombo = 0;
    this.popAnim = null; // { cellSet, cx, cy, elapsed, duration }
    this.floatTextPool = [];
    for (var fti = 0; fti < 8; fti++) {
      this.floatTextPool.push({ active: false, text: '', x: 0, y: 0, elapsed: 0, duration: 0.9, isBig: false });
    }

    // 对象池 1：合并描边闪光
    this.flashPool = [];
    for (var i = 0; i < 16; i++) {
      this.flashPool.push({ active: false, cells: [], elapsed: 0, duration: MERGE_FLASH_DUR });
    }

    // 对象池 1.5：时光显影 / 岁月修复光波（gold / water / ink）
    this.colorWavePool = [];
    for (var cw = 0; cw < 8; cw++) {
      this.colorWavePool.push({ active: false, x: 0, y: 0, maxR: 120, elapsed: 0, duration: 0.52, style: 'gold' });
    }

    // 对象池 2：通关彩带礼花池
    this.coinPool = [];
    for (var j = 0; j < 42; j++) {
      this.coinPool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0, size: 12, alpha: 1 });
    }

    // 对象池 3：《开心消消乐》式合并星芒粒子迸发池 + 夸夸大勋章横幅 + 拍立得快门闪光
    this.sparkPool = [];
    for (var sp = 0; sp < 36; sp++) {
      this.sparkPool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, size: 6, color: '#FFD54F', elapsed: 0, duration: 0.55 });
    }
    this.praiseBanner = null; // { title, sub, tier, elapsed, duration }
    this.shutterFlash = 0;    // 通关瞬间拍立得相机白光闪光灯 (0 ~ 1)
    this._praiseIdx = 0;

    // 外部回调
    this.onSwapCommitted = null;  // (board, moves, mergeInfo)
    this.onWin = null;            // ()
    this.onIntroEnded = null;     // ()
    this.onStampCollected = null; // (count) 拾得金色年代邮票回调
  }

  GameBoard.prototype._buildAltCanvas = function (img, mode) {
    if (!img || !img.width || !img.height || !mode) return null;
    try {
      var maxW = (mode === 'sketch') ? 360 : 480;
      var scale = img.width > maxW ? (maxW / img.width) : 1;
      var cw = Math.max(64, Math.round(img.width * scale));
      var ch = Math.max(64, Math.round(img.height * scale));
      var off = null;
      if (typeof wx !== 'undefined' && typeof wx.createCanvas === 'function') {
        off = wx.createCanvas();
        off.width = cw;
        off.height = ch;
      } else if (typeof document !== 'undefined' && document.createElement) {
        off = document.createElement('canvas');
        off.width = cw;
        off.height = ch;
      }
      if (!off) return null;
      var octx = off.getContext('2d');
      if (!octx || !octx.getImageData) return null;
      octx.drawImage(img, 0, 0, cw, ch);
      var imgData = octx.getImageData(0, 0, cw, ch);
      var d = imgData.data;

      if (mode === 'sepia') {
        for (var i = 0; i < d.length; i += 4) {
          var lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
          var cLum = Math.max(0, Math.min(255, (lum - 128) * 1.12 + 124));
          var r = cLum * 0.96 + 22;
          var g = cLum * 0.87 + 16;
          var b = cLum * 0.72 + 10;
          d[i] = r > 255 ? 255 : r;
          d[i + 1] = g > 255 ? 255 : g;
          d[i + 2] = b > 255 ? 255 : b;
        }
      } else if (mode === 'lantern') {
        // 夜幕掌灯：清透蓝调暮色夜幕，线条与人物 100% 清晰可见，合并瞬间点亮暖黄灯火
        for (var j = 0; j < d.length; j += 4) {
          var nr = d[j] * 0.36 + 10;
          var ng = d[j + 1] * 0.48 + 18;
          var nb = d[j + 2] * 0.82 + 42;
          d[j] = nr > 255 ? 255 : nr;
          d[j + 1] = ng > 255 ? 255 : ng;
          d[j + 2] = nb > 255 ? 255 : nb;
        }
      }

      octx.putImageData(imgData, 0, 0);
      return off;
    } catch (e) {
      return null;
    }
  };

  GameBoard.prototype.getStampSnapshot = function () {
    var keys = Object.keys(this.stampTileSet || {});
    var out = [];
    for (var i = 0; i < keys.length; i++) out.push(Number(keys[i]));
    return out;
  };

  GameBoard.prototype._spawnWave = function (cx, cy, maxR, style) {
    if (!this.colorWavePool) return;
    for (var wIdx = 0; wIdx < this.colorWavePool.length; wIdx++) {
      var wave = this.colorWavePool[wIdx];
      if (!wave.active) {
        wave.active = true;
        wave.x = cx;
        wave.y = cy;
        wave.maxR = maxR;
        wave.elapsed = 0;
        wave.duration = 0.52;
        wave.style = style || 'gold';
        break;
      }
    }
  };

  GameBoard.prototype._spawnFloatText = function (text, x, y, isBig) {
    for (var f = 0; f < this.floatTextPool.length; f++) {
      var slot = this.floatTextPool[f];
      if (!slot.active) {
        slot.active = true;
        slot.text = text;
        slot.x = Math.max(this.x + 56, Math.min(this.x + this.w - 56, x));
        slot.y = Math.max(this.y + 30, y - 8);
        slot.elapsed = 0;
        slot.duration = 0.92;
        slot.isBig = !!isBig;
        break;
      }
    }
  };

  GameBoard.prototype.setup = function (img, rows, cols, initialBoard, skipIntro, initialMoves, options) {
    this.img = img;
    var mode = (options && options.specialMode) ? options.specialMode : ((options && options.sepiaMode) ? 'sepia' : null);
    this.specialMode = mode;
    this.sepiaMode = (mode === 'sepia');
    this.altCanvas = (mode && img) ? this._buildAltCanvas(img, mode) : null;
    this.stampTileSet = {};
    if (options && Array.isArray(options.stampTiles)) {
      for (var si = 0; si < options.stampTiles.length; si++) {
        this.stampTileSet[options.stampTiles[si]] = true;
      }
    }
    this.rows = rows;
    this.cols = cols;
    this.levelId = (options && options.levelId) ? options.levelId : 0;
    this.board = initialBoard.slice();
    this.moves = initialMoves || 0;
    this.merge = new MergeSystem(rows, cols);
    this.merge.recompute(this.board, true);

    this.pointerDown = false;
    this.dragging = false;
    this.dragGroupCells = [];
    this.dragGroupSet = {};
    this.tweens = {};
    this.hasActiveTweens = false;
    this.activeHint = null;
    this.mergeCombo = 0;
    this.popAnim = null;
    this._clearEffects();
    if (this.colorWavePool) {
      for (var cw = 0; cw < this.colorWavePool.length; cw++) this.colorWavePool[cw].active = false;
    }

    if (skipIntro) {
      this.phase = 'playing';
      this.interactive = true;
      if (this.levelId === 1 && this.moves < 2) {
        this.triggerHint({ silent: true, duration: 14 });
      }
    } else {
      this.phase = 'intro_preview';
      this.introTimer = 2.0;
      this.interactive = false;
    }
  };

  GameBoard.prototype.fitToRect = function (areaX, areaY, areaW, areaH) {
    var imgW = (this.img && this.img.width) ? this.img.width : 768;
    var imgH = (this.img && this.img.height) ? this.img.height : 1024;
    var ratio = imgW / imgH;

    var w = areaW;
    var h = w / ratio;
    if (h > areaH) {
      h = areaH;
      w = h * ratio;
    }
    this.w = Math.floor(w);
    this.h = Math.floor(h);
    this.x = Math.round(areaX + (areaW - this.w) / 2);
    this.y = Math.round(areaY + (areaH - this.h) / 2);
    this.tileW = this.w / this.cols;
    this.tileH = this.h / this.rows;
  };

  GameBoard.prototype.skipIntro = function () {
    if (this.phase !== 'intro_preview') return;
    this._startShuffleAnim();
  };

  GameBoard.prototype._startShuffleAnim = function () {
    this.phase = 'shuffling';
    this.shuffleTimer = 0;
    this.tweens = {};
    for (var pos = 0; pos < this.board.length; pos++) {
      var tile = this.board[pos];
      var homeR = Math.floor(tile / this.cols);
      var homeC = tile % this.cols;
      var toR = Math.floor(pos / this.cols);
      var toC = pos % this.cols;
      this.tweens[pos] = {
        tile: tile,
        fromX: this.x + homeC * this.tileW,
        fromY: this.y + homeR * this.tileH,
        toX: this.x + toC * this.tileW,
        toY: this.y + toR * this.tileH,
        fromScale: 1,
        elapsed: 0,
        duration: SHUFFLE_DURATION
      };
    }
    this.hasActiveTweens = true;
    if (this.audio) this.audio.playSwap();
  };

  GameBoard.prototype._clearEffects = function () {
    for (var i = 0; i < this.flashPool.length; i++) this.flashPool[i].active = false;
    for (var j = 0; j < this.coinPool.length; j++) this.coinPool[j].active = false;
    for (var k = 0; k < this.floatTextPool.length; k++) this.floatTextPool[k].active = false;
    if (this.sparkPool) {
      for (var s = 0; s < this.sparkPool.length; s++) this.sparkPool[s].active = false;
    }
    this.popAnim = null;
    this.praiseBanner = null;
    this.shutterFlash = 0;
  };

  GameBoard.prototype._spawnSparks = function (cx, cy, count) {
    if (!this.sparkPool) return;
    var colors = ['#FFE066', '#FF9F43', '#FF6B6B', '#68B984', '#FFFDF5'];
    var spawned = 0;
    for (var i = 0; i < this.sparkPool.length && spawned < count; i++) {
      var sp = this.sparkPool[i];
      if (!sp.active) {
        var ang = (Math.PI * 2 * spawned) / count + (Math.random() - 0.5) * 0.4;
        var spd = 75 + Math.random() * 135;
        sp.active = true;
        sp.x = cx + (Math.random() - 0.5) * 18;
        sp.y = cy + (Math.random() - 0.5) * 18;
        sp.vx = Math.cos(ang) * spd;
        sp.vy = Math.sin(ang) * spd - 35;
        sp.size = 4.5 + Math.random() * 4.5;
        sp.color = colors[spawned % colors.length];
        sp.elapsed = 0;
        sp.duration = 0.46 + Math.random() * 0.22;
        spawned++;
      }
    }
  };

  GameBoard.prototype._triggerMergeFeedback = function (mergeInfo) {
    if (!mergeInfo || mergeInfo.newMergeCount <= 0) {
      this.mergeCombo = 0;
      return;
    }
    this.mergeCombo++;
    this._spawnMergeFlash(mergeInfo.flashCells);

    // 计算合并组中心点，用于果冻缩放与飘起浮字
    var sumX = 0, sumY = 0;
    var cellSet = {};
    for (var i = 0; i < mergeInfo.flashCells.length; i++) {
      var cp = mergeInfo.flashCells[i];
      cellSet[cp] = true;
      var cr = this._cellRect(cp);
      sumX += cr.x + this.tileW * 0.5;
      sumY += cr.y + this.tileH * 0.5;
    }
    var cx = mergeInfo.flashCells.length > 0 ? (sumX / mergeInfo.flashCells.length) : (this.x + this.w * 0.5);
    var cy = mergeInfo.flashCells.length > 0 ? (sumY / mergeInfo.flashCells.length) : (this.y + this.h * 0.5);

    // 1. 果冻弹性呼吸缩放（大合并弹性更足）
    var isBigGroup = mergeInfo.maxNewGroupSize >= 6;
    var isMediumGroup = mergeInfo.maxNewGroupSize >= 4;
    this.popAnim = {
      cellSet: cellSet,
      cx: cx,
      cy: cy,
      elapsed: 0,
      duration: isBigGroup ? 0.24 : 0.17,
      amp: isBigGroup ? 0.085 : (this.mergeCombo >= 2 ? 0.072 : 0.058)
    };

    // 1.2 星芒粒子飞溅（小合并 7 颗、中合并 13 颗、大合并/高连击 22 颗）
    var sparkCount = (isBigGroup || this.mergeCombo >= 3) ? 22 : ((isMediumGroup || this.mergeCombo === 2) ? 13 : 7);
    this._spawnSparks(cx, cy, sparkCount);

    // 1.4 碎片内「童年小红花」正向捡宝判定
    var gotStamps = 0;
    for (var stIdx = 0; stIdx < mergeInfo.flashCells.length; stIdx++) {
      var stPos = mergeInfo.flashCells[stIdx];
      var stTile = this.board[stPos];
      if (this.stampTileSet && this.stampTileSet[stTile]) {
        delete this.stampTileSet[stTile];
        gotStamps++;
      }
    }
    if (gotStamps > 0) {
      if (this.audio && this.audio.playStampReward) this.audio.playStampReward();
      if (typeof this.onStampCollected === 'function') this.onStampCollected(gotStamps);
    }

    // 1.5 创意模式与大合并光波反馈
    if (this.specialMode || gotStamps > 0 || isBigGroup || this.mergeCombo >= 3) {
      var waveR = Math.max(this.tileW, this.tileH) * (1.35 + Math.min(1.8, mergeInfo.flashCells.length * 0.2));
      var wStyle = (this.specialMode === 'lantern') ? 'lantern' : ((this.specialMode === 'sketch') ? 'sketch' : 'gold');
      this._spawnWave(cx, cy, waveR, wStyle);
    }

    // 2. 《开心消消乐》式分级夸夸“小马屁”浮字与顶部勋章横幅
    var modeWord = this.specialMode === 'lantern' ? '灯火点亮'
      : (this.specialMode === 'sepia' ? '显影上色' : '');
    var smallWord = SMALL_PRAISES[(this._praiseIdx++) % SMALL_PRAISES.length];
    var label = modeWord ? (modeWord + ' · ' + smallWord) : smallWord;
    var isBig = false;

    if (mergeInfo.isWin) {
      label = '完美复原！火眼金睛！';
      isBig = true;
      this.shutterFlash = 1.0; // 通关瞬间拍立得白光闪光灯
      this.praiseBanner = {
        title: '★ 完美复原 · 记忆达成 ★',
        sub: '这眼力真是绝了！',
        tier: 4,
        elapsed: 0,
        duration: 1.35
      };
    } else if (gotStamps > 0) {
      label = '拾得童年小红花！';
      isBig = true;
      this.praiseBanner = {
        title: '🌺 喜提童年小红花 🌺',
        sub: '手气爆棚！集满 3 朵合成提示卡',
        tier: 3,
        elapsed: 0,
        duration: 1.15
      };
    } else if (this.mergeCombo >= 2 || isBigGroup) {
      var cKey = Math.min(7, this.mergeCombo);
      var cPraise = COMBO_PRAISES[cKey] || '好眼力！';
      if (isBigGroup && this.mergeCombo >= 2) {
        label = cPraise + ' 连击×' + this.mergeCombo + ' · 大片合体！';
      } else if (isBigGroup) {
        label = '火眼金睛 · ' + mergeInfo.maxNewGroupSize + '块大片合体！';
      } else {
        label = cPraise + ' 连击 ×' + this.mergeCombo + '！';
      }
      isBig = true;

      if (this.mergeCombo >= 2 || isBigGroup) {
        this.praiseBanner = {
          title: this.mergeCombo >= 3
            ? ('★ ' + cPraise + ' · ' + this.mergeCombo + '连击 ★')
            : (isBigGroup ? ('★ 大片合体 · ' + mergeInfo.maxNewGroupSize + '块同归 ★') : ('★ ' + cPraise + ' · 连击×2 ★')),
          sub: this.mergeCombo >= 4 ? '行云流水，无人能挡！' : '一气呵成，太丝滑了！',
          tier: (this.mergeCombo >= 4 || mergeInfo.maxNewGroupSize >= 9) ? 4 : (this.mergeCombo >= 3 || isBigGroup ? 3 : 2),
          elapsed: 0,
          duration: 1.05
        };
      }
    } else if (isMediumGroup) {
      label = '一气呵成 · ' + mergeInfo.maxNewGroupSize + '块连拼！';
      isBig = true;
    }

    this._spawnFloatText(label, cx, cy, isBig);

    if (this.audio) this.audio.playMerge(mergeInfo.maxNewGroupSize, this.mergeCombo);
    wxAdapter.vibrateShort(isBig ? 'medium' : 'light');
  };

  GameBoard.prototype._spawnMergeFlash = function (cells) {
    for (var i = 0; i < this.flashPool.length; i++) {
      var slot = this.flashPool[i];
      if (!slot.active) {
        slot.active = true;
        slot.cells = cells.slice();
        slot.elapsed = 0;
        slot.duration = MERGE_FLASH_DUR;
        return;
      }
    }
  };

  GameBoard.prototype.spawnCoinRain = function (screenW) {
    for (var i = 0; i < this.coinPool.length; i++) {
      var c = this.coinPool[i];
      c.active = true;
      c.x = Math.random() * screenW;
      c.y = -20 - Math.random() * 220;
      c.vx = (Math.random() - 0.5) * 70;
      c.vy = 220 + Math.random() * 240;
      c.rot = Math.random() * Math.PI * 2;
      c.vrot = (Math.random() - 0.5) * 9;
      c.size = 10 + Math.random() * 6;
      c.alpha = 1;
    }
  };

  GameBoard.prototype._snapFinishTweens = function () {
    this.tweens = {};
    this.hasActiveTweens = false;
  };

  GameBoard.prototype._cellRect = function (pos) {
    var r = Math.floor(pos / this.cols);
    var c = pos % this.cols;
    return {
      x: this.x + c * this.tileW,
      y: this.y + r * this.tileH,
      r: r,
      c: c
    };
  };

  GameBoard.prototype.handlePointerDown = function (px, py) {
    if (this.phase === 'intro_preview') {
      this.skipIntro();
      return true;
    }
    if (!this.interactive || this.phase !== 'playing') return false;

    if (px < this.x || px > this.x + this.w || py < this.y || py > this.y + this.h) {
      return false;
    }

    // 快速连续拖动支持：如果上一轮交换动画正在收尾，立即吸附完成不卡手
    if (this.hasActiveTweens) {
      this._snapFinishTweens();
    }

    var col = Math.min(this.cols - 1, Math.max(0, Math.floor((px - this.x) / this.tileW)));
    var row = Math.min(this.rows - 1, Math.max(0, Math.floor((py - this.y) / this.tileH)));
    var pos = row * this.cols + col;

    var groupCells = this.merge.getGroupCells(pos);
    var groupSet = {};
    var sumX = 0, sumY = 0;
    for (var i = 0; i < groupCells.length; i++) {
      var gp = groupCells[i];
      groupSet[gp] = true;
      var rect = this._cellRect(gp);
      sumX += rect.x + this.tileW * 0.5;
      sumY += rect.y + this.tileH * 0.5;
    }

    this.pointerDown = true;
    this.dragging = false;
    this.downX = px;
    this.downY = py;
    this.curX = px;
    this.curY = py;
    this.dragGroupCells = groupCells;
    this.dragGroupSet = groupSet;
    this.dragCentroidX = sumX / groupCells.length;
    this.dragCentroidY = sumY / groupCells.length;
    return true;
  };

  GameBoard.prototype.handlePointerMove = function (px, py) {
    if (!this.pointerDown) return false;
    this.curX = px;
    this.curY = py;
    if (!this.dragging) {
      var dist = Math.hypot(px - this.downX, py - this.downY);
      if (dist >= DRAG_THRESHOLD) {
        this.dragging = true;
        this.activeHint = null; // 玩家一拖动即自动收起提示小手，零打扰
        if (this.audio) this.audio.playPickup();
        wxAdapter.vibrateShort('light');
      }
    }
    return true;
  };

  GameBoard.prototype._computeDropTarget = function () {
    var dx = this.curX - this.downX;
    var dy = this.curY - this.downY;
    var dc = Math.round(dx / this.tileW);
    var dr = Math.round(dy / this.tileH);

    // 检查拖动组中心点是否已经明显拖出棋盘外
    var movedCentroidX = this.dragCentroidX + dx;
    var movedCentroidY = this.dragCentroidY + dy;
    var outOfBoard = (
      movedCentroidX < this.x - this.tileW * 0.35 ||
      movedCentroidX > this.x + this.w + this.tileW * 0.35 ||
      movedCentroidY < this.y - this.tileH * 0.35 ||
      movedCentroidY > this.y + this.h + this.tileH * 0.35
    );

    var dstCells = [];
    var valid = !outOfBoard;
    var reason = outOfBoard ? 'out_of_bounds' : null;
    for (var i = 0; i < this.dragGroupCells.length; i++) {
      var p = this.dragGroupCells[i];
      var nr = Math.floor(p / this.cols) + dr;
      var nc = (p % this.cols) + dc;
      if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) {
        valid = false;
        reason = 'out_of_bounds';
        break;
      }
      dstCells.push(nr * this.cols + nc);
    }

    if (valid && (dr !== 0 || dc !== 0)) {
      var strictCheck = this._validateStrictGroupSwap(this.dragGroupCells, this.dragGroupSet, dstCells, dr, dc);
      if (!strictCheck.ok) {
        valid = false;
        reason = strictCheck.reason;
      }
    }

    return { dr: dr, dc: dc, valid: valid, reason: reason, dstCells: dstCells };
  };

  /**
   * P0 严格防拆块与整块交换不变量校验：
   * 1. 目标区域内触碰到的任何已合并外部整块，必须 100% 被目标区域完全覆盖，否则拒绝（cannot_split_merged_group）；
   * 2. 自身重叠平移时，被挤出的非重叠目标格中若含跨格外部整块，其反向平移 (-dr, -dc) 必须严格落入腾出格（overlap_shape_conflict）。
   */
  GameBoard.prototype._validateStrictGroupSwap = function (srcCells, srcSet, dstCells, dr, dc) {
    if (!srcCells || !srcCells.length || !this.merge) return { ok: true };
    var n = this.rows * this.cols;
    var srcRoot = this.merge.find(srcCells[0]);

    var groupSizes = {};
    for (var p = 0; p < n; p++) {
      var root = this.merge.find(p);
      groupSizes[root] = (groupSizes[root] || 0) + 1;
    }

    var dstSet = {};
    var touchedCount = {};
    for (var i = 0; i < dstCells.length; i++) {
      var dPos = dstCells[i];
      dstSet[dPos] = true;
      var targetRoot = this.merge.find(dPos);
      if (targetRoot === srcRoot) continue;
      touchedCount[targetRoot] = (touchedCount[targetRoot] || 0) + 1;
    }

    for (var gid in touchedCount) {
      if (!touchedCount.hasOwnProperty(gid)) continue;
      if (touchedCount[gid] < (groupSizes[gid] || 0)) {
        return { ok: false, reason: 'cannot_split_merged_group' };
      }
    }

    var onlySrcSet = {};
    for (var s = 0; s < srcCells.length; s++) {
      var sPos = srcCells[s];
      if (!dstSet[sPos]) onlySrcSet[sPos] = true;
    }

    for (var j = 0; j < dstCells.length; j++) {
      var dp = dstCells[j];
      if (srcSet[dp]) continue;
      var tRoot = this.merge.find(dp);
      if ((groupSizes[tRoot] || 1) > 1) {
        var backR = Math.floor(dp / this.cols) - dr;
        var backC = (dp % this.cols) - dc;
        if (backR < 0 || backR >= this.rows || backC < 0 || backC >= this.cols) {
          return { ok: false, reason: 'overlap_shape_conflict' };
        }
        var backPos = backR * this.cols + backC;
        if (!onlySrcSet[backPos]) {
          return { ok: false, reason: 'overlap_shape_conflict' };
        }
      }
    }

    return { ok: true };
  };

  GameBoard.prototype.handlePointerUp = function (px, py) {
    if (!this.pointerDown) return false;
    this.curX = px;
    this.curY = py;

    var wasDragging = this.dragging;
    var groupCells = this.dragGroupCells;
    var groupSet = this.dragGroupSet;
    var dx = this.curX - this.downX;
    var dy = this.curY - this.downY;
    var target = null;

    try {
      target = wasDragging ? this._computeDropTarget() : null;
    } finally {
      this.pointerDown = false;
      this.dragging = false;
      this.dragGroupCells = [];
      this.dragGroupSet = {};
    }

    if (!wasDragging) {
      // 小于阈值视为点击，不触发交换（误触保护）
      return true;
    }

    if (!target || !target.valid || (target.dr === 0 && target.dc === 0)) {
      // 弹回原位动画（不扣步数）
      this._startBounceBack(groupCells, dx, dy);
      if (this.audio) this.audio.playBounce();
      if (target && target.reason && target.reason !== 'out_of_bounds' && typeof this.onSwapRejected === 'function') {
        this.onSwapRejected(target.reason);
      }
      return true;
    }

    this._commitGroupSwap(groupCells, groupSet, target.dstCells, dx, dy);
    if (this.levelId === 1 && this.moves === 1 && this.phase === 'playing') {
      this.triggerHint({ silent: true, duration: 14 });
    }
    return true;
  };

  GameBoard.prototype.cancelDrag = function () {
    if (!this.pointerDown) return;
    if (this.dragging) {
      this._startBounceBack(this.dragGroupCells, this.curX - this.downX, this.curY - this.downY);
    }
    this.pointerDown = false;
    this.dragging = false;
    this.dragGroupCells = [];
    this.dragGroupSet = {};
  };

  GameBoard.prototype._getDraggedTileVisualPos = function (pos, dx, dy, scale) {
    var rect = this._cellRect(pos);
    var cx = rect.x + this.tileW * 0.5;
    var cy = rect.y + this.tileH * 0.5;
    var scaledCx = this.dragCentroidX + (cx - this.dragCentroidX) * scale + dx;
    var scaledCy = this.dragCentroidY + (cy - this.dragCentroidY) * scale + dy;
    return {
      x: scaledCx - (this.tileW * scale) * 0.5,
      y: scaledCy - (this.tileH * scale) * 0.5
    };
  };

  GameBoard.prototype._startBounceBack = function (groupCells, dx, dy) {
    this.tweens = {};
    for (var i = 0; i < groupCells.length; i++) {
      var pos = groupCells[i];
      var rect = this._cellRect(pos);
      var from = this._getDraggedTileVisualPos(pos, dx, dy, 1.05);
      this.tweens[pos] = {
        tile: this.board[pos],
        fromX: from.x,
        fromY: from.y,
        toX: rect.x,
        toY: rect.y,
        fromScale: 1.05,
        elapsed: 0,
        duration: BOUNCE_DURATION,
        onTop: true
      };
    }
    this.hasActiveTweens = true;
  };

  GameBoard.prototype._commitGroupSwap = function (srcCells, srcSet, dstCells, dx, dy) {
    var dstSet = {};
    for (var i = 0; i < dstCells.length; i++) {
      dstSet[dstCells[i]] = true;
    }

    // 计算腾出格（vacated）与被挤出格（displaced），数学上两者数量严格相等
    var vacated = [];
    for (var j = 0; j < srcCells.length; j++) {
      if (!dstSet[srcCells[j]]) vacated.push(srcCells[j]);
    }
    var displaced = [];
    for (var k = 0; k < dstCells.length; k++) {
      if (!srcSet[dstCells[k]]) displaced.push(dstCells[k]);
    }

    // 贪心最近距离配对：让被挤出的碎片沿最短自然路径滑入腾出空位
    var remainingVacated = vacated.slice();
    var displacedMapping = []; // { fromPos, toPos, tile }
    for (var d = 0; d < displaced.length; d++) {
      var fromPos = displaced[d];
      var fr = Math.floor(fromPos / this.cols);
      var fc = fromPos % this.cols;
      var bestIdx = 0;
      var bestDist = 1e9;
      for (var v = 0; v < remainingVacated.length; v++) {
        var vp = remainingVacated[v];
        var vr = Math.floor(vp / this.cols);
        var vc = vp % this.cols;
        var dist = Math.abs(vr - fr) + Math.abs(vc - fc);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = v;
        }
      }
      var toPos = remainingVacated.splice(bestIdx, 1)[0];
      displacedMapping.push({ fromPos: fromPos, toPos: toPos, tile: this.board[fromPos] });
    }

    // 构造新棋盘并生成平滑交换补间
    var nextBoard = this.board.slice();
    var nextTweens = {};

    for (var m = 0; m < srcCells.length; m++) {
      var sPos = srcCells[m];
      var dPos = dstCells[m];
      var tileVal = this.board[sPos];
      nextBoard[dPos] = tileVal;
      var fromVis = this._getDraggedTileVisualPos(sPos, dx, dy, 1.05);
      var toRect = this._cellRect(dPos);
      nextTweens[dPos] = {
        tile: tileVal,
        fromX: fromVis.x,
        fromY: fromVis.y,
        toX: toRect.x,
        toY: toRect.y,
        fromScale: 1.05,
        elapsed: 0,
        duration: SWAP_DURATION,
        onTop: true
      };
    }

    for (var u = 0; u < displacedMapping.length; u++) {
      var item = displacedMapping[u];
      nextBoard[item.toPos] = item.tile;
      var fRect = this._cellRect(item.fromPos);
      var tRect = this._cellRect(item.toPos);
      nextTweens[item.toPos] = {
        tile: item.tile,
        fromX: fRect.x,
        fromY: fRect.y,
        toX: tRect.x,
        toY: tRect.y,
        fromScale: 1.0,
        elapsed: 0,
        duration: SWAP_DURATION,
        onTop: false
      };
    }

    this.board = nextBoard;
    this.tweens = nextTweens;
    this.hasActiveTweens = true;
    this.moves++;

    // 重算并查集与合并判定
    var mergeInfo = this.merge.recompute(this.board, false);

    if (mergeInfo.newMergeCount > 0) {
      this._triggerMergeFeedback(mergeInfo);
    } else {
      this.mergeCombo = 0;
      if (this.audio) this.audio.playSwap();
    }

    if (typeof this.onSwapCommitted === 'function') {
      this.onSwapCommitted(this.board, this.moves, mergeInfo);
    }

    if (mergeInfo.isWin) {
      this.interactive = false;
      this.phase = 'won_celebrate';
      this.celebrateTimer = 0;
      this.activeHint = null;
      if (this.audio) this.audio.playWin();
      wxAdapter.vibrateShort('medium');
      if (typeof this.onWin === 'function') {
        this.onWin();
      }
    }
  };

  /**
   * FR-202 道具 1：智能提示（优先寻找“一拖即合并”的真实有效交换，附小手滑动示范）
   */
  GameBoard.prototype.triggerHint = function (forcedFromPos, forcedToPos) {
    if (this.phase !== 'playing') return false;
    var opts = (forcedFromPos && typeof forcedFromPos === 'object') ? forcedFromPos : null;
    var n = this.board.length;
    var chosenFrom = -1;
    var chosenTo = -1;

    if (!opts && typeof forcedFromPos === 'number' && typeof forcedToPos === 'number' &&
        forcedFromPos >= 0 && forcedFromPos < n && forcedToPos >= 0 && forcedToPos < n &&
        forcedFromPos !== forcedToPos) {
      chosenFrom = forcedFromPos;
      chosenTo = forcedToPos;
    } else {
      // 1. 优先搜索“把某单块碎片拖到正确邻居身旁 → 松手立刻触发真实合并”的最优步
      var posOfTile = new Int32Array(n);
      for (var p = 0; p < n; p++) {
        posOfTile[this.board[p]] = p;
      }

      var bestScore = -1e9;
      var dirs = [
        { dr: 0, dc: 1 },
        { dr: 0, dc: -1 },
        { dr: 1, dc: 0 },
        { dr: -1, dc: 0 }
      ];

      for (var posA = 0; posA < n; posA++) {
        var tileA = this.board[posA];
        var ar = Math.floor(posA / this.cols);
        var ac = posA % this.cols;
        var trA = Math.floor(tileA / this.cols);
        var tcA = tileA % this.cols;
        var groupSizeA = this.merge.getGroupSize(posA);

        for (var d = 0; d < dirs.length; d++) {
          var dr = dirs[d].dr;
          var dc = dirs[d].dc;
          // 目标在棋盘上是否越界
          var targetR = ar + dr;
          var targetC = ac + dc;
          if (targetR < 0 || targetR >= this.rows || targetC < 0 || targetC >= this.cols) continue;
          // 对应原图中的邻居块是否越界
          var nbTr = trA + dr;
          var nbTc = tcA + dc;
          if (nbTr < 0 || nbTr >= this.rows || nbTc < 0 || nbTc >= this.cols) continue;

          var targetPos = targetR * this.cols + targetC;
          var tileB = nbTr * this.cols + nbTc;
          if (this.board[targetPos] === tileB) continue; // 已经紧邻合并了

          var fromPos = posOfTile[tileB];
          if (fromPos === targetPos) continue;
          // 优先拖动单块碎片（避免拖动大组时引发意外顶出）
          if (this.merge.getGroupSize(fromPos) !== 1) continue;

          var targetGroupSize = this.merge.getGroupSize(targetPos);
          if (targetGroupSize !== 1) continue; // 严格防拆块：不引导单块去压已合并整块
          var fr = Math.floor(fromPos / this.cols);
          var fc = fromPos % this.cols;
          var dist = Math.abs(fr - targetR) + Math.abs(fc - targetC);

          var score = 0;
          if (groupSizeA >= 2) score += 24;          // 优先往已合并大块上继续拼接
          if (targetGroupSize === 1) score += 16;    // 不拆散其他已合并组
          else score -= 18;
          if (targetPos === tileB) score += 6;       // 顺便落到绝对正确原位加分
          score -= dist * 1.5;                       // 拖动路径越短越直观

          if (score > bestScore) {
            bestScore = score;
            chosenFrom = fromPos;
            chosenTo = targetPos;
          }
        }
      }

      // 2. 兜底：若场上仅剩大块需要整体归位，则提示未归位块移往正确位置
      if (chosenFrom < 0) {
        for (var pos = 0; pos < n; pos++) {
          if (this.board[pos] !== pos) {
            chosenFrom = pos;
            chosenTo = this.board[pos];
            if (this.merge.getGroupSize(pos) === 1) break;
          }
        }
      }
    }

    if (chosenFrom < 0 || chosenTo < 0) return false;

    this.activeHint = {
      fromPos: chosenFrom,
      toPos: chosenTo,
      elapsed: 0,
      duration: (opts && opts.duration) ? opts.duration : 3.8
    };
    if (!opts || !opts.silent) {
      if (this.audio && this.audio.playHint) this.audio.playHint();
      wxAdapter.vibrateShort('light');
    }
    return true;
  };

  /**
   * FR-202 道具 3：磁铁（自动将一块未归位碎片归位到正确位置并触发合并检查）
   */
  GameBoard.prototype.triggerMagnet = function () {
    if (this.phase !== 'playing') return false;
    if (this.hasActiveTweens) {
      this._snapFinishTweens();
    }
    this.cancelDrag();
    this.activeHint = null;

    // 挑选一块未归位碎片：优先选归位后能与周围已归位邻居立即触发合并的碎片
    var chosenTile = -1;
    var bestScore = -1;
    var n = this.board.length;
    var posOfTile = new Int32Array(n);
    for (var p = 0; p < n; p++) {
      posOfTile[this.board[p]] = p;
    }

    for (var tile = 0; tile < n; tile++) {
      var curPos = posOfTile[tile];
      if (curPos === tile) continue; // 已在正确位置
      var r = Math.floor(tile / this.cols);
      var c = tile % this.cols;
      var score = 0;
      if (this.merge.getGroupSize(curPos) === 1) score += 2;
      var neighbors = [];
      if (r > 0) neighbors.push(tile - this.cols);
      if (r + 1 < this.rows) neighbors.push(tile + this.cols);
      if (c > 0) neighbors.push(tile - 1);
      if (c + 1 < this.cols) neighbors.push(tile + 1);
      for (var ni = 0; ni < neighbors.length; ni++) {
        var nb = neighbors[ni];
        if (this.board[nb] === nb) score += 5;
      }
      if (score > bestScore) {
        bestScore = score;
        chosenTile = tile;
      }
    }

    if (chosenTile < 0) return false;

    var fromPos = posOfTile[chosenTile];
    var toPos = chosenTile;
    var otherTile = this.board[toPos];

    var fromRect = this._cellRect(fromPos);
    var toRect = this._cellRect(toPos);

    this.board[toPos] = chosenTile;
    this.board[fromPos] = otherTile;

    this.tweens = {};
    this.tweens[toPos] = {
      tile: chosenTile,
      fromX: fromRect.x,
      fromY: fromRect.y,
      toX: toRect.x,
      toY: toRect.y,
      fromScale: 1.12,
      elapsed: 0,
      duration: 0.24,
      onTop: true
    };
    this.tweens[fromPos] = {
      tile: otherTile,
      fromX: toRect.x,
      fromY: toRect.y,
      toX: fromRect.x,
      toY: fromRect.y,
      fromScale: 1.0,
      elapsed: 0,
      duration: 0.24,
      onTop: false
    };
    this.hasActiveTweens = true;
    this.moves++;

    if (this.audio && this.audio.playMagnet) this.audio.playMagnet();
    var mergeInfo = this.merge.recompute(this.board, false);
    if (mergeInfo.newMergeCount > 0) {
      this._triggerMergeFeedback(mergeInfo);
    } else {
      this._spawnMergeFlash([toPos]);
      wxAdapter.vibrateShort('medium');
    }

    if (typeof this.onSwapCommitted === 'function') {
      this.onSwapCommitted(this.board, this.moves, mergeInfo);
    }

    if (mergeInfo.isWin) {
      this.interactive = false;
      this.phase = 'won_celebrate';
      this.celebrateTimer = 0;
      if (this.audio) this.audio.playWin();
      if (typeof this.onWin === 'function') {
        this.onWin();
      }
    }
    return true;
  };

  GameBoard.prototype.update = function (dt, screenH) {
    if (this.phase === 'intro_preview') {
      // 开局原图不再强制 2 秒倒计时关闭，由玩家看清原图后手动点击「我记住了，开始拼图 ›」
      this.introElapsed = (this.introElapsed || 0) + dt;
    } else if (this.phase === 'shuffling') {
      this.shuffleTimer += dt;
      if (this.shuffleTimer >= SHUFFLE_DURATION) {
        this._snapFinishTweens();
        this.phase = 'playing';
        this.interactive = true;
        if (typeof this.onIntroEnded === 'function') {
          this.onIntroEnded();
        }
      }
    } else if (this.phase === 'won_celebrate') {
      this.celebrateTimer += dt;
    }

    // 更新补间动画
    if (this.hasActiveTweens) {
      var stillActive = false;
      for (var k in this.tweens) {
        if (!this.tweens.hasOwnProperty(k)) continue;
        var tw = this.tweens[k];
        tw.elapsed += dt;
        if (tw.elapsed >= tw.duration) {
          delete this.tweens[k];
        } else {
          stillActive = true;
        }
      }
      this.hasActiveTweens = stillActive;
    }

    // 更新提示道具高亮计时
    if (this.activeHint) {
      this.activeHint.elapsed += dt;
      if (this.activeHint.elapsed >= this.activeHint.duration) {
        this.activeHint = null;
      }
    }

    // 更新合并果冻缩放动画（Pop）
    if (this.popAnim) {
      this.popAnim.elapsed += dt;
      if (this.popAnim.elapsed >= this.popAnim.duration) {
        this.popAnim = null;
      }
    }

    // 更新飘起连击浮字对象池
    for (var fti = 0; fti < this.floatTextPool.length; fti++) {
      var ft = this.floatTextPool[fti];
      if (!ft.active) continue;
      ft.elapsed += dt;
      if (ft.elapsed >= ft.duration) {
        ft.active = false;
      }
    }

    // 更新合并闪光池
    for (var i = 0; i < this.flashPool.length; i++) {
      var f = this.flashPool[i];
      if (!f.active) continue;
      f.elapsed += dt;
      if (f.elapsed >= f.duration) {
        f.active = false;
      }
    }

    // 更新时光显影暖金水彩光波池
    if (this.colorWavePool) {
      for (var wi = 0; wi < this.colorWavePool.length; wi++) {
        var wv = this.colorWavePool[wi];
        if (!wv.active) continue;
        wv.elapsed += dt;
        if (wv.elapsed >= wv.duration) {
          wv.active = false;
        }
      }
    }

    // 更新星芒粒子池
    if (this.sparkPool) {
      for (var spi = 0; spi < this.sparkPool.length; spi++) {
        var sp = this.sparkPool[spi];
        if (!sp.active) continue;
        sp.elapsed += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 260 * dt;
        if (sp.elapsed >= sp.duration) {
          sp.active = false;
        }
      }
    }

    // 更新顶部夸夸大勋章横幅
    if (this.praiseBanner) {
      this.praiseBanner.elapsed += dt;
      if (this.praiseBanner.elapsed >= this.praiseBanner.duration) {
        this.praiseBanner = null;
      }
    }

    // 更新通关拍立得白光闪光灯
    if (this.shutterFlash > 0) {
      this.shutterFlash = Math.max(0, this.shutterFlash - dt * 3.4);
    }

    // 更新金币雨池
    var maxH = screenH || 900;
    for (var j = 0; j < this.coinPool.length; j++) {
      var c = this.coinPool[j];
      if (!c.active) continue;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 420 * dt;
      c.rot += c.vrot * dt;
      if (c.y > maxH + 40) {
        c.active = false;
      }
    }
  };

  function customRoundedRectPath(ctx, x, y, w, h, tl, tr, br, bl) {
    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    if (tr > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br);
    if (br > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h);
    if (bl > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl);
    if (tl > 0) ctx.quadraticCurveTo(x, y, x + tl, y);
    ctx.closePath();
  }

  GameBoard.prototype._drawSingleTile = function (ctx, tileIdx, dx, dy, dw, dh, posForEdges, ignoreEdges) {
    if (!this.img) return;
    var imgTileW = this.img.width / this.cols;
    var imgTileH = this.img.height / this.rows;
    var hr = Math.floor(tileIdx / this.cols);
    var hc = tileIdx % this.cols;

    if (ignoreEdges) {
      ctx.drawImage(
        this.img,
        hc * imgTileW,
        hr * imgTileH,
        imgTileW,
        imgTileH,
        dx,
        dy,
        dw + 0.5,
        dh + 0.5
      );
      return;
    }

    var topMerged = posForEdges >= 0 ? this.merge.isEdgeMerged(posForEdges, 0) : false;
    var rightMerged = posForEdges >= 0 ? this.merge.isEdgeMerged(posForEdges, 1) : false;
    var bottomMerged = posForEdges >= 0 ? this.merge.isEdgeMerged(posForEdges, 2) : false;
    var leftMerged = posForEdges >= 0 ? this.merge.isEdgeMerged(posForEdges, 3) : false;
    var isGrouped = posForEdges >= 0 ? (this.merge.getGroupSize(posForEdges) > 1) : false;

    // 实体圆角画片感：常规未合并边内缩 1.6px；8列/9列高难度大盘收紧至 0.95px 保证 81 块依然清晰不局促
    var isDenseGrid = (this.cols >= 8 || this.rows >= 8);
    var gap = isDenseGrid ? 0.95 : 1.6;
    var inT = topMerged ? 0 : gap;
    var inR = rightMerged ? 0 : gap;
    var inB = bottomMerged ? 0 : gap;
    var inL = leftMerged ? 0 : gap;

    var rx = dx + inL;
    var ry = dy + inT;
    var rw = Math.max(2, dw - inL - inR) + (rightMerged ? 0.5 : 0);
    var rh = Math.max(2, dh - inT - inB) + (bottomMerged ? 0.5 : 0);

    var rCorner = Math.min(isDenseGrid ? 2.4 : 4.5, dw * 0.08, dh * 0.08);
    var tl = (!topMerged && !leftMerged) ? rCorner : 0;
    var tr = (!topMerged && !rightMerged) ? rCorner : 0;
    var br = (!bottomMerged && !rightMerged) ? rCorner : 0;
    var bl = (!bottomMerged && !leftMerged) ? rCorner : 0;

    // 1. 轻微卡片底影（仅未合并底部/右侧显露立体感）
    if (!bottomMerged || !rightMerged) {
      ctx.save();
      ctx.fillStyle = 'rgba(54, 34, 16, 0.22)';
      customRoundedRectPath(ctx, rx + 0.8, ry + 1.4, rw, rh, tl, tr, br, bl);
      ctx.fill();
      ctx.restore();
    }

    // 2. 圆角裁切绘制画片纹理（时光显影 / 钢笔线稿 / 夜幕掌灯：未合并单块呈变体态，合并组即刻绽放完整水彩原色）
    var useAlt = !!this.specialMode && !isGrouped;
    var srcImg = (useAlt && this.altCanvas) ? this.altCanvas : this.img;
    var srcTileW = srcImg.width / this.cols;
    var srcTileH = srcImg.height / this.rows;

    ctx.save();
    customRoundedRectPath(ctx, rx, ry, rw, rh, tl, tr, br, bl);
    ctx.clip();
    ctx.drawImage(
      srcImg,
      hc * srcTileW,
      hr * srcTileH,
      srcTileW,
      srcTileH,
      dx,
      dy,
      dw + 0.5,
      dh + 0.5
    );
    if (useAlt && !this.altCanvas) {
      ctx.fillStyle = this.specialMode === 'lantern'
        ? 'rgba(20, 38, 86, 0.48)'
        : (this.specialMode === 'sketch' ? 'rgba(246, 237, 217, 0.52)' : 'rgba(116, 86, 48, 0.44)');
      ctx.fillRect(rx, ry, rw, rh);
    }

    // 创意 3：碎片右上角「80/90 童年小红花奖章」彩蛋（五瓣暖红小花+金黄花蕊+柔和脉冲光环，拼合即赚 +15 金币）
    if (!isGrouped && this.stampTileSet && this.stampTileSet[tileIdx]) {
      var flR = Math.max(7.5, Math.min(10.5, Math.min(rw, rh) * 0.16));
      var fcx = rx + rw - flR - 4;
      var fcy = ry + flR + 4;
      var pulse = 1 + 0.08 * Math.sin(Date.now() * 0.007 + tileIdx);
      ctx.save();
      ctx.translate(fcx, fcy);
      ctx.scale(pulse, pulse);
      // 暖白底光圈（保证在任何底色画作上都清晰可辨）
      ctx.beginPath();
      ctx.arc(0, 0, flR * 1.15, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 248, 224, 0.85)';
      ctx.fill();
      ctx.strokeStyle = '#D9822B';
      ctx.lineWidth = 1;
      ctx.stroke();
      // 五瓣童年小红花（经典奖状小红花）
      ctx.fillStyle = '#E04338';
      for (var pet = 0; pet < 5; pet++) {
        var pa = (pet * Math.PI * 2) / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(pa) * flR * 0.44, Math.sin(pa) * flR * 0.44, flR * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      // 闪亮金黄花蕊
      ctx.beginPath();
      ctx.arc(0, 0, flR * 0.30, 0, Math.PI * 2);
      ctx.fillStyle = '#FFD54F';
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 3. 外轮廓描边：已合并大块用精致暖白卡边突出整体感，单块用明暗边增强立体感
    ctx.save();
    ctx.lineWidth = isGrouped ? 1.5 : 1.1;
    ctx.strokeStyle = isGrouped ? 'rgba(255, 250, 232, 0.90)' : 'rgba(255, 252, 244, 0.78)';
    ctx.beginPath();
    if (!topMerged) {
      ctx.moveTo(rx + tl, ry + 0.5);
      ctx.lineTo(rx + rw - tr, ry + 0.5);
    }
    if (!leftMerged) {
      ctx.moveTo(rx + 0.5, ry + tl);
      ctx.lineTo(rx + 0.5, ry + rh - bl);
    }
    ctx.stroke();

    ctx.strokeStyle = isGrouped ? 'rgba(68, 42, 20, 0.65)' : 'rgba(58, 36, 18, 0.55)';
    ctx.beginPath();
    if (!bottomMerged) {
      ctx.moveTo(rx + bl, ry + rh - 0.5);
      ctx.lineTo(rx + rw - br, ry + rh - 0.5);
    }
    if (!rightMerged) {
      ctx.moveTo(rx + rw - 0.5, ry + tr);
      ctx.lineTo(rx + rw - 0.5, ry + rh - br);
    }
    ctx.stroke();
    ctx.restore();
  };

  GameBoard.prototype.render = function (ctx) {
    if (!this.img) return;

    // 1. 怀旧木纹/米白相框底托
    var pad = 8;
    ctx.save();
    ctx.fillStyle = '#E8D8BE';
    ctx.shadowColor = 'rgba(74, 52, 35, 0.18)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    roundRectPath(ctx, this.x - pad, this.y - pad, this.w + pad * 2, this.h + pad * 2, 14);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = '#C9B18D';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, this.x - pad, this.y - pad, this.w + pad * 2, this.h + pad * 2, 14);
    ctx.stroke();
    ctx.restore();

    // 棋盘槽位底色
    ctx.fillStyle = '#D8C5A7';
    ctx.fillRect(this.x, this.y, this.w, this.h);

    // 2. 开局完整原图无压力记忆阶段（不设倒计时，玩家看清后手动点击「我记住了，开始拼图 ›」）
    if (this.phase === 'intro_preview') {
      ctx.drawImage(this.img, this.x, this.y, this.w, this.h);

      // 顶部柔和提示条（说明本阶段不扣时间 + 特殊模式玩法说明）
      var topTipW = Math.min(this.w - 16, 268);
      var topTipH = 30;
      var topTipX = this.x + (this.w - topTipW) / 2;
      var topTipY = this.y + 10;
      ctx.save();
      ctx.fillStyle = 'rgba(46, 30, 16, 0.78)';
      roundRectPath(ctx, topTipX, topTipY, topTipW, topTipH, 15);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 232, 185, 0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#FFF9EE';
      ctx.font = '700 13px ' + BOARD_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var modeTip = '请仔细观察原图（计时未开始）';
      if (this.specialMode === 'sepia') modeTip = '时光显影关 · 拼对即点亮水彩原色';
      else if (this.specialMode === 'lantern') modeTip = '夜幕掌灯关 · 拼对即点亮温暖灯火';
      ctx.fillText(modeTip, topTipX + topTipW / 2, topTipY + topTipH / 2 + 0.5);
      ctx.restore();

      // 底部醒目立体手账按钮：「我记住了，开始拼图 ›」（带轻柔呼吸动效）
      var btnW = Math.min(this.w - 28, 226);
      var btnH = 46;
      var btnX = this.x + (this.w - btnW) / 2;
      var btnY = this.y + this.h - btnH - 14;
      var pulse = 1 + 0.028 * Math.sin((this.introElapsed || 0) * 5.2);

      ctx.save();
      ctx.translate(btnX + btnW / 2, btnY + btnH / 2);
      ctx.scale(pulse, pulse);
      ctx.shadowColor = 'rgba(38, 18, 6, 0.45)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
      // 3px 立体底沿
      ctx.fillStyle = '#8F430A';
      roundRectPath(ctx, -btnW / 2, -btnH / 2 + 3, btnW, btnH, 23);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      var bGrad = ctx.createLinearGradient(0, -btnH / 2, 0, btnH / 2);
      bGrad.addColorStop(0, '#F6B14E');
      bGrad.addColorStop(1, '#D67116');
      ctx.fillStyle = bGrad;
      roundRectPath(ctx, -btnW / 2, -btnH / 2, btnW, btnH, 23);
      ctx.fill();
      ctx.strokeStyle = '#FFF3D1';
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, -btnW / 2 + 1, -btnH / 2 + 1, btnW - 2, btnH - 2, 22);
      ctx.stroke();

      ctx.fillStyle = '#FFFDF8';
      ctx.font = '800 16px ' + BOARD_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('我记住了，开始拼图 ›', 0, 0.5);
      ctx.restore();
      return;
    }

    var n = this.rows * this.cols;
    var bottomTweens = [];
    var topTweens = [];

    // 3. 绘制静止碎片（排除正在拖动和正在动画的碎片；对新合并组叠加果冻呼吸缩放）
    var popScale = 1.0;
    if (this.popAnim) {
      var popT = Math.min(1, this.popAnim.elapsed / this.popAnim.duration);
      var amp = this.popAnim.amp || 0.06;
      popScale = 1 + amp * Math.sin(popT * Math.PI);
    }
    var poppedPositions = [];
    for (var pos = 0; pos < n; pos++) {
      if (this.dragging && this.dragGroupSet[pos]) continue;
      if (this.tweens[pos]) {
        if (this.tweens[pos].onTop) topTweens.push(pos);
        else bottomTweens.push(pos);
        continue;
      }
      if (this.popAnim && this.popAnim.cellSet[pos]) {
        poppedPositions.push(pos);
        continue;
      }
      var rect = this._cellRect(pos);
      this._drawSingleTile(ctx, this.board[pos], rect.x, rect.y, this.tileW, this.tileH, pos, this.phase === 'won_celebrate');
    }
    if (poppedPositions.length > 0 && this.popAnim) {
      ctx.save();
      ctx.translate(this.popAnim.cx, this.popAnim.cy);
      ctx.scale(popScale, popScale);
      ctx.translate(-this.popAnim.cx, -this.popAnim.cy);
      for (var pi = 0; pi < poppedPositions.length; pi++) {
        var ppos = poppedPositions[pi];
        var prect = this._cellRect(ppos);
        this._drawSingleTile(ctx, this.board[ppos], prect.x, prect.y, this.tileW, this.tileH, ppos, this.phase === 'won_celebrate');
      }
      ctx.restore();
    }

    // 4. 绘制正在拖动时的「原位半透明占位」与「目标落点高亮」
    if (this.dragging && this.dragGroupCells.length > 0) {
      // 原位半透明凹槽占位
      for (var s = 0; s < this.dragGroupCells.length; s++) {
        var sp = this.dragGroupCells[s];
        var sr = this._cellRect(sp);
        ctx.save();
        ctx.globalAlpha = 0.25;
        this._drawSingleTile(ctx, this.board[sp], sr.x, sr.y, this.tileW, this.tileH, sp, true);
        ctx.restore();
        ctx.fillStyle = 'rgba(120, 88, 52, 0.22)';
        ctx.fillRect(sr.x, sr.y, this.tileW, this.tileH);
        ctx.strokeStyle = 'rgba(130, 92, 50, 0.55)';
        ctx.lineWidth = 1.5;
        if (ctx.setLineDash) ctx.setLineDash([4, 3]);
        ctx.strokeRect(sr.x + 1, sr.y + 1, this.tileW - 2, this.tileH - 2);
        if (ctx.setLineDash) ctx.setLineDash([]);
      }

      // 目标落点高亮
      var target = this._computeDropTarget();
      if (target.valid && (target.dr !== 0 || target.dc !== 0)) {
        for (var t = 0; t < target.dstCells.length; t++) {
          var tr = this._cellRect(target.dstCells[t]);
          ctx.fillStyle = 'rgba(255, 212, 92, 0.36)';
          ctx.fillRect(tr.x, tr.y, this.tileW, this.tileH);
          ctx.strokeStyle = 'rgba(235, 160, 35, 0.92)';
          ctx.lineWidth = 2;
          ctx.strokeRect(tr.x + 1, tr.y + 1, this.tileW - 2, this.tileH - 2);
        }
      }
    }

    // 5. 绘制底层补间动画碎片（被挤出的碎片）
    this._renderTweenList(ctx, bottomTweens);

    // 6. 绘制顶层补间动画碎片（刚松手落位的拖动组）
    this._renderTweenList(ctx, topTweens);

    // 7. 绘制合并瞬间描边闪光（克制、清脆、不打断）
    for (var fi = 0; fi < this.flashPool.length; fi++) {
      var fl = this.flashPool[fi];
      if (!fl.active) continue;
      var prog = fl.elapsed / fl.duration;
      var alpha = Math.sin(prog * Math.PI);
      ctx.save();
      ctx.fillStyle = 'rgba(255, 244, 196, ' + (alpha * 0.34).toFixed(3) + ')';
      ctx.strokeStyle = 'rgba(255, 216, 102, ' + (alpha * 0.95).toFixed(3) + ')';
      ctx.lineWidth = 3;
      for (var ci = 0; ci < fl.cells.length; ci++) {
        var cp = fl.cells[ci];
        var cr = this._cellRect(cp);
        ctx.fillRect(cr.x, cr.y, this.tileW, this.tileH);
        // 只在整组外边界描金光
        ctx.beginPath();
        if (!this.merge.isEdgeMerged(cp, 0)) { ctx.moveTo(cr.x, cr.y); ctx.lineTo(cr.x + this.tileW, cr.y); }
        if (!this.merge.isEdgeMerged(cp, 1)) { ctx.moveTo(cr.x + this.tileW, cr.y); ctx.lineTo(cr.x + this.tileW, cr.y + this.tileH); }
        if (!this.merge.isEdgeMerged(cp, 2)) { ctx.moveTo(cr.x, cr.y + this.tileH); ctx.lineTo(cr.x + this.tileW, cr.y + this.tileH); }
        if (!this.merge.isEdgeMerged(cp, 3)) { ctx.moveTo(cr.x, cr.y); ctx.lineTo(cr.x, cr.y + this.tileH); }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 7.2 绘制时光显影 / 岁月修复光波（gold / water / ink）
    if (this.colorWavePool) {
      for (var cwi = 0; cwi < this.colorWavePool.length; cwi++) {
        var cwv = this.colorWavePool[cwi];
        if (!cwv.active) continue;
        var wt = cwv.elapsed / cwv.duration;
        var rad = 14 + (cwv.maxR - 14) * easeOutCubic(wt);
        var wAlpha = (1 - wt) * 0.72;
        var strokeRgb = '246, 178, 62';
        var fillRgb = '255, 224, 130';
        if (cwv.style === 'lantern') {
          strokeRgb = '255, 168, 52';
          fillRgb = '255, 214, 118';
        } else if (cwv.style === 'sketch') {
          strokeRgb = '114, 178, 128';
          fillRgb = '192, 232, 198';
        }
        ctx.save();
        ctx.beginPath();
        ctx.rect(this.x, this.y, this.w, this.h);
        ctx.clip();
        ctx.beginPath();
        ctx.arc(cwv.x, cwv.y, rad, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(' + strokeRgb + ', ' + wAlpha.toFixed(3) + ')';
        ctx.lineWidth = Math.max(1.5, 6 * (1 - wt));
        ctx.stroke();
        ctx.fillStyle = 'rgba(' + fillRgb + ', ' + (wAlpha * 0.22).toFixed(3) + ')';
        ctx.fill();
        ctx.restore();
      }
    }

    // 7.5 绘制「提示道具」高亮框与引导虚线箭头（FR-202）
    if (this.activeHint && !this.dragging) {
      var hFrom = this._cellRect(this.activeHint.fromPos);
      var hTo = this._cellRect(this.activeHint.toPos);
      var pulse = 0.65 + 0.35 * Math.sin(this.activeHint.elapsed * 10);

      ctx.save();
      // 起点格高亮（当前未归位碎片）
      ctx.fillStyle = 'rgba(255, 200, 55, ' + (0.28 * pulse).toFixed(3) + ')';
      ctx.fillRect(hFrom.x, hFrom.y, this.tileW, this.tileH);
      ctx.strokeStyle = '#FF9800';
      ctx.lineWidth = 3;
      ctx.strokeRect(hFrom.x + 1.5, hFrom.y + 1.5, this.tileW - 3, this.tileH - 3);

      // 目标格高亮（正确归位位置）
      ctx.fillStyle = 'rgba(85, 185, 95, ' + (0.28 * pulse).toFixed(3) + ')';
      ctx.fillRect(hTo.x, hTo.y, this.tileW, this.tileH);
      ctx.strokeStyle = '#389E48';
      ctx.lineWidth = 3;
      ctx.strokeRect(hTo.x + 1.5, hTo.y + 1.5, this.tileW - 3, this.tileH - 3);

      // 连接起点中心到目标格中心的引导箭头
      var sx = hFrom.x + this.tileW * 0.5;
      var sy = hFrom.y + this.tileH * 0.5;
      var ex = hTo.x + this.tileW * 0.5;
      var ey = hTo.y + this.tileH * 0.5;
      var ang = Math.atan2(ey - sy, ex - sx);

      ctx.strokeStyle = 'rgba(255, 248, 220, 0.95)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = '#E65100';
      ctx.lineWidth = 2.2;
      if (ctx.setLineDash) ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      if (ctx.setLineDash) ctx.setLineDash([]);

      // 箭头头部
      var headLen = 11;
      ctx.fillStyle = '#E65100';
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - headLen * Math.cos(ang - 0.45), ey - headLen * Math.sin(ang - 0.45));
      ctx.lineTo(ex - headLen * Math.cos(ang + 0.45), ey - headLen * Math.sin(ang + 0.45));
      ctx.closePath();
      ctx.fill();

      // 方向2：引导小手往返滑动示范动画（1.2秒一周期，直观易懂）
      var cycle = (this.activeHint.elapsed % 1.2) / 1.2;
      var moveT = cycle < 0.72 ? easeInOutQuad(cycle / 0.72) : 1;
      var handAlpha = cycle > 0.85 ? Math.max(0, (1 - cycle) / 0.15) : Math.min(1, cycle / 0.12);
      var hx = sx + (ex - sx) * moveT;
      var hy = sy + (ey - sy) * moveT;

      ctx.globalAlpha = handAlpha * 0.96;
      // 落点波纹圆圈
      if (cycle >= 0.65) {
        var rip = (cycle - 0.65) / 0.35;
        ctx.beginPath();
        ctx.arc(ex, ey, 8 + rip * 18, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 214, 70, ' + (1 - rip).toFixed(2) + ')';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      // 矢量小手图标（白底深褐描边，清晰可爱）
      ctx.save();
      ctx.translate(hx, hy);
      ctx.shadowColor = 'rgba(40, 24, 10, 0.35)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#FFF7EA';
      ctx.strokeStyle = '#3B2516';
      ctx.lineWidth = 2;
      ctx.beginPath();
      // 食指与手掌轮廓
      ctx.moveTo(-4, 0);
      ctx.lineTo(-4, 14);
      ctx.lineTo(-9, 11);
      ctx.quadraticCurveTo(-13, 12, -11, 16);
      ctx.lineTo(-3, 25);
      ctx.quadraticCurveTo(3, 29, 10, 25);
      ctx.lineTo(13, 16);
      ctx.quadraticCurveTo(14, 11, 10, 11);
      ctx.lineTo(4, 11);
      ctx.lineTo(4, 0);
      ctx.quadraticCurveTo(0, -4, -4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    }

    // 7.7 绘制合并星芒粒子迸发（四角星花 + 圆润彩点）
    if (this.sparkPool) {
      for (var spi = 0; spi < this.sparkPool.length; spi++) {
        var sp = this.sparkPool[spi];
        if (!sp.active) continue;
        var spT = sp.elapsed / sp.duration;
        var spAlpha = Math.max(0, 1 - spT);
        var sr = sp.size * (1 - spT * 0.35);
        ctx.save();
        ctx.globalAlpha = spAlpha;
        ctx.translate(sp.x, sp.y);
        ctx.rotate(spT * 3.2);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        // 绘制四角星芒
        ctx.moveTo(0, -sr);
        ctx.quadraticCurveTo(sr * 0.25, -sr * 0.25, sr, 0);
        ctx.quadraticCurveTo(sr * 0.25, sr * 0.25, 0, sr);
        ctx.quadraticCurveTo(-sr * 0.25, sr * 0.25, -sr, 0);
        ctx.quadraticCurveTo(-sr * 0.25, -sr * 0.25, 0, -sr);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 7.8 绘制飘起连击 / 夸夸浮字（圆润大字号）
    for (var fti = 0; fti < this.floatTextPool.length; fti++) {
      var ft = this.floatTextPool[fti];
      if (!ft.active) continue;
      var fprog = ft.elapsed / ft.duration;
      var fy = ft.y - easeOutCubic(fprog) * 42;
      var falpha = fprog < 0.72 ? 1 : Math.max(0, (1 - fprog) / 0.28);
      var fscale = fprog < 0.18 ? (0.72 + (fprog / 0.18) * 0.38) : 1.0;
      ctx.save();
      ctx.globalAlpha = falpha;
      ctx.translate(ft.x, fy);
      ctx.scale(fscale, fscale);
      ctx.font = (ft.isBig ? '900 18.5px ' : '800 16px ') + BOARD_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(62, 34, 14, 0.94)';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.isBig ? '#FFE36E' : '#FFF9E2';
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    // 7.9 绘制《开心消消乐》式顶部夸夸大勋章横幅（连击 / 大片合体 / 完美通关）
    if (this.praiseBanner) {
      var pb = this.praiseBanner;
      var pT = pb.elapsed / pb.duration;
      var pScale = pT < 0.16 ? (0.5 + (pT / 0.16) * 0.62) : (pT < 0.26 ? (1.12 - ((pT - 0.16) / 0.10) * 0.12) : 1.0);
      var pAlpha = pT < 0.76 ? 1 : Math.max(0, (1 - pT) / 0.24);
      var banW = Math.min(this.w - 20, 246);
      var banH = 48;
      var banX = this.x + this.w / 2;
      var banY = this.y + 34;

      ctx.save();
      ctx.globalAlpha = pAlpha;
      ctx.translate(banX, banY);
      ctx.scale(pScale, pScale);
      ctx.shadowColor = 'rgba(42, 18, 6, 0.38)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;

      var bgGrad = ctx.createLinearGradient(-banW / 2, -banH / 2, banW / 2, banH / 2);
      if (pb.tier >= 4) {
        bgGrad.addColorStop(0, '#D6453A');
        bgGrad.addColorStop(0.5, '#E87A2E');
        bgGrad.addColorStop(1, '#C83628');
      } else if (pb.tier === 3) {
        bgGrad.addColorStop(0, '#E88A25');
        bgGrad.addColorStop(1, '#C45B12');
      } else {
        bgGrad.addColorStop(0, '#5E9B63');
        bgGrad.addColorStop(1, '#3E7543');
      }
      ctx.fillStyle = bgGrad;
      roundRectPath(ctx, -banW / 2, -banH / 2, banW, banH, 24);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#FFE89E';
      ctx.lineWidth = 2.2;
      roundRectPath(ctx, -banW / 2 + 1, -banH / 2 + 1, banW - 2, banH - 2, 23);
      ctx.stroke();

      ctx.fillStyle = '#FFFDF5';
      ctx.font = '900 16px ' + BOARD_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pb.title, 0, -7);

      ctx.fillStyle = '#FFF3C4';
      ctx.font = '700 12px ' + BOARD_FONT;
      ctx.fillText(pb.sub, 0, 12);
      ctx.restore();
    }

    // 8. 最顶层绘制正在拖动的整组（1.05 倍浮起 + 立体阴影）
    if (this.dragging && this.dragGroupCells.length > 0) {
      var dx = this.curX - this.downX;
      var dy = this.curY - this.downY;
      var scale = 1.05;
      var sw = this.tileW * scale;
      var sh = this.tileH * scale;

      // 先画柔和浮起阴影
      ctx.save();
      ctx.fillStyle = 'rgba(42, 24, 10, 0.28)';
      ctx.shadowColor = 'rgba(42, 24, 10, 0.38)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 10;
      for (var shIdx = 0; shIdx < this.dragGroupCells.length; shIdx++) {
        var shp = this.dragGroupCells[shIdx];
        var sv = this._getDraggedTileVisualPos(shp, dx, dy, scale);
        ctx.fillRect(sv.x + 2, sv.y + 2, sw - 4, sh - 4);
      }
      ctx.restore();

      // 再画清晰浮起图块与外描边
      for (var dIdx = 0; dIdx < this.dragGroupCells.length; dIdx++) {
        var dp = this.dragGroupCells[dIdx];
        var dv = this._getDraggedTileVisualPos(dp, dx, dy, scale);
        this._drawSingleTile(ctx, this.board[dp], dv.x, dv.y, sw, sh, dp, false);
      }
    }

    // 9. 通关瞬间拍立得相机白光闪光灯 + 全图金框微光
    if (this.shutterFlash > 0.01) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 252, 242, ' + (this.shutterFlash * 0.76).toFixed(3) + ')';
      ctx.fillRect(this.x - 4, this.y - 4, this.w + 8, this.h + 8);
      ctx.restore();
    }
    if (this.phase === 'won_celebrate') {
      var glowAlpha = Math.max(0, 1 - this.celebrateTimer / 0.7) * 0.45;
      if (glowAlpha > 0.01) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 224, 120, ' + glowAlpha.toFixed(3) + ')';
        ctx.lineWidth = 6;
        ctx.strokeRect(this.x + 2, this.y + 2, this.w - 4, this.h - 4);
        ctx.restore();
      }
    }
  };

  GameBoard.prototype._renderTweenList = function (ctx, posList) {
    for (var i = 0; i < posList.length; i++) {
      var pos = posList[i];
      var tw = this.tweens[pos];
      if (!tw) continue;
      var t = Math.min(1, tw.elapsed / tw.duration);
      var k = this.phase === 'shuffling' ? easeInOutQuad(t) : easeOutCubic(t);
      var curX = tw.fromX + (tw.toX - tw.fromX) * k;
      var curY = tw.fromY + (tw.toY - tw.fromY) * k;
      var scale = tw.fromScale + (1.0 - tw.fromScale) * k;
      var drawW = this.tileW * scale;
      var drawH = this.tileH * scale;
      this._drawSingleTile(ctx, tw.tile, curX, curY, drawW, drawH, pos, false);
    }
  };

  GameBoard.prototype.renderCoinRain = function (ctx) {
    // 通关彩带礼花特效（纯水彩纸片彩带，无任何金币图形）
    var palette = ['#E89B3C', '#E05A47', '#5E9B63', '#F2C14E', '#5B84B1'];
    for (var i = 0; i < this.coinPool.length; i++) {
      var c = this.coinPool[i];
      if (!c.active) continue;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      var squash = Math.abs(Math.cos(c.rot * 2)) * 0.65 + 0.35;
      ctx.scale(squash, 1);
      ctx.fillStyle = palette[i % palette.length];
      ctx.fillRect(-c.size * 0.75, -c.size * 0.42, c.size * 1.5, c.size * 0.84);
      ctx.strokeStyle = 'rgba(255, 252, 240, 0.65)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-c.size * 0.75, -c.size * 0.42, c.size * 1.5, c.size * 0.84);
      ctx.restore();
    }
  };

  function roundRectPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GameBoard;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.GameBoard = GameBoard;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
