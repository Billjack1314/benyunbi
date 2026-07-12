// 思维导图页面 — 稳定版（支持节点点击 + 浮动工具栏）
const app = getApp();

Page({
  data: {
    noteTitle: '',
    rawContent: '',
    mindNodes: null,
    statusBarHeight: 20,
    canvasWidth: 300,
    canvasHeight: 400,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    theme: 'light',
    drawReady: false,
    errMsg: '',
    // 点击节点信息
    tappedNode: null,
    showNodeMenu: false,
    nodeMenuX: 0,
    nodeMenuY: 0,
    // 所有布局节点的扁平列表（用于碰撞检测）
    flatNodes: [],
    // transform 样式字符串
    _txStr: 'translate3d(0px, 0px, 0) scale(1)',
    nodeColors: [
      '#E74C3C','#E91E63','#9C27B0','#673AB7',
      '#3F51B5','#2196F3','#00BCD4','#009688',
      '#4CAF50','#FF9800','#FF5722','#795548'
    ]
  },

  onLoad(options) {
    const sysInfo = wx.getWindowInfo();
    this._offsetX = 0; this._offsetY = 0;
    this.setData({
      statusBarHeight: sysInfo.statusBarHeight || 20,
      canvasWidth: sysInfo.windowWidth,
      canvasHeight: sysInfo.windowHeight - 120,
      theme: app.globalData.theme || 'light'
    });

    const title = decodeURIComponent(options.title || '思维导图');
    const rawContent = decodeURIComponent(options.content || '');
    this.setData({ noteTitle: title, rawContent });

    const root = this.parseToTree(rawContent, title);
    this.setData({ mindNodes: root });

    setTimeout(() => {
      try { this.renderMindmap(); }
      catch(e) { console.error('[mindmap]', e); this.setData({ drawReady:true, errMsg:'渲染出错' }); }
    }, 600);
  },

  onShow() {
    // 从其他页面返回时可能需要刷新
  },

  // ===== 解析文本为树 =====
  parseToTree(content, rootTitle) {
    const root = { title: rootTitle, level: 0, children: [], color: '#2D8B7A' };
    if (!content || !content.trim()) {
      root.children.push({ title: '(空笔记)', level: 1, children: [], color: '#999', type: 'text' });
      return root;
    }
    const lines = content.split('\n'), stack = [root];
    for (const line of lines) {
      const t = line.trim(); if (!t) continue;
      let m = t.match(/^(#{1,6})\s+(.+)/);
      if (m) { this._push(stack, m[1].length, this._clean(m[2]),'heading'); continue; }
      m = t.match(/^[-*]\s+(.+)/);
      if (m) { this._push(stack, 2, this._clean(m[1]),'list'); continue; }
      m = t.match(/^\d+[\.\)]\s+(.+)/);
      if (m) { this._push(stack, 2, this._clean(m[1]),'list'); continue; }
      const cleaned = this._clean(t).slice(0,28).trim();
      if (cleaned) this._push(stack, 2, cleaned, 'text');
    }
    // 兜底：如果循环中没成功添加任何子节点（比如内容只有空格/特殊字符）
    if (root.children.length === 0 && content.trim()) {
      const firstLine = content.trim().split('\n')[0].trim();
      if (firstLine) root.children.push({
        title: firstLine.length > 24 ? firstLine.slice(0,24)+'...' : firstLine,
        level: 1, children: [], color: this._c(1), type: 'text'
      });
    }
    // 去重：若根节点标题与第一个子节点相同，移除该冗余子节点
    if (root.children.length > 0 && root.children[0].title === rootTitle) {
      // 将被移除节点的子节点提升到根节点下
      const dupe = root.children.shift();
      if (dupe.children && dupe.children.length) {
        dupe.children.forEach(c => { c.level = 1; c.color = this._c(1); });
        root.children.unshift(...dupe.children);
      }
    }
    return root;
  },
  _clean(s){ return s.replace(/\*\*|__|~~|==.*?==|`|#|^\d+[\.\)]\s*/g,'').trim(); },
  _push(stack,lvl,text,type){
    while(stack.length>1){const t=stack[stack.length-1];if(t.level===undefined||lvl>t.level)break;stack.pop();}
    const p=stack[stack.length-1], nL=Math.min(lvl,(p.level||0)+1);
    const n={title:text||'(空)',level:nL,children:[],color:this._c(nL),type};
    p.children.push(n); stack.push(n);
  },
  _c(level){ const c=this.data.nodeColors; return c[(level-1+c.length)%c.length]; },

  // ===== 布局计算 =====
  computeLayout(root) {
    const NW=130, NH=38, HGAP=50, VGAP=8;
    function subH(n){if(!n.children||!n.children.length)return NH;let h=0;n.children.forEach((c,i)=>{h+=subH(c);if(i<n.children.length-1)h+=VGAP;});return Math.max(h,NH);}
    function place(n,x,y,d){
      const nd={title:n.title,x,y,w:NW,h:NH,color:n.color||'#2D8B7A',level:d,type:n.type||'heading',children:[]};
      if(n.children&&n.children.length){const cx=x+NW+HGAP,tH=subH(n);let cy=y-(tH-NH)/2;
        n.children.forEach(ch=>{const cl=place(ch,cx,cy,d+1);nd.children.push(cl);cy+=subH(ch)+VGAP;});
        if(nd.children.length){const fc=nd.children[0],lc=nd.children[nd.children.length-1]; nd.y=(fc.y+lc.y+lc.h)/2-NH/2;}
      }return nd;
    }
    return place(root,30,60,0);
  },

  // 收集所有节点的屏幕坐标（用于点击检测）
  collectFlat(node, ox, oy) {
    const list = [];
    const q = [{ n: node, ox, oy }];
    while (q.length) {
      const {n,ox:oX,oy:oY} = q.shift();
      list.push({
        sx: n.x + oX, sy: n.y + oY, w: n.w, h: n.h, title: n.title, level: n.level
      });
      if (n.children) n.children.forEach(c => q.push({ n:c, ox:oX, oy:oY }));
    }
    return list;
  },

  // ===== 核心绘制 =====
  renderMindmap() {
    wx.createSelectorQuery().in(this).select('#mindmapCanvas')
      .fields({node:true,size:true}).exec(res=>{
        try {
        if(!res[0]||!res[0].node){setTimeout(()=>this.renderMindmap(),400);return;}
        this._canvas = res[0].node;
        const root=this.data.mindNodes;if(!root){this.setData({drawReady:true,errMsg:'无数据'});return;}

        this._tree = this.computeLayout(root);
        this._bboxVal = this._bbox(this._tree);

        this._doDraw();
        } catch(e) {
          console.error('[mindmap] render:', e);
          this.setData({ drawReady: true, errMsg: '渲染出错: ' + (e.message || e) });
        }
      });
  },

  // 根据当前 scale/offset 重绘画布（缩放/拖拽时调用）
  _doDraw(silent){
    if(!this._canvas||!this._tree)return;
    const canvas=this._canvas, ctx=canvas.getContext('2d'), dpr=wx.getWindowInfo().pixelRatio;
    const sysInfo=wx.getWindowInfo(), screenW=sysInfo.windowWidth, screenH=sysInfo.windowHeight-120;
    const scale=this.data.scale, offsetX=this._offsetX||0, offsetY=this._offsetY||0;
    const bbox=this._bboxVal;
    const pad=60, contentW=bbox.maxX-bbox.minX+pad*2, contentH=bbox.maxY-bbox.minY+pad*2;

    // 画布尺寸 = 可视区域大小（固定）
    const cw=screenW, ch=screenH;
    canvas.width=cw*dpr;canvas.height=ch*dpr;ctx.scale(dpr,dpr);
    const dark=this.data.theme==='dark';
    ctx.fillStyle=dark?'#1a1a2e':'#fff';ctx.fillRect(0,0,cw,ch);

    const cx=(bbox.minX+bbox.maxX)/2, cy=(bbox.minY+bbox.maxY)/2;
    // 居中偏移 + 用户拖拽偏移，都受 scale 影响
    const ox=cw/2 - cx*scale + offsetX*scale, oy=ch/2 - cy*scale + offsetY*scale;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    this._drawLines(ctx,this._tree,0,0);
    this._drawAll(ctx,this._tree,0,0);

    ctx.restore();

    ctx.fillStyle=dark?'#333':'#e0e0e0';ctx.font='14px sans-serif';ctx.textAlign='right';
    ctx.fillText('奔云笔·思维导图',cw-10,ch-10);

    const bestScale=Math.min((screenW-40)/contentW,(screenH-40)/contentH,1.5);

    const flatNodes = this.collectFlat(this._tree, 0, 0);

    // 保存绘制参数供点击检测使用
    this._drawOx = ox;
    this._drawOy = oy;
    this._flatNodes = flatNodes;
    this._bestScale = bestScale;

    // silent 模式不 setData（避免拖拽时频繁重渲染导致闪烁）
    if(!silent){
      this.setData({
        drawReady: true, flatNodes, _bestScale:bestScale
      });
    }
  },

  _bbox(node){let miX=Infinity,miY=Infinity,mX=-Infinity,mY=-Infinity,q=[node];while(q.length){const n=q.shift();
    if(!n)continue;miX=Math.min(miX,n.x);miY=Math.min(miY,n.y);mX=Math.max(mX,n.x+n.w);mY=Math.max(mY,n.y+n.h);
    if(n.children)q.push(...n.children);}return{minX:miX,minY:miY,maxX:mX,maxY:mY};},

  _drawLines(ctx,node,ox,oy){
    const sx=node.x+ox+node.w,sy=node.y+oy+node.h/2;
    if(!node.children)return;
    ctx.strokeStyle='#ccc';ctx.lineWidth=1.5;
    node.children.forEach(c=>{const ex=c.x+ox,ey=c.y+oy+c.h/2,mx=(sx+ex)/2;
      ctx.beginPath();ctx.moveTo(sx,sy);ctx.bezierCurveTo(mx,sy,mx,ey,ex,ey);ctx.stroke();});
    node.children.forEach(c=>this._drawLines(ctx,c,ox,oy));
  },

  _drawAll(ctx,node,ox,oy){
    const x=node.x+ox,y=node.y+oy,w=node.w,h=node.h,isR=node.level===0,r=isR?10:6;
    ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
    ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);
    ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
    if(isR){try{const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,node.color);g.addColorStop(1,this._dk(node.color,25));ctx.fillStyle=g;}catch(e){ctx.fillStyle=node.color;}
      ctx.shadowColor='rgba(0,0,0,0.18)';ctx.shadowBlur=10;ctx.shadowOffsetX=1;ctx.shadowOffsetY=3;ctx.fill();
      ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetX=0;ctx.shadowOffsetY=0;
    }else{ctx.fillStyle=node.color;ctx.fill();}
    ctx.strokeStyle=this._dk(node.color,35);ctx.lineWidth=.8;ctx.stroke();

    ctx.fillStyle='#fff';ctx.font=isR?'bold 14px sans-serif':'12px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    let txt=node.title,mC=Math.floor((w-12)/(isR?8:7));if(txt.length>mC)txt=txt.slice(0,mC-1)+'…';
    ctx.fillText(txt,x+w/2,y+h/2);
    if(node.children)node.children.forEach(c=>this._drawAll(ctx,c,ox,oy));
  },

  _dk(hex,a){const n=parseInt(hex.slice(1),16);return '#'+[
    Math.max(0,(n>>16)-a),Math.max(0,((n>>8)&0xff)-a),Math.max(0,(n&0xff)-a)
  ].map(v=>v.toString(16).padStart(2,'0')).join('');},

  // ===== 节点点击检测 =====
  onTapCanvas(e) {
    if(this.data.showNodeMenu || !this.data.drawReady || !this.data.flatNodes.length || !this._drawOx) return;
    this._checkTap(e.detail.x, e.detail.y);
  },

  // 通过触摸坐标检测点击（在 touchEnd 中调用，坐标相对于 canvas-area）
  _checkTap(px, py){
    if ((!px && px!==0) || (!py && py!==0)) return false;
    const s = this.data.scale;
    const treeX = (px - this._drawOx) / s;
    const treeY = (py - this._drawOy) / s;

    this._tappedNode = null;
    const list = this._flatNodes || this.data.flatNodes;
    for (const fn of list) {
      if (treeX >= fn.sx && treeX <= fn.sx + fn.w &&
          treeY >= fn.sy && treeY <= fn.sy + fn.h) {
        this._tappedNode = fn;
        return true;
      }
    }
    if (this.data.showNodeMenu) this.setData({ showNodeMenu: false, tappedNode: null });
    return false;
  },

  onNodeTapped(node, screenX, screenY) {
    this.setData({
      tappedNode: node,
      showNodeMenu: true,
      nodeMenuX: Math.min(screenX, wx.getWindowInfo().windowWidth - 200),
      nodeMenuY: Math.min(screenY + 10, wx.getWindowInfo().windowHeight - 180)
    });
    wx.vibrateShort({ type: 'light' });
  },

  // 复制节点文字
  copyNodeText() {
    if (!this.data.tappedNode) return;
    wx.setClipboardData({
      data: this.data.tappedNode.title,
      success: () => {
        wx.showToast({ title: '已复制', icon: 'success', duration: 1200 });
      }
    });
    this.setData({ showNodeMenu: false });
  },

  // 关闭菜单
  closeNodeMenu() {
    // 菜单刚弹出150ms内不响应关闭（防止合成tap误触遮罩）
    if(this._menuJustShown) return;
    this.setData({ showNodeMenu: false, tappedNode: null });
  },

  // 阻止菜单内部点击冒泡到遮罩层
  preventClose() {},

  // ===== 触摸事件（拖拽/缩放）=====
  onTouchStart(e){
    if(this.data.showNodeMenu||this._menuJustShown){this._tapX=null;return;}
    if(e.touches.length===1){this._tx=e.touches[0].clientX;this._ty=e.touches[0].clientY;
      this._sox=this._offsetX;this._soy=this._offsetY;
      this._tapX=e.touches[0].x;this._tapY=e.touches[0].y;
      this._tapCX=e.touches[0].clientX;this._tapCY=e.touches[0].clientY;}
    else if(e.touches.length===2){const dx=e.touches[0].clientX-e.touches[1].clientX,dy=e.touches[0].clientY-e.touches[1].clientY;
      this._pinchD=Math.sqrt(dx*dx+dy*dy);this._pinchS=this.data.scale;this._tapX=null;}
  },
  onTouchMove(e){
    if(this.data.showNodeMenu||this._menuJustShown)return;
    e.preventDefault&&e.preventDefault();
    if(e.touches.length===1&&this._tx!==undefined){
      const dx=e.touches[0].clientX-this._tx, dy=e.touches[0].clientY-this._ty;
      if(Math.abs(dx)>3||Math.abs(dy)>3) this._tapX=null;
      if(Math.abs(dx)<2&&Math.abs(dy)<2)return;
      this._offsetX=this._sox+dx;this._offsetY=this._soy+dy;
      this._doDraw(true); // silent: 只重绘画布，不 setData
    }
    else if(e.touches.length===2&&this._pinchD){const dx=e.touches[0].clientX-e.touches[1].clientX,dy=e.touches[0].clientY-e.touches[1].clientY,d=Math.sqrt(dx*dx+dy*dy);
      const ns=Math.max(0.2,Math.min(4,this._pinchS*(d/this._pinchD)));
      this.setData({scale:ns});this._doDraw(true);}
  },
  onTouchEnd(e){
    if(this.data.showNodeMenu||this._menuJustShown)return;
    if(this._tapX!==null && this._tapX!==undefined && this._tapY!==null && this._tapY!==undefined){
      if(this._checkTap(this._tapX, this._tapY) && this._tappedNode) {
        this._menuJustShown = true;
        this.setData({
          tappedNode: this._tappedNode,
          showNodeMenu: true,
          nodeMenuX: Math.min(this._tapCX, wx.getWindowInfo().windowWidth - 200),
          nodeMenuY: Math.min(this._tapCY + 10, wx.getWindowInfo().windowHeight - 180)
        });
        wx.vibrateShort({ type: 'light' });
        setTimeout(()=>{ this._menuJustShown = false; }, 200);
      }
    }
    this._tx=undefined;this._ty=undefined;this._pinchD=undefined;this._tapX=undefined;this._tapY=undefined;this._tapCX=undefined;this._tapCY=undefined;
  },

  zoomIn(){
    const s = Math.min(4, this.data.scale + 0.25);
    this.setData({ scale: s });
    this._doDraw(true);
  },
  zoomOut(){
    const s = Math.max(0.2, this.data.scale - 0.25);
    this.setData({ scale: s });
    this._doDraw(true);
  },
  resetView(){
    this._offsetX = 0; this._offsetY = 0;
    const bs = this._bestScale || 1;
    this.setData({ scale: bs });
    this._doDraw(true);
  },

  // 删除 _applyTransform，改用 _doDraw 重绘

  // 先请求隐私授权 + 相册权限，再保存（仅首次弹窗）
  _privacyOk: false,
  _doSaveImage(filePath) {
    const doSave = () => {
      wx.saveImageToPhotosAlbum({
        filePath,
        success: () => {
          wx.hideLoading();
          wx.showToast({ title: '已保存到相册', icon: 'success' });
        },
        fail: (err) => {
          wx.hideLoading();
          const msg = err && err.errMsg ? err.errMsg : '';
          const isDenied = /deny|reject|auth|permission|allow|authorize/i.test(msg);
          if (isDenied) {
            wx.showModal({
              title: '需要相册权限',
              content: '保存图片需要访问您的相册，请在设置中允许后重试',
              confirmText: '去设置',
              success: (m) => { if (m.confirm) wx.openSetting(); }
            });
          } else {
            wx.previewImage({
              urls: [filePath],
              complete() { wx.showToast({ title: '长按图片可保存', icon: 'none', duration: 2500 }); }
            });
          }
        }
      });
    };

    if (this._privacyOk) { return doSave(); }

    // 先用 getPrivacySetting 判断是否已授权，避免重复弹窗
    if (wx.getPrivacySetting) {
      wx.getPrivacySetting({
        success: (privacyRes) => {
          if (!privacyRes.needAuthorization) {
            this._privacyOk = true;
            doSave();
          } else if (wx.requirePrivacyAuthorize) {
            wx.requirePrivacyAuthorize({
              success: () => { this._privacyOk = true; doSave(); },
              fail: () => {
                wx.hideLoading();
                wx.previewImage({ urls: [filePath], complete() { wx.showToast({ title: '长按图片可保存', icon: 'none', duration: 2500 }); } });
              }
            });
          } else {
            doSave();
          }
        },
        fail: () => {
          if (wx.requirePrivacyAuthorize) {
            wx.requirePrivacyAuthorize({
              success: () => { this._privacyOk = true; doSave(); },
              fail: () => {
                wx.hideLoading();
                wx.previewImage({ urls: [filePath], complete() { wx.showToast({ title: '长按图片可保存', icon: 'none', duration: 2500 }); } });
              }
            });
          } else {
            doSave();
          }
        }
      });
    } else if (wx.requirePrivacyAuthorize) {
      wx.requirePrivacyAuthorize({
        success: () => { this._privacyOk = true; doSave(); },
        fail: () => {
          wx.hideLoading();
          wx.previewImage({ urls: [filePath], complete() { wx.showToast({ title: '长按图片可保存', icon: 'none', duration: 2500 }); } });
        }
      });
    } else {
      doSave();
    }
  },

  saveToGallery() {
    if (!this.data.drawReady) { wx.showToast({ title: '请稍候', icon: 'none' }); return; }
    wx.showLoading({ title: '保存中...' });
    wx.createSelectorQuery().in(this).select('#mindmapCanvas').fields({ node: true }).exec(res => {
      if (!res[0] || !res[0].node) { wx.hideLoading(); wx.showToast({ title: '未就绪', icon: 'none' }); return; }
      wx.canvasToTempFilePath({
        canvas: res[0].node,
        success: r => this._doSaveImage(r.tempFilePath),
        fail: () => { wx.hideLoading(); wx.showToast({ title: '导出失败', icon: 'none' }); }
      });
    });
  },

  goBack(){wx.navigateBack();}
});
