(() => {
  let enabled=true, show=true, queued=false, busy=false;
  const blockedAccounts=new Map();
  browser.runtime.onMessage.addListener(message=>{if(message.type!=='block-state'||!enabled||!show)return;for(const [handle,state] of Object.entries(message.states||{}))if(typeof state==='boolean'){blockedAccounts.delete(handle);blockedAccounts.set(handle,state);}while(blockedAccounts.size>1000)blockedAccounts.delete(blockedAccounts.keys().next().value);schedule();});
  function author(article){const link=article.querySelector('[data-testid="User-Name"] a[href]');return link?new URL(link.href).pathname.match(/^\/([a-z0-9_]{1,15})\/?$/i)?.[1]:null;}
  function notify(message){let node=document.querySelector('.xtrim-block-status');if(!node){node=document.createElement('div');node.className='xtrim-block-status';node.setAttribute('role','status');document.body.append(node);}node.textContent=message;clearTimeout(node.timer);node.timer=setTimeout(()=>node.remove(),6000);}
  async function start(article,button){
    if(busy||!enabled||!show)return;
    const handle=author(article),caret=article.querySelector('[data-testid="caret"]');
    if(!handle||!caret)return;
    if(document.querySelector('[role="menu"], [data-testid="confirmationSheetDialog"]')){notify('Close the open menu or dialog, then try again.');return;}
    busy=true;button.disabled=true;
    try{
      xtrimPress(caret);
      const item=await new Promise(resolve=>{
        const check=()=>{const menu=document.querySelector('[role="menu"]');const block=menu?.querySelector('[data-testid="block"], [data-testid="unblock"]');if(block){cleanup();resolve(block);}};
        const observer=new MutationObserver(check);const timer=setTimeout(()=>{cleanup();resolve(null);},2000);
        function cleanup(){observer.disconnect();clearTimeout(timer);}
        observer.observe(document.documentElement,{childList:true,subtree:true});check();
      });
      if(!enabled||!show||!article.isConnected||author(article)!==handle)return;
      if(!item){notify('Block is unavailable here. Use the post’s More menu.');return;}
      // Only select the native Block action. X owns the confirmation and request.
      // Never use the separate Unblock item or submit the confirmation here; only the
      // opt-in Posts › Fast block setting (usability.js) accepts X's confirmation.
      const mentioned=item.textContent.match(/@([a-z0-9_]{1,15})/i)?.[1];
      if(mentioned&&mentioned.toLowerCase()!==handle.toLowerCase()){notify('The menu changed. Close it and try again.');return;}
      if(item.dataset.testid==='unblock'){blockedAccounts.set(handle.toLowerCase(),true);schedule();notify('@'+handle+' is already blocked.');return;}
      blockedAccounts.set(handle.toLowerCase(),false);schedule();
      xtrimPress(item);
    }finally{busy=false;button.disabled=false;}
  }
  function scan(){
    queued=false;
    for(const button of document.querySelectorAll('.xtrim-post-block'))if(!enabled||!show||!button.closest('article[data-testid="tweet"]'))button.remove();
    if(!enabled||!show)return;
    // Your own posts have no Block item in X's menu.
    const own=document.querySelector('a[data-testid="AppTabBar_Profile_Link"]')?.getAttribute('href')?.slice(1).toLowerCase();
    for(const article of document.querySelectorAll('article[data-testid="tweet"]')){
      const handle=author(article);if(!handle||handle.toLowerCase()===own){article.querySelector('.xtrim-post-block')?.remove();continue;}
      // X's rebuilt app labels it "Explain this post"; its icon is still Grok's.
      const grok=[...article.querySelectorAll(':is(button,[role="button"]):is([aria-label*="Grok"],:has(svg[data-icon="icon-logo-grok"]))')].find(node=>node.closest('article')===article);
      if(!grok)continue;
      let button=article.querySelector('.xtrim-post-block');
      if(!button){
        button=document.createElement('button');button.type='button';button.className='xtrim-post-block';
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
        const circle=document.createElementNS(svg.namespaceURI,'circle');circle.setAttribute('cx','12');circle.setAttribute('cy','12');circle.setAttribute('r','8.5');
        const line=document.createElementNS(svg.namespaceURI,'path');line.setAttribute('d','m6 6 12 12');svg.append(circle,line);button.append(svg);
        button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();start(article,button).catch(()=>notify('Could not open Block. Use the post’s More menu.'));});
      }
      // Measuring forces a layout, so do it once per button rather than on every scan.
      // A hidden Grok button (Posts › Hide the Grok button) has no box, so use the caret's.
      if(!button.style.getPropertyValue('--xtrim-block-size')) {
        const size=grok.getBoundingClientRect().height||article.querySelector('[data-testid="caret"]')?.getBoundingClientRect().height;
        if(size>0)button.style.setProperty('--xtrim-block-size',Math.min(size,34)+'px');
      }
      const blocked=blockedAccounts.get(handle.toLowerCase())===true;
      button.classList.toggle('xtrim-is-blocked',blocked);
      const label=(blocked?'Blocked @':'Block @')+handle; if(button.getAttribute('aria-label')!==label){button.setAttribute('aria-label',label);button.title=label;}
      // Share the Grok button's horizontal control group, before its wrapper.
      const wrapper=grok.parentElement.children.length===1?grok.parentElement:grok;
      if(button.nextElementSibling!==wrapper)wrapper.before(button);
    }
  }
  function schedule(){if(!queued){queued=true;setTimeout(scan,100);}}
  async function settings(){const prefs=await browser.storage.local.get({enabled:true,postBlock:true});enabled=prefs.enabled;show=prefs.postBlock;if(!enabled||!show)blockedAccounts.clear();schedule();}
  browser.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&(changes.enabled||changes.postBlock))settings();});
  new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true});settings();
})();
