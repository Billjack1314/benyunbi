// 旧笔记漫步 - 随机回顾
const app = getApp();
const db = wx.cloud.database();

Page({
  data: {
    theme: 'light',
    filterDays: 7,
    note: null,
    emptyText: '没有符合条件的笔记',
    totalNotes: 0,
    todayReviewed: false,
    reviewStreak: 0
  },

  onLoad() {
    this.setData({ theme: app.globalData.theme || 'light' });
    this.loadStats();
    this.randomPick();
  },

  loadStats() {
    const today = new Date().toDateString();
    const reviewLog = wx.getStorageSync('review_log') || {};
    const todayReviewed = reviewLog[today] || false;
    const dates = Object.keys(reviewLog).sort().reverse();
    let streak = 0;
    const d = new Date();
    for (let i = 0; i < 365; i++) {
      const ds = d.toDateString();
      if (reviewLog[ds]) { streak++; d.setDate(d.getDate() - 1); }
      else break;
    }
    this.setData({ todayReviewed, reviewStreak: streak });
  },

  setFilter(e) {
    const filterDays = e.currentTarget.dataset.days;
    this.setData({ filterDays }, () => this.randomPick());
  },

  randomPick() {
    wx.showLoading({ title: '翻找旧笔记...' });
    const { filterDays } = this.data;
    const cutoff = Date.now() - filterDays * 86400000;

    db.collection('notes')
      .where({
        createdAt: db.command.lte(new Date(cutoff))
      })
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get()
      .then(res => {
        wx.hideLoading();
        const notes = res.data || [];
        this.setData({ totalNotes: notes.length });
        if (!notes.length) {
          this.setData({ note: null, emptyText: `没有 ${filterDays} 天前的笔记` });
          return;
        }
        const catMap = { daily: '日记', work: '工作', study: '学习', idea: '灵感' };
        const idx = Math.floor(Math.random() * notes.length);
        const n = notes[idx];
        const plainText = (n.content || '').replace(/<[^>]+>/g, '').trim();
        const d = n.createdAt instanceof Date ? n.createdAt : new Date(n.createdAt);
        this.setData({
          note: {
            ...n,
            plainText: plainText.slice(0, 300) + (plainText.length > 300 ? '...' : ''),
            wordCount: plainText.length,
            categoryText: catMap[n.category] || '其他',
            dateText: `${d.getFullYear()}/${(d.getMonth()+1).toString().padStart(2,'0')}/${d.getDate().toString().padStart(2,'0')}`
          }
        });
        this.markReviewed();
      })
      .catch(err => {
        wx.hideLoading();
        console.log('获取笔记失败，尝试本地数据', err);
        // 降级：从本地缓存获取
        this.randomPickLocal(filterDays);
      });
  },

  randomPickLocal(filterDays) {
    const cutoff = Date.now() - filterDays * 86400000;
    const cached = wx.getStorageSync('cached_notes') || [];
    const notes = cached.filter(n => {
      const ts = n.createdAt || n.updatedAt || 0;
      return new Date(ts).getTime() < cutoff;
    });
    this.setData({ totalNotes: notes.length });
    if (!notes.length) {
      this.setData({ note: null, emptyText: `没有 ${filterDays} 天前的笔记（本地）` });
      return;
    }
    const catMap = { daily: '日记', work: '工作', study: '学习', idea: '灵感' };
    const idx = Math.floor(Math.random() * notes.length);
    const n = notes[idx];
    const plainText = (n.content || '').replace(/<[^>]+>/g, '').trim();
    const d = new Date(n.createdAt || n.updatedAt);
    this.setData({
      note: {
        ...n,
        plainText: plainText.slice(0, 300) + (plainText.length > 300 ? '...' : ''),
        wordCount: plainText.length,
        categoryText: catMap[n.category] || '其他',
        dateText: `${d.getFullYear()}/${(d.getMonth()+1).toString().padStart(2,'0')}/${d.getDate().toString().padStart(2,'0')}`
      }
    });
    this.markReviewed();
  },

  nextNote() {
    wx.vibrateShort({ type: 'light' });
    this.randomPick();
  },

  markReviewed() {
    const today = new Date().toDateString();
    const reviewLog = wx.getStorageSync('review_log') || {};
    reviewLog[today] = true;
    wx.setStorageSync('review_log', reviewLog);
    this.setData({ todayReviewed: true });
  },

  openNote() {
    const { note } = this.data;
    if (!note || !note._id) return;
    // 尝试从多来源获取 noteId
    const noteId = note._id || note.originalId;
    if (noteId) {
      const title = encodeURIComponent(note.title || '');
      wx.navigateTo({
        url: `/pages/note/edit?id=${noteId}&title=${title}`
      });
    }
  },

  onShareAppMessage() {
    const { note } = this.data;
    return {
      title: note ? `重温旧笔记：${note.title || '未命名'}` : '旧笔记漫步 - 奔云笔',
      path: '/pages/review/review'
    };
  }
});
