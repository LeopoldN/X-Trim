// X serves either its older web app (#react-root, data-testid hooks) or its rebuilt one
// ("x-web": Tailwind, Base UI, no test IDs) on each page load. On the rebuilt app this
// script labels X's new markup with the old app's test IDs (and a few data-xtrim-*
// marks), so every feature written for the old markup finds the same parts. It only adds
// attributes: it never changes X's own attributes, text or layout. It runs first and
// labels synchronously, before the other scripts' debounced passes read the page.
(() => {
  const root=document.documentElement;
  let xweb=null; // null until known for this page load
  function detect() {
    if(xweb!==null)return xweb;
    if(document.getElementById('react-root'))return xweb=false;
    if(document.querySelector('nav[aria-label="Primary"], main:not([role])'))xweb=true;
    return !!xweb;
  }
  globalThis.xtrimXweb=()=>detect();
  // Base UI menus, tabs and dialog buttons open on pointer events, not on a bare click().
  globalThis.xtrimPress=el=>{
    if(!el)return;
    if(!detect()){el.click();return;}
    const box=el.getBoundingClientRect();
    const init={bubbles:true,cancelable:true,composed:true,clientX:box.left+box.width/2,clientY:box.top+box.height/2,button:0,buttons:1,pointerId:1,pointerType:'mouse',isPrimary:true,view:window};
    el.dispatchEvent(new PointerEvent('pointerdown',init));el.dispatchEvent(new MouseEvent('mousedown',init));
    el.dispatchEvent(new PointerEvent('pointerup',{...init,buttons:0}));el.dispatchEvent(new MouseEvent('mouseup',{...init,buttons:0}));
    el.dispatchEvent(new MouseEvent('click',{...init,buttons:0}));
  };
  // X's new tabs repeat their label in a hidden copy (for a stable width); read the shown one.
  globalThis.xtrimText=el=>{
    if(!el)return '';
    let text='';
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,{acceptNode:node=>node.parentElement?.closest('[aria-hidden="true"]')&&el.contains(node.parentElement.closest('[aria-hidden="true"]'))?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
    while(walker.nextNode())text+=walker.currentNode.nodeValue;
    return text.trim();
  };

  const set=(el,id)=>{if(el&&el.getAttribute('data-testid')!==id)el.setAttribute('data-testid',id);};
  const mark=(el,name,value='')=>{if(el&&el.getAttribute(name)!==value)el.setAttribute(name,value);};
  const statusPath=/^\/([a-z0-9_]{1,15})\/status\/(\d+)\/?$/i;
  // A post ID is a snowflake: its top bits are milliseconds since X's epoch.
  const postDate=id=>{try{return new Date(Number((BigInt(id)>>22n)+1288834974657n)).toISOString();}catch{return null;}};
  const reserved=new Set(['home','explore','notifications','messages','i','settings','search','compose','login','logout','jobs']);
  const ownPost=(el,article)=>el.closest('article')===article;

  function labelArticle(article) {
    if(article.closest('[data-slot="embedded-tweet-frame"]'))return; // quoted posts stay part of their post
    set(article,'tweet');
    for(const anchor of article.querySelectorAll('[data-anchor-to-hovered-child]')) {
      // Name and handle rows, beside the avatar, like the old app's User-Name.
      const names=[...anchor.children].find(child=>child.querySelector('span[dir="ltr"]'));
      set(names,'User-Name');
    }
    // Quoted posts keep their name, text and time labels, as in the old app.
    for(const text of article.querySelectorAll('div[dir="auto"][lang]'))if(!text.closest('a'))set(text,'tweetText');
    for(const button of article.querySelectorAll('button[data-slot="xds-menu-trigger"]')) {
      if(!ownPost(button,article)||button.closest('[role="group"]'))continue;
      if(button.matches('[aria-label="More"]')||button.querySelector('use[href*="icon-more-dots"], svg[data-icon^="icon-more-dots"]'))set(button,'caret');
    }
    for(const action of article.querySelectorAll('[role="group"] [data-engagement-action]'))if(ownPost(action,article))labelAction(action);
    for(const link of article.querySelectorAll('a[href*="/status/"]')) {
      if(link.closest('[role="group"]')||!link.textContent.trim())continue;
      const match=link.pathname.match(statusPath);
      if(!match){if(link.hasAttribute('data-xtrim-time')){link.removeAttribute('data-xtrim-time');link.removeAttribute('data-xtrim-datetime');}continue;}
      // The post's time: a text link to the post itself (the old app wrapped it in <time>).
      const date=postDate(match[2]);
      if(date){mark(link,'data-xtrim-time');mark(link,'data-xtrim-datetime',date);}
    }
    for(const photo of article.querySelectorAll('[data-slot="xds-context-menu-trigger"]:has(> a[href*="/photo/"])')) {
      set(photo,'tweetPhoto');
      photoRow(photo,article);
    }
    for(const video of article.querySelectorAll('video')) {
      const player=video.closest('[data-press-control]')||video.parentElement;
      set(player,'videoPlayer');
      photoRow(player,article);
    }
  }
  // Several photos (or videos) sit side by side in one sideways scroll-snap row.
  function photoRow(media,article) {
    for(let node=media.parentElement;node&&node!==article;node=node.parentElement) {
      if(node.classList.contains('snap-x')&&node.children.length>1){mark(node,'data-xtrim-photo-row');return;}
    }
  }
  function labelAction(action) {
    const kind=action.getAttribute('data-engagement-action');
    const button=action.matches('button')?action:action.querySelector('button');
    if(!button)return;
    const pressed=button.getAttribute('aria-pressed')==='true';
    const id={reply:'reply',retweet:pressed?'unretweet':'retweet',like:pressed?'unlike':'like',bookmark:pressed?'removeBookmark':'bookmark'}[kind];
    if(id)set(button,id);
  }
  function labelFollow(button) {
    const label=button.getAttribute('aria-label')||'';
    set(button,/^Follow @/.test(label)?'xweb-follow':/^Subscribe/.test(label)?'xweb-subscribe':'xweb-unfollow');
  }
  function labelProfile(main) {
    // Header: name (h1) and @handle, like the old app's UserName.
    for(const heading of main.querySelectorAll('h1[dir="auto"]')) {
      let block=heading.parentElement;
      while(block&&block!==main&&!block.querySelector('span[dir="ltr"]'))block=block.parentElement;
      if(block&&block!==main)set(block,'UserName');
    }
    for(const list of main.querySelectorAll('[role="tablist"]:has(a[role="tab"][href$="/with_replies"], a[role="tab"][href$="/media"], a[role="tab"][href$="/reposts"])'))mark(list,'data-xtrim-profile-tabs');
    for(const photo of main.querySelectorAll('a[href$="/photo"]:has(> .x-avatar)')) {
      const handle=photo.pathname.split('/')[1];
      if(/^[a-z0-9_]{1,15}$/i.test(handle))set(photo,'UserAvatar-Container-'+handle);
    }
    // X Money: your own profile's dollar button lives in a shadow root beside Edit profile;
    // other profiles show a "Send money" button.
    for(const host of main.querySelectorAll('div:has(> [data-testid="editProfileButton"]) > div:empty'))set(host,'ownProfileMoneyCoreWidget');
    for(const button of main.querySelectorAll('button[aria-label="Send money"]'))set(button.closest('span')?.parentElement||button,'paymentsFromProfile');
    for(const button of main.querySelectorAll('button[aria-label="Back"]'))set(button,'app-bar-back');
  }
  function labelCell(cell) {
    set(cell,'cellInnerDiv');
    // Explore and Search rows: news stories and trends are links to their topic; only trends have a More menu.
    for(const link of cell.querySelectorAll('[role="link"][data-href^="/i/trending/"], [role="link"][data-href^="/search?"]')) {
      if(link.querySelector('article'))continue;
      set(link,'trend');
      for(const button of link.querySelectorAll('button[data-slot="xds-menu-trigger"]'))set(button,'caret');
    }
    for(const link of cell.querySelectorAll('[role="link"][data-href]:not(:has(article))')) {
      if(/^\/[a-z0-9_]{1,15}$/i.test(link.getAttribute('data-href'))&&!reserved.has(link.getAttribute('data-href').slice(1).toLowerCase()))set(link,'UserCell');
    }
  }
  function labelMenus(scope) {
    for(const item of scope.querySelectorAll('[role="menu"] [role="menuitem"]')) {
      if(/^Unblock @/i.test(item.textContent.trim()))set(item,'unblock');
      else if(item.querySelector('svg[data-icon="icon-block"]')||/^Block @/i.test(item.textContent.trim()))set(item,'block');
    }
    // X's confirmation dialogs (Block @name?): the last footer button is the confirming one.
    for(const dialog of scope.querySelectorAll('[role="dialog"][data-slot="xds-modal-surface"]')) {
      const buttons=dialog.querySelectorAll('[data-slot="xds-modal-footer-actions"] button');
      if(buttons.length<2)continue;
      set(dialog,'confirmationSheetDialog');set(buttons[buttons.length-1],'confirmationSheetConfirm');
    }
  }
  function labelShell() {
    const main=document.querySelector('main:not([role])');
    set(main,'primaryColumn');
    const aside=main?.nextElementSibling;
    if(aside?.matches('aside'))set(aside,'sidebarColumn');
    const nav=document.querySelector('nav[aria-label="Primary"]');
    if(nav) {
      const profile=[...nav.querySelectorAll('a[href]')].find(link=>{const path=link.getAttribute('href');return /^\/[a-z0-9_]{1,15}$/i.test(path)&&!reserved.has(path.slice(1).toLowerCase());});
      set(profile,'AppTabBar_Profile_Link');
    }
    set(document.getElementById('sidebar-compose-post'),'SideNav_NewTweet_Button');
    // The full Chat and Calls pages draw inside a shadow root in the main column.
    if(main&&/^\/i\/(?:chat|calls)(?:\/|$)/.test(location.pathname)) {
      const id=location.pathname.startsWith('/i/chat')?'xchatEmbedRoute':'xcallsRemoteHost';
      for(const node of main.querySelectorAll(':scope > div, :scope > div > div, :scope > div > div > div'))if(node.shadowRoot){set(node,id);break;}
    }
    for(const form of document.querySelectorAll('[data-media-upload-dropzone] form')) {
      const textarea=form.querySelector('textarea');
      if(textarea)set(textarea,'tweetTextarea_0');
      const submit=[...form.querySelectorAll('button')].find(button=>button.type==='submit'||/^(Post|Reply|Post all)$/i.test(button.textContent.trim()));
      if(submit)set(submit,'tweetButtonInline');
    }
  }
  function label(scope) {
    if(!(scope instanceof Element))return;
    const main=scope.matches('main:not([role])')?scope:scope.closest('main:not([role])');
    for(const cell of scope.matches('li[data-index]')?[scope]:scope.querySelectorAll('li[data-index]'))labelCell(cell);
    const articles=scope.matches('article')?[scope]:scope.querySelectorAll('article');
    for(const article of articles)labelArticle(article);
    labelMenus(scope);
    for(const button of scope.querySelectorAll(follow))labelFollow(button);
    // Profile header parts, outside the timeline cells.
    if(main&&profileRoute()&&!scope.closest('li[data-index]'))labelProfile(main);
  }
  const follow='button[aria-label^="Follow @"], button[aria-label^="Following @"], button[aria-label^="Unfollow @"], button[aria-label^="Subscribe to @"]';
  const profileRoute=()=>{const parts=location.pathname.split('/').filter(Boolean);return parts.length>=1&&parts.length<=2&&/^[a-z0-9_]{1,15}$/i.test(parts[0])&&!reserved.has(parts[0].toLowerCase())&&!(parts[1]&&/^(status|photo|header_photo)$/i.test(parts[1]));};

  // Each change is labelled where it happened: the post, timeline cell, or dialog around it.
  const scopeOf=node=>node.closest('article:not([data-slot="embedded-tweet-frame"] article)')||node.closest('li[data-index]')||node.closest('[role="dialog"], [role="menu"]')||node;
  let full=true;
  function run(records) {
    if(!detect())return;
    root.setAttribute('data-xtrim-xweb','');
    if(full){if(!document.body)return;full=false;labelShell();label(document.body);return;}
    const scopes=new Set();
    let shell=false;
    for(const record of records) {
      const target=record.target.nodeType===Node.ELEMENT_NODE?record.target:record.target.parentElement;
      if(!target||target.closest('[data-xtrim-download], .xtrim-u-notice, .xtrim-geo-notice, [data-xtrim-about]'))continue;
      if(record.type==='attributes'){const article=target.closest('article');if(article)scopes.add(scopeOf(article));continue;}
      for(const node of record.addedNodes) {
        if(node.nodeType!==Node.ELEMENT_NODE)continue;
        scopes.add(scopeOf(node));
        if(node.matches('main, aside, nav, form, [data-media-upload-dropzone], #sidebar-compose-post')||node.querySelector('main, nav, form, #sidebar-compose-post'))shell=true;
      }
    }
    if(shell||!document.querySelector('[data-testid="primaryColumn"]'))labelShell();
    // A scope inside another scope is covered by it.
    for(const scope of scopes) {
      let covered=false;
      for(let parent=scope.parentElement;parent&&!covered;parent=parent.parentElement)covered=scopes.has(parent);
      if(!covered&&scope.isConnected)label(scope);
    }
  }
  const observer=new MutationObserver(run);
  observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed','href']});
  let lastPath=location.pathname;
  const routeCheck=()=>{if(location.pathname!==lastPath){lastPath=location.pathname;if(detect())labelShell();}};
  window.addEventListener('popstate',routeCheck);
  setInterval(routeCheck,1000);
  document.addEventListener('DOMContentLoaded',()=>run([]));
})();
