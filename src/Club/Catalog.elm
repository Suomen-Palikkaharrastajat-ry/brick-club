module Club.Catalog exposing
    ( allStations
    , findStation
    , stationsInCategory
    , stationsInRoom
    )

{-| Authoritative portal catalog for all Suomen Palikkaharrastajat ry services
and games inside Palikkakerho.
-}

import Club.Types exposing (RoomId(..), Station, StationAction(..), StationCategory(..))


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
      }
    , { id = "palikkakalenteri"
      , room = MainHall
      , action = OpenWebsite "https://kalenteri.palikkaharrastajat.fi"
      , url = "https://kalenteri.palikkaharrastajat.fi"
      , accentColor = "#FAC80A"
      , category = Ajankohtaiset
      , embeddable = True
      }
    , { id = "palikkakartta"
      , room = MainHall
      , action = OpenWebsite "https://kartta.palikkaharrastajat.fi"
      , url = "https://kartta.palikkaharrastajat.fi"
      , accentColor = "#237841"
      , category = Ajankohtaiset
      , embeddable = True
      }
    , { id = "palikkalinkit"
      , room = MainHall
      , action = OpenWebsite "https://linkit.palikkaharrastajat.fi"
      , url = "https://linkit.palikkaharrastajat.fi"
      , accentColor = "#0284C7"
      , category = Ajankohtaiset
      , embeddable = True
      }
    , { id = "ohjesivusto"
      , room = MainHall
      , action = OpenWebsite "https://oppaat.palikkaharrastajat.fi"
      , url = "https://oppaat.palikkaharrastajat.fi"
      , accentColor = "#7C3AED"
      , category = Ajankohtaiset
      , embeddable = True
      }

    -- Pelisali (Pelit)
    , { id = "brick-sails"
      , room = Arcade
      , action = OpenWebsite "https://ohoi.palikkaharrastajat.fi"
      , url = "https://ohoi.palikkaharrastajat.fi"
      , accentColor = "#0284C7"
      , category = Pelit
      , embeddable = True
      }
    , { id = "brick-racer"
      , room = Arcade
      , action = OpenWebsite "https://pienajot.palikkaharrastajat.fi"
      , url = "https://pienajot.palikkaharrastajat.fi"
      , accentColor = "#C91A09"
      , category = Pelit
      , embeddable = True
      }
    , { id = "brick-city"
      , room = Arcade
      , action = OpenWebsite "https://kaupunki.palikkaharrastajat.fi"
      , url = "https://kaupunki.palikkaharrastajat.fi"
      , accentColor = "#FAC80A"
      , category = Pelit
      , embeddable = True
      }
    , { id = "brick-play"
      , room = Arcade
      , action = OpenWebsite "https://rakenna.palikkaharrastajat.fi"
      , url = "https://rakenna.palikkaharrastajat.fi"
      , accentColor = "#237841"
      , category = Pelit
      , embeddable = True
      }

    -- Jäsentila (Jäsenille)
    , { id = "jasenfoorumi"
      , room = Members
      , action = OpenWebsite "https://forum.palikkaharrastajat.fi"
      , url = "https://forum.palikkaharrastajat.fi"
      , accentColor = "#0284C7"
      , category = Jasenille
      , embeddable = True
      }
    , { id = "kirjoituskone"
      , room = Members
      , action = OpenWebsite "https://muistio.palikkaharrastajat.fi"
      , url = "https://muistio.palikkaharrastajat.fi"
      , accentColor = "#237841"
      , category = Jasenille
      , embeddable = True
      }
    , { id = "jasenkortti"
      , room = Members
      , action = OpenWebsite "https://kortti.palikkaharrastajat.fi"
      , url = "https://kortti.palikkaharrastajat.fi"
      , accentColor = "#C91A09"
      , category = Jasenille
      , embeddable = True
      }
    , { id = "poytaesitteet"
      , room = Members
      , action = OpenWebsite "https://esite.palikkaharrastajat.fi"
      , url = "https://esite.palikkaharrastajat.fi"
      , accentColor = "#EA580C"
      , category = Jasenille
      , embeddable = True
      }
    , { id = "club-directory"
      , room = Members
      , action = OpenDirectory
      , url = ""
      , accentColor = "#7C3AED"
      , category = Jasenille
      , embeddable = False
      }
    ]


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
