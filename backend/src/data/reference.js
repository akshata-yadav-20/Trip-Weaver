export const STATES = [
  { id: 'andhra-pradesh', name: 'Andhra Pradesh', region: 'South' },
  { id: 'arunachal-pradesh', name: 'Arunachal Pradesh', region: 'Northeast' },
  { id: 'assam', name: 'Assam', region: 'Northeast' },
  { id: 'bihar', name: 'Bihar', region: 'East' },
  { id: 'chhattisgarh', name: 'Chhattisgarh', region: 'Central' },
  { id: 'goa', name: 'Goa', region: 'West' },
  { id: 'gujarat', name: 'Gujarat', region: 'West' },
  { id: 'haryana', name: 'Haryana', region: 'North' },
  { id: 'himachal-pradesh', name: 'Himachal Pradesh', region: 'North' },
  { id: 'jharkhand', name: 'Jharkhand', region: 'East' },
  { id: 'karnataka', name: 'Karnataka', region: 'South' },
  { id: 'kerala', name: 'Kerala', region: 'South' },
  { id: 'madhya-pradesh', name: 'Madhya Pradesh', region: 'Central' },
  { id: 'maharashtra', name: 'Maharashtra', region: 'West' },
  { id: 'manipur', name: 'Manipur', region: 'Northeast' },
  { id: 'meghalaya', name: 'Meghalaya', region: 'Northeast' },
  { id: 'mizoram', name: 'Mizoram', region: 'Northeast' },
  { id: 'nagaland', name: 'Nagaland', region: 'Northeast' },
  { id: 'odisha', name: 'Odisha', region: 'East' },
  { id: 'punjab', name: 'Punjab', region: 'North' },
  { id: 'rajasthan', name: 'Rajasthan', region: 'Northwest' },
  { id: 'sikkim', name: 'Sikkim', region: 'Northeast' },
  { id: 'tamil-nadu', name: 'Tamil Nadu', region: 'South' },
  { id: 'telangana', name: 'Telangana', region: 'South' },
  { id: 'tripura', name: 'Tripura', region: 'Northeast' },
  { id: 'uttar-pradesh', name: 'Uttar Pradesh', region: 'North' },
  { id: 'uttarakhand', name: 'Uttarakhand', region: 'North' },
  { id: 'west-bengal', name: 'West Bengal', region: 'East' },
  { id: 'andaman-and-nicobar-islands', name: 'Andaman & Nicobar Islands', region: 'Islands' },
  { id: 'chandigarh', name: 'Chandigarh', region: 'North' },
  { id: 'dadra-and-nagar-haveli-and-daman-and-diu', name: 'Dadra & Nagar Haveli and Daman & Diu', region: 'West' },
  { id: 'delhi', name: 'Delhi', region: 'North' },
  { id: 'jammu-and-kashmir', name: 'Jammu & Kashmir', region: 'North' },
  { id: 'ladakh', name: 'Ladakh', region: 'North' },
  { id: 'lakshadweep', name: 'Lakshadweep', region: 'Islands' },
  { id: 'puducherry', name: 'Puducherry', region: 'South' }
];

export const CATEGORIES = [
  { id: 'mountains', name: 'Mountains', icon: 'mountain-snow', description: 'Himalayan passes, hill towns and cool tea country.' },
  { id: 'beaches', name: 'Beaches', icon: 'waves', description: 'Coastlines from Goa to the Andamans.' },
  { id: 'historical', name: 'History & Heritage', icon: 'landmark', description: 'Forts, palaces, temples and UNESCO sites.' },
  { id: 'religious', name: 'Sacred India', icon: 'sparkles', description: 'Temples, ghats, monasteries and pilgrim trails.' },
  { id: 'adventure', name: 'Adventure', icon: 'tent-tree', description: 'Trek, raft, dive, ride and camp.' },
  { id: 'wildlife', name: 'Wildlife', icon: 'paw-print', description: 'Tiger reserves, bird sanctuaries and safaris.' },
  { id: 'waterfalls', name: 'Waterfalls', icon: 'droplets', description: 'Monsoon cascades and hidden swimming holes.' },
  { id: 'cultural', name: 'Culture & Crafts', icon: 'palette', description: 'Living traditions, music, art and craft clusters.' },
  { id: 'food', name: 'Food Trails', icon: 'utensils', description: 'Regional kitchens, street food and spice markets.' },
  { id: 'weekend', name: 'Weekend Escapes', icon: 'luggage', description: 'Short, easy breaks from the big cities.' },
  { id: 'hidden-gems', name: 'Hidden Gems', icon: 'gem', description: 'Quiet places that deserve a detour.' },
  { id: 'offbeat', name: 'Offbeat India', icon: 'compass', description: 'Less-travelled roads and community stays.' }
];

export const TRIP_PURPOSES = [
  { id: 'family', name: 'Family', description: 'Easy pace, safe food, shorter transfers.' },
  { id: 'solo', name: 'Solo', description: 'Flexible days, hostels and local experiences.' },
  { id: 'couple', name: 'Couple', description: 'Slow mornings, viewpoints and intimate stays.' },
  { id: 'friends', name: 'Friends', description: 'Adventure, nightlife and shared costs.' },
  { id: 'workation', name: 'Workation', description: 'Reliable Wi-Fi, cafés and longer stays.' }
];

export const PACKING_TEMPLATES = {
  essential: ['Photo ID', 'Travel insurance copy', 'Phone charger', 'Power bank', 'Reusable water bottle', 'Basic medicines', 'Cash + cards'],
  mountains: ['Layered fleece', 'Windproof jacket', 'Trekking shoes', 'Sunscreen SPF 50', 'Lip balm', 'Thermals', 'Beanie'],
  beaches: ['Reef-safe sunscreen', 'Sunglasses', 'Quick-dry towel', 'Flip-flops', 'Swimwear', 'After-sun lotion'],
  heritage: ['Comfortable walking shoes', 'Modest temple clothing', 'Hat', 'Camera', 'Refillable bottle'],
  wildlife: ['Earth-toned clothing', 'Binoculars', 'Insect repellent', 'Long sleeves', 'Quiet daypack'],
  monsoon: ['Compact rain jacket', 'Dry bag', 'Waterproof phone pouch', 'Quick-dry clothing', 'Extra socks'],
  cold: ['Insulated jacket', 'Gloves', 'Thermals', 'Thermos', 'Moisturiser'],
  religious: ['Head covering / dupatta', 'Socks for temple floors', 'Modest clothing', 'Small offering pouch'],
  trekking: ['Trekking poles', 'Headlamp', 'Blister plasters', 'Electrolytes', 'Emergency whistle']
};

export const EMERGENCY_RESOURCES = [
  { id: 'national-emergency', scope: 'India', type: 'emergency', name: 'National emergency number', phone: '112', url: null, note: 'Single emergency helpline for police, fire and ambulance in most states.', source: 'https://112.gov.in' },
  { id: 'police', scope: 'India', type: 'police', name: 'Police helpline', phone: '100', url: null, note: 'State police control rooms also accept 112.', source: 'https://www.mha.gov.in' },
  { id: 'ambulance', scope: 'India', type: 'medical', name: 'Ambulance', phone: '102 / 108', url: null, note: '108 is the common emergency ambulance number in many states.', source: 'https://www.nhm.gov.in' },
  { id: 'tourist-helpline', scope: 'India', type: 'tourist', name: 'National tourist helpline', phone: '1363', url: 'https://tourism.gov.in', note: 'Toll-free, 24×7, available in multiple languages.', source: 'https://tourism.gov.in' },
  { id: 'women-helpline', scope: 'India', type: 'women', name: 'Women helpline', phone: '181 / 1091', url: 'https://wcd.nic.in', note: '181 is the national women helpline; 1091 is a police women helpline in Delhi and several states.', source: 'https://wcd.nic.in' },
  { id: 'railway-emergency', scope: 'India', type: 'railway', name: 'Railway emergency', phone: '139', url: 'https://indianrailways.gov.in', note: 'Railway helpline for security and medical assistance; press 1 for security.', source: 'https://indianrailways.gov.in' },
  { id: 'cybercrime', scope: 'India', type: 'cyber', name: 'Cybercrime helpline', phone: '1930', url: 'https://cybercrime.gov.in', note: 'Report online fraud and financial cybercrime immediately.', source: 'https://cybercrime.gov.in' }
];

export const SAFETY_GUIDANCE = [
  { id: 'women-safety', title: 'For women travellers', body: 'Share live location with a trusted contact, verify homestay hosts on two platforms, and prefer licensed taxis at night. Keep the 181 and 1091 helplines saved. Local police stations can register a missing-person or harassment complaint at any hour.' },
  { id: 'high-altitude', title: 'High-altitude travel', body: 'Above 3,000 m, ascend gradually, hydrate and allow a full rest day. Avoid sleeping above 5,000 m without prior acclimatisation. Carry acetazolamide only after medical advice, and descend immediately if symptoms worsen.' },
  { id: 'monsoon', title: 'Monsoon and trekking', body: 'Check IMD alerts and local forest permissions before any trek. Avoid riverbeds and waterfalls during heavy rain. Landslides can close hill roads for hours; keep buffer days and never drive at night in the mountains during monsoon.' },
  { id: 'wildlife', title: 'Wildlife safaris', body: 'Book safaris through licensed operators and official forest departments. Follow zone allocations, never alight from a jeep in a core area, and avoid bright colours. Tiger tourism zones are closed during the monsoon in many reserves.' },
  { id: 'scams', title: 'Common travel scams', body: 'For rickshaws, agree on metre or a rate before boarding. Buy train tickets only from IRCTC or official counters. QR codes on parked vehicles are not a payment authority. Verify "government tourism office" claims independently.' },
  { id: 'documents', title: 'Documents & permissions', body: 'Carry photo ID for flights, hotels and many monuments. Inner Line Permits are required for parts of Arunachal Pradesh; Protected Area Permits for parts of Ladakh and Sikkim. Apply through official state portals in advance.' },
  { id: 'food-water', title: 'Food and water', body: 'Drink filtered or sealed water, especially outside metros. At small eateries, prefer freshly cooked food. Kiwi/ORS sachets are useful. For severe food poisoning, oral rehydration is the first step; seek medical care if symptoms persist.' },
  { id: 'medicine', title: 'Health kit', body: 'Pack prescriptions in original packaging, a mosquito repellent with DEET or picaridin, antiseptic cream, blister care and a basic ORS kit. Carry your doctor’s note for prescribed medicines.' }
];
