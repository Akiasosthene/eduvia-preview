import React from 'react';
import { Hero, RichText, ImageText, Cards, Cta, Video, Gallery } from './Basic';
import { Destinations, Services, Testimonials, Faq, BlogTeaser, BlogList, Scholarships, Universities } from './Lists';
import { Pricing } from './Pricing';
import { QuoteCalculator } from './QuoteCalculator';
import { BookingForm, ContactForm } from './Forms';

const MAP: Record<string, React.ComponentType<{ d: any }>> = {
  hero: Hero, rich_text: RichText, image_text: ImageText, cards: Cards, cta: Cta, video: Video, gallery: Gallery,
  destinations: Destinations, services: Services, testimonials: Testimonials, faq: Faq, blog_teaser: BlogTeaser,
  blog_list: BlogList, scholarships: Scholarships, universities: Universities, pricing: Pricing, quote: QuoteCalculator,
  booking: BookingForm, contact_form: ContactForm,
};

export default function Sections({ sections }: { sections: any[] }) {
  return (
    <>
      {(sections || []).filter((s) => !s.hidden && MAP[s.type]).map((s) => {
        const C = MAP[s.type];
        return <div key={s.id} data-section-type={s.type}><C d={s.data || {}} /></div>;
      })}
    </>
  );
}
