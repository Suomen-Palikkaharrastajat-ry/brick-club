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
| `O` | Seinäkello yläseinällä (`ClubClock`) | `walls` + `furnitureTop` + **kiinteä** |
| `+` | Oviaukko / huoneenvaihtokynnys (`exit-to-*`) + ovipalkki (`abovePlayer`) | `exit-to-*` + `accents` + `abovePlayer` (käveltävä) |
| `<` / `>` | Suuntanuoli käytävällä (`arrowLeft` / `arrowRight`) + saapumispiste | `accents` + `from-*` (käveltävä) |
| `@` | Huoneen oletusaloituspiste (`start`) | `start` (käveltävä) |
| `.` | Huoneen peruslattia (koivuparketti / Pelisalin siniharmaa / tammiparketti) | `floor` (käveltävä) |
| `,` | Korostuslattia (eteinen / Pelisalin reunus / käytävä) | `floor` (käveltävä) |
| `_` | Kaksiruutuinen tervetulomatto (`welcomeMatLeft`/`welcomeMatRight`) | `accents` (käveltävä) |
| `:` | Huoneen matto (Pääsalin palikkamatto / Pelisalin rakentelu- tai tonttimatto / Jäsentilan punakultamatto reunoineen) | `accents` (käveltävä) |
| `-` / `\|` / `X` / `%` | Vaakatie / pystytie / risteys / maalilinja (`roadH`, `roadV`, `roadCross`, `checkered`) | `accents` (käveltävä) |
| `=` | Satamalaituri (`pier` + automaattinen ranta- ja reunapalkki) | `accents` (käveltävä) |
| `~` | Satamavesi (`waterA`/`waterB`) | `accents` + **kiinteä** |
| `1`–`7` | Aseman aktivointilaatta — **rakentelupöydillä** (`surroundTable`) numeropari on itse pöytä, jonka ympärille luodaan 4×3 liittymisalue (`.... / .xx. / ....`) | `accents` + `floorLayer` (+ pöytä + `abovePlayer`) |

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
| `CC` (2×1) | Sohvapöytä mukeineen ja minirakennelmineen (`CoffeeTableMugs`) | `furniture` + **kiinteä** |
| `G` | Kultainen palikkapokaali jalustalla (`TrophyPedestal`) | `furniture` + `abovePlayer` + **kiinteä** |
| `I` | Sataman kiinnityspollari (`HarborBollard`) | `furniture` + **kiinteä** |
| `u` | Sataman kilpapoiju vedessä (`HarborBuoy`) | `accents` (`~`) + `furniture` + **kiinteä** |
| `k` | Palikkalaatikkopino (`BrickCrates`) | `furniture` + **kiinteä** |
| `L` | Lämmin lattiavalaisin (`FloorLamp`) | `furniture` + `abovePlayer` (käveltävä) |
| `TT` (2×1) | Iso viherkasvi (`PlantLarge`) | `furniture` (käveltävä) |
| `*` | Peikonlehti saviruukussa (`PlantMonstera`) | `furniture` + `abovePlayer` (käveltävä) |
| `UU` (2×1) | Sohva alaspäin (`CouchV2BlueDown` / `CouchV2RedDown` / `CouchV2GreenDown`) | `furniture` (**käveltävä**) |
| `nn` (2×1) | Sohva ylöspäin (`CouchV3BlueUp` / `CouchV3RedUp` / `CouchV5GreenUp`) | `furniture` (**käveltävä**) |
| `[` | Nojatuoli oikealle (`ArmchairV3BlueRight` / `ArmchairV3RedRight` / `ArmchairV5GreenRight`) | `furniture` (**käveltävä**) |
| `]` | Nojatuoli vasemmalle (`ArmchairV3BlueLeft` / `ArmchairV3RedLeft` / `ArmchairV5GreenLeft`) | `furniture` (**käveltävä**) |
| `c` | Jakkara, säkkituoli tai tuoli (`ChairStool` / `ChairBeanbag`) | `furniture` (**käveltävä**) |
| `o` | 2×2-palikkarahi (`PoufBrickRed` / `PoufBrickYellow` / `PoufBrickBlue`) | `furniture` (**käveltävä**) |

---

## 1. Pääsali (`main-hall`, 28×20) — Ajankohtaiset

- `1` **Palikkaharrastajat ry** (`kotisivut`, `https://palikkaharrastajat.fi`)
- `2` **Tapahtumat** (`palikkakalenteri`, `https://kalenteri.palikkaharrastajat.fi/#/events`)
- `3` **Kartta** (`palikkakartta`, `https://kartta.palikkaharrastajat.fi`)
- `4` **Julkaisut** (`palikkalinkit`, `https://linkit.palikkaharrastajat.fi/?type=feed`) — lehtiteline lukunurkkauksessa
- `5` **Info** (`club-info`, sisäinen infopaneeli aulassa)
- `6` **Kuvalinkit** (`palikkakuvat`, `https://linkit.palikkaharrastajat.fi/?type=image`) — kuvavirrat ja arkistot lukunurkkauksessa
- `7` **Videolinkit** (`palikkatv`, `https://linkit.palikkaharrastajat.fi/?type=youtube`) — YouTube-videot TV-sohvanurkkauksessa
- Seinätaulut `P` vasemmalta oikealle: Linna (`FramedCastle`), Ilmoitustaulu (`BulletinBoard`), Kerhotalon vaakuna (`ClubCrestBanner`), Majakka (`FramedLighthouse`), Seinäkalenteri (`WallCalendar`).
- Länsiovi (`+` vasemmalla) → **Jäsentila** (`./members.tmj#from-hall`)
- Itäovi (`+` oikealla) → **Pelisali** (`./arcade.tmj#from-hall`)

```ascii room:main-hall
############################
##Y#PW#P#W#Y#PO#Y#W#P#WP#R##
#BB....SS....EE....SS....BB#
#BB....SS...cEEc...SS....BB#
#..........................#
#....DD......DD....DD..DD..#
#....DD......DD....DD..DD..#
#....11......55....22..33..#
#,,,....................,,,#
+,<,....................,>,+
+,<,....................,>,+
#,,,....................,,,#
#.:dd::dd:.,,,,,,.:::dd:::.#
#L:dd::dd:L,,,,,,.:L:dd:L:.#
#.:44::66:.,,,,,,.:c:77:c:.#
#.::::::::.,,,,,,.:o::::o:.#
#.:[:CC:]:.,,@@,,.:[:CC:]:.#
#*:c:nn:c:*,,,,,,*:c:nn:c:*#
#.::::::::.,,__,,.::::::::.#
############################
```

---

## 2. Pelisali (`arcade`, 30×18) — Pelit ja rakentelupöydät

Kaikilla neljällä rakentelupöydällä (`11`, `33`, `44`, `66`) on käveltävä liittymisalue pöydän **joka puolella** (`.... / .xx. / ....`):

- `11` **Auton rakentelupöytä** (`racer-bench`, `BuildingTableRacer`, `https://pienajot.palikkaharrastajat.fi/?embed=club#build`)
- `22` **Mäkiautojen pienajot** (`brick-racer`, `ArcadeRacer`, `https://pienajot.palikkaharrastajat.fi`)
- `33` **Rakentelupöytä** (`brick-play`, `BuildingTableTrays`, `https://rakenna.palikkaharrastajat.fi`)
- `44` **Tontin rakentelupöytä** (`city-bench`, `BuildingTableCity`, `https://kaupunki.palikkaharrastajat.fi/?embed=club#build`)
- `55` **Palikkakaupunki** (`brick-city`, `ArcadeCity`, `https://kaupunki.palikkaharrastajat.fi`)
- `66` **Laivan rakentelupöytä** (`sails-bench`, `BuildingTableSails`, `https://ohoi.palikkaharrastajat.fi/?embed=club#build`)
- `77` **Maata näkyvissä!** (`brick-sails`, `ArcadeSails`, `https://ohoi.palikkaharrastajat.fi`)
- Seinäjulisteet `P` vasemmalta oikealle: Työkalutaulu (`ToolPegboard`), Mäkiautot (`PosterRacer`), Palikkakaupunki (`PosterCity`), Vaakuna (`ClubCrestBanner`), Purjevene (`PosterSails`), Työkalutaulu (`ToolPegboard`).
- Länsiovi (`+` vasemmalla) → **Pääsali** (`./main-hall.tmj#from-arcade`)

```ascii room:arcade
##############################
####P#W##P###PW##P##P#WP######
#,,,,,,,,,,,,,,,,,,,,,,,,,,,,#
#.*k.......G.kBB...::::::::.*#
#..----%.dd...BBL..:o::::o:..#
#..-11-%.dd...UU...:::33:::..#
#........22..[..]..:o::::o:..#
#,,...........nn...c::::::c..#
+,<..........................#
+,<..........................#
#,,.......DD....=====DD=I~~~~#
#.:::::|:..DD...=====DD==~u~~#
#.:::::|:..55...=====77==~~~~#
#.::44:|:....ooo=66======~~~~#
#.:::::|:.......=========~~u~#
#*-----X-.....c.=c===c==I~~~~#
#,,,,,,,,,,,,,,,,,,,,,,,,,,,,#
##############################
```

---

## 3. Jäsentila (`members`, 26×18) — Jäsenille

- `1` **Keskustelualue** (`jasenfoorumi`, `https://forum.palikkaharrastajat.fi`)
- `2` **Omat jäsentiedot** (`jasenkortti`, `https://kortti.palikkaharrastajat.fi`)
- `3` **Jäsenpalvelut** (`ohjesivusto`, `https://oppaat.palikkaharrastajat.fi`)
- `4` **Kirjoituskone** (`kirjoituskone`, `https://muistio.palikkaharrastajat.fi`)
- `5` **Pöytäesitteet** (`poytaesitteet`, `https://esite.palikkaharrastajat.fi`)
- `6` **Info** (`club-directory`, sisäinen infopaneeli jäsentilassa)
- Seinätaulut `P` vasemmalta oikealle: Ilmoitustaulu (`BulletinBoard`), Palikkakaupunki (`PosterCity`), Vaakuna (`ClubCrestBanner`), Purjevene (`PosterSails`).
- Itäovi (`+` oikealla) → **Pääsali** (`./main-hall.tmj#from-members`)

```ascii room:members
##########################
###PW##P###W#O#W###P##WP##
#BB...EE....HH....SS...BB#
#BB..cEEc...HH....SS...BB#
#........................#
#..DD...::::::::::...DD..#
#..DD..L:[::CC::]:L..DD..#
#..11...:o::nn::o:...22..#
#.......:[::oo::]:....,,,#
#.......::::::::::....@>,+
#.....................@>,+
#.....................,,,#
#.DD....dd......DD....dd.#
#.DD.c..dd.c..c.DD..c.dd.#
#.33....44......55....66.#
#...........cc...........#
#*......................*#
##########################
```
