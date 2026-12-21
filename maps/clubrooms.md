# Palikkakerhon karttapohjat (ADOM-tyyliset ASCII-kartat)

Tämä tiedosto on **Palikkakerhon (`brick-club`) huonekarttojen lähdetiedosto**.
Skripti [`scripts/generate-club-maps.mjs`](../scripts/generate-club-maps.mjs) lukee alla olevat `ascii room:<id>` -koodilohkot ja generoi niistä suoraan WorkAdventure-yhteensopivat Tiled JSON -kartat (`public/maps/*.tmj`).

```bash
node scripts/generate-club-maps.mjs
devenv shell -- make js-test
```

## Merkistö (ADOM-tyylinen legenda)

Jokainen merkki vastaa yhtä 32×32 pikselin karttaruutua. Moniruutuiset kalusteet piirretään oikean kokoisina lohkoina (`DD`, `dd`, `BB`, `bb`, `UU`, `nn`, `TT`).

### Rakenteet, lattiat ja pinnat

| Merkki | Merkitys | Kerros & törmäys |
|---|---|---|
| `#` | Ulkoseinä (yläreuna / seinä / kulma / alareuna) | `walls` + **kiinteä** |
| `W` | Ikkuna tai Pelisalin seinäpaneeli (yläseinä, rivi 1) | `walls` + **kiinteä** |
| `Y` / `R` | Keltainen / punainen LEGO-tehosteraita (yläseinä, rivi 1) | `walls` + **kiinteä** |
| `O` | Seinäkello yläseinällä (`Clock`) | `walls` + `furnitureTop` + **kiinteä** |
| `+` | Oviaukko / huoneenvaihtokynnys (`exit-to-*`) | `exit-to-*` + `accents` (käveltävä) |
| `<` / `>` | Suuntanuoli käytävällä (`arrowLeft` / `arrowRight`) + saapumispiste | `accents` + `from-*` (käveltävä) |
| `@` | Huoneen oletusaloituspiste (`start`) | `start` (käveltävä) |
| `.` | Huoneen peruslattia (puuparketti / Pelisalin liuskekivi / tumma parketti) | `floor` (käveltävä) |
| `,` | Korostuslattia (eteinen / Pelisalin reunus / käytävä) | `floor` (käveltävä) |
| `_` | Tervetulomatto (`welcomeMat`) | `accents` (käveltävä) |
| `:` | Huoneen matto (Pääsalin palikkamatto / Pelisalin rakentelu- tai tonttimatto / Jäsentilan punakultamatto) | `accents` (käveltävä) |
| `-` / `\|` / `X` / `%` | Vaakatie / pystytie / risteys / maalilinja (`roadH`, `roadV`, `roadCross`, `checkered`) | `accents` (käveltävä) |
| `=` | Satamalaituri (`pier`) | `accents` (käveltävä) |
| `~` | Satamavesi (`waterA`/`waterB`) | `accents` + **kiinteä** |
| `1`–`7` | Aseman hohtava aktivointilaatta (luo myös WorkAdventure `floorLayer`-alueen automaattisesti) | `accents` + `floorLayer` (käveltävä) |

### Kalusteet, asemapöydät ja käveltävät istuimet

> **WorkAdventure-sääntö:** WorkAdventuressa ei ole erillistä istumistoimintoa, joten kaikki sohvat (`U`, `n`), nojatuolit (`[`, `]`), tuolit (`c`) ja rahit (`o`) jätetään **ilman törmäystä** (`collisions = 0`). Kävijät voivat kävellä suoraan niiden päälle "istumaan". Mattojen/laiturin päällä olevat istuimet perivät alla olevan pintakuvion automaattisesti.

| Merkki | Merkitys | Kerros & törmäys |
|---|---|---|
| `DD` (2×2) | Iso ruskea asemapöytä (`TableBrown` + näyttö/kannettava) | `furniture` + `furnitureTop` + **kiinteä** |
| `dd` (2×2) | Iso tumma asemapöytä (`TableDarkBrown` + näyttö/kannettava) | `furniture` + `furnitureTop` + **kiinteä** |
| `t` (1×1) | Kompakti pelikohtainen rakentelupöytä (`TableSmallWhite`/`TableSmallGrey` + kone) | `furniture` + `furnitureTop` + **kiinteä** |
| `BB` (2×2) | Iso kirjahylly (`ShelfBig`) | `furniture` + **kiinteä** |
| `bb` (2×2) | Kapeampi hylly (`Shelf`) | `furniture` + **kiinteä** |
| `K` | Kahviautomaatti (`CoffeeDispenser`) | `furniture` + **kiinteä** |
| `m` | Mukit (`Mugs`; yksinään pöydällä myös `TableSmallWhite`) | `furnitureTop` (+ **kiinteä** jos pöydällä) |
| `TT` (2×1) | Iso viherkasvi (`PlantLarge`) | `furniture` (käveltävä) |
| `*` | Pieni ruukkukasvi (`PlantSmall`) | `furniture` (käveltävä) |
| `UU` (2×1) | Sohva alaspäin (`CouchBlueDown` / `CouchRedDown` / `CouchBrownDown`) | `furniture` (**käveltävä**) |
| `nn` (2×1) | Sohva ylöspäin (`CouchBlueUp`) | `furniture` (**käveltävä**) |
| `[` | Nojatuoli oikealle (`ArmchairRedRight` / `ArmchairBlueRight`) | `furniture` (**käveltävä**) |
| `]` | Nojatuoli vasemmalle (`ArmchairRedLeft` / `ArmchairBlueLeft`) | `furniture` (**käveltävä**) |
| `c` | Tuoli alaspäin (`ChairBlueDown` / `ChairRedDown` / `ChairGreyDown`) | `furniture` (**käveltävä**) |
| `o` | Rahi (`PoufOrange` / `PoufBrown`) | `furniture` (**käveltävä**) |

---

## 1. Pääsali (`main-hall`, 28×20) — Ajankohtaiset

- `1` **Yhdistyksen kotisivut** (`kotisivut`, `https://palikkaharrastajat.fi`)
- `2` **Yhdistyksen ohjesivusto** (`ohjesivusto`, `https://oppaat.palikkaharrastajat.fi`)
- `3` **Palikkakalenteri** (`palikkakalenteri`, `https://kalenteri.palikkaharrastajat.fi`)
- `4` **Palikkakartta** (`palikkakartta`, `https://kartta.palikkaharrastajat.fi`)
- `5` **Palikkalinkit** (`palikkalinkit`, `https://linkit.palikkaharrastajat.fi`)
- Länsiovi (`+` vasemmalla) → **Jäsentila** (`./members.tmj#from-hall`)
- Itäovi (`+` oikealla) → **Pelisali** (`./arcade.tmj#from-hall`)

```ascii room:main-hall
############################
##Y##W###W##Y##Y#OW####W#R##
#BB.....Km........TT....BB.#
#BB.....................BB.#
#...DD.......DD......DD....#
#...DD.......DD......DD....#
#...11.......22......33....#
#..........................#
#,,,....................,,,#
+,<,......::::::::......,>,+
+,<,......::::::::......,>,+
#,,,...c.[:::UU:::]c....,,,#
#...dd....:o::::o:...dd....#
#...dd...[:::nn:::]..dd....#
#..........,,,,,,..........#
#...44.....,,@@,,....55....#
#*.......*.,,,,,,.*.......*#
#..........,,__,,..........#
#..........................#
############################
```

---

## 2. Pelisali (`arcade`, 30×18) — Pelit ja rakentelupöydät

- `1` **Auton rakentelupöytä** (`racer-bench`, `https://pienajot.palikkaharrastajat.fi/?embed=club#build`)
- `2` **Mäkiautojen pienajot** (`brick-racer`, `https://pienajot.palikkaharrastajat.fi`)
- `3` **Rakentelupöytä** (`brick-play`, `https://rakenna.palikkaharrastajat.fi`)
- `4` **Tontin rakentelupöytä** (`city-bench`, `https://kaupunki.palikkaharrastajat.fi/?embed=club#build`)
- `5` **Palikkakaupunki** (`brick-city`, `https://kaupunki.palikkaharrastajat.fi`)
- `6` **Laivan rakentelupöytä** (`sails-bench`, `https://ohoi.palikkaharrastajat.fi/?embed=club#build`)
- `7` **Maata näkyvissä!** (`brick-sails`, `https://ohoi.palikkaharrastajat.fi`)
- Länsiovi (`+` vasemmalla) → **Pääsali** (`./main-hall.tmj#from-arcade`)

```ascii room:arcade
##############################
######W#######W#######W#######
#,,,,,,,,,,,,,,,,,,,,,,,,,,,,#
#.*......dd..........DD....*.#
#..--t---dd%--UU.....DD......#
#..--1---22%......:::33::....#
#.............nn..:::::::....#
#,,..........................#
+,<..........[.].............#
+,<......DD..........DD......#
#,,t.....DD......t...DD......#
#...4....55.....=6===77==~~~.#
#............oo.=========~~~.#
#..::::|::::....=========~~~.#
#.*----X----c...====c=c==~~~.#
#..::::|::::.............~~~.#
#,,,,,,,,,,,,,,,,,,,,,,,,,,,,#
##############################
```

---

## 3. Jäsentila (`members`, 26×18) — Jäsenille

- `1` **Yhdistyksen jäsenfoorumi** (`jasenfoorumi`, `https://forum.palikkaharrastajat.fi`)
- `2` **Yhdistyksen jäsenkortti** (`jasenkortti`, `https://kortti.palikkaharrastajat.fi`)
- `3` **Yhdistyksen kirjoituskone** (`kirjoituskone`, `https://muistio.palikkaharrastajat.fi`)
- `4` **Pöytäesitteet** (`poytaesitteet`, `https://esite.palikkaharrastajat.fi`)
- `5` **Palikkahakemisto** (`club-directory`, sisäinen hakemistopaneeli)
- Itäovi (`+` oikealla) → **Pääsali** (`./main-hall.tmj#from-members`)

```ascii room:members
##########################
#####W######W#O###W#######
#BB......K.BB........bb..#
#BB.......mBB........bb..#
#...DD...........DD....*.#
#...DD..:[::UU:]..DD.....#
#...11..::::::::.22......#
#.......:o:nn::o:.....,,,#
#.......::::::::......@>,+
#.....................@>,+
#.....................,,,#
#........................#
#...dd..c..DD..c.dd..c...#
#...dd.....DD....dd......#
#*..33.....44....55....*.#
#........................#
#........................#
##########################
```
