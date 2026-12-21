'use strict';

const termsEn = [
  'A 50% advance payment shall be transferred upon contract award and confirmation.',
  'Delivery period: 60 days from the date of confirmation.',
  'We are committed to supplying the required specifications at the highest quality level, fully matching the previously approved samples.'
].join('\n');
const termsAr = [
  'تُحوّل دفعة مقدمة بنسبة 50% عند ترسية العقد وتأكيده.',
  'مدة التوريد: 60 يومًا من تاريخ التأكيد.',
  'نلتزم بتوريد المواصفات المطلوبة بأعلى جودة وبما يطابق العينات المعتمدة سابقًا.'
].join('\n');

const PROFILES = {
  prime: {
    label: 'ديباج برايم',
    name: 'DIBAJ PRIME COMPANY LTD.',
    wordmark: 'DIBAJ PRIME',
    footer: 'DIBAJ / PRIME',
    logo: DIBAJ_LOGOS.prime,
    city: 'جدة',
    vat: '315184041800003',
    cr: '7055641943',
    address: ['6565 Al Haj, As Safa District', 'Jeddah 23453‐4404, Saudi Arabia', 'Short Address: JDSB6565'],
    phone: '+966 56 395 2605',
    issuedDate: '2026-12-05',
    previousWork: { en: '', ar: '' },
    filename: 'DIBAJ_PRIME_Quotation'
  },
  ronaq: {
    label: 'ديباج رونق',
    name: 'DIBAJ RONAQ',
    wordmark: 'DIBAJ RONAQ',
    footer: 'DIBAJ / RONAQ',
    logo: DIBAJ_LOGOS.ronaq,
    city: 'الرياض',
    vat: '300260796300003',
    cr: '7015237436',
    address: ['6232 Western Ring Road - Exit 26', 'Shubra District, Riyadh 12989', 'Saudi Arabia'],
    phone: '+966 56 395 2605 / +966 56 566 6634',
    issuedDate: '2026-10-21',
    previousWork: {
      en: 'Previous work references for the new legal entity require confirmation before this quotation is issued.',
      ar: 'تتطلب مراجع الأعمال السابقة للكيان القانوني الجديد تأكيدًا قبل إصدار عرض السعر هذا.'
    },
    filename: 'DIBAJ_RONAQ_Quotation'
  }
};

const SAMPLE_ITEMS = [
  { title: 'واقي مرتبة', details: 'Size: 90 × 190 cm', qty: 10000, price: 17.50 },
  { title: 'شرشف سنجل مقلم 3 سم', details: 'Size: 180 × 280 cm', qty: 16000, price: 22.50 },
  { title: 'كيس لحاف سنجل مقلم', details: 'Size: 170 × 240 cm', qty: 16000, price: 38 },
  { title: 'كيس مخدة مقلم', details: 'Size: 55 × 75 cm', qty: 32000, price: 5 },
  { title: 'واقي مخدة', details: 'Size: 52 × 72 cm', qty: 10000, price: 4.75 },
  { title: 'منشفة كبيرة', details: 'Size: 70 × 140 cm | Weight: 600 g | 100% Egyptian Cotton', qty: 16000, price: 16.25 },
  { title: 'منشفة وسط', details: 'Size: 50 × 70 cm | Weight: 300 g | 100% Egyptian Cotton', qty: 16000, price: 8.25 },
  { title: 'دواسة أرضية', details: 'Size: 50 × 70 cm | Weight: 300 g | 100% Egyptian Cotton', qty: 16000, price: 8.25 },
  { title: 'لحاف سنجل مور سوفت', details: '', qty: 10000, price: 23 }
];

const COPY = {
  en: {
    quotation: 'Quotation', title: 'Product Quotation', date: 'ISSUE DATE', recipient: 'PREPARED FOR',
    registration: 'COMPANY REGISTRATION', address: 'BUSINESS ADDRESS', contact: 'CONTACT',
    schedule: 'PRODUCT SCHEDULE', item: 'ITEM / DESCRIPTION', quantity: 'QUANTITY',
    price: 'UNIT PRICE', amount: 'LINE AMOUNT', subtotal: 'Subtotal', tax: 'VAT', grand: 'GRAND TOTAL',
    previous: 'Previous Work', experience: 'EXPERIENCE', terms: 'Supply Contract Terms',
    conditions: 'COMMERCIAL CONDITIONS', pieces: 'pcs', page: 'Page', continued: 'Continued',
    fabric: 'Fabric: 3 cm stripe | 250 TC | 50% Cotton / 50% Polyester', standardTerms: termsEn
  },
  ar: {
    quotation: 'عرض سعر', title: 'عرض أسعار المنتجات', date: 'تاريخ الإصدار', recipient: 'مقدم إلى',
    registration: 'بيانات التسجيل', address: 'عنوان الشركة', contact: 'التواصل',
    schedule: 'جدول المنتجات', item: 'الصنف / الوصف', quantity: 'الكمية',
    price: 'سعر الوحدة', amount: 'الإجمالي', subtotal: 'المجموع', tax: 'ضريبة القيمة المضافة', grand: 'الإجمالي النهائي',
    previous: 'الأعمال السابقة', experience: 'الخبرة', terms: 'شروط التوريد',
    conditions: 'الشروط التجارية', pieces: 'قطعة', page: 'صفحة', continued: 'تابع',
    fabric: 'القماش: مقلم 3 سم | 250 TC | 50% قطن / 50% بوليستر', standardTerms: termsAr
  }
};
