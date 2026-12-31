import React from 'react';
import { Award, ChartNoAxesColumn, Crown, FileBadge, GraduationCap, House, Settings, Trophy, ClipboardList, FileText, CalendarDays, Megaphone, Library, Target, Activity, ShoppingBag, MessageCircle, Swords, CircleHelp, CalendarCheck, Bot, NotebookPen, CalendarClock, Vote } from 'lucide-react';

export const students = [
  { rank: 1, name: 'Mohamed', score: '98.5%', points: 12, avatar: 'M', color: 'violet', you: true },
  { rank: 2, name: 'Ahmed', score: '97.8%', points: 10, avatar: 'A', color: 'blue' },
  { rank: 3, name: 'Sara', score: '96.7%', points: 9, avatar: 'S', color: 'pink' },
  { rank: 4, name: 'Omar', score: '95.9%', points: 8, avatar: 'O', color: 'teal' },
  { rank: 5, name: 'Ali', score: '94.3%', points: 7, avatar: 'A', color: 'orange' },
];

export const nav = [
  { label: 'الرئيسية', icon: House }, { label: 'تقديم إنجاز', icon: Award }, { label: 'طلباتي', icon: ClipboardList }, { label: 'الإنجازات', icon: Trophy },
  { label: 'لوحة الشرف', icon: Crown }, { label: 'الشهادات', icon: FileBadge },
  { label: 'الاختبارات', icon: ChartNoAxesColumn }, { label: 'الدرجات', icon: GraduationCap }, { label: 'التقارير الأكاديمية', icon: FileText }, { label: 'الإعلانات', icon: Megaphone }, { label: 'التقويم', icon: CalendarDays }, { label: 'المكتبة', icon: Library }, { label: 'التحديات', icon: Target }, { label: 'جدول الحصص', icon: CalendarClock }, { label: 'الواجبات', icon: NotebookPen }, { label: 'الاستطلاعات', icon: Vote }, { label: 'المساعد الذكي', icon: Bot }, { label: 'الحضور', icon: CalendarCheck }, { label: 'المتجر', icon: ShoppingBag }, { label: 'المسابقات', icon: Swords }, { label: 'الرسائل', icon: MessageCircle }, { label: 'التحليلات', icon: Activity }, { label: 'المساعدة', icon: CircleHelp }, { label: 'الإدارة', icon: Settings },
];
