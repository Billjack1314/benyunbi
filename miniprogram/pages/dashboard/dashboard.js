// 首页仪表盘
const app = getApp();
const dateUtil = require('../../utils/dateUtil');

Page({
  data: {
    isLogin: false,
    theme: 'light',
    // 今日待办
    todayTodos: [],
    todayDoneCount: 0,
    todayTotalCount: 0,
    // 最近笔记
    recentNotes: [],
    // 置顶内容
    pinnedNotes: [],
    pinnedTodos: [],
    // 统计数据
    totalNotes: 0,
    totalTodos: 0,
    activeTodos: 0,
    // 天气/日期
    dateStr: '',
    weekdayStr: '',
    greeting: '',
    // 图表数据
    chartData: [],
    chartMaxVal: 0
  },

  onLoad() {
    const openid = wx.getStorageSync('openid');
    this.setData({
      isLogin: !!openid,
      theme: app.globalData.theme || 'light'
    });
    this.updateDateTime();
    if (openid) {
      this.loadDashboard();
      this.loadChartData();
    }
  },

  onShow() {
    const theme = app.globalData.theme || 'light';
    this.setData({ theme });
    if (wx.getStorageSync('openid')) {
      this.loadDashboard();
      this.loadChartData();
    }
  },

  updateDateTime() {
    const now = new Date();
    const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const weekday = weekdays[now.getDay()];
    const hour = now.getHours();
    
    let greeting = '早上好';
    if (hour >= 12 && hour < 18) greeting = '下午好';
    else if (hour >= 18) greeting = '晚上好';

    this.setData({
      dateStr: `${month}月${day}日`,
      weekdayStr: `星期${weekday}`,
      greeting: greeting
    });
  },

  loadDashboard() {
    const db = wx.cloud.database();
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart.getTime() + 24 * 3600 * 1000);

    // 今日待办
    db.collection('todos')
      .where({
        deadline: db.command.gte(todayStart).and(db.command.lt(todayEnd))
      })
      .orderBy('createdAt', 'desc')
      .get()
      .then(res => {
        const todayTodos = res.data.map(item => ({
          ...item,
          priority: item.priority || 'medium',
          deadlineText: item.deadline ? this.formatDeadline(new Date(item.deadline)) : '',
          isOverdue: !item.completed && new Date(item.deadline) < now
        }));
        const todayDoneCount = todayTodos.filter(t => t.completed).length;
        this.setData({
          todayTodos,
          todayDoneCount,
          todayTotalCount: todayTodos.length
        });
      })
      .catch(err => console.error('加载今日待办失败', err));

    // 最近笔记（前5篇）
    db.collection('notes')
      .orderBy('createdAt', 'desc')
      .limit(5)
      .get()
      .then(res => {
        const recentNotes = res.data.map(item => ({
          ...item,
          preview: (item.content || '').slice(0, 60),
          createdAtText: this.formatDate(item.createdAt)
        }));
        this.setData({ recentNotes });
      })
      .catch(err => console.error('加载最近笔记失败', err));

    // 置顶笔记
    db.collection('notes')
      .where({ isPinned: true })
      .orderBy('createdAt', 'desc')
      .limit(3)
      .get()
      .then(res => {
        const pinnedNotes = res.data.map(item => ({
          ...item,
          preview: (item.content || '').slice(0, 50),
          createdAtText: this.formatDate(item.createdAt)
        }));
        this.setData({ pinnedNotes });
      })
      .catch(err => console.error('加载置顶笔记失败', err));

    // 置顶待办
    db.collection('todos')
      .where({ isPinned: true, completed: false })
      .orderBy('createdAt', 'desc')
      .limit(3)
      .get()
      .then(res => {
        const pinnedTodos = res.data.map(item => ({
          ...item,
          category: item.category || 'other',
          deadlineText: item.deadline ? this.formatDate(item.deadline) : '',
          isOverdue: item.deadline && new Date(item.deadline) < new Date()
        }));
        this.setData({ pinnedTodos });
      })
      .catch(err => console.error('加载置顶待办失败', err));

    // 统计数据（通过云函数精确计算，排除回收站记录）
    wx.cloud.callFunction({ name: 'getStats' })
      .then(res => {
        if (res.result && res.result.success) {
          this.setData({
            totalNotes: res.result.noteCount,
            totalTodos: res.result.todoCount,
            activeTodos: res.result.activeTodoCount
          });
        }
      })
      .catch(err => console.error('加载统计失败', err));
  },

  formatDeadline(date) {
    return dateUtil.timeStr(date);
  },

  formatDate(date) {
    return dateUtil.dateShort(date);
  },

  padZero(num) { return dateUtil.pad(num); },

  // 加载图表数据（近7天趋势）
  loadChartData() {
    const db = wx.cloud.database();
    const _ = db.command;
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const dayEnd = new Date(dayStart.getTime() + 24 * 3600 * 1000);
      days.push({
        label: (d.getMonth() + 1) + '/' + d.getDate(),
        start: dayStart,
        end: dayEnd
      });
    }

    const notePromises = days.map(day =>
      db.collection('notes').where({
        createdAt: _.gte(day.start).and(_.lt(day.end))
      }).count()
    );

    const todoPromises = days.map(day =>
      db.collection('todos').where({
        createdAt: _.gte(day.start).and(_.lt(day.end))
      }).count()
    );

    const donePromises = days.map(day =>
      db.collection('todos').where({
        completed: true,
        updatedAt: _.gte(day.start).and(_.lt(day.end))
      }).count()
    );

    Promise.all([
      Promise.all(notePromises),
      Promise.all(todoPromises),
      Promise.all(donePromises)
    ]).then(([noteCounts, todoCounts, doneCounts]) => {
      const chartData = days.map((day, i) => ({
        label: day.label,
        notes: noteCounts[i].total,
        todos: todoCounts[i].total,
        done: doneCounts[i].total
      }));
      const maxVal = Math.max(
        ...chartData.map(d => Math.max(d.notes, d.todos, d.done)),
        1
      );
      this.setData({ chartData, chartMaxVal: maxVal }, () => {
        this.drawChart();
      });
    }).catch(err => {
      console.error('加载图表数据失败', err);
    });
  },

  // 绘制 Canvas 图表
  drawChart() {
    const { chartData, chartMaxVal, theme } = this.data;
    if (chartData.length === 0) return;

    const query = wx.createSelectorQuery();
    query.select('#statsCanvas').fields({ node: true, size: true }).exec((res) => {
      if (!res[0] || !res[0].node) return;
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getWindowInfo().pixelRatio;
      const width = res[0].width;
      const height = res[0].height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);

      const isDark = theme === 'dark';
      ctx.clearRect(0, 0, width, height);

      const padding = { top: 10, right: 10, bottom: 30, left: 30 };
      const chartW = width - padding.left - padding.right;
      const chartH = height - padding.top - padding.bottom;
      const barGap = 4;
      const barCount = chartData.length;
      const groupW = chartW / barCount;
      const barW = (groupW - barGap * 4) / 3;

      // Y轴刻度
      ctx.fillStyle = isDark ? '#666' : '#bbb';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'right';
      const ySteps = 4;
      for (let i = 0; i <= ySteps; i++) {
        const y = padding.top + chartH - (chartH / ySteps) * i;
        const val = Math.round((chartMaxVal / ySteps) * i);
        ctx.fillText(val, padding.left - 4, y + 3);
        ctx.strokeStyle = isDark ? '#333' : '#eee';
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();
      }

      // 绘制柱状图
      const colors = ['#2D8B7A', '#F39C12', '#27AE60'];
      chartData.forEach((d, i) => {
        const values = [d.notes, d.todos, d.done];
        values.forEach((val, j) => {
          const barH = chartMaxVal > 0 ? (val / chartMaxVal) * chartH : 0;
          const x = padding.left + i * groupW + j * (barW + barGap) + barGap;
          const y = padding.top + chartH - barH;

          ctx.fillStyle = colors[j];
          ctx.fillRect(x, y, barW, Math.max(barH, 1));

          // 数值标签
          if (val > 0) {
            ctx.fillStyle = isDark ? '#aaa' : '#666';
            ctx.font = '8px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(val, x + barW / 2, y - 2);
          }
        });

        // X轴标签
        ctx.fillStyle = isDark ? '#999' : '#888';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.label, padding.left + i * groupW + groupW / 2, height - 4);
      });

      // 图例
      const legends = [
        { label: '笔记', color: '#2D8B7A' },
        { label: '待办', color: '#F39C12' },
        { label: '完成', color: '#27AE60' }
      ];
      let legendX = padding.left;
      legends.forEach(l => {
        ctx.fillStyle = l.color;
        ctx.fillRect(legendX, 2, 10, 10);
        ctx.fillStyle = isDark ? '#aaa' : '#666';
        ctx.font = '9px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(l.label, legendX + 12, 11);
        legendX += 50;
      });
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.updateDateTime();
    this.loadDashboard();
    this.loadChartData();
    wx.stopPullDownRefresh();
  },

  // 跳转
  goToTodos() { wx.switchTab({ url: '/pages/todo/list' }); },
  goToNotes() { wx.switchTab({ url: '/pages/note/list' }); },
  goToMine() { wx.switchTab({ url: '/pages/mine/mine' }); },
  goToPomodoro() { wx.navigateTo({ url: '/pages/pomodoro/pomodoro' }); },
  goToEncrypt() { wx.navigateTo({ url: '/pages/encrypt/encrypt' }); },
  goToTemplates() { wx.navigateTo({ url: '/pages/templates/templates' }); },
  
  goToTodoEdit() {
    wx.navigateTo({ url: '/pages/todo/edit' });
  },
  
  goToNoteEdit() {
    wx.navigateTo({ url: '/pages/note/edit' });
  },
  
  goToNoteDetail(e) {
    const { id, title, content } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/note/edit?id=${id}&title=${encodeURIComponent(title || '')}&content=${encodeURIComponent(content || '')}`
    });
  },

  // 勾选待办
  toggleTodo(e) {
    const { id, completed } = e.currentTarget.dataset;
    const db = wx.cloud.database();
    db.collection('todos').doc(id).update({
      data: { completed: !completed, updatedAt: db.serverDate() }
    }).then(() => {
      this.loadDashboard();
    }).catch(err => {
      console.error('操作失败', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
    });
  }
});
