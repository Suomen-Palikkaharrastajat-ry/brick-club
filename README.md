# Palikkakerho

**Palikkakerho (`brick-club`)** on **Suomen Palikkaharrastajat ry:n** kevyt, suomenkielinen 2D-kerhotalo ja portaali yhdistyksen palveluihin ja peleihin.

Liiku kolmessa toisiinsa yhdistetyssä huoneessa — **Pääsali**, **Pelisali** ja **Jäsentila** — mukauta oma hahmosi (Pipoya-valmishahmo tai modulaarinen Woka) sekä lemmikkisi, rakenna ja kanna rakennelmia pelikohtaisilta rakentelupöydiltä peleihin, ja avaa palvelut suoraan kerhotalon sivupaneelissa tai uudessa välilehdessä.

Kaikki `.tmj`-kartat noudattavat **virallisia WorkAdventure-karttasääntöjä**, joten samat kartat toimivat myös oikeassa [`play.workadventu.re`](https://play.workadventu.re) -ympäristössä avoimissa ei-kaupallisissa tapahtumissa.

## Pika-aloitus

Käyttämällä [devenv](https://devenv.sh)-ympäristöä:

```bash
# Siirry devenv-ympäristöön (tai käytä etuliitettä `devenv shell --`)
devenv shell

# Alusta submodule-riippuvuudet ja symlinkit
make vendor

# Aja elm-format-tarkistus, elm-review, Elm-testit ja JS-testit
make test

# Käynnistä kehityspalvelin (http://localhost:5179)
make dev

# Tuotantokäännös (hakemistoon build/ suhteellisilla ./-poluilla)
make build

# Esikatsele tuotantokäännöstä (http://localhost:4179)
make preview
```

## Huoneet ja asemat

| Huone (`public/maps/`) | Kategoria | Asemat |
|---|---|---|
| `main-hall.tmj` — **Pääsali** (28×20) | **Ajankohtaiset** | **Yhdistyksen kotisivut**, **Yhdistyksen ohjesivusto**, **Palikkakalenteri**, **Palikkakartta**, **Palikkalinkit** |
| `arcade.tmj` — **Pelisali** (30×18) | **Pelit & rakentelupöydät** | **Auton rakentelupöytä**, **Mäkiautojen pienajot**, **Rakentelupöytä**, **Tontin rakentelupöytä**, **Palikkakaupunki**, **Laivan rakentelupöytä**, **Maata näkyvissä!** |
| `members.tmj` — **Jäsentila** (26×18, vaatii jäsenkirjautumisen) | **Jäsenille** | **Yhdistyksen jäsenfoorumi**, **Yhdistyksen jäsenkortti**, **Yhdistyksen kirjoituskone**, **Pöytäesitteet**, **Palikkahakemisto** |

## Karttojen ja tiilien päivittäminen

### 1. Huonekarttojen muokkaus (ADOM-tyylinen ASCII-lähde)

Kaikkien kolmen huoneen pohjapiirrokset määritellään ADOM-tyylisinä ASCII-karttoina tiedostossa **[`maps/clubrooms.md`](./maps/clubrooms.md)** (sisältää täydellisen merkistölegendan). Skripti `scripts/generate-club-maps.mjs` lukee ASCII-kartat suoraan siitä ja generoi WorkAdventure-yhteensopivat Tiled JSON -tiedostot (`public/maps/*.tmj`).

- Muokkaa huoneiden seiniä, mattoja, oviaukkoja, kasveja, käveltäviä istuimia (`UU`, `nn`, `[`, `]`, `c`, `o`), asemapöytiä (`DD`, `dd`, `t`) tai asemalaattoja (`1`–`7`) tiedostossa [`maps/clubrooms.md`](./maps/clubrooms.md).
- Jos lisäät tai muutat asemien URL-osoitteita tai otsikoita, päivitä vastaavat merkinnät myös tiedostoihin `scripts/generate-club-maps.mjs` (`ROOM_SPECS`), `src/Club/Catalog.elm`, `src/Club/I18n.elm` sekä `maps-validation.test.mjs`.
- Generoi `.tmj`-kartat uudelleen ja varmista kaikki WorkAdventure-säännöt:
  ```bash
  node scripts/generate-club-maps.mjs
  devenv shell -- make test
  ```
- Testi `ascii-map-parser.test.mjs` varmistaa, että `public/maps/*.tmj` ovat aina ajan tasalla `maps/clubrooms.md`-tiedoston kanssa, ja `maps-validation.test.mjs` tarkistaa mm. käveltävät istuimet, törmäyksettömät oviaukot ja upotetut tiilijoukot.

### 2. Perustiilien (`club-tiles.png`) päivittäminen

Proseduraaliset 32×32-lattia-, seinä-, tie-, vesi-, matto- ja aktivointilaattatiilet (16×6-ruudukko, GID 1–96; laatta 95 / GID 96 on näkymätön `collides: true` -törmäyslaatta) luodaan tiedostolla `scripts/generate-club-tileset.mjs`:

```bash
node scripts/generate-club-tileset.mjs
node scripts/generate-club-maps.mjs
```

### 3. Kalusteatlaksen (`club-furniture.png`) ja WorkAdventure-varojen päivittäminen

Kalusteet ja toimistokalusteet pakataan `public/assets/collections/`-hakemiston PNG-kuvista yhdeksi 32×32-tasatuksi tiilijoukoksi (`public/assets/tilesets/club-furniture.png`, GID 97+ sekä metatiedot `scripts/furniture-atlas-meta.json`):

1. Synkronoi WorkAdventure-varat (Woka-kerrokset, valmishahmot, lemmikit ja kalustekokoelmat) paikallisesta `../workadventu.re`-kloonista tai leikkaa uudet pikseligrafiikkaehdokkaat hakemistosta `art/tiles-candidates/` kansioon `public/assets/collections/ClubArt/`:
   ```bash
   node scripts/sync-assets.mjs
   nix shell nixpkgs#imagemagick --command node scripts/prepare-club-art.mjs
   ```
2. Lisää haluttu PNG `SPRITE_KEYS`-listaan tiedostossa `scripts/generate-furniture-tileset.mjs` ja rakenna atlas sekä kartat uudelleen:
   ```bash
   node scripts/generate-furniture-tileset.mjs
   node scripts/generate-club-maps.mjs
   devenv shell -- make test
   ```

### 4. Tarkastelu Tiledissä ja käyttö oikeassa WorkAdventuressa

- Voit avata minkä tahansa generoidun `public/maps/*.tmj` -tiedoston suoraan [Tiled](https://www.mapeditor.org/)-editorissa tarkastelua varten (tee pysyvät muutokset kuitenkin `maps/clubrooms.md`-tiedostoon, jotta generaattori ei ylikirjoita niitä).
- Avaa kerhotalo oikeassa WorkAdventuressa avoimia tapahtumia varten:
  ```text
  https://play.workadventu.re/_/global/kerhotila.palikkaharrastajat.fi/maps/main-hall.tmj
  ```

## Mobiiliohjaus ja upotetut pelit

- **Pyöreä virtuaalinen ohjaussauva:** Kosketuslaitteilla ja kapeilla ruuduilla oikeassa alakulmassa näkyy vapaa-akselinen pyöreä ohjaussauva (`club-virtual-joystick.js`), joka piiloutuu automaattisesti pelipaneelin, keskustelun tai modaalien auetessa.
- **Kallistusohjaus upotetuissa peleissä:** Asema-`iframe` ja WorkAdventuren `openWebsitePolicy` sallivat `accelerometer; gyroscope; magnetometer; gamepad; camera` -oikeudet. iOS Safarissa `club-tilt-relay.js` pyytää liikesensoriluvan ylätason kerhotilassa ja välittää `brick-club:device-orientation` -tapahtumat turvallisesti upotettuun peliin (`Mäkiautojen pienajot` ja `Maata näkyvissä!`).
- **Rakennelmien kantaminen:** Pelisalin pelikohtaisilta rakentelupöydiltä valmis rakennelma siirtyy `postMessage`-viestillä (`brick-club:carry-build`) kävijän mukaan kannettavaksi ja avautuu suoraan peliasemalla.

## Julkaisu ja valinnaiset ominaisuudet

- **Osoite:** [`https://kerhotila.palikkaharrastajat.fi/`](https://kerhotila.palikkaharrastajat.fi/) (`public/CNAME`). `build/` käyttää vain suhteellisia `./`-polkuja, joten sovellus toimii sekä omassa verkkotunnuksessa että alipolussa (`/<repo>/`).
- **Jäsenkirjautuminen ja pilvihahmo (PocketBase OIDC):** Käyttää yhdistyksen PocketBase-palvelua (`VITE_POCKETBASE_URL`, oletus `https://data.palikkaharrastajat.fi`, `provider: "oidc"`). Kopioi `pocketbase/pb_migrations/1793000000_create_club_profiles.js` palvelimen `pb_migrations/`-hakemistoon ja aja `./pocketbase migrate up` (PocketBase v0.23+) ottaaksesi käyttöön pilvitallennuksen (`club_profiles`). Ilman migraatiota tai kirjautumista hahmo tallennetaan paikallisesti selaimeen.
- **Yhdessä-tila (valinnainen läsnäolosynkronointi):** Ensimmäisellä vierailulla kysytään haluaako kävijä liittyä yhteiseen kerhotilaan (`KERHOTILA`), ja valinta tallentuu selaimeen. Signallointi kulkee `VITE_SIGNALING_URL`-palvelun kautta (`https://broadcast-signaling.palikkaharrastajat.workers.dev`).
- **Arkkitehtuuri ja kehittäjäohjeet:** Katso [`AGENTS.md`](./AGENTS.md) ja [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

## Lisenssi

Lisensoitu **GNU Affero General Public License v3.0 + Commons Clause** -ehdoin (katso [`LICENSE.txt`](./LICENSE.txt)), koska sovellus hyödyntää WorkAdventuren sprite- ja huonekaluvaroja. Täydet tekijätiedot löytyvät tiedostosta [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
