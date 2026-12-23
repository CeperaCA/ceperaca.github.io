(() => {
  "use strict";
  const DATA_URL = new URL("./data/birthdays.json", document.baseURI).href;
  const $ = id => document.getElementById(id);
  const monthNames = ["январь","февраль","март","апрель","май","июнь","июль","август","сентябрь","октябрь","ноябрь","декабрь"];
  const monthShort = ["янв","фев","мар","апр","май","июн","июл","авг","сен","окт","ноя","дек"];
  let people = [];
  let viewDate = new Date();
  let toastTimer;

  const pad = n => String(n).padStart(2,"0");
  const parseBirthday = value => {
    if (/^\d{2}-\d{2}$/.test(value || "")) {
      const [m,d] = value.split("-").map(Number);
      const date = new Date(2000,m-1,d);
      return date.getMonth()===m-1 && date.getDate()===d ? {year:null,month:m-1,day:d} : null;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return null;
    const [y,m,d] = value.split("-").map(Number);
    const date = new Date(y,m-1,d);
    return date.getFullYear()===y && date.getMonth()===m-1 && date.getDate()===d ? {year:y,month:m-1,day:d} : null;
  };
  const birthdayParts = person => parseBirthday(person.birthday);
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const ageWord = n => {
    const a=n%10,b=n%100;
    if(b>=11&&b<=14)return "лет";
    if(a===1)return "год";
    if(a>=2&&a<=4)return "года";
    return "лет";
  };
  const nextBirthday = person => {
    const b=birthdayParts(person);
    if(!b)return null;
    const today=new Date();today.setHours(0,0,0,0);
    let date=new Date(today.getFullYear(),b.month,b.day);
    if(date<today)date=new Date(today.getFullYear()+1,b.month,b.day);
    return {date,days:Math.round((date-today)/86400000),age:b.year?date.getFullYear()-b.year:null};
  };
  const sorted = list => [...list].sort((a,b)=>{
    const x=birthdayParts(a),y=birthdayParts(b);
    return x.month-y.month||x.day-y.day||a.name.localeCompare(b.name,"ru");
  });
  const showToast = message => {
    $("toast").textContent=message;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$("toast").classList.remove("show"),2600);
  };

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
      const names=people.filter(p=>{
        const b=birthdayParts(p);
        return b&&b.month===d.getMonth()&&b.day===d.getDate();
      });
      const classes=["day",d.getMonth()!==month?"muted":"",d.getTime()===today.getTime()?"today":"",names.length?"has-birthday":""].filter(Boolean).join(" ");
      html+=`<button class="${classes}" type="button" data-day="${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}" title="${escapeHtml(names.map(p=>p.name).join(", "))}"><span class="day-number">${d.getDate()}</span>${names.length?'<span class="day-dots">'+names.slice(0,4).map(()=>'<i></i>').join("")+'</span>':''}${names.length>4?'<span class="day-more">+'+(names.length-4)+'</span>':''}</button>`;
    }
    $("calendarGrid").innerHTML=html;
  }

  function renderUpcoming(){
    const upcoming=people.map(person=>({person,next:nextBirthday(person)})).filter(x=>x.next&&x.next.days>=0&&x.next.days<=30).sort((a,b)=>a.next.days-b.next.days);
    if(!upcoming.length){
      $("upcomingList").innerHTML='<div class="empty-small">В ближайшие 30 дней дней рождения нет</div>';
      return;
    }
    $("upcomingList").innerHTML=upcoming.map(({person,next})=>{
      const date=next.date;
      const ageText=next.age!==null&&next.age>0?next.age+" "+ageWord(next.age):"";
      const left=next.days===0?"Сегодня":next.days===1?"Завтра":"через "+next.days+" "+(next.days%10===1&&next.days%100!==11?"день":next.days%10>=2&&next.days%10<=4&&(next.days%100<12||next.days%100>14)?"дня":"дней");
      return `<div class="upcoming-item"><span class="birthday-date">${pad(date.getDate())} ${monthShort[date.getMonth()]}</span><strong>${escapeHtml(person.name)}</strong><span class="birthday-when">${left}</span>${ageText?`<span class="birthday-age">${ageText}</span>`:""}</div>`;
    }).join("");
  }

  function render(){
    renderCalendar();
    renderUpcoming();
  }

  $("prevMonth").addEventListener("click",()=>{
    viewDate=new Date(viewDate.getFullYear(),viewDate.getMonth()-1,1);
    renderCalendar();
  });
  $("nextMonth").addEventListener("click",()=>{
    viewDate=new Date(viewDate.getFullYear(),viewDate.getMonth()+1,1);
    renderCalendar();
  });
  $("todayButton").addEventListener("click",()=>{
    viewDate=new Date();
    renderCalendar();
  });
  $("calendarGrid").addEventListener("click",event=>{
    const day=event.target.closest("[data-day]");
    if(!day)return;
    const [,m,d]=day.dataset.day.split("-").map(Number);
    const matches=people.filter(p=>{
      const b=birthdayParts(p);
      return b&&b.month===m-1&&b.day===d;
    });
    if(matches.length){
      const selectedDate=new Date(Number(day.dataset.day.slice(0,4)),m-1,d);
      $("selectedDateTitle").textContent="Дни рождения — "+d+" "+monthShort[m-1]+" "+selectedDate.getFullYear();
      $("selectedBirthdaysList").innerHTML=matches.map(person=>{
        const b=birthdayParts(person);
        const age=b.year?selectedDate.getFullYear()-b.year:null;
        const ageText=age!==null&&age>=0?age+" "+ageWord(age):"";
        return `<div class="selected-birthday-row"><span class="selected-birthday-icon">🎂</span><span class="selected-birthday-name">${escapeHtml(person.name)}</span>${ageText?`<span class="selected-birthday-age">${ageText}</span>`:""}</div>`;
      }).join("");
      $("selectedBirthdays").hidden=false;
      $("selectedBirthdays").scrollIntoView({behavior:"smooth",block:"nearest"});
    }else{
      $("selectedBirthdays").hidden=true;
    }
  });

  async function init(){
    try{
      const response=await fetch(DATA_URL,{cache:"no-store"});
      if(!response.ok)throw new Error("HTTP "+response.status);
      const data=await response.json();
      if(!Array.isArray(data))throw new Error("JSON должен содержать массив записей");
      const valid=data.filter(p=>p&&typeof p.name==="string"&&p.name.trim()&&birthdayParts(p));
      if(valid.length!==data.length)throw new Error("В JSON есть записи с неверным именем или датой");
      people=sorted(valid.map(p=>({name:p.name.trim(),birthday:p.birthday})));
      render();
    }catch(error){
      people=[];
      render();
      showToast("Ошибка загрузки birthdays.json");
      console.error("Family calendar:",error);
    }
  }
  init();
})();