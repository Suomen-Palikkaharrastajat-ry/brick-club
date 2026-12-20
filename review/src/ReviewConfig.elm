module ReviewConfig exposing (config)

{-| elm-review configuration for Brick Club (`brick-club`).
-}

import LlmAgent.NoExposingEverything
import LlmAgent.NoTailwindRawStrings
import LlmAgent.RequireModuleDoc
import LlmAgent.RequireTypeAnnotation
import Review.Rule as Rule exposing (Rule)


generatedDirectories : List String
generatedDirectories =
    [ ".elm-tailwind/" ]


config : List Rule
config =
    [ LlmAgent.NoTailwindRawStrings.rule
    , LlmAgent.RequireModuleDoc.rule
    , LlmAgent.RequireTypeAnnotation.rule
    , LlmAgent.NoExposingEverything.rule
    ]
        |> List.map (Rule.ignoreErrorsForDirectories generatedDirectories)
