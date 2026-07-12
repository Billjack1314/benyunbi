// 笔记时间线 - 按日期组织所有笔记，展示创作历程
const app = getApp();
const db = wx.cloud.database();
const dateUtil = require('../../utils/dateUtil');

const CAT_ICONS = {
  daily: '📔', work: '💼', study: '📚',
  idea: '💡', other: '📝'
};

Page({
  data: {
    theme: 'light',
    isOhos: false,  // 鸿蒙兼容
    loading: true,
    notes: [],
    groupedNotes: [],  // 按日期分组
    filterCategory: '',
    filterTag: '',
    searchKeyword: '',
    categories: [
      { key: '', label: '全部' },
      { key: 'daily', label: '📔 日记' },
      { key: 'work', label: '💼 工作' },
      { key: 'study', label: '📚 学习' },
      { key: 'idea', label: '💡 灵感' },
      { key: 'other', label: '📝 其他' }
    ],
    allTags: [],
    showFilter: false,
    totalCount: 0,
    // 视图模式
    viewMode: 'timeline',  // timeline | list
    // 分页
    hasMore: true, pageSize: 20, page: 0
  },

  onLoad() {
    // Android/鸿蒙兼容性检测
    const sysInfo = wx.getDeviceInfo ? wx.getDeviceInfo() : {};
    const isOhos = (sysInfo.platform || '') === 'ohos';
    this.setData({ theme: app.globalData.theme || 'light', isOhos });
    this.loadNotes();
  },

  onShow() {
    const openid = wx.getStorageSync('openid');
    if (openid && !app.globalData.isLogin) {
      app.globalData.openid = openid;
      app.globalData.isLogin = true;
    }
  },

  // ===== 数据加载 =====
  async loadNotes(reset = true) {
    const openid = wx.getStorageSync('openid');
    if (!openid) { this.setData({ loading: false }); return; }

    if (reset) {
      this.setData({ loading: true, page: 0, hasMore: true, notes: [] });
    }

    try {
      const { filterCategory, filterTag, searchKeyword, pageSize } = this.data;
      
      let whereCond = {};
      if (filterCategory) whereCond.category = filterCategory;
      if (filterTag) whereCond.tags = db.command.all([filterTag]);
      if (searchKeyword.trim()) {
        whereCond = db.command.and([
          whereCond,
          db.command.or([
            { title: db.RegExp({ regexp: searchKeyword.trim(), options: 'i' }) },
            { content: db.RegExp({ regexp: searchKeyword.trim(), options: 'i' }) }
          ])
        ]);
      }

      const skip = this.data.page * pageSize;
      const res = await db.collection('notes')
        .where(whereCond)
        .orderBy('createdAt', 'desc')
        .skip(skip)
        .limit(pageSize)
        .get();

      const newNotes = (res.data || []).map(n => {
        const d = n.createdAt instanceof Date ? n.createdAt : new Date(n.createdAt);
        const plainText = (n.content || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g,' ').trim();
        return {
          ...n,
          dateKey: this._fmtKey(d),
          dateText: this._fmtDate(d),
          timeText: this._fmtTime(d),
          plainText: plainText.slice(0, 120),
          wordCount: plainText.length,
          catIcon: CAT_ICONS[n.category] || '📝'
        };
      });

      const allNotes = reset ? newNotes : [...this.data.notes, ...newNotes];
      
      this.setData({
        notes: allNotes,
        totalCount: allNotes.length,
        hasMore: newNotes.length >= pageSize,
        loading: false,
        page: this.data.page + 1
      });

      this.groupByDate(allNotes);
      this.extractTags(allNotes);
    } catch(e) {
      console.error('[timeline] 加载失败:', e);
      this.setData({ loading: false });
    }
  },

  groupByDate(notes) {
    const groups = [];
    let currentDate = '';
    let currentGroup = null;

    notes.forEach(note => {
      if (note.dateKey !== currentDate) {
        currentDate = note.dateKey;
        currentGroup = { date: note.dateKey, dateText: note.dateText, items: [] };
        groups.push(currentGroup);
      }
      currentGroup.items.push(note);
    });

    this.setData({ groupedNotes: groups });
  },

  extractTags(notes) {
    const tagSet = new Set();
    notes.forEach(n => (n.tags||[]).forEach(t => tagSet.add(t)));
    this.setData({ allTags: Array.from(tagSet).slice(0, 20) });
  },

  loadMore() {
    if (!this.data.hasMore || this.data.loading) return;
    this.loadNotes(false);
  },

  // ===== 筛选 =====
  toggleFilter() {
    this.setData({ showFilter: !this.data.showFilter });
  },

  setCategory(e) {
    const cat = e.currentTarget.dataset.cat;
    this.setData({ filterCategory: cat, page: 0 }, () => this.loadNotes(true));
  },

  setTagFilter(e) {
    const tag = e.currentTarget.dataset.tag;
    this.setData({ filterTag: tag === this.data.filterTag ? '' : tag, page: 0 }, () => this.loadNotes(true));
  },

  onSearchInput(e) {
    clearTimeout(this._searchTimer);
    this._searchTimer = setTimeout(() => {
      this.setData({ searchKeyword: e.detail.value, page: 0 }, () => this.loadNotes(true));
    }, 500);
  },

  clearSearch() {
    this.setData({ searchKeyword: '', page: 0 }, () => this.loadNotes(true));
  },

  // ===== 导航 =====
  openNote(e) {
    const id = e.currentTarget.dataset.id;
    const title = e.currentTarget.dataset.title;
    wx.navigateTo({
      url: `/pages/note/edit?id=${id}&title=${encodeURIComponent(title||'')}`
    });
  },

  switchView() {
    const next = this.data.viewMode === 'timeline' ? 'list' : 'timeline';
    this.setData({ viewMode: next });
  },

  onShareAppMessage() {
    return {
      title: `我的笔记时间线 - 奔云笔`,
      path: '/pages/timeline/timeline'
    };
  }

  // ===== 工具函数 =====
  ,_fmtKey(d) {
    return dateUtil.dateKey(d);
  },
  _fmtDate(d) {
    return dateUtil.dateFullCN(d);
  },
  _fmtTime(d) {
    return dateUtil.timeStr(d);
  }
});
