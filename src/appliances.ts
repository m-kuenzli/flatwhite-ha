import type {Entity, Hass} from './types';

/*
 * Appliance helpers (fork addition), shared by the washer and espresso cards and the dishwasher fix.
 *
 * Integrations name entity ids in the language Home Assistant was set up in: a Home Connect
 * dishwasher's operation state is `sensor.dishwasher_operation_state` in English but
 * `sensor.kuche_geschirrspuler_betriebszustand` in German. The translation key ("operation_state")
 * is the same in every language, so entities are found by device + translation key instead of by id.
 */

const cache=new WeakMap<object,Map<string,Record<string,string>>>(),classCache=new WeakMap<object,Map<string,Record<string,string>>>();

/** Every entity on the same device as `id`, keyed `domain.translation_key` (e.g. "sensor.operation_state"). */
export function deviceEntities(hass:Hass|undefined,id:string|undefined):Record<string,string>{
  const reg=hass?.entities||{};const device=id?reg[id]?.device_id:undefined;
  if(!device)return {};
  // The registry object only changes when entities do, so each device's map is worked out once per registry.
  let perDevice=cache.get(reg);if(!perDevice){perDevice=new Map();cache.set(reg,perDevice);}
  const known=perDevice.get(device);if(known)return known;
  const out:Record<string,string>={};perDevice.set(device,out);
  for(const [eid,r] of Object.entries<any>(reg)){
    if(r?.device_id!==device||!r.translation_key)continue;
    const key=`${eid.split('.')[0]}.${r.translation_key}`;
    if(!(key in out))out[key]=eid;}
  return out;}

/** Entities on the same device as `id` that have a device class, keyed `domain.device_class` (a Shelly plug's power and energy sensors have no translation key). */
export function deviceClasses(hass:Hass|undefined,id:string|undefined):Record<string,string>{
  const reg=hass?.entities||{};const device=id?reg[id]?.device_id:undefined;
  if(!device)return {};
  let perDevice=classCache.get(reg);if(!perDevice){perDevice=new Map();classCache.set(reg,perDevice);}
  const known=perDevice.get(device);if(known)return known;
  const out:Record<string,string>={};perDevice.set(device,out);
  for(const [eid,r] of Object.entries<any>(reg)){
    if(r?.device_id!==device)continue;const dc=hass!.states[eid]?.attributes.device_class;
    const key=`${eid.split('.')[0]}.${dc}`;
    if(dc&&!(key in out))out[key]=eid;}
  // Not remembered while the states haven't arrived yet: they carry the device classes.
  if(!Object.keys(out).length)perDevice.delete(device);
  return out;}

/**
 * Home Connect's translation keys, as the dishwasher card names them. Most are the same; the
 * option switches differ ("intensiv_zone" is the card's "intensive_zone").
 */
const HOME_CONNECT_ALIASES:Record<string,string>={'switch.intensiv_zone':'switch.intensive_zone','switch.vario_speed_plus':'switch.vario_speed','switch.hygiene_plus':'switch.hygiene'};

/**
 * The dishwasher card's entity map for a dishwasher whose ids aren't English: `domain.suffix` →
 * entity id, from the operation state sensor's device. Empty for English ids (the prefix works there).
 */
export function homeConnectEntities(hass:Hass|undefined,operationState:string|undefined):Record<string,string>{
  const found=deviceEntities(hass,operationState);const out:Record<string,string>={};
  for(const [key,id] of Object.entries(found))out[HOME_CONNECT_ALIASES[key]||key]=id;
  return out;}

/** "1h 12m" or "35 min". */
export function duration(mins:number){return mins>=60?`${Math.floor(mins/60)}h ${mins%60}m`:`${mins} min`;}

/** A state that carries a value: not unknown, not unavailable, not missing. */
export function usable(e?:Entity){return !!e&&e.state!=='unknown'&&e.state!=='unavailable';}

/** A number from a state, or NaN. */
export function num(e?:Entity){return usable(e)?Number(e!.state):NaN;}

/*
 * Write-only-if-different setters: a card re-renders on every Home Assistant update (many a second),
 * and a write of the same value still counts as a DOM change, which can make glass panels repaint.
 */
export function flip(e:Element,cls:string,on:boolean){if(e.classList.contains(cls)!==on)e.classList.toggle(cls,on);}
export function hide(e:HTMLElement,hidden:boolean){if(e.hidden!==hidden)e.hidden=hidden;}
export function disable(e:HTMLButtonElement|HTMLSelectElement,off:boolean){if(e.disabled!==off)e.disabled=off;}
