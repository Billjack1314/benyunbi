// 快捷计时页 - 预设计时器
const { loadCustomize, loadCustomizePos, saveCustomizePos } = require('../../utils/customize');

// 预设数据
const PRESETS = [
  // 厨房
  { id: 'egg_soft',   icon: '🥚', name: '溏心蛋',    category: 'kitchen', seconds: 6*60+30,  displayTime: '6分30秒' },
  { id: 'egg_hard',   icon: '🥚', name: '全熟蛋',    category: 'kitchen', seconds: 10*60,     displayTime: '10分钟' },
  { id: 'noodle',     icon: '🍜', name: '泡面',      category: 'kitchen', seconds: 3*60,      displayTime: '3分钟' },
  { id: 'corn',       icon: '🌽', name: '煮玉米',    category: 'kitchen', seconds: 15*60,     displayTime: '15分钟' },
  { id: 'dumpling',   icon: '🥟', name: '煮饺子',    category: 'kitchen', seconds: 8*60,      displayTime: '8分钟' },
  { id: 'steam_fish', icon: '🐟', name: '蒸鱼',      category: 'kitchen', seconds: 10*60,     displayTime: '10分钟' },
  // 运动
  { id: 'plank',      icon: '💪', name: '平板支撑',  category: 'sport',   seconds: 2*60,      displayTime: '2分钟' },
  { id: 'jump_rope',  icon: '🪢', name: '跳绳',      category: 'sport',   seconds: 5*60,      displayTime: '5分钟' },
  { id: 'stretch',    icon: '🧘', name: '拉伸',      category: 'sport',   seconds: 10*60,     displayTime: '10分钟' },
  { id: 'run',        icon: '🏃', name: '跑步',      category: 'sport',   seconds: 30*60,     displayTime: '30分钟' },
  { id: 'hiit',       icon: '🔥', name: '高强度间歇', category: 'sport',  seconds: 20*60,     displayTime: '20分钟' },
  // 生活
  { id: 'brush',      icon: '🪥', name: '刷牙',      category: 'life',    seconds: 2*60,      displayTime: '2分钟' },
  { id: 'shower',     icon: '🚿', name: '洗澡',      category: 'life',    seconds: 15*60,     displayTime: '15分钟' },
  { id: 'mask',       icon: '😌', name: '敷面膜',    category: 'life',    seconds: 15*60,     displayTime: '15分钟' },
  { id: 'laundry',    icon: '🧺', name: '洗衣机',    category: 'life',    seconds: 45*60,     displayTime: '45分钟' },
  { id: 'nap',        icon: '😴', name: '午休',      category: 'life',    seconds: 20*60,     displayTime: '20分钟' },
  // 学习
  { id: 'focus25',    icon: '📖', name: '专注学习',  category: 'study',   seconds: 25*60,     displayTime: '25分钟' },
  { id: 'read',       icon: '📚', name: '阅读',      category: 'study',   seconds: 30*60,     displayTime: '30分钟' },
  { id: 'word',       icon: '📝', name: '背单词',    category: 'study',   seconds: 15*60,     displayTime: '15分钟' },
  { id: 'meditate',   icon: '🧠', name: '冥想',      category: 'study',   seconds: 10*60,     displayTime: '10分钟' },
  // 工作
  { id: 'meeting',    icon: '💼', name: '会议计时',  category: 'work',    seconds: 30*60,     displayTime: '30分钟' },
  { id: 'break5',     icon: '☕', name: '小休息',    category: 'work',    seconds: 5*60,      displayTime: '5分钟' },
  { id: 'stand',      icon: '🧍', name: '站立提醒',  category: 'work',    seconds: 45*60,     displayTime: '45分钟' }
];

const CATEGORIES = [
  { key: 'all',     name: '全部' },
  { key: 'kitchen', name: '🍳 厨房' },
  { key: 'sport',   name: '🏃 运动' },
  { key: 'life',    name: '🏠 生活' },
    { key: 'study',   name: '📖 学习' },
  { key: 'work',    name: '💼 工作' }
];

Page({
  data: {
    theme: 'light',
    // 预设相关
    categories: CATEGORIES,
    activeCategory: 'all',
    filteredPresets: [],
    selectedId: '',
    currentPreset: {},

    // 计时状态
    running: false,
    paused: false,
    finished: false,
    seconds: 0,
    totalSeconds: 0,
    progress: 0,
    displayTime: '00:00',

    // 自定义输入
    customName: '',
    customMin: '',
    customSec: '',

    // 个性化
    customBg: '#f5f5f5',
    customBgIndex: -1,
    customText: '',
    showCustomizePopup: false,
    customizeX: 0,
    customizeY: 0,
    bgPresets: []
  },

  onLoad() {
    const app = getApp();
    this.setData({ theme: app ? app.globalData.theme || 'light' : 'light' });
    const { bgPresets } = require('../../utils/customize');
    this.setData({ bgPresets });
    this.loadCustomize();
    this.filterPresets();
  },

  onShow() {
    const app = getApp();
    this.setData({ theme: app ? app.globalData.theme || 'light' : 'light' });
  },

  // 加载个性化
  loadCustomize() {
    const customBg = wx.getStorageSync('quicktimer_bg') || '#f5f5f5';
    const customText = wx.getStorageSync('quicktimer_text') || '';
    const customBgIndex = wx.getStorageSync('quicktimer_bg_index');
    const bgIndex = customBgIndex !== '' && customBgIndex !== undefined ? customBgIndex : -1;
    const pos = loadCustomizePos();
    this.setData({
      customBg, customText, customBgIndex: bgIndex,
      customizeX: pos.x, customizeY: pos.y
    });
  },

  // 分类筛选
  switchCategory(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ activeCategory: key, selectedId: '' });
    this.filterPresets();
  },

  filterPresets() {
    const cat = this.data.activeCategory;
    const list = cat === 'all' ? PRESETS : PRESETS.filter(p => p.category === cat);
    this.setData({ filteredPresets: list });
  },

  // 选中预设
  selectPreset(e) {
    const id = e.currentTarget.dataset.id;
    const preset = PRESETS.find(p => p.id === id);
    if (!preset) return;
    this.setData({
      selectedId: id,
      currentPreset: preset,
      seconds: preset.seconds,
      totalSeconds: preset.seconds,
      progress: 0,
      displayTime: this._fmt(preset.seconds)
    });
  },

  // 开始/暂停
  toggleTimer() {
    if (!this.data.currentPreset.id && this.data.totalSeconds === 0) {
      wx.showToast({ title: '请先选择一个预设', icon: 'none' });
      return;
    }
    if (this.data.running && !this.data.paused) {
      // 暂停
      this.setData({ paused: true });
      this.clearTimer();
    } else {
      // 开始 / 继续
      this.setData({ running: true, paused: false, finished: false });
      this.startCountdown();
    }
  },

  // 倒计时核心
  startCountdown() {
    this.clearTimer();
    this._timer = setInterval(() => {
      let seconds = this.data.seconds - 1;
      const progress = this.data.totalSeconds > 0
        ? Math.round((1 - seconds / this.data.totalSeconds) * 100)
        : 100;
      if (seconds <= 0) {
        this.clearTimer();
        this.setData({ seconds: 0, running: false, finished: true, progress: 100, displayTime: '00:00' });
        this.onTimerEnd();
        return;
      }
      this.setData({ seconds, progress, displayTime: this._fmt(seconds) });
    }, 1000);
  },

  clearTimer() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  },

  // 计时完成（多次振动 + 声音提醒）
  onTimerEnd() {
    // 振动：连续3轮，每轮 长振400ms + 暂停300ms
    this._vibrateRounds = 0;
    const MAX_ROUNDS = 3;
    const doVibrate = () => {
      if (this._vibrateRounds >= MAX_ROUNDS) {
        this.stopAlarmSound();
        return;
      }
      wx.vibrateLong({ fail() {} });
      this._vibrateRounds++;
      setTimeout(doVibrate, 700);
    };
    doVibrate();

    // 声音：循环播放闹铃，直到用户点击"知道了"
    this.playAlarmSound();

    wx.showModal({
      title: '⏰ 时间到！',
      content: `"${this.data.currentPreset.name || '计时器'}" 已完成`,
      showCancel: false,
      confirmText: '知道了',
      success: () => {
        // 用户确认后停止声音和振动
        this.stopAlarmSound();
      }
    });
  },

  // ====== 声音播放 ======
  playAlarmSound() {
    try { wx.stopBackgroundAudio(); } catch(e) {}
    try {
      this._audioCtx && this._audioCtx.destroy();
    } catch(e) {}
    this._audioCtx = wx.createInnerAudioContext();
    this._audioCtx.loop = true;
    this._audioCtx.volume = 1.0;
    // 使用内置闹铃音频
    this._audioCtx.src = '/assets/alarm.wav';
    this._audioCtx.onEnded(() => {
      // loop 已设为 true，这里一般不会触发；兜底重播
      if (this.data.finished && !this._stopped) {
        try { this._audioCtx.play(); } catch(e) {}
      }
    });
    this._audioCtx.onError((err) => {
      console.warn('[quicktimer] 音频播放失败', err);
      // 音频文件缺失时静默降级为仅振动
    });
    // 小延迟确保 src 设置完成后再播放
    setTimeout(() => {
      try { this._audioCtx.play(); } catch(e) {}
    }, 100);
    this._stopped = false;
  },

  stopAlarmSound() {
    this._stopped = true;
    try {
      if (this._audioCtx) {
        this._audioCtx.stop();
        this._audioCtx.destroy();
        this._audioCtx = null;
      }
    } catch(e) {}
  },

  // 重置
  resetTimer() {
    this.stopAlarmSound();
    if (this.data.finished) {
      // 已完成状态 → 返回选择页面
      this.setData({
        running: false, paused: false, finished: false,
        selectedId: '', currentPreset: {},
        seconds: 0, totalSeconds: 0, progress: 0,
        displayTime: '00:00'
      });
      return;
    }
    this.clearTimer();
    const sec = this.data.currentPreset.seconds || this.data.totalSeconds;
    this.setData({
      running: false, paused: false, finished: false,
      seconds: sec, totalSeconds: sec, progress: 0,
      displayTime: this._fmt(sec)
    });
  },

  // 自定义计时
  onCustomName(e) { this.setData({ customName: e.detail.value }); },
  onCustomMin(e) { this.setData({ customMin: e.detail.value }); },
  onCustomSec(e) { this.setData({ customSec: e.detail.value }); },

  startCustom() {
    const min = parseInt(this.data.customMin) || 0;
    const sec = parseInt(this.data.customSec) || 0;
    const total = min * 60 + sec;
    if (total <= 0) {
      wx.showToast({ title: '请输入有效时长', icon: 'none' });
      return;
    }
    if (total > 7200) {
      wx.showToast({ title: '最长2小时', icon: 'none' });
      return;
    }
    const name = this.data.customName.trim() || '自定义计时';
    this.setData({
      selectedId: 'custom',
      currentPreset: { id: 'custom', icon: '⏱️', name, seconds: total, timeLabel: min+'分'+sec+'秒' },
      seconds: total,
      totalSeconds: total,
      progress: 0,
      displayTime: this._fmt(total)
    });
    // 直接开始
    this.setData({ running: true, paused: false, finished: false });
    this.startCountdown();
  },

  // 格式化时间（返回字符串供 setData 用）
  _fmt(seconds) {
    const m = Math.floor(Math.max(0, seconds) / 60);
    const s = Math.max(0, seconds) % 60;
    return (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s);
  },

  formatTime(seconds) {
    return this._fmt(seconds);
  },
  pad(n) { return n < 10 ? '0' + n : String(n); },

  // ========== 个性化 ==========
  showCustomize() { this.setData({ showCustomizePopup: true }); },
  hideCustomize() { this.setData({ showCustomizePopup: false }); },

  pickBackground(e) {
    const { index, bg } = e.currentTarget.dataset;
    this.setData({ customBg: bg, customBgIndex: index });
  },
  onCustomTextInput(e) { this.setData({ customText: e.detail.value }); },

  saveCustomize() {
    wx.setStorageSync('quicktimer_bg', this.data.customBg);
    wx.setStorageSync('quicktimer_text', this.data.customText);
    wx.setStorageSync('quicktimer_bg_index', this.data.customBgIndex);
    this.setData({ showCustomizePopup: false });
    wx.showToast({ title: '已保存', icon: 'success', duration: 1000 });
  },

  resetCustomize() {
    wx.removeStorageSync('quicktimer_bg');
    wx.removeStorageSync('quicktimer_text');
    wx.removeStorageSync('quicktimer_bg_index');
    this.setData({ customBg: '#f5f5f5', customBgIndex: -1, customText: '', showCustomizePopup: false });
  },

  onCustomizeMove(e) {
    saveCustomizePos(e.detail.x, e.detail.y);
  },

  onUnload() {
    this.clearTimer();
    this.stopAlarmSound();
  }
});
