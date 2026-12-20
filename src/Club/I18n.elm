module Club.I18n exposing
    ( Strings
    , forLang
    , roomName
    , stationDescription
    , stationTitle
    )

{-| Bilingual Finnish (`Fi`, default) and English (`En`) copy for Brick Club.
-}

import Club.Types exposing (RoomId(..))
import Lang exposing (Lang(..))


{-| UI string table for a single language.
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


{-| Return the UI string table for the requested language.
-}
forLang : Lang -> Strings
forLang lang =
    case lang of
        Fi ->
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
            , iframeHint = "Jos upotus ei näy, avaa sovellus uudessa välilehdessä."
            , waveBtn = "Vilkuta"
            , zoomIn = "Lähennä"
            , zoomOut = "Loitonna"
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
            , directoryTitle = "Palikkaperheen portaali"
            , directorySubtitle = "Siirry suoraan asemalle tai avaa sovellus heti tässä."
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

        En ->
            { brandName = "Brick Club"
            , directoryBtn = "Directory"
            , togetherBtn = "Together"
            , avatarBtn = "Avatar"
            , helpBtn = "Help"
            , openPrompt = "Open station"
            , openInNewTab = "Open in new tab"
            , expandDrawer = "Expand"
            , restoreDrawer = "Restore"
            , reloadDrawer = "Reload"
            , closeLabel = "Close"
            , iframeHint = "If the embed is blocked, open the app in a new tab."
            , waveBtn = "Wave"
            , zoomIn = "Zoom in"
            , zoomOut = "Zoom out"
            , avatarTitle = "Customize avatar"
            , nameLabel = "Display name"
            , namePlaceholder = "Club visitor"
            , tabPresets = "Presets"
            , tabCustom = "Woka"
            , tabCompanion = "Companion"
            , noCompanion = "No pet"
            , layerBody = "Skin tone"
            , layerEyes = "Eyes"
            , layerHair = "Hair"
            , layerClothes = "Clothes"
            , layerHat = "Hat"
            , layerAccessory = "Accessory"
            , noneOption = "None"
            , saveBtn = "Save"
            , directoryTitle = "Brick Family Portal"
            , directorySubtitle = "Teleport to a station in the clubhouse or open any app right here."
            , goToStationBtn = "Go to station"
            , openHereBtn = "Open here"
            , togetherTitle = "Visit together"
            , togetherSubtitle = "Share a room code to see friends walking around the same clubhouse."
            , hostRoomBtn = "Host club room"
            , joinCodePlaceholder = "CODE"
            , joinRoomBtn = "Join"
            , leaveRoomBtn = "Leave room"
            , copyLinkBtn = "Copy link"
            , roomCodeLabel = "Room code"
            , visitorsLabel = "Visitors"
            , soloHint = "Solo mode — zero network traffic until you host or join a room."
            , connectingLabel = "Connecting…"
            , hostingLabel = "Hosting room"
            , joinedLabel = "In room"
            , helpTitle = "How to explore"
            , helpMove = "Move: WASD or Arrow keys"
            , helpClick = "Click or tap the floor or a station desk to walk there"
            , helpInteract = "Open the nearby station: E, Enter, or Space"
            , helpSprint = "Sprint: hold Shift"
            , helpRoom = "Walk through doorways or use the room tabs in the top bar"
            , helpZoom = "Zoom: Ctrl + scroll or the bottom-right − / + buttons"
            , copiedToast = "Invite link copied"
            , copyFailedToast = "Could not copy link"
            }


{-| Localized display name for a room.
-}
roomName : Lang -> RoomId -> String
roomName lang room =
    case ( lang, room ) of
        ( Fi, MainHall ) ->
            "Pääsali"

        ( Fi, Arcade ) ->
            "Pelisali"

        ( Fi, Gallery ) ->
            "Galleria"

        ( En, MainHall ) ->
            "Main Hall"

        ( En, Arcade ) ->
            "Arcade"

        ( En, Gallery ) ->
            "Gallery"


{-| Localized display title for a station ID.
-}
stationTitle : Lang -> String -> String
stationTitle lang stationId =
    case ( lang, stationId ) of
        ( Fi, "brick-play" ) ->
            "Palikkaleikki (Brick Play)"

        ( En, "brick-play" ) ->
            "Brick Play"

        ( Fi, "brick-studio" ) ->
            "Brick Studio"

        ( En, "brick-studio" ) ->
            "Brick Studio"

        ( Fi, "brick-notes" ) ->
            "Muistio (Brick Notes)"

        ( En, "brick-notes" ) ->
            "Brick Notes"

        ( Fi, "master-builder" ) ->
            "Palikkaharrastajat Hub"

        ( En, "master-builder" ) ->
            "Master Builder Hub"

        ( Fi, "brick-racer" ) ->
            "Pienajot (Brick Racers)"

        ( En, "brick-racer" ) ->
            "Brick Racers"

        ( Fi, "brick-sails" ) ->
            "Ohoi (Brick Sails)"

        ( En, "brick-sails" ) ->
            "Brick Sails"

        ( Fi, "brick-city" ) ->
            "Palikkakaupunki (Brick City)"

        ( En, "brick-city" ) ->
            "Brick City"

        ( Fi, "brick-frame" ) ->
            "Palikkakehys (Brick Frame)"

        ( En, "brick-frame" ) ->
            "Brick Frame"

        ( Fi, "brick-catalog" ) ->
            "Osaluettelo (Brick Catalog)"

        ( En, "brick-catalog" ) ->
            "Brick Catalog"

        ( Fi, "club-directory" ) ->
            "Sovellushakemisto"

        ( En, "club-directory" ) ->
            "App Directory"

        ( _, other ) ->
            other


{-| Localized one-line description for a station ID.
-}
stationDescription : Lang -> String -> String
stationDescription lang stationId =
    case ( lang, stationId ) of
        ( Fi, "brick-play" ) ->
            "Kosketusystävällinen 3D-rakennushiekkalaatikko ja Technic-simulaattori."

        ( En, "brick-play" ) ->
            "Touch-friendly 3D LEGO building sandbox and Technic mechanism simulator."

        ( Fi, "brick-studio" ) ->
            "Monipuolinen 3D LDraw CAD -editori omien mallien suunnitteluun."

        ( En, "brick-studio" ) ->
            "Full desktop 3D LDraw CAD editor for designing custom models."

        ( Fi, "brick-notes" ) ->
            "SFS 2487:2024 Markdown-muistio ja yhdistyksen kokousdokumentit."

        ( En, "brick-notes" ) ->
            "Client-side SFS 2487:2024 Markdown-to-PDF editor and club notes."

        ( Fi, "master-builder" ) ->
            "Suomen Palikkaharrastajat ry:n verkkosivut, oppaat ja design-järjestelmä."

        ( En, "master-builder" ) ->
            "Suomen Palikkaharrastajat ry portal, guides, and design hub."

        ( Fi, "brick-racer" ) ->
            "Rakenna oma mäkiauto ja kisaa 3D-radalla kavereiden kanssa."

        ( En, "brick-racer" ) ->
            "Build your soapbox racer and race downhill in 3D multiplayer."

        ( Fi, "brick-sails" ) ->
            "Rakenna purjevene, kierrä poijut ja tähtää kohteisiin."

        ( En, "brick-sails" ) ->
            "Build a toy boat, race around buoys, and hit targets."

        ( Fi, "brick-city" ) ->
            "Yhteisöllinen 8×8-pienoiskaupungin rakennuspeli."

        ( En, "brick-city" ) ->
            "Collaborative microscale 8×8 lot city builder diorama."

        ( Fi, "brick-frame" ) ->
            "3D LDraw -mallien katselin ja upotettava web-komponentti."

        ( En, "brick-frame" ) ->
            "3D LDraw model viewer SPA and embeddable Web Component."

        ( Fi, "brick-catalog" ) ->
            "Nopea LDraw-osakirjasto ja valmiit MPD-paketit."

        ( En, "brick-catalog" ) ->
            "Zero-404 LDraw parts catalog, indices, and pre-bundled MPD closures."

        ( Fi, "club-directory" ) ->
            "Selaa kaikkia Palikkaperheen sovelluksia samasta näkymästä."

        ( En, "club-directory" ) ->
            "Browse every Brick Family app from one overview."

        ( _, _ ) ->
            ""
