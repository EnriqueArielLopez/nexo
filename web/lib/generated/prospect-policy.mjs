import {GENERAL_COMMERCE,COMMERCE_TERMS,lodgingOnly,generalCommerce} from './business-sectors.mjs';
import {personalize,DEFAULT_TEMPLATE} from './templates.mjs';
import {COUNTRIES} from './geography.mjs';
import {handle,httpUrl} from './identity.mjs';
import {isNewProspect} from './campaign.mjs';
import {COUNTRY_CITIES,premiumSignals,isDirectory} from './prospecting.mjs';
const defaults={template:DEFAULT_TEMPLATE};
export const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function decodeHtml(value){return String(value||'').replace(/&#(x[\da-f]+|\d+);/gi,(_,v)=>{const n=v[0].toLowerCase()==='x'?parseInt(v.slice(1),16):Number(v);return n>0&&n<=0x10ffff?String.fromCodePoint(n):'';}).replace(/&(?:amp|quot|apos|lt|gt|nbsp);/g,m=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>','&nbsp;':' '})[m]);}
export function plainText(value){return decodeHtml(String(value||'').replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim();}
const attributes=tag=>Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m=>[m[1].toLowerCase(),decodeHtml(m[2]??m[3])]));
export function instagramHandle(url){try{const u=new URL(url);if(!['instagram.com','www.instagram.com'].includes(u.hostname))return '';const parts=u.pathname.split('/').filter(Boolean);if(parts.length===2&&['reels','tagged'].includes(parts[1]))u.pathname='/'+parts[0]+'/';return handle(u.href);}catch{return '';}}
export function parseSearchResults(html){
 const output=[];
 for(const part of html.split(/<a\b(?=[^>]*\bclass=["'][^"']*\bresult__a\b)/i).slice(1)){
  const tag=part.slice(0,part.indexOf('>')),attr=attributes(tag);let url=attr.href||'';
  try{const u=new URL(url,'https://duckduckgo.com');url=u.hostname==='duckduckgo.com'?u.searchParams.get('uddg')||'':u.href;}catch{continue;}
  if(!httpUrl(url))continue;
  const title=plainText(part.slice(part.indexOf('>')+1,part.indexOf('</a>')));
  const snippet=plainText(part.match(/<a\b[^>]*class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/a>/i)?.[1]||'');
  output.push({url,title,snippet});
 }
 return output.slice(0,30);
}
const SECTOR_TERMS={
 'Hoteles':['hotel','hoteles','posada','hostal','resort','alojamiento','hoteleria'],
 'Hoteles boutique':['hotel boutique','boutique hotel','hoteleria boutique'],
 'Resorts':['resort'],'Posadas':['posada'],'Apart hoteles':['apart hotel','aparthotel'],'Hostales':['hostal','hostel'],
 'Gastronomía':['restaurante','parrilla','resto','cerveceria','pizzeria','restobar','bodegon','sangucheria','bar','parrillada','gastronomia','restaurant','gastronomico'],
 'Cafeterías':['cafeteria','cafe','coffee'],'Indumentaria':['indumentaria','ropa','moda','boutique','vestidos'],
 'Estética y belleza':['estetica','belleza','peluqueria','salon de belleza','spa','cosmetica'],
 'Gimnasios':['gimnasio','fitness','gym','crossfit'],'Inmobiliarias':['inmobiliaria','bienes raices','real estate'],
 'Turismo':['turismo','excursiones','agencia de viajes','tours'],'Salud':['clinica','consultorio','odontologia','centro medico','salud'],
 'Comercios':['tienda','comercio','local comercial','negocio','shop'],
 'Panaderías':['panaderia','panificadora','facturas'],'Pastelerías':['pasteleria','tortas','reposteria','cake'],'Heladerías':['heladeria','helados','gelato'],
 'Pizzerías':['pizzeria','pizza','pizzas'],'Hamburgueserías':['hamburgueseria','hamburguesas','burger','burgers'],'Cervecerías':['cerveceria','cerveza artesanal','brewpub'],
 'Vinotecas':['vinoteca','vinos','wine'],'Rotiserías':['rotiseria','comidas para llevar','viandas'],'Catering':['catering','servicio de catering'],'Dietéticas':['dietetica','almacen natural','productos naturales'],
 'Peluquerías':['peluqueria','peluquero','estilista','coloracion'],'Barberías':['barberia','barber','barbershop'],'Uñas':['unas','nails','manicura','manicuria','esmaltado'],
 'Spa':['spa','masajes','day spa'],'Yoga y pilates':['yoga','pilates','estudio de pilates'],'Tatuajes':['tatuajes','tattoo','tatuador'],
 'Odontología':['odontologia','dentista','odontologo','consultorio odontologico'],'Kinesiología':['kinesiologia','kinesiologo','fisioterapia','rehabilitacion'],
 'Nutrición':['nutricion','nutricionista','licenciada en nutricion'],'Psicología':['psicologia','psicologa','psicologo','consultorio psicologico'],'Ópticas':['optica','anteojos','lentes'],
 'Farmacias':['farmacia','perfumeria y farmacia'],'Veterinarias':['veterinaria','veterinario','clinica veterinaria'],
 'Calzado':['calzado','zapateria','zapatillas'],'Joyerías':['joyeria','joyas','plateria','relojeria'],'Accesorios':['accesorios','carteras','bijouterie','marroquineria'],
 'Mueblerías':['muebleria','muebles','amoblamientos'],'Decoración':['decoracion','deco','bazar'],'Florerías':['floreria','flores','vivero'],
 'Librerías':['libreria','libros','papeleria'],'Jugueterías':['jugueteria','juguetes'],'Tecnología':['tecnologia','celulares','informatica','electronica'],
 'Ferreterías':['ferreteria','corralon','pintureria'],'Pet shops':['pet shop','petshop','alimento balanceado','accesorios para mascotas'],'Regalerías':['regaleria','regalos','kiosco de regalos'],
 'Cabañas':['cabanas','cabana','complejo de cabanas','casas de campo'],
 'Constructoras':['constructora','construccion','emprendimientos'],'Arquitectura':['arquitectura','estudio de arquitectura','arquitecta','arquitecto'],
 'Abogados':['abogado','abogada','estudio juridico','abogados'],'Contadores':['contador','contadora','estudio contable','contable'],'Seguros':['seguros','productor de seguros','broker de seguros'],
 'Talleres mecánicos':['taller mecanico','mecanica','service automotor'],'Concesionarias':['concesionaria','agencia de autos','autos usados','0km'],'Lavaderos de autos':['lavadero','lavadero de autos','car wash','detailing'],
 'Fotografía':['fotografia','fotografo','fotografa','estudio fotografico'],'Eventos y salones':['salon de eventos','salon de fiestas','quinta de eventos','espacio para eventos'],
 'Academias e institutos':['academia','instituto','escuela de','clases de'],'Jardines de infantes':['jardin de infantes','jardin maternal']
};
const countryAliases={AR:['argentina','🇦🇷','arg.'],BO:['bolivia','🇧🇴'],CL:['chile','🇨🇱'],CO:['colombia','🇨🇴'],CR:['costa rica','🇨🇷'],CU:['cuba','🇨🇺'],EC:['ecuador','🇪🇨'],SV:['el salvador','🇸🇻'],ES:['españa','spain','🇪🇸'],GT:['guatemala','🇬🇹'],GQ:['guinea ecuatorial','🇬🇶'],HN:['honduras','🇭🇳'],MX:['méxico','mexico','🇲🇽'],NI:['nicaragua','🇳🇮'],PA:['panamá','panama','🇵🇦'],PY:['paraguay','🇵🇾'],PE:['perú','peru','🇵🇪'],PR:['puerto rico','🇵🇷'],DO:['república dominicana','🇩🇴'],UY:['uruguay','🇺🇾'],VE:['venezuela','🇻🇪']};
const escaped=v=>v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const contains=(text,term)=>new RegExp('(?:^|[^a-z0-9])'+escaped(normalize(term))+'(?:$|[^a-z0-9])').test(normalize(text));
const terms=s=>{const lists=String(s).split(/\s*,\s*/).filter(Boolean).map(x=>(x===GENERAL_COMMERCE||x==='Comercios'?COMMERCE_TERMS:SECTOR_TERMS[x]||[x])),out=[];for(let i=0;i<Math.max(0,...lists.map(l=>l.length));i++)for(const l of lists)if(l[i])out.push(l[i]);return [...new Set(out)];};
// A province request includes its localities; a specific city stays specific.
// The first entry is the canonical name of the region.
const regionalZones={AR:{
 tucuman:['Tucumán','San Miguel de Tucumán','Yerba Buena','Tafí Viejo','Tafí del Valle','Concepción','Monteros','Famaillá','Lules','Aguilares','Banda del Río Salí','Simoca','Amaicha del Valle','El Mollar','San Javier','Raco','Alderetes','Las Talitas','Trancas','Leales','Graneros','Juan Bautista Alberdi'],
 cordoba:['Córdoba','Villa Carlos Paz','Río Cuarto','Villa María','Alta Gracia','Jesús María','La Falda','Cosquín','Villa General Belgrano','Mina Clavero','La Cumbrecita','San Francisco','Capilla del Monte'],
 salta:['Salta','Cafayate','Cachi','Tartagal','Orán','Metán','Rosario de Lerma','Iruya'],
 jujuy:['Jujuy','San Salvador de Jujuy','Purmamarca','Tilcara','Humahuaca','Palpalá','Libertador General San Martín'],
 mendoza:['Mendoza','San Rafael','Godoy Cruz','Luján de Cuyo','Maipú','Malargüe','Tunuyán','Chacras de Coria','Las Leñas'],
 neuquen:['Neuquén','San Martín de los Andes','Villa La Angostura','Junín de los Andes','Plottier','Cutral Có','Zapala'],
 misiones:['Misiones','Posadas','Puerto Iguazú','Oberá','Eldorado','San Ignacio'],
 'santiago del estero':['Santiago del Estero','Termas de Río Hondo','La Banda'],
 catamarca:['Catamarca','San Fernando del Valle de Catamarca','Belén','Fiambalá','Andalgalá','Tinogasta']
}};
const zonesFor=(city,code)=>regionalZones[code]?.[normalize(city).trim()]||[city];
// Every place Nexo knows, with its country. "XX" marks places outside the Spanish-speaking list.
const AR_PROVINCES=['Buenos Aires','CABA','Capital Federal','Ciudad Autónoma de Buenos Aires','Catamarca','Chaco','Chubut','Córdoba','Corrientes','Entre Ríos','Formosa','Jujuy','La Pampa','La Rioja','Mendoza','Misiones','Neuquén','Río Negro','Salta','San Juan','San Luis','Santa Cruz','Santa Fe','Santiago del Estero','Tierra del Fuego','Tucumán'];
const EXTRA_PLACES={AR:[...AR_PROVINCES,'Rosario','La Plata','Bahía Blanca','Resistencia','Paraná','Santa Rosa','Rawson','Puerto Madryn','Trelew','Viedma','Río Gallegos','San Fernando del Valle de Catamarca','Pinamar','Necochea','Tandil','Villa Gesell','Ushuaia','El Calafate','El Chaltén'],
 UY:['Montevideo','Punta del Este','Colonia del Sacramento','Piriápolis','José Ignacio','Maldonado','Salto','Paysandú','Rocha','La Paloma','Punta del Diablo'],
 CL:['Santiago de Chile','Viña del Mar','Valparaíso','Puerto Varas','San Pedro de Atacama','Pucón','Concepción de Chile','Antofagasta','La Serena','Iquique','Temuco','Puerto Montt','Punta Arenas','Arica'],
 MX:['Ciudad de México','CDMX','Cancún','Playa del Carmen','Tulum','Puerto Vallarta','Los Cabos','Guadalajara','Aguascalientes','San Miguel de Allende','Monterrey','Puebla','Querétaro','Oaxaca','Mérida Yucatán','Yucatán','Guanajuato','Jalisco','Quintana Roo','Acapulco','Tijuana','Veracruz','Chiapas','San Cristóbal de las Casas','Mazatlán','Morelia','Cuernavaca','Nuevo León','Baja California'],
 PE:['Lima','Cusco','Cuzco','Arequipa','Trujillo','Piura','Máncora','Chiclayo','Iquitos','Puno','Huaraz','Paracas','Ica','Tacna'],
 CO:['Bogotá','Medellín','Cartagena de Indias','Cali','Barranquilla','Santa Marta','Pereira','Manizales','Bucaramanga','San Andrés','Villa de Leyva','Armenia Quindío'],
 BO:['La Paz Bolivia','Cochabamba','Santa Cruz de la Sierra','Sucre','Potosí','Uyuni','Tarija','Oruro'],
 EC:['Quito','Guayaquil','Montañita','Galápagos','Baños de Agua Santa','Manta','Loja','Salinas Ecuador'],
 PY:['Asunción','Encarnación','Ciudad del Este','San Bernardino','Luque'],
 ES:['Madrid','Barcelona','Sevilla','Málaga','Marbella','Bilbao','Zaragoza','Mallorca','Ibiza','Tenerife','Gran Canaria','Andalucía','Cataluña','Galicia','Asturias','Canarias','Valencia España','Granada España','Córdoba España'],
 VE:['Caracas','Maracaibo','Mérida Venezuela','Margarita','Barquisimeto','Puerto La Cruz'],
 CR:['San José de Costa Rica','Tamarindo','Guanacaste','Puerto Viejo','Jacó','La Fortuna'],
 PA:['Ciudad de Panamá','Bocas del Toro','Boquete'],DO:['Santo Domingo','Punta Cana','La Romana','Puerto Plata','Samaná'],
 GT:['Ciudad de Guatemala','Antigua Guatemala','Quetzaltenango','Flores Petén'],HN:['Tegucigalpa','San Pedro Sula','Roatán'],SV:['San Salvador'],NI:['Managua','Granada Nicaragua','San Juan del Sur'],CU:['La Habana','Varadero','Trinidad Cuba'],PR:['San Juan de Puerto Rico'],
 XX:['Miami','Orlando','Nueva York','New York','Los Ángeles','Las Vegas','Houston','Texas','Florida USA','California','Río de Janeiro','Rio de Janeiro','São Paulo','Sao Paulo','Florianópolis','Florianopolis','Búzios','Buzios','Salvador de Bahía','Camboriú','Porto Alegre','Lisboa','Lisbon','Oporto','Porto Portugal','Roma','Rome','Milán','París','Paris','Londres','London','Berlín','Ámsterdam','Toronto','Montreal','Sídney','Tokio','Estambul','Dubái']};
// Names that exist in several places: alone they don't prove the location.
const AMBIGUOUS_PLACES=new Set(['yerba buena','concepcion','monteros','lules','san javier','raco','el mollar','santa rosa','san martin','san jose','san juan','la paz','santa cruz','cordoba','valencia','merida','trinidad','leon','cuenca','santiago','guadalupe','victoria','colon','san miguel','san luis','la rioja','granada','salamanca','santander','toledo','cartagena','san rafael','rosario','san carlos','la union','florida','palermo','belgrano','recoleta','miraflores','san isidro','san pedro','el carmen','las heras','aguilares','simoca','maipu','lujan','posadas','salto','belen','san francisco','san fernando','la banda','alderetes','graneros','leales','trancas','maldonado','rocha','armenia','salinas','flores','antigua','manta','loja','ica','lima','san ignacio','eldorado','oran','cachi','santa fe','chaco','posadas','paraná','parana']);
const PLACE_INDEX=(()=>{const out=new Map();const add=(name,code)=>{const key=normalize(name).trim();if(!key)return;if(!out.has(key))out.set(key,new Set());out.get(key).add(code);};
 for(const [code,list] of Object.entries(COUNTRY_CITIES))for(const p of list)add(p,code);for(const [code,list] of Object.entries(EXTRA_PLACES))for(const p of list)add(p,code);
 for(const [code,regions] of Object.entries(regionalZones))for(const list of Object.values(regions))for(const p of list)add(p,code);return out;})();
const placeAmbiguous=key=>AMBIGUOUS_PLACES.has(key)||(PLACE_INDEX.get(key)?.size||0)>1;
// "Av. Perú 123", "Tucumán 450", "calle Chile": street names, not locations.
const streetUse=(location,term)=>new RegExp('(?:\\b(?:av|avda|avenida|calle|pasaje|pje|esq|esquina|bv|boulevard|ruta)\\.?\\s+)'+escaped(term)+'|'+escaped(term)+'\\s+(?:n(?:ro|°|º)?\\.?\\s*)?\\d').test(location);
const mentions=(location,term)=>{const t=normalize(term).trim();return !!t&&contains(location,t)&&!streetUse(location,t);};
// Written as a location ("en Salta", "📍 Salta", "· Salta", ", Salta"), not only as part of a name ("Hotel Salta").
const placed=(location,term)=>{const t=normalize(term).trim();return mentions(location,t)&&new RegExp('(?:^|(?:[,;|•·:.–—(\\-]|\\u{1F4CD}|\\u{1F3E8})\\s*|\\b(?:en|in|desde|ubicad[oa]s? en|zona|barrio|ciudad de|provincia de)\\s+)'+escaped(t)+'(?=$|[\\s,;|•·:!.)\\-])','u').test(location);};
const cleanLocation=text=>normalize(text).replace(/see instagram photos and videos from|instagram photos and videos|fotos y videos de instagram|on instagram|en instagram/g,' ').replace(/https?:\/\/\S+|[@#][a-z0-9._]+/g,' ').replace(/"/g,' ').replace(/\s+/g,' ').trim();
// Strict location reading. Answers with the matched place, or why it doesn't match:
// "missing" (the text doesn't say where it is) or "conflict" (it says somewhere else).
export function locationVerdict(text,settings){
 const location=cleanLocation(text);const selectedCodes=new Set(settings.countries||[]);const selected=COUNTRIES.filter(c=>selectedCodes.has(c.code));
 const countryMentioned=c=>(countryAliases[c.code]||[c.name]).some(t=>t.codePointAt(0)>0xffff||/[\u{1F1E6}-\u{1F1FF}]/u.test(t)?location.includes(t):mentions(location,t));
 const namedCountries=COUNTRIES.filter(countryMentioned),countryPlaced=c=>(countryAliases[c.code]||[c.name]).some(t=>t.codePointAt(0)>0xffff||/[\u{1F1E6}-\u{1F1FF}]/u.test(t)?location.includes(t):placed(location,t));
 const support=new Set(namedCountries.filter(c=>selectedCodes.has(c.code)&&countryPlaced(c)).map(c=>c.code)),conflict=new Set(namedCountries.filter(c=>!selectedCodes.has(c.code)).map(c=>c.code));
 if(FOREIGN.test(location))conflict.add('XX');
 // Places named in the text. A longer name wins over the names inside it ("San Miguel de Tucumán" over "Tucumán").
 const found=[...PLACE_INDEX.keys()].filter(key=>mentions(location,key)).sort((a,b)=>b.length-a.length).filter((key,i,all)=>!all.slice(0,i).some(longer=>longer.includes(key)));
 const placeSupport=new Set(),placeConflict=new Set();
 for(const key of found){if(placeAmbiguous(key))continue;const codes=[...PLACE_INDEX.get(key)];if(codes.some(c=>selectedCodes.has(c))){if(placed(location,key))codes.filter(c=>selectedCodes.has(c)).forEach(c=>placeSupport.add(c));}else codes.forEach(c=>placeConflict.add(c));}
 const cities=String(settings.cities||'').split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean);
 if(placeConflict.size&&!placeSupport.size)return {reason:'conflict'};
 // It names another country and none of the chosen ones: "Hotel en Salta, Uruguay" is not in Argentina.
 if(conflict.size&&!support.size)return {reason:'conflict'};
 if(cities.length){
  // The place the user asked for must be written in the text, and not only as part of a longer name ("San Miguel" ≠ "San Miguel de Tucumán").
  const options=selected.flatMap(c=>cities.flatMap(city=>zonesFor(city,c.code).map(zone=>({zone,code:c.code,region:regionalZones[c.code]?.[normalize(city).trim()]?.[0]||city}))));
  const match=options.filter(o=>placed(location,o.zone)&&!found.some(f=>f!==normalize(o.zone).trim()&&f.includes(normalize(o.zone).trim())&&!options.some(x=>normalize(x.zone).trim()===f))).sort((a,b)=>b.zone.length-a.zone.length)[0];
  if(!match)return {reason:(placeSupport.size||support.size||placeConflict.size||conflict.size)?'conflict':'missing'};
  const key=normalize(match.zone).trim();
  // Argentine province names are also street names ("Tucumán y Talcahuano, CABA"): with the capital, or with another
  // province and only the bare province name, it's elsewhere.
  if(match.code==='AR'&&normalize(match.region)!=='buenos aires'&&['CABA','Capital Federal','Ciudad Autónoma de Buenos Aires'].some(p=>mentions(location,p)))return {reason:'conflict'};
  if(match.code==='AR'&&key===normalize(match.region).trim()&&AR_PROVINCES.some(p=>normalize(p)!==key&&mentions(location,p)))return {reason:'conflict'};
  if(placeAmbiguous(key)){
   // An ambiguous locality needs its province or country next to it, and nothing that points elsewhere.
   const regionNamed=normalize(match.region)!==key&&mentions(location,match.region);
   if(conflict.size||placeConflict.size)return {reason:'conflict'};
   if(!regionNamed&&!support.has(match.code)&&!placeSupport.has(match.code))return {reason:'missing'};
   // Another province of the same country without the requested one: it's elsewhere.
   if(match.code==='AR'&&!regionNamed&&AR_PROVINCES.some(p=>normalize(p)!==normalize(match.region)&&normalize(p)!==key&&mentions(location,p)))return {reason:'conflict'};
  }
  const country=COUNTRIES.find(c=>c.code===match.code);return {geo:{country:country.name,city:match.zone,region:match.region}};
 }
 const codes=new Set([...support,...placeSupport]);
 if(!codes.size)return {reason:(conflict.size||placeConflict.size)?'conflict':'missing'};
 if(codes.size>1&&!support.size)return {reason:'missing'};
 if(conflict.size&&!placeSupport.size)return {reason:'conflict'};
 const country=selected.find(c=>support.has(c.code))||selected.find(c=>placeSupport.has(c.code));
 const city=found.filter(key=>!placeAmbiguous(key)&&PLACE_INDEX.get(key)?.has(country.code)).map(key=>[...(COUNTRY_CITIES[country.code]||[]),...(EXTRA_PLACES[country.code]||[])].find(p=>normalize(p).trim()===key)).find(Boolean)||'';
 return {geo:{country:country.name,city}};
}
export function matchGeography(text,settings){return locationVerdict(text,settings).geo||null;}
export function inferServices(text){
 text=normalize(text).replace(/see instagram photos and videos from|instagram photos and videos|fotos y videos de instagram/g,'');
 const matches=[[/community manager|social media|gestion de redes/,'gestión de redes sociales'],[/content creator|creador[ae]? de contenido|contenido|\bugc\b/,'creación de contenido'],[/fotograf/,'fotografía'],[/video|reels|audiovisual/,'producción de videos'],[/marketing|publicidad/,'marketing y publicidad'],[/diseno|branding/,'diseño y marca'],[/software|programacion|desarrollo web/,'desarrollo de software']];
 return matches.filter(([pattern])=>pattern.test(text)).map(([,label])=>label).join(', ');
}
// Indexed Instagram snippets often omit the location; the query already targeted it.
// Countries outside the Spanish-speaking list that still show up in results ("Hotel en Miami, Estados Unidos").
const FOREIGN=/(?:^|[^a-z])(estados unidos|united states|ee ?uu|brasil|brazil|portugal|italia|italy|francia|france|alemania|germany|reino unido|united kingdom|inglaterra|canada|turquia|turkiye|turkey|grecia|greece|marruecos|morocco|egipto|egypt|dubai|emiratos|tailandia|thailand|indonesia|bali|maldivas|maldives|japon|japan|australia|suiza|switzerland|austria|holanda|netherlands|belgica|croacia|croatia)(?:$|[^a-z])/;
// The query that found a result is NOT proof of its location: the account's own name or bio must say where it is.
// Text the location is read from: the account name and its bio (or the profile text, once checked).
const locationText=result=>[result.title.replace(/\s*[-–|•]\s*Instagram.*$/i,''),result.snippet.replace(/^.*?on\s+Instagram\s*:\s*/i,''),result.profileText||''].join(' · ');
export function resultLocation(result,settings){return locationVerdict(locationText(result),settings);}
// A sector word counts when it names the business, not when the account offers something TO that sector
// ("fotografía para hoteles", "clientes: restaurantes", "proveedor de gimnasios").
const PROVIDER_CONTEXT=/(?:^|[^a-z])(?:para|clientes?|trabajamos con|trabajo con|servimos a|proveedor(?:es)? (?:de|para)|insumos (?:de|para)|equipamiento (?:de|para)|marketing (?:de|para)|software (?:de|para)|asesor(?:amos|ia|amiento) (?:a|de|para)|capacitaciones? (?:a|de|para)|consultora de|agencia de|fotograf[a-z]* de|contenido (?:de|para)|redes (?:de|para)|dise[nñ]o (?:de|para)|especialistas en|reviews? de|resenas? de|criticas? de|guia de|los mejores|top \d*)\s+(?:[a-z0-9]+\s+){0,2}$/;
export function sectorEvidence(result,settings){
 const list=terms(settings.segment);if(!list.length)return '';
 // The visible name only: a handle like "hotel_qa" on a cafeteria doesn't make it a hotel.
 const name=normalize(result.title.replace(/\s*[-–|•]\s*Instagram.*$/i,'').replace(/on instagram.*$/i,'').replace(/\(@[^)]*\)/g,' '));if(list.some(t=>contains(name,t)))return 'name';
 const bio=normalize(result.snippet.replace(/^.*?on\s+Instagram\s*:\s*/i,'')+' '+(result.profileText||''));
 for(const t of list){const re=new RegExp('(?:^|[^a-z0-9])('+escaped(normalize(t))+')(?=$|[^a-z0-9])','g');let m;while((m=re.exec(bio))){const start=m.index+m[0].length-m[1].length;if(!PROVIDER_CONTEXT.test(bio.slice(Math.max(0,start-48),start)))return 'bio';}}
 return '';
}
const OTHER_PROVIDER=/(?:^|[^a-z])(agencia|marketing|consultora|consultoria|proveedor(?:es)?|distribuidora|mayorista|software|sistema de gestion|franquicias|capacitaciones|cursos? de|academia de|escuela de)(?:$|[^a-z])/;
// Big hotel chains run social media from a central team, so they aren't clients for this service.
const CHAINS=/(?:^|[^a-z])(secrets [^()@]*resort|dreams [^()@]*resort|breathless|zoetry|hyatt|marriott|sheraton|westin|ritz.carlton|st\.? regis|four seasons|hilton|doubletree|hampton by|waldorf|conrad|intercontinental|holiday inn|crowne plaza|radisson|wyndham|sofitel|novotel|ibis|mercure|pullman|fairmont|kempinski|mandarin oriental|rosewood|melia|paradisus|riu|barcelo|iberostar|bahia principe|nh hotel|nh collection|hard rock hotel|palladium|royalton|sandos|h10 hotel|catalonia hotel|fiesta americana|live aqua|grand velas|krystal|decameron|sonesta|best western|eurostars|vincci|room mate|anantara|sls|hotel indigo|kimpton|aloft|le meridien|courtyard by|four points|moxy|ac hotel|city express|camino real|vignette collection|royal hideaway|trs [a-z]+ hotel|sercotel|hospes|abba hotel(?:es)?|abbahoteles)(?:$|[^a-z])/;
// Creators, influencers, agencies and real estate mention hotels but aren't businesses that need the service (some are competitors).
const NOT_BUSINESS=/(?:^|[^a-z])(creador(?:a)? de contenido|content creator|ugc creator|influencer|blogger|bloguera|vlogger|travel ?(?:&|y|and) ?life|travel lover|amante de los viajes|viajer[oa] ?(?:por el mundo|empedernid[oa])|fotograf[oa] de|fotografia (?:de|para) hoteles|filmmaker|videograf[oa]|community manager|social media manager|marketing digital|agencia de (?:marketing|publicidad|contenido)|real estate|inmobiliaria|bienes raices|colaboraciones por dm|colabs? por dm|embajador(?:a)? de marca|agente de viajes|travel agent|(?:los )?mejores hoteles|hoteles top|top hoteles|especialistas en hoteles|hoteles (?:de lujo )?para parejas|periodista|revista|editorial|gerente (?:en|de|general)|liderazgo|perfumeria|aromas? (?:para|que)|tu hogar en hotel|official bar and restaurant|experiencias? de viaje)(?:$|[^a-z])/;
// Other trades that mention hotels in the bio ("VIP Home & Hotel Service") but name another business.
const LODGING=/hotel|hostal|hostel|posada|resort|lodge|suites|apart|cabana|hosteria|hospedaje|alojamiento|glamping|estancia|hacienda|inn(?:$|[^a-z])|bnb|villas?(?:$|[^a-z])/;
const OTHER_TRADE=/(?:^|[^a-z])(barberia|barber|peluqueria|salon de belleza|estetica|nails|unas|tattoo|restaurante?|bar|cafe|cafeteria|pasteleria|panaderia|heladeria|tienda|joyeria|boutique de ropa|indumentaria|clinica|consultorio|dental|gimnasio|gym|inmobiliaria|tours?|traslados|transporte|yates?|catamaran|eventos|wedding|florer[ia]a?|spa)(?:$|[^a-z])/;
const accountName=result=>normalize(result.title.replace(/\s*[-–|•]\s*Instagram.*$/i,'').replace(/on instagram.*$/i,'')+' '+(instagramHandle(result.url)||''));
export function otherTrade(result){const name=accountName(result);return OTHER_TRADE.test(name)&&!LODGING.test(name);}
// A lodging is a lodging by its own name, or because its bio talks about rooms and guests. A bio that only mentions "hotel" isn't enough
// (barbers, drivers and photographers list hotels among their clients).
const STAY=/(?:^|[^a-z])(habitacion(?:es)?|rooms?|suites?|huespedes|guests|check.?in|hospedate|alojate|hospedaje|alojamiento|estadias?|tu estadia|your stay|noches? de hotel|hotel boutique|boutique hotel|cabanas|departamentos? (?:temporarios|turisticos))(?:$|[^a-z])/;
export function lodging(result){const name=accountName(result);if(LODGING.test(name))return true;if(OTHER_TRADE.test(name))return false;return STAY.test(normalize(result.snippet.replace(/^.*?on\s+Instagram\s*:\s*/i,'')));}
export function notBusiness(result){return NOT_BUSINESS.test(normalize(result.title+' '+result.snippet));}
export function hotelChain(result){return CHAINS.test(normalize(result.title+' '+(instagramHandle(result.url)||'')));}
// Post dates the search index shows for an account ("handle on March 23, 2026", "handle el 23 de marzo de 2026", "handle 2d").
const MONTHS={january:0,february:1,march:2,april:3,may:4,june:5,july:6,august:7,september:8,october:9,november:10,december:11,enero:0,febrero:1,marzo:2,abril:3,mayo:4,junio:5,julio:6,agosto:7,septiembre:8,setiembre:8,octubre:9,noviembre:10,diciembre:11};
export function postDates(results,h,now=new Date()){const name=escaped(normalize(h)),out=new Set();for(const r of results||[]){const t=normalize(r.title+' '+r.snippet);for(const m of t.matchAll(new RegExp(name+' on ([a-z]+) (\\d{1,2}), (\\d{4})','g')))if(m[1]in MONTHS)out.add(new Date(Date.UTC(+m[3],MONTHS[m[1]],+m[2])).toISOString().slice(0,10));for(const m of t.matchAll(new RegExp(name+' el (\\d{1,2}) de ([a-z]+) de (\\d{4})','g')))if(m[2]in MONTHS)out.add(new Date(Date.UTC(+m[3],MONTHS[m[2]],+m[1])).toISOString().slice(0,10));for(const m of t.matchAll(new RegExp(name+' (\\d{1,3}) ?(h|d|w|sem)(?:$|[^a-z])','g'))){const n=+m[1],ago=m[2]==='h'?0:m[2]==='d'?n:n*7;out.add(new Date(now-ago*864e5).toISOString().slice(0,10));}}return [...out].filter(d=>new Date(d)<=now).sort().reverse();}
// Signals that an Instagram account is gone or inactive in the public index.
export function inactiveAccount(result){const t=normalize([result.title,result.snippet].join(' '));if(/page not found|pagina no encontrada|no esta disponible|isn.t available|cuenta (eliminada|desactivada)|cerrado definitivamente|permanently closed|cerramos (nuestras puertas|definitivamente)|ya no (estamos|atendemos)/.test(t))return 'cerrada o inexistente';const m=t.match(/([\d.,]+)\s*(k|mil|m)?\s*(posts|publicaciones)\b/);if(m&&Number(m[1].replace(/[.,]/g,''))===0)return 'sin publicaciones';return '';}
// The snippet of an account rarely says its category: a result of a search for luxury or 3-5 star hotels counts as high
// category unless it says it has 1 or 2 stars (the activity check and the user's review come after).
const LOW_STARS=/(?:^|[^a-z0-9])(?:1|2|una|dos)\s*(?:[-–]\s*)?(?:estrellas|stars?)(?:$|[^a-z])/;
const PREMIUM_QUERY=/(?:^|\s)(?:lujo|luxury|[345] estrellas|boutique spa)(?:\s|$)/;
export function premiumMatch(result,source=''){const text=result.title+' '+result.snippet,signals=premiumSignals(text,source);if(signals.length)return signals;if(LOW_STARS.test(normalize(text)))return [];return PREMIUM_QUERY.test(result.query?.q||'')?[{label:'Encontrado buscando alta categoría (confirmala)',excerpt:result.query.q,source:''}]:[];}
function excludedBusiness(result,settings){
 if(lodgingOnly(settings.segment))return hotelChain(result)||notBusiness(result);
 const name=accountName(result),full=normalize(result.title+' '+result.snippet);
 if(/(?:^|[^a-z])(influencer|blogger|bloguera|creador[ae]? de contenido|content creator|community manager|social media manager|agencia de marketing|marketing digital|ugc creator|guia de comercios|directorio de negocios|periodista|revista|resenas gastronomicas|food ?blogger|foodie)(?:$|[^a-z])/.test(name+' '+full))return true;
 // Agencies, suppliers and schools that serve the sector are not the sector, unless the user is looking for them.
 const provider=name.match(OTHER_PROVIDER)?.[1];return !!provider&&!terms(settings.segment).some(t=>normalize(t).includes(provider));
}
// Why a result is not a candidate ('' when it is one). The same checks the candidate uses, in the same order.
export function candidateIssue(result,settings,known=[]){
 const h=instagramHandle(result.url);if(!h)return 'invalidProfile';if(!isNewProspect(h,settings.lastSeed,known))return 'duplicates';
 const text=result.title+' '+result.snippet;if(isDirectory(text))return 'directory';if(lodgingOnly(settings.segment)&&hotelChain(result))return 'chain';if(excludedBusiness(result,settings))return 'creator';
 if(lodgingOnly(settings.segment)&&(otherTrade(result)||!lodging(result)))return 'sector';if(inactiveAccount(result))return 'inactive';
 if(!sectorEvidence(result,settings))return 'sector';
 const place=resultLocation(result,settings);if(!place.geo)return place.reason==='conflict'?'location':'locationMissing';
 if(/(?:cerrado definitivamente|permanently closed|agencia de viajes|guia de hoteles|directorio de hoteles|asesoramos y gestionamos sus reservas)/i.test(text)&&!String(settings.segment).split(/\s*,\s*/).includes('Turismo'))return 'directory';
 if(lodgingOnly(settings.segment)&&settings.businessTier==='premium'&&!premiumMatch(result,result.evidenceUrl||result.url).length)return 'category';
 return '';
}
export function webCandidate(result,settings,profile,known=[]){
 if(candidateIssue(result,settings,known))return null;
 const h=instagramHandle(result.url),text=[result.title,result.snippet].join(' ');const geo=resultLocation(result,settings).geo;
 const name=result.title.replace(/\s*[-–|]\s*Instagram.*$/i,'').replace(/\s*\(@[^)]+\)/,'').trim().slice(0,200)||h;
 const description=result.snippet.slice(0,1000);const source=result.evidenceUrl||result.url;
 const commercial=/reserv[aá]|booking|compr[aá]|pedidos|turnos|citas|tienda|ventas|whatsapp|contact[aá]|men[uú]|cat[aá]logo/i.test(description);
 const fit=`Rubro ${settings.segment} y ubicación coinciden con los filtros. Oferta del proveedor: ${profile.services}. Encaje específico pendiente de revisión.`;
 const category=lodgingOnly(settings.segment)?premiumMatch(result,source):[];
 const indexedMatch=description.match(/([\d.,]+)\s+(?:posts|publicaciones)\b/i),indexedPosts=indexedMatch?Number(indexedMatch[1].replace(/[.,]/g,'')):null;const sparseHint=indexedPosts!==null&&indexedPosts<=12;
 const followers=(()=>{const m=normalize(description).match(/([\d.,]+)\s*(k|mil|m)?\s*(followers|seguidores)/);if(!m)return null;const n=Number(m[1].replace(/[.,]/g,''));return m[2]==='m'?n*1e6:m[2]?n*1000:n;})();const active=indexedPosts!==null&&indexedPosts>0&&(followers===null||followers>=50);
 const score=Math.min(90,40+(sparseHint?10:0)+(geo.city?10:0)+(commercial?10:0)+(active?5:0)-(followers!==null&&followers>=20000?10:0)+Math.min(25,category.length*10));
 const qualification={version:2,method:'public-web',status:'review',hotel:true,hotelSource:source,business:'unknown',businessSignal:'none',businessSource:source,businessDetail:'Resultado público indexado: '+description,feed:'unverified',feedSource:'',feedDetail:'El feed y la actividad actual no fueron comprobados. Un resultado indexado no confirma operación actual ni falta de contenido.',postsCount:null,lastPost:'',stories:'unverified',fit,score,label:'Coincide con filtros · revisar oportunidad',checkedAt:new Date().toISOString(),manual:false};
 qualification.indexedPosts=indexedPosts;qualification.followers=followers;qualification.activeSignal=active;qualification.location=result.profileText?'profile':'bio';qualification.fit+=result.profileText?' Ubicación confirmada en su perfil de Instagram.':' Ubicación escrita en su nombre o biografía.';qualification.contentHint=sparseHint?'Pocas publicaciones en el índice; revisar estado actual':'';if(indexedPosts!==null)qualification.feedDetail+=' El índice informa '+indexedPosts+' publicaciones; el conteo actual no está verificado.';qualification.categorySignals=category;qualification.capacityToPay='unverified';if(category.length)qualification.label=sparseHint?'Alta categoría · pocas publicaciones indexadas · revisar':'Señales de alta categoría · revisar encaje';qualification.fit+=category.length?' Señales públicas: '+category.map(s=>s.label).join(', ')+'. Capacidad de pago sin verificar.':'';
 const message=personalize(settings.template||defaults.template,{name,handle:h,city:geo.city},{...settings,sender:settings.sender||'@'+handle(settings.lastSeed),offer:profile.services});
 const email=(description.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)||[])[0]||'';
 return {email,handle:h,name,country:geo.country,city:geo.city,language:'es',source,message,reason:[qualification.businessDetail,qualification.fit,qualification.feedDetail].join(' · '),score,score_reason:'Afinidad por rubro, ubicación y categoría publicada; capacidad de pago e intención de compra sin verificar.',qualification};
}
export function rejectionReason(result,settings,known=[]){return candidateIssue(result,settings,known)||'other';}
export function queryPlan(settings){
 const countries=COUNTRIES.filter(c=>settings.countries.includes(c.code));const cities=String(settings.cities||'').split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean);const plan=[];
 // Words businesses write in their own bios: they bring accounts that describe themselves, not lists about them.
 const variants=lodgingOnly(settings.segment)&&settings.businessTier==='premium'?['lujo','4 estrellas','3 estrellas','5 estrellas','boutique spa','luxury']:['','whatsapp','reservas','oficial','pedidos','turnos','contacto'];
 const countryZones=c=>cities.length?[...new Set(cities.flatMap(city=>zonesFor(city,c.code)))]:['',...(COUNTRY_CITIES[c.code]||[])];
 // Places go in quotes, so the result has to name them; ambiguous localities carry their province.
 for(const variant of variants){const maxZones=Math.max(0,...countries.map(c=>countryZones(c).length));
  const pairs=Array.from({length:maxZones},(_,zone)=>terms(settings.segment).map((term,index)=>({zone,term,index}))).flat();if(!cities.length)pairs.sort((a,b)=>a.index-b.index||a.zone-b.zone);
  for(const {zone,term} of pairs)for(const country of countries){const zones=countryZones(country);if(zone>=zones.length)continue;const city=zones[zone];const region=cities.map(c=>regionalZones[country.code]?.[normalize(c).trim()]).find(list=>list?.includes(city))?.[0];const place=city?`"${city}"${region&&normalize(city)!==normalize(region)?' '+region:''} ${country.name}`:`"${country.name}"`;const q=`site:instagram.com ${term} ${variant} ${place}`.replace(/\s+/g,' ').trim();plan.push({q,country:country.name,city});}
 }
 const mixed=[];for(const p of plan){mixed.push(p);if(settings.businessTier==='premium'&&settings.segment.includes('Hotel'))mixed.push({...p,q:p.q.replace('site:instagram.com ','')+' Instagram'});}return mixed.slice(0,6000);
}

// One user-initiated external search includes every selected sector and country.
export function externalSearchQuery(settings){
 const quote=value=>'"'+String(value).replace(/["\\]/g,' ').trim()+'"';
 const countries=COUNTRIES.filter(c=>settings.countries?.includes(c.code)).map(c=>c.name),sectors=terms(settings.segment);
 if(!countries.length||!sectors.length)return '';
 const cities=String(settings.cities||'').split(/[,;\n]+/).map(v=>v.trim()).filter(Boolean);
 return ['site:instagram.com','('+[...new Set(sectors)].map(quote).join(' OR ')+')',cities.length?'('+cities.map(quote).join(' OR ')+')':'','('+countries.map(quote).join(' OR ')+')'].filter(Boolean).join(' ');
}
