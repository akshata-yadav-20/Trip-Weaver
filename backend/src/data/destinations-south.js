const a = (name, description, category, opts = {}) => ({
  name, description, category,
  entryFee: opts.fee || 'Free',
  entryNote: opts.note || 'Check current timings and tickets locally before visiting.',
  timings: opts.time || null,
  lat: opts.lat, lng: opts.lng,
  hidden: Boolean(opts.hidden),
  sourceUrl: opts.source ? `https://en.wikipedia.org/wiki/${opts.source}` : null
});
const food = (name, description, type, where) => ({ name, description, type, where });
const exp = (name, description, category, duration, priceFrom) => ({ name, description, category, duration, priceFrom });

export const DESTINATIONS_SOUTH = [
  {
    id: 'goa', name: 'Goa', cityId: 'goa', stateId: 'goa', wikiTitle: 'Goa',
    tagline: 'Beach mornings, Portuguese lanes and a sunset for every day',
    overview: 'Goa is many trips in one: the north’s beach cafés, the south’s quiet sands, the Latin quarter of Panaji and the spice country inland. Choose a base wisely; traffic between north and south can eat a whole afternoon.',
    categories: ['beaches', 'cultural', 'food', 'weekend'],
    bestTime: 'November–February', bestMonths: [11, 12, 1, 2], recommendedDays: [3, 5],
    dailyBudget: { budget: 2200, mid: 5000, comfort: 14000 },
    featured: true, trending: true, weekend: true, budgetFriendly: false, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-19',
    attractions: [
      a('Fontainhas Latin Quarter', 'Panaji’s ochre-and-blue Portuguese quarter, best explored on foot in the early morning.', 'heritage', { fee: 'Free', lat: 15.4989, lng: 73.8314, source: 'Fontainhas' }),
      a('Palolem Beach', 'A crescent of palm-lined sand in south Goa, calm enough for a beginner swim at the right tide.', 'beach', { fee: 'Free', lat: 15.01, lng: 74.023, source: 'Palolem' }),
      a('Basilica of Bom Jesus', 'A UNESCO-listed baroque church in Old Goa, holding the relics of St Francis Xavier.', 'heritage', { fee: 'Free', lat: 15.5009, lng: 73.9116, source: 'Basilica_of_Bom_Jesus' }),
      a('Netravali bubble lake', 'A quiet forest lake with a strange bubbling spring, far from the beach circuit.', 'nature', { fee: 'Free', lat: 15.15, lng: 74.2, hidden: true, source: 'Netravali' })
    ],
    foods: [
      food('Fish curry rice', 'Goa’s daily staple: tangy coconut curry with rice and fried fish.', 'nonveg', 'Local konkani eateries'),
      food('Prawn balchão', 'A spicy, vinegary prawn preserve with Goan bread.', 'nonveg', 'Panaji family restaurants'),
      food('Bebinca', 'A layered coconut-milk dessert, best warm.', 'veg', 'Old Goa bakeries'),
      food('Poi with choris pao', 'Goan bread with spicy pork sausage, for breakfast.', 'nonveg', 'Panaji bakeries')
    ],
    experiences: [
      exp('Latin quarter photo walk', 'A slow guided walk through Fontainhas’ lanes and azulejo tiles.', 'photography', '2 hours', 1200),
      exp('Spice farm lunch', 'Walk a working spice plantation and eat a Goan lunch.', 'food', 'Half day', 1600),
      exp('Sunset kayak in Nerul', 'A guided paddle through mangroves and backwaters with birdlife.', 'adventure', '2 hours', 1400)
    ],
    tips: ['Rent a scooter only with a valid licence and helmet; police checks are common.', 'Shack prices vary widely; confirm the rate before ordering seafood by weight.', 'North Goa is party-forward; south Goa is quieter and better for families.', 'Avoid swimming near rocks and during red-flag conditions.'],
    safety: ['Tides and undertows can be strong; follow lifeguard flags.', 'Do not leave valuables unattended on the beach.'],
    shopping: ['Anjuna flea market (seasonal) for crafts', 'Panaji for Goan spices and cashew'],
    sunriseSpots: ['Palolem beach', 'Miramar promenade'],
    localTransport: 'Scooters and app cabs are the main options; buses are cheap but slow. Parking is scarce around popular beaches. Use a local taxi for late nights.',
    nearby: ['old-goa', 'dudhsagar', 'divar-island'],
    imageAccent: 'ocean'
  },
  {
    id: 'munnar', name: 'Munnar', cityId: 'munnar', stateId: 'kerala', wikiTitle: 'Munnar',
    tagline: 'Tea hills, misty mornings and the slow road to Top Station',
    overview: 'Munnar’s tea estates roll across the Western Ghats in shades of green that almost look edited. The town itself is busy; the best stays are in the surrounding estates. Give yourself a full day for the quieter Kolukkumalai or Chinnakanal side.',
    categories: ['mountains', 'nature', 'weekend', 'food'],
    bestTime: 'September–March', bestMonths: [9, 10, 11, 12, 1, 2, 3], recommendedDays: [2, 3],
    dailyBudget: { budget: 1900, mid: 4200, comfort: 10000 },
    featured: true, trending: false, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-09',
    attractions: [
      a('Tea Museum and estate', 'A working tea museum that explains the leaf-to-cup process, run by a local plantation company.', 'food', { fee: 'Ticketed', lat: 10.093, lng: 77.058, source: 'Tea_Museum,_Munnar' }),
      a('Top Station', 'A high viewpoint over the Western Ghats, often above the clouds, reached by a winding estate road.', 'nature', { fee: 'Ticketed (vehicle)', lat: 10.123, lng: 77.246, source: 'Top_Station' }),
      a('Eravikulam National Park', 'A protected grassland home to the Nilgiri tahr, with a bus-and-walk trail; closed during calving season.', 'wildlife', { fee: 'Ticketed (forest)', note: 'Check opening dates; the park closes during the tahr calving season.', lat: 10.2, lng: 77.05, source: 'Eravikulam_National_Park' }),
      a('Kolukkumalai sunrise', 'The world’s highest tea estate, reached by a rough jeep track for a famous sunrise above the clouds.', 'nature', { fee: 'Jeep package', lat: 9.997, lng: 77.2, hidden: true })
    ],
    foods: [
      food('Kerala sadya', 'A vegetarian feast on a banana leaf with avial, thoran and payasam.', 'veg', 'Munnar local restaurants'),
      food('Appam and stew', 'Lacy rice pancakes with a mild coconut vegetable stew.', 'veg', 'Homestay breakfasts'),
      food('Cardamom tea', 'Estate tea brewed with local cardamom.', 'veg', 'Any tea shop'),
      food('Beef fry (Kerala style)', 'A spicy, crisp beef preparation; ask for less heat if needed.', 'nonveg', 'Local toddy-shop-style restaurants')
    ],
    experiences: [
      exp('Tea plucking walk', 'Walk with a plucker and learn the two-leaves-and-a-bud rule.', 'food', '2 hours', 600),
      exp('Kolukkumalai jeep sunrise', 'A pre-dawn shared jeep through tea fields to the viewpoint.', 'nature', '5 hours', 1800),
      exp('Spice garden tour', 'Cardamom, pepper and cinnamon in a small family garden.', 'nature', '1.5 hours', 400)
    ],
    tips: ['Eravikulam closes for calving; check before planning.', 'Hill roads are narrow; avoid driving at night.', 'Carry a light raincoat even in winter.', 'Buy tea directly from estate outlets, not roadside “factory” shops.'],
    safety: ['Landslides can close estate roads in monsoon.', 'Leeches are common on forest trails after rain; wear covered shoes.'],
    shopping: ['Munnar town for tea and spices', 'Estate outlets for single-origin tea'],
    sunriseSpots: ['Kolukkumalai', 'Top Station'],
    localTransport: 'Local buses connect the town and nearby estates, but are infrequent. A taxi or self-drive (with hill-driving experience) is more practical. Jeeps are needed for Kolukkumalai.',
    nearby: ['thekkady', 'idukki', 'alleppey'],
    imageAccent: 'tea'
  },
  {
    id: 'alleppey', name: 'Alappuzha', cityId: 'alleppey', stateId: 'kerala', wikiTitle: 'Alappuzha',
    tagline: 'Backwater mornings and a houseboat that moves at river speed',
    overview: 'Alappuzha is the doorway to Kerala’s backwaters. A houseboat or a smaller country boat reveals a network of canals, paddy fields and village life. Overnight houseboats are popular; day cruises and homestays leave a lighter footprint.',
    categories: ['nature', 'beaches', 'food', 'weekend'],
    bestTime: 'September–March', bestMonths: [9, 10, 11, 12, 1, 2, 3], recommendedDays: [2, 3],
    dailyBudget: { budget: 2000, mid: 4500, comfort: 12000 },
    featured: true, trending: false, weekend: true, budgetFriendly: false, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-06',
    attractions: [
      a('Vembanad backwaters', 'A vast lake-and-canal system best seen from a country boat or a small houseboat.', 'nature', { fee: 'Boat packages vary', lat: 9.6, lng: 76.4, source: 'Vembanad' }),
      a('Alappuzha Beach', 'A long beach with a pier and lighthouse, livelier at sunset.', 'beach', { fee: 'Free', lat: 9.491, lng: 76.318, source: 'Alappuzha_Beach' }),
      a('Pathiramanal Island', 'A small bird island in Vembanad lake, reached by boat and best at dawn.', 'nature', { fee: 'Boat fee', lat: 9.616, lng: 76.39, hidden: true, source: 'Pathiramanal' }),
      a('Champakulam village', 'A quiet backwater village with an old church and coir-making households.', 'culture', { fee: 'Free', lat: 9.4, lng: 76.4, hidden: true })
    ],
    foods: [
      food('Karimeen pollichathu', 'Pearl-spot fish marinated in spices and grilled in a banana leaf.', 'nonveg', 'Backwater restaurants'),
      food('Kerala sadya', 'A banana-leaf feast with rice, sambar, avial and payasam.', 'veg', 'Local restaurants'),
      food('Puttu and kadala curry', 'Steamed rice cylinders with black chickpea curry.', 'veg', 'Breakfast joints'),
      food('Tender coconut', 'A roadside essential while exploring the canals.', 'veg', 'Everywhere')
    ],
    experiences: [
      exp('Country boat canal cruise', 'A smaller, quieter boat through narrow canals and paddy fields.', 'nature', '3 hours', 1200),
      exp('Houseboat overnight', 'A traditional kettuvallam with a cook and a slow backwater route.', 'nature', 'Overnight', 7000),
      exp('Coir village walk', 'See how coconut fibre becomes rope and mats in a village workshop.', 'craft', '2 hours', 500)
    ],
    tips: ['Choose a houseboat with clear waste-disposal practices and a licensed operator.', 'Smaller country boats can reach canals that large houseboats cannot.', 'The best light is early morning; stay overnight to see it.', 'Confirm whether alcohol and food are included in the houseboat rate.'],
    safety: ['Life jackets should be worn on small boats and at night.', 'Do not swim in the backwaters; currents and boat traffic are hazards.'],
    shopping: ['Coir products from village cooperatives', 'Alappuzha market for spices'],
    sunriseSpots: ['Vembanad canal banks', 'Alappuzha pier'],
    localTransport: 'Ferries and country boats are the most atmospheric way to move. Autos cover short town trips. Houseboats depart from designated jetty areas; check the licence and safety equipment.',
    nearby: ['kumarakom', 'marari', 'kochi'],
    imageAccent: 'lagoon'
  },
  {
    id: 'kochi', name: 'Kochi', cityId: 'kochi', stateId: 'kerala', wikiTitle: 'Kochi',
    tagline: 'Harbour history, pepper air and Fort Kochi’s slow lanes',
    overview: 'Kochi layers Portuguese, Dutch, British and Malayali histories into a walkable harbour city. Fort Kochi’s lanes, the Chinese fishing nets and Mattancherry’s spice warehouses make a rich two-day visit. Use it as a gateway to the backwaters.',
    categories: ['cultural', 'food', 'historical', 'weekend'],
    bestTime: 'October–March', bestMonths: [10, 11, 12, 1, 2, 3], recommendedDays: [2, 3],
    dailyBudget: { budget: 2100, mid: 4500, comfort: 11000 },
    featured: false, trending: true, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-11',
    attractions: [
      a('Fort Kochi and Chinese fishing nets', 'The waterfront shade of giant cantilevered nets, with colonial warehouses behind.', 'heritage', { fee: 'Free', lat: 9.968, lng: 76.242, source: 'Chinese_fishing_nets' }),
      a('Mattancherry Palace', 'A Portuguese-built palace with Kerala murals and Dutch additions, near Jew Town.', 'heritage', { fee: 'Ticketed (ASI)', lat: 9.958, lng: 76.259, source: 'Mattancherry_Palace' }),
      a('Paradesi Synagogue', 'A 16th-century synagogue with hand-painted tiles in the old Jew Town quarter.', 'heritage', { fee: 'Ticketed', lat: 9.957, lng: 76.259, source: 'Paradesi_Synagogue' }),
      a('Kashi Art Café and Bazaar Road', 'A quiet gallery-and-café corner that anchors Fort Kochi’s contemporary art scene.', 'culture', { fee: 'Free', lat: 9.965, lng: 76.242, hidden: true })
    ],
    foods: [
      food('Kerala fish moilee', 'A gentle coconut-milk fish curry, best with appam.', 'nonveg', 'Fort Kochi restaurants'),
      food('Meen pollichathu', 'Fish wrapped in banana leaf with a spiced masala.', 'nonveg', 'Mattancherry eateries'),
      food('Appam and stew', 'Lacy pancakes with a fragrant coconut stew.', 'veg', 'Breakfast cafés'),
      food('Beef ularthiyathu', 'Slow-roasted Kerala beef with coconut slivers and pepper.', 'nonveg', 'Local family restaurants')
    ],
    experiences: [
      exp('Fort Kochi heritage walk', 'A guide-led loop through churches, warehouses and colonial streets.', 'heritage', '2.5 hours', 900),
      exp('Kerala cooking class', 'Shop in the spice market, then cook fish moilee and appam.', 'food', '3 hours', 1800),
      exp('Kathakali performance', 'A short explanation of the makeup and mudras before a performance.', 'culture', '1.5 hours', 600)
    ],
    tips: ['Fort Kochi is best explored on foot or by bicycle.', 'The synagogue is closed on Fridays and Saturdays; check timings.', 'Spice shops in Mattancherry sell excellent pepper and cardamom.', 'Kochi’s monsoon is intense; plan indoor afternoons in June–August.'],
    safety: ['Fishing-net platforms are not safe to climb.', 'Use licensed ferries; the harbour has heavy traffic.'],
    shopping: ['Jew Town for spices and antiques', 'Fort Kochi for contemporary art'],
    sunriseSpots: ['Fort Kochi beach promenade', 'Cherai beach'],
    localTransport: 'Ferries connect Fort Kochi, Mattancherry and Ernakulam; the metro serves Ernakulam. Autos are easy. Walking is the best way around Fort Kochi.',
    nearby: ['alleppey', 'cherai', 'munnar'],
    imageAccent: 'terracotta'
  },
  {
    id: 'hampi', name: 'Hampi', cityId: 'hampi', stateId: 'karnataka', wikiTitle: 'Hampi',
    tagline: 'Boulder fields and a ruined empire that still feels alive',
    overview: 'Hampi’s Vijayanagara ruins spread across a surreal landscape of granite boulders and banana plantations. Stay on the river’s south bank for cafés and sunsets, then cross early to explore the temples before the heat.',
    categories: ['historical', 'cultural', 'offbeat', 'hidden-gems'],
    bestTime: 'October–February', bestMonths: [10, 11, 12, 1, 2], recommendedDays: [2, 3],
    dailyBudget: { budget: 1600, mid: 3300, comfort: 8000 },
    featured: true, trending: false, weekend: true, budgetFriendly: true, offbeat: true,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-07',
    attractions: [
      a('Virupaksha Temple', 'The living temple at Hampi’s centre, with a towering gopuram and daily rituals.', 'religious', { fee: 'Free', lat: 15.335, lng: 76.46, source: 'Virupaksha_Temple,_Hampi' }),
      a('Vittala Temple and stone chariot', 'A UNESCO-listed temple complex famous for musical pillars and the stone chariot.', 'heritage', { fee: 'Ticketed (ASI)', lat: 15.342, lng: 76.475, source: 'Vittala_Temple' }),
      a('Matanga Hill', 'A short steep climb for the best sunrise and sunset over the ruins and boulder valley.', 'nature', { fee: 'Free', lat: 15.335, lng: 76.466, hidden: true }),
      a('Anegundi village', 'An older settlement across the river with a fortified hill and quieter ruins.', 'heritage', { fee: 'Free', lat: 15.36, lng: 76.49, hidden: true })
    ],
    foods: [
      food('South Indian thali', 'Rice, sambar, rasam and vegetables served on a banana leaf.', 'veg', 'Hampi Bazaar eateries'),
      food('Mango lassi', 'A thick, cold lassi made with local mango in season.', 'veg', 'Riverbank cafés'),
      food('Karnataka bisi bele bath', 'A warming rice-and-lentil dish with vegetables and spice.', 'veg', 'Local restaurants'),
      food('Filter coffee', 'Strong decoction coffee with hot milk.', 'veg', 'Everywhere in Karnataka')
    ],
    experiences: [
      exp('Sunrise at Matanga Hill', 'A 30-minute climb with a guide before the heat sets in.', 'nature', '2 hours', 500),
      exp('Vijayanagara ruins cycling', 'A half-day cycle through temple complexes and boulder fields.', 'heritage', '4 hours', 700),
      exp('Coracle ride on the Tungabhadra', 'A short, bouncy ride in a traditional round boat, with a local operator.', 'adventure', '45 minutes', 400)
    ],
    tips: ['Wear shoes with grip; the granite is slippery.', 'Start monument visits at 6:30am; midday heat is punishing.', 'The archaeological site is spread out; rent a bicycle or use an auto.', 'Anegundi needs a river crossing; check the last boat time.'],
    safety: ['Do not climb restricted boulders or ruins; falls are common.', 'Coracles should carry life jackets and not be overloaded.'],
    shopping: ['Hampi Bazaar for stone carvings and textiles', 'Anegundi for banana-fibre crafts'],
    sunriseSpots: ['Matanga Hill', 'Hemakuta Hill'],
    localTransport: 'Bicycles and scooters are common; the ruins are spread over 25+ sq km. Autos can be hired by the hour. The river is crossed by coracle or a longer road route.',
    nearby: ['hospet', 'anegundi', 'badami'],
    imageAccent: 'granite'
  },
  {
    id: 'mysuru', name: 'Mysuru', cityId: 'mysuru', stateId: 'karnataka', wikiTitle: 'Mysore',
    tagline: 'Palace light, sandalwood and a city that keeps its rituals',
    overview: 'Mysuru is easygoing and royal in equal measure. The Amba Vilas Palace dominates the centre, but the real charm is in the Devaraja Market, the craft workshops and a day trip to Srirangapatna. Stay for a Sunday or festival evening if possible.',
    categories: ['historical', 'cultural', 'food', 'weekend'],
    bestTime: 'October–March', bestMonths: [10, 11, 12, 1, 2, 3], recommendedDays: [2, 3],
    dailyBudget: { budget: 1900, mid: 4000, comfort: 9500 },
    featured: false, trending: false, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-10-29',
    attractions: [
      a('Mysore Palace', 'The Wadiyar palace, illuminated on Sunday evenings and festival days.', 'heritage', { fee: 'Ticketed', note: 'Photography rules vary; check at the gate.', lat: 12.305, lng: 76.655, source: 'Mysore_Palace' }),
      a('Devaraja Market', 'A dense, colourful market for flowers, produce and sandalwood powder.', 'market', { fee: 'Free', lat: 12.307, lng: 76.651, source: 'Devaraja_Market' }),
      a('Chamundi Hill', 'A hilltop temple with a giant Nandi statue and city views, reached by steps or road.', 'religious', { fee: 'Free', lat: 12.272, lng: 76.67, source: 'Chamundeshwari_Temple' }),
      a('Srirangapatna', 'Tipu Sultan’s island capital with a fort, ghats and a quiet riverside temple, 20 km away.', 'heritage', { fee: 'Free', lat: 12.413, lng: 76.695, hidden: true, source: 'Srirangapatna' })
    ],
    foods: [
      food('Mysore masala dosa', 'A crisp dosa with a red chilli-garlic chutney inside.', 'veg', 'Mylari and local tiffin spots'),
      food('Mysore pak', 'A dense ghee-and-besan sweet, best from an old bakery.', 'veg', 'Market sweet shops'),
      food('Sandalwood ice cream', 'A local novelty, fragrant and cold.', 'veg', 'Local parlours'),
      food('Filter coffee', 'Strong south Indian coffee with a frothy pour.', 'veg', 'Any traditional café')
    ],
    experiences: [
      exp('Devaraja market walk', 'A guide-led walk through flowers, spices and temple ephemera.', 'food', '1.5 hours', 600),
      exp('Sandalwood carving workshop', 'See how a block becomes a carved figurine.', 'craft', '2 hours', 800),
      exp('Palace illumination evening', 'Plan around the Sunday/festival light-up and arrive before sunset.', 'heritage', '2 hours', 300)
    ],
    tips: ['Palace illumination dates may change; confirm with the palace office.', 'The market is busiest before 9am.', 'Chamundi Hill has monkeys—secure your food and sunglasses.', 'Mysuru is a good base for Srirangapatna and Coorg.'],
    safety: ['Use footwear that can be removed easily at temples.', 'The palace crowds can be intense during Dasara.'],
    shopping: ['Sandalwood and silk in the city market', 'Cauvery Emporium for crafts'],
    sunriseSpots: ['Chamundi Hill', 'Kukkarahalli Lake'],
    localTransport: 'City buses and autos are cheap; the palace and market are walkable. A taxi is easier for Chamundi Hill and Srirangapatna.',
    nearby: ['srirangapatna', 'coorg', 'ooty'],
    imageAccent: 'sandal'
  },
  {
    id: 'coorg', name: 'Coorg', cityId: 'coorg', stateId: 'karnataka', wikiTitle: 'Kodagu district',
    tagline: 'Coffee mist, red-earth roads and long estate weekends',
    overview: 'Coorg, or Kodagu, is a coffee-and-spice hill region rather than a single town. Madikeri is the practical base, but the best stays are estate homestays around Virajpet and Somwarpet. Slow drives, waterfall stops and filter coffee are the plan.',
    categories: ['nature', 'mountains', 'weekend', 'food'],
    bestTime: 'October–March', bestMonths: [10, 11, 12, 1, 2, 3], recommendedDays: [2, 4],
    dailyBudget: { budget: 2200, mid: 4500, comfort: 11000 },
    featured: false, trending: true, weekend: true, budgetFriendly: false, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-04',
    attractions: [
      a('Abbey Falls', 'A short forest walk to a monsoon-fed waterfall near Madikeri.', 'waterfall', { fee: 'Ticketed', lat: 12.458, lng: 75.721, source: 'Abbey_Falls' }),
      a('Raja’s Seat', 'A garden viewpoint over the Western Ghats, best at sunset and quieter on weekdays.', 'nature', { fee: 'Ticketed', lat: 12.43, lng: 75.735, source: "Raja's_Seat" }),
      a('Namdroling Monastery', 'A large Tibetan monastery at Bylakuppe with a golden temple and monks’ debates.', 'religious', { fee: 'Free', lat: 12.395, lng: 76.0, source: 'Namdroling_Monastery' }),
      a('Mandalpatti viewpoint', 'A jeep-track summit above the coffee estates, often above the clouds at sunrise.', 'nature', { fee: 'Jeep fee', lat: 12.46, lng: 75.77, hidden: true })
    ],
    foods: [
      food('Coorg pandi curry', 'A dark, tangy pork curry made with kachampuli, a local vinegar.', 'nonveg', 'Estate homestays'),
      food('Akki roti', 'A rice flatbread served with chutney and curry.', 'veg', 'Local dhabas'),
      food('Cupped coffee', 'Single-estate filter coffee served on a plantation veranda.', 'veg', 'Coffee estate homestays'),
      food('Bamboo shoot curry', 'A seasonal Kodava preparation with a distinct sourness.', 'veg', 'Family kitchens')
    ],
    experiences: [
      exp('Coffee estate walk', 'Learn about arabica and robusta, shade trees and cherry picking.', 'food', '2 hours', 600),
      exp('Mandalpatti jeep sunrise', 'A shared 4×4 ride to a ridge viewpoint, weather permitting.', 'nature', '4 hours', 1500),
      exp('Kodava cooking lunch', 'A home-cooked Kodava meal with pandi curry or vegetarian equivalents.', 'food', '2 hours', 1200)
    ],
    tips: ['Coorg is best explored by car; roads are narrow and winding.', 'Monsoon can bring leeches and landslides; keep plans flexible.', 'Book estate homestays directly and ask about meals.', 'Do not enter coffee plantations without permission.'],
    safety: ['Avoid night driving on unlit estate roads.', 'Waterfalls are dangerous during monsoon; do not swim below them.'],
    shopping: ['Coffee and cardamom from estate shops', 'Madikeri for local honey'],
    sunriseSpots: ['Mandalpatti', 'Raja’s Seat'],
    localTransport: 'Private taxis and self-drive cars are the norm. Buses connect Madikeri, Virajpet and Kushalnagar but are slow. A local driver is best for estate-hopping.',
    nearby: ['mysuru', 'kushalnagar', 'wayanad'],
    imageAccent: 'coffee'
  },
  {
    id: 'ooty', name: 'Ooty', cityId: 'ooty', stateId: 'tamil-nadu', wikiTitle: 'Ooty',
    tagline: 'Eucalyptus air, a blue train and old Nilgiri tea rooms',
    overview: 'Ooty, or Udhagamandalam, is the queen of the Nilgiris. The toy train from Mettupalayam is the classic arrival; otherwise base yourself away from the bus station and explore the botanical gardens, tea factories and quiet Avalanche lake road.',
    categories: ['mountains', 'nature', 'weekend', 'cultural'],
    bestTime: 'October–June', bestMonths: [10, 11, 12, 1, 2, 3, 4, 5], recommendedDays: [2, 3],
    dailyBudget: { budget: 1800, mid: 3800, comfort: 9000 },
    featured: false, trending: false, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-10-31',
    attractions: [
      a('Nilgiri Mountain Railway', 'A UNESCO-listed rack-and-pinion toy train through tea estates and tunnels.', 'heritage', { fee: 'Ticketed', note: 'Book on IRCTC; the full Mettupalayam–Ooty run takes about five hours.', lat: 11.406, lng: 76.693, source: 'Nilgiri_Mountain_Railway' }),
      a('Government Botanical Garden', 'A large colonial-era garden with a fossil tree and a fern house.', 'nature', { fee: 'Ticketed', lat: 11.412, lng: 76.71, source: 'Government_Botanical_Garden,_Ooty' }),
      a('Doddabetta Peak', 'The Nilgiris’ highest point, reachable by road, with a telescope house and short trails.', 'nature', { fee: 'Free (parking)', lat: 11.4, lng: 76.736, source: 'Doddabetta' }),
      a('Avalanche Lake', 'A quiet reservoir surrounded by shola forest, best visited with a local guide.', 'nature', { fee: 'Forest permit', lat: 11.32, lng: 76.59, hidden: true })
    ],
    foods: [
      food('Nilgiri tea', 'A bright, brisk tea from the surrounding estates.', 'veg', 'Tea factories and cafés'),
      food('Varkey and tea', 'A sweet, flaky biscuit with a hot cuppa.', 'veg', 'Bakery near Charing Cross'),
      food('Ooty thali', 'A simple Tamil vegetarian plate with local vegetables.', 'veg', 'Local messes'),
      food('Homemade chocolates', 'A tourist staple; choose a shop that makes them on-site.', 'veg', 'Main bazaar')
    ],
    experiences: [
      exp('Toy train to Coonoor', 'A shorter scenic leg on the UNESCO railway.', 'heritage', '2 hours', 400),
      exp('Tea factory tour', 'See withering, rolling and drying, then taste three grades.', 'food', '1.5 hours', 300),
      exp('Avalanche lake jeep day', 'A forest road through shola and tea country, with a local driver.', 'nature', 'Half day', 2500)
    ],
    tips: ['Book toy train tickets in advance; the full route is slow and popular.', 'Weekends and summer holidays are very busy; book stays early.', 'Carry warm layers; nights can be cold even in summer.', 'Plastic is banned in parts of the Nilgiris; carry a refill.'],
    safety: ['Hill roads are foggy; avoid night driving.', 'Forest areas require permits; do not enter alone.'],
    shopping: ['Ooty bazaar for tea and essential oils', 'Coonoor for local honey'],
    sunriseSpots: ['Doddabetta', 'Coonoor viewpoints'],
    localTransport: 'Local buses connect Ooty, Coonoor and Kotagiri. Taxis are needed for Avalanche and remote viewpoints. The toy train is scenic rather than fast.',
    nearby: ['coonoor', 'kodaikanal', 'mysuru'],
    imageAccent: 'eucalyptus'
  },
  {
    id: 'madurai', name: 'Madurai', cityId: 'madurai', stateId: 'tamil-nadu', wikiTitle: 'Madurai',
    tagline: 'Temple towers, jasmine markets and a city that never quite sleeps',
    overview: 'Madurai is one of India’s oldest continuously inhabited cities, anchored by the Meenakshi Amman temple. Visit at dawn and again in the evening, eat at a legendary mess, and wander the flower market around the temple.',
    categories: ['religious', 'food', 'historical', 'cultural'],
    bestTime: 'October–March', bestMonths: [10, 11, 12, 1, 2, 3], recommendedDays: [1, 2],
    dailyBudget: { budget: 1500, mid: 3000, comfort: 7000 },
    featured: false, trending: false, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-01',
    attractions: [
      a('Meenakshi Amman Temple', 'A vast temple complex with 14 gopurams, a golden lotus tank and evening rituals.', 'religious', { fee: 'Free', note: 'Phones and shoes are not allowed inside; use the official deposit counter.', lat: 9.9195, lng: 78.1193, source: 'Meenakshi_Temple' }),
      a('Thirumalai Nayakkar Mahal', 'A 17th-century palace with a towering pillared hall and a nightly sound-and-light show.', 'heritage', { fee: 'Ticketed', lat: 9.916, lng: 78.124, source: 'Thirumalai_Nayakkar_Mahal' }),
      a('Gandhi Memorial Museum', 'A museum housed in a historic palace, documenting India’s freedom movement.', 'museum', { fee: 'Free', time: '10am–5pm, closed Wednesdays', lat: 9.928, lng: 78.13, source: 'Gandhi_Memorial_Museum,_Madurai' }),
      a('Madurai flower market', 'A fragrant dawn market of jasmine, marigold and banana-leaf garlands.', 'market', { fee: 'Free', lat: 9.916, lng: 78.113, hidden: true })
    ],
    foods: [
      food('Jigarthanda', 'A cold, chewy almond-gum and ice-cream drink unique to Madurai.', 'veg', 'Famous Jigarthanda Shop'),
      food('Kari dosa', 'A crisp dosa topped with spiced mutton, a Madurai specialty.', 'nonveg', 'Kumar Mess'),
      food('Idli with podi', 'Soft idlis with ghee and a fiery gunpowder podi.', 'veg', 'Murugan Idli Shop'),
      food('Parotta with salna', 'Flaky parotta with a runny curry, a late-night staple.', 'both', 'Street stalls')
    ],
    experiences: [
      exp('Dawn temple ritual walk', 'Enter with a local guide at opening and see the morning puja.', 'spiritual', '2 hours', 800),
      exp('Flower market photo walk', 'Jasmine, garlands and morning light around the temple.', 'photography', '1.5 hours', 600),
      exp('Madurai food trail', 'Jigarthanda, kari dosa and idli at three local institutions.', 'food', '3 hours', 1000)
    ],
    tips: ['Dress modestly and expect strict security at the temple.', 'The temple is especially busy during festivals; check dates.', 'Eat at busy, high-turnover places for freshness.', 'Jigarthanda is an acquired texture; try a small glass first.'],
    safety: ['Temple queues can be crowded; keep children close.', 'Summer heat is severe; hydrate and avoid midday walking.'],
    shopping: ['Jasmine and flower garlands near the temple', 'Sungudi cotton sarees'],
    sunriseSpots: ['Meenakshi temple gopurams', 'Vaigai riverfront'],
    localTransport: 'Autos and city buses are cheap. The temple core is walkable but congested. App cabs work outside the old city.',
    nearby: ['rameswaram', 'kodaikanal', 'tiruchirappalli'],
    imageAccent: 'marigold'
  },
  {
    id: 'pondicherry', name: 'Puducherry', cityId: 'pondicherry', stateId: 'puducherry', wikiTitle: 'Pondicherry',
    tagline: 'French quarter mornings and Auroville afternoons',
    overview: 'Puducherry, or Pondy, is a small coastal union territory with a French colonial quarter, a long promenade and Auroville nearby. It rewards slow cycling and long café mornings. Weekends are busy, so book ahead.',
    categories: ['beaches', 'cultural', 'food', 'weekend'],
    bestTime: 'October–March', bestMonths: [10, 11, 12, 1, 2, 3], recommendedDays: [2, 3],
    dailyBudget: { budget: 1900, mid: 4200, comfort: 10000 },
    featured: true, trending: true, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-13',
    attractions: [
      a('White Town', 'The French quarter’s mustard-and-white houses, bougainvillea and seaside villas.', 'heritage', { fee: 'Free', lat: 11.933, lng: 79.834, source: 'Puducherry' }),
      a('Promenade Beach', 'A rocky urban promenade that closes to traffic in the evening.', 'beach', { fee: 'Free', lat: 11.932, lng: 79.836, source: 'Promenade_Beach' }),
      a('Auroville and Matrimandir', 'An international township with a golden meditation sphere; viewing requires a booking.', 'culture', { fee: 'Free (Matrimandir booking)', note: 'Book Matrimandir viewing online in advance; the visitor centre is a 10-minute walk away.', lat: 12.005, lng: 79.81, source: 'Auroville' }),
      a('Parangipettai / Serenity Beach', 'A quieter surf beach north of town, with a handful of cafés.', 'beach', { fee: 'Free', lat: 11.97, lng: 79.83, hidden: true })
    ],
    foods: [
      food('Pondicherry croissant', 'A buttery bakery legacy of the French quarter.', 'veg', 'White Town bakeries'),
      food('Chettinad chicken', 'A pepper-heavy Tamil curry, best with parotta.', 'nonveg', 'Local restaurants'),
      food('Seafood grill', 'Fresh catch grilled simply on the promenade.', 'nonveg', 'Beachfront restaurants'),
      food('Filter coffee', 'A strong south Indian coffee, served in a tumbler.', 'veg', 'Indian Coffee House')
    ],
    experiences: [
      exp('White Town cycle tour', 'A slow loop through colonial streets and the promenade.', 'heritage', '2.5 hours', 800),
      exp('Auroville walk', 'Explore the visitor centre and township trails; book Matrimandir separately.', 'culture', 'Half day', 500),
      exp('Surf lesson at Serenity', 'A beginner surf session with a local school, conditions permitting.', 'adventure', '2 hours', 1500)
    ],
    tips: ['Promenade Beach is for walking, not swimming; the rocks are hazardous.', 'Book Matrimandir viewing in advance.', 'Weekends bring heavy traffic from Chennai.', 'Carry cash for small cafés and cycle rentals.'],
    safety: ['Strong currents at nearby beaches; swim only at patrolled spots.', 'Do not enter Auroville residential areas uninvited.'],
    shopping: ['White Town for boutique clothing', 'Auroville for handmade paper and incense'],
    sunriseSpots: ['Promenade Beach', 'Serenity Beach'],
    localTransport: 'Bicycles and scooters are ideal for White Town and Auroville. Autos are cheap in town. The Chennai–Puducherry drive takes about 3.5 hours on the coastal road.',
    nearby: ['auroville', 'mahabalipuram', 'chennai'],
    imageAccent: 'mustard'
  },
  {
    id: 'mahabalipuram', name: 'Mahabalipuram', cityId: 'mahabalipuram', stateId: 'tamil-nadu', wikiTitle: 'Mamallapuram',
    tagline: 'Stone carvings, shore temples and a sea breeze',
    overview: 'Mahabalipuram is a small town packed with Pallava-era rock-cut temples and monolithic sculptures. It is an easy day trip from Chennai, but an overnight stay lets you see the monuments at golden hour and the fishing beach at dawn.',
    categories: ['historical', 'beaches', 'cultural', 'weekend'],
    bestTime: 'November–February', bestMonths: [11, 12, 1, 2], recommendedDays: [1, 2],
    dailyBudget: { budget: 1500, mid: 3200, comfort: 7500 },
    featured: false, trending: false, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-10-27',
    attractions: [
      a('Shore Temple', 'A 7th-century granite temple right on the Bay of Bengal, best at sunrise.', 'heritage', { fee: 'Ticketed (ASI)', lat: 12.616, lng: 80.199, source: 'Shore_Temple' }),
      a('Five Rathas', 'Five monolithic rock-cut chariot temples, each carved from a single boulder.', 'heritage', { fee: 'Ticketed (ASI)', lat: 12.609, lng: 80.191, source: 'Pancha_Rathas' }),
      a('Arjuna’s Penance', 'A vast open-air bas-relief depicting the descent of the Ganges.', 'heritage', { fee: 'Free', lat: 12.617, lng: 80.192, source: "Arjuna's_Penance" }),
      a('Krishna’s Butter Ball', 'A giant balancing boulder and a favourite sunset spot for locals.', 'heritage', { fee: 'Free', lat: 12.621, lng: 80.196, hidden: true })
    ],
    foods: [
      food('Chettinad fish curry', 'A tamarind-and-pepper fish curry with rice.', 'nonveg', 'Local messes'),
      food('Idli and medu vada', 'Breakfast at a tiny local stall before the monuments open.', 'veg', 'Town cafés'),
      food('Filter coffee', 'A strong, milky coffee to start a hot day.', 'veg', 'Corner cafés'),
      food('Seafood fried rice', 'A beach-town staple, best at busy shacks.', 'nonveg', 'Beach road shacks')
    ],
    experiences: [
      exp('Stone-carving workshop', 'Try a chisel with a local sculptor; the town still carves for temples.', 'craft', '2 hours', 900),
      exp('Monuments at sunrise', 'A guide-led walk through Shore Temple and the Five Rathas.', 'heritage', '2 hours', 800),
      exp('Fishing beach dawn', 'See the catamarans come in and the fish auction begin.', 'culture', '1.5 hours', 300)
    ],
    tips: ['Start at 6:30am; the granite radiates heat by 10am.', 'Swimming is not safe near the Shore Temple; use a patrolled beach further south.', 'Hire an ASI-licensed guide at the ticket gate.', 'The town is small; a bicycle is enough.'],
    safety: ['Boulders and temple steps are slippery after rain.', 'Do not swim near fishing boats or rocky outcrops.'],
    shopping: ['Stone carvings from local workshops', 'Seaside stalls for cotton clothes'],
    sunriseSpots: ['Shore Temple', 'Mahabalipuram beach'],
    localTransport: 'The town is compact and walkable. Buses connect Chennai (about 2 hours) and Puducherry. Autos handle the monuments if you are short on time.',
    nearby: ['chennai', 'pondicherry', 'kanchipuram'],
    imageAccent: 'stone'
  },
  {
    id: 'gokarna', name: 'Gokarna', cityId: 'gokarna', stateId: 'karnataka', wikiTitle: 'Gokarna, Karnataka',
    tagline: 'Temple town by day, cliff beaches by evening',
    overview: 'Gokarna is a temple town that moonlights as a beach escape. The main beach is busy with pilgrims and travellers; the quieter coves appear along a cliff trail. It is a good low-key alternative to Goa, especially in winter.',
    categories: ['beaches', 'religious', 'offbeat', 'hidden-gems'],
    bestTime: 'November–February', bestMonths: [11, 12, 1, 2], recommendedDays: [2, 4],
    dailyBudget: { budget: 1400, mid: 2800, comfort: 7000 },
    featured: false, trending: false, weekend: true, budgetFriendly: true, offbeat: true,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-14',
    attractions: [
      a('Mahabaleshwar Temple', 'A major Shiva temple and the spiritual anchor of Gokarna town.', 'religious', { fee: 'Free', note: 'Dress modestly; men may be asked to remove shirts inside.', lat: 14.547, lng: 74.316, source: 'Mahabaleshwar_Temple,_Gokarna' }),
      a('Om Beach', 'A double-crescent beach shaped like the Om symbol, with cafés at the south end.', 'beach', { fee: 'Free', lat: 14.515, lng: 74.33, source: 'Om_Beach' }),
      a('Paradise Beach', 'A small, quieter cove reached by a cliff trail or a boat from Om Beach.', 'beach', { fee: 'Free (boat extra)', lat: 14.5, lng: 74.33, hidden: true }),
      a('Kudle Beach cliff trail', 'A 30-minute walk over headlands linking Gokarna, Kudle and Om beaches.', 'nature', { fee: 'Free', lat: 14.52, lng: 74.32, hidden: true })
    ],
    foods: [
      food('Karnataka thali', 'A simple vegetarian plate served at temple-town eateries.', 'veg', 'Gokarna main street'),
      food('Neer dosa', 'Delicate rice crepes with coconut chutney.', 'veg', 'Local restaurants'),
      food('Fresh seafood', 'Grilled fish at beach cafés, with prices agreed beforehand.', 'nonveg', 'Om Beach cafés'),
      food('Tender coconut', 'A beach-day essential.', 'veg', 'Beach shacks')
    ],
    experiences: [
      exp('Beach-hopping cliff walk', 'Hike from Kudle to Om and Paradise with a local guide, starting early.', 'adventure', '3 hours', 500),
      exp('Sunrise boat to Paradise', 'A short boat ride to a quiet cove before the day-trippers.', 'nature', '1.5 hours', 600),
      exp('Temple town walk', 'A guided walk through Gokarna’s ritual streets and old houses.', 'culture', '1.5 hours', 400)
    ],
    tips: ['The cliff trail is unlit and slippery; start early and avoid after rain.', 'Dress modestly in town; beachwear belongs at the beach.', 'Bargain with boat operators in advance and insist on life jackets.', 'Alcohol is not part of the temple town’s culture; read your café’s vibe.'],
    safety: ['Strong currents at Om and Paradise beaches; swim near other people and never at dusk.', 'Monkeys can snatch food and bags on the trail.'],
    shopping: ['Kudle and Om beach for beachwear', 'Main street for local spices'],
    sunriseSpots: ['Paradise Beach', 'Kudle Beach'],
    localTransport: 'Autos connect the town and Kudle/Om beach parking. Buses from Goa and Bengaluru are frequent. The cliff trail is walk-only; boats link the coves.',
    nearby: ['goa', 'murudeshwar', 'hampi'],
    imageAccent: 'shell'
  },
  {
    id: 'mumbai', name: 'Mumbai', cityId: 'mumbai', stateId: 'maharashtra', wikiTitle: 'Mumbai',
    tagline: 'Sea air, art deco and a city that runs on its own clock',
    overview: 'Mumbai is best experienced in neighbourhoods rather than landmarks. Walk the Fort’s art-deco streets, eat at a Irani café, take the ferry to Elephanta and end with a sunset at Bandra’s sealink. The city rewards curiosity and comfortable shoes.',
    categories: ['food', 'cultural', 'historical', 'weekend'],
    bestTime: 'November–February', bestMonths: [11, 12, 1, 2], recommendedDays: [2, 4],
    dailyBudget: { budget: 2500, mid: 5500, comfort: 15000 },
    featured: true, trending: true, weekend: true, budgetFriendly: false, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-21',
    attractions: [
      a('Gateway of India and Colaba', 'The harbour arch, the Taj Mahal Palace and the art-deco walk of Colaba Causeway.', 'heritage', { fee: 'Free', lat: 18.922, lng: 72.8347, source: 'Gateway_of_India' }),
      a('Elephanta Caves', 'A UNESCO-listed island of rock-cut temples dedicated to Shiva, reached by ferry.', 'heritage', { fee: 'Ticketed (ASI + ferry)', note: 'The island is closed on Mondays; ferries leave from the Gateway.', lat: 18.963, lng: 72.931, source: 'Elephanta_Caves' }),
      a('Dhobi Ghat', 'A working open-air laundry where hundreds of washers manage the city’s clothes.', 'culture', { fee: 'Viewing from the bridge is free', lat: 18.956, lng: 72.826, source: 'Dhobi_Ghat' }),
      a('Bandra–Worli Sea Link promenade', 'A late-evening drive or walk near the sealink for the city’s most modern skyline.', 'nature', { fee: 'Free', lat: 19.03, lng: 72.817, hidden: true })
    ],
    foods: [
      food('Vada pav', 'Mumbai’s working lunch: a spiced potato fritter in a soft bun.', 'veg', 'Street carts everywhere'),
      food('Bombay sandwich', 'A triple-decker with chutney, cucumber and cheese, pressed hot.', 'veg', 'Irani cafés and stalls'),
      food('Irani café bun maska', 'Sweet bun with butter and a strong, milky chai.', 'veg', 'Britannia & Co. and old Irani cafés'),
      food('Bombil fry', 'A crisp, tangy Bombay duck fry, best at a coastal restaurant.', 'nonveg', 'Coastal Maharashtrian restaurants')
    ],
    experiences: [
      exp('Fort art-deco walk', 'A guided walk through Marine Drive, Kala Ghoda and the Victorian Gothic district.', 'heritage', '2.5 hours', 1200),
      exp('Elephanta ferry day', 'A morning ferry, cave tour and return before the afternoon crowds.', 'heritage', 'Half day', 1500),
      exp('Mumbai street food crawl', 'Vada pav, chaat, kulfi and Irani chai with a local food guide.', 'food', '3 hours', 1600)
    ],
    tips: ['Use local trains outside peak hours for the full Mumbai experience.', 'Ferry to Elephanta takes about an hour each way; start early.', 'Avoid monsoon flooding days and check local alerts.', 'Street food is safest where the queue is long and turnover high.'],
    safety: ['Local trains are extremely crowded in peak hours; keep bags in front.', 'Do not swim at Chowpatty or near the sealink.', 'Women can use the dedicated train compartments; check the coach markings.'],
    shopping: ['Colaba Causeway for clothes and antiques', 'Chor Bazaar for vintage finds'],
    sunriseSpots: ['Gateway of India', 'Marine Drive'],
    localTransport: 'The local train network is the fastest way to move; the metro is expanding. Taxis and app cabs are plentiful but traffic is heavy. Ferries leave from the Gateway for Elephanta.',
    nearby: ['elephanta', 'lonavala', 'pune'],
    imageAccent: 'dec-ocean'
  }
];
