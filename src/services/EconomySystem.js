/**
 * 体力、道具、每日任务、七日签到与 30 天红章簿系统（纯单机，无任何虚拟货币 / 无商城 / 无诱导分享）
 * - 体力上限 5，前 3 关不扣，每 15 分钟恢复 1 点（按时间戳离线推算 + 本地时间跳变防刷）
 * - 体力补充：看激励视频 +3（每日 ≤5 次），以及通过每日任务、七日签到、30天红章簿免费领取
 * - 道具（提示卡 / 磁铁）仅通过签到、每日任务、小红花与激励视频免费获得（严禁分享发奖）
 * - 每日任务：完成 3 关 / 看 2 次广告 / 用 1 次提示，跨自然日零点重置
 * - 七日签到：按自然日刷新，跨日未打开不补签，奖励幂等防重
 */
(function (root) {
  var wxAdapter = (typeof require !== 'undefined') ? require('../platform/wxAdapter') : root.GameModules.wxAdapter;
  var levelsMod = (typeof require !== 'undefined') ? require('../config/levels') : root.GameModules.levels;
  var Analytics = (typeof require !== 'undefined') ? require('./Analytics') : root.GameModules.Analytics;

  var MAX_STAMINA = 5;
  var RECOVER_INTERVAL_MS = 15 * 60 * 1000; // 15 分钟恢复 1 点
  var FREE_STAMINA_UNTIL_LEVEL = 10;        // 前 10 关新手保护免扣体力，第 11 关起中途退出/重开/超时放弃均扣 1 点体力
  var STAMINA_AD_DAILY_CAP = 5;             // 每日看视频补体力上限 5 次

  var SIGN_IN_REWARDS = [
    { day: 1, label: '体力 +2', stamina: 2, hints: 0, magnets: 0 },
    { day: 2, label: '提示卡 +1', stamina: 0, hints: 1, magnets: 0 },
    { day: 3, label: '磁铁 +1', stamina: 0, hints: 0, magnets: 1 },
    { day: 4, label: '体力 +2', stamina: 2, hints: 0, magnets: 0 },
    { day: 5, label: '提示卡 +2', stamina: 0, hints: 2, magnets: 0 },
    { day: 6, label: '磁铁 +1', stamina: 0, hints: 0, magnets: 1 },
    { day: 7, label: '体力+3 提示+2 磁铁+1', stamina: 3, hints: 2, magnets: 1 }
  ];

  var STAMP_MILESTONES = [
    { days: 3, label: '3天红章礼：提示+1', hints: 1, magnets: 0, stamina: 0 },
    { days: 7, label: '7天红章礼：磁铁+1', hints: 0, magnets: 1, stamina: 0 },
    { days: 15, label: '15天半月礼：体力+2 提示+1', hints: 1, magnets: 0, stamina: 2 },
    { days: 21, label: '21天红章礼：磁铁+2', hints: 0, magnets: 2, stamina: 0 },
    { days: 30, label: '30天满月大奖：体力+5 提示+2 磁铁+2', hints: 2, magnets: 2, stamina: 5 }
  ];

  var DAILY_TASK_DEFS = [
    { id: 'wins', title: '完成 3 个关卡', target: 3, rewardText: '磁铁 +1', reward: { magnets: 1 } },
    { id: 'ads', title: '观看 2 次激励视频', target: 2, rewardText: '提示卡 +1', reward: { hints: 1 } },
    { id: 'hints', title: '使用 1 次提示道具', target: 1, rewardText: '体力 +2', reward: { stamina: 2 } }
  ];

  function parseDateMidday(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return 0;
    var parts = dateStr.split('-');
    if (parts.length !== 3) return 0;
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12, 0, 0).getTime();
  }

  function EconomySystem(storageService) {
    this.storage = storageService;
    this._lastRealtimeWallTs = Date.now();
    this.clockTamperDetected = false;
    this.sync(Date.now(), false);
  }

  EconomySystem.MAX_STAMINA = MAX_STAMINA;
  EconomySystem.RECOVER_INTERVAL_MS = RECOVER_INTERVAL_MS;
  EconomySystem.SIGN_IN_REWARDS = SIGN_IN_REWARDS;
  EconomySystem.STAMP_MILESTONES = STAMP_MILESTONES;
  EconomySystem.DAILY_TASK_DEFS = DAILY_TASK_DEFS;

  /**
   * 同步跨日状态与体力离线恢复（含本地时间跳变防刷检测）
   * @param {number} nowMs - 当前时间戳
   * @param {boolean} isRealtimeTick - 是否为前台逐帧调用（用于检测前台强改系统时间向前跳变）
   */
  EconomySystem.prototype.sync = function (nowMs, isRealtimeTick) {
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var save = this.storage.getSave();
    var dirty = false;

    // 1. 本地时间跳变防刷检测（FR-201）
    if (now < save.lastWallTs - 60000) {
      // 系统时间被回拨超过 1 分钟：重置体力基准时间，禁止刷体力
      this.clockTamperDetected = true;
      save.staminaTs = now;
      save.lastWallTs = now;
      this._lastRealtimeWallTs = now;
      dirty = true;
    } else if (isRealtimeTick && (now - this._lastRealtimeWallTs) > 120000) {
      // 持续在前台运行期间，系统时间突然向前跳变超过 2 分钟：平移基准点不白给体力
      this.clockTamperDetected = true;
      var jumpDelta = now - this._lastRealtimeWallTs;
      save.staminaTs += jumpDelta;
      save.lastWallTs = now;
      this._lastRealtimeWallTs = now;
      dirty = true;
    } else {
      // 正常时间流逝 / 正常离线恢复
      if (save.stamina < MAX_STAMINA) {
        var elapsed = Math.max(0, now - save.staminaTs);
        var gained = Math.floor(elapsed / RECOVER_INTERVAL_MS);
        if (gained > 0) {
          save.stamina = Math.min(MAX_STAMINA, save.stamina + gained);
          if (save.stamina >= MAX_STAMINA) {
            save.staminaTs = now;
          } else {
            save.staminaTs += gained * RECOVER_INTERVAL_MS;
          }
          dirty = true;
        }
      } else if (save.staminaTs !== now) {
        save.staminaTs = now;
      }
      if (now > save.lastWallTs) {
        save.lastWallTs = now;
      }
      this._lastRealtimeWallTs = now;
    }

    // 2. 跨自然日零点重置每日任务与每日体力补充次数（FR-204）
    var today = wxAdapter.getLocalDateStr(now);
    if (!save.dailyTasks || save.dailyTasks.date !== today) {
      save.dailyTasks = {
        date: today,
        progress: { wins: 0, ads: 0, hints: 0 },
        claimed: { wins: false, ads: false, hints: false }
      };
      dirty = true;
    }
    if (!save.dailyStamina || save.dailyStamina.date !== today) {
      save.dailyStamina = { date: today, adCount: 0 };
      dirty = true;
    }
    if (!save.dailyLimits || save.dailyLimits.date !== today) {
      save.dailyLimits = { date: today, victoryBonusCount: 0 };
      dirty = true;
    }

    if (dirty) {
      this.storage.persist();
    }
  };

  EconomySystem.prototype.onAppResumeFromBackground = function (nowMs) {
    // 切后台回来时走离线恢复分支，不触发前台跳变误判
    this._lastRealtimeWallTs = nowMs || Date.now();
    this.sync(nowMs || Date.now(), false);
  };

  EconomySystem.prototype.getNextRecoverSec = function (nowMs) {
    var save = this.storage.getSave();
    if (save.stamina >= MAX_STAMINA) return 0;
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var elapsed = Math.max(0, now - save.staminaTs);
    var remMs = RECOVER_INTERVAL_MS - (elapsed % RECOVER_INTERVAL_MS);
    return Math.ceil(remMs / 1000);
  };

  EconomySystem.prototype.needsStaminaForLevel = function (levelId) {
    return levelId > FREE_STAMINA_UNTIL_LEVEL;
  };

  /**
   * 进关检查（优化版：连胜通关不扣体力！进关只需当前体力 ≥ 1 即可进入；
   * 只有局内超时放弃或中途重开失败时才调用 consumeStaminaOnFail 扣 1 点体力）
   */
  EconomySystem.prototype.canEnterLevel = function (levelId, nowMs) {
    this.sync(nowMs || Date.now(), false);
    if (!this.needsStaminaForLevel(levelId)) {
      return { ok: true, freeLevel: true };
    }
    var save = this.storage.getSave();
    if (save.stamina <= 0) {
      Analytics.track('stamina_empty', { levelId: levelId, unlockedLevel: save.unlockedLevel });
      return { ok: false, reason: 'empty' };
    }
    return { ok: true, freeLevel: false };
  };

  /**
   * 失败 / 超时放弃 / 中途重洗时才扣除 1 点体力（前 5 关免扣）
   */
  EconomySystem.prototype.consumeStaminaOnFail = function (levelId, nowMs) {
    this.sync(nowMs || Date.now(), false);
    if (!this.needsStaminaForLevel(levelId)) {
      return { deducted: false, freeLevel: true };
    }
    var save = this.storage.getSave();
    if (save.stamina <= 0) {
      return { deducted: false, freeLevel: false };
    }
    if (save.stamina >= MAX_STAMINA) {
      save.staminaTs = nowMs || Date.now();
    }
    save.stamina = Math.max(0, save.stamina - 1);
    this.storage.persist();
    return { deducted: true, remaining: save.stamina };
  };

  // 兼容旧调用签名
  EconomySystem.prototype.tryConsumeStaminaForLevel = function (levelId, nowMs) {
    return this.canEnterLevel(levelId, nowMs);
  };

  EconomySystem.prototype.canRefillStaminaByAd = function () {
    var save = this.storage.getSave();
    return save.dailyStamina.adCount < STAMINA_AD_DAILY_CAP;
  };

  EconomySystem.prototype.getStaminaAdLeft = function () {
    var save = this.storage.getSave();
    return Math.max(0, STAMINA_AD_DAILY_CAP - save.dailyStamina.adCount);
  };

  EconomySystem.prototype.grantStaminaByAd = function () {
    var save = this.storage.getSave();
    if (save.dailyStamina.adCount >= STAMINA_AD_DAILY_CAP) return false;
    save.dailyStamina.adCount += 1;
    save.stamina = Math.min(MAX_STAMINA + 3, save.stamina + 3); // 看视频一次补 +3 体力
    this.storage.persist();
    return true;
  };

  // --- 二十卷时光相册：支持顺序推进解锁，或看激励视频提前解锁任意卷章 ---
  EconomySystem.prototype.isChapterUnlocked = function (chapterId) {
    var save = this.storage.getSave();
    if (save.settings && save.settings.unlockAllPrototype) return true;
    if (chapterId === 'ch1') return true;
    if (save.unlockedChapters && save.unlockedChapters[chapterId]) return true;
    var ch = levelsMod.getChapterById ? levelsMod.getChapterById(chapterId) : null;
    if (ch && save.unlockedLevel >= ch.startLevel) return true;
    return false;
  };

  EconomySystem.prototype.isLevelUnlocked = function (levelId) {
    var save = this.storage.getSave();
    if (save.settings && save.settings.unlockAllPrototype) return true;
    if (levelId <= save.unlockedLevel) return true;
    if (save.unlockedLevels && save.unlockedLevels[levelId]) return true;
    var ch = levelsMod.getChapterForLevel ? levelsMod.getChapterForLevel(levelId) : null;
    if (ch && this.isChapterUnlocked(ch.id)) {
      if (levelId === ch.startLevel) return true;
      if ((save.stars[levelId - 1] || 0) > 0) return true;
    }
    return false;
  };

  EconomySystem.prototype.unlockLevelByAd = function (levelId) {
    var lv = levelsMod.getLevelById ? levelsMod.getLevelById(levelId) : null;
    if (!lv) return { ok: false, msg: '关卡不存在' };
    var save = this.storage.getSave();
    save.unlockedLevels = save.unlockedLevels || {};
    save.unlockedLevels[levelId] = true;
    this.storage.persist();
    return { ok: true, level: lv, msg: '已提前解锁第 ' + lv.id + ' 关《' + lv.name + '》！' };
  };

  EconomySystem.prototype.getVictoryBonusLeft = function () {
    this.sync(Date.now(), false);
    var save = this.storage.getSave();
    return Math.max(0, 3 - ((save.dailyLimits && save.dailyLimits.victoryBonusCount) || 0));
  };

  EconomySystem.prototype.consumeVictoryBonus = function () {
    this.sync(Date.now(), false);
    var save = this.storage.getSave();
    save.dailyLimits = save.dailyLimits || { date: wxAdapter.getLocalDateStr(Date.now()), victoryBonusCount: 0 };
    if (save.dailyLimits.victoryBonusCount >= 3) return false;
    save.dailyLimits.victoryBonusCount += 1;
    this.storage.persist();
    return true;
  };

  EconomySystem.prototype.unlockChapterByAd = function (chapterId) {
    var ch = levelsMod.getChapterById ? levelsMod.getChapterById(chapterId) : null;
    if (!ch) return { ok: false, msg: '卷章不存在' };
    if (this.isChapterUnlocked(chapterId)) {
      return { ok: true, already: true, chapter: ch, msg: '第 ' + ch.index + ' 卷《' + ch.name + '》已解锁' };
    }
    var save = this.storage.getSave();
    save.unlockedChapters = save.unlockedChapters || { ch1: true };
    save.unlockedChapters[chapterId] = true;
    this.storage.persist();
    return { ok: true, chapter: ch, msg: '已提前解锁第 ' + ch.index + ' 卷《' + ch.name + '》！' };
  };

  // 图鉴主题辑：全部免费开放浏览（无任何货币解锁）
  EconomySystem.prototype.isThemeUnlocked = function () {
    return true;
  };

  // --- D6 单局激励广告频控 ---
  EconomySystem.prototype.getMaxRewardedAdsForLevel = function (levelId) {
    return levelId <= 10 ? 3 : 5;
  };

  // --- 七日签到 + 30天时光红章簿（支持看视频双倍领取 & 累计30天盖红章里程碑） ---
  EconomySystem.prototype.getSignInState = function (nowMs) {
    this.sync(nowMs || Date.now(), false);
    var save = this.storage.getSave();
    var today = wxAdapter.getLocalDateStr(nowMs || Date.now());
    var claimedToday = (save.signIn.lastDate === today);
    var doubleClaimedToday = claimedToday && !!save.signIn.doubleClaimed;

    var effectiveStreak = save.signIn.streak || 0;
    if (!claimedToday && save.signIn.lastDate) {
      var diffDays = Math.round((parseDateMidday(today) - parseDateMidday(save.signIn.lastDate)) / 86400000);
      if (diffDays > 1) {
        effectiveStreak = 0;
      } else if (diffDays === 1 && effectiveStreak >= 7) {
        effectiveStreak = 0;
      }
    }

    if (!save.stampCard) {
      save.stampCard = { totalDays: 0, lastDate: '', claimedMilestones: {} };
    }
    var stampedToday = (save.stampCard.lastDate === today);

    var nextDay = claimedToday ? Math.max(1, save.signIn.streak) : (effectiveStreak + 1);
    return {
      claimedToday: claimedToday,
      doubleClaimedToday: doubleClaimedToday,
      streak: claimedToday ? save.signIn.streak : effectiveStreak,
      nextDay: Math.min(7, nextDay),
      rewards: SIGN_IN_REWARDS,
      stampCard: {
        totalDays: save.stampCard.totalDays || 0,
        stampedToday: stampedToday,
        claimedMilestones: save.stampCard.claimedMilestones || {},
        milestones: STAMP_MILESTONES
      }
    };
  };

  EconomySystem.prototype._applyMonthlyStamp = function (today) {
    var save = this.storage.getSave();
    if (!save.stampCard) {
      save.stampCard = { totalDays: 0, lastDate: '', claimedMilestones: {} };
    }
    if (save.stampCard.lastDate === today) return '';
    save.stampCard.lastDate = today;
    if (save.stampCard.totalDays >= 30) {
      // 满 30 天开启新一轮月历红章簿
      save.stampCard.totalDays = 1;
      save.stampCard.claimedMilestones = {};
    } else {
      save.stampCard.totalDays += 1;
    }
    var curDays = save.stampCard.totalDays;
    var bonusNotes = [];
    for (var i = 0; i < STAMP_MILESTONES.length; i++) {
      var ms = STAMP_MILESTONES[i];
      if (curDays >= ms.days && !save.stampCard.claimedMilestones[ms.days]) {
        save.stampCard.claimedMilestones[ms.days] = true;
        if (ms.stamina) save.stamina = Math.min(MAX_STAMINA + 5, save.stamina + ms.stamina);
        if (ms.hints) save.propHints = (save.propHints || 0) + ms.hints;
        if (ms.magnets) save.propMagnets = (save.propMagnets || 0) + ms.magnets;
        bonusNotes.push(ms.label);
      }
    }
    return bonusNotes.length > 0 ? ('（触发' + bonusNotes.join('、') + '！）') : ('（30天红章簿已盖第 ' + curDays + '/30 章）');
  };

  EconomySystem.prototype.claimSignIn = function (nowMs, isDouble) {
    var st = this.getSignInState(nowMs);
    var save = this.storage.getSave();
    var today = wxAdapter.getLocalDateStr(nowMs || Date.now());
    var reward = SIGN_IN_REWARDS[st.nextDay - 1];

    // 情况 1：今天已普通签到过，现在看视频补领双倍差额
    if (st.claimedToday) {
      if (isDouble && !st.doubleClaimedToday) {
        save.signIn.doubleClaimed = true;
        if (reward.stamina) save.stamina = Math.min(MAX_STAMINA + 6, save.stamina + reward.stamina);
        if (reward.hints) save.propHints = (save.propHints || 0) + reward.hints;
        if (reward.magnets) save.propMagnets = (save.propMagnets || 0) + reward.magnets;
        this.storage.persist();
        return { ok: true, day: st.nextDay, reward: reward, isDouble: true, msg: '双倍补领成功：额外获得 ' + reward.label + '！' };
      }
      return { ok: false, msg: '今日签到奖励已全部领完，明天再来盖红章吧' };
    }

    // 情况 2：今日首次签到（普通 1 倍 或 看视频直接 2 倍）
    var mult = isDouble ? 2 : 1;
    save.signIn.lastDate = today;
    save.signIn.streak = st.nextDay;
    save.signIn.doubleClaimed = !!isDouble;
    if (reward.stamina) save.stamina = Math.min(MAX_STAMINA + 6, save.stamina + reward.stamina * mult);
    if (reward.hints) save.propHints = (save.propHints || 0) + reward.hints * mult;
    if (reward.magnets) save.propMagnets = (save.propMagnets || 0) + reward.magnets * mult;

    var stampNote = this._applyMonthlyStamp(today);
    this.storage.persist();
    var prefix = isDouble ? ('第 ' + st.nextDay + ' 天双倍签到成功：' + reward.label + ' ×2') : ('第 ' + st.nextDay + ' 天签到成功：' + reward.label);
    return { ok: true, day: st.nextDay, reward: reward, isDouble: !!isDouble, msg: prefix + stampNote };
  };

  // --- 每日任务（FR-204） ---
  EconomySystem.prototype.recordDailyProgress = function (taskId, delta, nowMs) {
    this.sync(nowMs || Date.now(), false);
    var save = this.storage.getSave();
    if (!save.dailyTasks.progress.hasOwnProperty(taskId)) return;
    save.dailyTasks.progress[taskId] += (delta || 1);
    this.storage.persist();
  };

  EconomySystem.prototype.getDailyTasksState = function (nowMs) {
    this.sync(nowMs || Date.now(), false);
    var save = this.storage.getSave();
    var list = [];
    var claimableCount = 0;
    for (var i = 0; i < DAILY_TASK_DEFS.length; i++) {
      var def = DAILY_TASK_DEFS[i];
      var cur = Math.min(def.target, save.dailyTasks.progress[def.id] || 0);
      var claimed = !!(save.dailyTasks.claimed && save.dailyTasks.claimed[def.id]);
      var canClaim = !claimed && cur >= def.target;
      if (canClaim) claimableCount++;
      list.push({
        id: def.id,
        title: def.title,
        current: cur,
        target: def.target,
        rewardText: def.rewardText,
        claimed: claimed,
        canClaim: canClaim
      });
    }
    return { list: list, claimableCount: claimableCount };
  };

  EconomySystem.prototype.claimDailyTask = function (taskId, nowMs) {
    this.sync(nowMs || Date.now(), false);
    var save = this.storage.getSave();
    var def = null;
    for (var i = 0; i < DAILY_TASK_DEFS.length; i++) {
      if (DAILY_TASK_DEFS[i].id === taskId) { def = DAILY_TASK_DEFS[i]; break; }
    }
    if (!def) return { ok: false, msg: '任务不存在' };
    if (save.dailyTasks.claimed[taskId]) return { ok: false, msg: '该任务奖励已领取' };
    if ((save.dailyTasks.progress[taskId] || 0) < def.target) return { ok: false, msg: '任务尚未完成' };

    save.dailyTasks.claimed[taskId] = true;
    if (def.reward.hints) save.propHints = (save.propHints || 0) + def.reward.hints;
    if (def.reward.magnets) save.propMagnets = (save.propMagnets || 0) + def.reward.magnets;
    if (def.reward.stamina) save.stamina = Math.min(MAX_STAMINA + 2, save.stamina + def.reward.stamina);
    this.storage.persist();
    return { ok: true, msg: '领取成功：' + def.rewardText };
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = EconomySystem;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.EconomySystem = EconomySystem;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
