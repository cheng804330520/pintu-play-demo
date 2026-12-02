/**
 * 怀旧水彩风格 Canvas 2D UI 系统（v1.0 完整 MVP 版）
 * 覆盖：首页路线图、体力/金币顶栏、四外围入口（图鉴/签到/任务/兑换）、
 *       局内三道具栏（提示/原图/磁铁）、图鉴大图与保存壁纸、适龄提示与健康忠告合规弹窗
 */
(function (root) {
  var TimerSystem = (typeof require !== 'undefined') ? require('../core/TimerSystem') : root.GameModules.TimerSystem;

  // 圆润亲和、100%系统内置免费可商用圆体/人文无衬线字体栈
  var FONT_FAMILY = '"YouYuan", "幼圆", "STYuanti-SC-Regular", "Yuanti SC", "PingFang SC", "HarmonyOS Sans SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

  var COLORS = {
    bgTop: '#FCF6EA',
    bgBottom: '#EFE2C6',
    card: '#FFFBF2',
    cardBorder: '#DFC9A6',
    textDark: '#47311E',
    textMuted: '#86694D',
    accent: '#D9822B',
    accentDark: '#B56318',
    accentSoft: '#FBEBD2',
    green: '#558B5B',
    greenSoft: '#E6F1E6',
    red: '#D6453A',
    redSoft: '#FCE5E2',
    gold: '#F2B705',
    disabled: '#C9BEB0'
  };

  function CanvasUI() {
    this.buttons = [];
  }

  CanvasUI.prototype.beginFrame = function () {
    this.buttons.length = 0;
  };

  CanvasUI.prototype.registerHit = function (id, x, y, w, h, data) {
    this.buttons.push({ id: id, x: x, y: y, w: w, h: h, data: data });
  };

  CanvasUI.prototype.hitTest = function (px, py) {
    for (var i = this.buttons.length - 1; i >= 0; i--) {
      var b = this.buttons[i];
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
        return b;
      }
    }
    return null;
  };

  function roundRect(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawImageCover(ctx, img, dx, dy, dw, dh) {
    var iw = img.width || 768;
    var ih = img.height || 1024;
    var srcRatio = iw / ih;
    var dstRatio = dw / dh;
    var sx = 0, sy = 0, sw = iw, sh = ih;
    if (srcRatio > dstRatio) {
      sw = ih * dstRatio;
      sx = (iw - sw) * 0.5;
    } else {
      sh = iw / dstRatio;
      sy = (ih - sh) * 0.35; // 偏上取景，优先露出人物脸部与动作主体
    }
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    var chars = String(text || '').split('');
    var line = '';
    var curY = y;
    for (var i = 0; i < chars.length; i++) {
      var testLine = line + chars[i];
      if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
        ctx.fillText(line, x, curY);
        line = chars[i];
        curY += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
    }
    return curY;
  }

  CanvasUI.prototype.drawBackground = function (ctx, w, h) {
    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, COLORS.bgTop);
    grad.addColorStop(1, COLORS.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#F3CFA0';
    ctx.beginPath();
    ctx.arc(w * 0.9, h * 0.12, w * 0.36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#C7D9BE';
    ctx.beginPath();
    ctx.arc(w * 0.08, h * 0.88, w * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  CanvasUI.prototype.drawButton = function (ctx, opts) {
    var x = opts.x, y = opts.y, w = opts.w, h = opts.h;
    var r = opts.radius || 14;
    var disabled = !!opts.disabled;
    var variant = opts.variant || 'primary';

    ctx.save();
    if (variant === 'primary') {
      // 3px 立体底沿（实体按压质感）
      ctx.fillStyle = disabled ? '#A59A8B' : '#9C4D0E';
      roundRect(ctx, x, y + 3, w, h, r);
      ctx.fill();
      var g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, disabled ? '#D2C7B9' : '#F2A846');
      g.addColorStop(1, disabled ? '#BEB2A2' : '#D47218');
      ctx.fillStyle = g;
      roundRect(ctx, x, y, w, h, r);
      ctx.fill();
      if (!disabled) {
        ctx.strokeStyle = 'rgba(255, 246, 224, 0.52)';
        ctx.lineWidth = 1.1;
        roundRect(ctx, x + 1, y + 1, w - 2, h - 2, Math.max(2, r - 1));
        ctx.stroke();
      }
    } else if (variant === 'secondary') {
      ctx.fillStyle = disabled ? '#CFC5B5' : '#C9AE86';
      roundRect(ctx, x, y + 2.5, w, h, r);
      ctx.fill();
      var sg = ctx.createLinearGradient(x, y, x, y + h);
      sg.addColorStop(0, disabled ? '#E8DFD1' : '#FFFDF7');
      sg.addColorStop(1, disabled ? '#DDD2C1' : '#F5E7CE');
      ctx.fillStyle = sg;
      ctx.strokeStyle = disabled ? '#CCC1B1' : '#CEB084';
      ctx.lineWidth = 1.3;
      roundRect(ctx, x, y, w, h, r);
      ctx.fill();
      ctx.stroke();
    } else if (variant === 'danger') {
      ctx.fillStyle = disabled ? '#A59A8B' : '#992820';
      roundRect(ctx, x, y + 3, w, h, r);
      ctx.fill();
      var dg = ctx.createLinearGradient(x, y, x, y + h);
      dg.addColorStop(0, disabled ? '#D2C7B9' : '#E55A4E');
      dg.addColorStop(1, disabled ? '#BEB2A2' : '#C5362B');
      ctx.fillStyle = dg;
      roundRect(ctx, x, y, w, h, r);
      ctx.fill();
    } else if (variant === 'green') {
      ctx.fillStyle = disabled ? '#A8B5A9' : '#35613A';
      roundRect(ctx, x, y + 3, w, h, r);
      ctx.fill();
      var gg = ctx.createLinearGradient(x, y, x, y + h);
      gg.addColorStop(0, disabled ? '#C4D0C5' : '#65A06B');
      gg.addColorStop(1, disabled ? '#B1C0B2' : '#467D4C');
      ctx.fillStyle = gg;
      roundRect(ctx, x, y, w, h, r);
      ctx.fill();
    } else if (variant === 'pill') {
      ctx.fillStyle = 'rgba(255, 250, 240, 0.94)';
      ctx.strokeStyle = '#D9C3A3';
      ctx.lineWidth = 1.2;
      roundRect(ctx, x, y, w, h, h / 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.fillStyle = (variant === 'primary' || variant === 'danger' || variant === 'green')
      ? '#FFFDF8'
      : (disabled ? '#9E9080' : COLORS.textDark);
    var mainFs = (opts.fontSize || 14) + 1.2;
    ctx.font = (opts.fontWeight || '800') + ' ' + mainFs + 'px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (opts.sublabel) {
      ctx.fillText(opts.label, x + w / 2, y + h / 2 - 7.5);
      ctx.font = '600 11.8px ' + FONT_FAMILY;
      ctx.globalAlpha = 0.92;
      ctx.fillText(opts.sublabel, x + w / 2, y + h / 2 + 9.5);
    } else {
      ctx.fillText(opts.label, x + w / 2, y + h / 2 + 0.5);
    }

    // 右上角红点提示
    if (opts.badgeDot) {
      ctx.beginPath();
      ctx.arc(x + w - 7, y + 7, 5, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.red;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();

    if (!disabled && opts.id) {
      this.registerHit(opts.id, x, y, w, h, opts.data);
    }
  };

  CanvasUI.prototype.drawStar = function (ctx, cx, cy, outerR, filled) {
    var innerR = outerR * 0.45;
    ctx.save();
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var r = (i % 2 === 0) ? outerR : innerR;
      var angle = -Math.PI / 2 + (i * Math.PI) / 5;
      var sx = cx + Math.cos(angle) * r;
      var sy = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fillStyle = filled ? COLORS.gold : '#E2D4BC';
    ctx.fill();
    ctx.strokeStyle = filled ? '#C28A00' : '#C8B89C';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  };

  /**
   * 首页专属背景：温润胡桃木书桌底纹 + 摊开的做旧怀旧牛皮相册页 + 右下角手绘银杏叶书签装饰（100%原创）
   */
  CanvasUI.prototype._drawScrapbookDeskBg = function (ctx, w, h) {
    // 1. 暖棕胡桃木书桌底色
    var wood = ctx.createLinearGradient(0, 0, w, h);
    wood.addColorStop(0, '#7F5A3B');
    wood.addColorStop(0.5, '#6B492D');
    wood.addColorStop(1, '#583A22');
    ctx.fillStyle = wood;
    ctx.fillRect(0, 0, w, h);

    // 细腻木纹横条
    ctx.save();
    ctx.strokeStyle = 'rgba(42, 24, 10, 0.14)';
    ctx.lineWidth = 2;
    for (var wy = 18; wy < h; wy += 26) {
      ctx.beginPath();
      ctx.moveTo(0, wy);
      ctx.bezierCurveTo(w * 0.35, wy - 4, w * 0.65, wy + 5, w, wy - 2);
      ctx.stroke();
    }
    ctx.restore();

    // 2. 摊开的复古怀旧相册纸页（带柔和投影与微微做旧边缘）
    var padX = 8;
    var padTop = 6;
    var pageH = h - 68;
    ctx.save();
    ctx.shadowColor = 'rgba(22, 12, 4, 0.42)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;
    var paper = ctx.createLinearGradient(0, padTop, 0, pageH);
    paper.addColorStop(0, '#F8F0DC');
    paper.addColorStop(0.55, '#F3E6CA');
    paper.addColorStop(1, '#E8D5B0');
    ctx.fillStyle = paper;
    roundRect(ctx, padX, padTop, w - padX * 2, pageH, 14);
    ctx.fill();
    ctx.restore();

    // 相册纸内圈复古双线装帧框
    ctx.save();
    ctx.strokeStyle = 'rgba(166, 130, 86, 0.32)';
    ctx.lineWidth = 1.2;
    roundRect(ctx, padX + 6, padTop + 6, w - (padX + 6) * 2, pageH - 12, 10);
    ctx.stroke();

    // 柔和怀旧水彩晕染暗纹（营造手账氛围，不喧宾夺主）
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#E4B87C';
    ctx.beginPath();
    ctx.arc(w * 0.85, h * 0.24, w * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#A8C49E';
    ctx.beginPath();
    ctx.arc(w * 0.16, h * 0.66, w * 0.30, 0, Math.PI * 2);
    ctx.fill();

    // 左上角复古红蓝木纹铅笔小装饰（原创手账元素）
    ctx.globalAlpha = 0.85;
    ctx.translate(w - 34, pageH - 42);
    ctx.rotate(-0.62);
    ctx.fillStyle = '#C94B38';
    roundRect(ctx, -6, -34, 12, 52, 2);
    ctx.fill();
    ctx.fillStyle = '#F2D6A7';
    ctx.beginPath();
    ctx.moveTo(-6, -34);
    ctx.lineTo(0, -48);
    ctx.lineTo(6, -34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3B281A';
    ctx.beginPath();
    ctx.moveTo(-2, -43);
    ctx.lineTo(0, -48);
    ctx.lineTo(2, -43);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  /**
   * 左侧悬浮怀旧图标浮标（每日任务 / 七日签到 / 我的战绩）
   */
  CanvasUI.prototype._drawSideIconBtn = function (ctx, opts) {
    var cx = opts.cx, cy = opts.cy;
    ctx.save();
    // 轻盈暖白圆底 + 投影
    ctx.shadowColor = 'rgba(54, 34, 14, 0.26)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF9EC';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.strokeStyle = '#B89162';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (opts.icon === 'tasks') {
      // 小记事本 + 铅笔
      ctx.fillStyle = '#F6E2B8';
      ctx.strokeStyle = '#523620';
      ctx.lineWidth = 1.4;
      roundRect(ctx, cx - 9, cy - 11, 16, 21, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#B58958';
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy - 4); ctx.lineTo(cx + 3, cy - 4);
      ctx.moveTo(cx - 5, cy + 1); ctx.lineTo(cx + 3, cy + 1);
      ctx.moveTo(cx - 5, cy + 6); ctx.lineTo(cx + 1, cy + 6);
      ctx.stroke();
      // 小红铅笔
      ctx.strokeStyle = '#D6453A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + 3, cy + 4); ctx.lineTo(cx + 11, cy - 7);
      ctx.stroke();
    } else if (opts.icon === 'signin') {
      // 小日历 + 绿勾
      ctx.fillStyle = '#FFFDF7';
      ctx.strokeStyle = '#523620';
      ctx.lineWidth = 1.4;
      roundRect(ctx, cx - 10, cy - 9, 20, 19, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D95B43';
      ctx.fillRect(cx - 10, cy - 9, 20, 6);
      ctx.strokeStyle = '#4B8B52';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy + 2);
      ctx.lineTo(cx - 1, cy + 6);
      ctx.lineTo(cx + 6, cy - 1);
      ctx.stroke();
    } else if (opts.icon === 'stats') {
      // 复古奖杯/战绩勋章
      ctx.fillStyle = '#F2B705';
      ctx.strokeStyle = '#523620';
      ctx.lineWidth = 1.4;
      roundRect(ctx, cx - 8, cy - 10, 16, 12, 4);
      ctx.fill();
      ctx.stroke();
      // 左右杯耳
      ctx.beginPath();
      ctx.arc(cx - 8, cy - 5, 3.5, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 8, cy - 5, 3.5, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      // 底座
      ctx.fillStyle = '#8C5B32';
      ctx.fillRect(cx - 2.5, cy + 2, 5, 5);
      roundRect(ctx, cx - 7, cy + 6, 14, 4, 2);
      ctx.fill();
      ctx.stroke();
    } else if (opts.icon === 'shop') {
      // 复古小礼盒/金袋
      ctx.fillStyle = '#E89B3C';
      ctx.strokeStyle = '#523620';
      ctx.lineWidth = 1.4;
      roundRect(ctx, cx - 10, cy - 6, 20, 16, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D6453A';
      ctx.fillRect(cx - 2, cy - 6, 4, 16);
      ctx.fillRect(cx - 10, cy - 1, 20, 3.5);
      // 蝴蝶结
      ctx.beginPath();
      ctx.arc(cx - 4, cy - 8, 3.5, 0, Math.PI * 2);
      ctx.arc(cx + 4, cy - 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (opts.badgeDot) {
      ctx.beginPath();
      ctx.arc(cx + 16, cy - 16, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#E03E32';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // 下方清晰圆润深棕描边字（字号放大更易读）
    ctx.font = '800 12.2px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#FFF9EC';
    ctx.strokeText(opts.label, cx, cy + 24);
    ctx.fillStyle = '#47311E';
    ctx.fillText(opts.label, cx, cy + 24);
    ctx.restore();

    this.registerHit(opts.id, cx - 26, cy - 24, 52, 62);
  };

  /**
   * 首页（方向3重塑：怀旧手账相册桌 + 顶部紧凑资源栏 + S型错落老照片路线图 + 左侧浮标 + 木纹底导航）
   */
  CanvasUI.prototype.renderHome = function (ctx, sysInfo, state) {
    var w = sysInfo.width;
    var h = sysInfo.height;
    this._drawScrapbookDeskBg(ctx, w, h);

    var hasMenu = !!(sysInfo.menuRect && sysInfo.menuRect.height > 0);
    // 避让顶部刘海与右侧“更多游戏+胶囊”双胶囊区（留出右侧 178px 或下移到安全区）
    var topY = hasMenu ? Math.max(sysInfo.safeTop + 6, sysInfo.menuRect.top) : (sysInfo.safeTop + 8);
    var barH = 30;
    var availLeftW = w - 182; // 右侧固定留出 182px 避让“更多游戏”与官方胶囊

    // 1. 顶部 1 行游戏化资源栏（复古圆章设置 + 红心体力条 + 道具库存条）
    var setCx = 30, setCy = topY + barH / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(setCx, setCy, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#4E6B9C';
    ctx.fill();
    ctx.strokeStyle = '#FFF7E6';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 10.5px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('设置', setCx, setCy + 0.5);
    ctx.restore();
    this.registerHit('home_settings', setCx - 17, setCy - 17, 34, 34);

    // 体力红心条
    var stamX = 50;
    var stamW = Math.max(78, Math.min(92, Math.floor((availLeftW - 56) * 0.48)));
    ctx.save();
    ctx.fillStyle = '#7A4234';
    roundRect(ctx, stamX, topY + 2, stamW, barH - 4, (barH - 4) / 2);
    ctx.fill();
    ctx.strokeStyle = '#E6C69C';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(stamX + 11, setCy, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = '#D9453A';
    ctx.fill();
    ctx.strokeStyle = '#FFF5E6';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 11px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(state.save.stamina), stamX + 11, setCy + 0.5);

    var stamLabel = state.save.stamina >= 5 ? '已满+' : TimerSystem.formatTime(state.nextRecoverSec);
    ctx.fillStyle = '#FFFDF8';
    ctx.font = '700 11px ' + FONT_FAMILY;
    ctx.fillText(stamLabel, stamX + 19 + (stamW - 19) / 2, setCy + 0.5);
    ctx.restore();
    this.registerHit('open_stamina', stamX, topY, stamW, barH);

    // 道具库存胶囊（提示×N · 磁铁×M，点击直达每日任务获取更多道具）
    var propX = stamX + stamW + 6;
    var propW = Math.max(76, Math.min(96, availLeftW - propX));
    ctx.save();
    ctx.fillStyle = '#536A47';
    roundRect(ctx, propX, topY + 2, propW, barH - 4, (barH - 4) / 2);
    ctx.fill();
    ctx.strokeStyle = '#E6C69C';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#FFFDF5';
    ctx.font = '700 10.5px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('提示' + (state.save.propHints || 0) + ' · 磁' + (state.save.propMagnets || 0), propX + propW / 2, setCy + 0.5);
    ctx.restore();
    this.registerHit('open_tasks', propX, topY, propW, barH);

    // 适龄提示由微信平台统一展示，此处不再自绘徽章与热区（备案合规整改）

    // 1.5 吸顶智能卷章导航横条（随上下滑动实时显示当前浏览卷 + 点击「选卷直达 ›」一键电梯跳卷）
    var bottomPad = Math.min(12, Math.floor((sysInfo.safeBottom || 0) * 0.45));
    var bottomNavH = 42 + bottomPad;
    var chBarY = topY + barH + 10;
    var chBarH = 28;
    var routeTop = chBarY + chBarH + 8;
    var routeBottom = h - bottomNavH - 8;
    var viewH = Math.max(280, routeBottom - routeTop);

    var levels = state.levels || [];
    var CARD_PITCH = 128;
    var CHAPTER_HEADER_H = 42;
    var CHAPTER_BLOCK_H = CHAPTER_HEADER_H + 10 * CARD_PITCH; // 每卷 10 关的总高度 = 1322px
    var totalChapters = Math.max(1, Math.ceil(levels.length / 10));
    var totalContentH = totalChapters * CHAPTER_BLOCK_H + 132;
    var maxScrollY = Math.max(0, totalContentH - viewH);
    var scrollY = Math.max(0, Math.min(maxScrollY, state.homeScrollY || 0));

    // expose geometry for App.js touch scrolling & level targeting
    this.feedViewport = {
      top: routeTop,
      bottom: routeBottom,
      viewH: viewH,
      maxScrollY: maxScrollY,
      cardPitch: CARD_PITCH,
      chapterHeaderH: CHAPTER_HEADER_H,
      chapterBlockH: CHAPTER_BLOCK_H
    };

    // 根据当前视野中心计算正在浏览哪一卷（吸顶实时联动！）
    var centerVirtualY = scrollY + viewH * 0.32;
    var activeChIdx = Math.min(totalChapters - 1, Math.max(0, Math.floor(centerVirtualY / CHAPTER_BLOCK_H)));
    var activeStartLv = activeChIdx * 10 + 1;
    var curChapter = state.getChapterForLevel ? state.getChapterForLevel(activeStartLv) : null;
    if (curChapter) {
      var chCollected = 0;
      for (var cl = curChapter.startLevel; cl <= curChapter.endLevel; cl++) {
        if ((state.save.stars[cl] || 0) > 0) chCollected++;
      }
      var chBarW = Math.min(w - 28, 342);
      var chBarX = Math.floor((w - chBarW) / 2);

      ctx.save();
      ctx.fillStyle = 'rgba(248, 236, 210, 0.95)';
      ctx.strokeStyle = 'rgba(138, 103, 65, 0.65)';
      ctx.lineWidth = 1.4;
      roundRect(ctx, chBarX, chBarY, chBarW, chBarH, 14);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(chBarX + 14, chBarY + chBarH / 2, 5, 0, Math.PI * 2);
      ctx.fillStyle = curChapter.color || '#8C6239';
      ctx.fill();

      ctx.fillStyle = '#4A311D';
      ctx.font = '800 13.2px ' + FONT_FAMILY;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('第' + curChapter.index + '卷 ·《' + curChapter.name + '》', chBarX + 24, chBarY + chBarH / 2 + 0.5);

      ctx.fillStyle = '#806448';
      ctx.font = '700 12px ' + FONT_FAMILY;
      ctx.fillText('已集 ' + chCollected + '/10', chBarX + 166, chBarY + chBarH / 2 + 0.5);

      var pickW = 74, pickH = 22;
      var pickX = chBarX + chBarW - pickW - 4;
      var pickY = chBarY + (chBarH - pickH) / 2;
      ctx.fillStyle = '#8C5B32';
      roundRect(ctx, pickX, pickY, pickW, pickH, 11);
      ctx.fill();
      ctx.fillStyle = '#FFFDF5';
      ctx.font = '800 11.5px ' + FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.fillText('选卷电梯 ›', pickX + pickW / 2, pickY + pickH / 2 + 0.5);
      ctx.restore();
      this.registerHit('open_chapters', chBarX, chBarY - 2, chBarW, chBarH + 4, { activeChapterIndex: curChapter.index });
    }

    // 1.6 新手次留引导气泡：通关第 2 关回主页后，在右上角胶囊下方温和提示「添加到我的小程序」（点一次即关闭）
    if ((state.save.unlockedLevel || 1) >= 3 && !state.save.addMyMiniTipDismissed) {
      var tipW = 196, tipH = 26;
      var tipX = w - tipW - 12;
      var tipY = topY + barH + 5;
      var arrowX = hasMenu ? Math.min(w - 28, Math.max(tipX + 20, sysInfo.menuRect.left + 22)) : (w - 58);
      ctx.save();
      ctx.fillStyle = 'rgba(71, 49, 30, 0.94)';
      roundRect(ctx, tipX, tipY, tipW, tipH, 13);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(arrowX - 5, tipY);
      ctx.lineTo(arrowX, tipY - 6);
      ctx.lineTo(arrowX + 5, tipY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#E8C58E';
      ctx.lineWidth = 1;
      roundRect(ctx, tipX, tipY, tipW, tipH, 13);
      ctx.stroke();
      ctx.fillStyle = '#FFF9EC';
      ctx.font = '700 10.5px ' + FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('点上方 ··· 添加到我的小程序  ×', tipX + tipW / 2, tipY + tipH / 2 + 0.5);
      ctx.restore();
      this.registerHit('dismiss_add_tip', tipX, tipY - 4, tipW, tipH + 8);
    }

    // 2. 200 关上下丝滑滚动 Feed 流（左侧固定留出 58px 给侧边三图标，零遮挡）
    var unlockAll = !!(state.save.settings && state.save.settings.unlockAllPrototype);
    var curRun = state.save.currentRun;
    var focusLvId = (curRun && curRun.levelId) ? curRun.levelId : (state.save.unlockedLevel || 1);

    var cardW = Math.min(202, Math.floor(w * 0.52));
    var cardH = 122;
    var leftCardX = 62;
    var rightCardX = w - cardW - 18;

    var getCardGeom = function (lvIndex) {
      var cIdx = Math.floor(lvIndex / 10);
      var inCh = lvIndex % 10;
      var vy = cIdx * CHAPTER_BLOCK_H + CHAPTER_HEADER_H + inCh * CARD_PITCH;
      var isRight = (inCh % 2 === 1);
      return {
        x: isRight ? rightCardX : leftCardX,
        vy: vy,
        sy: routeTop + vy - scrollY,
        rot: isRight ? 0.02 : -0.02
      };
    };

    ctx.save();
    roundRect(ctx, 8, routeTop, w - 16, viewH, 10);
    ctx.clip();

    // 确定当前视野内的关卡索引范围（只渲染可见项，60fps 丝滑零卡顿）
    var firstCh = Math.max(0, Math.floor((scrollY - 160) / CHAPTER_BLOCK_H));
    var lastCh = Math.min(totalChapters - 1, Math.floor((scrollY + viewH + 160) / CHAPTER_BLOCK_H));
    var startLvIdx = firstCh * 10;
    var endLvIdx = Math.min(levels.length - 1, (lastCh + 1) * 10 - 1);

    // 2.1 先绘制同卷内相邻卡片之间的复古虚线足迹曲线
    ctx.save();
    ctx.strokeStyle = 'rgba(116, 78, 44, 0.50)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    if (ctx.setLineDash) ctx.setLineDash([9, 9]);
    for (var pi = startLvIdx; pi <= endLvIdx; pi++) {
      if (pi % 10 === 0) continue; // 跨卷分割横幅处断开足迹线
      var gPrev = getCardGeom(pi - 1);
      var gCur = getCardGeom(pi);
      if (gCur.sy < routeTop - 160 || gPrev.sy > routeBottom + 160) continue;
      var p1x = gPrev.x + cardW * 0.5, p1y = gPrev.sy + cardH * 0.5;
      var p2x = gCur.x + cardW * 0.5, p2y = gCur.sy + cardH * 0.5;
      var ctrlX = (pi % 2 === 1) ? (w * 0.76) : (w * 0.28);
      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.quadraticCurveTo(ctrlX, (p1y + p2y) * 0.5, p2x, p2y);
      ctx.stroke();
    }
    if (ctx.setLineDash) ctx.setLineDash([]);
    ctx.restore();

    // 2.2 绘制各卷章节分割书签条 + 老照片关卡卡片
    for (var i = startLvIdx; i <= endLvIdx; i++) {
      var lv = levels[i];
      if (!lv) continue;

      // 每卷开头绘制复古卷章书签分隔条
      if (i % 10 === 0) {
        var chObj = state.getChapterForLevel ? state.getChapterForLevel(lv.id) : null;
        var headerSy = routeTop + Math.floor(i / 10) * CHAPTER_BLOCK_H - scrollY + 6;
        if (chObj && headerSy > routeTop - 44 && headerSy < routeBottom + 20) {
          var divW = Math.min(264, w - 92);
          var divX = leftCardX + Math.floor((w - leftCardX - 18 - divW) / 2);
          ctx.save();
          ctx.fillStyle = 'rgba(140, 91, 50, 0.14)';
          ctx.strokeStyle = 'rgba(140, 91, 50, 0.42)';
          ctx.lineWidth = 1.2;
          roundRect(ctx, divX, headerSy, divW, 28, 14);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#5C3A1E';
          ctx.font = '800 12.8px ' + FONT_FAMILY;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('— 第 ' + chObj.index + ' 卷 ·《' + chObj.name + '》 (' + chObj.startLevel + '-' + chObj.endLevel + '关) —', divX + divW / 2, headerSy + 14.5);
          ctx.restore();
        }
      }

      var slot = getCardGeom(i);
      if (slot.sy + cardH < routeTop - 20 || slot.sy > routeBottom + 20) continue;

      // 按需触发可见及临近卡片的缩略图加载
      if (state.ensureThumb) state.ensureThumb(lv);

      var unlocked = state.economy
        ? state.economy.isLevelUnlocked(lv.id)
        : (unlockAll || lv.id <= state.save.unlockedLevel);
      var stars = state.save.stars[lv.id] || 0;
      var cleared = stars > 0;
      var isCurrent = (lv.id === focusLvId);

      var cx = slot.x;
      var cy = slot.sy;
      var midX = cx + cardW / 2;
      var midY = cy + cardH / 2;

      ctx.save();
      ctx.translate(midX, midY);
      ctx.rotate(slot.rot);

      ctx.shadowColor = 'rgba(46, 28, 12, 0.28)';
      ctx.shadowBlur = 11;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = isCurrent ? '#E57056' : '#F3E3BE';
      roundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 8);
      ctx.fill();
      ctx.shadowColor = 'transparent';

      ctx.strokeStyle = isCurrent ? '#8A2F1D' : '#8A6741';
      ctx.lineWidth = 1.8;
      roundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 8);
      ctx.stroke();

      var pad = 6;
      var footBar = 27;
      var imgW = cardW - pad * 2;
      var imgH = cardH - pad - footBar;
      var ix = -cardW / 2 + pad;
      var iy = -cardH / 2 + pad;

      ctx.save();
      roundRect(ctx, ix, iy, imgW, imgH, 4);
      ctx.clip();
      var img = state.getThumb(lv.thumb) || state.getCachedImage(lv.img);
      if (img) {
        drawImageCover(ctx, img, ix, iy, imgW, imgH);
      } else {
        ctx.fillStyle = '#DFCFAF';
        ctx.fillRect(ix, iy, imgW, imgH);
        ctx.fillStyle = COLORS.textMuted;
        ctx.font = '700 12px ' + FONT_FAMILY;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('加载中...', 0, iy + imgH / 2);
      }
      if (!unlocked) {
        ctx.fillStyle = 'rgba(34, 24, 15, 0.46)';
        ctx.fillRect(ix, iy, imgW, imgH);
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(66, 44, 24, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ix, iy, imgW, imgH);

      if (curRun && curRun.levelId === lv.id) {
        ctx.fillStyle = 'rgba(217, 118, 28, 0.94)';
        roundRect(ctx, ix + 4, iy + imgH - 22, imgW - 8, 19, 9.5);
        ctx.fill();
        ctx.fillStyle = '#FFFDF8';
        ctx.font = '800 11px ' + FONT_FAMILY;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('继续进度 · 剩 ' + TimerSystem.formatTime(curRun.remainingSec), 0, iy + imgH - 12.5);
      } else if (lv.id === 1 && !cleared && state.save.unlockedLevel === 1) {
        var ctaPulse = 1 + 0.04 * Math.sin(Date.now() * 0.008);
        ctx.save();
        ctx.translate(0, iy + imgH - 13);
        ctx.scale(ctaPulse, ctaPulse);
        ctx.fillStyle = 'rgba(217, 94, 40, 0.95)';
        roundRect(ctx, -(imgW - 20) / 2, -10.5, imgW - 20, 21, 10.5);
        ctx.fill();
        ctx.strokeStyle = '#FFF1C9';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = '#FFFDF5';
        ctx.font = '800 12px ' + FONT_FAMILY;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('点击开始第 1 关 ›', 0, 0.5);
        ctx.restore();
      }

      if (lv.hard) {
        ctx.fillStyle = '#6A3B7A';
        roundRect(ctx, ix + 4, iy - 4, 22, 54, 4);
        ctx.fill();
        ctx.strokeStyle = '#F5DFB0';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = '#FFF8E8';
        ctx.font = '800 10.5px ' + FONT_FAMILY;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('困', ix + 15, iy + 9);
        ctx.fillText('难', ix + 15, iy + 22);
        ctx.fillText('关', ix + 15, iy + 35);
      } else {
        ctx.fillStyle = 'rgba(56, 38, 22, 0.80)';
        roundRect(ctx, ix + 4, iy + 4, 36, 17, 8.5);
        ctx.fill();
        ctx.fillStyle = '#FFFDF8';
        ctx.font = '700 10.5px ' + FONT_FAMILY;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lv.rows + '×' + lv.cols, ix + 22, iy + 12.5);
      }

      if (lv.specialMode) {
        var sx = lv.hard ? (ix + 30) : (ix + 44);
        var modeBg = lv.specialMode === 'lantern' ? 'rgba(54, 72, 128, 0.92)' : 'rgba(176, 102, 26, 0.92)';
        var modeText = lv.specialMode === 'lantern' ? '掌灯' : '显影';
        ctx.fillStyle = modeBg;
        roundRect(ctx, sx, iy + 4, 38, 17, 8.5);
        ctx.fill();
        ctx.strokeStyle = '#FFF1C9';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.fillStyle = '#FFFDF5';
        ctx.font = '800 10px ' + FONT_FAMILY;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(modeText, sx + 19, iy + 12.5);
      }

      if (isCurrent) {
        ctx.fillStyle = '#E89B3C';
        ctx.strokeStyle = '#6E390B';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cardW / 2 - 14, -cardH / 2 + 8, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFDF8';
        ctx.font = '800 11px ' + FONT_FAMILY;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('当前', cardW / 2 - 14, -cardH / 2 + 8.5);
      } else if (cleared) {
        ctx.beginPath();
        ctx.arc(cardW / 2 - 14, -cardH / 2 + 12, 11, 0, Math.PI * 2);
        ctx.fillStyle = '#4B8B52';
        ctx.fill();
        ctx.strokeStyle = '#FFFDF8';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cardW / 2 - 18, -cardH / 2 + 12);
        ctx.lineTo(cardW / 2 - 15, -cardH / 2 + 15);
        ctx.lineTo(cardW / 2 - 10, -cardH / 2 + 9);
        ctx.stroke();
      }

      // 未解锁：右下角金锁 + 「▶看视频解锁」引导角标，方便Feed流滑到喜欢的画直接看视频开拼
      if (!unlocked) {
        var tagW = 86, tagH = 19;
        var tx = cardW / 2 - pad - tagW - 3;
        var ty = iy + imgH - tagH - 3;
        ctx.fillStyle = 'rgba(46, 28, 12, 0.84)';
        roundRect(ctx, tx, ty, tagW, tagH, 9.5);
        ctx.fill();
        ctx.strokeStyle = '#F5CF7A';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#FFE699';
        ctx.font = '800 10.2px ' + FONT_FAMILY;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔒 看视频解锁', tx + tagW / 2, ty + tagH / 2 + 0.5);
      }

      var labelY = cardH / 2 - footBar / 2 + 1;
      ctx.fillStyle = isCurrent ? '#FFF9EE' : '#4E341F';
      ctx.font = '800 13px ' + FONT_FAMILY;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('第' + lv.id + '关', ix + 2, labelY);

      ctx.textAlign = 'right';
      ctx.fillText(lv.name, ix + imgW - 2, labelY);

      if (cleared) {
        for (var st = 0; st < 3; st++) {
          this.drawStar(ctx, ix + 52 + st * 12, labelY, 5, st < stars);
        }
      }
      ctx.restore();

      // 仅对在裁剪视窗内的卡片注册点击热区
      var hitTop = Math.max(routeTop, cy);
      var hitBot = Math.min(routeBottom, cy + cardH);
      if (hitBot - hitTop >= 28) {
        if (unlocked) {
          this.registerHit('start_level', cx, hitTop, cardW, hitBot - hitTop, { levelId: lv.id });
        } else {
          this.registerHit('locked_level', cx, hitTop, cardW, hitBot - hitTop, { levelId: lv.id, needLevel: lv.id - 1 });
        }
      }
    }

    // 右侧复古细滚动条指示器
    if (maxScrollY > 0) {
      var trackX = w - 12;
      var trackY = routeTop + 8;
      var trackH = viewH - 16;
      var thumbH = Math.max(28, Math.round(trackH * (viewH / totalContentH)));
      var thumbY = trackY + Math.round((trackH - thumbH) * (scrollY / maxScrollY));
      ctx.fillStyle = 'rgba(138, 103, 65, 0.18)';
      roundRect(ctx, trackX, trackY, 4, trackH, 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(122, 78, 38, 0.62)';
      roundRect(ctx, trackX, thumbY, 4, thumbH, 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. 左侧竖排精致图标浮标（游戏圈[微信原生按钮占位] / 每日任务 / 七日签到 / 我的战绩）
    var sideX = 28;
    var sideStartY = routeBottom - 186;

    // 微信原生 GameClubButton 精准对齐在「每日任务」正上方（零重叠，与左侧浮标排成一列）
    var clubTop = Math.max(routeTop + 8, sideStartY - 86);
    var clubSize = 38;
    var clubLeft = sideX - clubSize / 2;
    this.gameClubRect = {
      left: clubLeft,
      top: clubTop,
      width: clubSize,
      height: clubSize
    };
    // 在原生游戏圈按钮底框下方绘上同款圆润标签「游戏圈」（底部衬暖白圆底，视觉与侧边三图标浑然一体）
    ctx.save();
    ctx.beginPath();
    ctx.arc(sideX, clubTop + clubSize / 2, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF9EC';
    ctx.fill();
    ctx.strokeStyle = '#B89162';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = '800 12.2px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#FFF9EC';
    ctx.strokeText('游戏圈', sideX, clubTop + clubSize + 4);
    ctx.fillStyle = '#47311E';
    ctx.fillText('游戏圈', sideX, clubTop + clubSize + 4);
    ctx.restore();

    this._drawSideIconBtn(ctx, {
      id: 'open_tasks', cx: sideX, cy: sideStartY, icon: 'tasks', label: '每日任务',
      badgeDot: state.dailyTasksState.claimableCount > 0
    });
    this._drawSideIconBtn(ctx, {
      id: 'open_signin', cx: sideX, cy: sideStartY + 66, icon: 'signin', label: '七日签到',
      badgeDot: !state.signInState.claimedToday
    });
    this._drawSideIconBtn(ctx, {
      id: 'open_stats', cx: sideX, cy: sideStartY + 132, icon: 'stats', label: '我的战绩',
      badgeDot: false
    });

    // 4. 若玩家滑离了当前进度关较远，在左侧「游戏圈」上方空白处显示竖排「回第 X 关」快捷胶囊（与左侧图标列对齐，避开底部 Banner 广告）
    var focusGeom = getCardGeom(Math.max(0, focusLvId - 1));
    if (Math.abs(focusGeom.sy - (routeTop + viewH * 0.35)) > viewH * 0.72) {
      var backW = 32, backH = 104;
      var backX = sideX - backW / 2;
      var backY = Math.max(routeTop + 10, clubTop - backH - 16);
      this.drawButton(ctx, {
        id: 'scroll_to_current',
        data: { levelId: focusLvId },
        x: backX,
        y: backY,
        w: backW,
        h: backH,
        radius: 16,
        variant: 'primary',
        label: ''
      });
      ctx.save();
      var vLines = [focusGeom.sy < routeTop ? '▲' : '▼', '回', '第', String(focusLvId), '关'];
      ctx.font = '800 11.5px ' + FONT_FAMILY;
      ctx.fillStyle = '#FFFDF8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var lineStep = 17;
      var startTextY = backY + backH / 2 - ((vLines.length - 1) * lineStep) / 2;
      for (var vi = 0; vi < vLines.length; vi++) {
        ctx.fillText(vLines[vi], sideX, startTextY + vi * lineStep);
      }
      ctx.restore();
    }

    // 注：完整《健康游戏忠告》统一在开屏页展示（含标题与 64 字全文），
    // 局内不再重复，避免出现截断文本被判“信息不全”。

    // 5. 底部紧凑复古木纹三栏导航（图鉴 | 主页[微凸] | 时光选卷）
    var navTop = h - bottomNavH;
    ctx.save();
    var navBg = ctx.createLinearGradient(0, navTop, 0, h);
    navBg.addColorStop(0, '#9E744A');
    navBg.addColorStop(1, '#785332');
    ctx.fillStyle = navBg;
    ctx.fillRect(0, navTop, w, bottomNavH);
    ctx.strokeStyle = '#D7B585';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, navTop + 0.5);
    ctx.lineTo(w, navTop + 0.5);
    ctx.stroke();
    ctx.restore();

    var tabW = w / 3;
    var tabs = [
      { id: 'open_gallery', label: '图鉴', active: false },
      { id: 'home_tab_noop', label: '主页', active: true },
      { id: 'open_chapters', label: '时光选卷', active: false }
    ];
    for (var t = 0; t < tabs.length; t++) {
      var tb = tabs[t];
      var tx = t * tabW;
      if (tb.active) {
        ctx.save();
        ctx.fillStyle = '#B88958';
        ctx.strokeStyle = '#EAD0A3';
        ctx.lineWidth = 1.3;
        roundRect(ctx, tx + 8, navTop - 4, tabW - 16, bottomNavH + 4, 8);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.fillStyle = tb.active ? '#FFFDF5' : '#E7D1B2';
      ctx.font = (tb.active ? '800 14px ' : '700 13px ') + FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tb.label, tx + tabW / 2, navTop + (bottomNavH - bottomPad) / 2);
      ctx.restore();
      if (!tb.active) {
        this.registerHit(tb.id, tx, navTop, tabW, bottomNavH);
      }
    }
  };

  /**
   * 复古电影胶片标题横幅（对标《大白鹅》顶部风格，节省纵向空间给大棋盘）
   */
  CanvasUI.prototype._drawFilmstripTitle = function (ctx, x, y, w, h, titleText) {
    ctx.save();
    // 胶片深褐底色
    var grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, 'rgba(66, 44, 28, 0.25)');
    grad.addColorStop(0.12, '#4A3120');
    grad.addColorStop(0.5, '#3B2516');
    grad.addColorStop(0.88, '#4A3120');
    grad.addColorStop(1, 'rgba(66, 44, 28, 0.25)');
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, w, h, 4);
    ctx.fill();

    // 上下两排经典白色胶片齿孔
    ctx.fillStyle = 'rgba(252, 245, 228, 0.78)';
    var holeW = 7, holeH = 2.6, holeGap = 11;
    var startX = x + 12;
    var endX = x + w - 16;
    for (var hx = startX; hx < endX; hx += holeGap) {
      ctx.fillRect(hx, y + 2, holeW, holeH);
      ctx.fillRect(hx, y + h - 4.6, holeW, holeH);
    }

    // 居中怀旧暖白标题
    ctx.fillStyle = '#FFF9EC';
    ctx.font = '800 15.5px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(titleText, x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
  };

  /**
   * 局内底部手绘复古圆章道具按钮（灯泡 / 胶卷 / U型磁铁 + 红数字/视频角标）
   */
  CanvasUI.prototype._drawPropBadge = function (ctx, opts) {
    var cx = opts.cx, cy = opts.cy, r = opts.r || 28;
    ctx.save();

    // 首次解锁/试用道具呼吸金光引导环（非阻塞、轻柔醒目）
    if (opts.highlight && !opts.locked) {
      var pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.009);
      ctx.beginPath();
      ctx.arc(cx, cy, r + 5 + pulse * 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(242, 183, 5, ' + (0.85 - pulse * 0.45).toFixed(2) + ')';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
      ctx.strokeStyle = '#FFD54F';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 柔和底影
    ctx.shadowColor = 'rgba(50, 32, 16, 0.28)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    // 外圈深棕描边 + 复古墨绿皮质圆底
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    var bg = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, 2, cx, cy, r);
    bg.addColorStop(0, '#53865C');
    bg.addColorStop(1, '#315A39');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#3C2919';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 复古缝线虚线内环
    ctx.beginPath();
    ctx.arc(cx, cy, r - 4.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(244, 230, 198, 0.72)';
    ctx.lineWidth = 1.2;
    if (ctx.setLineDash) ctx.setLineDash([4, 3]);
    ctx.stroke();
    if (ctx.setLineDash) ctx.setLineDash([]);

    // 矢量图标精绘
    if (opts.icon === 'hint') {
      // 发光暖黄灯泡
      ctx.beginPath();
      ctx.arc(cx, cy - 4, 11, 0, Math.PI * 2);
      var glow = ctx.createRadialGradient(cx - 2, cy - 7, 1, cx, cy - 4, 12);
      glow.addColorStop(0, '#FFFCE0');
      glow.addColorStop(0.6, '#FFD54F');
      glow.addColorStop(1, '#F59E0B');
      ctx.fillStyle = glow;
      ctx.fill();
      ctx.strokeStyle = '#4A3118';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // 灯丝
      ctx.beginPath();
      ctx.moveTo(cx - 3.5, cy - 3);
      ctx.lineTo(cx, cy - 7);
      ctx.lineTo(cx + 3.5, cy - 3);
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // 螺口底座
      ctx.fillStyle = '#C9B99B';
      roundRect(ctx, cx - 5.5, cy + 6, 11, 6, 2);
      ctx.fill();
      ctx.strokeStyle = '#4A3118';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (opts.icon === 'origin') {
      // 复古黄黑胶卷筒 + 胶片带
      ctx.fillStyle = '#4A321F';
      roundRect(ctx, cx - 2, cy - 8, 16, 15, 2);
      ctx.fill();
      ctx.fillStyle = '#E89B3C';
      ctx.fillRect(cx + 2, cy - 4.5, 9, 8);
      // 左侧胶卷盒
      ctx.fillStyle = '#F5B82E';
      roundRect(ctx, cx - 14, cy - 10, 13, 19, 3);
      ctx.fill();
      ctx.strokeStyle = '#3B2516';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#3B2516';
      ctx.fillRect(cx - 14, cy - 10, 13, 4);
      ctx.fillRect(cx - 14, cy + 5, 13, 4);
      ctx.fillRect(cx - 10, cy - 13, 5, 3);
    } else if (opts.icon === 'magnet') {
      // 红蓝经典 U 型磁铁
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 10, 0, Math.PI, false);
      ctx.strokeStyle = '#E04838';
      ctx.stroke();
      // 左右直臂
      ctx.fillStyle = '#E04838';
      ctx.fillRect(cx - 13.2, cy - 12, 6.4, 10);
      ctx.fillStyle = '#3B82C4';
      ctx.fillRect(cx + 6.8, cy - 12, 6.4, 10);
      // 银色磁极头
      ctx.fillStyle = '#EFECE6';
      ctx.fillRect(cx - 13.2, cy - 13, 6.4, 4.5);
      ctx.fillRect(cx + 6.8, cy - 13, 6.4, 4.5);
      ctx.strokeStyle = '#3B2516';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx - 13.2, cy - 13, 6.4, 4.5);
      ctx.strokeRect(cx + 6.8, cy - 13, 6.4, 4.5);
    }

    // 右上角徽标：未解锁显示小铜锁；有免费/库存显示醒目红底数字；否则显示白底小摄像机图标
    var bx = cx + r * 0.72;
    var by = cy - r * 0.72;
    if (opts.locked) {
      // 柔和暗罩 + 居中锁头
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 24, 14, 0.48)';
      ctx.fill();
      ctx.strokeStyle = '#FFF3C4';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy - 3, 5.5, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#F5B82E';
      ctx.strokeStyle = '#3B2516';
      ctx.lineWidth = 1.4;
      roundRect(ctx, cx - 8.5, cy - 3, 17, 13, 3);
      ctx.fill();
      ctx.stroke();
    } else if (opts.count > 0) {
      ctx.beginPath();
      ctx.arc(bx, by, 10.5, 0, Math.PI * 2);
      ctx.fillStyle = '#D93B30';
      ctx.fill();
      ctx.strokeStyle = '#FFFDF8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 11.5px ' + FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(opts.count), bx, by + 0.5);
    } else {
      // 小摄像机角标
      ctx.fillStyle = '#FFFDF8';
      ctx.strokeStyle = '#3B2516';
      ctx.lineWidth = 1.4;
      roundRect(ctx, bx - 12, by - 8, 22, 16, 4);
      ctx.fill();
      ctx.stroke();
      // 播放三角
      ctx.fillStyle = '#3B2516';
      ctx.beginPath();
      ctx.moveTo(bx - 4, by - 4);
      ctx.lineTo(bx + 4, by);
      ctx.lineTo(bx - 4, by + 4);
      ctx.closePath();
      ctx.fill();
    }

    // 底部清晰文字标签
    ctx.fillStyle = opts.locked ? COLORS.textMuted : COLORS.textDark;
    ctx.font = '800 12.5px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(opts.locked ? (opts.lockText || '未解锁') : opts.label, cx, cy + r + 5);
    ctx.restore();

    this.registerHit(opts.id, cx - r - 12, cy - r - 8, (r + 12) * 2, r * 2 + 28, opts.data);
  };

  /**
   * 局内 HUD（方向1瘦身版：紧凑复古胶片顶栏 + 闹钟倒计时 + 80%大棋盘空间 + 手绘圆章三道具）
   */
  CanvasUI.prototype.renderGameHUD = function (ctx, sysInfo, state) {
    var w = sysInfo.width;
    var h = sysInfo.height;
    var lv = state.currentLevel;
    var timer = state.timer;
    var board = state.board;

    var hasMenu = !!(sysInfo.menuRect && sysInfo.menuRect.height > 0);
    var row1Y = hasMenu ? sysInfo.menuRect.top : (sysInfo.safeTop + 6);
    var row1H = hasMenu ? sysInfo.menuRect.height : 32;
    var menuLeft = (hasMenu && sysInfo.menuRect.left > 0) ? sysInfo.menuRect.left : (w - 96);

    // 左侧紧凑返回与设置圆钮
    this.drawButton(ctx, {
      id: 'game_back',
      x: 12,
      y: row1Y,
      w: 34,
      h: row1H,
      variant: 'pill',
      label: '‹',
      fontSize: 18
    });

    this.drawButton(ctx, {
      id: 'game_settings',
      x: 52,
      y: row1Y,
      w: 44,
      h: row1H,
      variant: 'pill',
      label: '设置',
      fontSize: 11.5
    });

    // 中间复古胶片标题横幅（精准避让右上角微信胶囊）
    var filmX = 102;
    var filmW = Math.max(120, menuLeft - filmX - 8);
    this._drawFilmstripTitle(ctx, filmX, row1Y + 1, filmW, row1H - 2, '第' + lv.id + '关 · ' + lv.name);

    // 第 2 行（极紧凑单行）：左侧规格进度 + 中央复古闹钟倒计时胶囊 + 右侧步数
    var row2Y = row1Y + row1H + 8;
    var urgent = timer && timer.remainingSec <= 10 && timer.remainingSec > 0;
    var pulseScale = urgent ? (1 + 0.045 * Math.sin(Date.now() * 0.016)) : 1;

    var ratio = (board && board.merge) ? board.merge.getCompletionRatio() : 0;
    var pct = Math.round(ratio * 100);

    // 左侧规格 + 迷你进度条（显影 / 线稿 / 掌灯特殊关高亮显示专属主题色）
    var hudLabel = lv.rows + '×' + lv.cols + ' · ' + pct + '%';
    var hudTextColor = COLORS.textMuted;
    var hudBarColor = COLORS.green;
    if (lv.specialMode === 'sepia') {
      hudLabel = '显影 · ' + pct + '%';
      hudTextColor = '#B0661A';
      hudBarColor = '#D9822B';
    } else if (lv.specialMode === 'sketch') {
      hudLabel = '线稿 · ' + pct + '%';
      hudTextColor = '#3E7A4B';
      hudBarColor = '#579E66';
    } else if (lv.specialMode === 'lantern') {
      hudLabel = '掌灯 · ' + pct + '%';
      hudTextColor = '#3B4E8A';
      hudBarColor = '#E89B3C';
    }
    ctx.save();
    ctx.fillStyle = hudTextColor;
    ctx.font = '700 11px ' + FONT_FAMILY;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(hudLabel, 16, row2Y + 8);
    ctx.fillStyle = '#E2D3B8';
    roundRect(ctx, 16, row2Y + 18, 86, 6, 3);
    ctx.fill();
    if (ratio > 0.01) {
      ctx.fillStyle = hudBarColor;
      roundRect(ctx, 16, row2Y + 18, Math.max(6, 86 * ratio), 6, 3);
      ctx.fill();
    }
    ctx.restore();

    // 中央精致闹钟 + 倒计时胶囊
    ctx.save();
    var timerW = 106, timerH = 28;
    var timerX = (w - timerW) / 2;
    ctx.translate(timerX + timerW / 2, row2Y + 14);
    ctx.scale(pulseScale, pulseScale);
    ctx.fillStyle = urgent ? '#D93B30' : '#6A3520';
    roundRect(ctx, -timerW / 2, -timerH / 2, timerW, timerH, 14);
    ctx.fill();
    ctx.strokeStyle = urgent ? '#FFD6D2' : '#E3C39B';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 左侧小闹钟矢量图标
    var clkX = -timerW / 2 + 14;
    ctx.beginPath();
    ctx.arc(clkX, 0, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
    ctx.strokeStyle = '#3B2516';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(clkX, 0, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFDF5';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(clkX, 0);
    ctx.lineTo(clkX, -4.5);
    ctx.moveTo(clkX, 0);
    ctx.lineTo(clkX + 3.5, 1.5);
    ctx.strokeStyle = '#3B2516';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#FFFDF8';
    ctx.font = '800 15.5px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var timeStr = timer ? TimerSystem.formatTime(timer.remainingSec) : '--:--';
    ctx.fillText(timeStr, 10, 0.5);
    ctx.restore();

    // 右侧剩余组数与步数
    var groupsLeft = (board && board.merge) ? board.merge.groupCount : (lv.rows * lv.cols);
    ctx.save();
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '600 11px ' + FONT_FAMILY;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('剩 ' + groupsLeft + ' 组 · ' + (board ? board.moves : 0) + ' 步', w - 16, row2Y + 14);
    ctx.restore();

    // 底部三道具复古圆章栏（紧凑但手指极易点击）
    var propR = h < 700 ? 25 : 28;
    var propCenterY = h - sysInfo.safeBottom - propR - 26;
    var boardAreaTop = row2Y + 34;
    var boardAreaBottom = propCenterY - propR - 14;
    var boardAreaH = Math.max(200, boardAreaBottom - boardAreaTop);

    var propState = state.propState || {};
    var hintUnlocked = !!propState.hintUnlocked;
    var magnetUnlocked = !!propState.magnetUnlocked;
    var hintCount = hintUnlocked ? ((propState.hasFreeHintTrial ? 1 : 0) + (propState.hintStock || 0)) : 0;
    var originCount = !propState.freeOriginUsed ? 1 : 0;
    var magnetCount = magnetUnlocked ? ((propState.hasFreeMagnetTrial ? 1 : 0) + (propState.magnetStock || 0)) : 0;

    var colSpan = Math.min(112, (w - 40) / 3);
    var hlProp = propState.highlightProp || null;
    this._drawPropBadge(ctx, {
      id: 'prop_hint',
      cx: w / 2 - colSpan,
      cy: propCenterY,
      r: propR,
      icon: 'hint',
      label: '提示',
      locked: !hintUnlocked,
      lockText: '第3关解锁',
      count: hintCount,
      highlight: hlProp === 'hint'
    });
    this._drawPropBadge(ctx, {
      id: 'prop_origin',
      cx: w / 2,
      cy: propCenterY,
      r: propR,
      icon: 'origin',
      label: '原图',
      locked: false,
      count: originCount,
      highlight: hlProp === 'origin'
    });
    this._drawPropBadge(ctx, {
      id: 'prop_magnet',
      cx: w / 2 + colSpan,
      cy: propCenterY,
      r: propR,
      icon: 'magnet',
      label: '磁铁',
      locked: !magnetUnlocked,
      lockText: '第6关解锁',
      count: magnetCount,
      highlight: hlProp === 'magnet'
    });

    return {
      boardRect: { x: 12, y: boardAreaTop, w: w - 24, h: boardAreaH }
    };
  };

  /**
   * 查看原图遮罩（FR-104 暂停场景 1 + 可滑动透明度比对条 + 居中返回继续拼图按钮）
   */
  CanvasUI.prototype.renderOriginOverlay = function (ctx, sysInfo, img, board, originAlpha) {
    var w = sysInfo.width, h = sysInfo.height;
    var alpha = (typeof originAlpha === 'number') ? Math.max(0, Math.min(1, originAlpha)) : 1.0;

    // 背景遮罩随原图透明度自适应变浅，滑向左侧时清晰露出下方当前拼图进度
    var backdropAlpha = 0.28 + alpha * 0.50;
    ctx.fillStyle = 'rgba(28, 19, 12, ' + backdropAlpha.toFixed(2) + ')';
    ctx.fillRect(0, 0, w, h);
    this.registerHit('modal_backdrop', 0, 0, w, h);

    var boardBottomY = h - sysInfo.safeBottom - 138;
    if (img && board) {
      var dx = board.x;
      var dy = board.y;
      var dw = board.w;
      var dh = board.h;
      boardBottomY = dy + dh;

      ctx.save();
      if (alpha > 0.92) {
        ctx.fillStyle = '#FFF9EE';
        roundRect(ctx, dx - 6, dy - 6, dw + 12, dh + 12, 12);
        ctx.fill();
      }
      if (alpha > 0.01) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.globalAlpha = 1;
      }
      // 当原图处于半透明比对状态时，叠加柔和网格参考线辅助看清行列
      if (alpha > 0.05 && alpha < 0.96) {
        ctx.strokeStyle = 'rgba(255, 245, 210, 0.72)';
        ctx.lineWidth = 1;
        for (var c = 1; c < board.cols; c++) {
          var gx = dx + c * board.tileW;
          ctx.beginPath(); ctx.moveTo(gx, dy); ctx.lineTo(gx, dy + dh); ctx.stroke();
        }
        for (var r = 1; r < board.rows; r++) {
          var gy = dy + r * board.tileH;
          ctx.beginPath(); ctx.moveTo(dx, gy); ctx.lineTo(dx + dw, gy); ctx.stroke();
        }
      }
      ctx.strokeStyle = '#FFD54F';
      ctx.lineWidth = 2;
      ctx.strokeRect(dx, dy, dw, dh);
      ctx.restore();
    }

    // 顶部轻提示胶囊
    var tipY = Math.max(sysInfo.safeTop + 56, (board ? board.y - 36 : 80));
    ctx.save();
    ctx.fillStyle = 'rgba(42, 26, 14, 0.86)';
    roundRect(ctx, (w - 248) / 2, tipY, 248, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#FFF8E8';
    ctx.font = '700 13px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('原图参考（计时已暂停 · 拖动滑块比对）', w / 2, tipY + 15.5);
    ctx.restore();

    // 蓝色框位置：可滑动原图透明度控制条（0% 仅看当前拼图 <-> 100% 高清原图）
    var btnY = h - sysInfo.safeBottom - 62;
    var sliderBoxH = 44;
    var sliderBoxW = Math.min(w - 36, 332);
    var sliderBoxX = Math.floor((w - sliderBoxW) / 2);
    var sliderBoxY = Math.min(btnY - sliderBoxH - 12, Math.max(boardBottomY + 12, btnY - sliderBoxH - 18));

    ctx.save();
    ctx.fillStyle = 'rgba(46, 30, 16, 0.84)';
    roundRect(ctx, sliderBoxX, sliderBoxY, sliderBoxW, sliderBoxH, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 210, 155, 0.62)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#FFF3D1';
    ctx.font = '800 12.5px ' + FONT_FAMILY;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('拼图', sliderBoxX + 14, sliderBoxY + sliderBoxH / 2 + 0.5);

    ctx.textAlign = 'right';
    ctx.fillText('原图 ' + Math.round(alpha * 100) + '%', sliderBoxX + sliderBoxW - 12, sliderBoxY + sliderBoxH / 2 + 0.5);

    var trackX = sliderBoxX + 52;
    var trackW = sliderBoxW - 124;
    var trackY = sliderBoxY + sliderBoxH / 2;
    var knobX = trackX + trackW * alpha;

    // 滑轨底色 + 已填充暖金条
    ctx.fillStyle = 'rgba(255, 245, 224, 0.28)';
    roundRect(ctx, trackX, trackY - 4, trackW, 8, 4);
    ctx.fill();
    if (alpha > 0.01) {
      var sGrad = ctx.createLinearGradient(trackX, trackY, knobX, trackY);
      sGrad.addColorStop(0, '#F5C451');
      sGrad.addColorStop(1, '#E88A25');
      ctx.fillStyle = sGrad;
      roundRect(ctx, trackX, trackY - 4, Math.max(8, trackW * alpha), 8, 4);
      ctx.fill();
    }

    // 立体圆形拖动手柄
    ctx.shadowColor = 'rgba(22, 12, 4, 0.45)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    ctx.beginPath();
    ctx.arc(knobX, trackY, 12.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFDF5';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#D97B1E';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.restore();

    // 暴露滑块热区给 App.js 实时响应触摸拖动
    this.originSliderRect = {
      x: sliderBoxX,
      y: sliderBoxY - 12,
      w: sliderBoxW,
      h: sliderBoxH + 24,
      trackX: trackX,
      trackW: trackW
    };

    // 底部居中「返回继续拼图」主按钮（比例均衡、醒目易点）
    var backBtnW = Math.min(246, w - 68);
    this.drawButton(ctx, {
      id: 'close_origin_overlay',
      x: Math.floor((w - backBtnW) / 2),
      y: btnY,
      w: backBtnW,
      h: 48,
      radius: 24,
      variant: 'primary',
      label: '返回继续拼图',
      fontSize: 15
    });
  };

  CanvasUI.prototype._drawModalCard = function (ctx, w, h, cardW, cardH, opts) {
    opts = opts || {};
    ctx.fillStyle = 'rgba(30, 19, 10, 0.62)';
    ctx.fillRect(0, 0, w, h);
    this.registerHit('modal_backdrop', 0, 0, w, h);

    var cx = (w - cardW) / 2;
    var cy = (h - cardH) / 2;
    if (opts.title) cy += 8; // 给顶部立体木纹匾额留出舒展空间

    // 外层暖米手账卡片底 + 投影
    ctx.save();
    ctx.shadowColor = 'rgba(22, 12, 4, 0.42)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 10;
    var bgGrad = ctx.createLinearGradient(cx, cy, cx, cy + cardH);
    bgGrad.addColorStop(0, '#FFFDF6');
    bgGrad.addColorStop(1, '#F6EBD4');
    ctx.fillStyle = bgGrad;
    roundRect(ctx, cx, cy, cardW, cardH, 20);
    ctx.fill();
    ctx.restore();

    // 实体深木色外框 + 内圈手账缝线装饰框
    ctx.save();
    ctx.strokeStyle = '#9E7348';
    ctx.lineWidth = 2.4;
    roundRect(ctx, cx, cy, cardW, cardH, 20);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(176, 134, 82, 0.36)';
    ctx.lineWidth = 1.1;
    if (ctx.setLineDash) ctx.setLineDash([5, 4]);
    roundRect(ctx, cx + 7, cy + 7, cardW - 14, cardH - 14, 14);
    ctx.stroke();
    if (ctx.setLineDash) ctx.setLineDash([]);
    ctx.restore();

    // 顶部实体立体木纹标题匾额
    if (opts.title) {
      var bannerW = Math.min(cardW - 64, Math.max(168, opts.title.length * 18 + 56));
      var bannerH = 38;
      var bx = w / 2 - bannerW / 2;
      var by = cy - 18;
      ctx.save();
      ctx.shadowColor = 'rgba(42, 22, 8, 0.32)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      var bGrad = ctx.createLinearGradient(bx, by, bx, by + bannerH);
      bGrad.addColorStop(0, '#9E6533');
      bGrad.addColorStop(1, '#70411A');
      ctx.fillStyle = bGrad;
      roundRect(ctx, bx, by, bannerW, bannerH, 19);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#F2D29B';
      ctx.lineWidth = 1.8;
      roundRect(ctx, bx + 1.5, by + 1.5, bannerW - 3, bannerH - 3, 17.5);
      ctx.stroke();

      // 左右金色小铆钉装饰
      ctx.fillStyle = '#F5CF7A';
      ctx.beginPath();
      ctx.arc(bx + 15, by + bannerH / 2, 3, 0, Math.PI * 2);
      ctx.arc(bx + bannerW - 15, by + bannerH / 2, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFDF5';
      ctx.font = '800 16.5px ' + FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(opts.title, w / 2, by + bannerH / 2 + 0.5);
      ctx.restore();
    }

    // 右上角立体圆形 × 关闭按钮
    if (opts.closeId) {
      var closeCx = cx + cardW - 8;
      var closeCy = cy + 8;
      ctx.save();
      ctx.shadowColor = 'rgba(40, 18, 8, 0.28)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
      ctx.beginPath();
      ctx.arc(closeCx, closeCy, 15, 0, Math.PI * 2);
      ctx.fillStyle = '#C94B38';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#FFF9EE';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(closeCx - 5, closeCy - 5);
      ctx.lineTo(closeCx + 5, closeCy + 5);
      ctx.moveTo(closeCx + 5, closeCy - 5);
      ctx.lineTo(closeCx - 5, closeCy + 5);
      ctx.stroke();
      ctx.restore();
      this.registerHit(opts.closeId, closeCx - 20, closeCy - 20, 40, 40);
    }

    return { x: cx, y: cy, w: cardW, h: cardH };
  };

  /**
   * 体力补充弹窗（FR-201：纯激励视频 + 签到任务提示，无任何诱导分享）
   */
  CanvasUI.prototype.renderStaminaModal = function (ctx, sysInfo, state) {
    var w = sysInfo.width, h = sysInfo.height;
    var card = this._drawModalCard(ctx, w, h, Math.min(336, w - 36), 278, {
      title: '体力补给站',
      closeId: 'close_submodal'
    });
    var save = state.save;
    var adLeft = state.economy.getStaminaAdLeft();

    // 中央复古红心体力展示槽
    ctx.save();
    ctx.fillStyle = '#F7E7C8';
    ctx.strokeStyle = '#D7B98A';
    ctx.lineWidth = 1.2;
    roundRect(ctx, card.x + 22, card.y + 34, card.w - 44, 66, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#B8362B';
    ctx.font = '800 20px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.fillText('当前体力：' + save.stamina + ' / 5', w / 2, card.y + 62);

    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '600 11px ' + FONT_FAMILY;
    var recStr = save.stamina >= 5
      ? '连胜通关不扣体力！仅超时放弃扣 1 点（每 15 分钟回 1 点）'
      : ('连胜通关不扣体力 · 距下次恢复 +1 还剩 ' + TimerSystem.formatTime(state.nextRecoverSec));
    ctx.fillText(recStr, w / 2, card.y + 86);
    ctx.restore();

    var bx = card.x + 22, bw = card.w - 44;
    this.drawButton(ctx, {
      id: 'stamina_by_ad',
      x: bx, y: card.y + 116, w: bw, h: 54,
      variant: 'primary',
      disabled: adLeft <= 0,
      label: adLeft > 0 ? ('▶ 看视频 +3 体力（今日剩 ' + adLeft + '/5 次）') : '今日看视频补体力已达上限',
      sublabel: '完成「每日任务」或「七日签到」也可免费领体力',
      fontSize: 14
    });

    this.drawButton(ctx, {
      id: 'close_submodal',
      x: bx, y: card.y + 188, w: bw, h: 42,
      variant: 'secondary',
      label: '稍后再说',
      fontSize: 14
    });
  };

  /**
   * 七日签到 + 30天时光红章簿二合一弹窗（支持看视频双倍领 & 30天累计盖朱红印章领里程碑大奖）
   */
  CanvasUI.prototype.renderSignInModal = function (ctx, sysInfo, signInState) {
    var w = sysInfo.width, h = sysInfo.height;
    var activeTab = this._signInTab || '7day'; // '7day' | '30day'
    var stampInfo = signInState.stampCard || { totalDays: 0, stampedToday: false, milestones: [] };
    var card = this._drawModalCard(ctx, w, h, Math.min(350, w - 26), 446, {
      title: activeTab === '30day' ? '30天时光红章簿' : '七日签到好礼',
      closeId: 'close_submodal'
    });

    var padX = 16;
    var contentW = card.w - padX * 2;

    // 顶部双页签切换栏（七日好礼 vs 30天时光红章簿）
    var tabGap = 8;
    var tabW = Math.floor((contentW - tabGap) / 2);
    var tabY = card.y + 30;
    this.drawButton(ctx, {
      id: 'signin_switch_tab',
      data: { tab: '7day' },
      x: card.x + padX,
      y: tabY,
      w: tabW,
      h: 32,
      radius: 10,
      variant: activeTab === '7day' ? 'primary' : 'secondary',
      label: '七日签到好礼',
      fontSize: 12.5
    });
    this.drawButton(ctx, {
      id: 'signin_switch_tab',
      data: { tab: '30day' },
      x: card.x + padX + tabW + tabGap,
      y: tabY,
      w: tabW,
      h: 32,
      radius: 10,
      variant: activeTab === '30day' ? 'primary' : 'secondary',
      label: '30天红章簿 (' + stampInfo.totalDays + '/30)',
      badgeDot: !signInState.claimedToday,
      fontSize: 12.5
    });

    if (activeTab === '7day') {
      var rewards = signInState.rewards;
      var gap = 8;
      var cellW = Math.floor((contentW - gap * 2) / 3);
      var cellH = 66;
      var startY = card.y + 72;

      for (var i = 0; i < 6; i++) {
        var rw = rewards[i];
        var col = i % 3;
        var row = Math.floor(i / 3);
        var rx = card.x + padX + col * (cellW + gap);
        var ry = startY + row * (cellH + gap);
        var isPast = rw.day < signInState.nextDay || (rw.day === signInState.nextDay && signInState.claimedToday);
        var isToday = rw.day === signInState.nextDay && !signInState.claimedToday;

        ctx.save();
        ctx.fillStyle = isPast ? '#EBF3E8' : (isToday ? '#FFF4D6' : '#FAF2E1');
        ctx.strokeStyle = isToday ? '#E08724' : (isPast ? '#7DA87E' : '#D5BC96');
        ctx.lineWidth = isToday ? 2.2 : 1.2;
        roundRect(ctx, rx, ry, cellW, cellH, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isToday ? '#E08724' : (isPast ? '#558B5B' : '#A98256');
        roundRect(ctx, rx, ry, cellW, 19, 8);
        ctx.fill();
        ctx.fillRect(rx, ry + 11, cellW, 8);

        ctx.fillStyle = '#FFFDF8';
        ctx.font = '700 10.5px ' + FONT_FAMILY;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('第 ' + rw.day + ' 天', rx + cellW / 2, ry + 10);

        ctx.fillStyle = isPast ? '#6D856E' : COLORS.textDark;
        ctx.font = '800 12.5px ' + FONT_FAMILY;
        ctx.fillText(rw.label, rx + cellW / 2, ry + 42);

        if (isPast) {
          ctx.save();
          ctx.translate(rx + cellW - 22, ry + cellH - 14);
          ctx.rotate(-0.22);
          ctx.strokeStyle = '#C83E2B';
          ctx.lineWidth = 1.4;
          ctx.fillStyle = 'rgba(255, 250, 240, 0.88)';
          roundRect(ctx, -18, -8.5, 36, 17, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#C83E2B';
          ctx.font = '800 9.5px ' + FONT_FAMILY;
          ctx.fillText('已领', 0, 0.5);
          ctx.restore();
        }
        ctx.restore();
      }

      // 第 7 天豪华大奖横幅
      var d7 = rewards[6];
      var d7Y = startY + (cellH + gap) * 2;
      var d7Past = d7.day === signInState.nextDay && signInState.claimedToday;
      var d7Today = d7.day === signInState.nextDay && !signInState.claimedToday;

      ctx.save();
      var d7Grad = ctx.createLinearGradient(card.x + padX, d7Y, card.x + padX + contentW, d7Y);
      d7Grad.addColorStop(0, d7Past ? '#E6F1E6' : '#FDECC7');
      d7Grad.addColorStop(1, d7Past ? '#DCEADC' : '#F8DA9F');
      ctx.fillStyle = d7Grad;
      ctx.strokeStyle = d7Today ? '#D97B1E' : '#C9A167';
      ctx.lineWidth = d7Today ? 2.2 : 1.4;
      roundRect(ctx, card.x + padX, d7Y, contentW, 52, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#8C430E';
      ctx.font = '800 13.5px ' + FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★ 第 7 天满签大礼：' + (d7Past ? '已领取' : d7.label), w / 2, d7Y + 26);
      ctx.restore();
    } else {
      // Tab 2: 30天时光红章簿（6列 × 5行复古牛皮纸印章格，断签不清零）
      var cols = 6, rows = 5;
      var sGap = 5;
      var sCellW = Math.floor((contentW - sGap * (cols - 1)) / cols);
      var sCellH = 36;
      var sTop = card.y + 72;
      var msDaysMap = { 3: '3天礼', 7: '7天礼', 15: '半月礼', 21: '21天礼', 30: '满月礼' };

      for (var d = 1; d <= 30; d++) {
        var rIdx = Math.floor((d - 1) / cols);
        var cIdx = (d - 1) % cols;
        var sx = card.x + padX + cIdx * (sCellW + sGap);
        var sy = sTop + rIdx * (sCellH + sGap);
        var isStamped = d <= stampInfo.totalDays;
        var isNextStamp = (!signInState.claimedToday && d === stampInfo.totalDays + 1);
        var msTag = msDaysMap[d] || null;

        ctx.save();
        ctx.fillStyle = isStamped ? '#FDF2E4' : (msTag ? '#FFF5D6' : '#F8EFE0');
        ctx.strokeStyle = isNextStamp ? '#E08724' : (msTag ? '#D99B26' : '#D5BC96');
        ctx.lineWidth = (isNextStamp || msTag) ? 1.8 : 1.1;
        roundRect(ctx, sx, sy, sCellW, sCellH, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = COLORS.textMuted;
        ctx.font = '700 10px ' + FONT_FAMILY;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(String(d), sx + 4, sy + 3);

        if (msTag && !isStamped) {
          ctx.fillStyle = '#B85D19';
          ctx.font = '800 9.5px ' + FONT_FAMILY;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(msTag, sx + sCellW / 2, sy + sCellH / 2 + 4);
        }

        // 已打卡：盖一枚醒目复古朱红圆章「印 / ★」
        if (isStamped) {
          var sealCx = sx + sCellW / 2 + 2;
          var sealCy = sy + sCellH / 2 + 2;
          ctx.save();
          ctx.translate(sealCx, sealCy);
          ctx.rotate(((d * 17) % 9 - 4) * 0.05);
          ctx.beginPath();
          ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(204, 54, 40, 0.16)';
          ctx.fill();
          ctx.strokeStyle = '#C83628';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = '#C83628';
          ctx.font = '800 10.5px ' + FONT_FAMILY;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(msTag ? '奖' : '印', 0, 0.5);
          ctx.restore();
        }
        ctx.restore();
      }

      // 30天红章里程碑奖励提示条
      var infoY = sTop + rows * (sCellH + sGap) + 4;
      ctx.save();
      ctx.fillStyle = '#FAF0DC';
      ctx.strokeStyle = '#D5BC96';
      ctx.lineWidth = 1.2;
      roundRect(ctx, card.x + padX, infoY, contentW, 38, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8C430E';
      ctx.font = '700 11px ' + FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('累计盖章断签不清零！满 3/7/15/21/30 天自动加赠丰厚道具礼', w / 2, infoY + 19);
      ctx.restore();
    }

    // 底部按钮区：支持「看视频双倍领取 + 盖今日红章」与「普通1倍领取 / 补领双倍」
    var btnTop = card.y + 286;
    if (!signInState.claimedToday) {
      this.drawButton(ctx, {
        id: 'claim_signin_double',
        x: card.x + padX,
        y: btnTop,
        w: contentW,
        h: 52,
        variant: 'primary',
        label: '▶ 看视频双倍领第 ' + signInState.nextDay + ' 天奖励 & 盖红章',
        sublabel: '今日奖励直接 ×2 倍入账，同时盖下 30 天时光红章',
        fontSize: 14
      });
      this.drawButton(ctx, {
        id: 'claim_signin',
        x: card.x + padX,
        y: btnTop + 60,
        w: contentW,
        h: 40,
        variant: 'secondary',
        label: '普通领取 (1倍奖励 & 盖红章)',
        fontSize: 13
      });
    } else if (!signInState.doubleClaimedToday) {
      this.drawButton(ctx, {
        id: 'claim_signin_double',
        x: card.x + padX,
        y: btnTop,
        w: contentW,
        h: 52,
        variant: 'primary',
        label: '▶ 看视频补领今日双倍差额（再领 1 份！）',
        sublabel: '今日已盖第 ' + stampInfo.totalDays + ' 枚红章，看视频可额外多拿 1 倍奖励',
        fontSize: 13.5
      });
      this.drawButton(ctx, {
        id: 'close_submodal',
        x: card.x + padX,
        y: btnTop + 60,
        w: contentW,
        h: 40,
        variant: 'secondary',
        label: '返回首页',
        fontSize: 13.5
      });
    } else {
      this.drawButton(ctx, {
        id: 'claim_signin',
        x: card.x + padX,
        y: btnTop,
        w: contentW,
        h: 48,
        variant: 'primary',
        disabled: true,
        label: '✓ 今日双倍好礼与第 ' + stampInfo.totalDays + ' 枚红章已领完',
        fontSize: 14
      });
      this.drawButton(ctx, {
        id: 'close_submodal',
        x: card.x + padX,
        y: btnTop + 58,
        w: contentW,
        h: 40,
        variant: 'secondary',
        label: '返回首页',
        fontSize: 13.5
      });
    }
  };

  /**
   * 每日任务弹窗（复古手账进度条风：直领磁铁 / 提示卡 / 体力）
   */
  CanvasUI.prototype.renderDailyTasksModal = function (ctx, sysInfo, tasksState) {
    var w = sysInfo.width, h = sysInfo.height;
    var card = this._drawModalCard(ctx, w, h, Math.min(346, w - 30), 374, {
      title: '每日任务',
      closeId: 'close_submodal'
    });

    ctx.save();
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '600 11.5px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.fillText('每日零点刷新，完成任务直接领取实用道具与体力', w / 2, card.y + 40);
    ctx.restore();

    var y = card.y + 58;
    var padX = 18;
    var rowW = card.w - padX * 2;
    var tagColors = ['#D9822B', '#4D6B9E', '#558B5B'];

    for (var i = 0; i < tasksState.list.length; i++) {
      var tk = tasksState.list[i];
      var pct = Math.min(1, tk.current / Math.max(1, tk.target));
      ctx.save();
      ctx.fillStyle = tk.canClaim ? '#FFF6DC' : '#FAF1E0';
      ctx.strokeStyle = tk.canClaim ? '#E08724' : '#D5BC96';
      ctx.lineWidth = tk.canClaim ? 1.8 : 1.2;
      roundRect(ctx, card.x + padX, y, rowW, 74, 14);
      ctx.fill();
      ctx.stroke();

      // 左侧彩色书签色条
      ctx.fillStyle = tagColors[i % tagColors.length];
      roundRect(ctx, card.x + padX, y, 6, 74, 3);
      ctx.fill();

      var textX = card.x + padX + 16;
      ctx.fillStyle = COLORS.textDark;
      ctx.font = '800 13.5px ' + FONT_FAMILY;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(tk.title, textX, y + 11);

      // 奖励小胶囊
      ctx.fillStyle = '#B55D12';
      ctx.font = '700 11.5px ' + FONT_FAMILY;
      ctx.fillText('奖励：' + tk.rewardText, textX, y + 31);

      // 底部可视化进度条
      var barW = rowW - 114;
      var barY = y + 52;
      ctx.fillStyle = '#E5D4B8';
      roundRect(ctx, textX, barY, barW, 10, 5);
      ctx.fill();
      if (pct > 0) {
        ctx.fillStyle = tk.claimed ? '#6F9F73' : '#E89B3C';
        roundRect(ctx, textX, barY, Math.max(10, barW * pct), 10, 5);
        ctx.fill();
      }
      ctx.fillStyle = COLORS.textMuted;
      ctx.font = '700 10px ' + FONT_FAMILY;
      ctx.textAlign = 'right';
      ctx.fillText(tk.current + '/' + tk.target, textX + barW, barY - 12);
      ctx.restore();

      this.drawButton(ctx, {
        id: 'claim_task',
        data: { taskId: tk.id },
        x: card.x + card.w - padX - 82,
        y: y + 18,
        w: 72,
        h: 38,
        radius: 10,
        variant: tk.canClaim ? 'primary' : 'secondary',
        disabled: !tk.canClaim,
        label: tk.claimed ? '已领取' : (tk.canClaim ? '领取' : '进行中'),
        fontSize: 12.5
      });

      y += 84;
    }

    this.drawButton(ctx, {
      id: 'close_submodal',
      x: card.x + padX,
      y: card.y + 318,
      w: rowW,
      h: 40,
      variant: 'secondary',
      label: '返回首页',
      fontSize: 13.5
    });
  };

  /**
   * 我的战绩弹窗（累计通关/三星数/总用时/总步数 + 关卡个人最佳记录）
   */
  CanvasUI.prototype.renderStatsModal = function (ctx, sysInfo, state) {
    var w = sysInfo.width, h = sysInfo.height;
    var card = this._drawModalCard(ctx, w, h, Math.min(346, w - 30), 432, {
      title: '我的时光战绩',
      closeId: 'close_submodal'
    });
    var save = state.save;
    var levels = state.levels || [];
    var totalLevels = levels.length || 200;
    var stats = save.stats || { totalWins: 0, totalTimeSec: 0, totalMoves: 0 };

    // 统计已通关不同关卡数与三星画作数
    var clearedCount = 0;
    var threeStarCount = 0;
    for (var k in save.stars) {
      if (!save.stars.hasOwnProperty(k)) continue;
      if (save.stars[k] > 0) clearedCount++;
      if (save.stars[k] >= 3) threeStarCount++;
    }

    var formatDuration = function (sec) {
      sec = Math.max(0, Math.floor(sec || 0));
      var hrs = Math.floor(sec / 3600);
      var mins = Math.floor((sec % 3600) / 60);
      var s = sec % 60;
      if (hrs > 0) return hrs + '时' + mins + '分';
      if (mins > 0) return mins + '分' + s + '秒';
      return s + '秒';
    };

    var padX = 18;
    var gap = 10;
    var boxW = Math.floor((card.w - padX * 2 - gap) / 2);
    var boxH = 60;
    var gridY = card.y + 36;

    var cards = [
      { label: '已集齐画作', val: clearedCount + ' / ' + totalLevels, color: '#B85D19' },
      { label: '三星完美画作', val: threeStarCount + ' 幅', color: '#C88A00' },
      { label: '累计拼图用时', val: formatDuration(stats.totalTimeSec), color: '#467D4C' },
      { label: '累计移动步数', val: (stats.totalMoves || 0) + ' 步', color: '#4E6B9C' }
    ];

    for (var i = 0; i < cards.length; i++) {
      var col = i % 2;
      var row = Math.floor(i / 2);
      var bx = card.x + padX + col * (boxW + gap);
      var by = gridY + row * (boxH + gap);
      ctx.save();
      ctx.fillStyle = '#FAF0DC';
      ctx.strokeStyle = '#D5BC96';
      ctx.lineWidth = 1.2;
      roundRect(ctx, bx, by, boxW, boxH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = COLORS.textMuted;
      ctx.font = '600 11px ' + FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.fillText(cards[i].label, bx + boxW / 2, by + 18);

      ctx.fillStyle = cards[i].color;
      ctx.font = '800 17px ' + FONT_FAMILY;
      ctx.fillText(cards[i].val, bx + boxW / 2, by + 42);
      ctx.restore();
    }

    // 个人最佳单关纪录榜（按最近刷新或用时最快展示前 4 条）
    var recY = gridY + (boxH + gap) * 2 + 6;
    ctx.save();
    ctx.fillStyle = COLORS.textDark;
    ctx.font = '800 13px ' + FONT_FAMILY;
    ctx.textAlign = 'left';
    ctx.fillText('单关个人最佳纪录（近期刷新）', card.x + padX, recY);
    ctx.restore();

    var bestMap = save.bestRecords || {};
    var recList = [];
    for (var lid in bestMap) {
      if (!bestMap.hasOwnProperty(lid)) continue;
      var rObj = bestMap[lid];
      if (!rObj || typeof rObj.bestTimeSec !== 'number') continue;
      var lvNum = Number(lid);
      var lvMeta = null;
      for (var li = 0; li < levels.length; li++) {
        if (levels[li].id === lvNum) { lvMeta = levels[li]; break; }
      }
      recList.push({
        levelId: lvNum,
        name: lvMeta ? lvMeta.name : ('第' + lvNum + '关'),
        bestTimeSec: rObj.bestTimeSec,
        bestMoves: rObj.bestMoves || 0,
        stars: rObj.stars || save.stars[lvNum] || 1,
        updatedAt: rObj.updatedAt || 0
      });
    }
    recList.sort(function (a, b) { return (b.updatedAt - a.updatedAt) || (b.levelId - a.levelId); });

    var listTop = recY + 14;
    if (recList.length === 0) {
      ctx.save();
      ctx.fillStyle = '#F6EBDA';
      roundRect(ctx, card.x + padX, listTop, card.w - padX * 2, 136, 12);
      ctx.fill();
      ctx.fillStyle = COLORS.textMuted;
      ctx.font = '600 12.5px ' + FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.fillText('通关任意关卡后，将在此记录您的最快用时与最少步数！', w / 2, listTop + 68);
      ctx.restore();
    } else {
      var showN = Math.min(4, recList.length);
      for (var rIdx = 0; rIdx < showN; rIdx++) {
        var rec = recList[rIdx];
        var ry = listTop + rIdx * 36;
        ctx.save();
        ctx.fillStyle = rIdx % 2 === 0 ? '#FAF1E0' : '#F4E7CE';
        roundRect(ctx, card.x + padX, ry, card.w - padX * 2, 31, 8);
        ctx.fill();
        ctx.fillStyle = COLORS.textDark;
        ctx.font = '700 12px ' + FONT_FAMILY;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('第' + rec.levelId + '关 · ' + rec.name, card.x + padX + 10, ry + 15.5);

        ctx.fillStyle = COLORS.accentDark;
        ctx.font = '700 11.5px ' + FONT_FAMILY;
        ctx.textAlign = 'right';
        ctx.fillText(TimerSystem.formatTime(rec.bestTimeSec) + ' · ' + rec.bestMoves + '步', card.x + card.w - padX - 10, ry + 15.5);
        ctx.restore();
      }
    }

    ctx.save();
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '500 10.5px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.fillText('每一关的用时与步数都已安全存档，后续版本将支持好友与同城榜！', w / 2, card.y + card.h - 62);
    ctx.restore();

    this.drawButton(ctx, {
      id: 'close_submodal',
      x: card.x + padX,
      y: card.y + card.h - 50,
      w: card.w - padX * 2,
      h: 40,
      variant: 'secondary',
      label: '返回首页',
      fontSize: 13.5
    });
  };

  /**
   * 单关提前解锁弹窗（点击首页任意未解锁老照片卡片，看 1 次视频立即解锁并进关开拼）
   */
  CanvasUI.prototype.renderUnlockLevelModal = function (ctx, sysInfo, state) {
    var lv = state.level;
    if (!lv) return;
    var w = sysInfo.width, h = sysInfo.height;
    var card = this._drawModalCard(ctx, w, h, Math.min(336, w - 36), 372, {
      title: '提前解锁画作',
      closeId: 'close_submodal'
    });

    // 预览缩略图框（微暗质感+金锁徽标，吊足好奇心）
    var imgW = 148, imgH = 112;
    var ix = w / 2 - imgW / 2;
    var iy = card.y + 38;
    ctx.save();
    ctx.fillStyle = '#E8D8BA';
    roundRect(ctx, ix - 5, iy - 5, imgW + 10, imgH + 10, 10);
    ctx.fill();
    ctx.strokeStyle = '#B89162';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    roundRect(ctx, ix, iy, imgW, imgH, 6);
    ctx.clip();
    var thumb = state.thumb || null;
    if (thumb) {
      drawImageCover(ctx, thumb, ix, iy, imgW, imgH);
    } else {
      ctx.fillStyle = '#D9C5A0';
      ctx.fillRect(ix, iy, imgW, imgH);
    }
    ctx.fillStyle = 'rgba(28, 18, 10, 0.24)';
    ctx.fillRect(ix, iy, imgW, imgH);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = COLORS.textDark;
    ctx.font = '800 18px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.fillText('第 ' + lv.id + ' 关 ·《' + lv.name + '》', w / 2, iy + imgH + 30);

    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '600 12px ' + FONT_FAMILY;
    var modeTxt = lv.specialMode === 'sepia' ? ' · 时光显影' : (lv.specialMode === 'lantern' ? ' · 夜幕掌灯' : '');
    ctx.fillText('规格 ' + lv.rows + '×' + lv.cols + '（' + (lv.rows * lv.cols) + ' 块）' + modeTxt, w / 2, iy + imgH + 54);
    ctx.fillText('无需等待前序关卡，看 1 次视频立即永久解锁本关！', w / 2, iy + imgH + 76);
    ctx.restore();

    var padX = 22;
    var bw = card.w - padX * 2;
    this.drawButton(ctx, {
      id: 'confirm_unlock_level',
      data: { levelId: lv.id },
      x: card.x + padX,
      y: card.y + 244,
      w: bw,
      h: 52,
      variant: 'primary',
      label: '▶ 看视频立即解锁并开拼',
      fontSize: 14.5
    });

    this.drawButton(ctx, {
      id: 'close_submodal',
      x: card.x + padX,
      y: card.y + 308,
      w: bw,
      h: 42,
      variant: 'secondary',
      label: '暂不解锁',
      fontSize: 14
    });
  };

  /**
   * 开屏复古水彩加载页（展示游戏特色亮点 + 健康游戏忠告，加载完毕自动淡出进入首页）
   */
  CanvasUI.prototype.renderSplashScreen = function (ctx, sysInfo, splash) {
    var w = sysInfo.width, h = sysInfo.height;
    var prog = Math.max(0, Math.min(1, splash.progress || 0));
    var fadeAlpha = splash.fadeAlpha !== undefined ? splash.fadeAlpha : 1;

    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    this.drawBackground(ctx, w, h);

    // 中央复古拍立得相框徽章
    var frameW = Math.min(220, w - 96, Math.round(h * 0.30));
    var frameH = Math.round(frameW * 1.18);
    var fy = Math.floor(h * 0.14);

    ctx.save();
    ctx.translate(w / 2, fy + frameH / 2);
    ctx.rotate(-0.03);
    ctx.shadowColor = 'rgba(54, 34, 16, 0.28)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#FFF9EE';
    roundRect(ctx, -frameW / 2, -frameH / 2, frameW, frameH, 10);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#C9AE86';
    ctx.lineWidth = 1.6;
    roundRect(ctx, -frameW / 2, -frameH / 2, frameW, frameH, 10);
    ctx.stroke();

    var pad = 10;
    var imgW = frameW - pad * 2;
    var imgH = frameH - pad - 34;
    ctx.save();
    roundRect(ctx, -frameW / 2 + pad, -frameH / 2 + pad, imgW, imgH, 5);
    ctx.clip();
    if (splash.coverImg) {
      drawImageCover(ctx, splash.coverImg, -frameW / 2 + pad, -frameH / 2 + pad, imgW, imgH);
    } else {
      ctx.fillStyle = '#E6D4B3';
      ctx.fillRect(-frameW / 2 + pad, -frameH / 2 + pad, imgW, imgH);
    }
    ctx.restore();

    var focusLabel = '1980s — 1990s · 怀旧手绘相册';
    if (splash.focusLevel) {
      focusLabel = '第 ' + splash.focusLevel.id + ' 关 ·《' + splash.focusLevel.name + '》';
    }
    ctx.fillStyle = '#5B3E24';
    ctx.font = '700 12px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(focusLabel, 0, frameH / 2 - 17);
    ctx.restore();

    // 游戏主标题与副标题
    var titleY = fy + frameH + 34;
    ctx.fillStyle = '#3F2815';
    ctx.font = '800 28px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('一眼回童年', w / 2, titleY);

    ctx.fillStyle = '#7E5E3E';
    ctx.font = '700 13px ' + FONT_FAMILY;
    ctx.fillText('二十卷时光相册 · 200 幅 80/90 童年记忆', w / 2, titleY + 28);

    // 特色玩法亮点卡片（每次启动轮播 1 条核心卖点）
    var tips = [
      '「丝滑合并 · 整块拖拽」相邻碎片自动吸附，越拼越顺手',
      '「连胜不扣体力」丝滑合并，畅享纯粹治愈拼图心流',
      '「二十卷怀旧画册」支持自由选卷，畅游 200 幅童年记忆'
    ];
    var tipText = tips[(splash.tipIndex || 0) % tips.length];
    var tipW = Math.min(316, w - 40);
    var tipY = titleY + 56;
    ctx.fillStyle = 'rgba(247, 236, 212, 0.90)';
    ctx.strokeStyle = 'rgba(176, 134, 86, 0.55)';
    ctx.lineWidth = 1.2;
    roundRect(ctx, (w - tipW) / 2, tipY, tipW, 34, 17);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6E451F';
    ctx.font = '700 11.5px ' + FONT_FAMILY;
    ctx.fillText(tipText, w / 2, tipY + 17.5);

    // 合规与加载区（对齐行业通行版式：忠告居中偏下，加载进度条置于最底部）
    var footBase = h - (sysInfo.safeBottom || 0);

    // 1) 适龄提示：由微信平台统一展示，游戏内不再自绘任何适龄标识
    //    （备案驳回意见：自绘「8+ / CADPA / 适龄提示」徽章与官方规范冲突，已移除）

    // 2) 忠告标题：带书名号，与官方表述完全一致
    ctx.fillStyle = '#4A3524';
    ctx.font = '800 12.5px ' + FONT_FAMILY;
    ctx.fillText('《健康游戏忠告》', w / 2, footBase - 140);

    // 3) 标准四句，逐句独占一行，缩略后仍清晰
    ctx.fillStyle = 'rgba(71, 49, 30, 0.86)';
    ctx.font = '600 12px ' + FONT_FAMILY;
    ctx.fillText('抵制不良游戏，拒绝盗版游戏。', w / 2, footBase - 116);
    ctx.fillText('注意自我保护，谨防受骗上当。', w / 2, footBase - 95);
    ctx.fillText('适度游戏益脑，沉迷游戏伤身。', w / 2, footBase - 74);
    ctx.fillText('合理安排时间，享受健康生活。', w / 2, footBase - 53);

    // 4) 加载进度条（最底部）
    var barW = Math.min(240, w - 88);
    var barH = 10;
    var barX = (w - barW) / 2;
    var barY = footBase - 34;
    ctx.fillStyle = '#E2D1B3';
    roundRect(ctx, barX, barY, barW, barH, 5);
    ctx.fill();
    var fillW = Math.max(10, barW * prog);
    var bGrad = ctx.createLinearGradient(barX, barY, barX + fillW, barY);
    bGrad.addColorStop(0, '#E89B3C');
    bGrad.addColorStop(1, '#C85A28');
    ctx.fillStyle = bGrad;
    roundRect(ctx, barX, barY, fillW, barH, 5);
    ctx.fill();
    ctx.fillStyle = '#7A5B3E';
    ctx.font = '600 11.5px ' + FONT_FAMILY;
    ctx.fillText('正在翻开时光相册… ' + Math.round(prog * 100) + '%', w / 2, barY + 24);

    this.registerHit('modal_backdrop', 0, 0, w, h);
  };

  /**
   * 二十卷时光相册选卷弹窗（2列×5行分页陈列，支持直达已解锁卷章，或用金币提前解锁后续主题卷）
   */
  CanvasUI.prototype.renderChaptersModal = function (ctx, sysInfo, state) {
    var w = sysInfo.width, h = sysInfo.height;
    var chapters = state.chapters || [];
    var cardW = Math.min(356, w - 20);
    var cardH = Math.min(540, h - 54);
    var card = this._drawModalCard(ctx, w, h, cardW, cardH, {
      title: '二十卷时光目录',
      closeId: 'close_submodal'
    });

    var PER_PAGE = 10;
    var pages = Math.max(1, Math.ceil(chapters.length / PER_PAGE));
    var page = Math.min(Math.max(0, state.chaptersPage !== undefined ? state.chaptersPage : (this._chapterPage || 0)), pages - 1);
    this._chapterPage = page;
    var pageList = chapters.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);

    ctx.save();
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '600 11.5px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.fillText('每卷 10 关 · 第 ' + (page + 1) + '/' + pages + ' 页 · 看视频可提前解锁任意卷', w / 2, card.y + 42);
    ctx.restore();

    // 左右翻页
    if (pages > 1) {
      var navY = card.y + 26;
      if (page > 0) {
        this.drawButton(ctx, {
          id: 'chapter_page', data: { dir: -1 },
          x: card.x + 12, y: navY, w: 34, h: 26, radius: 8,
          variant: 'secondary', label: '‹', fontSize: 16
        });
      }
      if (page < pages - 1) {
        this.drawButton(ctx, {
          id: 'chapter_page', data: { dir: 1 },
          x: card.x + card.w - 46, y: navY, w: 34, h: 26, radius: 8,
          variant: 'secondary', label: '›', fontSize: 16
        });
      }
    }

    var padX = 14;
    var colGap = 10;
    var rowGap = 8;
    var cols = 2;
    var rows = Math.ceil(pageList.length / cols);
    var gridTop = card.y + 66;
    var gridBottom = card.y + card.h - 58;
    var itemW = Math.floor((card.w - padX * 2 - colGap) / cols);
    var itemH = Math.min(76, Math.floor((gridBottom - gridTop - rowGap * (rows - 1)) / Math.max(1, rows)));

    for (var i = 0; i < pageList.length; i++) {
      var ch = pageList[i];
      var r = Math.floor(i / cols);
      var c = i % cols;
      var ix = card.x + padX + c * (itemW + colGap);
      var iy = gridTop + r * (itemH + rowGap);

      var unlocked = state.economy ? state.economy.isChapterUnlocked(ch.id) : (ch.index === 1);
      var cleared = 0;
      for (var lvId = ch.startLevel; lvId <= ch.endLevel; lvId++) {
        if ((state.save.stars[lvId] || 0) > 0) cleared++;
      }

      ctx.save();
      ctx.fillStyle = unlocked ? '#FFF9EE' : '#EFE5D1';
      ctx.strokeStyle = unlocked ? (ch.color || '#8C6239') : '#C8B89C';
      ctx.lineWidth = unlocked ? 1.5 : 1.1;
      roundRect(ctx, ix, iy, itemW, itemH, 10);
      ctx.fill();
      ctx.stroke();

      // 左侧主题色书脊条
      ctx.fillStyle = unlocked ? (ch.color || '#8C6239') : '#B5A58B';
      roundRect(ctx, ix, iy, 6, itemH, 3);
      ctx.fill();

      ctx.fillStyle = unlocked ? COLORS.textDark : COLORS.textMuted;
      ctx.font = '800 12.5px ' + FONT_FAMILY;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('第' + ch.index + '卷 · ' + ch.name, ix + 12, iy + 9);

      ctx.fillStyle = COLORS.textMuted;
      ctx.font = '600 10.5px ' + FONT_FAMILY;
      ctx.fillText(ch.startLevel + '-' + ch.endLevel + '关 · 已集 ' + cleared + '/10', ix + 12, iy + 28);

      // 底部操作胶囊
      var tagY = iy + itemH - 24;
      var tagH = 18;
      var tagW = itemW - 20;
      ctx.fillStyle = unlocked ? 'rgba(75, 139, 82, 0.14)' : 'rgba(217, 130, 43, 0.16)';
      roundRect(ctx, ix + 12, tagY, tagW, tagH, 9);
      ctx.fill();
      ctx.fillStyle = unlocked ? '#387540' : '#B55D12';
      ctx.font = '700 10.5px ' + FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(unlocked ? '点击直达本卷 ›' : '▶ 看视频提前解锁', ix + 12 + tagW / 2, tagY + tagH / 2 + 0.5);
      ctx.restore();

      this.registerHit(unlocked ? 'jump_chapter' : 'unlock_chapter', ix, iy, itemW, itemH, { chapterId: ch.id });
    }

    this.drawButton(ctx, {
      id: 'close_submodal',
      x: card.x + padX,
      y: card.y + card.h - 48,
      w: card.w - padX * 2,
      h: 38,
      variant: 'secondary',
      label: '返回首页',
      fontSize: 14
    });
  };

  /**
   * 图鉴收藏弹窗（FR-204：按主题辑分页陈列全部已通关原图，点击放大查看并保存壁纸）
   */
  CanvasUI.prototype.renderGalleryModal = function (ctx, sysInfo, state) {
    var w = sysInfo.width, h = sysInfo.height;
    var card = this._drawModalCard(ctx, w, h, Math.min(356, w - 20), Math.min(532, h - 56), {
      title: '时光图鉴馆',
      closeId: 'close_submodal'
    });
    var themes = state.themes;
    var curThemeId = state.galleryThemeId || themes[0].id;
    var curTheme = null;
    for (var t = 0; t < themes.length; t++) {
      if (themes[t].id === curThemeId) curTheme = themes[t];
    }
    if (!curTheme) curTheme = themes[0];

    // 主题辑切换标签栏（主题多于 5 个时折行陈列）
    var tabGap = 4;
    var padX = 14;
    var tabCols = themes.length > 5 ? 4 : themes.length;
    var tabRows = Math.ceil(themes.length / tabCols);
    var tabW = Math.floor((card.w - padX * 2 - tabGap * (tabCols - 1)) / tabCols);
    var tabH = themes.length > 5 ? 26 : 30;
    var tabY = card.y + 34;
    for (var i = 0; i < themes.length; i++) {
      var th = themes[i];
      var active = th.id === curTheme.id;
      var tRow = Math.floor(i / tabCols);
      var tCol = i % tabCols;
      this.drawButton(ctx, {
        id: 'gallery_switch_theme',
        data: { themeId: th.id },
        x: card.x + padX + tCol * (tabW + tabGap),
        y: tabY + tRow * (tabH + tabGap),
        w: tabW,
        h: tabH,
        radius: 8,
        variant: active ? 'primary' : 'secondary',
        label: th.name,
        fontSize: themes.length > 5 ? 10.5 : 11.5
      });
    }
    var tabShift = (tabRows - 1) * (tabH + tabGap);

    var themeUnlocked = state.economy.isThemeUnlocked(curTheme.id);
    var themeLevels = [];
    var collectedCount = 0;
    for (var j = 0; j < state.levels.length; j++) {
      var lv = state.levels[j];
      if (lv.themeId === curTheme.id) {
        themeLevels.push(lv);
        if ((state.save.stars[lv.id] || 0) > 0) collectedCount++;
      }
    }

    ctx.save();
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '600 11.5px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    var statusStr = curTheme.desc + ' · 已收集 ' + collectedCount + '/' + themeLevels.length;
    if (collectedCount === themeLevels.length && themeLevels.length > 0) {
      statusStr += '（本辑已集齐！）';
    }
    ctx.fillText(statusStr, w / 2, tabY + 45 + tabShift);
    ctx.restore();

    var pageSize = 2;
    var totalPages = Math.max(1, Math.ceil(themeLevels.length / pageSize));
    var curPage = Math.max(0, Math.min(totalPages - 1, state.galleryPage || 0));
    var startIdx = curPage * pageSize;

    var listY = tabY + 58 + tabShift;
    var itemH = 122;

    for (var k = 0; k < pageSize && (startIdx + k) < themeLevels.length; k++) {
      var item = themeLevels[startIdx + k];
      var iy = listY + k * (itemH + 8);

      var stars = state.save.stars[item.id] || 0;
      var isCollected = stars > 0 || !!(state.save.settings && state.save.settings.unlockAllPrototype);

      ctx.save();
      ctx.fillStyle = '#F9F1E2';
      ctx.strokeStyle = isCollected ? '#8EB68E' : COLORS.cardBorder;
      ctx.lineWidth = 1.3;
      roundRect(ctx, card.x + padX, iy, card.w - padX * 2, itemH, 14);
      ctx.fill();
      ctx.stroke();

      // 左侧缩略图
      var tw = 122, thH = 92;
      var tx = card.x + padX + 10, ty = iy + 15;
      roundRect(ctx, tx, ty, tw, thH, 8);
      ctx.clip();
      var img = state.getThumb(item.thumb) || state.getCachedImage(item.img);
      if (img && isCollected) {
        drawImageCover(ctx, img, tx, ty, tw, thH);
      } else {
        ctx.fillStyle = '#DDD0BA';
        ctx.fillRect(tx, ty, tw, thH);
        ctx.fillStyle = COLORS.textMuted;
        ctx.font = '700 12px ' + FONT_FAMILY;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('通关第' + item.id + '关解锁', tx + tw / 2, ty + thH / 2);
      }
      ctx.restore();

      // 右侧年代小知识与查看按钮
      var rx = card.x + padX + 142;
      var rw = card.w - padX * 2 - 150;
      ctx.save();
      ctx.fillStyle = COLORS.textDark;
      ctx.font = '700 13.5px ' + FONT_FAMILY;
      ctx.textAlign = 'left';
      ctx.fillText(item.id + '. ' + item.name, rx, iy + 22);

      ctx.fillStyle = COLORS.textMuted;
      ctx.font = '500 11px ' + FONT_FAMILY;
      wrapText(ctx, isCollected ? item.story : '通关该关卡后即可解锁完整怀旧插画、年代故事与高清壁纸保存。', rx, iy + 40, rw, 14.5);
      ctx.restore();

      if (isCollected) {
        this.drawButton(ctx, {
          id: 'gallery_view_detail',
          data: { levelId: item.id },
          x: rx,
          y: iy + itemH - 34,
          w: rw,
          h: 26,
          radius: 8,
          variant: 'primary',
          label: '放大查看 & 保存壁纸',
          fontSize: 11.5
        });
      }
    }

    // 图鉴分页导航栏
    var pagerY = listY + pageSize * (itemH + 8) + 2;
    this.drawButton(ctx, {
      id: 'gallery_prev_page',
      x: card.x + padX + 24,
      y: pagerY,
      w: 76,
      h: 28,
      radius: 14,
      variant: 'secondary',
      disabled: curPage <= 0,
      label: '‹ 上一页',
      fontSize: 12
    });
    ctx.save();
    ctx.fillStyle = COLORS.textDark;
    ctx.font = '700 12.5px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((curPage + 1) + ' / ' + totalPages + ' 页', w / 2, pagerY + 14);
    ctx.restore();
    this.drawButton(ctx, {
      id: 'gallery_next_page',
      x: card.x + card.w - padX - 100,
      y: pagerY,
      w: 76,
      h: 28,
      radius: 14,
      variant: 'secondary',
      disabled: curPage >= totalPages - 1,
      label: '下一页 ›',
      fontSize: 12
    });

    this.drawButton(ctx, {
      id: 'close_submodal',
      x: card.x + padX,
      y: card.y + card.h - 50,
      w: card.w - padX * 2,
      h: 38,
      variant: 'secondary',
      label: '返回首页',
      fontSize: 14
    });
  };

  /**
   * 图鉴大图预览与保存壁纸（按需申请相册权限，退出释放引用）
   */
  CanvasUI.prototype.renderGalleryDetailOverlay = function (ctx, sysInfo, detailLevel, img) {
    var w = sysInfo.width, h = sysInfo.height;
    ctx.fillStyle = 'rgba(22, 15, 9, 0.92)';
    ctx.fillRect(0, 0, w, h);
    this.registerHit('modal_backdrop', 0, 0, w, h);

    if (img) {
      var maxW = w - 28;
      var maxH = h * 0.54;
      var ratio = img.width / img.height;
      var dw = maxW, dh = dw / ratio;
      if (dh > maxH) { dh = maxH; dw = dh * ratio; }
      var dx = (w - dw) / 2;
      var dy = sysInfo.safeTop + 78;

      ctx.save();
      ctx.fillStyle = '#FFF9EE';
      roundRect(ctx, dx - 6, dy - 6, dw + 12, dh + 12, 12);
      ctx.fill();
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();

      // 年代故事卡片
      var storyY = dy + dh + 22;
      ctx.save();
      ctx.fillStyle = '#FFF8E8';
      ctx.font = '800 18px ' + FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.fillText('《' + detailLevel.name + '》 · ' + detailLevel.theme, w / 2, storyY);

      ctx.fillStyle = 'rgba(255, 245, 224, 0.88)';
      ctx.font = '500 13px ' + FONT_FAMILY;
      ctx.textAlign = 'left';
      wrapText(ctx, detailLevel.story, 28, storyY + 28, w - 56, 20);
      ctx.restore();
    }

    var btnY = h - sysInfo.safeBottom - 70;
    var halfW = Math.floor((w - 48 - 12) / 2);
    this.drawButton(ctx, {
      id: 'close_gallery_detail',
      x: 24, y: btnY, w: halfW, h: 48,
      variant: 'secondary',
      label: '返回图鉴',
      fontSize: 14
    });

    this.drawButton(ctx, {
      id: 'save_wallpaper',
      data: { levelId: detailLevel.id },
      x: 24 + halfW + 12, y: btnY, w: halfW, h: 48,
      variant: 'primary',
      label: '保存到手机相册',
      fontSize: 14
    });
  };

  /**
   * 适龄提示（8+）、健康游戏忠告、隐私说明与单机存档提示弹窗（第 10/16 章合规要求）
   */
  CanvasUI.prototype.renderComplianceModal = function (ctx, sysInfo) {
    var w = sysInfo.width, h = sysInfo.height;
    var card = this._drawModalCard(ctx, w, h, Math.min(344, w - 32), 400, {
      title: '适龄与隐私说明',
      closeId: 'close_submodal'
    });
    var padX = 20;
    var maxW = card.w - padX * 2;

    ctx.save();
    ctx.textAlign = 'left';
    var y = card.y + 46;
    ctx.fillStyle = COLORS.accentDark;
    ctx.font = '700 13px ' + FONT_FAMILY;
    ctx.fillText('1. 适龄提示（8+）', card.x + padX, y);
    y += 18;
    ctx.fillStyle = COLORS.textDark;
    ctx.font = '500 12px ' + FONT_FAMILY;
    y = wrapText(ctx, '本游戏为怀旧水彩拼图休闲益智小游戏，无暴力与不良内容，适合年满 8 周岁及以上的用户娱乐，建议未成年人在家长监护下合理安排时间。', card.x + padX, y, maxW, 17);

    y += 8;
    ctx.fillStyle = COLORS.accentDark;
    ctx.font = '700 13px ' + FONT_FAMILY;
    ctx.fillText('2. 隐私保护与权限说明', card.x + padX, y);
    y += 18;
    ctx.fillStyle = COLORS.textDark;
    ctx.font = '500 12px ' + FONT_FAMILY;
    y = wrapText(ctx, '本版本（v1.0）为纯单机小游戏，不收集您的个人身份信息。仅在您在“图鉴”中主动点击“保存到手机相册”时，才会按需申请相册写入权限。', card.x + padX, y, maxW, 17);

    y += 8;
    ctx.fillStyle = COLORS.accentDark;
    ctx.font = '700 13px ' + FONT_FAMILY;
    ctx.fillText('3. 单机存档重要提醒', card.x + padX, y);
    y += 18;
    ctx.fillStyle = COLORS.textDark;
    ctx.font = '500 12px ' + FONT_FAMILY;
    wrapText(ctx, '当前版本游戏进度、道具、战绩与图鉴均保存在本机存储（save_v1）。清除微信缓存、删除小游戏或更换设备会导致本地存档丢失，请妥善保留。', card.x + padX, y, maxW, 17);
    ctx.restore();

    this.drawButton(ctx, {
      id: 'close_submodal',
      x: card.x + padX,
      y: card.y + 340,
      w: maxW,
      h: 44,
      variant: 'primary',
      label: '我已知晓',
      fontSize: 15
    });
  };

  /**
   * 超时弹窗（无续命次数上限 + 单次 +35s / 连看2视频 +80s 双选）
   */
  CanvasUI.prototype.renderTimeoutModal = function (ctx, sysInfo, state) {
    var w = sysInfo.width, h = sysInfo.height;
    var card = this._drawModalCard(ctx, w, h, Math.min(336, w - 34), 344, {
      title: '时间到了！'
    });
    var pct = Math.round(state.board.merge.getCompletionRatio() * 100);

    ctx.save();
    ctx.fillStyle = '#B8362B';
    ctx.font = '800 16px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.fillText('当前已完成 ' + pct + '%，放弃重开太可惜啦！', w / 2, card.y + 52);

    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '600 12px ' + FONT_FAMILY;
    ctx.fillText('看视频立刻续命保住当前进度与体力，不限次数', w / 2, card.y + 78);
    ctx.restore();

    var padX = 22;
    var bw = card.w - padX * 2;
    this.drawButton(ctx, {
      id: 'timeout_add_time',
      x: card.x + padX,
      y: card.y + 102,
      w: bw,
      h: 54,
      variant: 'primary',
      label: '▶ 游戏加时 +35 秒（看视频）',
      sublabel: '保住当前 ' + pct + '% 进度，立刻继续拼图',
      fontSize: 14.5
    });

    this.drawButton(ctx, {
      id: 'timeout_add_time_2x',
      x: card.x + padX,
      y: card.y + 170,
      w: bw,
      h: 56,
      variant: 'green',
      label: '▶ 游戏加时 +80 秒（看2次视频）',
      sublabel: '比单次多送 10 秒！自动连播更省心',
      fontSize: 13.5
    });

    this.drawButton(ctx, {
      id: 'timeout_restart',
      x: card.x + padX,
      y: card.y + 244,
      w: bw,
      h: 44,
      variant: 'secondary',
      label: '放弃本局并重开（扣 1 点体力）',
      fontSize: 13.5
    });
  };

  /**
   * 局内中途退出确认弹窗（对标竞品：中途退出放弃进度并扣 1 点体力，强化沉没成本留存）
   */
  CanvasUI.prototype.renderExitConfirmModal = function (ctx, sysInfo, state) {
    var w = sysInfo.width, h = sysInfo.height;
    var card = this._drawModalCard(ctx, w, h, Math.min(332, w - 36), 278, {
      title: '确认退出本局？',
      closeId: 'cancel_exit_game'
    });
    var pct = state.board && state.board.merge ? Math.round(state.board.merge.getCompletionRatio() * 100) : 0;
    var needsStamina = !!state.needsStamina;

    ctx.save();
    ctx.fillStyle = '#B8362B';
    ctx.font = '800 16px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.fillText(
      needsStamina ? '现在退出将扣除 1 点体力！' : '现在退出将清空本局已拼进度！',
      w / 2,
      card.y + 52
    );

    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '600 12.5px ' + FONT_FAMILY;
    ctx.fillText(
      '当前画作已完成 ' + pct + '%，再坚持一下就能通关领奖啦',
      w / 2,
      card.y + 82
    );
    ctx.restore();

    var padX = 22;
    var bw = card.w - padX * 2;
    this.drawButton(ctx, {
      id: 'cancel_exit_game',
      x: card.x + padX,
      y: card.y + 114,
      w: bw,
      h: 52,
      variant: 'primary',
      label: '继续拼图（保住体力与进度）',
      fontSize: 15
    });

    this.drawButton(ctx, {
      id: 'confirm_exit_game',
      x: card.x + padX,
      y: card.y + 180,
      w: bw,
      h: 44,
      variant: 'danger',
      label: needsStamina ? '放弃进度并退出（-1 体力）' : '放弃本局进度并退出',
      fontSize: 13.5
    });
  };

  /**
   * 通关瞬间「拍立得怀旧故事明信片」（先展示完整画作+已收藏印章+年代故事，再进奖励结算）
   */
  CanvasUI.prototype.renderStoryPostcardModal = function (ctx, sysInfo, state) {
    var w = sysInfo.width, h = sysInfo.height;
    var lv = state.currentLevel;
    var img = state.currentImg;
    var cardW = Math.min(342, w - 32);
    var cardH = Math.min(540, h - sysInfo.safeTop - sysInfo.safeBottom - 44);
    var card = this._drawModalCard(ctx, w, h, cardW, cardH);

    // 拍立得画作相框区
    var pad = 16;
    var maxImgW = card.w - pad * 2;
    var maxImgH = Math.min(card.h - 196, Math.floor(maxImgW * 1.18));
    var ratio = (img && img.width && img.height) ? (img.width / img.height) : 0.75;
    var imgH = maxImgH;
    var imgW = imgH * ratio;
    if (imgW > maxImgW) {
      imgW = maxImgW;
      imgH = imgW / ratio;
    }
    var ix = card.x + (card.w - imgW) / 2;
    var iy = card.y + pad;

    if (img) {
      ctx.save();
      roundRect(ctx, ix, iy, imgW, imgH, 10);
      ctx.clip();
      ctx.drawImage(img, ix, iy, imgW, imgH);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = '#D9C3A3';
      ctx.lineWidth = 1.5;
      roundRect(ctx, ix, iy, imgW, imgH, 10);
      ctx.stroke();
      ctx.restore();
    }

    // 朱红复古方印「已收藏」
    ctx.save();
    var stX = ix + imgW - 34;
    var stY = iy + imgH - 26;
    ctx.translate(stX, stY);
    ctx.rotate(-0.14);
    ctx.fillStyle = 'rgba(255, 250, 240, 0.88)';
    roundRect(ctx, -28, -14, 56, 28, 4);
    ctx.fill();
    ctx.strokeStyle = '#C83E2B';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#C83E2B';
    ctx.font = '800 13px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('已收藏', 0, 1);
    ctx.restore();

    // 画作标题与怀旧故事文案
    var textY = iy + imgH + 22;
    ctx.save();
    ctx.fillStyle = COLORS.textDark;
    ctx.font = '800 18px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.fillText('《' + lv.name + '》 · ' + lv.theme, w / 2, textY);

    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '500 13px ' + FONT_FAMILY;
    ctx.textAlign = 'left';
    wrapText(ctx, lv.story || '', card.x + 22, textY + 26, card.w - 44, 19);
    ctx.restore();

    var btnY = card.y + card.h - 60;
    var gap = 10;
    var shareW = 108;
    var nextW = card.w - 44 - shareW - gap;

    this.drawButton(ctx, {
      id: 'victory_share_postcard',
      x: card.x + 22,
      y: btnY,
      w: shareW,
      h: 46,
      variant: 'secondary',
      label: '分享画作',
      fontSize: 13
    });

    this.drawButton(ctx, {
      id: 'victory_open_reward',
      x: card.x + 22 + shareW + gap,
      y: btnY,
      w: nextW,
      h: 46,
      variant: 'primary',
      label: '查看通关战绩 ›',
      fontSize: 14.5
    });
  };

  /**
   * 通关结算弹窗（零金币精简版：本关战绩 + 个人最佳 + 看视频领 提示+1 & 磁铁+1）
   */
  CanvasUI.prototype.renderVictoryModal = function (ctx, sysInfo, state) {
    var w = sysInfo.width, h = sysInfo.height;
    var res = state.victoryData;
    var card = this._drawModalCard(ctx, w, h, Math.min(342, w - 34), 446, {
      title: '恭喜通关'
    });

    for (var i = 0; i < 3; i++) {
      var offset = (i - 1) * 44;
      var lift = i === 1 ? -8 : 0;
      this.drawStar(ctx, w / 2 + offset, card.y + 52 + lift, 18, i < res.stars);
    }

    // 战绩双格展示：本次用时 & 本次步数（刷新纪录带朱红“新纪录”标）
    var padX = 22;
    var boxGap = 10;
    var statW = Math.floor((card.w - padX * 2 - boxGap) / 2);
    var statY = card.y + 88;
    ctx.save();
    // 用时格
    ctx.fillStyle = '#FAF0DC';
    ctx.strokeStyle = '#D5BC96';
    ctx.lineWidth = 1.2;
    roundRect(ctx, card.x + padX, statY, statW, 56, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '600 11px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.fillText(res.isNewTimeBest ? '本次用时 · 新纪录!' : '本次用时', card.x + padX + statW / 2, statY + 18);
    ctx.fillStyle = res.isNewTimeBest ? '#C83E2B' : COLORS.textDark;
    ctx.font = '800 18px ' + FONT_FAMILY;
    ctx.fillText(TimerSystem.formatTime(res.timeUsedSec), card.x + padX + statW / 2, statY + 41);

    // 步数格
    var bx2 = card.x + padX + statW + boxGap;
    ctx.fillStyle = '#FAF0DC';
    roundRect(ctx, bx2, statY, statW, 56, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '600 11px ' + FONT_FAMILY;
    ctx.fillText(res.isNewMovesBest ? '移动步数 · 新纪录!' : '移动步数', bx2 + statW / 2, statY + 18);
    ctx.fillStyle = res.isNewMovesBest ? '#C83E2B' : COLORS.textDark;
    ctx.font = '800 18px ' + FONT_FAMILY;
    ctx.fillText(res.moves + ' 步', bx2 + statW / 2, statY + 41);

    // 个人最佳小字提示
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '600 11.5px ' + FONT_FAMILY;
    var bestStr = '本关最佳：' + TimerSystem.formatTime(res.bestTimeSec || res.timeUsedSec) + ' · ' + (res.bestMoves || res.moves) + ' 步（连胜不扣体力）';
    ctx.fillText(bestStr, w / 2, statY + 74);

    // 本卷相册收集进度条 + 下回预告 + 连胜热手红利卡片
    var chBoxY = statY + 88;
    var chBoxW = card.w - padX * 2;
    var chBoxH = 66;
    ctx.fillStyle = '#F6E8CC';
    ctx.strokeStyle = '#D5B98E';
    ctx.lineWidth = 1.2;
    roundRect(ctx, card.x + padX, chBoxY, chBoxW, chBoxH, 12);
    ctx.fill();
    ctx.stroke();

    var chCleared = res.chapterCleared || 0;
    var chTotal = res.chapterTotal || 10;
    var chPct = Math.max(0, Math.min(1, chCleared / Math.max(1, chTotal)));
    ctx.fillStyle = COLORS.textDark;
    ctx.font = '700 11.5px ' + FONT_FAMILY;
    ctx.textAlign = 'left';
    ctx.fillText('《' + (res.chapterName || '怀旧画册') + '》收集进度', card.x + padX + 12, chBoxY + 17);
    ctx.fillStyle = '#B86A22';
    ctx.textAlign = 'right';
    ctx.fillText(chCleared + '/' + chTotal + ' 张', card.x + padX + chBoxW - 12, chBoxY + 17);

    // 进度条底槽与暖金填充
    var barX = card.x + padX + 12;
    var barY = chBoxY + 27;
    var barW = chBoxW - 24;
    ctx.fillStyle = 'rgba(138, 102, 66, 0.22)';
    roundRect(ctx, barX, barY, barW, 7, 3.5);
    ctx.fill();
    if (chPct > 0) {
      ctx.fillStyle = '#D88228';
      roundRect(ctx, barX, barY, Math.max(7, barW * chPct), 7, 3.5);
      ctx.fill();
    }

    // 下回预告 & 连胜热手提示
    var hasNext = !!res.nextLevelId;
    ctx.textAlign = 'left';
    ctx.font = '600 11.5px ' + FONT_FAMILY;
    if (hasNext) {
      var nextTitle = res.nextLevelName || ('第 ' + res.nextLevelId + ' 关');
      var previewTxt = '下回预告：《' + nextTitle + '》' + (res.nextLevelGrid ? (' · ' + res.nextLevelGrid) : '');
      ctx.fillStyle = COLORS.textDark;
      ctx.fillText(previewTxt, barX, chBoxY + 51);
      if (res.nextStreakBonus > 0) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#C83E2B';
        ctx.font = '700 11px ' + FONT_FAMILY;
        ctx.fillText('🔥' + res.winStreak + '连胜开局+' + res.nextStreakBonus + '块', card.x + padX + chBoxW - 12, chBoxY + 51);
      } else if (res.winStreak === 1) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#9A632A';
        ctx.font = '600 10.5px ' + FONT_FAMILY;
        ctx.fillText('再赢1关激活开局福利', card.x + padX + chBoxW - 12, chBoxY + 51);
      }
    } else {
      ctx.fillStyle = '#B86A22';
      ctx.fillText('🎉 已集齐全部 200 幅童年记忆！', barX, chBoxY + 51);
    }
    ctx.restore();

    var bonusClaimed = !!res.bonusPropsClaimed;
    var bonusLeft = typeof state.victoryBonusLeft === 'number' ? state.victoryBonusLeft : 3;
    var isMagnetReward = !!(res.isHard || (res.levelId && res.levelId % 5 === 0));
    var rewardName = isMagnetReward ? '磁铁 +1' : '提示卡 +1';
    var bonusDisabled = bonusClaimed || bonusLeft <= 0;
    this.drawButton(ctx, {
      id: 'victory_bonus_props',
      x: card.x + padX,
      y: card.y + 258,
      w: card.w - padX * 2,
      h: 56,
      variant: 'primary',
      disabled: bonusDisabled,
      label: bonusClaimed
        ? ('✓ 已领取 ' + rewardName)
        : (bonusLeft > 0 ? ('▶ 看视频领 ' + rewardName + '（今日剩 ' + bonusLeft + '/3 次）') : '今日通关补给已领完'),
      sublabel: bonusClaimed ? '已存入道具背包，后续关卡可免广告直用' : (isMagnetReward ? '大关专属稀缺磁铁，助您轻松破局' : '随用随取，关键时刻不卡关'),
      fontSize: 14
    });

    var halfW = Math.floor((card.w - padX * 2 - 12) / 2);
    this.drawButton(ctx, {
      id: 'victory_home',
      x: card.x + padX,
      y: card.y + 332,
      w: halfW,
      h: 48,
      variant: 'secondary',
      label: '返回首页',
      fontSize: 14
    });

    this.drawButton(ctx, {
      id: hasNext ? 'victory_next' : 'victory_replay',
      x: card.x + padX + halfW + 12,
      y: card.y + 332,
      w: halfW,
      h: 48,
      variant: 'green',
      label: hasNext ? '下一关 ›' : '再玩一次',
      fontSize: 15
    });
  };

  /**
   * 设置 / 暂停弹窗（复古木纹标题匾 + 提审 RELEASE_MODE 自动隐藏调试项）
   */
  CanvasUI.prototype.renderSettingsModal = function (ctx, sysInfo, state) {
    var w = sysInfo.width, h = sysInfo.height;
    var inGame = state.screen === 'game';
    var isRelease = !!state.releaseMode;
    var rowsCount = (inGame ? 1 : 0) + 2 + (isRelease ? 0 : 1) + 1 + (inGame && !isRelease ? 1 : 0) + 2;
    var cardH = 64 + rowsCount * 52;
    var card = this._drawModalCard(ctx, w, h, Math.min(338, w - 32), cardH, {
      title: inGame ? '游戏已暂停' : '游戏设置',
      closeId: 'close_settings'
    });

    var y = card.y + 42;
    var bw = card.w - 44;
    var bx = card.x + 22;

    if (inGame) {
      this.drawButton(ctx, {
        id: 'game_restart',
        x: bx, y: y, w: bw, h: 44,
        variant: 'secondary',
        label: '重新洗牌（重开本关）',
        fontSize: 14
      });
      y += 52;
    }

    // 音效与背景音乐双开关并排
    var halfSetW = Math.floor((bw - 10) / 2);
    this.drawButton(ctx, {
      id: 'toggle_sound',
      x: bx, y: y, w: halfSetW, h: 44,
      variant: 'secondary',
      label: '音效：' + (state.save.settings.soundEnabled ? '开' : '关'),
      fontSize: 13.5
    });
    this.drawButton(ctx, {
      id: 'toggle_bgm',
      x: bx + halfSetW + 10, y: y, w: halfSetW, h: 44,
      variant: 'secondary',
      label: '轻音乐：' + (state.save.settings.bgmEnabled !== false ? '开' : '关'),
      fontSize: 13.5
    });
    y += 52;

    // 4 套《童年》改编曲风手动切换按钮
    var styleName = state.bgmStyleName || '榕树夏风(默认)';
    this.drawButton(ctx, {
      id: 'cycle_bgm_style',
      x: bx, y: y, w: bw, h: 44,
      variant: 'secondary',
      label: '🎵 切换背景曲风：' + styleName + ' ›',
      fontSize: 13
    });
    y += 52;

    if (!isRelease) {
      this.drawButton(ctx, {
        id: 'toggle_unlock_all',
        x: bx, y: y, w: bw, h: 44,
        variant: 'secondary',
        label: '关卡解锁模式：' + (state.save.settings.unlockAllPrototype ? '全关可试玩' : '顺序解锁(正式)'),
        fontSize: 13.5
      });
      y += 52;
    }

    this.drawButton(ctx, {
      id: 'open_compliance',
      x: bx, y: y, w: bw, h: 44,
      variant: 'secondary',
      label: '适龄提示 / 隐私与单机存档说明',
      fontSize: 13.5
    });
    y += 52;

    if (inGame && !isRelease) {
      this.drawButton(ctx, {
        id: 'debug_set_12s',
        x: bx, y: y, w: bw, h: 44,
        variant: 'secondary',
        label: '测试快捷键：倒计时设为 12 秒',
        fontSize: 13
      });
      y += 52;
    }

    this.drawButton(ctx, {
      id: 'reset_save',
      x: bx, y: y, w: bw, h: 42,
      variant: 'danger',
      label: '重置本地进度与存档',
      fontSize: 13.5
    });
    y += 50;

    this.drawButton(ctx, {
      id: 'close_settings',
      x: bx, y: y, w: bw, h: 46,
      variant: 'primary',
      label: inGame ? '继续拼图' : '完成',
      fontSize: 15
    });
  };

  /**
   * 激励视频广告测试壳（验证看完发奖 / 中途关闭不发奖 / 无库存兜底）
   * 注意：RELEASE_MODE 下（App.js 里 onOpenMockAd 置 null）此壳不会被唤起，仅开发调试可见。
   */
  CanvasUI.prototype.renderMockAdModal = function (ctx, sysInfo, mockAd) {
    var w = sysInfo.width, h = sysInfo.height;
    var card = this._drawModalCard(ctx, w, h, Math.min(330, w - 36), 316);

    ctx.save();
    ctx.fillStyle = COLORS.textDark;
    ctx.font = '800 18px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.fillText('激励视频广告（开发验收壳）', w / 2, card.y + 38);

    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '500 12px ' + FONT_FAMILY;
    ctx.fillText('点位：' + mockAd.placement + '（计时已自动冻结）', w / 2, card.y + 66);

    ctx.fillStyle = '#2A221B';
    roundRect(ctx, card.x + 22, card.y + 84, card.w - 44, 84, 12);
    ctx.fill();
    ctx.fillStyle = '#FFF5DF';
    ctx.font = '700 16px ' + FONT_FAMILY;
    var rem = Math.max(0, Math.ceil(mockAd.remainingSec));
    ctx.fillText(rem > 0 ? ('模拟广告播放中… ' + rem + 's') : '广告播放完毕，可领取奖励', w / 2, card.y + 126);
    ctx.restore();

    this.drawButton(ctx, {
      id: 'mock_ad_complete',
      x: card.x + 22,
      y: card.y + 184,
      w: card.w - 44,
      h: 48,
      variant: 'primary',
      disabled: mockAd.remainingSec > 0,
      label: mockAd.remainingSec > 0 ? ('请等待播放结束 (' + Math.ceil(mockAd.remainingSec) + 's)') : '看完关闭（发放奖励）',
      fontSize: 14
    });

    var halfW = Math.floor((card.w - 44 - 10) / 2);
    this.drawButton(ctx, {
      id: 'mock_ad_early_close',
      x: card.x + 22,
      y: card.y + 246,
      w: halfW,
      h: 44,
      variant: 'secondary',
      label: '中途关闭(不发奖)',
      fontSize: 12
    });

    this.drawButton(ctx, {
      id: 'mock_ad_no_fill',
      x: card.x + 22 + halfW + 10,
      y: card.y + 246,
      w: halfW,
      h: 44,
      variant: 'secondary',
      label: '模拟无库存兜底',
      fontSize: 12
    });
  };

  CanvasUI.prototype.renderLoadingOverlay = function (ctx, sysInfo, loadingInfo) {
    if (!loadingInfo) return;
    var w = sysInfo.width, h = sysInfo.height;
    ctx.save();
    ctx.fillStyle = 'rgba(28, 19, 11, 0.45)';
    ctx.fillRect(0, 0, w, h);
    this.registerHit('modal_backdrop', 0, 0, w, h);

    var boxW = Math.min(260, w - 64);
    var boxH = 112;
    var bx = (w - boxW) / 2;
    var by = (h - boxH) / 2;

    ctx.shadowColor = 'rgba(30, 18, 8, 0.28)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = COLORS.card;
    roundRect(ctx, bx, by, boxW, boxH, 16);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = COLORS.cardBorder;
    ctx.lineWidth = 1.5;
    roundRect(ctx, bx, by, boxW, boxH, 16);
    ctx.stroke();

    // 柔和旋转画笔环
    var angle = ((Date.now() % 1000) / 1000) * Math.PI * 2;
    var scx = w / 2, scy = by + 38;
    ctx.beginPath();
    ctx.arc(scx, scy, 14, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(138, 103, 65, 0.25)';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(scx, scy, 14, angle, angle + Math.PI * 1.15);
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.fillStyle = COLORS.textDark;
    ctx.font = '700 13.5px ' + FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(loadingInfo.text || '正在展开画作…', w / 2, by + 78);

    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '500 11px ' + FONT_FAMILY;
    ctx.fillText('首次加载分包约需 1 秒，请稍候', w / 2, by + 96);
    ctx.restore();
  };

  CanvasUI.prototype.renderToast = function (ctx, sysInfo, toast) {
    if (!toast || !toast.text) return;
    var w = sysInfo.width;
    var y = sysInfo.height * 0.14;
    ctx.save();
    ctx.font = '600 13px ' + FONT_FAMILY;
    var maxLineW = w - 64;
    // 自动按宽度折行，彻底杜绝任何 Toast 溢出屏幕左右边缘
    var lines = [];
    var cur = '';
    for (var i = 0; i < toast.text.length; i++) {
      var ch = toast.text[i];
      if (ctx.measureText(cur + ch).width > maxLineW && cur.length > 0) {
        lines.push(cur);
        cur = ch;
      } else {
        cur += ch;
      }
    }
    if (cur) lines.push(cur);
    if (lines.length > 2) lines = lines.slice(0, 2);

    var maxW = 0;
    for (var j = 0; j < lines.length; j++) {
      maxW = Math.max(maxW, ctx.measureText(lines[j]).width);
    }
    var boxW = Math.min(w - 32, maxW + 34);
    var lineH = 18;
    var boxH = lines.length === 1 ? 36 : (lines.length * lineH + 16);
    var alpha = Math.min(1, toast.timer * 2.5);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(46, 30, 18, 0.90)';
    roundRect(ctx, (w - boxW) / 2, y, boxW, boxH, Math.min(18, boxH / 2));
    ctx.fill();
    ctx.fillStyle = '#FFF9EE';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var startY = y + boxH / 2 - ((lines.length - 1) * lineH) / 2 + 0.5;
    for (var k = 0; k < lines.length; k++) {
      ctx.fillText(lines[k], w / 2, startY + k * lineH);
    }
    ctx.restore();
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CanvasUI;
  } else {
    root.GameModules = root.GameModules || {};
    root.GameModules.CanvasUI = CanvasUI;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
