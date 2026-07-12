// 数据周报卡片
const app = getApp();
const db = wx.cloud.database();
const { saveToAlbum } = require('../../utils/shareCard');
const dateUtil = require('../../utils/dateUtil');

// 每周语录
const QUOTES = [
  '记录是时间的锚点，让流逝的每一天都有迹可循。',
  '写作不是为了记录已知，而是为了发现未知。',
  '每天进步1%，一年后你将强大37倍。',
  '灵感像蝴蝶，不抓紧记录就会飞走。',
  '最好的时间投资，是写下此刻的思考。',
  '别让今天的想法，成为明天的遗憾。',
  '伟大的旅程始于一个小小的习惯。',
  '用笔记为生活建立一座花园。',
  '你写下的每个字，都是未来的自己送来的礼物。',
  '持续的行动胜过偶然的爆发。'
];

Page({
  data: {
    theme: 'light',
    weekRange: '',
    stats: { wordCount: 0, noteCount: 0, todoDone: 0, pomoCount: 0, checkinDays: 0, focusHours: 0, goalDone: 0 },
    dailyBars: [],
    quote: ''
  },

  onLoad() {
    this.setData({ theme: app.globalData.theme || 'light' });
    this.calcWeekRange();
    this.loadStats();
    this.setData({ quote: QUOTES[Math.floor(Math.random() * QUOTES.length)] });
  },

  calcWeekRange() {
    const { monday, sunday } = dateUtil.getWeekRange();
    this._monday = monday;
    this._sunday = sunday;
    const format = d => `${d.getMonth()+1}/${d.getDate()}`;
    this.setData({ weekRange: `${format(monday)} - ${format(sunday)}` });
  },

  async loadStats() {
    wx.showLoading({ title: '生成周报...' });
    try {
      const { _monday, _sunday } = this;

      // 尝试云端获取
      let notes = [], todos = [];
      try {
        const [noteRes, todoRes] = await Promise.all([
          db.collection('notes')
            .where({ createdAt: db.command.gte(_monday).and(db.command.lte(_sunday)) })
            .count(),
          db.collection('todos')
            .where({ completedAt: db.command.gte(_monday).and(db.command.lte(_sunday)) })
            .count()
        ]);
        notes = noteRes.total || 0;
        todos = todoRes.total || 0;
      } catch (e) {
        // 降级到本地统计
        const log = wx.getStorageSync('weekly_stats_log') || {};
        notes = log.notes || 0;
        todos = log.todos || 0;
      }

      // 本地统计数据
      const pomoLog = wx.getStorageSync('pomo_history') || [];
      const checkinLog = wx.getStorageSync('checkin_log') || {};
      const focusLog = wx.getStorageSync('focus_history') || [];
      const goalLog = wx.getStorageSync('goal_history') || [];

      // 本周番茄数
      const weekPomos = pomoLog.filter(p => {
        const t = new Date(p.time || p.date || 0);
        return t >= _monday && t <= _sunday;
      });

      // 本周打卡天数
      let checkinDays = 0;
      for (let d = new Date(_monday); d <= _sunday; d.setDate(d.getDate() + 1)) {
        if (checkinLog[d.toDateString()]) checkinDays++;
      }

      // 本周专注分钟
      const weekFocus = focusLog.filter(f => {
        const t = new Date(f.date || 0);
        return t >= _monday && t <= _sunday;
      });
      const focusMin = weekFocus.reduce((s, f) => s + (f.minutes || 0), 0);

      // 本周完成目标
      const weekGoals = goalLog.filter(g => {
        const t = new Date(g.completedAt || 0);
        return t >= _monday && t <= _sunday;
      });

      // 每日活跃条形图
      const dayNames = ['一', '二', '三', '四', '五', '六', '日'];
      const dailyBars = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(_monday);
        d.setDate(d.getDate() + i);
        const ds = d.toDateString();
        let score = 0;
        if (checkinLog[ds]) score += 30;
        weekPomos.forEach(p => {
          const pt = new Date(p.time || p.date || 0);
          if (pt.toDateString() === ds) score += 20;
        });
        weekFocus.forEach(f => {
          const ft = new Date(f.date || 0);
          if (ft.toDateString() === ds) score += Math.min(f.minutes || 0, 50);
        });
        dailyBars.push({
          day: dayNames[i],
          height: Math.max(4, Math.min(100, score))
        });
      }

      // 估算字数（本地）
      const totalWords = wx.getStorageSync('total_words') || 0;
      const weekWords = Math.floor(totalWords * 0.15); // 粗略估算

      this.setData({
        stats: {
          wordCount: weekWords,
          noteCount: notes,
          todoDone: todos,
          pomoCount: weekPomos.length,
          checkinDays,
          focusHours: Math.floor(focusMin / 60 * 10) / 10,
          goalDone: weekGoals.length
        },
        dailyBars
      });
    } catch (e) {
      console.log('周报统计出错', e);
    }
    wx.hideLoading();
  },

  async saveToGallery() {
    wx.showLoading({ title: '生成图片...' });
    try {
      // 1. 获取 canvas
      const query = wx.createSelectorQuery();
      query.select('#reportCanvas').fields({ node: true, size: true }).exec(async (res) => {
        if (!res || !res[0] || !res[0].node) {
          // 降级：使用离屏 canvas
          try { await this._saveWithOffscreenCanvas(); }
          catch (e) { wx.hideLoading(); /* saveToAlbum 已处理提示 */ }
          return;
        }
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');

        const dpr = wx.getWindowInfo().pixelRatio;
        const W = 500, H = 780;
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        ctx.scale(dpr, dpr);

        // 2. 绘制周报卡片
        this._drawReportCard(ctx, W, H);

        // 3. 导出并保存（延迟等待绘制完成）
        setTimeout(() => {
          wx.canvasToTempFilePath({
            canvas,
            width: W,
            height: H,
            destWidth: W * 2,
            destHeight: H * 2,
            fileType: 'png',
            quality: 1,
            success: (fileRes) => {
              wx.hideLoading();
              // saveToAlbum 内部已处理所有成功/失败 UI，不再 await 抛错
              saveToAlbum(fileRes.tempFilePath).catch(() => {});
            },
            fail: (err) => {
              wx.hideLoading();
              console.error('导出周报图片失败:', err);
              wx.showToast({ title: '生成图片失败', icon: 'none' });
            }
          });
        }, 300);
      });
    } catch (e) {
      wx.hideLoading();
      console.error('保存周报异常:', e);
      wx.showToast({ title: '操作异常，请重试', icon: 'none' });
    }
  },

  /** 离屏 Canvas 降级方案 */
  async _saveWithOffscreenCanvas() {
    const W = 500, H = 780;
    const canvas = wx.createOffscreenCanvas({ type: '2d', width: W, height: H });
    const ctx = canvas.getContext('2d');
    this._drawReportCard(ctx, W, H);

    return new Promise((resolve, reject) => {
      wx.canvasToTempFilePath({
        canvas,
        width: W,
        height: H,
        destWidth: W * 2,
        destHeight: H * 2,
        fileType: 'png',
        quality: 1,
        success(fileRes) {
          wx.hideLoading();
          saveToAlbum(fileRes.tempFilePath).then(resolve).catch(reject);
        },
        fail(err) {
          wx.hideLoading();
          wx.showToast({ title: '生成图片失败', icon: 'none' });
          reject(err);
        }
      });
    });
  },

  /** 绘制周报卡片核心逻辑 */
  _drawReportCard(ctx, W, H) {
    const { stats, weekRange, quote } = this.data;

    // === 背景 ===
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#2D8B7A');
    bgGrad.addColorStop(1, '#1a6b5a');
    ctx.fillStyle = bgGrad;
    this._roundRect(ctx, 0, 0, W, H, 20);
    ctx.fill();

    // 装饰圆
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.arc(W - 40, 80, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.beginPath();
    ctx.arc(30, H - 60, 100, 0, Math.PI * 2);
    ctx.fill();

    // === 标题区 ===
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = `bold 26px -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('📊 奔云笔 · 每周报告', W / 2, 45);

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '15px -apple-system, sans-serif';
    ctx.fillText(weekRange, W / 2, 70);

    // === 白色内容卡片 ===
    const cardX = 24, cardY = 88, cardW = W - 48, cardH = H - 150;
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    this._roundRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.fill();

    // --- 三个大数字 ---
    let y = cardY + 52;
    ctx.textAlign = 'center';

    // 总字数
    ctx.fillStyle = '#1a1a1a';
    ctx.font = `bold 42px -apple-system, sans-serif`;
    ctx.fillText(String(stats.wordCount), W / 2 - 130, y);
    ctx.fillStyle = '#999';
    ctx.font = '14px -apple-system, sans-serif';
    ctx.fillText('总字数', W / 2 - 130, y + 22);

    // 笔记数
    ctx.fillStyle = '#2D8B7A';
    ctx.font = `bold 44px -apple-system, sans-serif`;
    ctx.fillText(String(stats.noteCount), W / 2, y);
    ctx.fillStyle = '#999';
    ctx.font = '14px -apple-system, sans-serif';
    ctx.fillText('笔记数', W / 2, y + 22);

    // 完成待办
    ctx.fillStyle = '#1a1a1a';
    ctx.font = `bold 42px -apple-system, sans-serif`;
    ctx.fillText(String(stats.todoDone), W / 2 + 130, y);
    ctx.fillStyle = '#999';
    ctx.font = '14px -apple-system, sans-serif';
    ctx.fillText('完成待办', W / 2 + 130, y + 22);

    // 分隔线
    y += 40;
    ctx.strokeStyle = '#f0f0f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cardX + 20, y);
    ctx.lineTo(cardX + cardW - 20, y);
    ctx.stroke();

    // --- 四个详情项 ---
    y += 28;
    const details = [
      { icon: '🍅', num: stats.pomoCount + ' 个', label: '番茄钟' },
      { icon: '🔥', num: stats.checkinDays + ' 天', label: '打卡天数' },
      { icon: '⏰', num: stats.focusHours + 'h', label: '专注时长' },
      { icon: '🎯', num: stats.goalDone, label: '达成目标' }
    ];

    for (let i = 0; i < 4; i++) {
      const dx = cardX + 18 + (i % 2) * (cardW / 2);
      const dy = y + Math.floor(i / 2) * 62;

      // 圆角背景
      ctx.fillStyle = 'rgba(45,139,122,0.06)';
      this._roundRect(ctx, dx, dy, cardW / 2 - 26, 52, 10);
      ctx.fill();

      // 图标+文字
      ctx.textAlign = 'left';
      ctx.font = '22px sans-serif';
      ctx.fillText(details[i].icon, dx + 12, dy + 33);
      ctx.fillStyle = '#333';
      ctx.font = `bold 19px -apple-system, sans-serif`;
      ctx.fillText(details[i].num, dx + 46, dy + 23);
      ctx.fillStyle = '#999';
      ctx.font = '13px -apple-system, sans-serif';
      ctx.fillText(details[i].label, dx + 46, dy + 42);
    }

    // --- 活跃度条形图 ---
    y += 138;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#666';
    ctx.font = 'bold 15px -apple-system, sans-serif';
    ctx.fillText('📈 每日活跃度', cardX + 18, y);

    y += 12;
    const barW = (cardW - 36) / 7;
    const dayNames = ['一','二','三','四','五','六','日'];
    (this.data.dailyBars || []).forEach((bar, idx) => {
      const bx = cardX + 18 + idx * (barW + 4);
      const maxBarH = 60;
      const bh = Math.max(6, (bar.height / 100) * maxBarH);

      // 条形背景
      ctx.fillStyle = 'rgba(45,139,122,0.08)';
      this._roundRect(ctx, bx, y, barW, maxBarH, 4);
      ctx.fill();

      // 填充条
      if (bh > 0) {
        ctx.fillStyle = 'rgba(45,139,122,0.55)';
        this._roundRect(ctx, bx, y + maxBarH - bh, barW, bh, 4);
        ctx.fill();
      }

      // 星期标签
      ctx.fillStyle = '#aaa';
      ctx.font = '11px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(dayNames[idx] || '', bx + barW / 2, y + maxBarH + 16);
    });

    // --- 语录 ---
    y += 95;
    ctx.strokeStyle = 'rgba(45,139,122,0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cardX + 30, y);
    ctx.lineTo(cardX + cardW - 30, y);
    ctx.stroke();

    y += 24;
    ctx.fillStyle = 'rgba(45,139,122,0.75)';
    ctx.font = 'italic 13px -apple-system, sans-serif';
    ctx.textAlign = 'center';

    // 语录自动换行
    const quoteMaxW = cardW - 50;
    const qLines = this._wrapText(ctx, quote || '', quoteMaxW, { fontSize: 13, maxLines: 2 });
    qLines.forEach((line, i) => {
      ctx.fillText(line, W / 2, y + i * 20);
    });

    // === 底部信息 ===
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '12px -apple-system, sans-serif';
    ctx.fillText('奔云笔 · 记录思考，沉淀灵感', W / 2, H - 22);
  },

  /** 圆角矩形 */
  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  },

  /** 文字换行 */
  _wrapText(ctx, text, maxWidth, opts) {
    const { fontSize = 13, maxLines = 2 } = opts;
    ctx.font = `${fontSize}px -apple-system, sans-serif`;
    const lines = [];
    let line = '';
    for (let i = 0; i < text.length; i++) {
      const testLine = line + text[i];
      if (ctx.measureText(testLine).width > maxWidth && line) {
        lines.push(line);
        line = text[i];
        if (lines.length >= maxLines) break;
      } else {
        line = testLine;
      }
    }
    if (line && lines.length < maxLines) lines.push(line);
    return lines.length ? lines : [text];
  },

  onShareAppMessage() {
    const { stats } = this.data;
    return {
      title: `本周写作 ${stats.wordCount} 字，完成 ${stats.todoDone} 个待办！- 奔云笔周报`,
      path: '/pages/weeklyreport/weeklyreport',
      imageUrl: ''
    };
  }
});
