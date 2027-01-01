import {TypingWordmark} from './TypingWordmark';
import {RemoLogo} from './RemoLogo';
import {useEffect,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent} from 'react';
import {Icon} from './icons';
import {SocialIcon} from './SocialIcon';
import {productDescription,brandClarification,homeFaq} from './public-brand.mjs';
import './landing.css';

// The 2027 public homepage. It is pre-rendered at build time (scripts/public-pages.mjs),
// so the first render must not touch window or storage. Motion is CSS-driven and
// switched off by prefers-reduced-motion; pointer effects only add CSS variables.

const ticker=['Nested outlines','Flashcards','FSRS spaced repetition','Multiple choice','Image occlusion','Mind maps','Canvas','Calendar & reminders','PDF & EPUB reader','Collections','Pages','Offline first','Sync across devices','AI apps via MCP','15 themes'];

const mcq={question:'Which part of a neuron receives signals?',options:['Axon','Dendrite','Myelin sheath','Synaptic cleft'],answer:1};

const shelf:{title:string;meta:string;hue:number}[]=[
 {title:'Arrival',meta:'Movie · 2016',hue:212},
 {title:'Dune',meta:'Book · 1965',hue:32},
 {title:'Cosmos',meta:'TV · 1980',hue:268},
 {title:'Kind of Blue',meta:'Album · 1959',hue:198},
];

const themes=['#f8f8f2','#f4ecd8','#e9f1ec','#0f1115','#151a2c','#1d1626','#0d1f1c','#22201c'];

function Spot({children,className='',style}:{children:React.ReactNode;className?:string;style?:CSSProperties}){
 // A card whose highlight follows the pointer. Pure decoration.
 const move=(e:ReactPointerEvent<HTMLElement>)=>{const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--mx',`${e.clientX-r.left}px`);e.currentTarget.style.setProperty('--my',`${e.clientY-r.top}px`);};
 return <article className={`landing-tile ${className}`} style={style} onPointerMove={move}>{children}</article>;
}

function TileHead({icon,kicker,title}:{icon:string;kicker:string;title:string}){
 return <header className="landing-tile-head"><span className="landing-tile-icon"><Icon name={icon} size={17}/></span><span className="landing-tile-kicker">{kicker}</span><h3>{title}</h3></header>;
}

export function Landing({onSignIn,signedIn=false}:{onSignIn:()=>Promise<void>;signedIn?:boolean}){
 const [view,setView]=useState<'notes'|'study'>('notes'),[revealed,setRevealed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [pick,setPick]=useState<number|null>(null),[scrolled,setScrolled]=useState(false);
 const stage=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  // The homepage is dark: match the browser bar and overscroll area while it is shown.
  const meta=document.querySelector<HTMLMetaElement>('meta[name="theme-color"]'),previous=meta?.content,root=document.documentElement,bg=root.style.background;
  meta?.setAttribute('content','#06070c');root.style.background='#06070c';
  return()=>{if(meta&&previous!==undefined)meta.setAttribute('content',previous);root.style.background=bg;};
 },[]);
 useEffect(()=>{
  const onScroll=()=>setScrolled(window.scrollY>12);
  onScroll();window.addEventListener('scroll',onScroll,{passive:true});
  return()=>window.removeEventListener('scroll',onScroll);
 },[]);
 useEffect(()=>{
  // Gentle 3D tilt of the hero preview, following the pointer on fine-pointer devices.
  const node=stage.current;if(!node)return;
  const still=window.matchMedia('(prefers-reduced-motion: reduce)'),fine=window.matchMedia('(pointer: fine)');
  let frame=0;
  const move=(e:PointerEvent)=>{if(still.matches||!fine.matches)return;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const x=e.clientX/window.innerWidth-.5,y=e.clientY/window.innerHeight-.5;node.style.setProperty('--tilt-x',`${(-y*7).toFixed(2)}deg`);node.style.setProperty('--tilt-y',`${(x*9).toFixed(2)}deg`);});};
  window.addEventListener('pointermove',move,{passive:true});
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('pointermove',move);};
 },[]);
 const signIn=async()=>{if(busy)return;setBusy(true);setError('');try{await onSignIn();}catch(e){const code=(e as {code?:string}).code;setError(code==='auth/popup-closed-by-user'?'Sign-in was closed. You can try again or explore as a guest.':code==='auth/popup-blocked'?'Allow the sign-in popup, or explore as a guest.':'Could not sign in. Please try again, or explore as a guest.');}finally{setBusy(false);}};
 const accountButton=(label:string)=>signedIn?<a className="landing-primary" href="#app">Open your workspace <Icon name="forward" size={16}/></a>:<button className="landing-primary" disabled={busy} onClick={()=>void signIn()}>{busy?'Opening sign-in…':label}<Icon name="forward" size={16}/></button>;
 return <div className="landing">
  <a className="landing-skip" href="#landing-content">Skip to content</a>
  <div className="landing-sky" aria-hidden="true"><span className="landing-aurora a1"/><span className="landing-aurora a2"/><span className="landing-aurora a3"/><span className="landing-grid"/><span className="landing-grain"/></div>
  <header className={`landing-header ${scrolled?'is-scrolled':''}`}>
   <div className="landing-header-inner">
    <a className="landing-brand" href="#home" aria-label="RemoNook home"><RemoLogo/><TypingWordmark/><span className="landing-beta">BETA</span></a>
    <nav aria-label="Welcome navigation"><a className="landing-preview-nav" href="#how-it-works">A look inside</a><a className="landing-features-nav" href="#everything">Features</a><a href="/guides">Guides</a><a className="landing-about-nav" href="/about">About</a>{signedIn?<a className="landing-nav-cta" href="#app">Your workspace <Icon name="forward" size={14}/></a>:<button className="landing-nav-cta" disabled={busy} onClick={()=>void signIn()}>Sign in <Icon name="forward" size={14}/></button>}</nav>
   </div>
  </header>
  <div className="landing-wrap">
   <main id="landing-content">
    <section className="landing-hero" aria-labelledby="landing-title">
     <div className="landing-intro">
      <p className="landing-eyebrow"><span/>Outline notes · Flashcards · Spaced repetition</p>
      <h1 id="landing-title"><span className="landing-hero-top">A space to think.</span><br/><span className="landing-hero-line">A way to <em className="landing-hero-emphasis"><span className="landing-hero-blue">Re</span>member <span className="landing-hero-blue">Mo</span>re</em>.</span></h1>
      <p className="landing-description">{productDescription} Capture ideas, organize information, and remember more.</p>
      <div className="landing-entry">{accountButton('Get started')}<a className="landing-guest" data-guest-entry href="#app">Try as a guest <Icon name="forward" size={16}/></a></div>
      <p className="landing-entry-note">No account needed to explore. Guest notes stay in this browser.</p>
      <div className="landing-flow" aria-label="Capture, organize, remember"><span><strong>01</strong> Capture</span><span className="landing-flow-arrow" aria-hidden="true">→</span><span><strong>02</strong> Organize</span><span className="landing-flow-arrow" aria-hidden="true">→</span><span><strong>03</strong> Remember</span></div>
      {error&&<p className="landing-error" role="alert">{error}</p>}
     </div>
     <div className="landing-stage" ref={stage}>
      <div className="landing-orbit" aria-hidden="true"><span className="landing-chip c1"><Icon name="study" size={13}/>12 cards due today</span><span className="landing-chip c2"><Icon name="sprout" size={13}/>Retention 90%</span><span className="landing-chip c3"><Icon name="tags" size={13}/>#learning</span><span className="landing-chip c4"><Icon name="desktop" size={13}/>Works offline</span></div>
      <div className="landing-preview" id="how-it-works" role="region" aria-label="Interactive notes and flashcards preview">
       <div className="landing-preview-bar"><span><span className="landing-preview-dots" aria-hidden="true"><i/><i/><i/></span>A thought, taking shape</span><div role="group" aria-label="Interactive preview"><button aria-pressed={view==='notes'} onClick={()=>setView('notes')}>Notes</button><button aria-pressed={view==='study'} onClick={()=>{setView('study');setRevealed(false);}}>Flashcard</button></div></div>
       <div className="landing-preview-body">
        {view==='notes'?<div className="landing-demo-outline"><p className="landing-demo-label">YOUR IDEAS, CONNECTED</p><div className="landing-demo-root"><span className="landing-bullet landing-parent"/><strong>Machine Learning</strong><span className="landing-demo-tag">#learning</span></div><div className="landing-demo-branch"><div className="landing-demo-topic"><span className="landing-bullet"/>Foundations</div><div className="landing-demo-question"><span className="landing-bullet"/>How does a model learn?<span className="landing-question-tag">Q</span></div><div className="landing-demo-answer"><span className="landing-bullet"/>By finding patterns in examples.</div><div className="landing-demo-topic landing-next-topic"><span className="landing-bullet"/>Ideas to explore</div><div className="landing-demo-faint"><span className="landing-bullet"/>One thought leads to another<span className="landing-demo-caret"/></div></div><button className="landing-preview-link" onClick={()=>{setView('study');setRevealed(false);}}>Now, make it stick <Icon name="forward" size={14}/></button></div>
        :<div className="landing-demo-study"><div className="landing-demo-label"><span>FOUNDATIONS</span><span>FLASHCARD PREVIEW</span></div><div className={`landing-card3d ${revealed?'is-flipped':''}`}><div className="landing-card-face"><h2>How does a model learn?</h2></div><div className={`landing-demo-reveal ${revealed?'is-revealed':''}`} aria-live="polite">{revealed?<p>By finding patterns in examples.</p>:<p>A little recall goes a long way.</p>}</div></div><div className="landing-demo-actions"><button className="landing-demo-reveal-button" onClick={()=>setRevealed(!revealed)}>{revealed?'Try again':'Reveal answer'}<Icon name={revealed?'renewal':'forward'} size={15}/></button>{revealed&&<span className="landing-grades" aria-hidden="true"><i>Again</i><i>Hard</i><i className="is-good">Good</i><i>Easy</i></span>}</div></div>}
       </div>
       <div className="landing-preview-foot"><span><Icon name="notes" size={13}/>From a note to something you know.</span><span>Interactive preview</span></div>
      </div>
     </div>
    </section>

    <div className="landing-ticker" aria-hidden="true"><div className="landing-ticker-track">{[0,1].map(copy=><span key={copy}>{ticker.map(item=><span key={item}>{item}<b>✦</b></span>)}</span>)}</div></div>

    <section className="landing-features" aria-label="What you can do in RemoNook">
     <div><span className="landing-feature-number">01 / CAPTURE</span><h2>Outline your ideas.</h2><p>Nested notes, tags and linked ideas. Room for the big picture and every small detail.</p></div>
     <div><span className="landing-feature-number">02 / REVIEW</span><h2>Study with flashcards.</h2><p>Make flashcards, quizzes, and image occlusion cards from your notes. Review with spaced repetition or at your own pace.</p></div>
     <div><span className="landing-feature-number">03 / OWN</span><h2>Pick up where you left off.</h2><p>Keep writing when you’re offline. Sign in for automatic sync across devices, and export a full backup to keep your own copy.</p></div>
    </section>

    <section className="landing-bento-section" id="everything" aria-labelledby="landing-bento-title">
     <div className="landing-section-head"><p className="landing-eyebrow"><span/>ONE NOOK, EVERYTHING YOU KNOW</p><h2 id="landing-bento-title">Not just notes. <em>A memory that compounds.</em></h2><p>Write it once. Find it, connect it, review it and see it again right before you would have forgotten it.</p></div>
     <div className="landing-bento">
      <Spot className="t-curve">
       <TileHead icon="sprout" kicker="Spaced repetition · FSRS-6" title="Forget forgetting."/>
       <p>Every review reshapes your schedule. Cards come back just before they fade, so a few minutes a day keeps everything within reach.</p>
       <svg className="landing-curve" viewBox="0 0 520 170" role="img" aria-label="Memory falls between reviews and recovers higher after each one">
        <defs><linearGradient id="landing-curve-stroke" x1="0" x2="1"><stop offset="0" stopColor="#7cc4ff"/><stop offset="1" stopColor="#b18cff"/></linearGradient><linearGradient id="landing-curve-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#4ea8ff" stopOpacity=".28"/><stop offset="1" stopColor="#4ea8ff" stopOpacity="0"/></linearGradient></defs>
        <path className="landing-curve-area" d="M10 20 C 40 95, 60 120, 90 128 L 90 22 C 140 70, 170 92, 210 100 L 210 22 C 270 52, 320 66, 360 72 L 360 22 C 420 38, 470 46, 510 50 L 510 160 L 10 160 Z" fill="url(#landing-curve-fill)"/>
        <path className="landing-curve-line" d="M10 20 C 40 95, 60 120, 90 128 L 90 22 C 140 70, 170 92, 210 100 L 210 22 C 270 52, 320 66, 360 72 L 360 22 C 420 38, 470 46, 510 50" fill="none" stroke="url(#landing-curve-stroke)" strokeWidth="3" strokeLinecap="round"/>
        {[90,210,360].map((x,i)=><g key={x} className="landing-curve-review"><circle cx={x} cy="22" r="6"/><text x={x} y="12" textAnchor="middle">Review {i+1}</text></g>)}
       </svg>
      </Spot>
      <Spot className="t-mcq">
       <TileHead icon="learn" kicker="Multiple choice" title="Quiz yourself."/>
       <p className="landing-mcq-q">{mcq.question}</p>
       <div className="landing-mcq" role="group" aria-label="Sample multiple choice question">{mcq.options.map((option,i)=><button key={option} className={pick===null?'':i===mcq.answer?'is-right':i===pick?'is-wrong':'is-dim'} aria-pressed={pick===i} onClick={()=>setPick(pick===i?null:i)}><b>{'ABCD'[i]}</b>{option}</button>)}</div>
       <p className="landing-mcq-note" aria-live="polite">{pick===null?'Tap an answer.':pick===mcq.answer?'Correct. It will come back later.':'Not quite. It will come back sooner.'}</p>
      </Spot>
      <Spot className="t-occlusion">
       <TileHead icon="mask" kicker="Image occlusion" title="Hide it. Recall it."/>
       <div className="landing-occlusion" aria-hidden="true"><span className="o-shape o1"/><span className="o-shape o2"/><span className="o-shape o3"/><span className="o-mask m1">?</span><span className="o-mask m2">?</span><span className="o-label">Mask any part of a diagram</span></div>
      </Spot>
      <Spot className="t-outline">
       <TileHead icon="organize" kicker="Outlines · Links · Tags" title="Think in branches."/>
       <ul className="landing-mini-outline" aria-hidden="true"><li>Thesis<ul><li>Chapter 1 · Context <span>#draft</span></li><li>Chapter 2 · Method<ul><li>[[Survey design]]</li><li>Pilot results <span>#review</span></li></ul></li><li>Chapter 3 · Findings<ul><li>What surprised me?</li><li>Open questions</li></ul></li></ul></li><li>Reading list<ul><li>[[Thinking, Fast and Slow]]</li></ul></li></ul>
       <p>Fold, zoom, drag and link any bullet. Every idea has a place, and every place links back.</p>
      </Spot>
      <Spot className="t-collections">
       <TileHead icon="bookshelf" kicker="Collections" title="Your library of everything."/>
       <div className="landing-posters" aria-hidden="true">{shelf.map(s=><span key={s.title} style={{'--hue':s.hue} as CSSProperties}><strong>{s.title}</strong><small>{s.meta}</small></span>)}</div>
       <p>Movies, books, shows, music and games as grids, lists or tables, right inside your notes.</p>
      </Spot>
      <Spot className="t-canvas">
       <TileHead icon="mindmap" kicker="Mind maps · Canvas" title="See the shape of it."/>
       <svg className="landing-mindmap" viewBox="0 0 240 120" aria-hidden="true"><g className="mm-links"><path d="M120 60 C 90 60, 80 26, 44 24"/><path d="M120 60 C 90 60, 80 96, 44 98"/><path d="M120 60 C 150 60, 160 24, 196 22"/><path d="M120 60 C 150 60, 162 96, 198 96"/></g><g className="mm-nodes"><rect x="92" y="48" width="56" height="24" rx="12"/><rect x="14" y="14" width="56" height="20" rx="10"/><rect x="14" y="88" width="56" height="20" rx="10"/><rect x="170" y="12" width="56" height="20" rx="10"/><rect x="170" y="86" width="56" height="20" rx="10"/></g></svg>
      </Spot>
      <Spot className="t-calendar">
       <TileHead icon="calendar" kicker="Calendar · Reminders" title="Plans that remember you."/>
       <div className="landing-week" aria-hidden="true">{['M','T','W','T','F','S','S'].map((d,i)=><span key={i} className={i===2?'is-today':''}><b>{d}</b>{i===1&&<i className="ev v"/>}{i===2&&<><i className="ev b"/><i className="ev a"/></>}{i===4&&<i className="ev g"/>}</span>)}</div>
      </Spot>
      <Spot className="t-reader">
       <TileHead icon="reading" kicker="PDF & EPUB reader" title="Read, highlight, keep."/>
       <p className="landing-reader-text" aria-hidden="true">The art of remembering is the art of <mark>thinking</mark>; when we wish to fix a new thing in our mind, our effort should be to <mark className="v">connect it</mark> with something already there.</p>
      </Spot>
      <Spot className="t-ai">
       <TileHead icon="ai" kicker="AI apps · MCP" title="Bring your own assistant."/>
       <p>Connect the AI apps you already use to your notes with a personal key you control. Revoke it any time.</p>
       <code className="landing-code" aria-hidden="true"><span>›</span> add flashcards from “Photosynthesis”</code>
      </Spot>
      <Spot className="t-sync">
       <TileHead icon="refresh" kicker="Offline first" title="No signal? No problem."/>
       <p>Write offline. Changes sync on their own when you’re back, and you can always export a full backup.</p>
       <div className="landing-devices" aria-hidden="true"><span>Web</span><span>Android</span><span>Windows</span><span>macOS</span><span>iPad</span></div>
      </Spot>
      <Spot className="t-themes">
       <TileHead icon="appearance" kicker="Themes" title="Make it yours."/>
       <div className="landing-swatches" aria-hidden="true">{themes.map(c=><span key={c} style={{background:c}}/>)}</div>
      </Spot>
     </div>
    </section>

    <section className="landing-identity" aria-labelledby="landing-identity-title"><div><p className="landing-eyebrow"><span/>INDEPENDENT NOTES. CONNECTED LEARNING.</p><h2 id="landing-identity-title">What is RemoNook?</h2></div><div><p>{productDescription} It helps you capture ideas, organize information, and remember more.</p><a href="/about">Meet RemoNook <Icon name="forward" size={14}/></a></div></section>
    <section className="landing-learn" aria-labelledby="landing-learn-title"><div><p className="landing-eyebrow"><span/>A LITTLE KNOW-HOW</p><h2 id="landing-learn-title">Make your notes work for you.</h2><p>Practical walkthroughs, from your first outline to your next study session.</p><a href="/guides">Explore all guides <Icon name="forward" size={14}/></a></div><div className="landing-guide-links"><a href="/guides/study"><span>01 / FLASHCARDS</span><strong>From notes to recall</strong><Icon name="forward" size={16}/></a><a href="/guides/mcqs"><span>02 / MULTIPLE CHOICE</span><strong>Build an MCQ notebook</strong><Icon name="forward" size={16}/></a><a href="/guides/bulk-editing"><span>03 / YOUR OUTLINE</span><strong>Edit more, in fewer steps</strong><Icon name="forward" size={16}/></a></div></section>
    <section className="landing-faq" aria-labelledby="landing-faq-title"><p className="landing-eyebrow"><span/>A LITTLE MORE CLARITY</p><h2 id="landing-faq-title">A few things to know.</h2>{homeFaq.map(item=><details key={item.question}><summary>{item.question}</summary><p>{item.question==='Is RemoNook affiliated with RemNote?'?brandClarification:item.answer}{item.question==='Where can I learn to make flashcards and MCQs?'&&<> <a href="/guides">Read the guides.</a></>}</p></details>)}</section>
    <section className="landing-closing" aria-labelledby="landing-closing-title"><p className="landing-eyebrow"><span/>A place for your next thought.</p><h2 id="landing-closing-title">Start small.<br/><em>See where it goes.</em></h2><div className="landing-entry">{accountButton('Create your nook')}<a className="landing-guest" href="#app">Explore RemoNook <Icon name="forward" size={18}/></a></div><span className="landing-closing-word" aria-hidden="true">Remember More</span></section>
   </main>
   <footer className="landing-footer">
    <a className="landing-brand landing-footer-brand" href="#home" aria-label="RemoNook home"><RemoLogo/>RemoNook<span className="landing-footer-dot">.</span></a>
    <span className="landing-footer-note">Independent notes. Connected learning.<span className="landing-footer-pages"><a href="/about">About</a><a href="/guides">Guides</a></span></span>
    <nav className="landing-footer-social" aria-label="Follow RemoNook">
      <a className="landing-social-link" href="https://www.instagram.com/remonook.hq/" target="_blank" rel="noopener noreferrer" aria-label="RemoNook on Instagram, @RemoNook.hq"><span className="landing-social-mark"><SocialIcon network="instagram"/></span><span className="landing-social-copy"><strong>Instagram</strong><small>@RemoNook.hq</small></span></a>
      <a className="landing-social-link" href="https://x.com/RemoNookhq" target="_blank" rel="noopener noreferrer" aria-label="RemoNook on X, @RemoNookhq"><span className="landing-social-mark"><SocialIcon network="x"/></span><span className="landing-social-copy"><strong>X</strong><small>@RemoNookhq</small></span></a>
      <a className="landing-social-link" href="https://www.youtube.com/@RemoNook" target="_blank" rel="noopener noreferrer" aria-label="RemoNook on YouTube, @RemoNook"><span className="landing-social-mark"><SocialIcon network="youtube"/></span><span className="landing-social-copy"><strong>YouTube</strong><small>@RemoNook</small></span></a>
    </nav>
    <a className="landing-footer-app" href="#app">Open the app <Icon name="forward" size={13}/></a>
   </footer>
  </div>
 </div>;
}
