// Chrome only, runs in X's own page. Chrome extensions can't read responses the way
// Firefox's filterResponseData does, so this passes X's own API replies to
// chrome/page-bridge.js. It requests nothing and stores nothing; the only change it makes
// is the Following timeline's sort, when Feed › Following: Recent is on.
(()=>{
  // X's rebuilt web app asks api.x.com directly, at /graphql/ and /1.1/graphql/.
  const wanted=/^https:\/\/(?:(?:x|twitter)\.com\/i\/api\/(?:graphql\/|1\.1\/blocks\/[^?#]*\.json)|api\.x\.com\/(?:graphql\/|1\.1\/graphql\/|1\.1\/blocks\/[^?#]*\.json))/;
  const LIMIT=8*1024*1024;
  const send=(url,text)=>{
    if(typeof text==='string'&&text.length<=LIMIT)document.dispatchEvent(new CustomEvent('xtrim-api-response',{detail:url+'\n'+text}));
  };
  const target=url=>{try{const href=new URL(url,location.href).href;return wanted.test(href)?href:null;}catch{return null;}};
  // Feed › Following sorted by Recent: content/usability.js sets this root flag. X asks for
  // the Following timeline with enableRanking (true = Popular); only that variable changes.
  const recent=url=>document.documentElement.hasAttribute('data-xtrim-following-recent')&&String(url).includes('/HomeLatestTimeline');
  const rewrite=body=>{
    try{const data=JSON.parse(body);if(data?.variables?.enableRanking===true){data.variables.enableRanking=false;return JSON.stringify(data);}}catch{}
    return body;
  };
  const rewriteURL=url=>{
    try{const parsed=new URL(url,location.href),variables=JSON.parse(parsed.searchParams.get('variables')||'null');
      if(variables?.enableRanking===true){variables.enableRanking=false;parsed.searchParams.set('variables',JSON.stringify(variables));return parsed.href;}}catch{}
    return url;
  };
  const open=XMLHttpRequest.prototype.open,sendXHR=XMLHttpRequest.prototype.send,following=new WeakSet();
  XMLHttpRequest.prototype.send=function(body){
    if(following.has(this)&&typeof body==='string')body=rewrite(body);
    return sendXHR.call(this,body);
  };
  XMLHttpRequest.prototype.open=function(method,url){
    if(recent(url)){if(String(method).toUpperCase()==='GET')arguments[1]=url=rewriteURL(url);else following.add(this);}else following.delete(this);
    const href=target(url);
    if(href)this.addEventListener('load',()=>{
      try{const type=this.responseType;send(href,type===''||type==='text'?this.responseText:type==='json'?JSON.stringify(this.response):null);}catch{}
    },{once:true});
    return open.apply(this,arguments);
  };
  const nativeFetch=window.fetch;
  window.fetch=function(input,init){
    if(recent(input instanceof Request?input.url:input)&&init&&typeof init.body==='string')arguments[1]={...init,body:rewrite(init.body)};
    const promise=nativeFetch.apply(this,arguments);
    const href=target(input instanceof Request?input.url:input);
    if(href)promise.then(response=>response.clone().text()).then(text=>send(href,text)).catch(()=>{});
    return promise;
  };
})();
