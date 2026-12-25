module ClubRoutingTest exposing (suite)

{-| Unit tests for room slug parsing and `Main.update` state transitions.
-}

import Club.Catalog as Catalog
import Club.Types
    exposing
        ( ActiveDrawer(..)
        , ActiveModal(..)
        , BuildGame(..)
        , CloudSyncStatus(..)
        , MemberSession(..)
        , PresenceStatus(..)
        , RoomId(..)
        , TogetherPref(..)
        , canAccessRoom
        , isMemberSession
        , roomFromString
        , roomRequiresLogin
        , roomToString
        )
import Expect
import Json.Encode as Encode
import Main exposing (Flags, Model, Msg(..), init, update)
import Test exposing (Test, describe, test)


baseFlags : Flags
baseFlags =
    { coarsePointer = False
    , viewportWidth = 1280
    , tiltRelayNeedsPrompt = False
    , initialRoomId = "main-hall"
    , kickedUntil = 0
    , nowMs = 10000
    , baseUrl = "https://example.com/brick-club/"
    , savedProfile = Encode.null
    , savedCarriedBuild = Encode.null
    , togetherPref = "solo"
    , todayDate = "2026-12-20"
    , lastTogetherHintDate = "2026-12-20"
    , catalog = Encode.null
    , authToken = Nothing
    , authModel = Nothing
    , pbBaseUrl = "https://data.palikkaharrastajat.fi"
    }


sampleModel : Model
sampleModel =
    init baseFlags
        |> Tuple.first


suite : Test
suite =
    describe "Club routing and state transitions"
        [ test "round-trips room slugs" <|
            \_ ->
                [ MainHall, Arcade, Members ]
                    |> List.map (\r -> roomFromString (roomToString r))
                    |> Expect.equal [ Just MainHall, Just Arcade, Just Members ]
        , test "rejects unknown and hidden room slugs" <|
            \_ ->
                [ "secret-basement", "gallery" ]
                    |> List.filterMap roomFromString
                    |> Expect.equal []
        , test "activating an external station opens the co-website drawer" <|
            \_ ->
                let
                    ( next, _ ) =
                        update (ActivateStationById "kotisivut") sampleModel
                in
                case next.drawer of
                    StationDrawer d ->
                        Expect.equal "kotisivut" d.station.id

                    NoDrawer ->
                        Expect.fail "Expected StationDrawer to open"
        , test "activating either Info desk opens the directory modal" <|
            \_ ->
                let
                    ( nextMembers, _ ) =
                        update (ActivateStationById "club-directory") sampleModel

                    ( nextLobby, _ ) =
                        update (ActivateStationById "club-info") sampleModel
                in
                Expect.equal ( DirectoryModal, DirectoryModal ) ( nextMembers.modal, nextLobby.modal )
        , test "Escape closes modal before drawer and chat" <|
            \_ ->
                let
                    ( withChat, _ ) =
                        update ToggleChat sampleModel

                    ( withDrawer, _ ) =
                        update (ActivateStationById "brick-play") withChat

                    ( withModal, _ ) =
                        update (OpenModal HelpModal) withDrawer

                    ( afterFirstEsc, _ ) =
                        update (KeyDown "Escape" False) withModal

                    ( afterSecondEsc, _ ) =
                        update (KeyDown "Escape" False) afterFirstEsc

                    ( afterThirdEsc, _ ) =
                        update (KeyDown "Escape" False) afterSecondEsc
                in
                Expect.equal
                    ( NoModal, NoDrawer, False )
                    ( afterFirstEsc.modal, afterSecondEsc.drawer, afterThirdEsc.chatOpen )
        , test "T shortcut opens chat only when not typing in an input" <|
            \_ ->
                let
                    ( whileTyping, _ ) =
                        update (KeyDown "t" True) sampleModel

                    ( outsideInput, _ ) =
                        update (KeyDown "T" False) sampleModel
                in
                Expect.equal
                    ( False, True )
                    ( whileTyping.chatOpen, outsideInput.chatOpen )
        , test "kick cooldown blocks JoinSharedClub until expired" <|
            \_ ->
                let
                    kickedModel : Model
                    kickedModel =
                        init { baseFlags | kickedUntil = 60000 }
                            |> Tuple.first

                    ( afterJoinAttempt, _ ) =
                        update JoinSharedClub kickedModel
                in
                Expect.equal (Kicked 60000) afterJoinAttempt.presence
        , test "restores SignedInMember from auth flags and clears on SignOutMember" <|
            \_ ->
                let
                    signedInModel : Model
                    signedInModel =
                        init
                            { baseFlags
                                | authToken = Just "tok_abc"
                                , authModel = Just "{\"id\":\"u1\",\"name\":\"Maija\",\"email\":\"m@example.fi\"}"
                            }
                            |> Tuple.first

                    ( afterLogout, _ ) =
                        update SignOutMember signedInModel
                in
                Expect.equal
                    ( True, AnonymousGuest, CloudIdle )
                    ( isMemberSession signedInModel.session, afterLogout.session, afterLogout.cloudSyncStatus )
        , test "OAuthPopupResult promotes session and updates default profile name" <|
            \_ ->
                let
                    ( signedIn, _ ) =
                        update
                            (OAuthPopupResult
                                { token = "tok_live"
                                , model = "{\"id\":\"u2\",\"name\":\"Mikko\",\"email\":\"mikko@example.fi\"}"
                                }
                            )
                            sampleModel

                    ( afterSave, _ ) =
                        update SaveProfile signedIn

                    ( afterCloudAck, _ ) =
                        update (CloudSaveStatusReceived "cloud") afterSave
                in
                Expect.equal
                    { isMember = True
                    , name = "Mikko"
                    , saving = CloudSaving
                    , saved = CloudSaved
                    }
                    { isMember = isMemberSession signedIn.session
                    , name = signedIn.profile.name
                    , saving = afterSave.cloudSyncStatus
                    , saved = afterCloudAck.cloudSyncStatus
                    }
        , test "CloudProfileLoaded updates profile and marks status saved" <|
            \_ ->
                let
                    cloudJson : Encode.Value
                    cloudJson =
                        Encode.object
                            [ ( "name", Encode.string "Pilvihahmo" )
                            , ( "avatar"
                              , Encode.object
                                    [ ( "mode", Encode.string "preset" )
                                    , ( "presetId", Encode.string "female3" )
                                    ]
                              )
                            , ( "companion", Encode.string "dog1" )
                            ]

                    ( updated, _ ) =
                        update (CloudProfileLoaded cloudJson) sampleModel
                in
                Expect.equal
                    ( "Pilvihahmo", Just "dog1", CloudSaved )
                    ( updated.profile.name, updated.profile.companion, updated.cloudSyncStatus )
        , test "roomRequiresLogin and canAccessRoom gate only Members" <|
            \_ ->
                let
                    memberSession : MemberSession
                    memberSession =
                        init
                            { baseFlags
                                | authToken = Just "tok_m"
                                , authModel = Just "{\"id\":\"u3\",\"name\":\"Anna\",\"email\":\"anna@example.fi\"}"
                            }
                            |> Tuple.first
                            |> .session
                in
                Expect.equal
                    ( [ False, False, True ]
                    , [ True, True, False ]
                    , [ True, True, True ]
                    )
                    ( List.map roomRequiresLogin [ MainHall, Arcade, Members ]
                    , List.map (canAccessRoom AnonymousGuest) [ MainHall, Arcade, Members ]
                    , List.map (canAccessRoom memberSession) [ MainHall, Arcade, Members ]
                    )
        , test "guest init with members room lands in MainHall and opens login modal" <|
            \_ ->
                let
                    guestMembersModel : Model
                    guestMembersModel =
                        init { baseFlags | initialRoomId = "members" }
                            |> Tuple.first
                in
                Expect.equal
                    ( MainHall, MembersLoginModal )
                    ( guestMembersModel.currentRoom, guestMembersModel.modal )
        , test "signed-in member init with members room opens Members directly" <|
            \_ ->
                let
                    memberModel : Model
                    memberModel =
                        init
                            { baseFlags
                                | initialRoomId = "members"
                                , authToken = Just "tok_member"
                                , authModel = Just "{\"id\":\"u4\",\"name\":\"Liisa\",\"email\":\"liisa@example.fi\"}"
                            }
                            |> Tuple.first
                in
                Expect.equal
                    ( Members, NoModal )
                    ( memberModel.currentRoom, memberModel.modal )
        , test "guest room and station attempts for Members stay in MainHall with login modal" <|
            \_ ->
                case Catalog.findStation "jasenfoorumi" of
                    Nothing ->
                        Expect.fail "Expected jasenfoorumi station to exist"

                    Just forumStation ->
                        let
                            ( afterSwitch, _ ) =
                                update (SwitchRoom Members) sampleModel

                            ( afterTeleport, _ ) =
                                update (TeleportToStation forumStation) sampleModel

                            ( afterOpen, _ ) =
                                update (OpenStation forumStation) sampleModel

                            ( afterInvite, _ ) =
                                update
                                    (AcceptInvite
                                        { fromId = "p1"
                                        , fromName = "Kaveri"
                                        , stationId = "jasenfoorumi"
                                        , room = "members"
                                        , ts = 12345
                                        , sessionCode = ""
                                        , sessionHash = ""
                                        }
                                    )
                                    sampleModel

                            ( afterDenied, _ ) =
                                update (RoomAccessDenied "members") sampleModel
                        in
                        Expect.equal
                            [ ( MainHall, NoDrawer, MembersLoginModal )
                            , ( MainHall, NoDrawer, MembersLoginModal )
                            , ( MainHall, NoDrawer, MembersLoginModal )
                            , ( MainHall, NoDrawer, MembersLoginModal )
                            , ( MainHall, NoDrawer, MembersLoginModal )
                            ]
                            [ ( afterSwitch.currentRoom, afterSwitch.drawer, afterSwitch.modal )
                            , ( afterTeleport.currentRoom, afterTeleport.drawer, afterTeleport.modal )
                            , ( afterOpen.currentRoom, afterOpen.drawer, afterOpen.modal )
                            , ( afterInvite.currentRoom, afterInvite.drawer, afterInvite.modal )
                            , ( afterDenied.currentRoom, afterDenied.drawer, afterDenied.modal )
                            ]
        , test "AcceptInvite with live sessionHash opens the station drawer directly into that room" <|
            \_ ->
                let
                    ( afterInvite, _ ) =
                        update
                            (AcceptInvite
                                { fromId = "p2"
                                , fromName = "Sari"
                                , stationId = "brick-racer"
                                , room = "arcade"
                                , ts = 12345
                                , sessionCode = "RACE42"
                                , sessionHash = "#room=RACE42"
                                }
                            )
                            sampleModel

                    drawerSession : Maybe String
                    drawerSession =
                        case afterInvite.drawer of
                            StationDrawer d ->
                                d.sessionHash

                            NoDrawer ->
                                Nothing
                in
                Expect.equal ( Arcade, Just "#room=RACE42" ) ( afterInvite.currentRoom, drawerSession )
        , test "OAuthPopupResult redirects guest to pending Members room and station" <|
            \_ ->
                case Catalog.findStation "jasenfoorumi" of
                    Nothing ->
                        Expect.fail "Expected jasenfoorumi station to exist"

                    Just forumStation ->
                        let
                            ( blockedRoom, _ ) =
                                update (SwitchRoom Members) sampleModel

                            ( afterRoomLogin, _ ) =
                                update
                                    (OAuthPopupResult
                                        { token = "tok_room"
                                        , model = "{\"id\":\"u5\",\"name\":\"Pekka\",\"email\":\"pekka@example.fi\"}"
                                        }
                                    )
                                    blockedRoom

                            ( blockedStation, _ ) =
                                update (OpenStation forumStation) sampleModel

                            ( afterStationLogin, _ ) =
                                update
                                    (OAuthPopupResult
                                        { token = "tok_station"
                                        , model = "{\"id\":\"u6\",\"name\":\"Kati\",\"email\":\"kati@example.fi\"}"
                                        }
                                    )
                                    blockedStation

                            openedStationId : Maybe String
                            openedStationId =
                                case afterStationLogin.drawer of
                                    StationDrawer d ->
                                        Just d.station.id

                                    NoDrawer ->
                                        Nothing
                        in
                        Expect.equal
                            { roomAfterRoomLogin = Members
                            , modalAfterRoomLogin = NoModal
                            , roomAfterStationLogin = Members
                            , modalAfterStationLogin = NoModal
                            , openedStationId = Just "jasenfoorumi"
                            }
                            { roomAfterRoomLogin = afterRoomLogin.currentRoom
                            , modalAfterRoomLogin = afterRoomLogin.modal
                            , roomAfterStationLogin = afterStationLogin.currentRoom
                            , modalAfterStationLogin = afterStationLogin.modal
                            , openedStationId = openedStationId
                            }
        , test "SignOutMember while inside Members returns to MainHall and closes member drawer" <|
            \_ ->
                let
                    memberInMembers : Model
                    memberInMembers =
                        init
                            { baseFlags
                                | initialRoomId = "members"
                                , authToken = Just "tok_m2"
                                , authModel = Just "{\"id\":\"u7\",\"name\":\"Sami\",\"email\":\"sami@example.fi\"}"
                            }
                            |> Tuple.first

                    ( withDrawer, _ ) =
                        update (ActivateStationById "jasenfoorumi") memberInMembers

                    ( afterLogout, _ ) =
                        update SignOutMember withDrawer
                in
                Expect.equal
                    { session = AnonymousGuest
                    , room = MainHall
                    , drawer = NoDrawer
                    , toast = Just "logged-out-members"
                    }
                    { session = afterLogout.session
                    , room = afterLogout.currentRoom
                    , drawer = afterLogout.drawer
                    , toast = afterLogout.toast
                    }
        , test "first visit opens TogetherWelcomeModal and persists sticky choice + daily tip" <|
            \_ ->
                let
                    firstVisit : Model
                    firstVisit =
                        init { baseFlags | togetherPref = "", lastTogetherHintDate = "" }
                            |> Tuple.first

                    ( afterSolo, _ ) =
                        update (ChooseTogetherWelcome False) firstVisit

                    ( afterDismissTip, _ ) =
                        update DismissTogetherTip afterSolo

                    ( afterJoin, _ ) =
                        update (ChooseTogetherWelcome True) firstVisit
                in
                Expect.equal
                    { initialModal = TogetherWelcomeModal
                    , soloPref = TogetherSolo
                    , soloTip = True
                    , tipAfterDismiss = False
                    , joinPref = TogetherAuto
                    , joinPresence = Connecting
                    }
                    { initialModal = firstVisit.modal
                    , soloPref = afterSolo.togetherPref
                    , soloTip = afterSolo.togetherTipVisible
                    , tipAfterDismiss = afterDismissTip.togetherTipVisible
                    , joinPref = afterJoin.togetherPref
                    , joinPresence = afterJoin.presence
                    }
        , test "returning visitor with auto pref auto-joins and shows tooltip once per day" <|
            \_ ->
                let
                    newDayAuto : Model
                    newDayAuto =
                        init { baseFlags | togetherPref = "auto", lastTogetherHintDate = "2026-12-19" }
                            |> Tuple.first

                    sameDayAuto : Model
                    sameDayAuto =
                        init { baseFlags | togetherPref = "auto", lastTogetherHintDate = "2026-12-20" }
                            |> Tuple.first

                    ( afterLeave, _ ) =
                        update LeaveRoom newDayAuto
                in
                Expect.equal
                    { newDayPresence = Connecting
                    , newDayTip = True
                    , sameDayTip = False
                    , prefAfterLeave = TogetherSolo
                    }
                    { newDayPresence = newDayAuto.presence
                    , newDayTip = newDayAuto.togetherTipVisible
                    , sameDayTip = sameDayAuto.togetherTipVisible
                    , prefAfterLeave = afterLeave.togetherPref
                    }
        , test "BuildCarriedFromIframe closes workbench, TakeCarriedToGame opens matching game, DropCarriedBuild clears" <|
            \_ ->
                let
                    ( withBench, _ ) =
                        update (ActivateStationById "racer-bench") sampleModel

                    carriedJson : Encode.Value
                    carriedJson =
                        Encode.object
                            [ ( "game", Encode.string "racer" )
                            , ( "hash", Encode.string "#b/CARXYZ" )
                            , ( "title", Encode.string "Punainen auto" )
                            ]

                    ( afterCarry, _ ) =
                        update (BuildCarriedFromIframe carriedJson) withBench

                    ( afterTake, _ ) =
                        update TakeCarriedToGame afterCarry

                    ( afterDrop, _ ) =
                        update DropCarriedBuild afterTake

                    openedGameId : Maybe String
                    openedGameId =
                        case afterTake.drawer of
                            StationDrawer d ->
                                Just d.station.id

                            NoDrawer ->
                                Nothing
                in
                Expect.equal
                    { drawerAfterCarry = NoDrawer
                    , carriedGame = Just RacerGame
                    , gameRoom = Arcade
                    , openedGameId = Just "brick-racer"
                    , carriedAfterDrop = Nothing
                    }
                    { drawerAfterCarry = afterCarry.drawer
                    , carriedGame = Maybe.map .game afterCarry.carriedBuild
                    , gameRoom = afterTake.currentRoom
                    , openedGameId = openedGameId
                    , carriedAfterDrop = afterDrop.carriedBuild
                    }
        , test "PresenceUpdated with no-member disconnects cleanly and shows toast when last member leaves" <|
            \_ ->
                let
                    joinedPayload : Encode.Value
                    joinedPayload =
                        Encode.object
                            [ ( "status", Encode.string "joined" )
                            , ( "roomCode", Encode.string "KERHOTILA" )
                            , ( "visitors", Encode.list identity [] )
                            ]

                    noMemberPayload : Encode.Value
                    noMemberPayload =
                        Encode.object
                            [ ( "status", Encode.string "no-member" )
                            , ( "detail", Encode.string "last-member-left" )
                            , ( "visitors", Encode.list identity [] )
                            ]

                    ( joinedModel, _ ) =
                        update (PresenceUpdated joinedPayload) sampleModel

                    ( closedModel, _ ) =
                        update (PresenceUpdated noMemberPayload) joinedModel
                in
                Expect.equal
                    { presence = NoMemberOnline
                    , toast = Just "together-last-member-left"
                    }
                    { presence = closedModel.presence
                    , toast = closedModel.toast
                    }
        ]
