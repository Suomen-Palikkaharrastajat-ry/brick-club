module ClubRoutingTest exposing (suite)

{-| Unit tests for room slug parsing and `Main.update` state transitions.
-}

import Club.Catalog as Catalog
import Club.Types
    exposing
        ( ActiveDrawer(..)
        , ActiveModal(..)
        , CloudSyncStatus(..)
        , MemberSession(..)
        , PresenceStatus(..)
        , RoomId(..)
        , canAccessRoom
        , isMemberSession
        , roomFromString
        , roomRequiresLogin
        , roomToString
        )
import Expect
import Json.Encode as Encode
import Main exposing (Model, Msg(..), init, update)
import Test exposing (Test, describe, test)


sampleModel : Model
sampleModel =
    init
        { coarsePointer = False
        , initialRoomId = "main-hall"
        , kickedUntil = 0
        , nowMs = 10000
        , baseUrl = "https://example.com/brick-club/"
        , savedProfile = Encode.null
        , catalog = Encode.null
        , authToken = Nothing
        , authModel = Nothing
        , pbBaseUrl = "https://data.palikkaharrastajat.fi"
        }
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
        , test "activating club-directory opens the directory modal" <|
            \_ ->
                let
                    ( next, _ ) =
                        update (ActivateStationById "club-directory") sampleModel
                in
                Expect.equal DirectoryModal next.modal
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
                        init
                            { coarsePointer = False
                            , initialRoomId = "main-hall"
                            , kickedUntil = 60000
                            , nowMs = 10000
                            , baseUrl = "https://example.com/brick-club/"
                            , savedProfile = Encode.null
                            , catalog = Encode.null
                            , authToken = Nothing
                            , authModel = Nothing
                            , pbBaseUrl = "https://data.palikkaharrastajat.fi"
                            }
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
                            { coarsePointer = False
                            , initialRoomId = "main-hall"
                            , kickedUntil = 0
                            , nowMs = 10000
                            , baseUrl = "https://example.com/brick-club/"
                            , savedProfile = Encode.null
                            , catalog = Encode.null
                            , authToken = Just "tok_abc"
                            , authModel = Just "{\"id\":\"u1\",\"name\":\"Maija\",\"email\":\"m@example.fi\"}"
                            , pbBaseUrl = "https://data.palikkaharrastajat.fi"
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
                            { coarsePointer = False
                            , initialRoomId = "main-hall"
                            , kickedUntil = 0
                            , nowMs = 10000
                            , baseUrl = "https://example.com/brick-club/"
                            , savedProfile = Encode.null
                            , catalog = Encode.null
                            , authToken = Just "tok_m"
                            , authModel = Just "{\"id\":\"u3\",\"name\":\"Anna\",\"email\":\"anna@example.fi\"}"
                            , pbBaseUrl = "https://data.palikkaharrastajat.fi"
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
                        init
                            { coarsePointer = False
                            , initialRoomId = "members"
                            , kickedUntil = 0
                            , nowMs = 10000
                            , baseUrl = "https://example.com/brick-club/"
                            , savedProfile = Encode.null
                            , catalog = Encode.null
                            , authToken = Nothing
                            , authModel = Nothing
                            , pbBaseUrl = "https://data.palikkaharrastajat.fi"
                            }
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
                            { coarsePointer = False
                            , initialRoomId = "members"
                            , kickedUntil = 0
                            , nowMs = 10000
                            , baseUrl = "https://example.com/brick-club/"
                            , savedProfile = Encode.null
                            , catalog = Encode.null
                            , authToken = Just "tok_member"
                            , authModel = Just "{\"id\":\"u4\",\"name\":\"Liisa\",\"email\":\"liisa@example.fi\"}"
                            , pbBaseUrl = "https://data.palikkaharrastajat.fi"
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
                            { coarsePointer = False
                            , initialRoomId = "members"
                            , kickedUntil = 0
                            , nowMs = 10000
                            , baseUrl = "https://example.com/brick-club/"
                            , savedProfile = Encode.null
                            , catalog = Encode.null
                            , authToken = Just "tok_m2"
                            , authModel = Just "{\"id\":\"u7\",\"name\":\"Sami\",\"email\":\"sami@example.fi\"}"
                            , pbBaseUrl = "https://data.palikkaharrastajat.fi"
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
        ]
