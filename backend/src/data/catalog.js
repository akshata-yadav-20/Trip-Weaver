import { CITY_BY_ID } from './cities.js';
import { DESTINATION_IMAGES } from './images.js';
import { STATES } from './reference.js';

const STATE_BY_ID = Object.fromEntries(STATES.map((s) => [s.id, s]));

const slug = (value) =>
  String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const stripQuery = (url) => (url ? String(url).split('?')[0] : null);
const round = (n, unit) => Math.max(unit, Math.round(n / unit) * unit);

const PLACEHOLDER = '/assets/img/placeholder.svg';

const STAY_ARCHETYPES = {
  heritage: { suffix: 'Heritage Courtyard', type: 'Heritage stay', amenities: ['Breakfast', 'Wi-Fi', 'Courtyard', 'Air conditioning', 'Family-friendly'], blurb: 'A restored courtyard home with a shaded veranda and local breakfast.' },
  nature: { suffix: 'Riverside Retreat', type: 'Eco lodge', amenities: ['Breakfast', 'Wi-Fi', 'Garden', 'Nature walks', 'Parking'], blurb: 'A low-rise retreat close to the water and walking trails.' },
  beach: { suffix: 'Coastal House', type: 'Boutique resort', amenities: ['Breakfast', 'Wi-Fi', 'Pool', 'Beach access', 'Restaurant'], blurb: 'A breezy coastal address with simple rooms and an outdoor pool.' },
  city: { suffix: 'House Hotel', type: 'Boutique hotel', amenities: ['Breakfast', 'Wi-Fi', 'Air conditioning', 'Café', 'Parking'], blurb: 'A small design-led hotel within walking distance of the main neighbourhoods.' },
  mountain: { suffix: 'Mountain Lodge', type: 'Mountain lodge', amenities: ['Breakfast', 'Heating', 'Wi-Fi', 'Mountain views', 'Parking'], blurb: 'A snug lodge with valley-facing rooms and a shared fireplace.' },
  hostel: { suffix: 'Travellers Hostel', type: 'Hostel', amenities: ['Wi-Fi', 'Shared kitchen', 'Common room', 'Lockers', 'Laundry'], blurb: 'A sociable, wallet-friendly base with private and dorm rooms.' }
};

function imagesFor(destination) {
  const source = DESTINATION_IMAGES[destination.id] || {};
  const dislike = /(map of|1911 map|cremation|railway station|main gate|locator|diagram|logo)/i;
  const raw = source.images || [];
  const vetted = raw.filter((image) => !dislike.test(`${image.caption || ''} ${image.url || ''}`));
  const images = (vetted.length ? vetted : raw).map((image) => ({
    url: stripQuery(image.url) || PLACEHOLDER,
    thumbUrl: stripQuery(image.thumbUrl || image.url) || PLACEHOLDER,
    caption: image.caption || destination.name,
    credit: image.author || 'Wikimedia contributor',
    license: image.license || 'See file page',
    sourceUrl: image.sourceUrl,
    origin: image.origin || 'Wikimedia Commons'
  }));
  if (!images.length) {
    images.push({
      url: PLACEHOLDER,
      thumbUrl: PLACEHOLDER,
      caption: `${destination.name} — editorial placeholder`,
      credit: 'TripWeaver India',
      license: 'Original',
      sourceUrl: null,
      origin: 'TripWeaver'
    });
  }
  return images;
}

const toPublicDestination = (d, all) => {
  const city = CITY_BY_ID[d.cityId];
  if (!city) throw new Error(`Unknown city "${d.cityId}" for destination "${d.id}"`);
  const images = imagesFor(d);
  const nearby = all
    .filter((x) => x.id !== d.id)
    .map((x) => {
      const c = CITY_BY_ID[x.cityId];
      const dx = (c.lng - city.lng) * Math.cos(((city.lat + c.lat) / 2) * (Math.PI / 180));
      const dy = c.lat - city.lat;
      return { id: x.id, name: x.name, distanceKm: Math.round(Math.sqrt(dx * dx + dy * dy) * 111) };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 4);

  return {
    ...d,
    stateName: STATE_BY_ID[city.stateId]?.name || city.stateId,
    region: STATE_BY_ID[city.stateId]?.region || 'India',
    city,
    lat: city.lat,
    lng: city.lng,
    heroImage: images[0].url,
    heroImageCredit: images[0],
    images,
    wikiUrl: DESTINATION_IMAGES[d.id]?.wikiUrl || null,
    nearbyDestinations: nearby,
    attractions: d.attractions.map((attraction, index) => ({
      ...attraction,
      id: `${d.id}-${slug(attraction.name)}`,
      destinationId: d.id,
      destinationName: d.name,
      image: images[(index + 1) % images.length]?.url || PLACEHOLDER,
      dataStatus: 'CURATED',
      sourceUrl: attraction.sourceUrl || DESTINATION_IMAGES[d.id]?.wikiUrl || null
    })),
    experiences: d.experiences.map((experience, index) => ({
      ...experience,
      id: `${d.id}-${slug(experience.name)}`,
      destinationId: d.id,
      destinationName: d.name,
      image: images[(index + 2) % images.length]?.url || PLACEHOLDER,
      dataStatus: 'CURATED',
      bookingPartnerId: index % 2 ? 'getyourguide' : 'viator'
    })),
    foods: d.foods,
    dataStatus: 'CURATED'
  };
};

export function buildCatalog(destinationSource) {
  const publicDestinations = destinationSource.map((d) => {
    const city = CITY_BY_ID[d.cityId];
    return {
      ...d,
      lat: city?.lat,
      lng: city?.lng,
      stateId: d.stateId || city?.stateId
    };
  });
  // second pass gives nearby links
  const destinations = publicDestinations.map((d) => toPublicDestination(d, publicDestinations));

  const attractions = destinations.flatMap((d) => d.attractions);
  const activities = destinations.flatMap((d) => d.experiences);

  const hotels = destinations.flatMap((d, dIndex) => {
    const category = d.categories.includes('beaches')
      ? 'beach'
      : d.categories.includes('historical') || d.categories.includes('cultural')
        ? 'heritage'
        : d.categories.includes('mountains')
          ? 'mountain'
          : ['nature', 'waterfalls'].some((c) => d.categories.includes(c))
            ? 'nature'
            : 'city';
    const picks = [category, 'city', 'hostel'];
    return picks.map((key, index) => {
      const archetype = STAY_ARCHETYPES[key];
      const priceBase = key === 'hostel' ? d.dailyBudget.budget * 0.35 : key === 'city' ? d.dailyBudget.mid * 0.8 : d.dailyBudget.comfort * 0.5;
      let name;
      if (key === 'hostel') name = `${d.name} Backpackers`;
      else if (key === 'city') name = `The ${d.name} House`;
      else name = `${d.name} ${archetype.suffix}`;
      return {
        id: `hotel-${d.id}-${index + 1}`,
        destinationId: d.id,
        destinationName: d.name,
        name,
        type: archetype.type,
        description: `${archetype.blurb} Demonstration stay style for ${d.name}; this is not a live property listing.`,
        priceFrom: round(priceBase, 100),
        priceNote: 'Indicative demo rate per night; verify live availability with a partner.',
        currency: 'INR',
        amenities: archetype.amenities,
        rating: null,
        reviewCount: 0,
        addressArea: index === 0 ? `Near ${d.attractions[0]?.name || 'the centre'}` : 'Central area',
        lat: d.lat + (index - 1) * 0.012,
        lng: d.lng + (index - 1) * 0.01,
        images: [d.images[(dIndex + index) % d.images.length]?.url || PLACEHOLDER],
        imageCredits: d.images,
        nearbyAttractions: d.attractions.slice(0, 3).map((a) => a.name),
        dataStatus: 'DEMO',
        bookingPartnerIds: ['booking', 'goibibo'],
        checkIn: null,
        checkOut: null
      };
    });
  });

  const restaurants = destinations.flatMap((d) => {
    const seen = new Set();
    return d.foods
      .map((item) => ({ item, place: item.where }))
      .filter(({ place }) => {
        const key = place.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 3)
      .map(({ item, place }, index) => ({
        id: `restaurant-${d.id}-${index + 1}`,
        destinationId: d.id,
        destinationName: d.name,
        name: place,
        cuisine: d.categories.includes('food') ? 'Regional Indian' : 'Local Indian',
        specialty: item.name,
        description: `${item.description} Editorially suggested food area for ${d.name}; opening hours and availability change.`,
        type: item.type,
        priceBand: d.dailyBudget.budget < 2000 ? '₹' : '₹₹',
        rating: null,
        lat: d.lat + (index - 1) * 0.006,
        lng: d.lng + (index - 1) * 0.006,
        dataStatus: 'CURATED',
        sourceNote: 'Area/market suggestion curated by TripWeaver. Verify the venue independently.'
      }));
  });

  return { destinations, attractions, hotels, activities, restaurants };
}
