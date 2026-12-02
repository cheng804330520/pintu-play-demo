/**
 * 第 15 章：联网升级接口预留（v1 本地实现，v1.2 接云不重构核心玩法）
 * - ScoreReporter: report(LevelResult), getBest(levelId)
 * - UserIdentity: getUserId()
 */
(function (root) {
  function createLocalUserIdentity(storageService) {
    return {
      getUserId: function () {
        var save = storageService.getSave();
        return save.localUserId;
      }
    };
  }

  function createLocalScoreReporter(storageService) {
    return {
      report: function (result) {
        if (!result || typeof result.levelId !== 'number') return;
        var save = storageService.getSave();
        save.bestRecords = save.bestRecords || {};
        var prev = save.bestRecords[result.levelId];
        if (!prev || result.timeUsedSec < prev.timeUsedSec) {
          save.bestRecords[result.levelId] = {
            levelId: result.levelId,
            timeUsedSec: result.timeUsedSec,
            moves: result.moves,
            usedProps: Array.isArray(result.usedProps) ? result.usedProps.slice() : [],
            finishedAt: result.finishedAt || Date.now()
          };
          storageService.persist();
        }
      },
      getBest: function (levelId) {
        var save = storageService.getSave();
        return (save.bestRecords && save.bestRecords[levelId]) || null;
      }
    };
  }

  var api = {
    createLocalUserIdentity: createLocalUserIdentity,
    createLocalScoreReporter: createLocalScoreReporter
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.Interfaces = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
