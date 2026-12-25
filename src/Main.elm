module Main exposing (Flags, Model, Msg(..), init, main, update)

{-| Entry point for Kerhotila (`brick-club`) — the lightweight 2D Tiled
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
        , CarriedBuild
        , ChatMessage
        , CloudSyncStatus(..)
        , CommunityFeedItem
        , LiveSession
        , MemberSession(..)
        , PlayerProfile
        , PresenceStatus(..)
        , PreviewTarget(..)
        , RemoteVisitor
        , RoomId(..)
        , Station
        , StationAction(..)
        , StationInvite
        , TogetherPref(..)
        , WokaCatalog
        , WokaParts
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
        , roomRequiresLogin
        , roomToString
        , togetherPrefFromString
        , togetherPrefToString
        )
import Club.View as View
import Html exposing (Html)
import Json.Decode as Decode
import Json.Encode as Encode
import PocketBaseAuth
import Ports
import Process
import Task
import Time


{-| Maximum number of chat messages retained in Elm state.
-}
maxChatHistory : Int
maxChatHistory =
    40


{-| Startup flags passed from `main.js`.
-}
type alias Flags =
    { coarsePointer : Bool
    , viewportWidth : Int
    , tiltRelayNeedsPrompt : Bool
    , initialRoomId : String
    , kickedUntil : Float
    , nowMs : Float
    , baseUrl : String
    , savedProfile : Decode.Value
    , savedCarriedBuild : Decode.Value
    , togetherPref : String
    , todayDate : String
    , lastTogetherHintDate : String
    , catalog : Decode.Value
    , authToken : Maybe String
    , authModel : Maybe String
    , pbBaseUrl : String
    }


{-| Destination queued when a guest tries to enter a login-gated room or station.
-}
type alias PendingMemberTarget =
    { room : RoomId
    , openStation : Maybe Station
    }


{-| Top-level application state.
-}
type alias Model =
    { coarsePointer : Bool
    , viewportWidth : Int
    , tiltRelayNeedsPrompt : Bool
    , baseUrl : String
    , pbBaseUrl : String
    , currentRoom : RoomId
    , nearbyStationId : String
    , drawer : ActiveDrawer
    , modal : ActiveModal
    , pendingMemberTarget : Maybe PendingMemberTarget
    , avatarTab : AvatarTab
    , profile : PlayerProfile
    , draftProfile : PlayerProfile
    , carriedBuild : Maybe CarriedBuild
    , togetherPref : TogetherPref
    , todayDate : String
    , lastTogetherHintDate : String
    , togetherTipVisible : Bool
    , session : MemberSession
    , cloudSyncStatus : CloudSyncStatus
    , catalog : WokaCatalog
    , presence : PresenceStatus
    , visitors : List RemoteVisitor
    , kickedUntil : Float
    , isMuted : Bool
    , nowMs : Float
    , chatOpen : Bool
    , chatInput : String
    , chatMessages : List ChatMessage
    , activeInvite : Maybe StationInvite
    , activeSession : Maybe LiveSession
    , communityFeed : List CommunityFeedItem
    , toast : Maybe String
    }


{-| Messages handled by `update`.
-}
type Msg
    = SwitchRoom RoomId
    | RoomChangedFromEngine String
    | RoomAccessDenied String
    | NearbyZoneChanged String
    | ActivateStationById String
    | OpenStation Station
    | OpenStationWithSession Station (Maybe String)
    | JoinVisitorSession LiveSession
    | CloseDrawer
    | ToggleDrawerExpand
    | ReloadDrawer
    | OpenModal ActiveModal
    | Open3dPreview PreviewTarget
    | BorrowCarriedBuild CarriedBuild
    | CloseModal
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
    | StartMemberLogin
    | OAuthPopupResult { token : String, model : String }
    | SignOutMember
    | CloudProfileLoaded Decode.Value
    | CloudSaveStatusReceived String
    | JoinSharedClub
    | LeaveRoom
    | ChooseTogetherWelcome Bool
    | DismissTogetherTip
    | BuildCarriedFromIframe Decode.Value
    | DropCarriedBuild
    | TakeCarriedToGame
    | ViewportResized Int
    | ModerateVisitor String String
    | ToggleChat
    | ChatInputChanged String
    | SendChat
    | ChatMessageReceived Decode.Value
    | InviteStation String
    | InviteReceived Decode.Value
    | AcceptInvite StationInvite
    | DismissInvite
    | KickedReceived Decode.Value
    | ModNoticeReceived Decode.Value
    | TeleportToStation Station
    | PresenceUpdated Decode.Value
    | TickNow Time.Posix
    | ToastReceived String
    | ClearToast
    | TiltRelayStateChanged String
    | LiveSessionChanged Decode.Value
    | CommunityFeedLoaded Decode.Value
    | KeyDown String Bool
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
        requestedRoom : RoomId
        requestedRoom =
            roomFromString flags.initialRoomId |> Maybe.withDefault MainHall

        catalog : WokaCatalog
        catalog =
            Decode.decodeValue decodeWokaCatalog flags.catalog
                |> Result.withDefault emptyCatalog

        profile : PlayerProfile
        profile =
            Decode.decodeValue decodeProfile flags.savedProfile
                |> Result.withDefault defaultProfile

        session : MemberSession
        session =
            case PocketBaseAuth.restoreAuthFromFlags flags.authToken flags.authModel of
                PocketBaseAuth.Authenticated user ->
                    SignedInMember user

                PocketBaseAuth.NotAuthenticated ->
                    AnonymousGuest

        allowedInitial : Bool
        allowedInitial =
            canAccessRoom session requestedRoom

        carriedBuild : Maybe CarriedBuild
        carriedBuild =
            Decode.decodeValue decodeCarriedBuild flags.savedCarriedBuild
                |> Result.toMaybe

        togetherPref : TogetherPref
        togetherPref =
            togetherPrefFromString flags.togetherPref

        initialRoom : RoomId
        initialRoom =
            if allowedInitial then
                requestedRoom

            else
                MainHall

        activeKick : Float
        activeKick =
            if flags.kickedUntil > flags.nowMs then
                flags.kickedUntil

            else
                0

        initialModal : ActiveModal
        initialModal =
            if not allowedInitial then
                MembersLoginModal

            else if togetherPref == TogetherUnset && activeKick == 0 then
                TogetherWelcomeModal

            else
                NoModal

        initialPendingTarget : Maybe PendingMemberTarget
        initialPendingTarget =
            if allowedInitial then
                Nothing

            else
                Just { room = requestedRoom, openStation = Nothing }

        shouldAutoJoin : Bool
        shouldAutoJoin =
            togetherPref == TogetherAuto && activeKick == 0

        initialPresence : PresenceStatus
        initialPresence =
            if activeKick > 0 then
                Kicked activeKick

            else if shouldAutoJoin then
                Connecting

            else
                Solo

        showDailyTip : Bool
        showDailyTip =
            initialModal
                == NoModal
                && togetherPref
                /= TogetherUnset
                && not (String.isEmpty flags.todayDate)
                && flags.lastTogetherHintDate
                /= flags.todayDate

        nextHintDate : String
        nextHintDate =
            if showDailyTip then
                flags.todayDate

            else
                flags.lastTogetherHintDate

        startupCmds : List (Cmd Msg)
        startupCmds =
            [ Ports.initEngine ()
            , Ports.updateProfile (encodeProfileWithMember (isMemberSession session) profile)
            ]
                ++ (case carriedBuild of
                        Just cb ->
                            [ Ports.setCarriedBuild (encodeCarriedBuild cb) ]

                        Nothing ->
                            []
                   )
                ++ (if shouldAutoJoin then
                        [ Ports.joinSharedClub () ]

                    else
                        []
                   )
                ++ (if showDailyTip then
                        [ Ports.saveTogetherHintDate flags.todayDate
                        , dismissTogetherTipAfterDelay
                        ]

                    else
                        []
                   )
    in
    ( { coarsePointer = flags.coarsePointer
      , viewportWidth =
            if flags.viewportWidth > 0 then
                flags.viewportWidth

            else
                1280
      , tiltRelayNeedsPrompt = flags.tiltRelayNeedsPrompt
      , baseUrl = flags.baseUrl
      , pbBaseUrl = flags.pbBaseUrl
      , currentRoom = initialRoom
      , nearbyStationId = ""
      , drawer = NoDrawer
      , modal = initialModal
      , pendingMemberTarget = initialPendingTarget
      , avatarTab = PresetsTab
      , profile = profile
      , draftProfile = profile
      , carriedBuild = carriedBuild
      , togetherPref = togetherPref
      , todayDate = flags.todayDate
      , lastTogetherHintDate = nextHintDate
      , togetherTipVisible = showDailyTip
      , session = session
      , cloudSyncStatus = CloudIdle
      , catalog = catalog
      , presence = initialPresence
      , visitors = []
      , kickedUntil = activeKick
      , isMuted = False
      , nowMs = flags.nowMs
      , chatOpen = False
      , chatInput = ""
      , chatMessages = []
      , activeInvite = Nothing
      , activeSession = Nothing
      , communityFeed = []
      , toast = Nothing
      }
    , Cmd.batch startupCmds
    )


{-| State transition function.
-}
update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        SwitchRoom room ->
            if canAccessRoom model.session room then
                ( { model | currentRoom = room, nearbyStationId = "" }
                , Ports.switchRoom (roomToString room)
                )

            else
                promptMembersLogin { room = room, openStation = Nothing } model

        RoomChangedFromEngine rawRoom ->
            case roomFromString rawRoom of
                Just room ->
                    if canAccessRoom model.session room then
                        ( { model | currentRoom = room, nearbyStationId = "" }, Cmd.none )

                    else
                        ( { model
                            | currentRoom = MainHall
                            , nearbyStationId = ""
                            , modal = MembersLoginModal
                            , pendingMemberTarget = Just { room = room, openStation = Nothing }
                          }
                        , Ports.switchRoom (roomToString MainHall)
                        )

                Nothing ->
                    ( model, Cmd.none )

        RoomAccessDenied rawRoom ->
            if isMemberSession model.session then
                ( model, Cmd.none )

            else
                let
                    targetRoom : RoomId
                    targetRoom =
                        roomFromString rawRoom |> Maybe.withDefault Members
                in
                promptMembersLogin { room = targetRoom, openStation = Nothing } model

        NearbyZoneChanged stationId ->
            ( { model | nearbyStationId = stationId }, Cmd.none )

        ActivateStationById stationId ->
            case Catalog.findStation stationId of
                Just station ->
                    update (OpenStation station) model

                Nothing ->
                    ( model, Cmd.none )

        OpenStation station ->
            update (OpenStationWithSession station Nothing) model

        OpenStationWithSession station maybeSessionHash ->
            case station.action of
                OpenWebsite _ ->
                    if canAccessRoom model.session station.room then
                        ( { model
                            | modal = NoModal
                            , pendingMemberTarget = Nothing
                            , activeSession = Nothing
                            , drawer =
                                StationDrawer
                                    { station = station
                                    , expanded = False
                                    , reloadNonce = 0
                                    , sessionHash = maybeSessionHash
                                    }
                          }
                        , Ports.clearActiveSession ()
                        )

                    else
                        promptMembersLogin { room = station.room, openStation = Just station } model

                OpenDirectory ->
                    ( { model | modal = DirectoryModal, pendingMemberTarget = Nothing }, Cmd.none )

        JoinVisitorSession liveSession ->
            case Catalog.findStation liveSession.stationId of
                Just station ->
                    if canAccessRoom model.session station.room then
                        let
                            ( afterOpen, openCmd ) =
                                update (OpenStationWithSession station (Just liveSession.hash)) model
                        in
                        ( { afterOpen | currentRoom = station.room }
                        , Cmd.batch
                            [ Ports.switchRoom (roomToString station.room)
                            , openCmd
                            ]
                        )

                    else
                        promptMembersLogin { room = station.room, openStation = Just station } model

                Nothing ->
                    ( model, Cmd.none )

        CloseDrawer ->
            ( { model | drawer = NoDrawer, activeSession = Nothing }
            , Ports.clearActiveSession ()
            )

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

                nextTip : Bool
                nextTip =
                    if nextModal == TogetherModal || nextModal == MobileMenuModal then
                        False

                    else
                        model.togetherTipVisible
            in
            ( { model | modal = nextModal, draftProfile = nextDraft, togetherTipVisible = nextTip }, Cmd.none )

        Open3dPreview target ->
            ( { model | modal = Preview3dModal target, pendingMemberTarget = Nothing }
            , Ports.mount3dPreview (encodePreviewRequest target)
            )

        BorrowCarriedBuild carried ->
            ( { model
                | carriedBuild = Just carried
                , modal = NoModal
                , toast = Just "build-borrowed"
              }
            , Cmd.batch
                [ Ports.saveCarriedBuild (encodeCarriedBuild carried)
                , Ports.setCarriedBuild (encodeCarriedBuild carried)
                , clearToastAfterDelay
                ]
            )

        CloseModal ->
            if model.modal == TogetherWelcomeModal then
                update (ChooseTogetherWelcome False) model

            else
                ( { model | modal = NoModal, pendingMemberTarget = Nothing }, Cmd.none )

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

                signedIn : Bool
                signedIn =
                    isMemberSession model.session

                nextCloudStatus : CloudSyncStatus
                nextCloudStatus =
                    if signedIn then
                        CloudSaving

                    else
                        CloudLocalOnly

                cmds : List (Cmd Msg)
                cmds =
                    if signedIn then
                        [ Ports.updateProfile (encodeProfileWithMember True nextProfile)
                        , Ports.saveProfileToCloud (encodeProfile nextProfile)
                        ]

                    else
                        [ Ports.updateProfile (encodeProfileWithMember False nextProfile) ]
            in
            ( { model
                | profile = nextProfile
                , draftProfile = nextProfile
                , cloudSyncStatus = nextCloudStatus
                , modal = NoModal
              }
            , Cmd.batch cmds
            )

        StartMemberLogin ->
            ( model, Ports.initiateOAuth model.pbBaseUrl )

        OAuthPopupResult payload ->
            case PocketBaseAuth.userFromPopupResult payload of
                Just user ->
                    let
                        nextSession : MemberSession
                        nextSession =
                            SignedInMember user

                        trimmedMemberName : String
                        trimmedMemberName =
                            String.trim user.name |> String.left 24

                        currentProfile : PlayerProfile
                        currentProfile =
                            model.profile

                        nextProfile : PlayerProfile
                        nextProfile =
                            if currentProfile.name == defaultProfile.name && not (String.isEmpty trimmedMemberName) then
                                { currentProfile | name = trimmedMemberName }

                            else
                                currentProfile

                        oauthRedirect :
                            { room : RoomId
                            , nearby : String
                            , drawer : ActiveDrawer
                            , modal : ActiveModal
                            , cmds : List (Cmd Msg)
                            }
                        oauthRedirect =
                            case model.pendingMemberTarget of
                                Just target ->
                                    let
                                        targetDrawer : ActiveDrawer
                                        targetDrawer =
                                            case target.openStation of
                                                Just st ->
                                                    case st.action of
                                                        OpenWebsite _ ->
                                                            StationDrawer
                                                                { station = st
                                                                , expanded = False
                                                                , reloadNonce = 0
                                                                , sessionHash = Nothing
                                                                }

                                                        OpenDirectory ->
                                                            model.drawer

                                                Nothing ->
                                                    model.drawer
                                    in
                                    { room = target.room
                                    , nearby = ""
                                    , drawer = targetDrawer
                                    , modal = NoModal
                                    , cmds = [ Ports.switchRoom (roomToString target.room) ]
                                    }

                                Nothing ->
                                    { room = model.currentRoom
                                    , nearby = model.nearbyStationId
                                    , drawer = model.drawer
                                    , modal =
                                        if model.modal == MembersLoginModal then
                                            NoModal

                                        else
                                            model.modal
                                    , cmds = []
                                    }

                        autoJoinAfterLogin : List (Cmd Msg)
                        autoJoinAfterLogin =
                            if
                                (model.togetherPref == TogetherAuto || model.presence == NoMemberOnline)
                                    && model.kickedUntil
                                    == 0
                                    && (case model.presence of
                                            Hosting _ ->
                                                False

                                            Joined _ ->
                                                False

                                            _ ->
                                                True
                                       )
                            then
                                [ Ports.joinSharedClub () ]

                            else
                                []
                    in
                    ( { model
                        | session = nextSession
                        , profile = nextProfile
                        , draftProfile = nextProfile
                        , currentRoom = oauthRedirect.room
                        , nearbyStationId = oauthRedirect.nearby
                        , drawer = oauthRedirect.drawer
                        , modal = oauthRedirect.modal
                        , pendingMemberTarget = Nothing
                        , presence =
                            if not (List.isEmpty autoJoinAfterLogin) then
                                Connecting

                            else
                                model.presence
                        , toast = Just "login-success"
                      }
                    , Cmd.batch
                        ([ Ports.saveAuthToken
                            { token = user.token
                            , model = PocketBaseAuth.authUserModelJson user
                            }
                         , Ports.updateProfile (encodeProfileWithMember True nextProfile)
                         ]
                            ++ oauthRedirect.cmds
                            ++ autoJoinAfterLogin
                            ++ [ clearToastAfterDelay ]
                        )
                    )

                Nothing ->
                    ( { model | toast = Just "login-failed" }
                    , clearToastAfterDelay
                    )

        SignOutMember ->
            let
                wasInMemberRoom : Bool
                wasInMemberRoom =
                    roomRequiresLogin model.currentRoom

                nextDrawer : ActiveDrawer
                nextDrawer =
                    case model.drawer of
                        StationDrawer d ->
                            if roomRequiresLogin d.station.room then
                                NoDrawer

                            else
                                model.drawer

                        NoDrawer ->
                            NoDrawer

                nextRoom : RoomId
                nextRoom =
                    if wasInMemberRoom then
                        MainHall

                    else
                        model.currentRoom

                nextNearby : String
                nextNearby =
                    if wasInMemberRoom then
                        ""

                    else
                        model.nearbyStationId

                nextModal : ActiveModal
                nextModal =
                    if model.modal == MembersLoginModal then
                        NoModal

                    else
                        model.modal

                toastCode : String
                toastCode =
                    if wasInMemberRoom then
                        "logged-out-members"

                    else
                        "logged-out"

                switchCmds : List (Cmd Msg)
                switchCmds =
                    if wasInMemberRoom then
                        [ Ports.switchRoom (roomToString MainHall) ]

                    else
                        []
            in
            ( { model
                | session = AnonymousGuest
                , cloudSyncStatus = CloudIdle
                , currentRoom = nextRoom
                , nearbyStationId = nextNearby
                , drawer = nextDrawer
                , modal = nextModal
                , pendingMemberTarget = Nothing
                , toast = Just toastCode
              }
            , Cmd.batch
                ([ Ports.clearAuthToken ()
                 , Ports.updateProfile (encodeProfileWithMember False model.profile)
                 ]
                    ++ switchCmds
                    ++ [ clearToastAfterDelay ]
                )
            )

        CloudProfileLoaded rawValue ->
            case Decode.decodeValue decodeProfile rawValue of
                Ok cloudProfile ->
                    let
                        trimmedName : String
                        trimmedName =
                            let
                                raw : String
                                raw =
                                    String.trim cloudProfile.name
                            in
                            if String.isEmpty raw then
                                model.profile.name

                            else
                                raw

                        merged : PlayerProfile
                        merged =
                            { cloudProfile | name = trimmedName }
                    in
                    ( { model
                        | profile = merged
                        , draftProfile = merged
                        , cloudSyncStatus = CloudSaved
                        , toast = Just "cloud-loaded"
                      }
                    , Cmd.batch
                        [ Ports.updateProfile (encodeProfileWithMember (isMemberSession model.session) merged)
                        , clearToastAfterDelay
                        ]
                    )

                Err _ ->
                    ( model, Cmd.none )

        CloudSaveStatusReceived rawStatus ->
            case rawStatus of
                "saving" ->
                    ( { model | cloudSyncStatus = CloudSaving }, Cmd.none )

                "cloud" ->
                    ( { model
                        | cloudSyncStatus = CloudSaved
                        , toast = Just "cloud-saved"
                      }
                    , clearToastAfterDelay
                    )

                "local-only" ->
                    ( { model
                        | cloudSyncStatus = CloudLocalOnly
                        , toast = Just "cloud-local"
                      }
                    , clearToastAfterDelay
                    )

                _ ->
                    ( model, Cmd.none )

        JoinSharedClub ->
            if model.kickedUntil > model.nowMs then
                ( { model | presence = Kicked model.kickedUntil }, Cmd.none )

            else
                ( { model
                    | presence = Connecting
                    , togetherPref = TogetherAuto
                    , togetherTipVisible = False
                  }
                , Cmd.batch
                    [ Ports.saveTogetherPref (togetherPrefToString TogetherAuto)
                    , Ports.joinSharedClub ()
                    ]
                )

        LeaveRoom ->
            ( { model
                | presence = Solo
                , visitors = []
                , isMuted = False
                , togetherPref = TogetherSolo
              }
            , Cmd.batch
                [ Ports.saveTogetherPref (togetherPrefToString TogetherSolo)
                , Ports.leaveTogetherRoom ()
                ]
            )

        ChooseTogetherWelcome shouldJoin ->
            let
                nextPref : TogetherPref
                nextPref =
                    if shouldJoin then
                        TogetherAuto

                    else
                        TogetherSolo

                showTip : Bool
                showTip =
                    not (String.isEmpty model.todayDate)
                        && model.lastTogetherHintDate
                        /= model.todayDate

                nextHintDate : String
                nextHintDate =
                    if showTip then
                        model.todayDate

                    else
                        model.lastTogetherHintDate

                joinNow : Bool
                joinNow =
                    shouldJoin && model.kickedUntil <= model.nowMs

                nextPresence : PresenceStatus
                nextPresence =
                    if joinNow then
                        Connecting

                    else
                        model.presence

                cmds : List (Cmd Msg)
                cmds =
                    [ Ports.saveTogetherPref (togetherPrefToString nextPref) ]
                        ++ (if joinNow then
                                [ Ports.joinSharedClub () ]

                            else
                                []
                           )
                        ++ (if showTip then
                                [ Ports.saveTogetherHintDate model.todayDate
                                , dismissTogetherTipAfterDelay
                                ]

                            else
                                []
                           )
            in
            ( { model
                | modal = NoModal
                , pendingMemberTarget = Nothing
                , togetherPref = nextPref
                , presence = nextPresence
                , togetherTipVisible = showTip
                , lastTogetherHintDate = nextHintDate
              }
            , Cmd.batch cmds
            )

        DismissTogetherTip ->
            ( { model | togetherTipVisible = False }, Cmd.none )

        BuildCarriedFromIframe rawValue ->
            case Decode.decodeValue decodeCarriedBuild rawValue of
                Ok carried ->
                    let
                        closeWorkbench : ActiveDrawer
                        closeWorkbench =
                            case model.drawer of
                                StationDrawer d ->
                                    if d.station.isWorkbench then
                                        NoDrawer

                                    else
                                        model.drawer

                                NoDrawer ->
                                    NoDrawer
                    in
                    ( { model
                        | carriedBuild = Just carried
                        , drawer = closeWorkbench
                        , toast = Just "build-carried"
                      }
                    , Cmd.batch
                        [ Ports.saveCarriedBuild (encodeCarriedBuild carried)
                        , Ports.setCarriedBuild (encodeCarriedBuild carried)
                        , clearToastAfterDelay
                        ]
                    )

                Err _ ->
                    ( model, Cmd.none )

        DropCarriedBuild ->
            ( { model
                | carriedBuild = Nothing
                , toast = Just "build-dropped"
              }
            , Cmd.batch
                [ Ports.saveCarriedBuild Encode.null
                , Ports.setCarriedBuild Encode.null
                , clearToastAfterDelay
                ]
            )

        TakeCarriedToGame ->
            case model.carriedBuild of
                Just carried ->
                    case Catalog.findStation (gameStationIdFor carried.game) of
                        Just station ->
                            let
                                ( afterOpen, openCmd ) =
                                    update (OpenStation station) model
                            in
                            ( { afterOpen | currentRoom = station.room, nearbyStationId = "" }
                            , Cmd.batch
                                [ Ports.switchRoom (roomToString station.room)
                                , openCmd
                                ]
                            )

                        Nothing ->
                            ( model, Cmd.none )

                Nothing ->
                    ( model, Cmd.none )

        ViewportResized width ->
            ( { model | viewportWidth = width }, Cmd.none )

        ModerateVisitor targetId action ->
            if isMemberSession model.session then
                ( model, Ports.moderateVisitor { targetId = targetId, action = action } )

            else
                ( model, Cmd.none )

        ToggleChat ->
            let
                opening : Bool
                opening =
                    not model.chatOpen
            in
            ( { model | chatOpen = opening }
            , if opening then
                Ports.focusChatInput ()

              else
                Cmd.none
            )

        ChatInputChanged val ->
            ( { model | chatInput = val }, Cmd.none )

        SendChat ->
            let
                trimmed : String
                trimmed =
                    String.trim model.chatInput
            in
            if model.isMuted || String.isEmpty trimmed then
                ( model, Cmd.none )

            else
                ( { model | chatInput = "" }, Ports.sendChatMessage trimmed )

        ChatMessageReceived rawValue ->
            case Decode.decodeValue decodeChatMessage rawValue of
                Ok entry ->
                    let
                        alreadySeen : Bool
                        alreadySeen =
                            List.any (\m -> m.id == entry.id) model.chatMessages

                        nextMessages : List ChatMessage
                        nextMessages =
                            if alreadySeen then
                                model.chatMessages

                            else
                                (model.chatMessages ++ [ entry ])
                                    |> takeLast maxChatHistory
                    in
                    ( { model | chatMessages = nextMessages }, Cmd.none )

                Err _ ->
                    ( model, Cmd.none )

        InviteStation stationId ->
            let
                matchingSession : Maybe LiveSession
                matchingSession =
                    model.activeSession
                        |> Maybe.andThen
                            (\sess ->
                                if sess.stationId == stationId then
                                    Just sess

                                else
                                    Nothing
                            )
            in
            ( { model | toast = Just "invite-sent" }
            , Cmd.batch
                [ Ports.sendStationInvite
                    { stationId = stationId
                    , sessionCode = matchingSession |> Maybe.map .code |> Maybe.withDefault ""
                    , sessionHash = matchingSession |> Maybe.map .hash |> Maybe.withDefault ""
                    }
                , clearToastAfterDelay
                ]
            )

        InviteReceived rawValue ->
            case Decode.decodeValue decodeStationInvite rawValue of
                Ok invite ->
                    ( { model | activeInvite = Just invite }, Cmd.none )

                Err _ ->
                    ( model, Cmd.none )

        AcceptInvite invite ->
            case Catalog.findStation invite.stationId of
                Just station ->
                    if canAccessRoom model.session station.room then
                        let
                            maybeSessionHash : Maybe String
                            maybeSessionHash =
                                if String.isEmpty (String.trim invite.sessionHash) then
                                    Nothing

                                else
                                    Just invite.sessionHash

                            ( afterOpen, openCmd ) =
                                update (OpenStationWithSession station maybeSessionHash) { model | activeInvite = Nothing }
                        in
                        ( { afterOpen | currentRoom = station.room }
                        , Cmd.batch
                            [ Ports.switchRoom (roomToString station.room)
                            , openCmd
                            ]
                        )

                    else
                        promptMembersLogin { room = station.room, openStation = Just station } { model | activeInvite = Nothing }

                Nothing ->
                    ( { model | activeInvite = Nothing }, Cmd.none )

        DismissInvite ->
            ( { model | activeInvite = Nothing }, Cmd.none )

        KickedReceived rawValue ->
            let
                until : Float
                until =
                    Decode.decodeValue (Decode.field "kickedUntil" Decode.float) rawValue
                        |> Result.withDefault model.kickedUntil
            in
            ( { model
                | presence = Kicked until
                , visitors = []
                , isMuted = False
                , kickedUntil = until
                , toast = Just "kicked"
              }
            , clearToastAfterDelay
            )

        ModNoticeReceived rawValue ->
            case Decode.decodeValue (Decode.field "muted" Decode.bool) rawValue of
                Ok muted ->
                    let
                        toastCode : String
                        toastCode =
                            if muted then
                                "mod-muted"

                            else
                                "mod-unmuted"
                    in
                    ( { model | isMuted = muted, toast = Just toastCode }
                    , clearToastAfterDelay
                    )

                Err _ ->
                    ( model, Cmd.none )

        TeleportToStation station ->
            if canAccessRoom model.session station.room then
                ( { model | modal = NoModal, pendingMemberTarget = Nothing, currentRoom = station.room }
                , Ports.switchRoom (roomToString station.room)
                )

            else
                promptMembersLogin { room = station.room, openStation = Nothing } model

        PresenceUpdated rawValue ->
            case Decode.decodeValue decodePresencePayload rawValue of
                Ok decoded ->
                    let
                        nextKick : Float
                        nextKick =
                            if decoded.kickedUntil > 0 then
                                decoded.kickedUntil

                            else
                                model.kickedUntil

                        wasConnected : Bool
                        wasConnected =
                            case model.presence of
                                Hosting _ ->
                                    True

                                Joined _ ->
                                    True

                                _ ->
                                    False

                        closedByLastMember : Bool
                        closedByLastMember =
                            decoded.status
                                == NoMemberOnline
                                && (wasConnected || decoded.detail == "last-member-left")
                    in
                    ( { model
                        | presence = decoded.status
                        , visitors = decoded.visitors
                        , kickedUntil = nextKick
                        , isMuted = decoded.isMuted
                        , toast =
                            if closedByLastMember then
                                Just "together-last-member-left"

                            else
                                model.toast
                      }
                    , if closedByLastMember then
                        clearToastAfterDelay

                      else
                        Cmd.none
                    )

                Err _ ->
                    ( model, Cmd.none )

        TickNow posix ->
            let
                now : Float
                now =
                    toFloat (Time.posixToMillis posix)

                expiredKick : Bool
                expiredKick =
                    model.kickedUntil > 0 && now >= model.kickedUntil
            in
            ( { model
                | nowMs = now
                , kickedUntil =
                    if expiredKick then
                        0

                    else
                        model.kickedUntil
                , presence =
                    if expiredKick then
                        case model.presence of
                            Kicked _ ->
                                Solo

                            other ->
                                other

                    else
                        model.presence
              }
            , Cmd.none
            )

        ToastReceived code ->
            ( { model | toast = Just code }
            , clearToastAfterDelay
            )

        ClearToast ->
            ( { model | toast = Nothing }, Cmd.none )

        TiltRelayStateChanged nextState ->
            ( { model | tiltRelayNeedsPrompt = nextState == "prompt" }, Cmd.none )

        LiveSessionChanged rawValue ->
            let
                decoded : Maybe LiveSession
                decoded =
                    Decode.decodeValue (Decode.nullable decodeLiveSession) rawValue
                        |> Result.withDefault Nothing
            in
            ( { model | activeSession = decoded }, Cmd.none )

        CommunityFeedLoaded rawValue ->
            case Decode.decodeValue decodeCommunityFeed rawValue of
                Ok items ->
                    ( { model | communityFeed = items }, Cmd.none )

                Err _ ->
                    ( model, Cmd.none )

        KeyDown key inInput ->
            if key == "Escape" then
                if model.modal == TogetherWelcomeModal then
                    update (ChooseTogetherWelcome False) model

                else if model.modal /= NoModal then
                    ( { model | modal = NoModal, pendingMemberTarget = Nothing }, Cmd.none )

                else if model.drawer /= NoDrawer then
                    ( { model | drawer = NoDrawer }, Cmd.none )

                else if model.chatOpen then
                    ( { model | chatOpen = False }, Cmd.none )

                else
                    ( model, Cmd.none )

            else if not inInput && model.modal == NoModal && String.toLower key == "t" then
                ( { model | chatOpen = True }, Ports.focusChatInput () )

            else
                ( model, Cmd.none )

        NoOp ->
            ( model, Cmd.none )


promptMembersLogin : PendingMemberTarget -> Model -> ( Model, Cmd Msg )
promptMembersLogin target model =
    ( { model
        | modal = MembersLoginModal
        , pendingMemberTarget = Just target
      }
    , Cmd.none
    )


clearToastAfterDelay : Cmd Msg
clearToastAfterDelay =
    Process.sleep 2800 |> Task.perform (\_ -> ClearToast)


dismissTogetherTipAfterDelay : Cmd Msg
dismissTogetherTipAfterDelay =
    Process.sleep 8000 |> Task.perform (\_ -> DismissTogetherTip)


takeLast : Int -> List a -> List a
takeLast limit list =
    let
        dropCount : Int
        dropCount =
            List.length list - limit
    in
    if dropCount > 0 then
        List.drop dropCount list

    else
        list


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
        , onLogin = StartMemberLogin
        , onLogout = SignOutMember
        , onJoinSharedClub = JoinSharedClub
        , onLeaveRoom = LeaveRoom
        , onModerateVisitor = ModerateVisitor
        , onToggleChat = ToggleChat
        , onChatInput = ChatInputChanged
        , onSendChat = SendChat
        , onInviteStation = InviteStation
        , onAcceptInvite = AcceptInvite
        , onDismissInvite = DismissInvite
        , onTeleportToStation = TeleportToStation
        , onChooseTogetherWelcome = ChooseTogetherWelcome
        , onDismissTogetherTip = DismissTogetherTip
        , onDropCarriedBuild = DropCarriedBuild
        , onTakeCarriedToGame = TakeCarriedToGame
        , onOpen3dPreview = Open3dPreview
        , onBorrowCarriedBuild = BorrowCarriedBuild
        , onJoinVisitorSession = JoinVisitorSession
        , onNoOp = NoOp
        }
        { coarsePointer = model.coarsePointer
        , viewportWidth = model.viewportWidth
        , tiltRelayNeedsPrompt = model.tiltRelayNeedsPrompt
        , baseUrl = model.baseUrl
        , currentRoom = model.currentRoom
        , nearbyStationId = model.nearbyStationId
        , drawer = model.drawer
        , modal = model.modal
        , avatarTab = model.avatarTab
        , profile = model.profile
        , draftProfile = model.draftProfile
        , carriedBuild = model.carriedBuild
        , activeSession = model.activeSession
        , communityFeed = model.communityFeed
        , togetherTipVisible = model.togetherTipVisible
        , isMember = isMemberSession model.session
        , memberName =
            case model.session of
                SignedInMember user ->
                    if String.isEmpty (String.trim user.name) then
                        Just model.profile.name

                    else
                        Just (String.trim user.name)

                AnonymousGuest ->
                    Nothing
        , cloudSyncStatus = model.cloudSyncStatus
        , isMuted = model.isMuted
        , kickedUntil = model.kickedUntil
        , nowMs = model.nowMs
        , catalog = model.catalog
        , presence = model.presence
        , visitors = model.visitors
        , chatOpen = model.chatOpen
        , chatInput = model.chatInput
        , chatMessages = model.chatMessages
        , activeInvite = model.activeInvite
        , toast = model.toast
        }


keyDownDecoder : Decode.Decoder Msg
keyDownDecoder =
    Decode.map3
        (\key tagName contentEditable ->
            let
                upperTag : String
                upperTag =
                    String.toUpper tagName

                inInput : Bool
                inInput =
                    List.member upperTag [ "INPUT", "TEXTAREA", "SELECT" ]
                        || contentEditable
            in
            KeyDown key inInput
        )
        (Decode.field "key" Decode.string)
        (Decode.oneOf
            [ Decode.at [ "target", "tagName" ] Decode.string
            , Decode.succeed ""
            ]
        )
        (Decode.oneOf
            [ Decode.at [ "target", "isContentEditable" ] Decode.bool
            , Decode.succeed False
            ]
        )


subscriptions : Model -> Sub Msg
subscriptions model =
    Sub.batch
        [ Ports.onRoomChanged RoomChangedFromEngine
        , Ports.onRoomAccessDenied RoomAccessDenied
        , Ports.onNearbyZoneChanged NearbyZoneChanged
        , Ports.onActivateZone ActivateStationById
        , Ports.onPresenceChanged PresenceUpdated
        , Ports.onChatMessage ChatMessageReceived
        , Ports.onStationInvite InviteReceived
        , Ports.onKicked KickedReceived
        , Ports.onModNotice ModNoticeReceived
        , Ports.onToast ToastReceived
        , Ports.oauthPopupResult OAuthPopupResult
        , Ports.onCloudProfileLoaded CloudProfileLoaded
        , Ports.onCloudSaveStatus CloudSaveStatusReceived
        , Ports.onBuildCarried BuildCarriedFromIframe
        , Ports.onTiltRelayState TiltRelayStateChanged
        , Ports.onLiveSessionChanged LiveSessionChanged
        , Ports.onCommunityFeedLoaded CommunityFeedLoaded
        , Browser.Events.onKeyDown keyDownDecoder
        , Browser.Events.onResize (\w _ -> ViewportResized w)
        , if model.kickedUntil > 0 then
            Time.every 15000 TickNow

          else
            Sub.none
        ]
