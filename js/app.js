import{load,save,empty}from './storage.js';import{day,id}from './utils.js';import{dashboard,schedule}from './modules/dashboard.js';import{medication}from './modules/medication.js';import{symptoms}from './modules/symptoms.js';import{statistics}from './modules/statistics.js';import{settings}from './modules/settings.js';let data=load();const app=document.querySelector('#app'),pages={dashboard,medication,symptoms,statistics,settings};function render(){const page=location.hash.slice(1);const current=Object.hasOwn(pages,page)?page:'dashboard';document.querySelector('#home').hidden=current!=='dashboard';document.querySelector('#history-panel').hidden=!['dashboard','statistics'].includes(current);app.innerHTML=current==='dashboard'?'':pages[current](data);document.querySelectorAll('nav a').forEach(a=>{if(a.hash==='#'+current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})}function commit(next){if(save(next)){data=next;render();renderMeds();return true}return false}window.addEventListener('hashchange',()=>{render();renderMeds()});app.addEventListener('submit',e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));if(e.target.id==='med-form'){const times=[...new Set(f.times.split(/[,，]/).map(x=>x.trim()))];if(times.some(x=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(x))||f.end&&f.end<f.start){alert('請確認時間格式與日期');return}const m={id:f.id||id(),name:f.name.trim(),dose:f.dose.trim(),times,start:f.start,end:f.end};if(!m.name||!m.dose)return;commit({...data,medications:[...data.medications.filter(x=>x.id!==m.id),m]})}else if(e.target.id==='sym-form'){if(!f.type.trim())return;commit({...data,symptoms:[...data.symptoms,{id:id(),type:f.type.trim(),severity:Number(f.severity),notes:f.notes,recordedAt:new Date().toISOString()}]})}});app.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const k=b.dataset.key;switch(b.dataset.action){case'toggle':{const item=schedule(data).find(x=>x.key===k);if(!item)return;commit({...data,logs:data.logs.some(l=>l.key===k)?data.logs.filter(l=>l.key!==k):[...data.logs,{key:k,date:day(),medicationId:item.m.id,name:item.m.name,dose:item.m.dose,time:item.time,takenAt:new Date().toISOString()}]});break}case'edit':{const m=data.medications.find(x=>x.id===k),f=document.querySelector('#med-form');if(!m)return;for(const field of ['id','name','dose','start','end'])f.elements[field].value=m[field];f.elements.times.value=m.times.join(', ');f.scrollIntoView({behavior:'smooth'});break}case'delete-med':if(confirm('刪除藥物？歷史服藥紀錄會保留。'))commit({...data,medications:data.medications.filter(x=>x.id!==k)});break;case'delete-sym':if(confirm('刪除此症狀紀錄？'))commit({...data,symptoms:data.symptoms.filter(x=>x.id!==k)});break;case'clear':if(confirm('確定永久清除所有資料？')){if(save(empty())){data=empty();try{localStorage.removeItem('medHistory');localStorage.removeItem('medLastDate')}catch{}render();renderMeds()}}break;case'export':{const url=URL.createObjectURL(new Blob([JSON.stringify({...data,medHistory:loadHistory()},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='meditrack-'+day()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break}}});render();const notified=new Set();setInterval(()=>{const now=new Date(),time=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');const due=schedule(data).filter(x=>x.time===time&&!notified.has(x.key)&&!data.logs.some(l=>l.key===x.key));if(due.length){due.forEach(x=>notified.add(x.key));alert('用藥時間提醒：'+due.map(x=>x.m.name).join('、')+'。請依醫囑服用。')}},15000);if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(console.error);

// OpenFDA drug label lookup. No API key is embedded.
const fdaForm = document.querySelector('#fda-form');
const fdaInput = document.querySelector('#drug-name');
const fdaButton = document.querySelector('#fda-submit');
const fdaStatus = document.querySelector('#fda-status');
const fdaResult = document.querySelector('#fda-result');
const setText = (selector, value) => {
    document.querySelector(selector).textContent = value;
};
function labelText(value) {
    return Array.isArray(value) ? value.filter(v => typeof v === 'string').join('\n\n').trim() : typeof value === 'string' ? value.trim() : '';
}
function truncate(text, limit = 300) {
    const chars = Array.from(text);
    return chars.length > limit ? chars.slice(0, limit).join('') + '...' : text;
}
fdaForm.addEventListener('submit', async event => {
    event.preventDefault();
    const name = fdaInput.value.trim();
    fdaResult.hidden = true;
    fdaStatus.dataset.error = 'false';
    if (!name) {
        fdaStatus.textContent = '請輸入藥品英文名稱。';
        return;
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9 .'+()&/-]*$/.test(name)) {
        fdaStatus.dataset.error = 'true';
        fdaStatus.textContent = '請使用英文藥品名稱，避免輸入個人資訊。';
        return;
    }
    fdaButton.disabled = true;
    fdaButton.textContent = '查詢中...';
    fdaStatus.textContent = '查詢中...';
    fdaForm.setAttribute('aria-busy', 'true');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
        const url = new URL('https://api.fda.gov/drug/label.json');
        url.searchParams.set('search', 'openfda.brand_name:"' + name + '"');
        url.searchParams.set('limit', '1');
        const response = await fetch(url, {signal: controller.signal, cache: 'no-store'});
        if (response.status === 404) {
            throw new Error('查無此藥品，請確認英文商品名稱或嘗試其他拼法。');
        }
        if (response.status === 429) {
            throw new Error('查詢次數過多，請稍後再試。');
        }
        if (!response.ok) {
            throw new Error('OpenFDA 暫時無法提供資料（HTTP ' + response.status + '），請稍後再試。');
        }
        const json = await response.json();
        const drug = json.results?.[0];
        if (!drug) throw new Error('查無此藥品的標示資料。');
        const indications = labelText(drug.indications_and_usage) || '此筆資料未提供適應症欄位。';
        const warnings = labelText(drug.warnings) || labelText(drug.warnings_and_cautions) || '此筆資料未提供警語欄位，不代表沒有風險。';
        setText('#fda-brand', labelText(drug.openfda?.brand_name) || name);
        setText('#fda-product', [labelText(drug.openfda?.generic_name), labelText(drug.openfda?.manufacturer_name)].filter(Boolean).join(' · ') || '產品識別資料未提供');
        setText('#fda-indications', truncate(indications));
        setText('#fda-warnings', truncate(warnings));
        setText('#fda-full-indications', indications);
        setText('#fda-full-warnings', warnings);
        setText('#fda-extra', [labelText(drug.boxed_warning), labelText(drug.contraindications)].filter(Boolean).join('\n\n') || '此筆資料未提供上述欄位，不代表沒有風險。');
        document.querySelector('#fda-source').href = url.href;
        fdaResult.hidden = false;
        fdaStatus.textContent = '查詢完成：顯示第一筆符合的藥品標示。';
    } catch (error) {
        fdaStatus.dataset.error = 'true';
        fdaStatus.textContent = error.name === 'AbortError' ? '查詢逾時，請確認網路連線後再試。' : error instanceof TypeError || error instanceof SyntaxError ? '網路或資料格式異常，請稍後重新查詢。' : error.message || '查詢失敗，請稍後再試。';
    } finally {
        clearTimeout(timer);
        fdaButton.disabled = false;
        fdaButton.textContent = '查詢';
        fdaForm.removeAttribute('aria-busy');
    }
});


// v1.2: Daily medication state. Reuse the original storage and dated logs,
// so the homepage and existing medication management never diverge.
const HISTORY_KEY = 'medHistory';
const LAST_DATE_KEY = 'medLastDate';
const periods = {'08:00':'早','12:00':'中','18:00':'晚','22:00':'睡前'};
const quickForm = document.querySelector('#quick-med-form');
const quickList = document.querySelector('#quick-med-list');
const feedback = document.querySelector('#med-feedback');
let historyChart = null;
let activeLocalDate = new Date().toLocaleDateString();

function loadMeds() {
    return schedule(data, day()).map(item => ({
        ...item, taken: data.logs.some(log => log.key === item.key)
    }));
}

function saveMeds(next) {
    return commit(next);
}

function loadHistory() {
    try {
        const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
        return Array.isArray(parsed) ? parsed.filter(item =>
            item && /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
            Number.isFinite(item.percentage) &&
            item.percentage >= 0 && item.percentage <= 100
        ) : [];
    } catch { return []; }
}

function updateHistory(percentage) {
    const date = day();
    const history = loadHistory().filter(item => item.date !== date);
    history.push({date, percentage});
    history.sort((a,b) => a.date.localeCompare(b.date));
    try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
        localStorage.setItem(LAST_DATE_KEY, new Date().toLocaleDateString());
    } catch {
        feedback.textContent = '歷史紀錄無法儲存，請檢查瀏覽器空間。';
    }
}

function checkDate() {
    const today = new Date().toLocaleDateString();
    let previous;
    try { previous = localStorage.getItem(LAST_DATE_KEY); } catch {}
    if (activeLocalDate !== today || (previous && previous !== today)) {
        activeLocalDate = today;
        // Logs include YYYY-MM-DD in their key. Yesterday's records are kept,
        // but cannot mark today's scheduled doses as taken.
        render();
        renderMeds();
    }
}

function renderMeds() {
    const meds = loadMeds();
    const done = meds.filter(m => m.taken).length;
    const percentage = meds.length ? Math.round(done / meds.length * 100) : 0;
    document.querySelector('#med-progress-text').textContent =
        '已完成 ' + done + ' / ' + meds.length + ' 劑，' + percentage + '%';
    document.querySelector('#med-progress').value = percentage;
    quickList.replaceChildren();
    if (!meds.length) {
        const p = document.createElement('p');
        p.className = 'muted';
        p.textContent = '今日尚無藥物，請使用上方表單新增。';
        quickList.append(p);
    }
    for (const item of meds) {
        const card = document.createElement('div');
        card.className = 'quick-med' + (item.taken ? ' is-taken' : '');
        const info = document.createElement('div');
        info.className = 'quick-med-info';
        const name = document.createElement('strong');
        name.textContent = item.m.name;
        const detail = document.createElement('p');
        detail.textContent = item.m.dose + ' · ' + (periods[item.time] || item.time) + ' (' + item.time + ')';
        info.append(name, detail);
        const actions = document.createElement('div');
        actions.className = 'quick-med-actions';
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = item.taken ? 'taken' : '';
        toggle.textContent = item.taken ? '✓ 已服用 · 取消' : '已服用';
        toggle.setAttribute('aria-pressed', String(item.taken));
        toggle.addEventListener('click', () => toggleMed(item.key));
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'delete-quick';
        remove.textContent = '刪除';
        remove.setAttribute('aria-label', '刪除 ' + item.m.name + ' ' + item.time + ' 時段');
        remove.addEventListener('click', () => deleteMed(item.key));
        actions.append(toggle, remove);
        card.append(info, actions);
        quickList.append(card);
    }
    updateHistory(percentage);
    renderHistoryChart();
}

function toggleMed(key) {
    checkDate();
    const item = loadMeds().find(m => m.key === key);
    if (!item) return;
    const logs = item.taken ? data.logs.filter(log => log.key !== key) :
        [...data.logs, {key, date: day(), medicationId: item.m.id,
            name: item.m.name, dose: item.m.dose, time: item.time,
            takenAt: new Date().toISOString()}];
    if (saveMeds({...data, logs})) feedback.textContent =
        item.taken ? '已取消打卡。' : '已記錄服用。';
}

function deleteMed(key) {
    checkDate();
    const item = loadMeds().find(m => m.key === key);
    if (!item || !confirm('確定刪除此藥物的服用時段？歷史服藥紀錄會保留。')) return;
    const medications = data.medications.flatMap(m => {
        if (m.id !== item.m.id) return [m];
        const times = m.times.filter(time => time !== item.time);
        return times.length ? [{...m, times}] : [];
    });
    if (saveMeds({...data, medications})) feedback.textContent = '已刪除服用時段。';
}

quickForm.addEventListener('submit', event => {
    event.preventDefault();
    checkDate();
    const f = Object.fromEntries(new FormData(quickForm));
    const name = f.name.trim(), dose = f.dose.trim();
    if (!name || !dose || !Object.hasOwn(periods, f.period)) {
        feedback.textContent = '請填寫藥物名稱、劑量與服用時段。';
        return;
    }
    const medication = {id: id(), name, dose, times:[f.period], start:day(), end:''};
    if (saveMeds({...data, medications:[...data.medications, medication]})) {
        quickForm.reset();
        feedback.textContent = '已新增藥物並儲存。';
    }
});

function lastSevenDays() {
    const history = new Map(loadHistory().map(item => [item.date,item.percentage]));
    const sample = [75,100,80,90,100,85];
    return Array.from({length:7}, (_,i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6-i));
        const date = day(d);
        const simulated = i !== 6 && !history.has(date);
        const meds = i === 6 ? loadMeds() : null;
        const percentage = i === 6 ? (meds.length ? Math.round(meds.filter(m=>m.taken).length / meds.length * 100) : 0) :
            simulated ? sample[i] : history.get(date);
        return {date, percentage, simulated};
    });
}

function renderHistoryChart() {
    const days = lastSevenDays();
    const values = document.querySelector('#history-values');
    values.replaceChildren();
    for (const [i,item] of days.entries()) {
        const cell = document.createElement('div');
        cell.className = 'history-day' + (item.simulated?' demo':'') + (i===6?' today':'');
        const label = document.createElement('span');
        label.textContent = item.date.slice(5).replace('-','/');
        const percent = document.createElement('strong');
        percent.textContent = item.percentage + '%';
        const tag = document.createElement('small');
        tag.textContent = i===6?'今天':item.simulated?'模擬':'實際';
        cell.append(label,percent,tag);
        values.append(cell);
    }
    const fallback = document.querySelector('#chart-fallback');
    const wrap = document.querySelector('#chart-wrap');
    if (typeof window.Chart !== 'function') {
        fallback.hidden = false;
        wrap.hidden = true;
        return;
    }
    try {
        fallback.hidden = true;
        wrap.hidden = false;
        const labels = days.map(item => item.date.slice(5).replace('-','/'));
        const dataset = {
            label:'服藥達成率',
            data:days.map(item=>item.percentage),
            backgroundColor:days.map(item=>item.simulated?'#a7f3d0':'#10B981'),
            borderColor:days.map(item=>item.simulated?'#047857':'#10B981'),
            borderWidth:1, borderRadius:6, maxBarThickness:52
        };
        if (historyChart) {
            historyChart.data.labels = labels;
            historyChart.data.datasets[0] = dataset;
            historyChart.update();
        } else {
            historyChart = new window.Chart(document.querySelector('#med-history-chart'), {
                type:'bar', data:{labels,datasets:[dataset]},
                options:{responsive:true,maintainAspectRatio:false,
                    scales:{y:{min:0,max:100,ticks:{stepSize:25,callback:value=>value+'%'}},x:{grid:{display:false}}},
                    plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>ctx.raw+'%'+(lastSevenDays()[ctx.dataIndex].simulated?'（模擬）':'（實際）')}}}
                }
            });
        }
    } catch (error) {
        console.warn('Chart rendering failed',error);
        fallback.hidden = false;
        wrap.hidden = true;
    }
}
renderMeds();
setInterval(checkDate, 15000);
window.addEventListener('focus',checkDate);
window.addEventListener('load',renderHistoryChart);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDate()});
window.addEventListener('storage',event=>{
    if(event.key==='meditrack-v1'||event.key===null){
        data=load();render();renderMeds();
    }
});
