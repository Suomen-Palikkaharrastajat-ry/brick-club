module Club.View exposing
    ( ViewActions
    , ViewState
    , view
    )

{-| Top-level view for Palikkakerho (`brick-club`): full-screen clubhouse canvas,
frosted top HUD, right-hand co-website iframe drawer, bottom station prompt,
touch D-pad, and Avatar / Directory / Together / Help modals.
-}

import Club.Catalog as Catalog
import Club.I18n as I18n
import Club.Types
    exposing
        ( ActiveDrawer(..)
        , ActiveModal(..)
        , AvatarConfig(..)
        , AvatarTab(..)
        , CatalogEntry
        , CompanionEntry
        , PlayerProfile
        , PresenceStatus(..)
        , RemoteVisitor
        , RoomId(..)
        , Station
        , StationAction(..)
        , StationCategory
        , WokaCatalog
        , WokaParts
        , allCategories
        , allRooms
        , roomFromString
        )
import DesignTokens.Colors as Brand
import FeatherIcons
import Html exposing (Html, a, button, div, h2, h3, iframe, input, label, li, p, span, text, ul)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode
import QRCode
import Svg.Attributes as SvgAttr


{-| Read-only view snapshot passed from `Main.Model`.
-}
type alias ViewState =
    { coarsePointer : Bool
    , baseUrl : String
    , currentRoom : RoomId
    , nearbyStationId : String
    , drawer : ActiveDrawer
    , modal : ActiveModal
    , avatarTab : AvatarTab
    , profile : PlayerProfile
    , draftProfile : PlayerProfile
    , catalog : WokaCatalog
    , presence : PresenceStatus
    , visitors : List RemoteVisitor
    , joinCodeInput : String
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
    , onHostRoom : msg
    , onJoinCodeInput : String -> msg
    , onJoinRoom : msg
    , onLeaveRoom : msg
    , onCopyInviteLink : String -> msg
    , onTeleportToStation : Station -> msg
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
            , viewTopHud actions state strings
            , viewBottomPrompt actions state strings
            , viewCornerControls actions state strings drawerOpen
            , if state.coarsePointer then
                viewTouchPad actions strings

              else
                text ""
            , viewToast state.toast strings
            ]

        -- Right-hand co-website iframe drawer
        , case state.drawer of
            NoDrawer ->
                text ""

            StationDrawer drawerData ->
                viewStationDrawer actions state strings drawerData.station drawerData.expanded drawerData.reloadNonce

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
        ]


viewTopHud : ViewActions msg -> ViewState -> I18n.Strings -> Html msg
viewTopHud actions state strings =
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
    in
    div
        [ Attr.style "position" "absolute"
        , Attr.style "top" "12px"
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
                [ span
                    [ Attr.style "display" "inline-flex"
                    , Attr.style "align-items" "center"
                    , Attr.style "justify-content" "center"
                    , Attr.style "width" "26px"
                    , Attr.style "height" "26px"
                    , Attr.style "border-radius" "7px"
                    , Attr.style "background" Brand.legoYellow
                    , Attr.style "color" Brand.legoBlack
                    , Attr.style "font-weight" "800"
                    , Attr.style "font-size" "13px"
                    ]
                    [ text "2×2" ]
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
            , hudButton (actions.onOpenModal TogetherModal) False [ icon FeatherIcons.users 15, text strings.togetherBtn, presenceBadge ]
            , hudButton (actions.onOpenModal AvatarModal) False [ icon FeatherIcons.smile 15, text state.profile.name ]
            , hudIconButton (actions.onOpenModal HelpModal) strings.helpBtn (icon FeatherIcons.helpCircle 16)
            ]
        ]


viewRoomTab : ViewActions msg -> ViewState -> RoomId -> Html msg
viewRoomTab actions state room =
    let
        isActive : Bool
        isActive =
            state.currentRoom == room
    in
    hudButton (actions.onSwitchRoom room) isActive [ text (I18n.roomName room) ]


viewBottomPrompt : ViewActions msg -> ViewState -> I18n.Strings -> Html msg
viewBottomPrompt actions state strings =
    case Catalog.findStation state.nearbyStationId of
        Nothing ->
            text ""

        Just station ->
            div
                [ Attr.style "position" "absolute"
                , Attr.style "bottom" "22px"
                , Attr.style "left" "50%"
                , Attr.style "transform" "translateX(-50%)"
                , Attr.style "z-index" "20"
                , Attr.style "pointer-events" "auto"
                ]
                [ button
                    [ Events.onClick (actions.onOpenStation station)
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


viewTouchPad : ViewActions msg -> I18n.Strings -> Html msg
viewTouchPad actions strings =
    let
        padBtn : String -> Float -> Float -> String -> Html msg
        padBtn labelTxt dx dy aria =
            button
                [ Attr.attribute "aria-label" aria
                , Events.on "pointerdown" (Decode.succeed (actions.onTouchMove dx dy))
                , Events.on "pointerup" (Decode.succeed (actions.onTouchMove 0 0))
                , Events.on "pointerleave" (Decode.succeed (actions.onTouchMove 0 0))
                , Events.on "pointercancel" (Decode.succeed (actions.onTouchMove 0 0))
                , Attr.style "width" "44px"
                , Attr.style "height" "44px"
                , Attr.style "border-radius" "12px"
                , Attr.style "border" "1px solid rgba(255,255,255,0.22)"
                , Attr.style "background" "rgba(5, 19, 29, 0.72)"
                , Attr.style "color" Brand.textOnDark
                , Attr.style "font-weight" "700"
                , Attr.style "font-size" "18px"
                , Attr.style "touch-action" "none"
                , Attr.style "user-select" "none"
                ]
                [ text labelTxt ]
    in
    div
        [ Attr.style "position" "absolute"
        , Attr.style "left" "14px"
        , Attr.style "bottom" "14px"
        , Attr.style "display" "grid"
        , Attr.style "grid-template-columns" "repeat(3, 44px)"
        , Attr.style "grid-template-rows" "repeat(3, 44px)"
        , Attr.style "gap" "4px"
        , Attr.style "z-index" "18"
        ]
        [ span [] []
        , padBtn "▲" 0 -1 strings.padUp
        , span [] []
        , padBtn "◀" -1 0 strings.padLeft
        , span [] []
        , padBtn "▶" 1 0 strings.padRight
        , span [] []
        , padBtn "▼" 0 1 strings.padDown
        , span [] []
        ]


viewStationDrawer : ViewActions msg -> ViewState -> I18n.Strings -> Station -> Bool -> Int -> Html msg
viewStationDrawer actions state strings station expanded reloadNonce =
    let
        widthCss : String
        widthCss =
            if state.coarsePointer then
                "100%"

            else if expanded then
                "min(85vw, 1280px)"

            else
                "min(48vw, 720px)"

        iframeSrc : String
        iframeSrc =
            if reloadNonce > 0 then
                station.url ++ "?_r=" ++ String.fromInt reloadNonce

            else
                station.url
    in
    div
        [ Attr.attribute "role" "dialog"
        , Attr.attribute "aria-label" (I18n.stationTitle station.id)
        , Attr.style "position"
            (if state.coarsePointer then
                "absolute"

             else
                "relative"
            )
        , Attr.style "inset"
            (if state.coarsePointer then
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
        , Attr.style "box-shadow" "-12px 0 36px rgba(0, 0, 0, 0.45)"
        , Attr.style "z-index" "35"
        , Attr.style "flex-shrink" "0"
        ]
        [ -- Drawer header
          div
            [ Attr.style "display" "flex"
            , Attr.style "align-items" "center"
            , Attr.style "justify-content" "space-between"
            , Attr.style "gap" "8px"
            , Attr.style "padding" "10px 12px"
            , Attr.style "background" Brand.backgroundDark
            , Attr.style "border-bottom" "1px solid rgba(255,255,255,0.12)"
            ]
            [ div
                [ Attr.style "display" "flex"
                , Attr.style "align-items" "center"
                , Attr.style "gap" "10px"
                , Attr.style "min-width" "0"
                ]
                [ span
                    [ Attr.style "width" "12px"
                    , Attr.style "height" "12px"
                    , Attr.style "border-radius" "9999px"
                    , Attr.style "background" station.accentColor
                    , Attr.style "flex-shrink" "0"
                    ]
                    []
                , div [ Attr.style "min-width" "0" ]
                    [ div
                        [ Attr.style "font-weight" "700"
                        , Attr.style "font-size" "14px"
                        , Attr.style "white-space" "nowrap"
                        , Attr.style "overflow" "hidden"
                        , Attr.style "text-overflow" "ellipsis"
                        ]
                        [ text (I18n.stationTitle station.id) ]
                    , div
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
                [ if not state.coarsePointer then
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
                , hudIconButton actions.onReloadDrawer strings.reloadDrawer (icon FeatherIcons.refreshCw 15)
                , a
                    [ Attr.href station.url
                    , Attr.target "_blank"
                    , Attr.rel "noopener noreferrer"
                    , Attr.style "display" "inline-flex"
                    , Attr.style "align-items" "center"
                    , Attr.style "gap" "5px"
                    , Attr.style "padding" "6px 10px"
                    , Attr.style "border-radius" "8px"
                    , Attr.style "background" Brand.legoYellow
                    , Attr.style "color" Brand.legoBlack
                    , Attr.style "font-weight" "700"
                    , Attr.style "font-size" "12px"
                    , Attr.style "text-decoration" "none"
                    , Attr.style "white-space" "nowrap"
                    ]
                    [ text strings.openInNewTab, icon FeatherIcons.externalLink 13 ]
                , hudIconButton actions.onCloseDrawer strings.closeLabel (icon FeatherIcons.x 16)
                ]
            ]

        -- Embedded iframe
        , iframe
            [ Attr.src iframeSrc
            , Attr.title (I18n.stationTitle station.id)
            , Attr.attribute "allow" "fullscreen; clipboard-read; clipboard-write"
            , Attr.style "flex" "1 1 auto"
            , Attr.style "width" "100%"
            , Attr.style "border" "0"
            , Attr.style "background" "#FFFFFF"
            ]
            []

        -- Subtle hint footer
        , div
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
            , span [ Attr.style "white-space" "nowrap", Attr.style "opacity" "0.8" ] [ text station.url ]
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
        [ -- Name + Preview row
          div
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
        , div [ Attr.style "display" "flex", Attr.style "justify-content" "flex-end", Attr.style "gap" "8px", Attr.style "padding-top" "4px" ]
            [ button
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
viewDirectoryModal actions _ strings =
    let
        viewCategorySection : StationCategory -> Html msg
        viewCategorySection category =
            let
                categoryStations : List Station
                categoryStations =
                    Catalog.stationsInCategory category
                        |> List.filter (\s -> s.action /= OpenDirectory)
            in
            div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "8px" ]
                [ h3
                    [ Attr.style "margin" "0"
                    , Attr.style "font-size" "13px"
                    , Attr.style "font-weight" "700"
                    , Attr.style "text-transform" "uppercase"
                    , Attr.style "letter-spacing" "0.08em"
                    , Attr.style "color" Brand.legoYellow
                    ]
                    [ text (I18n.categoryName category) ]
                , div
                    [ Attr.style "display" "grid"
                    , Attr.style "grid-template-columns" "repeat(auto-fill, minmax(260px, 1fr))"
                    , Attr.style "gap" "10px"
                    ]
                    (List.map (viewStationCard actions strings) categoryStations)
                ]
    in
    div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "18px" ]
        (p [ Attr.style "margin" "0", Attr.style "font-size" "14px", Attr.style "color" "#CBD5E1" ]
            [ text strings.directorySubtitle ]
            :: List.map viewCategorySection allCategories
        )


viewStationCard : ViewActions msg -> I18n.Strings -> Station -> Html msg
viewStationCard actions strings station =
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
                    ]
                    []
                , span [ Attr.style "font-weight" "700", Attr.style "font-size" "14px" ]
                    [ text (I18n.stationTitle station.id) ]
                ]
            , p [ Attr.style "margin" "0", Attr.style "font-size" "12px", Attr.style "color" "#94A3B8" ]
                [ text (I18n.stationDescription station.id) ]
            ]
        , div [ Attr.style "display" "flex", Attr.style "gap" "6px", Attr.style "flex-wrap" "wrap" ]
            [ hudButton (actions.onTeleportToStation station) False [ text strings.goToStationBtn ]
            , button
                [ Events.onClick (actions.onOpenStation station)
                , Attr.style "padding" "6px 10px"
                , Attr.style "border-radius" "8px"
                , Attr.style "border" "0"
                , Attr.style "background" station.accentColor
                , Attr.style "color" (contrastText station.accentColor)
                , Attr.style "font-weight" "700"
                , Attr.style "font-size" "12px"
                , Attr.style "cursor" "pointer"
                ]
                [ text strings.openHereBtn ]
            ]
        ]


viewTogetherModal : ViewActions msg -> ViewState -> I18n.Strings -> Html msg
viewTogetherModal actions state strings =
    let
        activeCode : Maybe String
        activeCode =
            case state.presence of
                Hosting c ->
                    Just c

                Joined c ->
                    Just c

                _ ->
                    Nothing
    in
    div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "14px" ]
        [ p [ Attr.style "margin" "0", Attr.style "font-size" "14px", Attr.style "color" "#CBD5E1" ]
            [ text strings.togetherSubtitle ]
        , case activeCode of
            Nothing ->
                div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "12px" ]
                    [ p [ Attr.style "margin" "0", Attr.style "font-size" "12px", Attr.style "color" "#94A3B8" ]
                        [ text strings.soloHint ]
                    , case state.presence of
                        Connecting ->
                            span [ Attr.style "color" Brand.legoYellow, Attr.style "font-weight" "700" ]
                                [ text strings.connectingLabel ]

                        SyncError err ->
                            span [ Attr.style "color" "#F87171", Attr.style "font-size" "13px" ]
                                [ text err ]

                        _ ->
                            text ""
                    , button
                        [ Events.onClick actions.onHostRoom
                        , Attr.style "padding" "10px 16px"
                        , Attr.style "border-radius" "10px"
                        , Attr.style "border" "0"
                        , Attr.style "background" Brand.legoYellow
                        , Attr.style "color" Brand.legoBlack
                        , Attr.style "font-weight" "700"
                        , Attr.style "font-size" "14px"
                        , Attr.style "cursor" "pointer"
                        ]
                        [ text strings.hostRoomBtn ]
                    , div [ Attr.style "display" "flex", Attr.style "gap" "8px" ]
                        [ input
                            [ Attr.type_ "text"
                            , Attr.value state.joinCodeInput
                            , Attr.placeholder strings.joinCodePlaceholder
                            , Attr.maxlength 12
                            , Events.onInput actions.onJoinCodeInput
                            , Attr.style "flex" "1 1 auto"
                            , Attr.style "padding" "9px 12px"
                            , Attr.style "border-radius" "10px"
                            , Attr.style "border" "1px solid rgba(255,255,255,0.2)"
                            , Attr.style "background" Brand.backgroundDark
                            , Attr.style "color" Brand.textOnDark
                            , Attr.style "font-size" "14px"
                            , Attr.style "text-transform" "uppercase"
                            ]
                            []
                        , hudButton actions.onJoinRoom True [ text strings.joinRoomBtn ]
                        ]
                    ]

            Just code ->
                let
                    shareUrl : String
                    shareUrl =
                        state.baseUrl ++ "#/club/" ++ code

                    qrHtml : Html msg
                    qrHtml =
                        case QRCode.fromString shareUrl of
                            Ok qr ->
                                div
                                    [ Attr.style "padding" "8px"
                                    , Attr.style "border-radius" "12px"
                                    , Attr.style "background" "#FFFFFF"
                                    , Attr.style "display" "inline-flex"
                                    ]
                                    [ QRCode.toSvg [ SvgAttr.width "120", SvgAttr.height "120" ] qr ]

                            Err _ ->
                                text ""

                    statusLabel : String
                    statusLabel =
                        case state.presence of
                            Hosting _ ->
                                strings.hostingLabel

                            _ ->
                                strings.joinedLabel
                in
                div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "12px" ]
                    [ div [ Attr.style "display" "flex", Attr.style "align-items" "center", Attr.style "justify-content" "space-between", Attr.style "gap" "12px", Attr.style "flex-wrap" "wrap" ]
                        [ div [ Attr.style "display" "flex", Attr.style "flex-direction" "column", Attr.style "gap" "4px" ]
                            [ span [ Attr.style "font-size" "12px", Attr.style "color" "#94A3B8" ] [ text statusLabel ]
                            , span [ Attr.style "font-size" "26px", Attr.style "font-weight" "800", Attr.style "letter-spacing" "0.1em", Attr.style "color" Brand.legoYellow ]
                                [ text code ]
                            , div [ Attr.style "display" "flex", Attr.style "gap" "8px", Attr.style "margin-top" "6px" ]
                                [ hudButton (actions.onCopyInviteLink shareUrl) True [ icon FeatherIcons.copy 14, text strings.copyLinkBtn ]
                                , hudButton actions.onLeaveRoom False [ text strings.leaveRoomBtn ]
                                ]
                            ]
                        , qrHtml
                        ]
                    , div [ Attr.style "border-top" "1px solid rgba(255,255,255,0.10)", Attr.style "padding-top" "10px" ]
                        [ div [ Attr.style "font-size" "12px", Attr.style "font-weight" "700", Attr.style "margin-bottom" "6px", Attr.style "color" "#CBD5E1" ]
                            [ text (strings.visitorsLabel ++ " (" ++ String.fromInt (List.length state.visitors + 1) ++ ")") ]
                        , ul [ Attr.style "margin" "0", Attr.style "padding-left" "18px", Attr.style "font-size" "13px", Attr.style "color" "#E2E8F0" ]
                            (li [] [ text (state.profile.name ++ " (" ++ I18n.roomName state.currentRoom ++ ")") ]
                                :: List.map
                                    (\v ->
                                        let
                                            visitorRoom : String
                                            visitorRoom =
                                                roomFromString v.room
                                                    |> Maybe.map I18n.roomName
                                                    |> Maybe.withDefault v.room
                                        in
                                        li [] [ text (v.name ++ " (" ++ visitorRoom ++ ")") ]
                                    )
                                    state.visitors
                            )
                        ]
                    ]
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

                        other ->
                            other
            in
            div
                [ Attr.style "position" "absolute"
                , Attr.style "top" "68px"
                , Attr.style "left" "50%"
                , Attr.style "transform" "translateX(-50%)"
                , Attr.style "padding" "8px 14px"
                , Attr.style "border-radius" "9999px"
                , Attr.style "background" "rgba(5, 19, 29, 0.90)"
                , Attr.style "border" ("1px solid " ++ Brand.legoYellow)
                , Attr.style "color" Brand.textOnDark
                , Attr.style "font-size" "13px"
                , Attr.style "font-weight" "600"
                , Attr.style "z-index" "40"
                , Attr.style "pointer-events" "none"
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
