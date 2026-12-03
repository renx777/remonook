import {snapshotIndex} from './outline-snapshot.mjs';
import {hasTag} from './tags.mjs';
import {isTraitsBlock,noteTrait,traitView} from './traits-block.mjs';
import {youtubeRef} from './youtube.mjs';

/** Follow the collection's original bullet order, skipping non-video notes. */
export function youtubeLessonNeighbors(doc,id){
 const idx=snapshotIndex(doc.tables.bullets),lesson=idx.byId.get(id),parent=idx.byId.get(lesson?.parentId);
 if(!parent)return null;
 const source=parent.mirrorSourceId||parent.id;
 const course=youtubeRef(noteTrait(doc,source,'YouTube'));
 if(!(course?.list&&!course.video)&&!hasTag(parent.text,'youtubesearch')&&!hasTag(parent.text,'views')&&traitView(doc,source).recipe!=='video')return null;
 const lessons=(idx.children.get(parent.id)||[]).filter(node=>!isTraitsBlock(node)&&
  youtubeRef(noteTrait(doc,node.mirrorSourceId||node.id,'YouTube'))?.video);
 const at=lessons.findIndex(node=>node.id===id);
 if(at<0)return null;
 return {previous:lessons[at-1]||null,next:lessons[at+1]||null,position:at+1,total:lessons.length};
}
