import {tagRegistryVersion,tagsInText} from './tags.mjs';
import {Extension} from '@tiptap/core';
import {Plugin} from '@tiptap/pm/state';
import {Decoration,DecorationSet} from '@tiptap/pm/view';
import {tagColor} from './relations.mjs';
export function tagHighlight(getCode:()=>string){return Extension.create({name:'remoTags',addProseMirrorPlugins(){let previousDoc:unknown,previousVersion=-1,cached=DecorationSet.empty;return [new Plugin({props:{decorations(state){if(getCode())return DecorationSet.empty;if(previousDoc===state.doc&&previousVersion===tagRegistryVersion())return cached;previousVersion=tagRegistryVersion();const decorations:Decoration[]=[];state.doc.descendants((node,pos)=>{if(!node.isText||node.marks.some(m=>['remoCode','code','remoMask'].includes(m.type.name)))return;for(const {start,end,raw} of tagsInText(node.text))decorations.push(Decoration.inline(pos+start,pos+end,{class:'editor-tag',style:`color:${tagColor(raw)};background:${tagColor(raw)}15;border-radius:3px`}));});previousDoc=state.doc;cached=DecorationSet.create(state.doc,decorations);return cached;}}})];}});}
