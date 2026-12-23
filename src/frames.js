// Frame catalog. Visuals live in style.css (.frame-<id>). Unlock rules for missions are enforced in supabase/frames.sql.
export const FRAMES = [
  { id: 'basic', name: 'الذهبي الكلاسيكي', rarity: 'شائع', how: 'متاح للجميع' },
  { id: 'neon', name: 'نيون', rarity: 'نادر', how: 'اعتمد إنجازك الأول' },
  { id: 'fire', name: 'اللهب', rarity: 'نادر', how: 'احصل على 3 إنجازات معتمدة' },
  { id: 'emerald', name: 'الزمرد', rarity: 'نادر', how: 'أكمل أول تحدٍّ معتمد' },
  { id: 'ice', name: 'الجليد', rarity: 'ملحمي', how: 'أكمل 3 تحديات معتمدة' },
  { id: 'galaxy', name: 'المجرة', rarity: 'ملحمي', how: 'اوصل إلى المستوى 3 (1000 XP)' },
  { id: 'royal', name: 'الملكي', rarity: 'ملحمي', how: 'متوسط درجاتك 90% أو أكثر (3 درجات على الأقل)' },
  { id: 'rainbow', name: 'قوس قزح', rarity: 'أسطوري', how: 'اجمع 3000 XP' },
  { id: 'sunset', name: 'الغروب', rarity: 'نادر', how: 'احصل على إنجازين معتمدين' },
  { id: 'ocean', name: 'المحيط', rarity: 'نادر', how: 'أكمل تحدّيين معتمدين' },
  { id: 'lightning', name: 'البرق', rarity: 'ملحمي', how: 'احصل على 5 إنجازات معتمدة' },
  { id: 'shadow', name: 'الظل', rarity: 'ملحمي', how: 'سجّل 8 درجات أو أكثر' },
  { id: 'diamond', name: 'الألماس', rarity: 'ملحمي', how: 'اجمع 2000 XP' },
  { id: 'phoenix', name: 'العنقاء', rarity: 'أسطوري', how: '5000 XP و10 إنجازات معتمدة' },
  { id: 'cyber', name: 'السايبر', rarity: 'ملحمي', how: 'اشتره من المتجر', shop: true },
  { id: 'storm', name: 'العاصفة', rarity: 'ملحمي', how: 'اشتره من المتجر', shop: true },
  { id: 'dragon', name: 'التنين', rarity: 'أسطوري', how: 'اشتره من المتجر', shop: true },
  { id: 'void', name: 'الفراغ', rarity: 'أسطوري', how: 'اشتره من المتجر', shop: true },
  { id: 'angel', name: 'الملاك', rarity: 'أسطوري', how: 'اشتره من المتجر', shop: true },
  { id: 'samurai', name: 'الساموراي', rarity: 'أسطوري', how: 'اشتره من المتجر', shop: true },
  { id: 'quantum', name: 'الكمّ', rarity: 'أسطوري', how: 'اشتره من المتجر', shop: true },
  { id: 'champion', name: 'بطل المنصة', rarity: 'خاص', how: 'يظهر تلقائيًا لصاحب المركز الأول', special: true },
  { id: 'admin', name: 'مدير المنصة', rarity: 'خاص', how: 'مخصص لمدير المنصة', special: true },
];
export const GRANTABLE = FRAMES.filter(f => !f.special && f.id !== 'basic');
export const frameName = id => FRAMES.find(f => f.id === id)?.name || id;

export const MISSIONS = [
  { frame: 'neon', title: 'الخطوة الأولى', desc: 'إنجاز واحد معتمد', goal: 1, cur: s => s.achievements },
  { frame: 'fire', title: 'متوهّج', desc: '3 إنجازات معتمدة', goal: 3, cur: s => s.achievements },
  { frame: 'emerald', title: 'متحدٍّ', desc: 'تحدٍّ واحد معتمد', goal: 1, cur: s => s.challenges },
  { frame: 'ice', title: 'بارد الأعصاب', desc: '3 تحديات معتمدة', goal: 3, cur: s => s.challenges },
  { frame: 'galaxy', title: 'رحّالة المجرة', desc: '1000 XP', goal: 1000, cur: s => s.xp },
  { frame: 'royal', title: 'تاج التفوق', desc: 'متوسط 90% في 3 درجات', goal: 3, cur: s => (s.avg >= 90 ? s.gradeCount : Math.min(s.gradeCount, 2)) },
  { frame: 'rainbow', title: 'الأسطورة', desc: '3000 XP', goal: 3000, cur: s => s.xp },
  { frame: 'sunset', title: 'شعاع الغروب', desc: 'إنجازان معتمدان', goal: 2, cur: s => s.achievements },
  { frame: 'ocean', title: 'غوّاص التحديات', desc: 'تحدّيان معتمدان', goal: 2, cur: s => s.challenges },
  { frame: 'lightning', title: 'سريع كالبرق', desc: '5 إنجازات معتمدة', goal: 5, cur: s => s.achievements },
  { frame: 'shadow', title: 'المثابر الصامت', desc: '8 درجات مسجلة', goal: 8, cur: s => s.gradeCount },
  { frame: 'diamond', title: 'صلابة الألماس', desc: '2000 XP', goal: 2000, cur: s => s.xp },
  { frame: 'phoenix', title: 'انبعاث العنقاء', desc: '5000 XP و10 إنجازات', goal: 5000, cur: s => (s.achievements >= 10 ? s.xp : Math.min(s.xp, 4999)) },
];

export const effectiveFrame = (user, isTop) => (user?.role === 'admin' ? (user.equippedFrame && user.equippedFrame !== 'basic' ? user.equippedFrame : 'admin') : isTop ? 'champion' : user?.equippedFrame || 'basic');
