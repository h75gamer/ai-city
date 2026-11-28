// =====================================================================
//  data.js — ثوابت المدينة: الأماكن، السمات، الوظائف، الأسماء
// =====================================================================
window.AC = window.AC || {};

AC.WORLD_W = 340;
AC.WORLD_H = 220;

AC.PERIODS = ['صباح', 'ظهر', 'مساء', 'ليل'];

AC.TRAITS = {
  ambitious: 'طموح',
  greedy: 'جشع',
  peaceful: 'مسالم',
  rebel: 'متمرد',
  manip: 'متلاعب',
  cautious: 'حذر',
  empathic: 'متعاطف',
  social: 'اجتماعي',
  lazy: 'كسول'
};

AC.CLASSES = {
  poor:   { label: 'فقير',  money: [120, 600] },
  middle: { label: 'متوسط', money: [1500, 4500] },
  rich:   { label: 'غني',   money: [14000, 32000] }
};

// أماكن المدينة: نقاط وقوف السكان (إحداثيات القدم على الخريطة) + خط المشي
AC.PLACES = {
  market:     { name: 'السوق والعمل',      walkY: 66,  spots: [[17, 64], [42, 64], [67, 64], [92, 64], [30, 65], [80, 65]] },
  cafe:       { name: 'المقهى والنادي',    walkY: 66,  spots: [[145, 64], [178, 64], [209, 64], [160, 65], [195, 65], [136, 65]] },
  rich:       { name: 'الحي الغني',        walkY: 66,  spots: [[272, 64], [315, 64], [262, 65], [300, 65], [273, 146], [290, 146], [322, 146]] },
  park:       { name: 'الحديقة',           walkY: 147, spots: [[60, 121], [85, 129], [50, 134], [20, 119], [75, 118], [95, 134]] },
  plaza:      { name: 'الساحة',            walkY: 147, spots: [[150, 128], [200, 128], [176, 139], [160, 101], [192, 101], [142, 112], [210, 112]] },
  middle:     { name: 'الحي المتوسط',      walkY: 218, spots: [[21, 216], [53, 216], [30, 217], [45, 217], [12, 217]] },
  poor:       { name: 'الحي الشعبي',       walkY: 218, spots: [[174, 200], [195, 203], [215, 199], [145, 214], [184, 210]] },
  industrial: { name: 'المنطقة الصناعية',  walkY: 218, spots: [[277, 214], [262, 214], [295, 214], [318, 214], [286, 214]] },
  isolated:   { name: 'المستودع المعزول',  walkY: 218, spots: [[312, 212], [319, 212], [326, 212]] }
};

AC.HOME_BY_CLASS = { poor: 'poor', middle: 'middle', rich: 'rich' };

AC.JOBS = {
  factory: { name: 'عامل مصنع',   place: 'industrial', pay: 95 },
  cafe:    { name: 'موظف مقهى',   place: 'cafe',       pay: 85 },
  shop:    { name: 'بائع في محل', place: 'market',     pay: 125 },
  office:  { name: 'موظف مكتب',   place: 'market',     pay: 190 }
};

AC.JOBS_FOR_CLASS = {
  poor: ['factory', 'factory', 'cafe', 'shop'],
  middle: ['shop', 'office', 'office', 'cafe'],
  rich: ['office']
};

AC.BUSINESS_NAMES = ['بقالة', 'مطعم شاورما', 'محل جوالات', 'مغسلة سيارات', 'بوتيك ملابس', 'مكتب عقار', 'محمصة قهوة', 'متجر إلكترونيات', 'مخبز', 'صالون حلاقة', 'شركة نقل', 'عربة برجر'];

AC.NAMES = {
  m: ['فهد', 'خالد', 'ياسر', 'عادل', 'منصور', 'سعيد', 'ماجد', 'تركي', 'نايف', 'بندر', 'سلطان', 'عبدالله', 'فيصل', 'راكان', 'مشعل', 'عمر', 'يوسف', 'حمد', 'ناصر', 'زياد', 'وليد', 'سامي', 'رامي', 'طلال'],
  f: ['نورة', 'سارة', 'هند', 'ليلى', 'ريم', 'أمل', 'جود', 'لمى', 'دانة', 'شهد', 'منيرة', 'العنود', 'غادة', 'رهف', 'مها', 'أروى', 'هيا', 'لجين', 'وعد', 'بشاير']
};

// أنواع الأحداث في السجل
AC.FEED_TYPES = {
  eco:    { label: 'اقتصادي',      icon: 'ti-coin' },
  social: { label: 'اجتماعي',      icon: 'ti-users' },
  crime:  { label: 'جريمة وصراع',  icon: 'ti-alert-triangle' },
  rel:    { label: 'علاقة',        icon: 'ti-heart-handshake' },
  city:   { label: 'المدينة',      icon: 'ti-building-skyscraper' },
  ai:     { label: 'حوار',         icon: 'ti-message-chatbot' }
};

// تسميات الأفعال (تظهر فوق رأس الساكن وفي ملفه)
AC.ACTION_LABELS = {
  sleep: 'نايم', work: 'يشتغل', seekJob: 'يدور شغل', runBusiness: 'يدير مشروعه', eat: 'ياكل',
  socialize: 'يسولف', relax: 'يرتاح', trade: 'يعقد صفقة', startBusiness: 'يفتح مشروع', lend: 'يساعد',
  askLoan: 'يطلب سلفة', repay: 'يسدد دين', steal: 'يتسلل...', scam: 'يحتال...', blackmail: 'يبتز...',
  kidnap: 'يخطط لخطف...', confront: 'يتهاوش', ally: 'يعقد تحالف', idle: 'يتمشى', jailed: 'محتجز', held: 'مخطوف'
};

AC.ACTION_LABELS_F = {
  sleep: 'نايمة', work: 'تشتغل', seekJob: 'تدور شغل', runBusiness: 'تدير مشروعها', eat: 'تاكل',
  socialize: 'تسولف', relax: 'ترتاح', trade: 'تعقد صفقة', startBusiness: 'تفتح مشروع', lend: 'تساعد',
  askLoan: 'تطلب سلفة', repay: 'تسدد دين', steal: 'تتسلل...', scam: 'تحتال...', blackmail: 'تبتز...',
  kidnap: 'تخطط لخطف...', confront: 'تتهاوش', ally: 'تعقد تحالف', idle: 'تتمشى', jailed: 'محتجزة', held: 'مخطوفة'
};
AC.actionLabel = r => ((r.gender === 'f' ? AC.ACTION_LABELS_F : AC.ACTION_LABELS)[r.action] || '');

// الشخصيات الأولى في المدينة
AC.STARTER_RESIDENTS = [
  { name: 'فهد', gender: 'm', age: 45, cls: 'rich', traits: ['ambitious', 'greedy', 'manip'], business: 'مكتب عقار' },
  { name: 'نورة', gender: 'f', age: 38, cls: 'rich', traits: ['empathic', 'cautious'] },
  { name: 'هند', gender: 'f', age: 33, cls: 'rich', traits: ['social', 'manip'], business: 'بوتيك ملابس' },
  { name: 'خالد', gender: 'm', age: 52, cls: 'middle', traits: ['peaceful', 'empathic'], job: 'shop' },
  { name: 'سارة', gender: 'f', age: 27, cls: 'middle', traits: ['ambitious', 'social'], job: 'office' },
  { name: 'ياسر', gender: 'm', age: 24, cls: 'middle', traits: ['rebel', 'social'], job: 'cafe' },
  { name: 'حمد', gender: 'm', age: 71, cls: 'middle', traits: ['peaceful', 'cautious'] },
  { name: 'ريم', gender: 'f', age: 30, cls: 'middle', traits: ['rebel', 'greedy'], job: 'shop' },
  { name: 'عادل', gender: 'm', age: 34, cls: 'poor', traits: ['greedy', 'manip', 'rebel'] },
  { name: 'منصور', gender: 'm', age: 41, cls: 'poor', traits: ['peaceful', 'lazy'], job: 'factory' },
  { name: 'سعيد', gender: 'm', age: 29, cls: 'poor', traits: ['ambitious', 'cautious'], job: 'factory' },
  { name: 'ليلى', gender: 'f', age: 22, cls: 'poor', traits: ['empathic', 'social'], job: 'cafe' }
];

AC.STARTER_RELATIONS = [
  ['خالد', 'حمد', 55, 70],
  ['ليلى', 'سعيد', 30, 50],
  ['فهد', 'هند', 35, 40],
  ['عادل', 'فهد', -25, 10],
  ['سارة', 'ياسر', 25, 40],
  ['نورة', 'ليلى', 20, 45]
];
