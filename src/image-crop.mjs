// Cropping an uploaded picture: the rectangle maths (pure, tested) and the document change.
// A crop saves a new file and points the same attachment row at it, so it is one undoable edit and
// the original file stays available to undo. Image-occlusion cards keep their own copies of a
// picture, so cropping the original never moves their masks; the copies themselves can't be cropped.

/** Aspect presets: [label, width/height or 0 for free]. */
export const CROP_ASPECTS=[['Free',0],['Square',1],['4:3',4/3],['16:9',16/9],['3:4',3/4]];
/** Smallest crop, in image pixels. */
export const MIN_CROP=16;

/**
 * A crop rectangle {x,y,w,h} in image pixels, kept inside the image, at least MIN_CROP, and at the
 * aspect ratio when one is set. `anchor` is the fixed corner/edge while resizing ('se' by default).
 */
export function clampCrop(rect,width,height,aspect=0,anchor='se'){
 const min=Math.min(MIN_CROP,width,height);
 let {x,y,w,h}=rect;
 w=Math.max(min,Math.min(w,width));h=Math.max(min,Math.min(h,height));
 if(aspect>0){
  // Fit the larger possible box of this ratio inside w×h, then inside the image.
  if(w/h>aspect)w=h*aspect;else h=w/aspect;
  if(w>width){w=width;h=w/aspect;}if(h>height){h=height;w=h*aspect;}
  if(w<min){w=min;h=w/aspect;}if(h<min){h=min;w=h*aspect;}
 }
 // Keep the anchored side fixed while resizing from the opposite one.
 if(anchor.includes('w'))x=rect.x+rect.w-w;
 if(anchor.includes('n'))y=rect.y+rect.h-h;
 x=Math.max(0,Math.min(x,width-w));y=Math.max(0,Math.min(y,height-h));
 return {x:Math.round(x),y:Math.round(y),w:Math.round(w),h:Math.round(h)};
}
/** The starting rectangle: the whole image, or the largest centred box of the ratio. */
export function initialCrop(width,height,aspect=0){
 if(!(aspect>0))return {x:0,y:0,w:width,h:height};
 let w=width,h=w/aspect;if(h>height){h=height;w=h*aspect;}
 return clampCrop({x:(width-w)/2,y:(height-h)/2,w,h},width,height,aspect);
}
/** The type a cropped picture is saved as: JPEG stays JPEG, everything else becomes PNG. */
export const cropOutputType=mimeType=>/^image\/jpe?g$/i.test(mimeType||'')?'image/jpeg':'image/png';
export const extensionFor=type=>type==='image/jpeg'?'jpg':'png';
/** True when an attachment row is a copy used by an image-occlusion card (its masks depend on it). */
export const isOcclusionCopy=(doc,mediaId)=>Object.values(doc?.web?.occlusions||{}).some(c=>c?.mediaId===mediaId);

/** Points one attachment row at a new file. Everything else on the row (size, caption…) is kept. */
export function replaceMediaFile(doc,id,{fileName,mimeType}){
 const row=doc.tables.media.find(m=>m.id===id);if(!row)throw Error('This picture was removed.');
 if(isOcclusionCopy(doc,id))throw Error('Pictures used by image-occlusion cards can’t be cropped.');
 return {...doc,tables:{...doc.tables,media:doc.tables.media.map(m=>m.id===id?{...m,fileName,mimeType}:m)}};
}
