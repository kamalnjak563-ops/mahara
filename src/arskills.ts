// Arabic surface forms for skills we can map with confidence.
// Key = the canonical skill name as it appears in SKILLS (or the lowercase form normSkill returns).
// Rule: only pairs we are sure of. An unsure pair stays unmatched rather than becoming a false positive.
// prep() in match.ts strips diacritics, unifies أإآ→ا, ى→ي, ة→ه, so forms are written naturally here.
export const AR_SKILLS: Record<string, string[]> = {
  // office and design tools
  'Excel': ['اكسل', 'إكسل', 'اكسيل', 'إكسيل', 'الاكسل', 'مايكروسوفت اكسل', 'برنامج اكسل'],
  'Word': ['وورد', 'الوورد', 'مايكروسوفت وورد', 'برنامج وورد'],
  'PowerPoint': ['بوربوينت', 'بور بوينت', 'البوربوينت', 'عروض تقديمية'],
  'Photoshop': ['فوتوشوب', 'الفوتوشوب'],
  'Figma': ['فيجما', 'فيغما'],
  'Canva': ['كانفا', 'كانفاس'],
  'Outlook': ['اوتلوك', 'الأوتلوك', 'اوتلوك'],
  'Google Sheets': ['جوجل شيتس', 'شيتس'],
  // programming
  'Python': ['بايثون', 'البايثون', 'لغة بايثون', 'البرمجة بلغة بايثون'],
  'Java': ['جافا', 'لغة جافا'],
  'JavaScript': ['جافا سكريبت', 'جافاسكريبت'],
  'React': ['رياكت', 'رياكت جي اس'],
  'SQL': ['اس كيو ال', 'لغة اس كيو ال'],
  // finance and accounting
  'Accounting': ['محاسبة', 'المحاسبة', 'محاسب', 'المحاسبة العامة', 'المحاسبة المالية', 'محاسبة مالية'],
  'Financial Reporting': ['التقارير المالية', 'تقارير مالية', 'اعداد التقارير المالية', 'القوائم المالية'],
  'Taxation': ['الضرائب', 'ضرائب', 'الاقرار الضريبي'],
  'Auditing': ['التدقيق', 'تدقيق', 'المراجعة المالية', 'مراجعة مالية'],
  'Budgeting': ['الميزانيات', 'ميزانيات', 'اعداد الموازنات', 'الموازنة'],
  'ERP': ['نظام تخطيط الموارد', 'انظمة ERP'],
  // sales, marketing, customer facing
  'Sales': ['مبيعات', 'المبيعات', 'بيع', 'مندوب مبيعات', 'سيلز'],
  'Field Sales': ['المبيعات الميدانية', 'مبيعات ميدانية'],
  'Direct Sales': ['البيع المباشر', 'بيع مباشر'],
  'Telesales': ['التسويق عبر الهاتف', 'تسويق هاتفي', 'التسيلز'],
  'Telemarketing': ['التسويق الهاتفي'],
  'Negotiation': ['التفاوض', 'تفاوض', 'مهارات التفاوض'],
  'Marketing': ['تسويق', 'التسويق', 'ماركتنج'],
  'Digital Marketing': ['التسويق الرقمي', 'تسويق رقمي', 'التسويق الإلكتروني'],
  'Product Marketing': ['تسويق المنتجات', 'تسويق منتج'],
  'Content Marketing': ['تسويق المحتوى'],
  'Social Media': ['سوشيال ميديا', 'السوشيال ميديا', 'وسائل التواصل الاجتماعي', 'ادارة السوشيال ميديا'],
  'SEO': ['تحسين محركات البحث', 'سيو'],
  'Google Ads': ['إعلانات جوجل', 'اعلانات جوجل', 'جوجل ادز', 'ادووردز'],
  'Content Writing': ['كتابة محتوى', 'كتابة المحتوى'],
  'Copywriting': ['كتابة اعلانات', 'الكوبي رايتنج'],
  'Customer Support': ['خدمة العملاء', 'خدمه العملاء', 'دعم العملاء', 'الكستمر سيرفس', 'خدمة العملاء الهاتفية'],
  'Call Center': ['كول سنتر', 'مركز اتصال', 'مراكز الاتصال', 'الكول سنتر'],
  'CRM': ['إدارة علاقات العملاء', 'ادارة علاقات العملاء', 'نظام CRM', 'سي ار ام'],
  'Retail Sales': ['البيع بالتجزئة', 'بيع بالتجزئة', 'مبيعات التجزئة'],
  'Cashier': ['كاشير', 'الكاشير', 'امناء الصندوق'],
  'Store Management': ['إدارة المتاجر', 'ادارة متجر', 'إدارة الفرع'],
  'Hospitality': ['الضيافة', 'ضيافة', 'الفندقة'],
  'Payment Collection': ['تحصيل المدفوعات', 'التحصيل', 'تحصيل'],
  // people, admin, operations
  'Human Resources': ['الموارد البشرية', 'موارد بشرية', 'اتش ار'],
  'Recruitment': ['التوظيف', 'توظيف', 'استقطاب'],
  'Interviewing': ['المقابلات', 'مقابلات', 'اجراء المقابلات'],
  'HR Policies': ['سياسات الموارد البشرية', 'لوائح الموارد البشرية', 'سياسات العمل'],
  'Administration': ['إدارة المكاتب', 'ادارة مكتبية', 'الشؤون الإدارية', 'العمل الإداري', 'السكرتارية', 'سكرتارية'],
  'Reception': ['الاستقبال', 'استقبال', 'موظف استقبال'],
  'Coordination': ['التنسيق', 'تنسيق', 'منسق'],
  'Planning': ['التخطيط', 'تخطيط'],
  'Team Management': ['إدارة الفريق', 'ادارة فريق', 'قيادة فريق'],
  'Time Management': ['إدارة الوقت', 'ادارة الوقت', 'تنظيم الوقت'],
  'Logistics': ['اللوجستيات', 'لوجستيات', 'الخدمات اللوجستية'],
  'Shipping': ['الشحن', 'شحن', 'التوزيع'],
  'Inventory Management': ['المخزون', 'إدارة المخزون', 'ادارة المخزون', 'الجرد'],
  'Purchasing': ['المشتريات', 'مشتريات', 'الشراء'],
  'Data Entry': ['إدخال البيانات', 'ادخال بيانات', 'تفريغ البيانات'],
  'Data Analysis': ['تحليل البيانات', 'تحليل بيانات'],
  'Problem Solving': ['حل المشكلات', 'حل المشاكل', 'مهارات حل المشكلات'],
  'Teamwork': ['العمل الجماعي', 'عمل جماعي', 'العمل بروح الفريق'],
  'Leadership': ['القيادة', 'قيادة', 'مهارات القيادة'],
  'Communication': ['التواصل', 'تواصل', 'الاتصال', 'مهارات التواصل', 'التواصل الفعال'],
  'Project Management': ['إدارة المشاريع', 'ادارة مشاريع', 'إدارة المشروعات'],
  // trades, health, education, media
  'Maintenance': ['الصيانة', 'صيانة', 'الصيانة الوقائية'],
  'Electrical Work': ['الكهرباء', 'كهرباء', 'الأعمال الكهربائية', 'اعمال كهربائية'],
  'Plumbing': ['السباكة', 'سباكة', 'اعمال السباكة'],
  'Carpentry': ['النجارة', 'نجارة'],
  'HVAC': ['التكييف', 'تكييف', 'اعمال التكييف'],
  'Welding': ['اللحام', 'لحام'],
  'Nursing': ['التمريض', 'تمريض'],
  'First Aid': ['الإسعافات الأولية', 'اسعافات اولية'],
  'Patient Care': ['رعاية المرضى', 'رعاية مرضى'],
  'Teaching': ['التدريس', 'تدريس', 'التعليم'],
  'Translation': ['الترجمة', 'ترجمة'],
  'Photography': ['التصوير', 'تصوير', 'التصوير الفوتوغرافي'],
  'Video Editing': ['المونتاج', 'مونتاج', 'تحرير الفيديو'],
  'Quality Control': ['الجودة', 'جودة', 'ضبط الجودة', 'توكيد الجودة'],
  'Decision Making': ['اتخاذ القرار', 'اتخاذ قرار', 'مهارات اتخاذ القرار'],
  'English': ['الإنجليزية', 'الانجليزية', 'اللغة الإنجليزية', 'انجليزي', 'لغة انجليزية'],
  'Arabic': ['العربية', 'اللغة العربية', 'عربي', 'لغة عربية'],
};

// Find which Arabic skills appear in a CV's text. Whole-token match on a normalised copy,
// tolerant of diacritics, the Arabic definite article and ة/ه and ى/ي spellings.
export function arNorm(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[\u0623\u0625\u0622]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
    .replace(/[^a-z0-9\u0621-\u064a\u0660-\u0669]+/g, ' ')
    .trim();
}
export function arSkillsInText(text: string): string[] {
  const hay = ' ' + arNorm(text) + ' ';
  const out: string[] = [];
  for (const [name, forms] of Object.entries(AR_SKILLS)) {
    const hit = forms.some((f) => {
      const p = arNorm(f);
      if (p.length <= 2) return false;
      return ['', 'و', 'ف', 'ب', 'ل', 'ك'].some((pre) => hay.includes(' ' + pre + p + ' '));
    });
    if (hit) out.push(name);
  }
  return out;
}
