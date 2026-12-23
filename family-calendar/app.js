(() => {
  "use strict";
  const DATA_URL = "data/birthdays.json";
  const STORAGE_KEY = "familyCalendar.birthdays.v1";
  const $ = (id) => document.getElementById(id);
  const monthNames = ["январь","февраль","март","апрель","май","июнь","июль","август","сентябрь","октябрь","ноябрь","декабрь"];
  const monthShort = ["янв","фев","мар","апр","май","июн","июл","авг","сен","окт","ноя","дек"];
  const avatarIcons = ["🌷","🌼","🌻","🌸","🪻","🌺","🍀","🦋"];
  let people = [];
  let viewDate = new Date();
  let toastTimer;

  const pad = n => String(n).padStart(2,"0");
  const parseBirthday = value => {
    if (/^\\d{2}-\\d{2}$/.test(value || "")) {
      const [m,d]=value.split("-").map(Number);
      const date=new Date(2000,m-1,d);
      return date.getMonth()===m-1 && date.getDate()===d ? {year:null,month:m-1,day:d} : null;
    }
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value || "")) return null;
    const [y,m,d] = value.split("-").map(Number);
    const date = new Date(y,m-1,d);
    return date.getFullYear()===y && date.getMonth()===m-1 && date.getDate()===d ? {year:y,month:m-1,day:d} : null;
  };
  const birthdayParts = person => parseBirthday(person.birthday);
  const sortPeople = list => [...list].sort((a,b) => {
    const x=birthdayParts(a), y=birthdayParts(b);
    return x.month-y.month || x.day-y.day || a.name.localeCompare(b.name,"ru");
  });
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const fullDate = p => p ? p.day+" "+monthNames[p.month] : "";
  const ageOn = (person, year) => {
    const p=birthdayParts(person);
    if(!p || !p.year || p.year===year) return null;
    return year-p.year;
  };
  const nextBirthday = person => {
    const p=birthdayParts(person); if(!p) return null;
    const today=new Date(); today.setHours(0,0,0,0);
    let date=new Date(today.getFullYear(),p.month,p.day);
    if(date<today) date=new Date(today.getFullYear()+1,p.month,p.day);
    return {date,days:Math.round((date-today)/86400000),age:ageOn(person,date.getFullYear())};
  };
  const showToast = message => {
    $("toast").textContent=message; $("toast").classList.add("show");
    clearTimeout(toastTimer); toastTimer=setTimeout(()=>$("toast").classList.remove("show"),2600);
  };
  const saveLocal = () => localStorage.setItem(STORAGE_KEY,JSON.stringify({birthdays:people}));
  const currentMonthPeople = (month,year) => people.filter(p => {const b=birthdayParts(p);return b&&b.month===month&&(!b.year||!year||b.year<=year);});
  const getInitials = name => (name.trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase() || "•");

  function renderStats(){
    $("totalCount").textContent=people.length;
    const now=new Date();
    $("monthCount").textContent=people.filter(p=>birthdayParts(p)?.month===now.getMonth()).length;
    const upcoming=people.map(p=>({p,n:nextBirthday(p)})).filter(x=>x.n).sort((a,b)=>a.n.days-b.n.days);
    $("nextCount").textContent=upcoming.length ? (upcoming[0].n.days===0 ? "Сегодня" : upcoming[0].n.days+" дн.") : "—";
  }

  function renderCalendar(){
    const year=viewDate.getFullYear(), month=viewDate.getMonth();
    $("monthLabel").textContent=monthNames[month]+" "+year;
    const first=new Date(year,month,1);
    const offset=(first.getDay()+6)%7;
    const start=new Date(year,month,1-offset);
    const today=new Date(); today.setHours(0,0,0,0);
    let html="";
    for(let i=0;i<42;i++){
      const d=new Date(start); d.setDate(start.getDate()+i);
      const isCurrent=d.getMonth()===month;
      const isToday=d.getTime()===today.getTime();
      const names=people.filter(p=>{const b=birthdayParts(p);return b&&b.month===d.getMonth()&&b.day===d.getDate();});
      const classes=["day",!isCurrent?"muted":"",isToday?"today":"",names.length?"has-birthday":""].filter(Boolean).join(" ");
      const title=names.length ? names.map(p=>p.name).join(", ") : "";
      html+=`<button class="${classes}" type="button" data-day="${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}" title="${escapeHtml(title)}"><span class="day-number">${d.getDate()}</span>${names.length?'<span class="day-dots">'+names.slice(0,4).map(()=>'<i></i>').join("")+'</span>':''}${names.length>4?'<span class="day-more">+'+(names.length-4)+'</span>':''}</button>`;
    }
    $("calendarGrid").innerHTML=html;
  }

  function renderUpcoming(){
    const upcoming=people.map(p=>({person:p,next:nextBirthday(p)})).filter(x=>x.next).sort((a,b)=>a.next.days-b.next.days).slice(0,6);
    if(!upcoming.length){$("upcomingList").innerHTML='<div class="empty-small">Пока нет записей.<br>Добавьте дни рождения близких.</div>';return;}
    $("upcomingList").innerHTML=upcoming.map(({person,next})=>{
      const date=next.date;
      const age=next.age!==null ? "Исполнится "+next.age : (birthdayParts(person).year ? "День рождения" : "День рождения");
      const left=next.days===0?"Сегодня":next.days===1?"Завтра":"через "+next.days+" дн.";
      return `<div class="upcoming-item"><div class="date-badge"><strong>${date.getDate()}</strong><span>${monthShort[date.getMonth()]}</span></div><div class="upcoming-info"><strong>${escapeHtml(person.name)}</strong><span>${escapeHtml(person.relation||"Родственник")} · ${age}</span></div><span class="days-left">${left}</span></div>`;
    }).join("");
  }

  function renderPeople(){
    const query=$("searchInput").value.trim().toLocaleLowerCase("ru");
    const list=sortPeople(people).filter(p=>(p.name+" "+(p.relation||"")).toLocaleLowerCase("ru").includes(query));
    if(!list.length){
      $("peopleList").innerHTML='<div class="empty-state"><b>🌱</b>'+(people.length?"Ничего не найдено. Попробуйте изменить запрос.":"Здесь пока пусто. Добавьте первый день рождения!")+'</div>';
      return;
    }
    $("peopleList").innerHTML=list.map((p,i)=>{
      const b=birthdayParts(p), age=ageOn(p,new Date().getFullYear());
      const ageText=age!==null ? age+" "+ageWord(age) : (b.year ? "Год рождения" : "Возраст не указан");
      return `<article class="person-row"><div class="avatar">${avatarIcons[i%avatarIcons.length]}</div><div class="person-main"><strong>${escapeHtml(p.name)}</strong><span>${escapeHtml(p.relation||"Родственник")}</span></div><div class="person-date"><strong>${b.day} ${monthShort[b.month]}</strong><span>${ageText}</span></div><button class="person-edit" type="button" data-edit="${escapeHtml(p.id)}" aria-label="Редактировать ${escapeHtml(p.name)}" title="Редактировать">···</button></article>`;
    }).join("");
  }
  function ageWord(n){const a=n%10,b=n%100;if(b>=11&&b<=14)return "лет";if(a===1)return "год";if(a>=2&&a<=4)return "года";return "лет";}

  function render(){renderStats();renderCalendar();renderUpcoming();renderPeople();}
  function openForm(person){
    $("personForm").reset();
    $("personId").value=person?.id||"";
    $("personName").value=person?.name||"";
    const parts=person?birthdayParts(person):null;
    $("personBirthday").value=parts?("2000-"+pad(parts.month+1)+"-"+pad(parts.day)):"";
    $("personYear").value=parts?.year||"";
    $("personRelation").value=person?.relation||"";
    $("personNote").value=person?.note||"";
    $("dialogTitle").textContent=person?"Изменить запись":"Новый день рождения";
    $("deleteButton").hidden=!person;
    $("personDialog").showModal();
  }
  function closeForm(){$("personDialog").close();}

  $("addButton").addEventListener("click",()=>openForm());
  $("closeDialog").addEventListener("click",closeForm);
  $("cancelDialog").addEventListener("click",closeForm);
  $("personForm").addEventListener("submit",event=>{
    event.preventDefault();
    const id=$("personId").value || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
    const selected=$("personBirthday").value;
    const selectedParts=parseBirthday(selected);
    const year=$("personYear").value.trim();
    const record={id,name:$("personName").value.trim(),birthday:selectedParts?(year?year+"-"+selected.slice(5):selected.slice(5)):"",relation:$("personRelation").value.trim(),note:$("personNote").value.trim()};
    if(!record.name || !birthdayParts(record) || (year && (!/^\\d{4}$/.test(year)||Number(year)<1900||Number(year)>2100))){showToast("Проверьте имя, дату и год рождения.");return;}
    const index=people.findIndex(p=>String(p.id)===String(id));
    if(index>=0)people[index]=record;else people.push(record);
    saveLocal();render();closeForm();showToast(index>=0?"Запись обновлена":"День рождения добавлен");
  });
  $("deleteButton").addEventListener("click",()=>{
    const id=$("personId").value;
    if(!id||!confirm("Удалить эту запись?"))return;
    people=people.filter(p=>String(p.id)!==String(id));saveLocal();render();closeForm();showToast("Запись удалена");
  });
  $("peopleList").addEventListener("click",event=>{
    const button=event.target.closest("[data-edit]");if(!button)return;
    const person=people.find(p=>String(p.id)===button.dataset.edit);if(person)openForm(person);
  });
  $("searchInput").addEventListener("input",renderPeople);
  $("prevMonth").addEventListener("click",()=>{viewDate=new Date(viewDate.getFullYear(),viewDate.getMonth()-1,1);renderCalendar();});
  $("nextMonth").addEventListener("click",()=>{viewDate=new Date(viewDate.getFullYear(),viewDate.getMonth()+1,1);renderCalendar();});
  $("todayButton").addEventListener("click",()=>{viewDate=new Date();renderCalendar();});

  $("calendarGrid").addEventListener("click",event=>{
    const day=event.target.closest("[data-day]");if(!day)return;
    const [y,m,d]=day.dataset.day.split("-").map(Number);
    const matches=people.filter(p=>{const b=birthdayParts(p);return b&&b.month===m-1&&b.day===d;});
    if(matches.length)showToast(matches.map(p=>p.name).join(" · "));
  });

  $("exportButton").addEventListener("click",()=>{
    const payload={version:1,birthdays:sortPeople(people)};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json;charset=utf-8"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="birthdays.json";a.click();URL.revokeObjectURL(url);
    showToast("Файл birthdays.json подготовлен");
  });
  $("importButton").addEventListener("click",()=>$("importFile").click());
  $("importFile").addEventListener("change",async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{
      const data=JSON.parse(await file.text());
      const incoming=Array.isArray(data)?data:data.birthdays;
      if(!Array.isArray(incoming))throw new Error("invalid");
      const cleaned=incoming.map((p,i)=>{
        if(!p||typeof p.name!=="string"||!parseBirthday(p.birthday))throw new Error("invalid");
        return {id:String(p.id??("import-"+i)),name:p.name.trim(),birthday:p.birthday,relation:String(p.relation||""),note:String(p.note||"")};
      });
      if(!confirm("Заменить текущий список данными из файла?"))return;
      people=cleaned;saveLocal();render();showToast("Импортировано записей: "+people.length);
    }catch(error){showToast("Не удалось прочитать JSON. Проверьте формат и даты.");}
    finally{event.target.value="";}
  });

  async function init(){
    try{
      const response=await fetch(DATA_URL,{cache:"no-store"});
      if(!response.ok)throw new Error("HTTP "+response.status);
      const data=await response.json();
      people=Array.isArray(data)?data:(Array.isArray(data.birthdays)?data.birthdays:[]);
    }catch(error){people=[];showToast("Не удалось загрузить birthdays.json");}
    try{
      const saved=localStorage.getItem(STORAGE_KEY);
      if(saved){const parsed=JSON.parse(saved);if(Array.isArray(parsed.birthdays))people=parsed.birthdays;}
    }catch(error){localStorage.removeItem(STORAGE_KEY);}
    people=people.filter(p=>p&&typeof p.name==="string"&&birthdayParts(p)).map((p,i)=>({id:String(p.id??i+1),name:p.name,birthday:p.birthday,relation:String(p.relation||""),note:String(p.note||"")}));
    render();
  }
  init();
})();