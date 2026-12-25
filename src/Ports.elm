port module Ports exposing
    ( adjustZoom
    , clearActiveSession
    , clearAuthToken
    , copyToClipboard
    , focusChatInput
    , initEngine
    , initiateOAuth
    , joinSharedClub
    , leaveTogetherRoom
    , moderateVisitor
    , mount3dPreview
    , oauthPopupResult
    , onActivateZone
    , onBuildCarried
    , onChatMessage
    , onCloudProfileLoaded
    , onCloudSaveStatus
    , onCommunityFeedLoaded
    , onKicked
    , onLiveSessionChanged
    , onModNotice
    , onNearbyZoneChanged
    , onPresenceChanged
    , onRoomAccessDenied
    , onRoomChanged
    , onStationInvite
    , onTiltRelayState
    , onToast
    , openExternalUrl
    , saveAuthToken
    , saveCarriedBuild
    , saveProfileToCloud
    , saveTogetherHintDate
    , saveTogetherPref
    , sendChatMessage
    , sendStationInvite
    , setCarriedBuild
    , setTouchVector
    , switchRoom
    , triggerEmote
    , updateProfile
    )

{-| Elm ports connecting `Main` to `club-engine.js`, `club-sync.js`, and PocketBase auth.
-}

import Json.Decode as Decode
import Json.Encode as Encode


{-| Ask JS to mount the HTML5 Canvas engine once `#club-canvas-host` is rendered.
-}
port initEngine : () -> Cmd msg


{-| Navigate the clubhouse engine to a different room slug.
-}
port switchRoom : String -> Cmd msg


{-| Send the updated player profile (name, avatar, companion, isMember) to JS.
-}
port updateProfile : Encode.Value -> Cmd msg


{-| Persist the signed-in member's profile and avatar PNG sprite to PocketBase.
-}
port saveProfileToCloud : Encode.Value -> Cmd msg


{-| Open the PocketBase OAuth2/OIDC popup synchronously inside the click handler.
-}
port initiateOAuth : String -> Cmd msg


{-| Persist a verified PocketBase session token and user model JSON in localStorage.
-}
port saveAuthToken : { token : String, model : String } -> Cmd msg


{-| Clear stored PocketBase authentication credentials on sign-out.
-}
port clearAuthToken : () -> Cmd msg


{-| Update the virtual touch joystick direction vector.
-}
port setTouchVector : { x : Float, y : Float } -> Cmd msg


{-| Adjust canvas zoom by a signed delta.
-}
port adjustZoom : Float -> Cmd msg


{-| Trigger a temporary wave/emote bubble above the local player.
-}
port triggerEmote : String -> Cmd msg


{-| Connect to the single shared clubhouse room (`KERHOTILA`).
-}
port joinSharedClub : () -> Cmd msg


{-| Leave the shared clubhouse room and return to solo mode.
-}
port leaveTogetherRoom : () -> Cmd msg


{-| Send a room chat message (shows locally even in solo mode).
-}
port sendChatMessage : String -> Cmd msg


{-| Send a station portal invite (with optional live session code/hash) to everyone in the shared clubhouse room.
-}
port sendStationInvite : { stationId : String, sessionCode : String, sessionHash : String } -> Cmd msg


{-| Clear the local player's active live game/competition session when closing a station drawer.
-}
port clearActiveSession : () -> Cmd msg


{-| Ask JS to mount a 3D preview (`<bricks-viewer>` or `brick-frame`) inside `#club-3d-preview-host`.
-}
port mount3dPreview : Encode.Value -> Cmd msg


{-| Send a member moderation action (`mute`, `unmute`, or `kick`).
-}
port moderateVisitor : { targetId : String, action : String } -> Cmd msg


{-| Focus the chat input after the panel opens via shortcut.
-}
port focusChatInput : () -> Cmd msg


{-| Copy text to the user's clipboard.
-}
port copyToClipboard : String -> Cmd msg


{-| Open a URL in a new browser tab.
-}
port openExternalUrl : String -> Cmd msg


{-| Fired when the engine finishes loading or transitioning to a room.
-}
port onRoomChanged : (String -> msg) -> Sub msg


{-| Fired when the engine blocks entry to a login-gated room (e.g. walking into the Jäsentila doorway while signed out).
-}
port onRoomAccessDenied : (String -> msg) -> Sub msg


{-| Fired when the player enters or leaves a station interaction zone.
-}
port onNearbyZoneChanged : (String -> msg) -> Sub msg


{-| Fired when the player activates a station (key press or click arrival).
-}
port onActivateZone : (String -> msg) -> Sub msg


{-| Fired when shared room presence state or visitors change.
-}
port onPresenceChanged : (Decode.Value -> msg) -> Sub msg


{-| Fired when a local or remote chat message should be appended to chat history.
-}
port onChatMessage : (Decode.Value -> msg) -> Sub msg


{-| Fired when another visitor sends a portal station invite.
-}
port onStationInvite : (Decode.Value -> msg) -> Sub msg


{-| Fired when the local visitor is removed from the shared room.
-}
port onKicked : (Decode.Value -> msg) -> Sub msg


{-| Fired when the local visitor is muted or unmuted by a member.
-}
port onModNotice : (Decode.Value -> msg) -> Sub msg


{-| Fired for short transient status toasts from JS (e.g. clipboard copy).
-}
port onToast : (String -> msg) -> Sub msg


{-| Fired when the PocketBase OAuth2/OIDC popup flow completes (empty token on cancel/failure).
-}
port oauthPopupResult : ({ token : String, model : String } -> msg) -> Sub msg


{-| Fired when a signed-in member's cloud avatar profile is loaded from PocketBase.
-}
port onCloudProfileLoaded : (Decode.Value -> msg) -> Sub msg


{-| Fired when a cloud avatar save starts or finishes (`saving`, `cloud`, `local-only`).
-}
port onCloudSaveStatus : (String -> msg) -> Sub msg


{-| Persist the player's currently carried build JSON (or `null`) to `localStorage`.
-}
port saveCarriedBuild : Encode.Value -> Cmd msg


{-| Send the carried build (`{ game, title }` or `null`) to the canvas engine and presence sync.
-}
port setCarriedBuild : Encode.Value -> Cmd msg


{-| Fired when an embedded workbench iframe posts a `brick-club:carry-build` message.
-}
port onBuildCarried : (Decode.Value -> msg) -> Sub msg


{-| Persist the sticky Together auto-join preference (`"auto"` or `"solo"`).
-}
port saveTogetherPref : String -> Cmd msg


{-| Persist the local date (`YYYY-MM-DD`) when the daily Together toolbar tip was shown.
-}
port saveTogetherHintDate : String -> Cmd msg


{-| Fired when the top-level iOS motion-sensor relay state changes (`"prompt"`, `"granted"`, `"denied"`, `"not-needed"`).
-}
port onTiltRelayState : (String -> msg) -> Sub msg


{-| Fired when an embedded game/competition iframe reports an active or ended live session.
-}
port onLiveSessionChanged : (Decode.Value -> msg) -> Sub msg


{-| Fired when the live `planet` community feed finishes loading.
-}
port onCommunityFeedLoaded : (Decode.Value -> msg) -> Sub msg
