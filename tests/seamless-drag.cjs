// Run with Node.js and Playwright's Chromium. The fixture follows a live opened post with
// several photos (2026-11-28): a ScrollSnap-List row wider than the post, photo links that
// open X's viewer, and the "time · views" row under the photos.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const frame=n=>`<div role="presentation" class="item" style="display:flex;flex-shrink:0;scroll-snap-align:start"><div class="frame" style="width:${n===1?500:300}px;height:300px;position:relative;overflow:hidden;border-radius:8px"><a href="/a/status/1/photo/${n}" class="photo" style="position:absolute;inset:0"><div data-testid="tweetPhoto" style="position:absolute;inset:0;background:#888"><img alt="Image" draggable="true" style="width:100%;height:100%"></div></a></div></div>`;
const row=`<nav role="navigation"><div data-testid="ScrollSnap-SwipeableList"><div role="tablist" data-testid="ScrollSnap-List" style="display:flex;gap:4px;overflow-x:auto;scroll-snap-type:x mandatory;width:500px">${frame(1)+frame(2)}</div></div></nav>`;
const meta=`<div class="meta" style="font:15px Georgia;color:rgb(113,118,123)"><div dir="ltr"><a href="/a/status/1" style="font:15px Arial;color:rgb(113,118,123)"><time datetime="2026-11-12T04:35:00.000Z">4:35 AM · Nov 12, 2026</time></a></div><div dir="ltr" aria-hidden="true"><span>·</span></div><a href="/a/status/1/analytics"><div><span>389.1K</span></div> <span><span>Views</span></span></a></div>`;
const post=(id,extra)=>`<article data-testid="tweet" tabindex="-1" id="p${id}"><div data-testid="User-Name"><a href="/a">a</a></div><div data-testid="tweetText">post</div>${extra}<div role="group"><button data-testid="reply">0</button></div></article>`;
const body=`<html><body style="margin:0"><header role="banner"><nav><a data-testid="AppTabBar_Profile_Link" href="/me">Me</a></nav></header><main role="main"><div data-testid="primaryColumn" style="width:520px">${post(1,row+meta)}</div></main><div id="layers"></div>
<script>document.addEventListener('click',e=>{const a=e.target.closest('a.photo');if(a){e.preventDefault();window.opened=(window.opened||0)+1;}});</script></body></html>`;
let browser;
(async()=>{
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:900,height:900}});page.setDefaultTimeout(5000);
 await page.route('https://x.com/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body}));
 await page.goto('https://x.com/a/status/1');
 await page.evaluate(()=>{
  window.prefs={enabled:true,seamlessPhotos:true};const listeners=[];
  window.browser={runtime:{onMessage:{addListener(){}},sendMessage:async()=>({over:false})},storage:{local:{get:async d=>({...d,...prefs}),set:async values=>{const changes={};for(const [k,v] of Object.entries(values)){prefs[k]=v;changes[k]={newValue:v};}listeners.forEach(f=>f(changes,'local'));}},onChanged:{addListener:f=>listeners.push(f)}}};
 });
 await page.addStyleTag({path:path.resolve('content/usability.css')});
 for(const file of ['content/page-route.js','content/x-web-compat.js','content/usability.js'])await page.addScriptTag({path:path.resolve(file)});
 const list='[data-testid="ScrollSnap-List"]';
 const scroll=()=>page.evaluate(s=>document.querySelector(s).scrollLeft,list);

 // The switch follows "· Views" on the opened post, in the row's own font and color.
 const toggle=page.locator('.xtrim-seamless-toggle button');
 await toggle.waitFor();
 assert.equal(await toggle.textContent(),'Seamless on');
 assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 assert.equal(await page.evaluate(()=>document.querySelector('.xtrim-seamless-toggle').previousElementSibling.matches('a[href$="/analytics"]')),true);
 assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.xtrim-seamless-toggle button')).fontFamily),'Arial');

 // Dragging with the mouse scrolls the row, and the drag does not open the photo viewer.
 await page.mouse.move(400,150);await page.mouse.down();
 for(let x=380;x>=100;x-=40)await page.mouse.move(x,150);
 assert.equal(await page.evaluate(s=>document.querySelector(s).hasAttribute('data-xtrim-dragging'),list),true,'snapping pauses while dragging');
 await page.mouse.up();await page.waitForTimeout(300);
 assert(await scroll()>200,'the row scrolled to the next photo');
 assert.equal(await page.evaluate(()=>window.opened||0),0,'a drag never opens a photo');
 assert.equal(await page.evaluate(s=>document.querySelector(s).hasAttribute('data-xtrim-dragging'),list),false);
 // A plain click still opens it.
 await page.mouse.click(300,150);
 assert.equal(await page.evaluate(()=>window.opened),1,'a click still opens the photo');

 // The switch turns the setting off and back on; with it off, dragging is X's own again.
 await toggle.click();
 await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-xtrim-seamless-photos'));
 await page.waitForFunction(()=>document.querySelector('.xtrim-seamless-toggle button').textContent==='Seamless off');
 await page.evaluate(s=>{document.querySelector(s).scrollLeft=0;},list);await page.waitForTimeout(100);
 await page.mouse.move(400,150);await page.mouse.down();for(let x=380;x>=100;x-=40)await page.mouse.move(x,150);await page.mouse.up();
 assert.equal(await scroll(),0,'no drag scrolling with Seamless off');
 await toggle.click();
 await page.waitForFunction(()=>document.querySelector('.xtrim-seamless-toggle button').textContent==='Seamless on');

 // Only on an opened post with several photos, and gone when X Trim is off.
 await page.evaluate(()=>browser.storage.local.set({enabled:false}));
 await page.waitForFunction(()=>!document.querySelector('.xtrim-seamless-toggle'));
 console.log('PASS seamless photos: drag to scroll without opening the viewer, click still opens, toggle beside Views');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>browser?.close());
