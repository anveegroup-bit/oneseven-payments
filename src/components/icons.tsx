/** Line icons used across the Payments screens (stroke = currentColor). */
const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
type I = { className?: string };
const svg = (d: React.ReactNode) => function Icon({ className = "h-6 w-6" }: I) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...P}>{d}</svg>;
};
export const IconRequest = svg(<><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 20h14" /></>);
export const IconQr = svg(<><rect x="3.5" y="3.5" width="6" height="6" rx="1" /><rect x="14.5" y="3.5" width="6" height="6" rx="1" /><rect x="3.5" y="14.5" width="6" height="6" rx="1" /><path d="M14.5 14.5h2v2h-2zM18.5 18.5h2v2h-2zM18.5 14.5h2M14.5 18.5v2" /></>);
export const IconAutoPay = svg(<><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v4.5h-4.5" /><path d="M12 8v4l2.5 2" /></>);
export const IconReport = svg(<><path d="M5 20V10M10 20V4M15 20v-7M20 20v-11" /></>);
export const IconHome = svg(<><path d="M4 11 12 4l8 7" /><path d="M6 10v10h12V10" /></>);
export const IconLive = svg(<><path d="M3 12h4l3-7 4 14 3-7h4" /></>);
export const IconLink = svg(<><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>);
export const IconCard = svg(<><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h3" /></>);
export const IconBank = svg(<><path d="M3 9 12 4l9 5" /><path d="M5 9v8M9.5 9v8M14.5 9v8M19 9v8M3 20h18" /></>);
export const IconCheck = svg(<path d="m5 12.5 4.5 4.5L19 7.5" />);
export const IconWhatsApp = svg(<><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1c-1-.5-1.5-1-2-2l1-1-1-2z" /></>);
export const IconSms = svg(<><path d="M4 5h16v11H9l-5 4z" /><path d="M8 10h8" /></>);
export const IconBell = svg(<><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></>);
export const IconChevron = svg(<path d="m9 6 6 6-6 6" />);
export const IconRupee = svg(<><path d="M7 5h10M7 9h10M7 5c5 0 7 1.5 7 4s-2 4-7 4l7 6" /></>);
