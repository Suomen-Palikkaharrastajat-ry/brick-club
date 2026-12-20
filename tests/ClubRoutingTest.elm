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
import Lang exposing (Lang(..))
import Main exposing (Model, Msg(..), init, update)
import Test exposing (Test, describe, test)


sampleModel : Model
sampleModel =
    init
        { language = "fi"
        , coarsePointer = False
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
                [ MainHall, Arcade, Gallery ]
                    |> List.map (\r -> roomFromString (roomToString r))
                    |> Expect.equal [ Just MainHall, Just Arcade, Just Gallery ]
        , test "rejects unknown room slugs" <|
            \_ ->
                roomFromString "secret-basement"
                    |> Expect.equal Nothing
        , test "activating an external station opens the co-website drawer" <|
            \_ ->
                let
                    ( next, _ ) =
                        update (ActivateStationById "brick-play") sampleModel
                in
                case next.drawer of
                    StationDrawer d ->
                        Expect.equal "brick-play" d.station.id

                    NoDrawer ->
                        Expect.fail "Expected StationDrawer to open"
        , test "Escape closes modal before drawer" <|
            \_ ->
                let
                    ( withDrawer, _ ) =
                        update (ActivateStationById "brick-frame") sampleModel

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
        , test "ToggleLang switches between Finnish and English" <|
            \_ ->
                let
                    ( enModel, _ ) =
                        update ToggleLang sampleModel

                    ( fiModel, _ ) =
                        update ToggleLang enModel
                in
                Expect.equal ( En, Fi ) ( enModel.lang, fiModel.lang )
        ]
