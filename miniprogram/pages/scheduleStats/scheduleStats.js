// 日程统计页
const app = getApp();
const dateUtil = require('../../utils/dateUtil');

const CATEGORY_MAP = [
  { key: 'life',   label: '生活', color: '#27AE60' },
  { key: 'work',   label: '工作', color: '#4A90D9' },
  { key: 'study',  label: '学习', color: '#F39C12' },
  { key: 'health', label: '健康', color: '#E74C3C' },
  { key: 'other',  label: '其他', color: '#95A5A6' }
];

Page({
  data: {
    theme: 'light',
    viewMode: 'day', // day | week | month
    viewModes: [
      { key: 'day',   label: '日' },
      { key: 'week',  label: '周' },
      { key: 'month', label: '月' }
    ],
    pickerDate: '',
    dateLabel: '',
    loading: false,
    totalCount: 0,
    doneCount: 0,
    pendingCount: 0,
    completionRate: 0,
    categories: CATEGORY_MAP,
    categoryStats: [],
    dailyData: [],     // 日视图的详细日程列表
    barChartData: [],  // 柱状图数据
    pieData: []         // 饼图数据
  },

  _barCanvas: null,
  _ringCanvas: null,
  _barCtx: null,
  _ringCtx: null,

  onLoad() {
    const now = new Date();
    const today = this._fmtDate(now);
    this.setData({
      pickerDate: today,
      dateLabel: this._buildDateLabel('day', today),
      theme: app ? app.globalData.theme || 'light' : 'light'
    });
    this.loadStats();
  },

  onShow() {
    this.setData({ theme: app ? app.globalData.theme || 'light' : 'light' });
  },

  // ========== 切换视图 ==========
  switchView(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ viewMode: key }, () => {
      this.setData({ dateLabel: this._buildDateLabel(key, this.data.pickerDate) });
      this.loadStats();
    });
  },

  // ========== 日期变更 ==========
  onDateChange(e) {
    this.setData({ pickerDate: e.detail.value }, () => {
      this.setData({ dateLabel: this._buildDateLabel(this.data.viewMode, this.data.pickerDate) });
      this.loadStats();
    });
  },

  // ========== 构建日期标签 ==========
  _buildDateLabel(mode, dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (mode === 'day') return y + '年' + m + '月' + d + '日';
    if (mode === 'month') return y + '年' + m + '月';
    // week: 找到该日期所在周的周一~周日
    const dt = new Date(y, m - 1, d);
    const { monday: mon, sunday: sun } = dateUtil.getWeekRange(dt);
    return (mon.getMonth() + 1) + '/' + mon.getDate() + ' - ' + (sun.getMonth() + 1) + '/' + sun.getDate() + '  ' + y;
  },

  // ========== 日期范围计算 ==========
  _getDateRange(mode, dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    let start, end;
    if (mode === 'day') {
      start = dateStr;
      end = dateStr;
    } else if (mode === 'month') {
      start = y + '-' + String(m).padStart(2, '0') + '-01';
      const lastDay = new Date(y, m, 0).getDate();
      end = y + '-' + String(m).padStart(2, '0') + '-' + String(lastDay).padStart(2, '0');
    } else {
      // week: Mon ~ Sun
      const dayOfWeek = dt.getDay() || 7;
      const mon = new Date(dt);
      mon.setDate(dt.getDate() - dayOfWeek + 1);
      const sun = new Date(mon);
      sun.setDate(mon.getDate() + 6);
      start = this._fmtDate(mon);
      end = this._fmtDate(sun);
    }
    return { start, end };
  },

  // ========== 加载统计数据 ==========
  loadStats() {
    const openid = wx.getStorageSync('openid');
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    this.setData({ loading: true });

    const { viewMode, pickerDate } = this.data;
    const { start, end } = this._getDateRange(viewMode, pickerDate);

    // 构建日期列表（用于柱状图的X轴）
    const dateList = this._buildDateList(viewMode, start, end);

    const db = wx.cloud.database();
    db.collection('schedules')
      .where({
        openid,
        date: db.command.gte(start).and(db.command.lte(end)),
        deleted: db.command.neq(true)
      })
      .get()
      .then(res => {
        const raw = res.data || [];
        const total = raw.length;
        const done = raw.filter(s => s.completed).length;
        const pending = total - done;
        const rate = total > 0 ? Math.round((done / total) * 100) : 0;

        // 各分类统计
        const catMap = {};
        CATEGORY_MAP.forEach(c => { catMap[c.key] = { ...c, count: 0 }; });
        raw.forEach(s => {
          const k = s.category || 'other';
          if (catMap[k]) catMap[k].count++;
          else if (catMap.other) catMap.other.count++;
        });
        const categoryStats = CATEGORY_MAP.map(c => ({
          ...c,
          count: catMap[c.key].count,
          percent: total > 0 ? Math.round((catMap[c.key].count / total) * 100) : 0
        }));

        // 柱状图数据：按日期聚合各分类数量
        const barMap = {};
        dateList.forEach(d => {
          barMap[d] = {};
          CATEGORY_MAP.forEach(c => { barMap[d][c.key] = 0; });
        });
        raw.forEach(s => {
          if (barMap[s.date]) {
            const k = s.category || 'other';
            barMap[s.date][k] = (barMap[s.date][k] || 0) + 1;
          }
        });
        const barChartData = dateList.map(d => ({
          date: d,
          values: CATEGORY_MAP.map(c => barMap[d][c.key])
        }));

        // 日视图的详细列表
        const dailyData = viewMode === 'day'
          ? raw.map(s => ({
              time: s.time || '',
              title: s.title || '',
              completed: !!s.completed,
              label: CATEGORY_MAP.find(c => c.key === (s.category || 'other'))?.label || '其他',
              color: CATEGORY_MAP.find(c => c.key === (s.category || 'other'))?.color || '#95A5A6'
            })).sort((a, b) => (a.time || '').localeCompare(b.time || ''))
          : [];

        this.setData({
          loading: false,
          totalCount: total,
          doneCount: done,
          pendingCount: pending,
          completionRate: rate,
          categoryStats,
          barChartData,
          dailyData
        });

        // 延迟绘制图表（等 canvas 渲染就绪）
        setTimeout(() => {
          this._drawBarChart(dateList);
          this._drawRingChart(categoryStats);
        }, 400);
      })
      .catch(err => {
        console.error('[stats] 加载失败', err);
        this.setData({ loading: false });
        wx.showToast({ title: '数据加载失败', icon: 'none' });
      });
  },

  // ========== 构建日期列表 ==========
  _buildDateList(mode, start, end) {
    const list = [];
    if (mode === 'day') { list.push(start); return list; }

    const startD = new Date(start + 'T00:00:00');
    const endD = new Date(end + 'T00:00:00');
    const cur = new Date(startD);

    if (mode === 'month') {
      while (cur <= endD) {
        list.push(this._fmtDate(cur));
        cur.setDate(cur.getDate() + 1);
      }
    } else {
      // week: 7 days Mon-Sun
      while (cur <= endD) {
        list.push(this._fmtDate(cur));
        cur.setDate(cur.getDate() + 1);
      }
    }
    return list;
  },

  // ========== 绘制柱状图 (Canvas 2D) ==========
  _drawBarChart(dateList) {
    const query = wx.createSelectorQuery();
    query.select('#barCanvas').fields({ node: true, size: true }).exec(res => {
      if (!res || !res[0] || !res[0].node) return;
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getWindowInfo().pixelRatio;
      const w = res[0].width;
      const h = res[0].height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);

      const barData = this.data.barChartData;
      if (!barData || barData.length === 0) return;
      if (!this.data.barChartData || this.data.barChartData.length === 0) return;

      const pad = { top: 20, right: 16, bottom: 40, left: 16 };
      const chartW = w - pad.left - pad.right;
      const chartH = h - pad.top - pad.bottom;
      const catCount = CATEGORY_MAP.length;
      const barCount = barData.length;

      // 计算每组柱子的宽度
      const groupW = barCount > 0 ? chartW / barCount : chartW;
      const barW = Math.max(3, (groupW * 0.7) / catCount);
      const gap = (groupW * 0.3) / (catCount + 1);

      // Y轴最大值
      let maxVal = 1;
      barData.forEach(d => {
        const sum = d.values.reduce((a, b) => a + b, 0);
        if (sum > maxVal) maxVal = sum;
      });
      maxVal = Math.ceil(maxVal * 1.2) || 1;

      // 清除
      ctx.clearRect(0, 0, w, h);

      // 网格线
      ctx.strokeStyle = '#eee';
      ctx.lineWidth = 1;
      const gridCount = 4;
      for (let i = 0; i <= gridCount; i++) {
        const yVal = pad.top + (chartH / gridCount) * i;
        ctx.beginPath();
        ctx.moveTo(pad.left, yVal);
        ctx.lineTo(w - pad.right, yVal);
        ctx.stroke();
      }

      // 绘制柱子
      barData.forEach((d, gi) => {
        const gx = pad.left + groupW * gi + groupW / 2;
        d.values.forEach((val, ci) => {
          const barH = maxVal > 0 ? (val / maxVal) * chartH : 0;
          const bx = gx + (ci - catCount / 2 + 0.5) * (barW + gap);
          const by = pad.top + chartH - barH;

          ctx.fillStyle = CATEGORY_MAP[ci].color;
          ctx.beginPath();
          this._roundRect(ctx, bx, by, barW, barH, Math.min(3, barW / 2));
          ctx.fill();
        });

        // X轴标签
        const label = dateList[gi] ? dateList[gi].slice(5) : ''; // MM-DD
        ctx.fillStyle = '#999';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, gx, pad.top + chartH + 16);
      });
    });
  },

  // ========== 绘制环形饼图 (Canvas 2D) ==========
  _drawRingChart(catStats) {
    const query = wx.createSelectorQuery();
    query.select('#ringCanvas').fields({ node: true, size: true }).exec(res => {
      if (!res || !res[0] || !res[0].node) return;
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getWindowInfo().pixelRatio;
      const w = res[0].width;
      const h = res[0].height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);

      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(cx, cy) - 4;
      const ir = r * 0.55; // 内环半径（形成甜甜圈）

      const total = catStats.reduce((s, c) => s + c.count, 0);
      if (total === 0) return;

      ctx.clearRect(0, 0, w, h);

      let startAngle = -Math.PI / 2;
      catStats.forEach(c => {
        if (c.count === 0) return;
        const sweep = (c.count / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, startAngle, startAngle + sweep);
        ctx.arc(cx, cy, ir, startAngle + sweep, startAngle, true);
        ctx.closePath();
        ctx.fillStyle = c.color;
        ctx.fill();

        // 小间隙
        ctx.beginPath();
        ctx.arc(cx, cy, r, startAngle + sweep, startAngle + sweep + 0.03);
        ctx.arc(cx, cy, ir, startAngle + sweep + 0.03, startAngle + sweep, true);
        ctx.closePath();
        ctx.fillStyle = '#fff';
        ctx.fill();

        startAngle += sweep;
      });
    });
  },

  // 圆角矩形辅助
  _roundRect(ctx, x, y, w, h, r) {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  },

  // ========== 工具函数 ==========
  _fmtDate(d) {
    return dateUtil.dateKey(d);
  }
});
