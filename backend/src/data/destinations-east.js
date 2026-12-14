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

export const DESTINATIONS_EAST = [
  {
    id: 'puri', name: 'Puri', cityId: 'puri', stateId: 'odisha', wikiTitle: 'Puri, Odisha',
    tagline: 'Jagannath’s town, sea breezes and the road to Konark',
    overview: 'Puri is a major pilgrimage town with a long beach and a remarkable temple kitchen culture. The Jagannath Temple is the anchor; Konark’s Sun Temple and the Chilika lagoon are easy day trips. Expect crowds and a deeply lived-in sacred atmosphere.',
    categories: ['religious', 'beaches', 'cultural', 'historical'],
    bestTime: 'October–February', bestMonths: [10, 11, 12, 1, 2], recommendedDays: [2, 3],
    dailyBudget: { budget: 1500, mid: 3000, comfort: 7500 },
    featured: false, trending: false, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-10-25',
    attractions: [
      a('Jagannath Temple', 'One of India’s four major Vaishnava pilgrimage sites, with the famous Rath Yatra.', 'religious', { fee: 'Free', note: 'Only Hindus may enter; others can view from the Raghunandan Library roof. Phones are not allowed.', lat: 19.804, lng: 85.818, source: 'Jagannath_Temple,_Puri' }),
      a('Puri Beach', 'A long, open beach with sunrise views and local snack vendors.', 'beach', { fee: 'Free', lat: 19.798, lng: 85.826, source: 'Puri_Beach' }),
      a('Konark Sun Temple', 'A 13th-century stone temple shaped as a colossal chariot, now a UNESCO ruin.', 'heritage', { fee: 'Ticketed (ASI)', lat: 19.887, lng: 86.094, source: 'Konark_Sun_Temple' }),
      a('Chilika Lagoon at Satapada', 'A brackish lagoon where Irrawaddy dolphins are sometimes seen on early boat trips.', 'wildlife', { fee: 'Boat fee', lat: 19.67, lng: 85.45, hidden: true, source: 'Chilika_Lake' })
    ],
    foods: [
      food('Jagannath temple mahaprasad', 'A sacred meal cooked in earthen pots; buy it at the Anand Bazaar.', 'veg', 'Jagannath Temple Anand Bazaar'),
      food('Pakhala bhata', 'Fermented rice with curd and fried accompaniment, a summer Odia staple.', 'veg', 'Local homes and eateries'),
      food('Rasagola', 'Odia rasagola, softer and less syrupy than the Bengali version.', 'veg', 'Pahala, on the Bhubaneswar road'),
      food('Dahi baigana', 'Aubergine in a mustard-curd gravy.', 'veg', 'Local restaurants')
    ],
    experiences: [
      exp('Konark and Chandrabhaga day trip', 'Sun Temple and the beach at Chandrabhaga with a local driver.', 'heritage', 'Half day', 1800),
      exp('Jagannath temple walk', 'A guide explains the temple complex from outside the entry restrictions.', 'spiritual', '2 hours', 800),
      exp('Chilika dolphin boat', 'An early boat from Satapada with an official operator; wildlife sightings are never guaranteed.', 'wildlife', '3 hours', 1200)
    ],
    tips: ['Respect temple entry rules; non-Hindus can view the complex from designated spots.', 'Do not take phones or leather inside the Jagannath temple.', 'Puri beach has strong currents; swim only if lifeguards are present.', 'Rath Yatra causes enormous crowds; plan around it or embrace the spectacle safely.'],
    safety: ['Sea currents are strong; most locals do not swim.', 'Temple crowds can cause stampedes during festivals—use designated routes.'],
    shopping: ['Patta paintings from local artists', 'Puri beach market for applique work'],
    sunriseSpots: ['Puri Beach', 'Konark Chandrabhaga'],
    localTransport: 'Autos and cycle-rickshaws cover the town. Trains connect Puri directly with Bhubaneswar and Kolkata. Konark is about an hour by road.',
    nearby: ['konark', 'bhubaneswar', 'chilika'],
    imageAccent: 'conch'
  },
  {
    id: 'shillong', name: 'Shillong', cityId: 'shillong', stateId: 'meghalaya', wikiTitle: 'Shillong',
    tagline: 'Cloud-touched hills and a soundtrack of rain and music',
    overview: 'Shillong is the easy-going capital of Meghalaya, known for live music, cafés and waterfall-hopping. The city is a base for Cherrapunji, Mawlynnong and the Living Root Bridges. Give yourself a day to acclimatise to the slow rhythm.',
    categories: ['nature', 'waterfalls', 'offbeat', 'weekend', 'cultural'],
    bestTime: 'September–November, March–May', bestMonths: [3, 4, 5, 9, 10, 11], recommendedDays: [2, 4],
    dailyBudget: { budget: 1800, mid: 3800, comfort: 9000 },
    featured: true, trending: false, weekend: true, budgetFriendly: true, offbeat: true,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-17',
    attractions: [
      a('Elephant Falls', 'A three-tier waterfall a short drive from town, best after rain.', 'waterfall', { fee: 'Small entry fee', lat: 25.543, lng: 91.806, source: 'Elephant_Falls' }),
      a('Laitlum Canyons', 'A grassland edge with a huge valley view, reached by a winding hill road.', 'nature', { fee: 'Free', lat: 25.47, lng: 91.95, source: 'Laitlum_Canyons' }),
      a('Don Bosco Museum', 'A well-curated museum of northeast India’s cultures, with a skywalk view.', 'museum', { fee: 'Ticketed', lat: 25.582, lng: 91.9, source: 'Don_Bosco_Museum' }),
      a('Umiam Lake viewpoint', 'A reservoir ringed by hills, good for a sunrise stop and a kayak session.', 'nature', { fee: 'Free', lat: 25.66, lng: 91.89, hidden: true })
    ],
    foods: [
      food('Jadoh', 'A red-rice and pork dish from the Khasi kitchen.', 'nonveg', 'Local Khasi eateries'),
      food('Dohneiiong', 'Pork cooked with black sesame, deep and nutty.', 'nonveg', 'Family-run restaurants'),
      food('Pukhlein', 'A sweet rice-flour snack fried in oil.', 'veg', 'Police Bazaar stalls'),
      food('Tungrymbai', 'Fermented soybean curry, pungent and best with rice.', 'veg', 'Local cafés')
    ],
    experiences: [
      exp('Living root bridge trek', 'A long day trip to Nongriat’s double-decker bridge with a local guide; steep steps.', 'adventure', 'Full day', 2800),
      exp('Shillong music evening', 'A small live-music set at a café or cultural venue.', 'culture', '2 hours', 600),
      exp('Laitlum sunrise drive', 'A pre-dawn drive to the canyon edge for a quiet picnic breakfast.', 'nature', '4 hours', 1800)
    ],
    tips: ['The Nongriat trek has thousands of steps; assess your fitness first.', 'Rain can arrive without warning—carry a light rain jacket.', 'Many cafés shut by 9pm; eat early.', 'Meghalaya is matrilineal; respect local customs and ask before photos.'],
    safety: ['Waterfalls and rivers are dangerous during monsoon; do not swim.', 'Hill roads can be foggy and narrow; avoid night driving.'],
    shopping: ['Police Bazaar for shawls and music', 'Mawphlang for organic honey'],
    sunriseSpots: ['Laitlum Canyons', 'Umiam Lake'],
    localTransport: 'Taxis and shared sumos connect Shillong to Cherrapunji, Mawlynnong and Guwahati. Within town, walking and short taxis work. A local driver is best for the canyon and root-bridge routes.',
    nearby: ['cherrapunji', 'mawlynnong', 'guwahati'],
    imageAccent: 'cloud'
  },
  {
    id: 'cherrapunji', name: 'Cherrapunji (Sohra)', cityId: 'cherrapunji', stateId: 'meghalaya', wikiTitle: 'Cherrapunji',
    tagline: 'Waterfalls at the edge of the world',
    overview: 'Cherrapunji, now Sohra, sits on the edge of the Khasi plateau. In monsoon, waterfalls pour off the cliffs; in winter, the same views are clear and calm. It is a short, spectacular break from Shillong and a base for cave and root-bridge walks.',
    categories: ['waterfalls', 'nature', 'offbeat', 'hidden-gems'],
    bestTime: 'September–November, March–May', bestMonths: [3, 4, 5, 9, 10, 11], recommendedDays: [1, 2],
    dailyBudget: { budget: 1600, mid: 3300, comfort: 8000 },
    featured: false, trending: true, weekend: true, budgetFriendly: true, offbeat: true,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-17',
    attractions: [
      a('Nohkalikai Falls', 'India’s tallest plunge waterfall, dropping into a green gorge below the plateau.', 'waterfall', { fee: 'Small entry fee', lat: 25.273, lng: 91.687, source: 'Nohkalikai_Falls' }),
      a('Seven Sisters Falls', 'A seven-stream cascade best seen in monsoon from the Nohsngithiang viewpoint.', 'waterfall', { fee: 'Small entry fee', lat: 25.267, lng: 91.713, source: 'Nohsngithiang_Falls' }),
      a('Mawsmai Caves', 'A lit limestone cave with stalactites and a short, manageable walk.', 'nature', { fee: 'Ticketed', lat: 25.269, lng: 91.72, source: 'Mawsmai_Cave' }),
      a('Wei Sawdong Falls', 'A three-tiered turquoise pool below Sohra, reached by a steep staircase.', 'waterfall', { fee: 'Small entry fee', lat: 25.24, lng: 91.68, hidden: true })
    ],
    foods: [
      food('Jadoh with pork', 'Red rice and pork, the Khasi staple.', 'nonveg', 'Sohra family eateries'),
      food('Dohkhleh', 'A pork salad with onion, ginger and local herbs.', 'nonveg', 'Local kitchens'),
      food('Sohra tea', 'A strong, milky tea for the cold evenings.', 'veg', 'Roadside stalls'),
      food('Local honey', 'Wild honey from the plateau, sold by village cooperatives.', 'veg', 'Village markets')
    ],
    experiences: [
      exp('Waterfall circuit', 'Nohkalikai, Seven Sisters and Mawsmai with a local driver.', 'nature', 'Half day', 1800),
      exp('Cave and root-bridge walk', 'A guided hike to a living root bridge and a limestone cave, with steep sections.', 'adventure', 'Full day', 2600),
      exp('Sunrise at Nohkalikai', 'Arrive at opening for the first light in the gorge.', 'nature', '2 hours', 800)
    ],
    tips: ['Monsoon is dramatic but dangerous; stay behind barriers.', 'The Nongriat/root bridge trek is strenuous; hire a local guide.', 'Carry cash; mobile connectivity is patchy.', 'Do not litter—the plateau ecosystem is fragile.'],
    safety: ['Cliff edges have no railings in places; keep children close.', 'Leeches are common on wet forest trails.'],
    shopping: ['Sohra market for honey and bamboo crafts', 'Local cooperatives for Khasi shawls'],
    sunriseSpots: ['Nohkalikai viewpoint', 'Mawsmai plateau'],
    localTransport: 'Shared sumos and taxis run from Shillong in about 2.5–3 hours. A local driver is useful for the waterfall circuit. The root-bridge trailhead is reached by road, then on foot.',
    nearby: ['shillong', 'mawlynnong', 'dawki'],
    imageAccent: 'emerald'
  },
  {
    id: 'andaman', name: 'Andaman Islands', cityId: 'portblair', stateId: 'andaman-and-nicobar-islands', wikiTitle: 'Port Blair',
    tagline: 'Turquoise water, island time and a history that stays with you',
    overview: 'The Andamans are a long-haul reward: clear water, coral reefs and rainforest islands. Port Blair is the gateway; Havelock (Swaraj Dweep) and Neil (Shaheed Dweep) are the beach bases. Plan for ferry timings and book dive operators only through licensed schools.',
    categories: ['beaches', 'adventure', 'nature', 'hidden-gems'],
    bestTime: 'November–April', bestMonths: [11, 12, 1, 2, 3, 4], recommendedDays: [5, 7],
    dailyBudget: { budget: 3200, mid: 6500, comfort: 16000 },
    featured: true, trending: true, weekend: false, budgetFriendly: false, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-23',
    attractions: [
      a('Radhanagar Beach', 'A wide, white-sand beach on Havelock, famous for sunsets and clear water.', 'beach', { fee: 'Free', lat: 11.983, lng: 92.946, source: 'Radhanagar_Beach' }),
      a('Cellular Jail', 'A colonial-era prison central to India’s freedom struggle, with a sound-and-light show.', 'heritage', { fee: 'Ticketed', lat: 11.677, lng: 92.748, source: 'Cellular_Jail' }),
      a('Mahatma Gandhi Marine National Park', 'A protected marine park with glass-bottom boats and snorkelling at Jolly Buoy or Red Skin.', 'nature', { fee: 'Permit + boat', note: 'Island openings rotate; check the forest department schedule.', lat: 11.5, lng: 92.6, source: 'Mahatma_Gandhi_Marine_National_Park' }),
      a('Neil Island natural bridge', 'A coral natural bridge and quiet beaches on a smaller, slower island.', 'nature', { fee: 'Free', lat: 11.83, lng: 93.04, hidden: true, source: 'Neil_Island' })
    ],
    foods: [
      food('Grilled reef fish', 'Fresh catch grilled with lime and local spices.', 'nonveg', 'Beach shacks on Havelock'),
      food('Coconut prawn curry', 'A rich island curry with rice.', 'nonveg', 'Local restaurants'),
      food('Andaman fish curry', 'A tangy, turmeric-forward curry.', 'nonveg', 'Port Blair eateries'),
      food('Tender coconut water', 'The best hydration after a dive.', 'veg', 'Beaches')
    ],
    experiences: [
      exp('Discover scuba dive', 'A supervised introductory dive with a licensed PADI/SSI school.', 'adventure', 'Half day', 4500),
      exp('Radhanagar sunset', 'A slow evening on one of Asia’s best beaches.', 'nature', '2 hours', 0),
      exp('Island hopping ferry day', 'Havelock to Neil by official ferry, with time on both islands.', 'nature', 'Full day', 2200)
    ],
    tips: ['Book government ferries in advance; private ferries cost more but are faster.', 'Only dive with licensed operators; check equipment and insurance.', 'Carry a reusable water bottle and reef-safe sunscreen.', 'Mobile data is limited on the islands; download offline maps.'],
    safety: ['Swim only at patrolled beaches; currents can be very strong.', 'Coral is fragile and cuts easily; never stand on reefs.'],
    shopping: ['Port Blair’s Aberdeen Bazaar for local crafts', 'Havelock for shell-free souvenirs (avoid coral and shells)'],
    sunriseSpots: ['Radhanagar Beach', 'Ross Island jetty'],
    localTransport: 'Ferries are the main inter-island transport; book through the official Directorate of Shipping Services portal. Scooters and autos cover Havelock and Neil. Port Blair has taxis and buses.',
    nearby: ['havelock', 'neil-island', 'ross-island'],
    imageAccent: 'turquoise'
  },
  {
    id: 'ranthambore', name: 'Ranthambore', cityId: 'ranthambore', stateId: 'rajasthan', wikiTitle: 'Ranthambore National Park',
    tagline: 'Tiger country, fort ruins and dust at golden hour',
    overview: 'Ranthambore is one of India’s best-known tiger reserves, with a dramatic fort inside the park. Safaris are allocated by zone and booked through the official forest portal. Sightings are never guaranteed; the landscape and birdlife are worth it regardless.',
    categories: ['wildlife', 'historical', 'adventure', 'weekend'],
    bestTime: 'October–April (park closed in monsoon)', bestMonths: [10, 11, 12, 1, 2, 3, 4], recommendedDays: [2, 3],
    dailyBudget: { budget: 2800, mid: 5500, comfort: 14000 },
    featured: true, trending: false, weekend: true, budgetFriendly: false, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-24',
    attractions: [
      a('Ranthambore National Park safari', 'Jeep or canter safaris through dry deciduous forest and fort ruins; zone allocation is random.', 'wildlife', { fee: 'Official safari permit', note: 'Book only on the Rajasthan forest department portal; the park is closed during monsoon.', lat: 26.017, lng: 76.503, source: 'Ranthambore_National_Park' }),
      a('Ranthambore Fort', 'A UNESCO hill fort inside the reserve, reached on foot from the main gate area.', 'heritage', { fee: 'Ticketed (ASI)', lat: 26.02, lng: 76.456, source: 'Ranthambore_Fort' }),
      a('Padam Talao', 'A lake inside the park, often good for birdlife and crocodile sightings from a safari vehicle.', 'nature', { fee: 'Included in safari', lat: 26.01, lng: 76.49, source: 'Padam_Talao' }),
      a('Trinetra Ganesh Temple', 'A temple within the fort, busy with pilgrims and monkeys; keep belongings secure.', 'religious', { fee: 'Free', lat: 26.019, lng: 76.457, hidden: true })
    ],
    foods: [
      food('Dal baati churma', 'A hearty Rajasthani plate after an early safari.', 'veg', 'Sawai Madhopur restaurants'),
      food('Laal maas', 'A fiery mutton curry for non-vegetarians.', 'nonveg', 'Heritage-style restaurants'),
      food('Kachori', 'A quick breakfast before the 6am safari gate.', 'veg', 'Local sweet shops'),
      food('Masala chai', 'A strong cup at the gate while waiting for zone allocation.', 'veg', 'Safari gates')
    ],
    experiences: [
      exp('Morning jeep safari', 'A 3.5-hour safari with a licensed naturalist; book well in advance.', 'wildlife', '4 hours', 1800),
      exp('Afternoon canter safari', 'A shared larger vehicle for a lower-cost park experience.', 'wildlife', '4 hours', 1200),
      exp('Fort and temple walk', 'Explore the Ranthambore fort outside safari hours with a local guide.', 'heritage', '2.5 hours', 800)
    ],
    tips: ['Book safaris only on the official Rajasthan forest department portal.', 'Zone allocation is random; no operator can guarantee a tiger sighting.', 'Wear earth-toned clothing and avoid strong perfume.', 'The park is closed during monsoon; check dates before booking.'],
    safety: ['Stay in the vehicle during safari; never alight in the core zone.', 'Do not feed monkeys around the fort.', 'Carry ID matching the safari permit.'],
    shopping: ['Local handicrafts in Sawai Madhopur', 'Avoid wildlife products—they are illegal'],
    sunriseSpots: ['Safari zone at dawn', 'Ranthambore Fort'],
    localTransport: 'Sawai Madhopur is the railhead, about 10 km from the park. Resorts arrange safari transfers. Shared canter safaris leave from the main gate; private jeeps require advance booking.',
    nearby: ['sawai-madhopur', 'jaipur', 'bundi'],
    imageAccent: 'amber'
  },
  {
    id: 'jimcorbett', name: 'Jim Corbett', cityId: 'jimcorbett', stateId: 'uttarakhand', wikiTitle: 'Jim Corbett National Park',
    tagline: 'Sal forest mornings and the Ramganga’s quiet bend',
    overview: 'Jim Corbett is India’s oldest national park, spread across the Ramganga valley. Safari zones differ sharply—Dhikala is the classic, while Jhirna and Dhela are easier to book. Stay near Ramnagar or in a riverside lodge and keep expectations realistic: this is a forest, not a zoo.',
    categories: ['wildlife', 'nature', 'adventure', 'weekend'],
    bestTime: 'November–June (zones vary)', bestMonths: [11, 12, 1, 2, 3, 4, 5, 6], recommendedDays: [2, 3],
    dailyBudget: { budget: 2600, mid: 5200, comfort: 13000 },
    featured: false, trending: false, weekend: true, budgetFriendly: false, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-27',
    attractions: [
      a('Dhikala safari zone', 'The park’s largest and most famous zone, with grasslands, river views and a forest rest house.', 'wildlife', { fee: 'Official permit', note: 'Dhikala permits are limited and must be booked through the forest department.', lat: 29.53, lng: 78.95, source: 'Jim_Corbett_National_Park' }),
      a('Ramganga river', 'The park’s lifeline, good for birdwatching, mahseer and quiet riverside walks outside the core.', 'nature', { fee: 'Depends on zone', lat: 29.53, lng: 78.8, source: 'Ramganga' }),
      a('Corbett Museum', 'A small museum in Jim Corbett’s former home at Kaladhungi, with personal artefacts and history.', 'museum', { fee: 'Ticketed', lat: 29.51, lng: 79.0, source: 'Jim_Corbett_Museum' }),
      a('Kosi river birdwalk', 'A gentle dawn birdwalk along the Kosi with a local naturalist.', 'nature', { fee: 'Guide fee', lat: 29.5, lng: 79.1, hidden: true })
    ],
    foods: [
      food('Kumaoni thali', 'Bhatt, aloo ke gutke and madua roti, a hill staple.', 'veg', 'Local family restaurants'),
      food('Bhatt ki churkani', 'A black soybean curry with a smoky, earthy flavour.', 'veg', 'Kumaoni kitchens'),
      food('Riverside barbecue', 'A lodge dinner by the Kosi, usually pre-booked.', 'both', 'Riverside lodges'),
      food('Bal mithai', 'A dense, chocolate-brown milk sweet from the Kumaon hills.', 'veg', 'Ramnagar sweet shops')
    ],
    experiences: [
      exp('Jeep safari in Jhirna', 'A morning or afternoon safari in one of the easier-to-book zones.', 'wildlife', '4 hours', 2200),
      exp('Kosi river birdwalk', 'A naturalist-led walk for kingfishers, hornbills and river birds.', 'nature', '2 hours', 700),
      exp('Dhikala overnight (seasonal)', 'A forest rest house stay inside the park, booked well in advance.', 'wildlife', '2 days', 6500)
    ],
    tips: ['Book safari permits only on the official Uttarakhand forest portal.', 'Dhikala requires early booking and an overnight stay.', 'Do not expect guaranteed tiger sightings; choose zones by season and availability.', 'Avoid lodges that advertise night safaris—they are illegal.'],
    safety: ['Never leave the safari vehicle in the core area.', 'Keep a safe distance from rivers; currents rise quickly.'],
    shopping: ['Ramnagar for Kumaoni honey and crafts', 'Local cooperatives for woollens'],
    sunriseSpots: ['Dhikala grasslands', 'Kosi river bank'],
    localTransport: 'Ramnagar is the gateway, connected by train from Delhi and by road. Resorts arrange safari transfers. Private vehicles are not allowed inside the core zones.',
    nearby: ['ramnagar', 'nainital', 'ranikhet'],
    imageAccent: 'forest'
  },
  {
    id: 'hyderabad', name: 'Hyderabad', cityId: 'hyderabad', stateId: 'telangana', wikiTitle: 'Hyderabad',
    tagline: 'Nizam palaces, pearl lanes and the best biryani argument in India',
    overview: 'Hyderabad is a city of old money and new tech, with a food culture that takes itself seriously. Spend a day in the old city around Charminar, then cross to the museums and cafés of Banjara Hills. A half-day trip to Golconda is essential.',
    categories: ['food', 'historical', 'cultural', 'weekend'],
    bestTime: 'October–February', bestMonths: [10, 11, 12, 1, 2], recommendedDays: [2, 3],
    dailyBudget: { budget: 2000, mid: 4200, comfort: 10000 },
    featured: true, trending: true, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-20',
    attractions: [
      a('Charminar and Laad Bazaar', 'The four-minaret landmark at the heart of the old city, ringed by bangle and pearl shops.', 'heritage', { fee: 'Ticketed (ASI for the monument)', lat: 17.3616, lng: 78.4747, source: 'Charminar' }),
      a('Golconda Fort', 'A sprawling hill fort with acoustic courts, royal apartments and a sunset view.', 'heritage', { fee: 'Ticketed (ASI)', lat: 17.3833, lng: 78.4011, source: 'Golconda' }),
      a('Salar Jung Museum', 'A vast private collection spanning sculpture, manuscripts, clocks and a famous veiled marble statue.', 'museum', { fee: 'Ticketed', time: '10am–5pm, closed Fridays', lat: 17.371, lng: 78.480, source: 'Salar_Jung_Museum' }),
      a('Qutb Shahi Tombs', 'A quiet ensemble of domed tombs with restored gardens, away from the old-city crowds.', 'heritage', { fee: 'Ticketed', lat: 17.395, lng: 78.396, hidden: true, source: 'Qutb_Shahi_tombs' })
    ],
    foods: [
      food('Hyderabadi biryani', 'Dum-cooked rice with mutton or chicken, served with mirchi ka salan.', 'nonveg', 'Paradise and Bawarchi'),
      food('Haleem', 'A slow-cooked wheat-and-meat porridge, especially during Ramadan.', 'nonveg', 'Old-city haleem kitchens'),
      food('Irani chai and Osmania biscuit', 'A buttery biscuit with sweet, milky tea in a heritage café.', 'veg', 'Nimrah Café near Charminar'),
      food('Double ka meetha', 'A bread pudding with saffron, nuts and ghee.', 'veg', 'Old-city restaurants')
    ],
    experiences: [
      exp('Old city food walk', 'Charminar, nimrah café, biryani and bangles with a local guide.', 'food', '3 hours', 1500),
      exp('Golconda sunset tour', 'A guide-led walk through the fort’s acoustic and hydraulic engineering.', 'heritage', '2.5 hours', 1000),
      exp('Pearl workshop visit', 'See how cultured pearls are sorted and strung in the old city.', 'craft', '1.5 hours', 700)
    ],
    tips: ['Charminar area is crowded; keep phones and bags secure.', 'The Salar Jung Museum is closed on Fridays.', 'Hyderabadi food is spicy—ask for less heat if needed.', 'Golconda is best after 3pm, but carry water.'],
    safety: ['Old-city traffic is chaotic; use app cabs for longer hops.', 'Avoid isolated fort corners after dark.'],
    shopping: ['Laad Bazaar for bangles', 'Begum Bazaar for pearls and spices'],
    sunriseSpots: ['Golconda Fort', 'Tank Bund'],
    localTransport: 'The metro covers key city corridors; autos are metered but often negotiate. App cabs are reliable. The old city is best explored on foot in the morning.',
    nearby: ['golconda', 'ramoji-film-city', 'warangal'],
    imageAccent: 'pearl'
  },
  {
    id: 'kolkata', name: 'Kolkata', cityId: 'kolkata', stateId: 'west-bengal', wikiTitle: 'Kolkata',
    tagline: 'Trams, adda and a city that wears its history lightly',
    overview: 'Kolkata rewards wandering: colonial-era streets, old coffee houses, book stalls and a fierce cultural calendar. The Victoria Memorial and Kumartuli are essential, but the city’s real texture is in its neighbourhoods and sweet shops.',
    categories: ['cultural', 'food', 'historical', 'weekend'],
    bestTime: 'October–February', bestMonths: [10, 11, 12, 1, 2], recommendedDays: [2, 4],
    dailyBudget: { budget: 1800, mid: 3800, comfort: 9500 },
    featured: true, trending: true, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-22',
    attractions: [
      a('Victoria Memorial', 'A marble monument to Queen Victoria, set in a large garden with a museum inside.', 'heritage', { fee: 'Ticketed (garden + museum)', time: '10am–5pm, closed Mondays', lat: 22.5448, lng: 88.3426, source: 'Victoria_Memorial' }),
      a('Kumartuli', 'A potters’ quarter where Durga idols are sculpted before the festival.', 'culture', { fee: 'Free', note: 'Ask before photographing artisans at work; small donations are appreciated.', lat: 22.594, lng: 88.361, source: 'Kumartuli' }),
      a('South Park Street Cemetery', 'An atmospheric colonial cemetery with grand obelisks and overgrown paths.', 'heritage', { fee: 'Free (donation)', lat: 22.542, lng: 88.349, source: 'South_Park_Street_Cemetery' }),
      a('College Street book stalls', 'A legendary row of second-hand bookshops and a stop for coffee at Indian Coffee House.', 'market', { fee: 'Free', lat: 22.576, lng: 88.363, hidden: true, source: 'College_Street' })
    ],
    foods: [
      food('Kathi roll', 'A flaky paratha wrapped around spiced egg or chicken.', 'nonveg', 'Nizam’s, near New Market'),
      food('Macher jhol', 'A light Bengali fish curry with rice.', 'nonveg', 'Bhojohori Manna'),
      food('Rosogolla', 'Soft, syrupy cottage-cheese balls, a Kolkata obsession.', 'veg', 'Old sweet shops everywhere'),
      food('Mishti doi', 'A caramelised sweet yoghurt served in a clay pot.', 'veg', 'Sweet shops')
    ],
    experiences: [
      exp('North Kolkata heritage walk', 'Colonial mansions, lanes and a stop at a 100-year-old sweet shop.', 'heritage', '3 hours', 1200),
      exp('Kumartuli idol workshop', 'Meet a sculptor and learn how Durga idols are made.', 'craft', '2 hours', 900),
      exp('Bengali food trail', 'Rolls, jhol, mishti doi and coffee house culture.', 'food', '3 hours', 1500)
    ],
    tips: ['Victoria Memorial is closed on Mondays; the garden is best at sunrise.', 'Use the metro for long hops; traffic is slow.', 'During Durga Puja, the city becomes a different, spectacular place—book early.', 'Ask before photographing artisans in Kumartuli.'],
    safety: ['Parts of the city are poorly lit at night; use app cabs after dark.', 'Beware of pickpockets in crowded markets and festivals.'],
    shopping: ['New Market for tea and leather', 'College Street for books'],
    sunriseSpots: ['Victoria Memorial gardens', 'Prinsep Ghat'],
    localTransport: 'The metro is fast and cheap; trams are slow but atmospheric. Yellow taxis and app cabs are everywhere. Walking through the old neighbourhoods is the best way to see the city.',
    nearby: ['howrah', 'sundarbans', 'shantiniketan'],
    imageAccent: 'ochre'
  }
];
