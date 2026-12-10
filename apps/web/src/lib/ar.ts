/**
 * Arabic interface text. The UI is Arabic-only and right-to-left; listing content
 * (titles, descriptions, organisation names) is shown as entered, with dir="auto"
 * so English postings still read correctly.
 */
import type { AcademicYear, ListingType, TrackerStatus } from '@talea/shared';

export const TYPE_LABELS: Record<ListingType, string> = {
  coop: 'تدريب تعاوني',
  gdp: 'برنامج تطوير الخريجين',
};

export const TYPE_SHORT_LABELS: Record<ListingType, string> = {
  coop: 'تعاوني',
  gdp: 'تطوير خريجين',
};

export const STATUS_LABELS: Record<TrackerStatus, string> = {
  saved: 'محفوظ',
  applied: 'تم التقديم',
  interview: 'مقابلة',
  offer: 'عرض وظيفي',
  rejected: 'مرفوض',
};

const CITY_LABELS: Record<string, string> = {
  riyadh: 'الرياض',
  jeddah: 'جدة',
  dammam: 'الدمام',
  khobar: 'الخبر',
  dhahran: 'الظهران',
  makkah: 'مكة المكرمة',
  madinah: 'المدينة المنورة',
  abha: 'أبها',
  tabuk: 'تبوك',
  hail: 'حائل',
  buraidah: 'بريدة',
  jubail: 'الجبيل',
  yanbu: 'ينبع',
  alula: 'العلا',
  neom: 'نيوم',
  qassim: 'القصيم',
};

/** Arabic name for a known city; anything else is shown as stored. */
export function cityLabel(city: string): string {
  return CITY_LABELS[city.trim().toLowerCase()] ?? city;
}

export function yearLabel(year: AcademicYear): string {
  if (year === 'graduate') return 'الخريجون';
  return { 3: 'السنة الثالثة', 4: 'السنة الرابعة', 5: 'السنة الخامسة' }[year];
}

/** Arabic counting for days: 1 يوم، 2 يومان، 3–10 أيام، 11+ يومًا. */
export function daysLabel(days: number): string {
  if (days === 1) return 'يوم واحد';
  if (days === 2) return 'يومين';
  if (days >= 3 && days <= 10) return `${days} أيام`;
  return `${days} يومًا`;
}

export function countLabel(count: number, one: string, two: string, few: string, many: string): string {
  if (count === 0) return `لا ${many}`;
  if (count === 1) return one;
  if (count === 2) return two;
  if (count >= 3 && count <= 10) return `${count} ${few}`;
  return `${count} ${many}`;
}

const FIELD_LABELS: Record<string, string> = {
  title: 'المسمى',
  organisation: 'الجهة',
  type: 'النوع',
  city: 'المدينة',
  description: 'الوصف',
  deadline: 'آخر موعد',
  eligibilityYears: 'السنوات المؤهلة',
};

export function fieldLabel(field: string): string {
  return FIELD_LABELS[field] ?? field;
}

/** Server and validation messages are English; this maps the known ones to Arabic. */
const MESSAGES: Record<string, string> = {
  'Some fields need attention.': 'بعض الحقول تحتاج إلى مراجعة.',
  'Sign in to continue.': 'سجّل الدخول للمتابعة.',
  'You do not have access to this resource.': 'لا تملك صلاحية الوصول إلى هذه الصفحة.',
  'Admin access required.': 'هذه الصفحة للمشرفين فقط.',
  'Email or password is incorrect.': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
  'That listing does not exist.': 'هذه الفرصة غير موجودة.',
  'That listing is not available.': 'هذه الفرصة غير متاحة.',
  'Tracker entry not found.': 'لم يُعثر على هذا العنصر في متابعتك.',
  'Something went wrong on our side.': 'حدث خطأ من جهتنا. حاول مرة أخرى.',
  'Request failed.': 'تعذّر إكمال الطلب.',
  'A listing with the same organisation, title and deadline already exists.':
    'توجد فرصة بنفس الجهة والمسمى وآخر موعد.',
  'Password must be at least 8 characters.': 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.',
  'Password is too long.': 'كلمة المرور طويلة جدًا.',
  'Enter your name.': 'أدخل اسمك.',
  'Enter your password.': 'أدخل كلمة المرور.',
  'That date does not exist.': 'هذا التاريخ غير صحيح.',
  'Title is too short.': 'المسمى قصير جدًا.',
  'Organisation is too short.': 'اسم الجهة قصير جدًا.',
  'City is required.': 'المدينة مطلوبة.',
  'Description needs at least 20 characters.': 'يجب أن يتكون الوصف من 20 حرفًا على الأقل.',
  'Pick at least one eligible year.': 'اختر سنة مؤهلة واحدة على الأقل.',
  'Paste at least 20 characters of listing text.': 'الصق 20 حرفًا على الأقل من نص الفرصة.',
  'Paste at most 8000 characters.': 'الحد الأقصى 8000 حرف.',
  'Invalid email': 'البريد الإلكتروني غير صحيح.',
  Required: 'هذا الحقل مطلوب.',
};

const CODES: Record<string, string> = {
  EMAIL_TAKEN: 'هذا البريد الإلكتروني مسجّل مسبقًا.',
  ALREADY_TRACKED: 'هذه الفرصة موجودة في متابعتك.',
  INVALID_TRANSITION: 'لا يمكن نقل الطلب إلى هذه المرحلة مباشرة.',
  SAME_STATUS: 'الطلب في هذه المرحلة بالفعل.',
  DUPLICATE_LISTING: 'توجد فرصة بنفس الجهة والمسمى وآخر موعد.',
  UNAUTHENTICATED: 'سجّل الدخول للمتابعة.',
  FORBIDDEN: 'لا تملك صلاحية الوصول إلى هذه الصفحة.',
  INTERNAL: 'حدث خطأ من جهتنا. حاول مرة أخرى.',
};

export function translateMessage(message: string, code?: string): string {
  if (MESSAGES[message]) return MESSAGES[message]!;
  if (code && CODES[code]) return CODES[code]!;
  if (/^String must contain at least/i.test(message)) return 'القيمة قصيرة جدًا.';
  if (/^String must contain at most/i.test(message)) return 'القيمة طويلة جدًا.';
  if (/^[؀-ۿ]/.test(message)) return message;
  return message;
}

/** Arabic text, Gregorian calendar, Western digits — matches the reference design. */
export function formatDate(iso: string | null): string {
  if (!iso) return 'غير محدد — التسجيل مفتوح';
  return new Date(iso).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
