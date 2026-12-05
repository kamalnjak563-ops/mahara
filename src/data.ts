// Seed data. Everything here is DEMO data. Swap `store.ts` for an API client to go live.
export type Bi = { en: string; ar: string };
const b = (en: string, ar: string): Bi => ({ en, ar });

export const SKILLS = [
  'React', 'TypeScript', 'JavaScript', 'CSS', 'Testing', 'Git', 'Node.js', 'PostgreSQL',
  'REST APIs', 'Docker', 'AWS', 'Kubernetes', 'CI/CD', 'Linux', 'Python', 'Machine Learning',
  'TensorFlow', 'SQL', 'Statistics', 'Excel', 'Power BI', 'Figma', 'UX Research', 'Prototyping',
  'Design Systems', 'User Testing', 'SEO', 'Google Ads', 'Content Marketing', 'Analytics', 'Social Media', 'Accounting',
  'Financial Reporting', 'ERP', 'Taxation', 'Recruitment', 'Interviewing', 'HR Policies', 'Communication', 'Customer Support',
  'CRM', 'Problem Solving', 'Flutter', 'Dart', 'Firebase', 'Sales', 'Negotiation', 'Content Writing',
  'Arabic/English', 'Project Management', 'Leadership', 'Teamwork', 'Canva', 'Outlook', 'Google Sheets', 'Marketing',
  'Digital Marketing', 'Product Marketing', 'Human Resources', 'Data Analysis', 'Data Entry', 'Inventory Management', 'Purchasing', 'Logistics',
  'Shipping', 'Retail Sales', 'Cashier', 'Hospitality', 'Teaching', 'Nursing', 'First Aid', 'Patient Care',
  'Maintenance', 'Electrical Work', 'Plumbing', 'Carpentry', 'HVAC', 'Welding', 'Call Center', 'Time Management',
  'Administration', 'Reception', 'Coordination', 'Planning', 'Team Management', 'Translation', 'Photography', 'Video Editing',
  'Auditing', 'Budgeting', 'Field Sales', 'Direct Sales', 'Telesales', 'Telemarketing', 'Copywriting', 'Store Management',
  'Payment Collection', 'Word', 'PowerPoint', 'Photoshop', 'English', 'Arabic', 'Quality Control', 'Decision Making',
];

export const CITIES: Record<string, Bi> = {
  Cairo: b('Cairo', 'القاهرة'), Giza: b('Giza', 'الجيزة'), Alexandria: b('Alexandria', 'الإسكندرية'),
  Remote: b('Remote', 'عن بُعد'), Riyadh: b('Riyadh', 'الرياض'), Dubai: b('Dubai', 'دبي'),
};
export const TYPES: Record<string, Bi> = {
  full: b('Full-time', 'دوام كامل'), part: b('Part-time', 'دوام جزئي'), contract: b('Contract', 'عقد'), intern: b('Internship', 'تدريب'),
};
export const MODES: Record<string, Bi> = { onsite: b('On-site', 'من المكتب'), hybrid: b('Hybrid', 'هجين'), remote: b('Remote', 'عن بُعد') };
export const STAGES = ['applied', 'reviewing', 'shortlisted', 'interview', 'offer', 'rejected'] as const;
export const STAGE_LABEL: Record<string, Bi> = {
  applied: b('Applied', 'تم التقديم'), reviewing: b('In review', 'قيد المراجعة'), shortlisted: b('Shortlisted', 'في القائمة المختصرة'),
  interview: b('Interview', 'مقابلة'), offer: b('Offer', 'عرض وظيفي'), rejected: b('Not selected', 'لم يتم الاختيار'),
};

export const SEED_COMPANIES = [
  { id: 'co1', ownerId: 'e1', name: 'Nova Pay', industry: b('Fintech', 'التكنولوجيا المالية'), size: '120-250', city: 'Cairo', about: b('A payments startup building wallets and merchant tools for Egypt.', 'شركة ناشئة في المدفوعات بتبني محافظ وأدوات للتجار في مصر.'), website: 'novapay.example', verified: true, type: 'company', hue: 220 },
  { id: 'co2', ownerId: 'e2', name: 'Delta Retail', industry: b('Retail', 'التجزئة'), size: '500+', city: 'Alexandria', about: b('Regional retail chain with 40 branches.', 'سلسلة تجزئة إقليمية بـ٤٠ فرع.'), website: 'deltaretail.example', verified: true, type: 'company', hue: 160 },
  { id: 'co3', ownerId: 'e3', name: 'Pixel Lane', industry: b('Design studio', 'استوديو تصميم'), size: '20-50', city: 'Remote', about: b('Remote-first product design studio.', 'استوديو تصميم منتجات بيشتغل عن بُعد بالكامل.'), website: 'pixellane.example', verified: false, type: 'company', hue: 280 },
  { id: 'co4', ownerId: 'e4', name: 'Nile Brands', industry: b('Marketing', 'التسويق'), size: '50-120', city: 'Cairo', about: b('Full-service marketing agency.', 'وكالة تسويق متكاملة.'), website: 'nilebrands.example', verified: true, type: 'company', hue: 30 },
  { id: 'co5', ownerId: 'e5', name: 'Cloudly', industry: b('Cloud software', 'برمجيات سحابية'), size: '50-120', city: 'Cairo', about: b('B2B cloud tools for small businesses.', 'أدوات سحابية للشركات الصغيرة.'), website: 'cloudly.example', verified: true, type: 'company', hue: 200 },
  { id: 'co6', ownerId: 'e6', name: 'Sahab AI', industry: b('Artificial intelligence', 'الذكاء الاصطناعي'), size: '20-50', city: 'Cairo', about: b('Applied machine learning lab.', 'معمل تعلّم آلة تطبيقي.'), website: 'sahab.example', verified: false, type: 'company', hue: 250 },
  { id: 'co7', ownerId: 'e7', name: 'Kemet Apps', industry: b('Mobile apps', 'تطبيقات الموبايل'), size: '20-50', city: 'Cairo', about: b('Mobile app studio.', 'استوديو تطبيقات موبايل.'), website: 'kemetapps.example', verified: true, type: 'company', hue: 340 },
  { id: 'co8', ownerId: 'e8', name: 'Al Amal Group', industry: b('Trading', 'التجارة'), size: '250-500', city: 'Giza', about: b('Family-owned trading group.', 'مجموعة تجارية عائلية.'), website: 'alamal.example', verified: true, type: 'company', hue: 100 },
  { id: 'co9', ownerId: 'e9', name: 'Mena Talent Co', industry: b('Staffing', 'التوظيف'), size: '20-50', city: 'Cairo', about: b('Independent recruiter placing mid-level talent.', 'مسؤول توظيف مستقل بيرشّح كفاءات متوسطة المستوى.'), website: 'menatalent.example', verified: false, type: 'individual', hue: 190 },
];

const J = (id: string, co: string, title: Bi, city: string, mode: string, type: string, minYears: number, smin: number, smax: number, skills: string[], desc: Bi, days: number, extra: Partial<any> = {}) =>
  ({ id, companyId: co, title, city, mode, type, minYears, salaryMin: smin, salaryMax: smax, skills, desc, postedDaysAgo: days, status: 'open', ...extra });

export const SEED_JOBS = [
  J('j1', 'co1', b('Senior Frontend Engineer', 'مهندس واجهات أمامية أول'), 'Cairo', 'hybrid', 'full', 3, 35000, 55000, ['React', 'TypeScript', 'CSS', 'Testing', 'Git'], b('Own the web experience of our merchant dashboard. You will build fast, accessible interfaces and work closely with design and backend teams.', 'هتكون مسؤول عن تجربة الويب في لوحة التجار. هتبني واجهات سريعة وسهلة الاستخدام وتشتغل مع فريق التصميم والباك إند.'), 2, { featured: true }),
  J('j2', 'co2', b('Data Analyst', 'محلل بيانات'), 'Alexandria', 'onsite', 'full', 2, 18000, 28000, ['SQL', 'Excel', 'Power BI', 'Python', 'Statistics'], b('Turn sales and inventory data into weekly insights for branch managers and the leadership team.', 'تحويل بيانات المبيعات والمخزون لتقارير أسبوعية لمديري الفروع والإدارة.'), 4, { featured: true }),
  J('j3', 'co3', b('Product Designer', 'مصمم منتجات'), 'Remote', 'remote', 'full', 3, 30000, 45000, ['Figma', 'UX Research', 'Prototyping', 'Design Systems', 'User Testing'], b('Design end-to-end flows for fintech and health clients, from research to polished prototypes.', 'تصميم رحلات كاملة لعملاء في الفينتك والصحة، من البحث لحد النماذج النهائية.'), 1, { featured: true }),
  J('j4', 'co4', b('Digital Marketing Specialist', 'أخصائي تسويق رقمي'), 'Cairo', 'onsite', 'full', 2, 15000, 24000, ['SEO', 'Google Ads', 'Content Marketing', 'Analytics', 'Social Media'], b('Plan and run paid and organic campaigns for retail and FMCG brands.', 'تخطيط وتنفيذ حملات مدفوعة وعضوية لعلامات تجزئة وسلع استهلاكية.'), 5),
  J('j5', 'co1', b('Backend Engineer (Node.js)', 'مهندس باك إند (Node.js)'), 'Remote', 'remote', 'full', 3, 40000, 60000, ['Node.js', 'PostgreSQL', 'REST APIs', 'Docker', 'AWS'], b('Build the payment APIs behind our wallet. Reliability and clean design matter more than speed of delivery.', 'بناء واجهات الدفع اللي بتشغّل المحفظة. الاعتمادية والتصميم النضيف أهم من سرعة التسليم.'), 3, { featured: true }),
  J('j6', 'co8', b('Accountant', 'محاسب'), 'Giza', 'onsite', 'full', 2, 14000, 20000, ['Accounting', 'Excel', 'Financial Reporting', 'ERP', 'Taxation'], b('Handle monthly closing, tax filings and reporting for two group companies.', 'إقفال شهري وإقرارات ضريبية وتقارير لشركتين في المجموعة.'), 7),
  J('j7', 'co9', b('HR Specialist', 'أخصائي موارد بشرية'), 'Cairo', 'hybrid', 'full', 2, 16000, 24000, ['Recruitment', 'Interviewing', 'HR Policies', 'Excel', 'Communication'], b('Run end-to-end hiring for client companies and keep candidates informed at every step.', 'إدارة التوظيف كامل لشركات العملاء وإبقاء المرشحين على اطلاع في كل خطوة.'), 6),
  J('j8', 'co5', b('Customer Success Manager', 'مدير نجاح العملاء'), 'Cairo', 'hybrid', 'full', 3, 25000, 38000, ['Customer Support', 'CRM', 'Communication', 'Problem Solving', 'Arabic/English'], b('Be the main contact for our small business customers. Onboard them, solve problems, grow accounts.', 'هتكون نقطة التواصل الأساسية مع عملائنا من الشركات الصغيرة: تعريفهم بالمنتج وحل مشاكلهم وتنمية حساباتهم.'), 8),
  J('j9', 'co7', b('Mobile Developer (Flutter)', 'مطور موبايل (Flutter)'), 'Cairo', 'hybrid', 'full', 2, 28000, 42000, ['Flutter', 'Dart', 'REST APIs', 'Firebase', 'Git'], b('Ship consumer apps used by hundreds of thousands of people across the region.', 'إطلاق تطبيقات للمستهلكين بيستخدمها مئات الآلاف في المنطقة.'), 2),
  J('j10', 'co2', b('Sales Executive', 'مسؤول مبيعات'), 'Giza', 'onsite', 'full', 1, 12000, 20000, ['Sales', 'Negotiation', 'CRM', 'Communication', 'Arabic/English'], b('Sell to corporate customers and manage your own pipeline. Commission on top of salary.', 'بيع لعملاء الشركات وإدارة خط المبيعات الخاص بيك. عمولة فوق المرتب.'), 9),
  J('j11', 'co5', b('DevOps Engineer', 'مهندس DevOps'), 'Remote', 'remote', 'full', 4, 50000, 75000, ['Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Linux'], b('Run and improve the infrastructure behind our SaaS platform. On-call rotation shared across the team.', 'تشغيل وتحسين البنية التحتية لمنصتنا. مناوبات الطوارئ موزعة على الفريق.'), 10),
  J('j12', 'co6', b('Machine Learning Engineer', 'مهندس تعلّم آلة'), 'Cairo', 'hybrid', 'full', 3, 45000, 70000, ['Python', 'Machine Learning', 'TensorFlow', 'SQL', 'Statistics'], b('Train and ship ranking and forecasting models used in customer products.', 'تدريب وإطلاق نماذج ترتيب وتنبؤ بتُستخدم في منتجات العملاء.'), 3, { featured: true }),
  J('j13', 'co4', b('Junior Content Writer', 'كاتب محتوى مبتدئ'), 'Remote', 'remote', 'part', 0, 8000, 12000, ['Content Writing', 'SEO', 'Arabic/English', 'Social Media'], b('Write Arabic and English posts, blogs and ad copy under an editor.', 'كتابة بوستات ومدونات ونصوص إعلانية بالعربي والإنجليزي تحت إشراف محرر.'), 1),
  J('j14', 'co3', b('UX Research Intern', 'متدرب أبحاث تجربة المستخدم'), 'Remote', 'remote', 'intern', 0, 5000, 7000, ['UX Research', 'User Testing', 'Communication', 'Figma'], b('Support interviews and usability tests. Great first step into product design.', 'دعم المقابلات واختبارات الاستخدام. بداية ممتازة في تصميم المنتجات.'), 2),
];

const C = (id: string, en: string, ar: string, head: Bi, title: string, city: string, years: number, skills: string[], salary: number, mode: string, type: string, edu: [string, string, string][], exp: [string, string, string, string][], about: Bi) => ({
  id, name: b(en, ar), headline: head, title, city, years, skills, salary, mode, type, about, cvName: `${en.split(' ')[0]}_CV.pdf`, photo: '',
  education: edu.map(([degree, school, year]) => ({ degree, school, year })),
  experience: exp.map(([role, company, period, desc]) => ({ role, company, period, desc })),
  openToWork: true,
});

export const SEED_CANDIDATES = [
  C('s1', 'Ahmed Samir', 'أحمد سمير', b('Frontend developer who cares about clean UI', 'مطور واجهات أمامية مهتم بالواجهات النضيفة'), 'Frontend Developer', 'Cairo', 3, ['React', 'JavaScript', 'CSS', 'Git', 'Testing'], 38000, 'hybrid', 'full', [['B.Sc. Computer Science', 'Ain Shams University', '2021']], [['Frontend Developer', 'Orbit Labs', '2022 - now', 'Built a booking dashboard used by 30 clinics.'], ['Junior Developer', 'WebWorks', '2021 - 2022', 'Maintained client websites.']], b('Three years building React apps. Looking for a product team.', 'تلات سنين في بناء تطبيقات React. بدور على فريق منتج.')),
  C('s2', 'Mariam Hassan', 'مريم حسن', b('Data analyst turning numbers into decisions', 'محللة بيانات بتحوّل الأرقام لقرارات'), 'Data Analyst', 'Alexandria', 2, ['SQL', 'Excel', 'Power BI', 'Statistics'], 22000, 'onsite', 'full', [['B.Com. Statistics', 'Alexandria University', '2022']], [['Data Analyst', 'Seagate Foods', '2022 - now', 'Weekly sales reports in Power BI for 12 regions.']], b('Comfortable with SQL and dashboards, learning Python.', 'مرتاحة مع SQL واللوحات، وبتعلّم Python.')),
  C('s3', 'Omar Khaled', 'عمر خالد', b('Product designer, research-driven', 'مصمم منتجات بيعتمد على البحث'), 'Product Designer', 'Remote', 4, ['Figma', 'UX Research', 'Prototyping', 'Design Systems', 'User Testing'], 36000, 'remote', 'full', [['B.A. Applied Arts', 'Helwan University', '2020']], [['Product Designer', 'Studio Zero', '2021 - now', 'Led the design system for a banking app.'], ['UI Designer', 'Freelance', '2020 - 2021', 'Websites and mobile UI.']], b('Four years designing fintech products.', 'أربع سنين بصمم منتجات فينتك.')),
  C('s4', 'Nour Ibrahim', 'نور إبراهيم', b('Marketer with a performance mindset', 'مسوّقة بعقلية الأداء'), 'Digital Marketer', 'Cairo', 3, ['SEO', 'Google Ads', 'Analytics', 'Social Media', 'Content Writing'], 20000, 'onsite', 'full', [['B.A. Mass Communication', 'Cairo University', '2021']], [['Marketing Specialist', 'Brightside Agency', '2021 - now', 'Grew organic traffic 2.4x for an e-commerce client.']], b('I run campaigns and report on what worked.', 'بشغّل حملات وبعمل تقارير عن اللي نجح.')),
  C('s5', 'Youssef Adel', 'يوسف عادل', b('Backend engineer, APIs and databases', 'مهندس باك إند، واجهات برمجية وقواعد بيانات'), 'Backend Engineer', 'Remote', 4, ['Node.js', 'PostgreSQL', 'REST APIs', 'Docker', 'Git', 'TypeScript'], 52000, 'remote', 'full', [['B.Sc. Computer Engineering', 'Cairo University', '2020']], [['Backend Engineer', 'FinEdge', '2021 - now', 'Designed ledger services handling 1M transactions a day.']], b('Reliability first. Open to remote roles.', 'الاعتمادية أولاً. مفتوح لوظائف عن بُعد.')),
  C('s6', 'Salma Mostafa', 'سلمى مصطفى', b('Accountant, month-end and tax', 'محاسبة، إقفال شهري وضرائب'), 'Accountant', 'Giza', 3, ['Accounting', 'Excel', 'Financial Reporting', 'Taxation'], 16000, 'onsite', 'full', [['B.Com. Accounting', 'Cairo University', '2020']], [['Accountant', 'Mansour Trading', '2020 - now', 'Monthly closing and VAT filings.']], b('Detail oriented, ERP experience in progress.', 'دقيقة في التفاصيل، وبكمّل خبرتي في ERP.')),
  C('s7', 'Karim Fathy', 'كريم فتحي', b('ML engineer, forecasting and ranking', 'مهندس تعلّم آلة، تنبؤ وترتيب'), 'Machine Learning Engineer', 'Cairo', 3, ['Python', 'Machine Learning', 'TensorFlow', 'SQL', 'Statistics'], 55000, 'hybrid', 'full', [['M.Sc. Data Science', 'AUC', '2021']], [['ML Engineer', 'Datafold', '2021 - now', 'Shipped a demand forecast that cut stock-outs by 18%.']], b('Practical machine learning for real products.', 'تعلّم آلة عملي لمنتجات حقيقية.')),
  C('s8', 'Hana Tarek', 'هنا طارق', b('Customer success with a calm voice', 'نجاح عملاء بصوت هادي'), 'Customer Success', 'Cairo', 3, ['Customer Support', 'CRM', 'Communication', 'Problem Solving', 'Arabic/English'], 24000, 'hybrid', 'full', [['B.A. English Literature', 'Ain Shams University', '2020']], [['Customer Success Specialist', 'Zaki Software', '2020 - now', 'Kept 94% of accounts renewing.']], b('I like turning upset customers into advocates.', 'بحب أحوّل العميل الزعلان لمدافع عنّا.')),
  C('s9', 'Mostafa Gaber', 'مصطفى جابر', b('Flutter developer', 'مطور Flutter'), 'Mobile Developer', 'Cairo', 2, ['Flutter', 'Dart', 'Firebase', 'Git', 'REST APIs'], 30000, 'hybrid', 'full', [['B.Sc. Information Systems', 'Mansoura University', '2022']], [['Flutter Developer', 'AppNest', '2022 - now', 'Two apps on the App Store and Google Play.']], b('Mobile apps people use every day.', 'تطبيقات موبايل الناس بتستخدمها كل يوم.')),
  C('s10', 'Laila Sherif', 'ليلى شريف', b('Recent graduate, writing and social media', 'خريجة جديدة، كتابة وسوشيال ميديا'), 'Content Writer', 'Remote', 0, ['Content Writing', 'Social Media', 'Arabic/English', 'SEO'], 9000, 'remote', 'part', [['B.A. Media', 'MSA University', '2026']], [], b('Looking for a first role and happy to learn.', 'بدور على أول وظيفة ومستعدة أتعلم.')),
];

export const SEED_TESTIMONIALS = [
  { name: b('Rana, Product Designer', 'رنا، مصممة منتجات'), text: b('The match explanation told me exactly which skill to add. Two weeks later I had an interview.', 'شرح التوافق قالي بالظبط أضيف أنهي مهارة. بعد أسبوعين جالي ميعاد مقابلة.') },
  { name: b('Tamer, Hiring Manager', 'تامر، مدير توظيف'), text: b('We shortlisted from a ranked list instead of 200 CVs. The reasons made it easy to explain to the team.', 'اخترنا من قايمة مرتبة بدل ٢٠٠ سيرة ذاتية. الأسباب سهّلت الشرح للفريق.') },
  { name: b('Dina, Fresh graduate', 'دينا، خريجة جديدة'), text: b('The CV tips were practical and simple. I finally knew what to fix.', 'نصايح السيرة الذاتية كانت عملية وبسيطة. عرفت أصلّح إيه.') },
];
