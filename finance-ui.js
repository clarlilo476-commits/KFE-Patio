'use strict';
const basicFinanceView=views.finance;
views.finance=function(){
 const sales=state.logs.filter(l=>l.text.startsWith('Venda para ')&&l.amount>0).sort((a,b)=>b.amount-a.amount);
 const expenses=state.logs.filter(l=>l.amount<0).sort((a,b)=>a.amount-b.amount);
 const last=state.history.slice(-30);
 const daily=state.inventory.length*35+state.staff.reduce((sum,id)=>sum+EmployeeSystem.dailySalary(state,id),0);
 const extra=`<section class="panel finance-overview"><div class="panel-title"><h2>Crescimento da concessionária</h2><span class="badge">Últimos ${last.length} dias</span></div>${chart(last.map(h=>h.value))}<div class="chart-axis"><span>Dia ${last[0]?.day||state.day}</span><span>Patrimônio estimado</span><span>Dia ${state.day}</span></div><div class="finance-highlights"><div><small>Lucro acumulado</small><strong class="${state.profit<0?'red':'green'}">${money(state.profit)}</strong></div><div><small>Gasto diário atual</small><strong>${money(daily)}</strong></div><div><small>Maior venda registrada</small><strong>${sales[0]?money(sales[0].amount):'—'}</strong></div><div><small>Maior gasto registrado</small><strong>${expenses[0]?money(Math.abs(expenses[0].amount)):'—'}</strong></div></div><p class="hint">Maiores valores entre as últimas ${state.logs.length} movimentações registradas.</p></section>`;
 const promises=[...(state.paymentPromises||[]).map(p=>({kind:'Venda a crédito',name:p.name+' · '+p.car,amount:p.amount,due:p.due})),...(state.testDriveClaims||[]).map(p=>({kind:'Conserto após test-drive',name:p.name,amount:p.amount,due:p.due}))];
 const pending=promises.length?`<section class="panel"><h2>Pagamentos prometidos</h2><p class="hint">Estes valores ainda não entraram no caixa e podem atrasar ou não ser pagos. Consulte o histórico de movimentações após o vencimento.</p><div class="table-scroll"><table><thead><tr><th>Origem</th><th>Cliente</th><th>Valor</th><th>Previsão</th></tr></thead><tbody>${promises.map(p=>`<tr><td>${esc(p.kind)}</td><td>${esc(p.name)}</td><td>${money(p.amount)}</td><td>Dia ${p.due}</td></tr>`).join('')}</tbody></table></div></section>`:'';
 return basicFinanceView()+pending+extra;
};
