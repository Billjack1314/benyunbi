// pages/heatmap/heatmap.js
// 待办完成率热力图 - GitHub 贡献风格

const app = getApp();
const db = wx.cloud.database();
const dateUtil = require('../../utils/dateUtil');

Page({
  data: {
    weeks: [],
    months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
    stats: {
      total: 0,
      maxDay: 0,
      streak: 0,
      longestStreak: 0,
      avgPerDay: 0
    },
    selectedDate: null,
    dateDetail: null,
    loading: true,
    year: new Date().getFullYear()
  },

  onLoad() {
    this.loadHeatmapData();
  },

  onShow() {
    // 检查登录状态
    const openid = wx.getStorageSync('openid');
    if (openid && !app.globalData.isLogin) {
      app.globalData.openid = openid;
      app.globalData.isLogin = true;
    }
    this.setData({ isLogin: !!openid, theme: app.globalData.theme || 'light' });
  },

  async loadHeatmapData() {
    if (!wx.getStorageSync('openid')) {
      this.setData({ loading: false });
      return;
    }

    try {
      const now = new Date();
      const yearStart = new Date(this.data.year, 0, 1);
      
      // 获取当年所有已完成的待办（按 updatedAt 筛选）
      const res = await db.collection('todos')
        .where({
          completed: true,
          updatedAt: db.command.gte(yearStart)
        })
        .orderBy('updatedAt', 'asc')
        .limit(1000)
        .get();

      // 构建每日计数 Map
      const dayCount = {};
      let totalCount = 0;
      let maxDayCount = 0;

      (res.data || []).forEach(todo => {
        if (todo.updatedAt) {
          const d = todo.updatedAt.toDate ? todo.updatedAt.toDate() : new Date(todo.updatedAt);
          const key = formatDateKey(d);
          dayCount[key] = (dayCount[key] || 0) + 1;
          totalCount++;
          if (dayCount[key] > maxDayCount) maxDayCount = dayCount[key];
        }
      });

      // 计算连续打卡天数
      const { currentStreak, longestStreak } = calculateStreaks(dayCount);

      // 生成周数据（GitHub 风格：53 周 x 7 天）
      const weeks = buildWeekGrid(dayCount, this.data.year);

      // 计算平均每天完成数
      const daysPassed = Math.max(1, getDaysPassed(this.data.year));
      const avgPerDay = (totalCount / daysPassed).toFixed(1);

      this.setData({
        weeks,
        stats: {
          total: totalCount,
          maxDay: maxDayCount,
          streak: currentStreak,
          longestStreak,
          avgPerDay
        },
        loading: false
      });
    } catch (err) {
      console.error('加载热力图数据失败:', err);
      this.setData({ loading: false });
    }
  },

  onCellTap(e) {
    const { date, count } = e.currentTarget.dataset;
    
    // 加载该日期的详情
    if (!date || count === undefined) return;
    
    const [year, month, day] = date.split('-').map(Number);
    const startDate = new Date(year, month - 1, day);
    const endDate = new Date(year, month - 1, day + 1);

    db.collection('todos').where(db.command.and([
      { completed: true },
      { updatedAt: db.command.gte(startDate) },
      { updatedAt: db.command.lt(endDate) }
    ])).get().then(res => {
      this.setData({
        selectedDate: `${month}月${day}日`,
        dateDetail: {
          count,
          todos: res.data.map(t => t.title).slice(0, 20)
        }
      });
    }).catch(() => {});
  },

  switchYear() {
    const current = this.data.year;
    const next = current === new Date().getFullYear() ? current - 1 : new Date().getFullYear();
    this.setData({ year: next, loading: true, selectedDate: null, dateDetail: null });
    this.loadHeatmapData();
  },

  goBack() {
    wx.navigateBack();
  },

  closeDetail() {
    this.setData({ selectedDate: null, dateDetail: null });
  }
});

// ===== 工具函数 =====

function formatDateKey(date) {
  return dateUtil.dateKey(date);
}

function buildWeekGrid(dayCount, year) {
  const janFirst = new Date(year, 0, 1);
  const weeks = [];
  
  // 调整到周日开始
  const startDay = janFirst.getDay(); // 0=Sun, 6=Sat
  
  let currentDate = new Date(janFirst);
  currentDate.setDate(currentDate.getDate() - startDay);
  
  for (let w = 0; w < 53; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const key = formatDateKey(currentDate);
      const count = dayCount[key] || 0;
      const isCurrentYear = currentDate.getFullYear() === year;
      
      week.push({
        date: key,
        count,
        level: getColorLevel(count),
        visible: isCurrentYear
      });
      
      currentDate.setDate(currentDate.getDate() + 1);
    }
    weeks.push(week);
  }
  
  return weeks;
}

function getColorLevel(count) {
  if (count === 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count <= 4) return 3;
  return 4;
}

function calculateStreaks(dayCount) {
  const sortedDates = Object.keys(dayCount).sort().reverse();
  
  // 当前连续天数
  let currentStreak = 0;
  const today = formatDateKey(new Date());
  const yesterday = formatDateKey(new Date(Date.now() - 86400000));
  
  if (sortedDates[0] === today || sortedDates[0] === yesterday) {
    currentStreak = 1;
    for (let i = 1; i < sortedDates.length; i++) {
      const prev = sortedDates[i - 1];
      const curr = sortedDates[i];
      const diff = getDayDiff(curr, prev);
      if (diff === 1) {
        currentStreak++;
      } else {
        break;
      }
    }
  }
  
  // 最长连续天数
  let longestStreak = 0;
  let tempStreak = 1;
  for (let i = 1; i < sortedDates.length; i++) {
    const diff = getDayDiff(sortedDates[i], sortedDates[i - 1]);
    if (diff === 1) {
      tempStreak++;
    } else {
      if (tempStreak > longestStreak) longestStreak = tempStreak;
      tempStreak = 1;
    }
  }
  if (tempStreak > longestStreak) longestStreak = tempStreak;
  
  return { currentStreak, longestStreak };
}

function getDayDiff(d1, d2) {
  const date1 = new Date(d1);
  const date2 = new Date(d2);
  return Math.round((date2 - date1) / 86400000);
}

function getDaysPassed(year) {
  const now = new Date();
  const yearEnd = new Date(year, 11, 31);
  if (now.getFullYear() < year) return 365;
  if (now.getFullYear() > year) return 365;
  return Math.ceil((now - new Date(year, 0, 1)) / 86400000);
}
