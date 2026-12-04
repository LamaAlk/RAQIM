import { useEffect, useRef } from 'react';
import type { DeskBook } from '../types';

export function DeskPreviewBook({ books, book, select, update, close }: {
  books: DeskBook[];
  book: DeskBook;
  select: (id: string) => void;
  update?: (book: DeskBook) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const pageCount = Math.max(2, book.pages.length);
  const spread = Math.min(Math.floor((pageCount - 1) / 2), Math.max(0, book.spread ?? 0));
  return (
    <dialog ref={dialog} onCancel={close} dir="rtl" aria-label="محتوى دفاتر المكتب"
      className="m-auto w-[min(92vw,720px)] max-h-[90dvh] rounded-xl bg-[#30251e] p-4 text-sm text-[#fff1da] backdrop:bg-black/55">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select value={book.id} aria-label="الدفتر" className="rounded bg-[#4a392d] p-2" onChange={e=>select(e.currentTarget.value)}>
          {books.map((item,index)=><option key={item.id} value={item.id}>{item.title||`الدفتر ${index+1}`}</option>)}
        </select>
        <button type="button" onClick={close} className="rounded border px-2 py-1">إغلاق</button>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {[spread * 2, spread * 2 + 1].map(index => <textarea key={index} aria-label={`صفحة ${index+1}`}
          readOnly={!update} value={book.pages[index] ?? ''} className="min-h-44 rounded bg-[#f8eedb] p-3 text-stone-900"
          onChange={e => {
            const pages = Array.from({length:Math.max(pageCount,index+1)},(_,i)=>book.pages[i]??'');
            pages[index]=e.currentTarget.value;
            update?.({...book,pages});
          }} />)}
      </div>
      {update && <div className="mt-3 flex items-center gap-3">
        <button type="button" disabled={spread===0} onClick={()=>update({...book,spread:spread-1})}>السابق</button>
        <span>{spread+1}</span>
        <button type="button" onClick={()=>{
          const next=spread+1;
          const pages=Array.from({length:Math.max(pageCount,next*2+2)},(_,i)=>book.pages[i]??'');
          update({...book,pages,spread:next});
        }}>التالي</button>
      </div>}
    </dialog>
  );
}
