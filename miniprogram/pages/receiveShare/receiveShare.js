const app = getApp();
const db = wx.cloud.database();

Page({
  data: {
    receivedData: null,
    theme: 'light',
    isLogin: false,
    saving: false,
    saved: false
  },

  onLoad(options) {
    const openid = wx.getStorageSync('openid');
    const theme = app.globalData.theme || 'light';
    this.setData({ isLogin: !!openid, theme });

    // 从 globalData 获取分享数据（app.js onLaunch 时已解析）
    if (app.globalData.pendingClip) {
      const clip = app.globalData.pendingClip;
      this.setData({ receivedData: clip });
      app.globalData.pendingClip = null;
      console.log('[receiveShare] 收到分享数据:', JSON.stringify(clip));
    }

    // 也检查页面参数（直接通过链接进入时）
    if (!this.data.receivedData && options) {
      this.parseOptions(options);
    }
  },

  // 解析页面参数中的分享数据
  parseOptions(options) {
    let clipData = null;

    try {
      if (options.url) {
        clipData = {
          url: decodeURIComponent(options.url),
          title: options.title ? decodeURIComponent(options.title) : '',
          source: 'share'
        };
      }
    } catch(e) {
      console.error('[receiveShare] 解析参数失败:', e);
      return; // 解析失败则不显示，防止崩溃
    }

    if (clipData && clipData.url && app.isValidUrl(clipData.url)) {
      this.setData({ receivedData: clipData });
    }
  },

  onShow() {
    const theme = app.globalData.theme || 'light';
    this.setData({ theme });
  },

  // 保存剪藏到数据库
  async saveClip() {
    const data = this.data.receivedData;
    if (!data) return;

    // 防御性二次校验：确保 URL 有效且长度合理
    if (data.url && !app.isValidUrl(data.url)) {
      wx.showToast({ title: '无效的链接，无法保存', icon: 'none' });
      return;
    }
    if (data.url && data.url.length > 2048) {
      wx.showToast({ title: '链接过长，无法保存', icon: 'none' });
      return;
    }

    const openid = wx.getStorageSync('openid');
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    if (this.data.saving || this.data.saved) return;
    this.setData({ saving: true });

    wx.showLoading({ title: '保存中...' });
    try {
      // 标准化 URL
      let url = data.url.trim();
      if (!/^https?:\/\//i.test(url)) {
        url = 'https://' + url;
      }

      // 提取/清理标题
      let title = data.title || '';
      if (!title) {
        try {
          const u = new URL(url);
          title = u.hostname + u.pathname.replace(/\/$/, '');
        } catch(e) { title = url; }
      }
      title = title.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').slice(0, 200);

      await db.collection('webclips').add({
        data: {
          url: url,
          title: title,
          source: data.source || 'share',
          createdAt: db.serverDate(),
          read: false
        }
      });

      wx.hideLoading();
      this.setData({ saving: false, saved: true });
      wx.showToast({ title: '已保存到剪藏 ✂️', icon: 'success' });
    } catch(err) {
      wx.hideLoading();
      console.error('[receiveShare] 保存失败:', err);
      this.setData({ saving: false });
      wx.showToast({ title: '保存失败，请重试', icon: 'none' });
    }
  },

  // 保存并查看剪藏列表
  async saveAndView() {
    await this.saveClip();
    if (this.data.saved) {
      setTimeout(() => {
        wx.navigateTo({ url: '/pages/webclip/webclip' });
      }, 800);
    }
  },

  // 放弃（返回上一页）
  goBack() {
    wx.navigateBack({ fail: () => {
      wx.switchTab({ url: '/pages/note/list' });
    }});
  },

  // 复制链接到剪贴板
  copyUrl() {
    const url = this.data.receivedData?.url;
    if (!url) return;
    // 复制前再次校验，防止恶意内容进入剪贴板
    if (!app.isValidUrl(url)) {
      wx.showToast({ title: '链接格式异常', icon: 'none' });
      return;
    }
    wx.setClipboardData({
      data: url,
      success: () => wx.showToast({ title: '链接已复制', icon: 'success' })
    });
  },

  // 下拉刷新（重新检测分享数据）
  onPullDownRefresh() {
    if (app.globalData.pendingClip) {
      this.setData({
        receivedData: app.globalData.pendingClip,
        saved: false,
        saving: false
      });
      app.globalData.pendingClip = null;
    }
    wx.stopPullDownRefresh();
  }
});
