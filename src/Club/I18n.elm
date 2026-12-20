module Club.I18n exposing
    ( Strings
    , categoryName
    , roomName
    , stationDescription
    , stationTitle
    , strings
    )

{-| Finnish-only UI copy for Palikkakerho (`brick-club`).
-}

import Club.Types exposing (RoomId(..), StationCategory(..))


{-| UI string table for Palikkakerho.
-}
type alias Strings =
    { brandName : String
    , directoryBtn : String
    , togetherBtn : String
    , avatarBtn : String
    , helpBtn : String
    , openPrompt : String
    , openInNewTab : String
    , expandDrawer : String
    , restoreDrawer : String
    , reloadDrawer : String
    , closeLabel : String
    , iframeHint : String
    , waveBtn : String
    , zoomIn : String
    , zoomOut : String
    , padUp : String
    , padLeft : String
    , padRight : String
    , padDown : String
    , avatarTitle : String
    , nameLabel : String
    , namePlaceholder : String
    , tabPresets : String
    , tabCustom : String
    , tabCompanion : String
    , noCompanion : String
    , layerBody : String
    , layerEyes : String
    , layerHair : String
    , layerClothes : String
    , layerHat : String
    , layerAccessory : String
    , noneOption : String
    , saveBtn : String
    , directoryTitle : String
    , directorySubtitle : String
    , goToStationBtn : String
    , openHereBtn : String
    , togetherTitle : String
    , togetherSubtitle : String
    , hostRoomBtn : String
    , joinCodePlaceholder : String
    , joinRoomBtn : String
    , leaveRoomBtn : String
    , copyLinkBtn : String
    , roomCodeLabel : String
    , visitorsLabel : String
    , soloHint : String
    , connectingLabel : String
    , hostingLabel : String
    , joinedLabel : String
    , helpTitle : String
    , helpMove : String
    , helpClick : String
    , helpInteract : String
    , helpSprint : String
    , helpRoom : String
    , helpZoom : String
    , copiedToast : String
    , copyFailedToast : String
    }


{-| Finnish UI string table.
-}
strings : Strings
strings =
    { brandName = "Palikkakerho"
    , directoryBtn = "Hakemisto"
    , togetherBtn = "Yhdessä"
    , avatarBtn = "Hahmo"
    , helpBtn = "Ohje"
    , openPrompt = "Avaa asema"
    , openInNewTab = "Avaa uudessa välilehdessä"
    , expandDrawer = "Laajenna"
    , restoreDrawer = "Palauta"
    , reloadDrawer = "Päivitä"
    , closeLabel = "Sulje"
    , iframeHint = "Jos upotus ei näy, avaa palvelu uudessa välilehdessä."
    , waveBtn = "Vilkuta"
    , zoomIn = "Lähennä"
    , zoomOut = "Loitonna"
    , padUp = "Ylös"
    , padLeft = "Vasen"
    , padRight = "Oikea"
    , padDown = "Alas"
    , avatarTitle = "Mukauta hahmoa"
    , nameLabel = "Nimi"
    , namePlaceholder = "Kerhon kävijä"
    , tabPresets = "Hahmot"
    , tabCustom = "Woka"
    , tabCompanion = "Lemmikki"
    , noCompanion = "Ei lemmikkiä"
    , layerBody = "Ihonväri"
    , layerEyes = "Silmät"
    , layerHair = "Hiukset"
    , layerClothes = "Vaatteet"
    , layerHat = "Hattu"
    , layerAccessory = "Asuste"
    , noneOption = "Ei mitään"
    , saveBtn = "Tallenna"
    , directoryTitle = "Palikkahakemisto"
    , directorySubtitle = "Siirry suoraan asemalle tai avaa palvelu heti tässä."
    , goToStationBtn = "Mene asemalle"
    , openHereBtn = "Avaa tässä"
    , togetherTitle = "Yhdessä kerhossa"
    , togetherSubtitle = "Jaa kevyt huonekoodi ja näe ystävien hahmot samassa kerhotalossa."
    , hostRoomBtn = "Luo kerhohuone"
    , joinCodePlaceholder = "KOODI"
    , joinRoomBtn = "Liity"
    , leaveRoomBtn = "Poistu huoneesta"
    , copyLinkBtn = "Kopioi linkki"
    , roomCodeLabel = "Huonekoodi"
    , visitorsLabel = "Kävijät"
    , soloHint = "Yksinpelitila — ei verkkoyhteyttä ennen huoneen luomista."
    , connectingLabel = "Yhdistetään…"
    , hostingLabel = "Isännöit huonetta"
    , joinedLabel = "Huoneessa"
    , helpTitle = "Näin liikut kerhossa"
    , helpMove = "Liiku: WASD tai nuolinäppäimet"
    , helpClick = "Klikkaa tai napauta lattiaa tai asemaa kävelläksesi sinne"
    , helpInteract = "Avaa lähellä oleva asema: E, Enter tai välilyönti"
    , helpSprint = "Juokse nopeammin: pidä Shift pohjassa"
    , helpRoom = "Kävele oviaukoista tai käytä yläpalkin huonevälilehtiä"
    , helpZoom = "Zoomaa: Ctrl + vieritys tai alakulman − / + painikkeet"
    , copiedToast = "Linkki kopioitu leikepöydälle"
    , copyFailedToast = "Kopiointi epäonnistui"
    }


{-| Finnish display name for a room.
-}
roomName : RoomId -> String
roomName room =
    case room of
        MainHall ->
            "Pääsali"

        Arcade ->
            "Pelisali"

        Members ->
            "Jäsentila"


{-| Finnish heading for a directory category.
-}
categoryName : StationCategory -> String
categoryName category =
    case category of
        Ajankohtaiset ->
            "Ajankohtaiset"

        Pelit ->
            "Pelit"

        Jasenille ->
            "Jäsenille"


{-| Finnish display title for a station ID.
-}
stationTitle : String -> String
stationTitle stationId =
    case stationId of
        "kotisivut" ->
            "Yhdistyksen kotisivut"

        "palikkakalenteri" ->
            "Palikkakalenteri"

        "palikkakartta" ->
            "Palikkakartta"

        "palikkalinkit" ->
            "Palikkalinkit"

        "ohjesivusto" ->
            "Yhdistyksen ohjesivusto"

        "brick-sails" ->
            "Maata näkyvissä!"

        "brick-racer" ->
            "Mäkiautojen pienajot"

        "brick-city" ->
            "Palikkakaupunki"

        "brick-play" ->
            "Rakentelupöytä"

        "jasenfoorumi" ->
            "Yhdistyksen jäsenfoorumi"

        "kirjoituskone" ->
            "Yhdistyksen kirjoituskone"

        "jasenkortti" ->
            "Yhdistyksen jäsenkortti"

        "poytaesitteet" ->
            "Pöytäesitteet"

        "club-directory" ->
            "Palikkahakemisto"

        other ->
            other


{-| Finnish one-line description for a station ID.
-}
stationDescription : String -> String
stationDescription stationId =
    case stationId of
        "kotisivut" ->
            "Suomen Palikkaharrastajat ry:n kotisivut, uutiset ja ajankohtaiset asiat."

        "palikkakalenteri" ->
            "Tapahtumat, näyttelyt ja kerhoillat yhdessä kalenterissa."

        "palikkakartta" ->
            "Suomen palikkakaupat, tapahtumapaikat ja kerhotoiminta kartalla."

        "palikkalinkit" ->
            "Hyödylliset linkit palikkaharrastajille ja rakentajille."

        "ohjesivusto" ->
            "Yhdistyksen oppaat, rakennusohjeet ja vinkit tapahtumiin."

        "brick-sails" ->
            "Rakenna oma purjevene, kierrä poijut ja tähtää kohteisiin."

        "brick-racer" ->
            "Rakenna mäkiauto ja kisaa 3D-radalla ystävien kanssa."

        "brick-city" ->
            "Yhteisöllinen 8×8-pienoiskaupungin rakennuspeli."

        "brick-play" ->
            "Kosketusystävällinen 3D-rakentelupöytä ja Technic-simulaattori."

        "jasenfoorumi" ->
            "Jäsenten keskustelufoorumi ja yhdistyksen ajankohtaiset keskustelut."

        "kirjoituskone" ->
            "SFS 2487:2024 -asiakirjaeditori ja yhdistyksen kokousdokumentit."

        "jasenkortti" ->
            "Digitaalinen jäsenkortti ja jäsentietojen hallinta."

        "poytaesitteet" ->
            "Näyttelypöytien mallikortit ja tulostettavat pöytäesitteet."

        "club-directory" ->
            "Selaa kaikkia kerhotalon palveluita ja pelejä samasta näkymästä."

        _ ->
            ""
