(() => {
  // Explore page sections: Sports, Today's News, trends, Who to follow and Posts for you
  // on the Explore tab. Each timeline cell is labelled with its section (data-xtrim-explore)
  // and explore.css hides the labelled cells behind root flags.
  const defaults={enabled:true,exploreSports:false,exploreNews:false,exploreTrends:false,exploreFollow:false,explorePosts:false};
  const sections={sports:'exploreSports',news:'exploreNews',trends:'exploreTrends',follow:'exploreFollow',posts:'explorePosts'};
  const keys=Object.keys(defaults);
  let settings={...defaults},loaded=false;
  const root=document.documentElement;
  // The Explore tab itself; Trending, News, Sports and Entertainment stay as X shows them.
  const exploreTab=()=>/^\/explore(?:\/tabs\/for[_-]you)?\/?$/i.test(xtrimPagePath());

  // X's rebuilt app puts a plain h2 at the top of a section, usually in its first content row.
  const heading=cell=>cell.querySelector('h2[role="heading"]')||(typeof xtrimXweb==='function'&&xtrimXweb()?cell.querySelector('h2'):null);

  // What one cell holds, from X's test IDs and structure only, never its words.
  // X draws the Sports scores and the league row ("NFL Powered by ...") with its newer
  // renderer, which has no test IDs; its root class is the only marker.
  function kind(cell) {
    if(cell.querySelector('.jetfuel-style-root'))return 'sports';
    if(cell.querySelector('article[data-testid="tweet"]'))return 'posts';
    if(cell.querySelector('[data-testid="UserCell"], a[href^="/i/connect_people"]'))return 'follow';
    // News stories and trends share one test ID; only trends carry a More menu.
    const trend=cell.querySelector('[data-testid="trend"]');
    if(trend)return trend.querySelector('[data-testid="caret"]')?'trends':'news';
    if(heading(cell))return 'heading';
    // Spacers between sections, and the loading row at the bottom.
    if(!cell.textContent.trim()&&!cell.querySelector('img, video, article, [data-testid]'))return 'filler';
    return null;
  }

  // Section headings look alike; each belongs to the section of the next content cell.
  // X drops cells far off screen, so remember what each heading led to on this visit.
  const headings=new Map();
  function label(cells) {
    const kinds=cells.map(kind),result=new Array(cells.length).fill(null);
    for(let i=0;i<cells.length;i++)if(kinds[i]!=='heading'&&kinds[i]!=='filler')result[i]=kinds[i];
    for(let i=cells.length-1;i>=0;i--) {
      if(kinds[i]!=='heading')continue;
      const text=heading(cells[i]).textContent.trim();
      let next=i+1;
      while(next<cells.length&&(kinds[next]==='filler'||kinds[next]==='heading'))next++;
      const section=next<cells.length?result[next]:null;
      if(section)headings.set(text,section);
      result[i]=section||headings.get(text)||null;
    }
    // A spacer closes the section above it, so it goes with that section.
    for(let i=1;i<cells.length;i++)if(kinds[i]==='filler')result[i]=result[i-1];
    return result;
  }

  function apply() {
    const active=loaded&&settings.enabled!==false&&exploreTab();
    for(const [section,key] of Object.entries(sections))root.toggleAttribute('data-xtrim-explore-'+section,active&&!!settings[key]);
    if(!active){setCut('');return;}
    const column=document.querySelector('[data-testid="primaryColumn"]');
    if(!column)return;
    const lists=new Set([...column.querySelectorAll('[data-testid="cellInnerDiv"]')].map(cell=>cell.parentElement));
    for(const list of lists) {
      const cells=[...list.children].filter(cell=>cell.matches('[data-testid="cellInnerDiv"]'));
      label(cells).forEach((section,i)=>{
        const cell=cells[i];
        if(section){if(cell.getAttribute('data-xtrim-explore')!==section)cell.setAttribute('data-xtrim-explore',section);}
        else if(cell.hasAttribute('data-xtrim-explore'))cell.removeAttribute('data-xtrim-explore');
      });
      cutPosts(list,cells);
    }
  }

  // X's rebuilt app keeps loading Posts for you while the end of its list is on screen. Hidden
  // as 1px rows, the posts never move the end away, so X loaded posts without stopping. When
  // they are the last section, the list is cut off just above them instead: the posts keep
  // their size behind the cut, so the end stays far off screen and X loads only as usual.
  const cutStyle=document.createElement('style');
  let cutCss='';
  function cutPosts(list,cells) {
    const xweb=typeof xtrimXweb==='function'&&xtrimXweb()&&list.matches('ul');
    const index=cell=>Number(cell.getAttribute('data-index'));
    const rows=xweb&&settings.explorePosts?cells.filter(cell=>cell.hasAttribute('data-index')).sort((a,b)=>index(a)-index(b)):[];
    const first=rows.findIndex(cell=>cell.getAttribute('data-xtrim-explore')==='posts');
    // Only when nothing but posts follows, and the row above the first post is rendered (X
    // drops rows far off screen), so the cut lands right above the section.
    const last=first>=0&&rows.slice(first).every(cell=>['posts',null].includes(cell.getAttribute('data-xtrim-explore')));
    if(!last){list.removeAttribute('data-xtrim-explore-cut');setCut('');return;}
    if(first===0||index(rows[first-1])!==index(rows[first])-1)return; // keep the cut from when it was on screen
    const top=Math.max(0,Math.round(rows[first].getBoundingClientRect().top-list.getBoundingClientRect().top));
    if(!list.hasAttribute('data-xtrim-explore-cut'))list.setAttribute('data-xtrim-explore-cut','');
    setCut(`html[data-xtrim-xweb][data-xtrim-explore-posts] main ul[data-xtrim-explore-cut]{height:${top}px!important;min-height:0!important;max-height:${top}px!important;overflow:hidden!important}`);
  }
  function setCut(css) {
    if(css===cutCss)return;
    cutCss=css;cutStyle.textContent=css;
    if(css&&!cutStyle.isConnected)(document.head||document.documentElement).append(cutStyle);
  }

  let queued=false,lastPath='';
  function schedule(){if(!queued){queued=true;setTimeout(()=>{queued=false;apply();},50);}}
  // Only changes in the main column (or a new page) need a pass; X's photo viewer and
  // other popups live in #layers and never touch the Explore timeline.
  new MutationObserver(records=>{
    if(!loaded||queued)return;
    const path=location.pathname;
    if(path!==lastPath){lastPath=path;schedule();return;}
    if(!exploreTab())return;
    for(const record of records)if(record.target.closest?.('[data-testid="primaryColumn"]')){schedule();return;}
  }).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['style']}); // rows move by style
  browser.storage.local.get(defaults).then(value=>{settings=value;loaded=true;apply();});
  browser.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local'||!keys.some(key=>key in changes))return;
    for(const key of keys)if(changes[key])settings[key]=changes[key].newValue??defaults[key];
    apply();
  });
  window.addEventListener('popstate',schedule);
})();
