// Backend server URL
const BACKEND_URL = 'https://dokon-telegram-bot.glitch.me/send-telegram';
const BOT_USERNAME = '@dokon_savdo_bot'; // Sizning botingiz username

let customers = [];
let sales = [];
let selectedCustomer = null;
let editId = null;

// Ma'lumotlarni saqlash
function saveData() {
  localStorage.setItem('customers', JSON.stringify(customers));
  localStorage.setItem('sales', JSON.stringify(sales));
}

// Ma'lumotlarni yuklash
function loadData() {
  const savedCustomers = localStorage.getItem('customers');
  const savedSales = localStorage.getItem('sales');
  
  if (savedCustomers) customers = JSON.parse(savedCustomers);
  if (savedSales) sales = JSON.parse(savedSales);
}

// Format pul
function formatMoney(num) {
  return num.toLocaleString('uz-UZ') + " so'm";
}

// Bugungi sanani olish
function getToday() {
  return new Date().toLocaleDateString('uz-UZ', { year: 'numeric', month: 'long', day: 'numeric' });
}

function getTodayShort() {
  return new Date().toLocaleDateString('uz-UZ');
}

// Mijoz qarzini hisoblash
function getCustomerDebt(customerId) {
  const customerSales = sales.filter(s => s.customerId === customerId);
  const total = customerSales.reduce((sum, s) => sum + s.price, 0);
  const paid = customerSales.reduce((sum, s) => sum + s.paid, 0);
  return total - paid;
}

// Mijozning qarz kunlarini hisoblash
function getDebtDays(customerId) {
  const customerSales = sales.filter(s => s.customerId === customerId);
  if (customerSales.length === 0) return 0;
  
  const debtSales = customerSales.filter(s => s.price > s.paid);
  if (debtSales.length === 0) return 0;
  
  const firstDebtDate = new Date(debtSales[0].fullDate);
  const today = new Date();
  const diffTime = today - firstDebtDate;
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

// Mijoz bloklangan yoki yo'qligini tekshirish
function isCustomerBlocked(customerId) {
  const debt = getCustomerDebt(customerId);
  const days = getDebtDays(customerId);
  return debt > 0 && days >= 10;
}

// Qarzdorlar sonini olish
function getDebtorsCount() {
  return customers.filter(c => getCustomerDebt(c.id) > 0).length;
}

// Telegram orqali xabar yuborish
async function sendTelegramMessage(chatId, message) {
  if (!chatId) {
    alert(`❌ Mijozning Telegram Chat ID si yo'q!\n\n📝 Qanday olish kerak:\n1. Botga yozing: ${BOT_USERNAME}\n2. /start yuboring\n3. Chat ID ni kiriting`);
    return { success: false, error: 'Chat ID yo\'q' };
  }

  try {
    const response = await fetch(BACKEND_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chatId: chatId,
        message: message
      })
    });

    const data = await response.json();
    
    if (data.success) {
      alert('✅ Xabar yuborildi!');
    } else {
      alert('❌ Xatolik: ' + (data.error || 'Noma\'lum xatolik'));
    }
    
    return data;
  } catch (error) {
    console.error('Xatolik:', error);
    alert('❌ Server bilan aloqa yo\'q');
    return { success: false, error: 'Server bilan aloqa yo\'q' };
  }
}

// Mijozlarni ko'rsatish
function renderCustomers() {
  const search = document.getElementById('searchInput').value.toLowerCase();
  const filtered = customers.filter(c => c.name.toLowerCase().includes(search));
  
  const grid = document.getElementById('customersGrid');
  if (filtered.length === 0) {
    grid.innerHTML = '<p class="empty" style="grid-column: 1/-1;">Mijozlar yo\'q</p>';
    return;
  }
  
  grid.innerHTML = filtered.map(customer => {
    const debt = getCustomerDebt(customer.id);
    const days = getDebtDays(customer.id);
    const blocked = isCustomerBlocked(customer.id);
    
    let debtText = "Qarz yo'q";
    let debtClass = 'debt-green';
    let blockText = '';
    
    if (debt > 0) {
      debtText = `Qarz: ${formatMoney(debt)}`;
      debtClass = 'debt-red';
      if (blocked) {
        blockText = `<p class="blocked-text">🚫 Bloklangan (${days} kun)</p>`;
      } else if (days > 0) {
        debtText += ` (${days} kun)`;
      }
    } else if (debt < 0) {
      debtText = `Balans: +${formatMoney(Math.abs(debt))}`;
      debtClass = 'debt-green';
    }
    
    const showTelegram = debt > 0 && customer.chatId;
    
    return `
      <div class="customer-card ${blocked ? 'blocked' : ''}" onclick="openCustomer(${customer.id})">
        ${showTelegram ? `<button class="telegram-btn" onclick="event.stopPropagation(); openReminderModal(${customer.id})">✈️</button>` : ''}
        <p class="name">👤 ${customer.name}</p>
        <p class="debt ${debtClass}">${debtText}</p>
        ${customer.phone ? `<p class="phone">📱 ${customer.phone}</p>` : ''}
        ${customer.chatId ? `<p class="phone">💬 ID: ${customer.chatId}</p>` : ''}
        ${blockText}
      </div>
    `;
  }).join('');
  
  document.getElementById('debtorsCount').textContent = getDebtorsCount();
}

// Bugungi savdolarni ko'rsatish
function renderTodaySales() {
  const todaySales = sales.filter(s => s.date === getTodayShort());
  const total = todaySales.reduce((sum, s) => sum + s.price, 0);
  const paid = todaySales.reduce((sum, s) => sum + s.paid, 0);

  document.getElementById('todayTotal').textContent = formatMoney(total);
  document.getElementById('todayPaid').textContent = formatMoney(paid);

  const list = document.getElementById('todaySalesList');
  if (todaySales.length === 0) {
    list.innerHTML = '<p class="empty">Bugun savdo yo\'q</p>';
  } else {
    list.innerHTML = todaySales.map(sale => `
      <div class="sale-item-small">
        <p class="name">${sale.customerName}</p>
        <p class="product">${sale.product}</p>
        <p class="price">${formatMoney(sale.price)}</p>
        <p class="time">${sale.time}</p>
      </div>
    `).join('');
  }
}

// Mijoz sahifasini ochish
function openCustomer(id) {
  selectedCustomer = customers.find(c => c.id === id);
  const blocked = isCustomerBlocked(id);
  
  document.getElementById('mainPage').classList.add('hidden');
  document.getElementById('daftarPage').classList.add('active');
  document.getElementById('customerNameTitle').textContent = selectedCustomer.name;
  document.getElementById('daftarDate').textContent = getToday();
  
  const formCard = document.querySelector('.form-card');
  if (blocked) {
    formCard.innerHTML = `
      <div style="text-align: center; padding: 40px 20px; color: #ef4444;">
        <p style="font-size: 48px; margin-bottom: 16px;">🚫</p>
        <h2 style="font-size: 20px; margin-bottom: 8px;">Mijoz bloklangan</h2>
        <p style="font-size: 14px; color: #6b7280;">Qarzni to'laguncha yangi savdo qilish mumkin emas</p>
      </div>
    `;
  } else {
    formCard.innerHTML = `
      <h2 id="formTitle">➕ Yangi yozuv</h2>
      <input type="text" id="productInput" placeholder="Mahsulot nomi">
      <div class="row">
        <input type="number" id="priceInput" placeholder="Narxi (so'm)">
        <input type="number" id="paidInput" placeholder="Berilgan pul (so'm)">
      </div>
      <button class="submit-btn" id="submitBtn" onclick="addSale()">Qo'shish</button>
    `;
  }
  
  renderCustomerSales();
}

// Orqaga qaytish
function goBack() {
  selectedCustomer = null;
  editId = null;
  document.getElementById('mainPage').classList.remove('hidden');
  document.getElementById('daftarPage').classList.remove('active');
  renderCustomers();
  renderTodaySales();
}

// Mijoz savdolarini ko'rsatish
function renderCustomerSales() {
  const customerSales = sales.filter(s => s.customerId === selectedCustomer.id);
  const total = customerSales.reduce((sum, s) => sum + s.price, 0);
  const paid = customerSales.reduce((sum, s) => sum + s.paid, 0);
  const debt = total - paid;
  const days = getDebtDays(selectedCustomer.id);
  const blocked = isCustomerBlocked(selectedCustomer.id);

  const debtCard = document.getElementById('debtCard');
  const debtLabel = document.getElementById('debtLabel');
  const debtInfo = document.getElementById('debtInfo');
  
  document.getElementById('debtAmount').textContent = (debt > 0 ? '' : '+') + formatMoney(Math.abs(debt));
  
  if (debt > 0) {
    debtCard.className = 'debt-card has-debt';
    debtLabel.textContent = blocked ? '🚫 Bloklangan' : '⚠️ Qarz';
    debtInfo.innerHTML = `
      <span>Jami: ${formatMoney(total)}</span>
      <span>To'langan: ${formatMoney(paid)}</span>
      <span>${days} kun</span>
    `;
  } else {
    debtCard.className = 'debt-card no-debt';
    debtLabel.textContent = '✅ Balans';
    debtInfo.innerHTML = `
      <span>Jami: ${formatMoney(total)}</span>
      <span>To'langan: ${formatMoney(paid)}</span>
    `;
  }

  document.getElementById('recordsCount').textContent = customerSales.length;

  const list = document.getElementById('recordsList');
  if (customerSales.length === 0) {
    list.innerHTML = '<p class="empty">Hali yozuv yo\'q</p>';
  } else {
    list.innerHTML = customerSales.reverse().map(sale => {
      const bal = sale.paid - sale.price;
      const balClass = bal < 0 ? 'negative' : 'positive';
      return `
        <div class="record-item">
          <div class="record-header">
            <div>
              <p class="record-product">📦 ${sale.product}</p>
              <p class="record-date">${sale.date} • ${sale.time}</p>
            </div>
            <div class="record-actions">
              <button onclick="editSale(${sale.id})">✏️</button>
              <button onclick="deleteSale(${sale.id})">🗑️</button>
            </div>
          </div>
          <div class="record-body">
            <div class="record-prices">
              <p>Narxi: <span>${formatMoney(sale.price)}</span></p>
              <p>Berildi: <span>${formatMoney(sale.paid)}</span></p>
            </div>
            <div class="balance-box ${balClass}">
              <p class="label">Balans</p>
              <p class="amount">${bal < 0 ? '' : '+'}${formatMoney(Math.abs(bal))}</p>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }
}

// Chek yaratish
function generateReceipt(sale) {
  const customer = customers.find(c => c.id === sale.customerId);
  const debt = sale.price - sale.paid;
  const totalDebt = getCustomerDebt(sale.customerId);
  
  return `🧾 <b>SAVDO CHEKI</b>

📅 Sana: ${sale.date}
🕐 Vaqt: ${sale.time}

👤 Mijoz: ${customer.name}
📱 Telefon: ${customer.phone || 'Kiritilmagan'}

━━━━━━━━━━━━━━━━━━━━
📦 Mahsulot: ${sale.product}
💰 Narxi: ${formatMoney(sale.price)}
💵 To'landi: ${formatMoney(sale.paid)}
━━━━━━━━━━━━━━━━━━━━

${debt > 0 ? `⚠️ Bu savdo qarzi: ${formatMoney(debt)}` : '✅ To\'liq to\'landi'}
${totalDebt > 0 ? `\n📊 Jami qarz: ${formatMoney(totalDebt)}` : ''}

Rahmat! 🙏`;
}

// Savdo qo'shish
function addSale() {
  const product = document.getElementById('productInput').value.trim();
  const price = Number(document.getElementById('priceInput').value);
  const paid = Number(document.getElementById('paidInput').value);

  if (!product || !price || paid === '') {
    alert('Iltimos, barcha maydonlarni to\'ldiring!');
    return;
  }

  if (editId !== null) {
    sales = sales.map(s => s.id === editId ? { ...s, product, price, paid } : s);
    editId = null;
  } else {
    const newSale = {
      id: Date.now(),
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.name,
      product,
      price,
      paid,
      time: new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }),
      date: getTodayShort(),
      fullDate: new Date().toISOString()
    };
    sales.push(newSale);
    
    // Avtomatik chek yuborish (agar Chat ID bo'lsa)
    if (selectedCustomer.chatId) {
      const receipt = generateReceipt(newSale);
      sendTelegramMessage(selectedCustomer.chatId, receipt);
    }
  }

  saveData();
  document.getElementById('productInput').value = '';
  document.getElementById('priceInput').value = '';
  document.getElementById('paidInput').value = '';
  renderCustomerSales();
  renderTodaySales();
}

// Savdoni tahrirlash
function editSale(id) {
  if (isCustomerBlocked(selectedCustomer.id)) {
    alert('Bloklangan mijoz uchun tahrirlash mumkin emas!');
    return;
  }
  
  const sale = sales.find(s => s.id === id);
  if (!sale) return;
  document.getElementById('productInput').value = sale.product;
  document.getElementById('priceInput').value = sale.price;
  document.getElementById('paidInput').value = sale.paid;
  editId = id;
  document.getElementById('formTitle').textContent = '✏️ Tahrirlash';
  document.getElementById('submitBtn').textContent = 'Saqlash';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Savdoni o'chirish
function deleteSale(id) {
  if (confirm('Yozuvni o\'chirmoqchimisiz?')) {
    sales = sales.filter(s => s.id !== id);
    saveData();
    renderCustomerSales();
    renderTodaySales();
    renderCustomers();
  }
}

// Yangi mijoz modal
function openAddModal() {
  document.getElementById('addModal').classList.add('active');
  document.getElementById('newCustomerInput').focus();
}

function closeAddModal() {
  document.getElementById('addModal').classList.remove('active');
  document.getElementById('newCustomerInput').value = '';
  document.getElementById('newCustomerPhone').value = '';
  document.getElementById('newCustomerChatId').value = '';
}

// Mijoz qo'shish
function addCustomer() {
  const name = document.getElementById('newCustomerInput').value.trim();
  const phone = document.getElementById('newCustomerPhone').value.trim();
  const chatId = document.getElementById('newCustomerChatId').value.trim();
  
  if (!name) {
    alert('Iltimos, mijoz ismini kiriting!');
    return;
  }
  
  customers.push({
    id: Date.now(),
    name,
    phone: phone || null,
    chatId: chatId || null
  });
  saveData();
  closeAddModal();
  renderCustomers();
}

// Eslatma modal
function openReminderModal(customerId) {
  const reminderCustomer = customers.find(c => c.id === customerId);
  if (!reminderCustomer || !reminderCustomer.chatId) {
    alert(`❌ Mijozning Telegram Chat ID si yo'q!\n\n📝 Qanday olish kerak:\n1. Botga yozing: ${BOT_USERNAME}\n2. /start yuboring\n3. Mijozni tahrirlang va Chat ID kiriting`);
    return;
  }
  
  const debt = getCustomerDebt(customerId);
  const days = getDebtDays(customerId);
  
  if (debt <= 0) {
    alert('Mijozning qarzi yo\'q!');
    return;
  }
  
  document.getElementById('reminderCustomerName').textContent = reminderCustomer.name;
  document.getElementById('reminderDebtAmount').textContent = formatMoney(debt);
  
  const message = `⚠️ <b>Qarz to'lash eslatmasi</b>

Assalomu alaykum ${reminderCustomer.name}!

Sizning <b>${formatMoney(debt)}</b> qarzingiz mavjud.
📅 Qarz kunlari: ${days} kun

${days >= 7 ? '🚫 Iltimos, tezroq to\'lang, aks holda bloklangan bo\'lasiz!' : 'Iltimos, qarzingizni to\'lashingizni so\'raymiz.'}

Rahmat! 🙏`;
  
  document.getElementById('reminderMessage').value = message;
  document.getElementById('reminderModal').classList.add('active');
  
  window.currentReminderId = customerId;
}

function closeReminderModal() {
  document.getElementById('reminderModal').classList.remove('active');
  window.currentReminderId = null;
}

// Eslatma yuborish
function sendReminder() {
  if (!window.currentReminderId) return;
  
  const customer = customers.find(c => c.id === window.currentReminderId);
  if (!customer || !customer.chatId) return;
  
  const message = document.getElementById('reminderMessage').value;
  sendTelegramMessage(customer.chatId, message);
  
  closeReminderModal();
}

// Daftar sahifasidan eslatma yuborish
function sendReminderFromDaftar() {
  if (!selectedCustomer) return;
  openReminderModal(selectedCustomer.id);
}

// ===============================================
// === YANGI EKSPORT FUNKSIYALARI =================
// ===============================================

// Ma'lumotlarni CSV formatida faylga yuklab olish yordamchi funksiyasi
function downloadCSV(csv, filename) {
    const csvFile = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const downloadLink = document.createElement('a');
    downloadLink.href = URL.createObjectURL(csvFile);
    downloadLink.download = filename;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
}

// Mijozlarni CSV ga eksport qilish
function exportCustomersToCSV() {
    if (customers.length === 0) {
        alert("Eksport qilish uchun mijozlar ro'yxati bo'sh.");
        return;
    }

    // CSV sarlavhalari
    let csv = 'ID,Ismi,Telefoni,Telegram Chat ID,Jami Qarz (so\'m),Qarz Kunlari,Bloklangan\n';

    customers.forEach(customer => {
        const debt = getCustomerDebt(customer.id);
        const days = getDebtDays(customer.id);
        const blocked = isCustomerBlocked(customer.id) ? 'Ha' : 'Yo\'q';

        const row = [
            customer.id,
            `"${customer.name.replace(/"/g, '""')}"`, // Ism ichidagi qo'shtirnoqlarni e'tiborga olish
            customer.phone || '',
            customer.chatId || '',
            debt,
            days,
            blocked
        ].join(',');
        csv += row + '\n';
    });

    downloadCSV(csv, `mijozlar_${getTodayShort()}.csv`);
}

// Savdolarni CSV ga eksport qilish
function exportSalesToCSV() {
    if (sales.length === 0) {
        alert("Eksport qilish uchun savdo yozuvlari bo'sh.");
        return;
    }

    // CSV sarlavhalari
    let csv = 'Savdo ID,Mijoz ID,Mijoz Ismi,Mahsulot,Narxi (so\'m),To\'langan (so\'m),Qarz (so\'m),Sana,Vaqt\n';

    sales.forEach(sale => {
        const debt = sale.price - sale.paid;
        
        const row = [
            sale.id,
            sale.customerId,
            `"${sale.customerName.replace(/"/g, '""')}"`,
            `"${sale.product.replace(/"/g, '""')}"`,
            sale.price,
            sale.paid,
            debt,
            sale.date,
            sale.time
        ].join(',');
        csv += row + '\n';
    });

    downloadCSV(csv, `savdolar_${getTodayShort()}.csv`);
}


// Boshlash
loadData();
document.getElementById('todayDate').textContent = getToday();
renderCustomers();
renderTodaySales();
