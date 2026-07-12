const app = getApp();

Page({
  data: {
    theme: 'light',
    shareId: '',
    note: null,
    loading: true,
    error: ''
  },

  onLoad(options) {
    this.setData({ theme: app.globalData.theme || 'light' });
    // 支持多种参数来源
    let shareId = options.shareId || '';
    // scene 参数可能来自小程序码，需要解码
    if (!shareId && options.scene) {
      try { shareId = decodeURIComponent(options.scene); } catch(e) { shareId = options.scene; }
    }
    
    console.log('[publicNote] 收到shareId:', shareId);
    
    if (!shareId) {
      this.setData({ loading: false, error: '无效的分享链接' });
      return;
    }
    this.setData({ shareId: String(shareId).trim() });
    this.loadShare();
  },

  async loadShare() {
    try {
      const res = await wx.cloud.callFunction({
        name: 'publicShare',
        data: { action: 'get', shareId: this.data.shareId }
      });
      
      console.log('[publicNote] 云函数返回:', JSON.stringify(res.result));
      
      if (res.result && res.result.success) {
        const share = res.result.share;
        const note = {
          ...share,
          categoryLabel: this.getCategoryLabel(share.category),
          createdAtText: this.formatDate(share.createdAt),
          viewCount: (share.viewCount || 0)
        };
        this.setData({ note, loading: false });
      } else {
        const errMsg = (res.result && res.result.error) ? res.result.error : '分享不存在或已失效';
        console.warn('[publicNote] 获取失败:', errMsg);
        this.setData({ loading: false, error: errMsg });
      }
    } catch (e) {
      console.error('[publicNote] 异常:', e);
      this.setData({ loading: false, error: '加载失败，请检查网络连接' });
    }
  },

  getCategoryLabel(cat) {
    const map = { daily:'📔 日记', work:'💼 工作', study:'📚 学习', idea:'💡 灵感', other:'📝 其他' };
    return map[cat] || '📝 其他';
  },

  formatDate(d) {
    if (!d) return '';
    const date = new Date(d);
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  },

  onShareAppMessage() {
    return {
      title: (this.data.note ? this.data.note.title : '分享笔记') + ' - 奔云笔',
      path: '/pages/publicNote/publicNote?shareId=' + this.data.shareId
    };
  },

  copyLink() {
    const link = 'pages/publicNote/publicNote?shareId=' + this.data.shareId;
    wx.setClipboardData({ data: link, success: () => wx.showToast({ title: '链接已复制', icon: 'success' }) });
  }
});
