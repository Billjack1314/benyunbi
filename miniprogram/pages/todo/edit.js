// 待办编辑页
const app = getApp();
const { generateShareCard, saveToAlbum } = require('../../utils/shareCard');

// 分类列表
const CATEGORIES = [
  { key: 'work', label: '💼 工作', color: '#4A90D9' },
  { key: 'life', label: '🏠 生活', color: '#27AE60' },
  { key: 'study', label: '📚 学习', color: '#F39C12' },
  { key: 'health', label: '🏃 健康', color: '#E74C3C' },
  { key: 'other', label: '📌 其他', color: '#95A5A6' }
];

// 优先级列表
const PRIORITIES = [
  { key: 'high', label: '🔴 高', color: '#E74C3C' },
  { key: 'medium', label: '🟡 中', color: '#F39C12' },
  { key: 'low', label: '🟢 低', color: '#27AE60' }
];

// 四象限配置
const QUADRANTS = [
  { key: 'q1', label: '重要且紧急', tag: '马上做', color: '#E74C3C', bg: '#FDE8E8' },
  { key: 'q2', label: '重要不紧急', tag: '计划做', color: '#4A90D9', bg: '#E8F0FD' },
  { key: 'q3', label: '不重要紧急', tag: '授权做', color: '#F39C12', bg: '#FEF3E0' },
  { key: 'q4', label: '不重要不紧急', tag: '减少做', color: '#95A5A6', bg: '#F0F2F5' }
];

// ★ 订阅消息模板 ID（需在微信公众平台 → 订阅消息 中申请「待办提醒」类模板后替换）
const TODO_TPL_ID = '7Ik-5vvZXEkoI0qLF1ngXdm84s_CXpOEnkAzCj00F4U';

Page({
  data: {
    todoId: '',
    title: '',
    deadline: null,
    deadlineText: '',
    isEdit: false,
    createdAtText: '',
    category: 'other',
    categories: CATEGORIES,
    priority: 'medium',
    priorities: PRIORITIES,
    remark: '',
    isPinned: false,
    notify: true,  // 消息提醒（默认开启）
    notifyAdvance: 0,  // 提前提醒时间（分钟），0=准时
    notifyAdvanceOptions: [
      { label: '准时', value: 0 },
      { label: '5分钟', value: 5 },
      { label: '10分钟', value: 10 },
      { label: '15分钟', value: 15 },
      { label: '30分钟', value: 30 },
      { label: '1小时', value: 60 }
    ],
    // 语音备注
    voiceFileID: '',
    quadrant: '',
    quadrants: QUADRANTS,
    theme: 'light',
    // 多列选择器数据
    dateValue: [0, 0, 0, 0, 0],
    dateRange: [
      [], // 年
      [], // 月
      [], // 日
      [], // 时
      []  // 分
    ]
  },

  onLoad(options) {
    if (!wx.getStorageSync('openid')) {
      wx.showToast({ title: '请先在「我的」页面登录', icon: 'none' });
      setTimeout(() => wx.switchTab({ url: '/pages/mine/mine' }), 1500);
      return;
    }
    this.setData({ theme: app.globalData.theme || 'light' });
    this.initPage(options);
  },

  initPage(options) {
    // 初始化日期选择器范围
    this.initDateRange();

    if (options.id) {
      // 编辑模式
      this.setData({
        todoId: options.id,
        isEdit: true
      });
      this.loadTodoDetail(options.id);
    }
  },

  // 初始化日期选择器数据
  initDateRange() {
    const now = new Date();
    const currentYear = now.getFullYear();

    const years = [];
    for (let i = currentYear; i <= currentYear + 2; i++) {
      years.push(i + '年');
    }

    const months = [];
    for (let i = 1; i <= 12; i++) {
      months.push(i + '月');
    }

    const days = [];
    for (let i = 1; i <= 31; i++) {
      days.push(i + '日');
    }

    const hours = [];
    for (let i = 0; i < 24; i++) {
      hours.push(String(i).padStart(2, '0') + '时');
    }

    const minutes = [];
    for (let i = 0; i < 60; i++) {
      minutes.push(String(i).padStart(2, '0') + '分');
    }

    const month = now.getMonth();
    const day = now.getDate() - 1;
    const hour = Math.floor(now.getHours() + 1);
    const minute = 0;

    this.setData({
      dateRange: [years, months, days, hours, minutes],
      dateValue: [0, month, day, hour >= 24 ? 0 : hour, minute]
    });
  },

  // 加载待办详情
  loadTodoDetail(id) {
    const db = wx.cloud.database();
    db.collection('todos').doc(id).get()
      .then(res => {
        const todo = res.data;
        const deadline = todo.deadline;
        let deadlineText = '';
        let dateValue = this.data.dateValue;

        if (deadline) {
          const d = new Date(deadline);
          deadlineText = this.formatFullTime(d);
          dateValue = [
            0,
            d.getMonth(),
            d.getDate() - 1,
            Math.floor(d.getHours()),
            d.getMinutes()
          ];
        }

        this.setData({
          title: todo.title,
          deadline: deadline,
          deadlineText: deadlineText,
          category: todo.category || 'other',
          priority: todo.priority || 'medium',
          remark: todo.remark || '',
          voiceFileID: todo.voiceFileID || '',
          isPinned: todo.isPinned || false,
          notify: todo.notify !== false,  // 默认开启
          notifyAdvance: todo.notifyAdvance || 0,  // 提前提醒分钟数
          quadrant: todo.quadrant || '',
          createdAtText: this.formatFullTime(new Date(todo.createdAt)),
          dateValue: dateValue
        });
      })
      .catch(err => {
        console.error('加载详情失败', err);
      });
  },

  // 标题输入
  onTitleInput(e) {
    this.setData({ title: e.detail.value });
  },

  // 备注输入
  onRemarkInput(e) {
    this.setData({ remark: e.detail.value });
  },

  // 选择分类
  selectCategory(e) {
    const category = e.currentTarget.dataset.category;
    this.setData({ category });
  },

  // 选择优先级
  selectPriority(e) {
    const priority = e.currentTarget.dataset.priority;
    this.setData({ priority });
  },

  // 切换置顶
  togglePinned() {
    this.setData({ isPinned: !this.data.isPinned });
  },

  // 切换消息提醒
  toggleNotify() {
    this.setData({ notify: !this.data.notify });
  },

  // 选择提前提醒时间
  selectNotifyAdvance(e) {
    const value = e.currentTarget.dataset.value;
    this.setData({ notifyAdvance: value });
  },

  // 选择象限
  selectQuadrant(e) {
    const quadrant = e.currentTarget.dataset.quadrant;
    this.setData({ quadrant: this.data.quadrant === quadrant ? '' : quadrant });
  },

  // 多列选择器列变化
  onColumnChange(e) {
    const { column, value } = e.detail;
    const dateValue = this.data.dateValue;
    dateValue[column] = value;

    // 当年份或月份变化时，更新日期的最大天数
    if (column === 0 || column === 1) {
      const year = new Date().getFullYear() + dateValue[0];
      const month = dateValue[1] + 1;
      const daysInMonth = new Date(year, month, 0).getDate();

      const days = [];
      for (let i = 1; i <= daysInMonth; i++) {
        days.push(i + '日');
      }

      const dateRange = this.data.dateRange;
      dateRange[2] = days;

      // 如果当前日超过最大日，调整
      if (dateValue[2] >= daysInMonth) {
        dateValue[2] = daysInMonth - 1;
      }

      this.setData({ dateRange, dateValue });
    } else {
      this.setData({ dateValue });
    }
  },

  // 日期选择变化
  onDateChange(e) {
    const dateValue = e.detail.value;
    const now = new Date();
    const year = now.getFullYear() + dateValue[0];
    const month = dateValue[1];
    const day = dateValue[2];
    const hour = dateValue[3];
    const minute = dateValue[4];

    const deadline = new Date(year, month, day + 1, hour, minute);
    this.setData({
      dateValue: dateValue,
      deadline: deadline.getTime(),
      deadlineText: this.formatFullTime(deadline)
    });
  },

  // 快速设置时间
  setQuickTime(e) {
    const type = e.currentTarget.dataset.type;
    const now = new Date();
    let deadline = null;
    let deadlineText = '';
    let dateValue = this.data.dateValue;

    switch (type) {
      case 'today':
        deadline = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59);
        break;
      case 'tomorrow':
        deadline = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 23, 59);
        break;
      case 'week':
        const daysUntilSunday = 7 - now.getDay();
        deadline = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilSunday, 23, 59);
        break;
      case 'none':
        this.setData({ deadline: null, deadlineText: '' });
        return;
    }

    if (deadline) {
      deadlineText = this.formatFullTime(deadline);
      dateValue = [
        deadline.getFullYear() - now.getFullYear(),
        deadline.getMonth(),
        deadline.getDate() - 1,
        deadline.getHours(),
        Math.floor(deadline.getMinutes() / 5)
      ];
    }

    this.setData({
      deadline: deadline ? deadline.getTime() : null,
      deadlineText: deadlineText,
      dateValue: dateValue
    });
  },

  // 保存待办
  saveTodo() {
    const { title, notify } = this.data;

    if (!title.trim()) {
      wx.showToast({ title: '请输入待办内容', icon: 'none' });
      return;
    }

    // ★ 必须在用户手势上下文中同步调用，不能放在 async 函数里
    if (notify) {
      console.log('[todo] 准备弹出订阅弹窗, tmplIds:', [TODO_TPL_ID]);
      wx.requestSubscribeMessage({
        tmplIds: [TODO_TPL_ID],
        success: (res) => {
          console.log('[todo] 订阅弹窗返回:', JSON.stringify(res));
          this._notifySubscribed = (res[TODO_TPL_ID] === 'accept');
          console.log('[todo] 用户是否同意:', this._notifySubscribed);
          this.doSave();
        },
        fail: (err) => {
          console.error('[todo] 订阅弹窗失败:', JSON.stringify(err));
          this._notifySubscribed = false;
          this.doSave();
        }
      });
    } else {
      this._notifySubscribed = undefined;
      this.doSave();
    }
  },

  // 执行实际保存逻辑
  async doSave() {
    const { title, deadline, category, priority, remark, isPinned, quadrant, isEdit, todoId, voiceFileID, notify, notifyAdvance } = this.data;
    const notifySubscribed = this._notifySubscribed || false;
    this._notifySubscribed = undefined;

    wx.showLoading({ title: '保存中...' });
    const db = wx.cloud.database();

    const todoData = {
      title: title.trim(),
      category: category,
      priority: priority,
      remark: remark.trim(),
      isPinned: isPinned,
      quadrant: quadrant,
      deadline: deadline ? new Date(deadline) : null,
      voiceFileID,
      notify: notify && notifySubscribed,  // 用户开启且授权成功
      notifyAdvance: notifyAdvance,  // 提前提醒分钟数
      updatedAt: db.serverDate()
    };

    if (isEdit) {
      db.collection('todos').doc(todoId).update({
        data: todoData
      }).then(() => {
        wx.hideLoading();
        if (notify && !notifySubscribed) {
          wx.showToast({ title: '已保存（未开启提醒）', icon: 'none' });
        } else {
          wx.showToast({ title: notify ? '已保存 ✓ 已开启提醒' : '已保存', icon: 'success' });
        }
        setTimeout(() => wx.navigateBack(), 1000);
      }).catch(err => {
        wx.hideLoading();
        console.error('保存失败', err);
        wx.showToast({ title: '保存失败', icon: 'none' });
      });
    } else {
      todoData.completed = false;
      todoData.createdAt = db.serverDate();

      db.collection('todos').add({
        data: todoData
      }).then(() => {
        wx.hideLoading();
        if (notify && !notifySubscribed) {
          wx.showToast({ title: '已创建（未开启提醒）', icon: 'none' });
        } else {
          wx.showToast({ title: notify ? '已创建 ✓ 已开启提醒' : '已创建', icon: 'success' });
        }
        setTimeout(() => wx.navigateBack(), 1000);
      }).catch(err => {
        wx.hideLoading();
        console.error('创建失败', err);
        wx.showToast({ title: '创建失败', icon: 'none' });
      });
    }
  },

  // 删除待办（回收站不存在时降级为直接删除）
  deleteTodo() {
    const { todoId, title } = this.data;
    wx.showModal({
      title: '删除待办',
      content: `确定要删除「${title}」吗？`,
      confirmColor: '#E74C3C',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });
          const db = wx.cloud.database();
          db.collection('todos').doc(todoId).get()
            .then(res => {
              return db.collection('trash').add({
                data: {
                  originalId: todoId,
                  originalCollection: 'todos',
                  data: res.data,
                  deletedAt: db.serverDate(),
                  expireAt: new Date(Date.now() + 30 * 24 * 3600 * 1000)
                }
              });
            })
            .then(() => {
              return db.collection('todos').doc(todoId).remove();
            })
            .then(() => {
              wx.hideLoading();
              wx.showToast({ title: '已移入回收站', icon: 'success' });
              setTimeout(() => wx.navigateBack(), 1000);
            })
            .catch(err => {
              if (err && err.errCode === -502005) {
                db.collection('todos').doc(todoId).remove()
                  .then(() => {
                    wx.hideLoading();
                    wx.showToast({ title: '已删除', icon: 'success' });
                    setTimeout(() => wx.navigateBack(), 1000);
                  })
                  .catch(err2 => {
                    wx.hideLoading();
                    console.error('删除失败', err2);
                    wx.showToast({ title: '删除失败', icon: 'none' });
                  });
                return;
              }
              wx.hideLoading();
              console.error('删除失败', err);
              wx.showToast({ title: '删除失败', icon: 'none' });
            });
        }
      }
    });
  },

  // 返回
  goBack() {
    wx.navigateBack();
  },

  // 格式化完整时间
  formatFullTime(date) {
    const d = new Date(date);
    return d.getFullYear() + '年' +
      (d.getMonth() + 1) + '月' +
      d.getDate() + '日 ' +
      String(d.getHours()).padStart(2, '0') + ':' +
      String(d.getMinutes()).padStart(2, '0');
  },

  // ===== 📤 分享 & 保存为图片 =====
  async shareTodoCard() {
    wx.showLoading({ title: '生成分享卡片...' });
    try {
      const { title, remark, category, priority, deadlineText, createdAtText } = this.data;
      const todo = {
        title,
        content: remark || '',
        category,
        priority: {'high': 2, 'medium': 1, 'low': 0}[priority] || 0,
        createdAt: createdAtText,
        tags: [deadlineText].filter(Boolean)
      };
      this.data._shareTempPath = await generateShareCard(todo, 'todo');
      wx.hideLoading();
      wx.showToast({ title: '✓ 点击右上角 ... 分享', icon: 'none', duration: 2500 });
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: '生成卡片失败', icon: 'none' });
    }
  },

  async saveTodoCard() {
    if (this.data._shareTempPath) {
      saveToAlbum(this.data._shareTempPath).catch(() => {});
      this.data._shareTempPath = null;
    } else {
      wx.showLoading({ title: '生成图片中...' });
      try {
        const { title, remark, category, priority, deadlineText, createdAtText } = this.data;
        const todo = {
          title,
          content: remark || '',
          category,
          priority: {'high': 2, 'medium': 1, 'low': 0}[priority] || 0,
          createdAt: createdAtText,
          tags: [deadlineText].filter(Boolean)
        };
        const tempPath = await generateShareCard(todo, 'todo');
        wx.hideLoading();
        if (tempPath) saveToAlbum(tempPath).catch(() => {});
      } catch (e) {
        wx.hideLoading();
        wx.showToast({ title: '生成图片失败', icon: 'none' });
      }
    }
  },

  onShareAppMessage() {
    if (this.data._shareTempPath) {
      const tempPath = this.data._shareTempPath;
      this.data._shareTempPath = null;
      return {
        title: (this.data.title || '我的待办') + ' - 奔云笔',
        path: `/pages/todo/edit?id=${this.data.todoId || ''}&title=${encodeURIComponent(this.data.title || '')}`,
        imageUrl: tempPath
      };
    }
    const { title, remark, category, priority, deadlineText, createdAtText, todoId } = this.data;
    const todo = {
      title,
      content: remark || '',
      category,
      priority: {'high': 2, 'medium': 1, 'low': 0}[priority] || 0,
      createdAt: createdAtText,
      tags: [deadlineText].filter(Boolean)
    };
    return generateShareCard(todo, 'todo').then(tempPath => ({
      title: (title || '我的待办') + ' - 奔云笔',
      path: `/pages/todo/edit?id=${todoId || ''}&title=${encodeURIComponent(title || '')}`,
      imageUrl: tempPath
    })).catch(() => ({
      title: (title || '我的待办') + ' - 奔云笔',
      path: '/pages/todo/list'
    }));
  },




});
