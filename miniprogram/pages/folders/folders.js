// pages/folders/folders.js
// 文件夹/分类管理 - 创建自定义文件夹归类笔记和待办

const app = getApp();
const db = wx.cloud.database();
const dateUtil = require('../../utils/dateUtil');
const STORAGE_KEY = 'customFolders';

// 默认内置文件夹
const BUILTIN_FOLDERS = [
  { id: 'all', name: '全部笔记', icon: '📁', type: 'system', count: 0, color: '#666' },
  { id: 'recent', name: '最近编辑', icon: '🕐', type: 'system', count: 0, color: '#4A90D9' },
  { id: 'starred', name: '已收藏', icon: '⭐', type: 'system', count: 0, color: '#F39C12' },
  { id: 'encrypted', name: '私密笔记', icon: '🔒', type: 'system', count: 0, color: '#E74C3C' }
];

Page({
  data: {
    folders: [],
    customFolders: [],
    showAddModal: false,
    newName: '',
    newIcon: '📂',
    editingId: null,
    theme: 'light',
    icons: ['📂', '📁', '📋', '📌', '🏠', '💼', '🎯', '💡', '🔖', '📚', '🎨', '🎵', '🏃', '✈️', '🍜'],
    colors: ['#2D8B7A', '#4A90D9', '#F39C12', '#E74C3C', '#8E44AD', '#27AE60', '#E67E22', '#1ABC9C']
  },

  onLoad() {
    this.loadFolders();
  },

  onShow() {
    const openid = wx.getStorageSync('openid');
    if (openid && !app.globalData.isLogin) {
      app.globalData.openid = openid;
      app.globalData.isLogin = true;
    }
    this.setData({ isLogin: !!openid, theme: app.globalData.theme || 'light' });
  },

  async loadFolders() {
    // 加载自定义文件夹
    const customFolders = wx.getStorageSync(STORAGE_KEY) || [];
    
    // 加载系统文件夹计数
    let systemCounts = { all: 0, recent: 0, starred: 0, encrypted: 0 };
    if (wx.getStorageSync('openid')) {
      try {
        const noteRes = await db.collection('notes').count();
        systemCounts.all = noteRes.total || 0;
        
        const encRes = await db.collection('notes').where({ isEncrypted: true }).count();
        systemCounts.encrypted = encRes.total || 0;
        
        const starRes = await db.collection('notes').where({ starred: true }).count();
        systemCounts.starred = starRes.total || 0;
        
        systemCounts.recent = Math.min(systemCounts.all, 10); // 最近编辑的近似值
      } catch (e) {}
    }

    const folders = BUILTIN_FOLDERS.map(f => ({
      ...f,
      count: systemCounts[f.id] + (f.id === 'recent' ? customFolders.length : 0)
    }));

    // 为自定义文件夹计算计数
    const customWithCount = await Promise.all(customFolders.map(async f => {
      try {
        const res = await db.collection('notes')
          .where({ category: f.name })
          .count();
        return { ...f, count: res.total || 0 };
      } catch (e) { return { ...f, count: 0 }; }
    }));

    this.setData({
      folders,
      customFolders: customWithCount
    });
  },

  openAddModal() {
    this.setData({ showAddModal: true, newName: '', newIcon: '📂', editingId: null });
  },

  closeAddModal() {
    this.setData({ showAddModal: false });
  },

  onNameInput(e) {
    this.setData({ newName: e.detail.value });
  },

  selectIcon(e) {
    this.setData({ newIcon: e.currentTarget.dataset.icon });
  },

  selectColor(e) {
    this.newColor = e.currentTarget.dataset.color;
  },

  saveFolder() {
    const name = this.data.newName.trim();
    if (!name) {
      wx.showToast({ title: '请输入文件夹名称', icon: 'none' });
      return;
    }
    if (name.length > 12) {
      wx.showToast({ title: '名称不能超过12字', icon: 'none' });
      return;
    }

    const customFolders = [...this.data.customFolders];
    
    if (this.data.editingId) {
      // 编辑模式
      const idx = customFolders.findIndex(f => f.id === this.data.editingId);
      if (idx !== -1) {
        customFolders[idx] = {
          ...customFolders[idx],
          name,
          icon: this.data.newIcon,
          color: this.newColor || customFolders[idx].color
        };
      }
    } else {
      // 新增模式
      customFolders.push({
        id: 'folder_' + Date.now(),
        name,
        icon: this.data.newIcon,
        color: this.newColor || '#2D8B7A',
        type: 'custom',
        count: 0,
        createdAt: dateUtil.localDateTimeStr(new Date())
      });
    }

    wx.setStorageSync(STORAGE_KEY, customFolders);
    this.setData({ 
      customFolders, 
      showAddModal: false,
      editingId: null
    });
    wx.showToast({ title: this.data.editingId ? '已更新' : '已创建', icon: 'success' });
  },

  editFolder(e) {
    const folder = e.currentTarget.dataset.folder;
    this.setData({
      showAddModal: true,
      newName: folder.name,
      newIcon: folder.icon,
      editingId: folder.id
    });
    this.newColor = folder.color;
  },

  deleteFolder(e) {
    const folder = e.currentTarget.dataset.folder;
    wx.showModal({
      title: '确认删除',
      content: `删除文件夹「${folder.name}」？其中的笔记不会被删除，只是取消分类关联。`,
      confirmText: '删除',
      confirmColor: '#E74C3C',
      success: (res) => {
        if (res.confirm) {
          const folders = this.data.customFolders.filter(f => f.id !== folder.id);
          wx.setStorageSync(STORAGE_KEY, folders);
          this.setData({ customFolders: folders });
          wx.showToast({ title: '已删除', icon: 'success' });
        }
      }
    });
  },

  goToFolder(e) {
    const folder = e.currentTarget.dataset.folder;
    
    if (['all', 'recent'].includes(folder.id)) {
      wx.switchTab({ url: '/pages/note/list' });
      return;
    }
    
    // 带分类筛选跳转到笔记列表
    // 通过 globalData 或 storage 传递筛选条件
    wx.setStorageSync('currentCategoryFilter', folder.type === 'system' ? folder.id : folder.name);
    wx.switchTab({ url: '/pages/note/list' });
  }
});
