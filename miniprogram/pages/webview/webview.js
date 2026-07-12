Page({
  data: {
    url: ''
  },
  onLoad(options) {
    // 安全校验：只允许 http/https 协议
    const rawUrl = options.url || '';
    if (!/^https?:\/\//i.test(rawUrl)) {
      wx.showToast({ title: '无效链接', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1000);
      return;
    }
    this.setData({ url: decodeURIComponent(rawUrl) });
  }
});