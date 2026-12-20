port module Ports exposing
    ( adjustZoom
    , copyToClipboard
    , hostTogetherRoom
    , initEngine
    , joinTogetherRoom
    , leaveTogetherRoom
    , onActivateZone
    , onNearbyZoneChanged
    , onPresenceChanged
    , onRoomChanged
    , onToast
    , openExternalUrl
    , saveLanguage
    , setTouchVector
    , switchRoom
    , triggerEmote
    , updateProfile
    )

{-| Elm ports connecting `Main` to `club-engine.js` and `club-sync.js`.
-}

import Json.Decode as Decode
import Json.Encode as Encode


{-| Ask JS to mount the HTML5 Canvas engine once `#club-canvas-host` is rendered.
-}
port initEngine : () -> Cmd msg


{-| Navigate the clubhouse engine to a different room slug.
-}
port switchRoom : String -> Cmd msg


{-| Send the updated player profile (name, avatar, companion) to JS & `localStorage`.
-}
port updateProfile : Encode.Value -> Cmd msg


{-| Update the virtual touch joystick direction vector.
-}
port setTouchVector : { x : Float, y : Float } -> Cmd msg


{-| Adjust canvas zoom by a signed delta.
-}
port adjustZoom : Float -> Cmd msg


{-| Trigger a temporary wave/emote bubble above the local player.
-}
port triggerEmote : String -> Cmd msg


{-| Persist the active UI language (`"fi"` or `"en"`).
-}
port saveLanguage : String -> Cmd msg


{-| Start hosting an optional Together presence room.
-}
port hostTogetherRoom : () -> Cmd msg


{-| Join an optional Together presence room by code.
-}
port joinTogetherRoom : String -> Cmd msg


{-| Leave the current Together room and return to solo mode.
-}
port leaveTogetherRoom : () -> Cmd msg


{-| Copy text to the user's clipboard.
-}
port copyToClipboard : String -> Cmd msg


{-| Open a URL in a new browser tab.
-}
port openExternalUrl : String -> Cmd msg


{-| Fired when the engine finishes loading or transitioning to a room.
-}
port onRoomChanged : (String -> msg) -> Sub msg


{-| Fired when the player enters or leaves a station interaction zone.
-}
port onNearbyZoneChanged : (String -> msg) -> Sub msg


{-| Fired when the player activates a station (key press or click arrival).
-}
port onActivateZone : (String -> msg) -> Sub msg


{-| Fired when Together room presence state or visitors change.
-}
port onPresenceChanged : (Decode.Value -> msg) -> Sub msg


{-| Fired for short transient status toasts from JS (e.g. clipboard copy).
-}
port onToast : (String -> msg) -> Sub msg
