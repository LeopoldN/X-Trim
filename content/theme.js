(() => {
  const preset = {
    dark:{background:'#000000',surface:'#16181C',text:'#E7E9EA',muted:'#71767B',border:'#2F3336',accent:'#1D9BF0'},
    light:{background:'#FFFFFF',surface:'#F7F9F9',text:'#0F1419',muted:'#536471',border:'#EFF3F4',accent:'#1D9BF0'}
  };
  let preferences={enabled:true,themeMode:'default',themeCustom:preset.dark},active=false;
  const sheet=document.createElement('style');document.documentElement.append(sheet);
  const metaOriginals=new Map();
  // X's embedded apps (chat drawer, Chat and Calls pages, their popover portals) render inside open
  // shadow roots whose [data-theme] element redeclares the --x-* palette, so page-level rules cannot
  // reach them; a style element inside each root carries the theme. Hosts X names xchat*/xcalls* are
  // always themed; other body-level roots only once they hold X's [data-theme] wrapper.
  const appHosts='[data-testid^="xchat"],[data-testid^="xcalls"]';
  const shadowSheets=new WeakMap();
  function shadowRoots() {
    const roots=new Set();
    document.querySelectorAll(appHosts).forEach(host=>{if(host.shadowRoot)roots.add(host.shadowRoot);});
    for(const host of document.body?.children||[])if(host.shadowRoot?.querySelector('[data-theme]'))roots.add(host.shadowRoot);
    return roots;
  }
  function syncShadows(css) {
    shadowRoots().forEach(root=>{
      let style=shadowSheets.get(root);
      if(!style){if(!css)return;style=document.createElement('style');shadowSheets.set(root,style);}
      if(style.parentNode!==root)root.append(style);
      if(style.textContent!==css)style.textContent=css;
    });
  }
  const base=new Set(['0,0,0','255,255,255','21,32,43']);
  const surfaces=new Set(['15,20,25','22,24,28','32,35,39','247,249,249','239,243,244','25,39,52','30,39,50','21,32,43']);
  const primary=new Set(['231,233,234','239,243,244','255,255,255','15,20,25','20,23,26']);
  const secondary=new Set(['113,118,123','83,100,113','101,119,134','139,152,165','136,153,166']);
  const borders=new Set(['47,51,54','51,54,57','56,68,77','239,243,244','207,217,222','83,100,113']);
  const creatorMuted=new Set(['75,85,99','156,163,175','115,115,115','163,163,163']);
  const inCreatorStudio=element=>/^\/i\/jf\/creators\/studio\/?$/.test(xtrimPagePath())&&!!element.closest('.jf-element');
  function rgb(value) {const m=value.match(/^rgba?\((\d+)[, ]+\s*(\d+)[, ]+\s*(\d+)(?:\s*[,/]\s*([\d.]+))?\)$/);return m&&(!m[4]||Number(m[4])===1)?m.slice(1,4).map(Number).join(','):null;}
  // X tints some boxes with a see-through wash of its blue (unread notifications, the
  // profile's "Private to you" analytics card). Those follow the accent at the same strength.
  function blueWash(value) {const m=value.match(/^rgba\(29, (?:155, 240|161, 242), ([\d.]+)\)$/);const alpha=m?Number(m[1]):0;return alpha>0&&alpha<1?alpha:0;}
  function tag(element) {
    if(element instanceof SVGElement) {
      if(element.closest('[data-testid="icon-verified"],a[aria-label="X"],a[aria-label="Twitter"],.xtrim-download,[data-xtrim-about],[data-testid="tweetPhoto"],[data-testid="videoPlayer"]'))return;
      const css=getComputedStyle(element),color=rgb(css.color),fill=rgb(css.fill);
      if(inCreatorStudio(element)) {
        element.setAttribute('data-xtrim-theme-icon','');
        if(fill)element.setAttribute('data-xtrim-theme-icon-fill','');
        else element.removeAttribute('data-xtrim-theme-icon-fill');
        return;
      }
      if(primary.has(color)||secondary.has(color)||primary.has(fill)||secondary.has(fill)||color==='29,155,240')element.setAttribute('data-xtrim-theme-icon','');
      // A fill of none defines an outline, including child paths in the Settings gear.
      // Only recolor actual solid fills; stroke=currentColor follows the icon color naturally.
      if(fill&&(primary.has(fill)||secondary.has(fill)||fill==='29,155,240'))element.setAttribute('data-xtrim-theme-icon-fill','');
      else element.removeAttribute('data-xtrim-theme-icon-fill');
      return;
    }
    if (!(element instanceof HTMLElement) || element===sheet || element.closest('.xtrim-download,svg,video,canvas,[data-testid="tweetPhoto"],[data-testid="videoPlayer"]')) return;
    const postButton=element.closest('[data-testid="SideNav_NewTweet_Button"],[data-testid="tweetButton"],[data-testid="tweetButtonInline"]');
    if(postButton) {
      // Keep the native button fill and use a separate contrasting foreground.
      for(const role of ['bg','text','border'])element.removeAttribute('data-xtrim-theme-'+role);
      const fill=rgb(getComputedStyle(postButton).backgroundColor);
      if(fill) {
        const channels=fill.split(',').map(value=>{const c=Number(value)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});
        const luminance=channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
        postButton.setAttribute('data-xtrim-post-contrast',luminance>.179?'dark':'light');
      }
      return;
    }
    // Already tagged properties retain their original semantic roles across palette switches.
    const css=getComputedStyle(element),bg=rgb(css.backgroundColor),color=rgb(css.color);
    if(inCreatorStudio(element)&&!element.hasAttribute('data-xtrim-theme-text')) {
      if(color==='0,0,0')element.setAttribute('data-xtrim-theme-text','text');
      else if(creatorMuted.has(color))element.setAttribute('data-xtrim-theme-text','muted');
    }
    if (!element.hasAttribute('data-xtrim-theme-bg') && css.backgroundImage==='none') {
      if(base.has(bg))element.setAttribute('data-xtrim-theme-bg','background');
      else if(surfaces.has(bg))element.setAttribute('data-xtrim-theme-bg','surface');
      else if(bg==='29,155,240'||bg==='29,161,242')element.setAttribute('data-xtrim-theme-bg','accent');
      else if(blueWash(css.backgroundColor))element.setAttribute('data-xtrim-theme-bg','accent-wash');
    }
    if(!element.hasAttribute('data-xtrim-theme-text')) {
      if(primary.has(color))element.setAttribute('data-xtrim-theme-text','text');
      else if(secondary.has(color))element.setAttribute('data-xtrim-theme-text','muted');
      else if(color==='29,155,240'||color==='29,161,242')element.setAttribute('data-xtrim-theme-text','accent');
    }
    if(!element.hasAttribute('data-xtrim-theme-border') && ['Top','Right','Bottom','Left'].some(edge=>parseFloat(css['border'+edge+'Width'])>0 && borders.has(rgb(css['border'+edge+'Color']))))element.setAttribute('data-xtrim-theme-border','border');
  }
  function scan(root) {if(root instanceof Element)tag(root);root.querySelectorAll?.('*').forEach(tag);}
  // Only what X added or restyled since the last pass is classified. A full-page scan
  // reads every element's computed style, far too slow to repeat on each animation
  // frame (for example while the photo viewer slides between images).
  const pending=new Set();let fullScan=true;
  function scanPending() {
    for(const node of pending) {
      if(!node.isConnected)continue;
      // An ancestor that is also pending covers this subtree.
      let covered=false;
      for(let parent=node.parentElement;parent&&!covered;parent=parent.parentElement)covered=pending.has(parent);
      if(!covered)scan(node);
    }
    pending.clear();
  }
  function syncMeta(palette) {
    document.querySelectorAll('meta[name="theme-color"]').forEach(meta=>{
      if(!metaOriginals.has(meta))metaOriginals.set(meta,meta.getAttribute('content'));
      if(meta.getAttribute('content')!==palette.background)meta.setAttribute('content',palette.background);
    });
  }
  function selectNativeTheme() {
    if (!preferences.enabled || !['dark','light'].includes(preferences.themeMode)) return;
    const value=preferences.themeMode==='dark'?'2':'0';
    const current=document.cookie.split(';').map(part=>part.trim()).find(part=>part.startsWith('night_mode='))?.slice('night_mode='.length);
    if(current===value)return;
    const domain=location.hostname==='twitter.com'||location.hostname.endsWith('.twitter.com')?'.twitter.com':'.x.com';
    document.cookie=`night_mode=${value}; Path=/; Domain=${domain}; Max-Age=31536000; Secure; SameSite=Lax`;
    // Verify that cookies are writable before reloading, avoiding a reload loop if blocked.
    if(document.cookie.split(';').some(part=>part.trim()===`night_mode=${value}`))location.reload();
  }
  function apply() {
    const composing=/^\/compose(?:\/|$)/.test(location.pathname);
    const pagePath=xtrimPagePath();
    const palette=preferences.themeMode==='custom'?Object.fromEntries(Object.keys(preset.dark).map(key=>[key,/^#[a-f0-9]{6}$/i.test(preferences.themeCustom?.[key])?preferences.themeCustom[key]:preset.dark[key]])):null;
    const next=!!(preferences.enabled&&palette);
    if(!next) {
      active=false;document.documentElement.removeAttribute('data-xtrim-theme');if(sheet.textContent)sheet.textContent='';
      for(const [meta,content]of metaOriginals){if(content===null)meta.removeAttribute('content');else meta.setAttribute('content',content);}metaOriginals.clear();syncShadows('');pending.clear();fullScan=true;selectNativeTheme();return;
    }
    // X's rebuilt app takes every color from its --x-* tokens, so the palette is set there
    // (below) and nothing needs classifying. The older app is classified by computed color.
    const xweb=typeof xtrimXweb==='function'&&xtrimXweb();
    if(xweb){fullScan=false;pending.clear();}
    else {
      // Remove our palette while classifying native X colors, including nodes added later.
      document.documentElement.removeAttribute('data-xtrim-theme');
      if(fullScan){fullScan=false;pending.clear();scan(document);}else scanPending();
    }
    document.querySelectorAll('[data-xtrim-grok-page]').forEach(node=>node.removeAttribute('data-xtrim-grok-page'));
    if(/^\/i\/grok(?:\/|$)/.test(pagePath)) {
      const column=document.querySelector?.('[data-testid="primaryColumn"]');
      if(column)column.setAttribute('data-xtrim-grok-page','');
    }
    document.querySelectorAll('[data-xtrim-post-header]').forEach(node=>node.removeAttribute('data-xtrim-post-header'));
    // The Lists overview uses a search bar instead of a heading in its sticky header.
    const listsTimeline=document.querySelector?.('[aria-label="Lists timeline"]');
    if(listsTimeline?.querySelector('form[aria-label="Search Lists"]')) {
      const back=listsTimeline.querySelector('[data-testid="app-bar-back"]');
      for(let node=back?.parentElement;node&&node!==listsTimeline;node=node.parentElement) {
        node.setAttribute('data-xtrim-post-header','');
        if(getComputedStyle(node).position==='sticky')break;
      }
    }
    const profileHeader=/^\/[a-z0-9_]{1,15}(?:\/(?:with_replies|media|likes|highlights|articles|all|reposts|superfollows|subs|affiliates))?\/?$/i.test(pagePath)&&!!document.querySelector?.('[data-testid="primaryColumn"] [data-testid="UserName"]');
    const aboutHeader=/^\/[a-z0-9_]{1,15}\/about\/?$/i.test(pagePath);
    const notificationsHeader=/^\/notifications(?:\/mentions)?\/?$/.test(pagePath);
    const historyHeader=/^\/i\/history(?:\/likes)?\/?$/.test(pagePath);
    const communitiesHeader=/^\/(?:i|[a-z0-9_]{1,15})\/communities(?:\/explore)?\/?$/i.test(pagePath);
    // Community Notes is a small app of its own: every page under it shares one sticky header,
    // with a back button on some pages and the Needs your help / New / Rated helpful tabs on the home page.
    const communityNotesHeader=/^\/i\/communitynotes(?:\/|$)/.test(pagePath);
    // Pages whose header may have no back button, so the walk starts from the column's first heading.
    const headingHeader=notificationsHeader||historyHeader||communitiesHeader||communityNotesHeader;
    document.querySelectorAll('[data-xtrim-account-section]').forEach(node=>node.removeAttribute('data-xtrim-account-section'));
    if(/^\/settings(?:\/|$)/.test(pagePath)) {
      // Settings has two independently labelled sections instead of a primaryColumn.
      // Their first child contains only the header; the search and settings rows
      // are siblings and must keep their normal background colors.
      document.querySelectorAll('section[aria-labelledby="root-header"],section[aria-labelledby="detail-header"]').forEach(section=>{
        section.setAttribute('data-xtrim-account-section','');
        // The password confirmation header has no id, despite its section's label.
        const heading=section.firstElementChild?.querySelector('h2[role="heading"]');
        for(let node=heading?.parentElement;node&&node!==section;node=node.parentElement) {
          node.setAttribute('data-xtrim-post-header','');
        }
      });
    }
    if(/\/status\/\d+/.test(pagePath)||profileHeader||aboutHeader||headingHeader) {
      const column=document.querySelector?.('[data-testid="primaryColumn"]');
      const back=column?.querySelector('button[aria-label="Back"],[role="button"][aria-label="Back"]');
      const heading=headingHeader?column?.querySelector('h2[role="heading"]'):null;
      for(let node=(back||heading)?.parentElement;node&&node!==column;node=node.parentElement) {
        if(node.querySelector('article'))break;
        if(node.querySelector('h2,[role="heading"]'))node.setAttribute('data-xtrim-post-header','');
        if(getComputedStyle(node).position==='sticky'){node.setAttribute('data-xtrim-post-header','');break;}
      }
    }
    document.querySelectorAll('[data-xtrim-feed-tabs]').forEach(node=>node.removeAttribute('data-xtrim-feed-tabs'));
    document.querySelectorAll('[data-xtrim-feed-tab-chrome]').forEach(node=>node.removeAttribute('data-xtrim-feed-tab-chrome'));
    if(/^\/home\/?$/.test(pagePath)||/^\/i\/lists\/\d+\/?$/.test(pagePath)||headingHeader) {
      const tabsSelector=communitiesHeader?'[data-testid="primaryColumn"] nav[aria-label="My Communities"] [role="tablist"]':historyHeader?'[data-testid="primaryColumn"] nav[aria-label="History timelines"] [role="tablist"]':'[data-testid="primaryColumn"] [role="tablist"]';
      document.querySelectorAll(tabsSelector).forEach(list=>{
        // The composer's toolbar and a post's photo row use the same scrolling tab list.
        if(list.closest('[data-testid="toolBar"],article'))return;
        list.setAttribute('data-xtrim-feed-tabs','');
        const nav=list.closest('nav');
        if(nav)(nav.parentElement||nav).setAttribute('data-xtrim-feed-tab-chrome','');
        // X's selected-tab indicator is a short, rounded, blue background div.
        list.querySelectorAll('[role="tab"] [data-xtrim-theme-bg="accent"]').forEach(node=>node.setAttribute('data-xtrim-tab-indicator',''));
      });
    }
    const channel=hex=>parseInt(hex,16)/255;
    const luminance=0.2126*channel(palette.background.slice(1,3))+0.7152*channel(palette.background.slice(3,5))+0.0722*channel(palette.background.slice(5,7));
    let css=`html[data-xtrim-theme]{color-scheme:${luminance>.5?'light':'dark'} !important;background-color:${palette.background} !important;}html[data-xtrim-theme] body{background-color:${palette.background} !important;color:${palette.text} !important;}`;
    // Keep the composer backdrop subtle instead of X's 50% pale gray wash.
    if(composing)css+='html[data-xtrim-theme] #layers [data-testid="mask"]{background-color:rgba(0,0,0,.12) !important;backdrop-filter:none !important;}';
    if(composing) {
      const composerSelector='#layers [role="dialog"][aria-modal="true"]:has([data-testid="tweetTextarea_0"])';
      const column=document.querySelector?.('[data-testid="primaryColumn"]');
      const composer=document.querySelector?.(composerSelector);
      const columnRect=column?.getBoundingClientRect();
      const composerRect=composer?.getBoundingClientRect();
      // X centers the modal in the viewport. Shift that center to the timeline,
      // clamping it so the composer remains reachable on narrow screens.
      const viewport=document.documentElement.clientWidth;
      let offset=0;
      if(columnRect&&composerRect&&viewport>700) {
        const half=composerRect.width/2;
        const center=Math.max(half+8,Math.min(viewport-half-8,columnRect.left+columnRect.width/2));
        offset=center-viewport/2;
      }
      css+=`html[data-xtrim-theme] ${composerSelector}{outline:2px solid ${palette.accent} !important;outline-offset:0;translate:${offset}px 0 !important;}`;
    }
    for(const [key,value]of Object.entries(palette)) {
      css+=`html[data-xtrim-theme] [data-xtrim-theme-bg="${key}"]{background-color:${value} !important;}html[data-xtrim-theme] [data-xtrim-theme-text="${key}"]{color:${value} !important;}`;
    }
    css+=`html[data-xtrim-theme] [data-xtrim-theme-bg="accent-wash"]{background-color:color-mix(in srgb, ${palette.accent} 14%, transparent) !important;}`;
    css+=`html[data-xtrim-theme] [data-xtrim-theme-border]{border-color:${palette.border} !important;}`;
    css+=`html[data-xtrim-theme] [data-xtrim-post-contrast="dark"],html[data-xtrim-theme] [data-xtrim-post-contrast="dark"] *{color:#000000 !important;}html[data-xtrim-theme] [data-xtrim-post-contrast="light"],html[data-xtrim-theme] [data-xtrim-post-contrast="light"] *{color:#FFFFFF !important;}`;
    const customColor=(key,fallback)=>/^#[a-f0-9]{6}$/i.test(preferences.themeCustom?.[key])?preferences.themeCustom[key]:fallback;
    const icons=customColor('icons',palette.text),buttonBackground=customColor('buttonBackground',palette.accent);
    const linear=value=>{const c=parseInt(value,16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;};
    const buttonLuminance=.2126*linear(buttonBackground.slice(1,3))+.7152*linear(buttonBackground.slice(3,5))+.0722*linear(buttonBackground.slice(5,7));
    const buttonText=preferences.themeCustom?.buttonAutoContrast===false?customColor('buttonText','#FFFFFF'):(buttonLuminance>.179?'#000000':'#FFFFFF');
    css+=`html[data-xtrim-theme] [data-xtrim-theme-icon]{color:${icons} !important;}html[data-xtrim-theme] [data-xtrim-theme-icon-fill]{fill:currentColor !important;}`;
    if(preferences.themeCustom?.engagementColors===true) {
      const engagement='html[data-xtrim-theme] :is([data-testid="like"],[data-testid="unlike"],[data-testid="retweet"],[data-testid="unretweet"])';
      const selected='html[data-xtrim-theme] :is([data-testid="unlike"],[data-testid="unretweet"])';
      css+=`${engagement},${engagement} *{color:${icons} !important;}${engagement} svg:not([fill="none"]){fill:currentColor !important;}${selected},${selected} *,${engagement}:hover,${engagement}:hover *,${engagement}:focus-visible,${engagement}:focus-visible *{color:${palette.accent} !important;}${engagement}:is(:hover,:focus-visible) svg{background-color:color-mix(in srgb, ${palette.accent} 12%, transparent) !important;border-radius:50%;}`;
    }
    const floatingSelector=['GrokDrawerHeader','chat-drawer-main'].map(id=>`html[data-xtrim-theme] [data-testid="${id}"]`);
    const grok=`html[data-xtrim-theme] :is([data-testid="GrokDrawer"],[data-xtrim-grok-page],[data-testid="chat-drawer-root"],${appHosts})`;
    const grokHover=`color-mix(in srgb, ${palette.text} 8%, ${palette.background})`;
    const grokVars={
      '--x-fg-primary':palette.text,'--x-fg-secondary':palette.muted,'--x-fg-tertiary':palette.muted,
      '--x-fg-brand':palette.accent,'--x-fg-inverted':palette.background,
      '--x-bg-primary':palette.background,'--x-bg-secondary':palette.surface,'--x-bg-tertiary':palette.surface,
      '--x-bg-inputs':palette.surface,'--x-bg-modal':palette.surface,
      '--x-border-normal':palette.border,'--x-border-elevated':palette.border,'--x-border-active':palette.accent,'--x-border-divider':palette.border,
      '--x-hover-subtle':grokHover,'--x-btn-ghost-hover':grokHover,'--x-btn-ghost-pressed':palette.surface,
      '--x-btn-primary':buttonBackground,'--x-btn-secondary':palette.surface,
      '--x-btn-secondary-hover':`color-mix(in srgb, ${palette.text} 8%, ${palette.surface})`,'--x-btn-secondary-pressed':`color-mix(in srgb, ${palette.text} 14%, ${palette.surface})`
    };
    css+=`${grok},${grok} *{${Object.entries(grokVars).map(([key,value])=>`${key}:${value} !important;`).join('')}}`;
    const shadowVars=Object.entries(grokVars).map(([key,value])=>`${key}:${value} !important;`).join('');
    // Set the palette where X declares it, so components that locally remap a token (secondary buttons) keep working.
    const shadowCss=`:host,[data-theme],.dark-theme,.light-theme{${shadowVars}color-scheme:${luminance>.5?'light':'dark'} !important;}.text-primary{color:${palette.text} !important;}.text-secondary,.text-muted-foreground{color:${palette.muted} !important;}[contenteditable="true"]{color:${palette.text} !important;caret-color:${palette.accent} !important;}svg{color:${icons} !important;}.bg-primary.rounded-2xl{border-color:${palette.border} !important;}`;
    // The floating Grok and Chat roots are now 400px-wide see-through boxes around their small
    // buttons, so painting them left dark blocks over the timeline. Only the Grok page and the
    // embedded apps take the page background; an open drawer's own panel is themed by color.
    const grokFill=`html[data-xtrim-theme] :is([data-xtrim-grok-page],${appHosts})`;
    css+=`${grokFill}{background:${palette.background} !important;}${grok}{color:${palette.text} !important;border-color:${palette.border} !important;}${grok} .text-primary{color:${palette.text} !important;}${grok} .text-secondary,${grok} .text-muted-foreground{color:${palette.muted} !important;}${grok} [contenteditable="true"]{color:${palette.text} !important;caret-color:${palette.accent} !important;}${grok} [data-testid="GrokDrawerHeader"]{background:${customColor('tabBackground',palette.background)} !important;}${grok} [data-testid="GrokDrawerHeader"] div{background-color:transparent !important;}${grok} [data-testid="GrokDrawerHeader"] button:hover{background-color:${grokHover} !important;}${grok} svg{color:${icons} !important;}`;
    // Floating controls use translucent/glass fills which the opaque neutral-color mapper skips.
    css+=`${floatingSelector.join(',')}{background:${palette.surface} !important;border-color:${palette.border} !important;color:${icons} !important;box-shadow:0 2px 12px rgba(0,0,0,.18) !important;backdrop-filter:none !important;}${floatingSelector.map(selector=>selector+' svg').join(',')}{color:${icons} !important;fill:currentColor !important;}${floatingSelector.map(selector=>selector+' svg path:not([fill="none"])').join(',')}{color:${icons} !important;fill:currentColor !important;}`;
    const postSelector=['SideNav_NewTweet_Button','tweetButton','tweetButtonInline'].map(id=>`html[data-xtrim-theme] [data-testid="${id}"]`);
    css+=`${postSelector.join(',')}{background-color:${buttonBackground} !important;background-image:none !important;}${postSelector.flatMap(selector=>[selector,selector+' *']).join(',')}{color:${buttonText} !important;}`;
    css+=`html[data-xtrim-theme] [data-xtrim-post-header]{background:${customColor('tabBackground',palette.background)} !important;backdrop-filter:none !important;}html[data-xtrim-theme] [data-xtrim-post-header] [data-xtrim-theme-bg]:not([data-xtrim-theme-bg="accent"]){background-color:transparent !important;}`;
    // Native light-mode hover fills otherwise flash white against a custom dark palette.
    const accountRow='html[data-xtrim-theme] [data-xtrim-account-section] a[role="tab"]';
    const accountHover=`color-mix(in srgb, ${palette.text} 8%, ${palette.background})`;
    css+=`${accountRow}{transition:background-color .2s ease;}${accountRow}:hover,${accountRow}:focus-visible{background-color:${accountHover} !important;}${accountRow}:hover [data-xtrim-theme-bg],${accountRow}:focus-visible [data-xtrim-theme-bg]{background-color:transparent !important;}@media(prefers-reduced-motion:reduce){${accountRow}{transition:none !important;}}`;
    // The account card keeps its own colors so X's global light tokens cannot leak into a dark palette.
    css+=`html[data-xtrim-theme] .xtrim-account-card{--account-bg:${palette.surface} !important;--account-surface:color-mix(in srgb, ${palette.text} 6%, ${palette.surface}) !important;--account-text:${palette.text} !important;--account-muted:${palette.muted} !important;--account-border:${palette.border} !important;--account-brand:${palette.accent} !important;color-scheme:${luminance>.5?'light':'dark'};}`;
    const manage='html[data-xtrim-theme] [data-testid="primaryColumn"] button[aria-label="Manage timelines"]';
    const manageWrapper='html[data-xtrim-theme] [data-testid="primaryColumn"] div:has(> button[aria-label="Manage timelines"])';
    css+=`${manageWrapper},${manage}{background:${customColor('tabBackground',palette.background)} !important;box-shadow:none !important;}${manage} *{background-color:transparent !important;background-image:none !important;color:${icons} !important;}${manage} svg{fill:currentColor !important;}`;
    const tabBar='html[data-xtrim-theme] [data-xtrim-feed-tabs]';
    const chrome='html[data-xtrim-theme] [data-xtrim-feed-tab-chrome]';
    css+=`${chrome},${chrome} button,${chrome} [data-xtrim-theme-bg]:not([data-xtrim-tab-indicator]){background-color:${customColor('tabBackground',palette.background)} !important;background-image:none !important;}${chrome} button{color:${icons} !important;box-shadow:none !important;}`;

    css+=`${tabBar}{background-color:${customColor('tabBackground',palette.background)} !important;background-image:none !important;}${tabBar} [data-xtrim-theme-bg]:not([data-xtrim-tab-indicator]){background-color:transparent !important;}${tabBar} [role="tab"],${tabBar} [role="tab"] [data-xtrim-theme-text]{color:${customColor('tabText',palette.muted)} !important;}${tabBar} [role="tab"][aria-selected="true"],${tabBar} [role="tab"][aria-selected="true"] [data-xtrim-theme-text]{color:${customColor('tabActive',palette.text)} !important;}${tabBar} [data-xtrim-tab-indicator]{background-color:${customColor('tabIndicator',palette.accent)} !important;}`;
    if(preferences.themeCustom?.gradient===true) {
      const end=/^#[a-f0-9]{6}$/i.test(preferences.themeCustom.gradientEnd)?preferences.themeCustom.gradientEnd:'#15202B';
      const rawAngle=Number(preferences.themeCustom.gradientAngle??135);
      const angle=Number.isFinite(rawAngle)?Math.max(0,Math.min(360,rawAngle)):135;
      // One viewport-wide gradient; neutral page layers reveal it instead of restarting it per card.
      css+=`html[data-xtrim-theme]{background-image:linear-gradient(${angle}deg,${palette.background},${end}) !important;background-attachment:fixed !important;min-height:100%;}html[data-xtrim-theme] body,html[data-xtrim-theme] [data-xtrim-theme-bg="background"]{background-color:transparent !important;}`;
    }
    if(xweb)css+=xwebCss(palette,{icons,buttonBackground,buttonText,tab:customColor('tabBackground',palette.background),tabText:customColor('tabText',palette.muted),tabActive:customColor('tabActive',palette.text),tabIndicator:customColor('tabIndicator',palette.accent)});
    if(sheet.textContent!==css)sheet.textContent=css;
    document.documentElement.setAttribute('data-xtrim-theme',preferences.themeMode);active=true;syncMeta(palette);syncShadows(shadowCss);
  }
  // X's rebuilt app: its design tokens, set to the palette on the page and on every element
  // that redeclares them ([data-theme] wrappers), so hover and pressed states follow too.
  function xwebCss(palette,{icons,buttonBackground,buttonText,tab,tabText,tabActive,tabIndicator}) {
    const mix=(color,percent,base='transparent')=>`color-mix(in srgb, ${color} ${percent}%, ${base})`;
    const tokens={
      '--x-bg-primary':palette.background,'--x-bg-secondary':palette.surface,'--x-bg-tertiary':mix(palette.text,6,palette.surface),
      '--x-bg-quaternary':mix(palette.text,4),'--x-bg-modal':palette.surface,'--x-bg-sheets':palette.surface,'--x-bg-inputs':mix(palette.text,8),
      '--x-fg-primary':palette.text,'--x-fg-secondary':palette.muted,'--x-fg-tertiary':mix(palette.muted,60,palette.background),'--x-fg-inverted':palette.background,
      '--x-fg-brand':palette.accent,'--x-blue-500':palette.accent,'--x-brand-subtle':mix(palette.accent,14,palette.background),'--x-brand-wash':mix(palette.accent,58),
      '--x-border-normal':palette.border,'--x-border-divider':palette.border,'--x-border-elevated':palette.border,'--x-border-media':palette.border,
      '--x-border-hover':mix(palette.text,20),'--x-border-active':palette.accent,
      '--x-btn-primary':palette.text,'--x-btn-primary-hover':mix(palette.text,85,palette.background),'--x-btn-primary-pressed':mix(palette.text,75,palette.background),
      '--x-btn-secondary':palette.surface,'--x-btn-secondary-hover':mix(palette.text,8,palette.surface),'--x-btn-secondary-pressed':mix(palette.text,14,palette.surface),
      '--x-btn-tertiary':mix(palette.text,10),'--x-btn-tertiary-hover':mix(palette.text,15),'--x-btn-tertiary-pressed':mix(palette.text,20),
      '--x-btn-brand':palette.accent,'--x-btn-brand-hover':mix(palette.accent,85,palette.text),'--x-btn-brand-pressed':mix(palette.accent,75,palette.text),
      '--x-btn-ghost-hover':mix(palette.text,8),'--x-btn-ghost-pressed':mix(palette.text,15),'--x-btn-inverted':palette.background,
      '--x-hover-subtle':mix(palette.text,8),'--x-hover-faint':mix(palette.text,3),'--x-ring':palette.text,'--x-skeleton-shimmer':mix(palette.text,6),
      '--x-segmented-control-thumb':mix(palette.text,15)
    };
    // X's see-through text and fill steps (fg-alpha-10 is the text color at 10%).
    for(const step of [1,2,3,4,5,6,7,8,9,10,15,20,30,40,50,60,70,80,85,90,95]) {
      const name=String(step).padStart(2,'0');
      tokens['--x-fg-alpha-'+name]=mix(palette.text,step);tokens['--x-bg-alpha-'+name]=mix(palette.background,step);
    }
    const scope='html[data-xtrim-theme][data-xtrim-xweb]';
    let css=`${scope},${scope} :is([data-theme],.dark-theme,.light-theme){${Object.entries(tokens).map(([key,value])=>`${key}:${value} !important;`).join('')}}`;
    // Post buttons take the Buttons colors, as on the older app.
    css+=`${scope} :is(#sidebar-compose-post,[data-testid="tweetButtonInline"]){background-color:${buttonBackground} !important;color:${buttonText} !important;}${scope} :is(#sidebar-compose-post,[data-testid="tweetButtonInline"]) *{color:${buttonText} !important;}`;
    css+=`${scope} nav[aria-label="Primary"] :is(a,button) svg{color:${icons} !important;}`;
    // Timeline tab bars (Home, lists, profile tabs) and sticky page headers.
    css+=`${scope} main header[data-page-header]{background-color:${tab} !important;backdrop-filter:none !important;}${scope} main [role="tablist"] [role="tab"]{color:${tabText} !important;}${scope} main [role="tablist"] [role="tab"][aria-selected="true"]{color:${tabActive} !important;}${scope} main [role="tablist"] [data-tab-underline]{background-color:${tabIndicator} !important;}`;
    if(preferences.themeCustom?.gradient===true)css+=`${scope} [data-xtrim-x-page]{--x-bg-primary:transparent !important;}${scope} [data-xtrim-x-page] main header[data-page-header]{background-color:${tab} !important;}`;
    return css;
  }
  const defaults={enabled:true,themeMode:'default',themeCustom:preset.dark};
  browser.storage.local.get(defaults).then(value=>{preferences=value;apply();});
  browser.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local'||!['enabled','themeMode','themeCustom'].some(key=>key in changes))return;
    for(const key of ['enabled','themeMode','themeCustom'])if(changes[key])preferences[key]=changes[key].newValue??defaults[key];fullScan=true;apply();
  });
  let queued=false;
  globalThis.addEventListener?.('resize',()=>{
    if(!active)return;
    fullScan=true;if(queued)return;
    queued=true;requestAnimationFrame(()=>{queued=false;apply();});
  });
  // Most inline style changes are X's animations (transform, opacity). Only one that
  // touches a color property can change how an element is classified.
  const colorDeclarations=value=>(value||'').split(';').filter(part=>/color|background|border|fill|stroke/i.test(part.split(':')[0])).map(part=>part.trim()).join(';');
  new MutationObserver(records=>{
    if(!active)return;
    for(const record of records) {
      if(record.type==='childList') {
        for(const node of record.addedNodes)if(node.nodeType===1)pending.add(node);
        continue;
      }
      const target=record.target;
      if(record.attributeName==='style'&&colorDeclarations(record.oldValue)===colorDeclarations(target.getAttribute('style')))continue;
      if(target===document.documentElement)fullScan=true;
      else pending.add(target);
    }
    if(queued||(!fullScan&&!pending.size))return;
    queued=true;requestAnimationFrame(()=>{queued=false;apply();});
  }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['class','style','data-theme']});
})();
