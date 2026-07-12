const app = getApp();

Page({
  data: {
    shares: [],
    loading: true,
    deletingId: null // 正在删除的分享ID，防止重复点击
  },
  onShow() { this.loadShares(); },
  async loadShares() {
    this.setData({ loading: true });
    try {
      const res = await wx.cloud.callFunction({
        name: 'publicShare',
        data: { action: 'myList' }
      });
      if (res.result && res.result.success) {
        this.setData({ shares: res.result.list || [], loading: false });
      } else {
        console.warn('[myShares] 加载失败:', res.result);
        this.setData({ loading: false });
      }
    } catch (e) {
      console.error('[myShares] 异常:', e);
      this.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },
  copyShareLink(e) {
    const shareId = e.currentTarget.dataset && e.currentTarget.dataset.shareid;
    if (!shareId) {
      wx.showToast({ title: '分享ID缺失', icon: 'none' });
      return;
    }
    const link = '/pages/publicNote/publicNote?shareId=' + shareId;
    wx.setClipboardData({ data: link, success: () => wx.showToast({ title: '链接已复制', icon: 'success' }) });
  },
  deleteShare(e) {
    const shareId = e.currentTarget.dataset && e.currentTarget.dataset.shareid;
    if (!shareId) {
      wx.showToast({ title: '分享ID缺失', icon: 'none' });
      return;
    }
    // 防止重复点击
    if (this.data.deletingId === shareId) return;
    
    wx.showModal({
      title: '删除分享',
      content: '确定删除该分享链接？删除后无法恢复。',
      confirmColor: '#E74C3C',
      confirmText: '删除',
      success: async (res) => {
        if (!res.confirm) return;
        this.setData({ deletingId: shareId });
        try {
          const delRes = await wx.cloud.callFunction({
            name: 'publicShare',
            data: { action: 'delete', shareId: shareId }
          });
          console.log('[myShares] 删除结果:', delRes.result);
          wx.showToast({ title: '已删除', icon: 'success' });
          this.setData({ deletingId: null });
          this.loadShares();
        } catch (e) {
          console.error('[myShares] 删除异常:', e);
          this.setData({ deletingId: null });
          wx.showToast({ title: '删除失败: ' + (e.message || '未知错误'), icon: 'none', duration: 3000 });
        }
      }
    });
  },
  previewShare(e) {
    const shareId = e.currentTarget.dataset && e.currentTarget.dataset.shareid;
    if (!shareId) {
      wx.showToast({ title: '无效的分享', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/publicNote/publicNote?shareId=' + shareId });
  }
});
