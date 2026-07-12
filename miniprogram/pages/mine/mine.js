// 我的页面
const app = getApp();
const { loadCustomize, loadCustomizePos, saveCustomizePos } = require('../../utils/customize');
const dateUtil = require('../../utils/dateUtil');

Page({
  data: {
    userInfo: {},
    openid: '',
    noteCount: 0,
    todoCount: 0,
    activeTodoCount: 0,
    // 本周统计
    weekNoteCount: 0,
    weekTodoCount: 0,
    weekDoneCount: 0,
    isLogin: false,
    nickValue: '',
    nickChanged: false,
    // 云存储
    storageUsedText: '--',
    storageLimitText: '2GB',
    storagePercent: 0,
    storageWarnColor: '',
    // 收藏笔记
    starredCount: 0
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

  onShow() {
    const pos = loadCustomizePos();
    const openid = wx.getStorageSync('openid');
    const userInfo = wx.getStorageSync('userInfo') || { nickName: '微信用户', avatarUrl: '' };
    const isLogin = !!openid;
    const theme = app.globalData.theme || 'light';
    
    console.log('mine onShow - openid:', openid, 'isLogin:', isLogin);
    
    if (openid) {
      app.globalData.openid = openid;
      app.globalData.userInfo = userInfo;
      app.globalData.isLogin = true;
    }

    this.setData({
      isLogin: isLogin,
      userInfo: userInfo,
      openid: openid || '',
      theme: theme,
      nickValue: userInfo.nickName === '微信用户' ? '' : (userInfo.nickName || ''),
      nickChanged: false,
      customizeX: pos.x, customizeY: pos.y
    });

    if (isLogin) {
      this.loadStats();
      this.loadStorage();
    }
    this.setData(loadCustomize());
  },

  /** 获取微信头像 */
  onChooseAvatar(e) {
    const avatarUrl = e.detail.avatarUrl;
    if (!avatarUrl) return;
    wx.showLoading({ title: '上传中...' });
    const that = this;
    const cloudPath = 'avatars/' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.png';
    wx.cloud.uploadFile({
      cloudPath: cloudPath,
      filePath: avatarUrl,
      success(uploadRes) {
        const fileID = uploadRes.fileID;
        that.setData({ 'userInfo.avatarUrl': fileID });
        app.globalData.userInfo = app.globalData.userInfo || {};
        app.globalData.userInfo.avatarUrl = fileID;
        wx.setStorageSync('userInfo', app.globalData.userInfo);
        that.updateUserProfile({ avatarUrl: fileID });
        wx.hideLoading();
        wx.showToast({ title: '头像已更新', icon: 'success' });
      },
      fail(err) {
        wx.hideLoading();
        console.error('头像上传失败:', err);
        that.setData({ 'userInfo.avatarUrl': avatarUrl });
        app.globalData.userInfo = app.globalData.userInfo || {};
        app.globalData.userInfo.avatarUrl = avatarUrl;
        wx.setStorageSync('userInfo', app.globalData.userInfo);
        wx.showToast({ title: '头像已更新', icon: 'success' });
      }
    });
  },

  onNicknameInput(e) {
    const val = e.detail.value;
    this.setData({ nickValue: val, nickChanged: true });
  },

  onNicknameBlur(e) {
    const val = e.detail.value;
    if (val && val.trim()) {
      this.saveNicknameSilent(val.trim());
    } else {
      this.setData({ nickChanged: false });
    }
  },

  saveNickname() {
    const val = this.data.nickValue;
    if (val && val.trim()) {
      this.saveNicknameSilent(val.trim());
    } else {
      wx.showToast({ title: '昵称不能为空', icon: 'none' });
    }
  },

  saveNicknameSilent(nickName) {
    this.setData({ 
      'userInfo.nickName': nickName, 
      nickValue: nickName,
      nickChanged: false 
    });
    app.globalData.userInfo = app.globalData.userInfo || {};
    app.globalData.userInfo.nickName = nickName;
    wx.setStorageSync('userInfo', app.globalData.userInfo);
    this.updateUserProfile({ nickName });
    wx.showToast({ title: '昵称已保存', icon: 'success' });
  },

  updateUserProfile(data) {
    if (!app.globalData.openid) return;
    const db = wx.cloud.database();
    db.collection('users').where({ _openid: app.globalData.openid })
      .get()
      .then(res => {
        if (res.data.length > 0) {
          db.collection('users').doc(res.data[0]._id).update({
            data: { ...data, updatedAt: db.serverDate() }
          });
        } else {
          db.collection('users').add({
            data: { ...data, createdAt: db.serverDate(), updatedAt: db.serverDate() }
          });
        }
      })
      .catch(err => console.error('更新用户信息失败', err));
  },

  doLogin() {
    wx.showLoading({ title: '登录中...' });
    app.wxLogin()
      .then(() => {
        wx.hideLoading();
        this.setData({
          isLogin: true,
          userInfo: app.globalData.userInfo || { nickName: '微信用户', avatarUrl: '' },
          openid: app.globalData.openid || '',
          nickValue: ''
        });
        this.loadStats();
        setTimeout(() => { wx.showToast({ title: '登录成功', icon: 'success' }); }, 200);
      })
      .catch(err => {
        wx.hideLoading();
        console.error('登录失败', err);
        const errMsg = err && err.message ? err.message : '未知错误';
        wx.showToast({ title: errMsg, icon: 'none', duration: 3000 });
      });
  },

  getWeekRange() {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayOffset);
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);
    return { monday, sunday };
  },

  loadStats() {
    // 先清零
    this.setData({
      noteCount: 0, todoCount: 0, activeTodoCount: 0,
      weekNoteCount: 0, weekTodoCount: 0, weekDoneCount: 0, starredCount: 0
    });

    // 调用云函数：服务端统计，自动排除回收站记录，无客户端限制
    wx.cloud.callFunction({ name: 'getStats' })
      .then(res => {
        if (!res.result || !res.result.success) {
          console.error('[stats] 云函数返回失败:', res.result);
          return;
        }
        const d = res.result;
        console.log('[stats] 云函数返回:', JSON.stringify(d));
        this.setData({
          noteCount: d.noteCount,
          todoCount: d.todoCount,
          activeTodoCount: d.activeTodoCount,
          weekNoteCount: d.weekNoteCount,
          weekTodoCount: d.weekTodoCount,
          weekDoneCount: d.weekDoneCount,
          starredCount: d.starredCount
        });
      })
      .catch(err => {
        console.error('[stats] 调用云函数失败:', err);
      });
  },

  goToNotes() {
    wx.switchTab({ url: '/pages/note/list' });
  },

  goToStarred() {
    // 通过存储标记告诉笔记列表页切换到收藏模式
    wx.setStorageSync('_pendingStarred', true);
    wx.switchTab({ url: '/pages/note/list' });
  },

  goToTodos() {
    wx.switchTab({ url: '/pages/todo/list' });
  },

  toggleTheme() {
    const newTheme = app.switchTheme();
    this.setData({ theme: newTheme });
    wx.showToast({ 
      title: newTheme === 'dark' ? '已切换深色模式' : '已切换浅色模式', 
      icon: 'none' 
    });
  },

  goToCalendar() {
    wx.navigateTo({ url: '/pages/calendar/calendar' });
  },

  goToDashboard() {
    wx.navigateTo({ url: '/pages/dashboard/dashboard' });
  },

  goToPomodoro() {
    wx.navigateTo({ url: '/pages/pomodoro/pomodoro' });
  },

  goToQuickTimer() {
    wx.navigateTo({ url: '/pages/quicktimer/quicktimer' });
  },

  goToEncrypt() {
    wx.navigateTo({ url: '/pages/encrypt/encrypt' });
  },

  goToTemplates() {
    wx.navigateTo({ url: '/pages/templates/templates' });
  },

  goToTrash() {
    wx.navigateTo({ url: '/pages/trash/trash' });
  },

  // ===== 新增功能入口 =====
  goToGoal() {
    wx.navigateTo({ url: '/pages/goal/goal' });
  },

  goToHeatmap() {
    wx.navigateTo({ url: '/pages/heatmap/heatmap' });
  },

  goToReview() {
    wx.navigateTo({ url: '/pages/review/review' });
  },

  goToWeeklyReport() {
    wx.navigateTo({ url: '/pages/weeklyreport/weeklyreport' });
  },

  goToAchievement() {
    wx.navigateTo({ url: '/pages/achievement/achievement' });
  },

  goToFolders() {
    wx.navigateTo({ url: '/pages/folders/folders' });
  },

  goToCleaner() {
    wx.navigateTo({ url: '/pages/cleaner/cleaner' });
  },

  goToSnippets() {
    wx.navigateTo({ url: '/pages/snippets/snippets' });
  },

  goToMoodCalendar() {
    wx.navigateTo({ url: '/pages/moodCalendar/moodCalendar' });
  },

  goToAnnualReview() {
    wx.navigateTo({ url: '/pages/annualReview/annualReview' });
  },

  goToTimeline() {
    wx.navigateTo({ url: '/pages/timeline/timeline' });
  },

  goToMyShares() {
    wx.navigateTo({ url: '/pages/myShares/myShares' });
  },

  goToWebClip() {
    wx.navigateTo({ url: '/pages/webclip/webclip' });
  },

  // 创建桌面快捷入口
  createShortcut() {
    wx.checkIsSupportSoterAuthentication({
      success: () => {
        // 使用分享卡片方式引导用户添加到桌面
        wx.showModal({
          title: '添加到桌面',
          content: '请点击右上角「···」菜单\n选择「添加到桌面」\n\n之后可在手机桌面一键打开奔云笔',
          showCancel: true,
          cancelText: '知道了',
          confirmText: '去添加',
          success: (res) => {
            if (res.confirm) {
              wx.showToast({ title: '请点击右上角菜单', icon: 'none', duration: 3000 });
            }
          }
        });
      },
      fail: () => {
        wx.showModal({
          title: '添加到桌面',
          content: '请点击右上角「···」菜单\n选择「添加到桌面」\n\n之后可在手机桌面一键打开奔云笔',
          showCancel: false,
          confirmText: '知道了'
        });
      }
    });
  },

  // 加载云存储容量
  loadStorage() {
    wx.cloud.callFunction({ name: 'getStorageInfo' })
      .then(res => {
        if (res.result && res.result.success) {
          const db = res.result.database;
          const usedMB = db.usedMB;
          const limitMB = 2048;
          const percent = Math.min(Math.ceil((usedMB / limitMB) * 100), 100);
          let usedText, warnColor = '';
          if (usedMB < 1) { usedText = '<1MB'; }
          else if (usedMB < 1024) { usedText = Math.round(usedMB) + 'MB'; }
          else { usedText = (usedMB / 1024).toFixed(1) + 'GB'; }
          if (percent >= 90) { warnColor = 'storage-danger'; }
          else if (percent >= 70) { warnColor = 'storage-warn'; }
          this.setData({
            storageUsedText: usedText,
            storageLimitText: '2GB',
            storagePercent: percent,
            storageWarnColor: warnColor
          });
          // 空间不足提示
          if (percent >= 90) {
            wx.showModal({
              title: '⚠️ 存储空间不足',
              content: `数据库已用 ${percent}%，接近 2GB 上限。建议清理旧笔记或导出备份数据。`,
              confirmText: '知道了',
              showCancel: false
            });
          }
        }
      }).catch(() => {});
  },

  showStorageDetail() {
    const { storageUsedText, storagePercent, noteCount, todoCount } = this.data;
    wx.showModal({
      title: '💾 云存储详情',
      content: `已使用：${storageUsedText} / 2GB (${storagePercent}%)\n\n笔记数：${noteCount} 篇\n待办数：${todoCount} 个\n\n免费版数据库上限 2GB，文件存储上限 5GB。`,
      showCancel: false,
      confirmText: '知道了'
    });
  },

  showAbout() {
    wx.showModal({
      title: '关于奔云笔',
      content: '奔云笔是一款简洁高效的笔记与待办管理小程序。\n\n支持笔记记录、待办清单、分类管理、日历视图、Markdown编辑、图片附件、标签系统、文件附件、笔记关联、番茄钟、私密笔记、模板库、数据统计、批量操作等功能。\n\n版本：1.0.0',
      showCancel: false,
      confirmText: '知道了'
    });
  },

  showPrivacy() {
    wx.showModal({
      title: '隐私政策',
      content: '奔云笔重视您的隐私。\n\n• 我们会获取您的微信唯一标识（openid）用于身份识别\n• 我们仅收集您的微信公开信息（昵称、头像）用于应用内展示\n• 您的笔记和待办数据存储在微信云开发平台，仅您本人可访问\n• 您随时可以在应用中导出或删除您的全部数据\n• 我们不会将您的数据分享给任何第三方\n• 退出登录后，本地缓存数据将被清除',
      showCancel: false,
      confirmText: '我知道了'
    });
  },

  logout() {
    wx.showModal({
      title: '退出登录',
      content: '确定要退出登录吗？退出后不影响已保存的数据。',
      confirmColor: '#E74C3C',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('openid');
          wx.removeStorageSync('userInfo');
          app.globalData.openid = '';
          app.globalData.userInfo = null;
          app.globalData.isLogin = false;

          this.setData({
            isLogin: false,
            userInfo: { nickName: '微信用户', avatarUrl: '' },
            openid: '',
            noteCount: 0,
            todoCount: 0,
            activeTodoCount: 0,
            weekNoteCount: 0,
            weekTodoCount: 0,
            weekDoneCount: 0
          });

          wx.showToast({ title: '已退出', icon: 'success' });
        }
      }
    });
  }
});
