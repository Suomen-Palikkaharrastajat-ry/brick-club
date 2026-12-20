module ClubRoutingTest exposing (suite)

{-| Unit tests for room slug parsing and `Main.update` state transitions.
-}

import Club.Types
    exposing
        ( ActiveDrawer(..)
        , ActiveModal(..)
        , CloudSyncStatus(..)
        , MemberSession(..)
        , PresenceStatus(..)
        , RoomId(..)
        , isMemberSession
        , roomFromString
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
        ]
