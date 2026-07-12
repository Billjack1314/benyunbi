// 心情日历 - 每日心情记录与热力图可视化
const app = getApp();
const db = wx.cloud.database();
const dateUtil = require('../../utils/dateUtil');

// 心情选项配置：5个等级 × 每级多个可选表情
const MOOD_OPTIONS = [
  { level: 0, label: '很差', emoji: '😢', color: '#E74C3C', bg: '#FDEDEC' },
  { level: 1, label: '不佳', emoji: '😟', color: '#E67E22', bg: '#FEF5E7' },
  { level: 2, label: '一般', emoji: '😐', color: '#F1C40F', bg: '#FEF9E7' },
  { level: 3, label: '不错', emoji: '🙂', color: '#2ECC71', bg: '#EAFAF1' },
  { level: 4, label: '很好', emoji: '😄', color: '#3498DB', bg: '#EBF5FB' }
];

// 更多情绪选项（供选择器使用）
const MOOD_EMOJIS = [
  '😢','😭','😰','😤','😡',
  '😟','😔','😞','😣','😪',
  '😐','😑','😶','🫤','😬',
  '🙂','🙃','😊','😌','😇',
  '😄','😆','🥰','😍','🤩'
];

Page({
  data: {
    theme: 'light',
    year: new Date().getFullYear(),
    weeks: [],
    months: ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'],
    loading: true,
    // 统计数据
    stats: {
      totalDays: 0,
      avgMood: 0,
      bestStreak: 0,
      currentStreak: 0,
      happyDays: 0,
      sadDays: 0,
      topMood: ''
    },
    // 今日心情
    todayKey: '',
    todayMood: null,
    showPicker: false,
    selectedLevel: -1,
    pickerEmojis: [],
    // 详情弹窗
    selectedDate: '',
    dateDetail: null,
    // 月度趋势
    monthlyAvg: [],
    // 心情分布
    moodDistribution: [],
    // 心情等级选项（供选择器使用）
    MOOD_OPTIONS
  },

  onLoad() {
    // Android/鸿蒙兼容性检测
    const sysInfo = wx.getDeviceInfo ? wx.getDeviceInfo() : {};
    this.setData({ theme: app.globalData.theme || 'light', isOhos: (sysInfo.platform||'') === 'ohos' });
    const today = new Date();
    this.setData({
      todayKey: this._fmtDate(today),
      year: today.getFullYear()
    });
    this.loadData();
  },

  onShow() {
    const openid = wx.getStorageSync('openid');
    if (openid && !app.globalData.isLogin) {
      app.globalData.openid = openid;
      app.globalData.isLogin = true;
    }
  },

  // ===== 数据加载 =====
  async loadData() {
    this.setData({ loading: true });
    try {
      await Promise.all([
        this.loadMoodData(),
        this.loadTodayMood()
      ]);
    } catch(e) {
      console.error('[mood] 加载失败:', e);
    }
    this.setData({ loading: false });
  },

  async loadMoodData() {
    const openid = wx.getStorageSync('openid');
    if (!openid) { this.setData({ loading: false }); return; }

    const yearStart = new Date(this.data.year, 0, 1);
    const yearEnd = new Date(this.data.year + 1, 0, 1);

    // 从云端加载心情记录
    const res = await db.collection('moods')
      .where({
        _openid: openid,
        date: db.command.gte(yearStart).and(db.command.lt(yearEnd))
      })
      .orderBy('date', 'asc')
      .limit(400)
      .get();

    // 构建日期->心情映射
    const moodMap = {};
    (res.data || []).forEach(m => {
      if (m.date) {
        const d = m.date instanceof Date ? m.date : new Date(m.date);
        const key = this._fmtDate(d);
        moodMap[key] = { level: m.level || 2, emoji: m.emoji || MOOD_OPTIONS[m.level||2].emoji, note: m.note || '' };
      }
    });

    // 本地缓存兜底
    const localMoods = wx.getStorageSync('mood_log') || {};
    Object.keys(localMoods).forEach(key => {
      if (!moodMap[key] && key.startsWith(String(this.data.year))) {
        moodMap[key] = localMoods[key];
      }
    });

    this.buildHeatmap(moodMap);
    this.calcStats(moodMap);
    this.calcDistribution(moodMap);
    this.calcMonthlyTrend(moodMap);
  },

  buildHeatmap(moodMap) {
    const weeks = [];
    const janFirst = new Date(this.data.year, 0, 1);
    const startDay = janFirst.getDay();
    let currentDate = new Date(janFirst);
    currentDate.setDate(currentDate.getDate() - startDay);

    for (let w = 0; w < 53; w++) {
      const week = [];
      for (let d = 0; d < 7; d++) {
        const key = this._fmtDate(currentDate);
        const mood = moodMap[key] || null;
        week.push({
          date: key,
          level: mood ? mood.level : -1,
          emoji: mood ? mood.emoji : '',
          visible: currentDate.getFullYear() === this.data.year
        });
        currentDate.setDate(currentDate.getDate() + 1);
      }
      weeks.push(week);
    }
    this.setData({ weeks });
  },

  calcStats(moodMap) {
    const dates = Object.keys(moodMap).sort();
    let total = dates.length;
    let sum = 0;
    let happy = 0, sad = 0;
    const levelCount = [0,0,0,0,0];

    dates.forEach(k => {
      const lv = moodMap[k].level;
      sum += lv;
      levelCount[lv]++;
      if (lv >= 3) happy++;
      if (lv <= 1) sad++;
    });

    // 连续记录天数
    const sortedDates = dates.sort().reverse();
    let currentStreak = 0;
    const todayStr = this._fmtDate(new Date());
    const yesterdayStr = this._fmtDate(new Date(Date.now() - 86400000));
    if (sortedDates[0] === todayStr || sortedDates[0] === yesterdayStr) {
      currentStreak = 1;
      for (let i = 1; i < sortedDates.length; i++) {
        const diff = this._dayDiff(sortedDates[i], sortedDates[i-1]);
        if (diff === 1) currentStreak++;
        else break;
      }
    }

    // 最长连续
    let longest = 0, temp = 1;
    for (let i = 1; i < sortedDates.length; i++) {
      if (this._dayDiff(sortedDates[i], sortedDates[i-1]) === 1) { temp++; }
      else { longest = Math.max(longest, temp); temp = 1; }
    }
    longest = Math.max(longest, temp);

    // 最高频心情
    let maxIdx = 2;
    for (let i = 0; i < 5; i++) {
      if (levelCount[i] > levelCount[maxIdx]) maxIdx = i;
    }

    this.setData({
      stats: {
        totalDays: total,
        avgMood: total > 0 ? (sum / total).toFixed(1) : '-',
        currentStreak,
        bestStreak: longest,
        happyDays: happy,
        sadDays: sad,
        topMood: MOOD_OPTIONS[maxIdx].emoji + ' ' + MOOD_OPTIONS[maxIdx].label
      }
    });
  },

  calcDistribution(moodMap) {
    const counts = [0,0,0,0,0];
    Object.values(moodMap).forEach(m => {
      if (m.level >= 0 && m.level <= 4) counts[m.level]++;
    });
    const total = counts.reduce((a,b)=>a+b,0) || 1;
    const dist = MOOD_OPTIONS.map((opt, i) => ({
      ...opt,
      count: counts[i],
      percent: Math.round(counts[i] / total * 100)
    }));
    this.setData({ moodDistribution: dist });
  },

  calcMonthlyTrend(moodMap) {
    const monthSum = Array(12).fill(0);
    const monthCnt = Array(12).fill(0);
    Object.entries(moodMap).forEach(([key, m]) => {
      const parts = key.split('-');
      if (parts.length >= 2) {
        const mIdx = parseInt(parts[1]) - 1;
        if (mIdx >= 0 && mIdx < 12) {
          monthSum[mIdx] += m.level;
          monthCnt[mIdx]++;
        }
      }
    });
    const avg = monthSum.map((sum, i) => ({
      month: i+1,
      avg: monthCnt[i] > 0 ? (sum/monthCnt[i]).toFixed(1) : null,
      count: monthCnt[i]
    }));
    this.setData({ monthlyAvg: avg });
  },

  // ===== 今日心情操作 =====
  async loadTodayMood() {
    const openid = wx.getStorageSync('openid');
    const today = this.data.todayKey;

    if (openid) {
      try {
        const res = await db.collection('moods')
          .where({ _openid: openid, date: today })
          .get();
        if (res.data && res.data.length > 0) {
          this.setData({ todayMood: res.data[0] });
          return;
        }
      } catch(e) {}
    }

    // 本地兜底
    const local = wx.getStorageSync('mood_log') || {};
    if (local[today]) {
      this.setData({ todayMood: { ...local[today], _source: 'local' } });
    }
  },

  openPicker() {
    this.setData({
      showPicker: true,
      selectedLevel: -1,
      pickerEmojis: MOOD_EMOJIS
    });
  },

  closePicker() {
    this.setData({ showPicker: false, selectedLevel: -1 });
  },

  selectLevel(e) {
    const level = parseInt(e.currentTarget.dataset.level);
    // 根据等级过滤显示的表情
    const emojis = [];
    for (let i = level * 5; i < (level+1)*5 && i < MOOD_EMOJIS.length; i++) {
      emojis.push(MOOD_EMOJIS[i]);
    }
    this.setData({
      selectedLevel: level,
      pickerEmojis: emojis.length > 0 ? emojis : [MOOD_OPTIONS[level].emoji]
    });
  },

  /** 一键确认：用当前等级的默认表情直接保存 */
  confirmLevel() {
    const level = this.data.selectedLevel;
    if (level < 0) return;
    const emoji = MOOD_OPTIONS[level].emoji;
    // 构造模拟事件对象，复用 pickEmoji 逻辑
    this.pickEmoji({ currentTarget: { dataset: { emoji } } });
  },

  async pickEmoji(e) {
    const emoji = e.currentTarget.dataset.emoji;
    const level = this.data.selectedLevel;
    if (level < 0) return;

    const openid = wx.getStorageSync('openid');
    const moodData = {
      date: this.data.todayKey,
      level: level,
      emoji: emoji,
      createdAt: db.serverDate()
    };

    try {
      if (openid) {
        // 云端存储
        const existing = await db.collection('moods')
          .where({ _openid: openid, date: this.data.todayKey })
          .get();

        if (existing.data && existing.data.length > 0) {
          await db.collection('moods').doc(existing.data[0]._id).update({
            data: { level, emoji, updatedAt: db.serverDate() }
          });
        } else {
          await db.collection('moods').add({ data: moodData });
        }
      }

      // 同步本地缓存
      const localMoods = wx.getStorageSync('mood_log') || {};
      localMoods[this.data.todayKey] = { level, emoji };
      wx.setStorageSync('mood_log', localMoods);

      // ★ 先关闭弹窗、设置今日心情（用户立即看到结果）
      this.setData({
        todayMood: moodData,
        showPicker: false,
        selectedLevel: -1
      });
      wx.showToast({ title: '已记录今日心情 ✨', icon: 'none' });

      // ★ 仅刷新热力图和统计（不再查今日心情，避免覆盖刚设的值）
      await this.loadMoodData();
      this.calcStats(this._buildMoodMapQuick());
      this.calcDistribution(this._buildMoodMapQuick());
      this.calcMonthlyTrend(this._buildMoodMapQuick());

    } catch(err) {
      console.error('[mood] 保存失败:', err);
      // 降级仅存本地
      const localMoods = wx.getStorageSync('mood_log') || {};
      localMoods[this.data.todayKey] = { level, emoji };
      wx.setStorageSync('mood_log', localMoods);
      this.setData({ todayMood: moodData, showPicker: false });
      wx.showToast({ title: '已记录（本地）', icon: 'none' });
      // 同样只刷新热力图，不碰 todayMood
      try { await this.loadMoodData(); } catch(_) {}
      this.calcStats(this._buildMoodMapQuick());
      this.calcDistribution(this._buildMoodMapQuick());
      this.calcMonthlyTrend(this._buildMoodMapQuick());
    }
  },

  // ===== 交互 =====
  noop() {},  // 空方法：阻止事件冒泡用

  switchYear() {
    const cur = this.data.year;
    const next = cur === new Date().getFullYear() ? cur - 1 : new Date().getFullYear();
    this.setData({ year: next, loading: true, selectedDate: '', dateDetail: null });
    this.loadData();
  },

  onCellTap(e) {
    const { date, level } = e.currentTarget.dataset;
    if (!date || parseInt(level) < 0) return;
    
    const [y,m,d] = date.split('-').map(Number);
    this.setData({
      selectedDate: `${m}月${d}日`,
      dateDetail: { date, level: parseInt(level), emoji: e.currentTarget.dataset.emoji || MOOD_OPTIONS[level].emoji }
    });
  },

  closeDetail() {
    this.setData({ selectedDate: '', dateDetail: null });
  },

  goBack() {
    wx.navigateBack();
  },

  onShareAppMessage() {
    const { stats, year } = this.data;
    return {
      title: `我的${year}年心情日历 · ${stats.totalDays}天记录`,
      path: '/pages/moodCalendar/moodCalendar'
    };
  },

  // ===== 工具函数 =====
  _fmtDate(d) {
    return dateUtil.dateKey(d);
  },

  _dayDiff(d1, d2) {
    return Math.round((new Date(d2) - new Date(d1)) / 86400000);
  },

  /** 快速构建 moodMap（从本地缓存+今日数据，避免查云端覆盖 todayMood） */
  _buildMoodMapQuick() {
    const localMoods = wx.getStorageSync('mood_log') || {};
    // 用当前热力图数据作为基础（已包含云端历史数据）
    const moodMap = {};
    const { weeks } = this.data;
    (weeks || []).forEach(week => {
      (week || []).forEach(cell => {
        if (cell && cell.level >= 0) {
          moodMap[cell.date] = { level: cell.level, emoji: cell.emoji };
        }
      });
    });
    // 合并本地缓存（包含刚保存的今日数据）
    Object.keys(localMoods).forEach(key => {
      if (key.startsWith(String(this.data.year))) {
        moodMap[key] = localMoods[key];
      }
    });
    return moodMap;
  }
});
