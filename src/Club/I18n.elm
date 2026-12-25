module Club.I18n exposing
    ( Strings
    , categoryName
    , roomName
    , stationDescription
    , stationTitle
    , strings
    )

{-| Finnish-only UI copy for Kerhotila (`brick-club`).
-}

import Club.Types exposing (RoomId(..), StationCategory(..))


{-| UI string table for Kerhotila.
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
    , sharedRoomName : String
    , joinSharedBtn : String
    , leaveSharedBtn : String
    , visitorsLabel : String
    , soloSharedHint : String
    , connectingLabel : String
    , hostingLabel : String
    , joinedLabel : String
    , kickedNotice : String
    , kickedCooldownPrefix : String
    , kickedCooldownSuffix : String
    , memberBadge : String
    , guestBadge : String
    , mutedBadge : String
    , muteBtn : String
    , unmuteBtn : String
    , kickBtn : String
    , youLabel : String
    , chatToggleLabel : String
    , chatPlaceholder : String
    , chatSendBtn : String
    , chatEmptyHint : String
    , chatMutedHint : String
    , chatCloseLabel : String
    , inviteOthersBtn : String
    , inviteSentToast : String
    , inviteBannerSuffix : String
    , inviteOpenBtn : String
    , inviteDismissBtn : String
    , modMutedToast : String
    , modUnmutedToast : String
    , kickedToast : String
    , helpTitle : String
    , helpMove : String
    , helpClick : String
    , helpInteract : String
    , helpSprint : String
    , helpRoom : String
    , helpZoom : String
    , helpChat : String
    , copiedToast : String
    , copyFailedToast : String
    , loginBtn : String
    , logoutBtn : String
    , memberLoginHint : String
    , memberSignedInAs : String
    , cloudSavingStatus : String
    , cloudSavedStatus : String
    , cloudLocalStatus : String
    , loginSuccessToast : String
    , loginFailedToast : String
    , logoutToast : String
    , cloudLoadedToast : String
    , cloudSavedToast : String
    , cloudLocalToast : String
    , membersLoginTitle : String
    , membersLoginBody : String
    , membersLoginHint : String
    , membersOnlyBadge : String
    , cancelBtn : String
    , logoutFromMembersToast : String
    , menuBtn : String
    , mobileMenuTitle : String
    , carriedLabel : String
    , takeToGameBtn : String
    , dropCarriedBtn : String
    , carriedLoadedBadge : String
    , buildCarriedToast : String
    , buildDroppedToast : String
    , togetherWelcomeTitle : String
    , togetherWelcomeBody : String
    , togetherWelcomeHint : String
    , staySoloBtn : String
    , togetherTipSolo : String
    , togetherTipConnected : String
    , enableTiltBtn : String
    , enableTiltShort : String
    , joystickLabel : String
    , noMemberOnlineNotice : String
    , togetherClosedNoMemberToast : String
    , retryTogetherBtn : String
    , preview3dTitle : String
    , preview3dBtn : String
    , borrowBuildBtn : String
    , buildBorrowedToast : String
    , showcasesSectionTitle : String
    , showcaseCastleTitle : String
    , showcaseTrainTitle : String
    , open3dBtn : String
    , openInFrameBtn : String
    , communityFeedTitle : String
    , communityFeedOpenAllBtn : String
    , liveSessionPrefix : String
    , joinLiveSessionBtn : String
    }


{-| Finnish UI string table.
-}
strings : Strings
strings =
    { brandName = "Kerhotila"
    , directoryBtn = "Info"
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
    , directoryTitle = "Info"
    , directorySubtitle = "Siirry suoraan asemalle tai avaa palvelu heti tässä."
    , goToStationBtn = "Mene asemalle"
    , openHereBtn = "Avaa tässä"
    , togetherTitle = "Yhdessä kerhossa"
    , togetherSubtitle = "Kaikkien yhteinen kerhotila — tapaa muut kävijät, juttele ja kutsu kaverit asemille."
    , sharedRoomName = "Yhteinen kerhotila"
    , joinSharedBtn = "Liity kerhotilaan"
    , leaveSharedBtn = "Poistu yhteistilasta"
    , visitorsLabel = "Kävijät"
    , soloSharedHint = "Yhdessä-tila on avoinna aina, kun vähintään yksi kirjautunut jäsen on paikalla."
    , connectingLabel = "Yhdistetään…"
    , hostingLabel = "Isännöit kerhotilaa"
    , joinedLabel = "Kerhotilassa"
    , kickedNotice = "Sinut poistettiin kerhotilasta hetkeksi. Voit palata hetken kuluttua."
    , kickedCooldownPrefix = "Voit liittyä takaisin noin "
    , kickedCooldownSuffix = " min kuluttua."
    , memberBadge = "Jäsen"
    , guestBadge = "Vieras"
    , mutedBadge = "Hiljennetty"
    , muteBtn = "Hiljennä"
    , unmuteBtn = "Salli viestit"
    , kickBtn = "Poista"
    , youLabel = "sinä"
    , chatToggleLabel = "Keskustelu"
    , chatPlaceholder = "Sano jotain…"
    , chatSendBtn = "Lähetä"
    , chatEmptyHint = "Kirjoita viesti — se näkyy myös puhekuplana hahmosi yllä."
    , chatMutedHint = "Viestisi on hiljennetty kerhotilassa."
    , chatCloseLabel = "Sulje keskustelu"
    , inviteOthersBtn = "Kutsu muut"
    , inviteSentToast = "Kutsu lähetetty kerhotilaan"
    , inviteBannerSuffix = " kutsui sinut asemalle: "
    , inviteOpenBtn = "Avaa"
    , inviteDismissBtn = "Ohita"
    , modMutedToast = "Jäsen hiljensi viestisi hetkeksi."
    , modUnmutedToast = "Voit taas lähettää viestejä."
    , kickedToast = "Sinut poistettiin kerhotilasta."
    , helpTitle = "Näin liikut kerhossa"
    , helpMove = "Liiku: WASD tai nuolinäppäimet"
    , helpClick = "Klikkaa tai napauta lattiaa tai asemaa kävelläksesi sinne"
    , helpInteract = "Avaa lähellä oleva asema: E, Enter tai välilyönti"
    , helpSprint = "Juokse nopeammin: pidä Shift pohjassa"
    , helpRoom = "Kävele oviaukoista tai käytä yläpalkin huonevälilehtiä"
    , helpZoom = "Zoomaa: Ctrl + vieritys tai alakulman − / + painikkeet"
    , helpChat = "Avaa keskustelu: T-näppäin tai vasemman alakulman painike"
    , copiedToast = "Linkki kopioitu leikepöydälle"
    , copyFailedToast = "Kopiointi epäonnistui"
    , loginBtn = "Kirjaudu"
    , logoutBtn = "Kirjaudu ulos"
    , memberLoginHint = "Kirjaudu jäsentililläsi tallentaaksesi hahmosi pilveen ja saadaksesi ★ Jäsen -merkin."
    , memberSignedInAs = "Kirjautunut jäsenenä: "
    , cloudSavingStatus = "Tallennetaan…"
    , cloudSavedStatus = "Tallennettu jäsentilille"
    , cloudLocalStatus = "Tallennettu selaimeen"
    , loginSuccessToast = "Kirjauduttu jäsentilille"
    , loginFailedToast = "Kirjautuminen peruuntui tai epäonnistui"
    , logoutToast = "Kirjauduttu ulos"
    , cloudLoadedToast = "Hahmo ladattu jäsentililtä"
    , cloudSavedToast = "Hahmo tallennettu jäsentilille"
    , cloudLocalToast = "Hahmo tallennettu selaimeen"
    , membersLoginTitle = "Jäsentila vaatii kirjautumisen"
    , membersLoginBody = "Jäsentila on Suomen Palikkaharrastajat ry:n jäsenille. Kirjaudu jäsentililläsi päästäksesi Jäsentilaan ja jäsenpalveluihin (Keskustelualue, Jäsenpalvelut, Kirjoituskone, Omat jäsentiedot ja Pöytäesitteet)."
    , membersLoginHint = "Kirjautuminen avaa yhdistyksen jäsenkirjautumisen uuteen ikkunaan. Kirjautumisen jälkeen siirryt automaattisesti Jäsentilaan."
    , membersOnlyBadge = "Vaatii kirjautumisen"
    , cancelBtn = "Peruuta"
    , logoutFromMembersToast = "Kirjauduit ulos — siirryttiin Pääsaliin."
    , menuBtn = "Valikko"
    , mobileMenuTitle = "Kerhotila"
    , carriedLabel = "Kannossa"
    , takeToGameBtn = "Vie peliin"
    , dropCarriedBtn = "Laske pois"
    , carriedLoadedBadge = "Kannossa oleva rakennelma mukana"
    , buildCarriedToast = "Rakennelma otettu mukaan! Vie se peliasemalle."
    , buildDroppedToast = "Rakennelma laskettu pois."
    , togetherWelcomeTitle = "Tervetuloa Kerhotilaan!"
    , togetherWelcomeBody = "Haluatko liittyä yhteiseen kerhotilaan, jossa näet muut kävijät, voit jutella ja kutsua kavereita peliasemille?"
    , togetherWelcomeHint = "Yhdessä-tila on avoinna aina, kun vähintään yksi kirjautunut jäsen on paikalla. Valintasi tallennetaan — voit vaihtaa tilaa milloin tahansa Yhdessä-painikkeesta."
    , staySoloBtn = "Jatka yksin"
    , togetherTipSolo = "Tapaa muut kävijät — klikkaa Yhdessä milloin tahansa!"
    , togetherTipConnected = "Olet mukana yhteisessä kerhotilassa — hallitse täältä."
    , enableTiltBtn = "Salli kallistus"
    , enableTiltShort = "Kallistus"
    , joystickLabel = "Liikkumisohjain"
    , noMemberOnlineNotice = "Yhdessä-tila ei ole juuri nyt auki, koska yhtään kirjautunutta jäsentä ei ole paikalla. Kirjaudu jäsenenä avataksesi kerhotilan muille tai yritä myöhemmin uudelleen."
    , togetherClosedNoMemberToast = "Viimeinen jäsen poistui — Yhdessä-tila suljettiin."
    , retryTogetherBtn = "Tarkista uudelleen"
    , preview3dTitle = "3D-esikatselu"
    , preview3dBtn = "3D"
    , borrowBuildBtn = "Ota mukaan"
    , buildBorrowedToast = "Rakennelma otettu mukaan! Vie se Pelisalin asemalle."
    , showcasesSectionTitle = "Kerhotilan 3D-vitriinit"
    , showcaseCastleTitle = "Minilinna"
    , showcaseTrainTitle = "Höyryveturi"
    , open3dBtn = "Katso 3D"
    , openInFrameBtn = "Avaa Palikkakehyksessä"
    , communityFeedTitle = "Tuoreimmat Palikkalinkit"
    , communityFeedOpenAllBtn = "Avaa kaikki"
    , liveSessionPrefix = "Huone "
    , joinLiveSessionBtn = "Liity"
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
            "Palikkaharrastajat ry"

        "palikkakalenteri" ->
            "Tapahtumat"

        "palikkakartta" ->
            "Kartta"

        "palikkalinkit" ->
            "Julkaisut"

        "palikkakuvat" ->
            "Kuvalinkit"

        "palikkatv" ->
            "Videolinkit"

        "ohjesivusto" ->
            "Jäsenpalvelut"

        "racer-bench" ->
            "Autonrakennus"

        "brick-racer" ->
            "Mäkiautojen pienajot"

        "sails-bench" ->
            "Laivanrakennus"

        "brick-sails" ->
            "Maata näkyvissä!"

        "city-bench" ->
            "Tontinrakennus"

        "brick-city" ->
            "Palikkakaupunki"

        "brick-play" ->
            "Rakentelupöytä"

        "jasenfoorumi" ->
            "Keskustelualue"

        "kirjoituskone" ->
            "Kirjoituskone"

        "jasenkortti" ->
            "Omat jäsentiedot"

        "poytaesitteet" ->
            "Pöytäesitteet"

        "club-info" ->
            "Info"

        "club-directory" ->
            "Info"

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
            "Palikkablogit, artikkelit ja uutissyötteet lehtitelineeltä."

        "palikkakuvat" ->
            "Harrastajien kuva-arkistot ja valokuvavirrat mikrofilmiltä."

        "palikkatv" ->
            "Suomalaiset ja kansainväliset LEGO-YouTube-kanavat telkkarista."

        "ohjesivusto" ->
            "Jäsenpalvelut, oppaat, rakennusohjeet ja vinkit tapahtumiin."

        "racer-bench" ->
            "Rakenna mäkiauto pelin omilla palikoilla ja vie se suoraan radalle."

        "brick-racer" ->
            "Rakenna mäkiauto ja kisaa 3D-radalla ystävien kanssa."

        "sails-bench" ->
            "Rakenna purjelaiva pelin omilla palikoilla ja vie se satamaan."

        "brick-sails" ->
            "Rakenna oma purjevene, kierrä poijut ja tähtää kohteisiin."

        "city-bench" ->
            "Rakenna 8×8-tonttielementti ja vie se Palikkakaupunkiin."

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

        "club-info" ->
            "Selaa kaikkia Kerhotilan palveluita ja pelejä samasta näkymästä."

        "club-directory" ->
            "Selaa kaikkia Kerhotilan palveluita ja pelejä samasta näkymästä."

        _ ->
            ""
