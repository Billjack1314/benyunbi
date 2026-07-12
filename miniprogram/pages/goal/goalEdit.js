// 目标计划编辑页
const app = getApp();
const dateUtil = require('../../utils/dateUtil');

const ICONS = [
  { icon:'🎯', name:'目标' }, { icon:'💪', name:'健身' },
  { icon:'💰', name:'财富' }, { icon:'📚', name:'学习' },
  { icon:'💼', name:'工作' }, { icon:'🏠', name:'家庭' },
  { icon:'✈️', name:'旅行' }, { icon:'🏃', name:'跑步' },
  { icon:'🧘', name:'冥想' }, { icon:'🎵', name:'音乐' },
  { icon:'⭐', name:'收藏' }, { icon:'🔥', name:'挑战' },
  { icon:'💡', name:'创意' }, { icon:'📅', name:'日程' },
  { icon:'🌱', name:'成长' }, { icon:'🏆', name:'奖杯' }
];
const COLORS = ['#2D8B7A','#4A90D9','#E74C3C','#F39C12','#9B59B6','#27AE60','#E67E22','#1ABC9C'];
const CATEGORIES = [
  { key:'health', icon:'💪', label:'健康', color:'#E74C3C', defaultUnit:'kg' },
  { key:'wealth', icon:'💰', label:'财富', color:'#F39C12', defaultUnit:'万元' },
  { key:'study', icon:'📚', label:'学习', color:'#4A90D9', defaultUnit:'本' },
  { key:'work', icon:'💼', label:'工作', color:'#2D8B7A', defaultUnit:'项' },
  { key:'life', icon:'🏠', label:'生活', color:'#9B59B6', defaultUnit:'次' },
  { key:'travel', icon:'✈️', label:'旅游', color:'#E67E22', defaultUnit:'个' },
  { key:'other', icon:'📌', label:'其他', color:'#95A5A6', defaultUnit:'个' }
];
const UNIT_OPTIONS = ['斤','kg','元','万元','本','页','篇','次','小时','天','公里','项','个','%','自定义'];

Page({
  data: {
    isEdit: false,
    goalId: '',
    theme: 'light',
    title: '',
    icon: '🎯',
    color: '#2D8B7A',
    startDate: '',
    endDate: '',
    startDateText: '',
    endDateText: '',
    description: '',
    milestones: [],
    icons: ICONS,
    colors: COLORS,
    categories: CATEGORIES,
    unitOptions: UNIT_OPTIONS
  },

  onLoad(opts) {
    const theme = app.globalData.theme || 'light';
    if (opts.id) {
      this.setData({ isEdit: true, goalId: opts.id, theme });
      this.loadGoal(opts.id);
    } else {
      this.setData({ theme });
      this.setToday();
    }
  },

  setToday() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth()+1).padStart(2,'0');
    const d = String(now.getDate()).padStart(2,'0');
    const today = `${y}-${m}-${d}`;
    this.setData({ startDate: today, startDateText: `${y}/${m}/${d}` });
  },

  // ===== 加载目标 =====
  loadGoal(id) {
    const db = wx.cloud.database();
    wx.showLoading({ title:'加载中...' });
    db.collection('goals').doc(id).get().then(res => {
      const g = res.data;
      const milestones = (g.milestones || []).map(ms => ({
        ...ms,
        unitIndex: UNIT_OPTIONS.indexOf(ms.unit || '')
      }));
      this.setData({
        title: g.title || '',
        icon: g.icon || '🎯',
        color: g.color || '#2D8B7A',
        startDate: g.startDate || '',
        endDate: g.endDate || '',
        startDateText: this.formatDate(g.startDate),
        endDateText: this.formatDate(g.endDate),
        description: g.description || '',
        milestones
      });
      wx.hideLoading();
    }).catch(err => {
      wx.hideLoading();
      console.error('[goalEdit] 加载失败', err);
      wx.showToast({ title:'加载失败', icon:'none' });
    });
  },

  // ===== 字段输入 =====
  onTitleInput(e) { this.setData({ title: e.detail.value }); },
  onDescInput(e) { this.setData({ description: e.detail.value }); },
  pickIcon(e) { this.setData({ icon: e.currentTarget.dataset.icon }); },
  pickColor(e) { this.setData({ color: e.currentTarget.dataset.color }); },

  onStartDate(e) {
    const v = e.detail.value;
    this.setData({ startDate: v, startDateText: this.formatDate(v) });
  },
  onEndDate(e) {
    const v = e.detail.value;
    this.setData({ endDate: v, endDateText: this.formatDate(v) });
  },

  // ===== 里程碑管理 =====
  addMilestone() {
    const ms = this.data.milestones;
    const defCat = CATEGORIES[0];
    ms.push({
      title:'', category:defCat.key, targetValue:'', currentValue:0,
      unit:defCat.defaultUnit, unitIndex:UNIT_OPTIONS.indexOf(defCat.defaultUnit),
      icon:defCat.icon, color:defCat.color, isFlagged:true
    });
    this.setData({ milestones: ms });
  },

  removeMilestone(e) {
    const idx = e.currentTarget.dataset.index;
    const ms = this.data.milestones;
    ms.splice(idx, 1);
    this.setData({ milestones: ms });
  },

  onMSTitle(e) {
    const idx = e.currentTarget.dataset.index;
    const ms = this.data.milestones;
    ms[idx].title = e.detail.value;
    this.setData({ milestones: ms });
  },

  pickMSCategory(e) {
    const idx = e.currentTarget.dataset.index;
    const cat = e.currentTarget.dataset.cat;
    const catObj = CATEGORIES.find(c => c.key === cat);
    const ms = this.data.milestones;
    ms[idx].category = cat;
    ms[idx].icon = catObj ? catObj.icon : '📌';
    ms[idx].color = catObj ? catObj.color : '#888';
    // 自动匹配分类默认单位
    if (catObj && catObj.defaultUnit) {
      const uIdx = UNIT_OPTIONS.indexOf(catObj.defaultUnit);
      ms[idx].unit = catObj.defaultUnit;
      ms[idx].unitIndex = Math.max(0, uIdx);
    }
    this.setData({ milestones: ms });
  },

  onMSValue(e) {
    const idx = e.currentTarget.dataset.index;
    const field = e.currentTarget.dataset.field;
    const ms = this.data.milestones;
    ms[idx][field] = e.detail.value;
    this.setData({ milestones: ms });
  },

  onMSUnit(e) {
    const idx = e.currentTarget.dataset.index;
    const unitIdx = parseInt(e.detail.value);
    const ms = this.data.milestones;
    ms[idx].unitIndex = unitIdx;
    ms[idx].unit = UNIT_OPTIONS[unitIdx];
    this.setData({ milestones: ms });
  },

  // ===== 保存 =====
  saveGoal() {
    const { title, icon, color, startDate, endDate, description, milestones, isEdit, goalId } = this.data;
    if (!title.trim()) {
      wx.showToast({ title:'请输入目标名称', icon:'none' }); return;
    }

    const cleanMS = milestones.map((ms, i) => ({
      title: ms.title?.trim() || '子目标' + (i+1),
      category: ms.category || 'other',
      icon: ms.icon || '📌',
      color: ms.color || '#888',
      targetValue: parseFloat(ms.targetValue) || 1,
      currentValue: parseFloat(ms.currentValue) || 0,
      unit: ms.unit || '项',
      isFlagged: ms.isFlagged !== false,
      order: i
    }));

    const data = {
      title: title.trim(),
      icon, color,
      startDate: startDate || null,
      endDate: endDate || null,
      description: description?.trim() || '',
      milestones: cleanMS,
      progress: 0,
      isPinned: false
    };

    const db = wx.cloud.database();
    wx.showLoading({ title:'保存中...' });

    const saveOp = isEdit
      ? db.collection('goals').doc(goalId).update({ data })
      : db.collection('goals').add({ data: { ...data, openid: wx.getStorageSync('openid'), createdAt: db.serverDate(), status: 'active' } });

    saveOp.then(() => {
      wx.hideLoading();
      wx.showToast({ title: isEdit ? '已修改' : '已创建', icon:'success' });
      setTimeout(() => wx.navigateBack(), 800);
    }).catch(err => {
      wx.hideLoading();
      console.error('[goalEdit] 保存失败', err);
      if (String(err.errMsg||'').indexOf('collection')!==-1 || err.errCode===-502005) {
        wx.showModal({
          title: '数据库未初始化',
          content: '请先在微信开发者工具中右键 cloudfunctions/database_init → "上传并部署：云端安装依赖"，部署完成后再试。',
          showCancel: false,
          confirmText: '知道了'
        });
      } else if (err.errCode === -1) {
        wx.showToast({ title:'请在云控制台创建 goals 集合', icon:'none', duration:2500 });
      } else {
        wx.showToast({ title:'保存失败', icon:'none' });
      }
    });
  },

  goBack() { wx.navigateBack(); },

  formatDate(d) {
    return dateUtil.datePath(d);
  }
});
