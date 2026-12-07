(() => {
  // Feed and post usability: Following tab, ads and sponsored posts, counts, exact numbers
  // and times, keyword / Premium filters, focus mode, new-post loading, fast block, the
  // Grok button on posts, the daily limit and the profile Media tab. Static hiding is CSS behind root attributes
  // (usability.css); posts are handled one at a time as X adds or changes them.
  // Several ideas follow Control Panel for Twitter by Jonny Buchanan (MIT, see
  // THIRD_PARTY_NOTICES.txt); the code here is X Trim's own.
  const defaults={enabled:true,hidden:[],hideForYou:false,stayFollowing:false,followingRecent:false,newPosts:'default',hidePromoted:false,hideSponsored:false,hideAdHashtags:false,hideCounts:false,hideActionBar:false,exactCounts:false,timeFormat:'relative',clock24:false,focusMode:false,writerMode:false,keywordFilters:'',hideNoMedia:false,premiumReplies:false,premiumFeeds:false,filterMode:'hide',fastBlock:false,hidePostGrok:false,seamlessPhotos:false,usageLimit:false,usageMinutes:60,mediaPhotos:false};
  const keys=Object.keys(defaults);
  let settings={...defaults},loaded=false;
  const root=document.documentElement;
  const on=name=>loaded&&settings.enabled!==false&&!!settings[name];

  // Facts about posts from X's own responses, keyed by post ID (see background/usability.js).
  const facts=new Map();
  const revealed=new Set();
  const byId=new Map();

  // ---- Following sorted by Recent -------------------------------------------------
  // X asks for the Following timeline with enableRanking (true = Popular). Rewrite that
  // one variable on X's own request; nothing else in the request changes.
  (function patchRequests() {
    const page=window.wrappedJSObject||window;
    const proto=page.XMLHttpRequest?.prototype;
    if(!proto)return;
    const exported=fn=>typeof exportFunction==='function'?exportFunction(fn,page):fn;
    const open=proto.open,send=proto.send,following=new WeakSet();
    const recent=()=>on('followingRecent');
    function rewrite(variables) {
      if(!variables||typeof variables!=='object'||typeof variables.enableRanking!=='boolean'||variables.enableRanking===false)return false;
      variables.enableRanking=false;return true;
    }
    proto.open=exported(function(method,url,...rest) {
      try {
        const text=String(url);
        if(recent()&&text.includes('/HomeLatestTimeline')) {
          if(String(method).toUpperCase()==='GET') {
            const parsed=new URL(text,location.href),variables=JSON.parse(parsed.searchParams.get('variables')||'null');
            if(rewrite(variables)){parsed.searchParams.set('variables',JSON.stringify(variables));url=parsed.href;}
          } else following.add(this);
        } else following.delete(this);
      } catch {}
      return open.call(this,method,url,...rest);
    });
    proto.send=exported(function(body) {
      try {
        if(recent()&&following.has(this)&&typeof body==='string') {
          const data=JSON.parse(body);
          if(rewrite(data?.variables))body=JSON.stringify(data);
        }
      } catch {}
      return send.call(this,body);
    });
    // X's rebuilt app asks with fetch: a POST to .../HomeLatestTimelineQuery with a JSON body.
    const nativeFetch=page.fetch;
    if(typeof nativeFetch==='function')page.fetch=exported(function(input,init) {
      try {
        const url=typeof input==='string'?input:String(input?.url||input);
        const raw=init&&(init.wrappedJSObject||init);
        if(recent()&&url.includes('/HomeLatestTimeline')&&raw&&typeof raw.body==='string') {
          const data=JSON.parse(raw.body);
          if(rewrite(data?.variables))raw.body=JSON.stringify(data);
        }
      } catch {}
      // Pass X's own arguments one by one. Handing the page's fetch this script's own
      // arguments object (as .apply would) gives it an object it may not read in Firefox,
      // and every request fails.
      return arguments.length<2?nativeFetch(input):nativeFetch(input,init);
    });
  })();

  // ---- Post identity ---------------------------------------------------------------
  function identity(article) {
    const link=article.querySelector('[data-testid="User-Name"] a[href]');
    const handle=link?new URL(link.href).pathname.match(/^\/([a-z0-9_]{1,15})\/?$/i)?.[1]?.toLowerCase():null;
    const time=[...article.querySelectorAll('a[href*="/status/"]')].find(a=>(a.querySelector('time')||a.hasAttribute('data-xtrim-time'))&&a.closest('article')===article);
    const id=time?new URL(time.href).pathname.match(/\/status\/(\d+)/)?.[1]:null;
    return {handle,id};
  }
  const route=()=>xtrimPagePath().match(/^\/([a-z0-9_]{1,15})\/status\/(\d+)/i);
  const opened=id=>!!id&&route()?.[2]===id;
  const ownHandle=()=>document.querySelector('a[data-testid="AppTabBar_Profile_Link"]')?.getAttribute('href')?.slice(1).toLowerCase();

  // ---- Filters ---------------------------------------------------------------------
  let patterns=[];
  function compileFilters() {
    patterns=[];
    for(const raw of String(settings.keywordFilters||'').split('\n')) {
      const line=raw.trim();if(!line)continue;
      const regex=line.match(/^\/(.+)\/([a-z]*)$/i);
      try {
        if(regex)patterns.push({label:line,test:new RegExp(regex[1],regex[2].replace(/[^imsu]/g,'')||'i')});
        else {
          const escaped=line.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
          // Whole words when the entry starts and ends with a letter or digit.
          const wrap=/^\w/.test(line)&&/\w$/.test(line);
          patterns.push({label:line,test:new RegExp(wrap?`(?:^|[^\\p{L}\\p{N}_])${escaped}(?:$|[^\\p{L}\\p{N}_])`:escaped,'iu')});
        }
      } catch {}
    }
  }
  const hasMedia=article=>!!article.querySelector('[data-testid="tweetPhoto"], [data-testid="videoPlayer"], [data-testid="videoComponent"], [data-testid="tweetGif"], [data-testid="previewInterstitial"]');
  const postText=article=>[...article.querySelectorAll('[data-testid="tweetText"]')].map(el=>el.textContent).join('\n').slice(0,5000);
  function adLabel(article) {
    // X's ad marker sits in the post header, beside the Grok and caret buttons, as a lone
    // "Ad" word. X wraps those buttons more deeply over time, so look in the widest block
    // around the caret that still stops short of the author name.
    const caret=article.querySelector('[data-testid="caret"]');
    if(!caret)return false;
    let header=caret.parentElement;
    while(header?.parentElement&&header.parentElement!==article&&!header.parentElement.querySelector('[data-testid="User-Name"]'))header=header.parentElement;
    return !!header&&[...header.querySelectorAll('span')].some(span=>!span.children.length&&/^(Ad|Promoted)$/.test(span.textContent.trim()));
  }
  function sponsoredLabel(article) {
    // X's Paid partnership label links to its paid partnerships policy, between the
    // media and the action bar. The text check covers a label without that link.
    if(article.querySelector('a[href*="paid-partnerships-policy"]'))return true;
    for(const span of article.querySelectorAll('span')) {
      if(span.children.length||!/^Paid partnership$/i.test(span.textContent.trim()))continue;
      if(!span.closest('[data-testid="tweetText"]'))return true;
    }
    return false;
  }
  const adHashtag=article=>[...article.querySelectorAll('[data-testid="tweetText"] a[href*="/hashtag/"]')].some(a=>/^\/hashtag\/(ad|ads|sponsored|spon)$/i.test(new URL(a.href).pathname));
  // Without X's reply data (Firefox needs the optional api.x.com access for X's rebuilt app),
  // the rebuilt app's badge still names the check: premium, business or government. Whether
  // you follow the account is unknown then, so the Following timeline is left alone.
  function badgeFact(article) {
    if(!root.hasAttribute('data-xtrim-xweb'))return null;
    const badge=[...article.querySelectorAll(':is([data-testid="User-Name"],[data-anchor-to-hovered-child]) use[href^="#icon-verified"]')].find(use=>use.closest('article')===article&&!use.closest('[data-slot="embedded-tweet-frame"]'));
    if(!badge)return null;
    if(xtrimPagePath()==='/home'&&document.querySelector('[role="tab"][data-pinned-timeline="following"][aria-selected="true"]'))return null;
    const premium=/^#icon-verified(?:-premium)?(?:-color)?$/.test(badge.getAttribute('href'));
    return {blue:true,verifiedType:premium?null:'other'};
  }
  function verifiedReason(article,id,handle) {
    const fact=facts.get(id)||badgeFact(article);
    if(!fact?.blue||fact.verifiedType||fact.following)return null;
    const match=route();
    if(handle&&(handle===ownHandle()))return null;
    if(match) {
      // Only replies below the opened post; the thread above it stays for context.
      const focused=byId.get(match[2]);
      if(!settings.premiumReplies||opened(id)||handle===match[1].toLowerCase()||!focused?.isConnected||!(focused.compareDocumentPosition(article)&Node.DOCUMENT_POSITION_FOLLOWING))return null;
      return 'Premium reply';
    }
    // Never on that account's own profile.
    if(handle&&xtrimPagePath().split('/')[1]?.toLowerCase()===handle)return null;
    return settings.premiumFeeds?'Premium account':null;
  }
  function reasons(article,id,handle) {
    // Ads and sponsored posts are always removed outright, never collapsed.
    // X's placementTracking wrapper is not an ad marker: it also wraps every video player.
    if(on('hidePromoted')&&(facts.get(id)?.promoted||adLabel(article)))return {remove:true};
    if(on('hideSponsored')&&(facts.get(id)?.sponsored||sponsoredLabel(article)))return {remove:true};
    if(on('hideAdHashtags')&&adHashtag(article))return {remove:true};
    if(settings.enabled===false||opened(id)||(id&&revealed.has(id)))return null;
    if(patterns.length) {
      const text=postText(article);
      const hit=patterns.find(pattern=>pattern.test.test(text));
      if(hit)return {label:'Filtered: '+hit.label};
    }
    if(on('hideNoMedia')&&xtrimPagePath()==='/home'&&!hasMedia(article))return {label:'Post without media'};
    if(settings.enabled!==false&&(settings.premiumReplies||settings.premiumFeeds)) {
      const label=verifiedReason(article,id,handle);
      if(label)return {label:label+(handle?' · @'+handle:'')};
    }
    return null;
  }
  function clearFilter(article) {
    if(article.hasAttribute('data-xtrim-u'))article.removeAttribute('data-xtrim-u');
    article.querySelector(':scope > .xtrim-u-notice')?.remove();
  }
  function applyFilter(article,id,handle) {
    const result=reasons(article,id,handle);
    if(!result){clearFilter(article);return;}
    const mode=result.remove?'remove':({highlight:'highlight',remove:'remove'}[settings.filterMode]||'hide');
    if(article.getAttribute('data-xtrim-u')!==mode)article.setAttribute('data-xtrim-u',mode);
    let notice=article.querySelector(':scope > .xtrim-u-notice');
    if(mode!=='hide'){notice?.remove();return;}
    if(notice?.dataset.label===result.label)return;
    if(!notice){notice=document.createElement('div');notice.className='xtrim-u-notice';article.prepend(notice);}
    notice.dataset.label=result.label;notice.replaceChildren();
    const text=document.createElement('span');text.textContent=result.label;
    const button=document.createElement('button');button.type='button';button.textContent='Show post';
    button.onclick=event=>{event.preventDefault();event.stopPropagation();if(id){revealed.add(id);while(revealed.size>500)revealed.delete(revealed.values().next().value);}clearFilter(article);};
    notice.append(text,button);
  }

  // ---- Exact counts and timestamps -------------------------------------------------
  // X's own text for each node changed here, and what was written over it. When X
  // rewrites a node itself, its new text becomes the one to restore.
  const originals=new WeakMap(),written=new WeakMap();
  const abbreviated=/^\s*\d[\d.,\s]*[KMB万億]?\s*$/i;
  function setText(node,value) {
    if(written.get(node)!==node.nodeValue)originals.set(node,node.nodeValue);
    written.set(node,value);
    if(node.nodeValue!==value)node.nodeValue=value;
  }
  function restoreText(node) {
    const original=originals.get(node);
    if(original===undefined)return;
    if(written.get(node)===node.nodeValue&&node.nodeValue!==original)node.nodeValue=original;
    originals.delete(node);written.delete(node);
  }
  const numberFormat=new Intl.NumberFormat();
  function exactCounts(article,active) {
    // X's rebuilt app labels its views link only "View count"; the bar's own label
    // ("2 likes, 106 views") holds the number.
    const views=[...article.querySelectorAll('[role="group"][aria-label]')].find(group=>group.closest('article')===article)?.getAttribute('aria-label').match(/(\d[\d,.]*)\s+views?\b/i)?.[1];
    for(const control of article.querySelectorAll('[role="group"] :is(button, a[href$="/analytics"]), a[href$="/analytics"]')) {
      let number=(control.getAttribute('aria-label')||'').match(/^\s*(\d[\d.,\s]*)\s/)?.[1]?.replace(/\D/g,'');
      if(!number&&control.matches('a[href$="/analytics"]')&&views)number=views.replace(/\D/g,'');
      const walker=document.createTreeWalker(control,NodeFilter.SHOW_TEXT);
      while(walker.nextNode()) {
        const node=walker.currentNode;
        if(!active||!number){restoreText(node);continue;}
        if(originals.has(node)||abbreviated.test(node.nodeValue))setText(node,numberFormat.format(Number(number)));
      }
    }
  }
  function timeText(date) {
    const sameYear=date.getFullYear()===new Date().getFullYear();
    const day=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',...(sameYear?{}:{year:'numeric'})}).format(date);
    const clock=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',hour12:!settings.clock24}).format(date);
    return day+', '+clock;
  }
  function timestamps(article,active) {
    // X's rebuilt app has no <time>; x-web-compat.js marks its time links with the post's date.
    for(const time of article.querySelectorAll('time[datetime], a[data-xtrim-datetime]')) {
      const node=[...time.childNodes].find(child=>child.nodeType===Node.TEXT_NODE);
      if(!node)continue;
      const date=new Date(time.getAttribute('datetime')||time.getAttribute('data-xtrim-datetime'));
      if(!active||Number.isNaN(date.getTime())){restoreText(node);continue;}
      // The opened post already shows a full date and time; only switch its clock. A post
      // quoted inside it keeps the short time and changes like any other post.
      const own=time.closest('a[href*="/status/"]');
      if(time.closest('article')===article&&opened(identity(article).id)&&own&&own.pathname.match(/\/status\/(\d+)/)?.[1]===identity(article).id) {
        if(!settings.clock24){restoreText(node);continue;}
        const clock=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',hour12:false}).format(date);
        const full=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'}).format(date);
        setText(node,clock+' · '+full);continue;
      }
      setText(node,timeText(date));
    }
  }
  function focusedViews(article,active) {
    // The opened post shows "1,274 Views" beside its time instead of in the action bar:
    // a link to the post's analytics after a "·" separator. Older X drew it as plain text.
    if(!opened(identity(article).id))return;
    const rows=new Set();
    for(const link of article.querySelectorAll('a[href$="/analytics"]'))if(!link.closest('[role="group"]')&&link.closest('article')===article)rows.add(link);
    for(const span of article.querySelectorAll('span')) {
      if(span.children.length||!/^Views?$/i.test(span.textContent.trim())||span.closest('a[href$="/analytics"]'))continue;
      const row=span.closest('div')?.parentElement;
      if(row&&/^[\d.,\s]+[KMB]?\s*Views?$/i.test(row.textContent.trim()))rows.add(row);
    }
    for(const row of rows) {
      row.toggleAttribute('data-xtrim-views',active);
      const separator=row.previousElementSibling;
      if(separator)separator.toggleAttribute('data-xtrim-views',active&&/^\s*·\s*$/.test(separator.textContent));
    }
  }

  // ---- Per-post pass ---------------------------------------------------------------
  function processArticle(article) {
    if(!article.isConnected)return;
    const {id,handle}=identity(article);
    if(id){const previous=article.dataset.xtrimUId;if(previous!==id){if(previous)byId.delete(previous);article.dataset.xtrimUId=id;}byId.set(id,article);}
    applyFilter(article,id,handle);
    exactCounts(article,on('exactCounts')&&!on('hideCounts'));
    timestamps(article,loaded&&settings.enabled!==false&&(settings.timeFormat==='absolute'||settings.clock24===true));
    focusedViews(article,on('hideCounts'));
  }
  const pending=new Set();
  let queued=false,full=false;
  function flush() {
    queued=false;
    if(!loaded)return;
    syncRoute();
    if(full){full=false;pending.clear();document.querySelectorAll('article[data-testid="tweet"]').forEach(processArticle);}
    else {
      for(const node of pending) {
        if(!node.isConnected)continue;
        if(node.matches('article[data-testid="tweet"]'))processArticle(node);
        else node.querySelectorAll('article[data-testid="tweet"]').forEach(processArticle);
      }
      pending.clear();
    }
    for(const [id,article] of byId)if(!article.isConnected||article.dataset.xtrimUId!==id)byId.delete(id);
    syncHomeTabs();syncNewPosts();syncMediaTab();syncSeamlessToggle();
  }
  const schedule=()=>{if(!queued){queued=true;setTimeout(flush,50);}};

  // ---- Home tabs -------------------------------------------------------------------
  let lastPath='',switchedThisVisit=false;
  function syncHomeTabs() {
    if(xtrimPagePath()!=='/home')return;
    const list=document.querySelector('[data-testid="primaryColumn"] [role="tablist"]');
    if(!list)return;
    const tabs=[...list.querySelectorAll('[role="tab"]')];
    // Writer mode hides the whole sticky tab header, not just the list (X keeps its "+" button beside it).
    if(!list.closest('[data-xtrim-home-tabs]'))for(let node=list.parentElement;node&&node!==document.body;node=node.parentElement)if(getComputedStyle(node).position==='sticky'){if(!node.hasAttribute('data-xtrim-home-tabs'))node.setAttribute('data-xtrim-home-tabs','');break;}
    const forYou=tabs.find(tab=>tab.getAttribute('data-pinned-timeline')==='for-you'||/^for you$/i.test(xtrimText(tab)))||tabs[0];
    const following=tabs.find(tab=>tab.getAttribute('data-pinned-timeline')==='following'||/^following$/i.test(xtrimText(tab)))||tabs[1];
    if(!forYou||!following||forYou===following)return;
    let cell=forYou;
    while(cell.parentElement&&cell.parentElement!==list)cell=cell.parentElement;
    if(!cell.hasAttribute('data-xtrim-foryou'))cell.setAttribute('data-xtrim-foryou','');
    // Switch once per visit to Home, so choosing For you afterwards still works when it
    // is visible. With For you hidden, always return to Following.
    if((on('stayFollowing')||on('hideForYou'))&&forYou.getAttribute('aria-selected')==='true'&&(!switchedThisVisit||on('hideForYou'))) {
      switchedThisVisit=true;xtrimPress(following);
    } else if(following.getAttribute('aria-selected')==='true')switchedThisVisit=true;
  }

  // ---- New posts -------------------------------------------------------------------
  const showPosts=/^show\s+[\d.,]+[km]?\s+posts?$/i;
  function newPostsBar() {
    const column=document.querySelector('[data-testid="primaryColumn"]');
    // X's rebuilt app puts the button in its own row just above the timeline list.
    if(root.hasAttribute('data-xtrim-xweb')){for(const button of document.querySelectorAll('main:not([role]) section div:has(+ ul) > :is(button,[role="button"])'))if(showPosts.test(button.textContent.trim()))return button;return null;}
    if(!column)return null;
    // A plain button in the first timeline cells, with no test ID or label.
    for(const button of column.querySelectorAll('[data-testid="cellInnerDiv"]:nth-child(-n+3) :is(button,[role="button"])'))if(showPosts.test(button.textContent.trim()))return button;
    return null;
  }
  function syncNewPosts() {
    const mode=loaded&&settings.enabled!==false?settings.newPosts:'default';
    const bar=mode==='default'?null:newPostsBar();
    if(bar){const cell=root.hasAttribute('data-xtrim-xweb')?bar.parentElement:bar.closest('[data-testid="cellInnerDiv"]');if(cell&&!cell.hasAttribute('data-xtrim-new-posts'))cell.setAttribute('data-xtrim-new-posts','');}
    // Load only while reading the top of the feed, so the page never jumps mid-scroll.
    if(mode==='auto'&&bar&&window.scrollY<400&&!document.hidden)bar.click();
  }
  window.addEventListener('scroll',()=>{if(loaded&&settings.newPosts==='auto'&&window.scrollY<400)schedule();},{passive:true});

  // ---- Profile Media tab ---------------------------------------------------------
  // X opens a profile's Media tab on Videos and keeps Photos only as ?filter=photo, picked
  // from the selected tab's own menu. Pick Photos once per visit, the way a person would.
  let mediaSwitched='',mediaBusy=false;
  async function syncMediaTab() {
    if(!on('mediaPhotos')||mediaBusy)return;
    const path=xtrimPagePath(),match=path.match(/^\/([a-z0-9_]{1,15})\/media\/?$/i);
    if(!match){mediaSwitched='';return;}
    // A popup over the Media tab is not a new visit.
    if(path!==location.pathname||new URLSearchParams(location.search).has('filter')||mediaSwitched===path)return;
    const tab=document.querySelector('[data-testid="primaryColumn"] :is(nav[aria-label="Profile timelines"],[data-xtrim-profile-tabs]) [role="tab"][aria-selected="true"][aria-haspopup="menu"]');
    if(!tab||!/^videos$/i.test(xtrimText(tab))||document.querySelector('[role="menu"]'))return;
    mediaSwitched=path;mediaBusy=true;
    try {
      xtrimPress(tab);
      const item=await new Promise(resolve=>{
        const find=()=>[...document.querySelectorAll('[role="menu"] :is([data-testid="Dropdown"] [role="menuitem"], [role="menuitemradio"])')].find(el=>/^photos$/i.test(xtrimText(el)));
        const started=Date.now();
        (function poll(){const found=find();if(found||Date.now()-started>2000)resolve(found||null);else setTimeout(poll,50);})();
      });
      if(item&&xtrimPagePath()===mediaSwitched)xtrimPress(item);
      else document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    } finally {mediaBusy=false;}
  }

  // ---- Seamless photo rows: drag to scroll, and a toggle on the opened post ------------
  // A post's photos are a sideways scroll-snap row. With Seamless multi-photo posts on, a
  // mouse can drag the row like one long picture. Snapping pauses while dragging and X's
  // own snapping settles the row when the button is released. A drag never opens a photo.
  const photoRow=target=>{
    const list=target instanceof Element?target.closest('article :is([data-testid="ScrollSnap-List"],[data-xtrim-photo-row])'):null;
    return list&&list.querySelector(':scope > * :is([data-testid="tweetPhoto"],[data-testid="videoPlayer"])')?list:null;
  };
  let drag=null;
  document.addEventListener('pointerdown',event=>{
    if(!on('seamlessPhotos')||event.button!==0||event.pointerType!=='mouse')return;
    const list=photoRow(event.target);
    if(!list||list.scrollWidth<=list.clientWidth+1||event.target.closest('button,video,[data-xtrim-download]'))return;
    drag={list,x:event.clientX,left:list.scrollLeft,moved:false};
  },true);
  document.addEventListener('pointermove',event=>{
    if(!drag)return;
    const dx=event.clientX-drag.x;
    if(!drag.moved&&Math.abs(dx)<6)return;
    if(!drag.moved){drag.moved=true;drag.list.setAttribute('data-xtrim-dragging','');}
    event.preventDefault();
    drag.list.scrollLeft=drag.left-dx;
  },true);
  const endDrag=()=>{
    if(!drag)return;
    const {list,moved}=drag;drag=null;
    if(!moved)return;
    // Swallow the click that follows the drag, so X does not open the photo viewer.
    const swallow=event=>{event.preventDefault();event.stopPropagation();};
    window.addEventListener('click',swallow,{capture:true,once:true});
    setTimeout(()=>window.removeEventListener('click',swallow,true),0);
    list.removeAttribute('data-xtrim-dragging');
  };
  document.addEventListener('pointerup',endDrag,true);
  document.addEventListener('pointercancel',endDrag,true);
  // Photos are links holding draggable images; the browser's own image drag would take over.
  document.addEventListener('dragstart',event=>{if(on('seamlessPhotos')&&photoRow(event.target))event.preventDefault();},true);

  // On an opened post with several photos, a "Seamless" switch follows the time and views.
  function syncSeamlessToggle() {
    const existing=document.querySelector('.xtrim-seamless-toggle');
    const match=route();
    const article=match&&settings.enabled!==false?byId.get(match[2]):null;
    const row=article?.isConnected&&[...article.querySelectorAll('[data-testid="ScrollSnap-List"], [data-xtrim-photo-row]')].find(list=>list.closest('article')===article&&photoRow(list.firstElementChild)&&list.children.length>1);
    const time=row&&[...article.querySelectorAll('a[href*="/status/"] time, a[data-xtrim-time]')].find(node=>node.closest('article')===article&&node.closest('a').pathname.match(/\/status\/(\d+)\/?$/)?.[1]===match[2]);
    const meta=time?.closest('a')?.parentElement?.parentElement;
    if(!meta){existing?.remove();return;}
    let wrap=existing;
    if(!wrap||wrap.parentElement!==meta) {
      wrap?.remove();
      wrap=document.createElement('span');wrap.className='xtrim-seamless-toggle';
      const dot=document.createElement('span');dot.className='xtrim-seamless-dot';dot.setAttribute('aria-hidden','true');dot.textContent='·';
      const button=document.createElement('button');button.type='button';
      button.title='Join this post’s photos into one picture. Drag the photos to scroll. Changes the Posts › Seamless multi-photo posts setting.';
      button.onclick=event=>{event.preventDefault();event.stopPropagation();browser.storage.local.set({seamlessPhotos:!settings.seamlessPhotos});};
      wrap.append(dot,button);meta.append(wrap);
    }
    // The row itself has no font; its time link carries X's (and the theme's) text style.
    const look=getComputedStyle(time.closest('a'));
    for(const name of ['fontFamily','fontSize','lineHeight','color'])if(wrap.style[name]!==look[name])wrap.style[name]=look[name];
    const button=wrap.querySelector('button'),pressed=String(!!settings.seamlessPhotos);
    if(button.getAttribute('aria-pressed')!==pressed){button.setAttribute('aria-pressed',pressed);button.textContent=settings.seamlessPhotos?'Seamless on':'Seamless off';}
  }

  // ---- Route-level flags -----------------------------------------------------------
  function syncRoute() {
    const path=xtrimPagePath();
    if(path!==lastPath) {
      switchedThisVisit=false;
      lastPath=path;
    }
    root.toggleAttribute('data-xtrim-route-home',path==='/home');
  }
  function applyRoot() {
    const active=loaded&&settings.enabled!==false;
    const flags={'hide-foryou':active&&settings.hideForYou,'hide-ads':active&&settings.hidePromoted,'hide-counts':active&&settings.hideCounts,'hide-actions':active&&settings.hideActionBar,'hide-post-grok':active&&settings.hidePostGrok,'seamless-photos':active&&settings.seamlessPhotos,'focus':active&&(settings.focusMode||settings.writerMode),'writer':active&&settings.writerMode,'hide-new-posts':active&&settings.newPosts==='hide',
      // The X Money button on your own profile follows the Sidebar › Money switch.
      'hide-money':active&&Array.isArray(settings.hidden)&&settings.hidden.includes('/i/money')};
    for(const [name,value] of Object.entries(flags))root.toggleAttribute('data-xtrim-'+name,!!value);
    // Chrome's page hook (chrome/page-hook.js) reads this to sort Following by Recent there.
    root.toggleAttribute('data-xtrim-following-recent',active&&!!settings.followingRecent);
    syncExitButton(flags.focus);
  }
  function syncExitButton(show) {
    let button=document.querySelector('.xtrim-focus-exit');
    if(!show){button?.remove();return;}
    if(button||!document.body)return;
    button=document.createElement('button');button.type='button';button.className='xtrim-focus-exit';
    button.textContent=settings.writerMode?'Exit writer mode':'Exit focus';
    button.title='Alt+Shift+F toggles focus mode';
    button.onclick=()=>browser.storage.local.set({focusMode:false,writerMode:false});
    document.body.append(button);
  }

  // ---- Fast block ------------------------------------------------------------------
  // Off by default. Only after the person picks Block in a post's menu (or X Trim's
  // Block button does), X's own confirmation is accepted for them within 3 seconds.
  let blockArmed=0;
  document.addEventListener('click',event=>{
    if(on('fastBlock')&&event.target instanceof Element&&event.target.closest('[role="menu"] [data-testid="block"]'))blockArmed=Date.now();
  },true);
  function confirmBlock(node) {
    if(!blockArmed||Date.now()-blockArmed>3000||!on('fastBlock'))return;
    const confirm=node.matches?.('[data-testid="confirmationSheetConfirm"]')?node:node.querySelector?.('[data-testid="confirmationSheetConfirm"]');
    if(!confirm)return;
    blockArmed=0;xtrimPress(confirm);
  }

  // ---- Daily limit -----------------------------------------------------------------
  let usageState={over:false},usageTimer;
  function showLimit() {
    let overlay=document.querySelector('.xtrim-limit');
    if(!usageState.over||!on('usageLimit')){overlay?.remove();return;}
    if(!document.body)return;
    if(!overlay) {
      overlay=document.createElement('div');overlay.className='xtrim-limit';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','xtrim-limit-title');
      const box=document.createElement('div'),title=document.createElement('h2'),text=document.createElement('p'),more=document.createElement('button');
      title.id='xtrim-limit-title';title.textContent='That’s your X time for today';
      more.type='button';more.textContent='5 more minutes';
      more.onclick=async()=>{try{usageState=await browser.runtime.sendMessage({type:'usage-extend'});}catch{}showLimit();};
      box.append(title,text,more);overlay.append(box);document.body.append(overlay);more.focus();
    }
    overlay.querySelector('p').textContent=`You’ve used X for ${usageState.used} minutes today. Your limit is ${usageState.limit} minutes. Change it in X Trim › Feed.`;
  }
  async function usageTick() {
    if(!on('usageLimit'))return;
    const visible=document.visibilityState==='visible'&&document.hasFocus();
    try{usageState=await browser.runtime.sendMessage({type:'usage-tick',count:visible&&!usageState.over})||{over:false};}catch{return;}
    showLimit();
  }
  function syncUsage() {
    clearInterval(usageTimer);
    if(!on('usageLimit')){usageState={over:false};showLimit();return;}
    usageTimer=setInterval(usageTick,15000);usageTick();
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)usageTick();});

  // ---- Wiring ----------------------------------------------------------------------
  new MutationObserver(records=>{
    for(const record of records) {
      const target=record.type==='characterData'?record.target.parentElement:record.target;
      if(!target)continue;
      const article=target.closest('article[data-testid="tweet"]');
      if(article)pending.add(article);
      if(record.type==='childList')for(const node of record.addedNodes)if(node.nodeType===Node.ELEMENT_NODE){if(!article)pending.add(node);confirmBlock(node);}
    }
    schedule();
  }).observe(root,{childList:true,subtree:true,characterData:true});
  browser.runtime.onMessage.addListener(message=>{
    if(message.type!=='timeline-data'||!message.tweets)return;
    for(const [id,fact] of Object.entries(message.tweets)){if(!/^\d+$/.test(id))continue;const merged={...facts.get(id),...fact};facts.delete(id);facts.set(id,merged);const article=byId.get(id);if(article)pending.add(article);}
    while(facts.size>5000)facts.delete(facts.keys().next().value);
    schedule();
  });
  function applyAll(){compileFilters();applyRoot();syncUsage();full=true;schedule();}
  browser.storage.local.get(defaults).then(value=>{settings=value;loaded=true;applyAll();});
  browser.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local'||!keys.some(key=>key in changes))return;
    for(const key of keys)if(changes[key])settings[key]=changes[key].newValue??defaults[key];
    if(changes.focusMode||changes.writerMode)document.querySelector('.xtrim-focus-exit')?.remove();
    if(changes.mediaPhotos)mediaSwitched='';
    applyAll();
  });
  window.addEventListener('popstate',schedule);
  document.addEventListener('DOMContentLoaded',()=>{applyRoot();showLimit();});
})();
