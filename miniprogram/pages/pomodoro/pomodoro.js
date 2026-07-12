// 番茄钟页面
const app = getApp();
const { generateNoise, getNoiseTypes } = require('../../utils/noise.js');
const dateUtil = require('../../utils/dateUtil');

const DEFAULT_WORK = 25 * 60; // 25分钟
const DEFAULT_BREAK = 5 * 60;  // 5分钟
const LONG_BREAK = 15 * 60;    // 15分钟

Page({
  data: {
    theme: 'light',
    // 计时状态
    mode: 'work',        // work | break | longBreak
    running: false,
    paused: false,
    seconds: DEFAULT_WORK,
    totalSeconds: DEFAULT_WORK,
    timeText: '25:00',
    progress: 0,
    // 统计
    sessionCount: 0,     // 今日番茄数
    totalFocusMin: 0,    // 今日专注分钟
    // 任务绑定
    taskTitle: '',
    taskId: '',
    // 设置
    workDuration: 25,
    breakDuration: 5,
    longBreakDuration: 15,
    longBreakInterval: 4,
    // 声音
    soundEnabled: true,
    // 白噪音
    noiseTypes: [],
    noiseType: 'none',
    // 历史
    todayRecords: []
  },

  onLoad() {
    const openid = wx.getStorageSync('openid');
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      setTimeout(() => wx.switchTab({ url: '/pages/mine/mine' }), 1500);
      return;
    }
    this.setData({
      theme: app.globalData.theme || 'light',
      noiseTypes: getNoiseTypes(),
      noiseType: wx.getStorageSync('pomodoroNoise') || 'none'
    });
    this.loadSettings();
    this.loadTodayRecords();
    this.resetTimer();
  },

  onShow() {
    this.setData({ theme: app.globalData.theme || 'light' });
  },

  // 加载设置
  loadSettings() {
    const settings = wx.getStorageSync('pomodoroSettings') || {};
    this.setData({
      workDuration: settings.workDuration || 25,
      breakDuration: settings.breakDuration || 5,
      longBreakDuration: settings.longBreakDuration || 15,
      longBreakInterval: settings.longBreakInterval || 4,
      soundEnabled: settings.soundEnabled !== false
    });
  },

  // 加载今日记录
  loadTodayRecords() {
    const db = wx.cloud.database();
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const todayEnd = new Date(todayStart.getTime() + 24 * 3600 * 1000);

    db.collection('pomodoro_records')
      .where({
        createdAt: db.command.gte(todayStart).and(db.command.lt(todayEnd))
      })
      .orderBy('createdAt', 'desc')
      .get()
      .then(res => {
        const records = res.data.map(r => ({
          ...r,
          timeText: this.formatTimeStr(new Date(r.createdAt))
        }));
        const sessionCount = records.filter(r => r.type === 'work').length;
        const totalFocusMin = records
          .filter(r => r.type === 'work')
          .reduce((sum, r) => sum + (r.duration || 0), 0);
        this.setData({ todayRecords: records, sessionCount, totalFocusMin });
      })
      .catch(() => {});
  },

  // 重置计时器
  resetTimer() {
    const seconds = this.data.mode === 'work'
      ? this.data.workDuration * 60
      : this.data.mode === 'longBreak'
        ? this.data.longBreakDuration * 60
        : this.data.breakDuration * 60;
    this.setData({ seconds, totalSeconds: seconds, running: false, paused: false });
    this._updateTimeDisplay();
    this.clearTimer();
  },

  // 同步更新 timeText 和 progress（WXML无法直接调用方法）
  _updateTimeDisplay() {
    const { seconds, totalSeconds } = this.data;
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    const timeText = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    const progress = totalSeconds > 0 ? Math.round((1 - seconds / totalSeconds) * 100) : 0;
    this.setData({ timeText, progress });
  },

  // 开始/暂停
  toggleTimer() {
    if (this.data.running && !this.data.paused) {
      // 暂停
      this.setData({ paused: true });
      this.clearTimer();
      this.pauseNoise();
    } else {
      // 开始或继续
      this.setData({ running: true, paused: false });
      this.startCountdown();
      this.startNoise();
    }
  },

  // 停止
  stopTimer() {
    this.stopAlarmSound();
    wx.showModal({
      title: '停止计时',
      content: '确定要停止当前番茄钟吗？',
      confirmColor: '#E74C3C',
      success: (res) => {
        if (res.confirm) {
          this.resetTimer();
        }
      }
    });
  },

  // 开始倒计时
  startCountdown() {
    this.clearTimer();
    this._timer = setInterval(() => {
      let seconds = this.data.seconds - 1;
      if (seconds <= 0) {
        this.clearTimer();
        this.onTimerEnd();
        return;
      }
      this.setData({ seconds });
      this._updateTimeDisplay();
    }, 1000);
  },

  clearTimer() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  },

  // 计时结束（多次振动 + 声音提醒）
  onTimerEnd() {
    const mode = this.data.mode;
    const duration = Math.round(this.data.totalSeconds / 60);

    // 振动：连续3轮
    if (this.data.soundEnabled) {
      this._vibrateRounds = 0;
      const doVibrate = () => {
        if (this._vibrateRounds >= 3) return;
        wx.vibrateLong({ fail() {} });
        this._vibrateRounds++;
        setTimeout(doVibrate, 700);
      };
      doVibrate();

      // 声音：循环播放闹铃
      this.playAlarmSound();
    }

    // 保存记录
    this.saveRecord(mode, duration);

    // 通知（用户点击后停止声音）
    const modeText = mode === 'work' ? '专注时间结束！休息一下吧 ☕' : '休息结束，开始新的番茄吧！🍅';
    wx.showModal({
      title: '时间到！',
      content: modeText,
      confirmText: mode === 'work' ? '开始休息' : '开始专注',
      cancelText: '稍后',
      success: (res) => {
        this.stopAlarmSound();
        if (res.confirm) {
          this.switchToNext(mode);
        } else {
          this.resetTimer();
        }
      }
    });
  },

  playAlarmSound() {
    try { wx.stopBackgroundAudio(); } catch(e) {}
    try { this._audioCtx && this._audioCtx.destroy(); } catch(e) {}
    this._audioCtx = wx.createInnerAudioContext();
    this._audioCtx.loop = true;
    this._audioCtx.volume = 1.0;
    this._audioCtx.src = '/assets/alarm.wav';
    this._audioCtx.onError(() => {});
    setTimeout(() => { try { this._audioCtx.play(); } catch(e) {} }, 100);
    this._stopped = false;
  },

  stopAlarmSound() {
    this._stopped = true;
    try {
      if (this._audioCtx) { this._audioCtx.stop(); this._audioCtx.destroy(); this._audioCtx = null; }
    } catch(e) {}
  },

  // 切换到下一阶段
  switchToNext(currentMode) {
    if (currentMode === 'work') {
      const count = this.data.sessionCount + 1;
      const isLongBreak = count % this.data.longBreakInterval === 0;
      const mode = isLongBreak ? 'longBreak' : 'break';
      const seconds = isLongBreak ? this.data.longBreakDuration * 60 : this.data.breakDuration * 60;
      this.setData({ mode, seconds, totalSeconds: seconds, running: false, paused: false, sessionCount: count });
    } else {
      this.setData({
        mode: 'work',
        seconds: this.data.workDuration * 60,
        totalSeconds: this.data.workDuration * 60,
        running: false,
        paused: false
      });
    }
    this._updateTimeDisplay();
    this.clearTimer();
  },

  // 保存记录
  saveRecord(type, duration) {
    const db = wx.cloud.database();
    const record = {
      type: type,
      duration: duration,
      taskTitle: this.data.taskTitle || '',
      taskId: this.data.taskId || '',
      createdAt: db.serverDate()
    };

    db.collection('pomodoro_records').add({ data: record })
      .then(() => {
        this.loadTodayRecords();
      })
      .catch(err => {
        console.error('保存番茄记录失败', err);
        // 本地备份
        const local = wx.getStorageSync('pomodoroLocalRecords') || [];
        local.push({ ...record, createdAt: new Date() });
        wx.setStorageSync('pomodoroLocalRecords', local);
        this.loadTodayRecords();
      });
  },

  // 切换模式
  switchMode(e) {
    const mode = e.currentTarget.dataset.mode;
    if (this.data.running) {
      wx.showToast({ title: '请先停止当前计时', icon: 'none' });
      return;
    }
    const durations = { work: this.data.workDuration, break: this.data.breakDuration, longBreak: this.data.longBreakDuration };
    const seconds = durations[mode] * 60;
    this.setData({ mode, seconds, totalSeconds: seconds });
    this._updateTimeDisplay();
  },

  // 绑定任务
  bindTask() {
    wx.navigateTo({ url: '/pages/todo/list' });
  },

  // 设置
  openSettings() {
    const { workDuration, breakDuration, longBreakDuration, longBreakInterval, soundEnabled } = this.data;
    wx.showModal({
      title: '番茄钟设置',
      content: `专注时长: ${workDuration}分钟\n短休息: ${breakDuration}分钟\n长休息: ${longBreakDuration}分钟\n长休息间隔: 每${longBreakInterval}个番茄\n提示音(震动): ${soundEnabled ? '开启' : '关闭'}`,
      confirmText: '修改',
      cancelText: '关闭',
      success: (res) => {
        if (res.confirm) {
          this.showSettingsEditor();
        }
      }
    });
  },

  showSettingsEditor() {
    wx.showActionSheet({
      itemList: ['专注时长', '短休息时长', '长休息时长', '长休息间隔', '开关提示音'],
      success: (res) => {
        const items = ['workDuration', 'breakDuration', 'longBreakDuration', 'longBreakInterval', 'soundEnabled'];
        const key = items[res.tapIndex];
        if (key === 'soundEnabled') {
          const v = !this.data.soundEnabled;
          this.setData({ soundEnabled: v });
          this.saveSettings();
          wx.showToast({ title: v ? '提示音已开启' : '提示音已关闭', icon: 'none' });
          return;
        }
        const currentVal = this.data[key];
        wx.showModal({
          title: '修改时长',
          editable: true,
          placeholderText: `当前: ${currentVal}${key === 'longBreakInterval' ? '个' : '分钟'}`,
          success: (modalRes) => {
            if (modalRes.confirm && modalRes.content) {
              const val = parseInt(modalRes.content);
              if (isNaN(val) || val < 1 || val > 120) {
                wx.showToast({ title: '请输入1-120之间的数字', icon: 'none' });
                return;
              }
              this.setData({ [key]: val });
              this.saveSettings();
              this.resetTimer();
              wx.showToast({ title: '已更新', icon: 'success' });
            }
          }
        });
      }
    });
  },

  saveSettings() {
    wx.setStorageSync('pomodoroSettings', {
      workDuration: this.data.workDuration,
      breakDuration: this.data.breakDuration,
      longBreakDuration: this.data.longBreakDuration,
      longBreakInterval: this.data.longBreakInterval,
      soundEnabled: this.data.soundEnabled
    });
  },

  // 格式化
  formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return this.padZero(m) + ':' + this.padZero(s);
  },

  formatTimeStr(date) {
    return dateUtil.timeStr(date);
  },

  padZero(num) {
    return dateUtil.pad(num);
  },

  // 进度百分比
  getProgress() {
    const { seconds, totalSeconds } = this.data;
    if (totalSeconds === 0) return 0;
    return Math.round((1 - seconds / totalSeconds) * 100);
  },

  // ===== 白噪音 =====
  switchNoise(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ noiseType: key });
    wx.setStorageSync('pomodoroNoise', key);
    if (key === 'none') {
      this.stopNoise();
    } else if (this.data.running && !this.data.paused) {
      this.stopNoise();
      this.startNoise();
    }
  },

  startNoise() {
    const key = this.data.noiseType;
    if (key === 'none') return;

    // 1. 先销毁旧实例
    this.stopNoise();

    // 2. 生成音频数据（内存操作，先于文件操作）
    let wavBuffer;
    try {
      wavBuffer = generateNoise(key);
    } catch (e) {
      console.error('白噪音音频生成失败', e);
      wx.showToast({ title: '音频生成失败，请重试', icon: 'none' });
      return;
    }
    if (!wavBuffer) {
      console.warn('白噪音生成返回空数据:', key);
      wx.showToast({ title: '暂不支持此音效', icon: 'none' });
      return;
    }

    // 3. 获取用户文件目录（前置校验）
    const userPath = (wx.env && wx.env.USER_DATA_PATH) || '';
    if (!userPath) {
      console.error('USER_DATA_PATH 不可用');
      wx.showToast({ title: '存储路径不可用，请重启小程序', icon: 'none' });
      return;
    }

    // 4. 写入临时文件（多种方式容错）
    const tmpPath = `${userPath}/noise_${key}.wav`;
    const fs = wx.getFileSystemManager();
    
    // 尝试多种写入方式
    let writeSuccess = false;
    const tryWrite = (data, encoding) => {
      if (writeSuccess) return true;
      try {
        fs.writeFileSync(tmpPath, data, encoding || undefined);
        writeSuccess = true;
        return true;
      } catch (e) { return false; }
    };

    tryWrite(wavBuffer, 'binary');
    if (!writeSuccess) tryWrite(new Uint8Array(wavBuffer));
    if (!writeSuccess) tryWrite(Array.from(new Uint8Array(wavBuffer)));
    // 最后尝试：base64写入再读取
    if (!writeSuccess) {
      try {
        const base64 = wx.arrayBufferToBase64 ? wx.arrayBufferToBase64(wavBuffer) : '';
        const b64Path = tmpPath.replace('.wav', '.b64');
        fs.writeFileSync(b64Path, base64, 'ascii');
        // 同步读回并解码
        const b64Read = fs.readFileSync(b64Path, 'ascii');
        const ab = wx.base64ToArrayBuffer ? wx.base64ToArrayBuffer(b64Read) : wavBuffer;
        fs.writeFileSync(tmpPath, ab);
        writeSuccess = true;
        try { fs.unlinkSync(b64Path); } catch(_) {}
      } catch(e) {}
    }

    if (!writeSuccess) {
      console.error('白噪音文件写入失败', { path: tmpPath });
      wx.showToast({ title: '音效写入失败（存储受限）', icon: 'none' });
      return;
    }

    // 5. 创建音频实例
    let noiseCtx;
    try {
      noiseCtx = wx.createInnerAudioContext();
    } catch (e) {
      console.error('创建音频实例失败', e);
      wx.showToast({ title: '音频初始化失败，请重试', icon: 'none' });
      return;
    }

    noiseCtx.src = tmpPath;
    noiseCtx.loop = true;
    noiseCtx.volume = 0.5;
    this._noiseCtx = noiseCtx;

    // 6. 播放（双重保障）
    let hasPlayed = false;
    const doPlay = () => {
      if (hasPlayed) return;
      hasPlayed = true;
      noiseCtx.play().catch(() => {
        console.warn('白噪音 play() 失败，静默处理');
      });
    };

    noiseCtx.onCanplay(() => {
      setTimeout(doPlay, 150);
    });

    noiseCtx.onError((err) => {
      console.error('白噪音播放出错', err);
      // 尝试重播一次
      if (!hasPlayed) {
        setTimeout(doPlay, 500);
      }
    });

    // 兜底：800ms 后强制尝试播放
    setTimeout(doPlay, 800);
  },

  pauseNoise() {
    try { if (this._noiseCtx) this._noiseCtx.pause(); } catch (e) {}
  },

  stopNoise() {
    try {
      if (this._noiseCtx) {
        this._noiseCtx.stop();
        this._noiseCtx.destroy();
        this._noiseCtx = null;
      }
    } catch (e) {}
  },

  onUnload() {
    this.clearTimer();
    this.stopAlarmSound();
    this.stopNoise();
  }
});
