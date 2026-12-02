/**
 * 微信小游戏 / 浏览器双端适配层（v1.0 完整单机版）
 * - 微信侧 100% 调用原生 wx.* API，零自定义网络请求
 * - 相册权限仅在图鉴「保存壁纸」时按需申请（符合第 10/16 章隐私规范）
 */
(function (root) {
  var isWx = typeof wx !== 'undefined' && typeof wx.createCanvas === 'function';

  function getSystemInfo() {
    if (isWx) {
      var info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      var dpr = info.pixelRatio || 2;
      var w = info.windowWidth || 375;
      var h = info.windowHeight || 667;
      var safeTop = (info.safeArea && info.safeArea.top) ? info.safeArea.top : (info.statusBarHeight || 24);
      var safeBottom = (info.safeArea && info.safeArea.bottom) ? (h - info.safeArea.bottom) : 0;
      var menuRect = null;
      try {
        if (wx.getMenuButtonBoundingClientRect) {
          menuRect = wx.getMenuButtonBoundingClientRect();
        }
      } catch (e) {}
      return {
        width: w,
        height: h,
        dpr: Math.min(dpr, 3),
        safeTop: safeTop,
        safeBottom: Math.max(0, safeBottom),
        menuRect: menuRect,
        isWx: true
      };
    }
    var canvasEl = (typeof document !== 'undefined') ? document.getElementById('game-canvas') : null;
    var rect = canvasEl ? canvasEl.getBoundingClientRect() : { width: 390, height: 844 };
    return {
      width: rect.width || 390,
      height: rect.height || 844,
      dpr: Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 2, 3),
      safeTop: 18,
      safeBottom: 16,
      menuRect: { top: 14, bottom: 46, left: (rect.width || 390) - 96, right: (rect.width || 390) - 10, width: 86, height: 32 },
      isWx: false
    };
  }

  function createMainCanvas(sysInfo) {
    if (isWx) {
      var canvas = wx.createCanvas();
      canvas.width = Math.round(sysInfo.width * sysInfo.dpr);
      canvas.height = Math.round(sysInfo.height * sysInfo.dpr);
      return canvas;
    }
    var el = document.getElementById('game-canvas');
    el.width = Math.round(sysInfo.width * sysInfo.dpr);
    el.height = Math.round(sysInfo.height * sysInfo.dpr);
    return el;
  }

  function createImage() {
    if (isWx) return wx.createImage();
    return new Image();
  }

  function loadImageWithRetry(src, maxRetries) {
    var attempts = 0;
    var retries = typeof maxRetries === 'number' ? maxRetries : 2;
    return new Promise(function (resolve, reject) {
      function tryLoad() {
        attempts++;
        var img = createImage();
        img.onload = function () { resolve(img); };
        img.onerror = function (err) {
          if (attempts <= retries) {
            setTimeout(tryLoad, 180);
          } else {
            reject(err || new Error('图片加载失败: ' + src));
          }
        };
        img.src = src;
      }
      tryLoad();
    });
  }

  var loadedSubpackages = {};
  var pendingSubpackages = {};
  function loadSubpackage(name, maxRetries) {
    if (!name || loadedSubpackages[name]) return Promise.resolve();
    if (pendingSubpackages[name]) return pendingSubpackages[name];
    if (isWx && typeof wx.loadSubpackage === 'function') {
      var retries = typeof maxRetries === 'number' ? maxRetries : 2;
      var attempts = 0;
      pendingSubpackages[name] = new Promise(function (resolve, reject) {
        function tryLoad() {
          attempts++;
          var settled = false;
          var timer = setTimeout(function () {
            if (settled) return;
            settled = true;
            if (attempts <= retries) {
              setTimeout(tryLoad, 250);
            } else {
              delete pendingSubpackages[name];
              reject(new Error('分包加载超时: ' + name));
            }
          }, 12000);

          try {
            wx.loadSubpackage({
              name: name,
              success: function () {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                loadedSubpackages[name] = true;
                delete pendingSubpackages[name];
                resolve();
              },
              fail: function (err) {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                if (attempts <= retries) {
                  setTimeout(tryLoad, 250);
                } else {
                  delete pendingSubpackages[name];
                  reject(err || new Error('分包加载失败: ' + name));
                }
              }
            });
          } catch (e) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            delete pendingSubpackages[name];
            reject(e);
          }
        }
        tryLoad();
      });
      return pendingSubpackages[name];
    }
    loadedSubpackages[name] = true;
    return Promise.resolve();
  }

  function isSubpackageLoaded(name) {
    return !name || !!loadedSubpackages[name];
  }

  function getStorageSync(key) {
    try {
      if (isWx) return wx.getStorageSync(key);
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setStorageSync(key, value) {
    try {
      if (isWx) {
        wx.setStorageSync(key, value);
      } else {
        window.localStorage.setItem(key, JSON.stringify(value));
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function removeStorageSync(key) {
    try {
      if (isWx) wx.removeStorageSync(key);
      else window.localStorage.removeItem(key);
    } catch (e) {}
  }

  function vibrateShort(type) {
    if (isWx && wx.vibrateShort) {
      try { wx.vibrateShort({ type: type || 'light' }); } catch (e) {}
    } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(type === 'medium' ? 20 : 10); } catch (e) {}
    }
  }

  function onHide(cb) {
    if (isWx && wx.onHide) {
      wx.onHide(cb);
    } else if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) cb();
      });
    }
  }

  function onShow(cb) {
    if (isWx && wx.onShow) {
      wx.onShow(cb);
    } else if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) cb();
      });
    }
  }

  function bindPointerEvents(canvas, handlers) {
    if (isWx) {
      wx.onTouchStart(function (e) {
        if (!e.touches || !e.touches.length) return;
        var t = e.touches[0];
        handlers.onStart(t.clientX, t.clientY, t.identifier);
      });
      wx.onTouchMove(function (e) {
        if (!e.touches || !e.touches.length) return;
        var t = e.touches[0];
        handlers.onMove(t.clientX, t.clientY, t.identifier);
      });
      wx.onTouchEnd(function (e) {
        var t = (e.changedTouches && e.changedTouches[0]) || { clientX: 0, clientY: 0, identifier: 0 };
        handlers.onEnd(t.clientX, t.clientY, t.identifier);
      });
      wx.onTouchCancel(function (e) {
        var t = (e.changedTouches && e.changedTouches[0]) || { clientX: 0, clientY: 0, identifier: 0 };
        handlers.onCancel(t.clientX, t.clientY, t.identifier);
      });
      return;
    }

    var activePointer = null;
    function getPos(evt) {
      var rect = canvas.getBoundingClientRect();
      return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
    }
    canvas.addEventListener('pointerdown', function (evt) {
      evt.preventDefault();
      if (activePointer !== null) return;
      activePointer = evt.pointerId;
      try { canvas.setPointerCapture(evt.pointerId); } catch (e) {}
      var p = getPos(evt);
      handlers.onStart(p.x, p.y, evt.pointerId);
    });
    canvas.addEventListener('pointermove', function (evt) {
      if (activePointer !== evt.pointerId) return;
      evt.preventDefault();
      var p = getPos(evt);
      handlers.onMove(p.x, p.y, evt.pointerId);
    });
    canvas.addEventListener('pointerup', function (evt) {
      if (activePointer !== evt.pointerId) return;
      evt.preventDefault();
      activePointer = null;
      var p = getPos(evt);
      handlers.onEnd(p.x, p.y, evt.pointerId);
    });
    canvas.addEventListener('pointercancel', function (evt) {
      if (activePointer !== evt.pointerId) return;
      activePointer = null;
      var p = getPos(evt);
      handlers.onCancel(p.x, p.y, evt.pointerId);
    });
  }

  /**
   * 按需申请相册权限并保存原图为壁纸（第 4/10/16 章规范）
   */
  function saveImageToAlbum(filePath, fileName) {
    if (isWx) {
      return new Promise(function (resolve) {
        function doSave() {
          wx.saveImageToPhotosAlbum({
            filePath: filePath,
            success: function () { resolve({ ok: true, msg: '壁纸已保存到手机相册' }); },
            fail: function () { resolve({ ok: false, msg: '保存失败，请检查相册权限' }); }
          });
        }
        wx.getSetting({
          success: function (res) {
            if (res.authSetting && res.authSetting['scope.writePhotosAlbum']) {
              doSave();
            } else if (res.authSetting && res.authSetting['scope.writePhotosAlbum'] === false) {
              wx.showModal({
                title: '需要相册权限',
                content: '保存怀旧原图壁纸需要您的相册写入权限，是否前往开启？',
                success: function (mRes) {
                  if (mRes.confirm) {
                    wx.openSetting({
                      success: function (sRes) {
                        if (sRes.authSetting && sRes.authSetting['scope.writePhotosAlbum']) {
                          doSave();
                        } else {
                          resolve({ ok: false, msg: '未获得相册权限' });
                        }
                      }
                    });
                  } else {
                    resolve({ ok: false, msg: '已取消保存' });
                  }
                }
              });
            } else {
              wx.authorize({
                scope: 'scope.writePhotosAlbum',
                success: doSave,
                fail: function () { resolve({ ok: false, msg: '未授权相册，无法保存壁纸' }); }
              });
            }
          },
          fail: function () { resolve({ ok: false, msg: '获取权限状态失败' }); }
        });
      });
    }

    // 浏览器预览降级为下载链接
    try {
      var a = document.createElement('a');
      a.href = filePath;
      a.download = (fileName || 'wallpaper') + '.jpg';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return Promise.resolve({ ok: true, msg: '已触发壁纸下载（真机将存入相册）' });
    } catch (e) {
      return Promise.resolve({ ok: false, msg: '浏览器预览不支持自动下载' });
    }
  }

  function getLocalDateStr(ts) {
    var d = new Date(ts || Date.now());
    var y = d.getFullYear();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return y + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  function reportEvent(eventName, data) {
    if (isWx && typeof wx.reportEvent === 'function') {
      try { wx.reportEvent(eventName, data || {}); } catch (e) {}
    }
  }

  /**
   * 微信小游戏「场景分析」分支行为上报（branchDim 必须为 1~100 的整数字符串，否则留空）
   */
  function reportBranch(branchId, eventType, branchDim) {
    if (!branchId || !isWx || typeof wx.reportUserBehaviorBranchAnalytics !== 'function') return;
    var dimStr = '';
    if (branchDim !== undefined && branchDim !== null && branchDim !== '') {
      var n = Math.floor(Number(branchDim));
      if (isFinite(n) && n >= 1 && n <= 100) {
        dimStr = String(n);
      }
    }
    try {
      wx.reportUserBehaviorBranchAnalytics({
        branchId: branchId,
        branchDim: dimStr,
        eventType: eventType || 2
      });
    } catch (e) {}
  }

  /**
   * 微信原生社交分享裂变（对标 @benshandebiao 57% 自然搜索与社交裂变增长飞轮）
   */
  function initShareMenu() {
    if (!isWx) return;
    try {
      if (typeof wx.showShareMenu === 'function') {
        wx.showShareMenu({
          withShareTicket: true,
          menus: ['shareAppMessage', 'shareTimeline']
        });
      }
      if (typeof wx.onShareAppMessage === 'function') {
        wx.onShareAppMessage(function () {
          reportBranch('BCBgAAoXHx5d0jiblYhYT0', 2);
          return {
            title: '一眼回童年！你能拼出多少幅 80/90 年代老照片？',
            imageUrl: 'assets/share/share_001.jpg',
            query: 'wxgamebranchid=BCBgAAoXHx5d0jiblYhYT0'
          };
        });
      }
      if (typeof wx.onShareTimeline === 'function') {
        wx.onShareTimeline(function () {
          reportBranch('BCBgAAoXHx5d0jiblYhYT0', 2);
          return {
            title: '一眼回童年：亲手拼出 80/90 年代的童年记忆',
            imageUrl: 'assets/share/share_001.jpg',
            query: 'wxgamebranchid=BCBgAAoXHx5d0jiblYhYT0'
          };
        });
      }
    } catch (e) {}
  }

  function shareAppMessage(opts) {
    var title = (opts && opts.title) || '一眼回童年！快来一起回味 80/90 年代童年记忆';
    var imageUrl = (opts && opts.imageUrl) || 'assets/share/share_001.jpg';
    var dim = opts && opts.levelId;
    var query = 'wxgamebranchid=BCBgAAoXHx5d0jiblYhYT0';
    if (dim >= 1 && dim <= 100) {
      query += '&wxgamebranchdim=' + Math.floor(dim);
    }
    reportBranch('BCBgAAoXHx5d0jiblYhYT0', 1, dim);
    reportBranch('BCBgAAoXHx5d0jiblYhYT0', 2, dim);
    if (isWx && typeof wx.shareAppMessage === 'function') {
      try {
        wx.shareAppMessage({ title: title, imageUrl: imageUrl, query: query });
      } catch (e) {}
    }
  }

  // 微信原生「游戏圈」悬浮按钮（仅在首页无弹窗时显示，进局/弹窗自动隐藏，绝不遮挡任何界面）
  var _gameClubBtn = null;
  var _gameClubVisible = false;

  function syncGameClubButton(visible, rect) {
    if (!isWx || typeof wx.createGameClubButton !== 'function') return;
    if (visible) {
      if (!_gameClubBtn && rect) {
        try {
          _gameClubBtn = wx.createGameClubButton({
            icon: 'green',
            style: {
              left: Math.round(rect.left),
              top: Math.round(rect.top),
              width: Math.round(rect.width),
              height: Math.round(rect.height)
            }
          });
          _gameClubVisible = true;
        } catch (e) {
          _gameClubBtn = null;
        }
      } else if (_gameClubBtn && !_gameClubVisible) {
        try { _gameClubBtn.show(); } catch (e) {}
        _gameClubVisible = true;
      }
    } else {
      if (_gameClubBtn && _gameClubVisible) {
        try { _gameClubBtn.hide(); } catch (e) {}
        _gameClubVisible = false;
      }
    }
  }

  // 微信官方「评价与推荐」组件（wx.createPageManager + 官方固定 openlink 常量）
  var RECOMMEND_OPENLINK = 'TWFRCqV5WeM2AkMXhKwJ03MhfPOieJfAsvXKUbWvQFQtLyyA5etMPabBehga950uzfZcH3Vi3QeEh41xRGEVFw';
  var _recommendPM = null;
  var _recommendLoaded = false;
  var _recommendOnClose = null;

  function preloadGameRecommend() {
    if (!isWx || typeof wx.createPageManager !== 'function') return Promise.resolve(false);
    try {
      if (!_recommendPM) {
        _recommendPM = wx.createPageManager();
        if (typeof _recommendPM.on === 'function') {
          _recommendPM.on('destroy', function (res) {
            var isRec = !!(res && res.isRecommended);
            if (typeof _recommendOnClose === 'function') {
              var cb = _recommendOnClose;
              _recommendOnClose = null;
              cb(isRec);
            }
          });
          _recommendPM.on('error', function () {});
        }
      }
      if (_recommendLoaded) return Promise.resolve(true);
      return Promise.resolve(_recommendPM.load({ openlink: RECOMMEND_OPENLINK })).then(function () {
        _recommendLoaded = true;
        return true;
      }).catch(function () {
        return false;
      });
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  function showGameRecommend(onClosed) {
    _recommendOnClose = typeof onClosed === 'function' ? onClosed : null;
    if (!isWx || typeof wx.createPageManager !== 'function') {
      return Promise.resolve(false);
    }
    return preloadGameRecommend().then(function () {
      if (!_recommendPM) return false;
      try {
        return Promise.resolve(_recommendPM.show({ openlink: RECOMMEND_OPENLINK })).then(function () {
          return true;
        }).catch(function () {
          return false;
        });
      } catch (e) {
        return false;
      }
    });
  }

  var api = {
    isWx: isWx,
    getSystemInfo: getSystemInfo,
    createMainCanvas: createMainCanvas,
    createImage: createImage,
    loadImageWithRetry: loadImageWithRetry,
    loadSubpackage: loadSubpackage,
    isSubpackageLoaded: isSubpackageLoaded,
    getStorageSync: getStorageSync,
    setStorageSync: setStorageSync,
    removeStorageSync: removeStorageSync,
    vibrateShort: vibrateShort,
    onHide: onHide,
    onShow: onShow,
    bindPointerEvents: bindPointerEvents,
    saveImageToAlbum: saveImageToAlbum,
    getLocalDateStr: getLocalDateStr,
    reportEvent: reportEvent,
    reportBranch: reportBranch,
    initShareMenu: initShareMenu,
    shareAppMessage: shareAppMessage,
    syncGameClubButton: syncGameClubButton,
    preloadGameRecommend: preloadGameRecommend,
    showGameRecommend: showGameRecommend
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.wxAdapter = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
