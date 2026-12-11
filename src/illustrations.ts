import { el } from './types';

/*
 * Drawn appliance pictures (fork addition). Product photos belong to their brands, so Flatwhite ships none;
 * these are our own drawings, shown until a photo of your own is in the photos folder. They carry no logos.
 * Each is inserted into a card's shadow root, so the gradient ids can't clash between cards.
 */
const CHROME = `<linearGradient id="c" x1="0" x2="1"><stop offset="0" stop-color="#7d858e"/><stop offset=".1" stop-color="#eef2f5"/><stop offset=".3" stop-color="#c3cad1"/><stop offset=".55" stop-color="#f8fafb"/><stop offset=".82" stop-color="#b4bcc4"/><stop offset="1" stop-color="#737b84"/></linearGradient>
<linearGradient id="v" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fbfcfd"/><stop offset=".45" stop-color="#c9d0d6"/><stop offset=".52" stop-color="#99a2ab"/><stop offset="1" stop-color="#dfe4e8"/></linearGradient>
<linearGradient id="k" x1="0" x2="1"><stop offset="0" stop-color="#0d0e10"/><stop offset=".35" stop-color="#4a4e54"/><stop offset="1" stop-color="#131518"/></linearGradient>`;

const gauge = (x: number, a: number) => `<g transform="translate(${x} 78)"><circle r="17" fill="url(#v)"/><circle r="14" fill="#f9faf7"/><path d="M-9 7A11.5 11.5 0 1 1 9 7" fill="none" stroke="#3c4248" stroke-width="1.6" stroke-dasharray="1.2 2.6"/><path d="M5 -10.3A11.5 11.5 0 0 1 11 3" fill="none" stroke="#c8402f" stroke-width="1.8"/><path d="M0 2V-9" transform="rotate(${a})" stroke="#c8402f" stroke-width="1.6" stroke-linecap="round"/><circle r="2" fill="#24282c"/></g>`;
const knob = (x: number) => `<g transform="translate(${x} 86)"><rect x="-11" y="-13" width="22" height="26" rx="8" fill="url(#k)"/><path d="M-5-11V11M0-12V12M5-11V11" stroke="#fff" stroke-opacity=".12" stroke-width="1.4"/></g>`;
const wand = (x: number, dir: number) => `<g transform="translate(${x} 0)"><path d="M0 98V128Q0 138 ${6 * dir} 146L${11 * dir} 190" fill="none" stroke="#717a83" stroke-width="6.4" stroke-linecap="round"/><path d="M-1 98V128Q-1 138 ${6 * dir - 1} 146L${11 * dir - 1} 190" fill="none" stroke="#f3f6f8" stroke-width="2.6" stroke-linecap="round"/><path d="M${4 * dir} 138L${8 * dir} 164" stroke="url(#k)" stroke-width="8.5" stroke-linecap="round"/></g>`;

/** A polished heat-exchanger machine with an E61 group: two gauges, two knobs, portafilter, cup rail. */
const ESPRESSO = `<svg viewBox="0 0 260 260" role="img" aria-label="Espresso machine"><defs>${CHROME}
<radialGradient id="g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#c7ced5"/><stop offset="1" stop-color="#6a727b"/></radialGradient></defs>
<ellipse cx="130" cy="249" rx="104" ry="7" fill="#000" opacity=".2"/>
<g class="steam" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"><path d="M91 24q-7-7 0-14t0-13"/><path d="M109 24q-7-7 0-14t0-13"/></g>
<path d="M50 38V24H210V38" fill="none" stroke="url(#c)" stroke-width="4" stroke-linejoin="round"/><path d="M90 25V38M130 25V38M170 25V38" stroke="#aab2ba" stroke-width="3"/>
<path d="M84 25h32l-3 15H87z" fill="#f7f4ee"/><path d="M116 28q9 0 7 6t-9 4" fill="none" stroke="#f7f4ee" stroke-width="3"/><path d="M142 27h26l-3 13h-20z" fill="#ece8e0"/>
<path d="M62 232h24v13H62zM174 232h24v13h-24z" fill="url(#k)"/>
<rect x="46" y="38" width="168" height="198" rx="12" fill="url(#c)"/>
<path d="M62 114H198V202H62z" fill="#8b939b"/><path d="M62 114H198V202H62z" fill="url(#v)" opacity=".72"/><path d="M62 114H198V126H62z" fill="#000" opacity=".16"/>
<rect x="46" y="38" width="168" height="78" rx="12" fill="url(#v)"/><path d="M58 44H202" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
${gauge(83, 24)}${gauge(177, -18)}${knob(37)}${knob(223)}${wand(33, -1)}${wand(227, 1)}
<rect x="112" y="60" width="36" height="46" rx="10" fill="url(#c)"/><circle cx="130" cy="72" r="13" fill="url(#g)"/><circle cx="130" cy="72" r="6" fill="#89929a"/>
<path d="M147 84l26 22" stroke="url(#c)" stroke-width="6" stroke-linecap="round"/><circle cx="175" cy="108" r="6.5" fill="url(#k)"/>
<rect x="119" y="102" width="22" height="18" fill="url(#c)"/><rect x="103" y="118" width="54" height="15" rx="5" fill="url(#c)"/><rect x="106" y="132" width="48" height="13" rx="4" fill="url(#g)"/>
<path d="M124 144h12l3 12h-18z" fill="url(#c)"/><path d="M123 154l-3 8M137 154l3 8" stroke="#89929a" stroke-width="4" stroke-linecap="round"/>
<rect x="122" y="132" width="16" height="12" rx="5" fill="url(#c)"/><path d="M130 138l0 8" stroke="#555" stroke-width="2"/><path d="M122 139q8-5 16 0l3 33q-11 8-22 0z" fill="url(#k)"/>
<path d="M112 180h36l-4 20h-28z" fill="#fbf8f2"/><path d="M148 184q11 0 8 8t-11 4" fill="none" stroke="#fbf8f2" stroke-width="3.6"/><path d="M112 180h36l-.6 3h-34.8z" fill="#8a5a34"/>
<rect x="46" y="200" width="168" height="36" rx="9" fill="url(#v)"/><path d="M62 206H198" stroke="#4d555d" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 8"/><path d="M58 231H202" stroke="#fff" stroke-opacity=".6" stroke-width="2"/></svg>`;

/** A white front loader. The drum (class "drum") turns while the machine is washing: see compact.css. */
const WASHER = `<svg viewBox="0 0 220 260" role="img" aria-label="Washing machine"><defs>
<linearGradient id="w" x1="0" x2="1"><stop offset="0" stop-color="#dfe3e6"/><stop offset=".12" stop-color="#fff"/><stop offset=".85" stop-color="#f3f5f6"/><stop offset="1" stop-color="#ccd2d6"/></linearGradient>
<radialGradient id="r" cx=".35" cy=".28" r=".85"><stop offset="0" stop-color="#8c969e"/><stop offset=".5" stop-color="#3a4249"/><stop offset="1" stop-color="#171b1f"/></radialGradient>
<radialGradient id="d" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#8ea0b0"/><stop offset="1" stop-color="#222b33"/></radialGradient></defs>
<ellipse cx="110" cy="250" rx="94" ry="7" fill="#000" opacity=".2"/><path d="M36 240h20v8H36zM164 240h20v8h-20z" fill="#33383d"/>
<rect x="16" y="10" width="188" height="234" rx="14" fill="url(#w)"/><rect x="16" y="10" width="188" height="52" rx="14" fill="#fff"/><path d="M16 60H204" stroke="#cfd5d9" stroke-width="1.6"/>
<rect x="27" y="22" width="54" height="28" rx="5" fill="#f1f3f4" stroke="#d3d9dd"/><path d="M42 43h24" stroke="#b3bbc1" stroke-width="3" stroke-linecap="round"/>
<circle cx="110" cy="36" r="17" fill="#d9dee2"/><circle cx="110" cy="36" r="13.5" fill="#fbfcfc" stroke="#b9c1c7"/><path d="M110 25v7" stroke="#3a4249" stroke-width="2.4" stroke-linecap="round"/>
<rect x="138" y="22" width="56" height="28" rx="6" fill="#14181c"/><path d="M146 32h20M146 40h12" stroke="#8fd0ff" stroke-width="3" stroke-linecap="round"/><circle cx="184" cy="36" r="4" fill="#8fd0ff"/>
<circle cx="110" cy="150" r="75" fill="#c3cad0"/><circle cx="110" cy="150" r="71" fill="url(#r)"/><circle cx="110" cy="150" r="54" fill="#0f1418"/><circle cx="110" cy="150" r="51" fill="url(#d)"/>
<g class="drum"><circle cx="110" cy="150" r="43" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-dasharray=".5 9" stroke-linecap="round"/><circle cx="110" cy="150" r="31" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="3" stroke-dasharray=".5 9" stroke-linecap="round"/>
<path d="M72 168q10-22 28-12t24-6 24 14q-8 34-38 34t-38-30z" fill="#e8876b"/><path d="M84 184q8-20 26-14t30-10q4 22-14 33t-42-9z" fill="#6f9fd8"/><path d="M96 161q12-12 24-2t-4 16-20-14z" fill="#f4ead8"/></g>
<path d="M72 128q12-26 42-29" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="7" stroke-linecap="round"/><rect x="176" y="136" width="9" height="28" rx="4.5" fill="#dfe4e7"/><rect x="150" y="226" width="40" height="11" rx="3" fill="#e8ebed" stroke="#d3d9dd"/></svg>`;

const plates = [66, 82, 98, 114, 130].map((x) => `<ellipse cx="${x}" cy="142" rx="6" ry="20" fill="#fdfcf9" stroke="#c9ced2"/>`).join('');
const glass = (x: number) => `<path d="M${x} 72h16l-2 26h-12z" fill="#dff0ff" fill-opacity=".75" stroke="#fff" stroke-opacity=".8"/>`;
/** A built-in dishwasher, drawn open: its front is a kitchen panel, so the racks are what there is to see. */
const DISHWASHER = `<svg viewBox="0 0 220 260" role="img" aria-label="Dishwasher"><defs>
<linearGradient id="s" x1="0" x2="1"><stop offset="0" stop-color="#858d95"/><stop offset=".15" stop-color="#e8ecef"/><stop offset=".85" stop-color="#d3d9dd"/><stop offset="1" stop-color="#7e868e"/></linearGradient>
<linearGradient id="i" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#b9c8d6"/><stop offset=".5" stop-color="#7c8a97"/><stop offset="1" stop-color="#4c5864"/></linearGradient>
<linearGradient id="o" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#a5aeb6"/><stop offset="1" stop-color="#f2f5f7"/></linearGradient></defs>
<ellipse cx="110" cy="252" rx="100" ry="6" fill="#000" opacity=".2"/><rect x="22" y="10" width="176" height="200" rx="10" fill="url(#s)"/><rect x="36" y="30" width="148" height="172" rx="6" fill="url(#i)"/>
<rect x="22" y="10" width="176" height="17" rx="8" fill="#20252a"/><path d="M36 18.500h30" stroke="#79838c" stroke-width="3" stroke-linecap="round"/><circle cx="172" cy="18.500" r="2.500" fill="#8fd0ff"/><circle cx="182" cy="18.500" r="2.500" fill="#8fd0ff"/>
<path d="M74 34h72l16 40H58z" fill="#eaf6ff" opacity=".3"/>
${glass(48)}${glass(70)}${glass(92)}<path d="M120 80h22q0 18-11 18t-11-18z" fill="#f3b45d"/><path d="M148 80h22q0 18-11 18t-11-18z" fill="#fdfcf9"/>
<path d="M40 88H180M40 102H180" stroke="#eef2f5" stroke-width="2.600"/><path d="M46 88v14M62 88v14M78 88v14M94 88v14M110 88v14M126 88v14M142 88v14M158 88v14M174 88v14" stroke="#eef2f5" stroke-width="1.600"/>
${plates}<path d="M148 136h30v24h-30z" fill="#5a6670"/><path d="M153 138v-18M160 138v-24M167 138v-20M173 138v-15" stroke="#f2f5f7" stroke-width="3" stroke-linecap="round"/>
<path d="M40 148H180M40 168H180" stroke="#eef2f5" stroke-width="2.800"/><path d="M46 148v20M60 148v20M74 148v20M90 148v20M106 148v20M122 148v20M138 148v20M154 148v20M174 148v20" stroke="#eef2f5" stroke-width="1.600"/><path d="M76 186h68" stroke="#dbe3e9" stroke-width="5" stroke-linecap="round"/>
<path d="M32 202H188L208 246H12z" fill="url(#o)"/><path d="M12 246h196v5H12z" fill="#6f7880"/><path d="M50 210H170L182 238H38z" fill="none" stroke="#b5bdc4" stroke-width="2"/><rect x="92" y="218" width="36" height="13" rx="4" fill="#c5ccd2" stroke="#9da6ae"/></svg>`;

/** A round robot vacuum seen from the front and a little above: white top, laser tower, bumper, two wheels. */
const VACUUM = `<svg viewBox="0 0 260 200" role="img" aria-label="Robot vacuum"><defs>
<linearGradient id="rt" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e6eaee"/><stop offset="1" stop-color="#c3cad1"/></linearGradient>
<linearGradient id="rs" x1="0" x2="1"><stop offset="0" stop-color="#2a2e33"/><stop offset=".5" stop-color="#5b6168"/><stop offset="1" stop-color="#22262a"/></linearGradient></defs>
<ellipse cx="130" cy="176" rx="112" ry="13" fill="#000" opacity=".2"/>
<path d="M22 112v26q0 30 108 30t108-30v-26z" fill="url(#rs)"/>
<ellipse cx="130" cy="112" rx="108" ry="40" fill="url(#rt)"/>
<path d="M30 126q100 40 200 0" fill="none" stroke="#9aa3ab" stroke-width="2"/>
<ellipse cx="130" cy="98" rx="30" ry="12" fill="#3a3f45"/><path d="M100 98v-14q0-10 30-10t30 10v14" fill="#4a5057"/><ellipse cx="130" cy="84" rx="30" ry="11" fill="#6b727a"/><ellipse cx="130" cy="84" rx="18" ry="6" fill="#2a2e33"/>
<ellipse cx="96" cy="128" rx="7" ry="3" fill="#b7c0c8"/><circle cx="164" cy="128" r="4" fill="#53c38a"/>
<path d="M44 152q86 26 172 0" fill="none" stroke="#15181b" stroke-width="5" stroke-linecap="round"/></svg>`;

const ART = { espresso: ESPRESSO, washer: WASHER, dishwasher: DISHWASHER, vacuum: VACUUM };

/** The drawing of an appliance, for where a card shows its photo. */
export function illustration(name: keyof typeof ART) {
  const span = el('span', 'product-fallback drawing');
  span.innerHTML = ART[name];
  return span;
}
