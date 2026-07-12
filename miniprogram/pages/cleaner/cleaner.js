// pages/cleaner/cleaner.js
// 智能清理 - 一键清理超N天未编辑的空笔记/已完成的待办

const app = getApp();
const { scan, cleanUp, formatSize } = require('../../utils/smartClean');

Page({
  data: {
    loading: false,
    scanning: false,
    cleaned: false,
    // 扫描结果
    noteDays: 30,
    todoDays: 7,
    noteDayIndex: 2,
    todoDayIndex: 0,
    noteDaysLabel: '30 天（推荐）',
    todoDaysLabel: '7 天',
    moveToTrash: true,
    result: null,        // scan 结果
    cleanResult: null,   // cleanUp 结果
    theme: 'light',
    options: [
      { label: '7 天', value: 7 },
      { label: '15 天', value: 15 },
      { label: '30 天（推荐）', value: 30 },
      { label: '60 天', value: 60 },
      { label: '90 天', value: 90 }
    ]
  },

  onLoad() {
    this.updateLabels();
  },

  onShow() {
    const openid = wx.getStorageSync('openid');
    if (openid && !app.globalData.isLogin) {
      app.globalData.openid = openid;
      app.globalData.isLogin = true;
    }
    this.setData({ isLogin: !!openid, theme: app.globalData.theme || 'light' });
  },

  onNoteDayChange(e) {
    const idx = Number(e.detail.value);
    const val = this.data.options[idx].value;
    this.setData({ noteDays: val, noteDaysLabel: this.data.options[idx].label });
  },

  onTodoDayChange(e) {
    const idx = Number(e.detail.value);
    const val = this.data.options[idx].value;
    this.setData({ todoDays: val, todoDaysLabel: this.data.options[idx].label });
  },

  updateLabels() {
    const opts = this.data.options;
    const noteDays = this.data.noteDays;
    const todoDays = this.data.todoDays;
    const noteItem = opts.find(i => i.value === noteDays);
    const todoItem = opts.find(i => i.value === todoDays);
    this.setData({
      noteDaysLabel: noteItem ? noteItem.label : '30 天（推荐）',
      todoDaysLabel: todoItem ? todoItem.label : '7 天'
    });
  },

  toggleTrashMode(e) {
    this.setData({ moveToTrash: !this.data.moveToTrash });
  },

  async doScan() {
    if (!wx.getStorageSync('openid')) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    this.setData({ scanning: true, cleaned: false, cleanResult: null });

    try {
      const result = await scan({
        noteDays: this.data.noteDays,
        todoDays: this.data.todoDays
      });
      
      result.sizeText = formatSize(result.totalSizeEstimate);
      
      this.setData({ 
        result, 
        scanning: false,
        hasItems: result.noteCount > 0 || result.todoCount > 0
      });

      if (result.noteCount === 0 && result.todoCount === 0) {
        wx.showToast({ title: '无需清理，数据很干净！', icon: 'success' });
      }
    } catch (err) {
      console.error('扫描失败:', err);
      this.setData({ scanning: false });
      wx.showToast({ title: '扫描失败，请重试', icon: 'none' });
    }
  },

  async doClean() {
    if (!this.data.result || (!this.data.result.noteCount && !this.data.result.todoCount)) return;

    wx.showModal({
      title: `确认清理`,
      content: `将${this.data.moveToTrash ? '移入回收站' : '永久删除'} ${this.data.result.noteCount} 条空笔记 + ${this.data.result.todoCount} 条已完成待办？\n\n释放空间约 ${this.data.result.sizeText}`,
      confirmColor: '#E74C3C',
      confirmText: '确认清理',
      success: async (res) => {
        if (!res.confirm) return;

        this.setData({ loading: true });

        try {
          const cleanResult = await cleanUp(this.data.result, {
            clearNotes: true,
            clearTodos: true,
            moveToTrash: this.data.moveToTrash
          });

          this.setData({
            loading: false,
            cleaned: true,
            cleanResult
          });

          wx.showToast({
            title: `已清理 ${cleanResult.clearedNotes} 笔记 + ${cleanResult.clearedTodos} 待办`,
            icon: 'success'
          });
        } catch (err) {
          console.error('清理失败:', err);
          this.setData({ loading: false });
          wx.showToast({ title: '清理失败，请重试', icon: 'none' });
        }
      }
    });
  },

  reset() {
    this.setData({
      result: null,
      cleanResult: null,
      cleaned: false
    });
  }
});
