import {el,icon,button,setText,setAttr,type Entity} from './types';

/*
 * Light groups (fork addition). Two kinds of group tile for the Lights section:
 *  - a room tile per room that has lights, when `lights_overview: rooms` is set: the overview then
 *    shows one tile per room instead of one per lamp (the lamps stay on each room's page);
 *  - the user's own groups from `light_groups:` in the YAML, shown on the overview in either mode.
 * A tile switches its whole group, dims it, and offers the group's scenes as buttons.
 * Kept in its own file so upstream changes to home.ts stay easy to merge.
 */

export interface Scene {entity:string;name:string;room?:string;}
/** One `light_groups:` entry from the YAML. */
export interface LightGroupConfig {name:string;icon?:string;entities:string[];scenes?:(string|{entity:string;name?:string})[];}
/** A group as a tile shows it. `room` is set for room tiles: tapping the name opens that room. */
export interface LightGroup {key:string;name:string;icon:string;entities:string[];scenes:Scene[];room?:string;}

interface Source {rooms?:{id:string;name:string;icon:string}[];lights?:{entity:string;room:string}[];scenes?:Scene[];lights_overview?:'rooms'|'tiles';light_groups?:LightGroupConfig[];}

/** Scenes listed by id, or as {entity, name}, become Scene objects; names fall back to the entity's friendly name. */
export function sceneList(items:LightGroupConfig['scenes'],name:(id:string)=>string):Scene[]{
  return (items||[]).map(s=>typeof s==='string'?{entity:s,name:name(s)}:{entity:s.entity,name:s.name||name(s.entity)}).filter(s=>s.entity?.startsWith('scene.'));}

/** The group tiles for the overview: room tiles first (in room order), then the YAML groups. */
export function lightGroups(c:Source,name:(id:string)=>string=id=>id):LightGroup[]{
  const out:LightGroup[]=[];
  if(c.lights_overview==='rooms')for(const r of c.rooms||[]){
    const entities=(c.lights||[]).filter(l=>l.room===r.id).map(l=>l.entity);
    if(entities.length)out.push({key:`room:${r.id}`,name:r.name,icon:r.icon,entities,scenes:(c.scenes||[]).filter(s=>s.room===r.id),room:r.id});}
  (c.light_groups||[]).forEach((g,i)=>{const entities=(g.entities||[]).filter(e=>typeof e==='string');
    if(g.name&&entities.length)out.push({key:`group:${i}`,name:g.name,icon:g.icon||'mdi:lightbulb-group-outline',entities,scenes:sceneList(g.scenes,name)});});
  return out;}

/** What a group tile shows: how many lights are on, and their brightness (the average of the lit, dimmable ones). */
/** A light that takes a brightness (not on/off only, and not a switch). */
export function isDimmable(id:string,e?:Entity){if(!id.startsWith('light.')||!e)return false;const modes=e.attributes.supported_color_modes;return Array.isArray(modes)?modes.some((m:string)=>m!=='onoff'):typeof e.attributes.brightness==='number';}

export function groupState(entities:string[],entity:(id:string)=>Entity|undefined){
  const usable=(s?:string)=>!!s&&s!=='unknown'&&s!=='unavailable';
  let available=0,on=0,dimmable=0,sum=0,lit=0;
  for(const id of entities){const e=entity(id);if(!usable(e?.state))continue;available++;
    const dims=isDimmable(id,e);
    if(dims)dimmable++;if(e!.state!=='on')continue;on++;if(dims&&typeof e!.attributes.brightness==='number'){sum+=e!.attributes.brightness;lit++;}}
  return {total:entities.length,available,on,dimmable,brightness:lit?Math.round(sum/lit/255*100):0};}

/** What the tile needs from the home card: state, and the actions it already knows how to run. */
export interface GroupHost {
  entity(id:string):Entity|undefined;online():boolean;
  toggle(entities:string[]):void;dim(key:string,entities:string[],pct:number,final:boolean):void;
  scene(id:string):void;open(room:string):void;
}
export interface GroupTile {element:HTMLElement;group:LightGroup;render():void;}

/** A tile in the light tiles' look: power button, name, state, brightness, then a row of scene buttons. */
export function groupTile(g:LightGroup,host:GroupHost):GroupTile{
  const card=el('article','light-tile group-tile');card.dataset.group=g.key;
  const top=el('div','tile-top');const toggle=button(`Switch ${g.name}`,g.icon,()=>host.toggle(g.entities),'power-toggle');const state=el('div','device-state');top.append(toggle,state);
  const label=el('button','device-name',g.name);label.type='button';
  if(g.room)label.addEventListener('click',()=>host.open(g.room!));else label.disabled=true;
  card.append(top,label);
  const track=el('div','brightness');const range=el('input');range.type='range';range.min='1';range.max='100';range.step='1';range.setAttribute('aria-label',`${g.name} brightness`);
  range.addEventListener('input',()=>{setText(state,range.value+'%');host.dim(g.key,g.entities,Number(range.value),false);});
  range.addEventListener('change',()=>host.dim(g.key,g.entities,Number(range.value),true));
  track.append(range);card.append(track);
  let scenes:HTMLButtonElement[]=[];
  if(g.scenes.length){const row=el('div','scene-row');row.setAttribute('role','group');row.setAttribute('aria-label',`${g.name} scenes`);
    scenes=g.scenes.map(s=>{const b=el('button','scene-chip',s.name);b.type='button';b.title=`Scene: ${s.name}`;b.addEventListener('click',()=>{fired(b);host.scene(s.entity);});row.append(b);return b;});card.append(row);}
  const render=()=>{const s=groupState(g.entities,id=>host.entity(id));const online=host.online()&&s.available>0;
    card.classList.toggle('on',s.on>0);
    setText(state,!online?'Unavailable':!s.on?'Off':s.on===s.total?(s.total>1?'All on':s.brightness?s.brightness+'%':'On'):`${s.on} of ${s.total} on`);
    toggle.disabled=!online;setAttr(toggle,'aria-pressed',String(s.on>0));setAttr(toggle,'aria-label',`Turn ${g.name} ${s.on?'off':'on'}`);toggle.title=toggle.getAttribute('aria-label')!;
    track.hidden=!s.dimmable;range.disabled=!online;
    if(!range.matches(':active'))range.value=String(Math.max(1,s.brightness||1));
    for(const b of scenes)b.disabled=!host.online();};
  return {element:card,group:g,render};}

/** Scene buttons on their own, for a room page: the room's scenes above its lights. */
export function sceneRow(scenes:Scene[],run:(id:string)=>void,label:string){
  const row=el('div','scene-row room-scenes');row.setAttribute('role','group');row.setAttribute('aria-label',label);
  row.append(icon('mdi:palette-outline'));
  for(const s of scenes){const b=el('button','scene-chip',s.name);b.type='button';b.title=`Scene: ${s.name}`;b.addEventListener('click',()=>{fired(b);run(s.entity);});row.append(b);}
  return row;}

/** A short glow on the scene button just tapped: a scene has no on/off state to show afterwards. */
function fired(b:HTMLElement){b.classList.remove('fired');void b.offsetWidth;b.classList.add('fired');setTimeout(()=>b.classList.remove('fired'),1200);}
