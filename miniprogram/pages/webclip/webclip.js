const app = getApp();
const db = wx.cloud.database();
const dateUtil = require('../../utils/dateUtil');

Page({
  data: {
    clips: [],
    loading: true,
    deletingId: null,
    theme: 'light',
    isLogin: false
  },

  onShow() {
    const openid = wx.getStorageSync('openid');
    const theme = app.globalData.theme || 'light';
    this.setData({ isLogin: !!openid, theme });
    
    // 检查是否有待保存的剪藏数据（从分享进入时缓存在 globalData）
    if (app.globalData.pendingClip) {
      this.savePendingClip(app.globalData.pendingClip);
      app.globalData.pendingClip = null;
    }

    this.loadClips();
  },

  // 加载剪藏列表（分页突破20条限制，最多加载200条）
  loadClips() {
    this.setData({ loading: true });
    const openid = wx.getStorageSync('openid');
    if (!openid) {
      this.setData({ clips: [], loading: false });
      return;
    }
    const _this = this;
    const MAX_CLIPS = 200; // 上限防止数据量过大导致性能问题
    const fetchAll = () => new Promise((resolve, reject) => {
      const all = [];
      const pageSize = 20;
      const ref = db.collection('webclips').where({ _openid: openid }).orderBy('createdAt', 'desc');
      const fetchPage = (skip) => {
        if (all.length >= MAX_CLIPS) { resolve(all); return; }
        ref.skip(skip).limit(pageSize).get()
          .then(res => {
            if (!res.data || res.data.length === 0) { resolve(all); return; }
            all.push(...res.data);
            if (res.data.length < pageSize || all.length >= MAX_CLIPS) { resolve(all); return; }
            fetchPage(skip + pageSize);
          })
          .catch(reject);
      };
      fetchPage(0);
    });

    fetchAll()
      .then(list => {
        list.forEach(item => {
          item.timeStr = this.formatTime(item.createdAt);
        });
        _this.setData({ clips: list, loading: false });
      })
      .catch(err => {
        console.error('[webclip] 加载失败:', err);
        _this.setData({ loading: false });
      });
  },

  formatTime(date) {
    return dateUtil.relativeTime(date);
  },

  // 手动添加剪藏（输入链接）
  addClip() {
    wx.getClipboardData({
      success: (res) => {
        const clipUrl = res.data && res.data.trim();
        
        wx.showModal({
          title: '📎 添加网页剪藏',
          editable: true,
          placeholderText: '粘贴或输入网址',
          content: (clipUrl && this.isUrl(clipUrl)) ? clipUrl : '',
          confirmText: '保存',
          success: async (modalRes) => {
            if (!modalRes.confirm || !modalRes.content || !modalRes.content.trim()) return;
            
            const url = modalRes.content.trim();
            if (!this.isUrl(url)) {
              wx.showToast({ title: '请输入有效网址', icon: 'none' });
              return;
            }

            await this.doSaveClip({ url, title: '', source: 'manual' });
          }
        });
      },
      fail: () => {
        wx.showModal({
          title: '📎 添加网页剪藏',
          editable: true,
          placeholderText: '请输入网址',
          confirmText: '保存',
          success: async (modalRes) => {
            if (!modalRes.confirm || !modalRes.content || !modalRes.content.trim()) return;
            const url = modalRes.content.trim();
            if (!this.isUrl(url)) {
              wx.showToast({ title: '请输入有效网址', icon: 'none' });
              return;
            }
            await this.doSaveClip({ url, title: '', source: 'manual' });
          }
        });
      }
    });
  },

  // 判断是否为URL（兼容无协议头的域名输入，纯正则校验避免兼容性问题）
  isUrl(str) {
    if (!str || typeof str !== 'string') return false;
    // 无协议头时自动补全再校验
    if (!/^https?:\/\//i.test(str)) {
      str = 'https://' + str;
    }
    // 匹配 http(s)://域名.后缀[/路径] 的格式
    return /^https?:\/\/[^\s/$.?#]+\.[^\s]+$/i.test(str);
  },

  // 从 URL 提取标题（简化处理：取域名+路径）
  extractTitle(url) {
    try {
      const normalized = this.normalizeUrl(url);
      const u = new URL(normalized);
      return u.hostname + u.pathname.replace(/\/$/, '') || url;
    } catch(e) {
      return url;
    }
  },

  // 标准化 URL（自动补全协议）
  normalizeUrl(str) {
    if (!str || typeof str !== 'string') return str;
    if (!/^https?:\/\//i.test(str)) {
      return 'https://' + str;
    }
    return str;
  },

  // 执行保存到云数据库
  async doSaveClip(data) {
    const openid = wx.getStorageSync('openid');
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '保存中...' });
    try {
      const normalizedUrl = this.normalizeUrl(data.url);
      const rawTitle = data.title || this.extractTitle(normalizedUrl);
      // 标题长度限制 + 去除特殊字符，防止存储异常
      const title = rawTitle.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').slice(0, 200);
      
      await db.collection('webclips').add({
        data: {
          url: normalizedUrl,
          title: title,
          source: data.source || 'share', // share | manual | forward
          createdAt: db.serverDate(),
          read: false
        }
      });

      wx.hideLoading();
      wx.showToast({ title: '已剪藏 ✂️', icon: 'success' });
      this.loadClips();
    } catch(err) {
      wx.hideLoading();
      console.error('[webclip] 保存失败:', err);
      wx.showToast({ title: '保存失败，请重试', icon: 'none' });
    }
  },

  // 保存待处理的剪藏（从分享进入）
  savePendingClip(clipData) {
    this.doSaveClip(clipData);
  },

  // 打开剪藏链接
  openClip(e) {
    const url = e.currentTarget.dataset.url;
    const id = e.currentTarget.dataset.id;
    if (!url) return;

    wx.showModal({
      title: '打开链接',
      content: '将在外部浏览器中打开此网页',
      confirmText: '打开',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          this.markAsRead(id);
          this.openExternalUrl(url);
        }
      }
    });
  },

  // 打开外部链接（复制剪贴板引导用户在浏览器打开）
  openExternalUrl(url) {
    wx.setClipboardData({
      data: url,
      success: () => {
        wx.showModal({
          title: '链接已复制',
          content: '即将在外部浏览器中打开，点击下方按钮前往',
          confirmText: '打开浏览器',
          cancelText: '稍后',
          success: (res) => {
            if (res.confirm) {
              wx.showToast({ title: '已复制，请粘贴到浏览器中打开', icon: 'none', duration: 2000 });
            }
          }
        });
      },
      fail: () => {
        wx.showToast({ title: '请手动复制链接到浏览器打开', icon: 'none', duration: 2000 });
      }
    });
  },

  // 标记为已读（校验归属）
  markAsRead(id) {
    if (!id) return;
    const openid = wx.getStorageSync('openid');
    db.collection('webclips').doc(id).get().then(res => {
      if (res.data && res.data._openid === openid) {
        return db.collection('webclips').doc(id).update({ data: { read: true } });
      }
    }).catch(() => {});
  },

  // 复制链接
  copyLink(e) {
    const url = e.currentTarget.dataset.url;
    if (!url) return;
    wx.setClipboardData({
      data: url,
      success: () => wx.showToast({ title: '链接已复制', icon: 'success' })
    });
  },

  // 删除剪藏（校验归属）
  deleteClip(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    if (this.data.deletingId === id) return;

    wx.showModal({
      title: '删除剪藏',
      content: '确定删除该条剪藏？',
      confirmColor: '#E74C3C',
      confirmText: '删除',
      success: async (res) => {
        if (!res.confirm) return;
        this.setData({ deletingId: id });
        
        try {
          const openid = wx.getStorageSync('openid');
          // 先校验归属，再执行删除
          const doc = await db.collection('webclips').doc(id).get();
          if (!doc.data || doc.data._openid !== openid) {
            throw new Error('无权操作');
          }
          await db.collection('webclips').doc(id).remove();
          wx.showToast({ title: '已删除', icon: 'success' });
          this.setData({ deletingId: null });
          this.loadClips();
        } catch(err) {
          console.error('[webclip] 删除失败:', err);
          this.setData({ deletingId: null });
          wx.showToast({ title: err.message === '无权操作' ? '无权限操作' : '删除失败', icon: 'none' });
        }
      }
    });
  },

  // 转存为笔记（校验归属）
  saveToNote(e) {
    const item = e.currentTarget.dataset.item;
    if (!item) return;

    const openid = wx.getStorageSync('openid');
    if (!openid || item._openid !== openid) {
      wx.showToast({ title: '无权限操作', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '转存为笔记',
      content: `将「${item.title || item.url}」保存为新笔记？\n\n笔记内容将包含链接和标题。`,
      confirmText: '转存',
      success: async (res) => {
        if (!res.confirm) return;

        wx.showLoading({ title: '转存中...' });
        try {
          const safeTitle = (item.title || '网页剪藏').slice(0, 100);
          const noteContent = `## ${safeTitle}\n\n🔗 [点击查看原文](${item.url})\n\n> 剪藏来源：${item.source === 'manual' ? '手动添加' : '分享'} | 剪藏时间：${dateUtil.datePath(new Date())}`;
          
          await db.collection('notes').add({
            data: {
              title: safeTitle,
              content: noteContent,
              category: 'other',
              tags: ['剪藏'],
              starred: false,
              isPinned: false,
              images: [],
              attachments: [],
              createdAt: db.serverDate(),
              updatedAt: db.serverDate()
            }
          });

          wx.hideLoading();
          wx.showToast({ title: '已转存为笔记 ✨', icon: 'success' });
        } catch(err) {
          wx.hideLoading();
          console.error('[webclip] 转存失败:', err);
          wx.showToast({ title: '转存失败', icon: 'none' });
        }
      }
    });
  },

  // 长按操作菜单
  onLongPress(e) {
    const item = e.currentTarget.dataset.item;
    if (!item) return;

    wx.showActionSheet({
      itemList: ['复制链接', '转存为笔记', '删除'],
      success: (res) => {
        switch(res.tapIndex) {
          case 0: this.copyLink({ currentTarget: { dataset: { url: item.url } } }); break;
          case 1: this.saveToNote({ currentTarget: { dataset: { item } } }); break;
          case 2: this.deleteClip({ currentTarget: { dataset: { id: item._id } } }); break;
        }
      }
    });
  },

  // 跳转到接收分享页面
  goReceiveShare() {
    wx.navigateTo({ url: '/pages/receiveShare/receiveShare' });
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadClips();
    wx.stopPullDownRefresh();
  }
});
