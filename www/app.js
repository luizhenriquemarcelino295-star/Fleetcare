const cfg = window.FLEETCARE_CONFIG || {};
const configured = cfg.supabaseUrl && cfg.supabaseAnonKey &&
  !cfg.supabaseUrl.includes("COLE_AQUI") && !cfg.supabaseAnonKey.includes("COLE_AQUI");
const db = configured && window.supabase ? window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey) : null;
let currentUser = null, profile = null;
const state = { orders: [], vehicles: [], parts: [], profiles: [] };
const $ = id => document.getElementById(id);
const say = (id,msg) => $(id).textContent = msg || "";
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&quot;","'":"&#39;"}[c]));
const num = v => { const n=Number(v); return Number.isFinite(n)?n:0; };
const brl = v => num(v).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const fmtN = v => { const n=num(v); return n%1?n.toLocaleString("pt-BR",{maximumFractionDigits:2}):n.toLocaleString("pt-BR"); };
const fmtKm = v => num(v).toLocaleString("pt-BR")+" km";
const fmtD = iso => new Date(iso).toLocaleDateString("pt-BR");
const kmOrNull = v => v===""||v==null?null:num(v);
const STATUSES = [
  {v:"aberta",label:"Aberta",chip:"neutral",next:{to:"em_manutencao",label:"Iniciar manutenção"}},
  {v:"em_manutencao",label:"Em manutenção",chip:"blue",next:{to:"aguardando_aprovacao",label:"P/ aprovação"}},
  {v:"aguardando_aprovacao",label:"Aguardando aprovação",chip:"warn",next:{to:"concluida",label:"Concluir"}},
  {v:"concluida",label:"Concluída",chip:"good",next:{to:"liberada",label:"Liberar veículo"}},
  {v:"liberada",label:"Liberada",chip:"neutral",next:null}
];
const STATUS = Object.fromEntries(STATUSES.map(s=>[s.v,s]));
const TYPES = [["preventiva","Preventiva"],["corretiva","Corretiva"],["eletrica","Elétrica"],["hidraulica","Hidráulica"],["revisao","Revisão"],["outros","Outros"]];
const TYPE = Object.fromEntries(TYPES);
const SERVICES = [["troca_oleo","Troca de óleo"],["troca_pneu","Troca de pneu"],["freios","Freios"],["revisao","Revisão geral"],["eletrica","Elétrica"],["suspensao","Suspensão"],["ar_condicionado","Ar-condicionado"],["outros","Outros"]];
const SERVICE = Object.fromEntries(SERVICES);
const PRIORITIES = [["normal","Normal"],["alta","Alta"],["urgente","Urgente"]];
const PRIORITY_CHIP = {normal:"neutral",alta:"warn",urgente:"crit"};
const PRIORITY_LABEL = Object.fromEntries(PRIORITIES);
const VSTATUS = [["liberado","Liberado"],["restricao","Com restrição"]];
const VSTATUS_LABEL = {liberado:"Liberado",restricao:"Com restrição",ativo:"Liberado",manutencao:"Com restrição",inativo:"Inativo"};
function requireDb(){if(!db) throw new Error("Configure a URL e a chave anon do Supabase no arquivo www/config.js antes de usar.");}
function friendlyDbError(err){
  if(err&&(err.code==="PGRST205"||/Could not find the table|schema cache/i.test(err.message||"")))
    return new Error("Banco de dados não configurado: abra o SQL Editor no painel do Supabase e execute o arquivo supabase/schema.sql. Depois recarregue o app.");
  return err;
}

async function loadAll(){
  const [o,v,p,pr] = await Promise.all([
    db.from("work_orders").select("*, vehicles(plate,model,odometer_km)").order("created_at",{ascending:false}),
    db.from("vehicles").select("*").order("created_at",{ascending:false}),
    db.from("parts").select("*").order("name"),
    db.from("profiles").select("id,full_name,role").order("full_name")
  ]);
  if(o.error) throw friendlyDbError(o.error); if(v.error) throw friendlyDbError(v.error); if(p.error) throw friendlyDbError(p.error);
  state.orders=o.data||[]; state.vehicles=v.data||[]; state.parts=p.data||[];
  state.profiles=pr.error?[]:(pr.data||[]);
}

function render(){
  $("vehiclesCount").textContent=state.vehicles.length;
  $("openCount").textContent=state.orders.filter(x=>!["concluida","liberada"].includes(x.status)).length;
  $("maintenanceCount").textContent=state.orders.filter(x=>x.status==="em_manutencao").length;
  renderOrders(); renderVehicles(); renderStock(); renderBI();
}

function renderOrders(){
  const el=$("ordersList");
  el.innerHTML=state.orders.length?state.orders.map(o=>{
    const st=STATUS[o.status]||STATUSES[0];
    const vehicle=o.vehicles?`${esc(o.vehicles.plate)} · ${esc(o.vehicles.model)}`:"Veículo";
    const assigned=state.profiles.find(p=>p.id===o.assigned_to)?.full_name;
    const cost=num(o.actual_cost)>0?`<span class="cost">Realizado: ${brl(o.actual_cost)}</span>`:num(o.estimated_cost)>0?`<span class="cost">Estimado: ${brl(o.estimated_cost)}</span>`:"";
    const km=o.current_km!=null||o.next_km!=null?`<span class="cost">${o.current_km!=null?"Km "+esc(fmtKm(o.current_km)):""}${o.next_km!=null?" · próx. "+esc(fmtKm(o.next_km)):""}</span>`:"";
    const flow=st.next?`<button class="btn-mini flow" data-flow="${o.id}|${st.next.to}">${st.next.label}</button>`:"";
    return `<div class="item"><div class="body"><b>OS #${o.id} · ${vehicle}</b>
    <small>${esc(o.description)}${assigned?` · Resp.: ${esc(assigned)}`:""} · ${fmtD(o.created_at)}</small>
    <div class="item-meta"><span class="badge">${esc(SERVICE[o.service]||"Outros")}</span><span class="badge">${esc(TYPE[o.type]||"Outros")}</span>
    <span class="chip ${st.chip}"><i></i>${st.label}</span>
    ${o.priority!=="normal"?`<span class="chip ${PRIORITY_CHIP[o.priority]}"><i></i>${PRIORITY_LABEL[o.priority]||esc(o.priority)}</span>`:""}
    ${km}${cost}</div>
    ${o.mechanic_notes?`<small>Notas: ${esc(o.mechanic_notes)}</small>`:""}</div>
    <div class="item-actions">${flow}<button class="btn-mini" data-edit-os="${o.id}">Editar</button></div></div>`;
  }).join(""):'<div class="empty">Nenhuma ordem de serviço.</div>';
}
function vehicleCard(x,btnId){
  const restricted=x.status==="restricao"||x.status==="manutencao"||x.status==="inativo";
  return `<div class="item"><div class="body"><b>${esc(x.plate)} · ${esc(x.model)}</b>
  <small>${esc(x.brand||"—")}${x.year?" · "+esc(x.year):""} · ${esc(fmtKm(x.odometer_km))}</small></div>
  <div class="item-actions"><span class="chip ${restricted?"crit":"good"}"><i></i>${esc(VSTATUS_LABEL[x.status]||"Liberado")}</span>
  <button class="btn-mini" data-${btnId}="${x.id}">Editar</button></div></div>`;
}
function renderVehicles(){
  const free=state.vehicles.filter(v=>v.status!=="restricao"&&v.status!=="manutencao"&&v.status!=="inativo");
  const restricted=state.vehicles.filter(v=>v.status==="restricao"||v.status==="manutencao"||v.status==="inativo");
  $("vehiclesListFree").innerHTML=free.length?free.map(v=>vehicleCard(v,"edit-vehicle")).join(""):'<div class="empty">Nenhum veículo liberado.</div>';
  $("vehiclesListRestricted").innerHTML=restricted.length?restricted.map(v=>vehicleCard(v,"edit-vehicle")).join(""):'<div class="empty">Nenhum veículo com restrição — frota toda liberada.</div>';
}
function renderStock(){
  const el=$("stockList");
  el.innerHTML=state.parts.length?state.parts.map(p=>{
    const qty=num(p.quantity),min=num(p.minimum_quantity);
    const low=qty<=min, warn=!low&&min>0&&qty<=min*2;
    return `<div class="item"><div class="body"><b>${esc(p.name)}</b>
    <small>${esc(p.code||"Sem código")} · mínimo ${fmtN(p.minimum_quantity)} ${esc(p.unit||"un.")}</small></div>
    <div class="item-actions">${low?'<span class="chip crit"><i></i>Abaixo do mínimo</span>':warn?'<span class="chip warn"><i></i>Atenção</span>':""}
    <span class="pill">${fmtN(p.quantity)} ${esc(p.unit||"un.")}</span>
    <button class="btn-mini flow" data-mov="entrada|${p.id}">Entrada</button>
    <button class="btn-mini flow" data-mov="saida|${p.id}">Saída</button>
    <button class="btn-mini" data-edit-part="${p.id}">Editar</button></div></div>`;
  }).join(""):'<div class="empty">Nenhuma peça cadastrada.</div>';
}

/* ===== BI ===== */
function barRows(rows,cls){
  const max=Math.max(...rows.map(r=>r.count),1);
  return rows.map(r=>`<div class="bar-row" tabindex="0" data-tip-title="${esc(r.tip)}" data-tip-sub="${esc(r.sub)}">
  <span class="name">${esc(r.name)}</span>
  <span class="track"><span class="fill ${cls}" style="width:${r.count?Math.max(2,r.count/max*100):0}%"></span></span>
  <span class="val">${r.count}</span></div>`).join("");
}
function renderBI(){
  const days=Number($("biPeriod").value);
  const cutoff=days>0?Date.now()-days*864e5:null;
  const orders=state.orders.filter(o=>!cutoff||new Date(o.created_at)>=cutoff);
  const lowParts=state.parts.filter(p=>num(p.quantity)<=num(p.minimum_quantity));
  const spent=orders.reduce((s,o)=>s+num(o.actual_cost),0);
  const overdue=nextServices().filter(n=>n.remaining<=0).length;
  const kpis=[
    ["OS no período",orders.length,"ordens de serviço"],
    ["Abertas",orders.filter(o=>o.status==="aberta").length,"aguardando atendimento"],
    ["Em manutenção",orders.filter(o=>o.status==="em_manutencao").length,"na oficina agora"],
    ["Concluídas",orders.filter(o=>["concluida","liberada"].includes(o.status)).length,"inclui liberadas"],
    ["Custo realizado",brl(spent),"soma dos custos reais"],
    ["Manutenções vencidas",overdue,"veículos acima do km previsto"]
  ];
  $("biKpis").innerHTML=kpis.map(([l,v,s],i)=>`<article class="tile${i===5&&overdue?" alert":""}"><span>${l}</span><strong>${v}</strong><small>${s}</small></article>`).join("");

  const stTotal=orders.length;
  $("biStatus").innerHTML=stTotal?barRows(STATUSES.map(s=>{const count=orders.filter(o=>o.status===s.v).length;
    return {name:s.label,count,tip:`${s.label} — ${count} OS`,sub:`${stTotal?Math.round(count/stTotal*100):0}% do período`};}),"c1")
    :'<div class="bi-empty">Sem OS no período selecionado.</div>';

  const byType=TYPES.map(([v,l])=>[l,orders.filter(o=>o.type===v).length]).filter(([,c])=>c>0).sort((a,b)=>b[1]-a[1]);
  $("biType").innerHTML=byType.length?barRows(byType.map(([name,count])=>({name,count,tip:`${name} — ${count} OS`,sub:`${stTotal?Math.round(count/stTotal*100):0}% do período`})),
    "c2"):'<div class="bi-empty">Sem OS no período selecionado.</div>';

  const months=[];const now=new Date();
  for(let i=5;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);
    months.push({key:`${d.getFullYear()}-${d.getMonth()}`,name:d.toLocaleString("pt-BR",{month:"short"}).replace(".",""),
    full:d.toLocaleString("pt-BR",{month:"long",year:"numeric"}),count:0});}
  orders.forEach(o=>{const d=new Date(o.created_at);const m=months.find(m=>m.key===`${d.getFullYear()}-${d.getMonth()}`);if(m)m.count++;});
  const mMax=Math.max(...months.map(m=>m.count),1);
  $("biMonth").innerHTML=months.map(m=>`<div class="col-wrap" tabindex="0" data-tip-title="${esc(m.full)}" data-tip-sub="${m.count} OS">
  <span class="val">${m.count}</span><span class="col" style="height:${m.count?Math.max(2,m.count/mMax*100):0}%"></span>
  <span class="name">${m.name}</span></div>`).join("");

  const byVehicle={};
  orders.forEach(o=>{const k=o.vehicle_id;byVehicle[k]=(byVehicle[k]||0)+1;});
  const top=Object.entries(byVehicle).map(([id,count])=>{const v=state.vehicles.find(v=>String(v.id)===String(id));
    return {name:v?`${v.plate}`:"Veículo #"+id,count,tip:(v?`${v.plate} · ${v.model}`:"Veículo #"+id)+` — ${count} OS`,sub:count===1?"1 OS no período":`${count} OS no período`};})
    .sort((a,b)=>b.count-a.count).slice(0,5);
  $("biVehicles").innerHTML=top.length?barRows(top,"c1"):'<div class="bi-empty">Sem OS no período selecionado.</div>';

  const next=nextServices();
  $("biNext").innerHTML=next.length?next.map(n=>`<div class="meter-row ${n.sev}" tabindex="0" data-tip-title="${esc(n.tip)}" data-tip-sub="${esc(n.sub)}">
  <span class="name">${esc(n.name)}</span>
  <span class="track"><span class="fill" style="width:${n.pct}%"></span></span>
  <span class="val">${esc(n.val)}${n.sev==="danger"?'<span class="meter-chip danger">Vencida</span>':n.sev==="warnm"?'<span class="meter-chip warnm">Perto</span>':""}</span></div>`).join("")
  :'<div class="bi-empty">Nenhuma próxima manutenção por km registrada. Informe o km da próxima troca ao abrir a OS.</div>';

  const rows=state.parts.map(p=>{
    const qty=num(p.quantity),min=num(p.minimum_quantity);
    const sev=qty<=min?"danger":(min>0&&qty<=min*2)?"warnm":"ok";
    return {p,qty,min,sev,pct:min>0?Math.min(100,qty/min*100):(qty>0?100:0)};})
    .sort((a,b)=>({danger:0,warnm:1,ok:2}[a.sev]-{danger:0,warnm:1,ok:2}[b.sev])||a.pct-b.pct);
  $("biStock").innerHTML=rows.length?rows.map(r=>`<div class="meter-row ${r.sev}" tabindex="0"
  data-tip-title="${esc(r.p.name)}" data-tip-sub="Atual: ${fmtN(r.qty)} ${esc(r.p.unit||"un.")} · Mínimo: ${fmtN(r.min)}">
  <span class="name">${esc(r.p.name)}</span>
  <span class="track"><span class="fill" style="width:${r.pct}%"></span></span>
  <span class="val">${fmtN(r.qty)}/${fmtN(r.min)} ${esc(r.p.unit||"un.")}
  ${r.sev==="danger"?'<span class="meter-chip danger">Abaixo do mínimo</span>':r.sev==="warnm"?'<span class="meter-chip warnm">Atenção</span>':""}</span></div>`).join("")
  :'<div class="bi-empty">Nenhuma peça cadastrada.</div>';
}
function nextServices(){
  return state.vehicles.map(v=>{
    const last=state.orders.filter(o=>String(o.vehicle_id)===String(v.id)&&o.next_km!=null)
      .sort((a,b)=>new Date(b.created_at)-new Date(a.created_at))[0];
    if(!last) return null;
    const next=num(last.next_km), from=num(last.current_km), odo=num(v.odometer_km);
    const interval=Math.max(next-from,1), remaining=Math.round(next-odo);
    const pct=Math.max(0,Math.min(100,(1-remaining/interval)*100));
    const sev=remaining<=0?"danger":remaining<=interval*0.1?"warnm":"ok";
    const svc=SERVICE[last.service]||"Manutenção";
    return {name:`${v.plate} · ${svc}`,remaining,pct,sev,
      val:remaining>0?`faltam ${fmtN(remaining)} km`:`vencida há ${fmtN(-remaining)} km`,
      tip:`${v.plate} · ${v.model} — ${svc}`,sub:`Odômetro ${fmtKm(odo)} · previsto ${fmtKm(next)}`};
  }).filter(Boolean).sort((a,b)=>a.remaining-b.remaining);
}

/* ===== Modal ===== */
let modalType=null,editId=null,movDir=null;
function field(label,name,type="text",required=true,extra=""){return `<label>${label}<input name="${name}" type="${type}" ${required?"required":""} ${extra}></label>`;}
function select(label,name,options,selected=""){
  return `<label>${label}<select name="${name}">${options.map(([v,l])=>`<option value="${esc(v)}"${String(v)===String(selected)?" selected":""}>${esc(l)}</option>`).join("")}</select></label>`;
}
function openModal(type,id=null,dir=null){
  modalType=type;editId=id;movDir=dir;
  const M=$("modalFields");$("modalMsg").textContent="";
  if(type==="os"){
    const o=id?state.orders.find(x=>x.id===id):null;
    $("modalTitle").textContent=o?`Editar OS #${o.id}`:"Nova ordem de serviço";
    const vOpts=state.vehicles.map(v=>[v.id,`${v.plate} · ${v.model}`]);
    const pOpts=[["","Não atribuída"],...state.profiles.map(p=>[p.id,p.full_name||"(sem nome)"])];
    M.innerHTML=(o?"":`<p class="modal-context">Informe o km atual e o km da próxima troca — o BI usa isso para avisar quando bater o limite.</p>`)+
      `<div class="form-row">${select("Veículo","vehicle_id",vOpts,o?.vehicle_id)}${select("Serviço","service",SERVICES,o?.service||"troca_oleo")}</div>`+
      `<label>Descrição do problema<textarea name="description" rows="2" required>${esc(o?.description||"")}</textarea></label>`+
      `<div class="form-row">${field("Km atual do veículo","current_km","number",true,o?`min="0" value="${o.current_km!=null?num(o.current_km):""}"`:'min="0" placeholder="ex.: 85000"')}${field("Km da próxima manutenção/troca","next_km","number",false,o?`min="0" value="${o.next_km!=null?num(o.next_km):""}"`:'min="0" placeholder="ex.: 95000"')}</div>`+
      `<div class="form-row">${select("Tipo","type",TYPES,o?.type||"corretiva")}${select("Prioridade","priority",PRIORITIES,o?.priority||"normal")}</div>`+
      `<div class="form-row">${select("Responsável","assigned_to",pOpts,o?.assigned_to||"")}${field("Custo estimado (R$)","estimated_cost","number",false,o?`step="0.01" min="0" value="${num(o.estimated_cost)}"`:'step="0.01" min="0" placeholder="0,00"')}</div>`+
      field("Custo realizado (R$)","actual_cost","number",false,o?`step="0.01" min="0" value="${num(o.actual_cost)}"`:'step="0.01" min="0" placeholder="0,00"')+
      (o?`<div class="form-row">${select("Status","status",STATUSES.map(s=>[s.v,s.label]),o.status)}<span></span></div>
      <label>Notas do mecânico<textarea name="mechanic_notes" rows="2">${esc(o.mechanic_notes||"")}</textarea></label>`:"");
    const vsel=M.querySelector('[name="vehicle_id"]'),kmIn=M.querySelector('[name="current_km"]');
    if(!o&&vsel&&kmIn)vsel.addEventListener("change",()=>{const v=state.vehicles.find(x=>String(x.id)===vsel.value);if(v)kmIn.value=num(v.odometer_km)||"";});
  }else if(type==="vehicle"){
    const v=id?state.vehicles.find(x=>x.id===id):null;
    $("modalTitle").textContent=v?`Editar ${v.plate}`:"Cadastrar veículo";
    M.innerHTML=`<div class="form-row">${field("Placa","plate","text",true,v?`value="${esc(v.plate)}" style="text-transform:uppercase"`:'style="text-transform:uppercase" placeholder="ABC1D23"')}${field("Modelo","model","text",true,v?`value="${esc(v.model)}"`:"")}</div>`+
      `<div class="form-row">${field("Marca","brand","text",false,v?`value="${esc(v.brand||"")}"`:"")}${field("Ano","year","number",false,v?`value="${v.year||""}" min="1950" max="2100"`:'min="1950" max="2100"')}</div>`+
      `<div class="form-row">${field("Km atual (odômetro)","odometer_km","number",true,v?`min="0" value="${num(v.odometer_km)}"`:'min="0" placeholder="ex.: 85000"')}${select("Situação","vstatus",VSTATUS,v?.status||"liberado")}</div>`;
  }else if(type==="part"){
    const p=id?state.parts.find(x=>x.id===id):null;
    $("modalTitle").textContent=p?`Editar ${p.name}`:"Cadastrar peça";
    M.innerHTML=field("Nome da peça","name","text",true,p?`value="${esc(p.name)}"`:"")+
      `<div class="form-row">${field("Código","code","text",false,p?`value="${esc(p.code||"")}"`:"")}${field("Unidade","unit","text",false,p?`value="${esc(p.unit||"un.")}"`:'placeholder="un., L, kg, m"')}</div>`+
      `<div class="form-row">${field("Quantidade","quantity","number",true,p?`step="0.01" min="0" value="${num(p.quantity)}"`:'step="0.01" min="0"')}${field("Estoque mínimo","minimum_quantity","number",false,p?`step="0.01" min="0" value="${num(p.minimum_quantity)}"`:'step="0.01" min="0" placeholder="0"')}</div>`;
  }else if(type==="mov"){
    const p=state.parts.find(x=>x.id===id);
    $("modalTitle").textContent=dir==="entrada"?"Entrada de estoque":"Saída de estoque";
    M.innerHTML=`<p class="modal-context">${esc(p.name)} — atual: ${fmtN(p.quantity)} ${esc(p.unit||"un.")} · mínimo ${fmtN(p.minimum_quantity)}</p>`+
      field("Quantidade","quantity","number",true,'step="0.01" min="0.01" autofocus');
  }
  $("modal").showModal();
}
async function saveModal(e){
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.target).entries());
  try{
    if(modalType==="os"){
      const payload={vehicle_id:Number(data.vehicle_id),description:data.description.trim(),service:data.service,type:data.type,priority:data.priority,
        assigned_to:data.assigned_to||null,current_km:kmOrNull(data.current_km),next_km:kmOrNull(data.next_km),
        estimated_cost:num(data.estimated_cost),actual_cost:num(data.actual_cost)};
      if(editId){if(data.status)payload.status=data.status;payload.mechanic_notes=data.mechanic_notes?.trim()||null;
        await db.from("work_orders").update(payload).eq("id",editId);}
      else {payload.created_by=currentUser.id;payload.status="aberta";
        await db.from("work_orders").insert(payload);
        const v=state.vehicles.find(x=>x.id===payload.vehicle_id);
        if(v&&payload.current_km!=null&&payload.current_km>num(v.odometer_km))
          await db.from("vehicles").update({odometer_km:payload.current_km}).eq("id",v.id);}
    }else if(modalType==="vehicle"){
      const payload={plate:data.plate.trim().toUpperCase(),model:data.model.trim(),brand:data.brand?.trim()||null,
        year:data.year?Number(data.year):null,status:data.vstatus,odometer_km:num(data.odometer_km)};
      if(editId) await db.from("vehicles").update(payload).eq("id",editId);
      else await db.from("vehicles").insert(payload);
    }else if(modalType==="part"){
      const payload={name:data.name.trim(),code:data.code?.trim()||null,quantity:num(data.quantity),
        minimum_quantity:num(data.minimum_quantity),unit:data.unit?.trim()||"un."};
      if(editId) await db.from("parts").update(payload).eq("id",editId);
      else await db.from("parts").insert(payload);
    }else if(modalType==="mov"){
      const p=state.parts.find(x=>x.id===editId);
      const qty=num(data.quantity);
      const delta=movDir==="entrada"?qty:-qty;
      if(delta<0&&num(p.quantity)+delta<0) throw new Error(`Estoque insuficiente: há apenas ${fmtN(p.quantity)} ${p.unit||"un."}.`);
      const {error}=await db.from("part_movements").insert({part_id:p.id,movement_type:movDir,quantity:qty,created_by:currentUser.id});
      if(error) throw error;
      await db.from("parts").update({quantity:num(p.quantity)+delta}).eq("id",p.id);
    }
    $("modal").close();await loadAll();render();say("appMsg","Registro salvo com sucesso.");
  }catch(err){say("modalMsg",friendlyDbError(err).message);}
}

/* ===== Tooltip ===== */
const tip=$("tooltip");
function showTip(el,x,y){
  tip.innerHTML=`<b>${esc(el.dataset.tipTitle||"")}</b><small>${esc(el.dataset.tipSub||"")}</small>`;
  tip.classList.remove("hidden");
  const r=tip.getBoundingClientRect();
  tip.style.left=Math.min(x+12,innerWidth-r.width-8)+"px";
  tip.style.top=Math.min(y+14,innerHeight-r.height-8)+"px";
}
document.addEventListener("mouseover",e=>{const el=e.target.closest("[data-tip-title]");if(el)showTip(el,e.clientX,e.clientY);else tip.classList.add("hidden");});
document.addEventListener("focusin",e=>{const el=e.target.closest("[data-tip-title]");if(el){const r=el.getBoundingClientRect();showTip(el,r.left+r.width/2,r.bottom);}else tip.classList.add("hidden");});
document.addEventListener("focusout",()=>tip.classList.add("hidden"));

/* ===== Ações de lista (delegação) ===== */
document.addEventListener("click",async e=>{
  const flow=e.target.closest("[data-flow]");
  if(flow){const [id,status]=flow.dataset.flow.split("|");
    try{await db.from("work_orders").update({status}).eq("id",Number(id));await loadAll();render();say("appMsg","Status atualizado.");}
    catch(err){say("appMsg",friendlyDbError(err).message);}return;}
  const edOs=e.target.closest("[data-edit-os]");if(edOs)return openModal("os",Number(edOs.dataset.editOs));
  const edV=e.target.closest("[data-edit-vehicle]");if(edV)return openModal("vehicle",Number(edV.dataset.editVehicle));
  const edP=e.target.closest("[data-edit-part]");if(edP)return openModal("part",Number(edP.dataset.editPart));
  const mv=e.target.closest("[data-mov]");if(mv){const [dir,id]=mv.dataset.mov.split("|");return openModal("mov",Number(id),dir);}
});

/* ===== Auth e boot ===== */
async function login(e){e.preventDefault();try{requireDb();say("loginMsg","Entrando...");const {data,error}=await db.auth.signInWithPassword({email:$("email").value,password:$("password").value});if(error)throw error;currentUser=data.user;await showApp();}catch(err){say("loginMsg",err.message);}}
async function showApp(){
  $("login").classList.add("hidden");$("main").classList.remove("hidden");
  const {data,error}=await db.from("profiles").select("*").eq("id",currentUser.id).maybeSingle();profile=data;
  say("userRole",data?`Perfil: ${data.role==="admin"?"Administrador":"Mecânico"} · edição liberada para todos`
    :error?"Não foi possível ler seu perfil no banco — verifique a configuração do Supabase."
    :"Perfil não cadastrado: insira seu UUID na tabela profiles (passo 4 do README) e faça login novamente.");
  try{await loadAll();render();}catch(err){say("appMsg",friendlyDbError(err).message);}
}
$("loginForm").addEventListener("submit",login);
$("modalForm").addEventListener("submit",saveModal);
$("newOrderBtn").onclick=()=>openModal("os");
$("newVehicleBtn").onclick=()=>openModal("vehicle");
$("newVehicleBtn2").onclick=()=>openModal("vehicle");
$("newPartBtn").onclick=()=>openModal("part");
$("closeModal").onclick=()=>$("modal").close();
$("biPeriod").onchange=renderBI;
$("logout").onclick=async()=>{await db.auth.signOut();currentUser=null;$("main").classList.add("hidden");$("login").classList.remove("hidden");};
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));document.querySelectorAll(".tab-content").forEach(x=>x.classList.add("hidden"));b.classList.add("active");$(b.dataset.tab).classList.remove("hidden");});
(async()=>{if(!db){say("loginMsg","Configuração pendente: conecte um projeto Supabase para habilitar o acesso online.");return;}const {data}=await db.auth.getSession();if(data.session){currentUser=data.session.user;await showApp();}})();
