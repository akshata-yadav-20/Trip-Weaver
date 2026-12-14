const a = (name, description, category, opts = {}) => ({
  name,
  description,
  category,
  entryFee: opts.fee || 'Free',
  entryNote: opts.note || 'Check current timings and tickets locally before visiting.',
  timings: opts.time || null,
  lat: opts.lat,
  lng: opts.lng,
  hidden: Boolean(opts.hidden),
  sourceUrl: opts.source ? `https://en.wikipedia.org/wiki/${opts.source}` : null
});

const food = (name, description, type, where) => ({ name, description, type, where });
const exp = (name, description, category, duration, priceFrom) => ({ name, description, category, duration, priceFrom });

export const DESTINATIONS_NORTH = [
  {
    id: 'agra', name: 'Agra', cityId: 'agra', stateId: 'uttar-pradesh', wikiTitle: 'Agra',
    tagline: 'Mughal marble, morning light and the world’s most photographed goodbye',
    overview: 'Agra is the Mughal capital of the imagination. The Taj Mahal rewards an early start, but the city’s forts, riverfront gardens and petha shops deserve a slower day too. Base here for Fatehpur Sikri and the quieter tomb complexes across the Yamuna.',
    categories: ['historical', 'cultural', 'weekend'],
    bestTime: 'October–March', bestMonths: [10, 11, 12, 1, 2, 3], recommendedDays: [2, 3],
    dailyBudget: { budget: 2200, mid: 4800, comfort: 12000 },
    featured: true, trending: true, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-20',
    attractions: [
      a('Taj Mahal', 'The marble mausoleum built by Shah Jahan, best seen at first light before the crowds and heat arrive.', 'heritage', { fee: 'Ticketed (ASI)', time: 'Sunrise to sunset, closed Friday', lat: 27.1751, lng: 78.0421, source: 'Taj_Mahal' }),
      a('Agra Fort', 'A red-sandstone Mughal fort with the Musamman Burj, from where the Taj is framed across the river.', 'heritage', { fee: 'Ticketed (ASI)', time: 'Sunrise to sunset', lat: 27.1795, lng: 78.0211, source: 'Agra_Fort' }),
      a('Mehtab Bagh', 'A riverside Mughal garden with the classic across-the-Yamuna view of the Taj at sunset.', 'nature', { fee: 'Ticketed', time: 'Sunrise to sunset', lat: 27.1797, lng: 78.0461, source: 'Mehtab_Bagh' }),
      a('Tomb of I’timād-ud-Daulah', 'The delicate “baby Taj”, an inlaid marble tomb that is often quiet even on busy weekends.', 'heritage', { fee: 'Ticketed (ASI)', note: 'A short auto ride from the east gate.', lat: 27.1928, lng: 78.0311, hidden: true, source: "Tomb_of_I'timad-ud-Daulah" })
    ],
    foods: [
      food('Agra petha', 'Translucent ash-gourd sweet; try the plain and paan variants.', 'veg', 'Sadar Bazaar and Kinari Bazaar'),
      food('Bedai and jalebi', 'A breakfast plate of fried dal-filled puris with tangy potato curry.', 'veg', 'Old city lanes near Jama Masjid'),
      food('Mughlai mutton curry', 'Slow-cooked mutton with warm sheermal bread in the old Mughal quarter.', 'nonveg', 'Taj Ganj and Fatehabad Road'),
      food('Dalmoth', 'A crunchy, spiced lentil namkeen from Agra’s old snack shops.', 'veg', 'Sadar Bazaar')
    ],
    experiences: [
      exp('Sunrise Taj walk with a licensed guide', 'Skip the ticket queues and understand the marble inlay details with an ASI-licensed guide.', 'heritage', '3 hours', 1800),
      exp('Marble inlay workshop', 'Meet a family of artisans keeping the pietra dura craft alive.', 'craft', '2 hours', 900),
      exp('Yamuna riverfront cycling', 'A gentle early ride along quiet river roads and ghats.', 'cycling', '2 hours', 600)
    ],
    tips: ['Book Taj Mahal tickets on the official ASI portal; Friday closure is fixed.', 'Friday is also the busiest day at Agra Fort because the Taj is shut.', 'Air quality can be poor in late November; carry a mask if sensitive.', 'Hire only ASI-licensed guides and confirm the total fee upfront.'],
    safety: ['Touts may claim the Taj is closed; verify at the ASI east gate only.', 'Use pre-paid autos or app cabs after dark around the station.'],
    shopping: ['Sadar Bazaar for leather shoes and petha', 'Kinari Bazaar for textiles and marble inlay coasters'],
    sunriseSpots: ['Mehtab Bagh riverfront', 'Taj Mahal east gate gardens'],
    localTransport: 'Autos and e-rickshaws are the easiest way between the Taj, Agra Fort and Sadar. App cabs work but may wait at tourist zones. Expect ₹100–250 for short hops.',
    nearby: ['fatehpur-sikri', 'mathura', 'bharatpur'],
    imageAccent: 'sandstone'
  },
  {
    id: 'jaipur', name: 'Jaipur', cityId: 'jaipur', stateId: 'rajasthan', wikiTitle: 'Jaipur',
    tagline: 'Pink city, blue hour and a fort for every mood',
    overview: 'Jaipur is best when you alternate the big monuments with bazaars, haveli courtyards and rooftop chai. The walled Pink City is walkable in patches, while Amber, Nahargarh and the Aravalli road reward an early or late drive.',
    categories: ['historical', 'cultural', 'food', 'weekend'],
    bestTime: 'October–March', bestMonths: [10, 11, 12, 1, 2, 3], recommendedDays: [3, 4],
    dailyBudget: { budget: 2500, mid: 5200, comfort: 14000 },
    featured: true, trending: true, weekend: true, budgetFriendly: false, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-18',
    attractions: [
      a('Amber Fort', 'A hillside Rajput fort of mirror palaces and courtyards, reached by a cobbled ramp or a short jeep ride.', 'heritage', { fee: 'Ticketed (ASI)', time: '8am–5:30pm', lat: 26.9855, lng: 75.8513, source: 'Amer_Fort' }),
      a('Hawa Mahal', 'The honeycomb “palace of winds”, best photographed from the café row opposite at sunrise.', 'heritage', { fee: 'Ticketed', time: '9am–4:30pm', lat: 26.9239, lng: 75.8267, source: 'Hawa_Mahal' }),
      a('City Palace', 'The royal residence with courtyards, textiles and the famous blue room, still home to the royal family.', 'heritage', { fee: 'Ticketed (museum)', time: '9:30am–5pm', lat: 26.9258, lng: 75.8237, source: 'City_Palace,_Jaipur' }),
      a('Galtaji Monkey Temple', 'A spring-fed temple complex in a rocky valley east of the city, with stepped tanks and resident langurs.', 'religious', { fee: 'Free', lat: 26.9167, lng: 75.8565, hidden: true, source: 'Galtaji' })
    ],
    foods: [
      food('Dal baati churma', 'Smoky baked baatis with ghee-rich dal and sweet crumbly churma.', 'veg', 'Rawat Mishthan Bhandar, Station Road'),
      food('Pyaaz kachori', 'Flaky pastry packed with spiced onion, a classic Jaipur breakfast.', 'veg', 'Rawat Mishthan Bhandar'),
      food('Laal maas', 'Fiery Rajasthani mutton curry, best at a trusted heritage restaurant.', 'nonveg', 'Old city heritage restaurants'),
      food('Lassi and rabri', 'Thick sweet lassi served in clay cups at Laxmi Misthan Bhandar.', 'veg', 'Johari Bazaar')
    ],
    experiences: [
      exp('Amber Fort early-entry walk', 'A guide-led climb before the tour buses, ending at the mirror palace.', 'heritage', '3 hours', 1500),
      exp('Block-printing studio', 'Hand-print a cotton scarf with a Bagru or Sanganer artisan.', 'craft', '2 hours', 1200),
      exp('Old city food crawl', 'Kachori, lassi, mirchi vada and Rabri through the Pink City lanes.', 'food', '3 hours', 1400)
    ],
    tips: ['Buy the composite monument ticket if visiting more than two ASI sites.', 'Amber and Nahargarh are best before 9am or after 3pm.', 'Bargain in bazaars and ask for the artisan’s name before buying crafts.', 'Jantar Mantar needs a guide to make sense of the instruments.'],
    safety: ['Roads around the old gates are congested; hold bags inside autos.', 'Drink filtered water and skip pre-cut fruit in roadside stalls.'],
    shopping: ['Johari Bazaar for jewels and block prints', 'Bapu Bazaar for mojris and textiles'],
    sunriseSpots: ['Nahargarh Fort ramparts', 'Hawa Mahal café row'],
    localTransport: 'Autos are plentiful but rarely metered; agree on the fare. The pink city is compact enough for short walks in winter. App cabs are reliable for Amber and the airport.',
    nearby: ['ajmer', 'pushkar', 'ranthambore'],
    imageAccent: 'pink'
  },
  {
    id: 'udaipur', name: 'Udaipur', cityId: 'udaipur', stateId: 'rajasthan', wikiTitle: 'Udaipur',
    tagline: 'Lake light, palace terraces and the softest side of Rajasthan',
    overview: 'Udaipur is Rajasthan at a slower tempo. Lake Pichola anchors the old city, with palace terraces, rooftop cafés and Aravalli viewpoints close by. Plan at least one sunset on the water and one day for the quieter countryside.',
    categories: ['historical', 'cultural', 'weekend'],
    bestTime: 'September–March', bestMonths: [9, 10, 11, 12, 1, 2, 3], recommendedDays: [2, 4],
    dailyBudget: { budget: 2400, mid: 5200, comfort: 15000 },
    featured: true, trending: false, weekend: true, budgetFriendly: false, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-12',
    attractions: [
      a('City Palace', 'A sprawling lakeside palace with mirrored rooms, courtyards and some of the city’s best lake views.', 'heritage', { fee: 'Ticketed (museum)', time: '9am–5pm', lat: 24.5764, lng: 73.6835, source: 'City_Palace,_Udaipur' }),
      a('Jagdish Temple', 'A 17th-century Indo-Aryan temple rising from the old city; walk up the steps at dusk.', 'religious', { fee: 'Free', lat: 24.5772, lng: 73.6825, source: 'Jagdish_Temple' }),
      a('Sajjangarh (Monsoon Palace)', 'A hilltop palace designed to watch the monsoon clouds roll over the Aravallis.', 'heritage', { fee: 'Ticketed (forest)', time: '9am–6pm', lat: 24.595, lng: 73.639, source: 'Sajjangarh_Palace' }),
      a('Badi Lake viewpoint', 'A quiet lake with a small island temple, popular for early walks and picnics.', 'nature', { fee: 'Free', lat: 24.637, lng: 73.688, hidden: true })
    ],
    foods: [
      food('Rajasthani thali', 'Dal, gatte, seasonal vegetables and hot rotis served in a heritage courtyard.', 'veg', 'Ambrai and old-city thali kitchens'),
      food('Mewari gatte ki sabzi', 'Steamed gram-flour dumplings simmered in a tangy yoghurt gravy.', 'veg', 'Old city family restaurants'),
      food('Pyaz kachori', 'Crisp onion kachori with a chutney, a reliable tea-time bite.', 'veg', 'Bapu Bazaar lanes'),
      food('Kesar lassi', 'Saffron-rich lassi with a thick rabri top.', 'veg', 'Gangaur Ghat cafés')
    ],
    experiences: [
      exp('Lake Pichola sunset boat', 'A short boat ride past Jag Mandir and the Palace’s water gates.', 'nature', '1 hour', 900),
      exp('Miniature painting workshop', 'Learn the fine-brush technique with a local Mewar artist.', 'craft', '2 hours', 1100),
      exp('Vintage car museum drive', 'A curated collection of royal cars, followed by a city drive.', 'heritage', '2 hours', 800)
    ],
    tips: ['Udaipur is at its best after monsoon when the lakes are full.', 'Sunset boat tickets sell out on weekends; book earlier in the day.', 'Pichola’s ghats are active temples—dress respectfully.', 'Rooftop restaurants often add a service charge; ask first.'],
    safety: ['Ghat steps become slippery after rain and after dark.', 'Only swim in designated areas; lake water is not for swimming.'],
    shopping: ['Bada Bazaar for textiles and leather', 'Hathi Pol for miniature paintings and puppets'],
    sunriseSpots: ['Ambrai Ghat', 'Karni Mata temple ropeway hill'],
    localTransport: 'The old city is walkable; autos handle the rest. A scooter rental works for Badi Lake and Sajjangarh. App cabs are limited inside the old lanes.',
    nearby: ['ranakpur', 'kumbhalgarh', 'mountabu'],
    imageAccent: 'blue'
  },
  {
    id: 'jaisalmer', name: 'Jaisalmer', cityId: 'jaisalmer', stateId: 'rajasthan', wikiTitle: 'Jaisalmer',
    tagline: 'Golden fort nights, desert wind and a sky full of stars',
    overview: 'Jaisalmer rises like a sandcastle from the Thar. The living fort, havelis and desert villages around it make a natural two- or three-day break. Keep a night for the dunes, but choose a responsible camp outside the fragile ecosystem.',
    categories: ['historical', 'adventure', 'offbeat', 'cultural'],
    bestTime: 'November–February', bestMonths: [11, 12, 1, 2, 3], recommendedDays: [2, 3],
    dailyBudget: { budget: 2100, mid: 4500, comfort: 11000 },
    featured: false, trending: true, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-05',
    attractions: [
      a('Jaisalmer Fort', 'One of the world’s few living forts, with lanes, temples and shops inside its sandstone walls.', 'heritage', { fee: 'Free (palace museum ticketed)', time: 'Palace museum 9am–5pm', lat: 26.9124, lng: 70.9127, source: 'Jaisalmer_Fort' }),
      a('Patwon Ki Haveli', 'A cluster of ornate merchant mansions famous for their carved facades.', 'heritage', { fee: 'Ticketed', time: '9am–5pm', lat: 26.9163, lng: 70.9135, source: 'Patwon_Ki_Haveli' }),
      a('Gadisar Lake', 'A calm reservoir dotted with shrines, good for an early cycle or a paddle boat.', 'nature', { fee: 'Free', lat: 26.904, lng: 70.923, source: 'Gadisar_Lake' }),
      a('Kuldhara abandoned village', 'A deserted 19th-century village with a legend and silence that is best visited at golden hour.', 'heritage', { fee: 'Ticketed (ASI)', lat: 26.784, lng: 70.732, hidden: true, source: 'Kuldhara' })
    ],
    foods: [
      food('Ker sangri', 'A dry desert bean and berry curry, deeply Rajasthani.', 'veg', 'Fort-side thali restaurants'),
      food('Dal baati churma', 'The classic baked baati plate, usually communal and generous.', 'veg', 'Family-run thali places'),
      food('Mirchi vada', 'A giant chilli stuffed with potato and fried in gram flour.', 'veg', 'Manak Chowk snack stalls'),
      food('Desert kulfi', 'Dense, slow-churned kulfi sold near the fort gate in the evening.', 'veg', 'Fort gate')
    ],
    experiences: [
      exp('Desert camp and dune sunset', 'A camel or jeep ride to the dunes with a responsible camp stay outside the reserve.', 'adventure', 'Overnight', 3200),
      exp('Fort sunset walk', 'A guide-led loop through living lanes and rooftop viewpoints.', 'heritage', '2 hours', 700),
      exp('Folk music evening', 'Listen to Manganiyar musicians in a courtyard, with chai.', 'culture', '1.5 hours', 600)
    ],
    tips: ['Avoid camel rides in peak afternoon heat; morning is kinder.', 'Stay outside the fort core where water pressure and waste are critical.', 'Carry a scarf for wind-blown sand, especially in summer.', 'Check desert camp reviews for waste and water practices.'],
    safety: ['Do not wander into the desert without a local guide or licensed operator.', 'Night temperatures fall sharply in December–January.'],
    shopping: ['Bhatia Bazaar for mirror-work textiles', 'Sadar Bazaar for leather and silver'],
    sunriseSpots: ['Jaisalmer Fort ramparts', 'Gadisar Lake'],
    localTransport: 'Autos are cheap for short hops. Motorbike rentals are common but roads are sandy outside town—wear a helmet and avoid night riding.',
    nearby: ['jodhpur', 'bikaner'],
    imageAccent: 'gold'
  },
  {
    id: 'jodhpur', name: 'Jodhpur', cityId: 'jodhpur', stateId: 'rajasthan', wikiTitle: 'Jodhpur',
    tagline: 'Blue lanes beneath a fort that refuses to shrink',
    overview: 'Jodhpur’s old city sits under Mehrangarh, one of India’s most dramatic forts. Step beyond the blue lanes for a half-day at Rao Jodha desert park or a thali lunch in the clock-tower market. It pairs naturally with Jaisalmer and Udaipur.',
    categories: ['historical', 'cultural', 'food', 'weekend'],
    bestTime: 'October–March', bestMonths: [10, 11, 12, 1, 2, 3], recommendedDays: [2, 3],
    dailyBudget: { budget: 2200, mid: 4600, comfort: 12000 },
    featured: false, trending: false, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-08',
    attractions: [
      a('Mehrangarh Fort', 'A towering fort with courtyards, palanquins and a museum that tells Mewar–Marwar history well.', 'heritage', { fee: 'Ticketed', time: '9am–5pm', lat: 26.2978, lng: 73.0185, source: 'Mehrangarh' }),
      a('Jaswant Thada', 'A marble memorial with a reflecting lake and a calm garden, good at sunset.', 'heritage', { fee: 'Ticketed', lat: 26.3, lng: 73.0213, source: 'Jaswant_Thada' }),
      a('Clock Tower Market', 'The old market for spices, fabric and a crackling street-food scene.', 'market', { fee: 'Free', lat: 26.2936, lng: 73.0227, source: 'Sardar_Market,_Jodhpur' }),
      a('Rao Jodha Desert Rock Park', 'A restored rocky grassland at the foot of the fort, with walking trails and birdlife.', 'nature', { fee: 'Ticketed', lat: 26.296, lng: 73.016, hidden: true, source: 'Rao_Jodha_Desert_Rock_Park' })
    ],
    foods: [
      food('Mawa kachori', 'A sweet fried kachori filled with khoya and dry fruit.', 'veg', 'Clock Tower market'),
      food('Mirchi bada', 'Jodhpur’s answer to the chilli fritter, often eaten with a sweet chutney.', 'veg', 'Nai Sarak stalls'),
      food('Marwari thali', 'Unlimited rotis, gatte, kadhi and seasonal desert vegetables.', 'veg', 'Near Nayapol'),
      food('Makhaniya lassi', 'Thick, cardamom-scented lassi in a clay cup.', 'veg', 'Sadar Bazaar')
    ],
    experiences: [
      exp('Mehrangarh audio-guided walk', 'The fort’s own audio guide makes the palaces legible without a live guide.', 'heritage', '3 hours', 900),
      exp('Blue city photo loop', 'A guided walk through Navchokiya’s indigo lanes with photographer tips.', 'photography', '2 hours', 1200),
      exp('Spice market tour', 'Taste and sniff Rajasthan’s desert spices with a local food guide.', 'food', '1.5 hours', 700)
    ],
    tips: ['The fort lift helps on hot days; the ramp walk is steep.', 'Ramadan dates and Saraswati Puja can fill the old city; book stays ahead.', 'Jodhpur is scorching April–June; avoid midday walking.', 'Bargain gently in the clock tower market.'],
    safety: ['Old-city lanes are narrow; watch for motorbikes.', 'Carry water in summer and avoid unshaded climbs after 11am.'],
    shopping: ['Sardar Market for spices and textiles', 'Nai Sarak for mojris and leather'],
    sunriseSpots: ['Mehrangarh ramparts', 'Toorji Ka Jhalra stepwell'],
    localTransport: 'Autos are the mainstay; the old city is walkable in winter. A rented scooter is useful for Jaswant Thada and the desert park.',
    nearby: ['jaisalmer', 'pushkar', 'udaipur'],
    imageAccent: 'blue'
  },
  {
    id: 'pushkar', name: 'Pushkar', cityId: 'pushkar', stateId: 'rajasthan', wikiTitle: 'Pushkar',
    tagline: 'A small lake town with a big spiritual rhythm',
    overview: 'Pushkar wraps a sacred lake in ghats, temples and a compact bazaar. It is a great overnight stop between Jaipur and Jodhpur, especially for the Kartik fair or a slow morning of chai and people-watching.',
    categories: ['religious', 'cultural', 'food', 'offbeat'],
    bestTime: 'October–March', bestMonths: [10, 11, 12, 1, 2, 3], recommendedDays: [1, 2],
    dailyBudget: { budget: 1500, mid: 3000, comfort: 7000 },
    featured: false, trending: false, weekend: true, budgetFriendly: true, offbeat: true,
    dataStatus: 'CURATED', editorialUpdated: '2026-10-28',
    attractions: [
      a('Pushkar Lake and ghats', '52 bathing ghats ring the lake; the main Brahma Ghat is at the heart of evening rituals.', 'religious', { fee: 'Free', lat: 26.489, lng: 74.551, source: 'Pushkar_Lake' }),
      a('Brahma Temple', 'One of the few temples dedicated to Brahma, with a red spire and busy morning puja.', 'religious', { fee: 'Free', lat: 26.489, lng: 74.5507, source: 'Pushkar_Brahma_Temple' }),
      a('Savitri Temple', 'A hilltop temple reached by steps or a ropeway, with a wide view over the lake town.', 'religious', { fee: 'Free (ropeway extra)', lat: 26.493, lng: 74.548, source: 'Savitri_Temple' }),
      a('Rangji Temple', 'A quieter south-Indian-style temple with carved pillars and a peaceful courtyard.', 'religious', { fee: 'Free', lat: 26.484, lng: 74.558, hidden: true, source: 'Rangji_Temple' })
    ],
    foods: [
      food('Malpua', 'Sweet fried pancakes dipped in syrup, a Pushkar favourite.', 'veg', 'Main market sweet shops'),
      food('Pushkar thali', 'Simple sattvic thali served near the lake without onion or garlic.', 'veg', 'Ghat-side cafés'),
      food('Israeli shakshuka', 'A legacy of the town’s long backpacker scene; many cafés do it well.', 'veg', 'Café row near the main bazaar'),
      food('Kachori', 'Hot, crisp kachori with a tangy potato curry.', 'veg', 'Bazaar lanes')
    ],
    experiences: [
      exp('Sunrise ghat walk', 'A quiet walk around the lake before the temple crowds arrive.', 'spiritual', '1.5 hours', 0),
      exp('Camel fair (seasonal)', 'The Kartik fair brings herders, camels and crafts—respect animal welfare.', 'culture', 'Half day', 500),
      exp('Rooftop yoga', 'A gentle morning flow overlooking the lake, suitable for beginners.', 'wellness', '1.5 hours', 500)
    ],
    tips: ['Pushkar is vegetarian and alcohol-free by tradition; respect it.', 'Photograph ghats and bathers only with explicit permission.', 'The Kartik fair dates follow the lunar calendar; confirm locally.', 'Avoid “blessing” rituals that end with a demand for money.'],
    safety: ['Do not swim in the lake; ritual bathing is not for casual swimming.', 'Temple steps are steep; wear shoes that can be removed easily.'],
    shopping: ['Main bazaar for silver and camel-leather bags', 'Sadar Bazaar for block-print textiles'],
    sunriseSpots: ['Brahma Ghat', 'Savitri Temple hill'],
    localTransport: 'The town is compact and walkable. Autos from Ajmer are frequent; if driving, park outside the bazaar core.',
    nearby: ['ajmer', 'jaipur', 'jodhpur'],
    imageAccent: 'rose'
  },
  {
    id: 'varanasi', name: 'Varanasi', cityId: 'varanasi', stateId: 'uttar-pradesh', wikiTitle: 'Varanasi',
    tagline: 'A city that begins at the river and ends in the lanes',
    overview: 'Varanasi is intense, ancient and endlessly layered. Dawn boats, evening aarti and narrow lanes matter more than a checklist. Give it three days if you can, and leave room for stillness between the ceremonies.',
    categories: ['religious', 'cultural', 'food', 'historical'],
    bestTime: 'October–March', bestMonths: [10, 11, 12, 1, 2, 3], recommendedDays: [2, 3],
    dailyBudget: { budget: 1800, mid: 3800, comfort: 9000 },
    featured: true, trending: true, weekend: false, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-22',
    attractions: [
      a('Kashi Vishwanath Temple', 'The city’s central Shiva temple, connected to the river by a busy corridor.', 'religious', { fee: 'Free', note: 'Security is strict; phones and bags must be left outside.', lat: 25.3109, lng: 83.0107, source: 'Kashi_Vishwanath_Temple' }),
      a('Dashashwamedh Ghat', 'The main ghat for the evening Ganga aarti, with boats gathered offshore.', 'religious', { fee: 'Free', lat: 25.307, lng: 83.0104, source: 'Dashashwamedh_Ghat' }),
      a('Sarnath', 'The deer park where the Buddha gave his first sermon, with an archaeological museum.', 'heritage', { fee: 'Museum ticketed', lat: 25.381, lng: 83.024, source: 'Sarnath' }),
      a('Manikarnika Ghat', 'The city’s great cremation ghat; observe from a respectful distance and do not photograph the pyres.', 'religious', { fee: 'Free', lat: 25.307, lng: 83.006, hidden: true, source: 'Manikarnika_Ghat' })
    ],
    foods: [
      food('Kachori sabzi', 'Varanasi breakfast: crisp kachori with a spiced potato curry.', 'veg', 'Kashi Chat Bhandar'),
      food('Blue lassi', 'A thick, fruit-laden lassi served in a small clay cup.', 'veg', 'Blue Lassi, near Manikarnika'),
      food('Banarasi paan', 'A betel-leaf wrap with areca nut and sweet fillings; chew responsibly.', 'veg', 'Paan shops in the old lanes'),
      food('Tamatar chaat', 'A tangy tomato and spice chaat that is pure Banaras.', 'veg', 'Kashi Chat Bhandar')
    ],
    experiences: [
      exp('Sunrise boat on the Ganga', 'A rowboat at first light past the ghats, before the heat and crowds.', 'culture', '1.5 hours', 600),
      exp('Ganga aarti at dusk', 'Watch the ritual from the steps or—better—from a boat at a respectful distance.', 'spiritual', '1 hour', 500),
      exp('Banarasi silk workshop', 'Meet weavers and see a handloom saris being made in a local workshop.', 'craft', '2 hours', 900)
    ],
    tips: ['Never photograph cremations or grieving families at Manikarnika.', 'Dress modestly for temples; leather items may need to be left outside.', 'Book boats through your stay or a licensed guide, and agree the price first.', 'During Dev Deepawali and Shivratri, expect huge crowds and higher rates.'],
    safety: ['Lanes are dark and uneven; carry a torch and avoid isolated stretches at night.', 'Boats should have life jackets; refuse overcrowded vessels.'],
    shopping: ['Banarasi silk in the old city', 'Lac bangles around Chowk'],
    sunriseSpots: ['Assi Ghat', 'A boat between Dashashwamedh and Assi'],
    localTransport: 'The old city is pedestrian-first; cycle rickshaws and e-rickshaws handle the edges. Walking is the real transport here. Pre-paid autos from the airport avoid haggling.',
    nearby: ['sarnath', 'prayagraj', 'bodh-gaya'],
    imageAccent: 'saffron'
  },
  {
    id: 'rishikesh', name: 'Rishikesh', cityId: 'rishikesh', stateId: 'uttarakhand', wikiTitle: 'Rishikesh',
    tagline: 'River rapids, suspension bridges and a yoga mat by the Ganga',
    overview: 'Rishikesh balances ashram calm with outdoor adrenaline. Raft the Ganga in the morning, then slow down for a riverside café and evening aarti at Parmarth Niketan. Tapovan and Laxman Jhula are the easiest bases.',
    categories: ['adventure', 'religious', 'mountains', 'weekend'],
    bestTime: 'September–November, February–May', bestMonths: [9, 10, 11, 2, 3, 4, 5], recommendedDays: [2, 4],
    dailyBudget: { budget: 1600, mid: 3400, comfort: 8500 },
    featured: true, trending: true, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-15',
    attractions: [
      a('Laxman Jhula', 'A landmark iron suspension bridge across the Ganga, with temple-lined approaches.', 'heritage', { fee: 'Free', lat: 30.126, lng: 78.327, source: 'Lakshman_Jhula' }),
      a('Parmarth Niketan', 'A large ashram known for its evening Ganga aarti and yoga programmes.', 'religious', { fee: 'Free', lat: 30.109, lng: 78.302, source: 'Parmarth_Niketan' }),
      a('Neer Garh Waterfall', 'A short forest walk to a series of waterfalls and natural pools.', 'waterfall', { fee: 'Small entry fee', lat: 30.137, lng: 78.346, source: 'Neer_Garh_Waterfall' }),
      a('Kunjapuri Temple sunrise', 'A hilltop temple with a Himalayan panorama, reached by a winding drive from Tapovan.', 'religious', { fee: 'Free', lat: 30.116, lng: 78.42, hidden: true })
    ],
    foods: [
      food('Aloo puri thali', 'A simple sattvic meal served in ashram dining halls and cafés.', 'veg', 'Tapovan cafés'),
      food('Chotiwala thali', 'A Rishikesh institution for North Indian vegetarian plates.', 'veg', 'Ram Jhula'),
      food('Wood-fired pizza', 'Riverside cafés serve decent pizzas and hummus after a rafting day.', 'veg', 'Laxman Jhula café strip'),
      food('Fresh lime soda', 'A hot-weather essential, made with black salt and mint.', 'veg', 'Everywhere along the river')
    ],
    experiences: [
      exp('Grade III rafting run', 'A licensed operator takes you from Shivpuri to NIM Beach with safety kayaks.', 'adventure', '3 hours', 1200),
      exp('Sunrise yoga and meditation', 'A drop-in class at a riverside ashram, suitable for beginners.', 'wellness', '1.5 hours', 400),
      exp('Beatles Ashram walk', 'Explore the graffiti-covered meditation domes of the former Maharishi ashram.', 'culture', '2 hours', 200)
    ],
    tips: ['Choose rafting operators with life jackets, helmets and a safety kayak.', 'Alcohol and non-vegetarian food are restricted in parts of the holy town.', 'The Ganga is fast and cold; never swim outside designated areas.', 'Weekends are busy with Delhi traffic; arrive early on Friday.'],
    safety: ['Rafting is closed during monsoon high water; check official advisories.', 'Suspension bridges can be crowded—avoid carrying loose items.'],
    shopping: ['Tapovan for yoga wear and books', 'Ram Jhula for rudraksha and local crafts'],
    sunriseSpots: ['Kunjapuri Temple', 'Parmarth Niketan ghat'],
    localTransport: 'Walk across the bridges and use shared autos; two-wheeler rentals are common but helmets are mandatory. Roads narrow sharply around Tapovan.',
    nearby: ['haridwar', 'dehradun', 'auli'],
    imageAccent: 'teal'
  },
  {
    id: 'manali', name: 'Manali', cityId: 'manali', stateId: 'himachal-pradesh', wikiTitle: 'Manali, Himachal Pradesh',
    tagline: 'Deodar air, high passes and slow mountain mornings',
    overview: 'Manali is a useful base for the Kullu valley, Solang and the Atal Tunnel road to Lahaul. Stay away from the mall-road crush by choosing Old Manali or a riverside property, and give the higher altitude a day to settle.',
    categories: ['mountains', 'adventure', 'weekend', 'offbeat'],
    bestTime: 'March–June, September–November', bestMonths: [3, 4, 5, 6, 9, 10, 11], recommendedDays: [3, 5],
    dailyBudget: { budget: 1800, mid: 3800, comfort: 9000 },
    featured: true, trending: true, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-10',
    attractions: [
      a('Solang Valley', 'A wide alpine bowl for paragliding, ziplining and snow play, depending on the season.', 'adventure', { fee: 'Free (activities extra)', lat: 32.316, lng: 77.154, source: 'Solang_Valley' }),
      a('Hadimba Temple', 'A cedar-fringed wooden temple with intricate carvings and a peaceful forest setting.', 'religious', { fee: 'Free', lat: 32.242, lng: 77.181, source: 'Hadimba_Temple' }),
      a('Old Manali', 'Café-lined lanes above the river, a gentler base than the main bazaar.', 'culture', { fee: 'Free', lat: 32.253, lng: 77.176, source: 'Old_Manali' }),
      a('Naggar Castle', 'A medieval timber-and-stone castle with an art gallery and valley views.', 'heritage', { fee: 'Small entry fee', lat: 32.117, lng: 77.174, hidden: true, source: 'Naggar_Castle' })
    ],
    foods: [
      food('Siddu', 'A steamed Himachali bread filled with walnut or poppy paste, served with ghee.', 'veg', 'Old Manali cafés'),
      food('Himachali dham', 'A festive thali of rice, madra, dal and seasonal vegetables.', 'veg', 'Local dhabas'),
      food('Trout', 'Grilled river trout, a Kullu valley speciality in licensed eateries.', 'nonveg', 'Riverside restaurants'),
      food('Apple pie', 'A warm slice with local apples, best after a cold hike.', 'veg', 'Old Manali bakeries')
    ],
    experiences: [
      exp('Solang paragliding', 'A tandem flight with a certified pilot; weather-dependent.', 'adventure', '2 hours', 3000),
      exp('Atal Tunnel day drive', 'Cross into Lahaul for a stark change of landscape, with a local driver.', 'scenic', 'Full day', 4000),
      exp('Village walk to Vashisht', 'A gentle walk to hot springs and an old stone temple.', 'nature', '2 hours', 300)
    ],
    tips: ['Book paragliding only with pilots who show certification and weather safety briefings.', 'Atal Tunnel can be closed after heavy snow; check locally.', 'Old Manali roads are steep; pack light.', 'Avoid visiting during a whiteout or landslide warning.'],
    safety: ['Mountain roads are landslide-prone in monsoon; avoid night driving.', 'Alcohol and high altitude do not mix; acclimatise before hikes.'],
    shopping: ['Mall Road for woollens and Kullu shawls', 'Old Manali for handmade jewellery'],
    sunriseSpots: ['Hadimba forest trail', 'Naggar Castle terrace'],
    localTransport: 'Local buses connect Manali, Old Manali and Vashisht. Private taxis are fixed-rate for Solang and Atal Tunnel. Bikes are available but mountain roads demand experience.',
    nearby: ['kullu', 'naggar', 'spiti'],
    imageAccent: 'forest'
  },
  {
    id: 'leh', name: 'Leh', cityId: 'leh', stateId: 'ladakh', wikiTitle: 'Leh',
    tagline: 'High desert, monasteries and roads that feel like another planet',
    overview: 'Leh is the gateway to Ladakh’s high-altitude desert. Spend the first two days acclimatising, then move slowly through monasteries and valley villages. Weather, permits and altitude dictate the plan more than any checklist.',
    categories: ['mountains', 'adventure', 'offbeat', 'cultural'],
    bestTime: 'June–September', bestMonths: [6, 7, 8, 9], recommendedDays: [5, 7],
    dailyBudget: { budget: 2500, mid: 4800, comfort: 11000 },
    featured: true, trending: true, weekend: false, budgetFriendly: false, offbeat: true,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-25',
    attractions: [
      a('Thiksey Monastery', 'A multi-tiered Gelugpa monastery with a giant Maitreya statue and valley views.', 'religious', { fee: 'Small entry fee', lat: 34.056, lng: 77.668, source: 'Thiksey_Monastery' }),
      a('Leh Palace', 'A nine-storey ruin above the old town, with a central courtyard and wide views.', 'heritage', { fee: 'Ticketed', lat: 34.164, lng: 77.584, source: 'Leh_Palace' }),
      a('Hemis Monastery', 'A large monastery known for its masked festival and museum of Buddhist art.', 'religious', { fee: 'Small entry fee', lat: 33.912, lng: 77.703, source: 'Hemis_Monastery' }),
      a('Turtuk village', 'A Balti village in the Nubra valley with apricot orchards and a different cultural memory.', 'culture', { fee: 'Free', note: 'Inner Line Permit and an overnight stay are recommended.', lat: 34.846, lng: 78.982, hidden: true, source: 'Turtuk' })
    ],
    foods: [
      food('Thukpa', 'A hearty noodle soup with vegetables or meat, perfect for cold evenings.', 'both', 'Changspa Road cafés'),
      food('Momos', 'Steamed Ladakhi dumplings with a fiery chutney.', 'both', 'Old town lanes'),
      food('Skyu', 'A traditional pasta-like stew of wheat and root vegetables.', 'veg', 'Local homestays'),
      food('Apricot jam and bread', 'A simple breakfast in a Nubra valley orchard.', 'veg', 'Nubra homestays')
    ],
    experiences: [
      exp('Monastery circuit with a local driver', 'Thiksey, Hemis and Shey in one day, with time for the morning prayer.', 'culture', 'Full day', 3500),
      exp('Nubra valley camp', 'Cross Khardung La and sleep in a village camp under huge skies.', 'adventure', '2 days', 6500),
      exp('Pangong Lake day trip', 'A long high-altitude drive to the lake, with limited services and changing weather.', 'scenic', 'Full day', 5500)
    ],
    tips: ['Acclimatise for at least 24–48 hours before going above 4,500 m.', 'Carry cash; ATMs are limited and unreliable outside Leh.', 'Inner Line Permits are needed for Nubra, Pangong and parts of Turtuk; apply online.', 'Avoid a rushed Pangong day trip; an overnight is safer and richer.'],
    safety: ['Descend immediately if you develop severe headache, confusion or breathlessness.', 'Roads close without notice due to snow or shooting stones in shoulder season.'],
    shopping: ['Leh Main Bazaar for pashmina and apricot products', 'Changspa for Tibetan crafts'],
    sunriseSpots: ['Shanti Stupa', 'Leh Palace ridge'],
    localTransport: 'Shared taxis and local buses serve monastery routes; a private taxi is better for Pangong and Nubra. Rent a motorcycle only with prior high-altitude riding experience.',
    nearby: ['nubra', 'pangong', 'kargil'],
    imageAccent: 'indigo'
  },
  {
    id: 'shimla', name: 'Shimla', cityId: 'shimla', stateId: 'himachal-pradesh', wikiTitle: 'Shimla',
    tagline: 'Colonial ridges, pine air and a toy train through the hills',
    overview: 'Shimla is an easy Himalayan weekend from Delhi and Chandigarh. The Mall Road and Ridge are best before noon; escape to Mashobra or Chail for pine forests, and take the toy train at least one way if time allows.',
    categories: ['mountains', 'weekend', 'historical'],
    bestTime: 'March–June, September–November', bestMonths: [3, 4, 5, 6, 9, 10, 11], recommendedDays: [2, 3],
    dailyBudget: { budget: 2000, mid: 4200, comfort: 10000 },
    featured: false, trending: false, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-10-30',
    attractions: [
      a('The Ridge and Mall Road', 'The pedestrian heart of Shimla, with colonial architecture, cafés and valley views.', 'heritage', { fee: 'Free', lat: 31.104, lng: 77.173, source: 'The_Ridge,_Shimla' }),
      a('Jakhoo Temple', 'A hilltop Hanuman temple reached by a short, steep walk or ropeway.', 'religious', { fee: 'Free (ropeway extra)', lat: 31.103, lng: 77.183, source: 'Jakhoo_Temple' }),
      a('Kalka–Shimla Railway', 'A UNESCO-listed narrow-gauge railway winding through 100+ tunnels.', 'heritage', { fee: 'Ticketed', note: 'Book on IRCTC; toy train services are limited.', lat: 31.104, lng: 77.176, source: 'Kalka–Shimla_railway' }),
      a('Chadwick Falls', 'A forest waterfall below Summer Hill, a short but steep walk from the road.', 'waterfall', { fee: 'Free', lat: 31.09, lng: 77.169, hidden: true, source: 'Chadwick_Falls' })
    ],
    foods: [
      food('Himachali thali', 'Siddu, madra, dal and rice in a family-run restaurant.', 'veg', 'Mall Road eateries'),
      food('Bun-samosa', 'A Shimla college-town classic, best with a hot chai.', 'veg', 'Mall Road'),
      food('Trout', 'Fresh river trout grilled with herbs.', 'nonveg', 'Heritage hotels'),
      food('Hot chocolate', 'A colonial-era café ritual on a cold Ridge evening.', 'veg', 'Ridge cafés')
    ],
    experiences: [
      exp('Toy train to Summer Hill', 'A short scenic leg of the UNESCO railway, without committing to the full Kalka journey.', 'heritage', '1.5 hours', 300),
      exp('Mashobra forest walk', 'A quiet pine-and-oak trail away from the Mall Road crowds.', 'nature', '3 hours', 500),
      exp('Colonial architecture walk', 'Gaiety Theatre, Christ Church and the Viceregal Lodge with a guide.', 'heritage', '2.5 hours', 900)
    ],
    tips: ['Cars are restricted on Mall Road; park below and walk.', 'The toy train is popular—book early and check the actual departure station.', 'Weekends and honeymoon season fill hotels fast.', 'Monsoon brings landslides; check road status before driving.'],
    safety: ['Mall Road gets dangerously crowded on summer evenings.', 'Forest trails can be slippery; avoid after dark.'],
    shopping: ['Lakkar Bazaar for wooden crafts', 'Mall Road for woollens'],
    sunriseSpots: ['Jakhoo Hill', 'The Ridge'],
    localTransport: 'Most of central Shimla is walkable but steep. Local buses and taxis connect the outskirts. The toy train is a scenic extra, not a practical commuter option.',
    nearby: ['kufri', 'mashobra', 'chail'],
    imageAccent: 'pine'
  },
  {
    id: 'darjeeling', name: 'Darjeeling', cityId: 'darjeeling', stateId: 'west-bengal', wikiTitle: 'Darjeeling',
    tagline: 'Tea slopes, mountain railway and Kanchenjunga at first light',
    overview: 'Darjeeling is a compact hill town with a big horizon. On a clear morning, Kanchenjunga fills the skyline from Tiger Hill. The rest of the day belongs to tea estates, the toy train and warm bakeries.',
    categories: ['mountains', 'cultural', 'weekend', 'food'],
    bestTime: 'October–December, March–May', bestMonths: [10, 11, 12, 3, 4, 5], recommendedDays: [2, 4],
    dailyBudget: { budget: 1900, mid: 4000, comfort: 9500 },
    featured: true, trending: false, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-02',
    attractions: [
      a('Tiger Hill', 'A pre-dawn viewpoint for Kanchenjunga and, on clear days, Everest’s tip.', 'nature', { fee: 'Ticketed (vehicle zone)', time: '4–6am', lat: 27.021, lng: 88.26, source: 'Tiger_Hill' }),
      a('Darjeeling Himalayan Railway', 'The UNESCO toy train, with a steam-hauled heritage run to Ghum.', 'heritage', { fee: 'Ticketed', note: 'Book through IRCTC; services can change seasonally.', lat: 27.041, lng: 88.262, source: 'Darjeeling_Himalayan_Railway' }),
      a('Happy Valley Tea Estate', 'A working tea garden with tours that explain plucking, withering and tasting.', 'food', { fee: 'Tour fee', lat: 27.056, lng: 88.254, source: 'Happy_Valley_Tea_Estate' }),
      a('Observatory Hill', 'A quiet forested ridge above the town with a small temple and views.', 'nature', { fee: 'Free', lat: 27.045, lng: 88.263, hidden: true })
    ],
    foods: [
      food('Darjeeling first flush', 'A floral spring tea, best taken without milk.', 'veg', 'Tea estates and tasting rooms'),
      food('Momos', 'Steamed dumplings with a fiery tomato chutney.', 'both', 'Chowrasta lanes'),
      food('Thukpa', 'A Tibetan noodle soup that suits the hill cold.', 'both', 'Glenary’s and local eateries'),
      food('Baked goods', 'Cinnamon rolls and cakes from old bakeries, a colonial leftover.', 'veg', 'Chowrasta bakeries')
    ],
    experiences: [
      exp('Tea estate tasting', 'A guided walk through tea bushes followed by a sit-down tasting.', 'food', '2 hours', 700),
      exp('Toy train heritage run', 'A short steam-hauled journey to Ghum and back.', 'heritage', '2 hours', 1500),
      exp('Singalila ridge trek (short)', 'A guided two-day ridge walk with views of Kanchenjunga, permits permitting.', 'adventure', '2 days', 4500)
    ],
    tips: ['Tiger Hill sunrise is weather-dependent; keep a backup morning.', 'Book toy train tickets well ahead; the steam run is not daily.', 'Carry warm layers even in summer—mornings are cold.', 'Avoid plastic bottles; several refill points exist in town.'],
    safety: ['Hill roads are narrow; avoid night drives from Siliguri.', 'Landslides can disrupt the toy train and road access in monsoon.'],
    shopping: ['Chowrasta for tea and woollens', 'Batasia Loop crafts market'],
    sunriseSpots: ['Tiger Hill', 'Observatory Hill'],
    localTransport: 'The town is steep; walking and shared jeeps handle most trips. Toy train rides are slow and scenic, not practical transport. Taxis to Tiger Hill are shared early morning.',
    nearby: ['ghoom', 'kurseong', 'kalimpong'],
    imageAccent: 'tea'
  },
  {
    id: 'gangtok', name: 'Gangtok', cityId: 'gangtok', stateId: 'sikkim', wikiTitle: 'Gangtok',
    tagline: 'Clean mountain air, monastery bells and a Himalayan edge',
    overview: 'Gangtok is a compact, friendly base for Sikkim’s monasteries and high mountain lakes. Use it to acclimatise, then head for Tsomgo Lake or a longer north Sikkim permit route. The town’s cafés and MG Marg are a pleasant evening reset.',
    categories: ['mountains', 'cultural', 'offbeat'],
    bestTime: 'March–June, October–December', bestMonths: [3, 4, 5, 10, 11, 12], recommendedDays: [3, 5],
    dailyBudget: { budget: 2100, mid: 4300, comfort: 10000 },
    featured: false, trending: false, weekend: true, budgetFriendly: false, offbeat: true,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-03',
    attractions: [
      a('Rumtek Monastery', 'A major Kagyu monastery outside town, with an ornate assembly hall and mountain setting.', 'religious', { fee: 'Small entry fee', lat: 27.293, lng: 88.556, source: 'Rumtek_Monastery' }),
      a('Tsomgo Lake', 'A glacial lake at 3,780 m, reached by a permit-controlled mountain road.', 'nature', { fee: 'Permit required', note: 'Indians and foreign nationals need different permits; check current rules.', lat: 27.375, lng: 88.763, source: 'Tsomgo_Lake' }),
      a('MG Marg', 'A clean pedestrian promenade for cafés, local crafts and people-watching.', 'culture', { fee: 'Free', lat: 27.33, lng: 88.612, source: 'M.G._Marg' }),
      a('Hanuman Tok', 'A hilltop temple maintained by the Indian Army, with a wide Gangtok view and little crowd.', 'religious', { fee: 'Free', lat: 27.35, lng: 88.6, hidden: true })
    ],
    foods: [
      food('Momo', 'Sikkimese dumplings, often served with a spicy tomato–sesame chutney.', 'both', 'MG Marg eateries'),
      food('Phagshapa', 'A Sikkimese pork and radish stew, warming and tangy.', 'nonveg', 'Local restaurants'),
      food('Gundruk soup', 'Fermented leafy greens in a light, sour broth.', 'veg', 'Family eateries'),
      food('Sikkimese thali', 'Rice, lentils, seasonal greens and a local pickle.', 'veg', 'Taste of Sikkim outlets')
    ],
    experiences: [
      exp('Monastery and viewpoints loop', 'Rumtek, Hanuman Tok and Ganesh Tok with a local driver.', 'culture', 'Half day', 2200),
      exp('Tsomgo Lake day trip', 'A permit-controlled drive with a stop at Baba Mandir, weather permitting.', 'scenic', 'Full day', 4500),
      exp('Sikkim cooking class', 'Learn momo folding and a local stew in a family kitchen.', 'food', '2 hours', 1200)
    ],
    tips: ['Permits for Tsomgo and north Sikkim are arranged through registered operators.', 'Do not travel to high lakes with heart or lung conditions without medical advice.', 'Roads can close after landslides; keep a buffer day.', 'MG Marg is plastic-bottle-free; carry a refill.'],
    safety: ['High-altitude lakes are cold and should not be swum in.', 'Only use licensed operators for permit regions.'],
    shopping: ['MG Marg for handmade paper and thangkas', 'Lal Bazaar for local produce'],
    sunriseSpots: ['Hanuman Tok', 'Ganesh Tok'],
    localTransport: 'Shared jeeps are common but leave when full. Taxis have fixed rates for local sights. For Tsomgo and north Sikkim, a registered tour operator is required for permits.',
    nearby: ['tsomgo', 'pelling', 'lachung'],
    imageAccent: 'moss'
  },
  {
    id: 'amritsar', name: 'Amritsar', cityId: 'amritsar', stateId: 'punjab', wikiTitle: 'Amritsar',
    tagline: 'Golden temple glow, langar and a border ceremony',
    overview: 'Amritsar is a city of profound hospitality. The Golden Temple is best at dawn and again after dark; the langar kitchen feeds thousands daily. Add Jallianwala Bagh, the Partition Museum and a Wagah border visit for a full, emotional day.',
    categories: ['religious', 'cultural', 'food', 'historical'],
    bestTime: 'October–March', bestMonths: [10, 11, 12, 1, 2, 3], recommendedDays: [2, 3],
    dailyBudget: { budget: 1700, mid: 3500, comfort: 8500 },
    featured: true, trending: false, weekend: true, budgetFriendly: true, offbeat: false,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-16',
    attractions: [
      a('Golden Temple (Harmandir Sahib)', 'The spiritual heart of Sikhism, surrounded by the Amrit Sarovar and open to all.', 'religious', { fee: 'Free', note: 'Cover your head, remove shoes and deposit them at the counter.', lat: 31.62, lng: 74.8765, source: 'Golden_Temple' }),
      a('Jallianwala Bagh', 'A memorial garden marking the 1919 massacre, with a moving museum and bullet-marked wall.', 'heritage', { fee: 'Free', lat: 31.6205, lng: 74.8801, source: 'Jallianwala_Bagh' }),
      a('Partition Museum', 'A carefully curated museum on the 1947 partition, with oral histories and artefacts.', 'museum', { fee: 'Ticketed', time: '10am–6pm, closed Monday', lat: 31.625, lng: 74.876, source: 'Partition_Museum' }),
      a('Gobindgarh Fort', 'A restored Sikh fort with live performances, crafts and a nightly light show.', 'heritage', { fee: 'Ticketed', lat: 31.627, lng: 74.862, hidden: true, source: 'Gobindgarh_Fort' })
    ],
    foods: [
      food('Amritsari kulcha', 'A crisp stuffed flatbread with chole and white butter.', 'veg', 'Kesar Da Dhaba and local bakeries'),
      food('Amritsari fish', 'Gram-flour fried river fish, a Punjabi classic.', 'nonveg', 'Makhan Fish shop'),
      food('Langar', 'A free community meal at the Golden Temple, open to everyone.', 'veg', 'Golden Temple langar hall'),
      food('Lassi', 'Thick, sweet Punjabi lassi in a tall glass.', 'veg', 'Ahuja Milk Bhandar')
    ],
    experiences: [
      exp('Golden Temple dawn visit', 'A slow walk around the sarovar before the day crowds, followed by langar.', 'spiritual', '2 hours', 0),
      exp('Wagah border ceremony', 'The evening retreat ceremony at the India–Pakistan border, with a seated viewing area.', 'culture', 'Half day', 900),
      exp('Punjabi food walk', 'Kulcha, lassi, jalebi and fish through the walled city.', 'food', '3 hours', 1200)
    ],
    tips: ['Dress modestly and cover your head at the Golden Temple; scarves are available.', 'Wagah ceremony requires an ID and advance arrival; check the current schedule.', 'The Partition Museum is closed on Mondays.', 'Do not photograph people without permission inside the temple complex.'],
    safety: ['Crowds around the Golden Temple can be intense during festivals.', 'Wagah is a highly secure zone; follow all instructions and carry ID.'],
    shopping: ['Hall Bazaar for phulkari and juttis', 'Lawrence Road for Punjabi food products'],
    sunriseSpots: ['Golden Temple parikrama', 'Jallianwala Bagh garden'],
    localTransport: 'Autos and e-rickshaws are easy and cheap. The Golden Temple area is walkable. App cabs connect the airport and Wagah, but border traffic can be heavy.',
    nearby: ['wagah', 'tarn-taran', 'jalandhar'],
    imageAccent: 'gold'
  },
  {
    id: 'spiti', name: 'Spiti Valley', cityId: 'kaza', stateId: 'himachal-pradesh', wikiTitle: 'Spiti Valley', galleryTitle: 'Kaza, Himachal Pradesh',
    tagline: 'Cold desert monasteries and a sky that goes on forever',
    overview: 'Spiti is a high-altitude cold desert reached over two legendary passes. Kaza is the practical base; smaller villages like Langza and Dhankar are where the silence lives. This is a slow, acclimatised journey, not a weekend sprint.',
    categories: ['mountains', 'adventure', 'offbeat', 'cultural', 'hidden-gems'],
    bestTime: 'June–September', bestMonths: [6, 7, 8, 9], recommendedDays: [6, 9],
    dailyBudget: { budget: 2600, mid: 5000, comfort: 11000 },
    featured: false, trending: false, weekend: false, budgetFriendly: false, offbeat: true,
    dataStatus: 'CURATED', editorialUpdated: '2026-11-26',
    attractions: [
      a('Key Monastery', 'A 1,000-year-old monastery perched above the Spiti river, with a gentle morning prayer.', 'religious', { fee: 'Small donation', lat: 32.298, lng: 78.011, source: 'Key_Monastery' }),
      a('Dhankar Monastery and Lake', 'A cliff-edge monastery above the confluence of the Spiti and Pin rivers.', 'heritage', { fee: 'Small entry fee', lat: 32.1, lng: 78.2, source: 'Dhankar_Monastery' }),
      a('Langza fossil village', 'A high village with a giant Buddha statue, fossil walks and homestay lunches.', 'culture', { fee: 'Free', lat: 32.28, lng: 78.1, hidden: true }),
      a('Chandratal Lake', 'A high-altitude lake on the Samudri Tapu road, accessible only in the short summer window.', 'nature', { fee: 'Camping fees apply', lat: 32.48, lng: 77.62, hidden: true, source: 'Chandra_Taal' })
    ],
    foods: [
      food('Thukpa and momos', 'The staple high-altitude comfort food in Kaza cafés.', 'both', 'Kaza main market'),
      food('Seabuckthorn tea', 'A tart local berry tea rich in vitamin C.', 'veg', 'Homestays'),
      food('Tsampa', 'Roasted barley flour, often taken with butter tea.', 'veg', 'Monastery kitchens'),
      food('Local barley beer', 'A home-brewed barley drink served in some villages; ask before photographing.', 'veg', 'Village homestays')
    ],
    experiences: [
      exp('Langza–Hikkim–Komic loop', 'A slow village circuit with fossil walks and the world’s highest post office.', 'culture', 'Full day', 2500),
      exp('Homestay night in Dhankar', 'Sleep in a family homestay and eat a home-cooked Spitian dinner.', 'culture', 'Overnight', 1800),
      exp('Star photography walk', 'A local guide takes you away from village lights for the Milky Way.', 'photography', '2 hours', 800)
    ],
    tips: ['Do not attempt Spiti without acclimatisation in Manali or Shimla first.', 'Carry enough cash for the whole trip; ATMs are scarce and unreliable.', 'Travel in a sturdy vehicle with a local driver who knows the passes.', 'Respect monastery protocols and ask before photographing monks.'],
    safety: ['Medical facilities are basic and weather can trap you for days.', 'Rohtang and Kunzum passes close unpredictably; keep buffer days.'],
    shopping: ['Kaza for woollens and seabuckthorn products', 'Langza for local fossils (only from licensed sellers)'],
    sunriseSpots: ['Key Monastery ridge', 'Langza Buddha viewpoint'],
    localTransport: 'HRTC buses connect Kaza with Manali and Shimla on limited days. Shared taxis handle village loops. A private local driver is recommended for Chandra Tal and remote villages.',
    nearby: ['manali', 'kaza', 'tabo'],
    imageAccent: 'earth'
  },
  {
    id: 'kutch', name: 'Rann of Kutch', cityId: 'bhuj', stateId: 'gujarat', wikiTitle: 'Rann of Kutch',
    tagline: 'White salt horizon, mirror-work and a festival under the stars',
    overview: 'The Rann is a vast seasonal salt desert best experienced from Bhuj or a village near Dhordo. Visit during the Rann Utsav for craft villages and full-moon salt flats, but keep time for Bhuj’s weaving clusters and the quieter Banni grasslands.',
    categories: ['cultural', 'offbeat', 'hidden-gems', 'food'],
    bestTime: 'November–February', bestMonths: [11, 12, 1, 2], recommendedDays: [3, 4],
    dailyBudget: { budget: 2200, mid: 4500, comfort: 11000 },
    featured: false, trending: false, weekend: true, budgetFriendly: true, offbeat: true,
    dataStatus: 'CURATED', editorialUpdated: '2026-10-26',
    attractions: [
      a('White Rann salt desert', 'A surreal white expanse that glows under the full moon; access is through the official gateway.', 'nature', { fee: 'Ticketed (Rann Utsav)', lat: 23.85, lng: 69.85, source: 'Great_Rann_of_Kutch' }),
      a('Bhuj art and craft villages', 'Ajrakhpur, Nirona and Bhujodi are living workshops for block print, copper bells and weaving.', 'craft', { fee: 'Free', lat: 23.25, lng: 69.67, source: 'Bhuj' }),
      a('Kalo Dungar', 'The highest point in Kutch, with a panoramic view over the salt desert and Pakistan border.', 'nature', { fee: 'Free', lat: 23.94, lng: 69.82, source: 'Kalo_Dungar' }),
      a('Banni grasslands', 'A fragile grassland ecosystem with birdlife and pastoralist culture, best visited with a naturalist.', 'wildlife', { fee: 'Guide fee', lat: 23.6, lng: 69.9, hidden: true })
    ],
    foods: [
      food('Kutchi dabeli', 'A sweet-spicy potato bun from Kutch’s street stalls.', 'veg', 'Bhuj town'),
      food('Bajra rotla and garlic chutney', 'A rustic millet roti with fiery chutney and buttermilk.', 'veg', 'Village dhabas'),
      food('Kutchi kadhi', 'A tangy yoghurt curry with gram-flour dumplings.', 'veg', 'Family restaurants'),
      food('Kesar mango (seasonal)', 'Kutch’s prized mango, only in late spring.', 'veg', 'Local markets')
    ],
    experiences: [
      exp('Rann Utsav full-moon night', 'Visit the white salt flats during the official festival period.', 'culture', 'Evening', 1500),
      exp('Craft village trail', 'Meet Ajrakh printers and copper-bell makers in their workshops.', 'craft', 'Full day', 2800),
      exp('Banni grassland safari', 'A naturalist-led drive to spot desert wildlife and pastoralist settlements.', 'wildlife', 'Half day', 2500)
    ],
    tips: ['The salt desert is only accessible in the dry season; check official dates.', 'Do not drive off marked tracks—the salt crust is fragile and navigation is deceptive.', 'Buy directly from craft cooperatives and ask before photographing artisans.', 'Full moon is spectacular but also the busiest time.'],
    safety: ['Summer heat is extreme; the Rann is closed outside the season.', 'Border areas require ID checks; carry passports/ID for all travellers.'],
    shopping: ['Bhujodi for handwoven shawls', 'Nirona for copper bells and lacquer craft'],
    sunriseSpots: ['Kalo Dungar', 'White Rann viewing deck'],
    localTransport: 'Bhuj is the transport hub, with an airport and railway. Hire a local car for craft villages and the Rann; distances are long and fuel stops limited.',
    nearby: ['bhuj', 'dhordo', 'mandvi'],
    imageAccent: 'salt'
  }
];
