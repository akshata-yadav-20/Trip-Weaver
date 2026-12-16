/**
 * All stay-platform URLs live here.
 *
 * Search parameter formats for these platforms could not be verified, so the
 * links intentionally open each platform's official hotels page. Do not add
 * query parameters by guesswork. When a format is verified, set it with
 * URLSearchParams so user input is always encoded, for example:
 *
 *   url.searchParams.set('verifiedParam', search.city);
 *
 * Affiliate IDs belong in AFFILIATE_IDS below. Do not append them to a URL
 * until the affiliate programme's parameter format has been confirmed.
 */

export const AFFILIATE_IDS = {
  booking: '', // Add the Booking.com affiliate ID here.
  makemytrip: '', // Add the MakeMyTrip affiliate/partner ID here.
  goibibo: '' // Add the Goibibo affiliate/partner ID here.
};

const HOTELS_PAGES = {
  booking: 'https://www.booking.com/',
  makemytrip: 'https://www.makemytrip.com/hotels/',
  goibibo: 'https://www.goibibo.com/hotels/'
};

function officialHotelsPage(platformId) {
  return {
    url: new URL(HOTELS_PAGES[platformId]).toString(),
    acceptsSearch: false
  };
}

export const STAY_PLATFORMS = [
  {
    id: 'booking',
    name: 'Booking.com',
    mark: 'B',
    description: 'Hotels, homestays and apartments across India and beyond.',
    buildUrl() {
      return officialHotelsPage('booking');
    },
    guidance(search) {
      return `Enter ${search.city}, your dates, ${search.adults} adult${search.adults === 1 ? '' : 's'} and ${search.rooms} room${search.rooms === 1 ? '' : 's'} on Booking.com.`;
    }
  },
  {
    id: 'makemytrip',
    name: 'MakeMyTrip',
    mark: 'M',
    description: 'Indian hotels, homestays and holiday stays from MakeMyTrip.',
    buildUrl() {
      return officialHotelsPage('makemytrip');
    },
    guidance(search) {
      return `Enter ${search.city}, your dates, ${search.adults} adult${search.adults === 1 ? '' : 's'} and ${search.rooms} room${search.rooms === 1 ? '' : 's'} on MakeMyTrip.`;
    }
  },
  {
    id: 'goibibo',
    name: 'Goibibo',
    mark: 'G',
    description: 'Hotel options across India from Goibibo.',
    buildUrl() {
      return officialHotelsPage('goibibo');
    },
    guidance(search) {
      return `Enter ${search.city}, your dates, ${search.adults} adult${search.adults === 1 ? '' : 's'} and ${search.rooms} room${search.rooms === 1 ? '' : 's'} on Goibibo.`;
    }
  }
];

export function buildStayLinks(search) {
  return STAY_PLATFORMS.map((platform) => {
    const link = platform.buildUrl(search);
    return {
      ...platform,
      ...link,
      guidance: platform.guidance(search)
    };
  });
}
