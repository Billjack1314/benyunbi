// 笔记加密页面
const app = getApp();
const dateUtil = require('../../utils/dateUtil');

// ===== SHA-256 哈希（纯JS实现，无需外部依赖）=====
function sha256(message) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  // 将消息转换为 UTF-8 字节数组
  const msgBytes = [];
  for (let i = 0; i < message.length; i++) {
    const code = message.charCodeAt(i);
    if (code < 0x80) { msgBytes.push(code); }
    else if (code < 0x800) { msgBytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f)); }
    else if (code < 0xd800 || code >= 0xe000) { msgBytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f)); }
    else { i++; const surrogate = ((code & 0x3ff) << 10) | (message.charCodeAt(i) & 0x3ff); const actual = surrogate + 0x10000; msgBytes.push(0xf0 | (actual >> 18), 0x80 | ((actual >> 12) & 0x3f), 0x80 | ((actual >> 6) & 0x3f), 0x80 | (actual & 0x3f)); }
  }

  const l = msgBytes.length * 8;
  msgBytes.push(0x80);
  while ((msgBytes.length % 64) !== 56) msgBytes.push(0x00);
  for (let i = 0; i < 8; i++) msgBytes.push(0x00);
  const view = new DataView(new Uint8Array(msgBytes).buffer);
  view.setUint32(msgBytes.length - 8, Math.floor(l / 4294967296), false);
  view.setUint32(msgBytes.length - 4, l >>> 0, false);

  let [h0, h1, h2, h3, h4, h5, h6, h7] = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);

  for (let chunkStart = 0; chunkStart < msgBytes.length; chunkStart += 64) {
    for (let t = 0; t < 16; t++) {
      const off = chunkStart + t * 4;
      w[t] = (msgBytes[off] << 24) | (msgBytes[off + 1] << 16) | (msgBytes[off + 2] << 8) | msgBytes[off + 3];
    }
    for (let t = 16; t < 64; t++) {
      const s0 = rightRotate(w[t - 15], 7) ^ rightRotate(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      const s1 = rightRotate(w[t - 2], 17) ^ rightRotate(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = [h0, h1, h2, h3, h4, h5, h6, h7];
    for (let t = 0; t < 64; t++) {
      const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + K[t] + w[t]) >>> 0;
      const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + hh) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map(h => h.toString(16).padStart(8, '0')).join('');
}

// 密码加盐哈希（防止彩虹表攻击）
const PASSWORD_SALT = 'BenYunBi_NoteEncrypt_2024';
function hashPwd(pwd) { return sha256(pwd + PASSWORD_SALT); }

Page({
  data: {
    theme: 'light',
    notes: [],
    loading: true,
    // 密码
    password: '',
    showSetPassword: false,
    hasPassword: false,
    // 解锁
    unlocked: false,
    unlockedNotes: [],
    // 锁定笔记ID集合
    lockedNoteIds: [],
    // 生物识别
    biometricSupported: false,
    biometricEnabled: false,
  },

  onLoad() {
    const openid = wx.getStorageSync('openid');
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      setTimeout(() => wx.switchTab({ url: '/pages/mine/mine' }), 1500);
      return;
    }
    this.setData({ theme: app.globalData.theme || 'light' });
    this.checkBiometric();
    this.checkPassword();
  },

  // 检查生物识别支持
  checkBiometric() {
    wx.checkIsSupportSoterAuthentication({
      success: (res) => {
        this.setData({ biometricSupported: res.supportMode && res.supportMode.length > 0 });
        if (this.data.biometricSupported) {
          this.setData({ biometricEnabled: !!wx.getStorageSync('biometricEnabled') });
        }
      },
      fail: () => { this.setData({ biometricSupported: false }); }
    });
  },

  // 开启/关闭生物识别
  toggleBiometric(e) {
    const enable = e.detail.value;
    if (enable) {
      // 先验证，再开通
      wx.startSoterAuthentication({
        requestAuthModes: ['fingerPrint', 'facial'],
        challenge: 'benyunbi_biometric_enable',
        authContent: '请验证身份以开通生物识别解锁',
        success: () => {
          wx.setStorageSync('biometricEnabled', true);
          this.setData({ biometricEnabled: true });
          wx.showToast({ title: '生物识别已开启', icon: 'success' });
        },
        fail: () => {
          this.setData({ biometricEnabled: false });
          wx.showToast({ title: '验证失败', icon: 'none' });
        }
      });
    } else {
      wx.setStorageSync('biometricEnabled', false);
      this.setData({ biometricEnabled: false });
      wx.showToast({ title: '生物识别已关闭', icon: 'none' });
    }
  },

  // 生物识别解锁
  biometricUnlock() {
    wx.startSoterAuthentication({
      requestAuthModes: ['fingerPrint', 'facial'],
      challenge: 'benyunbi_unlock_' + Date.now(),
      authContent: '请验证身份以解锁私密笔记',
      success: () => {
        this.setData({ unlocked: true, password: '' });
        this.loadNotes();
        wx.showToast({ title: '解锁成功 ✓', icon: 'success' });
      },
      fail: () => {
        wx.showToast({ title: '验证失败', icon: 'none' });
      }
    });
  },

  onShow() {
    this.setData({ theme: app.globalData.theme || 'light' });
    if (this.data.unlocked) {
      this.loadNotes();
    }
  },

  // 检查是否已设置密码
  checkPassword() {
    const pwd = wx.getStorageSync('noteEncryptPassword');
    const lockedIds = wx.getStorageSync('lockedNoteIds') || [];
    this.setData({
      hasPassword: !!pwd,
      lockedNoteIds: lockedIds
    });
    if (pwd) {
      // 需要输入密码
    } else {
      // 首次使用，提示设置密码
      this.setData({ showSetPassword: true });
      this.loadNotes();
    }
  },

  // 设置密码
  onPasswordInput(e) {
    this.setData({ password: e.detail.value });
  },

  setPassword() {
    const pwd = this.data.password.trim();
    if (pwd.length < 4) {
      wx.showToast({ title: '密码至少4位', icon: 'none' });
      return;
    }
    wx.setStorageSync('noteEncryptPassword', hashPwd(pwd));
    this.setData({
      hasPassword: true,
      showSetPassword: false,
      password: '',
      unlocked: true
    });
    wx.showToast({ title: '密码已设置', icon: 'success' });
    this.loadNotes();
  },

  // 验证密码
  verifyPassword() {
    const pwd = this.data.password.trim();
    const storedPwd = wx.getStorageSync('noteEncryptPassword');
    if (hashPwd(pwd) === storedPwd) {
      this.setData({ unlocked: true, password: '' });
      this.loadNotes();
      wx.showToast({ title: '解锁成功', icon: 'success' });
    } else {
      wx.showToast({ title: '密码错误', icon: 'none' });
    }
  },

  // 锁定
  lockAll() {
    this.setData({ unlocked: false, password: '' });
    wx.showToast({ title: '已锁定', icon: 'success' });
  },

  // 修改密码
  changePassword() {
    wx.showModal({
      title: '修改密码',
      editable: true,
      placeholderText: '请输入新密码（至少4位）',
      success: (res) => {
        if (res.confirm && res.content && res.content.trim().length >= 4) {
          wx.setStorageSync('noteEncryptPassword', hashPwd(res.content.trim()));
          wx.showToast({ title: '密码已更新', icon: 'success' });
        } else if (res.confirm) {
          wx.showToast({ title: '密码至少4位', icon: 'none' });
        }
      }
    });
  },

  // 加载笔记
  loadNotes() {
    this.setData({ loading: true });
    const db = wx.cloud.database();
    db.collection('notes')
      .orderBy('createdAt', 'desc')
      .get()
      .then(res => {
        const notes = res.data.map(item => ({
          ...item,
          title: item.title || '无标题',
          preview: (item.content || '').slice(0, 80),
          createdAtText: this.formatTime(item.createdAt),
          isLocked: this.data.lockedNoteIds.includes(item._id)
        }));
        this.setData({ notes, loading: false });
      })
      .catch(err => {
        console.error('加载笔记失败', err);
        this.setData({ loading: false });
      });
  },

  // 切换锁定状态
  toggleLock(e) {
    if (!this.data.unlocked && this.data.hasPassword) {
      wx.showToast({ title: '请先解锁', icon: 'none' });
      return;
    }

    const id = e.currentTarget.dataset.id;
    let lockedIds = [...this.data.lockedNoteIds];
    const index = lockedIds.indexOf(id);

    if (index > -1) {
      lockedIds.splice(index, 1);
    } else {
      lockedIds.push(id);
    }

    wx.setStorageSync('lockedNoteIds', lockedIds);
    this.setData({ lockedNoteIds: lockedIds });
    this.loadNotes();

    const action = index > -1 ? '已解锁' : '已加密';
    wx.showToast({ title: action, icon: 'success' });
  },

  // 查看笔记
  goDetail(e) {
    const { id, title, content } = e.currentTarget.dataset;
    const isLocked = this.data.lockedNoteIds.includes(id);

    if (isLocked && !this.data.unlocked) {
      wx.showToast({ title: '请先解锁', icon: 'none' });
      return;
    }

    wx.navigateTo({
      url: `/pages/note/edit?id=${id}&title=${encodeURIComponent(title || '')}&content=${encodeURIComponent(content || '')}`
    });
  },

  formatTime(date) {
    if (!date) return '';
    const d = new Date(date);
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' +
      this.padZero(d.getHours()) + ':' + this.padZero(d.getMinutes());
  },

  padZero(num) { return String(num).padStart(2, '0'); }
});
