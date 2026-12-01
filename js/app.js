import{load,save,empty}from './storage.js';import{day,id}from './utils.js';import{dashboard,schedule}from './modules/dashboard.js';import{medication}from './modules/medication.js';import{symptoms}from './modules/symptoms.js';import{statistics}from './modules/statistics.js';import{settings}from './modules/settings.js';let data=load();const app=document.querySelector('#app'),pages={dashboard,medication,symptoms,statistics,settings};function render(){const page=location.hash.slice(1);const current=Object.hasOwn(pages,page)?page:'dashboard';document.querySelector('#home').hidden=current!=='dashboard';app.innerHTML=pages[current](data);document.querySelectorAll('nav a').forEach(a=>{if(a.hash==='#'+current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})}function commit(next){if(save(next)){data=next;render()}}window.addEventListener('hashchange',render);app.addEventListener('submit',e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));if(e.target.id==='med-form'){const times=[...new Set(f.times.split(/[,，]/).map(x=>x.trim()))];if(times.some(x=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(x))||f.end&&f.end<f.start){alert('請確認時間格式與日期');return}const m={id:f.id||id(),name:f.name.trim(),dose:f.dose.trim(),times,start:f.start,end:f.end};if(!m.name||!m.dose)return;commit({...data,medications:[...data.medications.filter(x=>x.id!==m.id),m]})}else if(e.target.id==='sym-form'){if(!f.type.trim())return;commit({...data,symptoms:[...data.symptoms,{id:id(),type:f.type.trim(),severity:Number(f.severity),notes:f.notes,recordedAt:new Date().toISOString()}]})}});app.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const k=b.dataset.key;switch(b.dataset.action){case'toggle':{const item=schedule(data).find(x=>x.key===k);if(!item)return;commit({...data,logs:data.logs.some(l=>l.key===k)?data.logs.filter(l=>l.key!==k):[...data.logs,{key:k,date:day(),medicationId:item.m.id,name:item.m.name,dose:item.m.dose,time:item.time,takenAt:new Date().toISOString()}]});break}case'edit':{const m=data.medications.find(x=>x.id===k),f=document.querySelector('#med-form');if(!m)return;for(const field of ['id','name','dose','start','end'])f.elements[field].value=m[field];f.elements.times.value=m.times.join(', ');f.scrollIntoView({behavior:'smooth'});break}case'delete-med':if(confirm('刪除藥物？歷史服藥紀錄會保留。'))commit({...data,medications:data.medications.filter(x=>x.id!==k)});break;case'delete-sym':if(confirm('刪除此症狀紀錄？'))commit({...data,symptoms:data.symptoms.filter(x=>x.id!==k)});break;case'clear':if(confirm('確定永久清除所有資料？'))commit(empty());break;case'export':{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='meditrack-'+day()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break}}});render();const notified=new Set();setInterval(()=>{const now=new Date(),time=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');const due=schedule(data).filter(x=>x.time===time&&!notified.has(x.key)&&!data.logs.some(l=>l.key===x.key));if(due.length){due.forEach(x=>notified.add(x.key));alert('用藥時間提醒：'+due.map(x=>x.m.name).join('、')+'。請依醫囑服用。')}},15000);if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(console.error);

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
