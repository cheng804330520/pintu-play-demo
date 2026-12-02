/**
 * 第 14 章 FR-203：本地存档与断点续存（键名 save_v1，纯本地无网络请求）
 * - 完整覆盖第 14 章本地存档数据结构与 v1.0 外围系统字段
 * - 存档损坏时自动回退到安全默认值并给出提示，绝不白屏
 */
(function (root) {
  var wxAdapter = (typeof require !== 'undefined') ? require('../platform/wxAdapter') : root.GameModules.wxAdapter;
  var SAVE_KEY = 'save_v1';

  function generateLocalUserId() {
    var rnd = Math.floor(Math.random() * 1e9).toString(36);
    return 'local_' + Date.now().toString(36) + '_' + rnd;
  }

  function createDefaultSave() {
    var now = Date.now();
    var today = wxAdapter.getLocalDateStr(now);
    return {
      version: 2,
      unlockedLevel: 1,
      stars: {},                 // { [levelId]: 1|2|3 }
      stamina: 5,                // 上限 5
      staminaTs: now,            // 上次体力恢复计算时间戳
      lastWallTs: now,           // 防改系统时间基准时间戳
      dailyStamina: { date: today, adCount: 0 }, // 每日体力补充次数（看视频 ≤5）
      propHints: 0,              // 道具库存：提示卡（签到/每日任务/3朵小红花合成获得）
      propMagnets: 0,            // 道具库存：磁铁（签到/每日任务/困难关通关看视频获得，局内优先免广告直用）
      hintTrialUsed: false,      // 第 3 关解锁提示后赠送 1 次免费试用（此后消耗提示卡或看视频）
      magnetTrialUsed: false,    // 第 6 关解锁磁铁后赠送 1 次免费试用
      flowerProgress: 0,         // 童年小红花收集进度（0~2，集满 3 朵自动合成 1 张提示卡）
      unlockedThemes: { summer: true }, // 已解锁主题辑（默认开放童年夏日）
      unlockedChapters: { ch1: true },  // 已解锁时光卷章（默认开放第 1 卷，其余可顺序推进或看视频提前解锁）
      unlockedLevels: {},               // 单关看视频提前解锁集合 { [levelId]: true }
      dailyLimits: { date: today, victoryBonusCount: 0 }, // 每日限次控制（通关视频补给≤3）
      freeHint: {},              // 按关卡记录当局免费提示使用状态
      freeOrigin: {},            // 按关卡记录当局免费原图使用状态
      signIn: { lastDate: '', streak: 0, doubleClaimed: false },
      stampCard: { totalDays: 0, lastDate: '', claimedMilestones: {} }, // 30天时光红章簿（累计打卡盖红章，断签不清零）
      dailyTasks: {
        date: today,
        progress: { wins: 0, ads: 0, hints: 0 },
        claimed: { wins: false, ads: false, hints: false }
      },
      winCountSinceInterstitial: 0,
      currentRun: null,          // { levelId, board, rows, cols, remainingSec, totalSec, usedAddTime, moves, propAdsUsed, totalAdsUsed, freeHintUsed, freeOriginUsed, usedProps, savedAt }
      localUserId: generateLocalUserId(),
      hasRecommended: false,     // 是否已在微信官方「评价与推荐」组件中推荐过本游戏
      bestRecords: {},           // { [levelId]: { bestTimeSec, bestMoves, stars, updatedAt } }
      stats: { totalWins: 0, totalTimeSec: 0, totalMoves: 0 }, // 个人生涯总战绩统计
      settings: {
        soundEnabled: true,
        bgmEnabled: true,
        bgmStyle: 'A',             // 'A'(榕树夏风-默认) | 'B'(夕阳口琴) | 'C'(发条八音) | 'D'(教室风琴)
        unlockAllPrototype: false // v1.0 正式默认顺序解锁
      }
    };
  }

  function validateAndRepair(raw) {
    var def = createDefaultSave();
    if (!raw || typeof raw !== 'object') {
      return { save: def, repaired: false };
    }
    var repaired = false;
    try {
      def.unlockedLevel = (typeof raw.unlockedLevel === 'number' && raw.unlockedLevel >= 1) ? Math.floor(raw.unlockedLevel) : 1;
      def.stars = (raw.stars && typeof raw.stars === 'object') ? raw.stars : {};
      def.stamina = (typeof raw.stamina === 'number' && raw.stamina >= 0) ? Math.min(5, Math.floor(raw.stamina)) : 5;
      def.staminaTs = (typeof raw.staminaTs === 'number' && raw.staminaTs > 0) ? raw.staminaTs : def.staminaTs;
      def.lastWallTs = (typeof raw.lastWallTs === 'number' && raw.lastWallTs > 0) ? raw.lastWallTs : def.lastWallTs;
      def.propHints = (typeof raw.propHints === 'number' && raw.propHints >= 0) ? Math.floor(raw.propHints) : 0;
      def.propMagnets = (typeof raw.propMagnets === 'number' && raw.propMagnets >= 0) ? Math.floor(raw.propMagnets) : 0;
      def.hintTrialUsed = !!raw.hintTrialUsed;
      def.magnetTrialUsed = !!raw.magnetTrialUsed;
      def.flowerProgress = (typeof raw.flowerProgress === 'number' && raw.flowerProgress >= 0) ? (Math.floor(raw.flowerProgress) % 3) : 0;
      def.winCountSinceInterstitial = (typeof raw.winCountSinceInterstitial === 'number' && raw.winCountSinceInterstitial >= 0)
        ? Math.floor(raw.winCountSinceInterstitial) : 0;

      if (raw.dailyStamina && typeof raw.dailyStamina === 'object') {
        def.dailyStamina = {
          date: typeof raw.dailyStamina.date === 'string' ? raw.dailyStamina.date : def.dailyStamina.date,
          adCount: Math.max(0, Math.floor(raw.dailyStamina.adCount || 0))
        };
      }
      if (raw.unlockedThemes && typeof raw.unlockedThemes === 'object') {
        def.unlockedThemes = Object.assign({ summer: true }, raw.unlockedThemes);
      }
      if (raw.unlockedChapters && typeof raw.unlockedChapters === 'object') {
        def.unlockedChapters = Object.assign({ ch1: true }, raw.unlockedChapters);
      }
      if (raw.unlockedLevels && typeof raw.unlockedLevels === 'object') {
        def.unlockedLevels = Object.assign({}, raw.unlockedLevels);
      }
      if (raw.dailyLimits && typeof raw.dailyLimits === 'object') {
        def.dailyLimits = {
          date: typeof raw.dailyLimits.date === 'string' ? raw.dailyLimits.date : def.dailyLimits.date,
          victoryBonusCount: Math.max(0, Math.floor(raw.dailyLimits.victoryBonusCount || 0))
        };
      }
      def.freeHint = (raw.freeHint && typeof raw.freeHint === 'object') ? raw.freeHint : {};
      def.freeOrigin = (raw.freeOrigin && typeof raw.freeOrigin === 'object') ? raw.freeOrigin : {};
      if (raw.signIn && typeof raw.signIn === 'object') {
        def.signIn = {
          lastDate: typeof raw.signIn.lastDate === 'string' ? raw.signIn.lastDate : '',
          streak: Math.max(0, Math.min(7, Math.floor(raw.signIn.streak || 0))),
          doubleClaimed: !!raw.signIn.doubleClaimed
        };
      }
      if (raw.stampCard && typeof raw.stampCard === 'object') {
        def.stampCard = {
          totalDays: Math.max(0, Math.min(30, Math.floor(raw.stampCard.totalDays || 0))),
          lastDate: typeof raw.stampCard.lastDate === 'string' ? raw.stampCard.lastDate : '',
          claimedMilestones: (raw.stampCard.claimedMilestones && typeof raw.stampCard.claimedMilestones === 'object')
            ? Object.assign({}, raw.stampCard.claimedMilestones)
            : {}
        };
      }
      if (raw.dailyTasks && typeof raw.dailyTasks === 'object') {
        var prog = raw.dailyTasks.progress || {};
        var clm = raw.dailyTasks.claimed || {};
        def.dailyTasks = {
          date: typeof raw.dailyTasks.date === 'string' ? raw.dailyTasks.date : def.dailyTasks.date,
          progress: {
            wins: Math.max(0, Math.floor(prog.wins || 0)),
            ads: Math.max(0, Math.floor(prog.ads || 0)),
            hints: Math.max(0, Math.floor(prog.hints || 0))
          },
          claimed: {
            wins: !!clm.wins,
            ads: !!clm.ads,
            hints: !!clm.hints
          }
        };
      }
      def.localUserId = (typeof raw.localUserId === 'string' && raw.localUserId.length > 0) ? raw.localUserId : def.localUserId;
      def.hasRecommended = !!raw.hasRecommended;
      def.bestRecords = (raw.bestRecords && typeof raw.bestRecords === 'object') ? raw.bestRecords : {};
      if (raw.stats && typeof raw.stats === 'object') {
        def.stats = {
          totalWins: Math.max(0, Math.floor(raw.stats.totalWins || 0)),
          totalTimeSec: Math.max(0, Math.floor(raw.stats.totalTimeSec || 0)),
          totalMoves: Math.max(0, Math.floor(raw.stats.totalMoves || 0))
        };
      }
      if (raw.settings && typeof raw.settings === 'object') {
        def.settings.soundEnabled = raw.settings.soundEnabled !== false;
        def.settings.bgmEnabled = raw.settings.bgmEnabled !== false;
        def.settings.bgmStyle = (typeof raw.settings.bgmStyle === 'string' && /^[ABCD]$/.test(raw.settings.bgmStyle))
          ? raw.settings.bgmStyle : 'A';
        def.settings.unlockAllPrototype = !!raw.settings.unlockAllPrototype;
      }

      if (raw.currentRun && typeof raw.currentRun === 'object') {
        var run = raw.currentRun;
        var expectedLen = run.rows * run.cols;
        if (
          typeof run.levelId === 'number' &&
          Array.isArray(run.board) &&
          run.board.length === expectedLen &&
          typeof run.remainingSec === 'number' &&
          run.remainingSec >= 0
        ) {
          var seen = {};
          var validPerm = true;
          for (var i = 0; i < expectedLen; i++) {
            var v = run.board[i];
            if (typeof v !== 'number' || v < 0 || v >= expectedLen || seen[v]) {
              validPerm = false;
              break;
            }
            seen[v] = true;
          }
          if (validPerm) {
            def.currentRun = run;
          } else {
            repaired = true;
            def.currentRun = null;
          }
        } else {
          repaired = true;
          def.currentRun = null;
        }
      }
    } catch (e) {
      repaired = true;
      def.currentRun = null;
    }
    return { save: def, repaired: repaired };
  }

  function StorageService() {
    var raw = wxAdapter.getStorageSync(SAVE_KEY);
    var res = validateAndRepair(raw);
    this._save = res.save;
    this.wasRepaired = res.repaired;
    this.persist();
  }

  StorageService.prototype.getSave = function () {
    return this._save;
  };

  StorageService.prototype.persist = function () {
    wxAdapter.setStorageSync(SAVE_KEY, this._save);
  };

  StorageService.prototype.saveCurrentRun = function (runObj) {
    this._save.currentRun = runObj ? Object.assign({}, runObj, { savedAt: Date.now() }) : null;
    this.persist();
  };

  StorageService.prototype.clearCurrentRun = function () {
    this._save.currentRun = null;
    this.persist();
  };

  StorageService.prototype.recordWin = function (levelId, stars, timeUsedSec, moves, maxLevelId) {
    var prevStars = this._save.stars[levelId] || 0;
    if (stars > prevStars) {
      this._save.stars[levelId] = stars;
    }
    if (levelId >= this._save.unlockedLevel) {
      this._save.unlockedLevel = Math.min(maxLevelId || (levelId + 1), levelId + 1);
    }

    var safeTime = Math.max(1, Math.round(typeof timeUsedSec === 'number' ? timeUsedSec : 0));
    var safeMoves = Math.max(1, Math.round(typeof moves === 'number' ? moves : 0));
    if (!this._save.stats) {
      this._save.stats = { totalWins: 0, totalTimeSec: 0, totalMoves: 0 };
    }
    this._save.stats.totalWins += 1;
    this._save.stats.totalTimeSec += safeTime;
    this._save.stats.totalMoves += safeMoves;

    if (!this._save.bestRecords) this._save.bestRecords = {};
    var prevRec = this._save.bestRecords[levelId] || null;
    var isNewTimeBest = !prevRec || safeTime < prevRec.bestTimeSec;
    var isNewMovesBest = !prevRec || safeMoves < prevRec.bestMoves;
    this._save.bestRecords[levelId] = {
      bestTimeSec: prevRec ? Math.min(prevRec.bestTimeSec, safeTime) : safeTime,
      bestMoves: prevRec ? Math.min(prevRec.bestMoves, safeMoves) : safeMoves,
      stars: Math.max(prevStars, stars),
      updatedAt: Date.now()
    };

    this._save.currentRun = null;
    this.persist();
    return {
      isNewTimeBest: isNewTimeBest && !!prevRec,
      isNewMovesBest: isNewMovesBest && !!prevRec,
      bestTimeSec: this._save.bestRecords[levelId].bestTimeSec,
      bestMoves: this._save.bestRecords[levelId].bestMoves
    };
  };

  StorageService.prototype.addHints = function (delta) {
    this._save.propHints = Math.max(0, (this._save.propHints || 0) + (delta || 0));
    this.persist();
  };

  StorageService.prototype.addFlowers = function (delta) {
    var total = (this._save.flowerProgress || 0) + Math.max(0, delta || 0);
    var hintsEarned = Math.floor(total / 3);
    this._save.flowerProgress = total % 3;
    if (hintsEarned > 0) {
      this._save.propHints = (this._save.propHints || 0) + hintsEarned;
    }
    this.persist();
    return {
      added: delta || 0,
      hintsEarned: hintsEarned,
      progress: this._save.flowerProgress
    };
  };

  StorageService.prototype.addMagnets = function (delta) {
    this._save.propMagnets = Math.max(0, (this._save.propMagnets || 0) + (delta || 0));
    this.persist();
  };

  StorageService.prototype.resetAll = function () {
    var uid = this._save.localUserId;
    this._save = createDefaultSave();
    this._save.localUserId = uid;
    this.persist();
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = StorageService;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.StorageService = StorageService;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
