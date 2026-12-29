export const COUNTRIES = [
 ['AR','Argentina','latam'],['BO','Bolivia','latam'],['CL','Chile','latam'],['CO','Colombia','latam'],['CR','Costa Rica','latam'],['CU','Cuba','latam'],['EC','Ecuador','latam'],['SV','El Salvador','latam'],['ES','España','europe'],['GT','Guatemala','latam'],['GQ','Guinea Ecuatorial','africa'],['HN','Honduras','latam'],['MX','México','latam'],['NI','Nicaragua','latam'],['PA','Panamá','latam'],['PY','Paraguay','latam'],['PE','Perú','latam'],['PR','Puerto Rico','latam'],['DO','República Dominicana','latam'],['UY','Uruguay','latam'],['VE','Venezuela','latam']
].map(([code,name,region])=>({code,name,region}));
// Grouped for the picker; the flat list keeps the original order first so saved settings stay valid.
export const SEGMENT_GROUPS=[
 ['Comida y bebida',['Gastronomía','Cafeterías','Panaderías','Pastelerías','Heladerías','Pizzerías','Hamburgueserías','Cervecerías','Vinotecas','Rotiserías','Catering','Dietéticas']],
 ['Belleza y bienestar',['Estética y belleza','Peluquerías','Barberías','Uñas','Spa','Gimnasios','Yoga y pilates','Tatuajes']],
 ['Salud',['Salud','Odontología','Kinesiología','Nutrición','Psicología','Ópticas','Farmacias','Veterinarias']],
 ['Tiendas',['Indumentaria','Calzado','Joyerías','Accesorios','Mueblerías','Decoración','Florerías','Librerías','Jugueterías','Tecnología','Ferreterías','Pet shops','Regalerías','Comercios en general']],
 ['Alojamiento y turismo',['Hoteles','Hoteles boutique','Resorts','Posadas','Apart hoteles','Hostales','Cabañas','Turismo']],
 ['Servicios',['Inmobiliarias','Constructoras','Arquitectura','Abogados','Contadores','Seguros','Talleres mecánicos','Concesionarias','Lavaderos de autos','Fotografía','Eventos y salones','Academias e institutos','Jardines de infantes']]
];
const ORIGINAL_SEGMENTS=['Hoteles','Hoteles boutique','Resorts','Posadas','Apart hoteles','Hostales','Gastronomía','Cafeterías','Indumentaria','Estética y belleza','Gimnasios','Inmobiliarias','Turismo','Salud','Comercios en general'];
export const SEGMENTS=[...new Set([...ORIGINAL_SEGMENTS,...SEGMENT_GROUPS.flatMap(([,list])=>list)])];
