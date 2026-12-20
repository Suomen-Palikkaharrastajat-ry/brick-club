/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const collection = new Collection({
      name: "club_profiles",
      type: "base",
      listRule: "",
      viewRule: "",
      createRule: "@request.auth.id != '' && @request.body.user = @request.auth.id",
      updateRule: "@request.auth.id != '' && user = @request.auth.id",
      deleteRule: "@request.auth.id != '' && user = @request.auth.id",
      fields: [
        {
          name: "user",
          type: "relation",
          collectionId: "_pb_users_auth_",
          maxSelect: 1,
          minSelect: 0,
          required: true,
          cascadeDelete: true,
        },
        {
          name: "display_name",
          type: "text",
          max: 24,
          required: false,
        },
        {
          name: "avatar_config",
          type: "json",
          required: true,
        },
        {
          name: "companion_id",
          type: "text",
          max: 32,
          required: false,
        },
        {
          name: "custom_sprite",
          type: "file",
          maxSelect: 1,
          maxSize: 65536,
          mimeTypes: ["image/png"],
          required: false,
        },
        {
          name: "created",
          type: "autodate",
          onCreate: true,
          onUpdate: false,
        },
        {
          name: "updated",
          type: "autodate",
          onCreate: true,
          onUpdate: true,
        },
      ],
      indexes: [
        "CREATE UNIQUE INDEX `idx_club_profiles_user` ON `club_profiles` (`user`)",
      ],
    })

    return app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId("club_profiles")
    return app.delete(collection)
  },
)
