// 回收站页面
const app = getApp();
const dateUtil = require('../../utils/dateUtil');

Page({
  data: {
    trashItems: [],
    isLogin: false,
    theme: 'light'
  },

  onLoad() {
    const openid = wx.getStorageSync('openid');
    this.setData({
      isLogin: !!openid,
      theme: app.globalData.theme || 'light'
    });
    if (openid) this.loadTrash();
  },

  onShow() {
    const theme = app.globalData.theme || 'light';
    this.setData({ theme });
  },

  // 加载回收站数据
  loadTrash() {
    const db = wx.cloud.database();
    const now = new Date();
    db.collection('trash')
      .where({
        expireAt: db.command.gt(now)
      })
      .orderBy('deletedAt', 'desc')
      .get()
      .then(res => {
        const items = res.data.map(item => {
          const d = item.data || {};
          const deletedAt = item.deletedAt ? this.formatTime(item.deletedAt) : '';
          const expireAt = item.expireAt ? this.formatTime(item.expireAt) : '';
          const daysLeft = item.expireAt
            ? Math.ceil((new Date(item.expireAt) - now) / (1000 * 60 * 60 * 24))
            : 0;
          return {
            ...item,
            title: d.title || '无标题',
            preview: (d.content || d.remark || '').slice(0, 50),
            collection: item.originalCollection === 'notes' ? '📝 笔记' : '✅ 待办',
            deletedAtText: deletedAt,
            expireAtText: expireAt,
            daysLeft: daysLeft
          };
        });
        this.setData({ trashItems: items });
      })
      .catch(err => {
        // 集合不存在时静默处理，显示空列表
        if (err && err.errCode === -502005) {
          this.setData({ trashItems: [] });
          return;
        }
        console.error('加载回收站失败', err);
      });
  },

  // 恢复
  restoreItem(e) {
    const { id, origid, collection } = e.currentTarget.dataset;
    wx.showLoading({ title: '恢复中...' });
    const db = wx.cloud.database();

    db.collection('trash').doc(id).get()
      .then(res => {
        const trashData = res.data;
        const data = { ...trashData.data };
        delete data._id;
        delete data._openid;
        return db.collection(collection).add({ data });
      })
      .then(() => {
        return db.collection('trash').doc(id).remove();
      })
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: '已恢复', icon: 'success' });
        this.loadTrash();
      })
      .catch(err => {
        wx.hideLoading();
        console.error('恢复失败', err);
        wx.showToast({ title: '恢复失败', icon: 'none' });
      });
  },

  // 彻底删除
  deleteForever(e) {
    const { id } = e.currentTarget.dataset;
    wx.showModal({
      title: '彻底删除',
      content: '彻底删除后将无法恢复，确定继续？',
      confirmColor: '#E74C3C',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });
          const db = wx.cloud.database();
          db.collection('trash').doc(id).remove()
            .then(() => {
              wx.hideLoading();
              wx.showToast({ title: '已彻底删除', icon: 'success' });
              this.loadTrash();
            })
            .catch(err => {
              wx.hideLoading();
              console.error('删除失败', err);
            });
        }
      }
    });
  },

  // 清空回收站
  clearAll() {
    if (this.data.trashItems.length === 0) return;
    wx.showModal({
      title: '清空回收站',
      content: `确定要清空回收站吗？共 ${this.data.trashItems.length} 条数据将被永久删除，不可恢复。`,
      confirmColor: '#E74C3C',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '清空中...' });
          const db = wx.cloud.database();
          const promises = this.data.trashItems.map(item =>
            db.collection('trash').doc(item._id).remove()
          );
          Promise.all(promises)
            .then(() => {
              wx.hideLoading();
              wx.showToast({ title: '已清空', icon: 'success' });
              this.loadTrash();
            })
            .catch(err => {
              wx.hideLoading();
              console.error('清空失败', err);
            });
        }
      }
    });
  },

  formatTime(date) {
    return dateUtil.dateTimeCN(date);
  },
});
