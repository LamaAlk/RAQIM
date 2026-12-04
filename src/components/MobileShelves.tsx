import React,{useEffect,useState} from 'react';
export function usePhoneWorkspace(){
 const query='(max-width: 767px) and (orientation: portrait), (max-height: 500px) and (pointer: coarse) and (orientation: landscape)';
 const [phone,setPhone]=useState(()=>window.matchMedia(query).matches);
 useEffect(()=>{const m=window.matchMedia(query);const change=()=>setPhone(m.matches);m.addEventListener('change',change);change();return()=>m.removeEventListener('change',change)},[]);
 return phone;
}
export function MobileShelves({board,books,children}:{board:React.ReactNode;books:React.ReactNode;children:React.ReactNode}){
 const [landscape,setLandscape]=useState(()=>window.matchMedia('(orientation: landscape)').matches);
 const [focus,setFocus]=useState<'board'|'desk'|null>(null);
 useEffect(()=>{const m=window.matchMedia('(orientation: landscape)');const change=()=>{setLandscape(m.matches);setFocus(null)};m.addEventListener('change',change);return()=>m.removeEventListener('change',change)},[]);
 const close=()=>setFocus(null);
 return <section dir="rtl" style={{background:'var(--part-wall,#44372e)',color:'#f5ead8',padding:12,minHeight:'70dvh',display:'flex',flexDirection:'column',gap:14}}>
 <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><strong>رقيم · مكتبتي</strong>{focus&&<button onClick={close}>رجوع ×</button>}</div>
 <div style={{display:'grid',gridTemplateColumns:landscape&&!focus?'minmax(0,3fr) minmax(0,1fr)':'minmax(0,1fr)',gap:12}}>
 <div style={{display:focus==='desk'?'none':'block'}}>
 <div style={{position:'relative',height:focus==='board'?'75dvh':landscape?'65dvh':'min(52vw,260px)',background:'#eee9dd',overflow:'hidden',transition:'height .3s'}}>
 {board}
 {!focus&&<button aria-label="تكبير السبورة" onClick={()=>setFocus('board')} style={{position:'absolute',inset:0,zIndex:15,background:'transparent'}}/>}
 </div><button onClick={()=>setFocus(focus==='board'?null:'board')} style={{padding:8}}>{focus==='board'?'تصغير السبورة':'تكبير السبورة ⤢'}</button>
 </div>
 <div style={{display:focus?'none':'block'}}><strong>الدفاتر والكتب</strong><div style={{position:'relative',minHeight:150}}>{books}</div><div style={{height:14,background:'var(--part-table,#bd9b72)',boxShadow:'0 5px 8px #0005',borderBottom:'3px solid #b99a61'}}/>
 <button onClick={()=>setFocus('desk')} style={{display:'block',marginTop:20,padding:'12px 16px',background:'#74634f',borderRadius:5}}>فتح الصحيفة والتقويم</button><div style={{height:12,marginTop:10,background:'var(--part-table,#bd9b72)',borderBottom:'3px solid #b99a61'}}/></div>
 </div>
 {focus==='desk'&&<div style={{position:'relative',minHeight:'75dvh',background:'#f5f1e7',color:'#302820'}}>{children}</div>}
 </section>
}
