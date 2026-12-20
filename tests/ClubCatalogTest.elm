module ClubCatalogTest exposing (suite)

{-| Unit tests for the Brick Family station catalog and bilingual copy.
-}

import Club.Catalog as Catalog
import Club.I18n as I18n
import Club.Types exposing (RoomId(..), StationAction(..), allRooms)
import Expect
import Lang exposing (Lang(..))
import Test exposing (Test, describe, test)


expectedAppIds : List String
expectedAppIds =
    [ "brick-frame"
    , "brick-play"
    , "brick-studio"
    , "brick-racer"
    , "brick-sails"
    , "brick-city"
    , "brick-catalog"
    , "brick-notes"
    , "master-builder"
    ]


suite : Test
suite =
    describe "Club.Catalog"
        [ test "contains all 8 Brick Family apps plus Master Builder hub" <|
            \_ ->
                let
                    missing : List String
                    missing =
                        List.filter (\id -> Catalog.findStation id == Nothing) expectedAppIds
                in
                Expect.equal [] missing
        , test "every external station uses https://" <|
            \_ ->
                let
                    invalid : List String
                    invalid =
                        Catalog.allStations
                            |> List.filterMap
                                (\s ->
                                    case s.action of
                                        OpenWebsite url ->
                                            if String.startsWith "https://" url then
                                                Nothing

                                            else
                                                Just (s.id ++ ":" ++ url)

                                        OpenDirectory ->
                                            Nothing
                                )
                in
                Expect.equal [] invalid
        , test "every room has at least one station" <|
            \_ ->
                allRooms
                    |> List.all (\room -> not (List.isEmpty (Catalog.stationsInRoom room)))
                    |> Expect.equal True
        , test "all stations have non-empty Finnish and English titles and descriptions" <|
            \_ ->
                let
                    incomplete : List String
                    incomplete =
                        Catalog.allStations
                            |> List.filter
                                (\s ->
                                    String.isEmpty (I18n.stationTitle Fi s.id)
                                        || String.isEmpty (I18n.stationTitle En s.id)
                                        || String.isEmpty (I18n.stationDescription Fi s.id)
                                        || String.isEmpty (I18n.stationDescription En s.id)
                                )
                            |> List.map .id
                in
                Expect.equal [] incomplete
        ]
