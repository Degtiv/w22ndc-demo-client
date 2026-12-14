import {partNames,partKey} from './world-models.js';
import {ffaRules} from './ffa-rules.js';

const label=key=>partNames[key]??key;
const stat=raw=>(raw?.m??0)+' мет. · '+(raw?.e??0)+' эл.';
const sec=t=>Number((Math.max(0,t)/60).toFixed(2)).toLocaleString('ru-RU')+' с';
const partLabel=p=>label(partKey(p))+' · '+p.condition+'% · '+p.id;
const tierName={SMALL:'XS / S',MEDIUM:'до M',LARGE:'до L'};
const tiers=Object.keys(tierName);
const supply=['motor-light','cell','wave','cpu','manipulator','manipulator'];
export const extraOrders={
    EXTEND:'Добавить линию',INSTALL_RECYCLER:'Установить секцию утилизации',RECYCLE:'Разобрать деталь',FABRICATE:'Изготовить деталь',
    LOAD_ID:'Взять со склада',LOAD_RAW:'Погрузить сырьё',HANDOFF:'Передать деталь',PASS_RAW:'Передать сырьё',
    PATCH:'Починить корпус',SWAP_CPU:'Заменить процессор',FLARE:'Ловушка',SERVICE:'Обслужить в цехе',
    TOUCH:'Контактный заряд',RELEASE:'Сбросить заряд',SALVO:'Указать точку',PULSE:'Запустить пресс',UNLOAD_RAW:'Сдать сырьё',
    TAKE_ID:'Взять по ID',INTRUSION:'Меняют процессор'
};
export const supplies=new Set(['TAKE_ID','LOAD_ID','LOAD_RAW','HANDOFF','PASS_RAW','SERVICE']);
export function systemRows(state,marker,shop) {
    const data=state.arena?.systems, result=[];
    if(!data)return result;
    if(shop) {
        const s=data.shop, w=state.arena.workshop, occupied=s.lines.filter(l=>l.job).length;
        result.push(['Корпуса',tierName[w.tier]??w.tier],['Занято линий',occupied+' / '+s.lines.length],
            ['Ждут сборки',String(s.waiting)],['Разборка',!s.recycler?'Нет секции':s.working?label(s.working)+' · '+sec(s.ready-data.time):'Свободна'],
            ['Склад сырья',stat(s.raw)]);
        if(s.unique.length)result.push(['Редкие оригиналы',s.unique.map(label).join(', ')]);
        if(w.blocking.length)result.push(['У выезда',w.blocking.join(', ')]);
    }
    const u=data.units[marker?.unitId];
    if(!u)return result;
    result.push(['Связь',marker.unitId]);
    if(u.paint!==state.competitive.team)result.push(['Прежний цвет',u.paint]);
    if(u.maxArmor)result.push(['Броня',u.armor+' / '+u.maxArmor]);
    if(marker.airborne)result.push(['Ловушка',u.flareUntil>data.time?sec(u.flareUntil-data.time):u.flare?'Готова':'Нужен цех']);
    if(u.spentDrop)result.push(['Заряд','Сброшен']);
    if(u.uses>=0)result.push(['Удары пресса',String(u.uses)]);
    if(u.socket)result.push(['Запасной CPU',u.socket+' · '+u.condition+'%']);
    if(u.raw?.m+u.raw?.e>0)result.push(['Сырьё',stat(u.raw)]);
    if(u.task)result.push([extraOrders[u.task]??u.task,sec(u.due-data.time)]);
    if(u.ready>data.time)result.push(['Готовность через',sec(u.ready-data.time)]);
    return result;
}

const node=id=>document.getElementById(id);
const put=(n,v)=>{if(n.textContent!==v)n.textContent=v;};
const make=(tag,txt)=>{const el=document.createElement(tag);if(txt!=null)el.textContent=txt;return el;};
function field(label,id,control,wide=false) {
    const wrap=make('label',label);
    if(wide)wrap.className='wide';
    control.id=id;
    wrap.append(control);node('ffa-options').append(wrap);
    return control;
}
function select(title,id,items,wide=true){
    const c=field(title,id,make('select'),wide);
    for(const [key,value] of items)c.add(new Option(value,key));
    if(!c.length){c.add(new Option('Нет доступных вариантов',''));c.disabled=true;}
    return c;
}
function amount(title,id,max) {
    const el=field(title+' · до '+max,id,make('input'));
    el.type='number';el.min='0';el.max=String(max);el.step='1';el.value='0';el.required=true;
    return el;
}
function issue(message){return {error:message};}
const preview=(type,ids,message)=>({order:{type,partIds:ids},message});
const noSelection=issue('Подходящего предмета или цели нет. Обновите склад или подойдите ближе.');
export function createProduction({active,send,cancel}) {
    const dialog=node('ffa-order'), action=node('ffa-action'), confirm=node('ffa-confirm');
    let session,unitId,read,linesKey,busy=false,lastFailure='';
    const valid=()=>session===active() && !session.observe && session.latest.phase==='RUNNING';
    function paint() {
        if(!dialog.open || busy)return;
        if(!valid()){dialog.close();return;}
        const state=session.latest,{systems,workshop}=state.arena??{};
        if(!systems || unitId&&!systems.units[unitId]){dialog.close();return;}
        const s=systems.shop;
        put(node('ffa-ledger'),unitId?unitId+'  /  '+stat(systems.units[unitId].raw):
            'Корпуса '+tierName[workshop.tier]+'   ·   Склад '+stat(s.raw)+'\n'+workshop.stock.length+
            ' дет.   ·   В очереди '+s.waiting+(workshop.blocking.length?'   ·   Выезд занят':''));
        if(!unitId) {
            const lines=s.lines.map(l=>[l.receipt,'Линия '+l.line+'  /  '+(!l.job?'свободна':
                (extraOrders[l.job]??'Сборка')+' · '+(l.blocked?'освободите выезд':sec(l.ready-systems.time)))]);
            lines.push([s.conversion,'Секция  /  '+(!s.recycler?'не установлена':!s.working?'свободна':
                label(s.working)+' · '+sec(s.ready-systems.time))]);
            const key=JSON.stringify(lines.map(([n])=>n));
            const holder=node('ffa-lines');
            if(key!==linesKey){
                linesKey=key;
                holder.replaceChildren(...lines.map(([receipt],i)=>{
                    const row=make('div');row.append(make('span'));
                    if(receipt!=null){
                        const stop=make('button','Отменить № '+receipt);
                        stop.type='button';stop.onclick=()=>run(()=>cancel(receipt));
                        row.append(stop);
                    }
                    return row;
                }));
            }
            lines.forEach(([,text],i)=>put(holder.children[i].firstChild,text));
        }
        const result=read?.(state)??noSelection, note=node('ffa-preview');
        const ref=node('ffa-part');
        const item=ref?.value&&action.value!=='FABRICATE'?'ID · '+ref.value+'\n':'';
        put(note,item+(lastFailure||result.error||result.message));note.dataset.issue=String(!!lastFailure||!!result.error);
        confirm.disabled=!!result.error||session.sending;
        return result;
    }
    function choose(){
        read=null;lastFailure='';
        node('ffa-options').replaceChildren();
        const type=action.value;
        const state=session.latest;
        const {workshop:w,systems:d}=state.arena;
        const prices=ffaRules.economy;
        const stock=w.stock, minimum=w.requiredPartCondition;
        const current=st=>st.arena.units.find(u=>u.id===unitId);
        const unit=current(state);
        const needPart=(id,st)=>st.arena.workshop.stock.find(x=>x.part.id===id);
        put(confirm,extraOrders[type]??'Выполнить');
        if(type==='EXTEND'||type==='INSTALL_RECYCLER'){
            const line=type==='EXTEND';
            const need=[...supply,line?'conveyor-components':'tool'];
            const selects=need.map((key,i)=>{
                const candidates=stock.filter(x=>x.kind===key&&x.part.condition>=minimum)
                    .sort((a,b)=>a.part.condition-b.part.condition)
                    .map(x=>[x.part.id,x.part.condition+'% · '+x.part.id]);
                const sel=select((i+1)+' · '+label(key),'ffa-slot-'+i,candidates,false);
                if(candidates.length>1&&i===5)sel.selectedIndex=1;
                return sel;
            });
            read=st=>{
                const shop=st.arena.systems.shop;
                if(line && st.arena.workshop.tier==='SMALL')return issue('Доставьте исправные детали конвейера для уровня M. Для линии понадобится ещё один комплект этих деталей.');
                if(line && shop.lines.length>=5)return issue('Все пять линий уже установлены.');
                if(!line&&shop.recycler)return issue('Секция уже установлена. Выберите разборку или изготовление.');
                const ids=selects.map(s=>s.value);
                const missing=need.filter((key,i)=>!needPart(ids[i],st)||ids.indexOf(ids[i])!==i);
                if(missing.length)return issue('Не хватает разных деталей от '+minimum+'% · '+missing.map(label).join(', '));
                return preview(type,ids,'Семь выбранных ID уйдут со склада. Монтаж займёт '+(line?'24 с. Выезд остаётся общим.':'18 с. Дальше секция работает отдельно от линий сборки.'));
            };
        } else if(type==='RECYCLE'||type==='FABRICATE'){
            const makeNew=type==='FABRICATE';
            const keys=Object.keys(prices);
            const part=select(makeNew?'Деталь для изготовления':'Деталь для разборки','ffa-part',
                makeNew?keys.map(k=>[k,label(k)]):[...stock].sort((a,b)=>a.part.condition-b.part.condition).map(x=>[x.part.id,partLabel(x.part)]));
            read=st=>{
                const s=st.arena.systems.shop;
                const rec=makeNew?null:needPart(part.value,st);
                if(!makeNew&&!rec)return issue('На складе нет этой детали.');
                const key=makeNew?part.value:rec.kind,p=prices[key];
                if(!p)return noSelection;
                const summary=(makeNew?'Расход '+stat(p):'Возврат '+stat(rec.recovery)+'\nНовая деталь стоит '+stat(p))+
                    '   ·   '+sec(makeNew?p.make:p.cut)+(p.unique?'\nРедкий оригинал даёт право на одно восстановление.':'');
                let why=!s.recycler?'Сначала установите секцию.':s.working?'Секция занята.':null;
                if(!why&&makeNew){
                    if(p.tier>tiers.indexOf(st.arena.workshop.tier))why='Нужен цех '+tierName[tiers[p.tier]]+'.';
                    else if(p.unique&&!s.unique.includes(key))why='Нет оригинала этого типа.';
                    else if(s.raw.m<p.m||s.raw.e<p.e)why='Не хватает '+stat({m:Math.max(p.m-s.raw.m,0),e:Math.max(p.e-s.raw.e,0)});
                }
                return why?issue(summary+'\n'+why):preview(type,[part.value],summary);
            };
        } else if(type==='TAKE_ID'){
            const piles=state.piles.filter(p=>p.contents?.length).sort((a,b)=>Number(b.canInteract)-Number(a.canInteract));
            const pile=select('Осмотренная куча','ffa-pile',piles.map(p=>[p.id,'Куча '+p.id+' · '+p.count+' дет.']));
            const part=select('Забрать конкретную деталь','ffa-part',[]);
            function reload(){
                const options=piles.find(p=>p.id===Number(pile.value))?.contents??[];
                part.replaceChildren(...options.map(p=>new Option(partLabel(p),p.id)));
                part.disabled=!options.length;
            }
            pile.onchange=reload;reload();
            read=st=>{
                const source=st.piles.find(p=>p.id===Number(pile.value));
                if(!source || !part.value)return issue('Осмотрите кучу, чтобы увидеть ID деталей.');
                if(!source.contents?.some(p=>p.id===part.value))return issue('Деталь перемещена. Осмотрите кучу ещё раз.');
                return {order:{unitId,type:'TAKE',pileId:source.id,partIds:[part.value]},
                    message:'Нужны свободный захват и разворот к куче. Громоздкую деталь берут только сверху.'};
            };
        } else {
            const pass=type==='PASS_RAW'||type==='HANDOFF';
            const sorted=state.arena.units.filter(u=>u.id!==unit.id)
                .map(u=>[u.id,Math.hypot(u.position.x-unit.position.x,u.position.y-unit.position.y)]).sort((a,b)=>a[1]-b[1]);
            const dest=pass?select('Свой дрон рядом','ffa-destination',sorted.map(([id,m])=>[id,id+' · '+m.toFixed(1)+' м'])):null;
            const source=pass?d.units[unit.id].raw:d.shop.raw;
            const order=()=>({unitId,type,...(dest?{targetUnitId:dest.value}:{})});
            if(type==='PASS_RAW'||type==='LOAD_RAW'){
                const m=amount('Металл','ffa-metal',source.m),e=amount('Электроника','ffa-electronics',source.e);
                read=st=>{
                    const {shop,units}=st.arena.systems;
                    const stock=pass?units[unit.id].raw:shop.raw;
                    const metal=Number(m.value),electronics=Number(e.value);
                    if(dest&&!units[dest.value])return noSelection;
                    if(![metal,electronics].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000)||!(metal+electronics))
                        return issue('Укажите целое количество. Одна единица весит 10 г.');
                    if(metal>stock.m||electronics>stock.e)return issue('Доступно '+stat(stock));
                    return {order:{...order(),metal,electronics},message:'Масса '+((metal+electronics)/100).toLocaleString('ru-RU')+
                        ' кг. Без манипулятора дрон с мультитулом вмещает до 6 кг сырья.'};
                };
            } else {
                const service=type==='SERVICE';
                const parts=pass?unit.cargo:stock.filter(x=>!service || x.kind==='drop' && x.part.condition>=minimum).map(x=>x.part);
                const choices=parts.map(p=>[p.id,partLabel(p)]);
                if(service)choices.unshift(['','Только перезарядить ловушку']);
                const part=select(pass?'Из кузова':'Со склада','ffa-part',choices);
                read=st=>{
                    const id=part.value, data=st.arena.systems;
                    if(dest&&!data.units[dest.value])return noSelection;
                    if(id && !(pass?current(st).cargo.some(p=>p.id===id):needPart(id,st)))return issue('Эта деталь уже перемещена.');
                    if(!id&&!service)return noSelection;
                    if(service && !id && data.units[unit.id].flare)return issue('Ловушка заряжена. Для замены сброшенного заряда выберите его ID.');
                    return {order:{...order(),...(id?{partIds:[id]}:{})},message:service?
                        'У цеха · 4 с. Ловушка не занимает места. Новый сбрасываемый заряд берётся со склада.':
                        (pass?'Подведите дроны друг к другу.':'Подведите дрон к цеху.')+' Исправный процессор можно установить в свободное гнездо шагающего XS.'};
                };
            }
        }
        paint();
    }
    async function run(fn){
        if(!valid()||busy||session.sending)return;
        busy=true;
        const owner=session;
        confirm.disabled=true;
        try{
            await fn();
            if(session===owner)dialog.close();
        }catch(e){
            if(session===owner)lastFailure=e.message;
        }finally{
            busy=false;paint();
        }
    }
    action.onchange=choose;
    node('ffa-options').oninput=()=>{lastFailure='';paint();};
    node('ffa-options').onchange=paint;
    node('ffa-close').onclick=()=>dialog.close();
    node('ffa-command-form').onsubmit=e=>{
        e.preventDefault();
        lastFailure='';const result=paint();
        if(result?.order)void run(()=>send(result.order));
    };
    return {
        update:paint,
        close(){dialog.close();},
        open(id,type){
            session=active();unitId=id;
            if(!valid() || !session.latest.arena?.systems || busy)return;
            const {systems,units}=session.latest.arena;
            const unit=units.find(u=>u.id===id);
            if(id&&!unit)return;
            const choices=unit?[...supplies].filter(k=>unit.orders.includes(k==='TAKE_ID'?'TAKE':k)):
                systems.shop.recycler?['RECYCLE','FABRICATE','EXTEND']:['INSTALL_RECYCLER','EXTEND','FABRICATE','RECYCLE'];
            if(!choices.length)return;
            action.replaceChildren(...choices.map(k=>new Option(extraOrders[k],k)));
            if(type&&choices.includes(type))action.value=type;
            put(node('ffa-title'),unit?'Снабжение дрона':'Цех и склад');
            linesKey=null;node('ffa-lines').replaceChildren();
            dialog.showModal();choose();dialog.scrollTop=0;
        }
    };
}
