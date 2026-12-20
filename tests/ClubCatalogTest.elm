module ClubCatalogTest exposing (suite)

{-| Unit tests for the Palikkakerho station catalog and Finnish copy.
-}

import Club.Catalog as Catalog
import Club.I18n as I18n
import Club.Types exposing (RoomId(..), StationAction(..), StationCategory(..), allCategories, allRooms)
import Expect
import Test exposing (Test, describe, test)


expectedExternalIds : List String
expectedExternalIds =
    [ "kotisivut"
    , "palikkakalenteri"
    , "palikkakartta"
    , "palikkalinkit"
    , "ohjesivusto"
    , "brick-sails"
    , "brick-racer"
    , "brick-city"
    , "brick-play"
    , "jasenfoorumi"
    , "kirjoituskone"
    , "jasenkortti"
    , "poytaesitteet"
    ]


hiddenIds : List String
hiddenIds =
    [ "brick-studio", "brick-frame", "brick-catalog" ]


suite : Test
suite =
    describe "Club.Catalog"
        [ test "contains all 13 external stations plus club-directory" <|
            \_ ->
                let
                    missing : List String
                    missing =
                        List.filter (\id -> Catalog.findStation id == Nothing) (expectedExternalIds ++ [ "club-directory" ])
                in
                Expect.equal [] missing
        , test "hides brick-studio, brick-frame, and brick-catalog" <|
            \_ ->
                hiddenIds
                    |> List.filter (\id -> Catalog.findStation id /= Nothing)
                    |> Expect.equal []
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
        , test "categories are ordered Ajankohtaiset, Pelit, Jäsenille" <|
            \_ ->
                allCategories
                    |> List.map I18n.categoryName
                    |> Expect.equal [ "Ajankohtaiset", "Pelit", "Jäsenille" ]
        , test "all stations have non-empty Finnish titles and descriptions" <|
            \_ ->
                let
                    incomplete : List String
                    incomplete =
                        Catalog.allStations
                            |> List.filter
                                (\s ->
                                    String.isEmpty (I18n.stationTitle s.id)
                                        || (I18n.stationTitle s.id == s.id)
                                        || String.isEmpty (I18n.stationDescription s.id)
                                )
                            |> List.map .id
                in
                Expect.equal [] incomplete
        ]
