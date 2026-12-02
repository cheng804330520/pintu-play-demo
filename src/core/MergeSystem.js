/**
 * 第 3.3 节 & FR-103：自动合并系统（并查集实现）
 * - 只看相对位置：两相邻块在原图中的行列差与棋盘行列差一致即合并
 * - 追踪已合并的 tile 对（按 homeIndex 对去重），确保只有「新形成的拼合」才触发闪光和音效
 * - 支持规则 A3：移动合并组覆盖到另一合并组时，全盘按并查集重算连通块，
 *   当前拖动组内部相对位置不变故 100% 保持完整，被波及的另一组自然拆离被顶走的部分
 */
(function (root) {
  function MergeSystem(rows, cols) {
    this.rows = rows;
    this.cols = cols;
    this.n = rows * cols;
    this.parent = new Int32Array(this.n);
    this.size = new Int32Array(this.n);
    this.groupCount = this.n;
    this.mergedTilePairs = {}; // key: "minTile-maxTile" -> true
    this.edgeMerged = new Uint8Array(this.n * 4); // 每个格子 [top, right, bottom, left] 是否与邻居合并
  }

  MergeSystem.prototype._find = function (x) {
    var r = x;
    while (this.parent[r] !== r) {
      r = this.parent[r];
    }
    var cur = x;
    while (cur !== r) {
      var next = this.parent[cur];
      this.parent[cur] = r;
      cur = next;
    }
    return r;
  };

  MergeSystem.prototype.find = MergeSystem.prototype._find;

  MergeSystem.prototype._union = function (a, b) {
    var ra = this._find(a);
    var rb = this._find(b);
    if (ra === rb) return false;
    if (this.size[ra] < this.size[rb]) {
      var tmp = ra; ra = rb; rb = tmp;
    }
    this.parent[rb] = ra;
    this.size[ra] += this.size[rb];
    this.groupCount--;
    return true;
  };

  MergeSystem.isCorrectRelative = function (board, posA, posB, cols) {
    var rA = Math.floor(posA / cols);
    var cA = posA % cols;
    var rB = Math.floor(posB / cols);
    var cB = posB % cols;
    var dr = rB - rA;
    var dc = cB - cA;
    if (Math.abs(dr) + Math.abs(dc) !== 1) return false;

    var tileA = board[posA];
    var tileB = board[posB];
    var hrA = Math.floor(tileA / cols);
    var hcA = tileA % cols;
    var hrB = Math.floor(tileB / cols);
    var hcB = tileB % cols;
    return (hrB - hrA === dr) && (hcB - hcA === dc);
  };

  /**
   * 重新计算整盘并查集，并返回本次新产生的合并信息
   * @param {number[]} board - 长度 rows*cols，board[pos] = tileHomeIndex
   * @param {boolean} silent - 初始化/读档时为 true，不视为新合并
   */
  MergeSystem.prototype.recompute = function (board, silent) {
    var rows = this.rows;
    var cols = this.cols;
    var n = this.n;

    for (var i = 0; i < n; i++) {
      this.parent[i] = i;
      this.size[i] = 1;
      var base = i * 4;
      this.edgeMerged[base] = 0;
      this.edgeMerged[base + 1] = 0;
      this.edgeMerged[base + 2] = 0;
      this.edgeMerged[base + 3] = 0;
    }
    this.groupCount = n;

    var nextPairs = {};
    var newlyMergedPositions = {};
    var newMergeCount = 0;

    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var pos = r * cols + c;
        // 检查右邻
        if (c + 1 < cols) {
          var rightPos = pos + 1;
          if (MergeSystem.isCorrectRelative(board, pos, rightPos, cols)) {
            this._union(pos, rightPos);
            this.edgeMerged[pos * 4 + 1] = 1;       // pos 的右边
            this.edgeMerged[rightPos * 4 + 3] = 1;  // rightPos 的左边
            var t1 = board[pos], t2 = board[rightPos];
            var pk1 = t1 < t2 ? (t1 + '-' + t2) : (t2 + '-' + t1);
            nextPairs[pk1] = true;
            if (!silent && !this.mergedTilePairs[pk1]) {
              newMergeCount++;
              newlyMergedPositions[pos] = true;
              newlyMergedPositions[rightPos] = true;
            }
          }
        }
        // 检查下邻
        if (r + 1 < rows) {
          var downPos = pos + cols;
          if (MergeSystem.isCorrectRelative(board, pos, downPos, cols)) {
            this._union(pos, downPos);
            this.edgeMerged[pos * 4 + 2] = 1;      // pos 的下边
            this.edgeMerged[downPos * 4 + 0] = 1;  // downPos 的上边
            var t3 = board[pos], t4 = board[downPos];
            var pk2 = t3 < t4 ? (t3 + '-' + t4) : (t4 + '-' + t3);
            nextPairs[pk2] = true;
            if (!silent && !this.mergedTilePairs[pk2]) {
              newMergeCount++;
              newlyMergedPositions[pos] = true;
              newlyMergedPositions[downPos] = true;
            }
          }
        }
      }
    }

    this.mergedTilePairs = nextPairs;

    // 收集本次新合并涉及到的完整连通组格子，用于播放整组描边闪光
    var flashCells = [];
    var maxNewGroupSize = 0;
    if (newMergeCount > 0) {
      var touchedRoots = {};
      for (var k in newlyMergedPositions) {
        if (newlyMergedPositions.hasOwnProperty(k)) {
          var rt = this._find(Number(k));
          touchedRoots[rt] = true;
          if (this.size[rt] > maxNewGroupSize) {
            maxNewGroupSize = this.size[rt];
          }
        }
      }
      for (var p = 0; p < n; p++) {
        if (touchedRoots[this._find(p)]) {
          flashCells.push(p);
        }
      }
    }

    return {
      newMergeCount: newMergeCount,
      flashCells: flashCells,
      maxNewGroupSize: maxNewGroupSize,
      groupCount: this.groupCount,
      isWin: this.isWin(board)
    };
  };

  MergeSystem.prototype.getGroupCells = function (pos) {
    var rootId = this._find(pos);
    var res = [];
    for (var i = 0; i < this.n; i++) {
      if (this._find(i) === rootId) {
        res.push(i);
      }
    }
    return res;
  };

  /**
   * dir: 0=top, 1=right, 2=bottom, 3=left
   */
  MergeSystem.prototype.isEdgeMerged = function (pos, dir) {
    return this.edgeMerged[pos * 4 + dir] === 1;
  };

  MergeSystem.prototype.getGroupSize = function (pos) {
    return this.size[this._find(pos)];
  };

  MergeSystem.prototype.isWin = function (board) {
    if (this.groupCount !== 1) return false;
    if (board) {
      for (var i = 0; i < this.n; i++) {
        if (board[i] !== i) return false;
      }
    }
    return true;
  };

  MergeSystem.prototype.getCompletionRatio = function () {
    if (this.n <= 1) return 1;
    return Math.max(0, Math.min(1, (this.n - this.groupCount) / (this.n - 1)));
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MergeSystem;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.MergeSystem = MergeSystem;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
