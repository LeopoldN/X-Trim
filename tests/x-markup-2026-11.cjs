// Run with Node.js and Playwright's Chromium. Fixtures follow x.com markup captured live on
// November 28, 2026, after an X update moved or renamed several things X Trim relies on.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const shim=prefs=>{
 window.prefs=prefs;const listeners=[];
 window.browser={runtime:{onMessage:{addListener(){}},sendMessage:async()=>({over:false})},storage:{local:{get:async d=>({...d,...window.prefs}),set:async()=>{}},onChanged:{addListener:f=>listeners.push(f)}}};
 window.changed=values=>{const changes={};for(const [k,v] of Object.entries(values)){window.prefs[k]=v;changes[k]={newValue:v};}listeners.forEach(f=>f(changes,'local'));};
};
// The live post header: Grok and More now sit three wrappers deep, and the top spacer is nested empty divs.
const post=(id,handle,{ad=false,quote='',views=false}={})=>`<div data-testid="cellInnerDiv"><div style="border-bottom:1px solid rgb(47,51,54)"><article data-testid="tweet" tabindex="${views?'-1':'0'}" id="p${id}"><div><div>
 <div class="spacer"><div><div style="height:12px"></div></div></div>
 <div style="display:flex"><div class="avatar"></div><div class="content" style="padding-bottom:12px">
  <div class="header" style="display:flex"><div data-testid="User-Name"><a href="/${handle}">${handle}</a><a href="/${handle}/status/${id}"><time datetime="2026-11-27T14:05:00.000Z">${views?'3:05 PM · Nov 27, 2026':'2h'}</time></a></div>
   <div><div>${ad?'<span>Ad</span>':''}<div class="grok-wrap"><button aria-label="Grok actions">G</button></div><div><div><div><button data-testid="caret" aria-label="More">⋯</button></div></div></div></div></div></div>
  <div data-testid="tweetText">post ${id}</div>${quote}
  ${views?`<div class="meta"><div dir="ltr"><a href="/${handle}/status/${id}"><time datetime="2026-11-27T14:05:00.000Z">3:05 PM · Nov 27, 2026</time></a></div><div dir="ltr" aria-hidden="true" class="dot"><span>·</span></div><a href="/${handle}/status/${id}/analytics" class="views"><div><span>1,274</span></div> <span><span>Views</span></span></a></div>`:''}
  <div role="group" aria-label="3 replies"><div><button data-testid="reply" aria-label="3 Replies. Reply"><span>3</span></button></div></div>
 </div></div></div></div></article></div></div>`;
const quote='<div role="link" tabindex="0" class="quote"><div data-testid="User-Name"><a href="/gamma">gamma</a><time datetime="2026-11-26T20:19:00.000Z">18h</time></div><div data-testid="tweetText">quoted</div></div>';
const photos='<div class="photos"><nav><div><div data-testid="ScrollSnap-SwipeableList"><div role="tablist" data-testid="ScrollSnap-List"><div role="presentation"><div data-testid="tweetPhoto"><img alt=""></div></div><div role="presentation"><div data-testid="tweetPhoto"><img alt=""></div></div></div></div></div></nav></div>';
const sidebar=`<div data-testid="sidebarColumn"><div><div><div role="search"><input aria-label="Search"></div></div>
 <aside aria-label="Get Grok Bot with X Premium" class="card" style="border:1px solid rgb(47,51,54)"><div data-testid="grokBotMark"></div><a href="/i/premium_sign_up">Get 2 months</a></aside>
 <div class="card news" style="border:1px solid rgb(47,51,54)"><div><h2>Today’s News</h2></div><div data-testid="news_sidebar"><div data-testid="trend">Story</div></div></div>
 <div class="card trends" style="border:1px solid rgb(47,51,54)"><section><h2>What’s happening</h2><div aria-label="Timeline: Trending now"><div data-testid="trend">Trend</div></div></section></div>
</div></div>`;
const home=`<html><body style="background:rgb(0,0,0);color:rgb(231,233,234)"><header role="banner"><nav><a data-testid="AppTabBar_Profile_Link" href="/me">Me</a></nav></header><main role="main"><div><div data-testid="primaryColumn"><div aria-label="Home timeline">
 <div class="sticky" style="position:sticky;top:0"><div><div><nav><div><div data-testid="ScrollSnap-SwipeableList"><div role="tablist" data-testid="ScrollSnap-List"><div role="presentation"><div role="tab" aria-selected="false"><span>For you</span></div></div><div role="presentation"><div role="tab" aria-selected="true" aria-haspopup="menu"><span>Following</span></div></div></div></div></div></nav></div></div><div><button aria-label="Manage timelines">+</button></div></div>
 <div class="composer"><div data-testid="tweetTextarea_0">What’s happening?</div><div data-testid="toolBar"><nav><div><div data-testid="ScrollSnap-SwipeableList"><div role="tablist" data-testid="ScrollSnap-List"><div role="presentation"><button aria-label="Add photos">P</button></div></div></div></div></nav></div></div>
 <section role="region"><div>${post(1,'alpha',{ad:true})}${post(2,'me')}${post(3,'beta',{quote:photos})}</div></section>
 <div data-testid="analytics-preview" style="background-color:rgba(29,155,240,0.14)"><span>Private to you</span></div>
</div></div>${sidebar}</div></main><div id="layers"><div style="position:absolute;bottom:0;right:0;width:1200px;pointer-events:none"><div data-testid="GrokDrawer" style="width:400px;display:flex;justify-content:flex-end"><button data-testid="GrokDrawerHeader" style="width:55px;height:55px;background:rgba(0,0,0,.65)">G</button></div><div data-testid="chat-drawer-root" style="width:400px;display:flex;justify-content:flex-end"><button data-testid="chat-drawer-main" style="width:55px;height:55px;background:rgba(0,0,0,.65)">C</button></div></div></div></body></html>`;
const opened=`<html><body><header role="banner"><nav><a data-testid="AppTabBar_Profile_Link" href="/me">Me</a></nav></header><main role="main"><div data-testid="primaryColumn"><section role="region">${post(9,'alpha',{views:true,quote})}</section></div></main><div id="layers"></div></body></html>`;
const profile=handle=>`<html><body><header role="banner"><nav><a data-testid="AppTabBar_Profile_Link" href="/me">Me</a></nav></header><main role="main"><div data-testid="primaryColumn"><div data-testid="UserName"><span>${handle}</span><span>@${handle}</span></div>
 <div><div data-testid="ownProfileMoneyCoreWidget">$</div><button data-testid="paymentsFromProfile" aria-label="Send or Request">$</button><button data-testid="userActions" aria-label="More">⋯</button></div>
 <nav aria-label="Profile timelines"><a role="tab" href="/${handle}">Posts</a><a role="tab" href="/${handle}/subs" aria-selected="true">Subs</a><a role="tab" href="/${handle}/media">Media</a></nav></div></main><div id="layers"></div></body></html>`;
let browser;
(async()=>{
 browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1400,height:900}});page.setDefaultTimeout(5000);
 let body=home;
 await page.route('https://x.com/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body}));
 const load=async(url,html,prefs,scripts,styles=[])=>{
  body=html;await page.goto(url);await page.evaluate(shim,prefs);
  for(const file of styles)await page.addStyleTag({path:path.resolve(file)});
  for(const file of ['content/page-route.js',...scripts])await page.addScriptTag({path:path.resolve(file)});
  await page.waitForTimeout(250);
 };
 const shown=selector=>page.evaluate(s=>[...document.querySelectorAll(s)].map(el=>el.checkVisibility()),selector);

 // Right column: the "Get Grok Bot with X Premium" offer and the Today's News card.
 await load('https://x.com/home',home,{enabled:true,premium:true,news:true,follow:false,trends:false},['content/layout.js'],['content/layout-early.css']);
 assert.deepEqual(await shown('aside[aria-label$="X Premium"]'),[false],'Premium offer hidden');
 assert.deepEqual(await shown('.card.news'),[false],'Today’s News card hidden');
 assert.deepEqual(await shown('.card.trends'),[true],'What’s happening stays');
 assert.deepEqual(await shown('[role="search"]'),[true],'search stays');
 await page.evaluate(()=>changed({news:false,premium:false}));await page.waitForTimeout(100);
 assert.deepEqual(await shown('.card.news, aside[aria-label$="X Premium"]'),[true,true],'both return when switched back on');
 await page.evaluate(()=>changed({trends:true}));await page.waitForTimeout(100);
 assert.deepEqual(await shown('.card.trends'),[false],'What’s happening hides by its card');

 // Posts: the Ad label sits beside the deeper Grok/More group; writer mode keeps the composer's tools.
 await load('https://x.com/home',home,{enabled:true,hidePromoted:true,postBlock:true},['content/usability.js','content/post-block.js'],['content/usability.css','content/post-block.css']);
 assert.deepEqual(await shown('article'),[false,true,true],'the Ad post is removed');
 assert.deepEqual(await shown('.sticky'),[true],'the tab header shows outside writer mode');
 await page.evaluate(()=>changed({writerMode:true}));await page.waitForTimeout(150);
 assert.deepEqual(await shown('.sticky'),[false],'writer mode hides the tab header with its + button');
 assert.deepEqual(await shown('[data-testid="toolBar"] button'),[true],'writer mode keeps the composer toolbar');
 assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('article')].map(a=>!!a.querySelector('.xtrim-post-block'))),[true,false,true],'no Block button on your own posts');

 // Opened post: views are a link beside the time; a quoted post keeps a normal short time.
 await load('https://x.com/alpha/status/9',opened,{enabled:true,hideCounts:true,timeFormat:'absolute'},['content/usability.js'],['content/usability.css']);
 assert.deepEqual(await shown('.views, .dot'),[false,false],'views and their dot hidden on the opened post');
 const times=await page.evaluate(()=>[...document.querySelectorAll('time')].map(t=>t.textContent));
 assert.equal(times[0],'3:05 PM · Nov 27, 2026','opened post keeps its full time');
 assert.equal(times[2],'3:05 PM · Nov 27, 2026');
 assert.match(times[1],/Nov 26/,'the quoted post shows a date and time instead of 18h');

 // Profiles: X Money buttons follow Sidebar › Money, and the new Subs tab is a profile tab.
 await load('https://x.com/alpha/subs',profile('alpha'),{enabled:true,hidden:['/i/money'],profileCustomWidth:true,profileWidth:700,profilePostCount:false},['content/layout.js','content/usability.js','content/theme.js'],['content/usability.css']);
 assert.deepEqual(await shown('[data-testid="ownProfileMoneyCoreWidget"], [data-testid="paymentsFromProfile"]'),[false,false]);
 assert.equal(await page.evaluate(()=>document.documentElement.hasAttribute('data-xtrim-profile')),true,'Subs counts as a profile tab');

 // Theme: X's see-through blue boxes follow the accent; a post's photo row is not a feed tab bar.
 await load('https://x.com/home',home,{enabled:true,themeMode:'custom',themeCustom:{background:'#282828',surface:'#3C3836',text:'#EBDBB2',muted:'#A89984',border:'#504945',accent:'#D79921'}},['content/theme.js']);
 await page.waitForFunction(()=>document.documentElement.hasAttribute('data-xtrim-theme'));
 assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('[data-testid="analytics-preview"]')).backgroundColor),'color(srgb 0.843137 0.6 0.129412 / 0.14)');
 assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('[data-xtrim-feed-tabs]')].map(l=>!!l.closest('article'))),[false],'only the Home tab bar is themed as feed tabs');
 // The floating Grok and Chat roots are wide see-through boxes; only their buttons take a fill,
 // also with a gradient page and even if a pass tagged a root while X was mounting it.
 await page.evaluate(()=>{document.querySelector('[data-testid="GrokDrawer"]').setAttribute('data-xtrim-theme-bg','surface');changed({themeCustom:{...prefs.themeCustom,gradient:true,gradientEnd:'#1C1B26'}});});
 await page.waitForTimeout(150);
 assert.deepEqual(await page.evaluate(()=>['GrokDrawer','chat-drawer-root'].map(id=>getComputedStyle(document.querySelector(`[data-testid="${id}"]`)).backgroundColor)),['rgba(0, 0, 0, 0)','rgba(0, 0, 0, 0)'],'no dark blocks beside the floating buttons');
 assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('[data-testid="chat-drawer-main"]')).backgroundColor),'rgb(60, 56, 54)','the Chat button takes the surface color');

 // Density: the nested empty spacer above each post shrinks.
 await load('https://x.com/home',home,{enabled:true,density:'compact'},['content/theme-extras.js']);
 assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.spacer')].map(s=>s.getBoundingClientRect().height)),[4,4,4]);
 await browser.close();console.log('PASS Nov 2026 X markup: right column offers and news, Ad label, writer mode, own posts, opened-post views and quoted times, X Money buttons, Subs tab, blue washes, photo rows, floating buttons and spacing');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>browser?.close());
