const BELL_SCHEDULE = {
  weekdays: [
    { firstStart: "08:00", firstEnd: "08:45", secondStart: "08:50", secondEnd: "09:35" },
    { firstStart: "09:45", firstEnd: "10:30", secondStart: "10:35", secondEnd: "11:20" },
    { firstStart: "12:20", firstEnd: "13:05", secondStart: "13:10", secondEnd: "13:55" },
    { firstStart: "14:05", firstEnd: "14:50", secondStart: "14:55", secondEnd: "15:40" },
    { firstStart: "15:50", firstEnd: "16:35", secondStart: "16:40", secondEnd: "17:25" },
    { firstStart: "17:35", firstEnd: "18:20", secondStart: "18:25", secondEnd: "19:10" }
  ],

  saturday: [
    { firstStart: "08:00", firstEnd: "08:45", secondStart: "08:50", secondEnd: "09:35" },
    { firstStart: "09:45", firstEnd: "10:30", secondStart: "10:35", secondEnd: "11:20" },
    { firstStart: "11:30", firstEnd: "12:15", secondStart: "12:20", secondEnd: "13:05" },
    { firstStart: "13:15", firstEnd: "14:00", secondStart: "14:05", secondEnd: "14:50" },
    { firstStart: "15:00", firstEnd: "15:45", secondStart: "15:55", secondEnd: "16:40" },
    { firstStart: "16:50", firstEnd: "17:35", secondStart: "17:40", secondEnd: "18:25" }
  ]
};

const $=s=>document.querySelector(s), tabs=[...document.querySelectorAll('nav button')]
const search=$('input'), list=$('#choices'), result=$('#result'), statusLine=$('p')
const courses=['1 курс','2 курс','3 курс','4 и 5 курс']
let mode=0, lessons=[], groups=new Set(), chosen=['','',''], request=0
const storageKey='bic.schedule.selection'
try{
  const saved=JSON.parse(localStorage.getItem(storageKey))
  if([0,1,2].includes(saved?.mode)) mode=saved.mode
  chosen=chosen.map((_,i)=>typeof saved?.chosen?.[i]==='string'?saved.chosen[i]:'')
}catch{}
function saveSelection(){
  try{localStorage.setItem(storageKey,JSON.stringify({mode,chosen}))}catch{}
}
function loadSheet(sheet){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script'), name='receive'+(++request)
    function finish(rows){
      clearTimeout(timer)
      script.remove()
      delete window[name]
      if(rows?.length>1 && rows[0].c.slice(3).some(x=>x?.v)) resolve(rows)
      else reject(Error(sheet))
    }
    const timer=setTimeout(()=>finish(),30000)
    window[name]=data=>finish(data.table?.rows)
    script.onerror=()=>finish()
    script.src='https://docs.google.com/spreadsheets/d/1Qni0lEu3XJhsOtzH6cvxcfPIt77mkBitNUO9yWOM5uQ/gviz/tq?headers=0&tqx=responseHandler:'+name+'&sheet='+encodeURIComponent(sheet)+'&t='+Date.now()
    document.head.append(script)
  })
}
const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'})
const todayKey=()=>Number(calendar.format(new Date()).replaceAll('-',''))
function dateKey(label){
  const m=label.match(/(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})/)
  if(!m)return 0
  const year=m[3].length===2?2000+Number(m[3]):Number(m[3])
  return year*10000+Number(m[2])*100+Number(m[1])
}
function roomName(value){
  if(value==='14079')return ''
  return value.replace(/^2c$/i,'2С')
}
chosen[2]=roomName(chosen[2])
function bellsFor(x){
  const saturday=new Date(Date.UTC(Math.floor(x.date/10000),Math.floor(x.date/100)%100-1,x.date%100)).getUTCDay()===6
  return (saturday?BELL_SCHEDULE.saturday:BELL_SCHEDULE.weekdays)[Number(x.num)-1]
}
function parse(rows){
  const [head,...body]=rows.map(r=>r.c.map(x=>String(x?.f??x?.v??'').replace(/\s+/g,' ').trim()))
  head.slice(3).filter(Boolean).forEach(g=>groups.add(g))
  let day='',date=0
  for(const row of body){
    if(row[0]){day=row[0];date=dateKey(day)}
    if(!day||!row[1]) continue
    row.forEach((value,i)=>{
      if(i<3||!head[i]||!value)return
      const slot={day,date,num:row[1],time:row[2].replace(' ','–'),group:head[i]}
      const parts=value.split(/\s*\/\s*(?=(?:\(\dп\)\s*)?[А-ЯЁ][а-яё-]+\s+[А-ЯЁ]\.)/u)
      let subject=''
      for(const part of parts){
        const m=part.match(/([А-ЯЁ][а-яё-]+)\s+([А-ЯЁ])\.\s*([А-ЯЁ])\./u)
        const room=roomName(part.match(/\((\d{3,5}[а-яА-Я]?|\d+[СC]|УСК)\)/i)?.[1]||'')
        let title=m?part.slice(0,m.index).trim():part
        if(!title||/^\(\dп\)$/.test(title)) title=(subject+' '+title).trim()
        subject=title.replace(/\s*\(\dп\)$/,'')
        lessons.push({...slot,title,teacher:m?m[1]+' '+m[2]+'.'+m[3]+'.':'',room})
      }
    })
  }
}
function add(parent,tag,text){
  const el=document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
}
const keys=['group','teacher','room']
let displayedDate
function draw(){
  displayedDate=todayKey()
  result.replaceChildren()
  if(!selected){if(groups.size)add(result,'p','Совпадений нет');return}
  chosen[mode]=selected
  saveSelection()
  const days=new Map()
  for(const item of lessons){
    if(item.date<displayedDate||item[keys[mode]]!==selected) continue
    if(!days.has(item.day))days.set(item.day,[])
    days.get(item.day).push(item)
  }
  if(!days.size){
    const view=$('#empty-view')
    if(view)result.append(view.content.cloneNode(true))
    else add(result,'p','Расписания пока нет')
    return
  }
  for(const [day,items] of [...days].sort(([a],[b])=>dateKey(a)-dateKey(b))){
    const box=add(result,'div','')
    box.className='day'
    add(box,'h3',day)
    for(const x of items.sort((a,b)=>(bellsFor(a)?.firstStart||a.time||'99').localeCompare(bellsFor(b)?.firstStart||b.time||'99','ru',{numeric:true})||a.num-b.num)){
      const line=add(box,'article','')
      add(line,'strong',x.num).setAttribute('aria-label',x.num+' пара')
      const times=add(line,'div','')
      times.className='times'
      const bell=bellsFor(x)
      if(bell){
        add(times,'div',bell.firstStart+'–'+bell.firstEnd)
        add(times,'div',bell.secondStart+'–'+bell.secondEnd)
      }else times.textContent=x.time
      const info=add(line,'div','')
      info.className='info'
      add(info,'b',x.title)
      add(info,'small',[x.group,x.teacher].filter(Boolean).join(' · '))
      if(x.room)add(line,'em','Ауд. '+x.room)
    }
  }
}
const years=$('#years')
let year=/^[1-5]/.test(chosen[0])?chosen[0][0]:'1'
for(const n of '12345'){
  const button=add(years,'button',n+' курс')
  button.onclick=()=>{
    year=n
    search.value=''
    options()
  }
}
function options(){
  years.hidden=mode!==0
  Array.from(years.children).forEach((btn,i)=>btn.setAttribute('aria-pressed',i+1===Number(year)))
  search.placeholder=['Поиск группы','Поиск по фамилии','Поиск аудитории'][mode]
  search.setAttribute('aria-label',search.placeholder)
  const values=mode?new Set(lessons.map(x=>x[keys[mode]]).filter(Boolean)):groups
  available=[...values].filter(v=>mode||v.startsWith(year)).sort((a,b)=>a.localeCompare(b,'ru',{numeric:true}))
  selected=available.includes(chosen[mode])?chosen[mode]:available[0]||''
  closeMenu()
  draw()
}
let selected='',available=[],active=-1
function closeMenu(){
  list.hidden=true
  search.value=selected
  search.setAttribute('aria-expanded','false')
  search.removeAttribute('aria-activedescendant')
}
function highlight(index){
  const rows=list.querySelectorAll('[role=option]')
  active=rows.length?(index+rows.length)%rows.length:-1
  rows.forEach((row,i)=>row.classList.toggle('active',i===active))
  if(active<0){search.removeAttribute('aria-activedescendant');return}
  search.setAttribute('aria-activedescendant',rows[active].id)
  rows[active].scrollIntoView({block:'nearest'})
}
function openMenu(query=''){
  const norm=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[\s.‒–-]/g,'').replace(/^2c$/,'2с')
  const matches=available.filter(v=>norm(v).includes(norm(query)))
  list.replaceChildren()
  matches.forEach((v,i)=>{
    const row=add(list,'div',v)
    row.id='choice-'+i
    row.setAttribute('role','option')
    row.setAttribute('aria-selected',v===selected)
    row.onclick=()=>{selected=v;closeMenu();draw();search.blur()}
  })
  if(!matches.length)add(list,'p','Совпадений нет')
  list.hidden=false
  search.setAttribute('aria-expanded','true')
  highlight(query?0:Math.max(0,matches.indexOf(selected)))
}
function startSearch(){
  search.value=''
  openMenu()
}
search.onfocus=startSearch
search.onclick=()=>{if(list.hidden)startSearch()}
search.oninput=()=>openMenu(search.value)
search.onkeydown=e=>{
  if(e.key==='Escape'){closeMenu();search.blur()}
  if(e.key==='Enter'&&!list.hidden){e.preventDefault();list.children[active]?.click()}
  if(['ArrowDown','ArrowUp'].includes(e.key)){
    e.preventDefault()
    if(list.hidden)startSearch()
    else highlight(active+(e.key==='ArrowDown'?1:-1))
  }
}
$('#expand').onmousedown=e=>e.preventDefault()
$('#expand').onclick=()=>{
  if(!list.hidden){closeMenu();search.blur()}
  else if(document.activeElement===search)startSearch()
  else search.focus()
}
list.onmousedown=e=>e.preventDefault()
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#picker'))closeMenu()})
search.onblur=()=>{if(!list.hidden)closeMenu()}
function prepareWinter(){
  if($('#snow'))return
  const snow=add(document.body,'div','')
  snow.id='snow'
  snow.setAttribute('aria-hidden','true')
  for(let i=0;i<16;i++){
    const flake=add(snow,'span',['❄︎','❅','❆'][i%3])
    flake.style.left=((i*37+3)%100)+'%'
    flake.style.fontSize=(12+i*7%16)+'px'
    flake.style.animationDuration=(10+i*7%13)+'s'
    flake.style.animationDelay=-(i*3.71%22)+'s'
    flake.style.setProperty('--drift',(i%2?1:-1)*(20+i%6*10)+'px')
  }
  const lights=add(document.body,'div','')
  lights.id='lights'
  lights.setAttribute('aria-hidden','true')
  function fitLights(){
    const count=Math.max(2,Math.round(lights.clientWidth/148))
    while(lights.childElementCount>count)lights.lastChild.remove()
    for(let i=lights.childElementCount;i<count;i++){
      const arc=add(lights,'div','')
      for(let j=0;j<5;j++){
        const bulb=add(arc,'i','')
        bulb.style.left=(10+20*j)+'%'
        bulb.style.top=[6,11,12,11,6][j]+'px'
        bulb.style.setProperty('--bulb',['#ff525e','#ffc338','#17c898','#5caaff'][(i*5+j)%4])
        bulb.style.animationDelay=-(i*5+j)*0.43+'s'
      }
    }
  }
  fitLights()
  new ResizeObserver(fitLights).observe(lights)
}
for(const [id,style] of [['theme','dark'],['winter','winter']]){
  const button=$('#'+id)
  const key='bic.schedule.'+style
  function apply(on){
    if(on&&style==='winter')prepareWinter()
    document.documentElement.classList.toggle(style,on)
    button.setAttribute('aria-pressed',String(on))
  }
  let on=false
  try{on=localStorage.getItem(key)==='true'}catch{}
  apply(on)
  button.onclick=()=>{
    on=!on
    apply(on)
    try{localStorage.setItem(key,String(on))}catch{}
  }
}
tabs.forEach((tab,i)=>tab.onclick=()=>{
  mode=i
  saveSelection()
  tabs.forEach((t,j)=>t.setAttribute('aria-pressed',j===i))
  search.value=''
  options()
})

async function refresh(){
  $('#reload').disabled=true
  statusLine.textContent='Загружаем расписание…'
  const data=await Promise.allSettled(courses.map(loadSheet))
  const failed=courses.filter((_,i)=>data[i].status==='rejected')
  if(failed.length<courses.length){
    groups.clear()
    lessons=[]
    data.forEach(d=>{if(d.value)parse(d.value)})
    options()
  }
  statusLine.textContent=failed.length?'Не удалось загрузить: '+failed.join(', ')+'. '+(failed.length===4&&groups.size?'Показаны прежние данные. ':'')+'Попробуйте обновить страницу.':
    ''
  $('#reload').disabled=false
}
function checkDay(){
  if(displayedDate!==todayKey()&&!document.hidden)draw()
}
setInterval(checkDay,30000)
document.addEventListener('visibilitychange',checkDay)
tabs[mode].click()
$('#reload').onclick=refresh
refresh()
