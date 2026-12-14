import { CITIES, CITY_BY_ID } from './cities.js';
import { STATES, CATEGORIES, TRIP_PURPOSES, PACKING_TEMPLATES, EMERGENCY_RESOURCES, SAFETY_GUIDANCE } from './reference.js';
import { DESTINATIONS_NORTH } from './destinations-north.js';
import { DESTINATIONS_SOUTH } from './destinations-south.js';
import { DESTINATIONS_EAST } from './destinations-east.js';
import { buildCatalog } from './catalog.js';
import { FESTIVALS, FESTIVAL_CATEGORIES } from './festivals.js';

// Curated direct rail corridors. Presence means a plausible direct rail corridor
// exists, NOT that a specific train or schedule exists on a given date.
export const RAIL_CORRIDORS = [
  ['delhi', 'agra'], ['delhi', 'jaipur'], ['delhi', 'amritsar'], ['delhi', 'chandigarh'], ['delhi', 'lucknow'],
  ['delhi', 'varanasi'], ['delhi', 'patna'], ['delhi', 'kolkata'], ['delhi', 'mumbai'], ['delhi', 'ahmedabad'],
  ['delhi', 'udaipur'], ['delhi', 'jodhpur'], ['delhi', 'jaisalmer'], ['delhi', 'haridwar'], ['delhi', 'dehradun'],
  ['delhi', 'shimla'], ['delhi', 'bhopal'], ['delhi', 'nagpur'], ['delhi', 'raipur'], ['delhi', 'bhubaneswar'],
  ['delhi', 'guwahati'], ['delhi', 'jammu'], ['delhi', 'gaya'], ['delhi', 'khajuraho'], ['delhi', 'orchha'],
  ['delhi', 'ujjain'], ['delhi', 'ranthambore'], ['delhi', 'jimcorbett'], ['delhi', 'chennai'], ['delhi', 'bengaluru'],
  ['delhi', 'hyderabad'], ['delhi', 'pune'], ['delhi', 'goa'], ['delhi', 'kochi'], ['delhi', 'thiruvananthapuram'],
  ['delhi', 'coimbatore'], ['delhi', 'madurai'], ['delhi', 'tirupati'], ['delhi', 'visakhapatnam'], ['delhi', 'ajmer'],
  ['mumbai', 'pune'], ['mumbai', 'goa'], ['mumbai', 'ahmedabad'], ['mumbai', 'udaipur'], ['mumbai', 'jodhpur'],
  ['mumbai', 'jaipur'], ['mumbai', 'bengaluru'], ['mumbai', 'hyderabad'], ['mumbai', 'chennai'], ['mumbai', 'coimbatore'],
  ['mumbai', 'kochi'], ['mumbai', 'thiruvananthapuram'], ['mumbai', 'nagpur'], ['mumbai', 'bhopal'], ['mumbai', 'indore'],
  ['mumbai', 'kolkata'], ['mumbai', 'tirupati'], ['mumbai', 'visakhapatnam'], ['mumbai', 'gokarna'], ['mumbai', 'hampi'],
  ['chennai', 'bengaluru'], ['chennai', 'mysuru'], ['chennai', 'coimbatore'], ['chennai', 'madurai'], ['chennai', 'tiruchirappalli'],
  ['chennai', 'pondicherry'], ['chennai', 'tirupati'], ['chennai', 'hyderabad'], ['chennai', 'kolkata'], ['chennai', 'kochi'],
  ['chennai', 'thiruvananthapuram'], ['chennai', 'mahabalipuram'], ['chennai', 'ooty'], ['chennai', 'bhubaneswar'],
  ['bengaluru', 'mysuru'], ['bengaluru', 'hyderabad'], ['bengaluru', 'mumbai'], ['bengaluru', 'pune'], ['bengaluru', 'goa'],
  ['bengaluru', 'hampi'], ['bengaluru', 'tirupati'], ['bengaluru', 'madurai'], ['bengaluru', 'kochi'], ['bengaluru', 'thiruvananthapuram'],
  ['bengaluru', 'coimbatore'], ['bengaluru', 'ooty'],
  ['kolkata', 'puri'], ['kolkata', 'bhubaneswar'], ['kolkata', 'guwahati'], ['kolkata', 'patna'], ['kolkata', 'varanasi'],
  ['kolkata', 'lucknow'], ['kolkata', 'ranchi'], ['kolkata', 'gaya'], ['kolkata', 'bagdogra'], ['kolkata', 'darjeeling'],
  ['hyderabad', 'bengaluru'], ['hyderabad', 'chennai'], ['hyderabad', 'mumbai'], ['hyderabad', 'pune'], ['hyderabad', 'nagpur'],
  ['hyderabad', 'visakhapatnam'], ['hyderabad', 'tirupati'], ['hyderabad', 'kolkata'], ['hyderabad', 'delhi'],
  ['ahmedabad', 'mumbai'], ['ahmedabad', 'udaipur'], ['ahmedabad', 'jaipur'], ['ahmedabad', 'delhi'], ['ahmedabad', 'indore'],
  ['ahmedabad', 'bhuj'], ['ahmedabad', 'mountabu'],
  ['jaipur', 'udaipur'], ['jaipur', 'jodhpur'], ['jaipur', 'ajmer'], ['jaipur', 'pushkar'], ['jaipur', 'bikaner'],
  ['jaipur', 'jaisalmer'], ['jaipur', 'mumbai'], ['jaipur', 'lucknow'], ['jaipur', 'ahmedabad'], ['jaipur', 'agra'],
  ['jodhpur', 'jaisalmer'], ['jodhpur', 'udaipur'], ['jodhpur', 'ajmer'], ['jaisalmer', 'bikaner'], ['udaipur', 'ajmer'],
  ['udaipur', 'mountabu'],
  ['varanasi', 'lucknow'], ['varanasi', 'patna'], ['varanasi', 'gaya'], ['varanasi', 'agra'], ['varanasi', 'khajuraho'],
  ['varanasi', 'orchha'], ['varanasi', 'haridwar'], ['puri', 'bhubaneswar'], ['puri', 'visakhapatnam'], ['bhubaneswar', 'visakhapatnam'],
  ['guwahati', 'bagdogra'], ['guwahati', 'kolkata'], ['guwahati', 'delhi'],
  ['kochi', 'thiruvananthapuram'], ['kochi', 'alleppey'], ['kochi', 'coimbatore'], ['kochi', 'chennai'], ['kochi', 'bengaluru'],
  ['kochi', 'mumbai'], ['kochi', 'madurai'], ['alleppey', 'thiruvananthapuram'], ['madurai', 'tiruchirappalli'],
  ['madurai', 'tirupati'], ['ooty', 'coimbatore'], ['ooty', 'mysuru'], ['hampi', 'bengaluru'], ['hampi', 'hyderabad'],
  ['gokarna', 'goa'], ['gaya', 'patna'], ['gaya', 'kolkata'],
  ['lucknow', 'patna'], ['lucknow', 'haridwar'], ['lucknow', 'agra'], ['bhopal', 'ujjain'], ['bhopal', 'nagpur'],
  ['bhopal', 'indore'], ['bhopal', 'delhi'], ['ujjain', 'indore'], ['nagpur', 'raipur'], ['raipur', 'bhubaneswar'],
  ['chandigarh', 'shimla'], ['chandigarh', 'amritsar'], ['chandigarh', 'jammu'], ['jammu', 'amritsar'],
  ['haridwar', 'dehradun'], ['haridwar', 'rishikesh'], ['jimcorbett', 'delhi'], ['ranthambore', 'jaipur'],
  ['bagdogra', 'darjeeling'], ['bagdogra', 'gangtok']
];

export const BOOKING_PARTNERS = [
  {
    id: 'irctc', name: 'IRCTC', category: 'train', baseUrl: 'https://www.irctc.co.in/nget/train-search',
    fallbackUrl: 'https://www.irctc.co.in/', enabled: true, prefill: false,
    supportedParams: [], note: 'Official Indian Railways ticketing partner. Login and live availability happen on IRCTC.'
  },
  {
    id: 'makemytrip-flights', name: 'MakeMyTrip Flights', category: 'flight', baseUrl: 'https://www.makemytrip.com/flights/',
    fallbackUrl: 'https://www.makemytrip.com/', enabled: true, prefill: false,
    supportedParams: [], note: 'Search live airline inventory on the partner site. TripWeaver does not sell tickets.'
  },
  {
    id: 'easemytrip', name: 'EaseMyTrip', category: 'flight', baseUrl: 'https://www.easemytrip.com/flights.html',
    fallbackUrl: 'https://www.easemytrip.com/', enabled: true, prefill: false,
    supportedParams: [], note: 'Alternative flight search partner. Live fares are shown only on their site.'
  },
  {
    id: 'redbus', name: 'redBus', category: 'bus', baseUrl: 'https://www.redbus.in/',
    fallbackUrl: 'https://www.redbus.in/', enabled: true, prefill: false,
    supportedParams: [], note: 'Search live bus inventory on redBus. No schedule or fare is represented as live here.'
  },
  {
    id: 'abhibus', name: 'AbhiBus', category: 'bus', baseUrl: 'https://www.abhibus.com/',
    fallbackUrl: 'https://www.abhibus.com/', enabled: true, prefill: false,
    supportedParams: [], note: 'Alternative bus search partner.'
  },
  {
    id: 'ola', name: 'Ola', category: 'cab', baseUrl: 'https://book.olacabs.com/',
    fallbackUrl: 'https://www.olacabs.com/', enabled: true, prefill: false,
    supportedParams: [], note: 'Open the cab aggregator to check live availability and fares.'
  },
  {
    id: 'uber', name: 'Uber', category: 'cab', baseUrl: 'https://m.uber.com/',
    fallbackUrl: 'https://www.uber.com/in/en/', enabled: true, prefill: false,
    supportedParams: [], note: 'Open Uber to check live availability and fares.'
  },
  {
    id: 'booking', name: 'Booking.com', category: 'hotel', baseUrl: 'https://www.booking.com/searchresults.html',
    fallbackUrl: 'https://www.booking.com/',
    enabled: true, prefill: true,
    supportedParams: ['destination', 'checkin', 'checkout', 'adults', 'children', 'rooms'],
    urlTemplate: 'https://www.booking.com/searchresults.html?ss={destination}&checkin={checkin}&checkout={checkout}&group_adults={adults}&group_children={children}&no_rooms={rooms}&selected_currency=INR',
    note: 'Search results are opened on Booking.com. Prices and availability are live only there.'
  },
  {
    id: 'goibibo', name: 'Goibibo', category: 'hotel', baseUrl: 'https://www.goibibo.com/hotels/',
    fallbackUrl: 'https://www.goibibo.com/', enabled: true, prefill: false,
    supportedParams: [], note: 'Alternative hotel search partner. Verify live pricing on Goibibo.'
  },
  {
    id: 'airbnb', name: 'Airbnb', category: 'hotel', baseUrl: 'https://www.airbnb.co.in/',
    fallbackUrl: 'https://www.airbnb.co.in/', enabled: true, prefill: true,
    supportedParams: ['destination', 'checkin', 'checkout', 'adults'],
    urlTemplate: 'https://www.airbnb.co.in/s/{destination}/homes?checkin={checkin}&checkout={checkout}&adults={adults}',
    note: 'Best-effort search link; Airbnb may ask you to confirm dates on its site.'
  },
  {
    id: 'viator', name: 'Viator', category: 'activity', baseUrl: 'https://www.viator.com/',
    fallbackUrl: 'https://www.viator.com/', enabled: true, prefill: true,
    supportedParams: ['destination'], urlTemplate: 'https://www.viator.com/searchResults/all?text={destination}',
    note: 'Best-effort activity search. Live availability is controlled by Viator and its operators.'
  },
  {
    id: 'getyourguide', name: 'GetYourGuide', category: 'activity', baseUrl: 'https://www.getyourguide.com/',
    fallbackUrl: 'https://www.getyourguide.com/', enabled: true, prefill: true,
    supportedParams: ['destination'], urlTemplate: 'https://www.getyourguide.com/s/?q={destination}',
    note: 'Best-effort activity search. Live availability is controlled by GetYourGuide.'
  },
  {
    id: 'google-maps', name: 'Google Maps Directions', category: 'maps', baseUrl: 'https://www.google.com/maps/',
    fallbackUrl: 'https://www.google.com/maps/', enabled: true, prefill: true,
    supportedParams: ['origin', 'destination'], urlTemplate: 'https://www.google.com/maps/dir/?api=1&origin={origin}&destination={destination}&travelmode=driving',
    note: 'Opens driving directions in a new tab for self-drive comparison.'
  }
];

export const TRANSPORT_PROVIDERS = [
  { id: 'indian-railways', name: 'Indian Railways (search via IRCTC)', mode: 'train', website: 'https://www.irctc.co.in/', dataStatus: 'SCHEDULED', bookingPartnerId: 'irctc', note: 'Corridor and duration estimates are illustrative. Verify trains, classes and availability on IRCTC.' },
  { id: 'multiple-airlines', name: 'Multiple airlines', mode: 'flight', website: 'https://www.makemytrip.com/flights/', dataStatus: 'ESTIMATED', bookingPartnerId: 'makemytrip-flights', note: 'Airlines and schedules are not represented as live; search a booking partner for real flights.' },
  { id: 'state-private-buses', name: 'State & private bus operators', mode: 'bus', website: 'https://www.redbus.in/', dataStatus: 'DEMO', bookingPartnerId: 'redbus', note: 'Illustrative coach corridor. Live operators and seats must be checked on a bus marketplace.' },
  { id: 'outstation-cabs', name: 'Outstation cab aggregators', mode: 'cab', website: 'https://www.olacabs.com/', dataStatus: 'ESTIMATED', bookingPartnerId: 'ola', note: 'Estimated road fare; actual cab quotes come from the operator.' },
  { id: 'self-drive', name: 'Self-drive (your own vehicle)', mode: 'self-drive', website: 'https://www.google.com/maps/', dataStatus: 'ESTIMATED', bookingPartnerId: 'google-maps', note: 'Fuel and toll estimates use editable assumptions and are not live prices.' }
];

const catalog = buildCatalog([...DESTINATIONS_NORTH, ...DESTINATIONS_SOUTH, ...DESTINATIONS_EAST]);

export const DESTINATIONS = catalog.destinations;
export const DESTINATION_BY_ID = Object.fromEntries(DESTINATIONS.map((d) => [d.id, d]));
export const ATTRACTIONS = catalog.attractions;
export const HOTELS = catalog.hotels;
export const ACTIVITIES = catalog.activities;
export const RESTAURANTS = catalog.restaurants;

export const DESTINATION_SUMMARIES = DESTINATIONS.map((d) => ({
  id: d.id,
  name: d.name,
  cityId: d.cityId,
  stateId: d.stateId,
  stateName: d.stateName,
  region: d.region,
  tagline: d.tagline,
  overview: d.overview,
  categories: d.categories,
  bestTime: d.bestTime,
  recommendedDays: d.recommendedDays,
  dailyBudget: d.dailyBudget,
  lat: d.lat,
  lng: d.lng,
  heroImage: d.heroImage,
  heroImageCredit: d.heroImageCredit,
  featured: d.featured,
  trending: d.trending,
  weekend: d.weekend,
  budgetFriendly: d.budgetFriendly,
  offbeat: d.offbeat,
  dataStatus: d.dataStatus,
  editorialUpdated: d.editorialUpdated
}));

export const CONTENT = {
  states: STATES,
  cities: CITIES,
  categories: CATEGORIES,
  purposes: TRIP_PURPOSES,
  destinations: DESTINATIONS,
  attractions: ATTRACTIONS,
  hotels: HOTELS,
  activities: ACTIVITIES,
  restaurants: RESTAURANTS,
  festivals: FESTIVALS,
  festivalCategories: FESTIVAL_CATEGORIES,
  bookingPartners: BOOKING_PARTNERS,
  transportProviders: TRANSPORT_PROVIDERS,
  railCorridors: RAIL_CORRIDORS,
  emergencyResources: EMERGENCY_RESOURCES,
  safetyGuidance: SAFETY_GUIDANCE,
  packingTemplates: PACKING_TEMPLATES
};

export { CITIES, CITY_BY_ID, STATES, CATEGORIES, TRIP_PURPOSES, PACKING_TEMPLATES, EMERGENCY_RESOURCES, SAFETY_GUIDANCE, FESTIVALS, FESTIVAL_CATEGORIES };
