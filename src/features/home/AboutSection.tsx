import { Link } from 'react-router-dom';
import { Reveal } from '../../components/ui/Reveal';
import {
  ArrowRight,
  Gift,
  Link2,
  MessageCircle,
  Package,
  Search,
  ShoppingBag,
  Star,
  Stethoscope,
  Store,
  Users,
  type LucideIcon,
} from 'lucide-react';

type Point = { icon: LucideIcon; title: string; text: string };

const forCustomers: Point[] = [
  { icon: Stethoscope, title: 'Ask anything about it', text: 'Check its health, find out what a message means or what is wrong. Type it or snap a photo, in English or Kiswahili.' },
  { icon: Search, title: 'Find a trusted fundi', text: 'See repair shops with their services, prices and reviews from real customers.' },
  { icon: ShoppingBag, title: 'Buy gadgets smarter', text: 'Browse phones, accessories and electronics from local sellers.' },
  { icon: MessageCircle, title: 'Ask before you go', text: 'Send an enquiry to a shop and get a reply right here, no wasted trips.' },
  { icon: Star, title: 'Rate and save shops', text: 'Leave a review after a job and keep your favourite shops in one place.' },
];

const forShops: Point[] = [
  { icon: Store, title: 'Your own free shop page', text: 'Show your services, prices, photos and opening hours to customers looking for help.' },
  { icon: Link2, title: 'A link that is yours', text: 'Get an easy link like techmtaani.online/yourshop to share on WhatsApp and social media.' },
  { icon: Package, title: 'List your products', text: 'Put your phones, accessories and spares in front of new buyers.' },
  { icon: Users, title: 'Bring customers back', text: 'Record each job in My customers and send friendly WhatsApp follow-ups so they return.' },
];

function PointList({ points }: { points: Point[] }) {
  return (
    <ul className="mt-3 divide-y divide-brand-navy/8">
      {points.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex items-start gap-3 py-3">
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-blue" aria-hidden="true" />
          <span>
            <span className="block font-semibold">{title}</span>
            <span className="mt-0.5 block text-sm text-ink-muted">{text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** "What is TechMtaani?" explainer for first-time visitors on the homepage. */
export function AboutSection() {
  return (
    <section id="about" aria-labelledby="about-title" className="space-y-4">
      <Reveal className="px-1 pt-2">
        <p className="font-semibold text-brand-blue">Karibu TechMtaani</p>
        <h2 id="about-title" className="mt-1 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">What is TechMtaani?</h2>
        <p className="mt-3 text-ink-muted sm:text-lg">
          TechMtaani is the tech mtaa in your pocket. One place to get answers about your gadget, meet the shops and
          fundis who can fix it, and where tech shops find new customers and keep the old ones coming back.
        </p>
        <p className="mt-3 text-ink-muted">It is free to use, for customers and for shops.</p>
      </Reveal>

      <div className="grid gap-4 md:grid-cols-2">
        <Reveal className="card">
          <h3 className="text-lg font-bold">If you have a gadget</h3>
          <p className="mt-1 text-sm text-ink-muted">Una swali kuhusu simu? Here is how TechMtaani helps you.</p>
          <PointList points={forCustomers} />
          <Link to="/diagnostics" className="btn-primary mt-5 w-full sm:w-auto">
            Ask a question, free <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Reveal>

        <Reveal className="card">
          <h3 className="text-lg font-bold">If you run a tech shop</h3>
          <p className="mt-1 text-sm text-ink-muted">Mwenye duka? Grow your business online, bila gharama.</p>
          <PointList points={forShops} />
          <Link to="/business" className="btn-ghost mt-5 w-full sm:w-auto">
            Open your free shop <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Reveal>
      </div>

      <Reveal className="relative overflow-hidden rounded-3xl bg-brand-navy px-6 py-8 text-white sm:px-10">
        <div
          className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full border border-brand-yellow/25 shadow-[0_0_0_24px_rgb(255_212_59/0.05)]"
          aria-hidden="true"
        />
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-brand-yellow px-3 py-1 text-sm font-semibold text-brand-navy">
            <Gift className="h-3.5 w-3.5" aria-hidden="true" /> Jiunge nasi
          </span>
          <h3 className="mt-3 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">Become a TechMtaani agent</h3>
          <p className="mt-2 text-white/75">
            Already serving customers every day? Bring them onto TechMtaani and grow together with us.
          </p>
          <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            {[
              'A free shop page and your own link',
              'More customers finding your shop',
              'Reviews that build trust',
              'Grow with more customers',
            ].map((b) => (
              <li key={b} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-yellow" aria-hidden="true" />
                {b}
              </li>
            ))}
          </ul>
          <Link to="/business" className="btn-accent mt-6 w-full sm:w-auto">
            Become an agent <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </Reveal>
    </section>
  );
}
