import { useEffect, useState } from 'react';
import { readProfilePhoto, saveProfilePhoto, linkGoogleEmail, linkedGoogleEmail } from '../../cloud/cloud';
import { compressPicture } from '../../utils/compressPicture';
export function ProfilePhoto({uid,name,size=36}:{uid:string;name:string;size?:number}){
 const [photo,setPhoto]=useState('');
 useEffect(()=>{let alive=true;setPhoto('');const load=()=>void readProfilePhoto(uid).then(v=>{if(alive)setPhoto(v)}).catch(()=>{});load();window.addEventListener('raqim:profile-photo',load);return()=>{alive=false;window.removeEventListener('raqim:profile-photo',load)}},[uid]);
 return <span style={{width:size,height:size}} className="shrink-0 rounded-full overflow-hidden bg-[#e8e3d8] text-[#51493c] grid place-items-center font-bold">{photo?<img src={photo} alt={name} className="h-full w-full object-cover"/>:Array.from(name||'؟')[0]}</span>;
}
export function ProfilePhotoEditor({uid,name}:{uid:string;name:string}){
 const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);
 const change=async(file?:File)=>{setBusy(true);setMessage('');try{let data='';if(file){if(!file.type.startsWith('image/'))throw Error('اختاري صورة.');data=await compressPicture(file,240);if(data.length>100000)data=await compressPicture(file,160);}await saveProfilePhoto(uid,data);window.dispatchEvent(new Event('raqim:profile-photo'));setMessage('تم الحفظ.');}catch{setMessage('تعذر حفظ الصورة. تأكدي من الاتصال وتفعيل إعدادات الصور.');}finally{setBusy(false)}};
 return <div className="flex flex-col gap-2 text-xs"><div className="flex items-center gap-3"><ProfilePhoto uid={uid} name={name} size={64}/><div><strong>الصورة الشخصية</strong><p>تظهر حسب خصوصية صحيفتك.</p></div></div><input aria-label="تغيير الصورة الشخصية" type="file" accept="image/*" disabled={busy} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(f)void change(f)}}/><button type="button" disabled={busy} className="rounded border p-2" onClick={()=>void change()}>إزالة الصورة</button><span role="status">{message}</span></div>;
}
export function GoogleEmailLink(){
 const [email,setEmail]=useState('');const [msg,setMsg]=useState('');const [busy,setBusy]=useState(false);
 useEffect(()=>{let alive=true;void linkedGoogleEmail().then(v=>{if(alive)setEmail(v)}).catch(()=>{});return()=>{alive=false}},[]);
 return <div className="flex flex-col gap-2 text-xs"><strong>ربط كودك ببريد Google</strong>{email?<span dir="ltr">{email}</span>:<><p>اربطي حساب Google بعد دخولك بالكود، ليبقى نفس الكود ونفس بياناتك. البريد لا يظهر للأصدقاء.</p><button type="button" disabled={busy} className="rounded border p-2" onClick={async()=>{setBusy(true);try{await linkGoogleEmail()}catch{setMsg('تعذر الربط. تحققي من تفعيل Google في إعدادات رقيم.');setBusy(false)}}}>ربط حساب Google</button></>}<span role="status">{msg}</span></div>;
}
