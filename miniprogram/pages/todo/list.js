// 待办清单页
const app = getApp();
const { loadCustomize, loadCustomizePos, saveCustomizePos, BG_PRESETS } = require('../../utils/customize');
const { generateShareCard, saveToAlbum } = require('../../utils/shareCard');
const dateUtil = require('../../utils/dateUtil');

// 分类配置（与编辑页保持一致）
const CATEGORIES = [
  { key: 'all', label: '全部', color: '#666' },
  { key: 'work', label: '💼 工作', color: '#4A90D9' },
  { key: 'life', label: '🏠 生活', color: '#27AE60' },
  { key: 'study', label: '📚 学习', color: '#F39C12' },
  { key: 'health', label: '🏃 健康', color: '#E74C3C' },
  { key: 'other', label: '📌 其他', color: '#95A5A6' }
];

const PRIORITY_MAP = { high: 3, medium: 2, low: 1 };

// 四象限配置
const QUADRANTS = [
  { key: 'q1', label: '重要且紧急', tag: '马上做', color: '#E74C3C', bg: '#FDE8E8', icon: '🔥' },
  { key: 'q2', label: '重要不紧急', tag: '计划做', color: '#4A90D9', bg: '#E8F0FD', icon: '📋' },
  { key: 'q3', label: '不重要紧急', tag: '授权做', color: '#F39C12', bg: '#FEF3E0', icon: '⚡' },
  { key: 'q4', label: '不重要不紧急', tag: '减少做', color: '#95A5A6', bg: '#F0F2F5', icon: '🗑' }
];

Page({
  data: {
    currentTab: 'active',
    currentCategory: 'all',
    categories: CATEGORIES,
    allTodos: [],
    activeTodos: [],
    doneTodos: [],
    displayTodos: [],
    isLogin: false,
    searchKeyword: '',
    showSearch: false,
    syncing: false,      // 同步状态
    lastSyncTime: '',
    _logining: false,
    viewMode: 'card', // card | compact | quadrant | categoryCard
    quadrants: QUADRANTS,
    quadrantTodos: { q1: [], q2: [], q3: [], q4: [] },
    categoryCards: [],  // 分类卡片数据
    todoCount: 0,      // 来自云函数的精确总数
    activeTodoCount: 0, // 来自云函数的待处理数
    // 排序
    sortMode: 'created_desc', // created_desc | created_asc | deadline_asc | priority_desc
    sortModes: [
      { key: 'created_desc', label: '最新', icon: '↓' },
      { key: 'created_asc',  label: '最早', icon: '↑' },
      { key: 'deadline_asc', label: '截止日期', icon: '↑' },
      { key: 'priority_desc', label: '优先级', icon: '↓' }
    ],
    // 批量操作
    isBatchMode: false,
    selectedIds: {},
    selectedCount: 0,
    showBatchCategory: false,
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
      isLogin: !!app.globalData.isLogin && !!app.globalData.openid,
      customizeX: pos.x, customizeY: pos.y
    });
  },

  onShow() {
    if (this.data._logining) return;

    const openid = wx.getStorageSync('openid');
    if (openid) {
      app.globalData.openid = openid;
      app.globalData.isLogin = true;
    }
    const isLogin = !!openid;
    const savedViewMode = wx.getStorageSync('todoViewMode') || 'card';
    this.setData({ 
      isLogin: isLogin,
      theme: app.globalData.theme || 'light',
      viewMode: savedViewMode
    });
    if (isLogin) {
      this.loadTodos();
      this.setData(loadCustomize());
    }
  },

  // 点击去登录
  goToMine() {
    this.setData({ _logining: true });

    wx.showLoading({ title: '登录中...' });
    app.wxLogin()
      .then(() => {
        wx.hideLoading();
        const openid = app.globalData.openid || wx.getStorageSync('openid');
        this.setData({
          isLogin: !!openid,
          _logining: false
        });

        if (openid) {
          this.loadTodos();
          setTimeout(() => {
            wx.showToast({ title: '登录成功', icon: 'success' });
          }, 300);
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
          title: '登录失败',
          content: errMsg + '\n\n请前往「我的」页面手动登录',
          confirmText: '前往',
          success(res) {
            if (res.confirm) {
              wx.switchTab({ url: '/pages/mine/mine' });
            }
          }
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

  // 加载待办列表
  loadTodos() {
    this.setData({ syncing: true });
    const db = wx.cloud.database();

    Promise.all([
      this.fetchAll(db.collection('todos').orderBy('createdAt', 'desc')),
      this.fetchAll(db.collection('trash').field({ originalId: true, originalCollection: true }))
    ]).then(([allTodosData, allTrash]) => {

      console.log('[todo/list] 全部加载: 待办=', allTodosData.length, '回收站=', allTrash.length);

      // 排除已进回收站的
      const trashedIds = new Set();
      allTrash.forEach(t => { if (t.originalCollection === 'todos') trashedIds.add(t.originalId); });

      const cleanData = allTodosData.filter(t => !trashedIds.has(t._id));
      const allTodos = cleanData.map(item => ({
          ...item,
          category: item.category || 'other',
          priority: item.priority || 'medium',
          isPinned: item.isPinned || false,
          quadrant: item.quadrant || '',
          remark: item.remark || '',
          createdAtText: this.formatTime(item.createdAt),
          deadlineText: this.formatTime(item.deadline),
          isOverdue: !item.completed && item.deadline && new Date(item.deadline) < new Date()
        }));

        // 排序：置顶优先 → 按 sortMode
        this.sortTodos(allTodos);

        const activeTodos = allTodos.filter(t => !t.completed);
        const doneTodos = allTodos.filter(t => t.completed);

        // 构建四象限数据（仅未完成项）
        const quadrantTodos = { q1: [], q2: [], q3: [], q4: [] };
        let hasQuadrant = false;
        activeTodos.forEach(t => {
          if (t.quadrant && quadrantTodos[t.quadrant]) {
            quadrantTodos[t.quadrant].push(t);
            hasQuadrant = true;
          }
        });
        console.log('[todo/list] 四象限数据:', JSON.stringify(quadrantTodos));
        console.log('[todo/list] 有象限标记的待办:', hasQuadrant, 'activeTodos总数:', activeTodos.length);

        // 对已完成也按同样规则排序（保留原顺序，不额外排序）

        // 使用显式路径确保嵌套数据正确渲染
        this.setData({
          allTodos,
          activeTodos,
          doneTodos,
          'quadrantTodos.q1': quadrantTodos.q1,
          'quadrantTodos.q2': quadrantTodos.q2,
          'quadrantTodos.q3': quadrantTodos.q3,
          'quadrantTodos.q4': quadrantTodos.q4,
          syncing: false,
          lastSyncTime: this.formatSyncTime()
        }, () => {
          console.log('[todo/list] setData后 quadrantTodos.q1长度:', this.data.quadrantTodos.q1.length);
          this.applyFilters();
        });

        // 从云函数获取精确总数（与「我的」页面对齐）
        wx.cloud.callFunction({ name: 'getStats' })
          .then(res => {
            if (res.result && res.result.success) {
              this.setData({
                todoCount: res.result.todoCount,
                activeTodoCount: res.result.activeTodoCount
              });
            }
          })
          .catch(() => {});
      })
      .catch(err => {
        console.error('加载待办失败', err);
        this.setData({ syncing: false });
      });
  },

  // 手动同步
  manualSync() {
    if (this.data.syncing) return;
    wx.showToast({ title: '同步中...', icon: 'loading', duration: 800 });
    this.loadTodos();
  },

  formatSyncTime() {
    return dateUtil.timeFull(new Date());
  },

  // 统一排序方法
  sortTodos(arr) {
    const { sortMode } = this.data;
    arr.sort((a, b) => {
      // 置顶永远优先
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;

      if (sortMode === 'created_asc') {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      if (sortMode === 'deadline_asc') {
        // 有截止日期的排前面，越近越靠前；无截止日期的排最后
        const da = a.deadline ? new Date(a.deadline) : null;
        const db = b.deadline ? new Date(b.deadline) : null;
        if (da && !db) return -1;
        if (!da && db) return 1;
        if (da && db) return da - db;
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      if (sortMode === 'priority_desc') {
        const pa = PRIORITY_MAP[a.priority] || 0;
        const pb = PRIORITY_MAP[b.priority] || 0;
        if (pa !== pb) return pb - pa;
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      // 默认 created_desc
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  },

  // 应用筛选条件
  applyFilters() {
    const { currentTab, currentCategory, searchKeyword, activeTodos, doneTodos } = this.data;
    let source = currentTab === 'active' ? activeTodos : doneTodos;

    if (currentCategory !== 'all') {
      source = source.filter(t => t.category === currentCategory);
    }

    if (searchKeyword.trim()) {
      const kw = searchKeyword.trim().toLowerCase();
      source = source.filter(t => {
        const title = (t.title || '').toLowerCase();
        const remark = (t.remark || '').toLowerCase();
        return title.indexOf(kw) !== -1 || remark.indexOf(kw) !== -1;
      });
    }

    // 按当前排序方式重排
    this.sortTodos(source);
    this.setData({ displayTodos: source });
    this.buildCategoryCards();
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ currentTab: tab }, () => {
      this.applyFilters();
    });
  },

  switchCategory(e) {
    const category = e.currentTarget.dataset.category;
    this.setData({ currentCategory: category }, () => {
      this.applyFilters();
    });
  },

  switchSort(e) {
    const mode = e.currentTarget.dataset.mode;
    if (mode === this.data.sortMode) return;
    this.setData({ sortMode: mode }, () => {
      // 重新对所有待办排序
      this.sortTodos(this.data.allTodos);
      // 重新分离 active/done
      const activeTodos = this.data.allTodos.filter(t => !t.completed);
      const doneTodos = this.data.allTodos.filter(t => t.completed);
      this.setData({ activeTodos, doneTodos }, () => {
        this.applyFilters();
      });
    });
  },

  toggleSearch() {
    const showSearch = !this.data.showSearch;
    this.setData({ showSearch, searchKeyword: '' }, () => {
      if (!showSearch) this.applyFilters();
    });
  },

  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value }, () => {
      this.applyFilters();
    });
  },

  clearSearch() {
    this.setData({ searchKeyword: '' }, () => {
      this.applyFilters();
    });
  },

  toggleViewMode() {
    const modes = ['card', 'compact', 'quadrant', 'categoryCard'];
    const currentIndex = modes.indexOf(this.data.viewMode);
    const newMode = modes[(currentIndex + 1) % modes.length];
    this.setData({ viewMode: newMode });
    wx.setStorageSync('todoViewMode', newMode);
  },

  // 构建分类卡片数据（从当前筛选后的待办中按分类分组）
  buildCategoryCards() {
    const { displayTodos } = this.data;
    const cardConfig = {
      study: { name: '学习', bg: 'linear-gradient(135deg, #3498DB, #2980B9)' },
      life:   { name: '生活', bg: 'linear-gradient(135deg, #F39C12, #E67E22)' },
      work:   { name: '工作', bg: 'linear-gradient(135deg, #9B59B6, #8E44AD)' },
      health: { name: '健康', bg: 'linear-gradient(135deg, #2ECC71, #27AE60)' },
      other:  { name: '其他', bg: 'linear-gradient(135deg, #95A5A6, #7F8C8D)' }
    };
    const order = ['study', 'life', 'work', 'health', 'other'];
    const cards = order.map(key => {
      const items = displayTodos.filter(t => t.category === key);
      if (items.length === 0) return null;
      const done = items.filter(t => t.completed).length;
      return { key, ...cardConfig[key], items, total: items.length, done };
    }).filter(Boolean);
    this.setData({ categoryCards: cards });
  },

  // 点击卡片内容区 → 跳转编辑
  editTodo(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/todo/edit?id=' + id });
  },

  // 勾选/取消完成
  toggleTodo(e) {
    const { id, completed } = e.currentTarget.dataset;
    const newCompleted = !completed;

    const db = wx.cloud.database();
    db.collection('todos').doc(id).update({
      data: {
        completed: newCompleted,
        updatedAt: db.serverDate()
      }
    }).then(() => {
      if (newCompleted) {
        wx.showToast({ title: '已完成', icon: 'success', duration: 800 });
        // 更新成就统计：已完成待办计数
        const cnt = (wx.getStorageSync('completed_todo_count') || 0) + 1;
        wx.setStorageSync('completed_todo_count', cnt);
      }
      this.loadTodos();
    }).catch(err => {
      console.error('更新失败', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
    });
  },

  // 删除待办（回收站不存在时降级为直接删除）
  deleteTodo(e) {
    const { id, title } = e.currentTarget.dataset;
    wx.showModal({
      title: '删除待办',
      content: `确定要删除「${title}」吗？`,
      confirmColor: '#E74C3C',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });
          const db = wx.cloud.database();
          // 先尝试移入回收站
          db.collection('todos').doc(id).get()
            .then(res => {
              return db.collection('trash').add({
                data: {
                  originalId: id,
                  originalCollection: 'todos',
                  data: res.data,
                  deletedAt: db.serverDate(),
                  expireAt: new Date(Date.now() + 30 * 24 * 3600 * 1000)
                }
              });
            })
            .then(() => {
              return db.collection('todos').doc(id).remove();
            })
            .then(() => {
              // 二次确认：再查一次确保真的删掉了
              return db.collection('todos').doc(id).get().then(() => {
                console.warn('[deleteTodo] remove 返回成功但文档仍存在，重试删除', id);
                return db.collection('todos').doc(id).remove();
              }).catch(() => { /* get 失败=文档已不存在，删除成功 */ });
            })
            .then(() => {
              wx.hideLoading();
              wx.showToast({ title: '已移入回收站', icon: 'success' });
              this.loadTodos();
            })
            .catch(err => {
              console.error('[deleteTodo] 删除失败:', id, err);
              if (err && err.errCode === -502005) {
                db.collection('todos').doc(id).remove()
                  .then(() => {
                    wx.hideLoading();
                    wx.showToast({ title: '已删除', icon: 'success' });
                    this.loadTodos();
                  })
                  .catch(err2 => {
                    wx.hideLoading();
                    console.error('[deleteTodo] 降级删除也失败', err2);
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

  addTodo() {
    if (!wx.getStorageSync('openid')) {
      wx.showToast({ title: '请先在「我的」页面登录', icon: 'none' });
      return;
    }
    wx.navigateTo({
      url: '/pages/todo/edit'
    });
  },

  formatTime(date) {
    return dateUtil.smartTime(date);
  },

  padZero(num) {
    return dateUtil.pad(num);
  },

  // ===== 📤 分享待办（button open-type="share" 直接触发） =====
  onShareAppMessage(e) {
    const item = ((e.target || {}).dataset || {}).item;
    if (!item) {
      return { title: '📋 高效待办管理 - 奔云笔', path: '/pages/todo/list' };
    }
    // 动态生成卡片图片（返回 Promise，微信会等待）
    const todo = {
      title: item.title,
      content: item.remark || '',
      category: item.category || 'other',
      priority: PRIORITY_MAP[item.priority] || 1,
      createdAt: item.createdAtText || this.formatTime(item.createdAt),
      tags: [item.deadline ? '截止 ' + (item.deadlineText || this.formatTime(item.deadline)) : null].filter(Boolean)
    };
    return generateShareCard(todo, 'todo').then(tempPath => ({
      title: (item.title || '我的待办') + ' - 奔云笔',
      path: '/pages/todo/list',
      imageUrl: tempPath
    })).catch(() => ({
      title: (item.title || '我的待办') + ' - 奔云笔',
      path: '/pages/todo/list'
    }));
  },

  onPullDownRefresh() {
    this.loadTodos();
    wx.stopPullDownRefresh();
  },

  // ===== 批量操作 =====
  toggleBatchMode() {
    const isBatchMode = !this.data.isBatchMode;
    this.setData({ isBatchMode, selectedIds: {}, selectedCount: 0 });
  },
  toggleSelect(e) {
    if (!this.data.isBatchMode) return;
    const { id } = e.currentTarget.dataset;
    const selectedIds = { ...this.data.selectedIds };
    if (selectedIds[id]) { delete selectedIds[id]; }
    else { selectedIds[id] = true; }
    const keys = Object.keys(selectedIds);
    this.setData({ selectedIds, selectedCount: keys.length });
  },
  toggleSelectAll() {
    const allSelected = this.data.selectedCount === this.data.displayTodos.length;
    if (allSelected) {
      this.setData({ selectedIds: {}, selectedCount: 0 });
    } else {
      const selectedIds = {};
      this.data.displayTodos.forEach(t => { selectedIds[t._id] = true; });
      this.setData({ selectedIds, selectedCount: this.data.displayTodos.length });
    }
  },
  showBatchAction(e) {
    if (this.data.selectedCount === 0) { wx.showToast({ title: '请先选择待办', icon: 'none' }); return; }
    const type = e.currentTarget.dataset.type;
    if (type === 'delete') { this.batchDeleteTodos(); }
    else if (type === 'done') { this.batchToggleDone(true); }
    else if (type === 'undone') { this.batchToggleDone(false); }
    else { this.setData({ showBatchCategory: type === 'category' }); }
  },
  batchDeleteTodos() {
    const ids = Object.keys(this.data.selectedIds);
    wx.showModal({
      title: '批量删除', content: `确定删除 ${ids.length} 项待办？\n将移入回收站。`,
      confirmColor: '#E74C3C',
      success: (res) => {
        if (!res.confirm) return;
        wx.showLoading({ title: '删除中...' });
        const db = wx.cloud.database();
        const tasks = ids.map(id =>
          db.collection('todos').doc(id).get().then(r =>
            db.collection('trash').add({ data: { originalId: id, originalCollection: 'todos', data: r.data, deletedAt: db.serverDate(), expireAt: new Date(Date.now() + 30 * 24 * 3600 * 1000) } })
          ).then(() => db.collection('todos').doc(id).remove())
        );
        Promise.all(tasks).then(() => {
          wx.hideLoading();
          wx.showToast({ title: `已删除 ${ids.length} 项`, icon: 'success' });
          this.setData({ isBatchMode: false, selectedIds: {}, selectedCount: 0 });
          this.loadTodos();
        }).catch(() => { wx.hideLoading(); this.loadTodos(); });
      }
    });
  },
  batchToggleDone(done) {
    const ids = Object.keys(this.data.selectedIds);
    wx.showLoading({ title: '更新中...' });
    const db = wx.cloud.database();
    const tasks = ids.map(id =>
      db.collection('todos').doc(id).update({ data: { completed: done, updatedAt: db.serverDate() } })
    );
    Promise.all(tasks).then(() => {
      wx.hideLoading();
      wx.showToast({ title: done ? `已完成 ${ids.length} 项` : `已恢复 ${ids.length} 项`, icon: 'success' });
      if (done) {
        const cnt = (wx.getStorageSync('completed_todo_count') || 0) + ids.length;
        wx.setStorageSync('completed_todo_count', cnt);
      }
      this.setData({ isBatchMode: false, selectedIds: {}, selectedCount: 0 });
      this.loadTodos();
    }).catch(() => { wx.hideLoading(); wx.showToast({ title: '操作失败', icon: 'none' }); });
  },
  batchSetCategory(e) {
    const category = e.currentTarget.dataset.cat;
    const ids = Object.keys(this.data.selectedIds);
    wx.showLoading({ title: '更新中...' });
    const db = wx.cloud.database();
    const tasks = ids.map(id => db.collection('todos').doc(id).update({ data: { category, updatedAt: db.serverDate() } }));
    Promise.all(tasks).then(() => {
      wx.hideLoading();
      wx.showToast({ title: `已更新 ${ids.length} 项`, icon: 'success' });
      this.setData({ isBatchMode: false, selectedIds: {}, selectedCount: 0, showBatchCategory: false });
      this.loadTodos();
    }).catch(() => { wx.hideLoading(); wx.showToast({ title: '操作失败', icon: 'none' }); });
  },
  closeBatchAction() { this.setData({ showBatchCategory: false }); },
});
