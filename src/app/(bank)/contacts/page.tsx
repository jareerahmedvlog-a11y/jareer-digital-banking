import { requireUser } from "@/lib/current";
import { listContacts } from "@/lib/banking";
import { deleteContact, saveContact } from "@/lib/actions";
import { maskPhone } from "@/lib/format";
import { Empty, Flash, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

export const metadata = { title: "Contacts" };

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; edit?: string; confirm?: string; notice?: string; error?: string }>;
}) {
  const user = await requireUser();
  const query = await searchParams;
  const contacts = await listContacts(user, query.q ?? "");
  const editing = contacts.find((contact) => contact.id === query.edit);
  return (
    <>
      <PageHeader kicker="Demo address book" title="Saved contacts" text="Search by name, number, or label. A saved number is recognized automatically when you send." />
      <Flash notice={query.notice} error={query.error} />
      <form className="filters" action="/contacts">
        <input name="q" defaultValue={query.q ?? ""} placeholder="Search contacts" data-testid="contact-search" />
        <button className="btn primary" type="submit">Search</button>
      </form>
      <form action={saveContact} className="card" style={{ marginBottom: 16 }}>
        <h3>{editing ? "Edit contact" : "Add contact"}</h3>
        {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
        <label className="field"><span>Name</span><input name="name" defaultValue={editing?.name ?? ""} data-testid="contact-name" required /></label>
        <label className="field"><span>Mobile</span><input name="phone" defaultValue={editing?.phone ?? ""} data-testid="contact-phone" required /></label>
        <label className="field"><span>Label</span><input name="label" defaultValue={editing?.label ?? "Personal"} data-testid="contact-label" /></label>
        <SubmitButton pendingLabel="Saving contact" testId="save-contact">{editing ? "Update contact" : "Add contact"}</SubmitButton>
      </form>
      {contacts.length === 0 ? <div className="card"><Empty title="No matching contacts" text="Add a recipient or try another search." /></div> : (
        <div className="contact-grid">
          {contacts.map((contact) => (
            <article className="contact-card" key={contact.id} data-testid="contact-card">
              <div className="contact-top">
                <div>
                  <strong>{contact.name}</strong>
                  <div className="muted">{maskPhone(contact.phone)}</div>
                </div>
                <span className="status">{contact.label}</span>
              </div>
              <div className="row-actions" style={{ marginTop: 12 }}>
                <a className="btn quiet" href={`/contacts?edit=${contact.id}`}>Edit</a>
                {query.confirm === contact.id ? (
                  <form action={deleteContact}>
                    <input type="hidden" name="id" value={contact.id} />
                    <button className="btn danger" type="submit" data-testid="confirm-delete">Confirm delete</button>
                  </form>
                ) : (
                  <a className="btn quiet" href={`/contacts?confirm=${contact.id}`} data-testid="delete-contact">Delete</a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
