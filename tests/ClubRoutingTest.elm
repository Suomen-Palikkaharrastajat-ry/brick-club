module ClubRoutingTest exposing (suite)

{-| Unit tests for room slug parsing and `Main.update` state transitions.
-}

import Club.Types
    exposing
        ( ActiveDrawer(..)
        , ActiveModal(..)
        , PresenceStatus(..)
        , RoomId(..)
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
                            }
                            |> Tuple.first

                    ( afterJoinAttempt, _ ) =
                        update JoinSharedClub kickedModel
                in
                Expect.equal (Kicked 60000) afterJoinAttempt.presence
        ]
