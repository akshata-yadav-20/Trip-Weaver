# Third-party notices

## Destination suggestion data

`public/js/india-destinations.js` and `public/data/india-places.json` contain filtered and reorganised subsets of the **Countries States Cities Database**:

- Source: <https://github.com/dr5hn/countries-states-cities-database>
- Copyright: the Countries States Cities Database contributors
- License: **Open Database License (ODbL) 1.0**  
  <https://opendatacommons.org/licenses/odbl/1-0/>

The source data was filtered to places in India, deduplicated, grouped by Indian state or union territory, and converted into an ES module of place-name suggestions (`india-destinations.js`) and a JSON index of Indian cities and towns with coordinates used by the journey planner's From/To fields (`india-places.json`). Those derived database files are made available under the same ODbL 1.0 terms and require attribution.

The TripWeaver application code outside those data files is independent of the database.

## Journey planner data

### OpenStreetMap and Photon

Place search and map data come from **OpenStreetMap**:

- Data: © OpenStreetMap contributors, **ODbL 1.0**  
  <https://www.openstreetmap.org/copyright>
- Geocoding software: **Photon** by Komoot, **Apache License 2.0**  
  <https://github.com/komoot/photon>

TripWeaver calls the public Photon instance from its server with throttling and caching. It does not use public Nominatim for autocomplete.

### OSRM

Road distances, driving times and map lines are routed with **OSRM**:

- Software: **BSD-2-Clause**  
  <https://github.com/Project-OSRM/osrm-backend>
- Routing data: © OpenStreetMap contributors, **ODbL 1.0**

TripWeaver calls the public OSRM demo server from its server with throttling and caching. The demo server is not a production service.

### OpenFlights

`server/data/airports-in.json` and `server/data/air-routes-in.json` are filtered India subsets of **OpenFlights** data:

- Source: <https://openflights.org/data.html>
- License: **ODbL 1.0**

The air route snapshot is archival. It is only used to hint that a direct flight was once listed; the interface still asks travellers to check availability.

### Indian Railway Data

`server/data/rail-stations-in.json` is derived from **Indian Railway Data** by prasenjit-27:

- Source: <https://github.com/prasenjit-27/Indian-Railway-Data>
- License: **MIT**

### OpenStreetMap bus hubs

`server/data/bus-stations-in.json` is a filtered India subset of named bus stations from **OpenStreetMap**, collected through the Photon search API with throttling (one-time data build):

- Data: © OpenStreetMap contributors, **ODbL 1.0**  
  <https://www.openstreetmap.org/copyright>
- Search software: **Photon** by Komoot, **Apache License 2.0**

### Leaflet and map tiles

- **Leaflet 1.9.4**, **BSD-2-Clause**, vendored in `public/vendor/leaflet/`  
  <https://leafletjs.com/>
- Map tiles: © OpenStreetMap contributors, **ODbL 1.0**, served under the OSM Foundation tile usage policy  
  <https://operations.osmfoundation.org/policies/tiles/>

The tile layer is used lightly with visible attribution. Production deployments should use an appropriate tile provider.

## Destination card photos

The home-page destination cards use these photos from **Wikimedia Commons**:

| Card | File | Author | License |
| --- | --- | --- | --- |
| Rajasthan | [20191218 Amber Fort seen from Jaigarh Fort 1617 9427.jpg](https://commons.wikimedia.org/wiki/File:20191218_Amber_Fort_seen_from_Jaigarh_Fort_1617_9427.jpg) | Jakub Hałun | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Kerala | [Kerala backwaters, Houseboats, India.jpg](https://commons.wikimedia.org/wiki/File:Kerala_backwaters,_Houseboats,_India.jpg) | Vyacheslav Argenberg | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Varanasi | [Varanasi, India, Ganges River, ghats, temples and embankments.jpg](https://commons.wikimedia.org/wiki/File:Varanasi,_India,_Ganges_River,_ghats,_temples_and_embankments.jpg) | Vyacheslav Argenberg | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Ladakh | [Pangong Tso 2.jpg](https://commons.wikimedia.org/wiki/File:Pangong_Tso_2.jpg) | KennyOMG | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

The photos are stored at 1280 px width in `public/assets/destinations/` and are used unmodified apart from browser-side cropping. Attribution is also shown under the destination grid on the home page.
