import { requireUser } from "@/lib/current";
import { listNotifications } from "@/lib/banking";
import { markNotification } from "@/lib/actions";
import { formatWhen } from "@/lib/format";
import { Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Alerts" };

export default async function NotificationsPage() {
  const user = await requireUser();
  const notes = await listNotifications(user);
  const unread = notes.filter((note) => !note.readAt).length;
  return (
    <>
      <PageHeader kicker="Demo alerts" title="Notifications" text="Read and unread state is stored for this profile. The fictional marketplace decline remains part of Jareer Ahmed's demo history." />
      {unread > 0 ? (
        <form action={markNotification} style={{ marginBottom: 14 }}>
          <input type="hidden" name="all" value="1" />
          <button className="btn quiet" type="submit" data-testid="mark-all">Mark all read</button>
        </form>
      ) : null}
      {notes.length === 0 ? <div className="card"><Empty title="No alerts yet" text="Transfers and profile changes create demo notifications." /></div> : (
        <div className="list">
          {notes.map((note) => {
            const fictional = note.title.toLowerCase().includes("fictional") || note.body.toLowerCase().includes("roblox");
            return (
              <article className={`card ${fictional ? "fictional" : ""}`} key={note.id} data-testid={fictional ? "fictional-alert" : "alert"}>
                <div className="note-top">
                  <h3>{note.title}</h3>
                  <span className={`status ${note.kind}`}>{note.readAt ? "Read" : "Unread"}</span>
                </div>
                <p>{note.body}</p>
                <p className="muted">{formatWhen(note.createdAt)}</p>
                {!note.readAt ? (
                  <form action={markNotification}>
                    <input type="hidden" name="id" value={note.id} />
                    <button className="btn quiet" type="submit" data-testid="mark-read">Mark read</button>
                  </form>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
