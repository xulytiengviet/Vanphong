function mountStudio(root) {
  const lifecycle = new AbortController();
  const intake = isLocal && state.role === 'front';
  const action = (id, name, glyph, cls='') =>
    `<button id="${id}" class="${cls}" title="${name}" aria-label="${name}">${icon(glyph)}<span>${name}</span></button>`;
  const slider = (id, label, value) => `<label for="${id}">${label}<output id="${id}Val">${value}%</output></label>
    <input type="range" id="${id}" value="${value}">`;
  const tools = root.querySelectorAll('section');
  root.innerHTML = `
    <div class="mast"><div class="row">
      <strong>${icon('scan-line')} Văn phòng</strong>
      <nav>${action('studio','Scan tài liệu','scan','active')}${action('ocr','OCR tiếng Việt','scan-text')}${action('pdf','Công cụ PDF','files')}</nav>
      ${action('help','Hướng dẫn','circle-help')}
    </div></div>
    <div class="wrap">
    <div id="workspace">
      <div class="intro"><div><h1>Scan tài liệu</h1><p>${intake?'Chọn ảnh, điều chỉnh rồi nhấn “OCR và điền hồ sơ”.':'Khử bóng, làm trắng nền và xuất bản scan rõ nét.'}</p></div>
      <div class="actions">${action('camera','Chụp ảnh','camera','outline')}${action('upload','Chọn ảnh','upload','primary')}</div></div>
      <input type="file" hidden id="photo" accept="image/jpeg,image/png,image/webp">
      <input type="file" hidden id="snap" accept="image/*" capture="environment">
      <div class="layout">
      <section class="viewer">
        <div class="filebar">${icon('image')}<b id="filename">Trích lục thửa đất</b><small id="sample">Ảnh mẫu</small>
          ${action('turn','Xoay phải','rotate-cw','square')}${action('expand','Toàn màn hình','maximize','square')}</div>
        <div id="stage">
          <div id="paper"><canvas id="result"></canvas><canvas id="source"></canvas></div>
          <span class="tag">Ảnh gốc</span><span class="tag right">Sau xử lý</span>
          <div id="divider"><i>${icon('chevrons-left-right')}</i></div>
          <input aria-label="So sánh trước và sau" type="range" id="split" value="50">
        </div>
        <div class="caption">${icon('move-horizontal')} Kéo để so sánh trước và sau</div>
      </section>
      <section class="controls">
        <div class="row"><h2>${icon('sliders-horizontal')} Điều chỉnh</h2>${action('reset','Đặt lại','rotate-ccw')}</div>
        <div class="modes">${action('ai','AI Clean','sparkles','active')}${action('mono','Đen trắng','contrast')}${action('original','Gốc','image')}</div>
        ${slider('power','Khử bóng',100)}${slider('white','Làm trắng nền',75)}
        <div id="info" role="status"></div>
        <div class="exports">${action('png','Tải PNG','download','primary')}${action('savePdf','Tải PDF','file-down','outline')}</div>
        ${action('read',intake?'OCR và điền hồ sơ':'Nhận dạng chữ (OCR)','scan-text')}
      </section></div>
    </div>
    <div id="recognition" hidden></div><div id="pdfTools" hidden></div>
    <div class="privacy">${icon('shield-check')} Tài liệu được xử lý ngay trên thiết bị của bạn.</div>
    </div>`;
  $('recognition').append(tools[isLocal?0:1]);
  $('pdfTools').append(tools[isLocal?1:2]);
  paint();
  for(const id of ['studio','ocr','pdf']) $(id).onclick=()=>{
    ['workspace','recognition','pdfTools'].forEach((panel,i)=>{
      const tab=['studio','ocr','pdf'][i];
      $(panel).hidden=id!==tab;
      $(tab).classList.toggle('active',id===tab);
      $(tab).setAttribute('aria-pressed',id===tab);
    });
    if(id==='studio') fit();
  };
  $('help').onclick=()=>pop('Hướng dẫn scan',`<div class="stack"><p>Chụp thẳng, lấy sát mép giấy hoặc kéo ảnh JPG, PNG, WebP tối đa 30 MB vào vùng xem trước. Bạn cũng có thể dán ảnh bằng Ctrl + V.</p>
  <p>Kéo vạch giữa để đối chiếu. ${isLocal?'Mô hình AI và OCR chạy từ máy cá nhân.':'Lần đầu dùng AI Clean cần mạng để tải mô hình.'} Khi AI không khả dụng, bộ lọc nhanh sẽ thay thế. Giảm mức làm trắng nếu mực nhạt. Luôn giữ bản gốc.</p>
  <p>Tải bản đã xử lý hoặc chọn nhận dạng chữ. OCR cũng đọc từng trang PDF. Quản lý hồ sơ và đăng nhập sử dụng bộ cài trên máy cá nhân.</p>
  <p><a href="https://github.com/xulytiengviet/lamdep">lamdep</a> · <a href="https://github.com/nccong85/illum-deshadow">illum-deshadow by Nguyen Chi Cong</a> · Trọng số CC BY-SA 4.0 · Mã Apache-2.0</p></div>`);
  const src=$('source'), out=$('result'), stage=$('stage'), info=$('info');
  let mode='ai', worker, timer, pending=false, busy=false, fallback=false, generation=0;
  function fit(){
    const scale=Math.min((stage.clientWidth-34)/src.width,(stage.clientHeight-48)/src.height);
    $('paper').style.width=src.width*scale+'px';
    $('paper').style.height=src.height*scale+'px';
    compare();
  }
  function compare(){
    const pos=$('split').value;
    $('divider').style.left=pos+'%';
    src.style.clipPath='inset(0 '+Math.max(0,(src.clientWidth/2+(50-pos)*stage.clientWidth/100))+'px 0 0)';
  }
  const resize = new ResizeObserver(fit);
  resize.observe(stage);
  window.disposeStudio = () => {
    ++generation;
    lifecycle.abort();
    resize.disconnect();
    stop();
    document.body.classList.remove('expanded');
    window.disposeStudio = null;
  };
  $('split').oninput=compare;
  $('expand').onclick=()=>{
    const full=document.body.classList.toggle('expanded');
    $('expand').title=full?'Thu nhỏ':'Toàn màn hình';
    $('expand').setAttribute('aria-label',$('expand').title);
    $('expand').innerHTML=icon(full?'minimize':'maximize');
    paint();
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && document.body.classList.contains('expanded')) $('expand').click()},{signal:lifecycle.signal});
  function lock(value){
    for(const id of ['png','savePdf','read']) $(id).disabled=value;
  }
  function stop(){
    clearTimeout(timer);
    worker?.terminate();
    worker=null;
    pending=busy=false;
  }
  function render(pixels,quick){
    const ctx=out.getContext('2d');
    if(mode==='mono'){
      for(let i=0;i<pixels.length;i+=4){
        const grey=.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2];
        pixels[i]=pixels[i+1]=pixels[i+2]=(grey-128)*1.5+128;
      }
    }
    ctx.putImageData(new ImageData(pixels,src.width,src.height),0,0);
    info.textContent=quick?'Bộ lọc nhanh · AI chưa khả dụng. Nhấn Đặt lại để thử lại.':'AI Clean · '+src.width+' × '+src.height+' px';
    lock(false);
  }
  // Estimate local illumination from bright pixels in each tile, then interpolate.
  function quickClean(){
    const {width:w,height:h}=src, data=src.getContext('2d').getImageData(0,0,w,h).data;
    const step=Math.max(16,Math.ceil(Math.max(w,h)/26)), cols=Math.ceil(w/step), rows=Math.ceil(h/step);
    const light=new Float32Array(cols*rows).fill(80);
    for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
      const j=(y*w+x)*4,k=Math.floor(y/step)*cols+Math.floor(x/step);
      light[k]=Math.max(light[k],(data[j]+data[j+1]+data[j+2])/3);
    }
    const p=$('power').value/100, a=$('white').value/100;
    for(let y=0;y<h;y++){
      const v=Math.max(0,y/step-.5), top=Math.floor(v)*cols, bottom=Math.min(top+cols,(rows-1)*cols), fy=v%1;
      for(let x=0;x<w;x++){
        const u=Math.max(0,x/step-.5),left=Math.floor(u),right=Math.min(left+1,cols-1),fx=u%1;
        const bg=(1-fy)*((1-fx)*light[top+left]+fx*light[top+right])+fy*((1-fx)*light[bottom+left]+fx*light[bottom+right]);
        const gain=1+p*(Math.max(1,244/bg)-1);
        for(let j=(y*w+x)*4,c=0;c<3;c++){
          const value=data[j+c]*gain;
          data[j+c]=value+a*Math.max(0,value-170)*.28;
        }
      }
    }
    render(data,true);
  }
  function update(){
    lock(true);
    if(mode==='original'){
      stop();
      out.getContext('2d').drawImage(src,0,0);
      info.textContent='Giữ nguyên màu và ánh sáng';
      lock(false);
      return;
    }
    if(fallback) return quickClean();
    if(busy){pending=true;return}
    busy=true;
    info.textContent=worker?'Đang điều chỉnh…':'Đang tải AI Clean…';
    function fail(){stop();fallback=true;quickClean()}
    try{
      let image;
      if(!worker){
        worker=new Worker(isLocal ? 'vendor/worker.js' : '/lamdep/studio/worker.js');
        worker.onerror=fail;
        worker.onmessage=({data})=>{
          clearTimeout(timer);
          busy=false;
          if(data.error) console.warn(data.error); if(data.error || data.pixels?.length!==src.width*src.height*4) return fail();
          if(pending){pending=false;update();return}
          render(data.pixels,false);
        };
        image=src.getContext('2d').getImageData(0,0,src.width,src.height);
      }
      timer=setTimeout(fail,30000);
      worker.postMessage({image,mode:'fp16',power:$('power').value,white:$('white').value},image?[image.data.buffer]:[]);
    }catch{fail()}
  }
  function select(id){
    mode=id;
    for(const key of ['ai','mono','original']){
      $(key).classList.toggle('active',key===id);
      $(key).setAttribute('aria-pressed',key===id);
    }
    for(const key of ['power','white']){
      $(key).disabled=id==='original';
      $(key+'Val').value=$(key).value+'%';
    }
    update();
  }
  for(const key of ['ai','mono','original']) $(key).onclick=()=>select(key);
  for(const key of ['power','white']){
    $(key).oninput=()=>{$(key+'Val').value=$(key).value+'%';lock(true)};
    $(key).onchange=update;
  }
  $('reset').onclick=()=>{
    fallback=false;
    $('power').value=100;$('white').value=75;$('split').value=50;
    compare();select('ai');
  };
  function refresh(){
    stop();
    out.width=src.width;out.height=src.height;
    out.getContext('2d').drawImage(src,0,0);
    $('split').value=50;
    fit();select(mode);
  }
  $('turn').onclick=()=>{
    const copy=document.createElement('canvas');
    copy.width=src.width;copy.height=src.height;
    copy.getContext('2d').drawImage(src,0,0);
    src.width=copy.height;src.height=copy.width;
    const ctx=src.getContext('2d');
    ctx.setTransform(0,1,-1,0,src.width,0);
    ctx.drawImage(copy,0,0);ctx.resetTransform();
    refresh();
  };
  async function openPhoto(file){
    if(!file)return;
    const id=++generation;
    try{
      if(file.size>30000000 || !/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type))throw Error();
      const img=await createImageBitmap(file);
      if(id!==generation){img.close();return}
      const scale=Math.min(1,4096/Math.max(img.width,img.height),Math.sqrt(8000000/(img.width*img.height)));
      src.width=Math.max(1,Math.floor(img.width*scale));src.height=Math.max(1,Math.floor(img.height*scale));
      const ctx=src.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,src.width,src.height);
      ctx.drawImage(img,0,0,src.width,src.height);img.close();
      $('filename').textContent=file.name;$('sample').hidden=true;
      refresh();
    }catch{notify('Không mở được ảnh. Chọn JPG, PNG hoặc WebP tối đa 30 MB.')}
  }
  $('camera').onclick=()=>$('snap').click();
  $('upload').onclick=()=>$('photo').click();
  for(const id of ['photo','snap']) $(id).onchange=e=>{openPhoto(e.target.files[0]);e.target.value=''};
  stage.ondragover=e=>e.preventDefault();
  stage.ondrop=e=>{e.preventDefault();openPhoto(e.dataTransfer.files[0])};
  document.addEventListener('paste',e=>{if(!dlg.open && !$('workspace').hidden)openPhoto(e.clipboardData.files[0])},{signal:lifecycle.signal});
  $('read').onclick=async()=>{
    if (document.body.classList.contains('expanded')) $('expand').click();
    $('ocr').click();
    if(!$('progress').previousElementSibling.querySelector('button').disabled){
      $('scanFile').value='';
      $('recognition').scrollIntoView({block:'start'});
      await scan(out);
    }
  };
  $('png').onclick=()=>out.toBlob(blob=>blob?download(blob,'Ban-scan.png'):notify('Không thể xuất PNG'));
  $('savePdf').onclick=async()=>{
    try{
      const doc=await PDFLib.PDFDocument.create();
      const image=await doc.embedJpg(out.toDataURL('image/jpeg',.96));
      const {width,height}=image.scaleToFit(...(image.width>image.height?[842,595]:[595,842]));
      doc.addPage([width,height]).drawImage(image,{width,height});
      download(await doc.save(),'Ban-scan.pdf');
    }catch{notify('Không thể tạo PDF. Hãy thử tải PNG.')}
  };
  function example(){
    src.width=900;src.height=1180;
    const c=src.getContext('2d');
    c.fillStyle='#f9f8ee';c.fillRect(0,0,900,1180);
    c.lineWidth=2;c.strokeStyle='#54544f';c.strokeRect(42,40,816,1096);
    function line(str,x,y,size=23,bold=false,align='left'){
      c.font=(bold?'bold ':'')+size+'px "Times New Roman",serif';c.textAlign=align;
      c.fillText(str,x,y);
    }
    c.fillStyle='#242722';
    line('VĂN PHÒNG ĐĂNG KÝ ĐẤT ĐAI',450,108,25,true,'center');
    line('────────────',450,140,19,false,'center');
    line('TRÍCH LỤC BẢN ĐỒ ĐỊA CHÍNH',450,215,39,true,'center');
    line('Tài liệu minh họa',450,260,25,false,'center');
    line('1. Thửa đất số: 128                         Tờ bản đồ số:  05',92,336,27,true);
    line('2. Diện tích:  245,0 m²                   Mục đích:  Đất ở',92,386,27);
    line('3. Sơ đồ thửa đất',92,436,27,true);
    c.save();c.translate(90,470);c.beginPath();c.rect(0,0,720,410);c.clip();
    const path=(d,color='#474b44',width=2,fill)=>{
      const p=new Path2D(d);c.lineWidth=width;c.strokeStyle=color;if(fill){c.fillStyle=fill;c.fill(p)}c.stroke(p)
    };
    c.rotate(-.23);
    for(let x=-150;x<760;x+=155)path('M'+x+' 0v396');
    path('M-130 120H800 M-130 396H800 M-130 465H800 M120 465v200 M332 465v200 M538 465v200');
    c.setLineDash([18,10]);path('M-130 431H800');c.setLineDash([]);
    path('M160 120H470V396H160Z','#a63023',5,'#f4d6ac');
    c.fillStyle='#282920';
    for(let [x,y,s] of [[315,247,'128'],[315,286,'245,0'],[80,260,'127'],[550,260,'129'],[236,72,'115'],[396,72,'116'],[315,441,'Đường giao thông'],[315,151,'17,50'],[315,381,'17,50']])line(s,x,y,26,true,'center');
    path('M270 258h90');
    c.restore();c.strokeRect(90,470,720,410);
    line('Tỷ lệ 1 : 500',450,919,24,false,'center');
    line('Người lập bản vẽ',220,979,25,true,'center');line('Người kiểm tra',650,979,25,true,'center');
    c.strokeStyle=c.fillStyle='#bd392fc9';c.lineWidth=5;
    for(const r of [66,55]){c.beginPath();c.arc(602,1051,r,0,Math.PI*2);c.stroke()}
    line('MẪU',602,1062,30,true,'center');
    c.strokeStyle='#234887';c.lineWidth=3;
    for(const x of [140,618]){c.save();c.translate(x,1068);c.stroke(new Path2D('M0 28Q150 -105 90 -53T55 24Q123 -62 110 -16T144 -10L154 -20L149 -9L213 -34M20 21L192 2'));c.restore()}
    const shade=c.createLinearGradient(0,900,780,200);
    shade.addColorStop(0,'#1a1a2bd1');shade.addColorStop(.48,'#39354275');shade.addColorStop(.64,'#473b3222');shade.addColorStop(1,'#44362408');
    c.fillStyle=shade;c.fillRect(0,0,900,1180);
    refresh();
  }
  example();
  $('studio').click();
}

if (!isLocal) mountStudio($('main'));
