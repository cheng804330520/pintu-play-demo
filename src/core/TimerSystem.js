/**
 * 第 3.4 节 & FR-104 / FR-105：计时与暂停系统
 * - 支持四种暂停场景独立叠锁（打开原图 / 播放广告 / 切后台 / 打开设置）
 * - 最后 10 秒每秒触发一次红色提醒与轻震动回调
 * - 切后台超过任意时长回来，按暂停时刻恢复不扣时
 */
(function (root) {
  function TimerSystem(totalSec, remainingSec, usedAddTime, totalAddedSec) {
    this.totalSec = totalSec;
    this.remainingSec = (typeof remainingSec === 'number') ? remainingSec : totalSec;
    this.usedAddTime = usedAddTime || 0;
    this.totalAddedSec = (typeof totalAddedSec === 'number') ? totalAddedSec : (this.usedAddTime * 35);
    this.maxAddTime = Infinity; // 不设续命次数上限，完整承接高意愿玩家保进度需求
    this.pauseReasons = {};
    this._lastWarnSec = Math.ceil(this.remainingSec);
    this._timedOut = this.remainingSec <= 0;
    this.onLastTenTick = null;
    this.onTimeout = null;
  }

  TimerSystem.prototype.pause = function (reason) {
    this.pauseReasons[reason || 'default'] = true;
  };

  TimerSystem.prototype.resume = function (reason) {
    delete this.pauseReasons[reason || 'default'];
  };

  TimerSystem.prototype.isPaused = function () {
    for (var k in this.pauseReasons) {
      if (this.pauseReasons.hasOwnProperty(k)) return true;
    }
    return false;
  };

  TimerSystem.prototype.update = function (dtSec) {
    if (this._timedOut || this.isPaused()) return;
    if (dtSec <= 0 || dtSec > 1) {
      // 单帧超过 1 秒通常是切后台刚切回的渲染补偿帧，钳制防误扣
      dtSec = Math.min(dtSec, 0.05);
    }
    this.remainingSec = Math.max(0, this.remainingSec - dtSec);

    var ceilSec = Math.ceil(this.remainingSec);
    if (ceilSec <= 10 && ceilSec > 0 && ceilSec < this._lastWarnSec) {
      this._lastWarnSec = ceilSec;
      if (typeof this.onLastTenTick === 'function') {
        this.onLastTenTick(ceilSec);
      }
    }

    if (this.remainingSec <= 0 && !this._timedOut) {
      this._timedOut = true;
      this.pause('timeout');
      if (typeof this.onTimeout === 'function') {
        this.onTimeout();
      }
    }
  };

  TimerSystem.prototype.canAddTime = function () {
    return true;
  };

  TimerSystem.prototype.addTime = function (seconds) {
    var addSec = seconds || 35;
    this.usedAddTime++;
    this.totalAddedSec += addSec;
    this.remainingSec += addSec;
    this._timedOut = false;
    this._lastWarnSec = Math.ceil(this.remainingSec);
    this.resume('timeout');
    return true;
  };

  TimerSystem.prototype.setRemainingForDebug = function (sec) {
    this.remainingSec = Math.max(1, sec);
    this._timedOut = false;
    this._lastWarnSec = Math.ceil(this.remainingSec) + 1;
    this.resume('timeout');
  };

  TimerSystem.prototype.getTimeUsedSec = function () {
    var budget = this.totalSec + (this.totalAddedSec || 0);
    return Math.max(1, Math.round(budget - this.remainingSec));
  };

  TimerSystem.prototype.getStars = function () {
    if (this.usedAddTime > 0) return 1;
    var ratio = this.remainingSec / this.totalSec;
    if (ratio > 0.40) return 3;
    if (ratio > 0.15) return 2;
    return 1;
  };

  TimerSystem.formatTime = function (sec) {
    var s = Math.max(0, Math.ceil(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TimerSystem;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.TimerSystem = TimerSystem;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
