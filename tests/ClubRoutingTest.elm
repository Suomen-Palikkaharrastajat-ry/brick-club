module ClubRoutingTest exposing (suite)

{-| Unit tests for room slug parsing and `Main.update` state transitions.
-}

import Club.Types
    exposing
        ( ActiveDrawer(..)
        , ActiveModal(..)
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
        , initialTogetherCode = ""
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
        , test "Escape closes modal before drawer" <|
            \_ ->
                let
                    ( withDrawer, _ ) =
                        update (ActivateStationById "brick-play") sampleModel

                    ( withModal, _ ) =
                        update (OpenModal HelpModal) withDrawer

                    ( afterFirstEsc, _ ) =
                        update (KeyDown "Escape") withModal

                    ( afterSecondEsc, _ ) =
                        update (KeyDown "Escape") afterFirstEsc
                in
                Expect.equal
                    ( NoModal, NoDrawer )
                    ( afterFirstEsc.modal, afterSecondEsc.drawer )
        ]
