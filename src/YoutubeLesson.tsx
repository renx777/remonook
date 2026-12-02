import {useContext,useState} from 'react';
import {Play,ChevronDown} from 'lucide-react';
import {NoteMetadataContext} from './NoteMetadataContext';
import {noteTrait,setNoteTrait} from './traits-block.mjs';
import {MediaContent} from './MediaContent';
import './youtube-course.css';

export function YoutubeLesson({id,href,assets,showTraits,onToggleTraits,hasTraits}:{
  id:string;href:string;assets:Map<string,Blob>;showTraits:boolean;onToggleTraits:()=>void;hasTraits:boolean;
}) {
  const ctx=useContext(NoteMetadataContext);
  const [playerOpen,setPlayerOpen]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  if (!ctx) return null;
  const status=String(noteTrait(ctx.doc,id,'Status')||'To watch');
  const channel=noteTrait(ctx.doc,id,'Channel');
  const length=noteTrait(ctx.doc,id,'Length');
  const changeStatus=async(value:string)=>{
    if (!ctx.save||ctx.disabled||saving) return;
    setSaving(true);
    setError('');
    try { await ctx.save(doc=>setNoteTrait(doc,id,'Status',value)); }
    catch(error) { setError((error as Error).message); }
    finally { setSaving(false); }
  };
  return <section className="youtube-lesson" aria-label="YouTube lesson">
    <div className="youtube-lesson-actions">
      <button type="button" className="youtube-watch" aria-expanded={playerOpen} onClick={()=>setPlayerOpen(!playerOpen)}>
        <Play size={15}/>{playerOpen?'Hide video':'Watch & take notes'}
      </button>
      <span className="youtube-lesson-meta">{[channel,length].filter(Boolean).join(' · ')}</span>
      <select aria-label="Lesson status" value={status} disabled={!ctx.save||ctx.disabled||saving} onChange={event=>void changeStatus(event.target.value)}>
        {!['To watch','Watching','Watched'].includes(status)&&<option>{status}</option>}
        <option>To watch</option><option>Watching</option><option>Watched</option>
      </select>
      {hasTraits&&<button type="button" className="youtube-traits-toggle" aria-expanded={showTraits} onClick={onToggleTraits}>
        Traits <ChevronDown size={13}/>
      </button>}
    </div>
    {error&&<p role="alert">{error}</p>}
    {playerOpen&&<MediaContent key={href} nodeId={id} text={href} media={[]} assets={assets}/>}
  </section>;
}
