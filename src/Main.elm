module Main exposing (Flags, Model, Msg(..), init, main, update)

{-| Entry point for Palikkakerho (`brick-club`) — the lightweight 2D Tiled
clubhouse portal for the Brick Family ecosystem.
-}

import Browser
import Browser.Events
import Club.Catalog as Catalog
import Club.Types
    exposing
        ( ActiveDrawer(..)
        , ActiveModal(..)
        , AvatarConfig(..)
        , AvatarTab(..)
        , MemberSession(..)
        , PlayerProfile
        , PresenceStatus(..)
        , RemoteVisitor
        , RoomId(..)
        , Station
        , StationAction(..)
        , WokaCatalog
        , WokaParts
        , decodePresencePayload
        , decodeProfile
        , decodeWokaCatalog
        , defaultProfile
        , emptyCatalog
        , encodeProfile
        , roomFromString
        , roomToString
        )
import Club.View as View
import Html exposing (Html)
import Json.Decode as Decode
import Lang exposing (Lang(..))
import Ports
import Process
import Task


{-| Startup flags passed from `main.js`.
-}
type alias Flags =
    { language : String
    , coarsePointer : Bool
    , initialRoomId : String
    , initialTogetherCode : String
    , baseUrl : String
    , savedProfile : Decode.Value
    , catalog : Decode.Value
    }


{-| Top-level application state.
-}
type alias Model =
    { lang : Lang
    , coarsePointer : Bool
    , baseUrl : String
    , currentRoom : RoomId
    , nearbyStationId : String
    , drawer : ActiveDrawer
    , modal : ActiveModal
    , avatarTab : AvatarTab
    , profile : PlayerProfile
    , draftProfile : PlayerProfile
    , session : MemberSession
    , catalog : WokaCatalog
    , presence : PresenceStatus
    , visitors : List RemoteVisitor
    , joinCodeInput : String
    , toast : Maybe String
    }


{-| Messages handled by `update`.
-}
type Msg
    = SwitchRoom RoomId
    | RoomChangedFromEngine String
    | NearbyZoneChanged String
    | ActivateStationById String
    | OpenStation Station
    | CloseDrawer
    | ToggleDrawerExpand
    | ReloadDrawer
    | OpenModal ActiveModal
    | CloseModal
    | ToggleLang
    | ZoomIn
    | ZoomOut
    | Wave
    | TouchMove Float Float
    | SetAvatarTab AvatarTab
    | DraftNameChanged String
    | SelectPreset String
    | SelectLayer String String
    | SelectCompanion (Maybe String)
    | SaveProfile
    | HostRoom
    | JoinCodeChanged String
    | JoinRoom
    | LeaveRoom
    | CopyInviteLink String
    | TeleportToStation Station
    | PresenceUpdated Decode.Value
    | ToastReceived String
    | ClearToast
    | KeyDown String
    | NoOp


{-| Application entry point.
-}
main : Program Flags Model Msg
main =
    Browser.element
        { init = init
        , view = view
        , update = update
        , subscriptions = subscriptions
        }


{-| Initialize the clubhouse model from JS flags.
-}
init : Flags -> ( Model, Cmd Msg )
init flags =
    let
        lang : Lang
        lang =
            Lang.fromString flags.language |> Maybe.withDefault Fi

        initialRoom : RoomId
        initialRoom =
            roomFromString flags.initialRoomId |> Maybe.withDefault MainHall

        catalog : WokaCatalog
        catalog =
            Decode.decodeValue decodeWokaCatalog flags.catalog
                |> Result.withDefault emptyCatalog

        profile : PlayerProfile
        profile =
            Decode.decodeValue decodeProfile flags.savedProfile
                |> Result.withDefault defaultProfile

        presence : PresenceStatus
        presence =
            if String.isEmpty (String.trim flags.initialTogetherCode) then
                Solo

            else
                Connecting
    in
    ( { lang = lang
      , coarsePointer = flags.coarsePointer
      , baseUrl = flags.baseUrl
      , currentRoom = initialRoom
      , nearbyStationId = ""
      , drawer = NoDrawer
      , modal = NoModal
      , avatarTab = PresetsTab
      , profile = profile
      , draftProfile = profile
      , session = AnonymousGuest
      , catalog = catalog
      , presence = presence
      , visitors = []
      , joinCodeInput = flags.initialTogetherCode
      , toast = Nothing
      }
    , Cmd.batch
        [ Ports.initEngine ()
        , Ports.updateProfile (encodeProfile profile)
        ]
    )


{-| State transition function.
-}
update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        SwitchRoom room ->
            ( { model | currentRoom = room, nearbyStationId = "" }
            , Ports.switchRoom (roomToString room)
            )

        RoomChangedFromEngine rawRoom ->
            case roomFromString rawRoom of
                Just room ->
                    ( { model | currentRoom = room, nearbyStationId = "" }, Cmd.none )

                Nothing ->
                    ( model, Cmd.none )

        NearbyZoneChanged stationId ->
            ( { model | nearbyStationId = stationId }, Cmd.none )

        ActivateStationById stationId ->
            case Catalog.findStation stationId of
                Just station ->
                    update (OpenStation station) model

                Nothing ->
                    ( model, Cmd.none )

        OpenStation station ->
            case station.action of
                OpenWebsite _ ->
                    ( { model
                        | modal = NoModal
                        , drawer =
                            StationDrawer
                                { station = station
                                , expanded = False
                                , reloadNonce = 0
                                }
                      }
                    , Cmd.none
                    )

                OpenDirectory ->
                    ( { model | modal = DirectoryModal }, Cmd.none )

        CloseDrawer ->
            ( { model | drawer = NoDrawer }, Cmd.none )

        ToggleDrawerExpand ->
            case model.drawer of
                StationDrawer d ->
                    ( { model | drawer = StationDrawer { d | expanded = not d.expanded } }, Cmd.none )

                NoDrawer ->
                    ( model, Cmd.none )

        ReloadDrawer ->
            case model.drawer of
                StationDrawer d ->
                    ( { model | drawer = StationDrawer { d | reloadNonce = d.reloadNonce + 1 } }, Cmd.none )

                NoDrawer ->
                    ( model, Cmd.none )

        OpenModal nextModal ->
            let
                nextDraft : PlayerProfile
                nextDraft =
                    if nextModal == AvatarModal then
                        model.profile

                    else
                        model.draftProfile
            in
            ( { model | modal = nextModal, draftProfile = nextDraft }, Cmd.none )

        CloseModal ->
            ( { model | modal = NoModal }, Cmd.none )

        ToggleLang ->
            let
                nextLang : Lang
                nextLang =
                    case model.lang of
                        Fi ->
                            En

                        En ->
                            Fi
            in
            ( { model | lang = nextLang }
            , Ports.saveLanguage (Lang.toString nextLang)
            )

        ZoomIn ->
            ( model, Ports.adjustZoom 0.25 )

        ZoomOut ->
            ( model, Ports.adjustZoom -0.25 )

        Wave ->
            ( model, Ports.triggerEmote "👋" )

        TouchMove x y ->
            ( model, Ports.setTouchVector { x = x, y = y } )

        SetAvatarTab tab ->
            ( { model | avatarTab = tab }, Cmd.none )

        DraftNameChanged name ->
            let
                draft : PlayerProfile
                draft =
                    model.draftProfile
            in
            ( { model | draftProfile = { draft | name = name } }, Cmd.none )

        SelectPreset presetId ->
            let
                draft : PlayerProfile
                draft =
                    model.draftProfile
            in
            ( { model | draftProfile = { draft | avatar = PresetAvatar presetId } }, Cmd.none )

        SelectLayer layerKey value ->
            let
                draft : PlayerProfile
                draft =
                    model.draftProfile

                baseParts : WokaParts
                baseParts =
                    case draft.avatar of
                        CustomWoka p ->
                            p

                        PresetAvatar _ ->
                            defaultWokaParts model.catalog

                nextParts : WokaParts
                nextParts =
                    case layerKey of
                        "body" ->
                            { baseParts | body = value }

                        "eyes" ->
                            { baseParts | eyes = value }

                        "hair" ->
                            { baseParts | hair = value }

                        "clothes" ->
                            { baseParts | clothes = value }

                        "hat" ->
                            { baseParts | hat = value }

                        "accessory" ->
                            { baseParts | accessory = value }

                        _ ->
                            baseParts
            in
            ( { model | draftProfile = { draft | avatar = CustomWoka nextParts } }, Cmd.none )

        SelectCompanion companion ->
            let
                draft : PlayerProfile
                draft =
                    model.draftProfile
            in
            ( { model | draftProfile = { draft | companion = companion } }, Cmd.none )

        SaveProfile ->
            let
                trimmedName : String
                trimmedName =
                    let
                        raw : String
                        raw =
                            String.trim model.draftProfile.name
                    in
                    if String.isEmpty raw then
                        defaultProfile.name

                    else
                        raw

                draft : PlayerProfile
                draft =
                    model.draftProfile

                nextProfile : PlayerProfile
                nextProfile =
                    { draft | name = trimmedName }
            in
            ( { model
                | profile = nextProfile
                , draftProfile = nextProfile
                , modal = NoModal
              }
            , Ports.updateProfile (encodeProfile nextProfile)
            )

        HostRoom ->
            ( { model | presence = Connecting }, Ports.hostTogetherRoom () )

        JoinCodeChanged raw ->
            ( { model | joinCodeInput = String.toUpper raw }, Cmd.none )

        JoinRoom ->
            let
                code : String
                code =
                    String.trim (String.toUpper model.joinCodeInput)
            in
            if String.isEmpty code then
                ( model, Cmd.none )

            else
                ( { model | presence = Connecting }, Ports.joinTogetherRoom code )

        LeaveRoom ->
            ( { model | presence = Solo, visitors = [] }, Ports.leaveTogetherRoom () )

        CopyInviteLink url ->
            ( model, Ports.copyToClipboard url )

        TeleportToStation station ->
            ( { model | modal = NoModal, currentRoom = station.room }
            , Ports.switchRoom (roomToString station.room)
            )

        PresenceUpdated rawValue ->
            case Decode.decodeValue decodePresencePayload rawValue of
                Ok decoded ->
                    ( { model | presence = decoded.status, visitors = decoded.visitors }, Cmd.none )

                Err _ ->
                    ( model, Cmd.none )

        ToastReceived code ->
            ( { model | toast = Just code }
            , Process.sleep 2400 |> Task.perform (\_ -> ClearToast)
            )

        ClearToast ->
            ( { model | toast = Nothing }, Cmd.none )

        KeyDown key ->
            if key == "Escape" then
                if model.modal /= NoModal then
                    ( { model | modal = NoModal }, Cmd.none )

                else if model.drawer /= NoDrawer then
                    ( { model | drawer = NoDrawer }, Cmd.none )

                else
                    ( model, Cmd.none )

            else
                ( model, Cmd.none )

        NoOp ->
            ( model, Cmd.none )


defaultWokaParts : WokaCatalog -> WokaParts
defaultWokaParts catalog =
    let
        pickFirst : List { a | id : String } -> String
        pickFirst list =
            List.head list |> Maybe.map .id |> Maybe.withDefault ""
    in
    { body = pickFirst catalog.layers.body
    , eyes = pickFirst catalog.layers.eyes
    , hair = pickFirst catalog.layers.hair
    , clothes = pickFirst catalog.layers.clothes
    , hat = ""
    , accessory = ""
    }


view : Model -> Html Msg
view model =
    View.view
        { onSwitchRoom = SwitchRoom
        , onOpenStation = OpenStation
        , onCloseDrawer = CloseDrawer
        , onToggleDrawerExpand = ToggleDrawerExpand
        , onReloadDrawer = ReloadDrawer
        , onOpenModal = OpenModal
        , onCloseModal = CloseModal
        , onToggleLang = ToggleLang
        , onZoomIn = ZoomIn
        , onZoomOut = ZoomOut
        , onWave = Wave
        , onTouchMove = TouchMove
        , onAvatarTab = SetAvatarTab
        , onDraftName = DraftNameChanged
        , onSelectPreset = SelectPreset
        , onSelectLayer = SelectLayer
        , onSelectCompanion = SelectCompanion
        , onSaveProfile = SaveProfile
        , onHostRoom = HostRoom
        , onJoinCodeInput = JoinCodeChanged
        , onJoinRoom = JoinRoom
        , onLeaveRoom = LeaveRoom
        , onCopyInviteLink = CopyInviteLink
        , onTeleportToStation = TeleportToStation
        , onNoOp = NoOp
        }
        { lang = model.lang
        , coarsePointer = model.coarsePointer
        , baseUrl = model.baseUrl
        , currentRoom = model.currentRoom
        , nearbyStationId = model.nearbyStationId
        , drawer = model.drawer
        , modal = model.modal
        , avatarTab = model.avatarTab
        , profile = model.profile
        , draftProfile = model.draftProfile
        , catalog = model.catalog
        , presence = model.presence
        , visitors = model.visitors
        , joinCodeInput = model.joinCodeInput
        , toast = model.toast
        }


subscriptions : Model -> Sub Msg
subscriptions _ =
    Sub.batch
        [ Ports.onRoomChanged RoomChangedFromEngine
        , Ports.onNearbyZoneChanged NearbyZoneChanged
        , Ports.onActivateZone ActivateStationById
        , Ports.onPresenceChanged PresenceUpdated
        , Ports.onToast ToastReceived
        , Browser.Events.onKeyDown (Decode.field "key" Decode.string |> Decode.map KeyDown)
        ]
