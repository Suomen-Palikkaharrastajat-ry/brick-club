module ClubCatalogTest exposing (suite)

{-| Unit tests for the Kerhotila station catalog and Finnish copy.
-}

import Club.Catalog as Catalog
import Club.I18n as I18n
import Club.Types exposing (BuildGame(..), RoomId(..), StationAction(..), StationCategory(..), allCategories, allRooms)
import Expect
import Test exposing (Test, describe, test)


expectedExternalIds : List String
expectedExternalIds =
    [ "kotisivut"
    , "palikkakalenteri"
    , "palikkakartta"
    , "palikkalinkit"
    , "palikkakuvat"
    , "palikkatv"
    , "ohjesivusto"
    , "racer-bench"
    , "brick-racer"
    , "sails-bench"
    , "brick-sails"
    , "city-bench"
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
        [ test "contains all 18 external stations plus lobby and members Info desks" <|
            \_ ->
                let
                    missing : List String
                    missing =
                        List.filter (\id -> Catalog.findStation id == Nothing) (expectedExternalIds ++ [ "club-info", "club-directory" ])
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
        , test "stationLaunchUrl injects carried #b/... into matching games and workbenches" <|
            \_ ->
                let
                    carried =
                        { game = RacerGame, hash = "#b/MYCAR123", title = "Punainen" }

                    playCarried =
                        { game = PlayGame, hash = "#b/PLAY99", title = "Vapaa" }

                    urlFor cb id =
                        Catalog.findStation id |> Maybe.map (Catalog.stationLaunchUrl cb)
                in
                Expect.equal
                    [ Just "https://pienajot.palikkaharrastajat.fi/?embed=club#build&b/MYCAR123"
                    , Just "https://pienajot.palikkaharrastajat.fi/#b/MYCAR123"
                    , Just "https://ohoi.palikkaharrastajat.fi"
                    , Just "https://ohoi.palikkaharrastajat.fi/#b/PLAY99"
                    ]
                    [ urlFor (Just carried) "racer-bench"
                    , urlFor (Just carried) "brick-racer"
                    , urlFor (Just carried) "brick-sails"
                    , urlFor (Just playCarried) "brick-sails"
                    ]
        , test "stationLaunchUrlWithContext adds visitor name, Finnish locale, and combines room + carried build" <|
            \_ ->
                let
                    carried =
                        { game = RacerGame, hash = "#b/MYCAR123", title = "Auto" }

                    launch id ctx =
                        Catalog.findStation id |> Maybe.map (Catalog.stationLaunchUrlWithContext ctx)
                in
                Expect.equal
                    [ Just "https://pienajot.palikkaharrastajat.fi/?embed=club&lang=fi&name=Matti#room=RACE42&b/MYCAR123"
                    , Just "https://rakenna.palikkaharrastajat.fi/?embed=club&lang=fi&name=Matti#/game/KISA99"
                    , Just "https://pienajot.palikkaharrastajat.fi/?embed=club&lang=fi&name=Matti#build&b/MYCAR123"
                    , Just "https://palikkaharrastajat.fi"
                    ]
                    [ launch "brick-racer" { carriedBuild = Just carried, visitorName = "Matti", sessionHash = Just "#room=RACE42" }
                    , launch "brick-play" { carriedBuild = Nothing, visitorName = "Matti", sessionHash = Just "#/game/KISA99" }
                    , launch "racer-bench" { carriedBuild = Just carried, visitorName = "Matti", sessionHash = Nothing }
                    , launch "kotisivut" { carriedBuild = Nothing, visitorName = "Matti", sessionHash = Nothing }
                    ]
        ]
