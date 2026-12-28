import {connect} from './sync.js'
const statusBar=document.querySelector('#sync-status')
const connection=await connect().catch(error=>{
 statusBar.textContent='Сервер недоступен. Обновите страницу.'
 throw error
})

'use strict';
const days=['Ср, 25 ноября','Чт, 26 ноября','Пт, 27 ноября'];
const dishes=[
 {name:'Куриная котлета',price:280,kind:'Основное',detail:'120 г · курица, сухари, яйцо'},
 {name:'Куриная грудка',price:310,kind:'Основное',detail:'150 г · курица, травы'},
 {name:'Картофельное пюре',price:170,kind:'Гарнир',detail:'150 г · картофель, молоко'},
 {name:'Гречка',price:140,kind:'Гарнир',detail:'150 г · гречка, масло'},
 {name:'Борщ со сметаной',price:230,kind:'Супы',detail:'300 г · свёкла, капуста, сметана'},
 {name:'Куриный суп с лапшой',price:195,kind:'Супы',detail:'280 г · курица, лапша, морковь'},
 {name:'Овощной салат',price:170,kind:'Салаты',detail:'140 г · огурец, томат, зелень'},
 {name:'Винегрет',price:155,kind:'Салаты',detail:'140 г · свёкла, картофель, горошек'},
 {name:'Запечённая рыба',price:340,kind:'Основное',detail:'140 г · лосось, лимон, травы'},
 {name:'Рис с овощами',price:150,kind:'Гарнир',detail:'150 г · рис, морковь, горошек'},
 {name:'Ягодный морс',price:95,kind:'Напитки',detail:'250 мл · клюква и смородина'},
 {name:'Сырники со сметаной',price:190,kind:'Десерты',detail:'160 г · творог, яйцо, сметана'}
];
const restaurants={
 smena:{name:'Столовая «Смена»',desc:'Классические обеды',items:dishes.map((_,i)=>i)},
 home:{name:'Домашняя столовая',desc:'Казанская сеть столовых',url:'https://domstolovaya.ru/',items:[12,13,14,15,16,17]},
 green:{name:'Зелёная кухня',desc:'Рыба, овощи и лёгкие обеды',items:[18,19,20,21,22]}
};
dishes.push(
 {name:'Борщ с говядиной',price:77,kind:'Супы',detail:'250 г',photo:4},
 {name:'Куриная котлета паровая',price:87,kind:'Основное',detail:'70 г',photo:0},
 {name:'Куриная грудка с помидорами',price:120,kind:'Основное',detail:'70 г',photo:1},
 {name:'Гречка',price:39,kind:'Гарнир',detail:'200 г',photo:3},
 {name:'Столичный',price:75,kind:'Салаты',detail:'100 г'},
 {name:'Картофель запечённый',price:84,kind:'Гарнир',detail:'200 г'},
 {name:'Лосось с лимоном',price:365,kind:'Основное',detail:'140 г · лосось, лимон, тимьян',photo:8},
 {name:'Рис с овощами и зеленью',price:165,kind:'Гарнир',detail:'170 г · рис, морковь, горошек',photo:9},
 {name:'Салат с томатами и огурцом',price:155,kind:'Салаты',detail:'150 г · томат, огурец, зелень',photo:6},
 {name:'Винегрет с горошком',price:145,kind:'Салаты',detail:'150 г · свёкла, картофель, горошек',photo:7},
 {name:'Морс из ягод',price:100,kind:'Напитки',detail:'250 мл · ягоды, вода, сахар',photo:10}
);
const restaurantIds=Object.keys(restaurants);
const restaurantDishes=()=>restaurants[vendor].items.map(i=>[dishes[i],i]);
const categories=['Все','Супы','Салаты','Основное','Гарнир','Напитки','Десерты'];
const roles={
 staff:{label:'Сотрудник',context:'Офис на Петербургской',tabs:{menu:'Заказать обед',orders:'Мои заказы',card:'Оплата'}},
 admin:{label:'Администратор компании',context:'Компания «Маяк»',tabs:{limits:'Лимиты',people:'Сотрудники',report:'Расходы',docs:'Документы'}},
 owner:{label:'Ресторан',tabs:{overview:'Обзор',registry:'Заказы',batches:'Поставки',publish:'Меню и наличие',settings:'Настройки точки',claims:'Обращения',reconcile:'Сверка и выплаты',docs:'Документы'}},
 kitchen:{label:'Кухня',tabs:{prep:'План готовки',tickets:'Комплектовка'}},
 service:{label:'Оператор сервиса',context:'По тарелкам',tabs:{reconcile:'Сверка и выплаты',registry:'Заказы',agreements:'Поставщики',claims:'Обращения',docs:'Документы и расчёты'}}
};
const demoNames=['Антон Егоров','Мария Титова','Илья Новиков','Ольга Романова','Денис Соколов','Ирина Фомина','Артём Волков','Елена Петрова','Павел Зайцев','Алина Орлова','Михаил Белов','Ксения Крылова','Андрей Тихонов','Дарья Лебедева'];
const staffName='Анна Смирнова';
const money=n=>new Intl.NumberFormat('ru-RU').format(n)+' ₽';
const total=items=>items.reduce((n,q,i)=>n+q*dishes[i].price,0);
const plural=new Intl.PluralRules('ru-RU');
const orderCount=n=>n+' '+({one:'заказ',few:'заказа',many:'заказов',other:'заказа'})[plural.select(n)];
const count=items=>items.reduce((n,q)=>n+q,0);
const escapeText=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const newStore=()=>({
 menus:days.map(()=>({published:true,available:dishes.map(()=>true)})),
 carts:days.map(()=>dishes.map(()=>0)),
 batches:days.map(()=>({sent:false,cooked:false,dispatched:false,delivered:false,events:{},docStage:0}))
});
function initial(){
 const state={limit:400,carry:false,card:false,locations:{},claims:[],people:[staffName,...demoNames],stores:Object.fromEntries(restaurantIds.map(id=>[id,newStore()])),orders:demoNames.map((name,i)=>{
   const items=[+(i<9),+(i>=9),+(i<6),+(i>=6)];
   return {id:101+i,day:0,vendor:'smena',name,items,cover:Math.min(400,total(items)),price:total(items),checked:[],packed:false};
 })};
 const o={id:115,day:0,vendor:'home',name:'Ольга Романова',items:dishes.map((_,i)=>[12,13,15,16].includes(i)?1:0),cover:278,price:278,checked:[12,13,15,16],packed:true,slot:deliverySlots[1]};
 state.orders.push(o);
 Object.assign(state.stores.home.batches[0],{sent:true,cooked:true,dispatched:true,delivered:true,docStage:1});
 return prepareState(state);
}
function prepareState(state){
 state.claims??=[];
 state.locations??={};
 state.companies??={mayak:{people:state.people||[...companies.mayak.people],limit:state.limit??400,carry:!!state.carry},vector:{people:[...companies.vector.people],limit:500,carry:false}};
 state.companyBatches??={vector:Object.fromEntries(restaurantIds.map(id=>[id,newStore().batches]))};
 state.groups??={};
 for(const c of Object.values(state.companies))c.employeeLimits??={};
 if(!state.employeeCarts){
  state.employeeCarts={};
  const key=JSON.stringify(['mayak',staffName]);
  state.employeeCarts[key]=Object.fromEntries(restaurantIds.map(id=>[id,state.stores[id].carts||{}]));
 }
 state.cards??={[JSON.stringify(['mayak',staffName])]:!!state.card};
 for(const o of state.orders)o.company??='mayak';
 for(const c of state.claims)c.company??=state.orders.find(o=>o.id===c.order)?.company??'mayak';
 restaurantIds.forEach(id=>{state.locations[id]={...locationDefaults,...state.locations[id]}});
 return state;
}
const companies={
 mayak:{name:'Компания «Маяк»',office:'Петербургская, 40',people:[staffName,...demoNames],limit:400},
 vector:{name:'Компания «Вектор»',office:'Техническая, 27',people:['Софья Лебедева','Марат Хасанов','Полина Ким'],limit:500}
};
const companyIds=Object.keys(companies);
const companyName=(id=company)=>companies[id].name;
const companyOffice=(id=company)=>companies[id].office;
const personalKey=()=>JSON.stringify([company,employee]);
const companyPolicy=()=>data.companies[company];
const employeeLimitKey=name=>JSON.stringify(name);
const employeeLimit=name=>companyPolicy().employeeLimits[employeeLimitKey(name)];
const dailyLimit=()=>employeeLimit(employee)===null?Infinity:employeeLimit(employee)??companyPolicy().limit;
const isOwn=o=>o.company===company&&o.name===employee;
const hasCard=()=>!!data.cards[personalKey()];
function employeeCart(create=false){
 const key=personalKey();
 const person=data.employeeCarts[key];
 if(!create)return person?.[vendor]?.[day]??dishes.map(()=>0);
 const carts=data.employeeCarts[key]??={};
 const calendar=carts[vendor]??={};
 return calendar[day]??=dishes.map(()=>0);
}
const groupKey=()=>[company,vendor,day].join(':');
const activeGroup=()=>data.groups[groupKey()];
const selectedGroup=()=>{const group=activeGroup();return group&&!group.cancelledAt&&groupMode===group.id?group:null};
const groupOrders=group=>group?ordersOn().filter(o=>o.groupId===group.id):[];
const groupReady=group=>!group||group.cancelledAt||sum(groupOrders(group),'price')>=group.minimum;
const groupBlocks=group=>groupOrders(group).length>0&&!groupReady(group);
const groupIdLabel=id=>'№'+id;
function accountControls(){
 return `<div class="account-bar panel"><label class="field">Компания<select id="company-switch">${options(companyIds.map(id=>[id,companyName(id)]),company)}</select></label>
 ${role==='staff'?`<label class="field">Сотрудник<select id="employee-switch">${options(companyPolicy().people.map((name,i)=>[i,escapeText(name)]),companyPolicy().people.indexOf(employee))}</select></label>`:''}
 </div>`;
}
function groupPanel(staff){
 const group=activeGroup(),b=batchFor();
 if((!group||group.cancelledAt)&&!staff)return '';
 const name='Совместный заказ';
 const canCollect=!b.sent&&pointSettings().enabled&&currentStore().menus[day].published;
 if(!group||group.cancelledAt){
  const help=b.sent?'На эту дату приём уже закрыт. Выберите другую дату доставки.':!canCollect?'Ресторан пока не принимает заказы. Выберите другой ресторан или дату.':group?.cancelledAt?'Предыдущий сбор отменён. Можно начать новый.':'Соберите обед с коллегами. У каждого будет своя корзина и оплата.';
  return `<section class="panel group-panel gap"><div class="row wrap"><div><h2>${name}</h2><p class="muted">${help}</p></div>${canCollect?button('Создать совместный заказ','start-group','','primary'):''}</div></section>`;
 }
 const orders=groupOrders(group),gross=sum(orders,'price'),ready=groupReady(group),myOrder=own();
 const enrolled=myOrder?.groupId===group.id;
 const teammates=companyPolicy().people.filter(person=>person!==employee&&!orders.some(o=>o.name===person));
 const status=b.delivered?'Доставлен':b.sent?'Сбор закрыт':ready?'Минимум набран':'Идёт сбор';
 const href='?role=staff&tab=menu&company='+company+'&vendor='+vendor+'&day='+day+'&group='+group.id;
 return `<section class="panel group-panel stack gap" id="group-summary" tabindex="-1"><div class="row wrap"><div><h2>${name} ${groupIdLabel(group.id)}</h2><small>${companyName()} · ${companyOffice()} · ${formatDate(day)}. Сбор до ${pointSettings().cutoff} МСК.</small></div>${pill(status,ready?'':'pending')}</div>
 <div class="group-totals"><div><small>Участники с заказом</small><strong>${orders.length}</strong></div><div><small>Собрано</small><strong>${money(gross)}</strong></div><div><small>Минимум группы</small><strong>${money(group.minimum)}</strong></div></div>
 ${!b.sent&&!ready?`<p class="muted">До минимума осталось ${money(Math.max(0,group.minimum-gross))}.</p>`:''}
 ${staff&&!b.sent?`<div class="actions">${enrolled?pill('Ваш заказ в группе'):!canCollect?'':myOrder?button('Включить мой заказ в сбор','join-existing',group.id,'primary'):selectedGroup()?button('Выбрать блюда','jump-menu','','primary')+button('Оформить отдельно','group-mode','','quiet'):button('Присоединиться','group-mode',group.id,'primary')}
 ${canCollect?button('Ссылка-приглашение','invite',group.id,'quiet'):''}</div>
 ${enrolled&&canCollect&&teammates.length?`<label class="field group-teammates">Добавить заказ за коллегу в демо<select id="group-teammate"><option value="">Выберите сотрудника</option>${options(teammates.map(person=>[companyPolicy().people.indexOf(person),escapeText(person)]),'')}</select></label>`:''}
 ${inviteOpen===group.id?`<label class="field">Ссылка для коллег в демо<input readonly value="${escapeText(new URL(href,location.href).href)}" onfocus="this.select()"></label><small>Откройте ссылку в этом же браузере и выберите профиль другого сотрудника.</small>`:''}`:''}
 ${!staff&&orders.length?`<details><summary>Состав по участникам</summary><div class="scroll"><table><thead><tr><th>Заказ</th><th>Получатель</th><th>Блюда</th><th>Сумма</th></tr></thead><tbody>${orders.map(o=>`<tr><td>№${o.id}</td><td>${escapeText(o.name)}</td><td>${itemsList(o.items)}</td><td>${money(o.price)}</td></tr>`).join('')}</tbody></table></div></details>`:''}
 ${!staff&&!b.sent&&!ready?`<div>${button('Отменить сбор','cancel-group','','quiet warn')}</div>`:''}</section>`;
}

const pointNames={home:'Казань · Ямашева, 100Г',smena:'Казань · точка «Смена»',green:'Казань · точка «Зелёная кухня»'};
const deliverySlots=['12:00–12:30','12:30–13:00','13:00–13:30'];
const locationDefaults={open:'09:00',cutoff:'10:30',enabled:true,minimum:0,groupMinimum:400,slots:[deliverySlots[1]]};
const pointSettings=()=>data.locations[vendor];
const contractCode=id=>'ПТ-'+({home:'001',smena:'002',green:'003'})[id];

const orderPayment=o=>o.price===o.cover?'Лимит компании':o.cover===0?'Личная карта':'Лимит + карта';
const lineItems=o=>o.items.flatMap((quantity,i)=>quantity?[{name:dishes[i].name,quantity,price:o.unitPrices?.[i]??dishes[i].price}]:[]);
const options=(xs,current)=>xs.map(([val,label])=>`<option value="${val}" ${String(val)===String(current)?'selected':''}>${label}</option>`).join('');
const sum=(list,field)=>list.reduce((n,row)=>n+row[field],0);
const formatDate=d=>days[d].slice(4);
const deliveryTime=o=>o.slot||deliverySlots[1];
function offeredSlots(){
 const current=ordersOn()[0];
 return current?[deliveryTime(current)]:pointSettings().slots;
}
let orderFilters={date:'all',state:'all',payment:'all',number:'',restaurant:'all'}, selectedOrder=null, reportPeriod='all', claimFilter='all', activeClaim=null;
function supplierOverview(){
 const b=batchFor(),orders=ordersOn(),openClaims=data.claims.filter(c=>c.vendor===vendor&&c.company===company&&c.state!=='closed').length;
 const status=b.delivered?'Доставлено':b.dispatched?'В пути':b.cooked?'Комплектовка':b.sent?'На кухне':'Приём открыт';
 return title('Обзор ресторана','Следите за текущей поставкой и задачами по ресторану.')+datePicker()+
 `<section class="hero"><div><small>${pointNames[vendor]}</small><strong>${status}</strong><small>Поставка на ${formatDate(day)} · ${companyOffice()}</small></div>${button('Открыть поставку','tab','batches')}</section>`+
 stats([['Заказов в поставке',orders.length],['Пакетов собрано',orders.filter(o=>o.packed).length+' / '+orders.length],['Открытых обращений',openClaims]])+
 `<div class="workspace-grid">
 <article class="panel stack"><h2>Заказы</h2><p>Найдите заказ, проверьте состав и скачайте выбранные строки.</p><div>${button('Открыть реестр','tab','registry')}</div></article>
 <article class="panel stack"><h2>Сверка и выплаты</h2><p>Сверьте доставленные заказы, комиссию и документы по поставкам.</p><div>${button('Открыть отчёт','tab','reconcile')}</div></article>
 ${openClaims?`<article class="panel stack"><h2>Обращения</h2><p>Открыто обращений: ${openClaims}.</p><div>${button('Посмотреть обращения','tab','claims')}</div></article>`:''}</div>`;
}
function registryRows(){
 return data.orders.filter(o=>(role==='service'?(!orderFilters.restaurant||orderFilters.restaurant==='all'||o.vendor===orderFilters.restaurant):o.vendor===vendor&&o.company===company)&&
  (orderFilters.date==='all'||o.day===Number(orderFilters.date))&&
  (orderFilters.state==='all'||status(o)===orderFilters.state)&&
  (orderFilters.payment==='all'||orderPayment(o)===orderFilters.payment)&&
  (!orderFilters.number||String(o.id).includes(orderFilters.number))).sort((a,b)=>b.day-a.day||b.id-a.id);
}
function registry(){
 const found=registryRows();
 const statuses=['Принят','На кухне','На комплектовке','Упакован','В пути','Доставлен в офис','Получен','Отменён'];
 const detail=found.find(o=>o.id===selectedOrder);
 const info=role==='service'?'Сводный журнал по всем поставщикам.':'Реестр по точке '+pointNames[vendor]+'.';
 return title('Реестр заказов',info)+
 `<form id="order-search" class="panel search-grid gap">
 <label class="field">Номер заказа<input name="number" inputmode="numeric" pattern="[0-9]*" maxlength="12" value="${escapeText(orderFilters.number)}" placeholder="Например, 101"></label>
 ${role==='service'?`<label class="field">Ресторан<select name="restaurant">${options([['all','Все рестораны'],...restaurantIds.map(id=>[id,restaurants[id].name])],orderFilters.restaurant)}</select></label>`:''}
 <label class="field">Дата<select name="date">${options([['all','Все даты'],...days.map((d,i)=>[i,d])],orderFilters.date)}</select></label>
 <label class="field">Статус<select name="state">${options([['all','Все статусы'],...statuses.map(s=>[s,s])],orderFilters.state)}</select></label>
 <label class="field">Оплата<select name="payment">${options([['all','Все способы'],...['Лимит компании','Личная карта','Лимит + карта'].map(s=>[s,s])],orderFilters.payment)}</select></label>
 <div class="actions"><button class="primary">Найти</button>${button('Очистить','clear-orders')}</div></form>
 <section class="panel stack gap"><div class="row wrap"><h2>Найдено: ${found.length}</h2>${button('Выгрузить выборку','export-orders','','',!found.length)}</div>
 ${found.length?`<div class="scroll"><table><thead><tr><th>Заказ</th><th>Дата и интервал</th><th>Ресторан / компания</th><th>Получатель</th><th>Оплата</th><th>Статус</th><th>Сумма</th></tr></thead><tbody>${found.map(o=>`<tr><td>${button('№'+o.id,'view-order',o.id,detail?.id===o.id?'active':'quiet')}</td><td>${formatDate(o.day)}<br><small>${deliveryTime(o)}</small></td><td>${restaurants[o.vendor].name}<br><small>${companyName(o.company)}${o.groupId?' · Группа '+groupIdLabel(o.groupId):''}</small></td><td>${escapeText(o.name)}</td><td>${orderPayment(o)}</td><td>${pill(status(o))}</td><td>${money(o.price)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">Заказов по этим условиям нет.</p>'}
 </section>`+(detail?orderDetail(detail):'');
}
function orderDetail(o){
 const parts=lineItems(o);
 return `<section id="order-detail" class="panel stack">
 <div class="row wrap"><h2>Заказ №${o.id}</h2>${button('Закрыть карточку','view-order','')}</div>
 <p>${escapeText(o.name)} · ${companyName(o.company)} · ${restaurants[o.vendor].name}${o.groupId?' · Совместный заказ '+groupIdLabel(o.groupId):''} · ${pointNames[o.vendor]}</p>
 <p class="muted">${formatDate(o.day)} · ${deliveryTime(o)} · ${companyOffice(o.company)}</p>
 <div class="scroll"><table><thead><tr><th>Позиция</th><th>Количество</th><th>Цена</th><th>Сумма</th></tr></thead><tbody>${parts.map(item=>`<tr><td>${item.name}</td><td>${item.quantity}</td><td>${money(item.price)}</td><td>${money(item.price*item.quantity)}</td></tr>`).join('')}</tbody></table></div>
 ${moneyRows(o.price,o.cover)}${timeline(o)}</section>`;
}
function restaurantSettings(){
 const s=pointSettings();
 return title('Настройки точки',pointNames[vendor]+' · '+restaurants[vendor].name)+
 `<form id="point-settings" class="panel stack"><div class="row wrap"><h2>Доставка</h2>${pill(s.enabled?'Подключена':'Приостановлена',s.enabled?'':'pending')}</div>
 <label class="check"><input name="enabled" type="checkbox" ${s.enabled?'checked':''}>Принимать новые заказы</label>
 <label class="field">Минимальная сумма заказа, ₽<input name="minimum" type="number" min="0" max="100000" required value="${s.minimum}"></label>
 <label class="field">Минимальная сумма совместного заказа, ₽<input name="groupMinimum" type="number" min="0" max="100000" required value="${s.groupMinimum}"></label>
 <div class="search-grid"><label class="field">Начало приёма, МСК<input name="open" type="time" required value="${s.open}"></label><label class="field">Дедлайн, МСК<input name="cutoff" type="time" required value="${s.cutoff}"></label></div>
 <fieldset><legend>Интервалы доставки, МСК</legend>${deliverySlots.map(slot=>`<label class="check"><input type="checkbox" name="slots" value="${slot}" ${s.slots.includes(slot)?'checked':''}>${slot}</label>`).join('')}</fieldset>
 <p class="muted">В демо точки доставки: ${companyIds.map(companyOffice).join(' и ')}. Начало приёма и дедлайн отображаются сотруднику. Первый подтверждённый заказ фиксирует интервал для всей поставки. Приём закрывается вручную.</p>
 <div><button class="primary">Сохранить настройки</button></div></form>`;
}
function createClaim(o){
 return `<form id="new-claim" class="panel stack gap"><input type="hidden" name="order" value="${o.id}"><h2>Обращение по заказу №${o.id}</h2>
 <label class="field">Тема<select name="topic">${options(['Состав заказа','Качество блюда','Доставка','Оплата'].map(x=>[x,x]),'')}</select></label>
 <label class="field">Что произошло<textarea name="message" rows="3" maxlength="500" required></textarea></label>
 <div class="actions"><button class="primary">Отправить обращение</button>${button('Закрыть форму','open-claim','')}</div></form>`;
}
function claims(){
 const entries=data.claims.filter(c=>(role==='service'||c.vendor===vendor&&c.company===company)&&(claimFilter==='all'||c.state===claimFilter)).slice().reverse();
 const labels={open:'Ожидает ответа',answered:'Ресторан ответил',closed:'Закрыто'};
 return title('Обращения',role==='service'?'Проверьте ответ ресторана и закройте обращение.':'Ответьте на обращение по доставленному заказу.')+
 `<div class="choices gap">${[['all','Все'],...Object.entries(labels)].map(([key,label])=>button(label,'claim-filter',key,claimFilter===key?'active':'')).join('')}</div>
 ${entries.length?`<div class="stack">${entries.map(c=>`<article class="panel stack"><div class="row wrap"><h2>${c.topic} · №${c.order}</h2>${pill(labels[c.state],c.state==='open'?'pending':'')}</div>
 <small>${restaurants[c.vendor].name} · ${companyName(c.company)} · ${clock(c.created)} МСК</small><p class="note-text">${escapeText(c.message)}</p>
 ${c.reply?`<div class="callout"><strong>Ответ ресторана</strong><p class="note-text">${escapeText(c.reply)}</p></div>`:''}
 ${role==='owner'&&c.state==='open'?`<form id="claim-reply" class="stack"><input type="hidden" name="claim" value="${c.id}"><label class="field">Ответ<textarea name="reply" rows="3" maxlength="500" required></textarea></label><div><button class="primary">Ответить</button></div></form>`:''}
 ${role==='service'&&c.state==='answered'?'<div>'+button('Закрыть обращение','close-claim',c.id,'primary')+'</div>':''}</article>`).join('')}</div>`:empty('Обращений по этим условиям нет.')}`;
}
function reportRows(){
 return (role==='service'?companyIds:[company]).flatMap(client=>restaurantIds.filter(id=>role==='service'||id===vendor).flatMap(id=>days.flatMap((_,d)=>{
  const batch=batchFor(d,id,client);
  if(!batch.delivered||(reportPeriod!=='all'&&d!==Number(reportPeriod)))return [];
  const orders=ordersOn(d,id,client);
  return [{id,d,client,batch,orders,amounts:settlement(orders,batch)}];
 })));
}
function reconciliation(){
 const rows=reportRows();
 return title('Сверка и выплаты','Суммы по доставленным поставкам. Обе части оплаты входят в базу комиссии.')+
 `<div class="choices gap">${[['all','Все даты'],...days.map((d,i)=>[String(i),d])].map(([value,label])=>button(label,'report-period',value,reportPeriod===value?'active':'')).join('')}</div>`+
 stats([['Оборот',money(sum(rows.map(r=>r.amounts),'gross'))],['Комиссия',money(sum(rows.map(r=>r.amounts),'fee'))],['Выплачено',money(sum(rows.filter(r=>r.batch.events.paid).map(r=>r.amounts),'payout'))]])+
 `<section class="panel stack"><div class="row wrap"><h2>Реестр поставок</h2>${button('Скачать реестр CSV','export-reconcile','','',!rows.length)}</div>
 ${rows.length?`<div class="scroll"><table><thead><tr><th>Дата</th><th>Точка / договор</th><th>Оборот</th><th>Комиссия</th><th>К выплате</th><th>Расчёт</th><th>Документы</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${formatDate(r.d)}</td><td>${pointNames[r.id]}<br><small>${companyName(r.client)} · ${contractCode(r.id)} · ${feePercent}%</small></td><td>${money(r.amounts.gross)}</td><td>${money(r.amounts.fee)}</td><td>${money(r.amounts.payout)}</td><td>${pill(r.batch.events.paid?'Выплачено':r.batch.dispute?'Есть расхождение':r.batch.docStage>=2?'К выплате':'На сверке')}</td><td>${button('Открыть','open-docs',r.id+'-'+r.d+'-'+r.client,'quiet')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">Пока нет доставленных поставок за выбранные даты.</p>'}</section>`;
}
function agreements(){
 return title('Поставщики и договоры','Демонстрационные карточки договоров и привязка точек.')+
 `<div class="workspace-grid">${restaurantIds.map(id=>`<article class="panel stack"><div class="row wrap"><h2>${restaurants[id].name}</h2>${pill('Демо')}</div><p>${pointNames[id]}</p><dl class="facts"><dt>Договор</dt><dd>${contractCode(id)}</dd><dt>Корпоративный клиент</dt><dd>${companyIds.map(companyName).join(', ')}</dd><dt>Комиссия поставщика</dt><dd>${feePercent}%</dd><dt>Канал заказов</dt><dd>Веб-кабинет</dd><dt>ЭДО / iiko</dt><dd>Не подключены в демо</dd></dl>${button('К документам','open-docs',id+'-'+day,'quiet')}</article>`).join('')}</div>`;
}
function downloadCsv(filename,rows){
 const cell=value=>{let s=String(value);if(/^[=+@\-\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

const query=new URLSearchParams(location.search);
let role=Object.hasOwn(roles,query.get('role'))?query.get('role'):'staff';
let tab=Object.hasOwn(roles[role].tabs,query.get('tab'))?query.get('tab'):Object.keys(roles[role].tabs)[0];
let data=connection.state ? prepareState(connection.state) : initial(),day=query.has('day')&&days[Number(query.get('day'))]?Number(query.get('day')):1,notice='',filter='all',category=0;
let vendor=Object.hasOwn(restaurants,query.get('vendor'))?query.get('vendor'):'home';
let slot=deliverySlots[1];
let company=Object.hasOwn(companies,query.get('company'))?query.get('company'):'mayak';
let employee=companyPolicy().people.find(name=>name===query.get('employee'))??companyPolicy().people[0];
let groupMode=Number(query.get('group'))||null,inviteOpen=null;
let groupPanelOpen=!!groupMode,dishQuery='',editingLimit=null;
const app=document.querySelector('#app'),roleSelect=document.querySelector('#role');
const restaurantRolePrefix='restaurant:';
roleSelect.innerHTML=Object.entries(roles).map(([id,item])=>id==='owner'
 ?`<optgroup label="Кабинеты ресторанов">${restaurantIds.map(id=>`<option value="${restaurantRolePrefix}${id}">${restaurants[id].name}</option>`).join('')}</optgroup>`
 :`<option value="${id}">${item.label}</option>`).join('');
roleSelect.addEventListener('change',()=>{
 const choice=roleSelect.value;
 if(choice.startsWith(restaurantRolePrefix)){role='owner';vendor=choice.slice(restaurantRolePrefix.length)}
 else role=choice;
 groupMode=null;groupPanelOpen=false;inviteOpen=null;dishQuery='';category=0;
 tab=Object.keys(roles[role].tabs)[0];notice='';filter='all';claimFilter='all';selectedOrder=null;activeClaim=null;editingLimit=null;orderFilters={date:'all',state:'all',payment:'all',number:'',restaurant:'all'};render();window.scrollTo(0,0)});
const button=(label,action,value='',kind='',disabled=false,accessibleLabel='')=>`<button type="button" class="${kind}" data-action="${action}" data-value="${value}" ${accessibleLabel?`aria-label="${escapeText(accessibleLabel)}"`:''} ${disabled?'disabled':''}>${label}</button>`;
const pill=(label,kind='')=>`<span class="pill ${kind}">${label}</span>`;
const empty=text=>`<div class="panel empty muted">${text}</div>`;
const title=(name,desc)=>`<div class="page-title"><div class="eyebrow">${['owner','kitchen'].includes(role)?restaurants[vendor].name:['admin','staff'].includes(role)?companyName():roles[role].context}</div><h1>${name}</h1><p class="muted">${desc}</p></div>`;
const clock=timestamp=>new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(timestamp);
function timeline(order){
 const batch=batchFor(order.day,order.vendor,order.company);
 const steps=order.cancelledAt?[['Заказ принят',true,order.createdAt],['Заказ отменён',true,order.cancelledAt]]:[['Заказ принят',true,order.createdAt],['Передан на кухню',batch.sent,batch.events.sent],['Порции готовы',batch.cooked,batch.events.cooked],['Пакет собран',order.packed,order.packedAt],['Передан в доставку',batch.dispatched,batch.events.dispatched],['Доставлен в офис',batch.delivered,batch.events.delivered],['Обед получен',order.receivedAt,order.receivedAt]];
 return `<ol class="timeline">${steps.filter(([,done])=>done).map(([label,,at])=>`<li><span>${label}</span><small>${at?clock(at)+' МСК':'—'}</small></li>`).join('')}</ol>`;
}
const datePicker=()=>`<div class="days gap" aria-label="Дата поставки">${days.map((label,i)=>button(label,'day',i,i===day?'active':'')).join('')}</div>`;
const currentStore=()=>data.stores[vendor];
const batchFor=(d=day,id=vendor,client=company)=>(client==='mayak'?data.stores[id].batches:data.companyBatches[client][id])[d];
const ordersOn=(d=day,id=vendor,client=company)=>data.orders.filter(o=>o.day===d&&o.company===client&&(!id||o.vendor===id)&&!o.cancelledAt);
const own=()=>ordersOn().find(isOwn);
const used=d=>ordersOn(d,null).filter(isOwn).reduce((sum,o)=>sum+o.cover,0);
const restaurantPicker=(cards=false)=>`<section class="restaurant-picker gap" aria-label="${role==='staff'?'Рестораны':'Поставщик'}"><h2>${role==='staff'?'Выберите ресторан':'Поставщик'}</h2><div class="restaurant-options ${cards?'restaurant-cards':''}">${restaurantIds.map((id,i)=>{
 const restaurant=restaurants[id];
 const settings=data.locations[id];
 const label=restaurant.name+(cards?`<small>${settings.enabled?'Приём '+settings.open+'–'+settings.cutoff+(settings.minimum?' · от '+money(settings.minimum):''):'Приём приостановлен'}</small>`:'');
 return button(label,'restaurant',i,id===vendor?'active':'');
 }).join('')}</div></section>`;
function dayBudget(d=day){
 const limit=dailyLimit();
 if(!companyPolicy().carry||!Number.isFinite(limit)||limit===0)return limit;
 let balance=limit;
 for(let i=0;i<d;i++)balance=limit+Math.max(0,balance-used(i));
 let available=balance;
 for(let i=d+1;i<days.length;i++){
  balance+=limit-used(i);
  available=Math.min(available,balance);
 }
 return Math.max(0,available);
}
const remaining=()=>Math.max(0,dayBudget()-used(day));
function locked(){return batchFor().sent}
function status(o){
 const b=batchFor(o.day,o.vendor,o.company);
 if(o.cancelledAt)return 'Отменён';
 if(o.receivedAt)return 'Получен';
 if(b.delivered)return 'Доставлен в офис';
 if(b.dispatched)return 'В пути';
 if(o.packed)return 'Упакован';
 if(b.cooked)return 'На комплектовке';
 if(b.sent)return 'На кухне';
 return 'Принят';
}
function itemsList(items){return items.map((q,i)=>q?`${dishes[i].name} × ${q}`:'').filter(Boolean).join(' · ')}
function stats(items){return `<div class="stats">${items.map(([label,val])=>`<div class="panel"><small>${label}</small><strong>${val}</strong></div>`).join('')}</div>`}
function moneyRows(price,cover){return `<div class="stack breakdown"><div class="row"><span>Итого</span><strong>${money(price)}</strong></div><div class="row"><span>Покроет компания</span><strong>${money(cover)}</strong></div><div class="row"><span>С личной карты</span><strong>${money(price-cover)}</strong></div></div>`}
function staffMenu(){
 const menu=currentStore().menus[day],items=employeeCart(),price=total(items),balance=remaining(),cover=Math.min(price,balance),order=own();
 const settings=pointSettings(),slots=offeredSlots(),chosenSlot=slots.includes(slot)?slot:slots[0],group=activeGroup(),member=selectedGroup();
 const open=menu.published&&settings.enabled&&!locked();
 const unavailable=items.some((q,i)=>q&&!menu.available[i]);
 const minimumLeft=member?0:Math.max(0,settings.minimum-price);
 const canSubmit=open&&price>0&&slots.length>0&&!minimumLeft&&!unavailable&&(price===cover||hasCard());
 const restaurant=restaurants[vendor];
 const groupLabel=member||order?.groupId?'Совместный заказ':group&&!group.cancelledAt&&!locked()&&!order?'Открыть сбор':'Заказать вместе';
 const showGroup=groupPanelOpen;
 const basket=order?
 `<div class="row wrap"><h2>Заказ №${order.id}</h2>${pill(status(order))}</div><p>${itemsList(order.items)}</p><small>${deliveryTime(order)} МСК · ${companyOffice()}</small>${moneyRows(order.price,order.cover)}
 <div class="stack">${button('Отследить заказ','tab','orders','primary full')}${!locked()?button('Отменить заказ','cancel','','quiet warn full'):''}</div>`:
 `<div class="row wrap"><h2>${member?'Корзина в группе':'Корзина'}</h2>${price?pill(count(items)+' шт.'):''}</div>
 ${!price?'<p class="muted">Добавьте блюда из меню.</p>':`
 <ul class="basket-list">${items.map((q,i)=>q?`<li><div class="row"><strong>${dishes[i].name}</strong><strong>${money(q*dishes[i].price)}</strong></div>
 ${menu.available[i]?`<div class="qty">${button('−','minus',i,'quiet',!open, 'Уменьшить количество: '+dishes[i].name)}<span>${q}</span>${button('+','plus',i,'quiet',!open||q>=9,'Увеличить количество: '+dishes[i].name)}</div>`:button('Убрать недоступное','remove-item',i,'quiet')}</li>`:'').join('')}</ul>
 <label class="field">Доставка, МСК<select id="order-slot">${options(slots.map(x=>[x,x]),chosenSlot)}</select></label>
 ${minimumLeft?`<p class="muted">До минимальной суммы осталось ${money(minimumLeft)}.</p>`:''}
 ${moneyRows(price,cover)}
 ${price>cover&&!hasCard()?button('Добавить карту для доплаты','tab','card','primary full'):button(member?'Добавить свой заказ в группу':'Подтвердить заказ','order','','primary full',!canSubmit)}`}`;
 return `<div class="shop-heading"><div><h1>Заказать обед</h1><p class="muted">Доставка по адресу ${companyOffice()} · ${companyName()}</p></div>
 <div class="balance-card"><small>${Number.isFinite(balance)?'Доступный лимит':'Оплата компанией'}</small><strong>${Number.isFinite(balance)?money(balance):'Без ограничения'}</strong>${showGroup?`<small>${escapeText(employee)}</small>`:''}</div></div>
 <div class="order-controls panel"><label class="field">Дата доставки<select id="order-day">${options(days.map((label,i)=>[i,label]),day)}</select></label>
 <label class="field">Ресторан<select id="order-restaurant">${options(restaurantIds.map((id,i)=>[i,restaurants[id].name]),restaurantIds.indexOf(vendor))}</select></label>
 ${button(showGroup?'Свернуть совместный заказ':groupLabel,'group-panel','','quiet')}</div>
 ${showGroup?groupPanel(true):''}
 <div class="menu shop-layout"><section class="shop-catalog stack" id="shop-catalog" tabindex="-1"><div class="row wrap"><div><h2>${restaurant.name}</h2><p class="muted shop-meta">${locked()?'Приём закрыт':settings.enabled?'Приём до '+settings.cutoff+' МСК':'Приём приостановлен'}${settings.minimum?' · Минимум '+money(settings.minimum):''}${restaurant.url?` · <a class="restaurant-source" href="${restaurant.url}" target="_blank" rel="noopener">Сайт ресторана</a>`:''}</p></div></div>
 ${!menu.published?empty('Меню на эту дату ещё не опубликовано.'):`
 <label class="field shop-search"><span>Найти блюдо</span><input id="dish-search" type="search" value="${escapeText(dishQuery)}" placeholder="Например, борщ"></label>
 <div class="choices" aria-label="Категории меню">${categories.map((label,i)=>!i||restaurantDishes().some(([d])=>d.kind===label)?button(label,'category',i,i===category?'active':'quiet'):'').join('')}</div>
 <div class="dish-grid">${restaurantDishes().filter(([d])=>!category||d.kind===categories[category]).map(([d,i])=>`
 <article class="panel dish" data-dish="${escapeText([d.name,d.kind,d.detail].join(' ').toLowerCase())}" ${dishMatches([d.name,d.kind,d.detail].join(' '))?'':'hidden'}>
 ${i<12||d.photo!==undefined?`<div class="food" style="background-image:url(dish-${d.photo??i}.jpg)" aria-hidden="true"></div>`:`<div class="food food-note"><small>${d.kind}</small></div>`}
 <div class="dish-body"><h3>${d.name}</h3><small>${d.detail}</small><div class="row wrap"><strong>${money(d.price)}</strong>
 ${!menu.available[i]?pill('Закончилось','pending'):`<div class="qty">${items[i]?button('−','minus',i,'quiet',!!order||!open,'Уменьшить количество: '+d.name)+`<span>${items[i]}</span>`:''}${button(items[i]?'+':'Добавить','plus',i,'active',!!order||!open||items[i]>=9,'Добавить: '+d.name)}</div>`}</div></div></article>`).join('')}</div>
 <p class="panel muted" id="dish-empty" ${restaurantDishes().some(([d])=>(!category||d.kind===categories[category])&&dishMatches([d.name,d.kind,d.detail].join(' ')))?'hidden':''}>Блюд по этому запросу нет.</p>`}
 </section><aside class="panel stack cart staff-cart" id="basket" tabindex="-1">${basket}</aside></div>
 ${order||price?`<div class="mobile-basket">${button(order?'К заказу №'+order.id:'Корзина · '+money(price),'jump-basket','','primary full')}</div>`:''}`;
}
function dishMatches(label){
 const terms=dishQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const normalized=label.toLowerCase().replace(/ё/g,'е');
 return terms.every(term=>normalized.includes(term.replace(/ё/g,'е')));
}

function staffOrders(){
 const orders=data.orders.filter(o=>isOwn(o));
 return title('Мои заказы','У каждой даты своя доставка. Время этапов указано по Москве.')+(activeClaim?createClaim(activeClaim):'')+
 (orders.length?`<div class="stack">${orders.map(o=>`<article class="panel stack"><div class="row wrap"><h2>№${o.id} · ${days[o.day]}</h2>${pill(status(o))}</div><p>${itemsList(o.items)}</p><small>${restaurants[o.vendor].name} · ${deliveryTime(o)} МСК${o.groupId?' · Совместный заказ '+groupIdLabel(o.groupId):''}</small>${moneyRows(o.price,o.cover)}${timeline(o)}${!o.cancelledAt&&batchFor(o.day,o.vendor,o.company).delivered&&!o.receivedAt?button('Подтвердить получение','receive',o.id,'primary'):''}
 ${!o.cancelledAt&&batchFor(o.day,o.vendor,o.company).delivered?`<div class="actions">${button('Сообщить о проблеме','open-claim',o.id,'quiet')}</div>`:''}
 ${data.claims.filter(c=>c.order===o.id).map(c=>`<div class="callout"><strong>${c.topic} · ${c.state==='closed'?'Закрыто':c.state==='answered'?'Ресторан ответил':'Ожидает ответа'}</strong>${c.reply?`<p class="note-text">${escapeText(c.reply)}</p>`:''}</div>`).join('')}</article>`).join('')}</div>`:empty('Пока заказов нет.'));
}
function staffCard(){return title('Способ оплаты','Личная карта нужна для доплаты сверх корпоративного лимита.')+
 `<section class="panel stack"><h2>${hasCard()?'Тестовая карта •• 4242':'Привяжите тестовую карту'}</h2><p class="muted">Демо имитирует привязку карты и списание.</p><div class="actions">${button(hasCard()?'Удалить карту':'Привязать тестовую карту','card','','primary')}${button('К заказу','tab','menu')}</div></section>`;}
function adminLimits(){
 return title('Лимиты питания','Этот лимит действует для сотрудников без индивидуальной настройки.')+`<form id="policy" class="panel stack">
 <label class="field">Лимит компании по умолчанию, ₽<input name="limit" type="number" min="0" max="100000" step="1" required value="${companyPolicy().limit}"></label>
 <label class="field">Остаток в конце дня<select name="carry"><option value="no" ${!companyPolicy().carry?'selected':''}>Сгорает</option><option value="yes" ${companyPolicy().carry?'selected':''}>Переносится на следующий день</option></select></label><small>Правило переноса действует для всех сотрудников с ограниченной суммой. Подтверждённые заказы сохраняют свой расчёт.</small><div class="actions"><button class="primary">Сохранить лимит</button>${button('К индивидуальным лимитам','tab','people','quiet')}</div></form>`;
}
function adminPeople(){
 const people=companyPolicy().people;
 return title('Сотрудники','Установите, сколько компания покрывает на питание каждого сотрудника в день.')+
 `<form id="add-person" class="panel row wrap gap"><label class="field">Имя и фамилия<input name="name" maxlength="70" required placeholder="Например, Иван Петров"></label><button class="primary">Добавить сотрудника</button></form>
 ${editingLimit!==null&&people.includes(editingLimit)?employeeLimitEditor(editingLimit):''}
 <div class="panel scroll"><table><thead><tr><th scope="col">Сотрудник</th><th scope="col">Офис</th><th scope="col">Дневной лимит</th><th scope="col">Настройка</th></tr></thead><tbody>${people.map((name,i)=>{
 const limit=employeeLimit(name);
 return `<tr><td>${escapeText(name)}</td><td>${companyOffice()}</td><td><strong>${limit===null?'Без ограничения':money(limit??companyPolicy().limit)}</strong><br><small>${limit===undefined?'По правилу компании':limit===0?'Без оплаты от компании':'Индивидуальный'}</small></td><td>${button('Изменить лимит','edit-limit',i,'quiet',false,'Изменить лимит: '+name)}</td></tr>`;
 }).join('')}</tbody></table></div>`;
}
function employeeLimitEditor(name){
 const amount=employeeLimit(name),mode=amount===undefined?'default':amount===null?'unlimited':'fixed';
 return `<form id="employee-limit" class="panel stack gap" tabindex="-1">
 <input type="hidden" name="employee" value="${escapeText(name)}"><input type="hidden" name="company" value="${company}">
 <h2>Лимит · ${escapeText(name)}</h2>
 <label class="field">Правило оплаты<select name="mode" id="employee-limit-mode">${options([['default','Как у компании · '+money(companyPolicy().limit)],['fixed','Индивидуальная сумма'],['unlimited','Без ограничения']],mode)}</select></label>
 <label class="field" id="employee-limit-amount" ${mode==='fixed'?'':'hidden'}>Дневной лимит, ₽<input name="amount" type="number" min="0" max="100000" step="1" value="${mode==='fixed'?amount:''}" ${mode==='fixed'?'required':'disabled'}></label>
 <p class="muted">0 ₽ — сотрудник оплачивает заказ сам. «Без ограничения» — компания покрывает всю сумму. Изменение применяется к новым заказам.</p>
 <div class="actions"><button class="primary">Сохранить</button>${button('Закрыть','edit-limit','','quiet')}</div></form>`;
}
function adminReport(){
 const orders=ordersOn(day,null);
 return title('Расходы компании','Компенсация по заказам сотрудников за выбранный день.')+datePicker()+stats([['Заказов',orders.length],['За счёт компании',money(orders.reduce((n,o)=>n+o.cover,0))]])+
 (orders.length?`<div class="panel scroll"><table><thead><tr><th scope="col">Заказ</th><th scope="col">Сотрудник</th><th scope="col">Ресторан</th><th scope="col">Компенсация</th><th scope="col">Статус</th></tr></thead><tbody>${orders.map(o=>`<tr><td>№${o.id}</td><td>${escapeText(o.name)}</td><td>${restaurants[o.vendor].name}</td><td>${money(o.cover)}</td><td>${status(o)}</td></tr>`).join('')}</tbody></table></div>`:empty('Заказов на эту дату пока нет.'));
}
function ownerMenu(){
 const m=currentStore().menus[day];
 return title('Меню и наличие','Управляйте публикацией меню и доступностью блюд по дням.')+datePicker()+
 `<div class="panel stack"><div class="row wrap"><h2>${days[day]}</h2>${pill(m.published?'Опубликовано':'Черновик',m.published?'':'pending')}</div>
 ${restaurantDishes().map(([d,i])=>`<div class="row list-row wrap"><div><h3>${d.name}</h3><small>${money(d.price)} · ${d.kind}</small></div><div class="actions">${pill(m.available[i]?'Доступно':'Закончилось',m.available[i]?'':'pending')}${button(m.available[i]?'Отметить стоп':'Вернуть в меню','availability',i,'quiet',locked())}</div></div>`).join('')}
 <div>${button(m.published?'Снять с публикации':'Опубликовать меню','publish','','primary',locked())}</div></div>`;
}
function ownerBatches(){
 const b=batchFor(),orders=ordersOn(),packed=orders.filter(o=>o.packed).length;
 const group=activeGroup();
 const statusText=b.delivered?'Доставлено':b.dispatched?'В пути':b.sent?'Передано на кухню':'Приём заказов';
 return title('Поставки в офис',companyName()+' · '+companyOffice()+' · '+offeredSlots().join(', '))+datePicker()+groupPanel(false)+stats([['Заказов',orders.length],['Именных пакетов',packed+' / '+orders.length],['Всего порций',orders.reduce((n,o)=>n+count(o.items),0)]])+
 `<section class="panel stack"><div class="row wrap"><h2>${days[day]}</h2>${pill(statusText,b.sent?'':'pending')}</div><p>${b.sent?'Заказы зафиксированы. Кухня работает по своду и именным тикетам.':'Дедлайн '+pointSettings().cutoff+' МСК. В демо приём закрывается вручную.'}</p><div class="actions">${!b.sent?button('Закрыть приём и передать на кухню','send','','primary',!orders.length||groupBlocks(group)):b.delivered?button('К документам','tab','docs','primary'):b.dispatched?button('Подтвердить доставку','deliver','','primary'):button('Передать в доставку','dispatch','','primary',packed!==orders.length)}</div></section>`;
}
function kitchenPrep(){
 const b=batchFor(),orders=ordersOn();
 return title('План готовки','Итоговый объём на выбранный день.')+datePicker()+
 (!b.sent?empty('Ресторан ещё принимает заказы. Свод появится после закрытия приёма.'):`
 <section class="panel stack"><div class="row wrap"><h2>Порции на ${orderCount(orders.length)}</h2>${pill(b.cooked?'Готово':'К приготовлению',b.cooked?'':'pending')}</div><div class="scroll"><table><thead><tr><th scope="col">Блюдо</th><th scope="col">Порций</th></tr></thead><tbody> ${restaurantDishes().map(([d,i])=>`<tr><td>${d.name}</td><td><strong>${orders.reduce((n,o)=>n+(o.items[i]||0),0)}</strong></td></tr>`).join('')}</tbody></table></div><div class="actions">${b.cooked?button('Перейти к комплектовке','tab','tickets','primary'):button('Отметить готовность всех порций','cook','','primary')}</div></section>`);
}
function kitchenTickets(){
 const b=batchFor(),orders=ordersOn(),packed=orders.filter(o=>o.packed).length;
 const filtered=orders.filter(o=>filter==='all'||(filter==='packed'?o.packed:!o.packed)).sort((a,b)=>Number(a.packed)-Number(b.packed)||b.id-a.id);
 return title('Комплектовка','Один тикет на пакет. Отметьте каждую позицию перед сборкой.')+datePicker()+
 (!b.sent?empty('Именные тикеты появятся после передачи заказа на кухню.'):`
 <div class="row wrap gap"><div class="choices">${[['all','Все'],['todo','К сборке'],['packed','Собрано']].map(([i,n])=>button(n,'filter',i,filter===i?'active':'')).join('')}</div>${pill(`Собрано ${packed} из ${orders.length}`)}</div>
 ${!b.cooked?'<p class="gap muted">Для отметки пакетов сначала подтвердите готовность порций.</p>':''}
 ${filtered.length?`<div class="ticket-grid">${filtered.map(o=>`<article class="panel stack compact"><div class="row ticket-head"><div><small>Пакет №${o.id} · ${companyOffice(o.company)}${o.groupId?' · Группа '+groupIdLabel(o.groupId):''}</small><h2>${escapeText(o.name)}</h2></div>${pill(o.packed?'Собран':'К сборке',o.packed?'':'pending')}</div>
 <div>${o.items.map((q,i)=>q?`<label class="check"><input type="checkbox" data-ticket="${o.id}" data-item="${i}" ${o.checked.includes(i)?'checked':''} ${!b.cooked||o.packed?'disabled':''}>${dishes[i].name} × ${q}</label>`:'').join('')}</div>
 ${o.packed?'':button('Пакет собран','pack',o.id,'primary',!b.cooked||o.items.some((q,i)=>q&&!o.checked.includes(i)))}</article>`).join('')}</div>`:empty('Здесь пока нет пакетов.')}`);
}
const documentTypes={
 invoice:{name:'Счёт на оплату',description:'Счёт сервиса на корпоративную часть заказов.',prefix:'СЧ'},
 act:{name:'Акт оказанных услуг',description:'Документ сервиса за выполненную доставку.',prefix:'АКТ'},
 register:{name:'Реестр заказов',description:'Заказы сотрудников и суммы, оплачиваемые компанией.',prefix:'РЕ'},
 settlement:{name:'Отчёт о расчётах с поставщиком',description:'Сумма заказов, комиссия сервиса и выплата ресторану.',prefix:'РС'}
};
const customerFiles=['invoice','act','register'];
const feePercent=3;
function settlement(orders,batch){
 if(batch?.ledger)return batch.ledger;
 const corporate=orders.reduce((sum,o)=>sum+o.cover,0);
 const gross=orders.reduce((sum,o)=>sum+o.price,0);
 const grossCents=Math.round(gross*100),feeCents=Math.round(grossCents*feePercent/100);
 return {corporate,gross,fee:feeCents/100,payout:(grossCents-feeCents)/100};
}
const ledgerRows=({gross,fee,payout})=>[
 ['Сумма доставленных заказов',money(gross)],['Комиссия «По тарелкам» · '+feePercent+'%',money(fee)],['К выплате ресторану',money(payout)]
];
function documents(){
 const batch=batchFor(),orders=ordersOn(),ledger=settlement(orders,batch);
 const provider=role==='owner',operator=role==='service',employer=role==='admin';
 const files=[...(batch.docStage>=2&&!provider?customerFiles:[]),...(batch.docStage>=2&&!employer?['settlement']:[])];
 const stage=batch.dispute?'Есть расхождение':batch.docStage===3?'Принят компанией':batch.docStage===2?'Выставлен сервисом':batch.docStage===1?'На проверке у сервиса':batch.delivered?'Доставка подтверждена':'Ожидает доставки';
 const employerStage=batch.docStage<2?'Ожидает комплекта от сервиса':stage;
 const description=provider?'Передайте реестр поставки сервису. «По тарелкам» выставит документы компании и рассчитает выплату.':operator?'Проверьте реестр ресторана, выставьте комплект компании и проведите расчёт с поставщиком.':'Счёт, акт и реестр для '+companyName()+' выставляет сервис «По тарелкам».';
 return title(operator?'Документы и расчёты':'Документы',description)+datePicker()+
 `<section class="panel doc-summary stack gap"><div class="row wrap"><h2>Поставка за ${days[day].slice(4)}</h2>${pill(employer?employerStage:stage,batch.docStage===3?'':'pending')}</div>
 <p class="muted">${employer&&batch.docStage<2?'Документы появятся после выставления сервисом.':batch.delivered?`${orderCount(orders.length)}${provider?'':' · '+money(ledger.corporate)+' оплачивает компания'}`:'Документы формируются по доставленной поставке.'}</p>
 ${!employer&&batch.events.submitted?`<small>Реестр передан сервису в ${clock(batch.events.submitted)} МСК</small>`:''}
 ${batch.events.docIssued?`<small>Выставлен сервисом в ${clock(batch.events.docIssued)} МСК</small>`:''}
 ${batch.events.docReviewed?`<small>Принят компанией в ${clock(batch.events.docReviewed)} МСК</small>`:''}
 ${provider&&batch.delivered&&batch.docStage===0?'<div>'+button('Передать реестр сервису','doc-submit','','primary')+'</div>':''}
 ${operator&&batch.docStage===1&&!batch.dispute?'<div>'+button('Выставить документы компании','doc-issue','','primary')+'</div>':''}
 ${employer&&batch.docStage===2?'<div>'+button('Принять комплект','doc-review','','primary')+'</div>':''}
 </section>`+
 (!employer&&batch.delivered&&batch.docStage===1?`<section class="panel stack gap"><h2>Сверка реестра</h2>${batch.dispute?`<p class="note-text">${escapeText(batch.dispute)}</p>${operator?'<div>'+button('Снять отметку о расхождении','reconcile-clear')+'</div>':''}`:`<form id="reconcile-issue" class="stack"><label class="field">Есть расхождение?<textarea name="reason" rows="2" required maxlength="500" placeholder="Например, позиция в реестре не совпадает с заказом"></textarea></label><div><button>Отметить расхождение</button></div></form>`}</section>`:'')+
 (!employer&&batch.delivered?`<section class="panel stack gap"><div class="row wrap"><h2>Расчёт с рестораном</h2>${pill(batch.events.paid?'Выплата отмечена':'К выплате',batch.events.paid?'':'pending')}</div><div class="settlement">${ledgerRows(ledger).map(([label,amount])=>`<div class="row"><span>${label}</span><strong>${amount}</strong></div>`).join('')}</div>
 ${operator&&batch.docStage>=2&&!batch.events.paid?'<div>'+button('Отметить выплату','payout','','primary')+'</div>':''}
 ${batch.events.paid?`<small>Выплата отмечена в ${clock(batch.events.paid)} МСК</small>`:''}</section>`:'')+
 (operator&&batch.docStage>=1?`<section class="panel scroll gap"><h2>Реестр от ресторана</h2><table><thead><tr><th scope="col">Заказ</th><th scope="col">Получатель</th><th scope="col">Блюда и количество</th><th scope="col">Сумма заказа</th></tr></thead><tbody>${orders.map(o=>`<tr><td>№${o.id}</td><td>${escapeText(o.name)}</td><td>${itemsList(o.items)}</td><td>${money(o.price)}</td></tr>`).join('')}</tbody></table></section>`:'')+
 (files.length?`<section class="panel stack"><h2>Файлы</h2>${files.map(id=>{
 const doc=documentTypes[id];
 return `<div class="row list-row doc-row wrap"><div><h3>${doc.name}</h3><small>${doc.description}</small></div><div class="actions">${button(id==='register'?'Скачать CSV':'Скачать документ','download',id)}</div></div>`;
 }).join('')}<small>Демонстрационные документы.</small></section>`:'');
}
function downloadDocument(type){
 const doc=documentTypes[type],batch=batchFor(),orders=ordersOn();
 if(!doc||batch.docStage<2||!(role==='service'||(type==='settlement'?role==='owner':role==='admin')))return;
 const number=doc.prefix+'-'+vendor.toUpperCase()+'-'+company.toUpperCase()+'-'+(day+25)+'11';
 const amounts=settlement(orders,batch),restaurant=restaurants[vendor].name;
 let contents,extension,mime;
 if(type==='register'){
   const fields=[['Номер заказа','Дата поставки','Ресторан','Группа','Получатель','За счёт компании, руб.'],...orders.map(o=>[o.id,days[o.day],restaurant,o.groupId??'',o.name,o.cover])];
   const cell=value=>{const valueText=String(value);return '"'+(/^[=+@\-\t\r\n]/.test(valueText)?"'":"")+valueText.replace(/"/g,'""')+'"'};
   contents='\uFEFF'+fields.map(row=>row.map(cell).join(';')).join('\r\n');
   extension='csv';mime='text/csv;charset=utf-8';
 }else{
   const isSettlement=type==='settlement';
   const details=isSettlement?`Ресторан — ${restaurant}`:`Заказчик — ${companyName()}<br>Ресторан, выполнивший заказ — ${restaurant}`;
   const rows=isSettlement?ledgerRows(amounts):[['Заказов',orders.length],['Порций',orders.reduce((sum,o)=>sum+count(o.items),0)],['Сумма компании',money(amounts.corporate)]];
   contents=`<!doctype html><html lang="ru"><meta charset="utf-8"><title>${doc.name} № ${number}</title><style>body{max-width:760px;margin:54px auto;padding:0 20px;color:#262821;font:16px/1.6 system-ui}h1{color:#223d32}table{width:100%;border-collapse:collapse}th,td{padding:12px;border:1px solid #dbd3c4;text-align:left}small{color:#485c51}</style><main><p>По тарелкам / Демонстрационный документ</p><h1>${doc.name} № ${number}</h1><p>Документ оформил сервис «По тарелкам»<br>${details}<br>Дата поставки — ${days[day]}<br>Адрес — ${companyOffice()}</p><table><tbody>${rows.map(([label,amount])=>`<tr><th scope="row">${label}</th><td>${amount}</td></tr>`).join('')}</tbody></table></main></html>`;
   extension='html';mime='text/html;charset=utf-8';
 }
 const url=URL.createObjectURL(new Blob([contents],{type:mime}));
 const link=document.createElement('a');link.href=url;link.download=number+'.'+extension;
 link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

const pages={staff:{menu:staffMenu,orders:staffOrders,card:staffCard},admin:{limits:adminLimits,people:adminPeople,report:adminReport,docs:documents},owner:{overview:supplierOverview,registry,batches:ownerBatches,publish:ownerMenu,settings:restaurantSettings,claims,reconcile:reconciliation,docs:documents},kitchen:{prep:kitchenPrep,tickets:kitchenTickets},service:{reconcile:reconciliation,registry,agreements,claims,docs:documents}};
function render(){
 const staff=role==='staff';
 roleSelect.value=role==='owner'?restaurantRolePrefix+vendor:role;
 const menu=document.querySelector('#staff-nav'),accounts=document.querySelector('#demo-accounts');
 const controls='<div class="demo-tools"><a class="role-link" href="?role='+role+'&tab='+tab+'&day='+day+'&vendor='+vendor+'&company='+company+'&employee='+encodeURIComponent(employee)+'" target="_blank" rel="noopener">Открыть в новой вкладке</a>'+button('Сбросить демо','reset','','quiet')+'</div>';
 if(menu){menu.hidden=!staff;menu.innerHTML=staff?Object.entries({menu:'Меню',orders:'Мои заказы',card:'Оплата'}).map(([id,label])=>button(label,'tab',id,id===tab?'active':'quiet')).join(''):''}
 if(accounts)accounts.innerHTML=accountControls()+controls;
 app.classList?.toggle('staff-app',staff);
 const body=`<div class="notice" role="status">${notice}</div>${role!=='owner'&&(role==='kitchen'||tab==='docs')?restaurantPicker():''}${pages[role][tab]()}`;
 app.innerHTML=staff?`<section class="staff-page">${body}</section>`:`<div class="layout"><nav aria-label="Разделы кабинета"><small>${role==='owner'?restaurants[vendor].name:roles[role].label}${['owner','kitchen'].includes(role)?' · '+companyName():''}</small>${Object.entries(roles[role].tabs).map(([id,label])=>button(label,'tab',id,id===tab?'active':'')).join('')}</nav><section>${body}</section></div>`;
}
let dirty = false
function save(){dirty=true}
function refresh(snapshot,message){
 data=prepareState(snapshot)
 if(!companyPolicy().people.includes(employee))employee=companyPolicy().people[0]
 if(!selectedGroup())groupMode=null
 if(activeClaim)activeClaim=data.orders.find(o=>o.id===activeClaim.id&&isOwn(o))||null
 notice=message
 render()
}
function mutate(change){
 return connection.update(()=>{
   dirty=false
   change()
   return dirty ? data : null
 },refresh)
}
function act(action,value){
 const i=Number(value),store=currentStore(),b=batchFor(),m=store.menus[day];
 const items=employeeCart();
 notice='';
 switch(action){
  case 'tab':tab=value;editingLimit=null;window.scrollTo(0,0);break;
  case 'day':day=i;groupMode=null;inviteOpen=null;groupPanelOpen=false;break;
  case 'start-group':{
   const group=activeGroup();
   if(role!=='staff'||b.sent||!m.published||!pointSettings().enabled||group&&!group.cancelledAt)return;
   const id=(data.nextGroup??1000)+1;
   data.nextGroup=id;data.groups[groupKey()]={id,minimum:Math.max(pointSettings().minimum,pointSettings().groupMinimum)};
   groupMode=id;groupPanelOpen=true;
   const existing=own();
   if(existing)existing.groupId=id;
   notice=existing?'Ваш заказ включён в сбор. Добавьте заказ коллеги.':'Сбор открыт. Выберите блюда для своего заказа.';break;
  }
  case 'group-panel':groupPanelOpen=!groupPanelOpen;break;
  case 'join-existing':{
   const group=activeGroup(),order=own();
   if(role!=='staff'||b.sent||!m.published||!pointSettings().enabled||!group||group.cancelledAt||group.id!==i||!order)return;
   order.groupId=group.id;groupMode=group.id;groupPanelOpen=true;notice='Ваш заказ включён в сбор.';break;
  }
  case 'jump-menu':{
   const catalog=document.querySelector('#shop-catalog');
   if(catalog){catalog.focus({preventScroll:true});catalog.scrollIntoView({block:'start',behavior:'smooth'})}
   return;
  }
  case 'jump-basket':{
   const basket=document.querySelector('#basket');
   if(basket){basket.focus({preventScroll:true});basket.scrollIntoView({block:'start',behavior:'smooth'})}
   return;
  }
  case 'group-mode':{
   const group=activeGroup();
   if(i&&(b.sent||!m.published||!pointSettings().enabled||!group||group.cancelledAt||group.id!==i))return;
   groupMode=i||null;groupPanelOpen=true;
   if(i)notice='Вы в сборе. Выберите блюда и добавьте свой заказ.';
   break;
  }
  case 'invite':{
   if(activeGroup()?.id!==i)return;
   const href=new URL('?role=staff&tab=menu&company='+company+'&vendor='+vendor+'&day='+day+'&group='+i,location.href).href;
   inviteOpen=i;
   navigator.clipboard?.writeText(href).catch(()=>{});
   break;
  }
  case 'cancel-group':{
   const group=activeGroup();
   if(role!=='owner'||!group||b.sent||groupReady(group)||!window.confirm('Отменить сбор и вернуть участникам доступный лимит?'))return;
   group.cancelledAt=Date.now();
   groupOrders(group).forEach(o=>{o.cancelledAt=group.cancelledAt});notice='Сбор отменён. Лимиты участников восстановлены.';break;
  }
  case 'edit-limit':editingLimit=role==='admin'&&value!==''?companyPolicy().people[i]??null:null;break;
  case 'category':category=i;break;
  case 'restaurant':vendor=restaurantIds[i];category=0;filter='all';groupMode=null;inviteOpen=null;groupPanelOpen=false;dishQuery='';break;
  case 'filter':filter=value;break;
  case 'reset':if(!window.confirm('Сбросить изменения для всех пользователей демо?'))return;data=initial();employee=companyPolicy().people[0];groupMode=null;groupPanelOpen=false;inviteOpen=null;day=1;category=0;filter='all';selectedOrder=null;activeClaim=null;notice='Демо сброшено.';break;
  case 'plus':if(!b.sent&&!own()&&m.published&&m.available[i]&&items[i]<9)employeeCart(true)[i]++;break;
  case 'minus':if(!b.sent&&!own()&&items[i])employeeCart(true)[i]--;break;
  case 'remove-item':if(!b.sent&&!own()&&items[i])employeeCart(true)[i]=0;break;
  case 'card':data.cards[personalKey()]=!hasCard();notice=hasCard()?'Тестовая карта привязана.':'Карта удалена.';break;
  case 'order':{
   if(groupMode&&!selectedGroup()){groupMode=null;notice='Сбор изменился. Проверьте корзину перед оформлением.';render();return}
   const price=total(items),cover=Math.min(price,remaining());
   if(b.sent||own()||!m.published||!pointSettings().enabled||(!selectedGroup()&&price<pointSettings().minimum)||!offeredSlots().length||!price||items.some((q,j)=>q&&!m.available[j])||(price>cover&&!hasCard()))return;
   const id=1+Math.max(100,...data.orders.map(o=>o.id));
   data.orders.push({id,day,vendor,company,groupId:selectedGroup()?.id??null,name:employee,items:[...items],price,cover,unitPrices:items.map((_,j)=>dishes[j].price),slot:offeredSlots().includes(slot)?slot:offeredSlots()[0],checked:[],packed:false,createdAt:Date.now()});employeeCart(true).fill(0);if(selectedGroup())groupPanelOpen=true;notice=selectedGroup()?'Ваш заказ добавлен в группу.':'Заказ оформлен.';break;
  }
  case 'cancel':if(!b.sent&&own()){const order=own();order.cancelledAt=Date.now();notice='Заказ отменён. Лимит восстановлен.'}break;
  case 'availability':if(!b.sent){m.available[i]=!m.available[i];}break;
  case 'publish':if(!b.sent)m.published=!m.published;break;
  case 'send':if(!b.sent&&ordersOn().length&&!groupBlocks(activeGroup())){b.sent=true;b.events.sent=Date.now();notice='Кухня получила свод и именные тикеты.'}break;
  case 'cook':if(b.sent&&!b.cooked){b.cooked=true;b.events.cooked=Date.now();notice='Порции готовы к комплектовке.'}break;
  case 'pack':{
   const o=ordersOn().find(order=>order.id===i);
   if(o&&!o.packed&&b.cooked&&o.items.every((q,j)=>!q||o.checked.includes(j))){o.packed=true;o.packedAt=Date.now();notice='Пакет №'+o.id+' собран.'}break;
  }
  case 'receive':{
   const order=data.orders.find(o=>o.id===i&&isOwn(o));
   if(order&&!order.cancelledAt&&batchFor(order.day,order.vendor,order.company).delivered&&!order.receivedAt){order.receivedAt=Date.now();notice='Получение подтверждено.'}
   break;
  }
  case 'doc-submit':if(role==='owner'&&b.delivered&&b.docStage===0){b.docStage=1;b.events.submitted=Date.now();notice='Реестр принят сервисом на проверку.'}break;
  case 'doc-issue':if(role==='service'&&b.delivered&&b.docStage===1&&!b.dispute){b.ledger=settlement(ordersOn());b.docStage=2;b.events.docIssued=Date.now();notice='Сервис выставил комплект компании.'}break;
  case 'doc-review':if(role==='admin'&&b.docStage===2){b.docStage=3;b.events.docReviewed=Date.now();notice='Комплект принят.'}break;
  case 'payout':if(role==='service'&&b.docStage>=2&&!b.events.paid){b.events.paid=Date.now();notice='Демонстрационная выплата отмечена.'}break;
  case 'clear-orders':orderFilters={date:'all',state:'all',payment:'all',number:'',restaurant:'all'};selectedOrder=null;break;
  case 'view-order':selectedOrder=i||null;break;
  case 'report-period':reportPeriod=value;break;
  case 'claim-filter':claimFilter=value;break;
  case 'open-claim':activeClaim=data.orders.find(o=>o.id===i&&isOwn(o)&&!o.cancelledAt&&batchFor(o.day,o.vendor,o.company).delivered)||null;break;
  case 'close-claim':{
   const c=data.claims.find(claim=>claim.id===i);
   if(role==='service'&&c?.state==='answered'){c.state='closed';notice='Обращение закрыто.'}break;
  }
  case 'reconcile-clear':if(role==='service'&&b.docStage===1&&b.dispute){delete b.dispute;notice='Сверку можно продолжить.'}break;
  case 'open-docs':{
   const [id,d,client]=value.split('-');vendor=id;day=Number(d);if(client){company=client;employee=companyPolicy().people[0]}tab='docs';window.scrollTo(0,0);break;
  }
  case 'export-orders':{
   const rows=registryRows();
   downloadCsv('orders.csv',[['Заказ','Дата','Точка','Компания','Группа','Получатель','Оплата','Сумма','Статус'],...rows.map(o=>[o.id,formatDate(o.day),pointNames[o.vendor],companyName(o.company),o.groupId??'',o.name,orderPayment(o),o.price,status(o)])]);return;
  }
  case 'export-reconcile':downloadCsv('settlements.csv',[['Дата','Точка','Компания','Договор','Оборот','Комиссия','К выплате','Выплачено'],...reportRows().map(r=>[formatDate(r.d),pointNames[r.id],companyName(r.client),contractCode(r.id),r.amounts.gross,r.amounts.fee,r.amounts.payout,r.batch.events.paid?'Да':'Нет'])]);return;
  case 'download':downloadDocument(value);return;
  case 'dispatch':if(b.sent&&!b.dispatched&&ordersOn().length&&ordersOn().every(o=>o.packed)){b.dispatched=true;b.events.dispatched=Date.now();notice='Поставка передана в доставку.'}break;
  case 'deliver':if(b.dispatched&&!b.delivered){b.delivered=true;b.events.delivered=Date.now();notice='Поставка доставлена в офис.'}break;
 }
 if(!viewActions.includes(action))save();render();
 if((action==='order'||action==='join-existing')&&own()?.groupId){
  const summary=document.querySelector('#group-summary');
  summary?.focus({preventScroll:true});summary?.scrollIntoView({block:'start'});
 }
 if(action==='edit-limit'&&editingLimit!==null){const editor=document.querySelector('#employee-limit');editor?.focus({preventScroll:true});editor?.scrollIntoView({block:'nearest'})}
 if(action==='view-order'&&selectedOrder)document.querySelector('#order-detail')?.scrollIntoView({block:'nearest'});
}
const viewActions=['tab','day','category','filter','restaurant','download','clear-orders','view-order','report-period','claim-filter','open-claim','open-docs','export-orders','export-reconcile','group-mode','invite','group-panel','jump-basket','jump-menu','edit-limit'];
function handleAction(e){
 const btn=e.target.closest('button[data-action]');
 if(!btn)return;
 const {action,value}=btn.dataset;
 if(viewActions.includes(action))act(action,value);else mutate(()=>act(action,value));
}
app.addEventListener('click',handleAction);
const header=document.querySelector('.header');
header?.addEventListener('click',handleAction);
app.addEventListener('input',e=>{
 if(e.target.id!=='dish-search')return;
 dishQuery=e.target.value;
 let found=false;
 for(const card of app.querySelectorAll('[data-dish]')){
  const match=dishMatches(card.dataset.dish);card.hidden=!match;found||=match;
 }
 app.querySelector('#dish-empty').hidden=found;
});
function handleAccountChange(e){
 const box=e.target;
 if(box.id==='company-switch'||box.id==='employee-switch'||box.id==='group-teammate'){
  if(box.id==='company-switch'){
   company=box.value;employee=companyPolicy().people[0];groupMode=null;groupPanelOpen=false;
  }else{
   if(box.value==='')return;
   const next=companyPolicy().people[Number(box.value)],group=activeGroup();
   if(!next)return;
   employee=next;
   if(box.id==='group-teammate'||groupPanelOpen&&group&&!group.cancelledAt&&!locked()){
    groupMode=group?.id??null;groupPanelOpen=true;
   }else groupMode=null;
  }
  selectedOrder=null;activeClaim=null;editingLimit=null;inviteOpen=null;dishQuery='';notice='';render();return;
 }
 if(box.id==='employee-limit-mode'){
  const field=document.querySelector('#employee-limit-amount');
  const input=field.querySelector('input');
  field.hidden=box.value!=='fixed';input.disabled=field.hidden;input.required=!field.hidden;
  if(!field.hidden)input.focus();
  return;
 }
 if(box.id==='order-day'){act('day',box.value);return}
 if(box.id==='order-restaurant'){act('restaurant',box.value);return}
 if(box.id==='order-slot'){slot=box.value;return}if(!box.matches('[data-ticket]'))return;
 const ticket=Number(box.dataset.ticket),item=Number(box.dataset.item),checked=box.checked;
 mutate(()=>{
 const o=data.orders.find(order=>order.id===ticket);
 if(!o||o.packed||!batchFor(o.day,o.vendor,o.company).cooked)return;
 o.checked=o.checked.filter(j=>j!==item);if(checked)o.checked.push(item);
 save();const current=app.querySelector('[data-action="pack"][data-value="'+ticket+'"]');if(current)current.disabled=o.items.some((q,j)=>q&&!o.checked.includes(j));
 });
}
app.addEventListener('change',handleAccountChange);
header?.addEventListener('change',handleAccountChange);
app.addEventListener('submit',e=>{
 e.preventDefault();const fields=new FormData(e.target);
 if(e.target.id==='order-search'){
  orderFilters=Object.fromEntries(fields.entries());selectedOrder=null;render();return;
 }
 mutate(()=>{
 const form=e.target.id;
 if(form==='point-settings'&&role==='owner'){
  const open=fields.get('open'),cutoff=fields.get('cutoff'),slots=fields.getAll('slots');
  if(open>=cutoff||!slots.length){notice='Укажите дедлайн после начала приёма и выберите хотя бы один интервал.';document.querySelector('.notice').textContent=notice;return}
  data.locations[vendor]={open,cutoff,slots,minimum:Number(fields.get('minimum')),groupMinimum:Number(fields.get('groupMinimum')??400),enabled:fields.has('enabled')};
  notice='Настройки точки сохранены.';
 }
 if(form==='new-claim'&&role==='staff'){
  const order=data.orders.find(o=>o.id===Number(fields.get('order'))&&isOwn(o)&&!o.cancelledAt);
  const message=fields.get('message').trim();
  if(!order||!message||!batchFor(order.day,order.vendor,order.company).delivered)return;
  data.claims.push({id:1+Math.max(0,...data.claims.map(c=>c.id)),order:order.id,vendor:order.vendor,company:order.company,topic:fields.get('topic'),message,created:Date.now(),state:'open'});
  activeClaim=null;notice='Обращение отправлено.';
 }
 if(form==='claim-reply'&&role==='owner'){
  const c=data.claims.find(claim=>claim.id===Number(fields.get('claim'))&&claim.vendor===vendor&&claim.company===company);
  const reply=fields.get('reply').trim();
  if(c?.state!=='open'||!reply)return;
  c.reply=reply;c.state='answered';notice='Ответ сохранён.';
 }
 if(form==='reconcile-issue'&&['owner','service'].includes(role)){
  const batch=batchFor(),reason=fields.get('reason').trim();
  if(!reason||batch.docStage!==1||batch.dispute)return;
  batch.dispute=reason;notice='Расхождение отмечено.';
 }
 if(form==='employee-limit'){
  const name=fields.get('employee'),mode=fields.get('mode'),raw=fields.get('amount'),amount=Number(raw);
  if(role!=='admin'||fields.get('company')!==company||!companyPolicy().people.includes(name)||!['default','fixed','unlimited'].includes(mode))return;
  if(mode==='fixed'&&(!raw?.trim()||!Number.isInteger(amount)||amount<0||amount>100000)){
   notice='Укажите сумму от 0 до 100 000 ₽.';document.querySelector('.notice').textContent=notice;return;
  }
  const limits=companyPolicy().employeeLimits,k=employeeLimitKey(name);
  if(mode==='default')delete limits[k];
  else limits[k]=mode==='unlimited'?null:amount;
  editingLimit=null;notice='Лимит сотрудника сохранён.';
 }
 if(e.target.id==='policy'&&role==='admin'){companyPolicy().limit=Number(fields.get('limit'));companyPolicy().carry=fields.get('carry')==='yes';notice='Настройки лимита сохранены.'}
 if(e.target.id==='add-person'){const name=fields.get('name').trim();if(!name)return;if(companyPolicy().people.includes(name)){notice='Сотрудник с таким именем уже есть.'}else{companyPolicy().people.push(name);notice='Сотрудник добавлен.'}}
 save();render();
 });
});
render();

async function sync(){
 try {
   await connection.poll(refresh)
   statusBar.textContent='Локальное демо · общие данные · только для тестов'
 } catch {
   statusBar.textContent='Нет связи с сервером. Обновление приостановлено.'
 }
}
sync()
setInterval(sync,3000)
