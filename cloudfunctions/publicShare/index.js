const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { action, noteId, shareId } = event;
  const wxContext = cloud.getWXContext();
  const currentOpenid = wxContext.OPENID;

  if (action === 'create') {
    if (!noteId) return { success: false, error: '缺少笔记ID' };
    
    try {
      // 安全校验：只能分享自己的笔记
      const noteRes = await db.collection('notes').doc(noteId).get();
      if (!noteRes.data) return { success: false, error: '笔记不存在' };
      
      // 校验笔记归属
      if (noteRes.data._openid && noteRes.data._openid !== currentOpenid) {
        return { success: false, error: '无权分享此笔记' };
      }
      
      const note = noteRes.data;
      const newShareId = generateShareId();
      const shareDoc = {
        noteId: noteId,
        title: note.title || '无标题',
        content: note.content || '',
        category: note.category || 'other',
        tags: note.tags || [],
        images: note.images || [],
        createdAt: note.createdAt,
        shareId: newShareId,
        createTime: db.serverDate(),
        viewCount: 0,
        status: 'active'
      };
      
      await db.collection('publicShares').add({ data: shareDoc });
      
      return { 
        success: true, 
        shareId: newShareId,
        shareUrl: `/pages/publicNote/publicNote?shareId=${newShareId}`
      };
    } catch (e) {
      console.error('[publicShare] create error:', e);
      return { success: false, error: e.message || '创建失败' };
    }
  } else if (action === 'get') {
    // 获取分享内容
    if (!shareId) return { success: false, error: '缺少分享ID' };
    
    try {
      const res = await db.collection('publicShares')
        .where({ 
          shareId: String(shareId).trim(),
          status: _.neq('deleted') 
        })
        .limit(1)
        .get();
        
      console.log('[publicShare] get 查询结果 count:', res.data ? res.data.length : 0);
      
      if (!res.data || res.data.length === 0) {
        // 尝试不限制status再查一次（兼容旧数据）
        const fallbackRes = await db.collection('publicShares')
          .where({ shareId: String(shareId).trim() })
          .limit(1)
          .get();
          
        if (!fallbackRes.data || fallbackRes.data.length === 0) {
          return { success: false, error: '分享不存在或已失效' };
        }
        
        const fallbackShare = fallbackRes.data[0];
        if (fallbackShare.status === 'disabled') {
          return { success: false, error: '该分享已被禁用' };
        }
        
        // 找到了，正常返回
        const share = fallbackShare;
        await db.collection('publicShares').doc(share._id).update({
          data: { viewCount: _.inc(1) }
        });
        return { success: true, share };
      }
      
      const share = res.data[0];
      // 增加浏览次数
      await db.collection('publicShares').doc(share._id).update({
        data: { viewCount: _.inc(1) }
      });
      
      return { success: true, share };
    } catch (e) {
      console.error('[publicShare] get error:', e);
      return { success: false, error: e.message || '查询失败' };
    }
  } else if (action === 'delete') {
    // 删除分享链接（软删除）
    if (!shareId) return { success: false, error: '缺少分享ID' };
    
    try {
      // 安全校验：只能删除自己的分享
      const findRes = await db.collection('publicShares')
        .where({ shareId: String(shareId).trim() })
        .limit(1)
        .get();
        
      if (!findRes.data || findRes.data.length === 0) {
        return { success: false, error: '分享记录不存在' };
      }

      // 校验分享归属
      const share = findRes.data[0];
      if (share._openid && share._openid !== currentOpenid) {
        return { success: false, error: '无权删除此分享' };
      }
      
      // 软删除：标记为 deleted
      await db.collection('publicShares').doc(share._id).update({
        data: { status: 'deleted', deletedAt: db.serverDate() }
      });
      
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message || '删除失败' };
    }
  } else if (action === 'myList') {
    // 获取我的分享列表（排除已删除的）
    try {
      const res = await db.collection('publicShares')
        .where(_.and([
          { _openid: currentOpenid },
          _.or([
            { status: 'active' },
            { status: _.exists(false) }
          ])
        ]))
        .orderBy('createTime', 'desc')
        .limit(50)
        .get();
      
      const list = (res.data || []).map(item => ({
        _id: item._id,
        shareId: item.shareId,
        title: item.title || '无标题',
        createTime: item.createTime ? formatServerDate(item.createTime) : '',
        viewCount: item.viewCount || 0
      }));
      
      return { success: true, list };
    } catch (e) {
      console.error('[publicShare] myList error:', e);
      return { success: false, error: e.message || '获取列表失败' };
    }
  }

  return { success: false, error: '未知操作' };
};

function generateShareId() {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let id = '';
  for (let i = 0; i < 12; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

function formatServerDate(d) {
  if (!d) return '';
  if (typeof d === 'string') return d.slice(0, 19);
  const date = new Date(d);
  if (isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const h = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${day} ${h}:${min}:${s}`;
}
