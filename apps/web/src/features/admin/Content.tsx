/** Keep content changes explicit and gated separately for announcements and banners. */
import { useState } from "react";
import { Badge, Button, Toast } from "../../components/ui/core";
import { BottomSheet } from "../../components/ui/overlays";
import { PermissionGate } from "../../routes/guards";
import { StaffRows } from "./Tables";
import { useAdminMutation } from "./useAdmin";
import { ContentFields, type ContentRow } from "./ContentFields";
function ContentList({ kind }: { kind: "announcements" | "banners" }) {
  const [edit, setEdit] = useState<ContentRow | null>();
  const mutate = useAdminMutation();
  const path = "/admin/" + kind;
  const banner = kind === "banners";
  const title = banner ? "Banner" : "Announcement";
  function send(values: FormData) {
    const fields = { title: values.get("title") };
    const body = banner
      ? {
          ...fields,
          imageUrl: values.get("image"),
          linkUrl: values.get("link"),
          sortOrder: Number(values.get("order")),
          isActive: values.has("active"),
        }
      : {
          ...fields,
          body: values.get("body"),
          isPinned: values.has("pin"),
          ...(!edit
            ? { scope: "global", startsAt: new Date().toISOString() }
            : {}),
        };
    mutate.mutate(
      {
        path: edit ? path + "/" + edit.id : path,
        method: edit ? "PATCH" : "POST",
        body,
      },
      { onSuccess: () => setEdit(undefined) },
    );
  }
  return (
    <section className="stack">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="subhead capitalize">{kind}</h2>
        <Button
          className="primary"
          onClick={() => {
            mutate.reset();
            setEdit(null);
          }}
        >
          New {title.toLowerCase()}
        </Button>
      </div>
      <StaffRows<ContentRow>
        path={path}
        columns={["Title", "Status", "Actions"]}
        cells={(row) => [
          row.title,
          <Badge>
            {banner
              ? row.isActive
                ? "Active"
                : "Hidden"
              : row.isPinned
                ? "Pinned"
                : row.scope}
          </Badge>,
          <div className="flex gap-2">
            <Button
              onClick={() => {
                mutate.reset();
                setEdit(row);
              }}
            >
              Edit
            </Button>
            <Button
              disabled={mutate.isPending}
              onClick={() => {
                if (window.confirm("Delete " + row.title + "?"))
                  mutate.mutate({
                    path: path + "/" + row.id,
                    method: "DELETE",
                  });
              }}
            >
              Delete
            </Button>
          </div>,
        ]}
      />
      {edit === undefined && mutate.isError && (
        <Toast>{mutate.error.message}</Toast>
      )}
      <BottomSheet
        open={edit !== undefined}
        title={edit ? "Edit " + title : "New " + title}
        onClose={() => setEdit(undefined)}
      >
        {edit !== undefined && (
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              send(new FormData(event.currentTarget));
            }}
          >
            <label className="field">
              Title
              <input
                name="title"
                defaultValue={edit?.title}
                required
                maxLength={120}
              />
            </label>
            <ContentFields banner={banner} edit={edit} />
            <Button className="primary" disabled={mutate.isPending}>
              Save {title.toLowerCase()}
            </Button>
            {mutate.isError && <Toast>{mutate.error.message}</Toast>}
          </form>
        )}
      </BottomSheet>
    </section>
  );
}
export function Content() {
  return (
    <div className="stack">
      <ContentList kind="announcements" />
      <PermissionGate permission="cms:manage">
        <ContentList kind="banners" />
      </PermissionGate>
    </div>
  );
}
