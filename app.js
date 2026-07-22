/* --- APP STATE --- */

const DEFAULT_STATE = {
    // Database
    users: [
        { 
            id: "user_1", 
            name: "لوكاس الأخضر", 
            phone: "06 12 34 56 78", 
            points: 120, 
            bottles: 12, 
            streak: 3, 
            badges: ["برونزي", "فضي"] 
        }
    ],
    currentUser: null, // Will hold the logged in user object
    machines: [
        { id: "machine_annaba_1", name: "ماكينة عنابة-01", location: "جواهر مول", status: "online", bottles: 142, points: 1420 }
    ],
    transactions: [],
    offers: [
        { id: "off_biocoop_1", partner: "بايوكوب", category: "Alimentation", title: "خصم 15% على الخضار والفواكه العضوية", cost: 100 },
        { id: "off_decathlon_1", partner: "ديكاتلون", category: "Loisirs", title: "قسيمة شراء بقيمة 5 يورو للمستلزمات الرياضية", cost: 250 },
        { id: "off_velib_1", partner: "فيليب", category: "Services", title: "اشتراك مجاني لمدة شهر في خدمة الدراجات", cost: 150 },
        { id: "off_friperie_1", partner: "فريب اتيتيود", category: "Mode", title: "قسيمة شراء بقيمة 10 يورو للملابس المستعملة", cost: 300 }
    ],
    coupons: [],
    logs: [
        { time: new Date().toLocaleTimeString(), text: "تم بدء نظام المحاكاة البيئية.", type: "system" }
    ],

    // Kiosk Session State
    kioskSession: {
        bottlesCount: 0,
        pointsAwarded: 0,
        activeToken: null,
        tokenExpires: null,
        status: "idle", // idle, scanning, session, claiming, success
        printedTicket: null,
        timerVal: 60,
        timerInterval: null,
        qrInterval: null
    },

    // PWA View State
    pwaActiveView: "auth", // auth, home, shop, scanner, profile

    // Partner Space State
    selectedPartner: "BioCoop"
};

// Clone default state to active state
let state = JSON.parse(JSON.stringify(DEFAULT_STATE));

// Eco tips for kiosk success screen in Arabic
const ECO_TIPS = [
    "إعادة تدوير طن واحد من البلاستيك يوفر 700 كجم من النفط الخام ويقلل الانبعاثات.",
    "إعادة تدوير علبة ألومنيوم واحدة يوفر طاقة كافية لتشغيل التلفزيون لمدة 3 ساعات متواصلة.",
    "يستغرق البلاستيك ما يصل إلى 500 عام ليتحلل في الطبيعة. إعادة تدويره تحمي كوكبنا!",
    "تصنيع الزجاج المعاد تدويره يقلل من انبعاثات الغازات الدفيئة بنسبة 20% مقارنة بالجديد.",
    "كل طن من الكرتون المعاد تدويره ينقذ 17 شجرة ويحمي 2.5 طن من الخشب."
];

/* --- WEB AUDIO SYNTH HELPER --- */
function playSound(type) {
    if (window.soundFx) {
        try {
            if (type === 'beep') window.soundFx.playBeep();
            if (type === 'success') window.soundFx.playSuccess();
            if (type === 'error') window.soundFx.playError();
            if (type === 'claim') window.soundFx.playClaim();
        } catch(e) {
            console.warn("Audio context not allowed yet by browser policy.");
        }
    }
}

/* --- LOGGING SYSTEM --- */
function addLog(text, type = "system") {
    const time = new Date().toLocaleTimeString();
    state.logs.unshift({ time, text, type });
    renderLogs();
}

function renderLogs() {
    const feed = document.getElementById("admin-log-feed");
    if (!feed) return;
    
    feed.innerHTML = state.logs.map(log => {
        let icon = "info";
        if (log.type === "kiosk") icon = "cpu";
        if (log.type === "pwa") icon = "smartphone";
        if (log.type === "partner") icon = "store";
        
        return `
            <div class="log-entry ${log.type}">
                <i data-lucide="${icon}"></i>
                <span><strong>[${log.time}]</strong> ${log.text}</span>
            </div>
        `;
    }).join("");
    
    lucide.createIcons();
}

/* --- TOAST NOTIFICATIONS --- */
function showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    
    let icon = "check-circle";
    if (type === "info") icon = "info";
    if (type === "warning") icon = "alert-triangle";
    
    toast.innerHTML = `
        <i data-lucide="${icon}"></i>
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    lucide.createIcons();

    setTimeout(() => toast.classList.add("show"), 50);

    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

/* --- KIOSK LOGIC (MACHINE SIMULATOR) --- */

function switchKioskView(viewName) {
    document.querySelectorAll(".kiosk-view").forEach(view => {
        view.classList.remove("active");
    });
    
    const target = document.getElementById(`kiosk-view-${viewName}`);
    if (target) {
        target.classList.add("active");
    }
    
    state.kioskSession.status = viewName;
}

// Simulated barcode scanner
function simulateBarcodeScan(pointsToAdd, wasteName) {
    if (state.kioskSession.status === "idle") {
        state.kioskSession.bottlesCount = 0;
        state.kioskSession.pointsAwarded = 0;
        startKioskTimer();
    } else if (state.kioskSession.status === "claim" || state.kioskSession.status === "success") {
        showToast("جاري معالجة الجلسة الحالية. لا يمكن إدخال عبوات إضافية الآن.", "warning");
        return;
    }

    switchKioskView("scanning");
    playSound("beep");
    
    setTimeout(() => {
        state.kioskSession.bottlesCount++;
        state.kioskSession.pointsAwarded += pointsToAdd;
        
        addLog(`ماكينة عنابة-01 : تم إدخال عبوة - ${wasteName} (+${pointsToAdd} نقطة)`, "kiosk");
        
        state.machines[0].bottles++;
        state.machines[0].points += pointsToAdd;
        updateAdminStats();
        
        switchKioskView("session");
        
        document.getElementById("kiosk-session-bottles").innerText = state.kioskSession.bottlesCount;
        document.getElementById("kiosk-session-points").innerText = `+${state.kioskSession.pointsAwarded}`;
        document.getElementById("session-feedback-text").innerHTML = `<i data-lucide="check" style="color: var(--eco-green); width:14px; height:14px; vertical-align:middle;"></i> تم قبول ${wasteName} ! +${pointsToAdd} نقطة بيئية.`;
        lucide.createIcons();
        
        state.kioskSession.timerVal = 60;
    }, 1000);
}

// Session Timer countdown
function startKioskTimer() {
    clearInterval(state.kioskSession.timerInterval);
    state.kioskSession.timerVal = 60;
    
    state.kioskSession.timerInterval = setInterval(() => {
        state.kioskSession.timerVal--;
        const timerEl = document.getElementById("session-timer");
        if (timerEl) {
            timerEl.innerHTML = `<i data-lucide="clock"></i> ${state.kioskSession.timerVal} ثانية`;
            lucide.createIcons();
        }
        
        if (state.kioskSession.timerVal <= 0) {
            clearInterval(state.kioskSession.timerInterval);
             addLog("ماكينة عنابة-01 : انتهت الجلسة لعدم النشاط", "kiosk");
            resetKiosk();
        }
    }, 1000);
}

function stopKioskTimer() {
    clearInterval(state.kioskSession.timerInterval);
}

// Finish session and generate QR Code
function finishKioskSession() {
    if (state.kioskSession.bottlesCount === 0) {
        showToast("يرجى إدخال زجاجة أو علبة ألومنيوم واحدة على الأقل لبدء التجميع.", "warning");
        return;
    }
    
    stopKioskTimer();
    switchKioskView("claim");
    
    document.getElementById("printed-ticket").classList.remove("printed");
    state.kioskSession.printedTicket = null;

    const token = "TOK-" + Math.floor(100000 + Math.random() * 900000);
    state.kioskSession.activeToken = token;
    
    const newTx = {
        id: "tx_" + Date.now(),
        machineId: "machine_annaba_1",
        user_id: null,
        bottlesCount: state.kioskSession.bottlesCount,
        pointsAwarded: state.kioskSession.pointsAwarded,
        qr_token: token,
        expires_at: Date.now() + 120000, // 2 minutes
        status: "pending",
        coupon_printed: false,
        created_at: new Date()
    };
    state.transactions.push(newTx);
    
    addLog(`ماكينة عنابة-01 : تم إنهاء الجلسة وتوليد رمز QR (المعرف: ${token})`, "kiosk");

    const qrContainer = document.getElementById("kiosk-qr-code");
    qrContainer.innerHTML = `<canvas width="120" height="120" id="qr-canvas"></canvas>`;
    const canvas = document.getElementById("qr-canvas");
    drawSimulatedQR(canvas, token);

    let qrTimeLeft = 120;
    document.getElementById("qr-time-left").innerText = `${qrTimeLeft} ثانية`;
    
    clearInterval(state.kioskSession.qrInterval);
    state.kioskSession.qrInterval = setInterval(() => {
        qrTimeLeft--;
        document.getElementById("qr-time-left").innerText = `${qrTimeLeft} ثانية`;
        
        const txInDb = state.transactions.find(t => t.qr_token === token);
        if (txInDb && txInDb.status === "claimed") {
            clearInterval(state.kioskSession.qrInterval);
            onKioskClaimSuccess(txInDb.pointsAwarded);
        }
        
        if (qrTimeLeft <= 0) {
            clearInterval(state.kioskSession.qrInterval);
            if (txInDb && txInDb.status === "pending") {
                txInDb.status = "expired";
                addLog(`ماكينة عنابة-01 : انتهت صلاحية رمز QR للمعرف ${token}`, "kiosk");
                showToast("انتهت صلاحية الرمز النشط.", "warning");
                resetKiosk();
            }
        }
    }, 1000);
}

// QR Code Canvas Renderer
function drawSimulatedQR(canvas, token) {
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    
    ctx.fillStyle = '#0f172a';
    
    drawAnchor(ctx, 4, 4, 30);
    drawAnchor(ctx, size - 34, 4, 30);
    drawAnchor(ctx, 4, size - 34, 30);
    
    const cellSize = 5;
    for (let x = 0; x < size; x += cellSize) {
        for (let y = 0; y < size; y += cellSize) {
            if (x < 38 && y < 38) continue;
            if (x > size - 38 && y < 38) continue;
            if (x < 38 && y > size - 38) continue;
            
            if (Math.random() > 0.45) {
                ctx.fillRect(x, y, cellSize, cellSize);
            }
        }
    }
}

function drawAnchor(ctx, x, y, size) {
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 4, y + 4, size - 8, size - 8);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x + 8, y + 8, size - 16, size - 16);
}

// Print paper coupon fallback
function printKioskTicket() {
    clearInterval(state.kioskSession.qrInterval);
    
    const token = state.kioskSession.activeToken;
    const tx = state.transactions.find(t => t.qr_token === token);
    
    if (tx) {
        tx.coupon_printed = true;
        
        const code = "PE-" + Math.floor(1000 + Math.random() * 9000) + "-" + Math.floor(1000 + Math.random() * 9000);
        tx.qr_token = code;
        state.kioskSession.activeToken = code;
        
        addLog(`ماكينة عنابة-01 : تم طباعة تذكرة ورقية. الرمز: ${code}`, "kiosk");

        document.getElementById("ticket-bottles").innerText = state.kioskSession.bottlesCount;
        document.getElementById("ticket-points").innerText = state.kioskSession.pointsAwarded;
        document.getElementById("ticket-code-value").innerText = code;
        
        const ticketEl = document.getElementById("printed-ticket");
        ticketEl.classList.add("printed");
        playSound("beep");
        
        showToast("تم طباعة التذكرة الورقية بنجاح !", "info");
        
        onKioskClaimSuccess(state.kioskSession.pointsAwarded, true);
    }
}

// Kiosk Success Transition
function onKioskClaimSuccess(points, wasTicket = false) {
    switchKioskView("success");
    playSound("success");
    
    const titleEl = document.getElementById("kiosk-success-title");
    const descEl = document.getElementById("kiosk-success-desc");
    
    if (wasTicket) {
        titleEl.innerText = "تم طباعة التذكرة !";
        descEl.innerText = "أدخل الرمز المطبوع في تطبيق الهاتف الخاص بك للحصول على النقاط.";
    } else {
        titleEl.innerText = "تم تحويل النقاط بنجاح !";
        descEl.innerText = `رائع! تمت إضافة +${points} نقطة بيئية إلى رصيد حسابك.`;
    }

    const randomTip = ECO_TIPS[Math.floor(Math.random() * ECO_TIPS.length)];
    document.getElementById("eco-tip-text").innerText = randomTip;

    setTimeout(() => {
        if (state.kioskSession.status === "success") {
            resetKiosk();
        }
    }, 7000);
}

function resetKiosk() {
    stopKioskTimer();
    clearInterval(state.kioskSession.qrInterval);
    
    state.kioskSession.bottlesCount = 0;
    state.kioskSession.pointsAwarded = 0;
    state.kioskSession.activeToken = null;
    state.kioskSession.tokenExpires = null;
    
    switchKioskView("standby");
}


/* --- PWA USER LOGIC (SMARTPHONE SIMULATOR) --- */

function switchPwaView(viewName) {
    document.querySelectorAll(".pwa-page").forEach(page => {
        page.classList.remove("active");
    });
    
    document.querySelectorAll(".pwa-navbar .nav-item").forEach(item => {
        item.classList.remove("active");
    });
    
    const target = document.getElementById(`pwa-view-${viewName}`);
    if (target) {
        target.classList.add("active");
    }
    
    const navItem = document.querySelector(`.pwa-navbar .nav-item[data-view="${viewName}"]`);
    if (navItem) {
        navItem.classList.add("active");
    }
    
    state.pwaActiveView = viewName;

    if (viewName === "home") renderPwaHome();
    if (viewName === "shop") renderPwaShop();
    if (viewName === "profile") renderPwaProfile();
}

// Auth Login
function handlePwaLogin() {
    const nameInput = document.getElementById("pwa-input-name").value.trim();
    const phoneInput = document.getElementById("pwa-input-phone").value.trim();
    
    if (!nameInput) {
        showToast("يرجى إدخال اسمك الكامل للبدء.", "warning");
        return;
    }

    let user = state.users.find(u => u.phone === phoneInput);
    if (!user) {
        user = {
            id: "user_" + Date.now(),
            name: nameInput,
            phone: phoneInput || "غير محدد",
            points: 0,
            bottles: 0,
            streak: 1,
            badges: ["برونزي"]
        };
        state.users.push(user);
        addLog(`تطبيق الهاتف : تم إنشاء حساب زائر جديد باسم ${nameInput}`, "pwa");
    } else {
        addLog(`تطبيق الهاتف : تسجيل دخول المستخدم ${nameInput}`, "pwa");
    }

    state.currentUser = user;
    updateAdminStats();
    
    showToast(`مرحباً بك، ${user.name} !`, "success");
    switchPwaView("home");
}

// Render PWA Home
function renderPwaHome() {
    if (!state.currentUser) return;
    
    document.getElementById("pwa-user-name").innerText = state.currentUser.name;
    document.getElementById("pwa-user-points").innerText = state.currentUser.points;
    document.getElementById("pwa-user-streak").innerText = `${state.currentUser.streak} أسابيع`;
    document.getElementById("pwa-impact-co2").innerText = `${state.currentUser.bottles * 25} غرام`;
    document.getElementById("pwa-impact-bottles").innerText = state.currentUser.bottles;
    
    const initials = state.currentUser.name.split(" ").map(n => n[0]).join("").toUpperCase();
    document.getElementById("pwa-user-avatar").innerText = initials;

    const lvlBadge = document.getElementById("pwa-level-badge");
    const lvlRatio = document.getElementById("pwa-level-ratio");
    const lvlProgressFill = document.getElementById("pwa-level-progress-bar");
    const lvlTip = document.querySelector(".level-next-tip");
    
    const count = state.currentUser.bottles;
    
    if (count < 10) {
        lvlBadge.className = "level-badge level-bronze";
        lvlBadge.innerText = "برونزي";
        lvlRatio.innerText = `${count} / 10 عبوة`;
        const pct = (count / 10) * 100;
        lvlProgressFill.style.width = `${pct}%`;
        lvlTip.innerText = `متبقي ${10 - count} عبوات للوصول للمستوى الفضي !`;
    } else if (count < 30) {
        if (!state.currentUser.badges.includes("فضي")) state.currentUser.badges.push("فضي");
        lvlBadge.className = "level-badge level-silver";
        lvlBadge.innerText = "فضي";
        lvlRatio.innerText = `${count} / 30 عبوة`;
        const pct = ((count - 10) / 20) * 100;
        lvlProgressFill.style.width = `${pct}%`;
        lvlTip.innerText = `متبقي ${30 - count} عبوة لتصبح بطلاً بيئياً (ذهبي) !`;
    } else {
        if (!state.currentUser.badges.includes("ذهبي")) state.currentUser.badges.push("ذهبي");
        lvlBadge.className = "level-badge level-gold";
        lvlBadge.innerText = "ذهبي / بطل بيئي";
        lvlRatio.innerText = `${count} عبوة معاد تدويرها`;
        lvlProgressFill.style.width = `100%`;
        lvlTip.innerText = `أنت في المستوى الأقصى حالياً، شكراً لجهودك! 🎉`;
    }
}

// Render PWA Shop Catalogue
function renderPwaShop(filterCat = "Tous") {
    const listContainer = document.getElementById("pwa-shop-list");
    if (!listContainer) return;
    
    document.getElementById("pwa-shop-user-points").innerText = state.currentUser ? state.currentUser.points : 0;
    
    // Normalize mapping of French categories in JS
    const filtered = filterCat === "Tous" 
        ? state.offers 
        : state.offers.filter(o => o.category === filterCat);
        
    if (filtered.length === 0) {
        listContainer.innerHTML = `<div class="no-coupons">لا توجد عروض متوفرة في هذه الفئة حالياً.</div>`;
        return;
    }
    
    listContainer.innerHTML = filtered.map(offer => {
        const canAfford = state.currentUser && state.currentUser.points >= offer.cost;
        const disableAttr = canAfford ? "" : "disabled";
        
        return `
            <div class="shop-item-card">
                <div class="shop-item-info">
                    <span class="shop-item-partner">${offer.partner}</span>
                    <span class="shop-item-title">${offer.title}</span>
                    <span class="shop-item-cost">
                        <i data-lucide="coins" style="width:12px; height:12px; color: var(--eco-green);"></i>
                        <strong>${offer.cost}</strong> نقطة
                    </span>
                </div>
                <button class="btn-redeem" ${disableAttr} onclick="handleRedeemOffer('${offer.id}')">
                    استبدال
                </button>
            </div>
        `;
    }).join("");
    
    lucide.createIcons();
}

// Render PWA Profile & Coupons
function renderPwaProfile() {
    const activeList = document.getElementById("pwa-active-coupons-list");
    if (!activeList) return;
    
    if (!state.currentUser) return;
    
    const userCoupons = state.coupons.filter(c => c.user_id === state.currentUser.id);
    
    if (userCoupons.length === 0) {
        activeList.innerHTML = `<div class="no-coupons">ليس لديك أي كوبونات نشطة حالياً.</div>`;
        return;
    }
    
    activeList.innerHTML = userCoupons.map(c => {
        const statusClass = c.status === "active" ? "coupon-status-active" : "coupon-status-used";
        const statusLabel = c.status === "active" ? "متوفر" : "مستعمل";
        const cardUsedClass = c.status === "used" ? "used" : "";
        
        return `
            <div class="coupon-card ${cardUsedClass}">
                <div class="coupon-card-header">
                    <span class="coupon-card-partner">${c.partner}</span>
                    <span class="coupon-card-status ${statusClass}">${statusLabel}</span>
                </div>
                <div class="coupon-card-title">${c.title}</div>
                <div class="coupon-card-code-box">
                    <span class="coupon-code-txt">${c.code}</span>
                    ${c.status === 'active' ? `
                        <button class="btn-copy-coupon" onclick="copyCouponCode('${c.code}')" title="نسخ الرمز">
                            <i data-lucide="copy" style="width:14px; height:14px;"></i>
                        </button>
                    ` : ''}
                </div>
                <div class="coupon-card-expiry">قدم هذا الرمز للمتجر عند الشراء</div>
            </div>
        `;
    }).join("");
    
    lucide.createIcons();
}

function copyCouponCode(code) {
    navigator.clipboard.writeText(code).then(() => {
        showToast("تم نسخ الرمز إلى الحافظة !", "success");
    }).catch(err => {
        showToast(`الرمز: ${code}`, "info");
    });
}

// Simulate claiming points from QR Code scan
function simulateQrCodeScan() {
    playSound("claim");
    switchPwaView("scanner");
}

function processScanAction() {
    const activeToken = state.kioskSession.activeToken;
    
    if (!activeToken) {
        playSound("error");
        showToast("لم يتم العثور على رمز QR نشط في الماكينة لمسحه.", "warning");
        switchPwaView("home");
        return;
    }
    
    const tx = state.transactions.find(t => t.qr_token === activeToken);
    
    if (!tx || tx.status !== "pending") {
        playSound("error");
        showToast("هذا الرمز منتهي الصلاحية أو غير صالح للاستخدام.", "warning");
        switchPwaView("home");
        return;
    }
    
    // Claim it!
    tx.status = "claimed";
    tx.user_id = state.currentUser.id;
    
    state.currentUser.points += tx.pointsAwarded;
    state.currentUser.bottles += tx.bottlesCount;
    
    addLog(`تطبيق الهاتف (${state.currentUser.name}) : تم مسح الرمز وتعبئة +${tx.pointsAwarded} نقطة بيئية.`, "pwa");
    
    playSound("success");
    showToast(`تمت إضافة +${tx.pointsAwarded} نقطة بيئية إلى رصيدك بنجاح !`, "success");
    
    switchPwaView("home");
}

// Claim via printed ticket code
function handleTicketCodeSubmit() {
    const codeInput = document.getElementById("pwa-ticket-code").value.trim().toUpperCase();
    if (!codeInput) {
        showToast("يرجى إدخال الرمز المطبوع.", "warning");
        return;
    }
    
    const tx = state.transactions.find(t => t.qr_token === codeInput);
    
    if (!tx) {
        playSound("error");
        showToast("الرمز المدخل غير صحيح أو غير موجود بالنظام.", "warning");
        return;
    }
    
    if (tx.status !== "pending") {
        playSound("error");
        showToast("تم شحن واستعمال هذا الرمز مسبقاً.", "warning");
        return;
    }
    
    tx.status = "claimed";
    tx.user_id = state.currentUser.id;
    
    state.currentUser.points += tx.pointsAwarded;
    state.currentUser.bottles += tx.bottlesCount;
    
    addLog(`تطبيق الهاتف (${state.currentUser.name}) : تم تفعيل التذكرة المطبوعة ${codeInput} وشحن +${tx.pointsAwarded} نقطة.`, "pwa");
    playSound("success");
    showToast(`تم تفعيل التذكرة! +${tx.pointsAwarded} نقطة.`, "success");
    
    document.getElementById("pwa-ticket-code").value = "";
    document.getElementById("pwa-ticket-input-form").classList.add("hidden");
    
    renderPwaHome();
}

// Exchange points for an offer coupon
function handleRedeemOffer(offerId) {
    const offer = state.offers.find(o => o.id === offerId);
    if (!offer) return;
    
    if (state.currentUser.points < offer.cost) {
        showToast("رصيد نقاطك غير كافٍ لإتمام عملية الاستبدال.", "warning");
        return;
    }
    
    state.currentUser.points -= offer.cost;
    
    const couponCode = "PE-" + offer.partner.substring(0,3).toUpperCase() + "-" + Math.floor(1000 + Math.random() * 9000);
    const newCoupon = {
        id: "coup_" + Date.now(),
        offer_id: offer.id,
        user_id: state.currentUser.id,
        partner: offer.partner,
        title: offer.title,
        code: couponCode,
        status: "active",
        claimed_at: new Date()
    };
    
    state.coupons.push(newCoupon);
    
    addLog(`تطبيق الهاتف (${state.currentUser.name}) : تم شراء قسيمة مكافأة من (${offer.partner}). الرمز: ${couponCode}`, "pwa");
    playSound("claim");
    showToast("تم استبدال النقاط بنجاح! ستجد الكوبون في قائمة الكوبونات الخاصة بك.", "success");
    
    switchPwaView("profile");
}

function handlePwaLogout() {
    addLog(`تطبيق الهاتف : تسجيل خروج المستخدم ${state.currentUser.name}`, "pwa");
    state.currentUser = null;
    document.getElementById("pwa-input-name").value = "لوكاس الأخضر";
    switchPwaView("auth");
}


/* --- BACK-OFFICE LOGIC (ADMIN & PARTNERS) --- */

function switchBackofficeTab(tabName) {
    document.querySelectorAll(".bo-tab").forEach(tab => {
        tab.classList.remove("active");
    });
    
    document.querySelectorAll(".bo-subview").forEach(view => {
        view.classList.remove("active");
    });
    
    document.getElementById(`btn-bo-tab-${tabName}`).classList.add("active");
    document.getElementById(`bo-view-${tabName}`).classList.add("active");

    if (tabName === "partner") {
        renderPartnerView();
    }
}

// Update Admin Space metrics
function updateAdminStats() {
    const totalBottles = state.machines.reduce((acc, m) => acc + m.bottles, 0);
    const totalPoints = state.machines.reduce((acc, m) => acc + m.points, 0);
    const activeUsersCount = state.users.length;

    document.getElementById("admin-kpi-bottles").innerText = totalBottles.toLocaleString();
    document.getElementById("admin-kpi-points").innerText = totalPoints.toLocaleString();
    document.getElementById("admin-kpi-users").innerText = activeUsersCount;

    document.getElementById("admin-machine-bottles").innerText = state.machines[0].bottles;
}

// Render Partner space details
function renderPartnerView() {
    const selected = document.getElementById("partner-select").value;
    state.selectedPartner = selected;

    const redeemedCount = state.coupons.filter(c => c.partner === selected && c.status === "used").length;
    document.getElementById("partner-stats-redeemed").innerText = redeemedCount;
}

// Validate client coupon code
function handlePartnerValidateCoupon() {
    const codeInput = document.getElementById("partner-coupon-code").value.trim().toUpperCase();
    const feedbackEl = document.getElementById("partner-validation-feedback");
    
    if (!codeInput) {
        showToast("يرجى إدخال رمز الكوبون للتحقق منه.", "warning");
        return;
    }

    const coupon = state.coupons.find(c => c.code === codeInput);

    feedbackEl.className = "validation-feedback";
    feedbackEl.style.display = "flex";

    if (!coupon) {
        playSound("error");
        feedbackEl.classList.add("error");
        feedbackEl.innerHTML = `<i data-lucide="alert-octagon"></i> هذا الرمز غير صالح وغير موجود بالنظام.`;
        addLog(`المتجر الشريك ${state.selectedPartner} : محاولة فاشلة للتحقق من كوبون غير موجود ${codeInput}`, "partner");
        lucide.createIcons();
        return;
    }

    // Adapt select translation mapping logic for simulated matches
    const partnerMap = {
        "BioCoop": "بايوكوب",
        "Decathlon": "ديكاتلون",
        "Vélib": "فيليب",
        "Frip'Attitude": "فريب اتيتيود"
    };

    const isMatch = coupon.partner === state.selectedPartner || partnerMap[coupon.partner] === state.selectedPartner;

    if (!isMatch) {
        playSound("error");
        feedbackEl.classList.add("error");
        feedbackEl.innerHTML = `<i data-lucide="alert-triangle"></i> هذا الكوبون تابع لمتجر شريك آخر (${coupon.partner}).`;
        addLog(`المتجر الشريك ${state.selectedPartner} : محاولة فاشلة لكوبون يتبع لمتجر آخر (${coupon.partner}) للرمز ${codeInput}`, "partner");
        lucide.createIcons();
        return;
    }

    if (coupon.status !== "active") {
        playSound("error");
        feedbackEl.classList.add("error");
        feedbackEl.innerHTML = `<i data-lucide="info"></i> هذا الكوبون تم استهلاكه بالفعل مسبقاً.`;
        addLog(`المتجر الشريك ${state.selectedPartner} : تم تقديم كوبون مستعمل بالفعل للرمز ${codeInput}`, "partner");
        lucide.createIcons();
        return;
    }

    // Coupon is valid! Consume it.
    coupon.status = "used";
    coupon.used_at = new Date();

    playSound("success");
    feedbackEl.classList.add("success");
    feedbackEl.innerHTML = `<i data-lucide="check-circle2"></i> تم تأكيد الكوبون بنجاح ! العرض المفعل: "${coupon.title}".`;
    
    addLog(`المتجر الشريك ${state.selectedPartner} : تم قبول الكوبون ${codeInput} واستهلاكه بنجاح. العرض: "${coupon.title}"`, "partner");
    
    document.getElementById("partner-coupon-code").value = "";

    renderPartnerView();
    renderPwaProfile();
    lucide.createIcons();
}

// Create new promotional offer
function handlePartnerCreateOffer() {
    const titleInput = document.getElementById("partner-offer-title").value.trim();
    const pointsCost = parseInt(document.getElementById("partner-offer-points").value);
    const category = document.getElementById("partner-offer-category").value;

    if (!titleInput) {
        showToast("يرجى إدخال عنوان أو وصف العرض الترويجي.", "warning");
        return;
    }

    if (isNaN(pointsCost) || pointsCost < 10) {
        showToast("يرجى إدخال تكلفة نقاط صالحة (10 كحد أدنى).", "warning");
        return;
    }

    // Map Partner selection back to French/English for internal category logic
    const internalPartnerName = state.selectedPartner === "بايوكوب" ? "BioCoop" :
                                state.selectedPartner === "ديكاتلون" ? "Decathlon" :
                                state.selectedPartner === "فيليب" ? "Vélib" :
                                state.selectedPartner === "فريب اتيتيود" ? "Frip'Attitude" : state.selectedPartner;

    const newOffer = {
        id: "off_" + Date.now(),
        partner: internalPartnerName,
        category: category,
        title: titleInput,
        cost: pointsCost
    };

    state.offers.push(newOffer);

    addLog(`المتجر الشريك ${state.selectedPartner} : تم نشر عرض جديد: "${titleInput}" بقيمة ${pointsCost} نقطة`, "partner");
    showToast("تم نشر العرض الترويجي الجديد بنجاح !", "success");

    document.getElementById("partner-offer-title").value = "";
    document.getElementById("partner-offer-points").value = "150";

    renderPwaShop();
}


/* --- EVENT LISTENERS BINDING --- */

function initEventListeners() {
    // Reset Demo Button
    document.getElementById("btn-reset-demo").addEventListener("click", () => {
        playSound("beep");
        
        clearInterval(state.kioskSession.timerInterval);
        clearInterval(state.kioskSession.qrInterval);
        
        state = JSON.parse(JSON.stringify(DEFAULT_STATE));
        
        document.getElementById("kiosk-session-bottles").innerText = "0";
        document.getElementById("kiosk-session-points").innerText = "+0";
        document.getElementById("printed-ticket").classList.remove("printed");
        document.getElementById("session-feedback-text").innerHTML = "أدخل عبوة للبدء في تجميع النقاط";
        
        switchKioskView("standby");
        switchPwaView("auth");
        switchBackofficeTab("admin");
        
        document.getElementById("pwa-input-name").value = "لوكاس الأخضر";
        document.getElementById("pwa-input-phone").value = "06 12 34 56 78";
        document.getElementById("partner-coupon-code").value = "";
        document.getElementById("partner-offer-title").value = "";
        document.getElementById("partner-offer-points").value = "150";
        document.getElementById("partner-validation-feedback").style.display = "none";
        
        updateAdminStats();
        addLog("تم إعادة تهيئة نظام المحاكاة بالكامل.", "system");
        showToast("تم إعادة ضبط المحاكاة بنجاح !", "info");
    });

    // Kiosk Controls
    document.getElementById("btn-kiosk-finish").addEventListener("click", finishKioskSession);
    document.getElementById("btn-kiosk-print-ticket").addEventListener("click", printKioskTicket);
    document.getElementById("btn-kiosk-cancel").addEventListener("click", resetKiosk);

    // Kiosk Physical Controls
    document.getElementById("btn-hw-insert-plastic").addEventListener("click", () => simulateBarcodeScan(10, "زجاجة بلاستيكية PET"));
    document.getElementById("btn-hw-insert-alu").addEventListener("click", () => simulateBarcodeScan(5, "علبة ألومنيوم"));
    document.getElementById("btn-hw-fake-error").addEventListener("click", () => {
        playSound("error");
        showToast("فشل القراءة: الرمز غير معروف أو العبوة مكررة.", "warning");
        addLog("ماكينة عنابة-01 : محاولة إدخال عبوة غير مطابقة أو مكررة (تم إحباط المحاولة)", "kiosk");
    });

    // PWA View Navigation buttons
    document.querySelectorAll(".pwa-navbar .nav-item").forEach(item => {
        item.addEventListener("click", (e) => {
            if (!state.currentUser) {
                showToast("يرجى تسجيل الدخول أولاً للوصول إلى هذه الصفحة.", "warning");
                return;
            }
            const view = e.currentTarget.getAttribute("data-view");
            switchPwaView(view);
        });
    });

    // PWA Auth button
    document.getElementById("btn-pwa-login").addEventListener("click", handlePwaLogin);
    
    // PWA Scan action
    document.getElementById("btn-pwa-open-scanner").addEventListener("click", simulateQrCodeScan);
    document.getElementById("btn-pwa-close-scanner").addEventListener("click", () => switchPwaView("home"));
    document.getElementById("btn-pwa-autoclick-scan").addEventListener("click", processScanAction);
    
    // PWA Ticket input toggles
    document.getElementById("btn-toggle-ticket-input").addEventListener("click", () => {
        const form = document.getElementById("pwa-ticket-input-form");
        form.classList.toggle("hidden");
    });
    document.getElementById("btn-pwa-submit-ticket").addEventListener("click", handleTicketCodeSubmit);
    
    // PWA Logout
    document.getElementById("btn-pwa-logout").addEventListener("click", handlePwaLogout);

    // PWA Shop Category Filters
    document.querySelectorAll(".shop-filter-bar .filter-tab").forEach(tab => {
        tab.addEventListener("click", (e) => {
            document.querySelectorAll(".shop-filter-bar .filter-tab").forEach(t => t.classList.remove("active"));
            e.currentTarget.classList.add("active");
            const cat = e.currentTarget.getAttribute("data-category");
            renderPwaShop(cat);
        });
    });

    // Back-office Tabs
    document.getElementById("btn-bo-tab-admin").addEventListener("click", () => switchBackofficeTab("admin"));
    document.getElementById("btn-bo-tab-partner").addEventListener("click", () => switchBackofficeTab("partner"));

    // Partner Selection & Validator
    document.getElementById("partner-select").addEventListener("change", renderPartnerView);
    document.getElementById("btn-partner-validate").addEventListener("click", handlePartnerValidateCoupon);
    document.getElementById("btn-partner-create-offer").addEventListener("click", handlePartnerCreateOffer);
}

/* --- INITIALIZATION --- */

window.addEventListener("DOMContentLoaded", () => {
    initEventListeners();
    updateAdminStats();
    renderLogs();
    lucide.createIcons();
    console.log("Arabic Points Eco simulator initialized successfully!");
});
