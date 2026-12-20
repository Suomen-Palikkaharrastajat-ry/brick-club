# Palikkakerho

**Palikkakerho (`brick-club`)** on **Suomen Palikkaharrastajat ry:n** kevyt, suomenkielinen 2D-kerhotalo ja portaali yhdistyksen palveluihin ja peleihin.

Liiku kolmessa toisiinsa yhdistetyssä huoneessa — **Pääsali**, **Pelisali** ja **Jäsentila** — mukauta oma hahmosi (Pipoya-valmishahmo tai modulaarinen Woka) sekä lemmikkisi, ja avaa palvelut suoraan kerhotalon sivupaneelissa tai uudessa välilehdessä.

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
| `main-hall.tmj` — **Pääsali** | **Ajankohtaiset** | **Yhdistyksen kotisivut**, **Palikkakalenteri**, **Palikkakartta**, **Palikkalinkit**, **Yhdistyksen ohjesivusto** |
| `arcade.tmj` — **Pelisali** | **Pelit** | **Maata näkyvissä!**, **Mäkiautojen pienajot**, **Palikkakaupunki**, **Rakentelupöytä** |
| `members.tmj` — **Jäsentila** | **Jäsenille** | **Yhdistyksen jäsenfoorumi**, **Yhdistyksen kirjoituskone**, **Yhdistyksen jäsenkortti**, **Pöytäesitteet**, **Palikkahakemisto** |

## Karttojen muokkaus ja WorkAdventure

Kartat käyttävät standardia 32×32 ortogonaalista Tiled JSON -muotoa upotetuilla tiilijoukoilla (`club-tiles` ja `club-furniture`), `start` / `startLayer: true` -aloitustasoilla, `exitUrl`-ovitasoilla sekä pakollisella `floorLayer`-objektitasolla (`class: "area"`, `openWebsite`, `openWebsiteTrigger: "onaction"`).

- Luo kartat ja resurssit uudelleen skriptimuutosten jälkeen:
  ```bash
  node scripts/sync-assets.mjs
  node scripts/generate-club-tileset.mjs
  node scripts/generate-furniture-tileset.mjs
  node scripts/generate-club-maps.mjs
  ```
- Avaa mikä tahansa `public/maps/*.tmj` suoraan [Tiled](https://www.mapeditor.org/)-editorissa.
- Avaa kerhotalo oikeassa WorkAdventuressa avoimia tapahtumia varten:
  ```text
  https://play.workadventu.re/_/global/kerhotila.palikkaharrastajat.fi/maps/main-hall.tmj
  ```

## Julkaisu ja valinnaiset ominaisuudet

- **Osoite:** [`https://kerhotila.palikkaharrastajat.fi/`](https://kerhotila.palikkaharrastajat.fi/) (`public/CNAME`). `build/` käyttää vain suhteellisia `./`-polkuja, joten sovellus toimii sekä omassa verkkotunnuksessa että alipolussa (`/<repo>/`).
- **Jäsenkirjautuminen ja pilvihahmo (PocketBase OIDC):** Käyttää yhdistyksen PocketBase-palvelua (`VITE_POCKETBASE_URL`, oletus `https://data.palikkaharrastajat.fi`, `provider: "oidc"`). Kopioi `pocketbase/pb_migrations/1793000000_create_club_profiles.js` palvelimen `pb_migrations/`-hakemistoon ja aja `./pocketbase migrate up` (PocketBase v0.23+) ottaaksesi käyttöön pilvitallennuksen (`club_profiles`). Ilman migraatiota tai kirjautumista hahmo tallennetaan paikallisesti selaimeen. Huomaa, että WebRTC-huoneen moderointi on käyttöliittymätasoa kunnes signalointipalvelimelle lisätään palvelinpuolen jäsenvarennus.
- **Yhdessä-tila (valinnainen läsnäolosynkronointi):** Oletuksena yksinpelitila (ei verkkoliikennettä). **Yhdessä**-painike liittyy yhteiseen kerhotilaan (`KERHOTILA`) `VITE_SIGNALING_URL`-palvelun kautta (`https://broadcast-signaling.palikkaharrastajat.workers.dev`). Lisää `https://kerhotila.palikkaharrastajat.fi` tiedostoon `notes/signaling/src/cors.ts`, kun Yhdessä-tila otetaan käyttöön tuotannossa.
- **Arkkitehtuuri ja migraatio-ohjeet:** Katso [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

## Lisenssi

Lisensoitu **GNU Affero General Public License v3.0 + Commons Clause** -ehdoin (katso [`LICENSE.txt`](./LICENSE.txt)), koska sovellus hyödyntää WorkAdventuren sprite- ja huonekaluvaroja. Täydet tekijätiedot löytyvät tiedostosta [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
