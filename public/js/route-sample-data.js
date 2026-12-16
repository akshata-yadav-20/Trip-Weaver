/**
 * Illustrative route data only. Times, fares and providers are sample values,
 * not live availability. Replace this file's consumers with a real API through
 * getRoutes() in route-planner.js when one is available.
 *
 * Leg shape:
 * - start/end: { place, day, time } where day is an offset from the chosen date
 * - fareType: "per-person" or "vehicle" (shared/private cab fares are per vehicle)
 * - link: an official platform page, never a guessed search URL
 */

export const SAMPLE_CITY_PAIRS = [
  { from: 'Indore', to: 'Manali' },
  { from: 'Mumbai', to: 'Goa' },
  { from: 'Delhi', to: 'Jaipur' }
];

export const SAMPLE_ROUTES = {
  'Indore|Manali': [
    {
      id: 'ind-man-value',
      label: 'Flight + overnight bus',
      legs: [
        {
          mode: 'flight',
          start: { place: 'Indore', day: 0, time: '18:00' },
          end: { place: 'Delhi', day: 0, time: '19:25' },
          fare: 4200,
          fareType: 'per-person',
          provider: 'IndiGo',
          link: 'https://www.goindigo.in/'
        },
        {
          mode: 'bus',
          start: { place: 'Delhi', day: 0, time: '21:30' },
          end: { place: 'Manali', day: 1, time: '09:30' },
          fare: 1200,
          fareType: 'per-person',
          provider: 'HRTC Volvo',
          link: 'https://www.redbus.in/'
        }
      ]
    },
    {
      id: 'ind-man-fast',
      label: 'Two flights + hill cab',
      legs: [
        {
          mode: 'flight',
          start: { place: 'Indore', day: 0, time: '06:00' },
          end: { place: 'Delhi', day: 0, time: '07:25' },
          fare: 4200,
          fareType: 'per-person',
          provider: 'IndiGo',
          link: 'https://www.goindigo.in/'
        },
        {
          mode: 'flight',
          start: { place: 'Delhi', day: 0, time: '08:30' },
          end: { place: 'Kullu', day: 0, time: '09:50' },
          fare: 5200,
          fareType: 'per-person',
          provider: 'Air India',
          link: 'https://www.airindia.com/'
        },
        {
          mode: 'cab',
          start: { place: 'Kullu', day: 0, time: '10:20' },
          end: { place: 'Manali', day: 0, time: '11:30' },
          fare: 1200,
          fareType: 'vehicle',
          provider: 'Local taxi',
          link: 'https://www.makemytrip.com/cabs/'
        }
      ]
    },
    {
      id: 'ind-man-cheap',
      label: 'Sleeper train + hill bus',
      legs: [
        {
          mode: 'train',
          start: { place: 'Indore', day: 0, time: '06:00' },
          end: { place: 'Delhi', day: 0, time: '18:00' },
          fare: 850,
          fareType: 'per-person',
          provider: 'Indian Railways',
          link: 'https://www.irctc.co.in/'
        },
        {
          mode: 'bus',
          start: { place: 'Delhi', day: 1, time: '06:00' },
          end: { place: 'Manali', day: 1, time: '18:00' },
          fare: 900,
          fareType: 'per-person',
          provider: 'HRTC',
          link: 'https://www.redbus.in/'
        }
      ]
    }
  ],
  'Mumbai|Goa': [
    {
      id: 'mum-goa-fast',
      label: 'Direct flight',
      legs: [
        {
          mode: 'flight',
          start: { place: 'Mumbai', day: 0, time: '08:00' },
          end: { place: 'Goa', day: 0, time: '09:10' },
          fare: 3800,
          fareType: 'per-person',
          provider: 'IndiGo',
          link: 'https://www.goindigo.in/'
        }
      ]
    },
    {
      id: 'mum-goa-cheap',
      label: 'Direct overnight train',
      legs: [
        {
          mode: 'train',
          start: { place: 'Mumbai', day: 0, time: '22:00' },
          end: { place: 'Goa', day: 1, time: '08:30' },
          fare: 750,
          fareType: 'per-person',
          provider: 'Konkan Railway',
          link: 'https://www.irctc.co.in/'
        }
      ]
    },
    {
      id: 'mum-goa-value',
      label: 'Overnight bus + beach cab',
      legs: [
        {
          mode: 'bus',
          start: { place: 'Mumbai', day: 0, time: '20:00' },
          end: { place: 'Panaji', day: 1, time: '06:30' },
          fare: 950,
          fareType: 'per-person',
          provider: 'VRL Travels',
          link: 'https://www.redbus.in/'
        },
        {
          mode: 'cab',
          start: { place: 'Panaji', day: 1, time: '07:30' },
          end: { place: 'Candolim', day: 1, time: '08:15' },
          fare: 650,
          fareType: 'vehicle',
          provider: 'Local taxi',
          link: 'https://www.makemytrip.com/cabs/'
        }
      ]
    }
  ],
  'Delhi|Jaipur': [
    {
      id: 'del-jai-fast',
      label: 'Shared AC cab',
      legs: [
        {
          mode: 'cab',
          start: { place: 'Delhi', day: 0, time: '09:00' },
          end: { place: 'Jaipur', day: 0, time: '13:15' },
          fare: 4200,
          fareType: 'vehicle',
          provider: 'Shared AC cab',
          link: 'https://www.makemytrip.com/cabs/'
        }
      ]
    },
    {
      id: 'del-jai-cheap',
      label: 'Direct bus',
      legs: [
        {
          mode: 'bus',
          start: { place: 'Delhi', day: 0, time: '07:00' },
          end: { place: 'Jaipur', day: 0, time: '12:30' },
          fare: 350,
          fareType: 'per-person',
          provider: 'RS Yadav Travels',
          link: 'https://www.redbus.in/'
        }
      ]
    },
    {
      id: 'del-jai-value',
      label: 'Morning train',
      legs: [
        {
          mode: 'train',
          start: { place: 'Delhi', day: 0, time: '06:10' },
          end: { place: 'Jaipur', day: 0, time: '10:40' },
          fare: 450,
          fareType: 'per-person',
          provider: 'Indian Railways',
          link: 'https://www.irctc.co.in/'
        }
      ]
    }
  ]
};
