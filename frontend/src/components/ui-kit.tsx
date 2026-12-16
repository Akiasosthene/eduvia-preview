import React, { useEffect, useRef, useState } from 'react';
import { GraduationCap, Briefcase, Compass, FileText, Stamp, Plane, ShieldCheck, CalendarCheck, MessageCircle, Target, Eye, HeartHandshake, PhoneCall, ClipboardList, FileCheck, Globe, BookOpen, Award, Users, Star, Home, MapPin, Sparkles, Languages, Building2, Wallet, Loader2 } from 'lucide-react';

const ICONS: Record<string, any> = { GraduationCap, Briefcase, Compass, FileText, Stamp, Plane, ShieldCheck, CalendarCheck, MessageCircle, Target, Eye, HeartHandshake, PhoneCall, ClipboardList, FileCheck, Globe, BookOpen, Award, Users, Star, Home, MapPin, Sparkles, Languages, Building2, Wallet };
export const ICON_NAMES = Object.keys(ICONS);
import { useTranslation } from 'react-i18next';

export function Reveal({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); io.disconnect(); } }, { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} style={{ transitionDelay: `${delay}ms` }} className={`reveal ${visible ? 'is-visible' : ''} ${className}`}>{children}</div>;
}

export function Icon({ name, className = 'w-6 h-6' }: { name?: string; className?: string }) {
  const C = ICONS[name || ''] || Sparkles;
  return <C className={className} />;
}

export function Field({ label, error, children, testid }: { label: string; error?: string; children: React.ReactNode; testid?: string }) {
  const { t } = useTranslation();
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {error && <span data-testid={testid ? `${testid}-error` : undefined} className="block mt-1 text-xs font-medium text-red-600">{t(`errors.${error}`)}</span>}
    </label>
  );
}

export function SectionHead({ eyebrow, title, subtitle, center = false, light = false }: any) {
  if (!eyebrow && !title && !subtitle) return null;
  return (
    <div className={`mb-10 md:mb-14 max-w-3xl ${center ? 'mx-auto text-center' : ''}`}>
      {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
      {title && <h2 className={`h2 ${light ? '!text-white' : ''}`}>{title}</h2>}
      {subtitle && <p className={`mt-4 text-base ${light ? 'text-sky-100' : 'text-slate-500'}`}>{subtitle}</p>}
    </div>
  );
}

export function Spinner() {
  return <div className="flex justify-center py-24"><Loader2 className="w-8 h-8 animate-spin text-ev-sky" /></div>;
}
