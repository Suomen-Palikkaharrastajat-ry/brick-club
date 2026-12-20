module Club.Types exposing
    ( ActiveDrawer(..)
    , ActiveModal(..)
    , AvatarConfig(..)
    , AvatarTab(..)
    , CatalogEntry
    , CompanionEntry
    , MemberSession(..)
    , PlayerProfile
    , PresenceStatus(..)
    , RemoteVisitor
    , RoomId(..)
    , Station
    , StationAction(..)
    , StationCategory(..)
    , WokaCatalog
    , WokaLayers
    , WokaParts
    , allCategories
    , allRooms
    , decodePresencePayload
    , decodeProfile
    , decodeWokaCatalog
    , defaultProfile
    , emptyCatalog
    , encodeProfile
    , roomFromString
    , roomMapUrl
    , roomToString
    )

{-| Core domain types and JSON codecs for Palikkakerho (`brick-club`).
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode


{-| Available clubhouse rooms backed by WorkAdventure-compatible `.tmj` maps.
-}
type RoomId
    = MainHall
    | Arcade
    | Members


{-| Every room in the clubhouse in navigation order.
-}
allRooms : List RoomId
allRooms =
    [ MainHall, Arcade, Members ]


{-| Serialize a room identifier to its map filename slug.
-}
roomToString : RoomId -> String
roomToString room =
    case room of
        MainHall ->
            "main-hall"

        Arcade ->
            "arcade"

        Members ->
            "members"


{-| Parse a room slug string into a `RoomId`.
-}
roomFromString : String -> Maybe RoomId
roomFromString raw =
    case String.toLower (String.trim raw) of
        "main-hall" ->
            Just MainHall

        "arcade" ->
            Just Arcade

        "members" ->
            Just Members

        _ ->
            Nothing


{-| Relative URL to the Tiled JSON map file for a given room.
-}
roomMapUrl : RoomId -> String
roomMapUrl room =
    "./maps/" ++ roomToString room ++ ".tmj"


{-| Category grouping for portal stations inside the club directory.
-}
type StationCategory
    = Ajankohtaiset
    | Pelit
    | Jasenille


{-| Every directory category in display order.
-}
allCategories : List StationCategory
allCategories =
    [ Ajankohtaiset, Pelit, Jasenille ]


{-| What happens when a visitor activates a station portal.
-}
type StationAction
    = OpenWebsite String
    | OpenDirectory


{-| Metadata for an interactive Palikkakerho portal station.
-}
type alias Station =
    { id : String
    , room : RoomId
    , action : StationAction
    , url : String
    , accentColor : String
    , category : StationCategory
    , embeddable : Bool
    }


{-| Right-hand split co-website drawer state.
-}
type ActiveDrawer
    = NoDrawer
    | StationDrawer
        { station : Station
        , expanded : Bool
        , reloadNonce : Int
        }


{-| Active overlay modal.
-}
type ActiveModal
    = NoModal
    | AvatarModal
    | DirectoryModal
    | TogetherModal
    | HelpModal


{-| Active tab inside the Avatar customizer modal.
-}
type AvatarTab
    = PresetsTab
    | CustomTab
    | CompanionTab


{-| Selected modular Woka layer IDs.
-}
type alias WokaParts =
    { body : String
    , eyes : String
    , hair : String
    , clothes : String
    , hat : String
    , accessory : String
    }


{-| Character avatar choice: either a Pipoya preset sprite or a modular Woka.
-}
type AvatarConfig
    = PresetAvatar String
    | CustomWoka WokaParts


{-| Visitor authentication state seam.

Currently always `AnonymousGuest`. Future member login will connect to
`master-builder`'s `packages/app-toolkit/src/PocketBaseAuth.elm` and
`js/pocketbase-auth.js` (`https://data.palikkaharrastajat.fi`, `provider: "oidc"`).

-}
type MemberSession
    = AnonymousGuest


{-| Persisted visitor profile shared with the canvas engine and Together rooms.
-}
type alias PlayerProfile =
    { name : String
    , avatar : AvatarConfig
    , companion : Maybe String
    }


{-| Default profile for first-time clubhouse visitors.
-}
defaultProfile : PlayerProfile
defaultProfile =
    { name = "Rakentaja"
    , avatar = PresetAvatar "male1"
    , companion = Just "cat1"
    }


{-| Single image option in `woka-catalog.json`.
-}
type alias CatalogEntry =
    { id : String
    , label : String
    , url : String
    }


{-| Pet companion option in `woka-catalog.json`.
-}
type alias CompanionEntry =
    { id : String
    , label : String
    , behavior : String
    , url : String
    }


{-| Modular Woka customization layer lists.
-}
type alias WokaLayers =
    { body : List CatalogEntry
    , eyes : List CatalogEntry
    , hair : List CatalogEntry
    , clothes : List CatalogEntry
    , hat : List CatalogEntry
    , accessory : List CatalogEntry
    }


{-| Zero-404 sprite catalog loaded from `./assets/woka-catalog.json`.
-}
type alias WokaCatalog =
    { presets : List CatalogEntry
    , companions : List CompanionEntry
    , layers : WokaLayers
    }


{-| Empty catalog used as a safe fallback before fetch completes.
-}
emptyCatalog : WokaCatalog
emptyCatalog =
    { presets = []
    , companions = []
    , layers =
        { body = []
        , eyes = []
        , hair = []
        , clothes = []
        , hat = []
        , accessory = []
        }
    }


{-| Connection status for optional Together multiplayer presence rooms.
-}
type PresenceStatus
    = Solo
    | Connecting
    | Hosting String
    | Joined String
    | SyncError String


{-| Minimal remote visitor summary shown in the Together panel.
-}
type alias RemoteVisitor =
    { id : String
    , name : String
    , room : String
    }


{-| Encode a `PlayerProfile` to JSON for `localStorage` and engine ports.
-}
encodeProfile : PlayerProfile -> Encode.Value
encodeProfile profile =
    Encode.object
        [ ( "name", Encode.string profile.name )
        , ( "avatar", encodeAvatar profile.avatar )
        , ( "companion"
          , case profile.companion of
                Just id ->
                    Encode.string id

                Nothing ->
                    Encode.null
          )
        ]


encodeAvatar : AvatarConfig -> Encode.Value
encodeAvatar avatar =
    case avatar of
        PresetAvatar presetId ->
            Encode.object
                [ ( "mode", Encode.string "preset" )
                , ( "presetId", Encode.string presetId )
                ]

        CustomWoka parts ->
            Encode.object
                [ ( "mode", Encode.string "custom" )
                , ( "parts"
                  , Encode.object
                        [ ( "body", Encode.string parts.body )
                        , ( "eyes", Encode.string parts.eyes )
                        , ( "hair", Encode.string parts.hair )
                        , ( "clothes", Encode.string parts.clothes )
                        , ( "hat", Encode.string parts.hat )
                        , ( "accessory", Encode.string parts.accessory )
                        ]
                  )
                ]


{-| Decode a persisted `PlayerProfile` from JSON.
-}
decodeProfile : Decoder PlayerProfile
decodeProfile =
    Decode.map3 PlayerProfile
        (Decode.field "name" Decode.string)
        (Decode.field "avatar" decodeAvatar)
        (Decode.oneOf
            [ Decode.field "companion" (Decode.nullable Decode.string)
            , Decode.succeed Nothing
            ]
        )


decodeAvatar : Decoder AvatarConfig
decodeAvatar =
    Decode.field "mode" Decode.string
        |> Decode.andThen
            (\mode ->
                case mode of
                    "custom" ->
                        Decode.field "parts" decodeWokaParts
                            |> Decode.map CustomWoka

                    _ ->
                        Decode.field "presetId" Decode.string
                            |> Decode.map PresetAvatar
            )


decodeWokaParts : Decoder WokaParts
decodeWokaParts =
    Decode.map6 WokaParts
        (optionalStringField "body")
        (optionalStringField "eyes")
        (optionalStringField "hair")
        (optionalStringField "clothes")
        (optionalStringField "hat")
        (optionalStringField "accessory")


optionalStringField : String -> Decoder String
optionalStringField fieldName =
    Decode.oneOf
        [ Decode.field fieldName Decode.string
        , Decode.succeed ""
        ]


{-| Decode `public/assets/woka-catalog.json`.
-}
decodeWokaCatalog : Decoder WokaCatalog
decodeWokaCatalog =
    Decode.map3 WokaCatalog
        (Decode.field "presets" (Decode.list decodeCatalogEntry))
        (Decode.field "companions" (Decode.list decodeCompanionEntry))
        (Decode.field "layers" decodeWokaLayers)


decodeCatalogEntry : Decoder CatalogEntry
decodeCatalogEntry =
    Decode.map3 CatalogEntry
        (Decode.field "id" Decode.string)
        (Decode.field "label" Decode.string)
        (Decode.field "url" Decode.string)


decodeCompanionEntry : Decoder CompanionEntry
decodeCompanionEntry =
    Decode.map4 CompanionEntry
        (Decode.field "id" Decode.string)
        (Decode.field "label" Decode.string)
        (Decode.field "behavior" Decode.string)
        (Decode.field "url" Decode.string)


decodeWokaLayers : Decoder WokaLayers
decodeWokaLayers =
    Decode.map6 WokaLayers
        (Decode.field "body" (Decode.list decodeCatalogEntry))
        (Decode.field "eyes" (Decode.list decodeCatalogEntry))
        (Decode.field "hair" (Decode.list decodeCatalogEntry))
        (Decode.field "clothes" (Decode.list decodeCatalogEntry))
        (Decode.field "hat" (Decode.list decodeCatalogEntry))
        (Decode.field "accessory" (Decode.list decodeCatalogEntry))


{-| Decode a presence update emitted by `club-sync.js`.
-}
decodePresencePayload : Decoder { status : PresenceStatus, visitors : List RemoteVisitor }
decodePresencePayload =
    Decode.map4
        (\rawStatus code detail visitors ->
            let
                status : PresenceStatus
                status =
                    case rawStatus of
                        "connecting" ->
                            Connecting

                        "hosting" ->
                            Hosting code

                        "joined" ->
                            Joined code

                        "error" ->
                            SyncError detail

                        _ ->
                            Solo
            in
            { status = status, visitors = visitors }
        )
        (Decode.field "status" Decode.string)
        (optionalStringField "roomCode")
        (optionalStringField "detail")
        (Decode.oneOf
            [ Decode.field "visitors" (Decode.list decodeRemoteVisitor)
            , Decode.succeed []
            ]
        )


decodeRemoteVisitor : Decoder RemoteVisitor
decodeRemoteVisitor =
    Decode.map3 RemoteVisitor
        (Decode.field "id" Decode.string)
        (optionalStringField "name")
        (optionalStringField "room")
