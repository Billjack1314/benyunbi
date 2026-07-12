// pages/snippets/snippets.js
// 快捷短语/片段管理 - 预设常用文本片段，写笔记时快速插入

const app = getApp();
const { getSnippets, addSnippet, deleteSnippet, updateSnippet, resetToDefault } = require('../../utils/snippets');

Page({
  data: {
    snippets: [],
    showAddModal: false,
    showPreviewModal: false,
    editingId: null,
    previewSnippet: null,
    // 表单字段
    newName: '',
    newContent: '',
    theme: 'light'
  },

  onLoad() {
    this.loadSnippets();
  },

  onShow() {
    const openid = wx.getStorageSync('openid');
    if (openid && !app.globalData.isLogin) {
      app.globalData.openid = openid;
      app.globalData.isLogin = true;
    }
    this.setData({ isLogin: !!openid, theme: app.globalData.theme || 'light' });
  },

  loadSnippets() {
    const snippets = getSnippets();
    this.setData({ snippets });
  },

  openAddModal() {
    this.setData({
      showAddModal: true,
      editingId: null,
      newName: '',
      newContent: ''
    });
  },

  closeAddModal() {
    this.setData({ showAddModal: false });
  },

  onNameInput(e) { this.setData({ newName: e.detail.value }); },
  onContentInput(e) { this.setData({ newContent: e.detail.value }); },

  saveSnippet() {
    const name = this.data.newName.trim();
    const content = this.data.newContent.trim();
    
    if (!name) return wx.showToast({ title: '请输入名称', icon: 'none' });
    if (!content) return wx.showToast({ title: '请输入内容', icon: 'none' });

    let result;
    if (this.data.editingId) {
      result = updateSnippet(this.data.editingId, name, content);
    } else {
      result = addSnippet(name, content);
    }

    this.setData({
      snippets: result,
      showAddModal: false
    });
    wx.showToast({ title: this.data.editingId ? '已更新' : '已添加', icon: 'success' });
  },

  editSnippet(e) {
    const snippet = e.currentTarget.dataset.snippet;
    this.setData({
      showAddModal: true,
      editingId: snippet.id,
      newName: snippet.label,
      newContent: snippet.content
    });
  },

  deleteSnippet(e) {
    const id = e.currentTarget.dataset.id;
    const snippet = this.data.snippets.find(s => s.id === id);
    wx.showModal({
      title: '确认删除',
      content: `删除「${snippet.label}」？`,
      confirmColor: '#E74C3C',
      success: res => {
        if (res.confirm) {
          const result = deleteSnippet(id);
          this.setData({ snippets: result });
          wx.showToast({ title: '已删除', icon: 'success' });
        }
      }
    });
  },

  preview(e) {
    const snippet = e.currentTarget.dataset.snippet;
    this.setData({ 
      previewSnippet: snippet, 
      showPreviewModal: true 
    });
  },

  closePreview() {
    this.setData({ showPreviewModal: false, previewSnippet: null });
  },

  useSnippet() {
    // 将内容复制到剪贴板
    const content = this.data.previewSnippet.content;
    wx.setClipboardData({
      data: content,
      success: () => {
        this.setData({ showPreviewModal: false });
        wx.showToast({ title: '已复制到剪贴板，去笔记页粘贴使用', icon: 'none', duration: 2000 });
      }
    });
  },

  resetDefaults() {
    wx.showModal({
      title: '恢复默认',
      content: '将重置所有快捷短语为默认模板，自定义的短语会丢失。确定？',
      confirmColor: '#E74C3C',
      success: res => {
        if (res.confirm) {
          const snippets = resetToDefault();
          this.setData({ snippets });
          wx.showToast({ title: '已恢复默认', icon: 'success' });
        }
      }
    });
  }
});
