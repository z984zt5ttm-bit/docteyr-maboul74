const APP = {
  TZ: 'Europe/Zurich',
  DB_PROP: 'DM74_SPREADSHEET_ID',
  MEDIA_PROP: 'DM74_MEDIA_FOLDER_ID',
  ADMIN_PIN_PROP: 'DM74_ADMIN_PIN_HASH',
  SESSION_PREFIX: 'DM74_ADMIN_',
  SESSION_SECONDS: 21600
};

const SHEETS = {
  SETTINGS: 'SETTINGS',
  CATEGORIES: 'CATEGORIES',
  PRODUCTS: 'PRODUCTS',
  VARIANTS: 'VARIANTS',
  MEDIA: 'MEDIA',
  ORDERS: 'ORDERS',
  ORDER_ITEMS: 'ORDER_ITEMS',
  HOME_BLOCKS: 'HOME_BLOCKS',
  AUDIT: 'AUDIT'
};

const DEFAULT_CATEGORIES = [
  ['cat_resine','Résine','🧱',1,true,''],
  ['cat_fleur','Fleur','🌿',2,true,''],
  ['cat_special','Spécial ❄️','❄️',3,true,''],
  ['cat_ballons','Ballons 🎈','🎈',4,true,''],
  ['cat_collections','Collections','⭐',5,true,'Les meilleurs produits'],
  ['cat_puffs','Puffs 💨','💨',6,true,'']
];

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Docteur Maboul 74')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

/* =========================
   INSTALLATION / SETUP
========================= */

function setupDocteurMaboul74() {
  const props = PropertiesService.getScriptProperties();
  let ssId = props.getProperty(APP.DB_PROP);
  let ss;

  if (ssId) {
    ss = SpreadsheetApp.openById(ssId);
  } else {
    ss = SpreadsheetApp.create('Docteur Maboul 74 - Données');
    props.setProperty(APP.DB_PROP, ss.getId());
  }

  const schemas = {
    SETTINGS: ['key','value','updatedAt'],
    CATEGORIES: ['id','name','emoji','sort','visible','subtitle'],
    PRODUCTS: ['id','name','categoryId','description','visible','featured','collection','mainMediaId','sort','createdAt','updatedAt'],
    VARIANTS: ['id','productId','label','grams','priceChf','sort','active'],
    MEDIA: ['id','type','name','driveFileId','url','createdAt'],
    ORDERS: ['id','createdAt','customerName','phone','meetingPoint','note','status','totalChf'],
    ORDER_ITEMS: ['id','orderId','productId','productName','variantId','variantLabel','qty','unitPriceChf'],
    HOME_BLOCKS: ['id','type','title','subtitle','mediaId','buttonLabel','buttonTarget','sort','visible'],
    AUDIT: ['id','createdAt','action','entity','entityId','details']
  };

  Object.keys(schemas).forEach(name => ensureSheet_(ss, name, schemas[name]));

  const catSheet = ss.getSheetByName(SHEETS.CATEGORIES);
  if (catSheet.getLastRow() === 1) {
    catSheet.getRange(2,1,DEFAULT_CATEGORIES.length,DEFAULT_CATEGORIES[0].length).setValues(DEFAULT_CATEGORIES);
  }

  seedSettings_(ss);
  seedHome_(ss);

  let folderId = props.getProperty(APP.MEDIA_PROP);
  if (!folderId) {
    const folder = DriveApp.createFolder('Docteur Maboul 74 - Médias');
    props.setProperty(APP.MEDIA_PROP, folder.getId());
    folderId = folder.getId();
  }

  return {
    ok: true,
    spreadsheetUrl: ss.getUrl(),
    spreadsheetId: ss.getId(),
    mediaFolderId: folderId
  };
}

function seedSettings_(ss) {
  const sheet = ss.getSheetByName(SHEETS.SETTINGS);
  if (sheet.getLastRow() > 1) return;
  const now = new Date();
  const rows = [
    ['brandName','Docteur Maboul 74',now],
    ['tagline','La qualité avant tout.',now],
    ['deliveryMode','Remise en main propre',now],
    ['currency','CHF',now],
    ['themeAccent','#39ff14',now],
    ['heroTitle','DOCTEUR MABOUL 74',now],
    ['heroSubtitle','La qualité avant tout.',now],
    ['contactPhone','',now],
    ['whatsapp','',now],
    ['instagram','',now],
    ['telegramBot','@dcmaboul74bot',now],
    ['meetingInfo','Remise en main propre uniquement.',now],
    ['orderSuccessMessage','Commande envoyée. Nous vous recontactons rapidement.',now]
  ];
  sheet.getRange(2,1,rows.length,3).setValues(rows);
}

function seedHome_(ss) {
  const sheet = ss.getSheetByName(SHEETS.HOME_BLOCKS);
  if (sheet.getLastRow() > 1) return;
  const rows = [
    ['home_hero','hero','DOCTEUR MABOUL 74','La qualité avant tout.','','Découvrir','catalogue',1,true],
    ['home_collection','collection','Collections','Les meilleurs produits sélectionnés.','','Voir la collection','cat_collections',2,true]
  ];
  sheet.getRange(2,1,rows.length,9).setValues(rows);
}

function setAdminPin(pin) {
  pin = String(pin || '').trim();
  if (pin.length < 4) throw new Error('Le PIN Admin doit contenir au moins 4 caractères.');
  PropertiesService.getScriptProperties().setProperty(APP.ADMIN_PIN_PROP, sha256_(pin));
  return {ok:true};
}

function resetAdminPin(newPin) {
  return setAdminPin(newPin);
}

/* =========================
   AUTH
========================= */

function loginAdmin(pin) {
  const expected = PropertiesService.getScriptProperties().getProperty(APP.ADMIN_PIN_PROP);
  if (!expected) throw new Error('Aucun PIN Admin défini. Lance setAdminPin("TON_PIN") une fois dans Apps Script.');
  if (sha256_(String(pin || '')) !== expected) return {ok:false, message:'PIN incorrect'};

  const token = Utilities.getUuid();
  CacheService.getScriptCache().put(APP.SESSION_PREFIX + token, '1', APP.SESSION_SECONDS);
  audit_('LOGIN','admin','', 'Connexion Admin');
  return {ok:true, token};
}

function logoutAdmin(token) {
  if (token) CacheService.getScriptCache().remove(APP.SESSION_PREFIX + token);
  audit_('LOGOUT','admin','', 'Déconnexion Admin');
  return {ok:true};
}

function requireAdmin_(token) {
  const ok = token && CacheService.getScriptCache().get(APP.SESSION_PREFIX + token) === '1';
  if (!ok) throw new Error('Session Admin expirée. Reconnecte-toi.');
}

/* =========================
   PUBLIC DATA
========================= */

function getPublicAppData() {
  const ss = getDb_();
  return {
    settings: settingsObject_(ss),
    categories: sheetToObjects_(ss.getSheetByName(SHEETS.CATEGORIES))
      .filter(r => bool_(r.visible))
      .sort(sortBySort_),
    products: hydrateProducts_(ss, false),
    homeBlocks: hydrateHome_(ss, false)
  };
}

function createOrder(order) {
  const ss = getDb_();
  const items = Array.isArray(order && order.items) ? order.items : [];
  if (!items.length) throw new Error('Le panier est vide.');

  const customerName = clean_(order.customerName, 80);
  const phone = clean_(order.phone, 50);
  const meetingPoint = clean_(order.meetingPoint, 200);
  const note = clean_(order.note, 500);

  if (!customerName || !phone) throw new Error('Nom et téléphone obligatoires.');

  const productMap = {};
  hydrateProducts_(ss, false).forEach(p => productMap[p.id] = p);

  let total = 0;
  const normalized = items.map(item => {
    const p = productMap[item.productId];
    if (!p) throw new Error('Un produit du panier n’est plus disponible.');
    const v = (p.variants || []).find(x => x.id === item.variantId && bool_(x.active));
    if (!v) throw new Error('Une variante du panier n’est plus disponible.');
    const qty = Math.max(1, Math.min(99, Number(item.qty || 1)));
    const unitPrice = Number(v.priceChf || 0);
    total += unitPrice * qty;
    return {
      productId: p.id,
      productName: p.name,
      variantId: v.id,
      variantLabel: v.label || ((v.grams || '') + ' g'),
      qty,
      unitPriceChf: unitPrice
    };
  });

  const orderId = 'CMD-' + Utilities.formatDate(new Date(), APP.TZ, 'yyyyMMdd-HHmmss') + '-' + Utilities.getUuid().slice(0,4).toUpperCase();

  appendObject_(ss.getSheetByName(SHEETS.ORDERS), {
    id: orderId,
    createdAt: new Date(),
    customerName,
    phone,
    meetingPoint,
    note,
    status: 'Nouvelle',
    totalChf: total
  });

  normalized.forEach(i => appendObject_(ss.getSheetByName(SHEETS.ORDER_ITEMS), {
    id: 'itm_' + Utilities.getUuid().slice(0,8),
    orderId,
    productId: i.productId,
    productName: i.productName,
    variantId: i.variantId,
    variantLabel: i.variantLabel,
    qty: i.qty,
    unitPriceChf: i.unitPriceChf
  }));

  audit_('CREATE','order',orderId, JSON.stringify({total, items:normalized.length}));
  return {ok:true, orderId, totalChf:total};
}

/* =========================
   ADMIN SNAPSHOT / DASHBOARD
========================= */

function getAdminSnapshot(token) {
  requireAdmin_(token);
  const ss = getDb_();
  return {
    settings: sheetToObjects_(ss.getSheetByName(SHEETS.SETTINGS)),
    categories: sheetToObjects_(ss.getSheetByName(SHEETS.CATEGORIES)).sort(sortBySort_),
    products: hydrateProducts_(ss, true),
    media: sheetToObjects_(ss.getSheetByName(SHEETS.MEDIA)).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)),
    homeBlocks: hydrateHome_(ss, true),
    orders: hydrateOrders_(ss),
    audit: sheetToObjects_(ss.getSheetByName(SHEETS.AUDIT)).slice(-100).reverse()
  };
}

function getDashboardStats(token) {
  requireAdmin_(token);
  const ss = getDb_();
  const orders = sheetToObjects_(ss.getSheetByName(SHEETS.ORDERS));
  const today = Utilities.formatDate(new Date(), APP.TZ, 'yyyy-MM-dd');
  const todayOrders = orders.filter(o => Utilities.formatDate(new Date(o.createdAt), APP.TZ, 'yyyy-MM-dd') === today);
  const totalRevenue = orders.filter(o => o.status !== 'Annulée').reduce((s,o)=>s+Number(o.totalChf||0),0);
  const todayRevenue = todayOrders.filter(o => o.status !== 'Annulée').reduce((s,o)=>s+Number(o.totalChf||0),0);

  return {
    orderCount: orders.length,
    newOrders: orders.filter(o => o.status === 'Nouvelle').length,
    todayOrders: todayOrders.length,
    totalRevenue,
    todayRevenue,
    productCount: sheetToObjects_(ss.getSheetByName(SHEETS.PRODUCTS)).length,
    mediaCount: sheetToObjects_(ss.getSheetByName(SHEETS.MEDIA)).length
  };
}

/* =========================
   PRODUCTS + VARIANTS
========================= */

function saveProduct(token, product) {
  requireAdmin_(token);
  const ss = getDb_();
  const sheet = ss.getSheetByName(SHEETS.PRODUCTS);
  const now = new Date();
  const id = clean_(product.id, 80) || ('prd_' + Utilities.getUuid().slice(0,8));
  const existing = sheetToObjects_(sheet).find(r => r.id === id);

  upsertById_(sheet, id, {
    id,
    name: clean_(product.name, 120) || 'Sans nom',
    categoryId: clean_(product.categoryId, 80),
    description: clean_(product.description, 1200),
    visible: product.visible !== false,
    featured: !!product.featured,
    collection: !!product.collection,
    mainMediaId: clean_(product.mainMediaId, 80),
    sort: Number(product.sort || 0),
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now
  });

  const variantSheet = ss.getSheetByName(SHEETS.VARIANTS);
  deleteRowsWhere_(variantSheet, r => String(r.productId) === String(id));

  (Array.isArray(product.variants) ? product.variants : []).forEach((v,index) => {
    const grams = clean_(v.grams, 40);
    const label = clean_(v.label, 80) || (grams ? grams + ' g' : 'Format');
    appendObject_(variantSheet, {
      id: clean_(v.id, 80) || ('var_' + Utilities.getUuid().slice(0,8)),
      productId: id,
      label,
      grams,
      priceChf: Math.max(0, Number(v.priceChf || 0)),
      sort: Number(v.sort ?? index + 1),
      active: v.active !== false
    });
  });

  audit_(existing ? 'UPDATE' : 'CREATE','product',id, clean_(product.name,120));
  return {ok:true, id};
}

function duplicateProduct(token, productId) {
  requireAdmin_(token);
  const ss = getDb_();
  const products = hydrateProducts_(ss, true);
  const src = products.find(p => p.id === productId);
  if (!src) throw new Error('Produit introuvable.');
  const clone = JSON.parse(JSON.stringify(src));
  clone.id = '';
  clone.name = src.name + ' (copie)';
  clone.sort = Number(src.sort || 0) + 1;
  clone.variants = (src.variants || []).map(v => ({...v, id:''}));
  return saveProduct(token, clone);
}

function deleteProduct(token, productId) {
  requireAdmin_(token);
  const ss = getDb_();
  deleteRowsWhere_(ss.getSheetByName(SHEETS.PRODUCTS), r => String(r.id) === String(productId));
  deleteRowsWhere_(ss.getSheetByName(SHEETS.VARIANTS), r => String(r.productId) === String(productId));
  audit_('DELETE','product',productId,'Suppression');
  return {ok:true};
}

/* =========================
   CATEGORIES
========================= */

function saveCategory(token, category) {
  requireAdmin_(token);
  const sheet = getDb_().getSheetByName(SHEETS.CATEGORIES);
  const id = clean_(category.id,80) || ('cat_' + Utilities.getUuid().slice(0,8));
  upsertById_(sheet, id, {
    id,
    name: clean_(category.name,100) || 'Catégorie',
    emoji: clean_(category.emoji,20),
    sort: Number(category.sort || 0),
    visible: category.visible !== false,
    subtitle: clean_(category.subtitle,200)
  });
  audit_('UPDATE','category',id,clean_(category.name,100));
  return {ok:true,id};
}

function deleteCategory(token, categoryId) {
  requireAdmin_(token);
  if (String(categoryId).startsWith('cat_')) {
    const products = sheetToObjects_(getDb_().getSheetByName(SHEETS.PRODUCTS));
    if (products.some(p => p.categoryId === categoryId)) {
      throw new Error('Cette catégorie contient encore des produits. Déplace-les d’abord.');
    }
  }
  deleteRowsWhere_(getDb_().getSheetByName(SHEETS.CATEGORIES), r => String(r.id) === String(categoryId));
  audit_('DELETE','category',categoryId,'Suppression');
  return {ok:true};
}

/* =========================
   MEDIA
========================= */

function uploadMedia(token, payload) {
  requireAdmin_(token);
  if (!payload || !payload.base64 || !payload.mimeType) throw new Error('Fichier invalide.');

  const maxBytes = 18 * 1024 * 1024;
  const approxBytes = Math.ceil(payload.base64.length * 3 / 4);
  if (approxBytes > maxBytes) throw new Error('Fichier trop volumineux pour cet upload direct. Limite : environ 18 Mo.');

  const folderId = PropertiesService.getScriptProperties().getProperty(APP.MEDIA_PROP);
  if (!folderId) throw new Error('Dossier média non configuré. Lance setupDocteurMaboul74().');

  const bytes = Utilities.base64Decode(payload.base64);
  const name = clean_(payload.name,160) || ('media_' + Date.now());
  const blob = Utilities.newBlob(bytes, payload.mimeType, name);
  const file = DriveApp.getFolderById(folderId).createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const id = 'med_' + Utilities.getUuid().slice(0,8);
  const url = 'https://drive.google.com/uc?export=view&id=' + file.getId();

  appendObject_(getDb_().getSheetByName(SHEETS.MEDIA), {
    id,
    type: String(payload.mimeType).startsWith('video/') ? 'video' : 'image',
    name,
    driveFileId: file.getId(),
    url,
    createdAt: new Date()
  });

  audit_('UPLOAD','media',id,name);
  return {ok:true,id,url};
}

function deleteMedia(token, mediaId) {
  requireAdmin_(token);
  const ss = getDb_();
  const mediaSheet = ss.getSheetByName(SHEETS.MEDIA);
  const media = sheetToObjects_(mediaSheet).find(m => m.id === mediaId);
  if (!media) throw new Error('Média introuvable.');

  const products = sheetToObjects_(ss.getSheetByName(SHEETS.PRODUCTS));
  if (products.some(p => p.mainMediaId === mediaId)) throw new Error('Ce média est encore utilisé comme média principal d’un produit.');

  const home = sheetToObjects_(ss.getSheetByName(SHEETS.HOME_BLOCKS));
  if (home.some(b => b.mediaId === mediaId)) throw new Error('Ce média est encore utilisé sur la page d’accueil.');

  try { DriveApp.getFileById(media.driveFileId).setTrashed(true); } catch(e) {}
  deleteRowsWhere_(mediaSheet, r => r.id === mediaId);
  audit_('DELETE','media',mediaId,media.name);
  return {ok:true};
}

/* =========================
   HOME / APPEARANCE
========================= */

function saveSetting(token, key, value) {
  requireAdmin_(token);
  key = clean_(key,80);
  value = clean_(value,2000);
  if (!key) throw new Error('Clé invalide.');

  const sheet = getDb_().getSheetByName(SHEETS.SETTINGS);
  const row = findRowByValue_(sheet, 1, key);
  if (row) sheet.getRange(row,2,1,2).setValues([[value,new Date()]]);
  else sheet.appendRow([key,value,new Date()]);
  audit_('UPDATE','setting',key,value.slice(0,100));
  return {ok:true};
}

function saveSettings(token, entries) {
  requireAdmin_(token);
  (entries || []).forEach(e => saveSetting(token, e.key, e.value));
  return {ok:true};
}

function saveHomeBlock(token, block) {
  requireAdmin_(token);
  const sheet = getDb_().getSheetByName(SHEETS.HOME_BLOCKS);
  const id = clean_(block.id,80) || ('home_' + Utilities.getUuid().slice(0,8));
  upsertById_(sheet,id,{
    id,
    type: clean_(block.type,40) || 'banner',
    title: clean_(block.title,160),
    subtitle: clean_(block.subtitle,500),
    mediaId: clean_(block.mediaId,80),
    buttonLabel: clean_(block.buttonLabel,80),
    buttonTarget: clean_(block.buttonTarget,120),
    sort: Number(block.sort || 0),
    visible: block.visible !== false
  });
  audit_('UPDATE','homeBlock',id,clean_(block.title,120));
  return {ok:true,id};
}

function deleteHomeBlock(token, id) {
  requireAdmin_(token);
  deleteRowsWhere_(getDb_().getSheetByName(SHEETS.HOME_BLOCKS), r => r.id === id);
  audit_('DELETE','homeBlock',id,'Suppression');
  return {ok:true};
}

/* =========================
   ORDERS
========================= */

function updateOrderStatus(token, orderId, status) {
  requireAdmin_(token);
  const allowed = ['Nouvelle','Confirmée','En préparation','Prête','Terminée','Annulée'];
  if (!allowed.includes(status)) throw new Error('Statut invalide.');

  const sheet = getDb_().getSheetByName(SHEETS.ORDERS);
  const row = findRowByValue_(sheet,1,orderId);
  if (!row) throw new Error('Commande introuvable.');
  const headers = sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0];
  const idx = headers.indexOf('status') + 1;
  sheet.getRange(row,idx).setValue(status);
  audit_('UPDATE','order',orderId,'Statut: '+status);
  return {ok:true};
}

function deleteOrder(token, orderId) {
  requireAdmin_(token);
  const ss = getDb_();
  deleteRowsWhere_(ss.getSheetByName(SHEETS.ORDER_ITEMS), r => r.orderId === orderId);
  deleteRowsWhere_(ss.getSheetByName(SHEETS.ORDERS), r => r.id === orderId);
  audit_('DELETE','order',orderId,'Suppression');
  return {ok:true};
}

/* =========================
   HELPERS
========================= */

function getDb_() {
  const id = PropertiesService.getScriptProperties().getProperty(APP.DB_PROP);
  if (!id) throw new Error('Base non configurée. Lance setupDocteurMaboul74().');
  return SpreadsheetApp.openById(id);
}

function settingsObject_(ss) {
  return sheetToObjects_(ss.getSheetByName(SHEETS.SETTINGS)).reduce((a,r)=>{a[r.key]=r.value;return a;},{});
}

function hydrateProducts_(ss, includeHidden) {
  const products = sheetToObjects_(ss.getSheetByName(SHEETS.PRODUCTS));
  const variants = sheetToObjects_(ss.getSheetByName(SHEETS.VARIANTS));
  const media = sheetToObjects_(ss.getSheetByName(SHEETS.MEDIA));
  const mediaMap = {};
  media.forEach(m => mediaMap[m.id] = m);

  return products
    .filter(p => includeHidden || bool_(p.visible))
    .map(p => ({
      ...p,
      visible: bool_(p.visible),
      featured: bool_(p.featured),
      collection: bool_(p.collection),
      variants: variants
        .filter(v => String(v.productId) === String(p.id))
        .map(v => ({...v,active:bool_(v.active)}))
        .filter(v => includeHidden || v.active)
        .sort(sortBySort_),
      mainMedia: mediaMap[p.mainMediaId] || null
    }))
    .sort(sortBySort_);
}

function hydrateHome_(ss, includeHidden) {
  const blocks = sheetToObjects_(ss.getSheetByName(SHEETS.HOME_BLOCKS));
  const media = sheetToObjects_(ss.getSheetByName(SHEETS.MEDIA));
  const mediaMap = {};
  media.forEach(m => mediaMap[m.id] = m);
  return blocks
    .map(b => ({...b,visible:bool_(b.visible),media:mediaMap[b.mediaId]||null}))
    .filter(b => includeHidden || b.visible)
    .sort(sortBySort_);
}

function hydrateOrders_(ss) {
  const orders = sheetToObjects_(ss.getSheetByName(SHEETS.ORDERS));
  const items = sheetToObjects_(ss.getSheetByName(SHEETS.ORDER_ITEMS));
  return orders.map(o => ({
    ...o,
    items: items.filter(i => i.orderId === o.id)
  })).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
}

function audit_(action,entity,entityId,details) {
  try {
    const ss = getDb_();
    appendObject_(ss.getSheetByName(SHEETS.AUDIT), {
      id:'aud_'+Utilities.getUuid().slice(0,8),
      createdAt:new Date(),
      action,
      entity,
      entityId,
      details
    });
  } catch(e) {}
}

function ensureSheet_(ss,name,headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) sh.appendRow(headers);
  const current = sh.getRange(1,1,1,headers.length).getValues()[0];
  if (current.join('|') !== headers.join('|')) {
    sh.clear();
    sh.appendRow(headers);
  }
  sh.setFrozenRows(1);
  sh.getRange(1,1,1,headers.length).setFontWeight('bold');
  return sh;
}

function sheetToObjects_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getDataRange().getValues();
  const headers = values.shift();
  return values.filter(r => r.some(v => v !== '')).map(row => {
    const o = {};
    headers.forEach((h,i)=>o[h]=row[i]);
    return o;
  });
}

function appendObject_(sheet,obj) {
  const headers = sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0];
  sheet.appendRow(headers.map(h => obj[h] !== undefined ? obj[h] : ''));
}

function upsertById_(sheet,id,obj) {
  const row = findRowByValue_(sheet,1,id);
  const headers = sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0];
  const values = headers.map(h => obj[h] !== undefined ? obj[h] : '');
  if (row) sheet.getRange(row,1,1,values.length).setValues([values]);
  else sheet.appendRow(values);
}

function findRowByValue_(sheet,col,value) {
  if (sheet.getLastRow() < 2) return null;
  const vals = sheet.getRange(2,col,sheet.getLastRow()-1,1).getValues().flat();
  const idx = vals.findIndex(v => String(v) === String(value));
  return idx === -1 ? null : idx + 2;
}

function deleteRowsWhere_(sheet,predicate) {
  const data = sheetToObjects_(sheet);
  const rows = [];
  data.forEach((obj,i)=>{if(predicate(obj)) rows.push(i+2);});
  rows.reverse().forEach(r=>sheet.deleteRow(r));
}

function sortBySort_(a,b) {
  return Number(a.sort || 0) - Number(b.sort || 0);
}

function bool_(v) {
  return v === true || String(v).toLowerCase() === 'true' || String(v) === '1';
}

function clean_(v,maxLen) {
  const s = String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]/g,'').trim();
  return maxLen ? s.slice(0,maxLen) : s;
}

function sha256_(value) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value);
  return bytes.map(b => ('0' + ((b < 0 ? b + 256 : b).toString(16))).slice(-2)).join('');
}
