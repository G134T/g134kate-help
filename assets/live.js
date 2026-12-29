// Maintain the static edition when offline. Build post text with DOM nodes only.
function showReleaseNotes(releases) {
  if(!Array.isArray(releases)||releases.length>2)return
  const el=(name,text,cls)=>{
    const node=document.createElement(name)
    if(text)node.textContent=text
    if(cls)node.className=cls
    return node
  }
  for(const entry of releases){
    if(!entry||!['kate','lite'].includes(entry.product)||typeof entry.version!=='string'||
       !/^\d{1,4}(?:\.\d{1,4}){1,3}$/.test(entry.version)||!['vk','telegram'].includes(entry.source)||
       !Number.isSafeInteger(entry.post)||entry.post<=0||!Array.isArray(entry.sections)||!entry.sections.length||entry.sections.length>48)continue
    const {product,version,sections}=entry
    const node=document.querySelector('[data-release="'+product+'"]')
    if(!node)continue
    const order=v=>v.split('.').map(s=>s.padStart(4,'0')).concat(['0000','0000']).slice(0,4).join('.')
    const tab=document.querySelector('.release-switch #'+product+' span')
    if(!tab||order(version)<order(tab.textContent.trim()))continue
    const title=node.querySelector('#post-'+product),news=node.querySelector('.whats-new')
    if(!title||!news||sections.some(g=>!g||typeof g.title!=='string'||!g.title||g.title.length>140||
      !Array.isArray(g.items)||!g.items.length||g.items.some(i=>!i||typeof i.id!=='string'||
      !i.id.startsWith('change.'+product+'-')||!/^[\w.-]{2,130}$/.test(i.id)||typeof i.text!=='string'||!i.text.trim()||i.text.length>5000)))continue
    if(sections.reduce((n,g)=>n+g.items.length,0)>240)continue
    const identity=JSON.stringify(entry)
    if(showReleaseNotes.shown?.get(node)===identity)continue
    const fragment=document.createDocumentFragment(),isKate=product==='kate'
    const prefix=product+'-'+version.replaceAll('.','-')
    const summary=el('details',null,'log-contents'),nav=el('nav')
    nav.setAttribute('aria-label','Разделы выпуска')
    summary.append(el('summary','К разделу обновления'),nav)
    if(sections.length>3)fragment.append(summary)
    for(const [index,group] of sections.entries()){
      const section=el('section',null,'log-group'),items=el('ul')
      section.id=prefix+'-'+(index+1)
      const link=el('a',group.title)
      link.href='#'+section.id
      nav.append(link)
      for(const [n,item] of group.items.entries()){
        const li=el('li',item.text)
        li.id=section.id+'-'+(n+1)
        li.dataset.copy=item.id
        items.append(li)
      }
      section.append(el('h3',group.title),items)
      fragment.append(section)
    }
    const vk=entry.source==='vk'
    const source=el('a',vk?'Открыть пост ВК ↗':'Открыть пост в Telegram ↗','release-source')
    source.href=(vk?'https://vk.ru/wall-238839529_':'https://t.me/G134Kate/')+entry.post
    source.target='_blank';source.rel='noopener noreferrer'
    fragment.append(source)
    const expanded=node.querySelector('.log-contents')?.open
    for(const old of node.querySelectorAll('.log-group,.log-contents,.release-source'))old.remove()
    summary.open=!!expanded
    title.replaceChildren('📦 '+(isKate?'G134Kate':'G134Lite')+' '+version+' ',el('span',isKate?'(Полная версия)':'(Облегчённая версия)'))
    news.textContent='✨ Что нового в '+version
    news.after(fragment)
    tab.textContent=version
    if(!isKate){
      const link=document.querySelector('a[href$="/changelog/#lite"]')
      if(link)link.textContent='Что нового в '+version
    }
    const dest=document.getElementById(location.hash.slice(1))
    if(dest&&node.contains(dest)&&!node.hidden)dest.scrollIntoView({block:'start'})
    ;(showReleaseNotes.shown??=new WeakMap()).set(node,identity)
  }
}

// Same public section on a different host. Never copy query parameters or editor credentials.
;(()=>{
  const menu=document.querySelector('.mirror-menu')
  if(!menu)return
  const trigger=menu.querySelector('summary')
  const links=Array.from(menu.querySelectorAll('.mirror-choice'),node=>({node,target:new URL(node.href)}))
  function update(){
    const hash=location.hash
    const safe=/^#[\w-]{1,120}$/.test(hash)&&document.getElementById(hash.slice(1))
    for(const {node,target} of links){
      if(target.origin===location.origin){
        node.setAttribute('aria-current','page')
        node.querySelector('i').textContent='Вы здесь'
        node.querySelector('i').removeAttribute('aria-hidden')
        node.removeAttribute('href')
      }else node.href=target.href+(safe?hash:'')
    }
  }
  update()
  menu.addEventListener('toggle',()=>{if(menu.open)update()})
  addEventListener('hashchange',update)
  document.addEventListener('click',event=>{if(menu.open&&!menu.contains(event.target))menu.open=false})
  document.addEventListener('focusin',event=>{if(menu.open&&!menu.contains(event.target))menu.open=false})
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&menu.open){event.preventDefault();menu.open=false;trigger.focus()}
  })
})()

// Public, text-only changes. The guide can always start from its own files.
;(()=>{
  const route=document.body.dataset.route
  const key='g134.guide.1'+route
  let prev='',revision=-1
  function display(text){
    if(!text||text===prev||text.length>2000000)return
    const result=JSON.parse(text)
    if(result?.path!==route||!result.changes||typeof result.changes!=='object')return
    if(route==='/changelog/'){
      if(revision>=0&&(!Number.isSafeInteger(result.revision)||result.revision<revision))return
      showReleaseNotes(result.releases)
      if(Number.isSafeInteger(result.revision))revision=result.revision
    }
    const changes=Object.create(null)
    for(const [id,value] of Object.entries(result.changes)){
      if(typeof value==='string'&&value.trim()&&value.length<=5000)changes[id]=value
    }
    const saved=JSON.parse(prev||'{"changes":{}}').changes
    // A reset restores the exact local copy even when the previous change was cached.
    for(const [id,v] of Object.entries(result.reset||{}))if(typeof v==='string'&&Object.hasOwn(saved,id)&&!Object.hasOwn(changes,id))changes[id]=v
    for(const el of document.querySelectorAll('[data-copy]')){
      if(Object.hasOwn(changes,el.dataset.copy))el.textContent=changes[el.dataset.copy]
    }
    document.dispatchEvent(new CustomEvent('guide:updated',{detail:changes}))
    prev=text
  }
  try{display(localStorage.getItem(key))}catch{}
  const site='https://g134kate-help.adroitladle512.chatgpt.site'
  const worker='https://editor.g134kate.workers.dev'
  const link=document.querySelector('.editor-entry')
  const page=encodeURIComponent(route)
  // Keep the original site on its own domain. On a mirror prefer the
  // independent service when reachable, with a quick fallback to the site.
  const use=host=>{if(link)link.href=host+'/editor/?page='+page}
  use(site)
  const first=location.origin===site?site:worker
  const second=first===site?worker:site
  let lastAttempt=0
  function synchronize(){
  lastAttempt=Date.now()
  const ctrl=new AbortController()
  let started=false,done=false
  const timer=setTimeout(()=>ctrl.abort(),10000)
  const backup=setTimeout(()=>load(second),550)
  async function load(host){
    if(done||(host===second&&started))return
    if(host===second)started=true
    try{
      const r=await fetch(host+'/public/guide.json?page='+page,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:ctrl.signal})
      if(!r.ok)throw Error()
      const raw=await r.text()
      if(done)return
      display(raw)
      if(!raw||prev!==raw)throw Error()
      done=true
      clearTimeout(timer);clearTimeout(backup);ctrl.abort()
      use(host)
      try{localStorage.setItem(key,raw)}catch{}
    }catch{if(host===first&&!done)load(second)}
  }
  load(first)
  }
  synchronize()
  if(route==='/changelog/'&&document.addEventListener){
    const refresh=()=>{if(!document.hidden&&Date.now()-lastAttempt>15000)synchronize()}
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('online',refresh)
    window.setInterval(refresh,60000)
  }
})()

// No prefetch, no persistent storage. Fetch only the method the visitor selected.
;(()=>{
  const ctrl=new Map()
  const rows=document.querySelectorAll('.give-row')
  for(const row of rows){
    const show=row.querySelector('.view-number'),copy=row.querySelector('.copy-number')
    const field=row.querySelector('.account'),status=row.querySelector('.give-status')
    const label=show.getAttribute('aria-label')
    const masked=field.textContent
    let value=''
    const hide=()=>{
      ctrl.get(row)?.abort()
      ctrl.delete(row)
      value=''
      field.textContent=masked
      copy.hidden=true
      row.classList.remove('revealed')
      show.setAttribute('aria-expanded','false')
      show.setAttribute('aria-label',label)
      show.textContent='Показать'
      show.disabled=false
      status.textContent=''
    }
    show.addEventListener('click',async()=>{
      if(value){hide();return}
      const request=new AbortController()
      ctrl.set(row,request)
      const timer=setTimeout(()=>request.abort(),17000)
      show.disabled=true
      show.textContent='Загрузка…'
      status.textContent=''
      try{
        const path='/public/support/'+encodeURIComponent(row.dataset.pay)
        const site='https://g134kate-help.adroitladle512.chatgpt.site'
        const worker='https://editor.g134kate.workers.dev'
        const preferred=document.querySelector('.editor-entry')?.origin
        const endpoints=preferred===worker?[worker,site]:[site,worker]
        let data
        for(const endpoint of endpoints){
          if(request.signal.aborted)break
          const current=new AbortController()
          const stop=()=>current.abort()
          request.signal.addEventListener('abort',stop,{once:true})
          const attempt=setTimeout(stop,8000)
          try{
            const r=await fetch(endpoint+path,{
              cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:current.signal
            })
            if(!r.ok)continue
            data=await r.json()
            break
          }catch{}finally{clearTimeout(attempt);request.signal.removeEventListener('abort',stop)}
        }
        if(!data)throw Error()
        if(ctrl.get(row)!==request)return
        if(data.method!==row.dataset.pay||typeof data.value!=='string'||!/^\d{16}$/.test(data.value)||!data.value.endsWith(row.dataset.end))throw Error()
        value=data.value
        field.textContent=data.method==='kate-yoomoney'?value:value.match(/.{4}/g).join(' ')
        show.setAttribute('aria-expanded','true')
        show.setAttribute('aria-label',label.replace('Показать','Скрыть'))
        show.textContent='Скрыть'
        row.classList.add('revealed')
        copy.hidden=false
      }catch{
        if(ctrl.get(row)!==request)return
        hide()
        status.textContent='Не удалось получить номер. Проверьте соединение и попробуйте ещё раз.'
      }finally{
        clearTimeout(timer)
        if(ctrl.get(row)===request){ctrl.delete(row);show.disabled=false}
      }
    })
    copy.addEventListener('click',async()=>{
      if(!value)return
      try{
        await navigator.clipboard.writeText(value)
        if(value)status.textContent='Номер скопирован'
      }catch{
        if(!value)return
        const range=document.createRange()
        range.selectNodeContents(field)
        const selection=window.getSelection()
        selection.removeAllRanges()
        selection.addRange(range)
        status.textContent='Номер выделен. Выберите «Копировать».'
      }
    })
    window.addEventListener('pagehide',hide)
  }
  const posts=document.querySelectorAll('.release[data-release]')
  if(!posts.length)return
  function select(){
    const hash=location.hash.slice(1)
    const target=document.getElementById(hash)
    const id=target?.closest('.release')?.dataset.release || (hash==='lite'?'lite':hash==='kate'?'kate':document.querySelector('.release-switch [aria-current]')?.id||'kate')
    for(const post of posts)post.hidden=post.dataset.release!==id
    for(const a of document.querySelectorAll('.release-switch a')){
      if(a.id===id)a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    if(target?.closest('.release'))target.scrollIntoView({block:'start'})
  }
  addEventListener('hashchange',select)
  select()
})()
