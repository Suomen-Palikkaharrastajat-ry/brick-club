module Club.View exposing
    ( ViewActions
    , ViewState
    , view
    )

{-| Top-level view for Kerhotila (`brick-club`): full-screen clubhouse canvas,
frosted top HUD, right-hand co-website iframe drawer, bottom station prompt,
mobile virtual joystick, and Avatar / Directory / Together / Help modals.
-}

import Club.Catalog as Catalog
import Club.I18n as I18n
import Club.Types
    exposing
        ( ActiveDrawer(..)
        , ActiveModal(..)
        , AvatarConfig(..)
        , AvatarTab(..)
        , CarriedBuild
        , CatalogEntry
        , ChatMessage
        , CloudSyncStatus(..)
        , CommunityFeedItem
        , CompanionEntry
        , LiveSession
        , PlayerProfile
        , PresenceStatus(..)
        , PreviewTarget(..)
        , RemoteVisitor
        , RoomId(..)
        , Station
        , StationAction(..)
        , StationCategory
        , StationInvite
        , WokaCatalog
        , WokaParts
        , allCategories
        , allRooms
        , buildGameColor
        , gameStationIdFor
        , roomFromString
        , roomRequiresLogin
        , sharedClubRoom
        )
import DesignTokens.Colors as Brand
import FeatherIcons
import Html exposing (Html, a, button, div, form, h2, h3, iframe, img, input, label, li, p, span, text, ul)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode


{-| Temporary feature flag to disable `brick-frame` (`kehys.palikkaharrastajat.fi`) 3D previews.
-}
brickFrameEnabled : Bool
brickFrameEnabled =
    False


{-| Read-only view snapshot passed from `Main.Model`.
-}
type alias ViewState =
    { coarsePointer : Bool
    , viewportWidth : Int
    , tiltRelayNeedsPrompt : Bool
    , baseUrl : String
    , currentRoom : RoomId
    , nearbyStationId : String
    , drawer : ActiveDrawer
    , modal : ActiveModal
    , avatarTab : AvatarTab
    , profile : PlayerProfile
    , draftProfile : PlayerProfile
    , carriedBuild : Maybe CarriedBuild
    , activeSession : Maybe LiveSession
    , communityFeed : List CommunityFeedItem
    , togetherTipVisible : Bool
    , isMember : Bool
    , memberName : Maybe String
    , cloudSyncStatus : CloudSyncStatus
    , isMuted : Bool
    , kickedUntil : Float
    , nowMs : Float
    , catalog : WokaCatalog
    , presence : PresenceStatus
    , visitors : List RemoteVisitor
    , chatOpen : Bool
    , chatInput : String
    , chatMessages : List ChatMessage
    , activeInvite : Maybe StationInvite
    , toast : Maybe String
    }


{-| UI message callbacks wired in `Main`.
-}
type alias ViewActions msg =
    { onSwitchRoom : RoomId -> msg
    , onOpenStation : Station -> msg
    , onCloseDrawer : msg
    , onToggleDrawerExpand : msg
    , onReloadDrawer : msg
    , onOpenModal : ActiveModal -> msg
    , onCloseModal : msg
    , onZoomIn : msg
    , onZoomOut : msg
    , onWave : msg
    , onTouchMove : Float -> Float -> msg
    , onAvatarTab : AvatarTab -> msg
    , onDraftName : String -> msg
    , onSelectPreset : String -> msg
    , onSelectLayer : String -> String -> msg
    , onSelectCompanion : Maybe String -> msg
    , onSaveProfile : msg
    , onLogin : msg
    , onLogout : msg
    , onJoinSharedClub : msg
    , onLeaveRoom : msg
    , onModerateVisitor : String -> String -> msg
    , onToggleChat : msg
    , onChatInput : String -> msg
    , onSendChat : msg
    , onInviteStation : String -> msg
    , onAcceptInvite : StationInvite -> msg
    , onDismissInvite : msg
    , onTeleportToStation : Station -> msg
    , onChooseTogetherWelcome : Bool -> msg
    , onDismissTogetherTip : msg
    , onDropCarriedBuild : msg
    , onTakeCarriedToGame : msg
    , onOpen3dPreview : PreviewTarget -> msg
    , onBorrowCarriedBuild : CarriedBuild -> msg
    , onJoinVisitorSession : LiveSession -> msg
    , onNoOp : msg
    }


{-| Render the complete clubhouse shell.
-}
view : ViewActions msg -> ViewState -> Html msg
view actions state =
    let
        strings : I18n.Strings
        strings =
            I18n.strings

        isCompact : Bool
        isCompact =
            isCompactViewport state.viewportWidth state.coarsePointer

        drawerOpen : Bool
        drawerOpen =
            case state.drawer of
                NoDrawer ->
                    False

                StationDrawer _ ->
                    True
    in
    div
        [ Attr.style "position" "relative"
        , Attr.style "width" "100%"
        , Attr.style "height" "100dvh"
        , Attr.style "overflow" "hidden"
        , Attr.style "background" Brand.backgroundDark
        , Attr.style "color" Brand.textOnDark
        , Attr.style "display" "flex"
        ]
        [ -- Left / main interactive clubhouse viewport
          div
            [ Attr.style "position" "relative"
            , Attr.style "flex" "1 1 auto"
            , Attr.style "min-width" "0"
            , Attr.style "height" "100%"
            , Attr.style "transition" "width 240ms cubic-bezier(0.4, 0, 0.2, 1)"
            ]
            [ div
                [ Attr.id "club-canvas-host"
                , Attr.style "position" "absolute"
                , Attr.style "inset" "0"
                ]
                []
            , viewTopHud actions state strings isCompact
            , viewTogetherTip actions state strings isCompact
            , viewCarriedPill actions state.carriedBuild strings isCompact
            , viewInviteBanner actions state.activeInvite strings
            , viewBottomPrompt actions state strings isCompact drawerOpen
            , if isCompact && drawerOpen then
                text ""

              else
                viewChatBar actions state strings isCompact
            , if (state.coarsePointer || isCompact) && not drawerOpen && state.modal == NoModal && not state.chatOpen then
                viewVirtualJoystick strings isCompact

              else
                text ""
            , if isCompact then
                text ""

              else
                viewCornerControls actions state strings drawerOpen
            , viewToast state.toast strings
            ]

        -- Right-hand co-website iframe drawer
        , case state.drawer of
            NoDrawer ->
                text ""

            StationDrawer drawerData ->
                viewStationDrawer actions state strings isCompact drawerData.station drawerData.expanded drawerData.reloadNonce drawerData.sessionHash

        -- Modal overlays
        , case state.modal of
            NoModal ->
                text ""

            AvatarModal ->
                viewModalShell actions strings strings.avatarTitle (viewAvatarModal actions state strings)

            DirectoryModal ->
                viewModalShell actions strings strings.directoryTitle (viewDirectoryModal actions state strings)

            TogetherModal ->
                viewModalShell actions strings strings.togetherTitle (viewTogetherModal actions state strings)

            HelpModal ->
                viewModalShell actions strings strings.helpTitle (viewHelpModal strings)

            MembersLoginModal ->
                viewModalShell actions strings strings.membersLoginTitle (viewMembersLoginModal actions strings)

            MobileMenuModal ->
                viewModalShell actions strings strings.mobileMenuTitle (viewMobileMenuModal actions state strings)

            TogetherWelcomeModal ->
                viewModalShell actions strings strings.togetherWelcomeTitle (viewTogetherWelcomeModal actions strings)

            Preview3dModal target ->
                viewModalShell actions strings strings.preview3dTitle (viewPreview3dModal actions state strings target)
        ]


{-| Whether to use the compact (hamburger) layout. The full desktop top bar needs
roughly 960px before it wraps onto two rows, and phones held in landscape
(touch devices up to ~1100px wide) wrap just as much as portrait ones, so those
fall back to the same hamburger menu as portrait.
-}
isCompactViewport : Int -> Bool -> Bool
isCompactViewport viewportWidth coarsePointer =
    viewportWidth < 960 || (coarsePointer && viewportWidth < 1100)


viewTopHud : ViewActions msg -> ViewState -> I18n.Strings -> Bool -> Html msg
viewTopHud actions state strings isCompact =
    let
        visitorCount : Int
        visitorCount =
            List.length state.visitors + 1

        presenceBadge : Html msg
        presenceBadge =
            case state.presence of
                Hosting _ ->
                    pillDot "#22C55E" (String.fromInt visitorCount)

                Joined _ ->
                    pillDot "#38BDF8" (String.fromInt visitorCount)

                Connecting ->
                    pillDot Brand.legoYellow "…"

                _ ->
                    text ""

        tipHighlightStyles : List (Html.Attribute msg)
        tipHighlightStyles =
            if state.togetherTipVisible then
                [ Attr.style "border" ("1.5px solid " ++ Brand.legoYellow)
                , Attr.style "box-shadow" "0 0 0 3px rgba(250, 200, 10, 0.25)"
                ]

            else
                []
    in
    if isCompact then
        div
            [ Attr.attribute "data-top-hud" "mobile"
            , Attr.style "position" "absolute"
            , Attr.style "top" "calc(10px + env(safe-area-inset-top, 0px))"
            , Attr.style "left" "10px"
            , Attr.style "right" "10px"
            , Attr.style "display" "flex"
            , Attr.style "align-items" "center"
            , Attr.style "justify-content" "space-between"
            , Attr.style "gap" "6px"
            , Attr.style "pointer-events" "none"
            , Attr.style "z-index" "20"
            ]
            [ div
                ([ Attr.style "display" "flex"
                 , Attr.style "align-items" "center"
                 , Attr.style "gap" "3px"
                 , Attr.style "pointer-events" "auto"
                 , Attr.style "min-width" "0"
                 , Attr.style "overflow-x" "auto"
                 ]
                    ++ glassBarStyles
                )
                (List.map (viewCompactRoomTab actions state) allRooms)
            , button
                ([ Events.onClick (actions.onOpenModal MobileMenuModal)
                 , Attr.attribute "data-mobile-menu-btn" "true"
                 , Attr.attribute "aria-label" strings.menuBtn
                 , Attr.style "position" "relative"
                 , Attr.style "display" "inline-flex"
                 , Attr.style "align-items" "center"
                 , Attr.style "justify-content" "center"
                 , Attr.style "width" "40px"
                 , Attr.style "height" "40px"
                 , Attr.style "flex-shrink" "0"
                 , Attr.style "border-radius" "12px"
                 , Attr.style "border" "1px solid rgba(255,255,255,0.16)"
                 , Attr.style "background" "rgba(5,19,29,0.84)"
                 , Attr.style "backdrop-filter" "blur(12px)"
                 , Attr.style "color" Brand.textOnDark
                 , Attr.style "cursor" "pointer"
                 , Attr.style "pointer-events" "auto"
                 , Attr.style "box-shadow" "0 8px 24px rgba(0,0,0,0.35)"
                 ]
                    ++ tipHighlightStyles
                )
                [ icon FeatherIcons.menu 18
                , if isConnectedToClub state.presence || state.isMember then
                    span
                        [ Attr.style "position" "absolute"
                        , Attr.style "top" "6px"
                        , Attr.style "right" "6px"
                        , Attr.style "width" "7px"
                        , Attr.style "height" "7px"
                        , Attr.style "border-radius" "9999px"
                        , Attr.style "background"
                            (if isConnectedToClub state.presence then
                                "#22C55E"

                             else
                                Brand.legoYellow
                            )
                        ]
                        []

                  else
                    text ""
                ]
            ]

    else
        div
            [ Attr.attribute "data-top-hud" "desktop"
            , Attr.style "position" "absolute"
            , Attr.style "top" "calc(12px + env(safe-area-inset-top, 0px))"
            , Attr.style "left" "12px"
            , Attr.style "right" "12px"
            , Attr.style "display" "flex"
            , Attr.style "flex-wrap" "wrap"
            , Attr.style "align-items" "center"
            , Attr.style "justify-content" "space-between"
            , Attr.style "gap" "8px"
            , Attr.style "pointer-events" "none"
            , Attr.style "z-index" "20"
            ]
            [ -- Brand + Room Tabs
              div
                ([ Attr.style "display" "flex"
                 , Attr.style "flex-wrap" "wrap"
                 , Attr.style "align-items" "center"
                 , Attr.style "gap" "6px"
                 , Attr.style "pointer-events" "auto"
                 ]
                    ++ glassBarStyles
                )
                [ div
                    [ Attr.style "display" "flex"
                    , Attr.style "align-items" "center"
                    , Attr.style "gap" "8px"
                    , Attr.style "padding" "2px 8px 2px 4px"
                    ]
                    [ img
                        [ Attr.src "./favicon.svg"
                        , Attr.alt ""
                        , Attr.style "width" "26px"
                        , Attr.style "height" "26px"
                        , Attr.style "object-fit" "contain"
                        , Attr.style "flex-shrink" "0"
                        ]
                        []
                    , span
                        [ Attr.style "font-weight" "700"
                        , Attr.style "font-size" "14px"
                        , Attr.style "letter-spacing" "-0.01em"
                        , Attr.style "white-space" "nowrap"
                        ]
                        [ text strings.brandName ]
                    ]
                , div
                    [ Attr.style "display" "flex"
                    , Attr.style "align-items" "center"
                    , Attr.style "gap" "4px"
                    ]
                    (List.map (viewRoomTab actions state) allRooms)
                ]

            -- Right action buttons
            , div
                ([ Attr.style "display" "flex"
                 , Attr.style "flex-wrap" "wrap"
                 , Attr.style "align-items" "center"
                 , Attr.style "gap" "6px"
                 , Attr.style "pointer-events" "auto"
                 ]
                    ++ glassBarStyles
                )
                [ hudButton (actions.onOpenModal DirectoryModal) False [ icon FeatherIcons.grid 15, text strings.directoryBtn ]
                , button
                    ([ Events.onClick (actions.onOpenModal TogetherModal)
                     , Attr.attribute "data-together-btn" "true"
                     , Attr.style "display" "inline-flex"
                     , Attr.style "align-items" "center"
                     , Attr.style "gap" "6px"
                     , Attr.style "padding" "6px 11px"
                     , Attr.style "border-radius" "9px"
                     , Attr.style "border" "0"
                     , Attr.style "background" "rgba(255,255,255,0.08)"
                     , Attr.style "color" Brand.textOnDark
                     , Attr.style "font-weight" "600"
                     , Attr.style "font-size" "13px"
                     , Attr.style "cursor" "pointer"
                     , Attr.style "white-space" "nowrap"
                     ]
                        ++ tipHighlightStyles
                    )
                    [ icon FeatherIcons.users 15, text strings.togetherBtn, presenceBadge ]
                , case state.memberName of
                    Just mName ->
                        button
                            [ Events.onClick (actions.onOpenModal AvatarModal)
                            , Attr.attribute "data-member-pill" "true"
                            , Attr.style "display" "inline-flex"
                            , Attr.style "align-items" "center"
                            , Attr.style "gap" "6px"
                            , Attr.style "padding" "6px 11px"
                            , Attr.style "border-radius" "9999px"
                            , Attr.style "border" ("1px solid " ++ Brand.legoYellow)
                            , Attr.style "background" "rgba(250, 200, 10, 0.16)"
                            , Attr.style "color" Brand.textOnDark
                            , Attr.style "font-weight" "700"
                            , Attr.style "font-size" "13px"
                            , Attr.style "cursor" "pointer"
                            , Attr.style "white-space" "nowrap"
                            ]
                            [ span [ Attr.style "color" Brand.legoYellow ] [ text "★" ]
                            , text mName
                            ]

                    Nothing ->
                        hudButton (actions.onOpenModal AvatarModal)
                            False
                            [ icon FeatherIcons.smile 15
                            , text state.profile.name
                            ]
                , if state.isMember then
                    hudButton actions.onLogout False [ icon FeatherIcons.logOut 14, text strings.logoutBtn ]

                  else
                    hudButton actions.onLogin False [ icon FeatherIcons.logIn 14, text strings.loginBtn ]
                , hudIconButton (actions.onOpenModal HelpModal) strings.helpBtn (icon FeatherIcons.helpCircle 16)
                ]
            ]


viewCompactRoomTab : ViewActions msg -> ViewState -> RoomId -> Html msg
viewCompactRoomTab actions state room =
    let
        isActive : Bool
        isActive =
            state.currentRoom == room

        isLocked : Bool
        isLocked =
            roomRequiresLogin room && not state.isMember
    in
    button
        [ Events.onClick (actions.onSwitchRoom room)
        , Attr.style "display" "inline-flex"
        , Attr.style "align-items" "center"
        , Attr.style "gap" "4px"
        , Attr.style "padding" "5px 9px"
        , Attr.style "border-radius" "8px"
        , Attr.style "border" "0"
        , Attr.style "background"
            (if isActive then
                Brand.legoYellow

             else
                "rgba(255,255,255,0.08)"
            )
        , Attr.style "color"
            (if isActive then
                Brand.legoBlack

             else
                Brand.textOnDark
            )
        , Attr.style "font-weight" "700"
        , Attr.style "font-size" "12px"
        , Attr.style "cursor" "pointer"
        , Attr.style "white-space" "nowrap"
        ]
        (if isLocked then
            [ icon FeatherIcons.lock 11, text (I18n.roomName room) ]

         else
            [ text (I18n.roomName room) ]
        )


viewTogetherTip : ViewActions msg -> ViewState -> I18n.Strings -> Bool -> Html msg
viewTogetherTip actions state strings isCompact =
    if not state.togetherTipVisible then
        text ""

    else
        let
            tipCopy : String
            tipCopy =
                case state.presence of
                    Hosting _ ->
                        strings.togetherTipConnected

                    Joined _ ->
                        strings.togetherTipConnected

                    Connecting ->
                        strings.togetherTipConnected

                    _ ->
                        strings.togetherTipSolo
        in
        div
            [ Attr.attribute "role" "status"
            , Attr.attribute "data-together-tip" "true"
            , Attr.style "position" "absolute"
            , Attr.style "top"
                (if isCompact then
                    "calc(58px + env(safe-area-inset-top, 0px))"

                 else
                    "calc(62px + env(safe-area-inset-top, 0px))"
                )
            , Attr.style "right"
                (if isCompact then
                    "10px"

                 else
                    "16px"
                )
            , Attr.style "max-width" "min(300px, calc(100vw - 24px))"
            , Attr.style "display" "flex"
            , Attr.style "align-items" "center"
            , Attr.style "gap" "8px"
            , Attr.style "padding" "8px 10px 8px 12px"
            , Attr.style "border-radius" "12px"
            , Attr.style "background" "rgba(5, 19, 29, 0.96)"
            , Attr.style "backdrop-filter" "blur(12px)"
            , Attr.style "border" ("1.5px solid " ++ Brand.legoYellow)
            , Attr.style "box-shadow" "0 10px 28px rgba(0,0,0,0.45)"
            , Attr.style "color" Brand.textOnDark
            , Attr.style "font-size" "12px"
            , Attr.style "font-weight" "600"
            , Attr.style "z-index" "28"
            , Attr.style "pointer-events" "auto"
            ]
            [ span [ Attr.style "color" Brand.legoYellow, Attr.style "display" "inline-flex", Attr.style "flex-shrink" "0" ]
                [ icon FeatherIcons.users 14 ]
            , span [ Attr.style "line-height" "1.35" ] [ text tipCopy ]
            , button
                [ Events.onClick actions.onDismissTogetherTip
                , Attr.attribute "data-together-tip-close" "true"
                , Attr.attribute "aria-label" strings.closeLabel
                , Attr.style "display" "inline-flex"
                , Attr.style "align-items" "center"
                , Attr.style "justify-content" "center"
                , Attr.style "width" "24px"
                , Attr.style "height" "24px"
                , Attr.style "flex-shrink" "0"
                , Attr.style "border-radius" "7px"
                , Attr.style "border" "0"
                , Attr.style "background" "rgba(255,255,255,0.10)"
                , Attr.style "color" Brand.textOnDark
                , Attr.style "cursor" "pointer"
                ]
                [ icon FeatherIcons.x 13 ]
            ]


viewCarriedPill : ViewActions msg -> Maybe CarriedBuild -> I18n.Strings -> Bool -> Html msg
viewCarriedPill actions maybeCarried strings isCompact =
    case maybeCarried of
        Nothing ->
            text ""

        Just carried ->
            let
                accent : String
                accent =
                    buildGameColor carried.game

                labelText : String
                labelText =
                    if String.isEmpty carried.title then
                        strings.carriedLabel

                    else
                        strings.carriedLabel ++ ": " ++ carried.title
            in
            div
                [ Attr.attribute "data-carried-pill" "true"
                , Attr.style "position" "absolute"
                , Attr.style "top"
                    (if isCompact then
                        "calc(58px + env(safe-area-inset-top, 0px))"

                     else
                        "calc(68px + env(safe-area-inset-top, 0px))"
                    )
                , Attr.style "left" "50%"
                , Attr.style "transform" "translateX(-50%)"
                , Attr.style "display" "flex"
                , Attr.style "align-items" "center"
                , Attr.style "gap" "8px"
                , Attr.style "max-width" "calc(100vw - 24px)"
                , Attr.style "padding" "6px 8px 6px 12px"
                , Attr.style "border-radius" "9999px"
                , Attr.style "background" "rgba(5, 19, 29, 0.92)"
                , Attr.style "backdrop-filter" "blur(12px)"
                , Attr.style "border" ("1.5px solid " ++ accent)
                , Attr.style "box-shadow" "0 10px 26px rgba(0,0,0,0.45)"
                , Attr.style "z-index" "25"
                , Attr.style "pointer-events" "auto"
                ]
                [ span
                    [ Attr.style "width" "10px"
                    , Attr.style "height" "10px"
                    , Attr.style "border-radius" "3px"
                    , Attr.style "background" accent
                    , Attr.style "flex-shrink" "0"
                    ]
                    []
                , span
                    [ Attr.style "font-size" "12px"
                    , Attr.style "font-weight" "700"
                    , Attr.style "white-space" "nowrap"
                    , Attr.style "overflow" "hidden"
                    , Attr.style "text-overflow" "ellipsis"
                    , Attr.style "max-width" "180px"
                    ]
                    [ text labelText ]
                , if brickFrameEnabled then
                    button
                        [ Events.onClick (actions.onOpen3dPreview (PreviewCarriedBuild carried))
                        , Attr.attribute "data-carried-3d-btn" "true"
                        , Attr.style "padding" "4px 9px"
                        , Attr.style "border-radius" "9999px"
                        , Attr.style "border" "1px solid rgba(255,255,255,0.28)"
                        , Attr.style "background" "rgba(255,255,255,0.10)"
                        , Attr.style "color" Brand.textOnDark
                        , Attr.style "font-weight" "700"
                        , Attr.style "font-size" "11px"
                        , Attr.style "cursor" "pointer"
                        , Attr.style "white-space" "nowrap"
                        ]
                        [ text strings.preview3dBtn ]

                  else
                    text ""
                , button
                    ([ Events.onClick actions.onTakeCarriedToGame
                     , Attr.attribute "data-carried-go-btn" "true"
                     , Attr.style "padding" "4px 10px"
                     , Attr.style "border-radius" "9999px"
                     , Attr.style "border" "0"
                     , Attr.style "background" Brand.legoYellow
                     , Attr.style "color" Brand.legoBlack
                     , Attr.style "font-weight" "700"
                     , Attr.style "font-size" "11px"
                     , Attr.style "cursor" "pointer"
                     , Attr.style "white-space" "nowrap"
                     ]
                        ++ tiltTriggerAttrs (gameStationIdFor carried.game)
                    )
                    [ text strings.takeToGameBtn ]
                , hudIconButton actions.onDropCarriedBuild strings.dropCarriedBtn (icon FeatherIcons.x 13)
                ]


viewRoomTab : ViewActions msg -> ViewState -> RoomId -> Html msg
viewRoomTab actions state room =
    let
        isActive : Bool
        isActive =
            state.currentRoom == room

        isLocked : Bool
        isLocked =
            roomRequiresLogin room && not state.isMember

        tabContent : List (Html msg)
        tabContent =
            if isLocked then
                [ icon FeatherIcons.lock 13, text (I18n.roomName room) ]

            else
                [ text (I18n.roomName room) ]
    in
    hudButton (actions.onSwitchRoom room) isActive tabContent


viewBottomPrompt : ViewActions msg -> ViewState -> I18n.Strings -> Bool -> Bool -> Html msg
viewBottomPrompt actions state strings isCompact drawerOpen =
    case Catalog.findStation state.nearbyStationId of
        Nothing ->
            text ""

        Just station ->
            let
                joystickVisible : Bool
                joystickVisible =
                    (state.coarsePointer || isCompact)
                        && not drawerOpen
                        && state.modal
                        == NoModal
                        && not state.chatOpen

                bottomOffset : String
                bottomOffset =
                    if isCompact && joystickVisible then
                        "126px"

                    else
                        "22px"
            in
            div
                [ Attr.style "position" "absolute"
                , Attr.style "bottom" bottomOffset
                , Attr.style "left" "50%"
                , Attr.style "transform" "translateX(-50%)"
                , Attr.style "z-index" "20"
                , Attr.style "pointer-events" "auto"
                ]
                [ button
                    ([ Events.onClick (actions.onOpenStation station)
                     , Attr.style "display" "flex"
                     , Attr.style "align-items" "center"
                     , Attr.style "gap" "10px"
                     , Attr.style "padding" "10px 18px"
                     , Attr.style "border-radius" "9999px"
                     , Attr.style "border" ("2px solid " ++ station.accentColor)
                     , Attr.style "background" "rgba(5, 19, 29, 0.90)"
                     , Attr.style "backdrop-filter" "blur(12px)"
                     , Attr.style "color" Brand.textOnDark
                     , Attr.style "font-weight" "700"
                     , Attr.style "font-size" "14px"
                     , Attr.style "cursor" "pointer"
                     , Attr.style "box-shadow" "0 10px 28px rgba(0, 0, 0, 0.45)"
                     , Attr.style "white-space" "nowrap"
                     ]
                        ++ tiltTriggerAttrs station.id
                    )
                    [ span
                        [ Attr.style "padding" "2px 7px"
                        , Attr.style "border-radius" "6px"
                        , Attr.style "background" station.accentColor
                        , Attr.style "color" (contrastText station.accentColor)
                        , Attr.style "font-size" "12px"
                        , Attr.style "font-weight" "800"
                        ]
                        [ text "E" ]
                    , text (strings.openPrompt ++ ": " ++ I18n.stationTitle station.id)
                    , icon FeatherIcons.externalLink 15
                    ]
                ]


isConnectedToClub : PresenceStatus -> Bool
isConnectedToClub status =
    case status of
        Hosting _ ->
            True

        Joined _ ->
            True

        _ ->
            False


viewInviteBanner : ViewActions msg -> Maybe StationInvite -> I18n.Strings -> Html msg
viewInviteBanner actions maybeInvite strings =
    case maybeInvite of
        Nothing ->
            text ""

        Just invite ->
            let
                stationLabel : String
                stationLabel =
                    if String.isEmpty invite.sessionCode then
                        I18n.stationTitle invite.stationId

                    else
                        I18n.stationTitle invite.stationId ++ " (" ++ invite.sessionCode ++ ")"
            in
            div
                [ Attr.attribute "role" "status"
                , Attr.attribute "data-invite-banner" "true"
                , Attr.style "position" "absolute"
                , Attr.style "top" "calc(68px + env(safe-area-inset-top, 0px))"
                , Attr.style "left" "50%"
                , Attr.style "transform" "translateX(-50%)"
                , Attr.style "display" "flex"
                , Attr.style "align-items" "center"
                , Attr.style "gap" "10px"
                , Attr.style "max-width" "min(560px, calc(100vw - 28px))"
                , Attr.style "padding" "8px 12px"
                , Attr.style "border-radius" "14px"
                , Attr.style "background" "rgba(5, 19, 29, 0.94)"
                , Attr.style "backdrop-filter" "blur(12px)"
                , Attr.style "border" ("1.5px solid " ++ Brand.legoYellow)
                , Attr.style "box-shadow" "0 12px 30px rgba(0, 0, 0, 0.45)"
                , Attr.style "z-index" "30"
                , Attr.style "pointer-events" "auto"
                ]
                [ icon FeatherIcons.send 15
                , span
                    [ Attr.style "font-size" "13px"
                    , Attr.style "font-weight" "600"
                    , Attr.style "color" Brand.textOnDark
                    ]
                    [ text (invite.fromName ++ strings.inviteBannerSuffix ++ stationLabel) ]
                , button
                    ([ Events.onClick (actions.onAcceptInvite invite)
                     , Attr.style "padding" "5px 12px"
                     , Attr.style "border-radius" "8px"
                     , Attr.style "border" "0"
                     , Attr.style "background" Brand.legoYellow
                     , Attr.style "color" Brand.legoBlack
                     , Attr.style "font-weight" "700"
                     , Attr.style "font-size" "12px"
                     , Attr.style "cursor" "pointer"
                     , Attr.style "white-space" "nowrap"
                     ]
                        ++ tiltTriggerAttrs invite.stationId
                    )
                    [ text strings.inviteOpenBtn ]
                , hudIconButton actions.onDismissInvite strings.inviteDismissBtn (icon FeatherIcons.x 14)
                ]


viewChatBar : ViewActions msg -> ViewState -> I18n.Strings -> Bool -> Html msg
viewChatBar actions state strings isCompact =
    let
        msgCount : Int
        msgCount =
            List.length state.chatMessages
    in
    div
        [ Attr.style "position" "absolute"
        , Attr.style "left"
            (if isCompact then
                "12px"

             else
                "14px"
            )
        , Attr.style "bottom"
            (if isCompact then
                "12px"

             else
                "14px"
            )
        , Attr.style "z-index" "22"
        , Attr.style "pointer-events" "auto"
        ]
        [ if not state.chatOpen then
            if isCompact then
                button
                    [ Attr.id "club-chat-toggle"
                    , Attr.attribute "aria-label" strings.chatToggleLabel
                    , Events.onClick actions.onToggleChat
                    , Attr.style "position" "relative"
                    , Attr.style "display" "inline-flex"
                    , Attr.style "align-items" "center"
                    , Attr.style "justify-content" "center"
                    , Attr.style "width" "40px"
                    , Attr.style "height" "40px"
                    , Attr.style "border-radius" "9999px"
                    , Attr.style "background" "rgba(5,19,29,0.84)"
                    , Attr.style "backdrop-filter" "blur(12px)"
                    , Attr.style "border" "1px solid rgba(255,255,255,0.18)"
                    , Attr.style "box-shadow" "0 8px 24px rgba(0,0,0,0.35)"
                    , Attr.style "color" Brand.textOnDark
                    , Attr.style "cursor" "pointer"
                    ]
                    [ icon FeatherIcons.messageSquare 17
                    , if msgCount > 0 then
                        span
                            [ Attr.style "position" "absolute"
                            , Attr.style "top" "-2px"
                            , Attr.style "right" "-2px"
                            , Attr.style "min-width" "16px"
                            , Attr.style "height" "16px"
                            , Attr.style "padding" "0 4px"
                            , Attr.style "display" "inline-flex"
                            , Attr.style "align-items" "center"
                            , Attr.style "justify-content" "center"
                            , Attr.style "border-radius" "9999px"
                            , Attr.style "background" Brand.legoYellow
                            , Attr.style "color" Brand.legoBlack
                            , Attr.style "font-size" "10px"
                            , Attr.style "font-weight" "800"
                            ]
                            [ text (String.fromInt msgCount) ]

                      else
                        text ""
                    ]

            else
                button
                    [ Attr.id "club-chat-toggle"
                    , Events.onClick actions.onToggleChat
                    , Attr.style "display" "inline-flex"
                    , Attr.style "align-items" "center"
                    , Attr.style "gap" "8px"
                    , Attr.style "padding" "8px 14px"
                    , Attr.style "border-radius" "14px"
                    , Attr.style "background" "rgba(5,19,29,0.82)"
                    , Attr.style "backdrop-filter" "blur(12px)"
                    , Attr.style "border" "1px solid rgba(255,255,255,0.16)"
                    , Attr.style "box-shadow" "0 8px 24px rgba(0,0,0,0.35)"
                    , Attr.style "color" Brand.textOnDark
                    , Attr.style "font-size" "13px"
                    , Attr.style "font-weight" "600"
                    , Attr.style "cursor" "pointer"
                    ]
                    [ icon FeatherIcons.messageSquare 15
                    , text strings.chatToggleLabel
                    , if msgCount > 0 then
                        span
                            [ Attr.style "padding" "1px 6px"
                            , Attr.style "border-radius" "9999px"
                            , Attr.style "background" Brand.legoYellow
                            , Attr.style "color" Brand.legoBlack
                            , Attr.style "font-size" "11px"
                            , Attr.style "font-weight" "800"
                            ]
                            [ text (String.fromInt msgCount) ]

                      else
                        text ""
                    ]

          else
            div
                [ Attr.id "club-chat-panel"
                , Attr.style "width" "min(330px, calc(100vw - 28px))"
                , Attr.style "display" "flex"
                , Attr.style "flex-direction" "column"
                , Attr.style "gap" "8px"
                , Attr.style "padding" "10px"
                , Attr.style "border-radius" "14px"
                , Attr.style "background" "rgba(5,19,29,0.88)"
                , Attr.style "backdrop-filter" "blur(14px)"
                , Attr.style "border" "1px solid rgba(255,255,255,0.16)"
                , Attr.style "box-shadow" "0 12px 32px rgba(0,0,0,0.45)"
                ]
                [ div
                    [ Attr.style "display" "flex"
                    , Attr.style "align-items" "center"
                    , Attr.style "justify-content" "space-between"
                    , Attr.style "gap" "8px"
                    ]
                    [ span
                        [ Attr.style "display" "inline-flex"
                        , Attr.style "align-items" "center"
                        , Attr.style "gap" "6px"
                        , Attr.style "font-size" "13px"
                        , Attr.style "font-weight" "700"
                        ]
                        [ icon FeatherIcons.messageSquare 14, text strings.chatToggleLabel ]
                    , hudIconButton actions.onToggleChat strings.chatCloseLabel (icon FeatherIcons.chevronDown 16)
                    ]
                , div
                    [ Attr.id "club-chat-log"
                    , Attr.class "club-scrollbar"
                    , Attr.style "display" "flex"
                    , Attr.style "flex-direction" "column"
                    , Attr.style "gap" "5px"
                    , Attr.style "max-height" "160px"
                    , Attr.style "overflow-y" "auto"
                    , Attr.style "padding-right" "2px"
                    ]
                    (if List.isEmpty state.chatMessages then
                        [ p
                            [ Attr.style "margin" "0"
                            , Attr.style "font-size" "12px"
                            , Attr.style "color" "#94A3B8"
                            ]
                            [ text strings.chatEmptyHint ]
                        ]

                     else
                        List.map viewChatRow state.chatMessages
                    )
                , if state.isMuted then
                    div
                        [ Attr.style "font-size" "12px"
                        , Attr.style "color" "#FCA5A5"
                        , Attr.style "font-weight" "600"
                        ]
                        [ text strings.chatMutedHint ]

                  else
                    text ""
                , form
                    [ Events.onSubmit actions.onSendChat
                    , Attr.style "display" "flex"
                    , Attr.style "gap" "6px"
                    ]
                    [ input
                        [ Attr.id "club-chat-input"
                        , Attr.type_ "text"
                        , Attr.value state.chatInput
                        , Attr.placeholder strings.chatPlaceholder
                        , Attr.maxlength 140
                        , Attr.disabled state.isMuted
                        , Events.onInput actions.onChatInput
                        , Attr.style "flex" "1 1 auto"
                        , Attr.style "min-width" "0"
                        , Attr.style "padding" "7px 10px"
                        , Attr.style "border-radius" "9px"
                        , Attr.style "border" "1px solid rgba(255,255,255,0.2)"
                        , Attr.style "background" "rgba(15, 23, 42, 0.85)"
                        , Attr.style "color" Brand.textOnDark
                        , Attr.style "font-size"
                            (if isCompact then
                                "16px"

                             else
                                "13px"
                            )
                        ]
                        []
                    , button
                        [ Attr.type_ "submit"
                        , Attr.disabled state.isMuted
                        , Attr.style "padding" "7px 12px"
                        , Attr.style "border-radius" "9px"
                        , Attr.style "border" "0"
                        , Attr.style "background"
                            (if state.isMuted then
                                "rgba(255,255,255,0.16)"

                             else
                                Brand.legoYellow
                            )
                        , Attr.style "color"
                            (if state.isMuted then
                                "#94A3B8"

                             else
                                Brand.legoBlack
                            )
                        , Attr.style "font-weight" "700"
                        , Attr.style "font-size" "12px"
                        , Attr.style "cursor"
                            (if state.isMuted then
                                "not-allowed"

                             else
                                "pointer"
                            )
                        , Attr.style "white-space" "nowrap"
                        ]
                        [ text strings.chatSendBtn ]
                    ]
                ]
        ]


viewChatRow : ChatMessage -> Html msg
viewChatRow msg =
    div
        [ Attr.style "font-size" "12px"
        , Attr.style "line-height" "1.35"
        , Attr.style "color" "#E2E8F0"
        , Attr.style "word-break" "break-word"
        ]
        [ if msg.isMember then
            span [ Attr.style "color" Brand.legoYellow, Attr.style "font-weight" "700" ] [ text "★ " ]

          else
            text ""
        , span [ Attr.style "font-weight" "700", Attr.style "color" "#FFFFFF" ] [ text (msg.name ++ ": ") ]
        , text msg.text
        ]


viewVirtualJoystick : I18n.Strings -> Bool -> Html msg
viewVirtualJoystick strings isCompact =
    let
        bottomOffset : String
        bottomOffset =
            if isCompact then
                "18px"

            else
                "66px"

        tick : String -> String -> String -> String -> Html msg
        tick topVal leftVal widthVal heightVal =
            span
                [ Attr.style "position" "absolute"
                , Attr.style "top" topVal
                , Attr.style "left" leftVal
                , Attr.style "width" widthVal
                , Attr.style "height" heightVal
                , Attr.style "border-radius" "9999px"
                , Attr.style "background" "rgba(255,255,255,0.28)"
                , Attr.style "pointer-events" "none"
                ]
                []
    in
    div
        [ Attr.attribute "data-club-joystick" "true"
        , Attr.attribute "role" "application"
        , Attr.attribute "aria-label" strings.joystickLabel
        , Attr.style "position" "absolute"
        , Attr.style "right" "18px"
        , Attr.style "bottom" bottomOffset
        , Attr.style "width" "96px"
        , Attr.style "height" "96px"
        , Attr.style "border-radius" "9999px"
        , Attr.style "background" "rgba(5, 19, 29, 0.46)"
        , Attr.style "backdrop-filter" "blur(10px)"
        , Attr.style "border" "2px solid rgba(255, 255, 255, 0.26)"
        , Attr.style "box-shadow" "0 10px 26px rgba(0, 0, 0, 0.35)"
        , Attr.style "display" "flex"
        , Attr.style "align-items" "center"
        , Attr.style "justify-content" "center"
        , Attr.style "z-index" "21"
        , Attr.style "touch-action" "none"
        , Attr.style "user-select" "none"
        , Attr.style "-webkit-user-select" "none"
        , Attr.style "pointer-events" "auto"
        ]
        [ div
            [ Attr.style "position" "absolute"
            , Attr.style "width" "56px"
            , Attr.style "height" "56px"
            , Attr.style "border-radius" "9999px"
            , Attr.style "border" "1px dashed rgba(255,255,255,0.18)"
            , Attr.style "pointer-events" "none"
            ]
            []
        , tick "8px" "calc(50% - 2px)" "4px" "6px"
        , tick "calc(100% - 14px)" "calc(50% - 2px)" "4px" "6px"
        , tick "calc(50% - 2px)" "8px" "6px" "4px"
        , tick "calc(50% - 2px)" "calc(100% - 14px)" "6px" "4px"
        , div
            [ Attr.attribute "data-club-joystick-knob" "true"
            , Attr.style "width" "38px"
            , Attr.style "height" "38px"
            , Attr.style "border-radius" "9999px"
            , Attr.style "background" "rgba(255, 255, 255, 0.78)"
            , Attr.style "border" ("2px solid " ++ Brand.legoYellow)
            , Attr.style "box-shadow" "0 4px 12px rgba(0, 0, 0, 0.35)"
            , Attr.style "pointer-events" "none"
            , Attr.style "will-change" "transform"
            ]
            []
        ]


viewCornerControls : ViewActions msg -> ViewState -> I18n.Strings -> Bool -> Html msg
viewCornerControls actions _ strings _ =
    div
        ([ Attr.style "position" "absolute"
         , Attr.style "right" "14px"
         , Attr.style "bottom" "14px"
         , Attr.style "display" "flex"
         , Attr.style "align-items" "center"
         , Attr.style "gap" "6px"
         , Attr.style "z-index" "18"
         , Attr.style "pointer-events" "auto"
         ]
            ++ glassBarStyles
        )
        [ hudIconButton actions.onWave strings.waveBtn (icon FeatherIcons.messageCircle 15)
        , hudIconButton actions.onZoomOut strings.zoomOut (icon FeatherIcons.minus 15)
        , hudIconButton actions.onZoomIn strings.zoomIn (icon FeatherIcons.plus 15)
        ]


viewStationDrawer : ViewActions msg -> ViewState -> I18n.Strings -> Bool -> Station -> Bool -> Int -> Maybe String -> Html msg
viewStationDrawer actions state strings isCompact station expanded reloadNonce sessionHash =
    let
        fullScreenDrawer : Bool
        fullScreenDrawer =
            isCompact || state.coarsePointer

        widthCss : String
        widthCss =
            if fullScreenDrawer then
                "100%"

            else if expanded then
                "min(85vw, 1280px)"

            else
                "min(48vw, 720px)"

        launchUrl : String
        launchUrl =
            Catalog.stationLaunchUrlWithContext
                { carriedBuild = state.carriedBuild
                , visitorName = state.profile.name
                , sessionHash = sessionHash
                }
                station

        hasCarriedInjected : Bool
        hasCarriedInjected =
            String.contains "b/" launchUrl

        matchingLiveSession : Maybe LiveSession
        matchingLiveSession =
            state.activeSession
                |> Maybe.andThen
                    (\sess ->
                        if sess.stationId == station.id then
                            Just sess

                        else
                            Nothing
                    )

        iframeSrc : String
        iframeSrc =
            if reloadNonce > 0 then
                let
                    sep : String
                    sep =
                        if String.contains "?" launchUrl then
                            "&"

                        else
                            "?"
                in
                if String.contains "#" launchUrl then
                    String.replace "#" (sep ++ "_r=" ++ String.fromInt reloadNonce ++ "#") launchUrl

                else
                    launchUrl ++ sep ++ "_r=" ++ String.fromInt reloadNonce

            else
                launchUrl
    in
    div
        [ Attr.attribute "role" "dialog"
        , Attr.attribute "aria-label" (I18n.stationTitle station.id)
        , Attr.style "position"
            (if fullScreenDrawer then
                "absolute"

             else
                "relative"
            )
        , Attr.style "inset"
            (if fullScreenDrawer then
                "0"

             else
                "auto"
            )
        , Attr.style "width" widthCss
        , Attr.style "height" "100%"
        , Attr.style "display" "flex"
        , Attr.style "flex-direction" "column"
        , Attr.style "background" "#0B1622"
        , Attr.style "border-left" ("2px solid " ++ station.accentColor)
        , Attr.style "z-index" "35"
        , Attr.style "flex-shrink" "0"
        ]
        [ -- Drawer header
          div
            [ Attr.style "display" "flex"
            , Attr.style "align-items" "center"
            , Attr.style "justify-content" "space-between"
            , Attr.style "gap" "8px"
            , Attr.style "padding"
                (if fullScreenDrawer then
                    "8px 10px"

                 else
                    "10px 12px"
                )
            , Attr.style "background" Brand.backgroundDark
            , Attr.style "border-bottom" "1px solid rgba(255,255,255,0.12)"
            ]
            [ div
                [ Attr.style "display" "flex"
                , Attr.style "align-items" "center"
                , Attr.style "gap" "8px"
                , Attr.style "min-width" "0"
                ]
                [ span
                    [ Attr.style "width" "11px"
                    , Attr.style "height" "11px"
                    , Attr.style "border-radius" "9999px"
                    , Attr.style "background" station.accentColor
                    , Attr.style "flex-shrink" "0"
                    ]
                    []
                , div [ Attr.style "min-width" "0" ]
                    [ div
                        [ Attr.style "display" "flex"
                        , Attr.style "align-items" "center"
                        , Attr.style "gap" "8px"
                        , Attr.style "min-width" "0"
                        ]
                        [ span
                            [ Attr.style "font-weight" "700"
                            , Attr.style "font-size" "14px"
                            , Attr.style "white-space" "nowrap"
                            , Attr.style "overflow" "hidden"
                            , Attr.style "text-overflow" "ellipsis"
                            ]
                            [ text (I18n.stationTitle station.id) ]
                        , case matchingLiveSession of
                            Just live ->
                                span
                                    [ Attr.attribute "data-live-session-badge" "true"
                                    , Attr.style "padding" "2px 7px"
                                    , Attr.style "border-radius" "9999px"
                                    , Attr.style "background" "rgba(34, 197, 94, 0.18)"
                                    , Attr.style "border" "1px solid rgba(74, 222, 128, 0.65)"
                                    , Attr.style "color" "#86EFAC"
                                    , Attr.style "font-size" "10px"
                                    , Attr.style "font-weight" "700"
                                    , Attr.style "white-space" "nowrap"
                                    ]
                                    [ text ("● " ++ strings.liveSessionPrefix ++ live.code) ]

                            Nothing ->
                                text ""
                        , if hasCarriedInjected && not fullScreenDrawer then
                            span
                                [ Attr.style "padding" "2px 7px"
                                , Attr.style "border-radius" "9999px"
                                , Attr.style "background" "rgba(250, 200, 10, 0.16)"
                                , Attr.style "border" ("1px solid " ++ Brand.legoYellow)
                                , Attr.style "color" Brand.legoYellow
                                , Attr.style "font-size" "10px"
                                , Attr.style "font-weight" "700"
                                , Attr.style "white-space" "nowrap"
                                ]
                                [ text strings.carriedLoadedBadge ]

                          else
                            text ""
                        ]
                    , if fullScreenDrawer then
                        text ""

                      else
                        div
                            [ Attr.style "font-size" "12px"
                            , Attr.style "color" "#94A3B8"
                            , Attr.style "white-space" "nowrap"
                            , Attr.style "overflow" "hidden"
                            , Attr.style "text-overflow" "ellipsis"
                            ]
                            [ text (I18n.stationDescription station.id) ]
                    ]
                ]
            , div
                [ Attr.style "display" "flex"
                , Attr.style "align-items" "center"
                , Attr.style "gap" "6px"
                , Attr.style "flex-shrink" "0"
                ]
                [ if state.tiltRelayNeedsPrompt && isTiltStationId station.id then
                    button
                        [ Attr.type_ "button"
                        , Attr.attribute "data-tilt-permission-trigger" "true"
                        , Attr.attribute "aria-label" strings.enableTiltBtn
                        , Attr.style "display" "inline-flex"
                        , Attr.style "align-items" "center"
                        , Attr.style "gap" "5px"
                        , Attr.style "padding" "6px 10px"
                        , Attr.style "border-radius" "8px"
                        , Attr.style "border" "1px solid rgba(250,200,10,0.65)"
                        , Attr.style "background" "rgba(250,200,10,0.20)"
                        , Attr.style "color" Brand.legoYellow
                        , Attr.style "font-weight" "700"
                        , Attr.style "font-size" "12px"
                        , Attr.style "cursor" "pointer"
                        , Attr.style "white-space" "nowrap"
                        ]
                        [ icon FeatherIcons.smartphone 14
                        , text
                            (if fullScreenDrawer then
                                strings.enableTiltShort

                             else
                                strings.enableTiltBtn
                            )
                        ]

                  else
                    text ""
                , if isConnectedToClub state.presence && not state.isMuted then
                    if fullScreenDrawer then
                        hudIconButton (actions.onInviteStation station.id) strings.inviteOthersBtn (icon FeatherIcons.send 15)

                    else
                        button
                            [ Events.onClick (actions.onInviteStation station.id)
                            , Attr.attribute "data-invite-station-btn" "true"
                            , Attr.style "display" "inline-flex"
                            , Attr.style "align-items" "center"
                            , Attr.style "gap" "5px"
                            , Attr.style "padding" "6px 10px"
                            , Attr.style "border-radius" "8px"
                            , Attr.style "border" "1px solid rgba(250,200,10,0.45)"
                            , Attr.style "background" "rgba(250,200,10,0.14)"
                            , Attr.style "color" Brand.legoYellow
                            , Attr.style "font-weight" "700"
                            , Attr.style "font-size" "12px"
                            , Attr.style "cursor" "pointer"
                            , Attr.style "white-space" "nowrap"
                            ]
                            [ icon FeatherIcons.send 13, text strings.inviteOthersBtn ]

                  else
                    text ""
                , if not fullScreenDrawer then
                    hudIconButton actions.onToggleDrawerExpand
                        (if expanded then
                            strings.restoreDrawer

                         else
                            strings.expandDrawer
                        )
                        (icon
                            (if expanded then
                                FeatherIcons.minimize2

                             else
                                FeatherIcons.maximize2
                            )
                            15
                        )

                  else
                    text ""
                , div
                    [ Attr.style "display" "flex"
                    , Attr.style "align-items" "center"
                    , Attr.style "gap" "12px"
                    , Attr.style "flex-shrink" "0"
                    ]
                    [ hudIconButton actions.onReloadDrawer strings.reloadDrawer (icon FeatherIcons.refreshCw 15)
                    , a
                        [ Attr.href launchUrl
                        , Attr.target "_blank"
                        , Attr.rel "noopener noreferrer"
                        , Attr.attribute "aria-label" strings.openInNewTab
                        , Attr.style "display" "inline-flex"
                        , Attr.style "align-items" "center"
                        , Attr.style "gap" "5px"
                        , Attr.style "padding"
                            (if fullScreenDrawer then
                                "6px 8px"

                             else
                                "6px 10px"
                            )
                        , Attr.style "border-radius" "8px"
                        , Attr.style "background" Brand.legoYellow
                        , Attr.style "color" Brand.legoBlack
                        , Attr.style "font-weight" "700"
                        , Attr.style "font-size" "12px"
                        , Attr.style "text-decoration" "none"
                        , Attr.style "white-space" "nowrap"
                        ]
                        (if fullScreenDrawer then
                            [ icon FeatherIcons.externalLink 14 ]

                         else
                            [ text strings.openInNewTab, icon FeatherIcons.externalLink 13 ]
                        )
                    , hudIconButton actions.onCloseDrawer strings.closeLabel (icon FeatherIcons.x 16)
                    ]
                ]
            ]

        -- Embedded iframe
        , iframe
            [ Attr.src iframeSrc
            , Attr.title (I18n.stationTitle station.id)
            , Attr.attribute "data-station-iframe" "true"
            , Attr.attribute "allow" "fullscreen; clipboard-read; clipboard-write; accelerometer; gyroscope; magnetometer; gamepad; camera"
            , Attr.style "flex" "1 1 auto"
            , Attr.style "width" "100%"
            , Attr.style "border" "0"
            , Attr.style "background" "#FFFFFF"
            ]
            []

        -- Subtle hint footer (desktop only so mobile keeps max 3D viewport height)
        , if fullScreenDrawer then
            text ""

          else
            div
                [ Attr.style "padding" "6px 12px"
                , Attr.style "font-size" "11px"
                , Attr.style "color" "#94A3B8"
                , Attr.style "background" Brand.backgroundDark
                , Attr.style "border-top" "1px solid rgba(255,255,255,0.10)"
                , Attr.style "display" "flex"
                , Attr.style "align-items" "center"
                , Attr.style "justify-content" "space-between"
                , Attr.style "gap" "12px"
                ]
                [ span [] [ text strings.iframeHint ]
                , span [ Attr.style "white-space" "nowrap", Attr.style "opacity" "0.8" ] [ text launchUrl ]
                ]
        ]


viewModalShell : ViewActions msg -> I18n.Strings -> String -> Html msg -> Html msg
viewModalShell actions strings title content =
    div
        [ Events.onClick actions.onCloseModal
        , Attr.style "position" "fixed"
        , Attr.style "inset" "0"
        , Attr.style "z-index" "50"
        , Attr.style "display" "flex"
        , Attr.style "align-items" "center"
        , Attr.style "justify-content" "center"
        , Attr.style "padding" "16px"
        , Attr.style "background" "rgba(5, 19, 29, 0.72)"
        , Attr.style "backdrop-filter" "blur(6px)"
        ]
        [ div
            [ Events.stopPropagationOn "click" (Decode.succeed ( actions.onNoOp, True ))
            , Attr.attribute "data-modal-card" "true"
            , Attr.style "width" "min(680px, 100%)"
            , Attr.style "max-height" "86dvh"
            , Attr.style "display" "flex"
            , Attr.style "flex-direction" "column"
            , Attr.style "border-radius" "18px"
            , Attr.style "background" "#0F1E2E"
            , Attr.style "border" "1px solid rgba(255,255,255,0.16)"
            , Attr.style "box-shadow" "0 24px 64px rgba(0, 0, 0, 0.55)"
            , Attr.style "overflow" "hidden"
            ]
            [ div
                [ Attr.style "display" "flex"
                , Attr.style "align-items" "center"
                , Attr.style "justify-content" "space-between"
                , Attr.style "padding" "14px 18px"
                , Attr.style "border-bottom" "1px solid rgba(255,255,255,0.10)"
                ]
                [ h2
                    [ Attr.style "margin" "0"
                    , Attr.style "font-size" "18px"
                    , Attr.style "font-weight" "700"
                    ]
                    [ text title ]
                , hudIconButton actions.onCloseModal strings.closeLabel (icon FeatherIcons.x 18)
                ]
            , div
                [ Attr.class "club-scrollbar"
                , Attr.style "padding" "18px"
                , Attr.style "overflow-y" "auto"
                ]
                [ content ]
            ]
        ]


viewAvatarModal : ViewActions msg -> ViewState -> I18n.Strings -> Html msg
viewAvatarModal actions state strings =
    let
        draft : PlayerProfile
        draft =
            state.draftProfile

        tabBtn : AvatarTab -> String -> Html msg
        tabBtn tab labelTxt =
            hudButton (actions.onAvatarTab tab) (state.avatarTab == tab) [ text labelTxt ]

        currentParts : WokaParts
        currentParts =
            case draft.avatar of
                CustomWoka p ->
                    p

                PresetAvatar _ ->
                    { body = firstId state.catalog.layers.body
                    , eyes = firstId state.catalog.layers.eyes
                    , hair = firstId state.catalog.layers.hair
                    , clothes = firstId state.catalog.layers.clothes
                    , hat = ""
                    , accessory = ""
                    }
    in
    div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "16px" ]
        [ -- Member login / status strip
          case state.memberName of
            Just mName ->
                div
                    [ Attr.style "display" "flex"
                    , Attr.style "align-items" "center"
                    , Attr.style "justify-content" "space-between"
                    , Attr.style "gap" "10px"
                    , Attr.style "flex-wrap" "wrap"
                    , Attr.style "padding" "10px 12px"
                    , Attr.style "border-radius" "12px"
                    , Attr.style "background" "rgba(250, 200, 10, 0.10)"
                    , Attr.style "border" "1px solid rgba(250, 200, 10, 0.45)"
                    ]
                    [ span
                        [ Attr.style "display" "inline-flex"
                        , Attr.style "align-items" "center"
                        , Attr.style "gap" "6px"
                        , Attr.style "font-size" "13px"
                        , Attr.style "font-weight" "700"
                        ]
                        [ span [ Attr.style "color" Brand.legoYellow ] [ text "★" ]
                        , text (strings.memberSignedInAs ++ mName)
                        ]
                    , hudButton actions.onLogout False [ icon FeatherIcons.logOut 14, text strings.logoutBtn ]
                    ]

            Nothing ->
                div
                    [ Attr.style "display" "flex"
                    , Attr.style "align-items" "center"
                    , Attr.style "justify-content" "space-between"
                    , Attr.style "gap" "10px"
                    , Attr.style "flex-wrap" "wrap"
                    , Attr.style "padding" "10px 12px"
                    , Attr.style "border-radius" "12px"
                    , Attr.style "background" "rgba(255, 255, 255, 0.04)"
                    , Attr.style "border" "1px solid rgba(255, 255, 255, 0.12)"
                    ]
                    [ span [ Attr.style "font-size" "12px", Attr.style "color" "#CBD5E1", Attr.style "flex" "1 1 220px" ]
                        [ text strings.memberLoginHint ]
                    , hudButton actions.onLogin False [ icon FeatherIcons.logIn 14, text strings.loginBtn ]
                    ]

        -- Name + Preview row
        , div
            [ Attr.style "display" "flex"
            , Attr.style "align-items" "center"
            , Attr.style "gap" "16px"
            , Attr.style "flex-wrap" "wrap"
            ]
            [ viewAvatarPreview state.catalog draft.avatar
            , div [ Attr.style "flex" "1 1 200px", Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "6px" ]
                [ label [ Attr.style "font-size" "12px", Attr.style "font-weight" "600", Attr.style "color" "#CBD5E1" ]
                    [ text strings.nameLabel ]
                , input
                    [ Attr.type_ "text"
                    , Attr.value draft.name
                    , Attr.placeholder strings.namePlaceholder
                    , Attr.maxlength 24
                    , Events.onInput actions.onDraftName
                    , Attr.style "padding" "9px 12px"
                    , Attr.style "border-radius" "10px"
                    , Attr.style "border" "1px solid rgba(255,255,255,0.2)"
                    , Attr.style "background" Brand.backgroundDark
                    , Attr.style "color" Brand.textOnDark
                    , Attr.style "font-size" "15px"
                    ]
                    []
                ]
            ]

        -- Tabs
        , div [ Attr.style "display" "flex", Attr.style "gap" "6px", Attr.style "flex-wrap" "wrap" ]
            [ tabBtn PresetsTab strings.tabPresets
            , tabBtn CustomTab strings.tabCustom
            , tabBtn CompanionTab strings.tabCompanion
            ]

        -- Tab content
        , case state.avatarTab of
            PresetsTab ->
                div
                    [ Attr.style "display" "grid"
                    , Attr.style "grid-template-columns" "repeat(auto-fill, minmax(72px, 1fr))"
                    , Attr.style "gap" "8px"
                    ]
                    (List.map
                        (\entry ->
                            let
                                selected : Bool
                                selected =
                                    draft.avatar == PresetAvatar entry.id
                            in
                            spriteChoiceButton (actions.onSelectPreset entry.id) selected entry.url entry.label
                        )
                        state.catalog.presets
                    )

            CustomTab ->
                div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "12px" ]
                    [ viewLayerRow actions strings.layerBody "body" currentParts.body False strings.noneOption state.catalog.layers.body
                    , viewLayerRow actions strings.layerEyes "eyes" currentParts.eyes False strings.noneOption state.catalog.layers.eyes
                    , viewLayerRow actions strings.layerHair "hair" currentParts.hair True strings.noneOption state.catalog.layers.hair
                    , viewLayerRow actions strings.layerClothes "clothes" currentParts.clothes False strings.noneOption state.catalog.layers.clothes
                    , viewLayerRow actions strings.layerHat "hat" currentParts.hat True strings.noneOption state.catalog.layers.hat
                    , viewLayerRow actions strings.layerAccessory "accessory" currentParts.accessory True strings.noneOption state.catalog.layers.accessory
                    ]

            CompanionTab ->
                div
                    [ Attr.style "display" "grid"
                    , Attr.style "grid-template-columns" "repeat(auto-fill, minmax(84px, 1fr))"
                    , Attr.style "gap" "8px"
                    ]
                    (button
                        [ Events.onClick (actions.onSelectCompanion Nothing)
                        , Attr.style "padding" "10px 6px"
                        , Attr.style "border-radius" "12px"
                        , Attr.style "border"
                            (if draft.companion == Nothing then
                                "2px solid " ++ Brand.legoYellow

                             else
                                "1px solid rgba(255,255,255,0.16)"
                            )
                        , Attr.style "background" Brand.backgroundDark
                        , Attr.style "color" Brand.textOnDark
                        , Attr.style "font-size" "12px"
                        , Attr.style "font-weight" "600"
                        , Attr.style "cursor" "pointer"
                        ]
                        [ text strings.noCompanion ]
                        :: List.map
                            (\c -> viewCompanionChoice actions (draft.companion == Just c.id) c)
                            state.catalog.companions
                    )

        -- Save footer
        , div
            [ Attr.style "display" "flex"
            , Attr.style "align-items" "center"
            , Attr.style "justify-content" "space-between"
            , Attr.style "gap" "10px"
            , Attr.style "flex-wrap" "wrap"
            , Attr.style "padding-top" "4px"
            ]
            [ viewCloudSyncBadge state.cloudSyncStatus strings
            , button
                [ Events.onClick actions.onSaveProfile
                , Attr.style "padding" "10px 20px"
                , Attr.style "border-radius" "10px"
                , Attr.style "border" "0"
                , Attr.style "background" Brand.legoYellow
                , Attr.style "color" Brand.legoBlack
                , Attr.style "font-weight" "700"
                , Attr.style "font-size" "14px"
                , Attr.style "cursor" "pointer"
                ]
                [ text strings.saveBtn ]
            ]
        ]


viewCloudSyncBadge : CloudSyncStatus -> I18n.Strings -> Html msg
viewCloudSyncBadge status strings =
    case status of
        CloudIdle ->
            span [] []

        CloudSaving ->
            span
                [ Attr.attribute "data-cloud-status" "saving"
                , Attr.style "display" "inline-flex"
                , Attr.style "align-items" "center"
                , Attr.style "gap" "5px"
                , Attr.style "padding" "4px 10px"
                , Attr.style "border-radius" "9999px"
                , Attr.style "background" "rgba(250, 200, 10, 0.14)"
                , Attr.style "border" "1px solid rgba(250, 200, 10, 0.45)"
                , Attr.style "color" Brand.legoYellow
                , Attr.style "font-size" "12px"
                , Attr.style "font-weight" "600"
                ]
                [ text strings.cloudSavingStatus ]

        CloudSaved ->
            span
                [ Attr.attribute "data-cloud-status" "saved"
                , Attr.style "display" "inline-flex"
                , Attr.style "align-items" "center"
                , Attr.style "gap" "5px"
                , Attr.style "padding" "4px 10px"
                , Attr.style "border-radius" "9999px"
                , Attr.style "background" "rgba(34, 197, 94, 0.14)"
                , Attr.style "border" "1px solid rgba(34, 197, 94, 0.45)"
                , Attr.style "color" "#86EFAC"
                , Attr.style "font-size" "12px"
                , Attr.style "font-weight" "600"
                ]
                [ icon FeatherIcons.cloud 13, text strings.cloudSavedStatus ]

        CloudLocalOnly ->
            span
                [ Attr.attribute "data-cloud-status" "local"
                , Attr.style "display" "inline-flex"
                , Attr.style "align-items" "center"
                , Attr.style "gap" "5px"
                , Attr.style "padding" "4px 10px"
                , Attr.style "border-radius" "9999px"
                , Attr.style "background" "rgba(148, 163, 184, 0.14)"
                , Attr.style "border" "1px solid rgba(148, 163, 184, 0.35)"
                , Attr.style "color" "#CBD5E1"
                , Attr.style "font-size" "12px"
                , Attr.style "font-weight" "600"
                ]
                [ text strings.cloudLocalStatus ]


firstId : List CatalogEntry -> String
firstId entries =
    case entries of
        first :: _ ->
            first.id

        [] ->
            ""


viewAvatarPreview : WokaCatalog -> AvatarConfig -> Html msg
viewAvatarPreview catalog avatar =
    let
        layerUrls : List String
        layerUrls =
            case avatar of
                PresetAvatar pid ->
                    findUrl pid catalog.presets |> List.singleton |> List.filter (\u -> u /= "")

                CustomWoka parts ->
                    [ findUrl parts.body catalog.layers.body
                    , findUrl parts.eyes catalog.layers.eyes
                    , findUrl parts.clothes catalog.layers.clothes
                    , findUrl parts.hair catalog.layers.hair
                    , findUrl parts.hat catalog.layers.hat
                    , findUrl parts.accessory catalog.layers.accessory
                    ]
                        |> List.filter (\u -> u /= "")
    in
    div
        [ Attr.style "position" "relative"
        , Attr.style "width" "64px"
        , Attr.style "height" "64px"
        , Attr.style "border-radius" "14px"
        , Attr.style "background" Brand.backgroundDark
        , Attr.style "border" ("2px solid " ++ Brand.legoYellow)
        , Attr.style "overflow" "hidden"
        , Attr.style "flex-shrink" "0"
        ]
        (List.map
            (\url ->
                div
                    [ Attr.class "pixelated"
                    , Attr.style "position" "absolute"
                    , Attr.style "inset" "0"
                    , Attr.style "background-image" ("url('" ++ url ++ "')")
                    , Attr.style "background-size" "192px 256px"
                    , Attr.style "background-position" "-64px 0px"
                    , Attr.style "background-repeat" "no-repeat"
                    ]
                    []
            )
            layerUrls
        )


findUrl : String -> List CatalogEntry -> String
findUrl id entries =
    List.filter (\e -> e.id == id) entries
        |> List.head
        |> Maybe.map .url
        |> Maybe.withDefault ""


viewLayerRow : ViewActions msg -> String -> String -> String -> Bool -> String -> List CatalogEntry -> Html msg
viewLayerRow actions title layerKey selectedId allowNone noneLabel entries =
    div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "6px" ]
        [ span [ Attr.style "font-size" "12px", Attr.style "font-weight" "700", Attr.style "color" "#CBD5E1" ]
            [ text title ]
        , div
            [ Attr.style "display" "flex"
            , Attr.style "flex-wrap" "wrap"
            , Attr.style "gap" "6px"
            ]
            ((if allowNone then
                [ button
                    [ Events.onClick (actions.onSelectLayer layerKey "")
                    , Attr.style "padding" "6px 10px"
                    , Attr.style "border-radius" "10px"
                    , Attr.style "border"
                        (if selectedId == "" then
                            "2px solid " ++ Brand.legoYellow

                         else
                            "1px solid rgba(255,255,255,0.16)"
                        )
                    , Attr.style "background" Brand.backgroundDark
                    , Attr.style "color" Brand.textOnDark
                    , Attr.style "font-size" "11px"
                    , Attr.style "cursor" "pointer"
                    ]
                    [ text noneLabel ]
                ]

              else
                []
             )
                ++ List.map
                    (\entry ->
                        spriteChoiceButton (actions.onSelectLayer layerKey entry.id) (selectedId == entry.id) entry.url entry.label
                    )
                    entries
            )
        ]


spriteChoiceButton : msg -> Bool -> String -> String -> Html msg
spriteChoiceButton onClickMsg selected url labelTxt =
    button
        [ Events.onClick onClickMsg
        , Attr.title labelTxt
        , Attr.style "display" "flex"
        , Attr.style "flex-direction" "column"
        , Attr.style "align-items" "center"
        , Attr.style "justify-content" "center"
        , Attr.style "padding" "6px"
        , Attr.style "min-width" "52px"
        , Attr.style "border-radius" "10px"
        , Attr.style "border"
            (if selected then
                "2px solid " ++ Brand.legoYellow

             else
                "1px solid rgba(255,255,255,0.16)"
            )
        , Attr.style "background" Brand.backgroundDark
        , Attr.style "cursor" "pointer"
        ]
        [ div
            [ Attr.class "pixelated"
            , Attr.style "width" "32px"
            , Attr.style "height" "32px"
            , Attr.style "background-image" ("url('" ++ url ++ "')")
            , Attr.style "background-size" "96px 128px"
            , Attr.style "background-position" "-32px 0px"
            , Attr.style "background-repeat" "no-repeat"
            ]
            []
        ]


viewCompanionChoice : ViewActions msg -> Bool -> CompanionEntry -> Html msg
viewCompanionChoice actions selected comp =
    button
        [ Events.onClick (actions.onSelectCompanion (Just comp.id))
        , Attr.style "display" "flex"
        , Attr.style "flex-direction" "column"
        , Attr.style "align-items" "center"
        , Attr.style "gap" "4px"
        , Attr.style "padding" "8px 6px"
        , Attr.style "border-radius" "12px"
        , Attr.style "border"
            (if selected then
                "2px solid " ++ Brand.legoYellow

             else
                "1px solid rgba(255,255,255,0.16)"
            )
        , Attr.style "background" Brand.backgroundDark
        , Attr.style "color" Brand.textOnDark
        , Attr.style "font-size" "11px"
        , Attr.style "cursor" "pointer"
        ]
        [ div
            [ Attr.class "pixelated"
            , Attr.style "width" "32px"
            , Attr.style "height" "32px"
            , Attr.style "background-image" ("url('" ++ comp.url ++ "')")
            , Attr.style "background-size" "96px 128px"
            , Attr.style "background-position" "-32px 0px"
            , Attr.style "background-repeat" "no-repeat"
            ]
            []
        , text comp.label
        ]


viewDirectoryModal : ViewActions msg -> ViewState -> I18n.Strings -> Html msg
viewDirectoryModal actions state strings =
    let
        viewCommunitySection : Html msg
        viewCommunitySection =
            if List.isEmpty state.communityFeed then
                text ""

            else
                div
                    [ Attr.attribute "data-community-feed" "true"
                    , Attr.style "display" "flex"
                    , Attr.style "flex-direction" "column"
                    , Attr.style "gap" "8px"
                    , Attr.style "padding" "12px"
                    , Attr.style "border-radius" "12px"
                    , Attr.style "background" Brand.backgroundDark
                    , Attr.style "border" "1px solid rgba(2, 132, 199, 0.45)"
                    ]
                    [ div
                        [ Attr.style "display" "flex"
                        , Attr.style "align-items" "center"
                        , Attr.style "justify-content" "space-between"
                        , Attr.style "gap" "8px"
                        ]
                        [ h3
                            [ Attr.style "margin" "0"
                            , Attr.style "font-size" "13px"
                            , Attr.style "font-weight" "700"
                            , Attr.style "text-transform" "uppercase"
                            , Attr.style "letter-spacing" "0.08em"
                            , Attr.style "color" "#38BDF8"
                            ]
                            [ text strings.communityFeedTitle ]
                        , case Catalog.findStation "palikkalinkit" of
                            Just st ->
                                hudButton (actions.onOpenStation st) False [ text strings.communityFeedOpenAllBtn ]

                            Nothing ->
                                text ""
                        ]
                    , div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "6px" ]
                        (List.map
                            (\item ->
                                a
                                    [ Attr.href item.url
                                    , Attr.target "_blank"
                                    , Attr.rel "noopener noreferrer"
                                    , Attr.style "display" "flex"
                                    , Attr.style "align-items" "center"
                                    , Attr.style "justify-content" "space-between"
                                    , Attr.style "gap" "8px"
                                    , Attr.style "padding" "6px 8px"
                                    , Attr.style "border-radius" "8px"
                                    , Attr.style "background" "rgba(255,255,255,0.04)"
                                    , Attr.style "color" Brand.textOnDark
                                    , Attr.style "text-decoration" "none"
                                    , Attr.style "font-size" "12px"
                                    ]
                                    [ span [ Attr.style "font-weight" "600" ] [ text item.title ]
                                    , span [ Attr.style "color" "#94A3B8", Attr.style "font-size" "11px", Attr.style "white-space" "nowrap" ] [ text item.source ]
                                    ]
                            )
                            state.communityFeed
                        )
                    ]

        viewShowcasesSection : Html msg
        viewShowcasesSection =
            div
                [ Attr.attribute "data-club-showcases" "true"
                , Attr.style "display" "flex"
                , Attr.style "flex-direction" "column"
                , Attr.style "gap" "8px"
                ]
                [ h3
                    [ Attr.style "margin" "0"
                    , Attr.style "font-size" "13px"
                    , Attr.style "font-weight" "700"
                    , Attr.style "text-transform" "uppercase"
                    , Attr.style "letter-spacing" "0.08em"
                    , Attr.style "color" Brand.legoYellow
                    ]
                    [ text strings.showcasesSectionTitle ]
                , div [ Attr.style "display" "flex", Attr.style "gap" "8px", Attr.style "flex-wrap" "wrap" ]
                    [ hudButton (actions.onOpen3dPreview (PreviewShowcase "castle")) False [ icon FeatherIcons.box 13, text (strings.showcaseCastleTitle ++ " (" ++ strings.open3dBtn ++ ")") ]
                    , hudButton (actions.onOpen3dPreview (PreviewShowcase "train")) False [ icon FeatherIcons.box 13, text (strings.showcaseTrainTitle ++ " (" ++ strings.open3dBtn ++ ")") ]
                    ]
                ]

        viewCategorySection : StationCategory -> Html msg
        viewCategorySection category =
            let
                categoryStations : List Station
                categoryStations =
                    Catalog.stationsInCategory category
                        |> List.filter (\s -> s.action /= OpenDirectory)

                isLockedCategory : Bool
                isLockedCategory =
                    category == Club.Types.Jasenille && not state.isMember
            in
            div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "8px" ]
                [ div [ Attr.style "display" "flex", Attr.style "align-items" "center", Attr.style "gap" "8px", Attr.style "flex-wrap" "wrap" ]
                    [ h3
                        [ Attr.style "margin" "0"
                        , Attr.style "font-size" "13px"
                        , Attr.style "font-weight" "700"
                        , Attr.style "text-transform" "uppercase"
                        , Attr.style "letter-spacing" "0.08em"
                        , Attr.style "color" Brand.legoYellow
                        ]
                        [ text (I18n.categoryName category) ]
                    , if isLockedCategory then
                        span
                            [ Attr.style "display" "inline-flex"
                            , Attr.style "align-items" "center"
                            , Attr.style "gap" "4px"
                            , Attr.style "padding" "2px 8px"
                            , Attr.style "border-radius" "9999px"
                            , Attr.style "background" "rgba(250, 200, 10, 0.14)"
                            , Attr.style "border" "1px solid rgba(250, 200, 10, 0.45)"
                            , Attr.style "color" Brand.legoYellow
                            , Attr.style "font-size" "11px"
                            , Attr.style "font-weight" "600"
                            ]
                            [ icon FeatherIcons.lock 11, text strings.membersOnlyBadge ]

                      else
                        text ""
                    ]
                , div
                    [ Attr.style "display" "grid"
                    , Attr.style "grid-template-columns" "repeat(auto-fill, minmax(260px, 1fr))"
                    , Attr.style "gap" "10px"
                    ]
                    (List.map (viewStationCard actions state.isMember strings) categoryStations)
                ]
    in
    div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "18px" ]
        ([ p [ Attr.style "margin" "0", Attr.style "font-size" "14px", Attr.style "color" "#CBD5E1" ]
            [ text strings.directorySubtitle ]
         , viewCommunitySection
         , if brickFrameEnabled then
            viewShowcasesSection

           else
            text ""
         ]
            ++ List.map viewCategorySection allCategories
        )


viewStationCard : ViewActions msg -> Bool -> I18n.Strings -> Station -> Html msg
viewStationCard actions isMember strings station =
    let
        isLocked : Bool
        isLocked =
            roomRequiresLogin station.room && not isMember
    in
    div
        [ Attr.style "display" "flex"
        , Attr.style "flex-direction" "column"
        , Attr.style "justify-content" "space-between"
        , Attr.style "gap" "10px"
        , Attr.style "padding" "12px"
        , Attr.style "border-radius" "12px"
        , Attr.style "background" Brand.backgroundDark
        , Attr.style "border" ("1px solid " ++ station.accentColor)
        ]
        [ div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "4px" ]
            [ div [ Attr.style "display" "flex", Attr.style "align-items" "center", Attr.style "gap" "8px" ]
                [ span
                    [ Attr.style "width" "10px"
                    , Attr.style "height" "10px"
                    , Attr.style "border-radius" "9999px"
                    , Attr.style "background" station.accentColor
                    , Attr.style "flex-shrink" "0"
                    ]
                    []
                , span [ Attr.style "font-weight" "700", Attr.style "font-size" "14px" ]
                    [ text (I18n.stationTitle station.id) ]
                , if isLocked then
                    span
                        [ Attr.title strings.membersOnlyBadge
                        , Attr.style "margin-left" "auto"
                        , Attr.style "color" Brand.legoYellow
                        , Attr.style "display" "inline-flex"
                        , Attr.style "align-items" "center"
                        ]
                        [ icon FeatherIcons.lock 13 ]

                  else
                    text ""
                ]
            , p [ Attr.style "margin" "0", Attr.style "font-size" "12px", Attr.style "color" "#94A3B8" ]
                [ text (I18n.stationDescription station.id) ]
            ]
        , div [ Attr.style "display" "flex", Attr.style "gap" "6px", Attr.style "flex-wrap" "wrap" ]
            [ hudButton (actions.onTeleportToStation station) False [ text strings.goToStationBtn ]
            , button
                ([ Events.onClick (actions.onOpenStation station)
                 , Attr.style "padding" "6px 10px"
                 , Attr.style "border-radius" "8px"
                 , Attr.style "border" "0"
                 , Attr.style "background" station.accentColor
                 , Attr.style "color" (contrastText station.accentColor)
                 , Attr.style "font-weight" "700"
                 , Attr.style "font-size" "12px"
                 , Attr.style "cursor" "pointer"
                 ]
                    ++ tiltTriggerAttrs station.id
                )
                [ text strings.openHereBtn ]
            ]
        ]


viewTogetherModal : ViewActions msg -> ViewState -> I18n.Strings -> Html msg
viewTogetherModal actions state strings =
    let
        connected : Bool
        connected =
            isConnectedToClub state.presence

        cooldownRemainingMs : Float
        cooldownRemainingMs =
            if state.kickedUntil > state.nowMs then
                state.kickedUntil - state.nowMs

            else
                0

        cooldownMinutes : Int
        cooldownMinutes =
            max 1 (ceiling (cooldownRemainingMs / 60000))

        isKickedCooldown : Bool
        isKickedCooldown =
            cooldownRemainingMs > 0

        statusLabel : String
        statusLabel =
            case state.presence of
                Hosting _ ->
                    strings.hostingLabel

                _ ->
                    strings.joinedLabel

        rolePill : Bool -> Html msg
        rolePill isMember =
            if isMember then
                span
                    [ Attr.style "padding" "2px 8px"
                    , Attr.style "border-radius" "9999px"
                    , Attr.style "background" "rgba(250, 200, 10, 0.18)"
                    , Attr.style "border" ("1px solid " ++ Brand.legoYellow)
                    , Attr.style "color" Brand.legoYellow
                    , Attr.style "font-size" "11px"
                    , Attr.style "font-weight" "700"
                    , Attr.style "white-space" "nowrap"
                    ]
                    [ text ("★ " ++ strings.memberBadge) ]

            else
                span
                    [ Attr.style "padding" "2px 8px"
                    , Attr.style "border-radius" "9999px"
                    , Attr.style "background" "rgba(148, 163, 184, 0.15)"
                    , Attr.style "border" "1px solid rgba(148, 163, 184, 0.35)"
                    , Attr.style "color" "#CBD5E1"
                    , Attr.style "font-size" "11px"
                    , Attr.style "font-weight" "600"
                    , Attr.style "white-space" "nowrap"
                    ]
                    [ text strings.guestBadge ]

        mutedPill : Html msg
        mutedPill =
            span
                [ Attr.style "padding" "2px 8px"
                , Attr.style "border-radius" "9999px"
                , Attr.style "background" "rgba(248, 113, 113, 0.18)"
                , Attr.style "border" "1px solid rgba(248, 113, 113, 0.55)"
                , Attr.style "color" "#FCA5A5"
                , Attr.style "font-size" "11px"
                , Attr.style "font-weight" "600"
                , Attr.style "white-space" "nowrap"
                ]
                [ text strings.mutedBadge ]

        viewVisitorRow : RemoteVisitor -> Html msg
        viewVisitorRow v =
            let
                visitorRoom : String
                visitorRoom =
                    roomFromString v.room
                        |> Maybe.map I18n.roomName
                        |> Maybe.withDefault v.room

                canModTarget : Bool
                canModTarget =
                    state.isMember && not v.isMember

                muteAction : String
                muteAction =
                    if v.isMuted then
                        "unmute"

                    else
                        "mute"

                muteLabel : String
                muteLabel =
                    if v.isMuted then
                        strings.unmuteBtn

                    else
                        strings.muteBtn
            in
            div
                [ Attr.style "display" "flex"
                , Attr.style "align-items" "center"
                , Attr.style "justify-content" "space-between"
                , Attr.style "gap" "8px"
                , Attr.style "flex-wrap" "wrap"
                , Attr.style "padding" "8px 10px"
                , Attr.style "border-radius" "10px"
                , Attr.style "background" Brand.backgroundDark
                , Attr.style "border" "1px solid rgba(255,255,255,0.10)"
                ]
                [ div
                    [ Attr.style "display" "flex"
                    , Attr.style "align-items" "center"
                    , Attr.style "gap" "8px"
                    , Attr.style "flex-wrap" "wrap"
                    ]
                    [ span [ Attr.style "font-weight" "700", Attr.style "font-size" "13px" ] [ text v.name ]
                    , span [ Attr.style "font-size" "12px", Attr.style "color" "#94A3B8" ] [ text visitorRoom ]
                    , rolePill v.isMember
                    , if v.isMuted then
                        mutedPill

                      else
                        text ""
                    , case v.activeSession of
                        Just live ->
                            button
                                [ Events.onClick (actions.onJoinVisitorSession live)
                                , Attr.attribute "data-join-visitor-session" "true"
                                , Attr.style "padding" "3px 9px"
                                , Attr.style "border-radius" "9999px"
                                , Attr.style "border" "1px solid rgba(74, 222, 128, 0.65)"
                                , Attr.style "background" "rgba(34, 197, 94, 0.18)"
                                , Attr.style "color" "#86EFAC"
                                , Attr.style "font-size" "11px"
                                , Attr.style "font-weight" "700"
                                , Attr.style "cursor" "pointer"
                                , Attr.style "white-space" "nowrap"
                                ]
                                [ text ("● " ++ strings.joinLiveSessionBtn ++ " (" ++ live.code ++ ")") ]

                        Nothing ->
                            text ""
                    , case v.carriedBuild of
                        Just cb ->
                            div [ Attr.style "display" "inline-flex", Attr.style "align-items" "center", Attr.style "gap" "4px" ]
                                [ if brickFrameEnabled then
                                    button
                                        [ Events.onClick (actions.onOpen3dPreview (PreviewCarriedBuild cb))
                                        , Attr.style "padding" "3px 8px"
                                        , Attr.style "border-radius" "7px"
                                        , Attr.style "border" ("1px solid " ++ buildGameColor cb.game)
                                        , Attr.style "background" "rgba(255,255,255,0.06)"
                                        , Attr.style "color" Brand.textOnDark
                                        , Attr.style "font-size" "11px"
                                        , Attr.style "font-weight" "600"
                                        , Attr.style "cursor" "pointer"
                                        ]
                                        [ text (strings.open3dBtn ++ ": " ++ cb.title) ]

                                  else
                                    span
                                        [ Attr.style "padding" "3px 8px"
                                        , Attr.style "border-radius" "7px"
                                        , Attr.style "border" ("1px solid " ++ buildGameColor cb.game)
                                        , Attr.style "background" "rgba(255,255,255,0.06)"
                                        , Attr.style "color" Brand.textOnDark
                                        , Attr.style "font-size" "11px"
                                        , Attr.style "font-weight" "600"
                                        ]
                                        [ text cb.title ]
                                , button
                                    [ Events.onClick (actions.onBorrowCarriedBuild cb)
                                    , Attr.style "padding" "3px 8px"
                                    , Attr.style "border-radius" "7px"
                                    , Attr.style "border" "0"
                                    , Attr.style "background" Brand.legoYellow
                                    , Attr.style "color" Brand.legoBlack
                                    , Attr.style "font-size" "11px"
                                    , Attr.style "font-weight" "700"
                                    , Attr.style "cursor" "pointer"
                                    ]
                                    [ text strings.borrowBuildBtn ]
                                ]

                        Nothing ->
                            text ""
                    ]
                , if canModTarget then
                    div [ Attr.style "display" "flex", Attr.style "gap" "6px" ]
                        [ button
                            [ Events.onClick (actions.onModerateVisitor v.id muteAction)
                            , Attr.style "padding" "4px 9px"
                            , Attr.style "border-radius" "7px"
                            , Attr.style "border" "1px solid rgba(255,255,255,0.2)"
                            , Attr.style "background" "rgba(255,255,255,0.08)"
                            , Attr.style "color" Brand.textOnDark
                            , Attr.style "font-size" "11px"
                            , Attr.style "font-weight" "600"
                            , Attr.style "cursor" "pointer"
                            ]
                            [ text muteLabel ]
                        , button
                            [ Events.onClick (actions.onModerateVisitor v.id "kick")
                            , Attr.style "padding" "4px 9px"
                            , Attr.style "border-radius" "7px"
                            , Attr.style "border" "1px solid rgba(248,113,113,0.5)"
                            , Attr.style "background" "rgba(248,113,113,0.16)"
                            , Attr.style "color" "#FCA5A5"
                            , Attr.style "font-size" "11px"
                            , Attr.style "font-weight" "600"
                            , Attr.style "cursor" "pointer"
                            ]
                            [ text strings.kickBtn ]
                        ]

                  else
                    text ""
                ]
    in
    div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "14px" ]
        [ p [ Attr.style "margin" "0", Attr.style "font-size" "14px", Attr.style "color" "#CBD5E1" ]
            [ text strings.togetherSubtitle ]
        , if not connected then
            div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "12px" ]
                [ p [ Attr.style "margin" "0", Attr.style "font-size" "13px", Attr.style "color" "#94A3B8" ]
                    [ text strings.soloSharedHint ]
                , if isKickedCooldown then
                    div
                        [ Attr.style "padding" "10px 12px"
                        , Attr.style "border-radius" "10px"
                        , Attr.style "background" "rgba(248, 113, 113, 0.14)"
                        , Attr.style "border" "1px solid rgba(248, 113, 113, 0.45)"
                        , Attr.style "color" "#FCA5A5"
                        , Attr.style "font-size" "13px"
                        ]
                        [ text
                            (strings.kickedNotice
                                ++ " "
                                ++ strings.kickedCooldownPrefix
                                ++ String.fromInt cooldownMinutes
                                ++ strings.kickedCooldownSuffix
                            )
                        ]

                  else
                    case state.presence of
                        Connecting ->
                            span [ Attr.style "color" Brand.legoYellow, Attr.style "font-weight" "700" ]
                                [ text strings.connectingLabel ]

                        NoMemberOnline ->
                            div
                                [ Attr.attribute "data-together-no-member" "true"
                                , Attr.style "padding" "10px 12px"
                                , Attr.style "border-radius" "10px"
                                , Attr.style "background" "rgba(250, 200, 10, 0.12)"
                                , Attr.style "border" "1px solid rgba(250, 200, 10, 0.45)"
                                , Attr.style "color" "#FDE68A"
                                , Attr.style "font-size" "13px"
                                , Attr.style "line-height" "1.45"
                                ]
                                [ text strings.noMemberOnlineNotice ]

                        SyncError err ->
                            span [ Attr.style "color" "#F87171", Attr.style "font-size" "13px" ]
                                [ text err ]

                        _ ->
                            text ""
                , div [ Attr.style "display" "flex", Attr.style "gap" "8px", Attr.style "flex-wrap" "wrap" ]
                    [ button
                        [ Events.onClick actions.onJoinSharedClub
                        , Attr.disabled (isKickedCooldown || state.presence == Connecting)
                        , Attr.style "flex" "1 1 180px"
                        , Attr.style "padding" "11px 18px"
                        , Attr.style "border-radius" "10px"
                        , Attr.style "border" "0"
                        , Attr.style "background"
                            (if isKickedCooldown || state.presence == Connecting then
                                "rgba(255,255,255,0.16)"

                             else
                                Brand.legoYellow
                            )
                        , Attr.style "color"
                            (if isKickedCooldown || state.presence == Connecting then
                                "#94A3B8"

                             else
                                Brand.legoBlack
                            )
                        , Attr.style "font-weight" "700"
                        , Attr.style "font-size" "14px"
                        , Attr.style "cursor"
                            (if isKickedCooldown || state.presence == Connecting then
                                "not-allowed"

                             else
                                "pointer"
                            )
                        ]
                        [ text
                            (if state.presence == NoMemberOnline && not state.isMember then
                                strings.retryTogetherBtn

                             else
                                strings.joinSharedBtn
                            )
                        ]
                    , if not state.isMember then
                        button
                            [ Events.onClick actions.onLogin
                            , Attr.style "display" "inline-flex"
                            , Attr.style "align-items" "center"
                            , Attr.style "justify-content" "center"
                            , Attr.style "gap" "6px"
                            , Attr.style "padding" "11px 16px"
                            , Attr.style "border-radius" "10px"
                            , Attr.style "border" "1px solid rgba(250,200,10,0.45)"
                            , Attr.style "background" "rgba(250,200,10,0.12)"
                            , Attr.style "color" Brand.legoYellow
                            , Attr.style "font-weight" "700"
                            , Attr.style "font-size" "14px"
                            , Attr.style "cursor" "pointer"
                            ]
                            [ icon FeatherIcons.logIn 15, text strings.loginBtn ]

                      else
                        text ""
                    ]
                ]

          else
            div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "12px" ]
                [ div
                    [ Attr.style "display" "flex"
                    , Attr.style "align-items" "center"
                    , Attr.style "justify-content" "space-between"
                    , Attr.style "gap" "12px"
                    , Attr.style "flex-wrap" "wrap"
                    ]
                    [ div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "4px" ]
                        [ span [ Attr.style "font-size" "12px", Attr.style "color" "#94A3B8" ] [ text statusLabel ]
                        , span [ Attr.style "font-size" "20px", Attr.style "font-weight" "800", Attr.style "letter-spacing" "0.04em", Attr.style "color" Brand.legoYellow ]
                            [ text (strings.sharedRoomName ++ " (" ++ sharedClubRoom ++ ")") ]
                        ]
                    , hudButton actions.onLeaveRoom False [ text strings.leaveSharedBtn ]
                    ]
                , div [ Attr.style "border-top" "1px solid rgba(255,255,255,0.10)", Attr.style "padding-top" "10px", Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "6px" ]
                    [ div [ Attr.style "font-size" "12px", Attr.style "font-weight" "700", Attr.style "color" "#CBD5E1" ]
                        [ text (strings.visitorsLabel ++ " (" ++ String.fromInt (List.length state.visitors + 1) ++ ")") ]
                    , div
                        [ Attr.style "display" "flex"
                        , Attr.style "align-items" "center"
                        , Attr.style "gap" "8px"
                        , Attr.style "flex-wrap" "wrap"
                        , Attr.style "padding" "8px 10px"
                        , Attr.style "border-radius" "10px"
                        , Attr.style "background" Brand.backgroundDark
                        , Attr.style "border" "1px solid rgba(250,200,10,0.35)"
                        ]
                        [ span [ Attr.style "font-weight" "700", Attr.style "font-size" "13px" ]
                            [ text (state.profile.name ++ " (" ++ strings.youLabel ++ ")") ]
                        , span [ Attr.style "font-size" "12px", Attr.style "color" "#94A3B8" ]
                            [ text (I18n.roomName state.currentRoom) ]
                        , rolePill state.isMember
                        , if state.isMuted then
                            mutedPill

                          else
                            text ""
                        ]
                    , div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "6px" ]
                        (List.map viewVisitorRow state.visitors)
                    ]
                ]
        ]


viewPreview3dModal : ViewActions msg -> ViewState -> I18n.Strings -> PreviewTarget -> Html msg
viewPreview3dModal actions _ strings target =
    let
        ( heading, maybeCarried, frameUrl ) =
            case target of
                PreviewCarriedBuild cb ->
                    ( if String.isEmpty cb.title then
                        strings.carriedLabel

                      else
                        cb.title
                    , Just cb
                    , Just ("https://kehys.palikkaharrastajat.fi/" ++ cb.hash)
                    )

                PreviewShowcase showcaseId ->
                    ( if showcaseId == "train" then
                        strings.showcaseTrainTitle

                      else
                        strings.showcaseCastleTitle
                    , Nothing
                    , Nothing
                    )
    in
    div
        [ Attr.attribute "data-preview-3d-modal" "true"
        , Attr.style "display" "flex"
        , Attr.style "flex-direction" "column"
        , Attr.style "gap" "12px"
        ]
        [ div
            [ Attr.style "display" "flex"
            , Attr.style "align-items" "center"
            , Attr.style "justify-content" "space-between"
            , Attr.style "gap" "8px"
            , Attr.style "flex-wrap" "wrap"
            ]
            [ span [ Attr.style "font-size" "15px", Attr.style "font-weight" "700" ] [ text heading ]
            , div [ Attr.style "display" "flex", Attr.style "gap" "8px", Attr.style "flex-wrap" "wrap" ]
                [ case maybeCarried of
                    Just cb ->
                        button
                            [ Events.onClick (actions.onBorrowCarriedBuild cb)
                            , Attr.style "padding" "6px 12px"
                            , Attr.style "border-radius" "8px"
                            , Attr.style "border" "0"
                            , Attr.style "background" Brand.legoYellow
                            , Attr.style "color" Brand.legoBlack
                            , Attr.style "font-weight" "700"
                            , Attr.style "font-size" "12px"
                            , Attr.style "cursor" "pointer"
                            ]
                            [ text strings.borrowBuildBtn ]

                    Nothing ->
                        text ""
                , case frameUrl of
                    Just url ->
                        a
                            [ Attr.href url
                            , Attr.target "_blank"
                            , Attr.rel "noopener noreferrer"
                            , Attr.style "display" "inline-flex"
                            , Attr.style "align-items" "center"
                            , Attr.style "gap" "5px"
                            , Attr.style "padding" "6px 12px"
                            , Attr.style "border-radius" "8px"
                            , Attr.style "border" "1px solid rgba(255,255,255,0.2)"
                            , Attr.style "background" "rgba(255,255,255,0.08)"
                            , Attr.style "color" Brand.textOnDark
                            , Attr.style "font-weight" "700"
                            , Attr.style "font-size" "12px"
                            , Attr.style "text-decoration" "none"
                            ]
                            [ text strings.openInFrameBtn, icon FeatherIcons.externalLink 13 ]

                    Nothing ->
                        text ""
                ]
            ]
        , div
            [ Attr.id "club-3d-preview-host"
            , Attr.style "width" "100%"
            , Attr.style "min-height" "360px"
            , Attr.style "border-radius" "12px"
            , Attr.style "overflow" "hidden"
            , Attr.style "background" Brand.backgroundDark
            , Attr.style "border" "1px solid rgba(255,255,255,0.14)"
            ]
            []
        ]


viewHelpModal : I18n.Strings -> Html msg
viewHelpModal strings =
    ul
        [ Attr.style "margin" "0"
        , Attr.style "padding-left" "20px"
        , Attr.style "display" "flex"
        , Attr.style "flex-direction" "column"
        , Attr.style "gap" "8px"
        , Attr.style "font-size" "14px"
        , Attr.style "color" "#E2E8F0"
        ]
        [ li [] [ text strings.helpMove ]
        , li [] [ text strings.helpClick ]
        , li [] [ text strings.helpInteract ]
        , li [] [ text strings.helpSprint ]
        , li [] [ text strings.helpRoom ]
        , li [] [ text strings.helpZoom ]
        , li [] [ text strings.helpChat ]
        ]


viewMembersLoginModal : ViewActions msg -> I18n.Strings -> Html msg
viewMembersLoginModal actions strings =
    div
        [ Attr.attribute "data-members-login-modal" "true"
        , Attr.style "display" "flex"
        , Attr.style "flex-direction" "column"
        , Attr.style "gap" "16px"
        ]
        [ div
            [ Attr.style "display" "flex"
            , Attr.style "align-items" "flex-start"
            , Attr.style "gap" "12px"
            , Attr.style "padding" "14px"
            , Attr.style "border-radius" "12px"
            , Attr.style "background" "rgba(250, 200, 10, 0.10)"
            , Attr.style "border" "1px solid rgba(250, 200, 10, 0.45)"
            ]
            [ span
                [ Attr.style "color" Brand.legoYellow
                , Attr.style "display" "inline-flex"
                , Attr.style "flex-shrink" "0"
                , Attr.style "margin-top" "2px"
                ]
                [ icon FeatherIcons.lock 20 ]
            , p
                [ Attr.style "margin" "0"
                , Attr.style "font-size" "14px"
                , Attr.style "line-height" "1.5"
                , Attr.style "color" "#F8FAFC"
                ]
                [ text strings.membersLoginBody ]
            ]
        , p
            [ Attr.style "margin" "0"
            , Attr.style "font-size" "13px"
            , Attr.style "line-height" "1.45"
            , Attr.style "color" "#94A3B8"
            ]
            [ text strings.membersLoginHint ]
        , div
            [ Attr.style "display" "flex"
            , Attr.style "align-items" "center"
            , Attr.style "justify-content" "flex-end"
            , Attr.style "gap" "8px"
            , Attr.style "flex-wrap" "wrap"
            ]
            [ hudButton actions.onCloseModal False [ text strings.cancelBtn ]
            , button
                [ Events.onClick actions.onLogin
                , Attr.attribute "data-members-login-btn" "true"
                , Attr.style "display" "inline-flex"
                , Attr.style "align-items" "center"
                , Attr.style "gap" "7px"
                , Attr.style "padding" "10px 18px"
                , Attr.style "border-radius" "10px"
                , Attr.style "border" "0"
                , Attr.style "background" Brand.legoYellow
                , Attr.style "color" Brand.legoBlack
                , Attr.style "font-weight" "700"
                , Attr.style "font-size" "14px"
                , Attr.style "cursor" "pointer"
                ]
                [ icon FeatherIcons.logIn 15, text strings.loginBtn ]
            ]
        ]


viewMobileMenuModal : ViewActions msg -> ViewState -> I18n.Strings -> Html msg
viewMobileMenuModal actions state strings =
    let
        visitorCount : Int
        visitorCount =
            List.length state.visitors + 1

        msgCount : Int
        msgCount =
            List.length state.chatMessages

        menuRow : msg -> List (Html msg) -> Html msg
        menuRow onClickMsg children =
            button
                [ Events.onClick onClickMsg
                , Attr.style "width" "100%"
                , Attr.style "display" "flex"
                , Attr.style "align-items" "center"
                , Attr.style "justify-content" "space-between"
                , Attr.style "gap" "10px"
                , Attr.style "padding" "12px 14px"
                , Attr.style "border-radius" "12px"
                , Attr.style "border" "1px solid rgba(255,255,255,0.12)"
                , Attr.style "background" Brand.backgroundDark
                , Attr.style "color" Brand.textOnDark
                , Attr.style "font-weight" "600"
                , Attr.style "font-size" "14px"
                , Attr.style "cursor" "pointer"
                ]
                children

        rowLabel : Html msg -> String -> Html msg
        rowLabel ic labelTxt =
            span
                [ Attr.style "display" "inline-flex"
                , Attr.style "align-items" "center"
                , Attr.style "gap" "10px"
                ]
                [ ic, text labelTxt ]
    in
    div
        [ Attr.attribute "data-mobile-menu-modal" "true"
        , Attr.style "display" "flex"
        , Attr.style "flex-direction" "column"
        , Attr.style "gap" "8px"
        ]
        [ menuRow (actions.onOpenModal DirectoryModal) [ rowLabel (icon FeatherIcons.grid 16) strings.directoryBtn ]
        , menuRow (actions.onOpenModal TogetherModal)
            [ rowLabel (icon FeatherIcons.users 16) strings.togetherBtn
            , if isConnectedToClub state.presence then
                pillDot "#22C55E" (String.fromInt visitorCount)

              else
                text ""
            ]
        , menuRow (actions.onOpenModal AvatarModal)
            [ rowLabel
                (if state.isMember then
                    span [ Attr.style "color" Brand.legoYellow ] [ text "★" ]

                 else
                    icon FeatherIcons.smile 16
                )
                (Maybe.withDefault state.profile.name state.memberName)
            ]
        , if state.isMember then
            menuRow actions.onLogout [ rowLabel (icon FeatherIcons.logOut 16) strings.logoutBtn ]

          else
            menuRow actions.onLogin [ rowLabel (icon FeatherIcons.logIn 16) strings.loginBtn ]
        , menuRow actions.onToggleChat
            [ rowLabel (icon FeatherIcons.messageSquare 16) strings.chatToggleLabel
            , if msgCount > 0 then
                pillDot Brand.legoYellow (String.fromInt msgCount)

              else
                text ""
            ]
        , div [ Attr.style "display" "grid", Attr.style "grid-template-columns" "1fr 1fr 1fr", Attr.style "gap" "8px" ]
            [ hudButton actions.onWave False [ icon FeatherIcons.messageCircle 15, text strings.waveBtn ]
            , hudButton actions.onZoomOut False [ icon FeatherIcons.minus 15, text "−" ]
            , hudButton actions.onZoomIn False [ icon FeatherIcons.plus 15, text "+" ]
            ]
        , menuRow (actions.onOpenModal HelpModal) [ rowLabel (icon FeatherIcons.helpCircle 16) strings.helpBtn ]
        ]


viewTogetherWelcomeModal : ViewActions msg -> I18n.Strings -> Html msg
viewTogetherWelcomeModal actions strings =
    div
        [ Attr.attribute "data-together-welcome-modal" "true"
        , Attr.style "display" "flex"
        , Attr.style "flex-direction" "column"
        , Attr.style "gap" "16px"
        ]
        [ div
            [ Attr.style "display" "flex"
            , Attr.style "align-items" "flex-start"
            , Attr.style "gap" "12px"
            , Attr.style "padding" "14px"
            , Attr.style "border-radius" "12px"
            , Attr.style "background" "rgba(250, 200, 10, 0.10)"
            , Attr.style "border" "1px solid rgba(250, 200, 10, 0.45)"
            ]
            [ span
                [ Attr.style "color" Brand.legoYellow
                , Attr.style "display" "inline-flex"
                , Attr.style "flex-shrink" "0"
                , Attr.style "margin-top" "2px"
                ]
                [ icon FeatherIcons.users 20 ]
            , p
                [ Attr.style "margin" "0"
                , Attr.style "font-size" "14px"
                , Attr.style "line-height" "1.5"
                , Attr.style "color" "#F8FAFC"
                ]
                [ text strings.togetherWelcomeBody ]
            ]
        , p
            [ Attr.style "margin" "0"
            , Attr.style "font-size" "13px"
            , Attr.style "line-height" "1.45"
            , Attr.style "color" "#94A3B8"
            ]
            [ text strings.togetherWelcomeHint ]
        , div
            [ Attr.style "display" "flex"
            , Attr.style "align-items" "center"
            , Attr.style "justify-content" "flex-end"
            , Attr.style "gap" "8px"
            , Attr.style "flex-wrap" "wrap"
            ]
            [ button
                [ Events.onClick (actions.onChooseTogetherWelcome False)
                , Attr.attribute "data-together-welcome-solo" "true"
                , Attr.style "padding" "10px 16px"
                , Attr.style "border-radius" "10px"
                , Attr.style "border" "1px solid rgba(255,255,255,0.2)"
                , Attr.style "background" "rgba(255,255,255,0.08)"
                , Attr.style "color" Brand.textOnDark
                , Attr.style "font-weight" "600"
                , Attr.style "font-size" "14px"
                , Attr.style "cursor" "pointer"
                ]
                [ text strings.staySoloBtn ]
            , button
                [ Events.onClick (actions.onChooseTogetherWelcome True)
                , Attr.attribute "data-together-welcome-join" "true"
                , Attr.style "display" "inline-flex"
                , Attr.style "align-items" "center"
                , Attr.style "gap" "7px"
                , Attr.style "padding" "10px 18px"
                , Attr.style "border-radius" "10px"
                , Attr.style "border" "0"
                , Attr.style "background" Brand.legoYellow
                , Attr.style "color" Brand.legoBlack
                , Attr.style "font-weight" "700"
                , Attr.style "font-size" "14px"
                , Attr.style "cursor" "pointer"
                ]
                [ icon FeatherIcons.users 15, text strings.joinSharedBtn ]
            ]
        ]


viewToast : Maybe String -> I18n.Strings -> Html msg
viewToast maybeToast strings =
    case maybeToast of
        Nothing ->
            text ""

        Just code ->
            let
                msgText : String
                msgText =
                    case code of
                        "copied" ->
                            strings.copiedToast

                        "copy-failed" ->
                            strings.copyFailedToast

                        "invite-sent" ->
                            strings.inviteSentToast

                        "mod-muted" ->
                            strings.modMutedToast

                        "mod-unmuted" ->
                            strings.modUnmutedToast

                        "kicked" ->
                            strings.kickedToast

                        "login-success" ->
                            strings.loginSuccessToast

                        "login-failed" ->
                            strings.loginFailedToast

                        "logged-out" ->
                            strings.logoutToast

                        "logged-out-members" ->
                            strings.logoutFromMembersToast

                        "build-carried" ->
                            strings.buildCarriedToast

                        "build-borrowed" ->
                            strings.buildBorrowedToast

                        "together-last-member-left" ->
                            strings.togetherClosedNoMemberToast

                        "build-dropped" ->
                            strings.buildDroppedToast

                        "cloud-loaded" ->
                            strings.cloudLoadedToast

                        "cloud-saved" ->
                            strings.cloudSavedToast

                        "cloud-local" ->
                            strings.cloudLocalToast

                        other ->
                            other
            in
            div
                [ Attr.style "position" "absolute"
                , Attr.style "bottom" "72px"
                , Attr.style "left" "50%"
                , Attr.style "transform" "translateX(-50%)"
                , Attr.style "padding" "8px 14px"
                , Attr.style "border-radius" "9999px"
                , Attr.style "background" "rgba(5, 19, 29, 0.92)"
                , Attr.style "border" ("1px solid " ++ Brand.legoYellow)
                , Attr.style "color" Brand.textOnDark
                , Attr.style "font-size" "13px"
                , Attr.style "font-weight" "600"
                , Attr.style "z-index" "40"
                , Attr.style "pointer-events" "none"
                , Attr.style "white-space" "nowrap"
                , Attr.style "max-width" "calc(100vw - 24px)"
                , Attr.style "overflow" "hidden"
                , Attr.style "text-overflow" "ellipsis"
                ]
                [ text msgText ]


glassBarStyles : List (Html.Attribute msg)
glassBarStyles =
    [ Attr.style "padding" "6px"
    , Attr.style "border-radius" "14px"
    , Attr.style "background" "rgba(5,19,29,0.78)"
    , Attr.style "backdrop-filter" "blur(12px)"
    , Attr.style "border" "1px solid rgba(255,255,255,0.14)"
    , Attr.style "box-shadow" "0 8px 24px rgba(0,0,0,0.35)"
    ]


hudButton : msg -> Bool -> List (Html msg) -> Html msg
hudButton onClickMsg active children =
    button
        [ Events.onClick onClickMsg
        , Attr.style "display" "inline-flex"
        , Attr.style "align-items" "center"
        , Attr.style "gap" "6px"
        , Attr.style "padding" "6px 11px"
        , Attr.style "border-radius" "9px"
        , Attr.style "border" "0"
        , Attr.style "background"
            (if active then
                Brand.legoYellow

             else
                "rgba(255,255,255,0.08)"
            )
        , Attr.style "color"
            (if active then
                Brand.legoBlack

             else
                Brand.textOnDark
            )
        , Attr.style "font-weight"
            (if active then
                "700"

             else
                "600"
            )
        , Attr.style "font-size" "13px"
        , Attr.style "cursor" "pointer"
        , Attr.style "white-space" "nowrap"
        ]
        children


hudIconButton : msg -> String -> Html msg -> Html msg
hudIconButton onClickMsg ariaLabel child =
    button
        [ Events.onClick onClickMsg
        , Attr.attribute "aria-label" ariaLabel
        , Attr.title ariaLabel
        , Attr.style "display" "inline-flex"
        , Attr.style "align-items" "center"
        , Attr.style "justify-content" "center"
        , Attr.style "width" "32px"
        , Attr.style "height" "32px"
        , Attr.style "border-radius" "9px"
        , Attr.style "border" "0"
        , Attr.style "background" "rgba(255,255,255,0.08)"
        , Attr.style "color" Brand.textOnDark
        , Attr.style "font-size" "14px"
        , Attr.style "cursor" "pointer"
        ]
        [ child ]


pillDot : String -> String -> Html msg
pillDot color txt =
    span
        [ Attr.style "display" "inline-flex"
        , Attr.style "align-items" "center"
        , Attr.style "gap" "4px"
        , Attr.style "padding" "1px 6px"
        , Attr.style "border-radius" "9999px"
        , Attr.style "background" "rgba(0,0,0,0.35)"
        , Attr.style "font-size" "11px"
        , Attr.style "font-weight" "700"
        ]
        [ span
            [ Attr.style "width" "6px"
            , Attr.style "height" "6px"
            , Attr.style "border-radius" "9999px"
            , Attr.style "background" color
            ]
            []
        , text txt
        ]


icon : FeatherIcons.Icon -> Float -> Html msg
icon feather size =
    feather
        |> FeatherIcons.withSize size
        |> FeatherIcons.toHtml []


contrastText : String -> String
contrastText hex =
    if String.toUpper hex == "#FAC80A" then
        Brand.legoBlack

    else
        Brand.textOnDark


isTiltStationId : String -> Bool
isTiltStationId stationId =
    stationId == "brick-racer" || stationId == "brick-sails"


tiltTriggerAttrs : String -> List (Html.Attribute msg)
tiltTriggerAttrs stationId =
    if isTiltStationId stationId then
        [ Attr.attribute "data-tilt-permission-trigger" "true" ]

    else
        []
