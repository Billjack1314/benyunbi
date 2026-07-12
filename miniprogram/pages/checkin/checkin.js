// 打卡页 - 习惯追踪
const app = getApp();
const { loadCustomizePos, saveCustomizePos } = require('../../utils/customize');
const dateUtil = require('../../utils/dateUtil');

// 默认习惯模板（用户首次使用时自动创建）
const DEFAULT_HABITS = [
  { name: '早起', icon: '🌅', color: '#F39C12' },
  { name: '阅读', icon: '📖', color: '#4A90D9' },
  { name: '运动', icon: '🏃', color: '#E74C3C' },
  { name: '早睡', icon: '🌙', color: '#9B59B6' }
];

const WEEK_DAYS = ['日', '一', '二', '三', '四', '五', '六'];

Page({
  data: {
    isLogin: false,
    theme: 'light',
    // 日历
    year: 0,
    month: 0,
    weekDays: WEEK_DAYS,
    calendarDays: [],
    todayStr: '',
    // 习惯
    habits: [],
    checkedToday: {},   // { habitId: true } 今天已打卡的习惯
    streaks: {},        // { habitId: 连续天数 }
    // 弹窗
    showAddPopup: false,
    newName: '',
    newIcon: '⭐',
    newColor: '#2D8B7A',
    ICONS: [
      { icon: '⭐', name: '收藏' },
      { icon: '📚', name: '阅读' },
      { icon: '💪', name: '健身' },
      { icon: '🏃', name: '跑步' },
      { icon: '🧘', name: '冥想' },
      { icon: '💧', name: '饮水' },
      { icon: '🎯', name: '目标' },
      { icon: '🎵', name: '音乐' },
      { icon: '🍎', name: '饮食' },
      { icon: '☕', name: '咖啡' },
      { icon: '✍️', name: '写作' },
      { icon: '🌅', name: '早起' },
      { icon: '🌙', name: '早睡' },
      { icon: '📖', name: '学习' }
    ],
    COLORS: ['#2D8B7A', '#E74C3C', '#F39C12', '#4A90D9', '#9B59B6', '#27AE60', '#E67E22', '#1ABC9C'],
    // 个性化设置
    showCustomizePopup: false,
    customBg: '#f5f6fa',
    customBgIndex: -1,
    customText: '',
    customizeX: 0,
    customizeY: 0,
    bgPresets: [
      { name: '默认灰白', bg: '#f5f6fa' },
      { name: '极简纯白', bg: '#ffffff' },
      { name: '清新薄荷', bg: 'linear-gradient(135deg, #a8e6cf, #dcedc1)' },
      { name: '暖阳橙粉', bg: 'linear-gradient(135deg, #ffecd2, #fcb69f)' },
      { name: '天空蓝', bg: 'linear-gradient(135deg, #a1c4fd, #c2e9fb)' },
      { name: '梦幻紫粉', bg: 'linear-gradient(135deg, #fbc2eb, #a6c1ee)' },
      { name: '深海蓝紫', bg: 'linear-gradient(135deg, #667eea, #764ba2)' },
      { name: '森林绿', bg: 'linear-gradient(135deg, #11998e, #38ef7d)' },
      { name: '落日金橙', bg: 'linear-gradient(135deg, #f5af19, #f12711)' }
    ]
  },

  onLoad() {
    this.setData({ isLogin: !!app.globalData.isLogin && !!app.globalData.openid });
  },

  onShow() {
    const openid = wx.getStorageSync('openid');
    if (openid) {
      app.globalData.openid = openid;
      app.globalData.isLogin = true;
    }
    const isLogin = !!openid;
    this.setData({
      isLogin,
      theme: app.globalData.theme || 'light'
    });

    if (isLogin) {
      this.buildCalendar();
      this.loadHabits();
      this.loadCustomize();
    }
  },

  // ===== 日历构建 =====
  buildCalendar() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth(); // 0-based
    const today = now.getDate();

    const firstDay = new Date(year, month, 1).getDay(); // 周几(0=周日)
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const calendarDays = [];
    // 填充月初空白天
    for (let i = 0; i < firstDay; i++) {
      calendarDays.push({ day: 0, isToday: false, checked: false });
    }
    // 当月日期
    for (let d = 1; d <= daysInMonth; d++) {
      calendarDays.push({
        day: d,
        isToday: d === today,
        checked: false
      });
    }

    const todayStr = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(today).padStart(2, '0');

    this.setData({ year, month, calendarDays, todayStr });
  },

  prevMonth() {
    let { year, month } = this.data;
    month--;
    if (month < 0) { month = 11; year--; }
    this.setData({ year, month }, () => this.changeMonth());
  },

  nextMonth() {
    let { year, month } = this.data;
    month++;
    if (month > 11) { month = 0; year++; }
    this.setData({ year, month }, () => this.changeMonth());
  },

  changeMonth() {
    const { year, month } = this.data;
    const now = new Date();
    const today = now.getDate();
    const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const calendarDays = [];
    for (let i = 0; i < firstDay; i++) {
      calendarDays.push({ day: 0, isToday: false, checked: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      calendarDays.push({
        day: d,
        isToday: isCurrentMonth && d === today,
        checked: false
      });
    }

    this.setData({ calendarDays }, () => this.loadCheckinsForMonth());
  },

  // ===== 加载习惯列表 =====
  loadHabits() {
    const openid = wx.getStorageSync('openid');
    const db = wx.cloud.database();
    db.collection('habits').where({ openid }).orderBy('createdAt', 'asc').get()
      .then(res => {
        let habits = res.data || [];
        // 首次使用：自动创建默认习惯
        if (habits.length === 0) {
          return this.createDefaultHabits(openid);
        }
        return habits;
      })
      .then(habits => {
        if (!habits || habits.length === 0) return;
        this.setData({ habits }, () => {
          this.loadTodayStatus();
          this.loadCheckinsForMonth();
        });
      })
      .catch(err => {
        wx.hideLoading();
        console.error('[checkin] 加载习惯失败', err);
        // 首次使用且集合不存在时，尝试直接创建默认习惯（自动建集合）
        if (err.errCode === -1 || String(err.errMsg || '').indexOf('collection') !== -1 || String(err.errMsg || '').indexOf('exist') !== -1) {
          return this.createDefaultHabits(openid).then(habits => {
            if (habits && habits.length) {
              this.setData({ habits }, () => {
                this.loadTodayStatus();
                this.loadCheckinsForMonth();
              });
            }
          }).catch(e2 => console.error('[checkin] 自动创建默认习惯也失败', e2));
        }
      });
  },

  createDefaultHabits(openid) {
    const db = wx.cloud.database();
    const tasks = DEFAULT_HABITS.map(h =>
      db.collection('habits').add({
        data: {
          openid,
          name: h.name,
          icon: h.icon,
          color: h.color,
          createdAt: db.serverDate(),
          order: DEFAULT_HABITS.indexOf(h)
        }
      })
    );
    return Promise.all(tasks)
      .then(results => {
        return results.map((r, i) => ({
          _id: r._id,
          name: DEFAULT_HABITS[i].name,
          icon: DEFAULT_HABITS[i].icon,
          color: DEFAULT_HABITS[i].color,
          order: i
        }));
      });
  },

  // ===== 今日打卡状态 =====
  loadTodayStatus() {
    const openid = wx.getStorageSync('openid');
    const today = this.formatDate(new Date());
    const db = wx.cloud.database();

    db.collection('checkins')
      .where({ openid, date: today })
      .get()
      .then(res => {
        const checkedToday = {};
        (res.data || []).forEach(c => { checkedToday[c.habitId] = true; });
        this.setData({ checkedToday }, () => this.calcStreaks());
      })
      .catch(() => {});
  },

  // ===== 月度打卡日历标记 =====
  loadCheckinsForMonth() {
    const openid = wx.getStorageSync('openid');
    const { year, month, habits, calendarDays } = this.data;

    if (!habits.length) return;

    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 0, 23, 59, 59);

    const db = wx.cloud.database();
    db.collection('checkins')
      .where({
        openid,
        date: db.command.gte(this.formatDate(start)).and(db.command.lte(this.formatDate(end)))
      })
      .get()
      .then(res => {
        // 汇总每天是否有打卡记录
        const dayCheckedMap = {}; // { '2026-06-09': true }
        (res.data || []).forEach(c => { dayCheckedMap[c.date] = true; });

        const calDays = calendarDays.map(d => ({
          ...d,
          checked: d.day > 0 && !!dayCheckedMap[year + '-' + String(month + 1).padStart(2, '0') + '-' + String(d.day).padStart(2, '0')]
        }));

        this.setData({ calendarDays: calDays });
      })
      .catch(() => {});
  },

  // ===== 执行打卡 =====
  doCheckin(e) {
    const habitId = e.currentTarget.dataset.id;
    if (this.data.checkedToday[habitId]) return; // 已打卡

    const openid = wx.getStorageSync('openid');
    const today = this.formatDate(new Date());
    const db = wx.cloud.database();

    wx.showLoading({ title: '打卡中...' });
    db.collection('checkins').add({
      data: {
        openid,
        habitId,
        date: today,
        createdAt: db.serverDate()
      }
    })
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: '打卡成功！+1', icon: 'success' });

        // 更新本地状态
        const checkedToday = { ...this.data.checkedToday };
        checkedToday[habitId] = true;
        this.setData({ checkedToday }, () => {
          this.calcStreaks();
          this.loadCheckinsForMonth();
        });
      })
      .catch(err => {
        wx.hideLoading();
        console.error('[checkin] 打卡失败', err);
        wx.showToast({ title: '打卡失败', icon: 'none' });
      });
  },

  // ===== 取消打卡 =====
  undoCheckin(e) {
    const habitId = e.currentTarget.dataset.id;
    wx.showModal({
      title: '取消打卡',
      content: '确定要取消今天的打卡吗？',
      confirmColor: '#E74C3C',
      success: (res) => {
        if (res.confirm) {
          const openid = wx.getStorageSync('openid');
          const today = this.formatDate(new Date());
          const db = wx.cloud.database();
          db.collection('checkins')
            .where({ openid, habitId, date: today })
            .remove()
            .then(() => {
              const checkedToday = { ...this.data.checkedToday };
              delete checkedToday[habitId];
              this.setData({ checkedToday }, () => {
                this.calcStreaks();
                this.loadCheckinsForMonth();
              });
              wx.showToast({ title: '已取消', icon: 'none' });
            })
            .catch(() => {});
        }
      }
    });
  },

  // ===== 计算连续打卡天数 =====
  calcStreaks() {
    const { habits, checkedToday } = this.data;
    if (!habits.length) return;

    const openid = wx.getStorageSync('openid');
    const db = wx.cloud.database();
    const streaks = {};

    const calcOne = (habitId) => {
      // 先看今天是否已打
      return db.collection('checkins')
        .where({ openid, habitId })
        .count()
        .then(countRes => countRes.total);
    };

    Promise.all(habits.map(h => calcOne(h._id)))
      .then(counts => {
        habits.forEach((h, i) => {
          streaks[h._id] = counts[i];
        });
        this.setData({ streaks });
      })
      .catch(() => {});
  },

  // ===== 添加习惯弹窗 =====
  showAddHabit() {
    this.setData({ showAddPopup: true, newName: '' });
  },

  hideAddPopup() {
    this.setData({ showAddPopup: false });
  },

  onNameInput(e) {
    this.setData({ newName: e.detail.value });
  },

  pickIcon(e) {
    this.setData({ newIcon: e.currentTarget.dataset.icon });
  },

  pickColor(e) {
    this.setData({ newColor: e.currentTarget.dataset.color });
  },

  saveNewHabit() {
    const { newName, newIcon, newColor } = this.data;
    const name = newName.trim();
    if (!name) {
      wx.showToast({ title: '请输入习惯名称', icon: 'none' });
      return;
    }
    if (name.length > 10) {
      wx.showToast({ title: '名称不超过10字', icon: 'none' });
      return;
    }

    const openid = wx.getStorageSync('openid');
    const db = wx.cloud.database();
    wx.showLoading({ title: '添加中...' });
    db.collection('habits').add({
      data: {
        openid,
        name,
        icon: newIcon,
        color: newColor,
        order: this.data.habits.length,
        createdAt: db.serverDate()
      }
    })
      .then(() => {
        wx.hideLoading();
        this.setData({ showAddPopup: false });
        wx.showToast({ title: '已添加', icon: 'success' });
        this.loadHabits();
      })
      .catch(err => {
        wx.hideLoading();
        console.error('[checkin] 添加失败', err);
        const msg = err.errMsg || '';
        if (msg.indexOf('collection') !== -1 || msg.indexOf('exist') !== -1 || msg.indexOf('Permission') !== -1) {
          wx.showToast({ title: '请在云控制台创建 habits 集合', icon: 'none', duration: 3000 });
        } else {
          wx.showToast({ title: '添加失败: ' + (err.errCode || '网络错误'), icon: 'none' });
        }
      });
  },

  // ===== 删除习惯 =====
  deleteHabit(e) {
    const id = e.currentTarget.dataset.id;
    const habit = this.data.habits.find(h => h._id === id);
    if (!habit) return;

    wx.showModal({
      title: '删除习惯',
      content: `确定删除「${habit.name}」？打卡记录也会清除`,
      confirmColor: '#E74C3C',
      success: (res) => {
        if (res.confirm) {
          const db = wx.cloud.database();
          // 删除习惯 + 关联打卡记录
          Promise.all([
            db.collection('habits').doc(id).remove(),
            db.collection('checkins').where({ habitId: id }).remove()
          ]).then(() => {
            wx.showToast({ title: '已删除', icon: 'success' });
            this.loadHabits();
          }).catch(() => {
            wx.showToast({ title: '删除失败', icon: 'none' });
          });
        }
      }
    });
  },

  // ===== 个性化设置 =====
  loadCustomize() {
    const customBg = wx.getStorageSync('checkin_bg') || '#f5f6fa';
    const customText = wx.getStorageSync('checkin_text') || '';
    const customBgIndex = wx.getStorageSync('checkin_bg_index');
    const bgIndex = customBgIndex !== '' && customBgIndex !== undefined ? customBgIndex : -1;
    const pos = loadCustomizePos();
    this.setData({
      customBg, customText, customBgIndex: bgIndex,
      customizeX: pos.x, customizeY: pos.y
    });
  },

  onCustomizeMove(e) {
    this.setData({ customizeX: e.detail.x, customizeY: e.detail.y });
    saveCustomizePos(e.detail.x, e.detail.y);
  },

  showCustomize() {
    this.setData({ showCustomizePopup: true });
  },

  hideCustomize() {
    this.setData({ showCustomizePopup: false });
  },

  pickBackground(e) {
    const { index, bg } = e.currentTarget.dataset;
    this.setData({ customBg: bg, customBgIndex: Number(index) });
  },

  onCustomTextInput(e) {
    this.setData({ customText: e.detail.value });
  },

  saveCustomize() {
    const { customBg, customBgIndex, customText } = this.data;
    wx.setStorageSync('checkin_bg', customBg);
    wx.setStorageSync('checkin_bg_index', customBgIndex);
    wx.setStorageSync('checkin_text', customText);
    this.setData({ showCustomizePopup: false });
    wx.showToast({ title: '已保存', icon: 'success' });
  },

  resetCustomize() {
    wx.removeStorageSync('checkin_bg');
    wx.removeStorageSync('checkin_bg_index');
    wx.removeStorageSync('checkin_text');
    this.setData({
      customBg: '#f5f6fa',
      customBgIndex: -1,
      customText: '',
      showCustomizePopup: false
    });
    wx.showToast({ title: '已恢复默认', icon: 'none' });
  },

  // ===== 工具函数 =====
  formatDate(d) {
    return dateUtil.dateKey(d);
  },

  goLogin() {
    wx.switchTab({ url: '/pages/mine/mine' });
  },

  onPullDownRefresh() {
    this.onShow();
    wx.stopPullDownRefresh();
  }
});
