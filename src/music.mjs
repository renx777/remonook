import {galleryItems} from './gallery.mjs';
export const musicItems=(doc,id)=>galleryItems(doc,id).filter(m=>['audio','youtube','spotify'].includes(m.kind));
