# Kerhohuoneen karttapohjat (ADOM-tyyliset ASCII-kartat)

Tämä tiedosto on **Kerhohuoneen (`brick-club`) huonekarttojen lähdetiedosto**.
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
| `P` | Juliste, taulu, ilmoitustaulu tai seinäkalenteri (yläseinä, rivi 1, huonekohtainen `wallArt`) | `walls` + `furnitureTop` + **kiinteä** |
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
| `1`–`7` | Aseman aktivointilaatta — **rakentelupöydillä** (`surroundTable`) numeropari on itse pöytä, jonka ympärille luodaan 4×3 liittymisalue (`.... / .xx. / ....`) | `accents` + `floorLayer` (+ pöytä) |

### Kalusteet, asemapöydät ja käveltävät istuimet

> **WorkAdventure-sääntö:** WorkAdventuressa ei ole erillistä istumistoimintoa, joten kaikki sohvat (`U`, `n`), nojatuolit (`[`, `]`), tuolit (`c`) ja rahit (`o`) jätetään **ilman törmäystä** (`collisions = 0`). Kävijät voivat kävellä suoraan niiden päälle "istumaan". Mattojen/laiturin päällä olevat istuimet perivät alla olevan pintakuvion automaattisesti.

| Merkki | Merkitys | Kerros & törmäys |
|---|---|---|
| `DD` / `dd` (2×2) | Asemakohtainen ortogonaalinen kaluste (vastaanottopöytä, ohjepöytä, kalenterikioski, Suomi-karttapöytä, pelikabinetti, kirjoituskone, jäsenkorttikioski, lehtiteline) | `furniture` + **kiinteä** |
| `BB` (2×2) | LEGO-kirjahylly (`LegoBookshelf`) tai osalokerikko (`PartsDrawerCabinet`) | `furniture` + **kiinteä** |
| `bb` (2×2) | Kapeampi hylly (`Shelf`) | `furniture` + **kiinteä** |
| `EE` (2×2) | Espressokone ja kahvitiski (`EspressoBar`) | `furniture` + **kiinteä** |
| `HH` (2×2) | Tiilitakka minihahmoineen (`BrickHearth`) | `furniture` + **kiinteä** |
| `SS` (2×2) | Lasivitriini (linna / juna, `ShowcaseCastle` / `ShowcaseTrain`) | `furniture` + **kiinteä** |
| `G` | Kultainen palikkapokaali jalustalla (`TrophyPedestal`) | `furniture` + **kiinteä** |
| `L` | Lämmin lattiavalaisin (`FloorLamp`) | `furniture` (käveltävä) |
| `TT` (2×1) | Iso viherkasvi (`PlantLarge`) | `furniture` (käveltävä) |
| `*` | Peikonlehti saviruukussa (`PlantMonstera`) | `furniture` (käveltävä) |
| `UU` (2×1) | Sohva alaspäin (`CouchV2BlueDown` / `CouchV2RedDown` / `CouchV2GreenDown`) | `furniture` (**käveltävä**) |
| `nn` (2×1) | Sohva ylöspäin (`CouchBlueUp`) | `furniture` (**käveltävä**) |
| `[` | Nojatuoli oikealle (`ArmchairRedRight` / `ArmchairBlueRight`) | `furniture` (**käveltävä**) |
| `]` | Nojatuoli vasemmalle (`ArmchairRedLeft` / `ArmchairBlueLeft`) | `furniture` (**käveltävä**) |
| `c` | Jakkara, säkkituoli tai tuoli (`ChairStool` / `ChairBeanbag` / `Chair*`) | `furniture` (**käveltävä**) |
| `o` | 2×2-palikkarahi (`PoufBrickRed` / `PoufBrickYellow` / `PoufBrickBlue`) | `furniture` (**käveltävä**) |

---

## 1. Pääsali (`main-hall`, 28×20) — Ajankohtaiset

- `1` **Yhdistyksen kotisivut** (`kotisivut`, `https://palikkaharrastajat.fi`)
- `2` **Yhdistyksen ohjesivusto** (`ohjesivusto`, `https://oppaat.palikkaharrastajat.fi`)
- `3` **Palikkakalenteri** (`palikkakalenteri`, `https://kalenteri.palikkaharrastajat.fi`)
- `4` **Palikkakartta** (`palikkakartta`, `https://kartta.palikkaharrastajat.fi`)
- `5` **Palikkalinkit** (`palikkalinkit`, `https://linkit.palikkaharrastajat.fi`)
- Seinätaulut `P` vasemmalta oikealle: Linna (`FramedCastle`), Ilmoitustaulu (`BulletinBoard`), Kerhotalojuliste (`PosterClubhouse`), Majakka (`FramedLighthouse`), Seinäkalenteri (`WallCalendar`).
- Länsiovi (`+` vasemmalla) → **Jäsentila** (`./members.tmj#from-hall`)
- Itäovi (`+` oikealla) → **Pelisali** (`./arcade.tmj#from-hall`)

```ascii room:main-hall
############################
##Y#PW#P#W##YP#Y#OWP#P#W#R##
#BB.....EE.......SS.....BB.#
#BB.....EE.......SS.....BB.#
#...DD.......DD......DD....#
#...DD.......DD......DD....#
#...11.......22......33....#
#..........................#
#,,,......L......L......,,,#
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

Kaikilla neljällä rakentelupöydällä (`11`, `33`, `44`, `66`) on käveltävä liittymisalue pöydän **joka puolella** (`.... / .xx. / ....`):

- `11` **Auton rakentelupöytä** (`racer-bench`, `BuildingTableDrawers`, `https://pienajot.palikkaharrastajat.fi/?embed=club#build`)
- `22` **Mäkiautojen pienajot** (`brick-racer`, `https://pienajot.palikkaharrastajat.fi`)
- `33` **Rakentelupöytä** (`brick-play`, `BuildingTableTrays`, `https://rakenna.palikkaharrastajat.fi`)
- `44` **Tontin rakentelupöytä** (`city-bench`, `BuildingTableBins`, `https://kaupunki.palikkaharrastajat.fi/?embed=club#build`)
- `55` **Palikkakaupunki** (`brick-city`, `https://kaupunki.palikkaharrastajat.fi`)
- `66` **Laivan rakentelupöytä** (`sails-bench`, `BuildingTableCompact`, `https://ohoi.palikkaharrastajat.fi/?embed=club#build`)
- `77` **Maata näkyvissä!** (`brick-sails`, `https://ohoi.palikkaharrastajat.fi`)
- Seinäjulisteet `P` vasemmalta oikealle: Autopaja (`PosterCarWorkshop`), Mäkiautot (`PosterRacer`), Palikkakaupunki (`PosterCity`), Purjevene (`PosterSails`), Aallot (`PosterBoatWaves`), Rakentelu (`PosterSandbox`).
- Länsiovi (`+` vasemmalla) → **Pääsali** (`./main-hall.tmj#from-arcade`)

```ascii room:arcade
##############################
####P#W##P###PW##P##P#WP######
#,,,,,,,,,,,,,,,,,,,,,,,,,,,,#
#.*......dd.G.BB.L..::::::.*.#
#..------dd%..BB...::::::::..#
#..--11--22%..UU...:::33:::..#
#..................::::::::..#
#,,...........nn....::::::...#
+,<..........[.].............#
+,<......DD...........DD.....#
#,,......DD...........DD.....#
#........55.....========.~~~.#
#...44......ooo.=66===77.~~~.#
#..::::|::::.o..========.~~~.#
#.*----X----c...===c==c=.~~~.#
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
- Seinätaulut `P` vasemmalta oikealle: Ilmoitustaulu (`BulletinBoard`), Palikkakaupunki (`FramedCity`), Purjevene (`FramedBoat`), Kerhotalojuliste (`PosterClubhouse`).
- Itäovi (`+` oikealla) → **Pääsali** (`./main-hall.tmj#from-members`)

```ascii room:members
##########################
####PW##P###W#O##PW#P#####
#BB......EE.HH.......BB..#
#BB......EE.HH.......BB..#
#...DD...........DD....*.#
#...DD.L:[::UU:]LDD......#
#...11..::::::::.22......#
#.......:o:nn::o:.....,,,#
#.......:o:::::o:.....@>,+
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
