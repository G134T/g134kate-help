// Public, text-only changes. The guide can always start from its own files.
;(()=>{
  const route=document.body.dataset.route
  const key='g134.guide.1'+route
  let prev=''
  function display(text){
    if(!text||text===prev||text.length>2000000)return
    const result=JSON.parse(text)
    if(result?.path!==route||!result.changes||typeof result.changes!=='object')return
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
  const path='/public/guide.json?page='+encodeURIComponent(route)
  async function refresh(){
    for(const host of ['https://editor.g134kate.workers.dev','https://g134kate-help.adroitladle512.chatgpt.site']){
      const ctrl=new AbortController()
      const timer=setTimeout(()=>ctrl.abort(),7000)
      try{
        const r=await fetch(host+path,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:ctrl.signal})
        if(!r.ok)continue
        const raw=await r.text()
        display(raw)
        if(prev===raw&&raw){try{localStorage.setItem(key,raw)}catch{};return}
      }catch{}finally{clearTimeout(timer)}
    }
  }
  refresh()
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
        const endpoints=location.origin===site?[site,worker]:[worker,site]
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
