/**
 * 主应用状态机与渲染循环（v1.0 完整 MVP 版）
 * 全量实现 FR-101 ~ FR-205：
 * - 核心局内（切图洗牌 / 组拖拽交换 / 并查集自动合并 / 4种暂停 / 超时加时 / 通关五倍结算）
 * - 外围系统（体力防刷恢复与补充 / 金币兑换 / 提示+原图+磁铁三道具 / 图鉴与保存壁纸 / 七日签到 / 每日任务 / D6广告频控 / 合规说明）
 */
(function (root) {
  var wxAdapter = (typeof require !== 'undefined') ? require('./platform/wxAdapter') : root.GameModules.wxAdapter;
  var levelsMod = (typeof require !== 'undefined') ? require('./config/levels') : root.GameModules.levels;
  var StorageService = (typeof require !== 'undefined') ? require('./services/StorageService') : root.GameModules.StorageService;
  var EconomySystem = (typeof require !== 'undefined') ? require('./services/EconomySystem') : root.GameModules.EconomySystem;
  var Interfaces = (typeof require !== 'undefined') ? require('./services/Interfaces') : root.GameModules.Interfaces;
  var Analytics = (typeof require !== 'undefined') ? require('./services/Analytics') : root.GameModules.Analytics;
  var AudioService = (typeof require !== 'undefined') ? require('./services/AudioService') : root.GameModules.AudioService;
  var AdService = (typeof require !== 'undefined') ? require('./services/AdService') : root.GameModules.AdService;
  var LevelLoader = (typeof require !== 'undefined') ? require('./core/LevelLoader') : root.GameModules.LevelLoader;
  var TimerSystem = (typeof require !== 'undefined') ? require('./core/TimerSystem') : root.GameModules.TimerSystem;
  var GameBoard = (typeof require !== 'undefined') ? require('./core/GameBoard') : root.GameModules.GameBoard;
  var CanvasUI = (typeof require !== 'undefined') ? require('./ui/CanvasUI') : root.GameModules.CanvasUI;

  // 【提审总开关】已开启正式提审模式（true）：
  // 1. 自动隐藏设置弹窗内的「全关可试玩」「倒计时设为12秒」等开发调试按钮；
  // 2. 强制恢复正式顺序解锁模式；
  // 3. 尚未开通流量主（未填广告位ID）前，不弹出「开发验收壳」，点击看视频直接平滑发放福利确保提审与早期体验零障碍。
  var RELEASE_MODE = true;

  function App() {
    this.sysInfo = wxAdapter.getSystemInfo();
    this.canvas = wxAdapter.createMainCanvas(this.sysInfo);
    this.ctx = this.canvas.getContext('2d');
    this.ui = new CanvasUI();

    this.storage = new StorageService();
    if (RELEASE_MODE && this.storage.getSave().settings) {
      this.storage.getSave().settings.unlockAllPrototype = false;
      this.storage.persist();
    }
    this.economy = new EconomySystem(this.storage);
    this.userIdentity = Interfaces.createLocalUserIdentity(this.storage);
    this.scoreReporter = Interfaces.createLocalScoreReporter(this.storage);
    this.audio = new AudioService();
    this.audio.setEnabled(this.storage.getSave().settings.soundEnabled);
    this.audio.setBgmEnabled(this.storage.getSave().settings.bgmEnabled !== false);
    if (this.audio.setBgmStyle) {
      this.audio.setBgmStyle(this.storage.getSave().settings.bgmStyle || 'A');
    }

    var self = this;
    this.adService = new AdService({
      onOpenMockAd: RELEASE_MODE ? null : function (placement, done) {
        self._openMockAd(placement, done);
      },
      onRewardedCompleted: function () {
        // 每次看完激励视频，自动推进每日任务「观看 2 次激励视频」（FR-204）
        self.economy.recordDailyProgress('ads', 1);
      }
    });

    this.board = new GameBoard(this.audio);
    this.board.onSwapCommitted = function (boardArr, moves, mergeInfo) {
      self._saveRunSnapshot(boardArr, moves);
      // 前 3 关渐进式无压引导：第 1 关首次合并后继续触发第 2 步示范（3连大块），第 2 关第 4 步提醒“原图叠图比对”
      if (self.currentLevel && self.currentLevel.id === 1 && !self._lv1GroupTipShown && mergeInfo && mergeInfo.newMergeCount > 0 && !mergeInfo.isWin) {
        self._lv1GroupTipShown = true;
        self.showToast('太棒了！合并的碎片可整块拖动，再试一步！', 3.0);
        setTimeout(function () {
          if (self.screen === 'game' && self.currentLevel && self.currentLevel.id === 1 && self.board.phase === 'playing') {
            self.board.triggerHint();
          }
        }, 420);
      } else if (self.currentLevel && self.currentLevel.id === 2 && moves === 4 && !self.runProps.freeOriginUsed && mergeInfo && !mergeInfo.isWin) {
        self.showToast('忘了细节？点底部发亮的「原图」免费叠图比对！', 2.8);
      }
    };
    this.board.onIntroEnded = function () {
      if (self.timer) self.timer.resume('intro');
      self._saveRunSnapshot(self.board.board, self.board.moves);
      // 第 1 关固定教学布局：第 1 步直接指向“一拖即合并”的真实相邻配对
      if (self.currentLevel && self.currentLevel.id === 1 && self.board.moves === 0) {
        self.board.triggerHint(1, 3);
        self.showToast('按小手拖动碎片，拼对立刻合并！', 3.0);
      } else if (self.currentLevel && self.currentLevel.id === 3 && self.board.moves === 0) {
        self.showToast('已解锁提示（送 1 次试用）！集 3 朵小红花合成提示卡', 3.0);
      } else if (self.currentLevel && self.currentLevel.specialMode === 'sepia' && self.board.moves === 0) {
        self.showToast('时光显影：拼对即点亮水彩原色！', 2.6);
      } else if (self.currentLevel && self.currentLevel.specialMode === 'lantern' && self.board.moves === 0) {
        self.showToast('夜幕掌灯：拼合碎片点亮灯火！', 2.6);
      } else if (self.board && self.board.getStampSnapshot && self.board.getStampSnapshot().length > 0 && self.board.moves === 0 && self.currentLevel && self.currentLevel.id <= 12) {
        self.showToast('拼合「小红花」碎片，集齐 3 朵合成提示卡！', 2.8);
      } else if (self.currentLevel && self.currentLevel.id === 6 && !self.storage.getSave().magnetTrialUsed) {
        self.showToast('已解锁磁铁，点击底部发亮图标免费试用！', 3.0);
      }

      // 连胜热手红利：连胜 >= 2 关，下一关开局自动飞入拼合 2~3 块碎片（第 1 关教学局除外）
      if (self.currentLevel && self.currentLevel.id > 1 && self.board.moves === 0 && !self._streakBonusAppliedThisRun && self.winStreak >= 2) {
        self._streakBonusAppliedThisRun = true;
        var bonusCount = self.winStreak >= 4 ? 3 : 2;
        var streakNow = self.winStreak;
        self.showToast('🔥 ' + streakNow + ' 连胜热手！开局自动拼合 ' + bonusCount + ' 块碎片', 2.8);
        for (var bi = 0; bi < bonusCount; bi++) {
          (function (stepIdx) {
            setTimeout(function () {
              if (self.screen === 'game' && self.board && self.board.phase === 'playing' && !self._winAwardedThisRun) {
                self.board.triggerMagnet();
              }
            }, 220 + stepIdx * 280);
          })(bi);
        }
      }
    };
    this.board.onStampCollected = function (count) {
      if (count > 0) {
        var flRes = self.storage.addFlowers(count);
        if (flRes.hintsEarned > 0) {
          self.showToast('集齐 3 朵童年小红花！合成 提示卡 +' + flRes.hintsEarned + '！', 2.8);
        } else {
          self.showToast('拾得童年小红花 (' + flRes.progress + '/3)，集满 3 朵合成提示卡！', 2.6);
        }
      }
    };
    this.board.onWin = function () {
      self._handleWin();
    };
    this.board.onSwapRejected = function (reason) {
      if (reason === 'cannot_split_merged_group' || reason === 'overlap_shape_conflict') {
        self.showToast('已拼好的部分不可拆分', 2.0);
      }
    };

    // 页面与局内状态
    this.screen = 'home'; // 'home' | 'game'
    this.winStreak = 0;
    this._streakBonusAppliedThisRun = false;
    this.homePage = this._getFocusHomePage();
    this.homeScrollY = 0;
    this.homeScrollVel = 0;
    this._homeDrag = null;
    this._draggingOriginSlider = false;
    this.originAlpha = 1.0;
    this.currentLevel = null;
    this.currentImg = null;
    this.timer = null;
    this.loadingLevel = false;
    this.loadingInfo = null;

    // 当局道具与广告频控计数（FR-202 & D6）
    this.runProps = {
      freeHintUsed: false,
      freeOriginUsed: false,
      propAdsUsed: 0,
      totalAdsUsed: 0,
      usedPropsList: []
    };

    // 浮层与弹窗状态
    this.subModal = null;          // 'stamina' | 'signin' | 'tasks' | 'shop' | 'gallery' | 'chapters' | 'compliance' | null
    this.chaptersPage = 0;         // 0: 第 1~10 卷 | 1: 第 11~20 卷
    this.galleryThemeId = levelsMod.THEMES[0].id;
    this.galleryPage = 0;
    this.galleryMode = 'chapter';  // 'chapter' | 'collected'
    this.galleryChapterIndex = 0;
    this.galleryPickerOpen = false;
    this.galleryScrollY = 0;
    this.galleryScrollVel = 0;
    this._galleryDrag = null;
    this._returnToGalleryAfterUnlock = false;
    this._adModalOpenedAt = 0;
    this.galleryDetailLevel = null;
    // 开屏复古水彩加载页（实时预览玩家当前所在关卡画作 + 展示游戏特色与健康游戏忠告）
    var initSave = this.storage.getSave();
    var focusLevelId = (initSave.currentRun && initSave.currentRun.levelId)
      ? initSave.currentRun.levelId
      : (initSave.unlockedLevel || 1);
    var splashFocusLv = levelsMod.getLevelById(focusLevelId) || levelsMod.LEVELS[0];
    LevelLoader.loadThumb(splashFocusLv);
    this.splash = {
      active: true,
      elapsed: 0,
      duration: 1.45,
      progress: 0,
      fadeAlpha: 1,
      tipIndex: Math.floor(Math.random() * 3),
      focusLevel: splashFocusLv,
      coverImg: LevelLoader.getThumb(splashFocusLv.thumb) || null
    };
    this.showOriginOverlay = false;
    this.originGhostMode = false; // 方向2：原图支持半透明叠棋盘比对模式
    this.showSettings = false;
    this.showExitConfirm = false;
    this.showTimeout = false;
    this.victoryData = null;
    this.mockAd = null;
    this.toast = null;
    this._winAwardedThisRun = false;
    this._lastTickTime = Date.now();
    this._saveThrottle = 0;
    this._economyTickAccum = 0;

    if (this.storage.wasRepaired) {
      this.showToast('检测到本地存档异常，已安全回退到最近结算点');
    }

    // 升级到“连胜不扣体力”新机制时，若旧存档因旧规则体力为 0，自动补满 5 点方便继续试玩
    var curSave = this.storage.getSave();
    if (!curSave.staminaRuleV2) {
      curSave.staminaRuleV2 = true;
      if (curSave.stamina < 5) curSave.stamina = 5;
      this.storage.persist();
    }

    this._bindLifecycle();
    this._bindInput();
    if (wxAdapter.initShareMenu) wxAdapter.initShareMenu();
    if (wxAdapter.preloadGameRecommend) wxAdapter.preloadGameRecommend();
    this._scrollToLevel(focusLevelId);
    this._preloadHomeThumbnails();
    this.adService.setBannerVisible(true, this.sysInfo);
    Analytics.track('session_start', { userId: this.userIdentity.getUserId(), version: 'v1.0.0' });
  }

  App.prototype._scrollToLevel = function (levelId) {
    var lvIdx = Math.max(0, Math.min(levelsMod.LEVELS.length - 1, (levelId || 1) - 1));
    var chIdx = Math.floor(lvIdx / 10);
    var inCh = lvIdx % 10;
    var CHAPTER_BLOCK_H = 1322;
    var CHAPTER_HEADER_H = 42;
    var CARD_PITCH = 128;
    var targetY = chIdx * CHAPTER_BLOCK_H + (inCh === 0 ? 0 : (CHAPTER_HEADER_H + inCh * CARD_PITCH - 48));
    var maxY = (this.ui && this.ui.feedViewport) ? this.ui.feedViewport.maxScrollY : (20 * CHAPTER_BLOCK_H);
    this.homeScrollY = Math.max(0, Math.min(maxY, targetY));
    this.homeScrollVel = 0;
    this.homePage = Math.floor(lvIdx / 4);
    this._preloadHomeThumbnails();
  };

  App.prototype._getFocusHomePage = function () {
    var save = this.storage.getSave();
    var focusId = (save.currentRun && save.currentRun.levelId) ? save.currentRun.levelId : (save.unlockedLevel || 1);
    var totalPages = Math.max(1, Math.ceil(levelsMod.LEVELS.length / 4));
    var page = Math.floor(Math.max(0, focusId - 1) / 4);
    return Math.min(totalPages - 1, page);
  };

  App.prototype._preloadHomeThumbnails = function () {
    var pageSize = 4;
    var levels = levelsMod.LEVELS;
    var page = this.homePage || 0;

    // 1. 优先加载当前页 4 张缩略图，以及紧邻的前后各 1 页（共 12 张），不暴力并发 100 张抢占主线程与分包通道
    var pageStart = page * pageSize;
    var pkgsToPreload = {};
    for (var i = pageStart; i < pageStart + pageSize && i < levels.length; i++) {
      LevelLoader.loadThumb(levels[i]);
      if (levels[i].subpackage) pkgsToPreload[levels[i].subpackage] = true;
    }

    var nearStart = Math.max(0, (page - 1) * pageSize);
    var nearEnd = Math.min(levels.length, (page + 2) * pageSize);
    for (var j = nearStart; j < nearEnd; j++) {
      if (j < pageStart || j >= pageStart + pageSize) {
        LevelLoader.loadThumb(levels[j]);
      }
    }

    // 2. 静默预热当前页涉及的分包（翻到 51-75 关页自动预热 pkg_levels_4，翻到 76-100 关自动预热 pkg_levels_5）
    var pkgKeys = Object.keys(pkgsToPreload);
    for (var k = 0; k < pkgKeys.length; k++) {
      LevelLoader.preloadSubpackages(pkgKeys[k]);
    }
    if (!this._subpackageReady) {
      this._subpackageReady = true;
      LevelLoader.preloadSubpackages('pkg_levels_1');
    }
  };

  App.prototype._preloadGalleryChapterThumbs = function (chIndex) {
    var ch = levelsMod.CHAPTERS[chIndex || 0];
    if (!ch) return;
    var levels = levelsMod.LEVELS;
    for (var i = 0; i < levels.length; i++) {
      var lv = levels[i];
      if (lv.chapterId === ch.id || (lv.id >= ch.startLevel && lv.id <= ch.endLevel)) {
        LevelLoader.loadThumb(lv);
      }
    }
  };

  App.prototype._getCollectedLevelIds = function () {
    var save = this.storage.getSave();
    var starsMap = (save && save.stars) || {};
    var unlockAll = !!(save && save.settings && save.settings.unlockAllPrototype);
    var ids = [];
    for (var i = 0; i < levelsMod.LEVELS.length; i++) {
      var lv = levelsMod.LEVELS[i];
      if ((starsMap[lv.id] || 0) > 0 || unlockAll) {
        ids.push(lv.id);
      }
    }
    return ids;
  };

  App.prototype.showToast = function (text, duration) {
    this.toast = { text: text, timer: duration || 2.3 };
  };

  App.prototype._bindLifecycle = function () {
    var self = this;
    wxAdapter.onHide(function () {
      self.audio.pauseBgm('background');
      if (self.screen === 'game' && self.timer) {
        self.board.cancelDrag();
        self.timer.pause('background');
        self._saveRunSnapshot(self.board.board, self.board.moves);
      }
    });
    wxAdapter.onShow(function () {
      var now = Date.now();
      self._lastTickTime = now;
      self.audio.resumeBgm('background');
      self.economy.onAppResumeFromBackground(now);
      if (self.screen === 'game' && self.timer) {
        self.timer.resume('background');
      }
    });
  };

  App.prototype._bindInput = function () {
    var self = this;
    var activeOnBoard = false;

    wxAdapter.bindPointerEvents(this.canvas, {
      onStart: function (px, py) {
        self.audio.unlockOnUserGesture();

        // 1. 原图遮罩内的透明度滑块拖动优先拦截
        if (self.showOriginOverlay && self.ui.originSliderRect) {
          var sr = self.ui.originSliderRect;
          if (px >= sr.x && px <= sr.x + sr.w && py >= sr.y && py <= sr.y + sr.h) {
            self._draggingOriginSlider = true;
            self.originAlpha = Math.max(0, Math.min(1, (px - sr.trackX) / Math.max(1, sr.trackW)));
            activeOnBoard = false;
            return;
          }
        }

        // 2. 首页 Feed 流上下滑动支持（先记录起点，若位移 < 8px 则在松手时正常触发点击）
        if (self.screen === 'home' && !self._hasModalOpen()) {
          var fv = self.ui.feedViewport;
          if (fv && py >= fv.top && py <= fv.bottom && px >= 54) {
            self._homeDrag = {
              startX: px,
              startY: py,
              lastY: py,
              moved: false,
              lastTs: Date.now()
            };
            self.homeScrollVel = 0;
            activeOnBoard = false;
            return;
          }
        }

        // 2.5 图鉴画册纵向滚动支持
        if (self.subModal === 'gallery' && !self.galleryDetailLevel && !self.loadingInfo && !self.mockAd && !self.showSettings) {
          var gv = self.ui.galleryViewport;
          if (gv && py >= gv.top && py <= gv.bottom && px >= gv.x && px <= gv.x + gv.w) {
            self._galleryDrag = {
              startX: px,
              startY: py,
              lastY: py,
              moved: false,
              lastTs: Date.now()
            };
            self.galleryScrollVel = 0;
            activeOnBoard = false;
            return;
          }
        }

        if (self._hasModalOpen() || self.screen !== 'game') {
          activeOnBoard = false;
          var hit = self.ui.hitTest(px, py);
          if (hit) self._handleUIAction(hit);
          return;
        }

        var hudHit = self.ui.hitTest(px, py);
        if (hudHit) {
          activeOnBoard = false;
          self._handleUIAction(hudHit);
          return;
        }

        activeOnBoard = self.board.handlePointerDown(px, py);
      },
      onMove: function (px, py) {
        if (self._draggingOriginSlider && self.ui.originSliderRect) {
          var sr = self.ui.originSliderRect;
          self.originAlpha = Math.max(0, Math.min(1, (px - sr.trackX) / Math.max(1, sr.trackW)));
          return;
        }
        if (self._homeDrag) {
          var dy = py - self._homeDrag.lastY;
          if (!self._homeDrag.moved && Math.abs(py - self._homeDrag.startY) >= 8) {
            self._homeDrag.moved = true;
          }
          if (self._homeDrag.moved) {
            var fv = self.ui.feedViewport;
            var maxY = fv ? fv.maxScrollY : 25000;
            self.homeScrollY = Math.max(0, Math.min(maxY, self.homeScrollY - dy));
            var nowTs = Date.now();
            var dtMs = Math.max(8, nowTs - self._homeDrag.lastTs);
            self.homeScrollVel = (-dy / dtMs) * 1000;
            self._homeDrag.lastTs = nowTs;
          }
          self._homeDrag.lastY = py;
          return;
        }
        if (self._galleryDrag) {
          var gdy = py - self._galleryDrag.lastY;
          if (!self._galleryDrag.moved && Math.abs(py - self._galleryDrag.startY) >= 8) {
            self._galleryDrag.moved = true;
          }
          if (self._galleryDrag.moved) {
            var gv = self.ui.galleryViewport;
            var gMaxY = gv ? gv.maxScrollY : 0;
            self.galleryScrollY = Math.max(0, Math.min(gMaxY, self.galleryScrollY - gdy));
            var gNow = Date.now();
            var gDt = Math.max(8, gNow - self._galleryDrag.lastTs);
            self.galleryScrollVel = (-gdy / gDt) * 1000;
            self._galleryDrag.lastTs = gNow;
          }
          self._galleryDrag.lastY = py;
          return;
        }
        if (activeOnBoard) {
          self.board.handlePointerMove(px, py);
        }
      },
      onEnd: function (px, py) {
        if (self._draggingOriginSlider) {
          self._draggingOriginSlider = false;
          return;
        }
        if (self._homeDrag) {
          var wasMoved = self._homeDrag.moved;
          self._homeDrag = null;
          if (!wasMoved) {
            var tapHit = self.ui.hitTest(px, py);
            if (tapHit) self._handleUIAction(tapHit);
          }
          return;
        }
        if (self._galleryDrag) {
          var gMoved = self._galleryDrag.moved;
          self._galleryDrag = null;
          if (!gMoved) {
            var gHit = self.ui.hitTest(px, py);
            if (gHit) self._handleUIAction(gHit);
          }
          return;
        }
        if (activeOnBoard) {
          self.board.handlePointerUp(px, py);
          activeOnBoard = false;
        }
      },
      onCancel: function () {
        self._draggingOriginSlider = false;
        self._homeDrag = null;
        self._galleryDrag = null;
        if (activeOnBoard) {
          self.board.cancelDrag();
          activeOnBoard = false;
        }
      }
    });

    // 桌面浏览器滚轮支持（主页路线图 & 图鉴画册）
    if (this.canvas && typeof this.canvas.addEventListener === 'function') {
      this.canvas.addEventListener('wheel', function (evt) {
        if (self.subModal === 'gallery' && !self.galleryDetailLevel && self.ui.galleryViewport) {
          evt.preventDefault();
          var gMax = self.ui.galleryViewport.maxScrollY || 0;
          self.galleryScrollY = Math.max(0, Math.min(gMax, self.galleryScrollY + (evt.deltaY || 0) * 0.8));
          self.galleryScrollVel = 0;
        } else if (self.screen === 'home' && !self._hasModalOpen() && self.ui.feedViewport) {
          evt.preventDefault();
          var fMax = self.ui.feedViewport.maxScrollY || 0;
          self.homeScrollY = Math.max(0, Math.min(fMax, self.homeScrollY + (evt.deltaY || 0) * 0.8));
          self.homeScrollVel = 0;
        }
      }, { passive: false });
    }
  };

  App.prototype._hasModalOpen = function () {
    return !!(
      (this.splash && this.splash.active) ||
      this.loadingInfo ||
      this.mockAd ||
      this.galleryDetailLevel ||
      this.showOriginOverlay ||
      this.showSettings ||
      this.showExitConfirm ||
      this.subModal ||
      this.showTimeout ||
      this.victoryData
    );
  };

  App.prototype._openMockAd = function (placement, done) {
    if (this.timer) this.timer.pause('ad');
    this.audio.pauseBgm('ad');
    this.mockAd = {
      placement: placement,
      remainingSec: 2.2,
      callback: done
    };
  };

  App.prototype._finishMockAd = function (result) {
    if (!this.mockAd) return;
    var cb = this.mockAd.callback;
    this.mockAd = null;
    if (this.timer) this.timer.resume('ad');
    this.audio.resumeBgm('ad');
    if (typeof cb === 'function') cb(result);
  };

  App.prototype._recordUsedProp = function (propName) {
    if (this.runProps.usedPropsList.indexOf(propName) < 0) {
      this.runProps.usedPropsList.push(propName);
    }
  };

  App.prototype._rollStampTiles = function (lv) {
    if (!lv || lv.id <= 2) return [];
    var hasFlower = false;
    if (lv.id === 3 || lv.id === 6 || lv.id === 11) {
      hasFlower = true; // 前期示范关保底藏 1 朵童年小红花，方便新手认识
    } else if (Math.random() < 0.25) {
      hasFlower = true; // 后续关卡 25% 概率出现，严格每局最多 1 朵，保持稀缺惊喜感
    }
    if (!hasFlower) return [];
    var n = lv.rows * lv.cols;
    return [Math.floor(Math.random() * n)];
  };

  App.prototype.startLevel = function (levelId, resumeRun, isRetryAfterFail) {
    if (this.loadingLevel) return;
    var lv = levelsMod.getLevelById(levelId);
    if (!lv) return;

    var useSaved = !!(
      resumeRun &&
      resumeRun.levelId === lv.id &&
      Array.isArray(resumeRun.board) &&
      resumeRun.board.length === lv.rows * lv.cols &&
      (typeof resumeRun.remainingSec !== 'number' || resumeRun.remainingSec > 0)
    );
    if (resumeRun && resumeRun.levelId === lv.id && typeof resumeRun.remainingSec === 'number' && resumeRun.remainingSec <= 0) {
      this.storage.clearCurrentRun();
    }

    // 连胜免扣体力机制：正常进关/下一关只需当前有体力即可（通关不扣）；
    // 只有超时放弃重开或拼到一半主动重洗时（isRetryAfterFail = true）才扣除 1 点体力
    if (!useSaved) {
      if (isRetryAfterFail) {
        this.economy.consumeStaminaOnFail(lv.id);
      }
      var stamRes = this.economy.canEnterLevel(lv.id);
      if (!stamRes.ok) {
        this.subModal = 'stamina';
        this.showToast('体力已耗尽，看视频或完成每日任务可补充');
        return;
      }
    }

    var self = this;
    var needLoadingTip = !LevelLoader.isLevelImageCached(lv);
    this.loadingLevel = true;
    this.loadingInfo = needLoadingTip ? { text: '正在展开第 ' + lv.id + ' 关《' + lv.name + '》…' } : null;
    LevelLoader.loadLevelImage(lv).then(function (img) {
      self.loadingLevel = false;
      self.loadingInfo = null;
      self.currentLevel = lv;
      self.currentImg = img;
      self.screen = 'game';
      self.adService.setBannerVisible(false, self.sysInfo);
      self.subModal = null;
      self.galleryDetailLevel = null;
      self.showOriginOverlay = false;
      self.showSettings = false;
      self.showExitConfirm = false;
      self.showTimeout = false;
      self.victoryData = null;
      self._winAwardedThisRun = false;

      // 顺手预热下一关的分包（跨分包边界也能无缝秒进）
      var nextLvForPreload = levelsMod.getLevelById(lv.id + 1);
      if (nextLvForPreload && nextLvForPreload.subpackage) {
        LevelLoader.preloadSubpackages(nextLvForPreload.subpackage);
      }

      var initBoard = useSaved
        ? resumeRun.board.slice()
        : (lv.id === 1 && LevelLoader.getTutorialBoardLevel1 ? LevelLoader.getTutorialBoardLevel1() : LevelLoader.shuffleBoard(lv.rows, lv.cols));
      if (!useSaved && lv.id === 1) {
        self._lv1GroupTipShown = false;
      }
      var remSec = useSaved ? resumeRun.remainingSec : lv.timeSec;
      var usedAdd = useSaved ? (resumeRun.usedAddTime || 0) : 0;
      var totalAddedSec = useSaved ? (resumeRun.totalAddedSec || (usedAdd * 35)) : 0;
      var initMoves = useSaved ? (resumeRun.moves || 0) : 0;

      self.runProps = {
        freeHintUsed: useSaved ? !!resumeRun.freeHintUsed : false,
        freeOriginUsed: useSaved ? !!resumeRun.freeOriginUsed : false,
        propAdsUsed: useSaved ? (resumeRun.propAdsUsed || 0) : 0,
        totalAdsUsed: useSaved ? (resumeRun.totalAdsUsed || 0) : 0,
        usedPropsList: (useSaved && Array.isArray(resumeRun.usedProps)) ? resumeRun.usedProps.slice() : []
      };

      self.timer = new TimerSystem(lv.timeSec, remSec, usedAdd, totalAddedSec);
      self.timer.onLastTenTick = function () {
        self.audio.playTick();
        wxAdapter.vibrateShort('light');
      };
      self.timer.onTimeout = function () {
        self._handleTimeout();
      };

      var stampTiles = useSaved
        ? (Array.isArray(resumeRun.stampTiles) ? resumeRun.stampTiles : [])
        : self._rollStampTiles(lv);

      // 全关卡统一取消“我记住了”前置弹窗，进关直接见棋盘
      var skipIntro = true;
      self._streakBonusAppliedThisRun = !!useSaved;
      self.board.setup(img, lv.rows, lv.cols, initBoard, skipIntro, initMoves, {
        levelId: lv.id,
        specialMode: lv.specialMode,
        stampTiles: stampTiles
      });
      if (!useSaved && self.audio && self.audio.playChapterAmbience) {
        self.audio.playChapterAmbience(lv.chapterIndex);
      }
      if (!skipIntro) {
        self.timer.pause('intro');
      } else if (useSaved) {
        self.showToast('已恢复上次拼图进度');
      }

      if (useSaved && remSec <= 0) {
        self._handleTimeout();
      } else {
        self._saveRunSnapshot(self.board.board, self.board.moves);
      }

      Analytics.track('level_enter', { level_id: lv.id, levelId: lv.id, resumed: useSaved, rows: lv.rows, cols: lv.cols });
    }).catch(function () {
      self.loadingLevel = false;
      self.loadingInfo = null;
      self.showToast('分包或画作加载超时，请点击重试');
      self.screen = 'home';
      self.adService.setBannerVisible(true, self.sysInfo);
    });
  };

  App.prototype._saveRunSnapshot = function (boardArr, moves) {
    if (!this.currentLevel || !this.timer || this._winAwardedThisRun) return;
    this.storage.saveCurrentRun({
      levelId: this.currentLevel.id,
      board: boardArr.slice(),
      rows: this.currentLevel.rows,
      cols: this.currentLevel.cols,
      remainingSec: Number(this.timer.remainingSec.toFixed(2)),
      totalSec: this.currentLevel.timeSec,
      usedAddTime: this.timer.usedAddTime,
      totalAddedSec: this.timer.totalAddedSec || 0,
      moves: moves,
      freeHintUsed: this.runProps.freeHintUsed,
      freeOriginUsed: this.runProps.freeOriginUsed,
      propAdsUsed: this.runProps.propAdsUsed,
      totalAdsUsed: this.runProps.totalAdsUsed,
      usedProps: this.runProps.usedPropsList.slice(),
      stampTiles: this.board ? this.board.getStampSnapshot() : []
    });
  };

  App.prototype._canTriggerLevelAd = function () {
    // 取消单局道具/续命视频人为上限：只要玩家愿意看视频推进度，始终放行
    return !!this.currentLevel;
  };

  App.prototype._isHintUnlocked = function () {
    // 提前至第 1 关解锁，但首次注册仅送 1 次免费体验
    return !!this.currentLevel;
  };

  App.prototype._isMagnetUnlocked = function () {
    // 提前至第 1 关解锁，但首次注册仅送 1 次免费体验
    return !!this.currentLevel;
  };

  App.prototype._handlePropHint = function () {
    if (this.board.phase !== 'playing') return;
    if (!this._isHintUnlocked()) {
      this.showToast('「提示」道具将在第 3 关解锁，前 2 关试试自己拼吧！');
      return;
    }
    var save = this.storage.getSave();
    var self = this;

    // 1. 第 3 关首次解锁赠送 1 次免费试用（此后优先消耗提示卡库存，用完看视频）
    if (!save.hintTrialUsed) {
      if (this.board.triggerHint()) {
        save.hintTrialUsed = true;
        this.storage.persist();
        this.runProps.freeHintUsed = true;
        this._recordUsedProp('hint');
        this.economy.recordDailyProgress('hints', 1);
        this._saveRunSnapshot(this.board.board, this.board.moves);
        Analytics.track('prop_use', { prop: 'hint', free: true, source: 'first_trial' });
        this.showToast('免费试用提示成功！按小手拖动即可合并');
      }
      return;
    }

    // 2. 消耗签到/任务/小红花合成/分享获得的提示卡库存
    if (save.propHints > 0) {
      if (this.board.triggerHint()) {
        save.propHints -= 1;
        this.storage.persist();
        this._recordUsedProp('hint');
        this.economy.recordDailyProgress('hints', 1);
        this._saveRunSnapshot(this.board.board, this.board.moves);
        Analytics.track('prop_use', { prop: 'hint', free: true, source: 'stock' });
        this.showToast('已使用 1 张提示卡（剩余 ' + save.propHints + ' 张）');
      }
      return;
    }

    // 3. 看激励视频
    if (!this._canTriggerLevelAd(true)) return;
    this.adService.showRewarded('prop_hint').then(function (res) {
      if (res.rewarded) {
        self.runProps.propAdsUsed += 1;
        self.runProps.totalAdsUsed += 1;
        self.board.triggerHint();
        self._recordUsedProp('hint');
        self.economy.recordDailyProgress('hints', 1);
        self._saveRunSnapshot(self.board.board, self.board.moves);
        Analytics.track('prop_use', { prop: 'hint', free: false, source: 'ad' });
      } else if (res.reason === 'no_inventory') {
        self.showToast('当前暂无广告库存，请稍后再试');
      } else if (res.reason === 'closed_early') {
        self.showToast('未完整观看视频，未触发提示');
      }
    });
  };

  App.prototype._handlePropOrigin = function () {
    if (this.board.phase !== 'playing') return;
    var self = this;

    // 仅第 1 关赠送 1 次免费原图对比，第 2 关起直接走激励视频
    if (this.currentLevel && this.currentLevel.id === 1 && !this.runProps.freeOriginUsed) {
      this.runProps.freeOriginUsed = true;
      this.board.cancelDrag();
      this.originAlpha = 1.0;
      this.showOriginOverlay = true;
      if (this.timer) this.timer.pause('preview');
      this._recordUsedProp('origin');
      this._saveRunSnapshot(this.board.board, this.board.moves);
      Analytics.track('prop_use', { prop: 'origin', free: true });
      return;
    }

    if (!this._canTriggerLevelAd(true)) return;
    this.adService.showRewarded('prop_origin').then(function (res) {
      if (res.rewarded) {
        self.runProps.propAdsUsed += 1;
        self.runProps.totalAdsUsed += 1;
        self.board.cancelDrag();
        self.originAlpha = 1.0;
        self.showOriginOverlay = true;
        if (self.timer) self.timer.pause('preview');
        self._recordUsedProp('origin');
        self._saveRunSnapshot(self.board.board, self.board.moves);
        Analytics.track('prop_use', { prop: 'origin', free: false });
      } else if (res.reason === 'no_inventory') {
        self.showToast('当前暂无广告库存，请稍后再试');
      } else if (res.reason === 'closed_early') {
        self.showToast('未完整观看视频，无法查看原图');
      }
    });
  };

  App.prototype._handlePropMagnet = function () {
    if (this.board.phase !== 'playing') return;
    if (!this._isMagnetUnlocked()) {
      this.showToast('「磁铁」道具将在第 6 关解锁并赠送 1 次免费试用！');
      return;
    }
    var save = this.storage.getSave();
    // 方向3：第 6 关起首次使用磁铁免费试用 1 次，体验爽感后优先消耗金币兑换库存，再转广告
    if (!save.magnetTrialUsed) {
      save.magnetTrialUsed = true;
      this.storage.persist();
      this._recordUsedProp('magnet');
      this.board.triggerMagnet();
      Analytics.track('prop_use', { prop: 'magnet', free: true, source: 'first_trial' });
      this.showToast('免费试用磁铁成功！自动归位 1 块碎片');
      return;
    }

    if ((save.propMagnets || 0) > 0) {
      save.propMagnets -= 1;
      this.storage.persist();
      this._recordUsedProp('magnet');
      this.board.triggerMagnet();
      Analytics.track('prop_use', { prop: 'magnet', free: false, source: 'stock' });
      this.showToast('已消耗 1 个磁铁库存，剩余 ×' + save.propMagnets);
      return;
    }

    if (!this._canTriggerLevelAd(true)) return;
    var self = this;

    this.adService.showRewarded('prop_magnet').then(function (res) {
      if (res.rewarded) {
        self.runProps.propAdsUsed += 1;
        self.runProps.totalAdsUsed += 1;
        self._recordUsedProp('magnet');
        self.board.triggerMagnet();
        Analytics.track('prop_use', { prop: 'magnet', free: false });
        self.showToast('磁铁已自动将 1 块碎片归位！');
      } else if (res.reason === 'no_inventory') {
        self.showToast('当前暂无广告库存，请稍后再试');
      } else if (res.reason === 'closed_early') {
        self.showToast('未完整观看视频，未发动磁铁');
      }
    });
  };

  App.prototype._handleTimeout = function () {
    if (this._winAwardedThisRun) return;
    this.winStreak = 0;
    this.board.cancelDrag();
    this.board.interactive = false;
    this.showTimeout = true;
    this._adModalOpenedAt = Date.now();
    this.audio.playTimeout();
    this._saveRunSnapshot(this.board.board, this.board.moves);
    var timeoutPct = (this.board && this.board.merge) ? Math.round(this.board.merge.getCompletionRatio() * 100) : 0;
    Analytics.track('level_timeout', {
      level_id: this.currentLevel.id,
      levelId: this.currentLevel.id,
      progress_pct: timeoutPct,
      moves: this.board.moves,
      usedAddTime: this.timer.usedAddTime
    });
  };

  App.prototype._handleWin = function () {
    if (this._winAwardedThisRun) return;
    this._winAwardedThisRun = true;

    this.timer.pause('win');
    this.showOriginOverlay = false;
    this.originGhostMode = false; // 方向2：原图支持半透明叠棋盘比对模式
    this.showSettings = false;
    this.subModal = null;
    this.showTimeout = false;

    var lv = this.currentLevel;
    var stars = this.timer.getStars();
    var timeUsedSec = this.timer.getTimeUsedSec();
    var remainingSec = Math.round(this.timer.remainingSec);
    var maxLevelId = levelsMod.LEVELS[levelsMod.LEVELS.length - 1].id;

    var recInfo = this.storage.recordWin(lv.id, stars, timeUsedSec, this.board.moves, maxLevelId) || {};
    this.economy.recordDailyProgress('wins', 1);
    this.scoreReporter.report({
      levelId: lv.id,
      timeUsedSec: timeUsedSec,
      moves: this.board.moves,
      usedProps: this.runProps.usedPropsList.slice(),
      finishedAt: Date.now()
    });

    Analytics.track('level_pass', {
      level_id: lv.id,
      levelId: lv.id,
      time_sec: timeUsedSec,
      timeUsedSec: timeUsedSec,
      moves: this.board.moves,
      used_props: this.runProps.usedPropsList.join(','),
      used_any_prop: this.runProps.usedPropsList.length > 0,
      remainingSec: remainingSec,
      moves: this.board.moves,
      stars: stars
    });

    this.board.spawnCoinRain(this.sysInfo.width);

    this.winStreak = (this.winStreak || 0) + 1;
    var saveNow = this.storage.getSave();
    var chapterCleared = 0;
    var chapterTotal = 0;
    for (var ci = 0; ci < levelsMod.LEVELS.length; ci++) {
      var clv = levelsMod.LEVELS[ci];
      if (clv.chapterId === lv.chapterId) {
        chapterTotal++;
        if (saveNow.stars && saveNow.stars[clv.id] > 0) {
          chapterCleared++;
        }
      }
    }

    var nextLv = levelsMod.getLevelById(lv.id + 1);
    var curStreak = this.winStreak;
    var nextStreakBonus = curStreak >= 4 ? 3 : (curStreak >= 2 ? 2 : 0);
    var self = this;
    setTimeout(function () {
      if (self.screen !== 'game' || !self._winAwardedThisRun) return;
      self.victoryData = {
        stage: 'story', // 先展示拍立得怀旧故事明信片，点击后进入战绩与补给结算
        levelId: lv.id,
        isHard: !!lv.hard,
        stars: stars,
        timeUsedSec: timeUsedSec,
        remainingSec: remainingSec,
        moves: self.board.moves,
        isNewTimeBest: !!recInfo.isNewTimeBest,
        isNewMovesBest: !!recInfo.isNewMovesBest,
        bestTimeSec: recInfo.bestTimeSec || timeUsedSec,
        bestMoves: recInfo.bestMoves || self.board.moves,
        bonusPropsClaimed: false,
        nextLevelId: nextLv ? nextLv.id : null,
        nextLevelName: nextLv ? nextLv.name : '',
        nextLevelGrid: nextLv ? (nextLv.rows + '×' + nextLv.cols) : '',
        chapterName: lv.chapterName || '',
        chapterCleared: chapterCleared,
        chapterTotal: chapterTotal || 10,
        winStreak: curStreak,
        nextStreakBonus: nextStreakBonus
      };
    }, 600);
  };

  App.prototype._openGameRecommend = function () {
    var self = this;
    if (!wxAdapter.showGameRecommend) return;
    wxAdapter.showGameRecommend(function (isRec) {
      if (isRec) {
        self.storage.getSave().hasRecommended = true;
        self.storage.persist();
        self.showToast('感谢你的推荐！祝你找回更多童年好时光');
      }
    });
  };

  App.prototype._onCloseVictoryAndCheckInterstitial = function (completedLevelId) {
    // 若玩家尚未推荐过，仅在第 3 关及之后每 20 关（20/40/60...）通关后温和拉起一次微信官方推荐组件
    var save = this.storage.getSave();
    if (!save.hasRecommended && (completedLevelId === 3 || (completedLevelId >= 20 && completedLevelId % 20 === 0))) {
      this._openGameRecommend();
    }
    // 严格遵守 FR-106 & D6：结算弹窗关闭后才允许插屏，且第 11 关起每完成 3 关最多 1 次
    this.adService.tryShowInterstitial(completedLevelId, this.storage);
  };

  App.prototype._handleUIAction = function (hit) {
    var id = hit.id;
    if (id === 'modal_backdrop') return;

    // 激励视频弹窗弹出后前 0.8 秒内屏蔽广告按钮点击，防止拖拽松手惯性误触
    var adProtectedActions = {
      timeout_add_time: true,
      timeout_add_time_2x: true,
      victory_bonus_props: true,
      confirm_unlock_level: true,
      stamina_by_ad: true,
      claim_signin_double: true
    };
    if (adProtectedActions[id] && this._adModalOpenedAt && (Date.now() - this._adModalOpenedAt) < 800) {
      return;
    }

    this.audio.playClick();
    var self = this;

    switch (id) {
      case 'start_level': {
        var targetId = hit.data.levelId;
        var savedRun = this.storage.getSave().currentRun;
        var canResume = savedRun && savedRun.levelId === targetId;
        this.startLevel(targetId, canResume ? savedRun : null, false);
        break;
      }
      case 'locked_level': {
        wxAdapter.vibrateShort('light');
        var lockedLv = hit.data && hit.data.levelId ? levelsMod.getLevelById(hit.data.levelId) : null;
        if (lockedLv) {
          LevelLoader.loadThumb(lockedLv);
          this.unlockLevelTarget = lockedLv;
          this.subModal = 'unlock_level';
        }
        break;
      }
      case 'confirm_unlock_level': {
        var ulvId = hit.data && hit.data.levelId;
        if (!ulvId) break;
        this.adService.showRewarded('unlock_level').then(function (res) {
          if (res.rewarded) {
            var uRes = self.economy.unlockLevelByAd(ulvId);
            self.subModal = null;
            self.unlockLevelTarget = null;
            if (uRes.ok) {
              self.showToast(uRes.msg);
              self.startLevel(ulvId, null, false);
            }
          } else if (res.reason === 'no_inventory') {
            self.showToast('当前暂无广告库存，请稍后再试');
          } else if (res.reason === 'closed_early') {
            self.showToast('未完整观看视频，未解锁该关卡');
          }
        });
        break;
      }
      case 'resume_run': {
        var run = this.storage.getSave().currentRun;
        if (run) this.startLevel(run.levelId, run, false);
        break;
      }
      case 'page_prev_5':
        this.homePage = Math.max(0, this.homePage - 5);
        this._preloadHomeThumbnails();
        break;
      case 'page_prev':
        this.homePage = Math.max(0, this.homePage - 1);
        this._preloadHomeThumbnails();
        break;
      case 'page_next': {
        var maxPage = Math.max(0, Math.ceil(levelsMod.LEVELS.length / 4) - 1);
        this.homePage = Math.min(maxPage, this.homePage + 1);
        this._preloadHomeThumbnails();
        break;
      }
      case 'page_next_5': {
        var maxPage5 = Math.max(0, Math.ceil(levelsMod.LEVELS.length / 4) - 1);
        this.homePage = Math.min(maxPage5, this.homePage + 5);
        this._preloadHomeThumbnails();
        break;
      }
      case 'open_stamina':
        this.subModal = 'stamina';
        break;
      case 'open_signin':
        this.subModal = 'signin';
        break;
      case 'open_tasks':
        this.subModal = 'tasks';
        break;
      case 'open_stats':
        this.subModal = 'stats';
        break;
      case 'open_chapters':
        this.chaptersPage = this.homePage >= 25 ? 1 : 0;
        this.subModal = 'chapters';
        break;
      case 'chapters_set_page':
        this.chaptersPage = hit.data && hit.data.page ? 1 : 0;
        break;
      case 'chapter_page': {
        var maxChP = Math.max(0, Math.ceil(levelsMod.CHAPTERS.length / 10) - 1);
        var dir = (hit.data && hit.data.dir) || 0;
        this.chaptersPage = Math.max(0, Math.min(maxChP, (this.chaptersPage || 0) + dir));
        break;
      }
      case 'scroll_to_current':
        this._scrollToLevel((hit.data && hit.data.levelId) || this.storage.getSave().unlockedLevel || 1);
        break;
      case 'dismiss_add_tip': {
        var tipSave = this.storage.getSave();
        tipSave.addMyMiniTipDismissed = true;
        this.storage.persist();
        break;
      }
      case 'jump_chapter': {
        var jch = levelsMod.getChapterById(hit.data.chapterId);
        if (jch) {
          this._scrollToLevel(jch.startLevel);
          this.subModal = null;
          this.showToast('已定位到第 ' + jch.index + ' 卷《' + jch.name + '》');
        }
        break;
      }
      case 'unlock_chapter': {
        var targetChId = hit.data && hit.data.chapterId;
        this.adService.showRewarded('unlock_chapter').then(function (res) {
          if (res.rewarded) {
            var uchRes = self.economy.unlockChapterByAd(targetChId);
            self.showToast(uchRes.msg);
            if (uchRes.ok && uchRes.chapter) {
              self._scrollToLevel(uchRes.chapter.startLevel);
              self.subModal = null;
            }
          } else if (res.reason === 'no_inventory') {
            self.showToast('当前暂无广告库存，请稍后再试');
          } else if (res.reason === 'closed_early') {
            self.showToast('未完整观看视频，未解锁该卷');
          }
        });
        break;
      }
      case 'open_gallery': {
        if (this.subModal !== 'gallery') {
          var gSave = this.storage.getSave();
          var gFocusId = (gSave.currentRun && gSave.currentRun.levelId) ? gSave.currentRun.levelId : (gSave.unlockedLevel || 1);
          var gCh = levelsMod.getChapterForLevel(gFocusId);
          this.galleryChapterIndex = gCh ? Math.max(0, gCh.index - 1) : 0;
          this.galleryScrollY = 0;
          this.galleryScrollVel = 0;
          this.galleryPickerOpen = false;
        }
        this._returnToGalleryAfterUnlock = false;
        this.subModal = 'gallery';
        this._preloadGalleryChapterThumbs(this.galleryChapterIndex);
        break;
      }
      case 'switch_home_tab':
        this.subModal = null;
        this.galleryPickerOpen = false;
        this._returnToGalleryAfterUnlock = false;
        break;
      case 'open_compliance':
        this.subModal = 'compliance';
        break;
      case 'open_recommend':
        this._openGameRecommend();
        break;
      case 'close_submodal':
        if (this.subModal === 'unlock_level' && this._returnToGalleryAfterUnlock) {
          this._returnToGalleryAfterUnlock = false;
          this.unlockLevelTarget = null;
          this.subModal = 'gallery';
        } else {
          this.subModal = null;
          this.galleryPickerOpen = false;
          this._returnToGalleryAfterUnlock = false;
        }
        break;
      case 'stamina_by_ad':
        if (!this.economy.canRefillStaminaByAd()) {
          this.showToast('今日看视频补充体力已达上限');
          return;
        }
        this.adService.showRewarded('stamina_refill').then(function (res) {
          if (res.rewarded) {
            self.economy.grantStaminaByAd();
            self.showToast('体力补充成功，体力 +3！');
          } else if (res.reason === 'no_inventory') {
            self.showToast('当前暂无广告库存，请稍后再试');
          } else if (res.reason === 'closed_early') {
            self.showToast('未完整观看视频，未发放体力');
          }
        });
        break;
      case 'signin_switch_tab':
        if (hit.data && hit.data.tab) {
          this.ui._signInTab = hit.data.tab;
        }
        break;
      case 'claim_signin': {
        var sRes = this.economy.claimSignIn(Date.now(), false);
        this.showToast(sRes.msg, 2.8);
        break;
      }
      case 'claim_signin_double': {
        var stNow = this.economy.getSignInState();
        if (stNow.doubleClaimedToday) {
          this.showToast('今日双倍签到奖励已领完');
          break;
        }
        this.adService.showRewarded('signin_double').then(function (res) {
          if (res.rewarded) {
            var dsRes = self.economy.claimSignIn(Date.now(), true);
            self.showToast(dsRes.msg, 3.0);
          } else if (res.reason === 'no_inventory') {
            self.showToast('当前暂无广告库存，您可先普通领取');
          } else if (res.reason === 'closed_early') {
            self.showToast('未完整观看视频，未发放双倍签到奖励');
          }
        });
        break;
      }
      case 'claim_task': {
        var tkRes = this.economy.claimDailyTask(hit.data.taskId);
        this.showToast(tkRes.msg);
        break;
      }
      case 'gallery_switch_theme':
        this.galleryThemeId = hit.data.themeId;
        this.galleryPage = 0;
        break;
      case 'gallery_set_mode':
        this.galleryMode = (hit.data && hit.data.mode === 'collected') ? 'collected' : 'chapter';
        this.galleryPickerOpen = false;
        this.galleryScrollY = 0;
        this.galleryScrollVel = 0;
        if (this.galleryMode === 'chapter') {
          this._preloadGalleryChapterThumbs(this.galleryChapterIndex);
        }
        break;
      case 'gallery_prev_chapter':
        this.galleryChapterIndex = Math.max(0, (this.galleryChapterIndex || 0) - 1);
        this.galleryPickerOpen = false;
        this.galleryScrollY = 0;
        this.galleryScrollVel = 0;
        this._preloadGalleryChapterThumbs(this.galleryChapterIndex);
        break;
      case 'gallery_next_chapter':
        this.galleryChapterIndex = Math.min(Math.max(0, levelsMod.CHAPTERS.length - 1), (this.galleryChapterIndex || 0) + 1);
        this.galleryPickerOpen = false;
        this.galleryScrollY = 0;
        this.galleryScrollVel = 0;
        this._preloadGalleryChapterThumbs(this.galleryChapterIndex);
        break;
      case 'gallery_toggle_picker':
        this.galleryPickerOpen = !this.galleryPickerOpen;
        this.galleryScrollY = 0;
        this.galleryScrollVel = 0;
        break;
      case 'gallery_select_chapter':
        this.galleryChapterIndex = Math.max(0, Math.min(levelsMod.CHAPTERS.length - 1, (hit.data && hit.data.chapterIndex) || 0));
        this.galleryPickerOpen = false;
        this.galleryScrollY = 0;
        this.galleryScrollVel = 0;
        this._preloadGalleryChapterThumbs(this.galleryChapterIndex);
        break;
      case 'gallery_start_first':
        this.subModal = null;
        this.startLevel(1, null, false);
        break;
      case 'gallery_goto_level': {
        var glvId = hit.data && hit.data.levelId;
        var glv = glvId ? levelsMod.getLevelById(glvId) : null;
        if (glv) {
          if (this.economy.isLevelUnlocked(glv.id)) {
            this.subModal = null;
            var gCurRun = this.storage.getSave().currentRun;
            var gCanResume = gCurRun && gCurRun.levelId === glv.id;
            this.startLevel(glv.id, gCanResume ? gCurRun : null, false);
          } else {
            LevelLoader.loadThumb(glv);
            this.unlockLevelTarget = glv;
            this._returnToGalleryAfterUnlock = true;
            this._adModalOpenedAt = Date.now();
            this.subModal = 'unlock_level';
          }
        }
        break;
      }
      case 'gallery_prev_page':
        this.galleryPage = Math.max(0, (this.galleryPage || 0) - 1);
        break;
      case 'gallery_next_page': {
        var curThemeLevels = levelsMod.getLevelsByTheme(this.galleryThemeId || levelsMod.THEMES[0].id);
        var maxGalPage = Math.max(0, Math.ceil(curThemeLevels.length / 2) - 1);
        this.galleryPage = Math.min(maxGalPage, (this.galleryPage || 0) + 1);
        break;
      }
      case 'gallery_detail_prev':
      case 'gallery_detail_next': {
        var colIds = this._getCollectedLevelIds();
        if (this.galleryDetailLevel && colIds.length > 1) {
          var idxNow = colIds.indexOf(this.galleryDetailLevel.id);
          var stepDir = (id === 'gallery_detail_next') ? 1 : -1;
          var nextIdx = (idxNow + stepDir + colIds.length) % colIds.length;
          var nextDlv = levelsMod.getLevelById(colIds[nextIdx]);
          if (nextDlv) {
            this.galleryDetailLevel = nextDlv;
            LevelLoader.loadLevelImage(nextDlv).catch(function () {});
          }
        }
        break;
      }
      case 'gallery_view_detail': {
        var dlv = levelsMod.getLevelById(hit.data.levelId);
        if (dlv) {
          if (!LevelLoader.isLevelImageCached(dlv)) {
            this.loadingInfo = { text: '正在加载《' + dlv.name + '》高清原图…' };
          }
          LevelLoader.loadLevelImage(dlv).then(function () {
            self.loadingInfo = null;
            self.galleryDetailLevel = dlv;
          }).catch(function () {
            self.loadingInfo = null;
            self.showToast('高清原图加载失败，请重试');
          });
        }
        break;
      }
      case 'close_gallery_detail':
        this.galleryDetailLevel = null; // 释放大图详情引用（第 15 章内存控制）
        break;
      case 'save_wallpaper':
        if (this.galleryDetailLevel) {
          wxAdapter.saveImageToAlbum(this.galleryDetailLevel.img, this.galleryDetailLevel.name).then(function (res) {
            self.showToast(res.msg);
          });
        }
        break;
      case 'gallery_share_detail':
        if (this.galleryDetailLevel) {
          var sLv = this.galleryDetailLevel;
          if (wxAdapter.shareAppMessage) {
            wxAdapter.shareAppMessage({
              title: '我在《一眼回童年》典藏了《' + sLv.name + '》，还记得这个童年瞬间吗？',
              imageUrl: sLv.img
            });
          }
          if (!this.sysInfo.isWx) {
            this.showToast('已准备好分享《' + sLv.name + '》，可在微信中直接转发给好友', 2.6);
          }
        }
        break;
      case 'home_settings':
        this.showSettings = true;
        break;
      case 'game_settings':
        this.board.cancelDrag();
        if (this.timer) this.timer.pause('settings');
        this.showSettings = true;
        break;
      case 'close_settings':
        this.showSettings = false;
        if (this.timer) this.timer.resume('settings');
        break;
      case 'toggle_sound': {
        var s = this.storage.getSave().settings;
        s.soundEnabled = !s.soundEnabled;
        this.audio.setEnabled(s.soundEnabled);
        this.storage.persist();
        break;
      }
      case 'toggle_bgm': {
        var sb = this.storage.getSave().settings;
        sb.bgmEnabled = !(sb.bgmEnabled !== false);
        this.audio.setBgmEnabled(sb.bgmEnabled);
        this.storage.persist();
        break;
      }
      case 'cycle_bgm_style': {
        var stBgm = this.storage.getSave().settings;
        var nextStyle = this.audio.cycleBgmStyle ? this.audio.cycleBgmStyle() : { id: 'A', name: '榕树夏风(默认)' };
        stBgm.bgmStyle = nextStyle.id;
        this.storage.persist();
        this.showToast('背景曲风已切换：' + nextStyle.name);
        break;
      }
      case 'toggle_unlock_all': {
        var st = this.storage.getSave().settings;
        st.unlockAllPrototype = !st.unlockAllPrototype;
        this.storage.persist();
        break;
      }
      case 'debug_set_12s':
        if (this.timer && this.screen === 'game') {
          this.timer.setRemainingForDebug(12);
          this.showSettings = false;
          this.timer.resume('settings');
          this.showToast('已将倒计时设为 12 秒，便于验证提醒与超时');
        }
        break;
      case 'reset_save':
        this.storage.resetAll();
        this.economy.sync(Date.now(), false);
        this.audio.setEnabled(true);
        this.showSettings = false;
        this.subModal = null;
        this.galleryDetailLevel = null;
        this.victoryData = null;
        this.showTimeout = false;
        this.screen = 'home';
        this.adService.setBannerVisible(true, this.sysInfo);
        this.showToast('已重置本地存档');
        break;
      case 'game_back':
        this.board.cancelDrag();
        if (this.timer) this.timer.pause('exit');
        this.showExitConfirm = true;
        break;
      case 'cancel_exit_game':
        this.showExitConfirm = false;
        if (this.timer) this.timer.resume('exit');
        break;
      case 'confirm_exit_game': {
        this.showExitConfirm = false;
        var exitLvId = this.currentLevel ? this.currentLevel.id : 1;
        var deductRes = this.economy.consumeStaminaOnFail(exitLvId);
        this.storage.clearCurrentRun();
        this.screen = 'home';
        this.adService.setBannerVisible(true, this.sysInfo);
        if (deductRes && deductRes.deducted) {
          this.showToast('已放弃本局并退出（扣除 1 点体力）');
        } else {
          this.showToast('已退出本局');
        }
        break;
      }
      case 'prop_hint':
        this._handlePropHint();
        break;
      case 'prop_origin':
        this._handlePropOrigin();
        break;
      case 'prop_magnet':
        this._handlePropMagnet();
        break;
      case 'toggle_origin_ghost':
        this.originGhostMode = !this.originGhostMode;
        break;
      case 'close_origin_overlay':
        this.showOriginOverlay = false;
        this.originGhostMode = false;
        this.originAlpha = 1.0;
        this._draggingOriginSlider = false;
        if (this.timer) this.timer.resume('preview');
        break;
      case 'game_restart':
        if (this.currentLevel) {
          // 若在开局预览或还没走步时重洗，不扣体力；若已走步中途推倒重来，按失败扣 1 点体力（前5关仍免扣）
          var hadProgress = this.board && this.board.moves > 0;
          this.storage.clearCurrentRun();
          this.startLevel(this.currentLevel.id, null, hadProgress);
        }
        break;
      case 'timeout_add_time':
        if (!this.timer) return;
        this.adService.showRewarded('timeout_add_time').then(function (res) {
          if (res.rewarded) {
            self.runProps.totalAdsUsed += 1;
            self.timer.addTime(35);
            self.showTimeout = false;
            self.board.interactive = true;
            self._saveRunSnapshot(self.board.board, self.board.moves);
            self.showToast('已加时 +35 秒，保住进度继续冲刺！');
          } else if (res.reason === 'no_inventory') {
            self.showToast('当前暂无广告库存，可稍后再试或重开');
          } else if (res.reason === 'closed_early') {
            self.showToast('未完整观看视频，未发放加时');
          }
        });
        break;
      case 'timeout_add_time_2x':
        if (!this.timer) return;
        this.adService.showRewarded('timeout_add_time_2x_1').then(function (res1) {
          if (!res1.rewarded) {
            if (res1.reason === 'no_inventory') self.showToast('当前暂无广告库存，请稍后再试');
            else if (res1.reason === 'closed_early') self.showToast('未完整观看视频，未发放加时');
            return;
          }
          // 第 1 个视频看完立即先锁定 +35 秒，停顿 380ms 待微信原生视频页完全收起后自动拉起第 2 个视频
          self.runProps.totalAdsUsed += 1;
          self.timer.addTime(35);
          self.timer.pause('ad');
          self.showToast('已完成 1/2（+35秒已到账），即将连播第 2 个视频！', 1.8);
          setTimeout(function () {
            self.adService.showRewarded('timeout_add_time_2x_2').then(function (res2) {
              self.timer.resume('ad');
              self.showTimeout = false;
              self.board.interactive = true;
              if (res2.rewarded) {
                self.runProps.totalAdsUsed += 1;
                self.timer.addTime(45); // 35 + 45 = 80 秒（多送 10 秒！）
                self._saveRunSnapshot(self.board.board, self.board.moves);
                self.showToast('连看成功！游戏已加时 +80 秒，尽情拼吧！', 2.8);
              } else {
                // 第 2 个未看完/无库存：已诚实保留第 1 个的 +35 秒
                self._saveRunSnapshot(self.board.board, self.board.moves);
                self.showToast('第 1 个视频的 +35 秒已到账，继续加油！', 2.6);
              }
            });
          }, 380);
        });
        break;
      case 'timeout_restart':
        if (this.currentLevel) {
          // 超时未过关选择放弃重开：扣除 1 点失败体力（前 5 关免扣）
          this.storage.clearCurrentRun();
          this.startLevel(this.currentLevel.id, null, true);
        }
        break;
      case 'victory_open_reward':
        if (this.victoryData) {
          this.victoryData.stage = 'reward';
        }
        break;
      case 'victory_share_postcard':
        // 纯自愿分享画作明信片：严禁发放任何道具/体力奖励或使用分享回调发奖（严格遵循微信 2.5.1 规范）
        if (this.currentLevel) {
          var shLv = this.currentLevel;
          var hasOwnShareImg = shLv.id >= 1 && shLv.id <= 30;
          var padId = shLv.id < 10 ? ('00' + shLv.id) : (shLv.id < 100 ? ('0' + shLv.id) : String(shLv.id));
          wxAdapter.shareAppMessage({
            title: hasOwnShareImg
              ? ('我刚拼出了 80/90 怀旧画作《' + shLv.name + '》，满满都是童年回忆！')
              : ('我在《一眼回童年》已拼出第 ' + shLv.id + ' 关！这些 80/90 年代老照片，你还记得多少？'),
            imageUrl: hasOwnShareImg ? ('assets/share/share_' + padId + '.jpg') : 'assets/share/share_001.jpg',
            levelId: shLv.id
          });
        }
        break;
      case 'victory_bonus_props': {
        if (!this.victoryData || this.victoryData.bonusPropsClaimed) return;
        if (this.economy.getVictoryBonusLeft() <= 0) {
          this.showToast('今日通关补给次数已领完（每日限 3 次）');
          return;
        }
        var isMagBonus = !!(this.victoryData.isHard || (this.victoryData.levelId && this.victoryData.levelId % 5 === 0));
        this.adService.showRewarded('victory_bonus').then(function (res) {
          if (!self.victoryData || self.victoryData.bonusPropsClaimed) return;
          if (res.rewarded) {
            self.runProps.totalAdsUsed += 1;
            if (!self.economy.consumeVictoryBonus()) return;
            if (isMagBonus) {
              self.storage.addMagnets(1);
            } else {
              self.storage.addHints(1);
            }
            self.victoryData.bonusPropsClaimed = true;
            self.board.spawnCoinRain(self.sysInfo.width);
            self.audio.playWin();
            self.showToast(isMagBonus ? '大关补给已入账：磁铁 +1！' : '通关补给已入账：提示卡 +1！');
          } else if (res.reason === 'no_inventory') {
            self.showToast('当前暂无广告库存，请稍后再试');
          } else if (res.reason === 'closed_early') {
            self.showToast('未完整观看视频，未发放补给');
          }
        });
        break;
      }
      case 'victory_home': {
        var doneLvId = this.victoryData ? this.victoryData.levelId : 1;
        this.victoryData = null;
        this.screen = 'home';
        this.homePage = this._getFocusHomePage();
        this._preloadHomeThumbnails();
        this.adService.setBannerVisible(true, this.sysInfo);
        this._onCloseVictoryAndCheckInterstitial(doneLvId);
        break;
      }
      case 'victory_next':
        if (this.victoryData && this.victoryData.nextLevelId) {
          var completedId = this.victoryData.levelId;
          var nextId = this.victoryData.nextLevelId;
          this.victoryData = null;
          this._onCloseVictoryAndCheckInterstitial(completedId);
          this.startLevel(nextId, null, false);
        }
        break;
      case 'victory_replay':
        if (this.currentLevel) {
          var curId = this.currentLevel.id;
          this.victoryData = null;
          this._onCloseVictoryAndCheckInterstitial(curId);
          this.startLevel(curId, null, false);
        }
        break;
      case 'mock_ad_complete':
        this._finishMockAd({ rewarded: true, reason: 'completed' });
        break;
      case 'mock_ad_early_close':
        this._finishMockAd({ rewarded: false, reason: 'closed_early' });
        break;
      case 'mock_ad_no_fill':
        this._finishMockAd({ rewarded: false, reason: 'no_inventory' });
        break;
    }
  };

  App.prototype._update = function (dt) {
    if (this.splash && this.splash.active) {
      this.splash.elapsed += dt;
      var t = Math.min(1, this.splash.elapsed / this.splash.duration);
      this.splash.progress = 1 - Math.pow(1 - t, 2.2);
      if (this.splash.elapsed > this.splash.duration) {
        var fadeOut = (this.splash.elapsed - this.splash.duration) / 0.28;
        this.splash.fadeAlpha = Math.max(0, 1 - fadeOut);
        if (fadeOut >= 1) {
          this.splash.active = false;
        }
      }
    }

    if (this.toast) {
      this.toast.timer -= dt;
      if (this.toast.timer <= 0) this.toast = null;
    }

    if (this.mockAd && this.mockAd.remainingSec > 0) {
      this.mockAd.remainingSec = Math.max(0, this.mockAd.remainingSec - dt);
    }

    // 每秒同步一次体力恢复与跨零点检测（含本地时间跳变防刷）
    this._economyTickAccum += dt;
    if (this._economyTickAccum >= 1.0) {
      this._economyTickAccum = 0;
      this.economy.sync(Date.now(), true);
    }

    // 首页 Feed 流惯性滑行物理更新
    if (this.screen === 'home' && !this._homeDrag && Math.abs(this.homeScrollVel) > 6) {
      var fv = this.ui.feedViewport;
      var maxY = fv ? fv.maxScrollY : 25000;
      this.homeScrollY = Math.max(0, Math.min(maxY, this.homeScrollY + this.homeScrollVel * dt));
      this.homeScrollVel *= Math.pow(0.04, dt);
      if (this.homeScrollY <= 0 || this.homeScrollY >= maxY) this.homeScrollVel = 0;
    }

    // 图鉴画册惯性滑行物理更新
    if (this.subModal === 'gallery' && !this._galleryDrag && Math.abs(this.galleryScrollVel) > 6) {
      var gv = this.ui.galleryViewport;
      var gMaxY = gv ? gv.maxScrollY : 0;
      this.galleryScrollY = Math.max(0, Math.min(gMaxY, this.galleryScrollY + this.galleryScrollVel * dt));
      this.galleryScrollVel *= Math.pow(0.04, dt);
      if (this.galleryScrollY <= 0 || this.galleryScrollY >= gMaxY) this.galleryScrollVel = 0;
    }

    if (this.screen === 'game') {
      if (this.timer) {
        this.timer.update(dt);
      }
      this.board.update(dt, this.sysInfo.height);

      if (this.board.phase === 'playing' && !this._winAwardedThisRun) {
        this._saveThrottle += dt;
        if (this._saveThrottle >= 5) {
          this._saveThrottle = 0;
          this._saveRunSnapshot(this.board.board, this.board.moves);
        }
      }
    }
  };

  App.prototype._render = function () {
    var ctx = this.ctx;
    var dpr = this.sysInfo.dpr;
    var w = this.sysInfo.width;
    var h = this.sysInfo.height;
    var save = this.storage.getSave();

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ui.beginFrame();
    this.ui.drawBackground(ctx, w, h);

    if (this.screen === 'home') {
      this.ui.renderHome(ctx, this.sysInfo, {
        save: save,
        economy: this.economy,
        levels: levelsMod.LEVELS,
        homePage: this.homePage,
        homeScrollY: this.homeScrollY,
        activeBottomTab: (this.subModal === 'gallery' || this.subModal === 'chapters') ? this.subModal : 'home',
        getChapterForLevel: levelsMod.getChapterForLevel,
        nextRecoverSec: this.economy.getNextRecoverSec(),
        signInState: this.economy.getSignInState(),
        dailyTasksState: this.economy.getDailyTasksState(),
        getCachedImage: LevelLoader.getCachedImage,
        getThumb: LevelLoader.getThumb,
        ensureThumb: function (lv) { LevelLoader.loadThumb(lv); }
      });
    } else if (this.screen === 'game' && this.currentLevel) {
      var highlightProp = null;
      if (this.board.phase === 'playing') {
        if (this.currentLevel.id === 2 && !this.runProps.freeOriginUsed && this.board.moves >= 2) {
          highlightProp = 'origin';
        } else if (this.currentLevel.id === 3 && !save.hintTrialUsed) {
          highlightProp = 'hint';
        } else if (this.currentLevel.id === 6 && !save.magnetTrialUsed) {
          highlightProp = 'magnet';
        }
      }
      var layout = this.ui.renderGameHUD(ctx, this.sysInfo, {
        currentLevel: this.currentLevel,
        timer: this.timer,
        board: this.board,
        propState: {
          hintUnlocked: this._isHintUnlocked(),
          magnetUnlocked: this._isMagnetUnlocked(),
          hasFreeHintTrial: !save.hintTrialUsed,
          hasFreeMagnetTrial: !save.magnetTrialUsed,
          freeHintUsed: this.runProps.freeHintUsed,
          freeOriginUsed: this.runProps.freeOriginUsed,
          hintStock: save.propHints || 0,
          magnetStock: save.propMagnets || 0,
          highlightProp: highlightProp
        }
      });
      var br = layout.boardRect;
      this.board.fitToRect(br.x, br.y, br.w, br.h);
      this.board.render(ctx);
      this.board.renderCoinRain(ctx);
    }

    // 浮层与弹窗（按层级从低到高渲染）
    if (this.showOriginOverlay && this.currentImg) {
      this.ui.renderOriginOverlay(ctx, this.sysInfo, this.currentImg, this.board, this.originAlpha);
    }
    if (this.showTimeout) {
      this.ui.renderTimeoutModal(ctx, this.sysInfo, { timer: this.timer, board: this.board });
    }
    if (this.victoryData) {
      if (this.victoryData.stage === 'story') {
        this.ui.renderStoryPostcardModal(ctx, this.sysInfo, {
          currentLevel: this.currentLevel,
          currentImg: this.currentImg,
          victoryData: this.victoryData
        });
      } else {
        this.ui.renderVictoryModal(ctx, this.sysInfo, {
          victoryData: this.victoryData,
          victoryBonusLeft: this.economy.getVictoryBonusLeft(),
          hasRecommended: !!save.hasRecommended
        });
      }
    }
    if (this.subModal === 'unlock_level' && this.unlockLevelTarget) {
      this.ui.renderUnlockLevelModal(ctx, this.sysInfo, {
        level: this.unlockLevelTarget,
        thumb: LevelLoader.getThumb(this.unlockLevelTarget.thumb) || LevelLoader.getCachedImage(this.unlockLevelTarget.img)
      });
    } else if (this.subModal === 'stamina') {
      this.ui.renderStaminaModal(ctx, this.sysInfo, {
        save: save,
        economy: this.economy,
        nextRecoverSec: this.economy.getNextRecoverSec()
      });
    } else if (this.subModal === 'signin') {
      this.ui.renderSignInModal(ctx, this.sysInfo, this.economy.getSignInState());
    } else if (this.subModal === 'tasks') {
      this.ui.renderDailyTasksModal(ctx, this.sysInfo, this.economy.getDailyTasksState());
    } else if (this.subModal === 'stats') {
      this.ui.renderStatsModal(ctx, this.sysInfo, {
        save: save,
        levels: levelsMod.LEVELS
      });
    } else if (this.subModal === 'chapters') {
      this.ui.renderChaptersModal(ctx, this.sysInfo, {
        save: save,
        economy: this.economy,
        chapters: levelsMod.CHAPTERS,
        chaptersPage: this.chaptersPage
      });
    } else if (this.subModal === 'gallery') {
      this.ui.renderGalleryModal(ctx, this.sysInfo, {
        save: save,
        economy: this.economy,
        themes: levelsMod.THEMES,
        chapters: levelsMod.CHAPTERS,
        levels: levelsMod.LEVELS,
        galleryMode: this.galleryMode,
        galleryChapterIndex: this.galleryChapterIndex,
        galleryPickerOpen: this.galleryPickerOpen,
        galleryScrollY: this.galleryScrollY,
        galleryThemeId: this.galleryThemeId,
        galleryPage: this.galleryPage,
        getCachedImage: LevelLoader.getCachedImage,
        getThumb: LevelLoader.getThumb,
        ensureThumb: function (lv) { LevelLoader.loadThumb(lv); }
      });
    } else if (this.subModal === 'compliance') {
      this.ui.renderComplianceModal(ctx, this.sysInfo);
    }

    // 在图鉴馆与时光选卷打开时，保持底部三栏导航清晰可见并同步高亮状态
    if (this.screen === 'home' && !this.galleryDetailLevel && (this.subModal === 'gallery' || this.subModal === 'chapters')) {
      this.ui.renderBottomNav(ctx, this.sysInfo, this.subModal);
    }

    if (this.galleryDetailLevel) {
      var colIdsNow = this._getCollectedLevelIds();
      this.ui.renderGalleryDetailOverlay(ctx, this.sysInfo, {
        level: this.galleryDetailLevel,
        img: LevelLoader.getCachedImage(this.galleryDetailLevel.img) || LevelLoader.getThumb(this.galleryDetailLevel.thumb),
        stars: (save.stars && save.stars[this.galleryDetailLevel.id]) || 0,
        bestRecord: (save.bestRecords && save.bestRecords[this.galleryDetailLevel.id]) || null,
        collectedIds: colIdsNow,
        curCollectedIndex: colIdsNow.indexOf(this.galleryDetailLevel.id)
      });
    }
    if (this.showSettings) {
      this.ui.renderSettingsModal(ctx, this.sysInfo, {
        screen: this.screen,
        save: save,
        releaseMode: RELEASE_MODE,
        bgmStyleName: this.audio.getBgmStyleName ? this.audio.getBgmStyleName() : '榕树夏风(默认)'
      });
    }
    if (this.showExitConfirm) {
      this.ui.renderExitConfirmModal(ctx, this.sysInfo, {
        board: this.board,
        needsStamina: this.currentLevel ? this.economy.needsStaminaForLevel(this.currentLevel.id) : false
      });
    }
    if (this.mockAd) {
      this.ui.renderMockAdModal(ctx, this.sysInfo, this.mockAd);
    }
    if (this.loadingInfo) {
      this.ui.renderLoadingOverlay(ctx, this.sysInfo, this.loadingInfo);
    }
    if (this.toast) {
      this.ui.renderToast(ctx, this.sysInfo, this.toast);
    }
    if (this.splash && this.splash.active) {
      var flv = this.splash.focusLevel || levelsMod.LEVELS[0];
      this.splash.coverImg = LevelLoader.getThumb(flv.thumb) || LevelLoader.getCachedImage(flv.img);
      this.ui.renderSplashScreen(ctx, this.sysInfo, this.splash);
    }

    // 同步微信原生「游戏圈」按钮与首页 Banner 显隐：仅在首页且无任何弹窗/开屏遮挡时展示，进局或弹窗立即隐藏
    var showHomeNative = (this.screen === 'home' && !this._hasModalOpen());
    if (wxAdapter.syncGameClubButton) {
      wxAdapter.syncGameClubButton(showHomeNative, this.ui.gameClubRect);
    }
    if (this._lastBannerVisible !== showHomeNative) {
      this._lastBannerVisible = showHomeNative;
      this.adService.setBannerVisible(showHomeNative, this.sysInfo);
    }

    ctx.restore();
  };

  App.prototype.start = function () {
    var self = this;
    this._lastTickTime = Date.now();
    function loop() {
      var now = Date.now();
      var dt = Math.min(0.1, Math.max(0, (now - self._lastTickTime) / 1000));
      self._lastTickTime = now;
      self._update(dt);
      self._render();
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = App;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.App = App;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
