// --- بيانات الشركة للطباعة ---
const COMPANY_INFO = {
    name: "مكتبه حمدى",
    owner: "أ/  حمدى",
    phone: "01028818870 / 01222509502"
};

let products = JSON.parse(localStorage.getItem('erp_products')) || [];
let invoices = JSON.parse(localStorage.getItem('erp_invoices')) || [];
let parties = JSON.parse(localStorage.getItem('erp_parties')) || [];
let treasury = JSON.parse(localStorage.getItem('erp_treasury')) || { cash: 0, vodafone: 0, instapay: 0, transactions: [] };
let employees = JSON.parse(localStorage.getItem('erp_employees')) || [];
let wasteRecords = JSON.parse(localStorage.getItem('erp_waste_records')) || [];
let openingRecords = JSON.parse(localStorage.getItem('erp_opening_records')) || [];
let stockTransfers = JSON.parse(localStorage.getItem('erp_stock_transfers')) || [];

let currentTab = localStorage.getItem('erp_active_tab') || 'purchases';
let carts = JSON.parse(localStorage.getItem('erp_open_carts')) || { sale: [], purchase: [], saleReturn: [], purchaseReturn: [] };

let activePageNum = {
    purchase: localStorage.getItem('erp_open_page_purchase') || '1',
    sale: localStorage.getItem('erp_open_page_sale') || '1',
    saleReturn: localStorage.getItem('erp_open_page_saleReturn') || '1',
    purchaseReturn: localStorage.getItem('erp_open_page_purchaseReturn') || '1'
};

let maxAllowedPage = {
    purchase: parseInt(localStorage.getItem('erp_max_page_purchase')) || 1,
    sale: parseInt(localStorage.getItem('erp_max_page_sale')) || 1,
    saleReturn: parseInt(localStorage.getItem('erp_max_page_saleReturn')) || 1,
    purchaseReturn: parseInt(localStorage.getItem('erp_max_page_purchaseReturn')) || 1
};

const tabToMode = {
    sales: 'sale',
    purchases: 'purchase',
    saleReturns: 'saleReturn',
    purchaseReturns: 'purchaseReturn'
};

const modeToTypeMap = {
    purchase: 'مشتريات',
    sale: 'مبيعات',
    saleReturn: 'مرتجع مبيعات',
    purchaseReturn: 'مرتجع مشتريات'
};
function getMaxExistingLedger(mode) {
    const invType = modeToTypeMap[mode];
    const maxInv = invoices
        .filter(inv => inv.type === invType)
        .reduce((max, inv) => Math.max(max, parseInt(inv.ledger) || 0), 1);
    return Math.max(maxInv, maxAllowedPage[mode] || 1, 1);
}

function saveDraftForCurrentPage(mode) {
    const pageNum = activePageNum[mode];
    if (!pageNum) return;
    const draftKey = `erp_draft_${mode}_${pageNum}`;
    const draftData = {
        items: carts[mode] || [],
        party: document.getElementById(`${mode}Party`) ? document.getElementById(`${mode}Party`).value : '',
        payment: document.getElementById(`${mode}Payment`) ? document.getElementById(`${mode}Payment`).value : 'cash',
        paid: document.getElementById(`${mode}Paid`) ? document.getElementById(`${mode}Paid`).value : '',
        warehouse: document.getElementById(`${mode}Warehouse`) ? document.getElementById(`${mode}Warehouse`).value : 'main'
    };
    localStorage.setItem(draftKey, JSON.stringify(draftData));
}

function saveOpenCarts() {
    localStorage.setItem('erp_open_carts', JSON.stringify(carts));
    if (tabToMode[currentTab]) {
        saveDraftForCurrentPage(tabToMode[currentTab]);
    }
}

function saveOpenHeaders() {
    ['purchase', 'sale', 'saleReturn', 'purchaseReturn'].forEach(mode => {
        const partyEl = document.getElementById(`${mode}Party`);
        const payEl = document.getElementById(`${mode}Payment`);
        const paidEl = document.getElementById(`${mode}Paid`);
        const ledgerEl = document.getElementById(`${mode}Ledger`);

        if (partyEl) localStorage.setItem(`erp_open_party_${mode}`, partyEl.value);
        if (payEl) localStorage.setItem(`erp_open_pay_${mode}`, payEl.value);
        if (paidEl) localStorage.setItem(`erp_open_paid_${mode}`, paidEl.value);
        if (ledgerEl) localStorage.setItem(`erp_open_page_${mode}`, ledgerEl.value);
        localStorage.setItem(`erp_max_page_${mode}`, String(maxAllowedPage[mode]));
        saveDraftForCurrentPage(mode);
    });
}

function recalculateTreasuryFromTransactions() {
    let cash = 0;
    let vodafone = 0;
    let instapay = 0;

    const inflowTypes = ['وارد مبيعات', 'إيداع', 'تحصيل آجل', 'مرتجع مشتريات'];
    const outflowTypes = ['مرتجع مبيعات', 'مصروفات', 'صرف', 'سداد آجل', 'سلفة عامل', 'صرف راتب'];

    (treasury.transactions || []).forEach(t => {
        const amt = parseFloat(t.amount) || 0;
        let delta = 0;
        if (inflowTypes.includes(t.type)) delta = amt;
        else if (outflowTypes.includes(t.type)) delta = -amt;

        if (t.method === 'cash') cash += delta;
        else if (t.method === 'vodafone') vodafone += delta;
        else if (t.method === 'instapay') instapay += delta;
    });

    treasury.cash = cash < 0.005 ? 0 : cash;
    treasury.vodafone = vodafone < 0.005 ? 0 : vodafone;
    treasury.instapay = instapay < 0.005 ? 0 : instapay;
}

function saveAll() {
    recalculateTreasuryFromTransactions();
    localStorage.setItem('erp_products', JSON.stringify(products));
    localStorage.setItem('erp_invoices', JSON.stringify(invoices));
    localStorage.setItem('erp_parties', JSON.stringify(parties));
    localStorage.setItem('erp_treasury', JSON.stringify(treasury));
    localStorage.setItem('erp_employees', JSON.stringify(employees));
    localStorage.setItem('erp_waste_records', JSON.stringify(wasteRecords));
    localStorage.setItem('erp_opening_records', JSON.stringify(openingRecords));
    localStorage.setItem('erp_stock_transfers', JSON.stringify(stockTransfers));
    saveOpenCarts();
    saveOpenHeaders();
    renderAll();
}
function openTab(tabId, btn) {
    currentTab = tabId;
    localStorage.setItem('erp_active_tab', tabId);
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    if (btn) btn.classList.add('active');

    const footer = document.getElementById('invoiceFooter');
    if (tabToMode[tabId]) {
        footer.style.display = 'flex';
        updateFooterTotals();
    } else {
        footer.style.display = 'none';
    }
}

function handleLedgerChange(mode) {
    const ledgerInput = document.getElementById(`${mode}Ledger`);
    if (!ledgerInput) return;

    const maxAllowed = getMaxExistingLedger(mode);
    ledgerInput.max = maxAllowed;

    let val = parseInt(ledgerInput.value);
    if (isNaN(val) || val < 1) return;

    if (val > maxAllowed) {
        val = maxAllowed;
        ledgerInput.value = val;
    }

    loadPageToCart(mode);
}

function loadPageToCart(mode) {
    saveDraftForCurrentPage(mode);
    const ledgerInput = document.getElementById(`${mode}Ledger`);
    const newPageNum = ledgerInput.value.trim();
    if (!newPageNum) return;

    activePageNum[mode] = newPageNum;
    localStorage.setItem(`erp_open_page_${mode}`, newPageNum);

    const invType = modeToTypeMap[mode];
    const savedInv = invoices.find(inv => inv.type === invType && String(inv.ledger).trim() === newPageNum);
    const savedDraft = JSON.parse(localStorage.getItem(`erp_draft_${mode}_${newPageNum}`));

    if (savedInv) {
        carts[mode] = JSON.parse(JSON.stringify(savedInv.items));
        document.getElementById(`${mode}Party`).value = savedInv.partyName.includes('نقدي') ? '' : savedInv.partyName;
        document.getElementById(`${mode}Payment`).value = savedInv.method || 'cash';
        if (document.getElementById(`${mode}Warehouse`)) {
            document.getElementById(`${mode}Warehouse`).value = savedInv.warehouse || 'main';
        }
        const paidEl = document.getElementById(`${mode}Paid`);
        if (paidEl) {
            if (savedInv.method === 'credit') {
                paidEl.value = savedInv.paid > 0 ? savedInv.paid : '';
            } else {
                paidEl.value = savedInv.paid.toFixed(2);
            }
        }
    } else if (savedDraft && savedDraft.items && savedDraft.items.length > 0) {
        carts[mode] = savedDraft.items;
        document.getElementById(`${mode}Party`).value = savedDraft.party || '';
        document.getElementById(`${mode}Payment`).value = savedDraft.payment || 'cash';
        if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = savedDraft.paid || '';
    } else {
        carts[mode] = [];
        document.getElementById(`${mode}Party`).value = savedDraft ? (savedDraft.party || '') : '';
        document.getElementById(`${mode}Payment`).value = 'cash';
        if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = '';
    }

    saveOpenCarts();
    saveOpenHeaders();
    renderCart(mode);
}

function startNewPage(mode) {
    saveDraftForCurrentPage(mode);
    const maxExisting = getMaxExistingLedger(mode);
    const nextPage = maxExisting + 1;

    maxAllowedPage[mode] = nextPage;
    localStorage.setItem(`erp_max_page_${mode}`, String(nextPage));

    const ledgerInput = document.getElementById(`${mode}Ledger`);
    ledgerInput.max = nextPage;
    ledgerInput.value = nextPage;

    activePageNum[mode] = String(nextPage);
    localStorage.setItem(`erp_open_page_${mode}`, String(nextPage));

    carts[mode] = [];
    document.getElementById(`${mode}Party`).value = '';
    document.getElementById(`${mode}Payment`).value = 'cash';
    if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = '';

    saveDraftForCurrentPage(mode);
    saveOpenCarts();
    saveOpenHeaders();
    renderCart(mode);
}
function syncAutoPaidAmount(mode) {
    const methodEl = document.getElementById(`${mode}Payment`);
    const paidEl = document.getElementById(`${mode}Paid`);
    if (!methodEl || !paidEl) return;

    const method = methodEl.value;
    const total = (carts[mode] || []).reduce((sum, item) => sum + item.netTotal, 0);

    if (method === 'credit') {
        paidEl.value = '';
    } else {
        paidEl.value = total > 0 ? total.toFixed(2) : '';
    }
}

function handlePaymentMethodChange(mode) {
    syncAutoPaidAmount(mode);
    saveOpenHeaders();
    if ((carts[mode] || []).length > 0) {
        syncCurrentInvoiceToSystem(mode);
    }
}

function handlePaidInputChange(mode) {
    saveOpenHeaders();
    if ((carts[mode] || []).length > 0) {
        syncCurrentInvoiceToSystem(mode);
    }
}

let isSaleCostVisible = false;

function toggleSaleCost() {
    isSaleCostVisible = !isSaleCostVisible;
    const costInput = document.getElementById('sale_secretCost');
    const btnIcon = document.querySelector('#toggleCostBtn i');
    if (isSaleCostVisible) {
        costInput.style.display = 'block';
        btnIcon.className = 'bi bi-eye-slash';
    } else {
        costInput.style.display = 'none';
        btnIcon.className = 'bi bi-eye';
    }
}

function generateNextProductCode() {
    let maxNum = 1000;
    products.forEach(p => {
        const num = parseInt(p.code);
        if (!isNaN(num) && num > maxNum) maxNum = num;
    });
    carts.purchase.forEach(item => {
        const num = parseInt(item.code);
        if (!isNaN(num) && num > maxNum) maxNum = num;
    });
    return String(maxNum + 1);
}

function handlePurchaseNameInput() {
    const nameInput = document.getElementById('purchase_name').value.trim();
    const warehouse = document.getElementById('purchaseWarehouse').value;

    if (!nameInput) {
        document.getElementById('purchase_code').value = '';
        document.getElementById('purchase_stock').value = '0';
        return;
    }

    const prod = products.find(p => String(p.name).trim().toLowerCase() === nameInput.toLowerCase());
    if (prod) {
        document.getElementById('purchase_code').value = prod.code;
        document.getElementById('purchase_stock').value = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById('purchase_buyPrice').value = prod.buyPrice;
        document.getElementById('purchase_wholesalePrice').value = prod.wholesalePrice || prod.sellPrice;
        document.getElementById('purchase_sellPrice').value = prod.sellPrice;
        return;
    }

    const inCart = carts.purchase.find(item => String(item.name).trim().toLowerCase() === nameInput.toLowerCase());
    if (inCart) {
        document.getElementById('purchase_code').value = inCart.code;
        document.getElementById('purchase_buyPrice').value = inCart.buyPrice;
        document.getElementById('purchase_wholesalePrice').value = inCart.wholesalePrice || inCart.sellPrice;
        document.getElementById('purchase_sellPrice').value = inCart.sellPrice;
        return;
    }

    document.getElementById('purchase_code').value = generateNextProductCode();
    document.getElementById('purchase_stock').value = '0';
}
function lookupProduct(mode) {
    const code = document.getElementById(`${mode}_code`).value.trim().toLowerCase();
    const warehouse = document.getElementById(`${mode}Warehouse`).value;
    const prod = products.find(p => String(p.code).trim().toLowerCase() === code);

    if (prod) {
        document.getElementById(`${mode}_name`).value = prod.name;
        const currentStock = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById(`${mode}_stock`).value = currentStock;

        if (mode === 'purchase') {
            document.getElementById('purchase_buyPrice').value = prod.buyPrice;
            document.getElementById('purchase_wholesalePrice').value = prod.wholesalePrice || prod.sellPrice;
            document.getElementById('purchase_sellPrice').value = prod.sellPrice;
        } else if (mode === 'purchaseReturn') {
            document.getElementById('purchaseReturn_price').value = prod.buyPrice;
        } else if (mode === 'sale') {
            const priceType = document.getElementById('salePriceType') ? document.getElementById('salePriceType').value : 'retail';
            document.getElementById('sale_price').value = priceType === 'wholesale' ? (prod.wholesalePrice || prod.sellPrice) : prod.sellPrice;
            if (document.getElementById('sale_secretCost')) {
                document.getElementById('sale_secretCost').value = `${(prod.buyPrice || 0).toFixed(2)} ج.م`;
            }
        } else {
            document.getElementById(`${mode}_price`).value = prod.sellPrice;
        }
    } else {
        document.getElementById(`${mode}_stock`).value = '0';
        if (mode === 'sale' && document.getElementById('sale_secretCost')) {
            document.getElementById('sale_secretCost').value = '';
        }
    }
}

function lookupProductByName(mode) {
    const nameInput = document.getElementById(`${mode}_name`).value.trim().toLowerCase();
    const warehouse = document.getElementById(`${mode}Warehouse`).value;
    const prod = products.find(p => String(p.name).trim().toLowerCase() === nameInput);

    if (prod) {
        document.getElementById(`${mode}_code`).value = prod.code;
        const currentStock = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById(`${mode}_stock`).value = currentStock;

        if (mode === 'purchaseReturn') {
            document.getElementById('purchaseReturn_price').value = prod.buyPrice;
        } else if (mode === 'sale') {
            const priceType = document.getElementById('salePriceType') ? document.getElementById('salePriceType').value : 'retail';
            document.getElementById('sale_price').value = priceType === 'wholesale' ? (prod.wholesalePrice || prod.sellPrice) : prod.sellPrice;
            if (document.getElementById('sale_secretCost')) {
                document.getElementById('sale_secretCost').value = `${(prod.buyPrice || 0).toFixed(2)} ج.م`;
            }
        } else {
            document.getElementById(`${mode}_price`).value = prod.sellPrice;
        }
    }
}

function stepEnter(e, nextTarget) {
    if (e.key !== 'Enter') return;
    e.preventDefault();

    if (nextTarget.startsWith('ADD_')) {
        const mode = nextTarget.replace('ADD_', '');
        return addEntryToCart(mode);
    }
    if (nextTarget === 'SAVE_WASTE') return addWasteItem();
    if (nextTarget === 'SAVE_OPENING') return addOpeningStockItem();
    if (nextTarget === 'EXECUTE_TRANSFER') return executeStockTransfer();

    const nextEl = document.getElementById(nextTarget);
    if (nextEl) {
        nextEl.focus();
        if (typeof nextEl.select === 'function') nextEl.select();
    }
}

function addEntryToCart(mode) {
    let code = document.getElementById(`${mode}_code`).value.trim();
    const name = document.getElementById(`${mode}_name`).value.trim();
    const qty = parseFloat(document.getElementById(`${mode}_qty`).value) || 0;
    const discount = parseFloat(document.getElementById(`${mode}_discount`).value) || 0;

    if (mode === 'purchase' && !code && name) {
        code = generateNextProductCode();
    }

    if (!code || !name) return alert('⚠️ أدخل اسم الصنف أولاً!');
    if (qty <= 0) return alert('⚠️ الكمية يجب أن تكون أكبر من صفر!');

    if (mode === 'purchase') {
        const buyPrice = parseFloat(document.getElementById('purchase_buyPrice').value) || 0;
        const wholesalePrice = parseFloat(document.getElementById('purchase_wholesalePrice').value) || 0;
        const sellPrice = parseFloat(document.getElementById('purchase_sellPrice').value) || 0;
        const netTotal = (qty * buyPrice) - discount;
        carts.purchase.push({ code, name, qty, buyPrice, wholesalePrice, sellPrice, discount, netTotal });
        ['purchase_code', 'purchase_name', 'purchase_stock', 'purchase_buyPrice', 'purchase_wholesalePrice', 'purchase_sellPrice'].forEach(id => document.getElementById(id).value = '');
    } else {
        const price = parseFloat(document.getElementById(`${mode}_price`).value) || 0;
        const prod = products.find(p => p.code === code);
        const costPrice = prod ? prod.buyPrice : 0;
        const netTotal = (qty * price) - discount;
        carts[mode].push({ code, name, qty, price, costPrice, discount, netTotal });
        [`${mode}_code`, `${mode}_name`, `${mode}_stock`, `${mode}_price`].forEach(id => document.getElementById(id).value = '');
        if (mode === 'sale' && document.getElementById('sale_secretCost')) {
            document.getElementById('sale_secretCost').value = '';
        }
    }

    document.getElementById(`${mode}_qty`).value = '1';
    document.getElementById(`${mode}_discount`).value = '0';

    syncAutoPaidAmount(mode);
    syncCurrentInvoiceToSystem(mode);

    const focusTarget = mode === 'purchase' ? 'purchase_name' : `${mode}_code`;
    document.getElementById(focusTarget).focus();
}
function renderCart(mode) {
    const tbody = document.getElementById(`${mode}ItemsBody`);
    if (!tbody) return;
    tbody.innerHTML = (carts[mode] || []).map((item, index) => {
        if (mode === 'purchase') {
            return `<tr>
                <td>${item.code}</td>
                <td><strong>${item.name}</strong></td>
                <td>${item.qty}</td>
                <td>${item.buyPrice.toFixed(2)}</td>
                <td>${(item.wholesalePrice || item.sellPrice).toFixed(2)}</td>
                <td>${item.sellPrice.toFixed(2)}</td>
                <td>${item.discount.toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                <td><button class="btn-primary" style="padding:4px 8px;" onclick="editCartItem('${mode}', ${index})"><i class="bi bi-pencil-square"></i></button></td>
                <td><button class="btn-clear" style="padding:4px 8px;" onclick="removeCartItem('${mode}', ${index})"><i class="bi bi-trash"></i></button></td>
            </tr>`;
        } else {
            return `<tr>
                <td>${item.code}</td>
                <td><strong>${item.name}</strong></td>
                <td>${item.qty}</td>
                <td>${item.price.toFixed(2)}</td>
                <td>${item.discount.toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                <td><button class="btn-primary" style="padding:4px 8px;" onclick="editCartItem('${mode}', ${index})"><i class="bi bi-pencil-square"></i></button></td>
                <td><button class="btn-clear" style="padding:4px 8px;" onclick="removeCartItem('${mode}', ${index})"><i class="bi bi-trash"></i></button></td>
            </tr>`;
        }
    }).join('');
    updateFooterTotals();
}

function editCartItem(mode, index) {
    const item = carts[mode][index];
    if (!item) return;

    const newQty = parseFloat(prompt(`تعديل الكمية لـ (${item.name}):`, item.qty));
    if (isNaN(newQty) || newQty <= 0) return;

    if (mode === 'purchase') {
        const newBuy = parseFloat(prompt(`تعديل سعر الشراء لـ (${item.name}):`, item.buyPrice));
        if (isNaN(newBuy) || newBuy < 0) return;

        const newWholesale = parseFloat(prompt(`تعديل سعر الجملة لـ (${item.name}):`, item.wholesalePrice || item.sellPrice));
        if (isNaN(newWholesale) || newWholesale < 0) return;

        const newSell = parseFloat(prompt(`تعديل سعر البيع (قطاعي) لـ (${item.name}):`, item.sellPrice));
        if (isNaN(newSell) || newSell < 0) return;

        item.qty = newQty;
        item.buyPrice = newBuy;
        item.wholesalePrice = newWholesale;
        item.sellPrice = newSell;
        item.netTotal = (newQty * newBuy) - (item.discount || 0);
    } else {
        const newPrice = parseFloat(prompt(`تعديل السعر لـ (${item.name}):`, item.price));
        if (isNaN(newPrice) || newPrice < 0) return;
        item.qty = newQty;
        item.price = newPrice;
        item.netTotal = (newQty * newPrice) - (item.discount || 0);
    }

    syncAutoPaidAmount(mode);
    syncCurrentInvoiceToSystem(mode);
}

function purgeProductCompletely(code, itemName) {
    const cleanCode = String(code || '').trim().toLowerCase();
    const cleanName = String(itemName || '').trim().toLowerCase();
    if (!cleanCode && !cleanName) return;

    const isMatch = (it) => {
        const c = String(it.code || '').trim().toLowerCase();
        const n = String(it.name || '').trim().toLowerCase();
        return (cleanCode && c === cleanCode) || (cleanName && n === cleanName);
    };

    for (let i = invoices.length - 1; i >= 0; i--) {
        const inv = invoices[i];
        if (!inv.items.some(isMatch)) continue;

        revertInvoiceEffects(inv);
        inv.items = inv.items.filter(it => !isMatch(it));

        if (inv.items.length === 0) {
            invoices.splice(i, 1);
        } else {
            inv.total = inv.items.reduce((s, it) => s + it.netTotal, 0);
            if (inv.method !== 'credit') inv.paid = inv.total;
            if (inv.paid > inv.total) inv.paid = inv.total;
            inv.remaining = inv.total - inv.paid;

            const wh = inv.warehouse || 'main';
            inv.items.forEach(it => {
                const p = products.find(prod => String(prod.code).trim() === String(it.code).trim());
                if (!p) return;
                if (inv.type === 'مشتريات' || inv.type === 'مرتجع مبيعات') {
                    if (wh === 'main') p.stockMain += it.qty;
                    else p.stockSub += it.qty;
                } else {
                    if (wh === 'main') p.stockMain -= it.qty;
                    else p.stockSub -= it.qty;
                }
            });

            const paidMethod = inv.paidMethod || (inv.method === 'credit' ? 'cash' : inv.method);
            if (inv.paid > 0) {
                const invRef = `${inv.type}_${inv.ledger}`;
                if (inv.type === 'مشتريات') {
                    treasury.transactions.unshift({ date: inv.date, type: 'صرف مشتريات', method: paidMethod, amount: inv.paid, note: `شراء من ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
                } else if (inv.type === 'مبيعات') {
                    treasury.transactions.unshift({ date: inv.date, type: 'وارد مبيعات', method: paidMethod, amount: inv.paid, note: `مبيعات لـ ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
                } else if (inv.type === 'مرتجع مبيعات') {
                    treasury.transactions.unshift({ date: inv.date, type: 'مرتجع مبيعات', method: paidMethod, amount: inv.paid, note: `مرتجع مبيعات من ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
                } else if (inv.type === 'مرتجع مشتريات') {
                    treasury.transactions.unshift({ date: inv.date, type: 'مرتجع مشتريات', method: paidMethod, amount: inv.paid, note: `مرتجع مشتريات إلى ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
                }
            }

            if (inv.remaining > 0) {
                const party = parties.find(p => p.name === inv.partyName && p.type === inv.partyType);
                if (party) {
                    if (inv.type === 'مشتريات' || inv.type === 'مبيعات') party.balance += inv.remaining;
                    else party.balance -= inv.remaining;
                }
            }
        }
    }
    Object.keys(localStorage).forEach(key => {
        if (key.startsWith('erp_draft_')) {
            try {
                const d = JSON.parse(localStorage.getItem(key));
                if (d && Array.isArray(d.items)) {
                    d.items = d.items.filter(it => !isMatch(it));
                    localStorage.setItem(key, JSON.stringify(d));
                }
            } catch (e) {}
        }
    });

    products = products.filter(p => !isMatch(p));
    openingRecords = openingRecords.filter(o => !isMatch(o));
    wasteRecords = wasteRecords.filter(w => !isMatch(w));
    stockTransfers = stockTransfers.filter(t => !isMatch(t));

    ['purchase', 'sale', 'saleReturn', 'purchaseReturn'].forEach(m => {
        const invType = modeToTypeMap[m];
        const pg = String(activePageNum[m] || '1');
        const matchingInv = invoices.find(inv => inv.type === invType && String(inv.ledger).trim() === pg);
        carts[m] = matchingInv ? JSON.parse(JSON.stringify(matchingInv.items)) : (carts[m] || []).filter(it => !isMatch(it));
        syncAutoPaidAmount(m);
        renderCart(m);
    });

    recalculateTreasuryFromTransactions();
}

function removeCartItem(mode, index) {
    const item = carts[mode][index];
    if (!item) return;

    if (mode === 'purchase') {
        if (!confirm(`⚠️ حذف "${item.name}" من المشتريات سيحذفه نهائياً من المخزن والمبيعات والمرتجعات والخزينة والعملاء والموردين. هل أنت متأكد؟`)) return;
        purgeProductCompletely(item.code, item.name);
        saveAll();
        return;
    }

    carts[mode].splice(index, 1);
    syncAutoPaidAmount(mode);
    syncCurrentInvoiceToSystem(mode);
}

function revertInvoiceEffects(savedInv) {
    const wh = savedInv.warehouse || 'main';
    savedInv.items.forEach(item => {
        const prod = products.find(p => String(p.code).trim() === String(item.code).trim());
        if (!prod) return;
        if (savedInv.type === 'مشتريات' || savedInv.type === 'مرتجع مبيعات') {
            if (wh === 'main') prod.stockMain -= item.qty;
            else prod.stockSub -= item.qty;
        } else if (savedInv.type === 'مبيعات' || savedInv.type === 'مرتجع مشتريات') {
            if (wh === 'main') prod.stockMain += item.qty;
            else prod.stockSub += item.qty;
        }
    });

    const targetRef = `${savedInv.type}_${savedInv.ledger}`;
    const ledgerTag = `(فاتورة ${savedInv.ledger})`;
    const typeLabelMap = {
        'مشتريات': 'صرف مشتريات',
        'مبيعات': 'وارد مبيعات',
        'مرتجع مبيعات': 'مرتجع مبيعات',
        'مرتجع مشتريات': 'مرتجع مشتريات'
    };
    const expectedTransType = typeLabelMap[savedInv.type];

    treasury.transactions = (treasury.transactions || []).filter(t => {
        if (t.invRef === targetRef) return false;
        if (t.type === expectedTransType && String(t.note || '').includes(ledgerTag)) return false;
        return true;
    });

    if (savedInv.remaining !== 0 && savedInv.partyName) {
        const party = parties.find(p => p.name === savedInv.partyName && p.type === savedInv.partyType);
        if (party) {
            if (savedInv.type === 'مشتريات' || savedInv.type === 'مبيعات') {
                party.balance -= savedInv.remaining;
            } else {
                party.balance += savedInv.remaining;
            }
        }
    }

    recalculateTreasuryFromTransactions();
}
function syncCurrentInvoiceToSystem(mode) {
    const invType = modeToTypeMap[mode];
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const items = carts[mode] || [];

    const existingIdx = invoices.findIndex(inv => inv.type === invType && String(inv.ledger).trim() === ledger);
    let existingDate = new Date().toLocaleDateString('ar-EG');
    let existingId = Date.now();

    if (existingIdx !== -1) {
        existingDate = invoices[existingIdx].date;
        existingId = invoices[existingIdx].id;
        revertInvoiceEffects(invoices[existingIdx]);
        invoices.splice(existingIdx, 1);
    }

    if (!items.length) {
        localStorage.removeItem(`erp_draft_${mode}_${ledger}`);
        saveAll();
        renderCart(mode);
        return;
    }

    const total = items.reduce((sum, i) => sum + i.netTotal, 0);
    const warehouse = document.getElementById(`${mode}Warehouse`).value;
    const method = document.getElementById(`${mode}Payment`).value;
    const paidInputRaw = document.getElementById(`${mode}Paid`).value.trim();

    let paid = 0;
    if (method === 'credit') {
        paid = paidInputRaw !== '' ? Math.max(0, parseFloat(paidInputRaw) || 0) : 0;
    } else {
        paid = paidInputRaw !== '' ? Math.max(0, parseFloat(paidInputRaw) || 0) : total;
    }
    if (paid > total) paid = total;
    const remaining = total - paid;
    const paidMethod = method === 'credit' ? 'cash' : method;

    const isSupplierMode = (mode === 'purchase' || mode === 'purchaseReturn');
    const partyType = isSupplierMode ? 'supplier' : 'customer';
    const defaultCashName = isSupplierMode ? 'مورد نقدي' : 'عميل نقدي';
    const rawName = document.getElementById(`${mode}Party`).value;
    const party = getOrCreateParty(rawName, partyType, defaultCashName);
    const partyName = party ? party.name : defaultCashName;

    items.forEach(i => {
        let p = products.find(prod => prod.code === i.code);
        if (!p && mode === 'purchase') {
            p = {
                code: i.code,
                name: i.name,
                partyName: partyName,
                ledger: ledger,
                buyPrice: i.buyPrice,
                wholesalePrice: i.wholesalePrice || i.sellPrice,
                sellPrice: i.sellPrice,
                stockMain: 0,
                stockSub: 0
            };
            products.push(p);
        }
        if (p) {
            if (mode === 'purchase' || mode === 'saleReturn') {
                if (warehouse === 'main') p.stockMain += i.qty;
                else p.stockSub += i.qty;
            } else if (mode === 'sale' || mode === 'purchaseReturn') {
                if (warehouse === 'main') p.stockMain -= i.qty;
                else p.stockSub -= i.qty;
            }
            if (mode === 'purchase') {
                p.name = i.name;
                p.partyName = partyName;
                p.ledger = ledger;
                p.buyPrice = i.buyPrice;
                p.wholesalePrice = i.wholesalePrice || i.sellPrice;
                p.sellPrice = i.sellPrice;
            }
        }
    });

    const invRef = `${invType}_${ledger}`;
    if (paid > 0) {
        if (mode === 'purchase') {
            treasury.transactions.unshift({ date: existingDate, type: 'صرف مشتريات', method: paidMethod, amount: paid, note: `شراء من ${partyName} (فاتورة ${ledger})`, invRef });
        } else if (mode === 'sale') {
            treasury.transactions.unshift({ date: existingDate, type: 'وارد مبيعات', method: paidMethod, amount: paid, note: `مبيعات لـ ${partyName} (فاتورة ${ledger})`, invRef });
        } else if (mode === 'saleReturn') {
            treasury.transactions.unshift({ date: existingDate, type: 'مرتجع مبيعات', method: paidMethod, amount: paid, note: `مرتجع مبيعات من ${partyName} (فاتورة ${ledger})`, invRef });
        } else if (mode === 'purchaseReturn') {
            treasury.transactions.unshift({ date: existingDate, type: 'مرتجع مشتريات', method: paidMethod, amount: paid, note: `مرتجع مشتريات إلى ${partyName} (فاتورة ${ledger})`, invRef });
        }
    }

    if (remaining > 0 && party) {
        if (mode === 'purchase' || mode === 'sale') {
            party.balance += remaining;
        } else {
            party.balance -= remaining;
        }
    }

    invoices.unshift({
        id: existingId,
        type: invType,
        partyName,
        partyType,
        warehouse,
        ledger,
        items: JSON.parse(JSON.stringify(items)),
        total,
        paid,
        remaining,
        method,
        paidMethod,
        date: existingDate
    });

    saveAll();
    renderCart(mode);
}

function clearCurrentCart() {
    const mode = tabToMode[currentTab];
    if (!mode) return;
    const invType = modeToTypeMap[mode];
    const pageNum = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const savedIndex = invoices.findIndex(inv => inv.type === invType && String(inv.ledger).trim() === pageNum);

    if (savedIndex !== -1) {
        if (mode === 'purchase') {
            if (!confirm(`⚠️ حذف فاتورة المشتريات رقم (${pageNum}) سيحذف جميع أصنافها نهائياً من المخزن والمبيعات والمرتجعات والخزينة والعملاء والموردين. هل أنت متأكد؟`)) return;
            const itemsToPurge = [...invoices[savedIndex].items];
            itemsToPurge.forEach(it => purgeProductCompletely(it.code, it.name));
        } else {
            if (!confirm(`⚠️ هل تريد حذف الفاتورة رقم (${pageNum}) من (${invType}) نهائياً وعكس تأثيرها من الخزينة والمخزن؟`)) return;
            revertInvoiceEffects(invoices[savedIndex]);
            invoices.splice(savedIndex, 1);
        }
    } else {
        if (!carts[mode].length && !document.getElementById(`${mode}Party`).value.trim()) return;
        if (!confirm('هل تريد مسح بيانات هذه الفاتورة المفتوحة؟')) return;
    }

    carts[mode] = [];
    document.getElementById(`${mode}Party`).value = '';
    document.getElementById(`${mode}Payment`).value = 'cash';
    if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = '';
    localStorage.removeItem(`erp_draft_${mode}_${pageNum}`);

    saveAll();
    renderCart(mode);
}

function updateFooterTotals() {
    const mode = tabToMode[currentTab];
    const items = carts[mode] || [];
    let total = 0, totalDiscount = 0;
    items.forEach(item => {
        total += item.netTotal;
        totalDiscount += item.discount;
    });
    document.getElementById('footerCount').innerText = items.length;
    document.getElementById('footerDiscount').innerText = totalDiscount.toFixed(2);
    document.getElementById('footerTotal').innerText = total.toFixed(2);
}

function getOrCreateParty(nameInput, partyType, defaultCashName) {
    const cleanName = nameInput.trim() || defaultCashName;
    if (cleanName === defaultCashName) return null;
    let party = parties.find(p => p.name === cleanName && p.type === partyType);
    if (!party) {
        party = { id: Date.now(), name: cleanName, type: partyType, phone: '-', balance: 0, payments: [] };
        parties.push(party);
    }
    return party;
}
// --- إدارة العملاء والموردين وكشف الحساب ---
let currentModalPartyId = null;

function addParty(type) {
    const prefix = type === 'customer' ? 'cust' : 'supp';
    const name = document.getElementById(`${prefix}Name`).value.trim();
    const phone = document.getElementById(`${prefix}Phone`).value.trim() || '-';
    const balance = parseFloat(document.getElementById(`${prefix}Balance`).value) || 0;

    if (!name) return alert('⚠️ أدخل الاسم أولاً!');
    parties.push({ id: Date.now(), name, type, phone, balance, payments: [] });

    document.getElementById(`${prefix}Name`).value = '';
    document.getElementById(`${prefix}Phone`).value = '';
    document.getElementById(`${prefix}Balance`).value = '';
    saveAll();
}

function settleParty(id) {
    const party = parties.find(p => p.id === id);
    if (!party) return;

    const actionText = party.type === 'customer' ? 'تحصيل من العميل' : 'سداد للمورد';
    const amount = parseFloat(prompt(`أدخل مبلغ ${actionText} (${party.name}) - المتبقي: ${party.balance.toFixed(2)} ج.م:`)) || 0;
    if (amount <= 0) return;

    const method = prompt('اختر طريقة الدفع: اكتب 1 للكاش | 2 لفودافون كاش | 3 لإنستا باي', '1');
    const methodMap = { '1': 'cash', '2': 'vodafone', '3': 'instapay' };
    const payMethod = methodMap[method] || 'cash';
    const date = new Date().toLocaleDateString('ar-EG');

    party.balance -= amount;
    if (!party.payments) party.payments = [];
    party.payments.unshift({ date, method: payMethod, amount });

    if (party.type === 'customer') {
        treasury[payMethod] += amount;
        treasury.transactions.unshift({ date, type: 'تحصيل آجل', method: payMethod, amount, note: `تحصيل من العميل ${party.name}` });
    } else {
        treasury[payMethod] -= amount;
        treasury.transactions.unshift({ date, type: 'سداد آجل', method: payMethod, amount, note: `سداد للمورد ${party.name}` });
    }

    saveAll();
}

function deleteParty(id) {
    const party = parties.find(p => p.id === id);
    if (!party) return;

    const msg = party.type === 'supplier'
        ? `⚠️ حذف المورد "${party.name}" سيحذف جميع فواتيره وأصنافه نهائياً من المشتريات والمخزن والمبيعات والخزينة. هل أنت متأكد؟`
        : `⚠️ حذف العميل "${party.name}" سيحذف فواتيره ويعكس تأثيرها من المبيعات والمخزن والخزينة. هل أنت متأكد؟`;

    if (!confirm(msg)) return;

    const partyInvoices = invoices.filter(inv => inv.partyName === party.name && inv.partyType === party.type);

    if (party.type === 'supplier') {
        partyInvoices.forEach(inv => {
            if (inv.type === 'مشتريات') {
                const itemsToPurge = [...inv.items];
                itemsToPurge.forEach(it => purgeProductCompletely(it.code, it.name));
            } else {
                revertInvoiceEffects(inv);
                invoices = invoices.filter(x => x.id !== inv.id);
            }
        });
    } else {
        partyInvoices.forEach(inv => {
            revertInvoiceEffects(inv);
            invoices = invoices.filter(x => x.id !== inv.id);
        });
    }

    ['purchase', 'sale', 'saleReturn', 'purchaseReturn'].forEach(m => {
        const invType = modeToTypeMap[m];
        const pg = String(activePageNum[m] || '1');
        const matchingInv = invoices.find(inv => inv.type === invType && String(inv.ledger).trim() === pg);
        carts[m] = matchingInv ? JSON.parse(JSON.stringify(matchingInv.items)) : [];
        if (!matchingInv && document.getElementById(`${m}Party`).value.trim() === party.name) {
            document.getElementById(`${m}Party`).value = '';
            if (document.getElementById(`${m}Paid`)) document.getElementById(`${m}Paid`).value = '';
        }
        syncAutoPaidAmount(m);
        renderCart(m);
    });

    parties = parties.filter(p => p.id !== id);
    saveAll();
}

function showPartyDetails(id) {
    currentModalPartyId = id;
    if (document.getElementById('modalPageSearch')) document.getElementById('modalPageSearch').value = '';
    if (document.getElementById('modalItemSearch')) document.getElementById('modalItemSearch').value = '';
    filterPartyStatementByPage();
    document.getElementById('partyModal').style.display = 'flex';
}
function filterPartyStatementByPage() {
    const party = parties.find(p => p.id === currentModalPartyId);
    if (!party) return;

    const pageSearch = document.getElementById('modalPageSearch') ? document.getElementById('modalPageSearch').value.trim() : '';
    const itemSearch = document.getElementById('modalItemSearch') ? document.getElementById('modalItemSearch').value.trim().toLowerCase() : '';

    let partyInvoices = invoices.filter(inv => inv.partyName === party.name && inv.partyType === party.type);

    if (pageSearch) {
        partyInvoices = partyInvoices.filter(inv => String(inv.ledger).trim() === pageSearch);
    }

    const methodNames = { cash: 'كاش', vodafone: 'فودافون كاش', instapay: 'إنستا باي', credit: 'آجل' };

    let totalMainDeals = 0;
    let totalReturns = 0;
    let totalPaid = 0;

    partyInvoices.forEach(inv => {
        if (itemSearch) {
            const matchingItemsSum = inv.items
                .filter(it => String(it.name).toLowerCase().includes(itemSearch) || String(it.code).toLowerCase().includes(itemSearch))
                .reduce((s, it) => s + it.netTotal, 0);
            if (inv.type === 'مبيعات' || inv.type === 'مشتريات') totalMainDeals += matchingItemsSum;
            else totalReturns += matchingItemsSum;
        } else {
            if (inv.type === 'مبيعات' || inv.type === 'مشتريات') totalMainDeals += inv.total;
            else totalReturns += inv.total;
            totalPaid += inv.paid;
        }
    });

    if (!pageSearch && !itemSearch && party.payments) {
        party.payments.forEach(pay => totalPaid += pay.amount);
    }

    document.getElementById('modalPartyTitle').innerText = `كشف حساب ${party.type === 'customer' ? 'العميل' : 'المورد'}: ${party.name}`;
    document.getElementById('modalPartyPhone').innerText = `رقم الهاتف: ${party.phone || '-'}`;

    const mainLabel = party.type === 'customer' ? 'إجمالي المبيعات' : 'إجمالي المشتريات';
    document.getElementById('modalPartySummary').innerHTML = `
        <span style="color:#1e3a8a;">${mainLabel}: ${totalMainDeals.toFixed(2)} ج.م</span>
        <span style="color:#ea580c;">إجمالي المرتجعات: ${totalReturns.toFixed(2)} ج.م</span>
        <span style="color:#16a34a;">إجمالي المسدد: ${totalPaid.toFixed(2)} ج.م</span>
        <span style="color:#dc2626;">الرصيد المتبقي: ${party.balance.toFixed(2)} ج.م</span>
    `;

    const itemsSectionTitle = party.type === 'supplier' ? 'البنود والأصناف المشتراة من هذا المورد:' : 'البنود والأصناف المباعة لهذا العميل:';
    let html = `<h4><i class="bi bi-box-seam"></i> ${itemsSectionTitle} ${pageSearch ? `(فاتورة رقم ${pageSearch})` : ''} ${itemSearch ? `(صنف: ${itemSearch})` : ''}</h4>`;

    let allItemsRows = '';
    partyInvoices.forEach(inv => {
        inv.items.forEach(item => {
            if (itemSearch && !String(item.name).toLowerCase().includes(itemSearch) && !String(item.code).toLowerCase().includes(itemSearch)) {
                return;
            }
            const unitPrice = item.buyPrice !== undefined ? item.buyPrice : (item.price || 0);
            allItemsRows += `<tr>
                <td>${inv.date}</td>
                <td><span style="color:#1e3a8a;font-weight:bold;">${inv.ledger || '1'}</span></td>
                <td>${inv.type}</td>
                <td>${item.code || '-'}</td>
                <td><strong>${item.name}</strong></td>
                <td>${item.qty}</td>
                <td>${unitPrice.toFixed(2)}</td>
                <td>${(item.discount || 0).toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
            </tr>`;
        });
    });

    if (!allItemsRows) {
        html += '<p style="color:#64748b; margin-bottom:15px;">لا توجد بنود مسجلة مطابقة للبحث.</p>';
    } else {
        html += `<table style="margin-bottom:20px;">
            <thead>
                <tr>
                    <th>التاريخ</th>
                    <th>الفاتورة</th>
                    <th>نوع الحركة</th>
                    <th>الكود</th>
                    <th>اسم الصنف</th>
                    <th>الكمية</th>
                    <th>السعر</th>
                    <th>الخصم</th>
                    <th>الصافي</th>
                </tr>
            </thead>
            <tbody>${allItemsRows}</tbody>
        </table>`;
    }

    const filteredInvoicesForSummary = itemSearch
        ? partyInvoices.filter(inv => inv.items.some(it => String(it.name).toLowerCase().includes(itemSearch) || String(it.code).toLowerCase().includes(itemSearch)))
        : partyInvoices;

    html += `<h4><i class="bi bi-receipt"></i> ملخص الفواتير:</h4>`;
    if (!filteredInvoicesForSummary.length) {
        html += '<p style="color:#64748b; margin-bottom:15px;">لا توجد فواتير مطابقة لهذا البحث.</p>';
    } else {
        html += `<table style="margin-bottom:18px;">
            <thead>
                <tr><th>النوع</th><th>رقم الفاتورة</th><th>التاريخ</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th></tr>
            </thead><tbody>`;
        filteredInvoicesForSummary.forEach(inv => {
            html += `<tr>
                <td><strong>${inv.type}</strong></td>
                <td><span style="color:#1e3a8a;font-weight:bold;">${inv.ledger || '1'}</span></td>
                <td>${inv.date}</td>
                <td>${inv.total.toFixed(2)}</td>
                <td>${inv.paid.toFixed(2)}</td>
                <td style="color:#dc2626;font-weight:bold;">${inv.remaining.toFixed(2)}</td>
            </tr>`;
        });
        html += '</tbody></table>';
    }

    if (!pageSearch && !itemSearch && party.payments && party.payments.length) {
        html += '<h4><i class="bi bi-cash-coin"></i> سجل دفعات التحصيل / السداد النقدي:</h4><table><thead><tr><th>التاريخ</th><th>طريقة الدفع</th><th>المبلغ</th></tr></thead><tbody>';
        party.payments.forEach(pay => {
            html += `<tr><td>${pay.date}</td><td>${methodNames[pay.method] || pay.method}</td><td><strong>${pay.amount.toFixed(2)} ج.م</strong></td></tr>`;
        });
        html += '</tbody></table>';
    }

    document.getElementById('modalPartyDetails').innerHTML = html;
}

function resetCurrentPartyStatement() {
    const party = parties.find(p => p.id === currentModalPartyId);
    if (!party) return;

    const msg = party.type === 'supplier'
        ? `⚠️ تنبيه: تصفير حساب المورد (${party.name}) سيحذف فواتير مشترياته وأصنافه نهائياً من المشتريات والمخزن والمبيعات والخزينة. هل أنت متأكد؟`
        : `⚠️ تنبيه: تصفير حساب العميل (${party.name}) سيحذف فواتيره ويعكس تأثيرها من المبيعات والمخزن والخزينة. هل أنت متأكد؟`;

    if (!confirm(msg)) return;

    const partyInvoices = invoices.filter(inv => inv.partyName === party.name && inv.partyType === party.type);

    if (party.type === 'supplier') {
        partyInvoices.forEach(inv => {
            if (inv.type === 'مشتريات') {
                const itemsToPurge = [...inv.items];
                itemsToPurge.forEach(it => purgeProductCompletely(it.code, it.name));
            } else {
                revertInvoiceEffects(inv);
                invoices = invoices.filter(x => x.id !== inv.id);
            }
        });
    } else {
        partyInvoices.forEach(inv => {
            revertInvoiceEffects(inv);
            invoices = invoices.filter(x => x.id !== inv.id);
        });
    }

    ['purchase', 'sale', 'saleReturn', 'purchaseReturn'].forEach(m => {
        const invType = modeToTypeMap[m];
        const pg = String(activePageNum[m] || '1');
        const matchingInv = invoices.find(inv => inv.type === invType && String(inv.ledger).trim() === pg);
        carts[m] = matchingInv ? JSON.parse(JSON.stringify(matchingInv.items)) : [];
        if (!matchingInv && document.getElementById(`${m}Party`).value.trim() === party.name) {
            document.getElementById(`${m}Party`).value = '';
            if (document.getElementById(`${m}Paid`)) document.getElementById(`${m}Paid`).value = '';
        }
        syncAutoPaidAmount(m);
        renderCart(m);
    });

    party.balance = 0;
    party.payments = [];

    saveAll();
    filterPartyStatementByPage();
    alert(`✅ تم تصفير كشف حساب "${party.name}" وعكس جميع بنوده من المشتريات والمخزن والخزينة بنجاح!`);
}

function resetCurrentPartyStatement() {
    const party = parties.find(p => p.id === currentModalPartyId);
    if (!party) return;

    if (!confirm(`⚠️ تنبيه: هل تريد تصفير كشف حساب (${party.name}) بالكامل ليصبح 0.00 ج.م؟`)) return;

    party.balance = 0;
    party.payments = [];
    invoices = invoices.filter(inv => !(inv.partyName === party.name && inv.partyType === party.type));

    saveAll();
    filterPartyStatementByPage();
    alert(`✅ تم تصفير كشف حساب "${party.name}" بنجاح وأصبحت جميع الأرصدة 0.00 ج.م!`);
}

function closeModal() {
    document.getElementById('partyModal').style.display = 'none';
}

function printPartyStatement() {
    const title = document.getElementById('modalPartyTitle').innerText;
    const phone = document.getElementById('modalPartyPhone').innerText;
    const summary = document.getElementById('modalPartySummary').innerHTML;
    const details = document.getElementById('modalPartyDetails').innerHTML;
    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `${getPrintHeaderHtml()}<div style="text-align:center;margin-bottom:15px;"><h2>${title}</h2><p style="font-weight:bold;margin:4px 0;">${phone}</p><p>${summary}</p></div>${details}`;
    window.print();
}

// --- قائمة النقدية المنسدلة وحسابات الخزينة والأرباح ---
function toggleCashBreakdown(e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('cashBreakdownDropdown');
    if (menu) menu.classList.toggle('open');
}

document.addEventListener('click', function() {
    const menu = document.getElementById('cashBreakdownDropdown');
    if (menu) menu.classList.remove('open');
});

function calculateFinancialSummary() {
    recalculateTreasuryFromTransactions();
    const totalCash = (treasury.cash || 0) + (treasury.vodafone || 0) + (treasury.instapay || 0);

    let grossSales = 0;
    let saleReturnsTotal = 0;
    let grossPurchases = 0;
    let purchaseReturnsTotal = 0;
    let salesGrossProfit = 0;

    invoices.forEach(inv => {
        if (inv.type === 'مبيعات') {
            grossSales += inv.total;
            inv.items.forEach(it => {
                const prod = products.find(p => p.code === it.code);
                const buyCost = it.costPrice !== undefined ? it.costPrice : (prod ? prod.buyPrice : 0);
                salesGrossProfit += it.netTotal - (it.qty * buyCost);
            });
        } else if (inv.type === 'مرتجع مبيعات') {
            saleReturnsTotal += inv.total;
            inv.items.forEach(it => {
                const prod = products.find(p => p.code === it.code);
                const buyCost = it.costPrice !== undefined ? it.costPrice : (prod ? prod.buyPrice : 0);
                salesGrossProfit -= it.netTotal - (it.qty * buyCost);
            });
        } else if (inv.type === 'مشتريات') {
            grossPurchases += inv.total;
        } else if (inv.type === 'مرتجع مشتريات') {
            purchaseReturnsTotal += inv.total;
        }
    });

    const netSales = grossSales - saleReturnsTotal;
    const netPurchases = grossPurchases - purchaseReturnsTotal;

    let manualAndSalaryExpenses = 0;
    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            manualAndSalaryExpenses += t.amount;
        }
    });
    const wasteLoss = (wasteRecords || []).reduce((sum, w) => sum + (w.totalLoss || 0), 0);
    const totalExpenses = manualAndSalaryExpenses + wasteLoss;

    const actualNetProfit = netSales - netPurchases - totalExpenses;

    return {
        totalCash,
        netSales,
        totalExpenses,
        salesGrossProfit,
        actualNetProfit
    };
}

function resetAllTreasuryAndProfit() {
    if (!confirm('⚠️ تنبيه: هل تريد عمل ريفرش شامل لتصفير الخزينة وسجل الحركات لبداية دورة 30 يوم جديدة؟')) return;

    treasury = {
        cash: 0,
        vodafone: 0,
        instapay: 0,
        transactions: []
    };

    saveAll();
    alert('✅ تم تصفير الخزينة وسجل حركات الخزينة بنجاح!');
}

function addTreasuryTransaction() {
    const type = document.getElementById('transType').value;
    const method = document.getElementById('transMethod').value;
    const amount = parseFloat(document.getElementById('transAmount').value) || 0;
    const note = document.getElementById('transNote').value.trim() || 'حركة يدوية';
    if (amount <= 0) return alert('أدخل مبلغاً صحيحاً');

    treasury.transactions.unshift({
        date: new Date().toLocaleDateString('ar-EG'),
        type: type === 'in' ? 'إيداع' : 'مصروفات',
        method,
        amount,
        note
    });
    document.getElementById('transAmount').value = '';
    document.getElementById('transNote').value = '';
    saveAll();
}

function deleteTreasuryTransaction(idx) {
    const trans = treasury.transactions[idx];
    if (!trans) return;

    if (!confirm(`⚠️ هل تريد حذف هذه الحركة (${trans.type} - ${trans.amount} ج.م) وعكس تأثيرها من السيستم بالكامل؟`)) return;

    if (trans.invRef) {
        const [invType, invLedger] = trans.invRef.split('_');
        const invIdx = invoices.findIndex(inv => inv.type === invType && String(inv.ledger).trim() === String(invLedger).trim());

        if (invIdx !== -1) {
            const inv = invoices[invIdx];
            if (inv.type === 'مشتريات') {
                const itemsToPurge = [...inv.items];
                itemsToPurge.forEach(it => purgeProductCompletely(it.code, it.name));
                saveAll();
                return;
            } else {
                const modeKey = Object.keys(modeToTypeMap).find(k => modeToTypeMap[k] === inv.type);
                revertInvoiceEffects(inv);
                invoices.splice(invIdx, 1);

                if (modeKey && String(activePageNum[modeKey]) === String(inv.ledger)) {
                    carts[modeKey] = [];
                    document.getElementById(`${modeKey}Party`).value = '';
                    if (document.getElementById(`${modeKey}Paid`)) document.getElementById(`${modeKey}Paid`).value = '';
                    localStorage.removeItem(`erp_draft_${modeKey}_${inv.ledger}`);
                    renderCart(modeKey);
                }

                saveAll();
                return;
            }
        }
    }

    treasury.transactions.splice(idx, 1);
    saveAll();
}

// --- شؤون العمال ---
function addEmployee() {
    const name = document.getElementById('empName').value.trim();
    const baseSalary = parseFloat(document.getElementById('empSalary').value) || 0;
    if (!name || baseSalary <= 0) return alert('أدخل اسم العامل والمرتب');
    employees.push({ id: Date.now(), name, baseSalary, absences: 0, advances: 0 });
    document.getElementById('empName').value = '';
    document.getElementById('empSalary').value = '';
    saveAll();
}

function empAction(id, action) {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;

    if (action === 'absence') emp.absences += 1;
    else if (action === 'advance') {
        const val = parseFloat(prompt('أدخل قيمة السلفة:')) || 0;
        if (val > 0) {
            emp.advances += val;
            treasury.transactions.unshift({ date: new Date().toLocaleDateString('ar-EG'), type: 'سلفة عامل', method: 'cash', amount: val, note: `سلفة لـ ${emp.name}` });
        }
    } else if (action === 'pay') {
        const net = emp.baseSalary - (e.absences * (emp.baseSalary / 30)) - emp.advances;
        if (confirm(`صرف صافي راتب (${net.toFixed(2)} ج.م) لـ ${emp.name}؟`)) {
            treasury.transactions.unshift({ date: new Date().toLocaleDateString('ar-EG'), type: 'صرف راتب', method: 'cash', amount: net, note: `راتب ${emp.name}` });
            emp.absences = 0; emp.advances = 0;
        }
    } else if (action === 'delete') {
        if (confirm(`⚠️ هل أنت متأكد من حذف العامل "${emp.name}" نهائياً؟`)) {
            employees = employees.filter(e => e.id !== id);
        }
    }
    saveAll();
}

function exportBackup() {
    const blob = new Blob([JSON.stringify({ products, invoices, parties, treasury, employees, wasteRecords, openingRecords, stockTransfers })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ERP_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
}

function importBackup(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        const data = JSON.parse(e.target.result);
        products = data.products || [];
        invoices = data.invoices || [];
        parties = data.parties || [];
        treasury = data.treasury || { cash: 0, vodafone: 0, instapay: 0, transactions: [] };
        employees = data.employees || [];
        wasteRecords = data.wasteRecords || [];
        openingRecords = data.openingRecords || [];
        stockTransfers = data.stockTransfers || [];
        saveAll();
        alert('✅ تم استعادة النسخة الاحتياطية بنجاح!');
    };
    reader.readAsText(file);
}
// --- التبديل بين أقسام المخزن (الأرصدة / الإهلاك / بضاعة أول المدة / حركة الأصناف) ---
function switchInventoryView(view) {
    const sections = {
        stock: document.getElementById('invStockSection'),
        waste: document.getElementById('invWasteSection'),
        opening: document.getElementById('invOpeningSection'),
        history: document.getElementById('invHistorySection')
    };
    const buttons = {
        stock: document.getElementById('btnInvStockView'),
        waste: document.getElementById('btnInvWasteView'),
        opening: document.getElementById('btnInvOpeningView'),
        history: document.getElementById('btnInvHistoryView')
    };

    Object.keys(sections).forEach(k => {
        if (sections[k]) sections[k].style.display = (k === view) ? 'block' : 'none';
        if (buttons[k]) buttons[k].className = (k === view) ? 'btn-save' : 'btn-primary';
    });

    if (view === 'stock') filterInventory();
    else if (view === 'waste') renderWasteRecords();
    else if (view === 'opening') renderOpeningRecords();
    else if (view === 'history') renderItemHistory();
}

// --- 1. إهلاك / هالك ---
function lookupWasteProduct() {
    const code = document.getElementById('waste_code').value.trim().toLowerCase();
    const warehouse = document.getElementById('wasteWarehouse').value;
    const prod = products.find(p => String(p.code).trim().toLowerCase() === code);

    if (prod) {
        document.getElementById('waste_name').value = prod.name;
        document.getElementById('waste_stock').value = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById('waste_cost').value = (prod.buyPrice || 0).toFixed(2);
    } else {
        document.getElementById('waste_stock').value = '0';
        document.getElementById('waste_cost').value = '';
    }
}

function lookupWasteProductByName() {
    const nameInput = document.getElementById('waste_name').value.trim().toLowerCase();
    const warehouse = document.getElementById('wasteWarehouse').value;
    const prod = products.find(p => String(p.name).trim().toLowerCase() === nameInput);

    if (prod) {
        document.getElementById('waste_code').value = prod.code;
        document.getElementById('waste_stock').value = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById('waste_cost').value = (prod.buyPrice || 0).toFixed(2);
    }
}

function addWasteItem() {
    const code = document.getElementById('waste_code').value.trim();
    const name = document.getElementById('waste_name').value.trim();
    const warehouse = document.getElementById('wasteWarehouse').value;
    const qty = parseFloat(document.getElementById('waste_qty').value) || 0;
    const note = document.getElementById('waste_note').value.trim() || 'إهلاك / تالف';

    const prod = products.find(p => String(p.code).trim() === code || String(p.name).trim().toLowerCase() === name.toLowerCase());
    if (!prod) return alert('⚠️ الصنف غير موجود في المخزن!');
    if (qty <= 0) return alert('⚠️ الكمية الهالكة يجب أن تكون أكبر من صفر!');

    const unitCost = prod.buyPrice || 0;
    const totalLoss = qty * unitCost;

    if (warehouse === 'main') prod.stockMain = (prod.stockMain || 0) - qty;
    else prod.stockSub = (prod.stockSub || 0) - qty;

    wasteRecords.unshift({
        id: Date.now(),
        date: new Date().toLocaleDateString('ar-EG'),
        warehouse,
        code: prod.code,
        name: prod.name,
        qty,
        unitCost,
        totalLoss,
        note
    });

    ['waste_code', 'waste_name', 'waste_stock', 'waste_cost', 'waste_note'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('waste_qty').value = '1';
    saveAll();
    document.getElementById('waste_code').focus();
}

function deleteWasteRecord(id) {
    const idx = wasteRecords.findIndex(w => w.id === id);
    if (idx === -1) return;
    const rec = wasteRecords[idx];
    if (!confirm(`⚠️ هل تريد حذف سجل الإهلاك لـ "${rec.name}" وإرجاع الكمية (${rec.qty}) للمخزن؟`)) return;

    const prod = products.find(p => p.code === rec.code);
    if (prod) {
        if (rec.warehouse === 'main') prod.stockMain += rec.qty;
        else prod.stockSub += rec.qty;
    }

    wasteRecords.splice(idx, 1);
    saveAll();
}

function renderWasteRecords() {
    const tbody = document.getElementById('wasteBody');
    if (!tbody) return;
    tbody.innerHTML = wasteRecords.length ? wasteRecords.map(w => `
        <tr>
            <td>${w.date}</td>
            <td>${w.warehouse === 'main' ? 'المخزن الرئيسي' : 'المخزن الفرعي (2)'}</td>
            <td>${w.code}</td>
            <td><strong>${w.name}</strong></td>
            <td style="color:#dc2626; font-weight:bold;">${w.qty}</td>
            <td>${w.unitCost.toFixed(2)}</td>
            <td><strong style="color:#dc2626;">${w.totalLoss.toFixed(2)} ج.م</strong></td>
            <td>${w.note}</td>
            <td><button class="btn-clear" onclick="deleteWasteRecord(${w.id})"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>
    `).join('') : '<tr><td colspan="9" style="color:#64748b; padding:15px;">لا توجد سجلات إهلاك حتى الآن.</td></tr>';
}

// --- 2. بضاعة أول المدة ---
function handleOpeningNameInput() {
    const nameInput = document.getElementById('opening_name').value.trim();
    const warehouse = document.getElementById('openingWarehouse').value;

    if (!nameInput) {
        document.getElementById('opening_code').value = '';
        document.getElementById('opening_stock').value = '0';
        return;
    }

    const prod = products.find(p => String(p.name).trim().toLowerCase() === nameInput.toLowerCase());
    if (prod) {
        document.getElementById('opening_code').value = prod.code;
        document.getElementById('opening_stock').value = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById('opening_buyPrice').value = prod.buyPrice;
        document.getElementById('opening_wholesalePrice').value = prod.wholesalePrice || prod.sellPrice;
        document.getElementById('opening_sellPrice').value = prod.sellPrice;
        return;
    }

    document.getElementById('opening_code').value = generateNextProductCode();
    document.getElementById('opening_stock').value = '0';
}

function lookupOpeningProduct() {
    const code = document.getElementById('opening_code').value.trim().toLowerCase();
    const warehouse = document.getElementById('openingWarehouse').value;
    const prod = products.find(p => String(p.code).trim().toLowerCase() === code);

    if (prod) {
        document.getElementById('opening_name').value = prod.name;
        document.getElementById('opening_stock').value = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById('opening_buyPrice').value = prod.buyPrice;
        document.getElementById('opening_wholesalePrice').value = prod.wholesalePrice || prod.sellPrice;
        document.getElementById('opening_sellPrice').value = prod.sellPrice;
    } else {
        document.getElementById('opening_stock').value = '0';
    }
}
function addOpeningStockItem() {
    let code = document.getElementById('opening_code').value.trim();
    const name = document.getElementById('opening_name').value.trim();
    const warehouse = document.getElementById('openingWarehouse').value;
    const qty = parseFloat(document.getElementById('opening_qty').value) || 0;
    const buyPrice = parseFloat(document.getElementById('opening_buyPrice').value) || 0;
    const wholesalePrice = parseFloat(document.getElementById('opening_wholesalePrice').value) || 0;
    const sellPrice = parseFloat(document.getElementById('opening_sellPrice').value) || 0;

    if (!code && name) code = generateNextProductCode();
    if (!code || !name) return alert('⚠️ أدخل اسم الصنف أولاً!');
    if (qty <= 0) return alert('⚠️ الكمية يجب أن تكون أكبر من صفر!');

    let prod = products.find(p => p.code === code);
    if (!prod) {
        prod = {
            code,
            name,
            partyName: 'بضاعة أول المدة',
            ledger: '0',
            buyPrice,
            wholesalePrice: wholesalePrice || sellPrice,
            sellPrice,
            stockMain: 0,
            stockSub: 0
        };
        products.push(prod);
    }

    if (warehouse === 'main') prod.stockMain += qty;
    else prod.stockSub += qty;

    prod.name = name;
    prod.buyPrice = buyPrice;
    prod.wholesalePrice = wholesalePrice || sellPrice;
    prod.sellPrice = sellPrice;

    openingRecords.unshift({
        id: Date.now(),
        date: new Date().toLocaleDateString('ar-EG'),
        warehouse,
        code,
        name,
        qty,
        buyPrice,
        wholesalePrice: wholesalePrice || sellPrice,
        sellPrice,
        totalValue: qty * buyPrice
    });

    ['opening_code', 'opening_name', 'opening_stock', 'opening_buyPrice', 'opening_wholesalePrice', 'opening_sellPrice'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('opening_qty').value = '1';
    saveAll();
    document.getElementById('opening_name').focus();
}

function deleteOpeningRecord(id) {
    const idx = openingRecords.findIndex(o => o.id === id);
    if (idx === -1) return;
    const rec = openingRecords[idx];
    if (!confirm(`⚠️ حذف "${rec.name}" من بضاعة أول المدة سيحذفه نهائياً من المخزن والمبيعات والمرتجعات والخزينة والعملاء. هل أنت متأكد؟`)) return;

    purgeProductCompletely(rec.code, rec.name);
    openingRecords = openingRecords.filter(o => o.id !== id);
    saveAll();
}


function renderOpeningRecords() {
    const tbody = document.getElementById('openingStockBody');
    if (!tbody) return;
    tbody.innerHTML = openingRecords.length ? openingRecords.map(o => {
        const prod = products.find(p => String(p.code).trim() === String(o.code).trim());
        const currentQty = prod
            ? (o.warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0))
            : o.qty;
        const currentTotalValue = currentQty * (o.buyPrice || 0);

        return `
        <tr>
            <td>${o.date}</td>
            <td>${o.warehouse === 'main' ? 'المخزن الرئيسي' : 'المخزن الفرعي (2)'}</td>
            <td>${o.code}</td>
            <td><strong>${o.name}</strong></td>
            <td style="color:#15803d; font-weight:bold;">${currentQty}</td>
            <td>${o.buyPrice.toFixed(2)}</td>
            <td>${o.wholesalePrice.toFixed(2)}</td>
            <td>${o.sellPrice.toFixed(2)}</td>
            <td><strong>${currentTotalValue.toFixed(2)} ج.م</strong></td>
            <td><button class="btn-clear" onclick="deleteOpeningRecord(${o.id})"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>
    `;
    }).join('') : '<tr><td colspan="10" style="color:#64748b; padding:15px;">لا توجد أصناف مسجلة في بضاعة أول المدة.</td></tr>';
}


// --- 3. تحويلات المخزن (بين الرئيسي والفرعي) ---
function syncTransferWarehouses(changedSide) {
    const fromEl = document.getElementById('transferFrom');
    const toEl = document.getElementById('transferTo');
    if (changedSide === 'from') {
        toEl.value = fromEl.value === 'main' ? 'sub' : 'main';
    } else {
        fromEl.value = toEl.value === 'main' ? 'sub' : 'main';
    }
    lookupTransferProduct();
}

function lookupTransferProduct() {
    const code = document.getElementById('transfer_code').value.trim().toLowerCase();
    const fromWh = document.getElementById('transferFrom').value;
    const prod = products.find(p => String(p.code).trim().toLowerCase() === code);

    if (prod) {
        document.getElementById('transfer_name').value = prod.name;
        document.getElementById('transfer_stock').value = fromWh === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
    } else {
        document.getElementById('transfer_stock').value = '0';
    }
}

function lookupTransferProductByName() {
    const nameInput = document.getElementById('transfer_name').value.trim().toLowerCase();
    const fromWh = document.getElementById('transferFrom').value;
    const prod = products.find(p => String(p.name).trim().toLowerCase() === nameInput);

    if (prod) {
        document.getElementById('transfer_code').value = prod.code;
        document.getElementById('transfer_stock').value = fromWh === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
    }
}

function executeStockTransfer() {
    const fromWh = document.getElementById('transferFrom').value;
    const toWh = document.getElementById('transferTo').value;
    const code = document.getElementById('transfer_code').value.trim();
    const name = document.getElementById('transfer_name').value.trim();
    const qty = parseFloat(document.getElementById('transfer_qty').value) || 0;

    if (fromWh === toWh) return alert('⚠️ لا يمكن التحويل إلى نفس المخزن!');
    const prod = products.find(p => String(p.code).trim() === code || String(p.name).trim().toLowerCase() === name.toLowerCase());
    if (!prod) return alert('⚠️ الصنف غير موجود في المخزن!');
    if (qty <= 0) return alert('⚠️ الكمية المحولة يجب أن تكون أكبر من صفر!');

    const available = fromWh === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
    if (qty > available) {
        return alert(`⚠️ الكمية المطلوبة (${qty}) أكبر من الرصيد المتاح في المخزن (${available})!`);
    }

    if (fromWh === 'main') {
        prod.stockMain -= qty;
        prod.stockSub = (prod.stockSub || 0) + qty;
    } else {
        prod.stockSub -= qty;
        prod.stockMain = (prod.stockMain || 0) + qty;
    }

    stockTransfers.unshift({
        id: Date.now(),
        date: new Date().toLocaleDateString('ar-EG'),
        fromWh,
        toWh,
        code: prod.code,
        name: prod.name,
        qty
    });

    ['transfer_code', 'transfer_name', 'transfer_stock'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('transfer_qty').value = '1';
    saveAll();
    document.getElementById('transfer_code').focus();
}

function deleteStockTransfer(id) {
    const idx = stockTransfers.findIndex(t => t.id === id);
    if (idx === -1) return;
    const tr = stockTransfers[idx];
    if (!confirm(`⚠️ هل تريد إلغاء تحويل "${tr.name}" (الكمية: ${tr.qty}) وإرجاعها للمخزن الأصلي؟`)) return;

    const prod = products.find(p => p.code === tr.code);
    if (prod) {
        if (tr.fromWh === 'main') {
            prod.stockMain += tr.qty;
            prod.stockSub -= tr.qty;
        } else {
            prod.stockSub += tr.qty;
            prod.stockMain -= tr.qty;
        }
    }

    stockTransfers.splice(idx, 1);
    saveAll();
}

function renderStockTransfers() {
    const tbody = document.getElementById('transfersBody');
    if (!tbody) return;
    const whNames = { main: 'المخزن الرئيسي', sub: 'المخزن الفرعي (2)' };
    tbody.innerHTML = stockTransfers.length ? stockTransfers.map(t => `
        <tr>
            <td>${t.date}</td>
            <td><strong>${whNames[t.fromWh] || t.fromWh}</strong></td>
            <td><strong style="color:#16a34a;">${whNames[t.toWh] || t.toWh}</strong></td>
            <td>${t.code}</td>
            <td><strong>${t.name}</strong></td>
            <td><strong style="color:#1e3a8a;">${t.qty}</strong></td>
            <td><button class="btn-clear" onclick="deleteStockTransfer(${t.id})"><i class="bi bi-arrow-counterclockwise"></i> عكس التحويل</button></td>
        </tr>
    `).join('') : '<tr><td colspan="7" style="color:#64748b; padding:15px;">لا توجد تحويلات مسجلة بين المخازن.</td></tr>';
}
// --- تحديث جميع الجداول والشاشات ---
function renderAll() {
    filterInventory();
    renderWasteRecords();
    renderOpeningRecords();
    renderItemHistory();
    renderStockTransfers();

    const customers = parties.filter(p => p.type === 'customer');
    document.getElementById('customersBody').innerHTML = customers.map(p => `
        <tr>
            <td><strong>${p.name}</strong></td>
            <td>${p.phone}</td>
            <td><strong>${p.balance.toFixed(2)}</strong></td>
            <td><button class="btn-save" style="padding:6px 12px;font-size:0.85rem;" onclick="showPartyDetails(${p.id})"><i class="bi bi-folder2-open"></i> فتح الحساب</button></td>
            <td><button class="btn-primary" onclick="settleParty(${p.id})">تحصيل</button></td>
            <td><button class="btn-clear" onclick="deleteParty(${p.id})"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>`
    ).join('');

    const suppliers = parties.filter(p => p.type === 'supplier');
    document.getElementById('suppliersBody').innerHTML = suppliers.map(p => `
        <tr>
            <td><strong>${p.name}</strong></td>
            <td>${p.phone}</td>
            <td><strong>${p.balance.toFixed(2)}</strong></td>
            <td><button class="btn-save" style="padding:6px 12px;font-size:0.85rem;" onclick="showPartyDetails(${p.id})"><i class="bi bi-folder2-open"></i> فتح الحساب</button></td>
            <td><button class="btn-primary" onclick="settleParty(${p.id})">سداد</button></td>
            <td><button class="btn-clear" onclick="deleteParty(${p.id})"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>`
    ).join('');

    document.getElementById('customersDatalist').innerHTML = customers.map(c => `<option value="${c.name}">`).join('');
    document.getElementById('suppliersDatalist').innerHTML = suppliers.map(s => `<option value="${s.name}">`).join('');
    document.getElementById('productsDatalist').innerHTML = products.map(p => `<option value="${p.name}">`).join('');

    const fin = calculateFinancialSummary();
    document.getElementById('totalLiquidityDisplay').innerText = `${fin.totalCash.toFixed(2)} ج.م`;
    document.getElementById('balCash').innerText = `${(treasury.cash || 0).toFixed(2)} ج.م`;
    document.getElementById('balVodafone').innerText = `${(treasury.vodafone || 0).toFixed(2)} ج.م`;
    document.getElementById('balInstapay').innerText = `${(treasury.instapay || 0).toFixed(2)} ج.م`;
    document.getElementById('totalSalesDisplay').innerText = `${fin.netSales.toFixed(2)} ج.م`;
    document.getElementById('totalExpensesDisplay').innerText = `${fin.totalExpenses.toFixed(2)} ج.م`;
    document.getElementById('salesProfitDisplay').innerText = `${fin.salesGrossProfit.toFixed(2)} ج.م`;
    document.getElementById('monthlyProfitDisplay').innerText = `${fin.actualNetProfit.toFixed(2)} ج.م`;

    const methodNames = { cash: 'كاش', vodafone: 'فودافون كاش', instapay: 'إنستا باي' };
    document.getElementById('treasuryBody').innerHTML = treasury.transactions.map((t, idx) => `
        <tr>
            <td>${t.date}</td>
            <td>${t.type}</td>
            <td>${methodNames[t.method] || t.method}</td>
            <td>${t.amount.toFixed(2)}</td>
            <td>${t.note}</td>
            <td><button class="btn-clear" onclick="deleteTreasuryTransaction(${idx})"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>`
    ).join('');

    document.getElementById('employeesBody').innerHTML = employees.map(e => {
        const net = e.baseSalary - (e.absences * (e.baseSalary / 30)) - e.advances;
        return `<tr>
            <td>${e.name}</td>
            <td>${e.baseSalary}</td>
            <td>${e.absences} يوم</td>
            <td>${e.advances}</td>
            <td><strong>${net.toFixed(2)}</strong></td>
            <td>
                <button class="btn-sm" onclick="empAction(${e.id}, 'absence')">غياب</button>
                <button class="btn-sm" onclick="empAction(${e.id}, 'advance')">سلفة</button>
                <button class="btn-sm" style="background:#16a34a;color:#fff" onclick="empAction(${e.id}, 'pay')">صرف راتب</button>
                <button class="btn-sm" style="background:#dc2626;color:#fff" onclick="empAction(${e.id}, 'delete')">حذف</button>
            </td>
        </tr>`;
    }).join('');
}

function filterInventory() {
    const searchEl = document.getElementById('inventorySearch');
    const query = searchEl ? searchEl.value.trim().toLowerCase() : '';

    const filtered = products.filter(p => {
        return !query ||
            String(p.code).toLowerCase().includes(query) ||
            String(p.name).toLowerCase().includes(query);
    });

    const tbody = document.getElementById('inventoryBody');
    if (!tbody) return;
    tbody.innerHTML = filtered.map(p => {
        const totalQty = (p.stockMain || 0) + (p.stockSub || 0);
        const totalCost = totalQty * (p.buyPrice || 0);
        return `<tr>
            <td>${p.code}</td>
            <td><strong>${p.name}</strong></td>
            <td>${p.stockMain || 0}</td>
            <td>${p.stockSub || 0}</td>
            <td><strong style="color:#1e3a8a;">${totalQty}</strong></td>
            <td>${(p.buyPrice || 0).toFixed(2)}</td>
            <td>${(p.wholesalePrice || p.sellPrice || 0).toFixed(2)}</td>
            <td>${(p.sellPrice || 0).toFixed(2)}</td>
            <td><strong style="color:#16a34a;">${totalCost.toFixed(2)} ج.م</strong></td>
            <td><button class="btn-primary" onclick="editInventoryItem('${p.code}')"><i class="bi bi-pencil-square"></i> تعديل</button></td>
            <td><button class="btn-clear" onclick="deleteInventoryItem('${p.code}')"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>`;
    }).join('');
}

function editInventoryItem(code) {
    const prod = products.find(p => String(p.code) === String(code));
    if (!prod) return;

    const newName = prompt('تعديل اسم الصنف:', prod.name);
    if (!newName) return;
    const newMain = parseFloat(prompt('رصيد المخزن الرئيسي:', prod.stockMain || 0));
    if (isNaN(newMain)) return;
    const newSub = parseFloat(prompt('رصيد المخزن الفرعي:', prod.stockSub || 0));
    if (isNaN(newSub)) return;
    const newBuy = parseFloat(prompt('سعر الشراء:', prod.buyPrice || 0));
    if (isNaN(newBuy)) return;
    const newWholesale = parseFloat(prompt('سعر الجملة:', prod.wholesalePrice || prod.sellPrice || 0));
    if (isNaN(newWholesale)) return;
    const newSell = parseFloat(prompt('سعر البيع (قطاعي):', prod.sellPrice || 0));
    if (isNaN(newSell)) return;

    prod.name = newName.trim();
    prod.stockMain = newMain;
    prod.stockSub = newSub;
    prod.buyPrice = newBuy;
    prod.wholesalePrice = newWholesale;
    prod.sellPrice = newSell;
    saveAll();
}

function deleteInventoryItem(code) {
    const prod = products.find(p => String(p.code) === String(code));
    if (!prod) return;
    if (!confirm(`⚠️ حذف "${prod.name}" من المخزن سيحذفه نهائياً من المشتريات والمبيعات والمرتجعات والخزينة وحسابات العملاء والموردين. هل أنت متأكد؟`)) return;

    purgeProductCompletely(prod.code, prod.name);
    saveAll();
}
function renderItemHistory() {
    const tbody = document.getElementById('itemHistoryBody');
    if (!tbody) return;

    const query = document.getElementById('itemHistorySearch').value.trim().toLowerCase();
    const typeFilter = document.getElementById('itemHistoryTypeFilter').value;

    let rows = [];
    invoices.forEach(inv => {
        if (typeFilter && inv.type !== typeFilter) return;

        inv.items.forEach((item, itemIdx) => {
            const matchText = !query ||
                String(item.name).toLowerCase().includes(query) ||
                String(item.code).toLowerCase().includes(query) ||
                String(inv.partyName).toLowerCase().includes(query);

            if (matchText) {
                const unitPrice = item.buyPrice !== undefined ? item.buyPrice : (item.price || 0);
                const badgeColor = inv.type === 'مشتريات' ? '#16a34a' : (inv.type === 'مبيعات' ? '#2563eb' : '#d97706');
                rows.push(`<tr>
                    <td>${inv.date}</td>
                    <td><span style="color:${badgeColor}; font-weight:bold;">${inv.type}</span></td>
                    <td><strong>${inv.ledger || '1'}</strong></td>
                    <td><strong>${inv.partyName}</strong></td>
                    <td>${item.code}</td>
                    <td>${item.name}</td>
                    <td><strong>${item.qty}</strong></td>
                    <td>${unitPrice.toFixed(2)}</td>
                    <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                    <td class="no-print"><button class="btn-primary" onclick="editHistoryItem(${inv.id}, ${itemIdx})"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                    <td class="no-print"><button class="btn-clear" onclick="deleteHistoryItem(${inv.id}, ${itemIdx})"><i class="bi bi-trash"></i> حذف</button></td>
                </tr>`);
            }
        });
    });

    tbody.innerHTML = rows.length ? rows.join('') : '<tr><td colspan="11" style="color:#64748b; padding:15px;">لا توجد حركات مسجلة مطابقة للبحث.</td></tr>';
}

function editHistoryItem(invId, itemIdx) {
    const inv = invoices.find(i => i.id === invId);
    if (!inv || !inv.items[itemIdx]) return;

    const item = inv.items[itemIdx];
    const newQty = parseFloat(prompt(`تعديل الكمية لـ (${item.name}):`, item.qty));
    if (isNaN(newQty) || newQty <= 0) return;

    const oldPrice = item.buyPrice !== undefined ? item.buyPrice : item.price;
    const newPrice = parseFloat(prompt(`تعديل السعر لـ (${item.name}):`, oldPrice));
    if (isNaN(newPrice) || newPrice < 0) return;

    const modeKey = Object.keys(modeToTypeMap).find(k => modeToTypeMap[k] === inv.type);
    revertInvoiceEffects(inv);

    item.qty = newQty;
    if (item.buyPrice !== undefined) item.buyPrice = newPrice;
    else item.price = newPrice;
    item.netTotal = (newQty * newPrice) - (item.discount || 0);

    inv.total = inv.items.reduce((s, it) => s + it.netTotal, 0);
    if (inv.method !== 'credit') inv.paid = inv.total;
    if (inv.paid > inv.total) inv.paid = inv.total;
    inv.remaining = inv.total - inv.paid;

    const wh = inv.warehouse || 'main';
    inv.items.forEach(it => {
        const p = products.find(prod => prod.code === it.code);
        if (!p) return;
        if (inv.type === 'مشتريات' || inv.type === 'مرتجع مبيعات') {
            if (wh === 'main') p.stockMain += it.qty;
            else p.stockSub += it.qty;
        } else {
            if (wh === 'main') p.stockMain -= it.qty;
            else p.stockSub -= it.qty;
        }
    });

    const paidMethod = inv.paidMethod || (inv.method === 'credit' ? 'cash' : inv.method);
    if (inv.paid > 0) {
        const invRef = `${inv.type}_${inv.ledger}`;
        if (inv.type === 'مشتريات') {
            treasury.transactions.unshift({ date: inv.date, type: 'صرف مشتريات', method: paidMethod, amount: inv.paid, note: `شراء من ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
        } else if (inv.type === 'مبيعات') {
            treasury.transactions.unshift({ date: inv.date, type: 'وارد مبيعات', method: paidMethod, amount: inv.paid, note: `مبيعات لـ ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
        } else if (inv.type === 'مرتجع مبيعات') {
            treasury.transactions.unshift({ date: inv.date, type: 'مرتجع مبيعات', method: paidMethod, amount: inv.paid, note: `مرتجع مبيعات من ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
        } else if (inv.type === 'مرتجع مشتريات') {
            treasury.transactions.unshift({ date: inv.date, type: 'مرتجع مشتريات', method: paidMethod, amount: inv.paid, note: `مرتجع مشتريات إلى ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
        }
    }

    if (inv.remaining > 0) {
        const party = parties.find(p => p.name === inv.partyName && p.type === inv.partyType);
        if (party) {
            if (inv.type === 'مشتريات' || inv.type === 'مبيعات') party.balance += inv.remaining;
            else party.balance -= inv.remaining;
        }
    }

    if (modeKey && String(activePageNum[modeKey]) === String(inv.ledger)) {
        carts[modeKey] = JSON.parse(JSON.stringify(inv.items));
        syncAutoPaidAmount(modeKey);
        renderCart(modeKey);
    }

    saveAll();
    alert('✅ تم تعديل الحركة وتحديث المخزن والخزينة والأرباح بنجاح!');
}
function deleteHistoryItem(invId, itemIdx) {
    const invIndex = invoices.findIndex(i => i.id === invId);
    if (invIndex === -1) return;

    const inv = invoices[invIndex];
    const item = inv.items[itemIdx];
    if (!item) return;

    if (inv.type === 'مشتريات') {
        if (!confirm(`⚠️ حذف "${item.name}" من المشتريات سيحذفه نهائياً من المخزن والمبيعات والمرتجعات والخزينة وحسابات العملاء والموردين. هل أنت متأكد؟`)) return;
        purgeProductCompletely(item.code, item.name);
        saveAll();
        alert('✅ تم حذف الصنف نهائياً من جميع الأقسام!');
        return;
    }

    if (!confirm(`⚠️ هل تريد حذف حركة "${item.name}" (الكمية: ${item.qty}) من (${inv.type}) وعكس تأثيرها على الخزينة والمخزن؟`)) return;

    const modeKey = Object.keys(modeToTypeMap).find(k => modeToTypeMap[k] === inv.type);
    revertInvoiceEffects(inv);

    inv.items.splice(itemIdx, 1);

    if (inv.items.length === 0) {
        invoices.splice(invIndex, 1);
        if (modeKey && String(activePageNum[modeKey]) === String(inv.ledger)) {
            carts[modeKey] = [];
            syncAutoPaidAmount(modeKey);
            renderCart(modeKey);
        }
    } else {
        inv.total = inv.items.reduce((s, it) => s + it.netTotal, 0);
        if (inv.method !== 'credit') inv.paid = inv.total;
        if (inv.paid > inv.total) inv.paid = inv.total;
        inv.remaining = inv.total - inv.paid;

        const wh = inv.warehouse || 'main';
        inv.items.forEach(it => {
            const p = products.find(prod => prod.code === it.code);
            if (!p) return;
            if (inv.type === 'مشتريات' || inv.type === 'مرتجع مبيعات') {
                if (wh === 'main') p.stockMain += it.qty;
                else p.stockSub += it.qty;
            } else {
                if (wh === 'main') p.stockMain -= it.qty;
                else p.stockSub -= it.qty;
            }
        });

        const paidMethod = inv.paidMethod || (inv.method === 'credit' ? 'cash' : inv.method);
        if (inv.paid > 0) {
            const invRef = `${inv.type}_${inv.ledger}`;
            if (inv.type === 'مشتريات') {
                treasury.transactions.unshift({ date: inv.date, type: 'صرف مشتريات', method: paidMethod, amount: inv.paid, note: `شراء من ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
            } else if (inv.type === 'مبيعات') {
                treasury.transactions.unshift({ date: inv.date, type: 'وارد مبيعات', method: paidMethod, amount: inv.paid, note: `مبيعات لـ ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
            } else if (inv.type === 'مرتجع مبيعات') {
                treasury.transactions.unshift({ date: inv.date, type: 'مرتجع مبيعات', method: paidMethod, amount: inv.paid, note: `مرتجع مبيعات من ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
            } else if (inv.type === 'مرتجع مشتريات') {
                treasury.transactions.unshift({ date: inv.date, type: 'مرتجع مشتريات', method: paidMethod, amount: inv.paid, note: `مرتجع مشتريات إلى ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
            }
        }

        if (inv.remaining > 0) {
            const party = parties.find(p => p.name === inv.partyName && p.type === inv.partyType);
            if (party) {
                if (inv.type === 'مشتريات' || inv.type === 'مبيعات') party.balance += inv.remaining;
                else party.balance -= inv.remaining;
            }
        }

        if (modeKey && String(activePageNum[modeKey]) === String(inv.ledger)) {
            carts[modeKey] = JSON.parse(JSON.stringify(inv.items));
            syncAutoPaidAmount(modeKey);
            renderCart(modeKey);
        }
    }

    saveAll();
    alert('✅ تم حذف الحركة وعكس تأثيرها المالي والمخزني بنجاح!');
}

// --- دوال الطباعة ---
function getPrintHeaderHtml() {
    return `
        <div style="text-align:center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 15px;">
            <h1 style="margin:0; font-size: 22px;">${COMPANY_INFO.name}</h1>
            <p style="margin:4px 0; font-size: 14px;">إدارة: <strong>${COMPANY_INFO.owner}</strong> | تليفون: <strong>${COMPANY_INFO.phone}</strong></p>
        </div>
    `;
}

function printItemHistory() {
    const tableHtml = document.getElementById('itemHistoryTableWrapper').innerHTML;
    const filterText = document.getElementById('itemHistoryTypeFilter').value || 'الكل';
    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        ${getPrintHeaderHtml()}
        <div style="text-align:center;margin-bottom:15px;">
            <h2 style="margin:0 0 5px 0;">تقرير حركة الأصناف في المخزن</h2>
            <p style="margin:0;">التاريخ: ${new Date().toLocaleString('ar-EG')} | نوع الحركة: <strong>${filterText}</strong></p>
        </div>
        ${tableHtml}`;
    window.print();
}

function printCurrentInvoice() {
    const mode = tabToMode[currentTab];
    if (!mode) return alert('⚠️ افتح تبويب فاتورة للطباعة!');
    const items = carts[mode] || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    const titleMap = {
        sale: 'فاتورة مبيعات',
        purchase: 'فاتورة مشتريات',
        saleReturn: 'إشعار مرتجع مبيعات',
        purchaseReturn: 'إشعار مرتجع مشتريات'
    };
    const partyName = document.getElementById(`${mode}Party`).value.trim() || 'نقدي';
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const paySelect = document.getElementById(`${mode}Payment`);
    const paymentText = paySelect.options[paySelect.selectedIndex].text;
    let total = 0;

    const rowsHtml = items.map(i => {
        const price = mode === 'purchase' ? i.buyPrice : i.price;
        total += i.netTotal;
        return `<tr>
            <td style="border:1px solid #000;padding:6px;">${i.name}</td>
            <td style="border:1px solid #000;padding:6px;">${i.qty}</td>
            <td style="border:1px solid #000;padding:6px;">${price.toFixed(2)}</td>
            <td style="border:1px solid #000;padding:6px;">${(i.discount || 0).toFixed(2)}</td>
            <td style="border:1px solid #000;padding:6px;">${i.netTotal.toFixed(2)}</td>
        </tr>`;
    }).join('');

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        ${getPrintHeaderHtml()}
        <div style="text-align:center;margin-bottom:15px;">
            <h2 style="margin:0 0 5px 0;">${titleMap[mode]}</h2>
            <p style="margin:3px 0;">التاريخ: ${new Date().toLocaleString('ar-EG')} | رقم الفاتورة: <strong>${ledger}</strong></p>
            <p style="margin:3px 0;">الطرف: <strong>${partyName}</strong> | الدفع: <strong>${paymentText}</strong></p>
        </div>
        <table style="width:100%;border-collapse:collapse;text-align:center;">
            <thead>
                <tr style="background:#eee;">
                    <th style="border:1px solid #000;padding:6px;">الصنف</th>
                    <th style="border:1px solid #000;padding:6px;">الكمية</th>
                    <th style="border:1px solid #000;padding:6px;">السعر</th>
                    <th style="border:1px solid #000;padding:6px;">الخصم</th>
                    <th style="border:1px solid #000;padding:6px;">الصافي</th>
                </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
        <h3 style="text-align:left;margin-top:15px;">الإجمالي الصافي: ${total.toFixed(2)} ج.م</h3>`;
    window.print();
}

// --- تهيئة البيانات عند فتح التطبيق ---
['purchase', 'sale', 'saleReturn', 'purchaseReturn'].forEach(mode => {
    const ledgerInput = document.getElementById(`${mode}Ledger`);
    const partyInput = document.getElementById(`${mode}Party`);
    const payInput = document.getElementById(`${mode}Payment`);
    const paidInput = document.getElementById(`${mode}Paid`);

    if (partyInput) {
        const syncPartyLive = () => {
            saveOpenHeaders();
            if ((carts[mode] || []).length > 0) {
                syncCurrentInvoiceToSystem(mode);
            }
        };
        partyInput.addEventListener('input', syncPartyLive);
        partyInput.addEventListener('change', syncPartyLive);
        partyInput.addEventListener('blur', syncPartyLive);
    }

    const maxExisting = getMaxExistingLedger(mode);
    maxAllowedPage[mode] = maxExisting;

    const savedPage = localStorage.getItem(`erp_open_page_${mode}`);
    const savedParty = localStorage.getItem(`erp_open_party_${mode}`);
    const savedPay = localStorage.getItem(`erp_open_pay_${mode}`);
    const savedPaid = localStorage.getItem(`erp_open_paid_${mode}`);

    if (ledgerInput) {
        let targetPage = savedPage ? parseInt(savedPage) : maxExisting;
        if (isNaN(targetPage) || targetPage < 1) targetPage = 1;
        if (targetPage > maxExisting) targetPage = maxExisting;

        ledgerInput.max = maxExisting;
        ledgerInput.value = targetPage;
        activePageNum[mode] = String(targetPage);
        loadPageToCart(mode);

        if (partyInput && savedParty && !partyInput.value) partyInput.value = savedParty;
        if (payInput && savedPay) payInput.value = savedPay;
        if (paidInput && savedPaid && payInput.value === 'credit') paidInput.value = savedPaid;
    }
});

const savedBtn = document.querySelector(`.tab-btn[onclick*="'${currentTab}'"]`);
if (savedBtn && document.getElementById(currentTab)) {
    openTab(currentTab, savedBtn);
}

renderAll();


// --- تقسيم جدول حركات الخزينة إلى أقسام (بدون تغيير أي حسابات) ---
let currentTreasuryFilter = 'all';

function setTreasuryFilter(filterKey, btn) {
    currentTreasuryFilter = filterKey;
    document.querySelectorAll('.tr-filter-btn').forEach(b => {
        b.className = (b.getAttribute('data-filter') === filterKey) ? 'btn-save tr-filter-btn' : 'btn-primary tr-filter-btn';
    });
    renderTreasuryTableOnly();
}





function renderTreasuryTableOnly() {
    const tbody = document.getElementById('treasuryBody');
    if (!tbody) return;

    const methodNames = { cash: 'كاش', vodafone: 'فودافون كاش', instapay: 'إنستا باي' };
    const filterRules = {
        all: () => true,
        sales: (t) => t.type === 'وارد مبيعات' || t.type === 'تحصيل آجل',
        purchases: (t) => t.type === 'صرف مشتريات' || t.type === 'سداد آجل',
        saleReturns: (t) => t.type === 'مرتجع مبيعات',
        purchaseReturns: (t) => t.type === 'مرتجع مشتريات',
        expenses: (t) => t.type === 'مصروفات' || t.type === 'صرف' || t.type === 'سلفة عامل' || t.type === 'صرف راتب',
        deposits: (t) => t.type === 'إيداع'
    };

    const rule = filterRules[currentTreasuryFilter] || filterRules.all;
    let sectionSum = 0;
    let rowsHtml = '';

    (treasury.transactions || []).forEach((t, originalIdx) => {
        if (!rule(t)) return;
        sectionSum += (parseFloat(t.amount) || 0);
        rowsHtml += `
            <tr>
                <td>${t.date}</td>
                <td><strong>${t.type}</strong></td>
                <td>${methodNames[t.method] || t.method}</td>
                <td><strong>${(parseFloat(t.amount) || 0).toFixed(2)}</strong></td>
                <td>${t.note}</td>
                <td><button class="btn-clear" onclick="deleteTreasuryTransaction(${originalIdx})"><i class="bi bi-trash"></i> حذف</button></td>
            </tr>`;
    });

    tbody.innerHTML = rowsHtml || '<tr><td colspan="6" style="color:#64748b; padding:15px;">لا توجد حركات مسجلة في هذا القسم.</td></tr>';

    const sumBadge = document.getElementById('treasurySectionTotal');
    if (sumBadge) {
        sumBadge.innerText = `إجمالي القسم: ${sectionSum.toFixed(2)} ج.م`;
    }
}

const _originalRenderAll = renderAll;
renderAll = function() {
    _originalRenderAll();
    renderTreasuryTableOnly();
};

renderTreasuryTableOnly();


// --- تشغيل قائمة الموبايل (زرار الـ 3 شرط) ---
function toggleMobileNav() {
    const nav = document.getElementById('mainNavTabs');
    const btn = document.getElementById('mobileMenuBtn');
    if (nav) nav.classList.toggle('mobile-open');
    if (btn) btn.classList.toggle('active');
}

const _originalOpenTab = openTab;
openTab = function(tabId, btn) {
    _originalOpenTab(tabId, btn);
    const nav = document.getElementById('mainNavTabs');
    const menuBtn = document.getElementById('mobileMenuBtn');
    if (nav) nav.classList.remove('mobile-open');
    if (menuBtn) menuBtn.classList.remove('active');
};



// --- تفعيل خصم الفاتورة الإجمالي (نقدي ج.م + نسبة %) في المشتريات والمبيعات والمرتجعات ---
function getInvoiceDiscountDetails(mode) {
    const items = carts[mode] || [];
    const itemsSubtotal = items.reduce((s, it) => s + (parseFloat(it.netTotal) || 0), 0);
    const itemsLineDiscount = items.reduce((s, it) => s + (parseFloat(it.discount) || 0), 0);

    const cashEl = document.getElementById(`${mode}InvDiscCash`);
    const pctEl = document.getElementById(`${mode}InvDiscPct`);

    const invDiscCash = cashEl ? (parseFloat(cashEl.value) || 0) : 0;
    const invDiscPct = pctEl ? (parseFloat(pctEl.value) || 0) : 0;
    const invDiscPctValue = itemsSubtotal * (invDiscPct / 100);

    const totalExtraDiscount = invDiscCash + invDiscPctValue;
    const finalNetTotal = Math.max(0, itemsSubtotal - totalExtraDiscount);

    return {
        itemsSubtotal,
        itemsLineDiscount,
        invDiscCash,
        invDiscPct,
        invDiscPctValue,
        totalDiscount: itemsLineDiscount + totalExtraDiscount,
        finalNetTotal
    };
}

function handleInvoiceDiscountChange(mode) {
    syncAutoPaidAmount(mode);
    saveOpenHeaders();
    if ((carts[mode] || []).length > 0) {
        syncCurrentInvoiceToSystem(mode);
    } else {
        updateFooterTotals();
    }
}

syncAutoPaidAmount = function(mode) {
    const methodEl = document.getElementById(`${mode}Payment`);
    const paidEl = document.getElementById(`${mode}Paid`);
    if (!methodEl || !paidEl) return;

    const method = methodEl.value;
    const { finalNetTotal } = getInvoiceDiscountDetails(mode);

    if (method === 'credit') {
        paidEl.value = '';
    } else {
        paidEl.value = finalNetTotal > 0 ? finalNetTotal.toFixed(2) : '';
    }
};

updateFooterTotals = function() {
    const mode = tabToMode[currentTab];
    if (!mode) return;
    const items = carts[mode] || [];
    const { totalDiscount, finalNetTotal } = getInvoiceDiscountDetails(mode);

    document.getElementById('footerCount').innerText = items.length;
    document.getElementById('footerDiscount').innerText = totalDiscount.toFixed(2);
    document.getElementById('footerTotal').innerText = finalNetTotal.toFixed(2);
};

const _prevSaveDraftForCurrentPage = saveDraftForCurrentPage;
saveDraftForCurrentPage = function(mode) {
    _prevSaveDraftForCurrentPage(mode);
    const pageNum = activePageNum[mode];
    if (!pageNum) return;
    const draftKey = `erp_draft_${mode}_${pageNum}`;
    try {
        const d = JSON.parse(localStorage.getItem(draftKey)) || {};
        d.invDiscCash = document.getElementById(`${mode}InvDiscCash`) ? document.getElementById(`${mode}InvDiscCash`).value : '0';
        d.invDiscPct = document.getElementById(`${mode}InvDiscPct`) ? document.getElementById(`${mode}InvDiscPct`).value : '0';
        localStorage.setItem(draftKey, JSON.stringify(d));
    } catch (e) {}
};

const _prevLoadPageToCart = loadPageToCart;
loadPageToCart = function(mode) {
    const ledgerInput = document.getElementById(`${mode}Ledger`);
    const newPageNum = ledgerInput ? ledgerInput.value.trim() : '1';
    const invType = modeToTypeMap[mode];
    const savedInv = invoices.find(inv => inv.type === invType && String(inv.ledger).trim() === newPageNum);
    const savedDraft = JSON.parse(localStorage.getItem(`erp_draft_${mode}_${newPageNum}`));

    const cashEl = document.getElementById(`${mode}InvDiscCash`);
    const pctEl = document.getElementById(`${mode}InvDiscPct`);

    if (savedInv) {
        if (cashEl) cashEl.value = savedInv.invDiscCash || 0;
        if (pctEl) pctEl.value = savedInv.invDiscPct || 0;
    } else if (savedDraft) {
        if (cashEl) cashEl.value = savedDraft.invDiscCash || 0;
        if (pctEl) pctEl.value = savedDraft.invDiscPct || 0;
    } else {
        if (cashEl) cashEl.value = 0;
        if (pctEl) pctEl.value = 0;
    }

    _prevLoadPageToCart(mode);
};

const _prevStartNewPage = startNewPage;
startNewPage = function(mode) {
    if (document.getElementById(`${mode}InvDiscCash`)) document.getElementById(`${mode}InvDiscCash`).value = '0';
    if (document.getElementById(`${mode}InvDiscPct`)) document.getElementById(`${mode}InvDiscPct`).value = '0';
    _prevStartNewPage(mode);
};
syncCurrentInvoiceToSystem = function(mode) {
    const invType = modeToTypeMap[mode];
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const items = carts[mode] || [];

    const existingIdx = invoices.findIndex(inv => inv.type === invType && String(inv.ledger).trim() === ledger);
    let existingDate = new Date().toLocaleDateString('ar-EG');
    let existingId = Date.now();

    if (existingIdx !== -1) {
        existingDate = invoices[existingIdx].date;
        existingId = invoices[existingIdx].id;
        revertInvoiceEffects(invoices[existingIdx]);
        invoices.splice(existingIdx, 1);
    }

    if (!items.length) {
        localStorage.removeItem(`erp_draft_${mode}_${ledger}`);
        saveAll();
        renderCart(mode);
        return;
    }

    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails(mode);
    const total = finalNetTotal;

    const warehouse = document.getElementById(`${mode}Warehouse`).value;
    const method = document.getElementById(`${mode}Payment`).value;
    const paidInputRaw = document.getElementById(`${mode}Paid`).value.trim();

    let paid = 0;
    if (method === 'credit') {
        paid = paidInputRaw !== '' ? Math.max(0, parseFloat(paidInputRaw) || 0) : 0;
    } else {
        paid = paidInputRaw !== '' ? Math.max(0, parseFloat(paidInputRaw) || 0) : total;
    }
    if (paid > total) paid = total;
    const remaining = total - paid;
    const paidMethod = method === 'credit' ? 'cash' : method;

    const isSupplierMode = (mode === 'purchase' || mode === 'purchaseReturn');
    const partyType = isSupplierMode ? 'supplier' : 'customer';
    const defaultCashName = isSupplierMode ? 'مورد نقدي' : 'عميل نقدي';
    const rawName = document.getElementById(`${mode}Party`).value;
    const party = getOrCreateParty(rawName, partyType, defaultCashName);
    const partyName = party ? party.name : defaultCashName;

    items.forEach(i => {
        let p = products.find(prod => prod.code === i.code);
        if (!p && mode === 'purchase') {
            p = {
                code: i.code,
                name: i.name,
                partyName: partyName,
                ledger: ledger,
                buyPrice: i.buyPrice,
                wholesalePrice: i.wholesalePrice || i.sellPrice,
                sellPrice: i.sellPrice,
                stockMain: 0,
                stockSub: 0
            };
            products.push(p);
        }
        if (p) {
            if (mode === 'purchase' || mode === 'saleReturn') {
                if (warehouse === 'main') p.stockMain += i.qty;
                else p.stockSub += i.qty;
            } else if (mode === 'sale' || mode === 'purchaseReturn') {
                if (warehouse === 'main') p.stockMain -= i.qty;
                else p.stockSub -= i.qty;
            }
            if (mode === 'purchase') {
                p.name = i.name;
                p.partyName = partyName;
                p.ledger = ledger;
                p.buyPrice = i.buyPrice;
                p.wholesalePrice = i.wholesalePrice || i.sellPrice;
                p.sellPrice = i.sellPrice;
            }
        }
    });

    const invRef = `${invType}_${ledger}`;
    if (paid > 0) {
        if (mode === 'purchase') {
            treasury.transactions.unshift({ date: existingDate, type: 'صرف مشتريات', method: paidMethod, amount: paid, note: `شراء من ${partyName} (فاتورة ${ledger})`, invRef });
        } else if (mode === 'sale') {
            treasury.transactions.unshift({ date: existingDate, type: 'وارد مبيعات', method: paidMethod, amount: paid, note: `مبيعات لـ ${partyName} (فاتورة ${ledger})`, invRef });
        } else if (mode === 'saleReturn') {
            treasury.transactions.unshift({ date: existingDate, type: 'مرتجع مبيعات', method: paidMethod, amount: paid, note: `مرتجع مبيعات من ${partyName} (فاتورة ${ledger})`, invRef });
        } else if (mode === 'purchaseReturn') {
            treasury.transactions.unshift({ date: existingDate, type: 'مرتجع مشتريات', method: paidMethod, amount: paid, note: `مرتجع مشتريات إلى ${partyName} (فاتورة ${ledger})`, invRef });
        }
    }

    if (remaining > 0 && party) {
        if (mode === 'purchase' || mode === 'sale') {
            party.balance += remaining;
        } else {
            party.balance -= remaining;
        }
    }

    invoices.unshift({
        id: existingId,
        type: invType,
        partyName,
        partyType,
        warehouse,
        ledger,
        items: JSON.parse(JSON.stringify(items)),
        itemsSubtotal,
        invDiscCash,
        invDiscPct,
        invDiscPctValue,
        total,
        paid,
        remaining,
        method,
        paidMethod,
        date: existingDate
    });

    saveAll();
    renderCart(mode);
};

printCurrentInvoice = function() {
    const mode = tabToMode[currentTab];
    if (!mode) return alert('⚠️ افتح تبويب فاتورة للطباعة!');
    const items = carts[mode] || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    const titleMap = {
        sale: 'فاتورة مبيعات',
        purchase: 'فاتورة مشتريات',
        saleReturn: 'إشعار مرتجع مبيعات',
        purchaseReturn: 'إشعار مرتجع مشتريات'
    };
    const partyName = document.getElementById(`${mode}Party`).value.trim() || 'نقدي';
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const paySelect = document.getElementById(`${mode}Payment`);
    const paymentText = paySelect.options[paySelect.selectedIndex].text;

    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails(mode);

    const rowsHtml = items.map(i => {
        const price = mode === 'purchase' ? i.buyPrice : i.price;
        return `<tr>
            <td style="border:1px solid #000;padding:6px;">${i.name}</td>
            <td style="border:1px solid #000;padding:6px;">${i.qty}</td>
            <td style="border:1px solid #000;padding:6px;">${price.toFixed(2)}</td>
            <td style="border:1px solid #000;padding:6px;">${(i.discount || 0).toFixed(2)}</td>
            <td style="border:1px solid #000;padding:6px;">${i.netTotal.toFixed(2)}</td>
        </tr>`;
    }).join('');

    let discountSummaryHtml = '';
    if (invDiscCash > 0 || invDiscPct > 0) {
        discountSummaryHtml = `
            <p style="text-align:left;margin:6px 0;">إجمالي الأصناف: <strong>${itemsSubtotal.toFixed(2)} ج.م</strong></p>
            ${invDiscCash > 0 ? `<p style="text-align:left;margin:4px 0;color:#b91c1c;">خصم فاتورة نقدي: <strong>-${invDiscCash.toFixed(2)} ج.م</strong></p>` : ''}
            ${invDiscPct > 0 ? `<p style="text-align:left;margin:4px 0;color:#b91c1c;">خصم فاتورة نسبة (${invDiscPct}%): <strong>-${invDiscPctValue.toFixed(2)} ج.م</strong></p>` : ''}
        `;
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        ${getPrintHeaderHtml()}
        <div style="text-align:center;margin-bottom:15px;">
            <h2 style="margin:0 0 5px 0;">${titleMap[mode]}</h2>
            <p style="margin:3px 0;">التاريخ: ${new Date().toLocaleString('ar-EG')} | رقم الفاتورة: <strong>${ledger}</strong></p>
            <p style="margin:3px 0;">الطرف: <strong>${partyName}</strong> | الدفع: <strong>${paymentText}</strong></p>
        </div>
        <table style="width:100%;border-collapse:collapse;text-align:center;">
            <thead>
                <tr style="background:#eee;">
                    <th style="border:1px solid #000;padding:6px;">الصنف</th>
                    <th style="border:1px solid #000;padding:6px;">الكمية</th>
                    <th style="border:1px solid #000;padding:6px;">السعر</th>
                    <th style="border:1px solid #000;padding:6px;">الخصم</th>
                    <th style="border:1px solid #000;padding:6px;">الصافي</th>
                </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
        ${discountSummaryHtml}
        <h3 style="text-align:left;margin-top:10px;">الإجمالي الصافي النهائي: ${finalNetTotal.toFixed(2)} ج.م</h3>`;
    window.print();
};

updateFooterTotals();

// --- إخفاء منطقة الطباعة تماماً على الشاشة ومسحها تلقائياً بعد الطباعة أو Cancel ---
(function setupCleanPrint() {
    const style = document.createElement('style');
    style.innerHTML = `
        @media screen {
            #printArea { display: none !important; }
        }
        @media print {
            #printArea { display: block !important; }
        }
    `;
    document.head.appendChild(style);

    window.addEventListener('afterprint', function() {
        const area = document.getElementById('printArea');
        if (area) area.innerHTML = '';
    });
})();

// --- 1. طباعة الباركود (بدون السعر) في المشتريات والمخزن وبضاعة أول المدة ---
function printProductBarcode(code, name, defaultQty) {
    const cleanCode = String(code || '').trim();
    const cleanName = String(name || '').trim();
    if (!cleanCode) return alert('⚠️ لا يوجد كود لهذا الصنف!');

    const copiesInput = prompt(`أدخل عدد استيكرات الباركود المطلوب طباعتها للصنف (${cleanName}):`, defaultQty > 0 ? defaultQty : 1);
    if (copiesInput === null) return;
    const copies = Math.min(500, Math.max(1, parseInt(copiesInput) || 1));

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        stickersHtml += `
            <div style="display:inline-block; width:48mm; height:28mm; border:1px dashed #999; margin:2mm; padding:2mm; text-align:center; vertical-align:top; page-break-inside:avoid; font-family:Tahoma, sans-serif;">
                <div style="font-size:9px; font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${COMPANY_INFO.name}</div>
                <div style="font-size:10px; font-weight:bold; margin:1px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cleanName}</div>
                <svg class="barcode-svg" jsbarcode-format="CODE128" jsbarcode-value="${cleanCode}" jsbarcode-width="1.4" jsbarcode-height="26" jsbarcode-fontsize="11" jsbarcode-margin="0"></svg>
            </div>
        `;
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `<div style="text-align:center; direction:rtl;">${stickersHtml}</div>`;

    if (typeof JsBarcode === 'function') {
        try {
            JsBarcode('.barcode-svg').init();
        } catch (e) {
            console.error(e);
        }
    }

    setTimeout(() => window.print(), 150);
}

// تحديث جدول المشتريات لإضافة زرار الباركود جنب الحذف
const _prevRenderCartForBarcode = renderCart;
renderCart = function(mode) {
    if (mode !== 'purchase') return _prevRenderCartForBarcode(mode);
    const tbody = document.getElementById('purchaseItemsBody');
    if (!tbody) return;
    tbody.innerHTML = (carts.purchase || []).map((item, index) => `
        <tr>
            <td>${item.code}</td>
            <td><strong>${item.name}</strong></td>
            <td>${item.qty}</td>
            <td>${item.buyPrice.toFixed(2)}</td>
            <td>${(item.wholesalePrice || item.sellPrice).toFixed(2)}</td>
            <td>${item.sellPrice.toFixed(2)}</td>
            <td>${item.discount.toFixed(2)}</td>
            <td><strong>${item.netTotal.toFixed(2)}</strong></td>
            <td><button class="btn-primary" style="padding:4px 8px;" onclick="editCartItem('purchase', ${index})"><i class="bi bi-pencil-square"></i></button></td>
            <td><button class="btn-save" style="padding:4px 8px;" title="طباعة باركود" onclick="printProductBarcode('${item.code}', '${String(item.name).replace(/'/g, "\\'")}', ${item.qty})"><i class="bi bi-upc-scan"></i></button></td>
            <td><button class="btn-clear" style="padding:4px 8px;" onclick="removeCartItem('purchase', ${index})"><i class="bi bi-trash"></i></button></td>
        </tr>
    `).join('');
    updateFooterTotals();
};

// تحديث جدول بيانات الأصناف في المخزن لإضافة زرار الباركود جنب الحذف
filterInventory = function() {
    const searchEl = document.getElementById('inventorySearch');
    const query = searchEl ? searchEl.value.trim().toLowerCase() : '';

    const filtered = products.filter(p => {
        return !query ||
            String(p.code).toLowerCase().includes(query) ||
            String(p.name).toLowerCase().includes(query);
    });

    const tbody = document.getElementById('inventoryBody');
    if (!tbody) return;
    tbody.innerHTML = filtered.map(p => {
        const totalQty = (p.stockMain || 0) + (p.stockSub || 0);
        const totalCost = totalQty * (p.buyPrice || 0);
        return `<tr>
            <td>${p.code}</td>
            <td><strong>${p.name}</strong></td>
            <td>${p.stockMain || 0}</td>
            <td>${p.stockSub || 0}</td>
            <td><strong style="color:#1e3a8a;">${totalQty}</strong></td>
            <td>${(p.buyPrice || 0).toFixed(2)}</td>
            <td>${(p.wholesalePrice || p.sellPrice || 0).toFixed(2)}</td>
            <td>${(p.sellPrice || 0).toFixed(2)}</td>
            <td><strong style="color:#16a34a;">${totalCost.toFixed(2)} ج.م</strong></td>
            <td><button class="btn-primary" onclick="editInventoryItem('${p.code}')"><i class="bi bi-pencil-square"></i> تعديل</button></td>
            <td><button class="btn-save" onclick="printProductBarcode('${p.code}', '${String(p.name).replace(/'/g, "\\'")}', ${totalQty})"><i class="bi bi-upc-scan"></i> باركود</button></td>
            <td><button class="btn-clear" onclick="deleteInventoryItem('${p.code}')"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>`;
    }).join('');
};

// تحديث جدول بضاعة أول المدة لإضافة زرار الباركود جنب الحذف
renderOpeningRecords = function() {
    const tbody = document.getElementById('openingStockBody');
    if (!tbody) return;
    tbody.innerHTML = openingRecords.length ? openingRecords.map(o => {
        const prod = products.find(p => String(p.code).trim() === String(o.code).trim());
        const currentQty = prod
            ? (o.warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0))
            : o.qty;
        const currentTotalValue = currentQty * (o.buyPrice || 0);

        return `
        <tr>
            <td>${o.date}</td>
            <td>${o.warehouse === 'main' ? 'المخزن الرئيسي' : 'المخزن الفرعي (2)'}</td>
            <td>${o.code}</td>
            <td><strong>${o.name}</strong></td>
            <td style="color:#15803d; font-weight:bold;">${currentQty}</td>
            <td>${o.buyPrice.toFixed(2)}</td>
            <td>${o.wholesalePrice.toFixed(2)}</td>
            <td>${o.sellPrice.toFixed(2)}</td>
            <td><strong>${currentTotalValue.toFixed(2)} ج.م</strong></td>
            <td><button class="btn-save" onclick="printProductBarcode('${o.code}', '${String(o.name).replace(/'/g, "\\'")}', ${currentQty})"><i class="bi bi-upc-scan"></i> باركود</button></td>
            <td><button class="btn-clear" onclick="deleteOpeningRecord(${o.id})"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>
    `;
    }).join('') : '<tr><td colspan="11" style="color:#64748b; padding:15px;">لا توجد أصناف مسجلة في بضاعة أول المدة.</td></tr>';
};

// --- 2. إضافة الإيداعات لمعادلة صافي الربح الفعلي ---
calculateFinancialSummary = function() {
    recalculateTreasuryFromTransactions();
    const totalCash = (treasury.cash || 0) + (treasury.vodafone || 0) + (treasury.instapay || 0);

    let grossSales = 0;
    let saleReturnsTotal = 0;
    let grossPurchases = 0;
    let purchaseReturnsTotal = 0;
    let salesGrossProfit = 0;

    invoices.forEach(inv => {
        if (inv.type === 'مبيعات') {
            grossSales += inv.total;
            inv.items.forEach(it => {
                const prod = products.find(p => p.code === it.code);
                const buyCost = it.costPrice !== undefined ? it.costPrice : (prod ? prod.buyPrice : 0);
                salesGrossProfit += it.netTotal - (it.qty * buyCost);
            });
        } else if (inv.type === 'مرتجع مبيعات') {
            saleReturnsTotal += inv.total;
            inv.items.forEach(it => {
                const prod = products.find(p => p.code === it.code);
                const buyCost = it.costPrice !== undefined ? it.costPrice : (prod ? prod.buyPrice : 0);
                salesGrossProfit -= it.netTotal - (it.qty * buyCost);
            });
        } else if (inv.type === 'مشتريات') {
            grossPurchases += inv.total;
        } else if (inv.type === 'مرتجع مشتريات') {
            purchaseReturnsTotal += inv.total;
        }
    });

    const netSales = grossSales - saleReturnsTotal;
    const netPurchases = grossPurchases - purchaseReturnsTotal;

    let manualAndSalaryExpenses = 0;
    let totalDeposits = 0;
    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            manualAndSalaryExpenses += (parseFloat(t.amount) || 0);
        } else if (t.type === 'إيداع') {
            totalDeposits += (parseFloat(t.amount) || 0);
        }
    });

    const wasteLoss = (wasteRecords || []).reduce((sum, w) => sum + (w.totalLoss || 0), 0);
    const totalExpenses = manualAndSalaryExpenses + wasteLoss;

    // صافي الربح الفعلي = (صافي المبيعات + إجمالي الإيداعات) - صافي المشتريات - إجمالي المصاريف
    const actualNetProfit = (netSales + totalDeposits) - netPurchases - totalExpenses;

    return {
        totalCash,
        netSales,
        totalExpenses,
        salesGrossProfit,
        actualNetProfit
    };
};
// --- 3. محضر جرد المخازن (العجز والزيادة وتسميعها في المخزن والخزينة والأرباح) ---
let auditRecords = JSON.parse(localStorage.getItem('erp_audit_records')) || [];

const _prevSwitchInventoryView = switchInventoryView;
switchInventoryView = function(view) {
    const auditSec = document.getElementById('invAuditSection');
    const auditBtn = document.getElementById('btnInvAuditView');
    if (auditSec) auditSec.style.display = (view === 'audit') ? 'block' : 'none';
    if (auditBtn) auditBtn.className = (view === 'audit') ? 'btn-save' : 'btn-primary';

    if (view === 'audit') {
        ['invStockSection', 'invWasteSection', 'invOpeningSection', 'invHistorySection'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = 'none';
        });
        ['btnInvStockView', 'btnInvWasteView', 'btnInvOpeningView', 'btnInvHistoryView'].forEach(id => {
            const btn = document.getElementById(id);
            if (btn) btn.className = 'btn-primary';
        });
        renderInventoryAuditTable();
        renderAuditHistory();
        return;
    }

    _prevSwitchInventoryView(view);
};

function renderInventoryAuditTable() {
    const tbody = document.getElementById('auditTableBody');
    if (!tbody) return;

    const wh = document.getElementById('auditWarehouseSelect') ? document.getElementById('auditWarehouseSelect').value : 'main';
    const query = document.getElementById('auditSearchInput') ? document.getElementById('auditSearchInput').value.trim().toLowerCase() : '';

    const filtered = products.filter(p => !query || String(p.code).toLowerCase().includes(query) || String(p.name).toLowerCase().includes(query));

    tbody.innerHTML = filtered.length ? filtered.map(p => {
        const bookQty = wh === 'main' ? (p.stockMain || 0) : (p.stockSub || 0);
        const buyPrice = p.buyPrice || 0;
        return `
            <tr data-audit-code="${p.code}">
                <td>${p.code}</td>
                <td><strong>${p.name}</strong></td>
                <td>${buyPrice.toFixed(2)}</td>
                <td><strong>${bookQty}</strong></td>
                <td>
                    <input type="number" class="audit-actual-input" data-code="${p.code}" data-book="${bookQty}" data-cost="${buyPrice}" value="${bookQty}" min="0" style="width:95px; text-align:center;" oninput="recalcAuditRow('${p.code}')">
                </td>
                <td id="audit_diff_${p.code}" style="font-weight:bold; color:#64748b;">متطابق (0)</td>
                <td id="audit_val_${p.code}" style="font-weight:bold; color:#64748b;">0.00 ج.م</td>
                <td>
                    <button type="button" class="btn-primary" style="padding:5px 10px; font-size:0.82rem;" onclick="applySingleItemAudit('${p.code}')">اعتماد</button>
                </td>
            </tr>
        `;
    }).join('') : '<tr><td colspan="8" style="color:#64748b; padding:15px;">لا توجد أصناف في المخزن لجردها.</td></tr>';

    updateAuditSummaryTotals();
}

function recalcAuditRow(code) {
    const input = document.querySelector(`.audit-actual-input[data-code="${code}"]`);
    if (!input) return;

    const bookQty = parseFloat(input.getAttribute('data-book')) || 0;
    const cost = parseFloat(input.getAttribute('data-cost')) || 0;
    const actualQty = parseFloat(input.value);

    const diffCell = document.getElementById(`audit_diff_${code}`);
    const valCell = document.getElementById(`audit_val_${code}`);
    if (!diffCell || !valCell) return;

    if (isNaN(actualQty)) {
        diffCell.innerText = 'متطابق (0)';
        diffCell.style.color = '#64748b';
        valCell.innerText = '0.00 ج.م';
        valCell.style.color = '#64748b';
        updateAuditSummaryTotals();
        return;
    }

    const diff = actualQty - bookQty;
    const moneyDiff = Math.abs(diff) * cost;

    if (diff < 0) {
        diffCell.innerText = `عجز (${diff})`;
        diffCell.style.color = '#dc2626';
        valCell.innerText = `-${moneyDiff.toFixed(2)} ج.م`;
        valCell.style.color = '#dc2626';
    } else if (diff > 0) {
        diffCell.innerText = `زيادة (+${diff})`;
        diffCell.style.color = '#16a34a';
        valCell.innerText = `+${moneyDiff.toFixed(2)} ج.م`;
        valCell.style.color = '#16a34a';
    } else {
        diffCell.innerText = 'متطابق (0)';
        diffCell.style.color = '#64748b';
        valCell.innerText = '0.00 ج.م';
        valCell.style.color = '#64748b';
    }

    updateAuditSummaryTotals();
}

function updateAuditSummaryTotals() {
    let totalShortage = 0;
    let totalSurplus = 0;

    document.querySelectorAll('.audit-actual-input').forEach(inp => {
        const bookQty = parseFloat(inp.getAttribute('data-book')) || 0;
        const cost = parseFloat(inp.getAttribute('data-cost')) || 0;
        const actualQty = parseFloat(inp.value);
        if (isNaN(actualQty)) return;

        const diff = actualQty - bookQty;
        if (diff < 0) totalShortage += Math.abs(diff) * cost;
        else if (diff > 0) totalSurplus += diff * cost;
    });

    const netDiff = totalSurplus - totalShortage;
    const shEl = document.getElementById('auditTotalShortage');
    const suEl = document.getElementById('auditTotalSurplus');
    const netEl = document.getElementById('auditNetDiff');

    if (shEl) shEl.innerText = `${totalShortage.toFixed(2)} ج.م`;
    if (suEl) suEl.innerText = `${totalSurplus.toFixed(2)} ج.م`;
    if (netEl) {
        netEl.innerText = `${netDiff >= 0 ? '+' : ''}${netDiff.toFixed(2)} ج.م`;
        netEl.style.color = netDiff < 0 ? '#dc2626' : (netDiff > 0 ? '#16a34a' : '#1e3a8a');
    }
}
function processSingleAuditSettlement(code, actualQty, wh) {
    const prod = products.find(p => String(p.code) === String(code));
    if (!prod) return false;

    const bookQty = wh === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
    const diff = actualQty - bookQty;
    if (diff === 0) return false;

    const cost = prod.buyPrice || 0;
    const moneyDiff = Math.abs(diff) * cost;
    const dateStr = new Date().toLocaleDateString('ar-EG');
    const whLabel = wh === 'main' ? 'المخزن الرئيسي' : 'المخزن الفرعي (2)';

    if (wh === 'main') prod.stockMain = actualQty;
    else prod.stockSub = actualQty;

    if (diff < 0) {
        if (moneyDiff > 0) {
            treasury.transactions.unshift({
                date: dateStr,
                type: 'مصروفات',
                method: 'cash',
                amount: moneyDiff,
                note: `عجز جرد مخزن (${whLabel}) - صنف: ${prod.name} (عجز ${Math.abs(diff)})`
            });
        }
        auditRecords.unshift({
            id: Date.now() + Math.random(),
            date: dateStr,
            warehouse: whLabel,
            code: prod.code,
            name: prod.name,
            bookQty,
            actualQty,
            status: `عجز (${diff})`,
            isShortage: true,
            moneyDiff
        });
    } else {
        if (moneyDiff > 0) {
            treasury.transactions.unshift({
                date: dateStr,
                type: 'إيداع',
                method: 'cash',
                amount: moneyDiff,
                note: `زيادة جرد مخزن (${whLabel}) - صنف: ${prod.name} (زيادة +${diff})`
            });
        }
        auditRecords.unshift({
            id: Date.now() + Math.random(),
            date: dateStr,
            warehouse: whLabel,
            code: prod.code,
            name: prod.name,
            bookQty,
            actualQty,
            status: `زيادة (+${diff})`,
            isShortage: false,
            moneyDiff
        });
    }

    localStorage.setItem('erp_audit_records', JSON.stringify(auditRecords));
    return true;
}

function applySingleItemAudit(code) {
    const input = document.querySelector(`.audit-actual-input[data-code="${code}"]`);
    if (!input) return;

    const actualQty = parseFloat(input.value);
    if (isNaN(actualQty) || actualQty < 0) return alert('⚠️ أدخل كمية فعلية صحيحة!');

    const bookQty = parseFloat(input.getAttribute('data-book')) || 0;
    if (actualQty === bookQty) return alert('ℹ️ الرصيد الفعلي مطابق للدفتري، لا يوجد عجز أو زيادة.');

    const wh = document.getElementById('auditWarehouseSelect').value;
    if (!confirm('هل تريد اعتماد تسوية الجرد لهذا الصنف وتعديل المخزن والخزينة؟')) return;

    processSingleAuditSettlement(code, actualQty, wh);
    saveAll();
    renderInventoryAuditTable();
    renderAuditHistory();
    alert('✅ تم اعتماد تسوية الجرد وتحديث المخزن والخزينة بنجاح!');
}

function applyAllInventoryAudit() {
    const wh = document.getElementById('auditWarehouseSelect').value;
    const inputs = Array.from(document.querySelectorAll('.audit-actual-input'));
    let changedCount = 0;

    inputs.forEach(inp => {
        const bookQty = parseFloat(inp.getAttribute('data-book')) || 0;
        const actualQty = parseFloat(inp.value);
        if (!isNaN(actualQty) && actualQty >= 0 && actualQty !== bookQty) {
            changedCount++;
        }
    });

    if (changedCount === 0) return alert('ℹ️ جميع الأصناف مطابقة للرصيد الدفتري، لا توجد فروقات لتسويتها.');
    if (!confirm(`⚠️ هل تريد اعتماد تسوية الجرد لـ (${changedCount}) صنف وتحديث أرصدة المخزن والخزينة والأرباح؟`)) return;

    inputs.forEach(inp => {
        const code = inp.getAttribute('data-code');
        const bookQty = parseFloat(inp.getAttribute('data-book')) || 0;
        const actualQty = parseFloat(inp.value);
        if (!isNaN(actualQty) && actualQty >= 0 && actualQty !== bookQty) {
            processSingleAuditSettlement(code, actualQty, wh);
        }
    });

    saveAll();
    renderInventoryAuditTable();
    renderAuditHistory();
    alert(`✅ تم اعتماد محضر الجرد بالكامل (${changedCount} صنف) وتحديث المخزن والخزينة والأرباح!`);
}
function renderAuditHistory() {
    const tbody = document.getElementById('auditHistoryBody');
    if (!tbody) return;

    tbody.innerHTML = auditRecords.length ? auditRecords.map(a => {
        const statusColor = a.isShortage ? '#dc2626' : '#16a34a';
        const sign = a.isShortage ? '-' : '+';
        return `
            <tr>
                <td>${a.date}</td>
                <td>${a.warehouse}</td>
                <td>${a.code}</td>
                <td><strong>${a.name}</strong></td>
                <td>${a.bookQty}</td>
                <td><strong>${a.actualQty}</strong></td>
                <td style="color:${statusColor}; font-weight:bold;">${a.status}</td>
                <td style="color:${statusColor}; font-weight:bold;">${sign}${a.moneyDiff.toFixed(2)} ج.م</td>
            </tr>
        `;
    }).join('') : '<tr><td colspan="8" style="color:#64748b; padding:15px;">لا توجد محاضر جرد معتمدة سابقة.</td></tr>';
}

function printInventoryAudit() {
    const whSelect = document.getElementById('auditWarehouseSelect');
    const whText = whSelect ? whSelect.options[whSelect.selectedIndex].text : 'المخزن الرئيسي';
    const shText = document.getElementById('auditTotalShortage') ? document.getElementById('auditTotalShortage').innerText : '0.00 ج.م';
    const suText = document.getElementById('auditTotalSurplus') ? document.getElementById('auditTotalSurplus').innerText : '0.00 ج.م';
    const netText = document.getElementById('auditNetDiff') ? document.getElementById('auditNetDiff').innerText : '0.00 ج.م';

    let rowsHtml = '';
    document.querySelectorAll('.audit-actual-input').forEach(inp => {
        const code = inp.getAttribute('data-code');
        const prod = products.find(p => String(p.code) === String(code));
        if (!prod) return;
        const bookQty = parseFloat(inp.getAttribute('data-book')) || 0;
        const actualQty = parseFloat(inp.value) || 0;
        const diffCell = document.getElementById(`audit_diff_${code}`);
        const valCell = document.getElementById(`audit_val_${code}`);
        const diffText = diffCell ? diffCell.innerText : 'متطابق (0)';
        const valText = valCell ? valCell.innerText : '0.00 ج.م';

        rowsHtml += `
            <tr>
                <td style="border:1px solid #000; padding:6px;">${code}</td>
                <td style="border:1px solid #000; padding:6px;">${prod.name}</td>
                <td style="border:1px solid #000; padding:6px;">${bookQty}</td>
                <td style="border:1px solid #000; padding:6px;">${actualQty}</td>
                <td style="border:1px solid #000; padding:6px;">${diffText}</td>
                <td style="border:1px solid #000; padding:6px;">${valText}</td>
            </tr>
        `;
    });

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        ${getPrintHeaderHtml()}
        <div style="text-align:center; margin-bottom:15px;">
            <h2 style="margin:0 0 5px 0;">محضر جرد المخازن</h2>
            <p style="margin:3px 0;">المخزن: <strong>${whText}</strong> | التاريخ: ${new Date().toLocaleString('ar-EG')}</p>
            <p style="margin:3px 0;">إجمالي العجز: <strong>${shText}</strong> | إجمالي الزيادة: <strong>${suText}</strong> | صافي الفرق: <strong>${netText}</strong></p>
        </div>
        <table style="width:100%; border-collapse:collapse; text-align:center;">
            <thead>
                <tr style="background:#eee;">
                    <th style="border:1px solid #000; padding:6px;">الكود</th>
                    <th style="border:1px solid #000; padding:6px;">الصنف</th>
                    <th style="border:1px solid #000; padding:6px;">الدفتري</th>
                    <th style="border:1px solid #000; padding:6px;">الفعلي</th>
                    <th style="border:1px solid #000; padding:6px;">الفرق</th>
                    <th style="border:1px solid #000; padding:6px;">القيمة</th>
                </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
    `;
    window.print();
}

renderAll();


// --- 1. تعديل العملاء والموردين ---
function editParty(id) {
    const party = parties.find(p => p.id === id);
    if (!party) return;

    const oldName = party.name;
    const newName = prompt(`تعديل اسم ${party.type === 'customer' ? 'العميل' : 'المورد'}:`, party.name);
    if (!newName || !newName.trim()) return;

    const newPhone = prompt('تعديل رقم الهاتف:', party.phone || '-');
    if (newPhone === null) return;

    const newBalance = parseFloat(prompt('تعديل الرصيد المتبقي (ج.م):', party.balance || 0));
    if (isNaN(newBalance)) return;

    const trimmedName = newName.trim();
    party.name = trimmedName;
    party.phone = newPhone.trim() || '-';
    party.balance = newBalance;

    // تحديث الاسم في جميع الفواتير السابقة إذا تغير
    if (oldName !== trimmedName) {
        invoices.forEach(inv => {
            if (inv.partyName === oldName && inv.partyType === party.type) {
                inv.partyName = trimmedName;
            }
        });
    }

    saveAll();
    alert(`✅ تم تعديل بيانات "${trimmedName}" بنجاح!`);
}

// --- 2. متوسط سعر الشراء (التكلفة) في المشتريات والمخزن ---
function getProductAvgCost(prod) {
    if (!prod) return 0;
    return prod.avgCost !== undefined ? (parseFloat(prod.avgCost) || 0) : (parseFloat(prod.buyPrice) || 0);
}

// عرض متوسط التكلفة في شريط المشتريات عند البحث بالاسم أو الكود
const _prevHandlePurchaseNameInput = handlePurchaseNameInput;
handlePurchaseNameInput = function() {
    _prevHandlePurchaseNameInput();
    const code = document.getElementById('purchase_code') ? document.getElementById('purchase_code').value.trim() : '';
    const prod = products.find(p => String(p.code).trim() === code);
    const avgEl = document.getElementById('purchase_avgCost');
    if (avgEl) {
        avgEl.value = prod ? getProductAvgCost(prod).toFixed(2) : '0.00';
    }
};

const _prevLookupProduct = lookupProduct;
lookupProduct = function(mode) {
    _prevLookupProduct(mode);
    if (mode === 'purchase') {
        const code = document.getElementById('purchase_code').value.trim();
        const prod = products.find(p => String(p.code).trim() === code);
        const avgEl = document.getElementById('purchase_avgCost');
        if (avgEl) {
            avgEl.value = prod ? getProductAvgCost(prod).toFixed(2) : '0.00';
        }
    }
};

// حساب متوسط التكلفة المرجح عند إضافة صنف في المشتريات
const _prevAddEntryToCart = addEntryToCart;
addEntryToCart = function(mode) {
    if (mode === 'purchase') {
        const code = document.getElementById('purchase_code').value.trim() || generateNextProductCode();
        const qty = parseFloat(document.getElementById('purchase_qty').value) || 0;
        const buyPrice = parseFloat(document.getElementById('purchase_buyPrice').value) || 0;

        const prod = products.find(p => String(p.code).trim() === code);
        const oldQty = prod ? Math.max(0, (prod.stockMain || 0) + (prod.stockSub || 0)) : 0;
        const oldAvg = prod ? getProductAvgCost(prod) : buyPrice;

        const newAvgCost = (oldQty + qty) > 0
            ? ((oldQty * oldAvg) + (qty * buyPrice)) / (oldQty + qty)
            : buyPrice;

        _prevAddEntryToCart(mode);

        if (carts.purchase.length > 0) {
            carts.purchase[carts.purchase.length - 1].avgCost = newAvgCost;
            syncCurrentInvoiceToSystem('purchase');
        }
        if (document.getElementById('purchase_avgCost')) {
            document.getElementById('purchase_avgCost').value = '0.00';
        }
        return;
    }

    _prevAddEntryToCart(mode);
};

// تحديث جدول المشتريات لإظهار عمود متوسط التكلفة
const _prevRenderCartWithAvg = renderCart;
renderCart = function(mode) {
    if (mode !== 'purchase') return _prevRenderCartWithAvg(mode);
    const tbody = document.getElementById('purchaseItemsBody');
    if (!tbody) return;
    tbody.innerHTML = (carts.purchase || []).map((item, index) => {
        const prod = products.find(p => String(p.code).trim() === String(item.code).trim());
        const itemAvg = item.avgCost !== undefined ? item.avgCost : (prod ? getProductAvgCost(prod) : item.buyPrice);
        return `
            <tr>
                <td>${item.code}</td>
                <td><strong>${item.name}</strong></td>
                <td>${item.qty}</td>
                <td>${item.buyPrice.toFixed(2)}</td>
                <td style="color:#0369a1; font-weight:bold;">${itemAvg.toFixed(2)}</td>
                <td>${(item.wholesalePrice || item.sellPrice).toFixed(2)}</td>
                <td>${item.sellPrice.toFixed(2)}</td>
                <td>${item.discount.toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                <td><button class="btn-primary" style="padding:4px 8px;" onclick="editCartItem('purchase', ${index})"><i class="bi bi-pencil-square"></i></button></td>
                <td><button class="btn-save" style="padding:4px 8px;" title="طباعة باركود" onclick="printProductBarcode('${item.code}', '${String(item.name).replace(/'/g, "\\'")}', ${item.qty})"><i class="bi bi-upc-scan"></i></button></td>
                <td><button class="btn-clear" style="padding:4px 8px;" onclick="removeCartItem('purchase', ${index})"><i class="bi bi-trash"></i></button></td>
            </tr>
        `;
    }).join('');
    updateFooterTotals();
};
// --- 3. ربط متوسط التكلفة بالمخزن وجداول العملاء والموردين وبضاعة أول المدة ---
const _prevSyncCurrentInvoiceToSystem = syncCurrentInvoiceToSystem;
syncCurrentInvoiceToSystem = function(mode) {
    _prevSyncCurrentInvoiceToSystem(mode);
    if (mode === 'purchase') {
        (carts.purchase || []).forEach(it => {
            const p = products.find(prod => String(prod.code).trim() === String(it.code).trim());
            if (p && it.avgCost !== undefined) {
                p.avgCost = it.avgCost;
            }
        });
        saveAll();
    }
};

// تحديث جدول المخزن لإظهار عمود متوسط التكلفة وحساب القيمة عليه
filterInventory = function() {
    const searchEl = document.getElementById('inventorySearch');
    const query = searchEl ? searchEl.value.trim().toLowerCase() : '';

    const filtered = products.filter(p => {
        return !query ||
            String(p.code).toLowerCase().includes(query) ||
            String(p.name).toLowerCase().includes(query);
    });

    const tbody = document.getElementById('inventoryBody');
    if (!tbody) return;
    tbody.innerHTML = filtered.map(p => {
        const totalQty = (p.stockMain || 0) + (p.stockSub || 0);
        const avgCost = getProductAvgCost(p);
        const totalCost = totalQty * avgCost;
        return `<tr>
            <td>${p.code}</td>
            <td><strong>${p.name}</strong></td>
            <td>${p.stockMain || 0}</td>
            <td>${p.stockSub || 0}</td>
            <td><strong style="color:#1e3a8a;">${totalQty}</strong></td>
            <td>${(p.buyPrice || 0).toFixed(2)}</td>
            <td style="color:#0369a1; font-weight:bold;">${avgCost.toFixed(2)}</td>
            <td>${(p.wholesalePrice || p.sellPrice || 0).toFixed(2)}</td>
            <td>${(p.sellPrice || 0).toFixed(2)}</td>
            <td><strong style="color:#16a34a;">${totalCost.toFixed(2)} ج.م</strong></td>
            <td><button class="btn-primary" onclick="editInventoryItem('${p.code}')"><i class="bi bi-pencil-square"></i> تعديل</button></td>
            <td><button class="btn-save" onclick="printProductBarcode('${p.code}', '${String(p.name).replace(/'/g, "\\'")}', ${totalQty})"><i class="bi bi-upc-scan"></i> باركود</button></td>
            <td><button class="btn-clear" onclick="deleteInventoryItem('${p.code}')"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>`;
    }).join('');
};

// ضمان عدم تأثير بضاعة أول المدة على الخزينة أو الأرباح عند إضافتها، وتسميعها فقط عند البيع
const _prevAddOpeningStockItem = addOpeningStockItem;
addOpeningStockItem = function() {
    const code = document.getElementById('opening_code').value.trim() || generateNextProductCode();
    const qty = parseFloat(document.getElementById('opening_qty').value) || 0;
    const buyPrice = parseFloat(document.getElementById('opening_buyPrice').value) || 0;

    const prod = products.find(p => String(p.code).trim() === code);
    const oldQty = prod ? Math.max(0, (prod.stockMain || 0) + (prod.stockSub || 0)) : 0;
    const oldAvg = prod ? getProductAvgCost(prod) : buyPrice;
    const newAvgCost = (oldQty + qty) > 0
        ? ((oldQty * oldAvg) + (qty * buyPrice)) / (oldQty + qty)
        : buyPrice;

    _prevAddOpeningStockItem();

    const updatedProd = products.find(p => String(p.code).trim() === code);
    if (updatedProd) {
        updatedProd.avgCost = newAvgCost;
        saveAll();
    }
};

// حساب ربح المبيعات على أساس متوسط التكلفة (بما فيها بضاعة أول المدة عند بيعها)
calculateFinancialSummary = function() {
    recalculateTreasuryFromTransactions();
    const totalCash = (treasury.cash || 0) + (treasury.vodafone || 0) + (treasury.instapay || 0);

    let grossSales = 0;
    let saleReturnsTotal = 0;
    let grossPurchases = 0;
    let purchaseReturnsTotal = 0;
    let salesGrossProfit = 0;

    invoices.forEach(inv => {
        if (inv.type === 'مبيعات') {
            grossSales += inv.total;
            inv.items.forEach(it => {
                const prod = products.find(p => String(p.code).trim() === String(it.code).trim());
                const unitCost = prod ? getProductAvgCost(prod) : (it.costPrice || 0);
                salesGrossProfit += it.netTotal - (it.qty * unitCost);
            });
        } else if (inv.type === 'مرتجع مبيعات') {
            saleReturnsTotal += inv.total;
            inv.items.forEach(it => {
                const prod = products.find(p => String(p.code).trim() === String(it.code).trim());
                const unitCost = prod ? getProductAvgCost(prod) : (it.costPrice || 0);
                salesGrossProfit -= it.netTotal - (it.qty * unitCost);
            });
        } else if (inv.type === 'مشتريات') {
            grossPurchases += inv.total;
        } else if (inv.type === 'مرتجع مشتريات') {
            purchaseReturnsTotal += inv.total;
        }
    });

    const netSales = grossSales - saleReturnsTotal;
    const netPurchases = grossPurchases - purchaseReturnsTotal;

    let manualAndSalaryExpenses = 0;
    let totalDeposits = 0;
    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            manualAndSalaryExpenses += (parseFloat(t.amount) || 0);
        } else if (t.type === 'إيداع') {
            totalDeposits += (parseFloat(t.amount) || 0);
        }
    });

    const wasteLoss = (wasteRecords || []).reduce((sum, w) => sum + (w.totalLoss || 0), 0);
    const totalExpenses = manualAndSalaryExpenses + wasteLoss;

    const actualNetProfit = (netSales + totalDeposits) - netPurchases - totalExpenses;

    return {
        totalCash,
        netSales,
        totalExpenses,
        salesGrossProfit,
        actualNetProfit
    };
};

// تحديث جداول العملاء والموردين لإضافة زرار التعديل
const _prevRenderAllWithPartyEdit = renderAll;
renderAll = function() {
    _prevRenderAllWithPartyEdit();

    const customers = parties.filter(p => p.type === 'customer');
    const custBody = document.getElementById('customersBody');
    if (custBody) {
        custBody.innerHTML = customers.map(p => `
            <tr>
                <td><strong>${p.name}</strong></td>
                <td>${p.phone}</td>
                <td><strong>${p.balance.toFixed(2)}</strong></td>
                <td><button class="btn-save" style="padding:6px 12px;font-size:0.85rem;" onclick="showPartyDetails(${p.id})"><i class="bi bi-folder2-open"></i> فتح الحساب</button></td>
                <td><button class="btn-primary" onclick="settleParty(${p.id})">تحصيل</button></td>
                <td><button class="btn-primary" style="background:#0284c7;" onclick="editParty(${p.id})"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                <td><button class="btn-clear" onclick="deleteParty(${p.id})"><i class="bi bi-trash"></i> حذف</button></td>
            </tr>`
        ).join('');
    }

    const suppliers = parties.filter(p => p.type === 'supplier');
    const suppBody = document.getElementById('suppliersBody');
    if (suppBody) {
        suppBody.innerHTML = suppliers.map(p => `
            <tr>
                <td><strong>${p.name}</strong></td>
                <td>${p.phone}</td>
                <td><strong>${p.balance.toFixed(2)}</strong></td>
                <td><button class="btn-save" style="padding:6px 12px;font-size:0.85rem;" onclick="showPartyDetails(${p.id})"><i class="bi bi-folder2-open"></i> فتح الحساب</button></td>
                <td><button class="btn-primary" onclick="settleParty(${p.id})">سداد</button></td>
                <td><button class="btn-primary" style="background:#0284c7;" onclick="editParty(${p.id})"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                <td><button class="btn-clear" onclick="deleteParty(${p.id})"><i class="bi bi-trash"></i> حذف</button></td>
            </tr>`
        ).join('');
    }
};

renderAll();


// --- إصلاح حساب (ربح المبيعات) و (صافي الربح الفعلي) بدقة محاسبية ثابتة ---

// 1. تثبيت سعر التكلفة والربح داخل كل بند في المبيعات ومرتجع المبيعات لحظة إضافته
const _prevAddEntryToCartFixedProfit = addEntryToCart;
addEntryToCart = function(mode) {
    let frozenCost = 0;
    if (mode === 'sale' || mode === 'saleReturn') {
        const code = document.getElementById(`${mode}_code`).value.trim();
        const name = document.getElementById(`${mode}_name`).value.trim();
        const prod = products.find(p => String(p.code).trim() === code || String(p.name).trim().toLowerCase() === name.toLowerCase());

        if (mode === 'saleReturn') {
            // في مرتجع المبيعات: نبحث عن آخر فاتورة بيع لهذا الصنف لنأخذ نفس تكلفته وقت البيع، وإلا نأخذ متوسط التكلفة الحالي
            const partyName = document.getElementById('saleReturnParty') ? document.getElementById('saleReturnParty').value.trim() : '';
            const lastSaleWithParty = invoices.find(inv => inv.type === 'مبيعات' && inv.partyName === partyName && inv.items.some(it => String(it.code).trim() === code));
            const lastAnySale = invoices.find(inv => inv.type === 'مبيعات' && inv.items.some(it => String(it.code).trim() === code));
            const refInv = lastSaleWithParty || lastAnySale;

            if (refInv) {
                const refItem = refInv.items.find(it => String(it.code).trim() === code);
                frozenCost = refItem && refItem.costPrice !== undefined ? (parseFloat(refItem.costPrice) || 0) : getProductAvgCost(prod);
            } else {
                frozenCost = prod ? getProductAvgCost(prod) : 0;
            }
        } else {
            frozenCost = prod ? getProductAvgCost(prod) : 0;
        }
    }

    _prevAddEntryToCartFixedProfit(mode);

    if ((mode === 'sale' || mode === 'saleReturn') && carts[mode] && carts[mode].length > 0) {
        const lastIdx = carts[mode].length - 1;
        const addedItem = carts[mode][lastIdx];
        addedItem.costPrice = frozenCost;
        addedItem.itemProfit = addedItem.netTotal - (addedItem.qty * frozenCost);
        syncCurrentInvoiceToSystem(mode);
    }
};

// تحديث حساب ربح البند عند تعديل الكمية أو السعر في المبيعات أو مرتجع المبيعات
const _prevEditCartItemFixedProfit = editCartItem;
editCartItem = function(mode, index) {
    _prevEditCartItemFixedProfit(mode, index);
    if ((mode === 'sale' || mode === 'saleReturn') && carts[mode] && carts[mode][index]) {
        const it = carts[mode][index];
        const unitCost = parseFloat(it.costPrice) || 0;
        it.itemProfit = it.netTotal - (it.qty * unitCost);
        syncCurrentInvoiceToSystem(mode);
    }
};

// 2. تثبيت التكلفة القديمة لأي فواتير سابقة لم يكن محفوظاً بها تكلفة ثابتة حتى لا تتغير مستقبلاً
(function freezeLegacySalesCosts() {
    let updated = false;
    (invoices || []).forEach(inv => {
        if (inv.type === 'مبيعات' || inv.type === 'مرتجع مبيعات') {
            (inv.items || []).forEach(it => {
                if (it.costPrice === undefined || it.itemProfit === undefined) {
                    const prod = products.find(p => String(p.code).trim() === String(it.code).trim());
                    const cost = it.costPrice !== undefined ? (parseFloat(it.costPrice) || 0) : getProductAvgCost(prod);
                    it.costPrice = cost;
                    it.itemProfit = (parseFloat(it.netTotal) || 0) - ((parseFloat(it.qty) || 0) * cost);
                    updated = true;
                }
            });
        }
    });
    if (updated) {
        localStorage.setItem('erp_invoices', JSON.stringify(invoices));
    }
})();

// 3. إعادة تعريف دالة الحسابات المالية بالقواعد الصارمة المطلوبة
calculateFinancialSummary = function() {
    recalculateTreasuryFromTransactions();
    const totalCash = (treasury.cash || 0) + (treasury.vodafone || 0) + (treasury.instapay || 0);

    let grossSales = 0;
    let saleReturnsTotal = 0;
    let salesGrossProfit = 0;

    (invoices || []).forEach(inv => {
        if (inv.type === 'مبيعات') {
            grossSales += (parseFloat(inv.total) || 0);

            // جمع ربح كل بند بتكلفته الثابتة المحفوظة لحظة البيع
            let invItemsProfit = 0;
            (inv.items || []).forEach(it => {
                const unitCost = parseFloat(it.costPrice) || 0;
                const lineProfit = it.itemProfit !== undefined
                    ? (parseFloat(it.itemProfit) || 0)
                    : ((parseFloat(it.netTotal) || 0) - ((parseFloat(it.qty) || 0) * unitCost));
                invItemsProfit += lineProfit;
            });

            // خصم أي خصم إضافي على إجمالي الفاتورة (نقدي ج.م + نسبة %) من ربح الفاتورة
            const extraInvDiscount = (parseFloat(inv.invDiscCash) || 0) + (parseFloat(inv.invDiscPctValue) || 0);
            salesGrossProfit += (invItemsProfit - extraInvDiscount);

        } else if (inv.type === 'مرتجع مبيعات') {
            saleReturnsTotal += (parseFloat(inv.total) || 0);

            // خصم ربح القطع المرتجعة بنفس تكلفتها وقت البيع
            let retItemsProfit = 0;
            (inv.items || []).forEach(it => {
                const unitCost = parseFloat(it.costPrice) || 0;
                const lineProfit = it.itemProfit !== undefined
                    ? (parseFloat(it.itemProfit) || 0)
                    : ((parseFloat(it.netTotal) || 0) - ((parseFloat(it.qty) || 0) * unitCost));
                retItemsProfit += lineProfit;
            });

            const extraRetDiscount = (parseFloat(inv.invDiscCash) || 0) + (parseFloat(inv.invDiscPctValue) || 0);
            salesGrossProfit -= (retItemsProfit - extraRetDiscount);
        }
    });

    const netSales = grossSales - saleReturnsTotal;

    // المصروفات التشغيلية فقط (مصروفات الخزينة + الرواتب + الإهلاك/التالف)
    // بدون المشتريات أو بضاعة أول المدة أو الإيداعات أو المسحوبات الشخصية
    let operatingExpenses = 0;
    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            operatingExpenses += (parseFloat(t.amount) || 0);
        }
    });

    const wasteLoss = (wasteRecords || []).reduce((sum, w) => sum + (parseFloat(w.totalLoss) || 0), 0);
    const totalExpenses = operatingExpenses + wasteLoss;

    // المعادلة الوحيدة لصافي الربح الفعلي = (ربح المبيعات - المصروفات التشغيلية فقط)
    const actualNetProfit = salesGrossProfit - totalExpenses;

    return {
        totalCash,
        netSales,
        totalExpenses,
        salesGrossProfit,
        actualNetProfit
    };
};

renderAll();

/////////////////////////////////////////////////////دى بتخلى المشتريات تسمع فى النقديه

// --- خصم المشتريات المدفوعة من إجمالي النقدية (الدرج / فودافون / إنستا) دون التأثير على الأرباح ---
recalculateTreasuryFromTransactions = function() {
    let cash = 0;
    let vodafone = 0;
    let instapay = 0;

    // الحركات التي تزيد النقدية
    const inflowTypes = ['وارد مبيعات', 'إيداع', 'تحصيل آجل', 'مرتجع مشتريات'];
    // الحركات التي تخصم من النقدية (بما فيها صرف المشتريات)
    const outflowTypes = ['صرف مشتريات', 'مرتجع مبيعات', 'مصروفات', 'صرف', 'سداد آجل', 'سلفة عامل', 'صرف راتب'];

    (treasury.transactions || []).forEach(t => {
        const amt = parseFloat(t.amount) || 0;
        let delta = 0;
        if (inflowTypes.includes(t.type)) delta = amt;
        else if (outflowTypes.includes(t.type)) delta = -amt;

        if (t.method === 'cash') cash += delta;
        else if (t.method === 'vodafone') vodafone += delta;
        else if (t.method === 'instapay') instapay += delta;
    });

    treasury.cash = cash < 0.005 ? 0 : cash;
    treasury.vodafone = vodafone < 0.005 ? 0 : vodafone;
    treasury.instapay = instapay < 0.005 ? 0 : instapay;
};

saveAll();

// --- تفعيل خصم المشتريات من إجمالي النقدية بدقة (مع التصفير التلقائي فقط عند خلو الجدول) ---
recalculateTreasuryFromTransactions = function() {
    let cash = 0;
    let vodafone = 0;
    let instapay = 0;

    if (!treasury.transactions || treasury.transactions.length === 0) {
        treasury.cash = 0;
        treasury.vodafone = 0;
        treasury.instapay = 0;
        return;
    }

    const inflowTypes = ['وارد مبيعات', 'إيداع', 'تحصيل آجل', 'مرتجع مشتريات'];
    const outflowTypes = ['صرف مشتريات', 'مرتجع مبيعات', 'مصروفات', 'صرف', 'سداد آجل', 'سلفة عامل', 'صرف راتب'];

    treasury.transactions.forEach(t => {
        const amt = parseFloat(t.amount) || 0;
        let delta = 0;
        if (inflowTypes.includes(t.type)) delta = amt;
        else if (outflowTypes.includes(t.type)) delta = -amt;

        if (t.method === 'cash') cash += delta;
        else if (t.method === 'vodafone') vodafone += delta;
        else if (t.method === 'instapay') instapay += delta;
    });

    treasury.cash = Math.abs(cash) < 0.005 ? 0 : cash;
    treasury.vodafone = Math.abs(vodafone) < 0.005 ? 0 : vodafone;
    treasury.instapay = Math.abs(instapay) < 0.005 ? 0 : instapay;
};

saveAll();


// --- إصلاح طباعة الباركود لإظهار خطوط الباركود ورقم الكود بوضوح تام في كل استيكر ---
printProductBarcode = function(code, name, defaultQty) {
    const cleanCode = String(code || '').trim();
    const cleanName = String(name || '').trim();
    if (!cleanCode) return alert('⚠️ لا يوجد كود لهذا الصنف!');

    const copiesInput = prompt(`أدخل عدد استيكرات الباركود المطلوب طباعتها للصنف (${cleanName}):`, defaultQty > 0 ? defaultQty : 1);
    if (copiesInput === null) return;
    const copies = Math.min(500, Math.max(1, parseInt(copiesInput) || 1));

    // رسم الباركود في SVG مؤقت على الشاشة لضمان توليده بالكامل قبل النسخ
    let barcodeInnerSvg = '';
    if (typeof JsBarcode === 'function') {
        try {
            const tempSvg = document.createElementNS('http://w3.org', 'svg');
            JsBarcode(tempSvg, cleanCode, {
                format: 'CODE128',
                width: 1.5,
                height: 28,
                displayValue: false,
                margin: 0
            });
            barcodeInnerSvg = tempSvg.outerHTML;
        } catch (e) {
            console.error(e);
        }
    }

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        stickersHtml += `
            <div style="display:inline-block; width:50mm; height:30mm; border:1px dashed #999; margin:2mm; padding:2mm; text-align:center; vertical-align:top; page-break-inside:avoid; font-family:Tahoma, Arial, sans-serif; box-sizing:border-box;">
                <div style="font-size:9px; font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${COMPANY_INFO.name}</div>
                <div style="font-size:10px; font-weight:bold; margin:1px 0 2px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cleanName}</div>
                <div style="display:flex; justify-content:center; align-items:center; overflow:hidden;">${barcodeInnerSvg}</div>
                <div style="font-size:11px; font-weight:bold; letter-spacing:1.5px; margin-top:1px; color:#000;">${cleanCode}</div>
            </div>
        `;
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `<div style="text-align:center; direction:rtl;">${stickersHtml}</div>`;

    setTimeout(() => window.print(), 100);
};
// --- إصلاح ظهور وتشغيل زرار الباركود وزرار الحذف في جدول المشتريات ---
function printPurchaseRowBarcode(index) {
    const item = (carts.purchase || [])[index];
    if (!item) return;
    printProductBarcode(item.code, item.name, item.qty);
}

renderCart = function(mode) {
    if (mode !== 'purchase') {
        const tbody = document.getElementById(`${mode}ItemsBody`);
        if (!tbody) return;
        tbody.innerHTML = (carts[mode] || []).map((item, index) => `
            <tr>
                <td>${item.code}</td>
                <td><strong>${item.name}</strong></td>
                <td>${item.qty}</td>
                <td>${item.price.toFixed(2)}</td>
                <td>${item.discount.toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                <td><button class="btn-primary" style="padding:4px 8px;" onclick="editCartItem('${mode}', ${index})"><i class="bi bi-pencil-square"></i></button></td>
                <td><button class="btn-clear" style="padding:4px 8px;" onclick="removeCartItem('${mode}', ${index})"><i class="bi bi-trash"></i></button></td>
            </tr>
        `).join('');
        updateFooterTotals();
        return;
    }

    const tbody = document.getElementById('purchaseItemsBody');
    if (!tbody) return;
    tbody.innerHTML = (carts.purchase || []).map((item, index) => {
        const prod = products.find(p => String(p.code).trim() === String(item.code).trim());
        const itemAvg = item.avgCost !== undefined ? item.avgCost : (prod ? getProductAvgCost(prod) : item.buyPrice);
        return `
            <tr>
                <td>${item.code}</td>
                <td><strong>${item.name}</strong></td>
                <td>${item.qty}</td>
                <td>${item.buyPrice.toFixed(2)}</td>
                <td style="color:#0369a1; font-weight:bold;">${itemAvg.toFixed(2)}</td>
                <td>${(item.wholesalePrice || item.sellPrice).toFixed(2)}</td>
                <td>${item.sellPrice.toFixed(2)}</td>
                <td>${item.discount.toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                <td><button class="btn-primary" style="padding:4px 8px;" onclick="editCartItem('purchase', ${index})"><i class="bi bi-pencil-square"></i></button></td>
                <td><button class="btn-save" style="padding:4px 8px;" title="طباعة باركود" onclick="printPurchaseRowBarcode(${index})"><i class="bi bi-upc-scan"></i></button></td>
                <td><button class="btn-clear" style="padding:4px 8px;" onclick="removeCartItem('purchase', ${index})"><i class="bi bi-trash"></i></button></td>
            </tr>
        `;
    }).join('');
    updateFooterTotals();
};

renderCart('purchase');
// //////////////////////////////////////////////////////////////////
// --- مولد باركود حقيقي (Code 128B) مدمج بالكامل بدون أي مكتبات خارجية أو إنترنت ---
function generateCode128Svg(text) {
    const CODE128_PATTERNS = [
        "11011001100","11001101100","11001100110","10010011000","10010001100","10001001100","10011001000","10011000100","10001100100","11001001000",
        "11001000100","11000100100","10110011100","10011011100","10011001110","10111001100","10011101100","10011100110","11001110010","11001011100",
        "11001001110","11011100100","11001110100","11101101110","11101001100","11100101100","11100100110","11101100100","11100110100","11100110010",
        "11011011000","11011000110","11000110110","10100011000","10001011000","10001000110","10110001000","10001101000","10001100010","11010001000",
        "11000101000","11000100010","10110111000","10110001110","10001101110","10111011000","10111000110","10001110110","11101110110","11010001110",
        "11000101110","11011101000","11011100010","11011101110","11101011000","11101000110","11100010110","11101101000","11101100010","11100011010",
        "11101111010","11001000010","11110001010","10100110000","10100001100","10010110000","10010000110","10000101100","10000100110","10110010000",
        "10110000100","10011010000","10011000010","10000110100","10000110010","11000010010","11001010000","11110111010","11000010100","10001111010",
        "10100111100","10010111100","10010011110","10111100100","10011110100","10011110010","11110100100","11110010100","11110010010","11011011110",
        "11011110110","11110110110","10101111000","10100011110","10001011110","10111101000","10111100010","11110101000","11110100010","10111011110",
        "10111101110","11101011110","11110101110","11010000100","11010010000","11010011100","1100011101011"
    ];

    const str = String(text || '').trim();
    if (!str) return '';

  let codes = new Array(1);
codes[0] = 104;

    let checksum = 104;

    for (let i = 0; i < str.length; i++) {
        let charCode = str.charCodeAt(i);
        let val = (charCode >= 32 && charCode <= 126) ? (charCode - 32) : 16;
        codes.push(val);
        checksum += val * (i + 1);
    }

    codes.push(checksum % 103);
    codes.push(106); // Stop pattern

    const binary = codes.map(c => CODE128_PATTERNS[c] || '').join('');
    const barWidth = 1.4;
    const height = 28;
    const totalWidth = binary.length * barWidth;

    let rects = '';
    for (let i = 0; i < binary.length; i++) {
        if (binary[i] === '1') {
            rects += `<rect x="${(i * barWidth).toFixed(2)}" y="0" width="${barWidth}" height="${height}" fill="#000"/>`;
        }
    }

    return `<svg xmlns="http://w3.org" width="${totalWidth.toFixed(0)}" height="${height}" viewBox="0 0 ${totalWidth.toFixed(2)} ${height}">${rects}</svg>`;
}

printProductBarcode = function(code, name, defaultQty) {
    const cleanCode = String(code || '').trim();
    const cleanName = String(name || '').trim();
    if (!cleanCode) return alert('⚠️ لا يوجد كود لهذا الصنف!');

    const copiesInput = prompt(`أدخل عدد استيكرات الباركود المطلوب طباعتها للصنف (${cleanName}):`, defaultQty > 0 ? defaultQty : 1);
    if (copiesInput === null) return;
    const copies = Math.min(500, Math.max(1, parseInt(copiesInput) || 1));

    const barcodeSvg = generateCode128Svg(cleanCode);

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        stickersHtml += `
            <div style="display:inline-block; width:50mm; height:30mm; border:1px dashed #999; margin:2mm; padding:2mm; text-align:center; vertical-align:top; page-break-inside:avoid; font-family:Tahoma, Arial, sans-serif; box-sizing:border-box;">
                <div style="font-size:9px; font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${COMPANY_INFO.name}</div>
                <div style="font-size:10px; font-weight:bold; margin:1px 0 2px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cleanName}</div>
                <div style="display:flex; justify-content:center; align-items:center; overflow:hidden;">${barcodeSvg}</div>
                <div style="font-size:11px; font-weight:bold; letter-spacing:1.5px; margin-top:1px; color:#000;">${cleanCode}</div>
            </div>
        `;
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `<div style="text-align:center; direction:rtl;">${stickersHtml}</div>`;

    setTimeout(() => window.print(), 100);
};
// //////////////////////////////////////

// --- تفعيل (خصم / تنزيل من الفاتورة) و (إضافة / سلفة على الحساب) في العملاء والموردين ---
function adjustPartyBalance(id, action) {
    const party = parties.find(p => p.id === id);
    if (!party) return;

    const isCustomer = party.type === 'customer';
    const title = action === 'deduct'
        ? (isCustomer ? `خصم وتنزيل مبلغ من حساب العميل (${party.name})` : `خصم وتنزيل مبلغ من حساب المورد (${party.name})`)
        : (isCustomer ? `إضافة / سلفة مبلغ على حساب العميل (${party.name})` : `إضافة مبلغ مستحق للمورد (${party.name})`);

    const amount = parseFloat(prompt(`${title}\nالرصيد الحالي: ${party.balance.toFixed(2)} ج.م\n\nأدخل المبلغ:`)) || 0;
    if (amount <= 0) return;

    let payMethod = null;
    if (action === 'add') {
        const methodChoice = prompt(
            'هل تم صرف/استلام المبلغ من الخزينة؟\n' +
            '0 = تسجيل على الحساب فقط (بدون خزينة)\n' +
            '1 = كاش (درج النقدية)\n' +
            '2 = فودافون كاش\n' +
            '3 = إنستا باي',
            '0'
        );
        if (methodChoice === null) return;
        const methodMap = { '1': 'cash', '2': 'vodafone', '3': 'instapay' };
        payMethod = methodMap[methodChoice.trim()] || null;
    }

    const defaultNote = action === 'deduct' ? 'خصم وتنزيل من الحساب' : 'سلفة / مبلغ مضاف على الحساب';
    const noteInput = prompt('اكتب بيان / سبب الحركة:', defaultNote);
    if (noteInput === null) return;
    const noteText = noteInput.trim() || defaultNote;
    const date = new Date().toLocaleDateString('ar-EG');

    if (!party.payments) party.payments = [];

    if (action === 'deduct') {
        party.balance = (parseFloat(party.balance) || 0) - amount;
        party.payments.unshift({
            date,
            method: 'خصم وتنزيل',
            amount: amount,
            entryType: 'discount',
            note: noteText
        });
    } else {
        party.balance = (parseFloat(party.balance) || 0) + amount;
        party.payments.unshift({
            date,
            method: payMethod || 'إضافة / سلفة',
            amount: amount,
            entryType: 'addition',
            note: noteText
        });

        if (payMethod) {
            if (isCustomer) {
                treasury.transactions.unshift({
                    date,
                    type: 'صرف',
                    method: payMethod,
                    amount,
                    note: `${noteText} - للعميل: ${party.name}`
                });
            } else {
                treasury.transactions.unshift({
                    date,
                    type: 'إيداع',
                    method: payMethod,
                    amount,
                    note: `${noteText} - من المورد: ${party.name}`
                });
            }
        }
    }

    saveAll();
    alert(`✅ تم تحديث حساب "${party.name}" بنجاح!\nالرصيد المتبقي الآن: ${party.balance.toFixed(2)} ج.م`);
}
filterPartyStatementByPage = function() {
    const party = parties.find(p => p.id === currentModalPartyId);
    if (!party) return;

    const pageSearch = document.getElementById('modalPageSearch') ? document.getElementById('modalPageSearch').value.trim() : '';
    const itemSearch = document.getElementById('modalItemSearch') ? document.getElementById('modalItemSearch').value.trim().toLowerCase() : '';

    let partyInvoices = invoices.filter(inv => inv.partyName === party.name && inv.partyType === party.type);

    if (pageSearch) {
        partyInvoices = partyInvoices.filter(inv => String(inv.ledger).trim() === pageSearch);
    }

    const methodNames = { cash: 'كاش', vodafone: 'فودافون كاش', instapay: 'إنستا باي', credit: 'آجل' };

    let totalMainDeals = 0;
    let totalReturns = 0;
    let totalPaid = 0;

    partyInvoices.forEach(inv => {
        if (itemSearch) {
            const matchingItemsSum = inv.items
                .filter(it => String(it.name).toLowerCase().includes(itemSearch) || String(it.code).toLowerCase().includes(itemSearch))
                .reduce((s, it) => s + it.netTotal, 0);
            if (inv.type === 'مبيعات' || inv.type === 'مشتريات') totalMainDeals += matchingItemsSum;
            else totalReturns += matchingItemsSum;
        } else {
            if (inv.type === 'مبيعات' || inv.type === 'مشتريات') totalMainDeals += inv.total;
            else totalReturns += inv.total;
            totalPaid += inv.paid;
        }
    });

    if (!pageSearch && !itemSearch && party.payments) {
        party.payments.forEach(pay => {
            const val = Math.abs(parseFloat(pay.amount) || 0);
            if (pay.entryType === 'discount') {
                totalMainDeals -= val;
            } else if (pay.entryType === 'addition' || pay.isAddition) {
                totalMainDeals += val;
            } else {
                totalPaid += val;
            }
        });
    }

    document.getElementById('modalPartyTitle').innerText = `كشف حساب ${party.type === 'customer' ? 'العميل' : 'المورد'}: ${party.name}`;
    document.getElementById('modalPartyPhone').innerText = `رقم الهاتف: ${party.phone || '-'}`;

    const mainLabel = party.type === 'customer' ? 'صافي المبيعات والسُلف (بعد الخصم)' : 'صافي المشتريات والإضافات (بعد الخصم)';
    document.getElementById('modalPartySummary').innerHTML = `
        <span style="color:#1e3a8a;">${mainLabel}: ${totalMainDeals.toFixed(2)} ج.م</span>
        <span style="color:#ea580c;">إجمالي المرتجعات: ${totalReturns.toFixed(2)} ج.م</span>
        <span style="color:#16a34a;">إجمالي المسدد: ${totalPaid.toFixed(2)} ج.م</span>
        <span style="color:#dc2626;">الرصيد المتبقي: ${party.balance.toFixed(2)} ج.م</span>
    `;

    const itemsSectionTitle = party.type === 'supplier' ? 'البنود والأصناف المشتراة من هذا المورد:' : 'البنود والأصناف المباعة لهذا العميل:';
    let html = `<h4><i class="bi bi-box-seam"></i> ${itemsSectionTitle} ${pageSearch ? `(فاتورة رقم ${pageSearch})` : ''} ${itemSearch ? `(صنف: ${itemSearch})` : ''}</h4>`;

    let allItemsRows = '';
    partyInvoices.forEach(inv => {
        inv.items.forEach(item => {
            if (itemSearch && !String(item.name).toLowerCase().includes(itemSearch) && !String(item.code).toLowerCase().includes(itemSearch)) {
                return;
            }
            const unitPrice = item.buyPrice !== undefined ? item.buyPrice : (item.price || 0);
            allItemsRows += `<tr>
                <td>${inv.date}</td>
                <td><span style="color:#1e3a8a;font-weight:bold;">${inv.ledger || '1'}</span></td>
                <td>${inv.type}</td>
                <td>${item.code || '-'}</td>
                <td><strong>${item.name}</strong></td>
                <td>${item.qty}</td>
                <td>${unitPrice.toFixed(2)}</td>
                <td>${(item.discount || 0).toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
            </tr>`;
        });
    });

    if (!allItemsRows) {
        html += '<p style="color:#64748b; margin-bottom:15px;">لا توجد بنود مسجلة مطابقة للبحث.</p>';
    } else {
        html += `<table style="margin-bottom:20px;">
            <thead>
                <tr>
                    <th>التاريخ</th>
                    <th>الفاتورة</th>
                    <th>نوع الحركة</th>
                    <th>الكود</th>
                    <th>اسم الصنف</th>
                    <th>الكمية</th>
                    <th>السعر</th>
                    <th>الخصم</th>
                    <th>الصافي</th>
                </tr>
            </thead>
            <tbody>${allItemsRows}</tbody>
        </table>`;
    }

    const filteredInvoicesForSummary = itemSearch
        ? partyInvoices.filter(inv => inv.items.some(it => String(it.name).toLowerCase().includes(itemSearch) || String(it.code).toLowerCase().includes(itemSearch)))
        : partyInvoices;

    html += `<h4><i class="bi bi-receipt"></i> ملخص الفواتير:</h4>`;
    if (!filteredInvoicesForSummary.length) {
        html += '<p style="color:#64748b; margin-bottom:15px;">لا توجد فواتير مطابقة لهذا البحث.</p>';
    } else {
        html += `<table style="margin-bottom:18px;">
            <thead>
                <tr><th>النوع</th><th>رقم الفاتورة</th><th>التاريخ</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th></tr>
            </thead><tbody>`;
        filteredInvoicesForSummary.forEach(inv => {
            html += `<tr>
                <td><strong>${inv.type}</strong></td>
                <td><span style="color:#1e3a8a;font-weight:bold;">${inv.ledger || '1'}</span></td>
                <td>${inv.date}</td>
                <td>${inv.total.toFixed(2)}</td>
                <td>${inv.paid.toFixed(2)}</td>
                <td style="color:#dc2626;font-weight:bold;">${inv.remaining.toFixed(2)}</td>
            </tr>`;
        });
        html += '</tbody></table>';
    }

    if (!pageSearch && !itemSearch && party.payments && party.payments.length) {
        html += '<h4><i class="bi bi-cash-coin"></i> سجل الدفعات والخصومات والسُلف:</h4><table><thead><tr><th>التاريخ</th><th>النوع</th><th>المبلغ</th><th>البيان</th></tr></thead><tbody>';
        party.payments.forEach(pay => {
            const absAmt = Math.abs(parseFloat(pay.amount) || 0);
            const isAdd = pay.entryType === 'addition' || pay.isAddition;
            const isDisc = pay.entryType === 'discount';
            const badgeColor = isAdd ? '#dc2626' : (isDisc ? '#ea580c' : '#16a34a');
            const prefix = isAdd ? '+ ' : '- ';
            html += `<tr>
                <td>${pay.date}</td>
                <td>${methodNames[pay.method] || pay.method}</td>
                <td style="color:${badgeColor}; font-weight:bold;">${prefix}${absAmt.toFixed(2)} ج.م</td>
                <td>${pay.note || '-'}</td>
            </tr>`;
        });
        html += '</tbody></table>';
    }

    document.getElementById('modalPartyDetails').innerHTML = html;
};
const _prevRenderAllPartyButtons = renderAll;
renderAll = function() {
    _prevRenderAllPartyButtons();

    const customers = parties.filter(p => p.type === 'customer');
    const custBody = document.getElementById('customersBody');
    if (custBody) {
        custBody.innerHTML = customers.map(p => `
            <tr>
                <td><strong>${p.name}</strong></td>
                <td>${p.phone}</td>
                <td><strong>${p.balance.toFixed(2)}</strong></td>
                <td><button class="btn-save" style="padding:6px 10px;font-size:0.85rem;" onclick="showPartyDetails(${p.id})"><i class="bi bi-folder2-open"></i> فتح الحساب</button></td>
                <td>
                    <div style="display:flex; gap:5px; justify-content:center; flex-wrap:wrap;">
                        <button class="btn-primary" style="padding:5px 8px; font-size:0.8rem;" onclick="settleParty(${p.id})">تحصيل</button>
                        <button class="btn-save" style="padding:5px 8px; font-size:0.8rem; background:#ea580c;" onclick="adjustPartyBalance(${p.id}, 'deduct')">- خصم</button>
                        <button class="btn-primary" style="padding:5px 8px; font-size:0.8rem; background:#1e3a8a;" onclick="adjustPartyBalance(${p.id}, 'add')">+ سلفة / إضافة</button>
                    </div>
                </td>
                <td><button class="btn-primary" style="background:#0284c7; padding:5px 9px; font-size:0.82rem;" onclick="editParty(${p.id})"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                <td><button class="btn-clear" style="padding:5px 9px; font-size:0.82rem;" onclick="deleteParty(${p.id})"><i class="bi bi-trash"></i> حذف</button></td>
            </tr>`
        ).join('');
    }

    const suppliers = parties.filter(p => p.type === 'supplier');
    const suppBody = document.getElementById('suppliersBody');
    if (suppBody) {
        suppBody.innerHTML = suppliers.map(p => `
            <tr>
                <td><strong>${p.name}</strong></td>
                <td>${p.phone}</td>
                <td><strong>${p.balance.toFixed(2)}</strong></td>
                <td><button class="btn-save" style="padding:6px 10px;font-size:0.85rem;" onclick="showPartyDetails(${p.id})"><i class="bi bi-folder2-open"></i> فتح الحساب</button></td>
                <td>
                    <div style="display:flex; gap:5px; justify-content:center; flex-wrap:wrap;">
                        <button class="btn-primary" style="padding:5px 8px; font-size:0.8rem;" onclick="settleParty(${p.id})">سداد</button>
                        <button class="btn-save" style="padding:5px 8px; font-size:0.8rem; background:#ea580c;" onclick="adjustPartyBalance(${p.id}, 'deduct')">- خصم</button>
                        <button class="btn-primary" style="padding:5px 8px; font-size:0.8rem; background:#1e3a8a;" onclick="adjustPartyBalance(${p.id}, 'add')">+ إضافة مبلغ</button>
                    </div>
                </td>
                <td><button class="btn-primary" style="background:#0284c7; padding:5px 9px; font-size:0.82rem;" onclick="editParty(${p.id})"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                <td><button class="btn-clear" style="padding:5px 9px; font-size:0.82rem;" onclick="deleteParty(${p.id})"><i class="bi bi-trash"></i> حذف</button></td>
            </tr>`
        ).join('');
    }
};

renderAll();


// --- إصلاح الطباعة (منع الورقة الفاضية + تكبير الفاتورة + ضبط استيكر طابعة الباركود) ---

// 1. حقن ستايل طباعة نظيف يمنع الورقة الفاضية تماماً
(function installPrecisionPrintStyles() {
    const oldStyle = document.getElementById('precisionPrintStyle');
    if (oldStyle) oldStyle.remove();

    const style = document.createElement('style');
    style.id = 'precisionPrintStyle';
    style.innerHTML = `
        @media screen {
            #printArea {
                display: none !important;
            }
        }
        @media print {
            html, body {
                margin: 0 !important;
                padding: 0 !important;
                background: #fff !important;
                height: auto !important;
                overflow: visible !important;
            }
            body > *:not(#printArea) {
                display: none !important;
            }
            #printArea {
                display: block !important;
                position: static !important;
                width: 100% !important;
                margin: 0 !important;
                padding: 0 !important;
                direction: rtl !important;
                visibility: visible !important;
            }
            #printArea * {
                visibility: visible !important;
            }
        }
    `;
    document.head.appendChild(style);
})();

// دالة لتحديد مقاس الورقة (@page) حسب نوع الطباعة (فاتورة عادية أو استيكر باركود)
function setDynamicPageRule(cssRule) {
    let pageStyle = document.getElementById('dynamicPrintPageRule');
    if (!pageStyle) {
        pageStyle = document.createElement('style');
        pageStyle.id = 'dynamicPrintPageRule';
        document.head.appendChild(pageStyle);
    }
    pageStyle.innerHTML = `@media print { ${cssRule} }`;
}

// 2. تكبير طباعة الفاتورة ووضع الإجمالي في الآخر بخط كبير وواضح
printCurrentInvoice = function() {
    const mode = tabToMode[currentTab];
    if (!mode) return alert('⚠️ افتح تبويب فاتورة للطباعة!');
    const items = carts[mode] || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    // ضبط مقاس الورقة لطباعة الفاتورة العادية
    setDynamicPageRule(`
        @page { size: auto; margin: 10mm; }
    `);

    const titleMap = {
        sale: 'فاتورة مبيعات',
        purchase: 'فاتورة مشتريات',
        saleReturn: 'إشعار مرتجع مبيعات',
        purchaseReturn: 'إشعار مرتجع مشتريات'
    };
    const partyName = document.getElementById(`${mode}Party`).value.trim() || 'نقدي';
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const paySelect = document.getElementById(`${mode}Payment`);
    const paymentText = paySelect.options[paySelect.selectedIndex].text;

    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails(mode);

    const rowsHtml = items.map((i, idx) => {
        const price = mode === 'purchase' ? i.buyPrice : i.price;
        return `<tr>
            <td style="border:1.5px solid #000; padding:10px 6px; font-size:16px;">${idx + 1}</td>
            <td style="border:1.5px solid #000; padding:10px 8px; font-size:17px; font-weight:bold; text-align:right;">${i.name}</td>
            <td style="border:1.5px solid #000; padding:10px 6px; font-size:17px; font-weight:bold;">${i.qty}</td>
            <td style="border:1.5px solid #000; padding:10px 6px; font-size:16px;">${price.toFixed(2)}</td>
            <td style="border:1.5px solid #000; padding:10px 6px; font-size:16px;">${(i.discount || 0).toFixed(2)}</td>
            <td style="border:1.5px solid #000; padding:10px 6px; font-size:17px; font-weight:bold;">${i.netTotal.toFixed(2)}</td>
        </tr>`;
    }).join('');

    let totalsBlockHtml = `
        <div style="margin-top: 18px; border: 2px solid #000; border-radius: 8px; padding: 14px 18px; background: #f8fafc; page-break-inside: avoid;">
    `;

    if (invDiscCash > 0 || invDiscPct > 0) {
        totalsBlockHtml += `
            <div style="display:flex; justify-content:space-between; font-size:17px; margin-bottom:6px;">
                <span>إجمالي الأصناف:</span>
                <strong>${itemsSubtotal.toFixed(2)} ج.م</strong>
            </div>
        `;
        if (invDiscCash > 0) {
            totalsBlockHtml += `
                <div style="display:flex; justify-content:space-between; font-size:17px; margin-bottom:6px; color:#b91c1c;">
                    <span>خصم إضافي نقدي:</span>
                    <strong>-${invDiscCash.toFixed(2)} ج.م</strong>
                </div>
            `;
        }
        if (invDiscPct > 0) {
            totalsBlockHtml += `
                <div style="display:flex; justify-content:space-between; font-size:17px; margin-bottom:8px; color:#b91c1c;">
                    <span>خصم إضافي نسبة (${invDiscPct}%):</span>
                    <strong>-${invDiscPctValue.toFixed(2)} ج.م</strong>
                </div>
            `;
        }
        totalsBlockHtml += `<hr style="border:none; border-top:1.5px solid #000; margin:8px 0;">`;
    }

    totalsBlockHtml += `
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:22px; font-weight:900;">
                <span>الإجمالي الصافي النهائي:</span>
                <span>${finalNetTotal.toFixed(2)} ج.م</span>
            </div>
        </div>
    `;

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        <div style="width:100%; font-family:Tahoma, Arial, sans-serif; color:#000; padding: 4mm;">
            <div style="text-align:center; border-bottom: 2.5px solid #000; padding-bottom: 10px; margin-bottom: 14px;">
                <h1 style="margin:0; font-size: 26px; font-weight: 900;">${COMPANY_INFO.name}</h1>
                <p style="margin:5px 0 0 0; font-size: 16px;">إدارة: <strong>${COMPANY_INFO.owner}</strong> | تليفون: <strong>${COMPANY_INFO.phone}</strong></p>
            </div>

            <div style="text-align:center; margin-bottom:14px;">
                <h2 style="margin:0 0 8px 0; font-size:22px; text-decoration:underline;">${titleMap[mode]}</h2>
                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; font-size:16px; background:#f1f5f9; padding:8px 12px; border:1px solid #000; border-radius:6px;">
                    <span>رقم الفاتورة: <strong>${ledger}</strong></span>
                    <span>الطرف: <strong>${partyName}</strong></span>
                    <span>الدفع: <strong>${paymentText}</strong></span>
                    <span>التاريخ: <strong>${new Date().toLocaleDateString('ar-EG')}</strong></span>
                </div>
            </div>

            <table style="width:100%; border-collapse:collapse; text-align:center;">
                <thead>
                    <tr style="background:#e2e8f0;">
                        <th style="border:1.5px solid #000; padding:10px 6px; font-size:16px; width:40px;">م</th>
                        <th style="border:1.5px solid #000; padding:10px 8px; font-size:17px;">الصنف</th>
                        <th style="border:1.5px solid #000; padding:10px 6px; font-size:16px;">الكمية</th>
                        <th style="border:1.5px solid #000; padding:10px 6px; font-size:16px;">السعر</th>
                        <th style="border:1.5px solid #000; padding:10px 6px; font-size:16px;">الخصم</th>
                        <th style="border:1.5px solid #000; padding:10px 6px; font-size:17px;">الصافي</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>

            ${totalsBlockHtml}
        </div>
    `;

    setTimeout(() => window.print(), 100);
};

// 3. طباعة الباركود بمقاس استيكر طابعة الباركود الحرارية (50mm × 30mm - استيكر لكل ملصق)
printProductBarcode = function(code, name, defaultQty) {
    const cleanCode = String(code || '').trim();
    const cleanName = String(name || '').trim();
    if (!cleanCode) return alert('⚠️ لا يوجد كود لهذا الصنف!');

    const copiesInput = prompt(`أدخل عدد استيكرات الباركود المطلوب طباعتها للصنف (${cleanName}):`, defaultQty > 0 ? defaultQty : 1);
    if (copiesInput === null) return;
    const copies = Math.min(500, Math.max(1, parseInt(copiesInput) || 1));

    // ضبط مقاس الصفحة لطابعة استيكرات الباركود (50mm عرض × 30mm ارتفاع بدون هوامش)
    setDynamicPageRule(`
        @page { size: 50mm 30mm; margin: 0 !important; }
    `);

    const barcodeSvg = generateCode128Svg(cleanCode);

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        stickersHtml += `
            <div style="width:50mm; height:30mm; padding:1.5mm 2mm; text-align:center; box-sizing:border-box; display:flex; flex-direction:column; justify-content:center; align-items:center; page-break-after:always; break-after:page; overflow:hidden; font-family:Tahoma, Arial, sans-serif; color:#000;">
                <div style="font-size:8.5px; font-weight:bold; width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.2;">${COMPANY_INFO.name}</div>
                <div style="font-size:10px; font-weight:bold; width:100%; margin:1px 0 2px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.2;">${cleanName}</div>
                <div style="max-width:46mm; overflow:hidden; display:flex; justify-content:center; align-items:center;">${barcodeSvg}</div>
                <div style="font-size:11px; font-weight:900; letter-spacing:1.5px; margin-top:1px; line-height:1.1;">${cleanCode}</div>
            </div>
        `;
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `<div style="margin:0; padding:0; direction:rtl;">${stickersHtml}</div>`;

    setTimeout(() => window.print(), 100);
};
// --- طباعة استيكر الباركود مباشرة على Xprinter وأي طابعة باركود بدون خطوات إضافية ---
printProductBarcode = function(code, name, defaultQty) {
    const cleanCode = String(code || '').trim();
    const cleanName = String(name || '').trim();
    if (!cleanCode) return alert('⚠️ لا يوجد كود لهذا الصنف!');

    const copiesInput = prompt(
        `عدد استيكرات الباركود للصنف (${cleanName}):`,
        defaultQty > 0 ? defaultQty : 1
    );
    if (copiesInput === null) return;
    const copies = Math.min(500, Math.max(1, parseInt(copiesInput) || 1));

    // مقاس الاستيكر القياسي لـ Xprinter وطابعات الباركود الحرارية
    setDynamicPageRule(`@page { size: 50mm 30mm; margin: 0 !important; }`);

    let barcodeSvg = generateCode128Svg(cleanCode);
    barcodeSvg = barcodeSvg.replace('<svg ', '<svg style="width:94%; max-width:94%; height:auto; max-height:14mm;" ');

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        const pageBreak = (i < copies - 1) ? 'page-break-after:always; break-after:page;' : '';
        stickersHtml += `
            <div style="width:50mm; height:30mm; padding:1mm 1.5mm; text-align:center; box-sizing:border-box; display:flex; flex-direction:column; justify-content:center; align-items:center; ${pageBreak} overflow:hidden; font-family:Tahoma, Arial, sans-serif; color:#000;">
                <div style="font-size:8.5px; font-weight:bold; width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.15;">${COMPANY_INFO.name}</div>
                <div style="font-size:10px; font-weight:bold; width:100%; margin:1px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.15;">${cleanName}</div>
                <div style="width:100%; display:flex; justify-content:center; align-items:center;">${barcodeSvg}</div>
                <div style="font-size:11px; font-weight:900; letter-spacing:1.2px; margin-top:1px; line-height:1.1;">${cleanCode}</div>
            </div>
        `;
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `<div style="margin:0; padding:0; direction:rtl;">${stickersHtml}</div>`;

    setTimeout(() => window.print(), 80);
};

// --- 1. طباعة الفواتير: جدول بنود كبير جداً وواضح + ورقة واحدة أو أكثر تلقائياً حسب عدد البنود ---
printCurrentInvoice = function() {
    const mode = tabToMode[currentTab];
    if (!mode) return alert('⚠️ افتح تبويب فاتورة للطباعة!');
    const items = carts[mode] || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    // ضبط مقاس الورقة لماكينة الطباعة العادية (A4) مع تقسيم الصفحات تلقائياً حسب عدد البنود فقط
    setDynamicPageRule(`
        @page { size: A4 portrait; margin: 8mm; }
        #invoicePrintTable { width: 100% !important; border-collapse: collapse !important; table-layout: auto !important; }
        #invoicePrintTable thead { display: table-header-group !important; }
        #invoicePrintTable tr { page-break-inside: avoid !important; break-inside: avoid !important; }
    `);

    const titleMap = {
        sale: 'فاتورة مبيعات',
        purchase: 'فاتورة مشتريات',
        saleReturn: 'إشعار مرتجع مبيعات',
        purchaseReturn: 'إشعار مرتجع مشتريات'
    };
    const partyName = document.getElementById(`${mode}Party`).value.trim() || 'نقدي';
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const paySelect = document.getElementById(`${mode}Payment`);
    const paymentText = paySelect.options[paySelect.selectedIndex].text;

    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails(mode);

    const rowsHtml = items.map((i, idx) => {
        const price = mode === 'purchase' ? i.buyPrice : i.price;
        return `
            <tr>
                <td style="border:2px solid #000; padding:12px 6px; font-size:18px; font-weight:bold;">${idx + 1}</td>
                <td style="border:2px solid #000; padding:12px 10px; font-size:20px; font-weight:900; text-align:right; line-height:1.4;">${i.name}</td>
                <td style="border:2px solid #000; padding:12px 8px; font-size:20px; font-weight:900;">${i.qty}</td>
                <td style="border:2px solid #000; padding:12px 8px; font-size:19px; font-weight:bold;">${price.toFixed(2)}</td>
                <td style="border:2px solid #000; padding:12px 8px; font-size:18px; font-weight:bold;">${(i.discount || 0).toFixed(2)}</td>
                <td style="border:2px solid #000; padding:12px 8px; font-size:20px; font-weight:900;">${i.netTotal.toFixed(2)}</td>
            </tr>
        `;
    }).join('');

    let totalsBlockHtml = `
        <div style="margin-top: 16px; border: 2.5px solid #000; border-radius: 8px; padding: 14px 18px; background: #f8fafc; page-break-inside: avoid; break-inside: avoid;">
    `;

    if (invDiscCash > 0 || invDiscPct > 0) {
        totalsBlockHtml += `
            <div style="display:flex; justify-content:space-between; font-size:18px; margin-bottom:6px;">
                <span>إجمالي الأصناف:</span>
                <strong>${itemsSubtotal.toFixed(2)} ج.م</strong>
            </div>
        `;
        if (invDiscCash > 0) {
            totalsBlockHtml += `
                <div style="display:flex; justify-content:space-between; font-size:18px; margin-bottom:6px; color:#b91c1c;">
                    <span>خصم إضافي نقدي:</span>
                    <strong>-${invDiscCash.toFixed(2)} ج.م</strong>
                </div>
            `;
        }
        if (invDiscPct > 0) {
            totalsBlockHtml += `
                <div style="display:flex; justify-content:space-between; font-size:18px; margin-bottom:8px; color:#b91c1c;">
                    <span>خصم إضافي نسبة (${invDiscPct}%):</span>
                    <strong>-${invDiscPctValue.toFixed(2)} ج.م</strong>
                </div>
            `;
        }
        totalsBlockHtml += `<hr style="border:none; border-top:2px solid #000; margin:8px 0;">`;
    }

    totalsBlockHtml += `
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:24px; font-weight:900;">
                <span>الإجمالي الصافي النهائي:</span>
                <span>${finalNetTotal.toFixed(2)} ج.م</span>
            </div>
        </div>
    `;

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        <div style="width:100%; font-family:Tahoma, Arial, sans-serif; color:#000; box-sizing:border-box;">
            <div style="text-align:center; border-bottom: 2.5px solid #000; padding-bottom: 8px; margin-bottom: 12px;">
                <h1 style="margin:0; font-size: 26px; font-weight: 900;">${COMPANY_INFO.name}</h1>
                <p style="margin:4px 0 0 0; font-size: 16px;">إدارة: <strong>${COMPANY_INFO.owner}</strong> | تليفون: <strong>${COMPANY_INFO.phone}</strong></p>
            </div>

            <div style="text-align:center; margin-bottom:12px;">
                <h2 style="margin:0 0 6px 0; font-size:22px; text-decoration:underline;">${titleMap[mode]}</h2>
                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; font-size:16px; background:#f1f5f9; padding:8px 12px; border:1.5px solid #000; border-radius:6px;">
                    <span>رقم الفاتورة: <strong>${ledger}</strong></span>
                    <span>الطرف: <strong>${partyName}</strong></span>
                    <span>الدفع: <strong>${paymentText}</strong></span>
                    <span>التاريخ: <strong>${new Date().toLocaleDateString('ar-EG')}</strong></span>
                </div>
            </div>

            <table id="invoicePrintTable" style="width:100%; border-collapse:collapse; text-align:center;">
                <thead>
                    <tr style="background:#e2e8f0;">
                        <th style="border:2px solid #000; padding:12px 6px; font-size:18px; width:45px;">م</th>
                        <th style="border:2px solid #000; padding:12px 10px; font-size:20px;">الصنف</th>
                        <th style="border:2px solid #000; padding:12px 8px; font-size:19px;">الكمية</th>
                        <th style="border:2px solid #000; padding:12px 8px; font-size:19px;">السعر</th>
                        <th style="border:2px solid #000; padding:12px 8px; font-size:18px;">الخصم</th>
                        <th style="border:2px solid #000; padding:12px 8px; font-size:20px;">الصافي</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>

            ${totalsBlockHtml}
        </div>
    `;

    setTimeout(() => window.print(), 100);
};

// --- 2. طباعة الباركود: استيكر مباشر لماكينة الباركود الصغيرة (38mm × 25mm) ---
printProductBarcode = function(code, name, defaultQty) {
    const cleanCode = String(code || '').trim();
    const cleanName = String(name || '').trim();
    if (!cleanCode) return alert('⚠️ لا يوجد كود لهذا الصنف!');

    const copiesInput = prompt(
        `عدد استيكرات الباركود للصنف (${cleanName}):`,
        defaultQty > 0 ? defaultQty : 1
    );
    if (copiesInput === null) return;
    const copies = Math.min(500, Math.max(1, parseInt(copiesInput) || 1));

    // مقاس الاستيكر الصغير لماكينة الباركود الحرارية (38mm عرض × 25mm ارتفاع بدون هوامش)
    setDynamicPageRule(`@page { size: 38mm 25mm; margin: 0 !important; }`);

    let barcodeSvg = generateCode128Svg(cleanCode);
    barcodeSvg = barcodeSvg.replace('<svg ', '<svg style="width:94%; max-width:94%; height:auto; max-height:11.5mm;" ');

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        const pageBreak = (i < copies - 1) ? 'page-break-after:always; break-after:page;' : '';
        stickersHtml += `
            <div style="width:38mm; height:25mm; padding:1mm 1.5mm; text-align:center; box-sizing:border-box; display:flex; flex-direction:column; justify-content:center; align-items:center; ${pageBreak} overflow:hidden; font-family:Tahoma, Arial, sans-serif; color:#000;">
                <div style="font-size:7.5px; font-weight:bold; width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.1;">${COMPANY_INFO.name}</div>
                <div style="font-size:9px; font-weight:bold; width:100%; margin:1px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.1;">${cleanName}</div>
                <div style="width:100%; display:flex; justify-content:center; align-items:center;">${barcodeSvg}</div>
                <div style="font-size:10px; font-weight:900; letter-spacing:1.2px; margin-top:1px; line-height:1.1;">${cleanCode}</div>
            </div>
        `;
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `<div style="margin:0; padding:0; direction:rtl;">${stickersHtml}</div>`;

    setTimeout(() => window.print(), 80);
};
// --- توسيع أعمدة جدول البنود وارتفاع الصفوف في طباعة الفواتير ---
printCurrentInvoice = function() {
    const mode = tabToMode[currentTab];
    if (!mode) return alert('⚠️ افتح تبويب فاتورة للطباعة!');
    const items = carts[mode] || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    setDynamicPageRule(`
        @page { size: A4 portrait; margin: 6mm; }
        #invoicePrintTable {
            width: 100% !important;
            border-collapse: collapse !important;
            table-layout: fixed !important;
        }
        #invoicePrintTable thead { display: table-header-group !important; }
        #invoicePrintTable tr { page-break-inside: avoid !important; break-inside: avoid !important; }
    `);

    const titleMap = {
        sale: 'فاتورة مبيعات',
        purchase: 'فاتورة مشتريات',
        saleReturn: 'إشعار مرتجع مبيعات',
        purchaseReturn: 'إشعار مرتجع مشتريات'
    };
    const partyName = document.getElementById(`${mode}Party`).value.trim() || 'نقدي';
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const paySelect = document.getElementById(`${mode}Payment`);
    const paymentText = paySelect.options[paySelect.selectedIndex].text;

    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails(mode);

    const rowsHtml = items.map((i, idx) => {
        const price = mode === 'purchase' ? i.buyPrice : i.price;
        return `
            <tr>
                <td style="border:2px solid #000; padding:16px 6px; font-size:19px; font-weight:bold;">${idx + 1}</td>
                <td style="border:2px solid #000; padding:16px 12px; font-size:21px; font-weight:900; text-align:right; word-wrap:break-word; line-height:1.45;">${i.name}</td>
                <td style="border:2px solid #000; padding:16px 8px; font-size:21px; font-weight:900;">${i.qty}</td>
                <td style="border:2px solid #000; padding:16px 8px; font-size:20px; font-weight:bold;">${price.toFixed(2)}</td>
                <td style="border:2px solid #000; padding:16px 8px; font-size:19px; font-weight:bold;">${(i.discount || 0).toFixed(2)}</td>
                <td style="border:2px solid #000; padding:16px 8px; font-size:21px; font-weight:900;">${i.netTotal.toFixed(2)}</td>
            </tr>
        `;
    }).join('');

    let totalsBlockHtml = `
        <div style="margin-top: 18px; border: 2.5px solid #000; border-radius: 8px; padding: 16px 20px; background: #f8fafc; page-break-inside: avoid; break-inside: avoid;">
    `;

    if (invDiscCash > 0 || invDiscPct > 0) {
        totalsBlockHtml += `
            <div style="display:flex; justify-content:space-between; font-size:19px; margin-bottom:8px;">
                <span>إجمالي الأصناف:</span>
                <strong>${itemsSubtotal.toFixed(2)} ج.م</strong>
            </div>
        `;
        if (invDiscCash > 0) {
            totalsBlockHtml += `
                <div style="display:flex; justify-content:space-between; font-size:19px; margin-bottom:8px; color:#b91c1c;">
                    <span>خصم إضافي نقدي:</span>
                    <strong>-${invDiscCash.toFixed(2)} ج.م</strong>
                </div>
            `;
        }
        if (invDiscPct > 0) {
            totalsBlockHtml += `
                <div style="display:flex; justify-content:space-between; font-size:19px; margin-bottom:10px; color:#b91c1c;">
                    <span>خصم إضافي نسبة (${invDiscPct}%):</span>
                    <strong>-${invDiscPctValue.toFixed(2)} ج.م</strong>
                </div>
            `;
        }
        totalsBlockHtml += `<hr style="border:none; border-top:2px solid #000; margin:10px 0;">`;
    }

    totalsBlockHtml += `
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:25px; font-weight:900;">
                <span>الإجمالي الصافي النهائي:</span>
                <span>${finalNetTotal.toFixed(2)} ج.م</span>
            </div>
        </div>
    `;

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        <div style="width:100%; font-family:Tahoma, Arial, sans-serif; color:#000; box-sizing:border-box;">
            <div style="text-align:center; border-bottom: 2.5px solid #000; padding-bottom: 10px; margin-bottom: 14px;">
                <h1 style="margin:0; font-size: 27px; font-weight: 900;">${COMPANY_INFO.name}</h1>
                <p style="margin:5px 0 0 0; font-size: 17px;">إدارة: <strong>${COMPANY_INFO.owner}</strong> | تليفون: <strong>${COMPANY_INFO.phone}</strong></p>
            </div>

            <div style="text-align:center; margin-bottom:14px;">
                <h2 style="margin:0 0 8px 0; font-size:23px; text-decoration:underline;">${titleMap[mode]}</h2>
                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; font-size:17px; background:#f1f5f9; padding:10px 14px; border:1.5px solid #000; border-radius:6px;">
                    <span>رقم الفاتورة: <strong>${ledger}</strong></span>
                    <span>الطرف: <strong>${partyName}</strong></span>
                    <span>الدفع: <strong>${paymentText}</strong></span>
                    <span>التاريخ: <strong>${new Date().toLocaleDateString('ar-EG')}</strong></span>
                </div>
            </div>

            <table id="invoicePrintTable" style="width:100%; border-collapse:collapse; text-align:center; table-layout:fixed;">
                <colgroup>
                    <col style="width: 7%;">
                    <col style="width: 41%;">
                    <col style="width: 11%;">
                    <col style="width: 13%;">
                    <col style="width: 12%;">
                    <col style="width: 16%;">
                </colgroup>
                <thead>
                    <tr style="background:#e2e8f0;">
                        <th style="border:2px solid #000; padding:15px 6px; font-size:19px;">م</th>
                        <th style="border:2px solid #000; padding:15px 12px; font-size:21px;">الصنف</th>
                        <th style="border:2px solid #000; padding:15px 8px; font-size:20px;">الكمية</th>
                        <th style="border:2px solid #000; padding:15px 8px; font-size:20px;">السعر</th>
                        <th style="border:2px solid #000; padding:15px 8px; font-size:19px;">الخصم</th>
                        <th style="border:2px solid #000; padding:15px 8px; font-size:21px;">الصافي</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>

            ${totalsBlockHtml}
        </div>
    `;

    setTimeout(() => window.print(), 100);
};


