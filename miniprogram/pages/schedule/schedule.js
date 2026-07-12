// 日程安排页
const app = getApp();
const dateUtil = require('../../utils/dateUtil');
const { loadCustomize, loadCustomizePos, saveCustomizePos } = require('../../utils/customize');
const { generateScheduleCard, saveToAlbum } = require('../../utils/shareCard');

const WEEK_DAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const CATEGORY_MAP = {
  life: { label: '生活', color: '#27AE60', dot: '#27AE60' },
  work: { label: '工作', color: '#4A90D9', dot: '#4A90D9' },
  study: { label: '学习', color: '#F39C12', dot: '#F39C12' },
  health: { label: '健康', color: '#E74C3C', dot: '#E74C3C' },
  other: { label: '其他', color: '#95A5A6', dot: '#95A5A6' }
};
const CATEGORIES = ['life', 'work', 'study', 'health', 'other'];

// ★ 订阅消息模板 ID（需在微信公众平台 → 订阅消息 中申请「日程提醒」类模板后替换）
const SCHEDULE_TPL_ID = '-6-kPluGLk0DyMxr5WJglhru5RP4euAGtoAtS0jjdMg';

Page({
  data: {
    isLogin: false,
    theme: 'light',
    // 日期选择
    selectedDate: '',
    todayStr: '',
    weekDay: '',
    dateDisplay: '',
    isToday: true,
    // 日程列表
    schedules: [],
    displaySchedules: [],
    // 筛选
    activeFilter: 'all',
    // 视图模式: 'list' | 'card'
    viewMode: 'list',
    // 分类卡片数据
    categoryCards: [],
    filters: [
      { key: 'all', label: '全部' },
      { key: 'life', label: '生活' },
      { key: 'work', label: '工作' },
      { key: 'study', label: '学习' },
      { key: 'health', label: '健康' }
    ],
    // 弹窗 - 添加/编辑
    showEditor: false,
    editMode: false,
    editId: '',
    formTime: '09:00',
    formTitle: '',
    formNote: '',
    formVoiceFileID: '',  // 语音备注
    formCategory: 'life',
    formPinned: false,
    categories: CATEGORIES.map(k => ({ key: k, ...CATEGORY_MAP[k] })),
    // 统计
    totalCount: 0,
    doneCount: 0,
    pendingCount: 0,
    // 月历弹窗
    showCalendar: false,
    calYear: 0,
    calMonth: 0,
    calDays: [],
    scheduleDateSet: {}  // 有日程的日期集合 { '2026-05-31': true }
  },

  // ===== 个性化设置 =====
  _customizeData: null,
  showCustomize() {
    if (!this.data._customizeData) this._customizeData = loadCustomize();
    Object.assign(this.data, this._customizeData);
    this.setData({ showCustomizePopup: true });
  },
  hideCustomize() { this.setData({ showCustomizePopup: false }); },
  pickBackground(e) {
    const { index, bg } = e.currentTarget.dataset;
    this.setData({ customBg: bg, customBgIndex: Number(index) });
  },

  onCustomTextInput(e) { this.setData({ customText: e.detail.value }); },
  saveCustomize() {
    wx.setStorageSync('checkin_bg', this.data.customBg);
    wx.setStorageSync('checkin_bg_index', this.data.customBgIndex);
    wx.setStorageSync('checkin_text', this.data.customText);
    this._customizeData = null;
    this.setData({ showCustomizePopup: false });
    wx.showToast({ title: '已保存', icon: 'success' });
  },
  resetCustomize() {
    wx.removeStorageSync('checkin_bg');
    wx.removeStorageSync('checkin_bg_index');
    wx.removeStorageSync('checkin_text');
    this._customizeData = null;
    this.setData({ customBg: '#f5f5f5', customBgIndex: -1, customText: '', showCustomizePopup: false });
    wx.showToast({ title: '已恢复默认', icon: 'none' });
  },

  onCustomizeMove(e) {
    this.setData({ customizeX: e.detail.x, customizeY: e.detail.y });
    saveCustomizePos(e.detail.x, e.detail.y);
  },

  onLoad() {
    const pos = loadCustomizePos();
    this.setData({ 
      isLogin: !!app.globalData.isLogin && !!app.globalData.openid,
      customizeX: pos.x, customizeY: pos.y
    });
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
      const today = this.formatDate(new Date());
      // 如果没有选中日期或选中日期不是今天，重置为今天
      if (!this.data.selectedDate || this.data.selectedDate !== today) {
        this.setData({ selectedDate: today, isToday: true });
      }
      this.buildDateHeader();
      this.loadSchedules();
      this.setData(loadCustomize());
    }
  },

  // ===== 日期头部 =====
  buildDateHeader() {
    const dateStr = this.data.selectedDate || this.formatDate(new Date());
    const [y, m, d] = dateStr.split('-').map(Number);
    const w = new Date(y, m - 1, d).getDay();
    const todayStr = this.formatDate(new Date());
    this.setData({
      selectedDate: dateStr,
      todayStr,
      isToday: dateStr === todayStr,
      weekDay: WEEK_DAYS[w],
      dateDisplay: y + '年' + m + '月' + d + '日'
    });
  },

  // ===== 日期切换 =====
  onDateChange(e) {
    this.setData({ selectedDate: e.detail.value }, () => {
      this.buildDateHeader();
      this.loadSchedules();
    });
  },

  prevDay() {
    const d = new Date(this.data.selectedDate + 'T00:00:00');
    d.setDate(d.getDate() - 1);
    this.setData({ selectedDate: this.formatDate(d) }, () => {
      this.buildDateHeader();
      this.loadSchedules();
    });
  },

  nextDay() {
    const d = new Date(this.data.selectedDate + 'T00:00:00');
    d.setDate(d.getDate() + 1);
    this.setData({ selectedDate: this.formatDate(d) }, () => {
      this.buildDateHeader();
      this.loadSchedules();
    });
  },

  goToday() {
    const today = this.formatDate(new Date());
    this.setData({ selectedDate: today, isToday: true }, () => {
      this.buildDateHeader();
      this.loadSchedules();
    });
  },

  // ===== 月历弹窗 =====
  showCalendar() {
    const [y, m] = (this.data.selectedDate || this.formatDate(new Date())).split('-').map(Number);
    this.setData({ showCalendar: true });
    this.buildCalGrid(y, m);
    // 加载当月哪些日期有日程
    this.fetchMonthScheduleDates(y, m);
  },

  hideCalendar() {
    this.setData({ showCalendar: false });
  },

  buildCalGrid(year, month) {
    const firstDay = new Date(year, month - 1, 1).getDay(); // 当月1日是周几(0=周日)
    const daysInMonth = new Date(year, month, 0).getDate(); // 当月天数
    const todayStr = this.formatDate(new Date());
    const selectedStr = this.data.selectedDate || todayStr;

    const calDays = [];
    // 前面空位
    for (let i = 0; i < firstDay; i++) {
      calDays.push({ empty: true, dateStr: '' });
    }
    // 当月日期
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = year + '-' + String(month).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      calDays.push({
        dayNum: d,
        dateStr: ds,
        empty: false,
        isToday: ds === todayStr,
        isSelected: ds === selectedStr,
        hasSchedule: !!this.data.scheduleDateSet[ds]
      });
    }

    this.setData({
      calYear: year,
      calMonth: month,
      calDays
    });
  },

  calPrevMonth() {
    let { calYear, calMonth } = this.data;
    calMonth--;
    if (calMonth < 1) { calMonth = 12; calYear--; }
    this.buildCalGrid(calYear, calMonth);
    this.fetchMonthScheduleDates(calYear, calMonth);
  },

  calNextMonth() {
    let { calYear, calMonth } = this.data;
    calMonth++;
    if (calMonth > 12) { calMonth = 1; calYear++; }
    this.buildCalGrid(calYear, calMonth);
    this.fetchMonthScheduleDates(calYear, calMonth);
  },

  pickCalDay(e) {
    const dateStr = e.currentTarget.dataset.date;
    if (!dateStr) return;
    this.setData({ selectedDate: dateStr, showCalendar: false }, () => {
      this.buildDateHeader();
      this.loadSchedules();
    });
  },

  goTodayCal() {
    const today = this.formatDate(new Date());
    const [y, m] = today.split('-').map(Number);
    this.setData({ selectedDate: today, showCalendar: false }, () => {
      this.buildDateHeader();
      this.loadSchedules();
    });
  },

  // 查询某月哪些日期有日程（用于月历小圆点标记）
  fetchMonthScheduleDates(year, month) {
    const openid = wx.getStorageSync('openid');
    if (!openid) return;
    const db = wx.cloud.database();
    const _ = db.command;
    const start = year + '-' + String(month).padStart(2, '0') + '-01';
    const end = year + '-' + String(month).padStart(2, '0') + '-31';
    db.collection('schedules')
      .where({
        openid,
        date: _.gte(start).and(_.lte(end)),
        deleted: _.neq(true)
      })
      .field({ date: true })
      .get()
      .then(res => {
        const set = {};
        (res.data || []).forEach(s => { set[s.date] = true; });
        const calDays = this.data.calDays.map(d => ({
          ...d,
          hasSchedule: d.empty ? false : !!set[d.dateStr]
        }));
        this.setData({ scheduleDateSet: set, calDays });
      })
      .catch(() => {});
  },

  // ===== 加载日程 =====
  loadSchedules() {
    const openid = wx.getStorageSync('openid');
    const db = wx.cloud.database();
    const targetDate = this.data.selectedDate || this.formatDate(new Date());

    db.collection('schedules')
      .where({
        openid,
        date: targetDate,
        deleted: db.command.neq(true)
      })
      .orderBy('pinned', 'desc')
      .orderBy('time', 'asc')
      .get()
      .then(res => {
        const schedules = (res.data || []).map(s => ({
          ...s,
          categoryInfo: CATEGORY_MAP[s.category] || CATEGORY_MAP.other
        }));
        const doneCount = schedules.filter(s => s.completed).length;
        this.setData({
          schedules,
          totalCount: schedules.length,
          doneCount,
          pendingCount: schedules.length - doneCount
        }, () => this.applyFilter());
      })
      .catch(err => {
        console.error('[schedule] 加载失败', err);
        if (String(err.errMsg || '').indexOf('collection') !== -1) {
          console.log('[schedule] 集合不存在，请创建 schedules 集合');
        }
      });
  },

  applyFilter() {
    const { schedules, activeFilter } = this.data;
    let list = schedules;
    if (activeFilter !== 'all') {
      list = schedules.filter(s => s.category === activeFilter);
    }
    this.setData({ displaySchedules: list });
    this.buildCategoryCards();
  },

  // 构建分类卡片数据
  buildCategoryCards() {
    const { schedules, selectedDate } = this.data;
    const cardColors = {
      study:  { bg: 'linear-gradient(135deg, #3498DB, #2980B9)', name: '学习' },
      life:   { bg: 'linear-gradient(135deg, #F39C12, #E67E22)', name: '生活' },
      work:   { bg: 'linear-gradient(135deg, #9B59B6, #8E44AD)', name: '工作' },
      health: { bg: 'linear-gradient(135deg, #2ECC71, #27AE60)', name: '运动' },
      other:  { bg: 'linear-gradient(135deg, #95A5A6, #7F8C8D)', name: '其他' }
    };
    const order = ['study', 'life', 'work', 'health', 'other'];
    const cards = order
      .map(key => {
        const items = schedules.filter(s => s.category === key);
        if (items.length === 0) return null;
        const done = items.filter(s => s.completed).length;
        return {
          key,
          name: cardColors[key].name,
          bg: cardColors[key].bg,
          items,
          total: items.length,
          done,
          dateStr: selectedDate
        };
      })
      .filter(Boolean);
    this.setData({ categoryCards: cards });
  },

  // 切换视图模式
  switchViewMode() {
    const next = this.data.viewMode === 'list' ? 'card' : 'list';
    this.setData({ viewMode: next });
  },

  switchFilter(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ activeFilter: key }, () => this.applyFilter());
  },

  // ===== 切换完成状态 =====
  toggleDone(e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.schedules.find(s => s._id === id);
    if (!item) return;

    const newCompleted = !item.completed;
    const db = wx.cloud.database();
    db.collection('schedules').doc(id).update({
      data: {
        completed: newCompleted,
        completedAt: newCompleted ? db.serverDate() : null
      }
    }).then(() => {
      const schedules = this.data.schedules.map(s =>
        s._id === id ? { ...s, completed: newCompleted } : s
      );
      const doneCount = schedules.filter(s => s.completed).length;
      this.setData({ schedules, doneCount, pendingCount: schedules.length - doneCount },
        () => this.applyFilter());
      wx.showToast({ title: newCompleted ? '已完成 ✅' : '已恢复', icon: 'none' });
    }).catch(() => {
      wx.showToast({ title: '操作失败', icon: 'none' });
    });
  },

  // ===== 置顶/取消置顶 =====
  togglePin(e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.schedules.find(s => s._id === id);
    if (!item) return;

    const newPin = !item.pinned;
    wx.cloud.database().collection('schedules').doc(id).update({
      data: { pinned: newPin }
    }).then(() => {
      const schedules = this.data.schedules.map(s =>
        s._id === id ? { ...s, pinned: newPin } : s
      );
      this.setData({ schedules }, () => this.loadSchedules());
      wx.showToast({ title: newPin ? '已置顶 📌' : '取消置顶', icon: 'none' });
    }).catch(() => {});
  },

  // ===== 打开添加弹窗 =====
  openAdd() {
    // 默认时间取当前时间的下一个整点或半点
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    let defaultTime = String(h + 1).padStart(2, '0') + ':00';
    if (m >= 30) defaultTime = String(h + 1).padStart(2, '0') + ':00';
    else if (m > 0) defaultTime = String(h).padStart(2, '0') + ':30';

    this.setData({
      showEditor: true,
      editMode: false,
      editId: '',
      formTime: defaultTime,
      formTitle: '',
      formNote: '',
      formVoiceFileID: '',
      formCategory: 'life',
      formPinned: false,
      formNotify: true
    });
  },

  // ===== 编辑日程 =====
  openEdit(e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.schedules.find(s => s._id === id);
    if (!item) return;

    this.setData({
      showEditor: true,
      editMode: true,
      editId: id,
      formTime: item.time || '09:00',
      formTitle: item.title || '',
      formNote: item.note || '',
      formCategory: item.category || 'life',
      formPinned: !!item.pinned,
      formNotify: !!item.notify
    });
  },

  closeEditor() {
    this.setData({ showEditor: false });
  },

  onTimeChange(e) {
    this.setData({ formTime: e.detail.value });
  },

  onTitleInput(e) {
    this.setData({ formTitle: e.detail.value });
  },

  onNoteInput(e) {
    this.setData({ formNote: e.detail.value });
  },



  pickCategory(e) {
    this.setData({ formCategory: e.currentTarget.dataset.key });
  },

  toggleFormPin() {
    this.setData({ formPinned: !this.data.formPinned });
  },

  toggleFormNotify() {
    this.setData({ formNotify: !this.data.formNotify });
  },


  // ===== 保存（添加/编辑） =====
  saveSchedule() {
    const { formTime, formTitle, formNote, formCategory, formPinned, editMode, editId, formVoiceFileID, formNotify } = this.data;
    const title = formTitle.trim();

    if (!title) {
      wx.showToast({ title: '请输入事项内容', icon: 'none' });
      return;
    }

    // ★ 必须在用户手势上下文中同步调用，不能放在 async 函数里
    if (formNotify) {
      console.log('[schedule] 准备弹出订阅弹窗, tmplIds:', [SCHEDULE_TPL_ID]);
      wx.requestSubscribeMessage({
        tmplIds: [SCHEDULE_TPL_ID],
        success: (res) => {
          console.log('[schedule] 订阅弹窗返回:', JSON.stringify(res));
          this._notifySubscribed = (res[SCHEDULE_TPL_ID] === 'accept');
          console.log('[schedule] 用户是否同意:', this._notifySubscribed);
          this.doSaveSchedule();
        },
        fail: (err) => {
          console.error('[schedule] 订阅弹窗失败:', JSON.stringify(err));
          this._notifySubscribed = false;
          this.doSaveSchedule();
        }
      });
    } else {
      this._notifySubscribed = undefined;
      this.doSaveSchedule();
    }
  },

  // 执行实际保存
  async doSaveSchedule() {
    const { formTime, formTitle, formNote, formCategory, formPinned, editMode, editId, formVoiceFileID, formNotify } = this.data;

    const openid = wx.getStorageSync('openid');
    const db = wx.cloud.database();
    const targetDate = this.data.selectedDate || this.formatDate(new Date());

    const notifySubscribed = this._notifySubscribed || false;
    this._notifySubscribed = undefined;

    const data = {
      openid,
      date: targetDate,
      time: formTime,
      title: formTitle.trim(),
      note: formNote.trim(),
      category: formCategory,
      pinned: formPinned,
      completed: false,
      voiceFileID: formVoiceFileID,
      notify: formNotify && notifySubscribed,  // 用户开启且授权成功才为 true
      updatedAt: db.serverDate()
    };

    wx.showLoading({ title: editMode ? '保存中...' : '添加中...' });

    let promise;
    if (editMode && editId) {
      promise = db.collection('schedules').doc(editId).update({ data });
    } else {
      data.createdAt = db.serverDate();
      promise = db.collection('schedules').add({ data });
    }

    promise
      .then((res) => {
        wx.hideLoading();
        this.setData({ showEditor: false });
        if (formNotify && !notifySubscribed) {
          wx.showToast({ title: '已添加（未开启提醒）', icon: 'none' });
        } else {
          wx.showToast({ title: editMode ? '已更新' : (formNotify ? '已添加 ✓ 已开启提醒' : '已添加 ✓'), icon: 'success' });
        }
        this.loadSchedules();
      })
      .catch(err => {
        wx.hideLoading();
        console.error('[schedule] 保存失败', err);
        wx.showToast({ title: '保存失败', icon: 'none' });
      });
  },



  // ===== 删除日程 =====
  deleteSchedule(e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.schedules.find(s => s._id === id);
    if (!item) return;

    wx.showModal({
      title: '删除日程',
      content: `确定删除「${item.title}」？`,
      confirmColor: '#E74C3C',
      success: (res) => {
        if (res.confirm) {
          wx.cloud.database().collection('schedules').doc(id).update({
            data: { deleted: true }
          }).then(() => {
            wx.showToast({ title: '已删除', icon: 'success' });
            this.loadSchedules();
          }).catch(() => {
            wx.showToast({ title: '删除失败', icon: 'none' });
          });
        }
      }
    });
  },


  // ===== 工具函数 =====
  formatDate(d) {
    return dateUtil.dateKey(d);
  },

  goLogin() {
    wx.switchTab({ url: '/pages/mine/mine' });
  },

  goToStats() {
    wx.navigateTo({ url: '/pages/scheduleStats/scheduleStats' });
  },

  // ===== 📤 分享日程 =====
  async shareScheduleCard(e) {
    const item = (e.currentTarget || {}).dataset ? e.currentTarget.dataset.item : null;
    if (!item) return null;
    wx.showLoading({ title: '生成分享卡片...' });
    try {
      const schedule = {
        title: item.title,
        time: item.time,
        note: item.note || '',
        category: item.category,
        date: this.data.selectedDate
      };
      const tempPath = await generateScheduleCard(schedule);
      wx.hideLoading();
      return tempPath;
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: '生成卡片失败', icon: 'none' });
      return null;
    }
  },

  async saveScheduleCard(e) {
    const tempPath = await this.shareScheduleCard(e);
    if (tempPath) {
      saveToAlbum(tempPath).catch(() => {});
    }
  },

  // button open-type="share" 直接触发，动态生成卡片
  onShareAppMessage(e) {
    const item = ((e.target || {}).dataset || {}).item;
    if (!item) {
      return { title: '📅 高效日程管理 - 奔云笔', path: '/pages/schedule/schedule' };
    }
    const schedule = {
      title: item.title,
      time: item.time,
      note: item.note || '',
      category: item.category,
      date: this.data.selectedDate
    };
    return generateScheduleCard(schedule).then(tempPath => ({
      title: (item.title || '我的日程') + ' - 奔云笔',
      path: '/pages/schedule/schedule',
      imageUrl: tempPath
    })).catch(() => ({
      title: '我的日程 - 奔云笔',
      path: '/pages/schedule/schedule'
    }));
  },

  onPullDownRefresh() {
    this.onShow();
    wx.stopPullDownRefresh();
  }
});
