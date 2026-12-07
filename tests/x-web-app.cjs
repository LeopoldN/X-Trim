// Run with Node.js and Playwright's Chromium. X is rolling out a rebuilt web app (x-web) and picks the
// old or new app per page load, so a reopened tab can switch apps. The fixture follows the new app's
// markup as captured live on December 6, 2026: no #react-root, no header[role="banner"], no test IDs,
// a plain <main> beside a right <aside>, and Grok/Chat in a bottom-right dock. The small stylesheet
// copies the layout rules X's Tailwind classes give these elements.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const shim=prefs=>{
 window.prefs=prefs;const listeners=[];
 window.messageListeners=[];window.browser={runtime:{onMessage:{addListener:f=>window.messageListeners.push(f)},sendMessage:async()=>({over:false})},storage:{local:{get:async d=>({...d,...window.prefs}),set:async()=>{}},onChanged:{addListener:f=>listeners.push(f)}}};
 window.changed=values=>{const changes={};for(const [k,v] of Object.entries(values)){window.prefs[k]=v;changes[k]={newValue:v};}listeners.forEach(f=>f(changes,'local'));};
};
const xcss=`body{margin:0;background:#000;color:#e7e9ea}
.page{display:flex;flex-direction:column;width:100%;max-width:1024px;margin:0 auto;--x-main-column-width:600px;--x-sidebar-wide:0}
@media (min-width:1280px){.page{max-width:1280px;--x-sidebar-wide:1}}
.grid{display:grid;grid-template-columns:minmax(0,1fr)}
@media (min-width:640px){.grid{grid-template-columns:auto minmax(0,var(--x-main-column-width));justify-content:center}}
@media (min-width:1024px){.grid{grid-template-columns:auto minmax(0,1fr)}}
.navcol{display:none}@media (min-width:640px){.navcol{display:block}}
.rail{display:flex;flex-direction:column;overflow:hidden;--x-sidebar-expanded:calc(var(--x-sidebar-wide,0)*1);width:calc(72px + 184px*var(--x-sidebar-expanded,0))}
.label{display:inline-block;max-width:calc(200px*var(--x-sidebar-expanded,0));overflow:hidden}
.content{display:grid;grid-template-columns:minmax(0,1fr);min-width:0}
@media (min-width:1024px){.content{grid-template-columns:var(--x-main-column-width) minmax(0,1fr)}}
main{width:100%;max-width:var(--x-main-column-width);margin:0 auto;min-width:0}
aside{display:none}@media (min-width:1024px){aside{display:flex;flex-direction:column}}
section{border:1px solid #333}
.tl{width:100%;margin:0 auto;max-width:var(--x-timeline-max-width,600px)}`;
const item=(label,href,icon,extra='')=>`<a aria-label="${label}" href="${href}" class="item"><span><span class="icon"><span><span><svg data-icon="icon-${icon}"><path d="M0 0h1"/></svg></span><span><svg data-icon="icon-${icon}-fill"><path d="M0 0h1"/></svg></span></span>${extra}</span><span class="label"><span data-label>${label.replace(/ \(.*\)$/,'')}</span></span></span></a>`;
// Posts in the new app's markup: virtual-list rows placed by translateY, no test IDs, the
// time as a plain link to the post, engagement buttons under data-engagement-action.
const post=(i,id,text,{photos=0,liked=false,badge=''}={})=>`<li data-index="${i}" id="row${i}" style="position:absolute;left:0;right:0;transform:translateY(${i*300}px)"><div role="link" data-href="/beta/status/${id}"><article id="p${i}">
 <div data-anchor-to-hovered-child><div><a href="/beta"><span>Beta</span></a>${badge?`<span><svg aria-label="Verified account"><use href="#icon-verified-${badge}-color"></use></svg></span>`:''}<span dir="ltr">@beta</span></div></div>
 <a href="/beta/status/${id}">2h</a><button data-slot="xds-menu-trigger" aria-label="More"><svg data-icon="icon-more-dots-hor"><path d="M0 0h1"/></svg></button>
 <div dir="auto" lang="en">${text}</div>
 ${photos?`<div class="snap-x" style="display:flex;gap:4px">${Array.from({length:photos},(_,n)=>`<div data-slot="xds-context-menu-trigger" style="border:1px solid #333;border-radius:16px;width:200px;height:100px"><a href="/beta/status/${id}/photo/${n+1}"><img alt=""></a></div>`).join('')}</div>`:''}
 <div role="group" aria-label="3 replies, 5 reposts, 10 likes, 1 bookmark, 1234 views">
  <div data-engagement-action="reply"><button><svg></svg><span class="x-animated-count-visual">3</span></button></div>
  <div data-engagement-action="retweet"><button aria-pressed="false"><svg></svg><span class="x-animated-count-visual">5</span></button></div>
  <div data-engagement-action="like"><button aria-pressed="${liked}"><svg></svg><span class="x-animated-count-visual">10</span></button></div>
  <div data-engagement-action="bookmark"><button aria-pressed="false"><svg></svg></button></div>
 </div></article></div></li>`;
// 1767225600000 ms (2026-01-01T00:00:00Z) as a post ID.
const postId=((1767225600000n-1288834974657n)<<22n).toString();
const posts=post(0,postId,'Hello from the new app',{photos:2,liked:true})+post(1,'2','A giveaway post')+post(2,'3','Third post')+post(3,'4','Premium post',{badge:'premium'})+post(4,'5','Business post',{badge:'business'});
const home=`<!DOCTYPE html><html data-theme="dark"><head><style>${xcss}</style></head><body>
<div class="page"><div class="grid">
 <div class="navcol"><div class="rail">
  <div><a aria-label="X" href="/home" class="logo"><svg data-icon="icon-logo-x"><path d="M0 0h1"/></svg></a></div>
  <div data-rail-overflow><nav aria-label="Primary">
   ${item('Home (New unread posts)','/home','home','<span class="absolute dot"></span>')}${item('Search and explore','/explore','search')}${item('Calls','/i/calls','phone')}${item('Grok','/i/grok','logo-grok')}${item('Money','/i/money','money')}${item('Profile','/alpha','user')}
   <button aria-label="More menu items" aria-expanded="false" class="item"><span><span><svg data-icon="icon-more-dots-hor-circle"><path d="M0 0h1"/></svg></span><span class="label"><span data-label>More</span></span></span></button>
  </nav><div><a id="sidebar-compose-post" aria-label="Post" href="/compose/post">Post</a></div></div>
  <div><button aria-label="Account menu">@alpha</button></div>
 </div></div>
 <div class="content">
  <main><div><header data-page-header><h1>Home</h1><div><a aria-label="X" href="/home"><svg data-icon="icon-logo-x"><path d="M0 0h1"/></svg></a></div></header>
   <div class="tl"><section aria-labelledby="tl"><h2 id="tl">Your Home Timeline</h2><div><div class="new"><button><div>Show 35 posts</div></button></div><ul style="position:relative;height:1200px">${posts}</ul></div></section></div>
  </div></main>
  <aside><div><div><div><form role="search" aria-label="Search"><input></form></div>
   <section class="premium"><h2>Subscribe to Premium</h2><a href="/i/premium_sign_up">Subscribe</a></section>
   <section class="news"><div><h2>Today’s News</h2></div><a href="/i/trending/1">Story</a></section>
   <section class="trends"><div><h2>What’s happening</h2></div><div><section><h2>Trending now</h2><a href="/search?q=a&amp;src=trend_click&amp;vertical=trends">#a</a></section></div><a href="/explore">Show more</a></section>
   <section class="follow"><div><h2>Who to follow</h2></div><div data-who-to-follow><a href="/gamma">gamma</a></div></section>
  </div></div></aside>
 </div>
</div></div>
<div data-slot="xds-dock" style="position:fixed;bottom:20px;right:20px;display:flex">
 <div data-slot="xds-dock-window" class="grok"><button aria-label="Expand Grok"><svg data-icon="icon-logo-grok"><path d="M0 0h1"/></svg></button><div role="region" aria-label="Grok"></div></div>
 <div data-slot="xds-dock-window" class="chat"><button aria-label="Chat (1 unread conversation)"><svg data-icon="icon-chat"><path d="M0 0h1"/></svg></button><div role="region" aria-label="Chat"></div></div>
</div></body></html>`;
// The old app, which X still serves on other page loads.
const old=`<!DOCTYPE html><html><body><div id="react-root"><div style="display:flex">
 <header role="banner" style="width:275px"><nav aria-label="Primary"><a data-testid="AppTabBar_Home_Link" href="/home">Home</a><a href="/i/grok">Grok</a></nav></header>
 <main role="main"><div><div style="display:flex"><div data-testid="primaryColumn">feed</div><div data-testid="sidebarColumn"><section><h2>What’s happening</h2></section></div></div></div></main>
</div></div></body></html>`;
let browser;
(async()=>{
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1400,height:900}});page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 let body=home;
 await page.route('https://x.com/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body}));
 const load=async(html,prefs,{width=1400}={})=>{
  body=html;await page.setViewportSize({width,height:900});await page.goto('https://x.com/home');await page.evaluate(shim,prefs);
  for(const file of ['content/layout-early.css','content/usability.css'])await page.addStyleTag({path:path.resolve(file)});
  for(const file of ['content/page-route.js','content/x-web-compat.js','content/layout.js','content/usability.js'])await page.addScriptTag({path:path.resolve(file)});
  await page.waitForTimeout(250);
 };
 const shown=selector=>page.evaluate(s=>[...document.querySelectorAll(s)].map(el=>el.checkVisibility()),selector);
 const box=selector=>page.evaluate(s=>{const b=document.querySelector(s).getBoundingClientRect();return [Math.round(b.left),Math.round(b.width)];},selector);

 // Default settings: X Trim recognises the new app, marks its parts and leaves X's own widths alone.
 await load(home,{enabled:true});
 assert.equal(await page.evaluate(()=>document.documentElement.hasAttribute('data-xtrim-xweb')),true,'new app recognised');
 assert.deepEqual(await page.evaluate(()=>['page','grid','nav-column','rail','content','main','right'].map(n=>document.querySelectorAll(`[data-xtrim-x-${n}]`).length)),[1,1,1,1,1,1,1]);
 assert.deepEqual(await box('main'),[316,600],'X’s own layout stays without width options');
 assert.deepEqual(await shown('aside > div > div > section'),[false,true,true,false],'Premium and Who to follow hidden by default');

 // Posts get the old app's test IDs, so every post feature finds the same parts.
 assert.deepEqual(await page.evaluate(()=>{const a=document.querySelector('#p0');const id=s=>[...a.querySelectorAll(s)].length;
  return [a.dataset.testid,document.querySelector('#row0').dataset.testid,id('[data-testid="User-Name"]'),id('[data-testid="tweetText"]'),id('[data-testid="caret"]'),
   [...a.querySelectorAll('[role="group"] button')].map(b=>b.dataset.testid).join(),a.querySelector('a[data-xtrim-time]')?.dataset.xtrimDatetime,id('[data-testid="tweetPhoto"]'),id('[data-xtrim-photo-row]')];}),
  ['tweet','cellInnerDiv',1,1,1,'reply,retweet,unlike,bookmark','2026-01-01T00:00:00.000Z',2,1],'post parts labelled');
 // Liking flips the label, as the old app's like/unlike test IDs did.
 await page.evaluate(()=>document.querySelector('#p0 [data-engagement-action="like"] button').setAttribute('aria-pressed','false'));await page.waitForTimeout(50);
 assert.equal(await page.evaluate(()=>document.querySelector('#p0 [data-engagement-action="like"] button').dataset.testid),'like');

 // Filters, counts, seamless photos and focus mode on the new app's posts.
 await load(home,{enabled:true,keywordFilters:'giveaway',filterMode:'remove',hideCounts:true,seamlessPhotos:true,focusMode:true});
 await page.waitForFunction(()=>document.querySelector('#p1')?.getAttribute('data-xtrim-u')==='remove');
 assert.deepEqual(await page.evaluate(()=>{const r=document.querySelector('#row1'),c=getComputedStyle(r);return [r.offsetHeight,c.visibility,c.display];}),[1,'hidden','block'],'a removed post keeps a 1px row so the rows below do not leave a gap');
 assert.deepEqual(await shown('#row0, #row2'),[true,true],'other posts stay');
 assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#p0 .x-animated-count-visual')].map(el=>getComputedStyle(el).visibility)),['hidden','hidden','hidden'],'counts blanked');
 assert.deepEqual(await page.evaluate(()=>{const row=document.querySelector('#p0 [data-xtrim-photo-row]'),[a,b]=row.children;return [getComputedStyle(row).columnGap,getComputedStyle(a).borderTopLeftRadius,getComputedStyle(a).borderTopRightRadius,getComputedStyle(b).borderTopRightRadius,getComputedStyle(a).borderTopWidth];}),['0px','8px','0px','8px','0px'],'seamless photo row');
 assert.deepEqual(await shown('[data-xtrim-x-nav-column], aside'),[false,false],'focus mode hides the nav and right columns');
 assert.deepEqual(await box('main'),[400,600],'focus mode centres the main column');
 assert.deepEqual(await shown('.xtrim-focus-exit'),[true]);
 // Premium posts in feeds without X's reply data: the rebuilt app's badge names the check.
 await load(home,{enabled:true,premiumFeeds:true});
 await page.waitForFunction(()=>document.querySelector('#p3')?.getAttribute('data-xtrim-u')==='hide');
 assert.equal(await page.locator('#p3 .xtrim-u-notice span').textContent(),'Premium account · @beta');
 assert.equal(await page.evaluate(()=>document.querySelector('#p4').getAttribute('data-xtrim-u')),null,'business checks stay');
 // Writer mode clips the timeline rather than removing it, so its rows keep their size (X
 // otherwise renders ever more posts behind it) and it comes back as it was.
 const timeline=()=>page.evaluate(()=>{const s=document.querySelector('main section[aria-labelledby]');return [Math.round(s.getBoundingClientRect().height),getComputedStyle(s).visibility,document.querySelector('#row0').offsetHeight>0];});
 const open=await timeline();
 await page.evaluate(()=>changed({writerMode:true}));await page.waitForTimeout(100);
 assert.deepEqual(await timeline(),[0,'hidden',true],'writer mode clips the timeline; rows keep their size');
 await page.evaluate(()=>changed({writerMode:false}));await page.waitForTimeout(100);
 assert.deepEqual(await timeline(),open,'the timeline returns unchanged');

 // Hide the right column: main stays 600px wide and the nav + main pair is centred.
 await load(home,{enabled:true,hideRightColumn:true});
 assert.deepEqual(await shown('aside'),[false],'right column hidden');
 assert.deepEqual(await box('main'),[528,600],'the 256px rail and 600px main are centred');

 // Custom widths size the rail (labels show from 180px), main and the right column.
 await load(home,{enabled:true,customWidths:true,navWidth:200,feedWidth:700,rightWidth:300});
 assert.deepEqual(await box('[data-xtrim-x-rail]'),[84,200]);
 assert.deepEqual(await box('main'),[284,700]);
 assert.equal((await box('.tl'))[1],700,'posts fill a wider feed (X caps them with --x-timeline-max-width)');
 assert.deepEqual(await box('aside'),[1016,300]);
 assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.label')).maxWidth),'200px','labels show in a wide rail');
 await page.evaluate(()=>changed({navWidth:88}));await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.label')).maxWidth),'0px','labels hide in a narrow rail');
 // A window too small for all three columns drops the right column, as on the old app.
 await load(home,{enabled:true,customWidths:true,navWidth:272,feedWidth:700,rightWidth:350},{width:1200});
 assert.deepEqual(await shown('aside'),[false]);
 assert.equal((await box('main'))[1],700);

 // Right column cards, the sidebar items, the Twitter logo, the Settings shortcut and the dock.
 await load(home,{enabled:true,premium:true,follow:true,news:true,trends:true,hidden:['Calls','/i/grok','/i/money','SideNav_NewTweet_Button'],twitterLogo:true,settingsShortcut:true,floatingGrok:true,floatingMessages:true,newPosts:'hide'});
 assert.deepEqual(await shown('aside section.premium, aside section.news, aside section.trends, aside section.follow'),[false,false,false,false],'all four cards hidden');
 assert.deepEqual(await shown('aside [role="search"]'),[true],'search stays');
 assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('nav[aria-label="Primary"] > *')].filter(el=>el.checkVisibility()).map(el=>el.getAttribute('aria-label'))),['Home (New unread posts)','Search and explore','Profile','Settings'],'hidden items and More gone, Settings added');
 assert.deepEqual(await shown('#sidebar-compose-post'),[false],'Post button keeps its old-app key');
 assert.equal(await page.evaluate(()=>document.querySelector('[data-xtrim-settings-link]').getAttribute('href')),'/settings/account');
 assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('a[aria-label="X"] svg')].map(svg=>getComputedStyle(svg).visibility)),['hidden','hidden'],'X logo swapped in the rail and the small-screen header');
 assert.deepEqual(await shown('.grok, .chat'),[false,false],'docked Grok and Chat hidden');
 assert.deepEqual(await shown('.new'),[false],'Show 35 posts hidden');
 await page.evaluate(()=>changed({enabled:false}));await page.waitForTimeout(100);
 assert.deepEqual(await shown('aside section.premium, .grok, nav a[href="/i/grok"]'),[true,true,true],'everything returns when X Trim is off');
 assert.equal(await page.evaluate(()=>document.querySelector('[data-xtrim-settings-link]')),null);

 // The popup lists the new app's sidebar with the old app's keys and without unread counts.
 const items=await page.evaluate(async()=>{for(const listener of window.messageListeners){const reply=await listener({type:'navigation'});if(Array.isArray(reply))return reply;}});
 assert.deepEqual(items.map(i=>i.key+'='+i.label),['/home=Home','/explore=Search and explore','Calls=Calls','/i/grok=Grok','/i/money=Money','/alpha=Profile','AppTabBar_More_Menu=More','SideNav_NewTweet_Button=Post','SideNav_AccountSwitcher_Button=Account menu']);

 // The old app on the next page load: no new-app marks are left behind, and the old rules still apply.
 await load(old,{enabled:true,hideRightColumn:true,hidden:['/i/grok']});
 assert.equal(await page.evaluate(()=>document.documentElement.hasAttribute('data-xtrim-xweb')),false,'old app not mistaken for the new one');
 assert.deepEqual(await shown('[data-testid="sidebarColumn"], header nav a[href="/i/grok"]'),[false,false]);
 assert.deepEqual(errors,[],'no script errors');
 await browser.close();console.log('PASS X rebuilt web app: detection, post labels, filters with 1px rows, counts, seamless photos, focus mode, widths, right column, sidebar items, logo, Settings shortcut, Grok/Chat dock, new posts bar, and the old app still works');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>browser?.close());
