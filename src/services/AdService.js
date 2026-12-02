/**
 * 第 7/14/17 章 FR-205 & D6：统一广告封装 AdService（激励视频 / 过关插屏 / 首页 Banner）
 * - 业务只调用 showRewarded(placement) / tryShowInterstitial(levelId) / setBannerVisible(show)
 * - 频控严格落实 D6：前 10 关无插屏，第 11 关起每完成 3 关最多 1 次，且仅在结算弹窗关闭后触发
 * - 开通流量主后在下方 AD_UNIT_IDS 填入广告位 ID 即可自动切换真实微信广告
 */
(function (root) {
  var Analytics = (typeof require !== 'undefined') ? require('./Analytics') : root.GameModules.Analytics;

  // 微信流量主真实广告位 ID（已正式启用）
  var AD_UNIT_IDS = {
    rewarded: 'adunit-c560d88c4619dbc8',
    interstitial: 'adunit-2a2c14a257c6a0bb',
    banner: 'adunit-7f0f9b58c034ed2d'
  };

  function AdService(callbacks) {
    this._onOpenMockAd = callbacks && callbacks.onOpenMockAd;
    this._onRewardedCompleted = callbacks && callbacks.onRewardedCompleted;
    this._busy = false;
    this._videoAd = null;
    this._interstitialAd = null;
    this._bannerAd = null;
    this._bannerVisible = false;
    this._initRealAds();
  }

  AdService.prototype._initRealAds = function () {
    if (typeof wx === 'undefined') return;
    if (AD_UNIT_IDS.rewarded && typeof wx.createRewardedVideoAd === 'function') {
      try {
        this._videoAd = wx.createRewardedVideoAd({ adUnitId: AD_UNIT_IDS.rewarded });
        this._videoAd.onError(function (err) { console.warn('[AdService] rewarded err', err); });
      } catch (e) { this._videoAd = null; }
    }
    if (AD_UNIT_IDS.interstitial && typeof wx.createInterstitialAd === 'function') {
      try {
        this._interstitialAd = wx.createInterstitialAd({ adUnitId: AD_UNIT_IDS.interstitial });
        this._interstitialAd.onError(function (err) { console.warn('[AdService] interstitial err', err); });
      } catch (e) { this._interstitialAd = null; }
    }
  };

  /**
   * 激励视频统一入口
   */
  AdService.prototype.showRewarded = function (placement) {
    var self = this;
    if (self._busy) {
      return Promise.resolve({ rewarded: false, reason: 'busy' });
    }
    self._busy = true;
    Analytics.track('ad_show', { placement: placement, type: 'rewarded' });

    function finalize(result) {
      self._busy = false;
      Analytics.track('ad_complete', { placement: placement, completed: result.rewarded, reason: result.reason });
      if (result.rewarded && typeof self._onRewardedCompleted === 'function') {
        self._onRewardedCompleted(placement);
      }
      return result;
    }

    if (self._videoAd) {
      return new Promise(function (resolve) {
        var settled = false;
        function done(res) {
          if (settled) return;
          settled = true;
          try { self._videoAd.offClose(onClose); } catch (e) {}
          resolve(finalize(res));
        }
        function onClose(res) {
          var completed = !!(res && res.isEnded);
          done({ rewarded: completed, reason: completed ? 'completed' : 'closed_early' });
        }
        self._videoAd.onClose(onClose);
        var showOpts = { branchId: 'BCBgAAoXHx5d0jiblYhYT5', branchDim: '' };
        self._videoAd.show(showOpts).catch(function () {
          self._videoAd.load()
            .then(function () { return self._videoAd.show(showOpts); })
            .catch(function () { done({ rewarded: false, reason: 'no_inventory' }); });
        });
      });
    }

    return new Promise(function (resolve) {
      if (typeof self._onOpenMockAd === 'function') {
        self._onOpenMockAd(placement, function (result) {
          resolve(finalize(result));
        });
      } else {
        resolve(finalize({ rewarded: true, reason: 'completed' }));
      }
    });
  };

  /**
   * 过关插屏（仅在结算弹窗关闭后调用）：
   * - 第 1 关绝不触发（零压保留存）
   * - 第 2 关通关后作为首次低频触达，此后每完成 3 关最多 1 次
   */
  AdService.prototype.tryShowInterstitial = function (levelId, storageService) {
    if (levelId < 2) return false;
    var save = storageService.getSave();
    if (levelId === 2) {
      save.winCountSinceInterstitial = 0;
      storageService.persist();
    } else {
      save.winCountSinceInterstitial = (save.winCountSinceInterstitial || 0) + 1;
      if (save.winCountSinceInterstitial < 3) {
        storageService.persist();
        return false;
      }
      save.winCountSinceInterstitial = 0;
      storageService.persist();
    }

    Analytics.track('ad_show', { placement: 'post_level_interstitial', type: 'interstitial', levelId: levelId });
    if (this._interstitialAd) {
      var dimStr = (levelId >= 1 && levelId <= 100) ? String(Math.floor(levelId)) : '';
      this._interstitialAd.show({ branchId: 'BCBgAAoXHx5d0jiblYhYT3', branchDim: dimStr }).catch(function () {});
      return true;
    }
    return false;
  };

  /**
   * 首页底部常驻 Banner（不遮挡操作区，进入局内自动隐藏）
   */
  AdService.prototype.setBannerVisible = function (visible, sysInfo) {
    this._bannerVisible = !!visible;
    if (!AD_UNIT_IDS.banner || typeof wx === 'undefined' || typeof wx.createBannerAd !== 'function') {
      return;
    }
    if (visible) {
      if (!this._bannerAd && sysInfo) {
        try {
          var bw = Math.min(300, sysInfo.width - 24);
          var safeB = sysInfo.safeBottom || 0;
          var navReserve = 46 + Math.min(12, Math.floor(safeB * 0.45));
          var self = this;
          this._bannerAd = wx.createBannerAd({
            adUnitId: AD_UNIT_IDS.banner,
            style: {
              left: Math.round((sysInfo.width - bw) / 2),
              top: sysInfo.height - 96 - navReserve,
              width: bw
            }
          });
          if (typeof this._bannerAd.onResize === 'function') {
            this._bannerAd.onResize(function (res) {
              if (self._bannerAd && res && res.height) {
                self._bannerAd.style.top = Math.max(120, Math.round(sysInfo.height - res.height - navReserve));
                self._bannerAd.style.left = Math.round((sysInfo.width - (res.width || bw)) / 2);
              }
            });
          }
          this._bannerAd.onError(function () {});
        } catch (e) { this._bannerAd = null; }
      }
      if (this._bannerAd) this._bannerAd.show({ branchId: 'BCBgAAoXHx5d0jiblYhYT2', branchDim: '' }).catch(function () {});
    } else if (this._bannerAd) {
      try { this._bannerAd.hide(); } catch (e) {}
    }
  };

  AdService.prototype.hasRealBanner = function () {
    return !!AD_UNIT_IDS.banner;
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AdService;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.AdService = AdService;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
