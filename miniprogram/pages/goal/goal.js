// 目标计划列表页
const app = getApp();
const dateUtil = require('../../utils/dateUtil');

// 分类图标映射
const CATEGORY_MAP = {
  health: { icon: '💪', label: '健康', color: '#E74C3C' },
  wealth: { icon: '💰', label: '财富', color: '#F39C12' },
  study: { icon: '📚', label: '学习', color: '#4A90D9' },
  work: { icon: '💼', label: '工作', color: '#2D8B7A' },
  life: { icon: '🏠', label: '生活', color: '#9B59B6' },
  travel: { icon: '✈️', label: '旅游', color: '#E67E22' },
  other: { icon: '📌', label: '其他', color: '#95A5A6' }
};

Page({
  data: {
    isLogin: false,
    theme: 'light',
    goals: [],
    filteredGoals: [],
    currentFilter: 'all',
    sortBy: 'pinTime',
    sortLabel: '按置顶'
  },

  onLoad() {
    this.setData({ isLogin: !!app.globalData.isLogin && !!app.globalData.openid });
  },

  onShow() {
    const openid = wx.getStorageSync('openid');
    if (openid) {
      app.globalData.openid = openid;
      app.globalData.isLogin = true;
    }
    this.setData({
      isLogin: !!openid,
      theme: app.globalData.theme || 'light'
    });
    if (openid) this.loadGoals();
  },

  // ===== 加载目标列表 =====
  loadGoals() {
    const openid = wx.getStorageSync('openid');
    if (!openid) return;

    const db = wx.cloud.database();
    wx.showLoading({ title: '加载中...' });

    db.collection('goals')
      .where({ openid })
      .orderBy('isPinned', 'desc')
      .orderBy('createdAt', 'desc')
      .get()
      .then(res => {
        const goals = (res.data || []).map(g => this.enrichGoal(g));
        this.setData({ goals }, () => this.applyFilter());
        wx.hideLoading();
      })
      .catch(err => {
        wx.hideLoading();
        console.error('[goal] 加载目标失败', err);
        // 集合不存在时，调用云函数自动创建
        if (String(err.errMsg || '').indexOf('collection') !== -1 || err.errCode === -502005) {
          this.initGoalsCollection();
        }
      });
  },

  // ===== 自动初始化 goals 集合 =====
  initGoalsCollection() {
    wx.showLoading({ title: '正在初始化...' });
    wx.cloud.callFunction({ name: 'database_init' }).then(res => {
      wx.hideLoading();
      console.log('[goal] 集合初始化成功', res.result);
      wx.showToast({ title: '初始化完成', icon: 'success', duration: 1500 });
      setTimeout(() => this.loadGoals(), 1500);
    }).catch(err => {
      wx.hideLoading();
      console.error('[goal] 初始化失败', err);
      wx.showModal({
        title: '需要初始化',
        content: '请在微信开发者工具中右键 cloudfunctions/database_init → "上传并部署"，部署后再试。',
        showCancel: false,
        confirmText: '知道了'
      });
      this.setData({ goals: [], filteredGoals: [] });
    });
  },

  // ===== 富化目标数据（计算进度、格式化日期等）=====
  enrichGoal(g) {
    const now = new Date();

    // 日期文本
    g.startDateText = this.formatDateShort(g.startDate);
    g.endDateText = this.formatDateShort(g.endDate);

    // 状态判断
    if (g.status === 'completed') {
      g.statusText = '已完成';
    } else if (g.endDate && new Date(g.endDate) < now) {
      g.status = 'expired';
      g.statusText = '已过期';
    } else {
      g.statusText = '进行中';
    }

    // 计算总体进度
    const milestones = g.milestones || [];
    if (milestones.length === 0) {
      g.progress = g.progress || 0;
    } else {
      let totalPct = 0;
      milestones.forEach(ms => {
        ms.targetValue = ms.targetValue || 1;
        ms.currentValue = ms.currentValue || 0;
        ms.msProgress = Math.min(100, Math.round((ms.currentValue / ms.targetValue) * 100));
        ms.completed = ms.msProgress >= 100;
        totalPct += ms.msProgress;
      });
      g.progress = Math.round(totalPct / milestones.length);
    }

    // 进度颜色
    if (g.progress >= 80) g.progressColor = '#27AE60';
    else if (g.progress >= 40) g.progressColor = g.color || '#2D8B7A';
    else g.progressColor = g.color || '#F39C12';

    // 默认折叠状态
    g.collapsed = true;

    // 为里程碑补充分类信息
    if (milestones.length > 0) {
      milestones.forEach(ms => {
        if (!ms.icon && ms.category && CATEGORY_MAP[ms.category]) {
          ms.icon = CATEGORY_MAP[ms.category].icon;
          ms.color = CATEGORY_MAP[ms.category].color;
        }
        if (!ms.icon) ms.icon = '📌';
        if (!ms.color) ms.color = '#888';
      });
    }

    return g;
  },

  // ===== 筛选切换 =====
  switchFilter(e) {
    const filter = e.currentTarget.dataset.filter;
    this.setData({ currentFilter: filter }, () => this.applyFilter());
  },

  applyFilter() {
    let list = [...this.data.goals];
    const f = this.data.currentFilter;
    if (f === 'active') {
      list = list.filter(g => g.status !== 'completed' && g.status !== 'expired');
    } else if (f === 'done') {
      list = list.filter(g => g.status === 'completed');
    }

    // 排序
    const s = this.data.sortBy;
    if (s === 'progress') {
      list.sort((a, b) => b.progress - a.progress);
    } else if (s === 'deadline') {
      list.sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        const da = a.endDate ? new Date(a.endDate).getTime() : Infinity;
        const db_ = b.endDate ? new Date(b.endDate).getTime() : Infinity;
        return da - db_;
      });
    } else {
      list.sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return 0;
      });
    }

    this.setData({ filteredGoals: list });
  },

  toggleSort() {
    const modes = [
      { key: 'pinTime', label: '按置顶' },
      { key: 'progress', label: '按进度' },
      { key: 'deadline', label: '按截止' }
    ];
    const currentIdx = modes.findIndex(m => m.key === this.data.sortBy);
    const next = modes[(currentIdx + 1) % modes.length];
    this.setData({ sortBy: next.key, sortLabel: next.label }, () => this.applyFilter());
  },

  // ===== 展开/折叠子目标 =====
  expandGoal(e) {
    const id = e.currentTarget.dataset.id;
    const goals = this.data.goals.map(g => {
      if (g._id === id) g.collapsed = !g.collapsed;
      return g;
    });
    this.setData({ goals }, () => this.applyFilter());
  },

  editGoal(e) {
    // 如果有子目标且当前是折叠状态，先展开；否则进入编辑
    const id = e.currentTarget.dataset.id;
    const goal = this.data.goals.find(g => g._id === id);
    if (!goal) return;

    if ((goal.milestones || []).length > 0 && goal.collapsed) {
      // 展开显示子目标
      const goals = this.data.goals.map(g => {
        if (g._id === id) g.collapsed = false;
        return g;
      });
      this.setData({ goals }, () => this.applyFilter());
    } else {
      // 进入编辑页
      wx.navigateTo({ url: '/pages/goal/goalEdit?id=' + id });
    }
  },

  // ===== 子目标勾选 =====
  toggleMilestone(e) {
    const goalId = e.currentTarget.dataset.goalId;
    const msIndex = parseInt(e.currentTarget.dataset.msIndex);
    const goal = this.data.goals.find(g => g._id === goalId);
    if (!goal || !goal.milestones[msIndex]) return;

    const ms = goal.milestones[msIndex];
    const newState = !ms.completed;

    // 更新本地
    if (newState) {
      ms.currentValue = ms.targetValue;
      ms.completed = true;
      ms.msProgress = 100;
    } else {
      ms.currentValue = 0;
      ms.completed = false;
      ms.msProgress = 0;
    }

    // 同步到数据库 + 自动判断整体是否完成
    this._syncMilestoneAndCheckComplete(goalId, goal.milestones);
  },

  /** 更新里程碑并检查是否全部完成 */
  _syncMilestoneAndCheckComplete(goalId, updatedMS) {
    const db = wx.cloud.database();

    // 检查所有里程碑是否已完成
    const allDone = updatedMS.length > 0 && updatedMS.every(ms => ms.completed);
    const updateData = { milestones: updatedMS };
    if (allDone) {
      updateData.status = 'completed';
      updateData.progress = 100;
    } else if (this.data.goals.find(g => g._id === goalId)?.status === 'completed') {
      // 如果之前是完成状态，取消某个子目标后恢复为活跃
      updateData.status = 'active';
    }

    db.collection('goals').doc(goalId).update({
      data: updateData
    }).then(() => {
      const goals = this.data.goals.map(g => {
        if (g._id === goalId) return this.enrichGoal({ ...g, milestones: updatedMS, ...updateData });
        return g;
      });
      this.setData({ goals }, () => this.applyFilter());

      // 全部完成时给个提示
      if (allDone) {
        wx.showToast({ title: '🎉 目标达成！', icon: 'success', duration: 1500 });
      }
    }).catch(err => console.error('[goal] 更新里程碑失败', err));
  },

  // ===== 手动标记完成/恢复 =====
  toggleCompleteStatus(e) {
    const id = e.currentTarget.dataset.id;
    const goal = this.data.goals.find(g => g._id === id);
    if (!goal) return;

    const isCompleting = goal.status !== 'completed';
    const newStatus = isCompleting ? 'completed' : 'active';
    const title = isCompleting ? '标记完成' : '恢复进行中';
    const content = isCompleting
      ? `确定将「${goal.title}」标记为已完成？`
      : `确定将「${goal.title}」恢复为进行中状态？`;

    wx.showModal({
      title,
      content,
      confirmText: isCompleting ? '完成' : '恢复',
      confirmColor: isCompleting ? '#27AE60' : '#2D8B7A',
      success: res => {
        if (!res.confirm) return;

        const db = wx.cloud.database();
        const data = { status: newStatus };
        if (isCompleting) {
          data.progress = 100;
          // 完成时把所有里程碑也标为完成
          const ms = (goal.milestones || []).map(m => ({
            ...m, currentValue: m.targetValue || m.currentValue || 1, completed: true, msProgress: 100
          }));
          data.milestones = ms;
        }

        db.collection('goals').doc(id).update({ data }).then(() => {
          wx.showToast({
            title: isCompleting ? '已标记完成' : '已恢复',
            icon: 'success'
          });
          this.loadGoals();
        }).catch(() => wx.showToast({ title: '操作失败', icon: 'none' }));
      }
    });
  },

  // ===== 置顶/取消置顶 =====
  togglePin(e) {
    const id = e.currentTarget.dataset.id;
    const goal = this.data.goals.find(g => g._id === id);
    if (!goal) return;

    const db = wx.cloud.database();
    db.collection('goals').doc(id).update({
      data: { isPinned: !goal.isPinned }
    }).then(() => {
      wx.showToast({ title: goal.isPinned ? '取消置顶' : '已置顶', icon: 'none' });
      this.loadGoals();
    }).catch(() => wx.showToast({ title: '操作失败', icon: 'none' }));
  },

  // ===== 删除目标 =====
  deleteGoal(e) {
    const id = e.currentTarget.dataset.id;
    const title = e.currentTarget.dataset.title;
    console.log('[goal] 删除按钮点击 id=', id, 'title=', title);
    wx.showModal({
      title: '删除目标',
      content: `确定删除「${title}」？此操作不可撤销`,
      confirmColor: '#E74C3C',
      success: res => {
        console.log('[goal] 删除确认', res.confirm);
        if (res.confirm) {
          const db = wx.cloud.database();
          db.collection('goals').doc(id).remove().then(() => {
            wx.showToast({ title: '已删除', icon: 'success' });
            this.loadGoals();
          }).catch(err => {
            console.error('[goal] 删除失败', err);
            wx.showToast({ title: '删除失败', icon: 'none' });
          });
        }
      }
    });
  },

  // ===== 新建目标 =====
  createGoal() {
    wx.navigateTo({ url: '/pages/goal/goalEdit' });
  },

  goLogin() {
    wx.switchTab({ url: '/pages/mine/mine' });
  },

  // ===== 工具函数 =====
  formatDateShort(d) {
    return dateUtil.datePath(d);
  },

  onPullDownRefresh() {
    this.onShow();
    wx.stopPullDownRefresh();
  }
});
