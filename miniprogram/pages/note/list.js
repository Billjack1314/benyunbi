// 笔记列表页
const app = getApp();
const { shareNote } = require('../../utils/shareCard');
const { loadCustomize, loadCustomizePos, saveCustomizePos, BG_PRESETS } = require('../../utils/customize');
const dateUtil = require('../../utils/dateUtil');

// 笔记分类配置
const NOTE_CATEGORIES = [
  { key: 'all', label: '全部', color: '#666' },
  { key: 'daily', label: '📔 日记', color: '#4A90D9' },
  { key: 'work', label: '💼 工作', color: '#27AE60' },
  { key: 'study', label: '📚 学习', color: '#F39C12' },
  { key: 'idea', label: '💡 其他', color: '#E74C3C' },
  { key: 'other', label: '🌿 生活', color: '#95A5A6' }
];

Page({
  data: {
    notes: [],
    filteredNotes: [],
    isLogin: false,
    showSearch: false,
    searchKeyword: '',
    searchHistory: [],  // 搜索历史（最多10条）
    searchResultCount: 0,  // 搜索结果数
    currentCategory: 'all',
    categories: NOTE_CATEGORIES,
    customCategories: [],
    syncing: false,
    lastSyncTime: '',
    _logining: false,
    // 标签筛选
    allTags: [],
    currentTag: '',
    filterMode: 'category', // category | tag | starred
    navTitle: '我的笔记',
    viewMode: 'card', // card | compact
    noteCount: 0, // 来自云函数的精确总数
    // 排序
    sortMode: 'created_desc', // created_desc | created_asc | updated_desc
    sortModes: [
      { key: 'created_desc', label: '最新', icon: '↓' },
      { key: 'created_asc',  label: '最早', icon: '↑' },
      { key: 'updated_desc', label: '最近更新', icon: '↓' }
    ],
    // 批量操作
    isBatchMode: false,
    selectedIds: {},
    selectedCount: 0,
    batchActionType: '', // delete | category | tag
    showBatchCategory: false,
    showBatchTag: false,
    batchTagInput: '',
  },

  // ===== 个性化设置 =====
  _customizeData: null,

  showCustomize() {
    if (!this.data._customizeData) this._customizeData = loadCustomize();
    const d = this.data;
    Object.assign(d, this._customizeData);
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

  onLoad() {
    const pos = loadCustomizePos();
    this.setData({ 
      isLogin: app.globalData.isLogin,
      customizeX: pos.x, customizeY: pos.y
    });
    // 强制设置导航栏颜色（与待办清单一致）
    wx.setNavigationBarColor({
      frontColor: '#ffffff',
      backgroundColor: '#2D8B7A'
    });
  },

  onShow() {
    if (this.data._logining) return;

    const openid = wx.getStorageSync('openid');
    if (openid) {
      app.globalData.openid = openid;
      app.globalData.isLogin = true;
    }
    const loginStatus = !!openid;
    // 加载自定义分类
    const customCategories = wx.getStorageSync('customNoteCategories') || [];
    const allCategories = NOTE_CATEGORIES.concat(
      customCategories.map(c => ({ key: c.key, label: c.label, color: '#8E44AD' }))
    );

    // 检查是否从「收藏笔记」入口进入
    const pendingStarred = wx.getStorageSync('_pendingStarred');
    if (pendingStarred) {
      wx.removeStorageSync('_pendingStarred');
    }
    const inStarred = !!pendingStarred;
    // 恢复视图模式
    const savedViewMode = wx.getStorageSync('noteViewMode') || 'card';
    this.setData({ 
      isLogin: loginStatus,
      theme: app.globalData.theme || 'light',
      customCategories: customCategories,
      categories: allCategories,
      // 每次进入重置筛选（除非来自收藏入口）
      filterMode: inStarred ? 'starred' : 'category',
      currentCategory: 'all',
      currentTag: '',
      searchKeyword: '',
      navTitle: inStarred ? '收藏笔记' : '我的笔记',
      viewMode: savedViewMode
    });
    this.setNavTitle(inStarred ? '收藏笔记' : '我的笔记');
    if (loginStatus) {
      this.setData(loadCustomize());
      this.loadNotes();
    }
  },

  goToMine() {
    this.setData({ _logining: true });
    wx.showLoading({ title: '登录中...' });
    app.wxLogin()
      .then(() => {
        wx.hideLoading();
        const openid = app.globalData.openid || wx.getStorageSync('openid');
        this.setData({ isLogin: !!openid, _logining: false });
        if (openid) {
          this.loadNotes();
          setTimeout(() => { wx.showToast({ title: '登录成功', icon: 'success' }); }, 300);
        } else {
          wx.showToast({ title: '登录异常', icon: 'none' });
        }
      })
      .catch(err => {
        wx.hideLoading();
        this.setData({ _logining: false });
        console.error('登录失败', err);
        const errMsg = err && err.message ? err.message : '未知错误';
        wx.showModal({
          title: '登录失败', content: errMsg + '\n\n请前往「我的」页面手动登录',
          confirmText: '前往',
          success(res) { if (res.confirm) wx.switchTab({ url: '/pages/mine/mine' }); }
        });
      });
  },

  // 分页拉取全部记录（突破客户端 20 条限制）
  fetchAll(collectionRef) {
    return new Promise((resolve, reject) => {
      const all = [];
      const pageSize = 20; // 客户端硬限制：每次最多返回 20 条
      const fetchPage = (skip) => {
        collectionRef.skip(skip).limit(pageSize).get()
          .then(res => {
            if (!res.data || res.data.length === 0) { resolve(all); return; }
            all.push(...res.data);
            if (res.data.length < pageSize) { resolve(all); return; }
            fetchPage(skip + pageSize);
          })
          .catch(reject);
      };
      fetchPage(0);
    });
  },

  // 加载笔记列表
  loadNotes() {
    this.setData({ syncing: true });
    wx.showNavigationBarLoading();
    const db = wx.cloud.database();

    Promise.all([
      this.fetchAll(db.collection('notes').orderBy('createdAt', 'desc')),
      this.fetchAll(db.collection('trash').field({ originalId: true, originalCollection: true }))
    ]).then(([allNotes, allTrash]) => {
      wx.hideNavigationBarLoading();

      console.log('[note/list] 全部加载: 笔记=', allNotes.length, '回收站=', allTrash.length);

      // 排除已进回收站的
      const trashedIds = new Set();
      allTrash.forEach(t => { if (t.originalCollection === 'notes') trashedIds.add(t.originalId); });

      const cleanData = allNotes.filter(n => !trashedIds.has(n._id));
      const notes = cleanData.map(item => ({
          ...item,
          category: item.category || 'other',
          starred: item.starred || false,
          isPinned: item.isPinned || false,
          images: item.images || [],
          tags: item.tags || [],
          attachments: item.attachments || [],
          createdAtText: this.formatTime(item.createdAt),
          updatedAtText: item.updatedAt ? this.formatTime(item.updatedAt) : ''
        }));
        // 收集所有标签
        const allTags = [];
        const tagSet = new Set();
        notes.forEach(n => {
          (n.tags || []).forEach(t => {
            if (!tagSet.has(t)) { tagSet.add(t); allTags.push(t); }
          });
        });
        this.setData({
          notes,
          allTags,
          syncing: false,
          lastSyncTime: this.formatSyncTime()
        }, () => { 
          this.applyFilters(); 
        });

        // 从云函数获取精确总数（与「我的」页面对齐）
        wx.cloud.callFunction({ name: 'getStats' })
          .then(res => {
            if (res.result && res.result.success) {
              this.setData({ noteCount: res.result.noteCount });
            }
          })
          .catch(() => {});
      })
      .catch(err => {
        wx.hideNavigationBarLoading();
        console.error('加载笔记失败', err);
        this.setData({ syncing: false });
      });
  },

  manualSync() {
    if (this.data.syncing) return;
    wx.showToast({ title: '同步中...', icon: 'loading', duration: 800 });
    this.loadNotes();
  },

  formatSyncTime() {
    const d = new Date();
    return this.padZero(d.getHours()) + ':' + this.padZero(d.getMinutes()) + ':' + this.padZero(d.getSeconds());
  },

  applyFilters() {
    let filtered = this.data.notes;
    const { currentCategory, searchKeyword, currentTag, filterMode } = this.data;

    if (filterMode === 'starred') {
      filtered = filtered.filter(n => n.starred === true);
    } else if (filterMode === 'category' && currentCategory !== 'all') {
      filtered = filtered.filter(n => n.category === currentCategory);
    }

    if (filterMode === 'tag' && currentTag) {
      filtered = filtered.filter(n => (n.tags || []).includes(currentTag));
    }

    if (searchKeyword.trim()) {
      const kw = searchKeyword.trim().toLowerCase();
      filtered = filtered.filter(n => {
        const title = (n.title || '').toLowerCase();
        const content = (n.content || '').toLowerCase();
        const tagMatch = (n.tags || []).some(t => t.toLowerCase().includes(kw));
        return title.indexOf(kw) !== -1 || content.indexOf(kw) !== -1 || tagMatch;
      });
      
      // 记录搜索历史（去重，最多10条）
      if (kw.length >= 1 && kw.length <= 30) {
        let history = wx.getStorageSync('note_search_history') || [];
        history = history.filter(h => h !== kw);
        history.unshift(kw);
        if (history.length > 10) history = history.slice(0, 10);
        wx.setStorageSync('note_search_history', history);
        this.setData({ searchHistory: history });
      }
    }

    // 排序：置顶优先 → 按 sortMode 排序
    if (filterMode !== 'starred') {
      const { sortMode } = this.data;
      filtered.sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        let va, vb;
        if (sortMode === 'created_asc') {
          return new Date(a.createdAt) - new Date(b.createdAt);
        } else if (sortMode === 'updated_desc') {
          va = a.updatedAt ? new Date(a.updatedAt) : new Date(a.createdAt);
          vb = b.updatedAt ? new Date(b.updatedAt) : new Date(b.createdAt);
          return vb - va;
        }
        // 默认 created_desc
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
    }

    this.setData({ 
      filteredNotes: filtered,
      searchResultCount: filtered.length 
    });
  },

  switchCategory(e) {
    const category = e.currentTarget.dataset.category;
    this.setData({ currentCategory: category, filterMode: 'category', currentTag: '', navTitle: '我的笔记' }, () => { this.applyFilters(); });
    this.setNavTitle('我的笔记');
  },

  switchTag(e) {
    const tag = e.currentTarget.dataset.tag;
    if (this.data.currentTag === tag) {
      this.setData({ currentTag: '', filterMode: 'category', navTitle: '我的笔记' }, () => { this.applyFilters(); });
      this.setNavTitle('我的笔记');
    } else {
      this.setData({ currentTag: tag, filterMode: 'tag', currentCategory: 'all' }, () => { this.applyFilters(); });
    }
  },

  switchSort(e) {
    const mode = e.currentTarget.dataset.mode;
    if (mode === this.data.sortMode) return;
    this.setData({ sortMode: mode }, () => { this.applyFilters(); });
  },

  switchStarred() {
    if (this.data.filterMode === 'starred') {
      this.exitStarred();
    } else {
      this.setData({ filterMode: 'starred', currentCategory: 'all', currentTag: '', navTitle: '收藏笔记' }, () => { this.applyFilters(); });
      this.setNavTitle('收藏笔记');
    }
  },

  // 退出收藏模式，回到全部笔记
  exitStarred() {
    this.setData({ filterMode: 'category', currentCategory: 'all', currentTag: '', navTitle: '我的笔记' }, () => { this.applyFilters(); });
    this.setNavTitle('我的笔记');
  },

  setNavTitle(title) {
    wx.setNavigationBarTitle({ title });
  },

  toggleStar(e) {
    const { id, starred } = e.currentTarget.dataset;
    const newStarred = !starred;
    const db = wx.cloud.database();
    // 更新本地数据
    const notes = this.data.notes.map(n => n._id === id ? { ...n, starred: newStarred } : n);
    this.setData({ notes }, () => { this.applyFilters(); });
    // 异步写数据库
    db.collection('notes').doc(id).update({
      data: { starred: newStarred, updatedAt: db.serverDate() }
    }).catch(() => {
      // 回滚
      const notes = this.data.notes.map(n => n._id === id ? { ...n, starred: !newStarred } : n);
      this.setData({ notes }, () => { this.applyFilters(); });
    });
    wx.showToast({ title: newStarred ? '已收藏' : '已取消收藏', icon: 'success', duration: 800 });
  },

  togglePin(e) {
    const { id, pinned } = e.currentTarget.dataset;
    const newPinned = !pinned;
    const db = wx.cloud.database();
    const notes = this.data.notes.map(n => n._id === id ? { ...n, isPinned: newPinned } : n);
    this.setData({ notes }, () => { this.applyFilters(); });
    db.collection('notes').doc(id).update({
      data: { isPinned: newPinned, updatedAt: db.serverDate() }
    }).catch(() => {
      const notes = this.data.notes.map(n => n._id === id ? { ...n, isPinned: !newPinned } : n);
      this.setData({ notes }, () => { this.applyFilters(); });
    });
    wx.showToast({ title: newPinned ? '已置顶 📌' : '已取消置顶', icon: 'success', duration: 800 });
  },

  toggleSearch() {
    const showSearch = !this.data.showSearch;
    this.setData({ 
      showSearch, 
      searchKeyword: '', 
      searchResultCount: 0
    }, () => {
      if (!showSearch) this.applyFilters();
      // 加载搜索历史
      if (showSearch) {
        const history = wx.getStorageSync('note_search_history') || [];
        this.setData({ searchHistory: history });
      }
    });
  },

  onSearchInput(e) {
    const val = e.detail.value;
    this.setData({ searchKeyword: val }, () => { this.applyFilters(); });
  },

  clearSearch() {
    this.setData({ searchKeyword: '', searchResultCount: 0 }, () => { this.applyFilters(); });
  },

  // 从历史中选择
  pickHistoryItem(e) {
    const keyword = e.currentTarget.dataset.keyword;
    this.setData({ searchKeyword: keyword }, () => { this.applyFilters(); });
  },

  // 清空搜索历史
  clearHistory() {
    wx.removeStorageSync('note_search_history');
    this.setData({ searchHistory: [] });
    wx.showToast({ title: '已清空', icon: 'none' });
  },

  toggleViewMode() {
    const newMode = this.data.viewMode === 'card' ? 'compact' : 'card';
    this.setData({ viewMode: newMode });
    wx.setStorageSync('noteViewMode', newMode);
  },

  formatTime(date) {
    return dateUtil.smartTime(date);
  },

  padZero(num) { return dateUtil.pad(num); },

  addNote() {
    if (!wx.getStorageSync('openid')) {
      wx.showToast({ title: '请先在「我的」页面登录', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/note/edit' });
  },

  goDetail(e) {
    const { id, title, content } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/note/edit?id=${id}&title=${encodeURIComponent(title)}&content=${encodeURIComponent(content)}`
    });
  },

  // 删除笔记（回收站不存在时降级为直接删除）
  deleteNote(e) {
    const { id, title } = e.currentTarget.dataset;
    const name = title || '无标题';
    wx.showModal({
      title: '删除笔记',
      content: `确定要删除「${name}」吗？`,
      confirmColor: '#E74C3C',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });
          const db = wx.cloud.database();
          db.collection('notes').doc(id).get()
            .then(res => {
              return db.collection('trash').add({
                data: {
                  originalId: id,
                  originalCollection: 'notes',
                  data: res.data,
                  deletedAt: db.serverDate(),
                  expireAt: new Date(Date.now() + 30 * 24 * 3600 * 1000)
                }
              });
            })
            .then(() => {
              return db.collection('notes').doc(id).remove();
            })
            .then(() => {
              // 二次确认：再查一次确保真的删掉了
              return db.collection('notes').doc(id).get().then(() => {
                console.warn('[deleteNote] remove 返回成功但文档仍存在，重试删除', id);
                return db.collection('notes').doc(id).remove();
              }).catch(() => { /* get 失败=文档已不存在，删除成功 */ });
            })
            .then(() => {
              wx.hideLoading();
              wx.showToast({ title: '已移入回收站', icon: 'success' });
              this.loadNotes();
            })
            .catch(err => {
              console.error('[deleteNote] 删除失败:', id, err);
              if (err && err.errCode === -502005) {
                db.collection('notes').doc(id).remove()
                  .then(() => {
                    wx.hideLoading();
                    wx.showToast({ title: '已删除', icon: 'success' });
                    this.loadNotes();
                  })
                  .catch(err2 => {
                    wx.hideLoading();
                    console.error('[deleteNote] 降级删除也失败', err2);
                    wx.showToast({ title: '删除失败，请重试', icon: 'none' });
                  });
                return;
              }
              wx.hideLoading();
              wx.showToast({ title: '删除失败，请重试', icon: 'none' });
            });
        }
      }
    });
  },

  // 阻止事件冒泡的空方法
  noop() {},

  onPullDownRefresh() {
    this.loadNotes();
    wx.stopPullDownRefresh();
  },

  // ===== 分享笔记功能 =====
  shareNote(e) {
    const note = e.currentTarget.dataset.note;
    if (!note) return;
    
    wx.showLoading({ title: '生成分享卡片...' });
    shareNote(note, 'note')
      .then(shareData => {
        wx.hideLoading();
        // 调用微信分享
        wx.shareAppMessage && wx.shareAppMessage(shareData);
        
        // 兼容：使用 canvasToTempFilePath 后手动触发分享
        // 实际上在小程序中需要通过 button open-type="share" 触发
        this.setData({
          _shareTempPath: shareData.imageUrl,
          _shareTitle: shareData.title,
          _sharePath: shareData.path
        });
        
        wx.showToast({ 
          title: '请点击右上角菜单分享', 
          icon: 'none',
          duration: 2000
        });
      })
      .catch(err => {
        wx.hideLoading();
        console.error('生成分享卡片失败:', err);
        wx.showToast({ title: '分享失败', icon: 'none' });
      });
  },

  // 微信分享（通过 button open-type="share" 触发）
  onShareAppMessage(e) {
    const { note } = (e.target || {}).dataset || {};
    if (!note) {
      // 默认分享（从右上角菜单触发）
      return {
        title: '奔云笔 - 高效记笔记',
        path: '/pages/note/list'
      };
    }
    
    // 分享指定笔记
    return {
      title: `${note.title || '我的笔记'} - 奔云笔`,
      path: `/pages/note/edit?id=${note._id}`,
      imageUrl: this.data._shareTempPath || ''
    };
  },

  // ===== 搜索高亮处理 =====
  highlightKeyword(text, keyword) {
    if (!keyword || !text) return text;
    const kw = keyword.trim();
    if (!kw) return text;
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    return text.replace(regex, '<mark style="background:#FFE066;color:#333;padding:0 4rpx;border-radius:4rpx;">$1</mark>');
  },

  // ===== 批量操作 =====
  // 切换批量模式
  toggleBatchMode() {
    const isBatchMode = !this.data.isBatchMode;
    this.setData({ isBatchMode, selectedIds: {}, selectedCount: 0, batchActionType: '' });
  },

  // 选中/取消选中笔记
  toggleSelect(e) {
    if (!this.data.isBatchMode) return;
    const { id } = e.currentTarget.dataset;
    const selectedIds = { ...this.data.selectedIds };
    if (selectedIds[id]) {
      delete selectedIds[id];
    } else {
      selectedIds[id] = true;
    }
    const keys = Object.keys(selectedIds);
    this.setData({ selectedIds, selectedCount: keys.length });
  },

  // 全选/取消全选
  toggleSelectAll() {
    const allSelected = this.data.selectedCount === this.data.filteredNotes.length;
    if (allSelected) {
      this.setData({ selectedIds: {}, selectedCount: 0 });
    } else {
      const selectedIds = {};
      this.data.filteredNotes.forEach(n => { selectedIds[n._id] = true; });
      this.setData({ selectedIds, selectedCount: this.data.filteredNotes.length });
    }
  },

  // 显示批量操作面板
  showBatchAction(e) {
    if (this.data.selectedCount === 0) {
      wx.showToast({ title: '请先选择笔记', icon: 'none' });
      return;
    }
    const type = e.currentTarget.dataset.type;
    if (type === 'delete') {
      this.batchDelete();
    } else {
      this.setData({ batchActionType: type, showBatchCategory: type === 'category', showBatchTag: type === 'tag' });
    }
  },

  // 批量删除
  batchDelete() {
    const ids = Object.keys(this.data.selectedIds);
    wx.showModal({
      title: '批量删除',
      content: `确定要删除选中的 ${ids.length} 篇笔记吗？\n\n删除后将移入回收站，30天内可恢复。`,
      confirmColor: '#E74C3C',
      success: (res) => {
        if (!res.confirm) return;
        wx.showLoading({ title: '删除中...' });
        const db = wx.cloud.database();
        const tasks = ids.map(id =>
          db.collection('notes').doc(id).get().then(r => {
            return db.collection('trash').add({ data: { originalId: id, originalCollection: 'notes', data: r.data, deletedAt: db.serverDate(), expireAt: new Date(Date.now() + 30 * 24 * 3600 * 1000) } });
          }).then(() => db.collection('notes').doc(id).remove())
        );
        Promise.all(tasks).then(() => {
          wx.hideLoading();
          wx.showToast({ title: `已删除 ${ids.length} 篇`, icon: 'success' });
          this.setData({ isBatchMode: false, selectedIds: {}, selectedCount: 0 });
          this.loadNotes();
        }).catch(() => {
          wx.hideLoading();
          wx.showToast({ title: '部分删除失败', icon: 'none' });
          this.loadNotes();
        });
      }
    });
  },

  // 批量分类
  batchSetCategory(e) {
    const category = e.currentTarget.dataset.cat;
    const ids = Object.keys(this.data.selectedIds);
    wx.showLoading({ title: '更新中...' });
    const db = wx.cloud.database();
    const tasks = ids.map(id => db.collection('notes').doc(id).update({ data: { category, updatedAt: db.serverDate() } }));
    Promise.all(tasks).then(() => {
      wx.hideLoading();
      wx.showToast({ title: `已更新 ${ids.length} 篇`, icon: 'success' });
      this.setData({ isBatchMode: false, selectedIds: {}, selectedCount: 0, showBatchCategory: false, batchActionType: '' });
      this.loadNotes();
    }).catch(() => {
      wx.hideLoading();
      wx.showToast({ title: '操作失败', icon: 'none' });
    });
  },

  // 批量添加标签
  onBatchTagInput(e) { this.setData({ batchTagInput: e.detail.value }); },
  batchAddTag() {
    const tag = this.data.batchTagInput.trim();
    if (!tag) { wx.showToast({ title: '请输入标签', icon: 'none' }); return; }
    const ids = Object.keys(this.data.selectedIds);
    wx.showLoading({ title: '添加标签中...' });
    const db = wx.cloud.database();
    const tasks = ids.map(id =>
      db.collection('notes').doc(id).get().then(r => {
        const existingTags = r.data.tags || [];
        if (existingTags.includes(tag)) return Promise.resolve();
        const newTags = [...existingTags, tag];
        return db.collection('notes').doc(id).update({ data: { tags: newTags, updatedAt: db.serverDate() } });
      })
    );
    Promise.all(tasks).then(() => {
      wx.hideLoading();
      wx.showToast({ title: `已为 ${ids.length} 篇添加标签`, icon: 'success' });
      this.setData({ isBatchMode: false, selectedIds: {}, selectedCount: 0, showBatchTag: false, batchActionType: '', batchTagInput: '' });
      this.loadNotes();
    }).catch(() => {
      wx.hideLoading();
      wx.showToast({ title: '操作失败', icon: 'none' });
    });
  },

  // 关闭分类/标签弹窗
  closeBatchAction() {
    this.setData({ showBatchCategory: false, showBatchTag: false, batchActionType: '' });
  },

  // 批量分享选中笔记（生成包含所有选中笔记摘要的卡片）
  batchShare() {
    if (this.data.selectedCount === 0) {
      wx.showToast({ title: '请先选择笔记', icon: 'none' });
      return;
    }
    const ids = Object.keys(this.data.selectedIds);
    const selectedNotes = this.data.filteredNotes.filter(n => ids.includes(n._id));
    const titles = selectedNotes.map(n => n.title || '无标题').join('、');
    wx.setClipboardData({
      data: selectedNotes.map((n, i) => `${i+1}. ${n.title || '无标题'}\n${(n.content||'').slice(0,100)}`).join('\n\n'),
      success: () => {
        wx.showToast({ title: `已复制 ${selectedNotes.length} 篇摘要`, icon: 'success' });
        this.toggleBatchMode();
      }
    });
  },

});
