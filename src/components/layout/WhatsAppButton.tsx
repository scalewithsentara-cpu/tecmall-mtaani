import { useLocation } from 'react-router-dom';
import { WhatsAppIcon } from '../ui/WhatsAppIcon';
import { showsFloatingWhatsApp, supportWhatsappLink } from '../../../shared/support';

/** Floating button to message TechMtaani itself. Sits above the tab bar on phones. */
export function WhatsAppButton() {
  const { pathname } = useLocation();
  if (!showsFloatingWhatsApp(pathname)) return null;
  return (
    <a
      href={supportWhatsappLink()}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat with TechMtaani on WhatsApp"
      className="tap fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] right-4 z-20 inline-flex h-14 w-14 items-center justify-center gap-2 rounded-full bg-[#25d366] font-semibold text-brand-navy shadow-[0_6px_20px_rgb(16_35_74/0.3)] hover:bg-[#1fc15c] lg:bottom-6 lg:right-6 lg:w-auto lg:px-5"
    >
      <WhatsAppIcon className="h-7 w-7 text-white lg:h-6 lg:w-6 lg:text-brand-navy" />
      <span className="hidden lg:inline">Chat with TechMtaani</span>
    </a>
  );
}
