(() => {
  'use strict';
  const AUTH_EMAIL = 'elsadanym04@gmail.com';
  const AUTH_HASH = '1ce536ce659654b2d828d557a7e4b979b1f693b5c49da94e3553d9eaadb5e801';

  const $ = (id) => document.getElementById(id);
  const fields = [
    'issuedDate', 'recipientName', 'language', 'currency', 'title', 'subtitle', 'quoteRef', 'pdfFilename',
    'fabric', 'taxEnabled', 'taxRate', 'taxLabel', 'intro', 'previousWork', 'terms',
    'itemsPerPage', 'changeNote', 'repeatHeader', 'showPageNumbers'
  ];
  const sessionKey = 'qimam_quote_session_v1';
  const storageKey = (kind, selected = branch) => `dibaj_quote_${selected}_${kind}_v1`;
  const decimal = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const quantity = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const dateFormat = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const numbered = (n) => String(n).padStart(2, '0');
  const numeric = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
  const cents = (value) => Math.round((value + Number.EPSILON) * 100);
  const lineCents = (item) => cents(numeric(item.price) * numeric(item.qty));
  const money = (value, currency = state.currency) => `${decimal.format(value / 100)} ${currency}`;
  const emptyItem = () => ({ title: '', details: '', qty: 1, price: '' });
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  let branch = 'prime';
  let state = loadDraft();
  let renderFrame;
  let toastTimer;
  let exporting = false;
  let renderer;

  function defaults(example = true) {
    const profile = PROFILES[branch];
    const now = new Date();
    const today = `${now.getFullYear()}-${numbered(now.getMonth() + 1)}-${numbered(now.getDate())}`;
    return {
      issuedDate: example ? profile.issuedDate : today,
      recipientName: '', language: 'en', currency: 'SAR', title: COPY.en.title, subtitle: '260 TC',
      quoteRef: '', pdfFilename: profile.filename, fabric: COPY.en.fabric,
      taxEnabled: true, taxRate: 15, taxLabel: COPY.en.tax, intro: '',
      previousWork: profile.previousWork.en, terms: COPY.en.standardTerms,
      itemsPerPage: '9', changeNote: '', repeatHeader: true, showPageNumbers: true,
      items: example ? SAMPLE_ITEMS.map((item) => ({ ...item })) : [emptyItem()]
    };
  }

  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function loadDraft() {
    return { ...defaults(), ...read(storageKey('draft'), {}) };
  }

  function saveDraft() {
    if (!write(storageKey('draft'), state)) notify('التخزين على هذا الجهاز غير متاح. احفظ نسخة PDF قبل الخروج.');
  }

  function notify(message) {
    const toast = $('toast');
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 4000);
  }

  function refresh() {
    cancelAnimationFrame(renderFrame);
    renderFrame = requestAnimationFrame(() => {
      updateTotals();
      renderPreview();
    });
  }

  function showStudio() {
    $('login').hidden = true;
    $('studio').hidden = false;
    bindDraft();
    refresh();
    document.fonts.ready.then(refresh);
  }

  async function login(event) {
    event.preventDefault();
    const error = $('loginError');
    error.hidden = true;
    let message = 'راجع البريد الإلكتروني وكلمة المرور.';
    try {
      const email = $('email').value.trim().toLowerCase();
      const pass = $('password').value;
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pass));
      const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
      if (email === AUTH_EMAIL && hash === AUTH_HASH) {
        if ($('remember').checked) write(sessionKey, 1);
        $('password').value = '';
        showStudio();
        return;
      }
    } catch {
      message = 'افتح البرنامج في متصفح حديث من الرابط أو من مجلد البرنامج.';
    }
    error.textContent = message;
    error.hidden = false;
  }

  function bindDraft() {
    const profile = PROFILES[branch];
    document.querySelector(`[name="branch"][value="${branch}"]`).checked = true;
    $('branchLogo').src = profile.logo;
    $('branchDetails').textContent = `${profile.city} · الرقم الضريبي ${profile.vat}`;
    $('outputBranch').textContent = profile.label;
    for (const key of fields) {
      const input = $(key);
      if (input.type === 'checkbox') input.checked = state[key];
      else input.value = state[key];
    }
    $('taxRate').disabled = !state.taxEnabled;
    renderItems();
    updateTotals();
  }

  function setBranch(selected) {
    if (selected === branch || !Object.hasOwn(PROFILES, selected)) return;
    saveDraft();
    branch = selected;
    state = loadDraft();
    bindDraft();
    refresh();
  }

  function changeField(event) {
    const input = event.target;
    if (!fields.includes(input.id)) return;
    const oldLanguage = state.language;
    state[input.id] = input.type === 'checkbox' ? input.checked : input.value;
    if (input.id === 'taxEnabled') $('taxRate').disabled = !state.taxEnabled;
    if (input.id === 'language' && state.language !== oldLanguage) {
      const original = COPY[oldLanguage];
      const translated = COPY[state.language];
      for (const [key, oldValue, newValue] of [
        ['title', original.title, translated.title],
        ['taxLabel', original.tax, translated.tax],
        ['fabric', original.fabric, translated.fabric],
        ['terms', original.standardTerms, translated.standardTerms],
        ['previousWork', PROFILES[branch].previousWork[oldLanguage], PROFILES[branch].previousWork[state.language]]
      ]) {
        if (state[key] === oldValue) {
          state[key] = newValue;
          $(key).value = newValue;
        }
      }
    }
    saveDraft();
    refresh();
  }

  function renderItems(focusIndex) {
    const container = $('items');
    const fragment = document.createDocumentFragment();
    state.items.forEach((item, index) => {
      const card = $('itemTemplate').content.firstElementChild.cloneNode(true);
      card.dataset.index = index;
      card.querySelector('.item-index').textContent = `صنف ${index + 1}`;
      for (const field of card.querySelectorAll('[data-item]')) field.value = item[field.dataset.item];
      card.querySelector('[data-action=up]').disabled = index === 0;
      card.querySelector('[data-action=down]').disabled = index === state.items.length - 1;
      card.querySelector('[data-action=remove]').disabled = state.items.length === 1;
      fragment.append(card);
    });
    container.replaceChildren(fragment);
    if (focusIndex !== undefined) container.children[focusIndex]?.querySelector('[data-item=title]').focus();
  }

  function editItem(event) {
    const field = event.target;
    if (!field.dataset.item) return;
    const index = Number(field.closest('.item').dataset.index);
    state.items[index][field.dataset.item] = field.value;
    saveDraft();
    refresh();
  }

  function changeItems(event) {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const index = Number(button.closest('.item').dataset.index);
    let focusIndex = index;
    switch (button.dataset.action) {
      case 'up':
        if (index === 0) return;
        focusIndex = index - 1;
        break;
      case 'down':
        if (index === state.items.length - 1) return;
        focusIndex = index + 1;
        break;
      case 'duplicate':
        focusIndex = index + 1;
        state.items.splice(focusIndex, 0, { ...state.items[index] });
        break;
      case 'remove':
        if (state.items.length === 1) return;
        state.items.splice(index, 1);
        focusIndex = Math.min(index, state.items.length - 1);
        break;
    }
    if (button.dataset.action === 'up' || button.dataset.action === 'down') {
      [state.items[index], state.items[focusIndex]] = [state.items[focusIndex], state.items[index]];
    }
    saveDraft();
    renderItems(focusIndex);
    refresh();
  }

  function totals() {
    const subtotal = state.items.reduce((sum, item) => sum + lineCents(item), 0);
    const tax = state.taxEnabled ? Math.round(subtotal * numeric(state.taxRate) / 100) : 0;
    return { subtotal, tax, grand: subtotal + tax };
  }

  function updateTotals() {
    const amounts = totals();
    for (const id of ['subtotal', 'tax', 'grand']) $(id).textContent = money(amounts[id]);
    $('taxLine').hidden = !state.taxEnabled;
    $('taxCaption').textContent = `الضريبة (${quantity.format(numeric(state.taxRate))}٪)`;
    $('outputTotal').textContent = money(amounts.grand);
    Array.from($('items').children).forEach((card, index) => {
      card.querySelector('.item-amount bdi').textContent = money(lineCents(state.items[index]));
    });
  }

  function dateText(value) {
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date).toUpperCase();
  }

  function amountHtml(value) {
    return `<bdi dir="ltr">${decimal.format(value / 100)} <span class="pdf-unit">${escape(state.currency)}</span></bdi>`;
  }

  function headerHtml(profile, copy, index) {
    const continued = index ? ` · ${copy.continued}` : '';
    const subtitle = [
      escape(state.title || copy.title),
      state.subtitle && `<strong>${escape(state.subtitle)}</strong>`,
      escape(state.quoteRef)
    ].filter(Boolean).join(' · ');
    const numbers = branch === 'prime'
      ? `CR: ${profile.cr}<br>VAT: ${profile.vat}`
      : `CR: ${profile.cr} &nbsp;|&nbsp; VAT: ${profile.vat}`;
    if (index && !state.repeatHeader) {
      return `<div class="pdf-compact"><strong>${profile.wordmark} · ${copy.quotation}${continued}</strong><bdi>${dateText(state.issuedDate)}</bdi></div>`;
    }
    return `<header class="pdf-header">
      <div class="pdf-title-area">
        <div class="pdf-eyebrow" dir="ltr">${profile.wordmark} / HOSPITALITY TEXTILES</div>
        <h2 class="pdf-heading">${copy.quotation}${continued}</h2>
        <div class="pdf-subtitle"><span dir="auto">${subtitle}</span></div>
        <div class="pdf-date"><span>${copy.date}</span><strong dir="ltr">${dateText(state.issuedDate)}</strong></div>
        ${state.recipientName.trim() ? `<div class="pdf-recipient"><span>${copy.recipient}</span><strong dir="auto">${escape(state.recipientName.trim())}</strong></div>` : ''}
      </div>
      <img class="pdf-logo" src="${profile.logo}" alt="${profile.wordmark}">
    </header>
    <div class="pdf-company">
      <div><div class="pdf-meta-label">${copy.registration}</div><div dir="ltr" class="pdf-meta-value"><strong>${profile.name}</strong><br>${numbers}</div></div>
      <div><div class="pdf-meta-label">${copy.address}</div><div dir="ltr" class="pdf-meta-value">${profile.address.map(escape).join('<br>')}</div></div>
      <div><div class="pdf-meta-label">${copy.contact}</div><strong dir="ltr" class="pdf-meta-value">${profile.phone}</strong></div>
    </div>`;
  }

  function tableHtml(copy) {
    return `<div class="pdf-schedule">
      <div><span class="pdf-number">01</span>${copy.schedule}</div>
      <div class="pdf-fabric" dir="auto">${escape(state.fabric)}</div>
    </div>
    <table class="pdf-table"><colgroup><col><col><col><col></colgroup><thead><tr>
      <th scope="col">${copy.item}</th><th scope="col">${copy.quantity}</th>
      <th scope="col">${copy.price}</th><th scope="col">${copy.amount}</th>
    </tr></thead><tbody></tbody></table>`;
  }

  function rowHtml(item, index, copy) {
    return `<td><div class="pdf-item"><span class="pdf-item-num">${numbered(index + 1)}</span>
      <div class="pdf-item-text"><div class="pdf-item-name" dir="auto">${escape(item.title)}</div>
      ${item.details ? `<div class="pdf-item-detail" dir="auto">${escape(item.details)}</div>` : ''}</div>
      </div></td>
      <td class="pdf-figure"><bdi>${quantity.format(numeric(item.qty))} <span class="pdf-unit">${copy.pieces}</span></bdi></td>
      <td class="pdf-figure">${amountHtml(cents(numeric(item.price)))}</td>
      <td class="pdf-figure">${amountHtml(lineCents(item))}</td>`;
  }

  function summaryHtml(copy) {
    const sum = totals();
    return `<div class="pdf-summary">
      <div class="pdf-summary-row"><span>${copy.subtotal}</span><span class="pdf-summary-value">${amountHtml(sum.subtotal)}</span></div>
      ${state.taxEnabled ? `<div class="pdf-summary-row"><span dir="auto">${escape(state.taxLabel || copy.tax)} (${quantity.format(numeric(state.taxRate))}%)</span><span class="pdf-summary-value">${amountHtml(sum.tax)}</span></div>` : ''}
      <div class="pdf-summary-row pdf-grand"><span>${copy.grand}</span><span class="pdf-summary-value">${amountHtml(sum.grand)}</span></div>
    </div>`;
  }

  function lowerSection(title, tag, number) {
    const section = document.createElement('section');
    section.className = 'pdf-lower';
    section.innerHTML = `<div class="pdf-lower-head"><h3 class="pdf-lower-title">${title}</h3><div class="pdf-lower-tag">${numbered(number)} / ${tag}</div></div>`;
    return section;
  }

  function makePages() {
    const deck = $('renderDeck');
    deck.replaceChildren();
    const copy = COPY[state.language];
    const profile = PROFILES[branch];
    const pages = [];
    const maxRows = Number(state.itemsPerPage) || 9;
    let page;
    let content;
    let rows;

    function addPage() {
      const index = pages.length;
      page = document.createElement('section');
      page.className = `pdf-page ${branch}`;
      page.dir = state.language === 'ar' ? 'rtl' : 'ltr';
      page.lang = state.language;
      page.innerHTML = `<div class="pdf-sheet"><div class="pdf-content">${headerHtml(profile, copy, index)}
        ${!index && state.intro.trim() ? `<div class="pdf-intro" dir="auto">${escape(state.intro.trim())}</div>` : ''}
        </div><footer class="pdf-footer"><span class="pdf-footer-name" dir="ltr">${profile.footer}</span>
        <div class="pdf-footer-right"><span class="pdf-page-number"></span><bdi dir="ltr">CR: ${profile.cr} &nbsp;|&nbsp; VAT: ${profile.vat}</bdi></div></footer></div>`;
      deck.append(page);
      pages.push(page);
      content = page.querySelector('.pdf-content');
      rows = null;
    }

    function fits() {
      const bottom = page.getBoundingClientRect().bottom - Number.parseFloat(getComputedStyle(page).paddingBottom);
      return page.querySelector('.pdf-footer').getBoundingClientRect().bottom <= bottom + 0.5;
    }

    function addTable() {
      content.insertAdjacentHTML('beforeend', tableHtml(copy));
      rows = content.querySelector('tbody');
    }

    function appendBlock(block) {
      content.append(block);
      if (!fits()) {
        block.remove();
        addPage();
        content.append(block);
      }
    }

    addPage();
    addTable();
    state.items.forEach((item, index) => {
      if (rows.rows.length >= maxRows) {
        addPage();
        addTable();
      }
      const row = document.createElement('tr');
      row.innerHTML = rowHtml(item, index, copy);
      rows.append(row);
      if (!fits() && rows.rows.length > 1) {
        row.remove();
        addPage();
        addTable();
        rows.append(row);
      }
    });

    const summary = document.createElement('div');
    summary.innerHTML = summaryHtml(copy);
    appendBlock(summary.firstElementChild);
    const previous = state.previousWork.trim();
    if (previous) {
      const section = lowerSection(copy.previous, copy.experience, 2);
      const paragraph = document.createElement('p');
      paragraph.className = 'pdf-previous-text';
      paragraph.dir = 'auto';
      paragraph.textContent = previous;
      section.append(paragraph);
      appendBlock(section);
    }

    const terms = state.terms.split('\n').map((term) => term.trim()).filter(Boolean);
    const sectionNumber = previous ? 3 : 2;
    let termsSection;
    for (const [index, term] of terms.entries()) {
      const line = document.createElement('div');
      line.className = 'pdf-term';
      line.innerHTML = `<span>${numbered(index + 1)}</span><span dir="auto">${escape(term)}</span>`;
      if (!termsSection) {
        termsSection = lowerSection(copy.terms, copy.conditions, sectionNumber);
        termsSection.append(line);
        appendBlock(termsSection);
      } else {
        termsSection.append(line);
        if (!fits()) {
          line.remove();
          addPage();
          termsSection = lowerSection(copy.terms, copy.conditions, sectionNumber);
          termsSection.append(line);
          content.append(termsSection);
        }
      }
    }

    if (state.showPageNumbers && pages.length > 1) {
      pages.forEach((sheet, index) => {
        sheet.querySelector('.pdf-page-number').textContent = `${copy.page} ${index + 1} / ${pages.length}`;
      });
    }
    return pages;
  }

  function scalePreview() {
    const preview = $('previewPages');
    const width = preview.clientWidth;
    if (!width) return;
    for (const slot of preview.children) {
      const page = slot.firstElementChild;
      const scale = Math.min(1, width / page.offsetWidth);
      slot.style.width = `${page.offsetWidth * scale}px`;
      slot.style.height = `${page.offsetHeight * scale}px`;
      page.style.transform = `scale(${scale})`;
    }
  }

  function renderPreview() {
    if ($('studio').hidden || exporting) return;
    const pages = makePages();
    const fragment = document.createDocumentFragment();
    pages.forEach((page) => {
      const slot = document.createElement('div');
      slot.className = 'preview-slot';
      slot.append(page.cloneNode(true));
      fragment.append(slot);
    });
    $('previewPages').replaceChildren(fragment);
    $('renderDeck').replaceChildren();
    $('pageCount').textContent = pages.length === 1 ? 'صفحة واحدة' : `${pages.length} صفحات`;
    scalePreview();
  }

  function validateQuote() {
    const missingTitle = [...document.querySelectorAll('[data-item=title]')].find((field) => !field.value.trim());
    if (missingTitle) {
      missingTitle.focus();
      notify('اكتب اسم كل صنف قبل حفظ العرض.');
      return false;
    }
    const invalid = $('editor').querySelector('input:invalid');
    if (invalid) {
      if (invalid.closest('details')) invalid.closest('details').open = true;
      invalid.reportValidity();
      invalid.focus();
      notify('راجع تاريخ العرض والكميات والأسعار قبل حفظه.');
      return false;
    }
    return true;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }

  function loadRenderer() {
    if (!renderer) {
      renderer = Promise.all([loadScript('vendor/html2canvas.min.js'), loadScript('vendor/jspdf.umd.min.js')])
        .catch((error) => { renderer = null; throw error; });
    }
    return renderer;
  }

  function filename() {
    return (state.pdfFilename.trim().replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '_').replace(/\.pdf$/i, '') ||
      PROFILES[branch].filename) + '.pdf';
  }

  async function printQuote() {
    if (exporting || !validateQuote()) return;
    await document.fonts.ready;
    logExport('طباعة');
    const previousTitle = document.title;
    const name = filename();
    document.title = name.slice(0, -4);
    try {
      window.print();
    } finally {
      document.title = previousTitle;
    }
  }

  async function downloadQuote() {
    if (exporting || !validateQuote()) return;
    exporting = true;
    $('studio').inert = true;
    $('downloadButton').textContent = 'جاري تجهيز الملف…';
    notify('جاري تجهيز ملف PDF.');
    let needsPrint = false;
    try {
      await Promise.all([loadRenderer(), document.fonts.ready]);
      const pages = makePages();
      await Promise.all(pages.flatMap((page) => [...page.querySelectorAll('img')]).map((img) => img.decode()));
      const pdf = new window.jspdf.jsPDF({ format: 'a4', unit: 'mm', compress: true });
      const width = pdf.internal.pageSize.getWidth();
      const height = pdf.internal.pageSize.getHeight();
      for (const [index, page] of pages.entries()) {
        const canvas = await window.html2canvas(page, { scale: 2.6, backgroundColor: '#fff', logging: false });
        if (index) pdf.addPage();
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.98), 'JPEG', 0, 0, width, height, undefined, 'FAST');
        canvas.width = canvas.height = 1;
      }
      pdf.save(filename());
      if (logExport('PDF')) notify('تم تحميل عرض السعر.');
    } catch (error) {
      console.error('PDF export failed', error);
      needsPrint = true;
      notify('جارٍ فتح نافذة الطباعة لحفظ العرض بصيغة PDF.');
    } finally {
      exporting = false;
      $('studio').inert = false;
      $('downloadButton').textContent = 'تحميل PDF';
      $('renderDeck').replaceChildren();
      renderPreview();
    }
    if (needsPrint) await printQuote();
  }

  function history(kind) {
    const value = read(storageKey(kind), []);
    return Array.isArray(value) ? value : [];
  }

  function addRecord(kind, record, limit) {
    const data = history(kind);
    data.unshift(record);
    const saved = write(storageKey(kind), data.slice(0, limit));
    if (!saved) notify('تعذر حفظ السجل على هذا الجهاز.');
    return saved;
  }

  function saveVersion(note) {
    return addRecord('versions', {
      time: new Date().toISOString(), note, grand: totals().grand, currency: state.currency, state
    }, 30);
  }

  function logExport(kind) {
    const sums = totals();
    const note = state.changeNote.trim() || 'إصدار عرض سعر';
    const saved = addRecord('log', {
      time: new Date().toISOString(), branch: PROFILES[branch].wordmark, kind, note,
      reference: state.quoteRef, language: state.language, items: state.items.length,
      subtotal: sums.subtotal / 100, tax: sums.tax / 100, grand: sums.grand / 100, currency: state.currency
    }, 200);
    return saveVersion(`${kind} · ${note}`) && saved;
  }

  function buildRecords(list, records, currency, buttons) {
    list.replaceChildren();
    if (!records.length) {
      list.textContent = 'لا توجد بيانات محفوظة لهذا الفرع.';
      return;
    }
    records.forEach((record, index) => {
      const element = document.createElement('div');
      element.className = 'record';
      element.innerHTML = `<div><strong>${escape(record.note)}</strong><time>${new Date(record.time).toLocaleString('ar-EG')} · <bdi>${escape(currency(record))}</bdi></time></div>${buttons ?
        `<div class="actions"><button type="button" data-restore="${index}">استعادة</button><button type="button" data-delete="${index}">حذف</button></div>` : ''}`;
      list.append(element);
    });
  }

  function renderVersions() {
    buildRecords($('versionsList'), history('versions'), (record) => money(record.grand, record.currency), true);
  }

  function renderLog() {
    buildRecords($('logList'), history('log'), (record) => `${record.kind} | ${money(cents(record.grand), record.currency)}`);
  }

  function downloadLog() {
    const rows = history('log');
    if (!rows.length) {
      notify('لا توجد عمليات تصدير لهذا الفرع.');
      return;
    }
    const headings = Object.keys(rows[0]);
    const cell = (value) => {
      let text = String(value ?? '');
      if (/^\s*[=+@-]/.test(text)) text = "'" + text;
      return `"${text.replaceAll('"', '""')}"`;
    };
    const csv = [headings.join(','), ...rows.map((row) => headings.map((key) => cell(row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `DIBAJ_${branch.toUpperCase()}_Export_Log.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function resetDraft(example) {
    const message = example ? 'تستعيد بيانات النموذج لهذا الفرع؟' : 'تبدأ عرضًا جديدًا لهذا الفرع؟';
    if (!confirm(message)) return;
    if (!saveVersion(example ? 'قبل استعادة النموذج' : 'قبل بدء عرض جديد')) return;
    state = defaults(example);
    saveDraft();
    bindDraft();
    refresh();
    window.scrollTo({ top: 0 });
  }

  $('loginLogo').src = PROFILES.prime.logo;
  $('loginForm').addEventListener('submit', login);
  $('logout').addEventListener('click', () => {
    try { localStorage.removeItem(sessionKey); } catch {}
    $('studio').hidden = true;
    $('login').hidden = false;
    $('password').focus();
  });
  $('editor').addEventListener('submit', (event) => event.preventDefault());
  $('editor').addEventListener('input', changeField);
  for (const input of document.querySelectorAll('[name="branch"]')) {
    input.addEventListener('change', () => setBranch(input.value));
  }
  $('items').addEventListener('input', editItem);
  $('items').addEventListener('click', changeItems);
  $('addItem').addEventListener('click', () => {
    state.items.push(emptyItem());
    saveDraft();
    renderItems(state.items.length - 1);
    refresh();
  });
  $('previewButton').addEventListener('click', () => $('previewSection').focus());
  $('downloadButton').addEventListener('click', downloadQuote);
  $('printButton').addEventListener('click', printQuote);
  $('newQuote').addEventListener('click', () => resetDraft(false));
  $('restoreExample').addEventListener('click', () => resetDraft(true));
  $('saveVersion').addEventListener('click', () => {
    if (saveVersion(state.changeNote.trim() || 'نسخة محفوظة')) notify('تم حفظ نسخة لهذا الفرع.');
  });
  $('openVersions').addEventListener('click', () => {
    renderVersions();
    $('versionsDialog').showModal();
  });
  $('openLog').addEventListener('click', () => {
    renderLog();
    $('logDialog').showModal();
  });
  $('downloadLog').addEventListener('click', downloadLog);
  $('clearLog').addEventListener('click', () => {
    if (confirm('تمسح سجل التصدير لهذا الفرع؟') && write(storageKey('log'), [])) renderLog();
  });
  $('versionsList').addEventListener('click', (event) => {
    const { restore, delete: deleted } = event.target.dataset;
    const versions = history('versions');
    if (restore !== undefined && versions[restore]) {
      state = { ...defaults(), ...versions[restore].state };
      saveDraft();
      bindDraft();
      refresh();
      $('versionsDialog').close();
      notify('تمت استعادة النسخة.');
    }
    if (deleted !== undefined && confirm('تحذف هذه النسخة؟')) {
      versions.splice(Number(deleted), 1);
      if (write(storageKey('versions'), versions)) renderVersions();
    }
  });
  window.addEventListener('beforeprint', () => {
    if ($('studio').hidden || exporting) return;
    const pages = makePages();
    $('printRoot').replaceChildren(...pages.map((page) => page.cloneNode(true)));
    $('renderDeck').replaceChildren();
  });
  window.addEventListener('afterprint', () => $('printRoot').replaceChildren());
  new ResizeObserver(scalePreview).observe($('previewPages'));
  if (read(sessionKey, 0) === 1) showStudio();
})();
