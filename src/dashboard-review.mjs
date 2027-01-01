import {localDate} from './calendar-events.mjs';
import {dashboard,shiftDay,saveDashboardTab,addWidget,visibleWidgets,updateWidget,
 dashboardTabs,WIDGET_LIMIT,widgetCatalog,widgetLayout} from './dashboard.mjs';

export const starters=[
 {name:'Blank',kinds:[]},
 {name:'Work',kinds:['agenda','inbox','countdowns','workdays','focus','capture','shortcuts','pins']},
 {name:'Learning',kinds:['continue','study','reading','rediscover','capture']},
 {name:'Weekly review',kinds:['weekly','month','query','habits','anniversary','study','agenda']}
];

export function createTab(doc,id,title,starter,uuid=()=>crypto.randomUUID()){
 const preset=starters.find(s=>s.name===starter);
 if(!preset||id==='today'||dashboard(doc).tabs?.[id])throw Error('Choose a new tab.');
 const tab=saveDashboardTab(doc,id,{title});
 return preset.kinds.reduce((current,kind)=>addWidget(current,kind,uuid,id),tab);
}

export function moveToTab(doc,id,tabId){
 const value=dashboard(doc),widget=value.widgets[id];
 if(!widget||widget.removed||!dashboardTabs(value).some(t=>t.id===tabId))throw Error('Widget or tab unavailable.');
 if((widget.tabId||'today')===tabId)return doc;
 const others=visibleWidgets(value,tabId);
 if(others.length>=WIDGET_LIMIT)throw Error('That tab already has 16 widgets.');
 const layouts={};
 for(const bp of ['lg','md','sm']){
  const {w,h}=widgetLayout([widget],bp)[0];
  const y=Math.max(0,...widgetLayout(others,bp).map(item=>item.y+item.h));
  layouts[bp]={w,h,x:0,y};
 }
 const settings={...widget.settings};
 delete settings.mobileOrder;
 return updateWidget(doc,id,{tabId,settings,layouts,order:Math.max(-1,...others.map(w=>w.order))+1});
}

export function findWidgets(query){
 const terms=query.toLowerCase().trim().split(/\s+/);
 return widgetCatalog.filter(w=>terms.every(term=>(w.title+' '+w.description+' '+w.kind).toLowerCase().includes(term)));
}

// Build a calendar week in local time. Include the same elapsed days of the previous week.
export function weeklyActivity(doc,today,weekStart,offset=0){
 const index=(new Date(today+'T12:00:00').getDay()-weekStart+7)%7;
 const start=shiftDay(today,7*offset-index);
 const days=Array.from({length:14},(_,i)=>({date:shiftDay(start,i-7),focus:0,reviews:0,reading:0,habits:0}));
 const byDate=new Map(days.map(day=>[day.date,day]));
 function add(date,key,amount=1){
  const day=byDate.get(date);
  if(day&&date<=today)day[key]+=amount;
 }
 const data=dashboard(doc);
 for(const s of Object.values(data.focusSessions))add(localDate(new Date(s.endedAt)),'focus',s.minutes);
 for(const log of doc.tables.review_logs)add(localDate(new Date(log.reviewedAtEpochMillis)),'reviews');
 for(const book of Object.values(doc.web.readingProgress||{}))
  for(const date of Object.values(book.units||{}))add(date,'reading');
 for(const [key,done] of Object.entries(data.checks))if(done)add(key.slice(-10),'habits');
 const length=offset===0?index+1:7;
 return {days:days.slice(7),previous:days.slice(0,length),length};
}
