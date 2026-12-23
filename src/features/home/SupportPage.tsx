import { Link } from 'react-router-dom';
import { Briefcase, Inbox, LifeBuoy, MapPin, ShoppingBag, Stethoscope, UserRound, type LucideIcon } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { WhatsAppIcon } from '../../components/ui/WhatsAppIcon';
import { SUPPORT_WHATSAPP, supportWhatsappLink } from '../../../shared/support';
import { formatPhone } from '../../../shared/contact';

type Topic = { icon: LucideIcon; title: string; body: string; link: { to: string; label: string } };

const topics: Topic[] = [
  {
    icon: Stethoscope,
    title: 'Ask about a gadget',
    body: 'Open Ask and choose what you want to know: what is wrong, how healthy it is, what a message means, or what to check before you buy. Write in English or Kiswahili, or send a photo. You get a clear answer and safe next steps.',
    link: { to: '/diagnostics', label: 'Ask a question' },
  },
  {
    icon: MapPin,
    title: 'Get a gadget repaired',
    body: 'Nearby Services lists repair shops by area and service. Open a shop to see its prices, then call, WhatsApp or send an enquiry. You can share your answer from TechMtaani so they know the problem before you arrive.',
    link: { to: '/nearby', label: 'Find a repair shop' },
  },
  {
    icon: ShoppingBag,
    title: 'Buy a gadget or accessory',
    body: 'Browse the Marketplace by category or search by name. Prices are a guide, so confirm the final price and stock with the seller.',
    link: { to: '/marketplace', label: 'Browse the Marketplace' },
  },
  {
    icon: Inbox,
    title: 'Follow up on an enquiry',
    body: 'Every message you send to a shop or seller is kept in Enquiries, with their replies. Use the inbox icon at the top of the page to open it.',
    link: { to: '/enquiries', label: 'Open my enquiries' },
  },
  {
    icon: Briefcase,
    title: 'List your business',
    body: 'Repair shops and gadget sellers can sign up in the Business Hub, add services, products and photos, and answer customer enquiries.',
    link: { to: '/business', label: 'Go to the Business Hub' },
  },
  {
    icon: UserRound,
    title: 'Your account',
    body: 'Sign in with Google or email to keep your diagnoses and enquiries across devices. You can see your details on your account page.',
    link: { to: '/account', label: 'My account' },
  },
];

export function SupportPage() {
  return (
    <div className="space-y-5">
      <PageHeader icon={LifeBuoy} title="Support Center" subtitle="Help with your account, enquiries and using TechMtaani." />
      <section className="card flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold">Talk to us on WhatsApp</h2>
          <p className="mt-1 text-sm text-ink-muted">Message the TechMtaani team on {formatPhone(SUPPORT_WHATSAPP)}.</p>
        </div>
        <a href={supportWhatsappLink()} target="_blank" rel="noreferrer" className="btn-primary bg-[#25d366] text-brand-navy hover:bg-[#1fc15c]">
          <WhatsAppIcon className="h-5 w-5" /> Chat with TechMtaani
        </a>
      </section>
      <div className="grid gap-3 md:grid-cols-2">
        {topics.map(({ icon: Icon, title, body, link }) => (
          <section key={title} className="card flex items-start gap-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-blue-50 text-brand-blue">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-ink-muted">{body}</p>
              <Link to={link.to} className="mt-2 inline-block text-sm font-semibold text-brand-blue hover:underline">
                {link.label}
              </Link>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
