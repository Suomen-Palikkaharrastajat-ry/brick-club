module Club.Catalog exposing
    ( allStations
    , findStation
    , stationLaunchUrl
    , stationLaunchUrlWithContext
    , stationsInCategory
    , stationsInRoom
    )

{-| Authoritative portal catalog for all Suomen Palikkaharrastajat ry services,
games, and game-specific building workbenches inside Kerhotila.
-}

import Club.Types exposing (BuildGame(..), CarriedBuild, RoomId(..), Station, StationAction(..), StationCategory(..))
import Url


{-| Every clubhouse station across the 3 wings (`Pääsali`, `Pelisali`, `Jäsentila`).
-}
allStations : List Station
allStations =
    [ -- Pääsali (Ajankohtaiset)
      { id = "kotisivut"
      , room = MainHall
      , action = OpenWebsite "https://palikkaharrastajat.fi"
      , url = "https://palikkaharrastajat.fi"
      , accentColor = "#C91A09"
      , category = Ajankohtaiset
      , embeddable = True
      , buildGame = Nothing
      , isWorkbench = False
      }
    , { id = "palikkakalenteri"
      , room = MainHall
      , action = OpenWebsite "https://kalenteri.palikkaharrastajat.fi/#/events"
      , url = "https://kalenteri.palikkaharrastajat.fi/#/events"
      , accentColor = "#FAC80A"
      , category = Ajankohtaiset
      , embeddable = True
      , buildGame = Nothing
      , isWorkbench = False
      }
    , { id = "palikkakartta"
      , room = MainHall
      , action = OpenWebsite "https://kartta.palikkaharrastajat.fi"
      , url = "https://kartta.palikkaharrastajat.fi"
      , accentColor = "#237841"
      , category = Ajankohtaiset
      , embeddable = True
      , buildGame = Nothing
      , isWorkbench = False
      }
    , { id = "palikkalinkit"
      , room = MainHall
      , action = OpenWebsite "https://linkit.palikkaharrastajat.fi/?type=feed"
      , url = "https://linkit.palikkaharrastajat.fi/?type=feed"
      , accentColor = "#0284C7"
      , category = Ajankohtaiset
      , embeddable = True
      , buildGame = Nothing
      , isWorkbench = False
      }
    , { id = "palikkakuvat"
      , room = MainHall
      , action = OpenWebsite "https://linkit.palikkaharrastajat.fi/?type=image"
      , url = "https://linkit.palikkaharrastajat.fi/?type=image"
      , accentColor = "#D97706"
      , category = Ajankohtaiset
      , embeddable = True
      , buildGame = Nothing
      , isWorkbench = False
      }
    , { id = "palikkatv"
      , room = MainHall
      , action = OpenWebsite "https://linkit.palikkaharrastajat.fi/?type=youtube"
      , url = "https://linkit.palikkaharrastajat.fi/?type=youtube"
      , accentColor = "#C91A09"
      , category = Ajankohtaiset
      , embeddable = True
      , buildGame = Nothing
      , isWorkbench = False
      }
    , { id = "club-info"
      , room = MainHall
      , action = OpenDirectory
      , url = ""
      , accentColor = "#7C3AED"
      , category = Ajankohtaiset
      , embeddable = False
      , buildGame = Nothing
      , isWorkbench = False
      }

    -- Pelisali (Pelit & pelikohtaiset rakentelupöydät)
    , { id = "racer-bench"
      , room = Arcade
      , action = OpenWebsite "https://pienajot.palikkaharrastajat.fi/?embed=club#build"
      , url = "https://pienajot.palikkaharrastajat.fi/?embed=club#build"
      , accentColor = "#EA580C"
      , category = Pelit
      , embeddable = True
      , buildGame = Just RacerGame
      , isWorkbench = True
      }
    , { id = "brick-racer"
      , room = Arcade
      , action = OpenWebsite "https://pienajot.palikkaharrastajat.fi"
      , url = "https://pienajot.palikkaharrastajat.fi"
      , accentColor = "#C91A09"
      , category = Pelit
      , embeddable = True
      , buildGame = Just RacerGame
      , isWorkbench = False
      }
    , { id = "sails-bench"
      , room = Arcade
      , action = OpenWebsite "https://ohoi.palikkaharrastajat.fi/?embed=club#build"
      , url = "https://ohoi.palikkaharrastajat.fi/?embed=club#build"
      , accentColor = "#0EA5E9"
      , category = Pelit
      , embeddable = True
      , buildGame = Just SailsGame
      , isWorkbench = True
      }
    , { id = "brick-sails"
      , room = Arcade
      , action = OpenWebsite "https://ohoi.palikkaharrastajat.fi"
      , url = "https://ohoi.palikkaharrastajat.fi"
      , accentColor = "#0284C7"
      , category = Pelit
      , embeddable = True
      , buildGame = Just SailsGame
      , isWorkbench = False
      }
    , { id = "city-bench"
      , room = Arcade
      , action = OpenWebsite "https://kaupunki.palikkaharrastajat.fi/?embed=club#build"
      , url = "https://kaupunki.palikkaharrastajat.fi/?embed=club#build"
      , accentColor = "#D97706"
      , category = Pelit
      , embeddable = True
      , buildGame = Just CityGame
      , isWorkbench = True
      }
    , { id = "brick-city"
      , room = Arcade
      , action = OpenWebsite "https://kaupunki.palikkaharrastajat.fi"
      , url = "https://kaupunki.palikkaharrastajat.fi"
      , accentColor = "#FAC80A"
      , category = Pelit
      , embeddable = True
      , buildGame = Just CityGame
      , isWorkbench = False
      }
    , { id = "brick-play"
      , room = Arcade
      , action = OpenWebsite "https://rakenna.palikkaharrastajat.fi"
      , url = "https://rakenna.palikkaharrastajat.fi"
      , accentColor = "#237841"
      , category = Pelit
      , embeddable = True
      , buildGame = Just PlayGame
      , isWorkbench = True
      }

    -- Jäsentila (Jäsenille)
    , { id = "jasenfoorumi"
      , room = Members
      , action = OpenWebsite "https://forum.palikkaharrastajat.fi"
      , url = "https://forum.palikkaharrastajat.fi"
      , accentColor = "#0284C7"
      , category = Jasenille
      , embeddable = True
      , buildGame = Nothing
      , isWorkbench = False
      }
    , { id = "ohjesivusto"
      , room = Members
      , action = OpenWebsite "https://oppaat.palikkaharrastajat.fi"
      , url = "https://oppaat.palikkaharrastajat.fi"
      , accentColor = "#7C3AED"
      , category = Jasenille
      , embeddable = True
      , buildGame = Nothing
      , isWorkbench = False
      }
    , { id = "kirjoituskone"
      , room = Members
      , action = OpenWebsite "https://muistio.palikkaharrastajat.fi"
      , url = "https://muistio.palikkaharrastajat.fi"
      , accentColor = "#237841"
      , category = Jasenille
      , embeddable = True
      , buildGame = Nothing
      , isWorkbench = False
      }
    , { id = "jasenkortti"
      , room = Members
      , action = OpenWebsite "https://kortti.palikkaharrastajat.fi"
      , url = "https://kortti.palikkaharrastajat.fi"
      , accentColor = "#C91A09"
      , category = Jasenille
      , embeddable = True
      , buildGame = Nothing
      , isWorkbench = False
      }
    , { id = "poytaesitteet"
      , room = Members
      , action = OpenWebsite "https://esite.palikkaharrastajat.fi"
      , url = "https://esite.palikkaharrastajat.fi"
      , accentColor = "#EA580C"
      , category = Jasenille
      , embeddable = True
      , buildGame = Nothing
      , isWorkbench = False
      }
    , { id = "club-directory"
      , room = Members
      , action = OpenDirectory
      , url = ""
      , accentColor = "#7C3AED"
      , category = Jasenille
      , embeddable = False
      , buildGame = Nothing
      , isWorkbench = False
      }
    ]


{-| Compute the launch URL for a station, attaching a carried `#b/...` build
when the station is a matching game or workbench.
-}
stationLaunchUrl : Maybe CarriedBuild -> Station -> String
stationLaunchUrl maybeCarried station =
    case ( maybeCarried, station.buildGame ) of
        ( Just carried, Just stationGame ) ->
            let
                fragmentBody : String
                fragmentBody =
                    if String.startsWith "#" carried.hash then
                        String.dropLeft 1 carried.hash

                    else
                        carried.hash
            in
            if station.isWorkbench && carried.game == stationGame && String.contains "#build" station.url then
                station.url ++ "&" ++ fragmentBody

            else if not station.isWorkbench && (carried.game == stationGame || carried.game == PlayGame) then
                station.url ++ "/#" ++ fragmentBody

            else
                station.url

        _ ->
            station.url


{-| Compute the launch URL for a station with full Kerhotila context:
embeds `?embed=club&lang=fi&name=...` for Brick games/workbenches, injects a
live session fragment (`#room=CODE`, `#/game/CODE`, `#/watch/CODE`), and
combines it with a carried `#b/...` build when compatible.
-}
stationLaunchUrlWithContext :
    { carriedBuild : Maybe CarriedBuild
    , visitorName : String
    , sessionHash : Maybe String
    }
    -> Station
    -> String
stationLaunchUrlWithContext ctx station =
    case station.buildGame of
        Nothing ->
            station.url

        Just stationGame ->
            let
                ( baseWithoutHash, existingHash ) =
                    splitHash station.url

                cleanName : String
                cleanName =
                    String.trim ctx.visitorName |> String.left 24

                queryParams : List String
                queryParams =
                    (if String.contains "embed=club" baseWithoutHash then
                        []

                     else
                        [ "embed=club" ]
                    )
                        ++ [ "lang=fi" ]
                        ++ (if String.isEmpty cleanName then
                                []

                            else
                                [ "name=" ++ Url.percentEncode cleanName ]
                           )

                withQuery : String
                withQuery =
                    appendQueryParams baseWithoutHash queryParams

                maybeCarriedFragment : Maybe String
                maybeCarriedFragment =
                    case ctx.carriedBuild of
                        Just carried ->
                            let
                                body : String
                                body =
                                    stripLeadingHash carried.hash
                            in
                            if station.isWorkbench && carried.game == stationGame then
                                Just body

                            else if not station.isWorkbench && (carried.game == stationGame || carried.game == PlayGame) then
                                Just body

                            else
                                Nothing

                        Nothing ->
                            Nothing

                finalFragment : String
                finalFragment =
                    case ctx.sessionHash |> Maybe.map stripLeadingHash |> Maybe.andThen nonEmptyString of
                        Just sessFrag ->
                            if String.startsWith "room=" sessFrag then
                                case maybeCarriedFragment of
                                    Just buildFrag ->
                                        sessFrag ++ "&" ++ buildFrag

                                    Nothing ->
                                        sessFrag

                            else
                                sessFrag

                        Nothing ->
                            case ( existingHash, maybeCarriedFragment ) of
                                ( Just ex, Just buildFrag ) ->
                                    ex ++ "&" ++ buildFrag

                                ( Just ex, Nothing ) ->
                                    ex

                                ( Nothing, Just buildFrag ) ->
                                    buildFrag

                                ( Nothing, Nothing ) ->
                                    ""
            in
            if String.isEmpty finalFragment then
                withQuery

            else
                withQuery ++ "#" ++ finalFragment


splitHash : String -> ( String, Maybe String )
splitHash url =
    case String.split "#" url of
        base :: rest :: _ ->
            ( base, nonEmptyString rest )

        _ ->
            ( url, Nothing )


stripLeadingHash : String -> String
stripLeadingHash raw =
    let
        trimmed : String
        trimmed =
            String.trim raw
    in
    if String.startsWith "#" trimmed then
        String.dropLeft 1 trimmed

    else
        trimmed


nonEmptyString : String -> Maybe String
nonEmptyString s =
    if String.isEmpty s then
        Nothing

    else
        Just s


appendQueryParams : String -> List String -> String
appendQueryParams base params =
    if List.isEmpty params then
        base

    else
        let
            joined : String
            joined =
                String.join "&" params
        in
        if String.contains "?" base then
            base ++ "&" ++ joined

        else if String.endsWith "/" base then
            base ++ "?" ++ joined

        else
            base ++ "/?" ++ joined


{-| Look up a station by its Tiled `stationId`.
-}
findStation : String -> Maybe Station
findStation stationId =
    List.filter (\s -> s.id == stationId) allStations
        |> List.head


{-| Return all stations located inside a given room.
-}
stationsInRoom : RoomId -> List Station
stationsInRoom room =
    List.filter (\s -> s.room == room) allStations


{-| Return all stations belonging to a given directory category.
-}
stationsInCategory : StationCategory -> List Station
stationsInCategory category =
    List.filter (\s -> s.category == category) allStations
