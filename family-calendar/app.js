(() => {
  "use strict";
  const DATA_URL = "data/birthdays.json";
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
  const ageOn = (person,year) => {
    const b=birthdayParts(person);
    if(!b || !b.year) return null;
    let age=year-b.year;
    const now=new Date();
    if(now.getMonth()<b.month || (now.getMonth()===b.month && now.getDate()<b.day)) age--;
    return age>=0?age:null;
  };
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

  function renderStats(){
    const now=new Date();
    $("totalCount").textContent=people.length;
    $("monthCount").textContent=people.filter(p=>birthdayParts(p)?.month===now.getMonth()).length;
    const next=people.map(p=>nextBirthday(p)).filter(Boolean).sort((a,b)=>a.days-b.days)[0];
    $("nextCount").textContent=next?(next.days===0?"Сегодня":next.days+" дн."):"—";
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
    const upcoming=people.map(person=>({person,next:nextBirthday(person)})).filter(x=>x.next).sort((a,b)=>a.next.days-b.next.days).slice(0,6);
    if(!upcoming.length){
      $("upcomingList").innerHTML='<div class="empty-small">Пока нет записей.<br>Дни рождения появятся здесь после заполнения календаря.</div>';
      return;
    }
    $("upcomingList").innerHTML=upcoming.map(({person,next})=>{
      const date=next.date;
      const ageText=next.age!==null&&next.age>0?"Исполнится "+next.age:"День рождения";
      const left=next.days===0?"Сегодня":next.days===1?"Завтра":"через "+next.days+" дн.";
      return `<div class="upcoming-item"><div class="date-badge"><strong>${date.getDate()}</strong><span>${monthShort[date.getMonth()]}</span></div><div class="upcoming-info"><strong>${escapeHtml(person.name)}</strong><span>${escapeHtml(person.relation||"Родственник")} · ${ageText}</span></div><span class="days-left">${left}</span></div>`;
    }).join("");
  }

  function render(){
    renderStats();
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
    if(matches.length)showToast(matches.map(p=>p.name).join(" · "));
  });

  async function init(){
    try{
      const response=await fetch(DATA_URL,{cache:"no-store"});
      if(!response.ok)throw new Error("HTTP "+response.status);
      const data=await response.json();
      const list=Array.isArray(data)?data:data.birthdays;
      if(!Array.isArray(list))throw new Error("Invalid JSON format");
      people=sorted(list.filter(p=>p&&typeof p.name==="string"&&birthdayParts(p)).map(p=>({
        id:String(p.id??""),
        name:p.name,
        birthday:p.birthday,
        relation:String(p.relation||""),
        note:String(p.note||"")
      })));
      render();
    }catch(error){
      people=[];
      render();
      showToast("Не удалось загрузить birthdays.json");
    }
  }
  init();
})();