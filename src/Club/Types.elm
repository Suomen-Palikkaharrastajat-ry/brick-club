module Club.Types exposing
    ( ActiveDrawer(..)
    , ActiveModal(..)
    , AvatarConfig(..)
    , AvatarTab(..)
    , BuildGame(..)
    , CarriedBuild
    , CatalogEntry
    , ChatMessage
    , CloudSyncStatus(..)
    , CommunityFeedItem
    , CompanionEntry
    , LiveSession
    , MemberSession(..)
    , PlayerProfile
    , PresenceStatus(..)
    , PresenceUpdate
    , PreviewTarget(..)
    , RemoteVisitor
    , RoomId(..)
    , Station
    , StationAction(..)
    , StationCategory(..)
    , StationInvite
    , TogetherPref(..)
    , WokaCatalog
    , WokaLayers
    , WokaParts
    , allCategories
    , allRooms
    , buildGameColor
    , buildGameFromString
    , buildGameToString
    , canAccessRoom
    , decodeCarriedBuild
    , decodeChatMessage
    , decodeCommunityFeed
    , decodeLiveSession
    , decodePresencePayload
    , decodeProfile
    , decodeStationInvite
    , decodeWokaCatalog
    , defaultProfile
    , emptyCatalog
    , encodeCarriedBuild
    , encodePreviewRequest
    , encodeProfile
    , encodeProfileWithMember
    , gameStationIdFor
    , isMemberSession
    , roomFromString
    , roomMapUrl
    , roomRequiresLogin
    , roomToString
    , sharedClubRoom
    , togetherPrefFromString
    , togetherPrefToString
    )

{-| Core domain types and JSON codecs for Kerhotila (`brick-club`).
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import PocketBaseAuth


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


{-| Whether entering a room requires an authenticated association member session.
-}
roomRequiresLogin : RoomId -> Bool
roomRequiresLogin room =
    case room of
        Members ->
            True

        MainHall ->
            False

        Arcade ->
            False


{-| Whether the given visitor session is allowed to enter a room or open its member-only stations.
-}
canAccessRoom : MemberSession -> RoomId -> Bool
canAccessRoom session room =
    not (roomRequiresLogin room) || isMemberSession session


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


{-| Game families whose builds can be carried between a workbench and game station.
-}
type BuildGame
    = RacerGame
    | SailsGame
    | CityGame
    | PlayGame


{-| Serialize a `BuildGame` identifier.
-}
buildGameToString : BuildGame -> String
buildGameToString game =
    case game of
        RacerGame ->
            "racer"

        SailsGame ->
            "sails"

        CityGame ->
            "city"

        PlayGame ->
            "play"


{-| Parse a `BuildGame` string identifier.
-}
buildGameFromString : String -> Maybe BuildGame
buildGameFromString raw =
    case String.toLower (String.trim raw) of
        "racer" ->
            Just RacerGame

        "sails" ->
            Just SailsGame

        "city" ->
            Just CityGame

        "play" ->
            Just PlayGame

        _ ->
            Nothing


{-| Accent color for a `BuildGame`.
-}
buildGameColor : BuildGame -> String
buildGameColor game =
    case game of
        RacerGame ->
            "#C91A09"

        SailsGame ->
            "#0284C7"

        CityGame ->
            "#FAC80A"

        PlayGame ->
            "#237841"


{-| Primary game station ID corresponding to a `BuildGame`.
-}
gameStationIdFor : BuildGame -> String
gameStationIdFor game =
    case game of
        RacerGame ->
            "brick-racer"

        SailsGame ->
            "brick-sails"

        CityGame ->
            "brick-city"

        PlayGame ->
            "brick-play"


{-| A build currently being carried by the player between a workbench and a game.
-}
type alias CarriedBuild =
    { game : BuildGame
    , hash : String
    , title : String
    }


{-| Sticky preference for joining the shared clubhouse room on arrival.
-}
type TogetherPref
    = TogetherUnset
    | TogetherAuto
    | TogetherSolo


{-| Parse a persisted Together preference value.
-}
togetherPrefFromString : String -> TogetherPref
togetherPrefFromString raw =
    case String.toLower (String.trim raw) of
        "auto" ->
            TogetherAuto

        "solo" ->
            TogetherSolo

        _ ->
            TogetherUnset


{-| Serialize a `TogetherPref` value for `localStorage`.
-}
togetherPrefToString : TogetherPref -> String
togetherPrefToString pref =
    case pref of
        TogetherUnset ->
            ""

        TogetherAuto ->
            "auto"

        TogetherSolo ->
            "solo"


{-| Metadata for an interactive Kerhotila portal station.
-}
type alias Station =
    { id : String
    , room : RoomId
    , action : StationAction
    , url : String
    , accentColor : String
    , category : StationCategory
    , embeddable : Bool
    , buildGame : Maybe BuildGame
    , isWorkbench : Bool
    }


{-| A live multiplayer room, shared city, competition, or broadcast session
currently hosted/joined inside an embedded station iframe.
-}
type alias LiveSession =
    { stationId : String
    , game : String
    , kind : String
    , code : String
    , hash : String
    }


{-| Headline item fetched from `planet` (`linkit.palikkaharrastajat.fi/search-index.json`).
-}
type alias CommunityFeedItem =
    { id : String
    , title : String
    , source : String
    , url : String
    }


{-| Target rendered inside the interactive 3D preview modal (`<bricks-viewer>` / `brick-frame`).
-}
type PreviewTarget
    = PreviewCarriedBuild CarriedBuild
    | PreviewShowcase String


{-| Right-hand split co-website drawer state.
-}
type ActiveDrawer
    = NoDrawer
    | StationDrawer
        { station : Station
        , expanded : Bool
        , reloadNonce : Int
        , sessionHash : Maybe String
        }


{-| Active overlay modal.
-}
type ActiveModal
    = NoModal
    | AvatarModal
    | DirectoryModal
    | TogetherModal
    | HelpModal
    | MembersLoginModal
    | MobileMenuModal
    | TogetherWelcomeModal
    | Preview3dModal PreviewTarget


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


{-| Visitor authentication state backed by `master-builder`'s PocketBase OIDC stack
(`https://data.palikkaharrastajat.fi`, `provider: "oidc"`).
-}
type MemberSession
    = AnonymousGuest
    | SignedInMember PocketBaseAuth.AuthUser


{-| Cloud avatar sync status for signed-in members.
-}
type CloudSyncStatus
    = CloudIdle
    | CloudSaving
    | CloudSaved
    | CloudLocalOnly


{-| Whether the current session represents a verified association member.
-}
isMemberSession : MemberSession -> Bool
isMemberSession session =
    case session of
        AnonymousGuest ->
            False

        SignedInMember _ ->
            True


{-| Single shared clubhouse room ID.
-}
sharedClubRoom : String
sharedClubRoom =
    "KERHOTILA"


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


{-| Connection status for the single shared clubhouse room.
-}
type PresenceStatus
    = Solo
    | Connecting
    | Hosting String
    | Joined String
    | NoMemberOnline
    | Kicked Float
    | SyncError String


{-| Minimal remote visitor summary shown in the Together panel.
-}
type alias RemoteVisitor =
    { id : String
    , name : String
    , room : String
    , isMember : Bool
    , isMuted : Bool
    , carriedBuild : Maybe CarriedBuild
    , activeSession : Maybe LiveSession
    }


{-| Decoded presence update emitted by `club-sync.js`.
-}
type alias PresenceUpdate =
    { status : PresenceStatus
    , visitors : List RemoteVisitor
    , kickedUntil : Float
    , isMuted : Bool
    , detail : String
    }


{-| Room chat message displayed in the collapsible chat panel.
-}
type alias ChatMessage =
    { id : String
    , senderId : String
    , name : String
    , isMember : Bool
    , room : String
    , text : String
    , ts : Float
    }


{-| Actionable portal station invite sent by another visitor.
-}
type alias StationInvite =
    { fromId : String
    , fromName : String
    , stationId : String
    , room : String
    , ts : Float
    , sessionCode : String
    , sessionHash : String
    }


{-| Encode a `PlayerProfile` to JSON for `localStorage`.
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


{-| Encode a `PlayerProfile` together with its session-derived `isMember` flag
for the canvas engine and presence sync.
-}
encodeProfileWithMember : Bool -> PlayerProfile -> Encode.Value
encodeProfileWithMember isMember profile =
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
        , ( "isMember", Encode.bool isMember )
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


optionalBoolField : String -> Decoder Bool
optionalBoolField fieldName =
    Decode.oneOf
        [ Decode.field fieldName Decode.bool
        , Decode.succeed False
        ]


optionalFloatField : String -> Decoder Float
optionalFloatField fieldName =
    Decode.oneOf
        [ Decode.field fieldName Decode.float
        , Decode.succeed 0
        ]


{-| Decode a presence update emitted by `club-sync.js`.
-}
decodePresencePayload : Decoder PresenceUpdate
decodePresencePayload =
    Decode.map6
        (\rawStatus code detail visitors kickedUntil isMuted ->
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

                        "no-member" ->
                            NoMemberOnline

                        "kicked" ->
                            Kicked kickedUntil

                        "error" ->
                            SyncError detail

                        _ ->
                            Solo
            in
            { status = status
            , visitors = visitors
            , kickedUntil = kickedUntil
            , isMuted = isMuted
            , detail = detail
            }
        )
        (Decode.field "status" Decode.string)
        (optionalStringField "roomCode")
        (optionalStringField "detail")
        (Decode.oneOf
            [ Decode.field "visitors" (Decode.list decodeRemoteVisitor)
            , Decode.succeed []
            ]
        )
        (optionalFloatField "kickedUntil")
        (optionalBoolField "isMuted")


decodeRemoteVisitor : Decoder RemoteVisitor
decodeRemoteVisitor =
    Decode.map7 RemoteVisitor
        (Decode.field "id" Decode.string)
        (optionalStringField "name")
        (optionalStringField "room")
        (optionalBoolField "isMember")
        (optionalBoolField "isMuted")
        (Decode.oneOf
            [ Decode.field "carriedBuild" (Decode.map Just decodeCarriedBuild)
            , Decode.succeed Nothing
            ]
        )
        (Decode.oneOf
            [ Decode.field "activeSession" (Decode.map Just decodeLiveSession)
            , Decode.succeed Nothing
            ]
        )


{-| Decode a live multiplayer/city/competition session payload.
-}
decodeLiveSession : Decoder LiveSession
decodeLiveSession =
    Decode.map5 LiveSession
        (Decode.field "stationId" Decode.string)
        (optionalStringField "game")
        (Decode.field "kind" Decode.string)
        (Decode.field "code" Decode.string)
        (Decode.field "hash" Decode.string)


{-| Decode community feed items fetched from `planet`.
-}
decodeCommunityFeed : Decoder (List CommunityFeedItem)
decodeCommunityFeed =
    Decode.list
        (Decode.map4 CommunityFeedItem
            (Decode.field "id" Decode.string)
            (Decode.field "title" Decode.string)
            (optionalStringField "source")
            (Decode.field "url" Decode.string)
        )


{-| Encode a 3D preview request for `club-viewer-3d.js`.
-}
encodePreviewRequest : PreviewTarget -> Encode.Value
encodePreviewRequest target =
    case target of
        PreviewCarriedBuild carried ->
            Encode.object
                [ ( "kind", Encode.string "build" )
                , ( "hash", Encode.string carried.hash )
                , ( "title", Encode.string carried.title )
                ]

        PreviewShowcase showcaseId ->
            Encode.object
                [ ( "kind", Encode.string "showcase" )
                , ( "showcaseId", Encode.string showcaseId )
                ]


{-| Decode a room chat message emitted by `club-sync.js`.
-}
decodeChatMessage : Decoder ChatMessage
decodeChatMessage =
    Decode.map7 ChatMessage
        (optionalStringField "id")
        (optionalStringField "senderId")
        (optionalStringField "name")
        (optionalBoolField "isMember")
        (optionalStringField "room")
        (Decode.field "text" Decode.string)
        (optionalFloatField "ts")


{-| Decode an incoming portal station invite emitted by `club-sync.js`.
-}
decodeStationInvite : Decoder StationInvite
decodeStationInvite =
    Decode.map7 StationInvite
        (optionalStringField "fromId")
        (optionalStringField "fromName")
        (Decode.field "stationId" Decode.string)
        (optionalStringField "room")
        (optionalFloatField "ts")
        (optionalStringField "sessionCode")
        (optionalStringField "sessionHash")


{-| Encode a `CarriedBuild` to JSON for persistence and the canvas engine.
-}
encodeCarriedBuild : CarriedBuild -> Encode.Value
encodeCarriedBuild carried =
    Encode.object
        [ ( "game", Encode.string (buildGameToString carried.game) )
        , ( "hash", Encode.string carried.hash )
        , ( "title", Encode.string carried.title )
        ]


{-| Decode a `CarriedBuild` from `localStorage` or a workbench `postMessage`.
-}
decodeCarriedBuild : Decoder CarriedBuild
decodeCarriedBuild =
    Decode.map3
        (\rawGame rawHash rawTitle ->
            case ( buildGameFromString rawGame, normalizeBinaryHash rawHash ) of
                ( Just game, Just hash ) ->
                    Decode.succeed
                        { game = game
                        , hash = hash
                        , title = String.trim rawTitle |> String.left 60
                        }

                _ ->
                    Decode.fail "Invalid carried build"
        )
        (Decode.field "game" Decode.string)
        (Decode.field "hash" Decode.string)
        (optionalStringField "title")
        |> Decode.andThen identity


normalizeBinaryHash : String -> Maybe String
normalizeBinaryHash raw =
    let
        trimmed : String
        trimmed =
            String.trim raw

        body : String
        body =
            if String.startsWith "#" trimmed then
                String.dropLeft 1 trimmed

            else
                trimmed
    in
    String.split "&" body
        |> List.filter (\seg -> String.startsWith "b/" seg && String.length seg > 2)
        |> List.head
        |> Maybe.map (\seg -> "#" ++ seg)
