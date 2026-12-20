module ClubAvatarTest exposing (suite)

{-| Unit tests for `PlayerProfile` and `AvatarConfig` JSON codecs.
-}

import Club.Types
    exposing
        ( AvatarConfig(..)
        , PlayerProfile
        , decodeProfile
        , encodeProfile
        )
import Expect
import Json.Decode as Decode
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Club.Types profile codecs"
        [ test "round-trips preset avatar with companion" <|
            \_ ->
                let
                    profile : PlayerProfile
                    profile =
                        { name = "Palikkamestari"
                        , avatar = PresetAvatar "female3"
                        , companion = Just "dog2"
                        }
                in
                encodeProfile profile
                    |> Decode.decodeValue decodeProfile
                    |> Expect.equal (Ok profile)
        , test "round-trips custom modular Woka without companion" <|
            \_ ->
                let
                    profile : PlayerProfile
                    profile =
                        { name = "Woka Builder"
                        , avatar =
                            CustomWoka
                                { body = "body1"
                                , eyes = "eyes2"
                                , hair = "hair3"
                                , clothes = "clothes4"
                                , hat = "hat1"
                                , accessory = ""
                                }
                        , companion = Nothing
                        }
                in
                encodeProfile profile
                    |> Decode.decodeValue decodeProfile
                    |> Expect.equal (Ok profile)
        ]
