/** Share editor defaults without mixing form state and table controls. */
export type ContentRow = {
  id: string;
  title: string;
  body?: string;
  isPinned?: boolean;
  scope?: string;
  imageUrl?: string;
  linkUrl?: string;
  sortOrder?: number;
  isActive?: boolean;
};
export function ContentFields({
  banner,
  edit,
}: {
  banner: boolean;
  edit: ContentRow | null;
}) {
  return banner ? <BannerFields edit={edit} /> : <NoticeFields edit={edit} />;
}
function BannerFields({ edit }: { edit: ContentRow | null }) {
  return (
    <>
      <label className="field">
        Image URL
        <input
          name="image"
          defaultValue={edit?.imageUrl ?? "/images/home-court.jpg"}
          required
        />
      </label>
      <label className="field">
        Link path
        <input
          name="link"
          defaultValue={edit?.linkUrl ?? "/explore"}
          required
        />
      </label>
      <label className="field">
        Position
        <input
          name="order"
          type="number"
          min={0}
          max={1000}
          defaultValue={edit?.sortOrder ?? 0}
        />
      </label>
      <label>
        <input
          name="active"
          type="checkbox"
          defaultChecked={edit?.isActive ?? true}
        />{" "}
        Active
      </label>
    </>
  );
}
function NoticeFields({ edit }: { edit: ContentRow | null }) {
  return (
    <>
      <label className="field">
        Message
        <textarea
          name="body"
          defaultValue={edit?.body}
          maxLength={180}
          required
        />
      </label>
      <label>
        <input
          name="pin"
          type="checkbox"
          defaultChecked={edit?.isPinned ?? false}
        />{" "}
        Pin announcement
      </label>
    </>
  );
}
