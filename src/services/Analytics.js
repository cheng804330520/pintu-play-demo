/**
 * 第 8 章：数据埋点模块（微信原生「场景分析」wx.reportUserBehaviorBranchAnalytics + wx.reportEvent）
 */
(function (root) {
  var wxAdapter = (typeof require !== 'undefined') ? require('../platform/wxAdapter') : root.GameModules.wxAdapter;
  var recentLogs = [];

  // 微信小游戏「统计 -> 场景分析」分支 ID 映射表
  var BRANCH_IDS = {
    ad_rewarded: 'BCBgAAoXHx5d0jiblYhYT5',     // 广告变现 - 激励式广告
    ad_banner: 'BCBgAAoXHx5d0jiblYhYT2',       // 广告变现 - banner广告
    ad_interstitial: 'BCBgAAoXHx5d0jiblYhYT3', // 广告变现 - 插屏广告
    share: 'BCBgAAoXHx5d0jiblYhYT0',           // 广告变现 - 分享
    ad_complete: 'BCBgAAoXHx5d0jiblYhYT1',     // 广告变现 - 广告完播
    prop_use: 'BCBgAAoXHx5d0jiblYhYT4',        // 道具使用 - 使用道具
    session_start: 'BCBgAAoXHx5d0jiblYhYT_',   // 关卡对局 - 启动
    level_start: 'BCBgAAoXHx5d0jiblYhYT8',     // 关卡对局 - 开始关卡
    level_win: 'BCBgAAoXHx5d0jiblYhYT9',       // 关卡对局 - 通关
    level_timeout: 'BCBgAAoXHx5d0jiblYhYT6',   // 关卡对局 - 超时
    stamina_empty: 'BCBgAAoXHx5d0jiblYhYT7'    // 关卡对局 - 体力耗尽
  };

  function _reportWxBranch(eventName, payload) {
    if (!wxAdapter || typeof wxAdapter.reportBranch !== 'function') return;
    var lvDim = payload && payload.levelId;
    if (eventName === 'session_start') {
      wxAdapter.reportBranch(BRANCH_IDS.session_start, 1);
      wxAdapter.reportBranch(BRANCH_IDS.session_start, 2);
    } else if (eventName === 'level_start') {
      wxAdapter.reportBranch(BRANCH_IDS.level_start, 1, lvDim);
      wxAdapter.reportBranch(BRANCH_IDS.level_start, 2, lvDim);
    } else if (eventName === 'level_win') {
      wxAdapter.reportBranch(BRANCH_IDS.level_win, 1, lvDim);
      wxAdapter.reportBranch(BRANCH_IDS.level_win, 2, lvDim);
    } else if (eventName === 'level_timeout') {
      wxAdapter.reportBranch(BRANCH_IDS.level_timeout, 1, lvDim);
      wxAdapter.reportBranch(BRANCH_IDS.level_timeout, 2, lvDim);
    } else if (eventName === 'stamina_empty') {
      wxAdapter.reportBranch(BRANCH_IDS.stamina_empty, 1, lvDim);
      wxAdapter.reportBranch(BRANCH_IDS.stamina_empty, 2, lvDim);
    } else if (eventName === 'prop_use') {
      wxAdapter.reportBranch(BRANCH_IDS.prop_use, 1);
      wxAdapter.reportBranch(BRANCH_IDS.prop_use, 2);
    } else if (eventName === 'ad_show') {
      if (payload && payload.type === 'rewarded') {
        wxAdapter.reportBranch(BRANCH_IDS.ad_rewarded, 1, lvDim);
        wxAdapter.reportBranch(BRANCH_IDS.ad_rewarded, 2, lvDim);
      }
    } else if (eventName === 'ad_complete' && payload && payload.completed) {
      wxAdapter.reportBranch(BRANCH_IDS.ad_complete, 1, lvDim);
      wxAdapter.reportBranch(BRANCH_IDS.ad_complete, 2, lvDim);
    }
  }

  function track(eventName, params) {
    var payload = Object.assign({ ts: Date.now() }, params || {});
    recentLogs.push({ event: eventName, params: payload });
    if (recentLogs.length > 100) {
      recentLogs.shift();
    }
    wxAdapter.reportEvent(eventName, payload);
    _reportWxBranch(eventName, payload);
    if (!wxAdapter.isWx) {
      console.log('[Analytics]', eventName, payload);
    }
  }

  var api = {
    BRANCH_IDS: BRANCH_IDS,
    track: track,
    getRecentLogs: function () { return recentLogs.slice(); }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.Analytics = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
