(() => {
  "use strict";
  const DATA_URL = new URL("./data/events.json", document.baseURI).href;
  const HOLIDAYS_URL = new URL("./data/holidays.json", document.baseURI).href;
  const $ = id => document.getElementById(id);
  const monthNames = ["январь","февраль","март","апрель","май","июнь","июль","август","сентябрь","октябрь","ноябрь","декабрь"];
  const monthShort = ["янв","фев","мар","апр","май","июн","июл","авг","сен","окт","ноя","дек"];
  const monthFull = ["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
  const typeInfo = {
    birthday:{label:"День рождения",icon:"🎂"},
    wedding:{label:"Годовщина свадьбы",icon:"💍"},
    memorial:{label:"День памяти",icon:"🕯️"}, holiday:{label:"Праздник",icon:"🎉"}
  };
  let events = [];
  let holidays = [];
  let viewDate = new Date();
  let toastTimer;
  const pad = n => String(n).padStart(2,"0");
  const parseDate = value => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return null;
    const [y,m,d] = value.split("-").map(Number);
    const date = new Date(y,m-1,d);
    return date.getFullYear()===y && date.getMonth()===m-1 && date.getDate()===d ? {year:y,month:m-1,day:d} : null;
  };
  const eventParts = event => parseDate(event.date);
  const holidayDate = (holiday,year) => {
    if(holiday.date){const [m,d]=holiday.date.split("-").map(Number);return new Date(year,m-1,d);}
    if(holiday.rule?.kind==="nth-weekday"){const r=holiday.rule,first=new Date(year,r.month-1,1),offset=(r.weekday-first.getDay()+7)%7;return new Date(year,r.month-1,1+offset+(r.ordinal-1)*7);}
    if(holiday.rule?.kind==="day-of-year")return new Date(year,0,holiday.rule.day);
    return null;
  };
  const dateString = date => date.getFullYear()+"-"+pad(date.getMonth()+1)+"-"+pad(date.getDate());
  const holidayEventsForYear = year => holidays.map(h=>({name:h.name,date:dateString(holidayDate(h,year)),type:"holiday",...(Number.isInteger(h.since)?{since:h.since}:{})}));
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const ageWord = n => {
    const a=n%10,b=n%100;
    if(b>=11&&b<=14)return "лет";
    if(a===1)return "год";
    if(a>=2&&a<=4)return "года";
    return "лет";
  };
  const daysWord = n => {
    const a=n%10,b=n%100;
    if(b>=11&&b<=14)return "дней";
    if(a===1)return "день";
    if(a>=2&&a<=4)return "дня";
    return "дней";
  };
  const nextEvent = event => {
    const today=new Date();today.setHours(0,0,0,0);
    const p=eventParts(event);let date;
    if(event.type==="holiday"){date=holidayDate(event,today.getFullYear());if(date<today)date=holidayDate(event,today.getFullYear()+1);}
    else {if(!p)return null;date=new Date(today.getFullYear(),p.month,p.day);if(date<today)date=new Date(today.getFullYear()+1,p.month,p.day);}
    return {date,days:Math.round((date-today)/86400000),years:event.type==="holiday"?(event.since?date.getFullYear()-event.since:null):date.getFullYear()-p.year};
  };
  const sorted = list => [...list].sort((a,b)=>{
    const x=eventParts(a),y=eventParts(b);
    return x.month-y.month||x.day-y.day||a.name.localeCompare(b.name,"ru");
  });
  const showToast = message => {
    $("toast").textContent=message;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$("toast").classList.remove("show"),2600);
  };
  const typeOf = event => typeInfo[event.type];
  function buildEvents(data){
    if(!Array.isArray(data))throw new Error("JSON должен быть массивом записей о людях");
    const people=data;
    const valid=people.filter(p=>p&&typeof p.name==="string"&&p.name.trim()&&parseDate(p.birthday)&&(!p.wedding||parseDate(p.wedding))&&(!p.memorial||parseDate(p.memorial)));
    if(valid.length!==people.length)throw new Error("В JSON есть человек с неверным именем или датой");
    const result=[];
    for(const person of people){
      const birthYear=parseDate(person.birthday).year;
      const ageAtDeath=person.memorial?parseDate(person.memorial).year-birthYear:null;
      result.push({name:person.name.trim(),date:person.birthday,type:"birthday",...(ageAtDeath!==null?{ageAtDeath}:{})});
      if(person.memorial)result.push({name:person.name.trim(),date:person.memorial,type:"memorial"});
    }
    const weddings=new Map();
    for(const person of people){
      if(!person.wedding)continue;
      if(!weddings.has(person.wedding))weddings.set(person.wedding,[]);
      weddings.get(person.wedding).push(person.name.trim());
    }
    for(const [date,names] of weddings){
      const unique=[...new Set(names)];
      const spouses=people.filter(person=>person.wedding===date);
      const deathDates=spouses.filter(person=>person.memorial).map(person=>person.memorial).sort();
      const weddingParts=parseDate(date);
      let yearsAtEnd=null;
      if(deathDates.length){
        const death=parseDate(deathDates[0]);
        yearsAtEnd=death.year-weddingParts.year-((death.month<weddingParts.month||(death.month===weddingParts.month&&death.day<weddingParts.day))?1:0);
        yearsAtEnd=Math.max(0,yearsAtEnd);
      }
      result.push({name:unique.join(" и "),date,type:"wedding",...(yearsAtEnd!==null?{yearsAtEnd}:{})});
    }
    return sorted(result);
  }
  function renderCalendar(){
    const year=viewDate.getFullYear(),month=viewDate.getMonth();
    $("monthLabel").textContent=monthNames[month]+" "+year;
    const first=new Date(year,month,1);
    const offset=(first.getDay()+6)%7;
    const start=new Date(year,month,1-offset);
    const today=new Date();today.setHours(0,0,0,0);
    let html="";
    for(let i=0;i<42;i++){
      const d=new Date(start);d.setDate(start.getDate()+i);
      const matches=[...events,...holidayEventsForYear(d.getFullYear())].filter(e=>{
        if(e.type==="holiday"){const hd=holidayDate(e,d.getFullYear());return hd.getMonth()===d.getMonth()&&hd.getDate()===d.getDate();}
        const p=eventParts(e);return p&&p.month===d.getMonth()&&p.day===d.getDate();
      });
      const classes=["day",d.getMonth()!==month?"muted":"",d.getTime()===today.getTime()?"today":"",matches.length?"has-birthday":""].filter(Boolean).join(" ");
      html+=`<button class="${classes}" type="button" data-day="${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}" title="${escapeHtml(matches.map(e=>e.name).join(", "))}"><span class="day-number">${d.getDate()}</span>${matches.length?'<span class="day-event-icons">'+matches.slice(0,4).map(e=>'<span aria-hidden="true">'+typeOf(e).icon+'</span>').join("")+'</span>':''}${matches.length>4?'<span class="day-more">+'+(matches.length-4)+'</span>':''}</button>`;
    }
    $("calendarGrid").innerHTML=html;
  }
  function renderUpcoming(){
    const all=[...events,...holidayEventsForYear(new Date().getFullYear()),...holidayEventsForYear(new Date().getFullYear()+1)];
    const upcoming=all.map(event=>({event,next:nextEvent(event)})).filter(x=>x.next&&x.next.days>=0&&x.next.days<=30).sort((a,b)=>a.next.days-b.next.days);
    if(!upcoming.length){
      $("upcomingList").innerHTML='<div class="empty-small">В ближайшие 30 дней событий нет</div>';
      return;
    }
    $("upcomingList").innerHTML=upcoming.map(({event,next},index)=>{
      const info=typeOf(event),date=next.date;
      const left=next.days===0?"Сегодня":next.days===1?"Завтра":"через "+next.days+" "+daysWord(next.days);
      const displayYears=event.type==="holiday"?next.years:event.type==="birthday"&&event.ageAtDeath!==undefined?event.ageAtDeath:event.type==="wedding"&&event.yearsAtEnd!==undefined?Math.min(next.years,event.yearsAtEnd):next.years;
      const detail=displayYears!==null&&displayYears>0?displayYears+" "+ageWord(displayYears):"";
      const hue=(index*137.508)%360;
      return `<div class="upcoming-item" style="--event-hue:${hue.toFixed(2)}" data-type="${escapeHtml(event.type)}"><div class="upcoming-date-column"><span class="birthday-date"><strong>${pad(date.getDate())} ${monthShort[date.getMonth()]}</strong></span><small class="birthday-when">${left}</small></div><span class="event-icon" aria-hidden="true">${info.icon}</span><div class="upcoming-event-content"><strong>${escapeHtml(event.name)}</strong><span class="event-type">${info.label}</span></div>${detail?`<span class="birthday-age">${detail}</span>`:""}</div>`;
    }).join("");
  }
  function render(){renderCalendar();renderUpcoming();}
  function showSelectedDate(selectedDate,scroll=false){
    const m=selectedDate.getMonth()+1,d=selectedDate.getDate();
    const matches=[...events,...holidayEventsForYear(selectedDate.getFullYear())].filter(e=>{
      if(e.type==="holiday"){const hd=holidayDate(e,selectedDate.getFullYear());return hd.getMonth()===m-1&&hd.getDate()===d;}
      const p=eventParts(e);return p&&p.month===m-1&&p.day===d;
    });
    if(!matches.length){
      $("selectedBirthdays").hidden=true;
      $("selectedBirthdaysList").innerHTML="";
      return;
    }
    $("selectedDateTitle").textContent="События — "+d+" "+monthFull[m-1]+" "+selectedDate.getFullYear();
    $("selectedBirthdaysList").innerHTML=matches.map((event,index)=>{
      const p=eventParts(event),info=typeOf(event);
      const years=event.type==="holiday"?(event.since?selectedDate.getFullYear()-event.since:null):event.type==="birthday"&&event.ageAtDeath!==undefined?event.ageAtDeath:event.type==="wedding"&&event.yearsAtEnd!==undefined?Math.min(selectedDate.getFullYear()-p.year,event.yearsAtEnd):selectedDate.getFullYear()-p.year;
      const detail=years!==null&&years>=0?years+" "+ageWord(years):"";
      const hue=(index*137.508)%360;
      return `<div class="upcoming-item selected-event-item" style="--event-hue:${hue.toFixed(2)}" data-type="${escapeHtml(event.type)}"><span class="selected-event-icon" aria-hidden="true">${info.icon}</span><div class="upcoming-event-content"><strong>${escapeHtml(event.name)}</strong><span class="event-type">${info.label}</span></div>${detail?`<span class="birthday-age">${detail}</span>`:""}</div>`;
    }).join("");
    $("selectedBirthdays").hidden=false;
    if(scroll)$("selectedBirthdays").scrollIntoView({behavior:"smooth",block:"nearest"});
  }
  $("prevMonth").addEventListener("click",()=>{viewDate=new Date(viewDate.getFullYear(),viewDate.getMonth()-1,1);renderCalendar();});
  $("nextMonth").addEventListener("click",()=>{viewDate=new Date(viewDate.getFullYear(),viewDate.getMonth()+1,1);renderCalendar();});
  $("todayButton").addEventListener("click",()=>{
    viewDate=new Date();
    renderCalendar();
    showSelectedDate(new Date(),true);
  });
  $("calendarGrid").addEventListener("click",event=>{
    const day=event.target.closest("[data-day]");
    if(!day)return;
    const [year,m,d]=day.dataset.day.split("-").map(Number);
    showSelectedDate(new Date(year,m-1,d),true);
  });
  async function init(){
    try{
      const response=await fetch(DATA_URL,{cache:"no-store"});
      if(!response.ok)throw new Error("HTTP "+response.status);
      const data=await response.json();
      const holidayResponse=await fetch(HOLIDAYS_URL,{cache:"no-store"});
      if(!holidayResponse.ok)throw new Error("HTTP "+holidayResponse.status+" при загрузке holidays.json");
      holidays=await holidayResponse.json();
      if(!Array.isArray(holidays))throw new Error("holidays.json должен быть массивом");
      events=buildEvents(data);
      render();
      showSelectedDate(new Date());
    }catch(error){events=[];render();showToast("Ошибка загрузки events.json");console.error("Event calendar:",error);}
  }
  init();
})();
