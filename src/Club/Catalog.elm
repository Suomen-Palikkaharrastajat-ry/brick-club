module Club.Catalog exposing
    ( allStations
    , findStation
    , stationsInRoom
    )

{-| Authoritative portal catalog for all Brick Family apps inside Palikkakerho.
-}

import Club.Types exposing (RoomId(..), Station, StationAction(..), StationCategory(..))


{-| Every Brick Family app and clubhouse station across the 3 wings.
-}
allStations : List Station
allStations =
    [ { id = "brick-play"
      , room = MainHall
      , action = OpenWebsite "https://rakenna.palikkaharrastajat.fi"
      , url = "https://rakenna.palikkaharrastajat.fi"
      , accentColor = "#FAC80A"
      , category = BuildTool
      , embeddable = True
      }
    , { id = "brick-studio"
      , room = MainHall
      , action = OpenWebsite "https://studio.palikkaharrastajat.fi"
      , url = "https://studio.palikkaharrastajat.fi"
      , accentColor = "#0284C7"
      , category = BuildTool
      , embeddable = True
      }
    , { id = "brick-notes"
      , room = MainHall
      , action = OpenWebsite "https://muistio.palikkaharrastajat.fi"
      , url = "https://muistio.palikkaharrastajat.fi"
      , accentColor = "#237841"
      , category = Community
      , embeddable = True
      }
    , { id = "master-builder"
      , room = MainHall
      , action = OpenWebsite "https://palikkaharrastajat.fi"
      , url = "https://palikkaharrastajat.fi"
      , accentColor = "#C91A09"
      , category = Community
      , embeddable = True
      }
    , { id = "brick-racer"
      , room = Arcade
      , action = OpenWebsite "https://pienajot.palikkaharrastajat.fi"
      , url = "https://pienajot.palikkaharrastajat.fi"
      , accentColor = "#C91A09"
      , category = GameApp
      , embeddable = True
      }
    , { id = "brick-sails"
      , room = Arcade
      , action = OpenWebsite "https://ohoi.palikkaharrastajat.fi"
      , url = "https://ohoi.palikkaharrastajat.fi"
      , accentColor = "#0284C7"
      , category = GameApp
      , embeddable = True
      }
    , { id = "brick-city"
      , room = Arcade
      , action = OpenWebsite "https://kaupunki.palikkaharrastajat.fi"
      , url = "https://kaupunki.palikkaharrastajat.fi"
      , accentColor = "#FAC80A"
      , category = GameApp
      , embeddable = True
      }
    , { id = "brick-frame"
      , room = Gallery
      , action = OpenWebsite "https://kehys.palikkaharrastajat.fi"
      , url = "https://kehys.palikkaharrastajat.fi"
      , accentColor = "#0284C7"
      , category = Showcase
      , embeddable = True
      }
    , { id = "brick-catalog"
      , room = Gallery
      , action = OpenWebsite "https://catalog.palikkaharrastajat.fi"
      , url = "https://catalog.palikkaharrastajat.fi"
      , accentColor = "#FAC80A"
      , category = Showcase
      , embeddable = True
      }
    , { id = "club-directory"
      , room = Gallery
      , action = OpenDirectory
      , url = ""
      , accentColor = "#7C3AED"
      , category = Community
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
