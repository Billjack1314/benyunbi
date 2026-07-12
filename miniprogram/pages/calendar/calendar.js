// 日历视图页
const app = getApp();
const { solarToLunar, getDateInfo } = require('../../utils/lunar');

Page({
  data: {
    currentYear: 0,
    currentMonth: 0,
    today: 0,
    weekdays: ['日', '一', '二', '三', '四', '五', '六'],
    calendarDays: [],
    todos: [],
    selectedDate: '',
    selectedDateTodos: [],
    selectedDateInfo: null, // 选中日期的农历节日信息
    isLogin: false,
    theme: 'light'
  },

  onLoad() {
    const openid = wx.getStorageSync('openid');
    this.setData({ 
      isLogin: !!openid,
      theme: app.globalData.theme || 'light'
    });

    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      setTimeout(() => wx.switchTab({ url: '/pages/mine/mine' }), 1500);
      return;
    }

    const now = new Date();
    this.setData({
      currentYear: now.getFullYear(),
      currentMonth: now.getMonth(),
      today: now.getDate()
    });

    this.generateCalendar();
    this.loadTodos();
  },

  // 加载当月待办
  loadTodos() {
    const db = wx.cloud.database();
    const _ = db.command;
    const { currentYear, currentMonth } = this.data;
    
    // 当月第一天和最后一天
    const firstDay = new Date(currentYear, currentMonth, 1);
    const lastDay = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);

    db.collection('todos')
      .where({
        deadline: _.gte(firstDay).and(_.lte(lastDay))
      })
      .orderBy('deadline', 'asc')
      .get()
      .then(res => {
        this.setData({ todos: res.data }, () => {
          this.markDates();
          // 默认选中今天
          const todayStr = `${currentYear}-${this.pad(currentMonth + 1)}-${this.pad(this.data.today)}`;
          this.selectDate({ currentTarget: { dataset: { date: todayStr } } });
        });
      })
      .catch(err => console.error('加载待办失败', err));
  },

  // 生成日历
  generateCalendar() {
    const { currentYear, currentMonth, today } = this.data;
    const now = new Date();
    const firstDay = new Date(currentYear, currentMonth, 1);
    const lastDay = new Date(currentYear, currentMonth + 1, 0);
    const startWeekDay = firstDay.getDay();
    const daysInMonth = lastDay.getDate();

    const days = [];

    // 上月填充
    const prevMonthLastDay = new Date(currentYear, currentMonth, 0).getDate();
    const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    for (let i = startWeekDay - 1; i >= 0; i--) {
      const d = prevMonthLastDay - i;
      const date = new Date(prevYear, prevMonth, d);
      const info = getDateInfo(date);
      days.push({
        day: d,
        month: 'prev',
        dateStr: '',
        hasTodo: false,
        overdue: false,
        lunarDay: info.lunar.fullName,
        lunarFestival: info.lunarFestival,
        solarFestival: info.solarFestival,
        statutory: info.statutory
      });
    }

    // 当月日期
    for (let i = 1; i <= daysInMonth; i++) {
      const dateStr = `${currentYear}-${this.pad(currentMonth + 1)}-${this.pad(i)}`;
      const date = new Date(currentYear, currentMonth, i);
      const info = getDateInfo(date);
      days.push({
        day: i,
        month: 'current',
        dateStr: dateStr,
        hasTodo: false,
        overdue: false,
        isToday: i === today && 
          currentYear === now.getFullYear() && 
          currentMonth === now.getMonth(),
        lunarDay: info.lunar.fullName,
        lunarFestival: info.lunarFestival,
        solarFestival: info.solarFestival,
        statutory: info.statutory
      });
    }

    // 下月填充
    const remaining = 42 - days.length;
    const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
    const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear;
    for (let i = 1; i <= remaining; i++) {
      const date = new Date(nextYear, nextMonth, i);
      const info = getDateInfo(date);
      days.push({
        day: i,
        month: 'next',
        dateStr: '',
        hasTodo: false,
        overdue: false,
        lunarDay: info.lunar.fullName,
        lunarFestival: info.lunarFestival,
        solarFestival: info.solarFestival,
        statutory: info.statutory
      });
    }

    this.setData({ calendarDays: days });
  },

  // 标记有待办的日期
  markDates() {
    const { todos, calendarDays } = this.data;
    const now = new Date();
    
    const updatedDays = calendarDays.map(day => {
      if (day.month !== 'current') return day;
      const hasTodo = todos.some(t => {
        if (!t.deadline) return false;
        const d = new Date(t.deadline);
        return d.getDate() === day.day && 
          d.getMonth() === this.data.currentMonth && 
          d.getFullYear() === this.data.currentYear;
      });
      const overdue = hasTodo && todos.some(t => {
        if (!t.deadline || t.completed) return false;
        const d = new Date(t.deadline);
        return d.getDate() === day.day && 
          d.getMonth() === this.data.currentMonth && 
          d.getFullYear() === this.data.currentYear &&
          d < now;
      });
      return { ...day, hasTodo, overdue };
    });

    this.setData({ calendarDays: updatedDays });
  },

  // 选择日期
  selectDate(e) {
    const dateStr = e.currentTarget.dataset.date;
    if (!dateStr) return;

    // 获取该日期的农历和节日信息
    const parts = dateStr.split('-');
    const selectedDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    const info = getDateInfo(selectedDate);

    // 构建节日显示文本
    let festivalText = '';
    if (info.statutory) {
      festivalText = info.statutory.name;
    } else if (info.lunarFestival) {
      festivalText = info.lunarFestival.emoji + ' ' + info.lunarFestival.name;
    } else if (info.solarFestival) {
      festivalText = info.solarFestival.emoji + ' ' + info.solarFestival.name;
    }

    this.setData({ 
      selectedDate: dateStr,
      selectedDateInfo: {
        lunar: info.lunar.fullName,
        festival: festivalText
      }
    });

    // 筛选该日期的待办
    const selectedDateTodos = this.data.todos.filter(t => {
      if (!t.deadline) return false;
      const d = new Date(t.deadline);
      const dStr = `${d.getFullYear()}-${this.pad(d.getMonth() + 1)}-${this.pad(d.getDate())}`;
      return dStr === dateStr;
    }).map(t => ({
      ...t,
      timeText: t.deadline ? this.formatTime(new Date(t.deadline)) : '',
      isOverdue: !t.completed && new Date(t.deadline) < new Date()
    }));

    this.setData({ selectedDateTodos });
  },

  // 上一月
  prevMonth() {
    let { currentYear, currentMonth } = this.data;
    if (currentMonth === 0) {
      currentYear--;
      currentMonth = 11;
    } else {
      currentMonth--;
    }
    this.setData({ currentYear, currentMonth }, () => {
      this.generateCalendar();
      this.loadTodos();
    });
  },

  // 下一月
  nextMonth() {
    let { currentYear, currentMonth } = this.data;
    if (currentMonth === 11) {
      currentYear++;
      currentMonth = 0;
    } else {
      currentMonth++;
    }
    this.setData({ currentYear, currentMonth }, () => {
      this.generateCalendar();
      this.loadTodos();
    });
  },

  // 回到今天
  goToday() {
    const now = new Date();
    this.setData({
      currentYear: now.getFullYear(),
      currentMonth: now.getMonth(),
      today: now.getDate()
    }, () => {
      this.generateCalendar();
      this.loadTodos();
    });
  },

  // 格式化时间
  formatTime(date) {
    const d = new Date(date);
    return this.pad(d.getHours()) + ':' + this.pad(d.getMinutes());
  },

  pad(num) {
    return String(num).padStart(2, '0');
  },

  // 返回
  goBack() {
    wx.navigateBack();
  }
});
