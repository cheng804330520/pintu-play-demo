/**
 * 第 3.1 节 & FR-101：关卡加载与洗牌器
 * - 保证无碎片留在原位（derangement）
 * - 保证开局不存在任何已满足合并条件的相邻对（零白送）
 * - 自动按需加载分包并带 2 次重试加载图片
 */
(function (root) {
  var wxAdapter = (typeof require !== 'undefined') ? require('../platform/wxAdapter') : root.GameModules.wxAdapter;
  var MergeSystem = (typeof require !== 'undefined') ? require('./MergeSystem') : root.GameModules.MergeSystem;

  var imageCache = {};
  // 缩略图缓存与大图缓存分开：列表页/图鉴页只读缩略图，
  // 这样 768x1024 大图既不会在列表页被无谓解码，也不会因为分包未下载完而卡在“加载中”。
  var thumbCache = {};
  var thumbPending = {};

  function hasFixedPointOrPreMerge(board, rows, cols) {
    var n = rows * cols;
    for (var i = 0; i < n; i++) {
      if (board[i] === i) return true;
    }
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var pos = r * cols + c;
        if (c + 1 < cols && MergeSystem.isCorrectRelative(board, pos, pos + 1, cols)) {
          return true;
        }
        if (r + 1 < rows && MergeSystem.isCorrectRelative(board, pos, pos + cols, cols)) {
          return true;
        }
      }
    }
    return false;
  }

  function shuffleBoard(rows, cols) {
    var n = rows * cols;
    var board = new Array(n);
    for (var i = 0; i < n; i++) board[i] = i;

    for (var attempt = 0; attempt < 600; attempt++) {
      for (var j = n - 1; j > 0; j--) {
        var k = Math.floor(Math.random() * (j + 1));
        var tmp = board[j];
        board[j] = board[k];
        board[k] = tmp;
      }
      if (!hasFixedPointOrPreMerge(board, rows, cols)) {
        return board;
      }
    }

    // 极端兜底构造：按棋盘奇偶交错错位（保证无原位且无正确相邻）
    var fallback = new Array(n);
    var shift = Math.max(2, cols + 1);
    for (var idx = 0; idx < n; idx++) {
      fallback[idx] = (idx * 3 + shift) % n;
    }
    // 若 gcd(3, n) !== 1，退化为简单倒序交错
    var seen = {};
    var ok = true;
    for (var m = 0; m < n; m++) {
      if (seen[fallback[m]]) { ok = false; break; }
      seen[fallback[m]] = true;
    }
    if (ok && !hasFixedPointOrPreMerge(fallback, rows, cols)) {
      return fallback;
    }
    for (var p = 0; p < n; p++) {
      fallback[p] = (n - 1 - p);
    }
    if (n % 2 === 1) {
      var mid = Math.floor(n / 2);
      var t = fallback[mid];
      fallback[mid] = fallback[0];
      fallback[0] = t;
    }
    return fallback;
  }

  var imageLruKeys = [];
  var imagePending = {};
  var MAX_IMAGE_CACHE = 4;

  function _cacheFullImage(primarySrc, imgPath, img) {
    imageCache[primarySrc] = img;
    if (imgPath) imageCache[imgPath] = img;
    var idx = imageLruKeys.indexOf(primarySrc);
    if (idx >= 0) imageLruKeys.splice(idx, 1);
    imageLruKeys.push(primarySrc);
    while (imageLruKeys.length > MAX_IMAGE_CACHE) {
      var oldest = imageLruKeys.shift();
      delete imageCache[oldest];
    }
  }

  function preloadSubpackages(pkgName) {
    var target = pkgName || 'pkg_levels_1';
    wxAdapter.loadSubpackage(target).catch(function () {});
  }

  function isLevelImageCached(levelCfg) {
    if (!levelCfg) return false;
    var primarySrc = levelCfg.targetImg || levelCfg.img;
    return !!(imageCache[primarySrc] || imageCache[levelCfg.img]);
  }

  function loadLevelImage(levelCfg) {
    var primarySrc = levelCfg.targetImg || levelCfg.img;
    if (imageCache[primarySrc]) {
      _cacheFullImage(primarySrc, levelCfg.img, imageCache[primarySrc]);
      return Promise.resolve(imageCache[primarySrc]);
    }
    if (imageCache[levelCfg.img]) {
      _cacheFullImage(primarySrc, levelCfg.img, imageCache[levelCfg.img]);
      return Promise.resolve(imageCache[levelCfg.img]);
    }
    if (imagePending[primarySrc]) {
      return imagePending[primarySrc];
    }

    var subPromise = levelCfg.subpackage
      ? wxAdapter.loadSubpackage(levelCfg.subpackage)
      : Promise.resolve();

    imagePending[primarySrc] = subPromise.then(function () {
      return wxAdapter.loadImageWithRetry(primarySrc, 2).then(function (img) {
        delete imagePending[primarySrc];
        _cacheFullImage(primarySrc, levelCfg.img, img);
        return img;
      }).catch(function () {
        var fb = levelCfg.fallbackImg || levelCfg.img;
        return wxAdapter.loadImageWithRetry(fb, 2).then(function (img) {
          delete imagePending[primarySrc];
          _cacheFullImage(primarySrc, levelCfg.img, img);
          return img;
        }).catch(function (err) {
          delete imagePending[primarySrc];
          throw err;
        });
      });
    }).catch(function (err) {
      delete imagePending[primarySrc];
      throw err;
    });

    return imagePending[primarySrc];
  }

  function getCachedImage(imgPath) {
    return imageCache[imgPath] || null;
  }

  /**
   * 加载列表页/图鉴页用的缩略图（主包 assets/thumbs，不依赖分包）
   * - 同一路径并发调用只会真正发起一次请求
   * - 失败重试 2 次；最终仍失败则返回 null，由 UI 显示占位，不影响其它卡片
   */
  function loadThumb(levelCfg) {
    var src = levelCfg && levelCfg.thumb;
    if (!src) return Promise.resolve(null);
    if (thumbCache[src]) return Promise.resolve(thumbCache[src]);
    if (thumbPending[src]) return thumbPending[src];

    thumbPending[src] = wxAdapter.loadImageWithRetry(src, 2).then(function (img) {
      thumbCache[src] = img;
      delete thumbPending[src];
      return img;
    }).catch(function () {
      delete thumbPending[src];
      return null;
    });
    return thumbPending[src];
  }

  function getThumb(thumbPath) {
    return thumbCache[thumbPath] || null;
  }

  function releaseLevelImage(levelCfg) {
    var primary = levelCfg && (levelCfg.targetImg || levelCfg.img);
    if (!primary) return;
    delete imageCache[primary];
    if (levelCfg.img) delete imageCache[levelCfg.img];
    if (levelCfg.fallbackImg) delete imageCache[levelCfg.fallbackImg];
  }

  /**
   * 第 1 关（4×3）专属教学开局布局：
   * - 零原位碎片、零预合并（严格合规）
   * - 第 1 步将 pos 1(块0) 拖到 pos 3 即刻与 pos 4(块1) 合并；
   * - 第 2 步将 pos 0(块2) 拖到 pos 5 即刻合成 3 连大块，10 秒内体验核心爽感
   */
  function getTutorialBoardLevel1() {
    return [2, 0, 9, 7, 1, 10, 5, 11, 3, 6, 4, 8];
  }

  var api = {
    shuffleBoard: shuffleBoard,
    getTutorialBoardLevel1: getTutorialBoardLevel1,
    hasFixedPointOrPreMerge: hasFixedPointOrPreMerge,
    preloadSubpackages: preloadSubpackages,
    isLevelImageCached: isLevelImageCached,
    loadLevelImage: loadLevelImage,
    getCachedImage: getCachedImage,
    loadThumb: loadThumb,
    getThumb: getThumb,
    releaseLevelImage: releaseLevelImage
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.LevelLoader = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
